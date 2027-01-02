import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import User from './models/User.js';
import Product from './models/Product.js';
import Rental from './models/Rental.js';
import Delivery from './models/Delivery.js';
import MaintenanceRequest from './models/MaintenanceRequest.js';
import Order from './models/Order.js';
import Notification from './models/Notification.js';
import ServiceArea from './models/ServiceArea.js';
import Dispute from './models/Dispute.js';
import { addMonths } from './rental-utils.js';
import {
  adminUserUpdateSchema,
  checkoutSchema,
  deliveryUpdateSchema,
  disputeSchema,
  disputeUpdateSchema,
  extendRentalSchema,
  maintenanceSchema,
  maintenanceStatusSchema,
  profileSchema,
  productSchema,
  serviceAreaSchema,
  updateProductSchema,
} from './validators.js';
import {
  createToken,
  hashPassword,
  loginSchema,
  registerSchema,
  requireAuth,
  requireRole,
  resetPasswordSchema,
  resetRequestSchema,
  verifyPassword,
} from './auth.js';

export const app = express();
const port = process.env.PORT || 4000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '3mb' }));

const response = (success, data = null, error = null) => ({ success, data, error });
const clientError = (status, message) => Object.assign(new Error(message), { status });
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: response(false, null, 'Too many attempts. Please try again later'),
});

let notificationIndexReady;
async function ensureNotificationIndexes() {
  if (!notificationIndexReady) {
    notificationIndexReady = (async () => {
      const notificationCollections = await mongoose.connection.db
        .listCollections({ name: Notification.collection.collectionName }, { nameOnly: true })
        .toArray();
      if (!notificationCollections.length) await Notification.createCollection();
      const indexes = await Notification.collection.indexes();
      const legacyIndex = indexes.find(index => index.name === 'userId_1_dedupeKey_1');
      if (legacyIndex) await Notification.collection.dropIndex(legacyIndex.name);
      await Notification.collection.createIndex(
        { userId: 1, dedupeKey: 1 },
        {
          unique: true,
          name: 'notification_dedupe_per_user',
          partialFilterExpression: { dedupeKey: { $type: 'string' } },
        },
      );
    })().catch(error => {
      notificationIndexReady = undefined;
      throw error;
    });
  }
  return notificationIndexReady;
}

