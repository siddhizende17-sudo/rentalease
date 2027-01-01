import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { hashPassword } from '../server/src/auth.js';
import Delivery from '../server/src/models/Delivery.js';
import Dispute from '../server/src/models/Dispute.js';
import MaintenanceRequest from '../server/src/models/MaintenanceRequest.js';
import Notification from '../server/src/models/Notification.js';
import Order from '../server/src/models/Order.js';
import Product from '../server/src/models/Product.js';
import Rental from '../server/src/models/Rental.js';
import User from '../server/src/models/User.js';
import { getE2EDatabaseUrl } from './database.js';

const fixtureEmails = ['rentease-e2e-renter@example.test', 'rentease-e2e-admin@example.test'];
const fixtureProductSlug = 'rentease-e2e-accessibility-fixture';

async function cleanFixtures() {
  const users = await User.find({ email: { $in: fixtureEmails } }).select('_id');
  const userIds = users.map(user => user._id);
  if (userIds.length) {
    const rentalIds = await Rental.distinct('_id', { userId: { $in: userIds } });
    if (rentalIds.length) {
      await Product.updateMany(
        { 'reservations.rentalId': { $in: rentalIds } },
        { $pull: { reservations: { rentalId: { $in: rentalIds } } } },
      );
    }
    await Promise.all([
      Delivery.deleteMany({ userId: { $in: userIds } }),
      Dispute.deleteMany({ userId: { $in: userIds } }),
      MaintenanceRequest.deleteMany({ userId: { $in: userIds } }),
      Notification.deleteMany({ userId: { $in: userIds } }),
      Order.deleteMany({ userId: { $in: userIds } }),
      Rental.deleteMany({ userId: { $in: userIds } }),
    ]);
  }
  await Promise.all([
    Product.deleteOne({ slug: fixtureProductSlug }),
    User.deleteMany({ email: { $in: fixtureEmails } }),
  ]);
}

export default async function globalSetup() {
  const databaseUrl = getE2EDatabaseUrl();
  const password = `${randomBytes(24).toString('base64url')}A1!`;
  process.env.DATABASE_URL = databaseUrl;
  process.env.NODE_ENV = 'test';
  process.env.E2E_PASSWORD = password;
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    process.env.JWT_SECRET = randomBytes(32).toString('hex');
  }

  await mongoose.connect(databaseUrl);
  try {
    await cleanFixtures();
    const notificationCollection = await mongoose.connection.db
      .listCollections({ name: Notification.collection.collectionName }, { nameOnly: true })
      .toArray();
    if (!notificationCollection.length) await Notification.createCollection();
    const passwordHash = await hashPassword(password);
    await User.create([
      {
        name: 'Accessibility Renter',
        email: fixtureEmails[0],
        passwordHash,
        city: 'Bengaluru',
        role: 'RENTER',
      },
      {
        name: 'Accessibility Admin',
        email: fixtureEmails[1],
        passwordHash,
        city: 'Bengaluru',
        role: 'PLATFORM_ADMIN',
      },
    ]);
    await Product.create({
      slug: fixtureProductSlug,
      name: 'E2E Accessibility Sofa',
      category: 'Furniture',
      type: 'Living room',
      price: 1200,
      deposit: 1000,
      image: 'https://example.test/e2e-sofa.jpg',
      rating: 4.8,
      stock: 8,
      serviceCities: ['Bengaluru'],
    });
  } catch (error) {
    await cleanFixtures();
    throw error;
  } finally {
    await mongoose.disconnect();
  }

  return async () => {
    await mongoose.connect(databaseUrl);
    try {
      await cleanFixtures();
    } finally {
      await mongoose.disconnect();
    }
  };
}
