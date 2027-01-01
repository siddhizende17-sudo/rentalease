import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { app, recoverInterruptedCheckouts, runScheduledReminders } from '../src/index.js';
import { createToken } from '../src/auth.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Rental from '../src/models/Rental.js';
import Delivery from '../src/models/Delivery.js';
import Order from '../src/models/Order.js';
import Notification from '../src/models/Notification.js';
import ServiceArea from '../src/models/ServiceArea.js';
import Dispute from '../src/models/Dispute.js';

test('Phase 4 scheduling, profile, notifications, service areas, reports, disputes, and recovery', {
  skip: !process.env.DATABASE_URL,
}, async () => {
  process.env.JWT_SECRET ||= 'integration-test-secret-at-least-32-chars';
  await mongoose.connect(process.env.DATABASE_URL);
  const unique = new mongoose.Types.ObjectId().toString();
  const users = [];
  const productIds = [];
  const serviceAreaIds = [];
  let server;

  try {
    const [admin, vendor, anotherVendor, renter, disabledUser] = await User.create([
      { name: 'Phase Four Admin', email: `admin-${unique}@example.com`, passwordHash: 'integration-test-hash', city: 'Bengaluru', role: 'PLATFORM_ADMIN' },
      { name: 'Phase Four Vendor', email: `vendor-${unique}@example.com`, passwordHash: 'integration-test-hash', city: 'Bengaluru', role: 'VENDOR_ADMIN' },
      { name: 'Other Phase Four Vendor', email: `other-vendor-${unique}@example.com`, passwordHash: 'integration-test-hash', city: 'Bengaluru', role: 'VENDOR_ADMIN' },
      { name: 'Phase Four Renter', email: `renter-${unique}@example.com`, passwordHash: 'integration-test-hash', city: 'Bengaluru' },
      { name: 'Disabled Phase Four User', email: `disabled-${unique}@example.com`, passwordHash: 'integration-test-hash', city: 'Bengaluru' },
    ]);
    users.push(admin, vendor, anotherVendor, renter, disabledUser);
    const tokens = new Map(users.map(user => [user.id, createToken(user)]));
    const product = await Product.create({
      slug: `phase-four-${unique}`,
      name: 'Phase Four Scheduling Product',
      category: 'Furniture',
      type: 'Chair',
      price: 500,
      deposit: 250,
      image: 'https://example.com/phase-four.jpg',
      stock: 1,
      ownerId: vendor._id,
      serviceCities: ['Bengaluru'],
    });
    productIds.push(product.id);
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const address = server.address();
    const request = async (path, user, method = 'GET', body) => fetch(`http://127.0.0.1:${address.port}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${tokens.get(user.id)}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const profileResponse = await request('/api/v1/users/me', renter);
    assert.equal(profileResponse.status, 200);
    const saveProfile = await request('/api/v1/users/me', renter, 'PATCH', {
      name: renter.name,
      phone: '9876543210',
      city: 'Bengaluru',
      savedAddresses: [
        { label: 'Home', address: '21 Phase Four Test Avenue', city: 'Bengaluru', isDefault: true },
        { label: 'Office', address: '88 Phase Four Business Road', city: 'Bengaluru', isDefault: false },
      ],
    });
    assert.equal(saveProfile.status, 200);
    assert.equal((await saveProfile.json()).data.savedAddresses.length, 2);

    const newAreaResponse = await request('/api/v1/admin/service-areas/new', admin, 'PUT', {
      city: `Phase ${unique.slice(0, 5)}`,
      isActive: true,
      deliveryStartHour: 8,
      deliveryEndHour: 18,
    });
    assert.equal(newAreaResponse.status, 200);
    const newArea = (await newAreaResponse.json()).data;
    serviceAreaIds.push(newArea.id);
    const publicAreas = await request('/api/v1/service-areas', renter);
    assert.ok((await publicAreas.json()).data.some(area => area.id === newArea.id));

    const deliveryAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const orderResponse = await request('/api/v1/orders', renter, 'POST', {
      items: [{ productId: product.id, quantity: 1, tenureMonths: 3 }],
      delivery: { address: '21 Phase Four Test Avenue', city: 'Bengaluru', scheduledAt: deliveryAt.toISOString() },
    });
    assert.equal(orderResponse.status, 201);
    const order = (await orderResponse.json()).data;
    const rental = await Rental.findById(order.rentalIds[0]);
    const delivery = await Delivery.findOne({ rentalId: rental._id, kind: 'DELIVERY' });
    assert.equal(delivery.vendorId.toString(), vendor.id);

    const anotherVendorJobs = await request('/api/v1/vendor/deliveries', anotherVendor);
    assert.equal((await anotherVendorJobs.json()).data.length, 0);
    const unauthorizedSchedule = await request(`/api/v1/vendor/deliveries/${delivery.id}`, anotherVendor, 'PATCH', {
      status: 'IN_TRANSIT',
    });
    assert.equal(unauthorizedSchedule.status, 404);

    const scheduledTime = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    scheduledTime.setUTCHours(5, 30, 0, 0);
    const scheduleResponse = await request(`/api/v1/vendor/deliveries/${delivery.id}`, vendor, 'PATCH', {
      scheduledAt: scheduledTime.toISOString(),
    });
    assert.equal(scheduleResponse.status, 200);
    const inTransit = await request(`/api/v1/vendor/deliveries/${delivery.id}`, vendor, 'PATCH', { status: 'IN_TRANSIT' });
    assert.equal(inTransit.status, 200);

    const returnRequest = await request(`/api/v1/rentals/${rental.id}/return`, renter, 'POST', {});
    assert.equal(returnRequest.status, 200);
    const pickup = await Delivery.findById((await returnRequest.json()).data.pickupId);
    assert.equal(pickup.kind, 'PICKUP');
    const pickupAt = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);
    pickupAt.setUTCHours(7, 30, 0, 0);
    const conflictingPickup = new Date(scheduledTime.getTime() + 60 * 60 * 1000);
    const conflictResponse = await request(`/api/v1/vendor/deliveries/${pickup.id}`, vendor, 'PATCH', {
      scheduledAt: conflictingPickup.toISOString(),
    });
    assert.equal(conflictResponse.status, 409);
    const delivered = await request(`/api/v1/vendor/deliveries/${delivery.id}`, vendor, 'PATCH', { status: 'DELIVERED' });
    assert.equal(delivered.status, 200);
    const reschedulePickup = await request(`/api/v1/vendor/deliveries/${pickup.id}`, vendor, 'PATCH', {
      scheduledAt: pickupAt.toISOString(),
    });
    assert.equal(reschedulePickup.status, 200);
    await request(`/api/v1/vendor/deliveries/${pickup.id}`, vendor, 'PATCH', { status: 'IN_TRANSIT' });
    const confirmPickup = await request(`/api/v1/vendor/deliveries/${pickup.id}`, vendor, 'PATCH', { status: 'DELIVERED' });
    assert.equal(confirmPickup.status, 200);
    assert.equal((await Rental.findById(rental.id)).status, 'RETURNED');
    const releasedProduct = await Product.findById(product.id).lean();
    assert.equal(releasedProduct.reservations.find(item => item.rentalId.toString() === rental.id).status, 'RELEASED');
    const overlappingRebook = await request('/api/v1/orders', renter, 'POST', {
      items: [{ productId: product.id, quantity: 1, tenureMonths: 3 }],
      delivery: { address: '21 Phase Four Test Avenue', city: 'Bengaluru', scheduledAt: deliveryAt.toISOString() },
    });
    assert.equal(overlappingRebook.status, 201);

    const disputeResponse = await request('/api/v1/disputes', renter, 'POST', {
      rentalId: rental.id,
      title: 'Report a damaged chair',
      description: 'The chair arrived with a damaged arm and needs review.',
    });
    assert.equal(disputeResponse.status, 201);
    const disputeId = (await disputeResponse.json()).data.id;
    const resolveDispute = await request(`/api/v1/disputes/${disputeId}`, vendor, 'PATCH', {
      status: 'RESOLVED',
      resolution: 'Replacement approved for this rental.',
    });
    assert.equal(resolveDispute.status, 200);
    assert.equal((await Dispute.findById(disputeId)).status, 'RESOLVED');

    const reminderTime = new Date(Date.now() + 12 * 60 * 60 * 1000);
    await Delivery.updateOne({ _id: delivery._id }, { $set: { scheduledAt: reminderTime, status: 'SCHEDULED' } });
    await Rental.updateOne({ _id: rental._id }, { $set: { status: 'ACTIVE', endDate: reminderTime } });
    await runScheduledReminders(new Date());
    await runScheduledReminders(new Date());
    const notificationsResponse = await request('/api/v1/notifications', renter);
    const notifications = (await notificationsResponse.json()).data;
    assert.ok(notifications.unreadCount >= 4);
    assert.ok(notifications.items.some(item => item.dedupeKey === `delivery-reminder-${delivery.id}`));
    const reminder = notifications.items.find(item => item.dedupeKey === `delivery-reminder-${delivery.id}`);
    const markRead = await request(`/api/v1/notifications/${reminder.id}/read`, renter, 'PATCH', {});
    assert.equal(markRead.status, 200);
    assert.ok((await Notification.findById(reminder.id)).readAt);

    const reports = await request('/api/v1/admin/reports', admin);
    assert.equal(reports.status, 200);
    assert.ok((await reports.json()).data.orders >= 1);
    const usersResponse = await request('/api/v1/admin/users', admin);
    assert.equal(usersResponse.status, 200);
    const deactivate = await request(`/api/v1/admin/users/${disabledUser.id}`, admin, 'PATCH', { isActive: false });
    assert.equal(deactivate.status, 200);
    const disabledAccess = await request('/api/v1/users/me', disabledUser);
    assert.equal(disabledAccess.status, 401);
    const inactiveArea = await request(`/api/v1/admin/service-areas/${newArea.id}`, admin, 'PUT', {
      city: newArea.city,
      isActive: false,
      deliveryStartHour: 8,
      deliveryEndHour: 18,
    });
    assert.equal(inactiveArea.status, 200);

    const staleOrder = await Order.create({
      userId: renter._id,
      status: 'PENDING',
      deliveryAddress: '99 Stale Checkout Road',
      city: 'Bengaluru',
      deliveryAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      monthlyTotal: 500,
      depositTotal: 250,
      createdAt: new Date(Date.now() - 30 * 60 * 1000),
    });
    const staleRental = await Rental.create({
      userId: renter._id,
      orderId: staleOrder._id,
      productId: product._id,
      status: 'ACTIVE',
      startDate: new Date(),
      endDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      tenureMonths: 2,
      monthlyPrice: 500,
      deposit: 250,
    });
    await Product.updateOne({ _id: product._id }, { $push: { reservations: {
      rentalId: staleRental._id,
      userId: renter._id,
      startDate: staleRental.startDate,
      endDate: staleRental.endDate,
      status: 'CONFIRMED',
      expiresAt: null,
    } } });
    const recovery = await recoverInterruptedCheckouts(new Date());
    assert.ok(recovery.cleanedOrders >= 1);
    assert.equal(await Order.exists({ _id: staleOrder._id }), null);
    assert.equal(await Rental.exists({ _id: staleRental._id }), null);
    assert.equal((await Product.findById(product.id).lean()).reservations.some(item => item.rentalId.toString() === staleRental.id), false);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (users.length) {
      const userIds = users.map(user => user._id);
      const testRentals = await Rental.find({ userId: { $in: userIds } }).select('_id').lean();
      const rentalIds = testRentals.map(item => item._id);
      await Promise.all([
        Notification.deleteMany({ userId: { $in: userIds } }),
        Dispute.deleteMany({ userId: { $in: userIds } }),
        Delivery.deleteMany({ userId: { $in: userIds } }),
        Rental.deleteMany({ userId: { $in: userIds } }),
        Order.deleteMany({ userId: { $in: userIds } }),
        Product.deleteMany({ _id: { $in: productIds } }),
        User.deleteMany({ _id: { $in: userIds } }),
        ServiceArea.deleteMany({ _id: { $in: serviceAreaIds } }),
      ]);
      if (rentalIds.length) await Product.updateMany({}, { $pull: { reservations: { rentalId: { $in: rentalIds } } } });
    }
    await mongoose.disconnect();
  }
});