async function createNotification({ userId, type, title, message, link = '', dedupeKey }) {
  await ensureNotificationIndexes();
  const notification = { userId, type, title, message, link, ...(dedupeKey ? { dedupeKey } : {}) };
  if (!dedupeKey) return Notification.create(notification);
  return Notification.findOneAndUpdate(
    { userId, dedupeKey },
    { $setOnInsert: notification },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
}

export async function recoverInterruptedCheckouts(now = new Date()) {
  const cutoff = new Date(now.getTime() - 10 * 60 * 1000);
  const staleOrders = await Order.find({ status: 'PENDING', createdAt: { $lte: cutoff } }).select('_id').lean();
  let cleanedOrders = 0;
  for (const order of staleOrders) {
    const rentals = await Rental.find({ orderId: order._id }).select('_id').lean();
    const rentalIds = rentals.map(rental => rental._id);
    if (rentalIds.length) {
      await Product.updateMany({}, { $pull: { reservations: { rentalId: { $in: rentalIds } } } });
      await Delivery.deleteMany({ rentalId: { $in: rentalIds } });
      await Rental.deleteMany({ _id: { $in: rentalIds } });
    }
    await Order.deleteOne({ _id: order._id, status: 'PENDING' });
    cleanedOrders += 1;
  }
  await Product.updateMany(
    { 'reservations.status': 'PENDING', 'reservations.expiresAt': { $lte: now } },
    { $pull: { reservations: { status: 'PENDING', expiresAt: { $lte: now } } } },
  );
  const completedPickups = await Delivery.find({ kind: 'PICKUP', status: 'DELIVERED' }).select('rentalId').lean();
  for (const pickup of completedPickups) {
    const rental = await Rental.findOneAndUpdate(
      { _id: pickup.rentalId, status: 'RETURN_REQUESTED' },
      { $set: { status: 'RETURNED' } },
      { returnDocument: 'after' },
    );
    if (rental) {
      await Product.updateOne(
        { _id: rental.productId, 'reservations.rentalId': rental._id },
        { $set: { 'reservations.$.status': 'RELEASED' } },
      );
    }
  }
  return { cleanedOrders, reconciledPickups: completedPickups.length };
}

export async function runScheduledReminders(now = new Date()) {
  const untilTomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const [deliveries, rentals] = await Promise.all([
    Delivery.find({ scheduledAt: { $gte: now, $lte: untilTomorrow }, status: 'SCHEDULED' }).select('_id userId kind scheduledAt').lean(),
    Rental.find({ endDate: { $gte: now, $lte: untilTomorrow }, status: 'ACTIVE' }).select('_id userId endDate').lean(),
  ]);
  await Promise.all([
    ...deliveries.map(delivery => createNotification({
      userId: delivery.userId,
      type: 'REMINDER',
      title: delivery.kind === 'PICKUP' ? 'Pickup scheduled soon' : 'Delivery scheduled soon',
      message: `Your ${delivery.kind === 'PICKUP' ? 'pickup' : 'delivery'} is scheduled for ${delivery.scheduledAt.toLocaleString()}.`,
      link: '/rentals',
      dedupeKey: `delivery-reminder-${delivery._id}`,
    })),
    ...rentals.map(rental => createNotification({
      userId: rental.userId,
      type: 'REMINDER',
      title: 'Rental ending soon',
      message: 'Your rental is due to end within 24 hours. Request an extension or arrange a return.',
      link: '/rentals',
      dedupeKey: `rental-ending-${rental._id}`,
    })),
  ]);
  return { deliveries: deliveries.length, rentals: rentals.length };
}

function productOutput(product) {
  const { _id, reservations, ownerId, ...data } = product;
  const now = new Date();
  const reservedNow = (reservations || []).filter(reservation => (
    reservation.startDate <= now &&
    reservation.endDate > now &&
    (reservation.status === 'CONFIRMED' || (reservation.status === 'PENDING' && reservation.expiresAt > now))
  )).length;
  return { ...data, id: _id.toString(), availableUnits: Math.max(0, data.stock - reservedNow) };
}

function canManageProduct(user, product) {
  return user.role === 'PLATFORM_ADMIN' || (
    user.role === 'VENDOR_ADMIN' && product.ownerId?.toString() === user.sub
  );
}

async function reserveProductUnit({ productId, userId, rentalId, startDate, endDate, expiresAt }) {
  const overlaps = {
    $size: {
      $filter: {
        input: { $ifNull: ['$reservations', []] },
        as: 'booking',
        cond: {
          $and: [
            { $lt: ['$$booking.startDate', endDate] },
            { $gt: ['$$booking.endDate', startDate] },
            {
              $or: [
                { $eq: ['$$booking.status', 'CONFIRMED'] },
                {
                  $and: [
                    { $eq: ['$$booking.status', 'PENDING'] },
                    { $gt: ['$$booking.expiresAt', new Date()] },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
  };
  const product = await Product.findOneAndUpdate(
    { _id: productId, $expr: { $lt: [overlaps, '$stock'] } },
    {
      $push: {
        reservations: { rentalId, userId, startDate, endDate, status: 'PENDING', expiresAt },
      },
    },
    { returnDocument: 'after' },
  );
  return Boolean(product);
}

async function removeReservations(reservations) {
  await Promise.all(reservations.map(({ productId, rentalId }) => Product.updateOne(
    { _id: productId },
    { $pull: { reservations: { rentalId } } },
  )));
}

app.get('/api/v1/health', (_req, res) => {
  res.json(response(true, { status: 'ok', service: 'RentEase API', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
});

app.get('/api/v1/products', async (req, res, next) => {
  try {
    const filter = { isActive: true };
    if (['Furniture', 'Appliances'].includes(req.query.category)) {
      filter.category = req.query.category;
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const escapedSearch = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.name = { $regex: escapedSearch, $options: 'i' };
    }
    const products = await Product.find(filter).sort({ createdAt: -1 }).lean();
    res.json(response(true, products.map(productOutput)));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/vendor/products', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    const filter = req.user.role === 'PLATFORM_ADMIN' ? {} : { ownerId: req.user.sub };
    const products = await Product.find(filter).sort({ createdAt: -1 }).lean();
    res.json(response(true, products.map(productOutput)));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/products', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check the product details'));
    }
    const slugBase = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const product = await Product.create({
      ...parsed.data,
      slug: `${slugBase}-${crypto.randomBytes(3).toString('hex')}`,
      ownerId: req.user.role === 'VENDOR_ADMIN' ? req.user.sub : null,
    });
    res.status(201).json(response(true, productOutput(product.toObject())));
  } catch (error) {
    next(error);
  }
});

app.patch('/api/v1/products/:id', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json(response(false, null, 'Invalid product identifier'));
    }
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check the product details'));
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json(response(false, null, 'Product not found'));
    if (!canManageProduct(req.user, product)) {
      return res.status(403).json(response(false, null, 'You can only manage your own inventory'));
    }
    if (parsed.data.stock !== undefined && parsed.data.stock < product.stock) {
      const hasBookings = product.reservations.some(reservation => (
        reservation.status === 'CONFIRMED' ||
        (reservation.status === 'PENDING' && reservation.expiresAt > new Date())
      ));
      if (hasBookings) {
        return res.status(409).json(response(false, null, 'Inventory cannot be reduced while rentals are reserved'));
      }
    }
    Object.assign(product, parsed.data);
    await product.save();
    res.json(response(true, productOutput(product.toObject())));
  } catch (error) {
    next(error);
  }
});

app.delete('/api/v1/products/:id', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json(response(false, null, 'Invalid product identifier'));
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json(response(false, null, 'Product not found'));
    if (!canManageProduct(req.user, product)) {
      return res.status(403).json(response(false, null, 'You can only manage your own inventory'));
    }
    const hasBookings = product.reservations.some(reservation => (
      reservation.status === 'CONFIRMED' ||
      (reservation.status === 'PENDING' && reservation.expiresAt > new Date())
    ));
    if (hasBookings || await Rental.exists({ productId: product.id, status: 'ACTIVE' })) {
      return res.status(409).json(response(false, null, 'This product has active rentals and cannot be removed'));
    }
    product.isActive = false;
    await product.save();
    res.json(response(true, { message: 'Product removed from inventory' }));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/auth/register', authLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Please check your details'));
    }

    const { name, email, phone, password, city } = parsed.data;
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json(response(false, null, 'An account already exists with that email'));
    }

    const user = await User.create({
      name, email, phone: phone || null, passwordHash: await hashPassword(password), city,
    });
    const token = createToken(user);
    res.status(201).json(response(true, {
      token,
      user: { id: user.id, name: user.name, email: user.email, city: user.city, role: user.role },
    }));
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json(response(false, null, 'An account already exists with that email'));
    }
    next(error);
  }
});

