import 'dotenv/config';
import mongoose from 'mongoose';
import { app } from '../src/index.js';
import { createToken } from '../src/auth.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Rental from '../src/models/Rental.js';
import Delivery from '../src/models/Delivery.js';
import Order from '../src/models/Order.js';
import Notification from '../src/models/Notification.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('The load test cannot run with NODE_ENV=production');
}

const loadDatabaseUrl = process.env.LOAD_TEST_DATABASE_URL || (() => {
  if (!process.env.DATABASE_URL) {
    throw new Error('Set DATABASE_URL or LOAD_TEST_DATABASE_URL before running the load test');
  }
  const url = new URL(process.env.DATABASE_URL);
  const sourceName = decodeURIComponent(url.pathname.slice(1));
  if (!sourceName) {
    throw new Error('DATABASE_URL must include a database name to derive the load-test database');
  }
  url.pathname = `/${sourceName.replace(/[_-]loadtest$/i, '')}_loadtest`;
  return url.toString();
})();
const databaseName = decodeURIComponent(new URL(loadDatabaseUrl).pathname.slice(1));
if (!/(?:^|[_-])(?:load)?test(?:$|[_-])/i.test(databaseName)) {
  throw new Error('LOAD_TEST_DATABASE_URL must use a database name containing "test" or "loadtest"');
}

const readBoundedInteger = (name, fallback, minimum, maximum) => {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}`);
  }
  return value;
};
const catalogRequests = readBoundedInteger('LOAD_TEST_CATALOG_REQUESTS', 5000, 30, 10000);
const catalogConcurrency = readBoundedInteger('LOAD_TEST_CATALOG_CONCURRENCY', 50, 1, 100);
const checkoutConcurrency = 12;
const checkoutRounds = readBoundedInteger('LOAD_TEST_CHECKOUT_ROUNDS', 5, 1, 20);
const checkoutRequests = checkoutConcurrency * checkoutRounds;
const availableStock = readBoundedInteger('LOAD_TEST_AVAILABLE_STOCK', 4, 1, checkoutConcurrency - 1);
const percentile = (values, fraction) => {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.ceil(sorted.length * fraction) - 1]);
};
const summarize = (durations, elapsedMs, requests) => ({
  requests,
  p50Ms: percentile(durations, 0.5),
  p95Ms: percentile(durations, 0.95),
  maxMs: Math.round(Math.max(...durations)),
  throughputPerSecond: Number((requests / (elapsedMs / 1000)).toFixed(1)),
});

await mongoose.connect(loadDatabaseUrl);
const unique = new mongoose.Types.ObjectId().toString();
const users = [];
let products = [];
let server;

try {
  const createdUsers = await User.create(Array.from({ length: checkoutRequests }, (_, index) => ({
    name: `Load Test Renter ${index + 1}`,
    email: `load-${unique}-${index}@example.test`,
    passwordHash: 'load-test-only',
    city: 'Bengaluru',
  })));
  users.push(...createdUsers);
  products = await Product.create(Array.from({ length: checkoutRounds }, (_, round) => ({
    slug: `load-test-${unique}-${round}`,
    name: `Temporary Load Test Product ${round + 1}`,
    category: 'Furniture',
    type: 'Test',
    price: 100,
    deposit: 50,
    image: 'https://example.test/load-test.jpg',
    stock: availableStock,
    serviceCities: ['Bengaluru'],
  })));

  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const catalogLoad = async () => {
    let nextCatalogRequest = 0;
    const durations = [];
    const startedAt = performance.now();
    await Promise.all(Array.from({ length: Math.min(catalogConcurrency, catalogRequests) }, async () => {
      while (nextCatalogRequest < catalogRequests) {
        nextCatalogRequest += 1;
        const started = performance.now();
        const response = await fetch(`${baseUrl}/api/v1/products`);
        if (!response.ok) throw new Error(`Catalog request failed with status ${response.status}`);
        const data = await response.json();
        if (!data.success || !data.data.some(item => item.id === products[0].id)) {
          throw new Error('Catalog response did not include the load-test product');
        }
        durations.push(performance.now() - started);
      }
    }));
    return { durations, elapsedMs: performance.now() - startedAt };
  };
  const checkoutLoad = async () => {
    const deliveryAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    deliveryAt.setHours(10, 0, 0, 0);
    const startedAt = performance.now();
    const results = await Promise.all(users.map(async (user, index) => {
      const product = products[Math.floor(index / checkoutConcurrency)];
      const started = performance.now();
      const response = await fetch(`${baseUrl}/api/v1/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${createToken(user)}`,
        },
        body: JSON.stringify({
          items: [{ productId: product.id, quantity: 1, tenureMonths: 3 }],
          delivery: {
            address: '25 Load Test Road, Bengaluru',
            city: 'Bengaluru',
            scheduledAt: deliveryAt.toISOString(),
          },
        }),
      });
      return { status: response.status, durationMs: performance.now() - started };
    }));
    return { results, elapsedMs: performance.now() - startedAt };
  };
  const [catalog, checkout] = await Promise.all([catalogLoad(), checkoutLoad()]);
  const accepted = checkout.results.filter(result => result.status === 201).length;
  const rejected = checkout.results.filter(result => result.status === 409).length;
  const expectedAccepted = availableStock * checkoutRounds;
  const expectedConflicts = (checkoutConcurrency - availableStock) * checkoutRounds;
  if (accepted !== expectedAccepted || rejected !== expectedConflicts) {
    throw new Error(`Expected ${expectedAccepted} accepted and ${expectedConflicts} inventory conflicts; received ${JSON.stringify(checkout.results)}`);
  }

  console.log(JSON.stringify({
    database: databaseName,
    workload: {
      catalogRequests,
      catalogConcurrency,
      checkoutRounds,
      checkoutRequests,
      checkoutsPerProduct: checkoutConcurrency,
      availableStockPerProduct: availableStock,
    },
    catalog: summarize(catalog.durations, catalog.elapsedMs, catalogRequests),
    checkout: {
      ...summarize(checkout.results.map(result => result.durationMs), checkout.elapsedMs, checkoutRequests),
      accepted,
      inventoryConflicts: rejected,
    },
  }, null, 2));
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  if (users.length) {
    const userIds = users.map(user => user._id);
    const rentalIds = await Rental.distinct('_id', { userId: { $in: userIds } });
    if (rentalIds.length) {
      await Product.updateMany(
        { 'reservations.rentalId': { $in: rentalIds } },
        { $pull: { reservations: { rentalId: { $in: rentalIds } } } },
      );
    }
    await Promise.all([
      Delivery.deleteMany({ userId: { $in: userIds } }),
      Rental.deleteMany({ userId: { $in: userIds } }),
      Order.deleteMany({ userId: { $in: userIds } }),
      Notification.deleteMany({ userId: { $in: userIds } }),
      User.deleteMany({ _id: { $in: userIds } }),
    ]);
  }
  if (products.length) await Product.deleteMany({ _id: { $in: products.map(product => product._id) } });
  await mongoose.disconnect();
}
