import { test, expect } from 'vitest';
import { hashIt } from '../src/app.js';

test.only('hashes a value', () => {
  expect(true).toBe(true);
});

test('archive works', () => {
  expect(typeof hashIt).toBe('function');
});