app.post('/api/v1/auth/login', authLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, 'Enter a valid email and password'));
    }

    const { email, password } = parsed.data;
    const user = await User.findOne({ email });
    if (!user || user.isActive === false || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json(response(false, null, 'Email or password is incorrect'));
    }

    res.json(response(true, {
      token: createToken(user),
      user: { id: user.id, name: user.name, email: user.email, city: user.city, role: user.role },
    }));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/auth/password-reset/request', authLimiter, async (req, res, next) => {
  try {
    const parsed = resetRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, 'Enter a valid email address'));
    }

    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
    if (process.env.NODE_ENV === 'production' && !smtpConfigured) {
      return res.status(503).json(response(false, null, 'Password reset email is not configured. Please contact support'));
    }

    const user = await User.findOne({ email: parsed.data.email });
    let developmentToken;
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      await User.updateOne(
        { _id: user._id },
        { $set: { resetToken: tokenHash, resetExpires: new Date(Date.now() + 30 * 60 * 1000) } },
      );

      if (smtpConfigured) {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT || 587) === 465,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
        });
        const resetUrl = `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/?resetToken=${encodeURIComponent(token)}`;
        await transporter.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: user.email,
          subject: 'Reset your RentEase password',
          text: `Reset your RentEase password within 30 minutes: ${resetUrl}`,
        });
      } else {
        developmentToken = token;
      }
    }

    res.json(response(true, {
      message: 'If an account exists, password reset instructions have been sent',
      ...(developmentToken ? { developmentToken } : {}),
    }));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/auth/password-reset', async (req, res, next) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, 'Use a valid reset link and a password with at least 8 characters'));
    }

    const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex');
    const user = await User.findOne({ resetToken: tokenHash, resetExpires: { $gt: new Date() } });
    if (!user) {
      return res.status(400).json(response(false, null, 'This reset link is invalid or has expired'));
    }

    await User.updateOne(
      { _id: user._id },
      {
        $set: { passwordHash: await hashPassword(parsed.data.password) },
        $inc: { tokenVersion: 1 },
        $unset: { resetToken: 1, resetExpires: 1 },
      },
    );
    res.json(response(true, { message: 'Password updated successfully' }));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/auth/logout', requireAuth, async (req, res, next) => {
  try {
    await User.updateOne({ _id: req.user.sub }, { $inc: { tokenVersion: 1 } });
    res.json(response(true, { message: 'Signed out successfully' }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/users/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.sub);
    if (!user) return res.status(404).json(response(false, null, 'User not found'));
    res.json(response(true, {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      city: user.city,
      role: user.role,
      savedAddresses: user.savedAddresses,
    }));
  } catch (error) {
    next(error);
  }
});

app.patch('/api/v1/users/me', requireAuth, async (req, res, next) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check your profile details'));
    }
    const user = await User.findById(req.user.sub);
    if (!user) return res.status(404).json(response(false, null, 'User not found'));
    user.name = parsed.data.name;
    user.phone = parsed.data.phone || null;
    user.city = parsed.data.city;
    const addresses = parsed.data.savedAddresses.map((address, index) => ({
      ...address,
      isDefault: address.isDefault || (index === 0 && !parsed.data.savedAddresses.some(item => item.isDefault)),
    }));
    let defaultChosen = false;
    user.savedAddresses = addresses.map(address => {
      const isDefault = address.isDefault && !defaultChosen;
      if (isDefault) defaultChosen = true;
      return { ...address, isDefault };
    });
    await user.save();
    res.json(response(true, {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      city: user.city,
      role: user.role,
      savedAddresses: user.savedAddresses,
    }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/service-areas', async (_req, res, next) => {
  try {
    const serviceAreas = await ServiceArea.find({ isActive: true }).sort({ city: 1 }).lean();
    res.json(response(true, serviceAreas.map(area => ({ id: area._id.toString(), city: area.city }))));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/notifications', requireAuth, async (req, res, next) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user.sub }).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.countDocuments({ userId: req.user.sub, readAt: null }),
    ]);
    res.json(response(true, {
      unreadCount,
      items: notifications.map(item => ({ ...item, id: item._id.toString() })),
    }));
  } catch (error) {
    next(error);
  }
});

app.patch('/api/v1/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json(response(false, null, 'Invalid notification identifier'));
    }
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.sub },
      { $set: { readAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!notification) return res.status(404).json(response(false, null, 'Notification not found'));
    res.json(response(true, { id: notification.id, readAt: notification.readAt }));
  } catch (error) {
    next(error);
  }
});

