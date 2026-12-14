import { test } from 'node:test';
import assert from 'node:assert/strict';
import { age, parseDuration } from './time.ts';

test('age is kubectl style', () => {
  const ago = (s: number) => new Date(Date.now() - s * 1000);
  assert.equal(age(ago(5)), '5s');
  assert.equal(age(ago(125)), '2m');
  assert.equal(age(ago(3 * 3600)), '3h');
  assert.equal(age(ago(2 * 86400)), '2d');
  assert.equal(age(undefined), '');
});

test('parseDuration reads s, m, h and d', () => {
  assert.equal(parseDuration('30s'), 30);
  assert.equal(parseDuration('10m'), 600);
  assert.equal(parseDuration('2h'), 7200);
  assert.throws(() => parseDuration('2w'), /invalid duration/);
});
