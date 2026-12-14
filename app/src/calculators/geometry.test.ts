import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unionPerimeter } from './geometry.ts';

test('perimeter of a rectangle and an L', () => {
  assert.equal(unionPerimeter([{ x: 0, y: 0, w: 100, h: 60 }]), 320);
  assert.equal(
    unionPerimeter([
      { x: 0, y: 0, w: 40, h: 20 },
      { x: 0, y: 20, w: 20, h: 20 },
    ]),
    160,
  );
  assert.equal(
    unionPerimeter([
      { x: 0, y: 0, w: 30, h: 30 },
      { x: 10, y: 10, w: 10, h: 10 },
    ]),
    120,
  );
});