app.patch('/api/v1/notifications/read-all', requireAuth, async (req, res, next) => {
  try {
    await Notification.updateMany(
      { userId: req.user.sub, readAt: null },
      { $set: { readAt: new Date() } },
    );
    res.json(response(true, { message: 'Notifications marked as read' }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/dashboard', requireAuth, async (req, res, next) => {
  try {
    const now = new Date();
    const [rentals, deliveries, maintenanceRequests] = await Promise.all([
      Rental.find({ userId: req.user.sub, status: { $in: ['ACTIVE', 'RETURN_REQUESTED'] } })
        .populate('productId', 'name image')
        .sort({ createdAt: -1 })
        .lean(),
      Delivery.find({
        userId: req.user.sub,
        scheduledAt: { $gte: now },
        status: { $in: ['SCHEDULED', 'IN_TRANSIT'] },
      })
        .populate({ path: 'rentalId', populate: { path: 'productId', select: 'name image' } })
        .sort({ scheduledAt: 1 })
        .limit(5)
        .lean(),
      MaintenanceRequest.find({
        userId: req.user.sub,
        status: { $in: ['OPEN', 'IN_PROGRESS'] },
      })
        .populate({ path: 'rentalId', populate: { path: 'productId', select: 'name' } })
        .sort({ openedAt: -1 })
        .limit(5)
        .lean(),
    ]);

    res.json(response(true, {
      activeRentals: rentals.map(rental => ({
        id: rental._id.toString(),
        product: rental.productId,
        monthlyPrice: rental.monthlyPrice,
        status: rental.status,
        startDate: rental.startDate,
        endDate: rental.endDate,
      })),
      upcomingDeliveries: deliveries.map(delivery => ({
        id: delivery._id.toString(),
        kind: delivery.kind || 'DELIVERY',
        scheduledAt: delivery.scheduledAt,
        status: delivery.status,
        address: delivery.address,
        product: delivery.rentalId?.productId,
      })),
      maintenanceRequests: maintenanceRequests.map(request => ({
        id: request._id.toString(),
        title: request.title,
        status: request.status,
        openedAt: request.openedAt,
        product: request.rentalId?.productId,
      })),
    }));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/orders', requireAuth, async (req, res, next) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check your delivery and rental details'));
  }

  const deliveryAt = new Date(parsed.data.delivery.scheduledAt);
  if (deliveryAt <= new Date()) {
    return res.status(400).json(response(false, null, 'Choose a future delivery date and time'));
  }

  const productsById = new Map();
  const requestedIds = [...new Set(parsed.data.items.map(item => item.productId))];
  try {
    const products = await Product.find({ _id: { $in: requestedIds }, isActive: true });
    for (const product of products) productsById.set(product.id, product);
  } catch (error) {
    return next(error);
  }
  if (productsById.size !== requestedIds.length) {
    return res.status(400).json(response(false, null, 'One or more selected products are no longer available'));
  }
  try {
    const configuredServiceAreas = await ServiceArea.exists({});
    if (configuredServiceAreas && !await ServiceArea.exists({ city: parsed.data.delivery.city, isActive: true })) {
      return res.status(400).json(response(false, null, `Delivery is not currently available in ${parsed.data.delivery.city}`));
    }
  } catch (error) {
    return next(error);
  }
  const unsupportedCityProduct = parsed.data.items
    .map(item => productsById.get(item.productId))
    .find(product => product.serviceCities?.length && !product.serviceCities.includes(parsed.data.delivery.city));
  if (unsupportedCityProduct) {
    return res.status(400).json(response(false, null, `${unsupportedCityProduct.name} is not available in ${parsed.data.delivery.city}`));
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
  let order;
  const rentals = [];
  const reservations = [];
  const deliveries = [];
  const monthlyTotal = parsed.data.items.reduce((sum, item) => (
    sum + productsById.get(item.productId).price * item.quantity
  ), 0);
  const depositTotal = parsed.data.items.reduce((sum, item) => (
    sum + productsById.get(item.productId).deposit * item.quantity
  ), 0);

  try {
    if (parsed.data.delivery.phone !== undefined) {
      await User.updateOne(
        { _id: req.user.sub },
        { $set: { phone: parsed.data.delivery.phone || null } },
      );
    }
    order = await Order.create({
      userId: req.user.sub,
      deliveryAddress: parsed.data.delivery.address,
      city: parsed.data.delivery.city,
      deliveryAt,
      monthlyTotal,
      depositTotal,
    });

    for (const item of parsed.data.items) {
      const product = productsById.get(item.productId);
      const endDate = addMonths(deliveryAt, item.tenureMonths);
      for (let unit = 0; unit < item.quantity; unit += 1) {
        const rental = await Rental.create({
          userId: req.user.sub,
          orderId: order.id,
          productId: product.id,
          status: 'PENDING',
          startDate: deliveryAt,
          endDate,
          tenureMonths: item.tenureMonths,
          monthlyPrice: product.price,
          deposit: product.deposit,
        });
        rentals.push(rental);

        const reserved = await reserveProductUnit({
          productId: product.id,
          userId: req.user.sub,
          rentalId: rental.id,
          startDate: deliveryAt,
          endDate,
          expiresAt,
        });
        if (!reserved) {
          throw clientError(409, `${product.name} is no longer available for those dates`);
        }
        reservations.push({ productId: product.id, rentalId: rental.id });
      }
    }

    const rentalIds = rentals.map(rental => rental.id);
    await Delivery.insertMany(rentals.map(rental => {
      const product = productsById.get(rental.productId.toString());
      return {
        userId: req.user.sub,
        vendorId: product.ownerId,
        rentalId: rental.id,
        kind: 'DELIVERY',
        city: parsed.data.delivery.city,
        scheduledAt: deliveryAt,
        status: 'SCHEDULED',
        address: parsed.data.delivery.address,
      };
    }));

    for (const reservation of reservations) {
      const result = await Product.updateOne(
        { _id: reservation.productId, 'reservations.rentalId': reservation.rentalId },
        { $set: { 'reservations.$.status': 'CONFIRMED', 'reservations.$.expiresAt': null } },
      );
      if (result.modifiedCount !== 1) {
        throw new Error('Could not confirm an inventory reservation');
      }
    }

    const activated = await Rental.updateMany(
      { _id: { $in: rentalIds }, status: 'PENDING' },
      { $set: { status: 'ACTIVE' } },
    );
    if (activated.modifiedCount !== rentals.length) {
      throw new Error('Could not activate all rentals');
    }
    order.rentalIds = rentalIds;
    order.status = 'CONFIRMED';
    await order.save();
    await createNotification({
      userId: req.user.sub,
      type: 'ORDER',
      title: 'Rental order confirmed',
      message: `Order ${order.id} is confirmed. Your delivery is scheduled for ${deliveryAt.toLocaleString()}.`,
      link: '/rentals',
      dedupeKey: `order-confirmed-${order.id}`,
    });

    res.status(201).json(response(true, {
      orderId: order.id,
      status: order.status,
      rentalIds,
      monthlyTotal,
      depositTotal,
    }));
  } catch (error) {
    try {
      await removeReservations(reservations);
      const rentalIds = rentals.map(rental => rental.id);
      await Promise.all([
        Rental.deleteMany({ _id: { $in: rentalIds } }),
        Delivery.deleteMany({ rentalId: { $in: rentalIds } }),
        order ? Order.deleteOne({ _id: order.id }) : Promise.resolve(),
      ]);
    } catch (rollbackError) {
      console.error('Checkout rollback failed', {
        timestamp: new Date().toISOString(),
        userId: req.user.sub,
        orderId: order?.id,
        message: rollbackError.message,
      });
      return next(rollbackError);
    }
    if (error.status) {
      return res.status(error.status).json(response(false, null, error.message));
    }
    next(error);
  }
});

app.get('/api/v1/orders', requireAuth, async (req, res, next) => {
  try {
    const orders = await Order.find({ userId: req.user.sub })
      .populate({ path: 'rentalIds', populate: { path: 'productId', select: 'name image' } })
      .sort({ createdAt: -1 })
      .lean();
    res.json(response(true, orders.map(order => ({ ...order, id: order._id.toString() }))));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/rentals', requireAuth, async (req, res, next) => {
  try {
    const rentals = await Rental.find({ userId: req.user.sub })
      .populate('productId', 'name image')
      .sort({ createdAt: -1 })
      .lean();
    res.json(response(true, rentals.map(rental => ({ ...rental, id: rental._id.toString() }))));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/rentals/:id/extend', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json(response(false, null, 'Invalid rental identifier'));
    }
    const parsed = extendRentalSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check the extension period'));
    }
    const rental = await Rental.findOne({ _id: req.params.id, userId: req.user.sub, status: 'ACTIVE' });
    if (!rental) return res.status(404).json(response(false, null, 'Active rental not found'));
    const previousEnd = rental.endDate;
    const newEnd = addMonths(previousEnd, parsed.data.additionalMonths);
    const overlaps = {
      $size: {
        $filter: {
          input: { $ifNull: ['$reservations', []] },
          as: 'booking',
          cond: {
            $and: [
              { $lt: ['$$booking.startDate', newEnd] },
              { $gt: ['$$booking.endDate', previousEnd] },
              { $ne: ['$$booking.rentalId', rental._id] },
              {
                $or: [
                  { $eq: ['$$booking.status', 'CONFIRMED'] },
                  {
                    $and: [
                      { $eq: ['$$booking.status', 'PENDING'] },
                      { $gt: ['$$booking.expiresAt', new Date()] },
                    ],
                  },
                ],
              },
            ],
          },
        },
      },
    };
    const reserved = await Product.updateOne(
      { _id: rental.productId, 'reservations.rentalId': rental._id, $expr: { $lt: [overlaps, '$stock'] } },
      { $set: { 'reservations.$.endDate': newEnd } },
    );
    if (reserved.modifiedCount !== 1) {
      return res.status(409).json(response(false, null, 'This item is not available for the requested extension'));
    }
    try {
      rental.endDate = newEnd;
      rental.tenureMonths += parsed.data.additionalMonths;
      await rental.save();
    } catch (error) {
      await Product.updateOne(
        { _id: rental.productId, 'reservations.rentalId': rental._id },
        { $set: { 'reservations.$.endDate': previousEnd } },
      );
      throw error;
    }
    await createNotification({
      userId: req.user.sub,
      type: 'RENTAL',
      title: 'Rental extension confirmed',
      message: `Your rental is now scheduled to end on ${newEnd.toLocaleDateString()}.`,
      link: '/rentals',
    });
    res.json(response(true, { id: rental.id, endDate: rental.endDate, tenureMonths: rental.tenureMonths }));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/rentals/:id/return', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json(response(false, null, 'Invalid rental identifier'));
    }
    const rental = await Rental.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.sub, status: 'ACTIVE' },
      { $set: { status: 'RETURN_REQUESTED' } },
      { returnDocument: 'after' },
    );
    if (!rental) return res.status(404).json(response(false, null, 'Active rental not found'));
    let pickup;
    try {
      const [product, order] = await Promise.all([
        Product.findById(rental.productId).select('ownerId').lean(),
        Order.findById(rental.orderId).select('deliveryAddress city').lean(),
      ]);
      pickup = await Delivery.create({
        userId: req.user.sub,
        vendorId: product?.ownerId || null,
        rentalId: rental.id,
        kind: 'PICKUP',
        city: order?.city || 'Bengaluru',
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: 'SCHEDULED',
        address: order?.deliveryAddress || '',
      });
      await createNotification({
        userId: req.user.sub,
        type: 'RENTAL',
        title: 'Return request received',
        message: 'Your vendor will confirm a pickup time for the rental.',
        link: '/rentals',
      });
    } catch (error) {
      if (pickup) await Delivery.deleteOne({ _id: pickup._id });
      await Rental.updateOne({ _id: rental._id, status: 'RETURN_REQUESTED' }, { $set: { status: 'ACTIVE' } });
      throw error;
    }
    res.json(response(true, { id: rental.id, status: rental.status, pickupId: pickup.id, pickupAt: pickup.scheduledAt }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/vendor/deliveries', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    const filter = req.user.role === 'PLATFORM_ADMIN' ? {} : { vendorId: req.user.sub };
    const deliveries = await Delivery.find(filter)
      .populate('userId', 'name phone')
      .populate({ path: 'rentalId', populate: { path: 'productId', select: 'name image' } })
      .sort({ scheduledAt: 1 })
      .limit(100)
      .lean();
    res.json(response(true, deliveries.map(delivery => ({
      id: delivery._id.toString(),
      kind: delivery.kind || 'DELIVERY',
      status: delivery.status,
      scheduledAt: delivery.scheduledAt,
      address: delivery.address,
      city: delivery.city || '',
      customer: delivery.userId?.name || 'Customer',
      phone: delivery.userId?.phone || '',
      rentalId: delivery.rentalId?._id?.toString(),
      product: delivery.rentalId?.productId?.name || 'Rental item',
    }))));
  } catch (error) {
    next(error);
  }
});

