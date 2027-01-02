import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { app } from '../src/index.js';
import { createToken } from '../src/auth.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Rental from '../src/models/Rental.js';
import Delivery from '../src/models/Delivery.js';
import MaintenanceRequest from '../src/models/MaintenanceRequest.js';
import Order from '../src/models/Order.js';

test('product management, checkout, rentals, and maintenance persist end to end', {
  skip: !process.env.DATABASE_URL,
}, async () => {
  process.env.JWT_SECRET ||= 'integration-test-secret-at-least-32-chars';
  await mongoose.connect(process.env.DATABASE_URL);
  const unique = new mongoose.Types.ObjectId().toString();
  const users = [];
  const products = [];
  let server;

  try {
    const [vendor, otherVendor, renter] = await User.create([
      { name: 'Phase Three Vendor', email: `vendor-${unique}@example.com`, passwordHash: 'integration-test-hash', city: 'Bengaluru', role: 'VENDOR_ADMIN' },
      { name: 'Other Vendor', email: `other-${unique}@example.com`, passwordHash: 'integration-test-hash', city: 'Bengaluru', role: 'VENDOR_ADMIN' },
      { name: 'Phase Three Renter', email: `renter-${unique}@example.com`, passwordHash: 'integration-test-hash', city: 'Bengaluru' },
    ]);
    users.push(vendor, otherVendor, renter);
    const tokens = new Map(users.map(user => [user.id, createToken(user)]));
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const address = server.address();
    const request = async (url, user, method = 'GET', body) => fetch(`http://127.0.0.1:${address.port}${url}`, {
      method,
      headers: {
        Authorization: `Bearer ${tokens.get(user.id)}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const createResponse = await request('/api/v1/products', vendor, 'POST', {
      name: 'Integration Rental Chair',
      category: 'Furniture',
      type: 'Seating',
      price: 400,
      deposit: 200,
      image: `data:image/webp;base64,${'A'.repeat(1024 * 1024 + 1000)}`,
      stock: 1,
      serviceCities: ['Bengaluru'],
    });
    assert.equal(createResponse.status, 201);
    const createdProduct = (await createResponse.json()).data;
    assert.equal(createdProduct.image.length, 'data:image/webp;base64,'.length + 1024 * 1024 + 1000);
    products.push(createdProduct.id);

    const forbiddenUpdate = await request(`/api/v1/products/${createdProduct.id}`, otherVendor, 'PATCH', { price: 450 });
    assert.equal(forbiddenUpdate.status, 403);
    const updateResponse = await request(`/api/v1/products/${createdProduct.id}`, vendor, 'PATCH', { price: 450 });
    assert.equal(updateResponse.status, 200);
    assert.equal((await updateResponse.json()).data.price, 450);

    const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const checkoutBody = {
      items: [{ productId: createdProduct.id, quantity: 1, tenureMonths: 3 }],
      delivery: { address: '42 Integration Test Road', city: 'Bengaluru', phone: '9876543210', scheduledAt },
    };
    const rejectedCity = await request('/api/v1/orders', renter, 'POST', {
      ...checkoutBody,
      delivery: { ...checkoutBody.delivery, city: 'Mumbai' },
    });
    assert.equal(rejectedCity.status, 400);

    const checkoutResponse = await request('/api/v1/orders', renter, 'POST', checkoutBody);
    assert.equal(checkoutResponse.status, 201);
    const checkout = (await checkoutResponse.json()).data;
    const [order, rental, delivery] = await Promise.all([
      Order.findById(checkout.orderId).lean(),
      Rental.findById(checkout.rentalIds[0]).lean(),
      Delivery.findOne({ rentalId: checkout.rentalIds[0] }).lean(),
    ]);
    assert.equal(order.status, 'CONFIRMED');
    assert.equal(order.monthlyTotal, 450);
    assert.equal(rental.status, 'ACTIVE');
    assert.equal(rental.tenureMonths, 3);
    assert.equal(delivery.status, 'SCHEDULED');
    assert.equal((await User.findById(renter.id).lean()).phone, '9876543210');

    const extensionResponse = await request(`/api/v1/rentals/${rental._id}/extend`, renter, 'POST', { additionalMonths: 1 });
    assert.equal(extensionResponse.status, 200);
    assert.equal((await extensionResponse.json()).data.tenureMonths, 4);

    const maintenanceResponse = await request('/api/v1/maintenance', renter, 'POST', {
      rentalId: rental._id.toString(),
      title: 'Chair needs adjustment',
      description: 'The left armrest is loose and needs tightening.',
    });
    assert.equal(maintenanceResponse.status, 201);
    const maintenance = (await maintenanceResponse.json()).data;
    const startWork = await request(`/api/v1/maintenance/${maintenance.id}/status`, vendor, 'PATCH', { status: 'IN_PROGRESS' });
    assert.equal(startWork.status, 200);
    const resolveWork = await request(`/api/v1/maintenance/${maintenance.id}/status`, vendor, 'PATCH', { status: 'RESOLVED' });
    assert.equal(resolveWork.status, 200);
    assert.equal((await MaintenanceRequest.findById(maintenance.id).lean()).status, 'RESOLVED');

    const returnResponse = await request(`/api/v1/rentals/${rental._id}/return`, renter, 'POST', {});
    assert.equal(returnResponse.status, 200);
    assert.equal((await Rental.findById(rental._id).lean()).status, 'RETURN_REQUESTED');

    const archiveProduct = await Product.create({
      slug: `archive-test-${unique}`,
      name: 'Archive integration item',
      category: 'Furniture',
      type: 'Test',
      price: 100,
      deposit: 50,
      image: 'https://example.com/archive.jpg',
      stock: 1,
      ownerId: vendor._id,
    });
    products.push(archiveProduct.id);
    const archiveResponse = await request(`/api/v1/products/${archiveProduct.id}`, vendor, 'DELETE');
    assert.equal(archiveResponse.status, 200);
    assert.equal((await Product.findById(archiveProduct.id).lean()).isActive, false);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (users.length) {
      const userIds = users.map(user => user._id);
      const rentals = await Rental.find({ userId: { $in: userIds } }).select('_id').lean();
      const rentalIds = rentals.map(rental => rental._id);
      await Promise.all([
        MaintenanceRequest.deleteMany({ userId: { $in: userIds } }),
        Delivery.deleteMany({ userId: { $in: userIds } }),
        Rental.deleteMany({ userId: { $in: userIds } }),
        Order.deleteMany({ userId: { $in: userIds } }),
        Product.deleteMany({ _id: { $in: products } }),
        User.deleteMany({ _id: { $in: userIds } }),
      ]);
      if (rentalIds.length) await Product.updateMany({}, { $pull: { reservations: { rentalId: { $in: rentalIds } } } });
    }
    await mongoose.disconnect();
  }
});
