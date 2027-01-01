import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {
  createToken,
  hashPassword,
  loginSchema,
  registerSchema,
  verifyPassword,
} from '../src/auth.js';

test('register schema validates and normalizes account details', () => {
  const result = registerSchema.safeParse({
    name: ' Aarav Mehta ',
    email: ' AARAV@Example.com ',
    password: 'StrongPass123',
    city: ' Bengaluru ',
  });
  assert.equal(result.success, true);
  assert.equal(result.data.email, 'aarav@example.com');
});

test('register schema rejects weak passwords', () => {
  const result = registerSchema.safeParse({
    name: 'Aarav',
    email: 'aarav@example.com',
    password: 'short',
    city: 'Bengaluru',
  });
  assert.equal(result.success, false);
});

test('login schema normalizes email', () => {
  const result = loginSchema.safeParse({ email: ' Aarav@Example.com ', password: 'StrongPass123' });
  assert.equal(result.success, true);
  assert.equal(result.data.email, 'aarav@example.com');
});

test('password hashing and verification work', async () => {
  const hash = await hashPassword('StrongPass123');
  assert.notEqual(hash, 'StrongPass123');
  assert.equal(await verifyPassword('StrongPass123', hash), true);
  assert.equal(await verifyPassword('WrongPassword', hash), false);
});

test('JWT contains user identity and session version', () => {
  process.env.JWT_SECRET = 'test-secret-with-enough-length';
  const token = createToken({ id: 'user-1', tokenVersion: 3 });
  assert.deepEqual(
    (({ sub, tokenVersion }) => ({ sub, tokenVersion }))(jwt.verify(token, process.env.JWT_SECRET)),
    { sub: 'user-1', tokenVersion: 3 },
  );
});
