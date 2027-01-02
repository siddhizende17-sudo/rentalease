import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkoutSchema,
  profileSchema,
  productSchema,
  serviceAreaSchema,
} from '../src/validators.js';

const validCheckout = {
  items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1, tenureMonths: 6 }],
  delivery: {
    address: '42 Validation Test Road',
    city: 'Bengaluru',
    scheduledAt: '2027-01-05T10:00:00.000Z',
  },
};

const validProduct = {
  name: 'Rental chair',
  category: 'Furniture',
  type: 'Living room',
  price: 400,
  deposit: 200,
  image: 'https://example.com/chair.jpg',
  stock: 1,
};

test('checkout validation accepts valid item quantities and normalizes address text', () => {
  const parsed = checkoutSchema.safeParse({
    ...validCheckout,
    delivery: { ...validCheckout.delivery, address: '  42 Validation Test Road  ' },
  });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.delivery.address, '42 Validation Test Road');
});

test('checkout validation rejects unsupported tenure and excessive quantity', () => {
  assert.equal(checkoutSchema.safeParse({
    ...validCheckout,
    items: [{ ...validCheckout.items[0], tenureMonths: 2 }],
  }).success, false);
  assert.equal(checkoutSchema.safeParse({
    ...validCheckout,
    items: [{ ...validCheckout.items[0], quantity: 21 }],
  }).success, false);
});

test('profile validation rejects more than ten saved locations', () => {
  const savedAddresses = Array.from({ length: 11 }, (_, index) => ({
    label: `Home ${index}`,
    address: '42 Validation Test Road',
    city: 'Bengaluru',
    isDefault: index === 0,
  }));
  assert.equal(profileSchema.safeParse({
    name: 'Test User',
    city: 'Bengaluru',
    savedAddresses,
  }).success, false);
});

test('service-area hours require a closing time after opening time', () => {
  const result = serviceAreaSchema.safeParse({
    city: 'Bengaluru',
    isActive: true,
    deliveryStartHour: 18,
    deliveryEndHour: 18,
  });
  assert.equal(result.success, false);
});

test('product images accept HTTP URLs and bounded raster image uploads only', () => {
  assert.equal(productSchema.safeParse(validProduct).success, true);
  assert.equal(productSchema.safeParse({
    ...validProduct,
    image: `https://example.com/${'a'.repeat(3000)}.webp`,
  }).success, true);
  assert.equal(productSchema.safeParse({
    ...validProduct,
    image: `data:image/webp;base64,${'a'.repeat(900 * 1024)}`,
  }).success, true);
  assert.equal(productSchema.safeParse({
    ...validProduct,
    image: 'data:image/svg+xml;base64,YQ==',
  }).success, false);
  assert.equal(productSchema.safeParse({
    ...validProduct,
    image: `data:image/png;base64,${'a'.repeat(2 * 1024 * 1024)}`,
  }).success, false);
});