app.patch('/api/v1/vendor/deliveries/:id', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json(response(false, null, 'Invalid delivery identifier'));
    }
    const parsed = deliveryUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check the delivery update'));
    }
    const filter = { _id: req.params.id };
    if (req.user.role === 'VENDOR_ADMIN') filter.vendorId = req.user.sub;
    const delivery = await Delivery.findOne(filter);
    if (!delivery) return res.status(404).json(response(false, null, 'Delivery not found'));

    if (parsed.data.scheduledAt) {
      const nextTime = new Date(parsed.data.scheduledAt);
      if (nextTime <= new Date()) {
        return res.status(400).json(response(false, null, 'Choose a future schedule'));
      }
      const conflicts = delivery.vendorId && await Delivery.exists({
        _id: { $ne: delivery._id },
        vendorId: delivery.vendorId,
        status: { $in: ['SCHEDULED', 'IN_TRANSIT'] },
        scheduledAt: { $gte: new Date(nextTime.getTime() - 90 * 60 * 1000), $lte: new Date(nextTime.getTime() + 90 * 60 * 1000) },
      });
      if (conflicts) return res.status(409).json(response(false, null, 'This vendor already has a job near that time'));
      const serviceArea = await ServiceArea.findOne({ city: delivery.city, isActive: true }).lean();
      if (serviceArea) {
        const indiaHour = Number(new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          hourCycle: 'h23',
        }).format(nextTime));
        if (indiaHour < serviceArea.deliveryStartHour || indiaHour >= serviceArea.deliveryEndHour) {
          return res.status(400).json(response(false, null, `Choose a time between ${serviceArea.deliveryStartHour}:00 and ${serviceArea.deliveryEndHour}:00`));
        }
      }
      delivery.scheduledAt = nextTime;
    }
    if (parsed.data.status) {
      const allowedStatuses = {
        SCHEDULED: ['IN_TRANSIT', 'DELIVERED', 'CANCELLED'],
        IN_TRANSIT: ['DELIVERED', 'CANCELLED'],
      };
      if (!allowedStatuses[delivery.status]?.includes(parsed.data.status)) {
        return res.status(409).json(response(false, null, `Cannot change ${delivery.status.toLowerCase()} to ${parsed.data.status.toLowerCase()}`));
      }
      delivery.status = parsed.data.status;
    }
    await delivery.save();
    if (delivery.kind === 'PICKUP' && delivery.status === 'DELIVERED') {
      const rental = await Rental.findOneAndUpdate(
        { _id: delivery.rentalId, userId: delivery.userId, status: 'RETURN_REQUESTED' },
        { $set: { status: 'RETURNED' } },
        { returnDocument: 'after' },
      );
      if (rental) {
        await Product.updateOne(
          { _id: rental.productId, 'reservations.rentalId': rental._id },
          { $set: { 'reservations.$.status': 'RELEASED' } },
        );
      }
    } else if (delivery.kind === 'PICKUP' && delivery.status === 'CANCELLED') {
      await Rental.updateOne(
        { _id: delivery.rentalId, status: 'RETURN_REQUESTED' },
        { $set: { status: 'ACTIVE' } },
      );
    } else if (delivery.kind === 'DELIVERY' && delivery.status === 'CANCELLED') {
      const rental = await Rental.findOneAndUpdate(
        { _id: delivery.rentalId, status: 'ACTIVE' },
        { $set: { status: 'CANCELLED' } },
        { returnDocument: 'after' },
      );
      if (rental) {
        await Product.updateOne(
          { _id: rental.productId, 'reservations.rentalId': rental._id },
          { $set: { 'reservations.$.status': 'RELEASED' } },
        );
        const remainingRentals = await Rental.exists({
          orderId: rental.orderId,
          status: { $in: ['ACTIVE', 'RETURN_REQUESTED', 'PENDING'] },
        });
        if (!remainingRentals) await Order.updateOne({ _id: rental.orderId }, { $set: { status: 'CANCELLED' } });
      }
    }
    await createNotification({
      userId: delivery.userId,
      type: 'DELIVERY',
      title: delivery.kind === 'PICKUP' ? 'Pickup schedule updated' : 'Delivery schedule updated',
      message: `${delivery.kind === 'PICKUP' ? 'Pickup' : 'Delivery'} is ${delivery.status.toLowerCase().replace('_', ' ')} for ${delivery.scheduledAt.toLocaleString()}.`,
      link: '/rentals',
    });
    res.json(response(true, { id: delivery.id, status: delivery.status, scheduledAt: delivery.scheduledAt }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/disputes', requireAuth, async (req, res, next) => {
  try {
    let filter = {};
    if (req.user.role === 'RENTER') filter.userId = req.user.sub;
    if (req.user.role === 'VENDOR_ADMIN') {
      const products = await Product.find({ ownerId: req.user.sub }).select('_id').lean();
      const rentals = await Rental.find({ productId: { $in: products.map(product => product._id) } }).select('_id').lean();
      filter.rentalId = { $in: rentals.map(rental => rental._id) };
    }
    const disputes = await Dispute.find(filter)
      .populate('userId', 'name email')
      .populate({ path: 'rentalId', populate: { path: 'productId', select: 'name' } })
      .sort({ createdAt: -1 })
      .lean();
    res.json(response(true, disputes.map(dispute => ({ ...dispute, id: dispute._id.toString() }))));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/disputes', requireAuth, requireRole('RENTER'), async (req, res, next) => {
  try {
    const parsed = disputeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check the dispute details'));
    }
    const rental = await Rental.findOne({ _id: parsed.data.rentalId, userId: req.user.sub });
    if (!rental) return res.status(404).json(response(false, null, 'Choose one of your rentals'));
    const dispute = await Dispute.create({ ...parsed.data, userId: req.user.sub });
    await createNotification({
      userId: req.user.sub,
      type: 'DISPUTE',
      title: 'Case submitted',
      message: 'Your issue was sent to our support team for review.',
      link: '/rentals',
    });
    res.status(201).json(response(true, { id: dispute.id, status: dispute.status }));
  } catch (error) {
    next(error);
  }
});

