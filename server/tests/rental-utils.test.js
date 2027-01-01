import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonths } from '../src/rental-utils.js';

test('rental month extension clamps to the final day in a shorter month', () => {
  const extended = addMonths(new Date(2027, 0, 31, 10, 30), 1);
  assert.equal(extended.getFullYear(), 2027);
  assert.equal(extended.getMonth(), 1);
  assert.equal(extended.getDate(), 28);
  assert.equal(extended.getHours(), 10);
  assert.equal(extended.getMinutes(), 30);
});

test('rental month extension preserves leap-day month end', () => {
  const extended = addMonths(new Date(2028, 0, 31), 1);
  assert.equal(extended.getMonth(), 1);
  assert.equal(extended.getDate(), 29);
});

test('rental month extension rolls over year boundaries', () => {
  const extended = addMonths(new Date(2027, 10, 30), 2);
  assert.equal(extended.getFullYear(), 2028);
  assert.equal(extended.getMonth(), 0);
  assert.equal(extended.getDate(), 30);
});
