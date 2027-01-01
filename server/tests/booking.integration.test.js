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
import Order from '../src/models/Order.js';

test('concurrent checkouts cannot reserve the same final unit twice', {
  skip: !process.env.DATABASE_URL,
}, async () => {
  process.env.JWT_SECRET ||= 'integration-test-secret-at-least-32-chars';
  await mongoose.connect(process.env.DATABASE_URL);
  const unique = new mongoose.Types.ObjectId().toString();
  const email = `booking-${unique}@example.com`;
  let user;
  let product;
  let server;

  try {
    user = await User.create({
      name: 'Booking Integration Test',
      email,
      passwordHash: 'integration-test-hash',
      city: 'Bengaluru',
    });
    product = await Product.create({
      slug: `booking-test-${unique}`,
      name: 'Booking integration item',
      category: 'Furniture',
      type: 'Test',
      price: 100,
      deposit: 50,
      image: 'https://example.com/item.jpg',
      stock: 1,
      isDemo: true,
    });
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const address = server.address();
    const token = createToken(user);
    const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const body = JSON.stringify({
      items: [{ productId: product.id, quantity: 1, tenureMonths: 3 }],
      delivery: { address: '12 Test Street, Bengaluru', city: 'Bengaluru', scheduledAt },
    });
    const makeCheckout = () => fetch(`http://127.0.0.1:${address.port}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body,
    });

    const results = await Promise.all([makeCheckout(), makeCheckout()]);
    assert.deepEqual(results.map(result => result.status).sort(), [201, 409]);
    const [activeCount, confirmedCount] = await Promise.all([
      Rental.countDocuments({ productId: product.id, status: 'ACTIVE' }),
      Order.countDocuments({ userId: user.id, status: 'CONFIRMED' }),
    ]);
    assert.equal(activeCount, 1);
    assert.equal(confirmedCount, 1);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (product) {
      await Promise.all([
        Delivery.deleteMany({ userId: user?._id }),
        Rental.deleteMany({ userId: user?._id }),
        Order.deleteMany({ userId: user?._id }),
        Product.deleteOne({ _id: product._id }),
      ]);
    }
    if (user) await User.deleteOne({ _id: user._id });
    await mongoose.disconnect();
  }
});