app.patch('/api/v1/disputes/:id', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json(response(false, null, 'Invalid dispute identifier'));
    }
    const parsed = disputeUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check the case update'));
    }
    const dispute = await Dispute.findById(req.params.id).populate('rentalId');
    if (!dispute) return res.status(404).json(response(false, null, 'Case not found'));
    if (req.user.role === 'VENDOR_ADMIN') {
      const product = await Product.findById(dispute.rentalId.productId);
      if (!product || !canManageProduct(req.user, product)) {
        return res.status(403).json(response(false, null, 'You can only manage cases for your inventory'));
      }
    }
    dispute.status = parsed.data.status;
    dispute.resolution = parsed.data.resolution;
    dispute.resolvedBy = ['RESOLVED', 'REJECTED'].includes(parsed.data.status) ? req.user.sub : null;
    await dispute.save();
    await createNotification({
      userId: dispute.userId,
      type: 'DISPUTE',
      title: 'Case status updated',
      message: parsed.data.resolution || `Your case is now ${parsed.data.status.toLowerCase().replace('_', ' ')}.`,
      link: '/rentals',
    });
    res.json(response(true, { id: dispute.id, status: dispute.status }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/maintenance', requireAuth, async (req, res, next) => {
  try {
    let filter = {};
    if (req.user.role === 'RENTER') {
      filter.userId = req.user.sub;
    } else if (req.user.role === 'VENDOR_ADMIN') {
      const ownedProducts = await Product.find({ ownerId: req.user.sub }).select('_id').lean();
      const rentals = await Rental.find({ productId: { $in: ownedProducts.map(product => product._id) } }).select('_id').lean();
      filter.rentalId = { $in: rentals.map(rental => rental._id) };
    }
    const requests = await MaintenanceRequest.find(filter)
      .populate('userId', 'name email')
      .populate({ path: 'rentalId', populate: { path: 'productId', select: 'name image' } })
      .sort({ openedAt: -1 })
      .lean();
    res.json(response(true, requests.map(request => ({ ...request, id: request._id.toString() }))));
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/maintenance', requireAuth, requireRole('RENTER'), async (req, res, next) => {
  try {
    const parsed = maintenanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check the maintenance request'));
    }
    const rental = await Rental.findOne({
      _id: parsed.data.rentalId,
      userId: req.user.sub,
      status: 'ACTIVE',
    });
    if (!rental) return res.status(404).json(response(false, null, 'Choose one of your active rentals'));
    const request = await MaintenanceRequest.create({
      ...parsed.data,
      userId: req.user.sub,
    });
    await createNotification({
      userId: req.user.sub,
      type: 'MAINTENANCE',
      title: 'Maintenance request received',
      message: `Your request “${request.title}” was submitted.`,
      link: '/rentals',
    });
    res.status(201).json(response(true, { id: request.id, status: request.status, title: request.title }));
  } catch (error) {
    next(error);
  }
});

app.patch('/api/v1/maintenance/:id/status', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json(response(false, null, 'Invalid maintenance request identifier'));
    }
    const parsed = maintenanceStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, 'Choose a valid maintenance status'));
    }
    const request = await MaintenanceRequest.findById(req.params.id).populate('rentalId');
    if (!request) return res.status(404).json(response(false, null, 'Maintenance request not found'));
    if (req.user.role === 'VENDOR_ADMIN') {
      const product = await Product.findById(request.rentalId.productId);
      if (!product || !canManageProduct(req.user, product)) {
        return res.status(403).json(response(false, null, 'You can only manage requests for your inventory'));
      }
    }
    request.status = parsed.data.status;
    await request.save();
    await createNotification({
      userId: request.userId,
      type: 'MAINTENANCE',
      title: 'Maintenance request updated',
      message: `${request.title}: ${request.status.toLowerCase().replace('_', ' ')}.`,
      link: '/rentals',
    });
    res.json(response(true, { id: request.id, status: request.status }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/admin/users', requireAuth, requireRole('PLATFORM_ADMIN'), async (_req, res, next) => {
  try {
    const users = await User.find({})
      .select('name email phone city role isActive createdAt')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json(response(true, users.map(user => ({ ...user, isActive: user.isActive !== false, id: user._id.toString() }))));
  } catch (error) {
    next(error);
  }
});

app.patch('/api/v1/admin/users/:id', requireAuth, requireRole('PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json(response(false, null, 'Invalid user identifier'));
    }
    const parsed = adminUserUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check the account update'));
    }
    if (req.params.id === req.user.sub && (parsed.data.isActive === false || (parsed.data.role && parsed.data.role !== 'PLATFORM_ADMIN'))) {
      return res.status(400).json(response(false, null, 'You cannot remove your own platform administrator access'));
    }
    const user = await User.findByIdAndUpdate(req.params.id, { $set: parsed.data }, { returnDocument: 'after' })
      .select('name email role isActive');
    if (!user) return res.status(404).json(response(false, null, 'User not found'));
    if (parsed.data.isActive === false || parsed.data.role) {
      await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
    }
    res.json(response(true, { id: user.id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/admin/service-areas', requireAuth, requireRole('PLATFORM_ADMIN'), async (_req, res, next) => {
  try {
    const areas = await ServiceArea.find({}).sort({ city: 1 }).lean();
    res.json(response(true, areas.map(area => ({ ...area, id: area._id.toString() }))));
  } catch (error) {
    next(error);
  }
});

app.put('/api/v1/admin/service-areas/:id', requireAuth, requireRole('PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    const parsed = serviceAreaSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(response(false, null, parsed.error.issues[0]?.message || 'Check the service area details'));
    }
    const filter = req.params.id === 'new'
      ? { city: parsed.data.city }
      : mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id } : null;
    if (!filter) return res.status(400).json(response(false, null, 'Invalid service area identifier'));
    const area = await ServiceArea.findOneAndUpdate(
      filter,
      { $set: parsed.data },
      { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    res.json(response(true, { id: area.id, city: area.city, isActive: area.isActive, deliveryStartHour: area.deliveryStartHour, deliveryEndHour: area.deliveryEndHour }));
  } catch (error) {
    if (error.code === 11000) return res.status(409).json(response(false, null, 'That city already has a service area'));
    next(error);
  }
});

app.get('/api/v1/admin/reports', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'PLATFORM_ADMIN';
    const products = await Product.find(isAdmin ? {} : { ownerId: req.user.sub }).select('_id').lean();
    const rentals = await Rental.find({ productId: { $in: products.map(product => product._id) } }).select('_id').lean();
    const rentalIds = rentals.map(rental => rental._id);
    const rentalScope = isAdmin ? {} : { _id: { $in: rentalIds } };
    const confirmedOrders = await Order.find({
      ...(isAdmin ? {} : { rentalIds: { $in: rentalIds } }),
      status: 'CONFIRMED',
    }).select('_id').lean();
    const confirmedOrderIds = confirmedOrders.map(order => order._id);
    const [rentalValues, rentalStatuses, deliveryStatuses, disputeStatuses, maintenanceOpen] = await Promise.all([
      Rental.aggregate([
        { $match: { ...rentalScope, orderId: { $in: confirmedOrderIds } } },
        { $group: { _id: null, monthlyValue: { $sum: '$monthlyPrice' }, deposits: { $sum: '$deposit' } } },
      ]),
      Rental.aggregate([{ $match: rentalScope }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Delivery.aggregate([
        ...(isAdmin ? [] : [{ $match: { rentalId: { $in: rentalIds } } }]),
        { $group: { _id: { kind: '$kind', status: '$status' }, count: { $sum: 1 } } },
      ]),
      Dispute.aggregate([
        ...(isAdmin ? [] : [{ $match: { rentalId: { $in: rentalIds } } }]),
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      MaintenanceRequest.countDocuments({ rentalId: { $in: rentalIds }, status: { $in: ['OPEN', 'IN_PROGRESS'] } }),
    ]);
    res.json(response(true, {
      orders: confirmedOrders.length,
      monthlyValue: rentalValues[0]?.monthlyValue || 0,
      deposits: rentalValues[0]?.deposits || 0,
      rentals: Object.fromEntries(rentalStatuses.map(row => [row._id, row.count])),
      deliveries: deliveryStatuses.map(row => ({ kind: row._id.kind || 'DELIVERY', status: row._id.status, count: row.count })),
      disputes: Object.fromEntries(disputeStatuses.map(row => [row._id, row.count])),
      openMaintenance: maintenanceOpen,
    }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/admin/overview', requireAuth, requireRole('VENDOR_ADMIN', 'PLATFORM_ADMIN'), async (req, res, next) => {
  try {
    const productFilter = req.user.role === 'PLATFORM_ADMIN'
      ? { isActive: true }
      : { ownerId: req.user.sub, isActive: true };
    const ownedProducts = await Product.find(productFilter).select('_id').lean();
    const productIds = ownedProducts.map(product => product._id);
    const rentalScope = req.user.role === 'PLATFORM_ADMIN' ? {} : { productId: { $in: productIds } };
    const rentals = await Rental.find(rentalScope).select('_id').lean();
    const rentalIds = rentals.map(rental => rental._id);
    const maintenanceScope = req.user.role === 'PLATFORM_ADMIN' ? {} : { rentalId: { $in: rentalIds } };
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5, 1);
    sixMonthsAgo.setHours(0, 0, 0, 0);
    const [activeRentals, monthlyRent, openRequests, inventory, monthRows, deliveries] = await Promise.all([
      Rental.countDocuments({ ...rentalScope, status: { $in: ['ACTIVE', 'RETURN_REQUESTED'] } }),
      Rental.aggregate([{ $match: { ...rentalScope, status: { $in: ['ACTIVE', 'RETURN_REQUESTED'] } } }, { $group: { _id: null, total: { $sum: '$monthlyPrice' } } }]),
      MaintenanceRequest.countDocuments({ ...maintenanceScope, status: { $in: ['OPEN', 'IN_PROGRESS'] } }),
      Product.aggregate([{ $match: { _id: { $in: productIds }, isActive: true } }, { $group: { _id: null, units: { $sum: '$stock' } } }]),
      Rental.aggregate([
        { $match: { ...rentalScope, createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            monthlyValue: { $sum: '$monthlyPrice' },
            rentals: { $sum: 1 },
          },
        },
      ]),
      Delivery.find({
        ...(req.user.role === 'PLATFORM_ADMIN' ? {} : { rentalId: { $in: rentalIds } }),
        scheduledAt: { $gte: new Date() },
        status: { $in: ['SCHEDULED', 'IN_TRANSIT'] },
      })
        .populate('userId', 'name')
        .populate({ path: 'rentalId', populate: { path: 'productId', select: 'name' } })
        .sort({ scheduledAt: 1 })
        .limit(5)
        .lean(),
    ]);
    const inventoryUnits = inventory[0]?.units || 0;
    const activeCount = activeRentals;
    const months = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(1);
      date.setHours(0, 0, 0, 0);
      date.setMonth(date.getMonth() - offset);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const row = monthRows.find(item => item._id === key);
      months.push({
        month: date.toLocaleString('en', { month: 'short' }),
        monthlyValue: row?.monthlyValue || 0,
        rentals: row?.rentals || 0,
      });
    }
    res.json(response(true, {
      activeRentals: activeRentals,
      monthlyRevenue: monthlyRent[0]?.total || 0,
      utilizationRate: inventoryUnits ? Math.min(100, Math.round((activeCount / inventoryUnits) * 100)) : 0,
      openRequests,
      inventoryUnits,
      monthlyValueByMonth: months,
      upcomingDeliveries: deliveries.map(delivery => ({
        id: delivery._id.toString(),
        scheduledAt: delivery.scheduledAt,
        customerName: delivery.userId?.name || 'Customer',
        address: delivery.address,
        productName: delivery.rentalId?.productId?.name || 'Rental item',
      })),
    }));
  } catch (error) {
    next(error);
  }
});

app.use((_req, res) => {
  res.status(404).json(response(false, null, 'Route not found'));
});

app.use((error, _req, res, _next) => {
  console.error('API error', { timestamp: new Date().toISOString(), message: error.message });
  res.status(500).json(response(false, null, 'Something went wrong. Please try again.'));
});

export async function start() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required to start the API');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters');
  }
  await mongoose.connect(process.env.DATABASE_URL);
  await recoverInterruptedCheckouts();
  await ensureNotificationIndexes();
  await runScheduledReminders();
  const reminderTimer = setInterval(async () => {
    try {
      await Promise.all([recoverInterruptedCheckouts(), runScheduledReminders()]);
    } catch (error) {
      console.error('Scheduled recovery or reminders failed', {
        timestamp: new Date().toISOString(),
        message: error.message,
      });
    }
  }, 60 * 1000);
  reminderTimer.unref();
  app.listen(port, () => {
    console.log(`RentEase API listening on http://localhost:${port}`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start().catch(error => {
    console.error('Unable to start RentEase API', { timestamp: new Date().toISOString(), message: error.message });
    process.exitCode = 1;
  });
}
