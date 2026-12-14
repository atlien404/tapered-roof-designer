import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD_SLOPES } from '../../../js/panel-series.js';
import {
  FIELD_SLOPE_IN_PER_FT,
  angleBetween,
  asUpVector,
  formatHalfPitch,
  isSteepPitch,
  layFlatDegrees,
  nearestFieldSlope,
  pitchFromDegrees,
  pitchFromRise,
  rollDegrees,
  sightElevationDegrees,
  smoothVector,
  upVectorFromOrientation,
} from './pitch.ts';

const sixTwelveDegrees = (Math.atan(6 / 12) * 180) / Math.PI;

test('angle to pitch matches rise over 12, degrees, and percent', () => {
  const flat = pitchFromDegrees(0);
  assert.equal(flat.label, '0/12');
  assert.equal(flat.risePer12Rounded, 0);
  assert.equal(flat.percent, 0);
  assert.equal(flat.inPerFt, 0);

  const six = pitchFromDegrees(sixTwelveDegrees);
  assert.ok(Math.abs(six.risePer12 - 6) < 1e-9);
  assert.equal(six.risePer12Rounded, 6);
  assert.equal(six.label, '6/12');
  assert.ok(Math.abs(six.percent - 50) < 1e-9);
  assert.ok(Math.abs(six.degrees - sixTwelveDegrees) < 1e-9);

  const fortyFive = pitchFromDegrees(45);
  assert.ok(Math.abs(fortyFive.risePer12 - 12) < 1e-9);
  assert.equal(fortyFive.label, '12/12');
  assert.ok(Math.abs(fortyFive.percent - 100) < 1e-9);

  const quarterInch = pitchFromRise(0.25);
  // 0.25 is a tie between 0/12 and 0.5/12. Ties round half up.
  assert.equal(quarterInch.label, '0.5/12');
  assert.equal(quarterInch.inPerFt, 0.25);
  assert.ok(quarterInch.degrees > 1 && quarterInch.degrees < 1.3);
});

test('X/12 rounds to the nearest half', () => {
  assert.equal(formatHalfPitch(6.24), '6/12');
  assert.equal(formatHalfPitch(6.25), '6.5/12');
  assert.equal(formatHalfPitch(6.74), '6.5/12');
  assert.equal(formatHalfPitch(6.75), '7/12');
  assert.equal(pitchFromDegrees(26).risePer12Rounded, 6);
  assert.equal(isSteepPitch(1.9), false);
  assert.equal(isSteepPitch(2), true);
});

test('field slope snap stays on the factory list', () => {
  assert.deepEqual(
    [...FIELD_SLOPE_IN_PER_FT],
    FIELD_SLOPES.map((slope) => slope.value),
  );
  assert.equal(nearestFieldSlope(0.2), 0.1875);
  assert.equal(nearestFieldSlope(0.3), 0.25);
  assert.equal(nearestFieldSlope(0.4), 0.5);
  assert.equal(nearestFieldSlope(0), 0.125);
});

test('lay-flat angle and sight elevation follow the up vector', () => {
  assert.ok(Math.abs(angleBetween({ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 })) < 1e-9);
  const tilted = { x: 0, y: 0.5, z: Math.sqrt(3) / 2 };
  assert.ok(Math.abs(layFlatDegrees(tilted, null) - 30) < 1e-6);
  assert.ok(Math.abs(layFlatDegrees({ x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: -1 })) < 1e-6);

  const upright = upVectorFromOrientation(90, 0);
  assert.ok(Math.abs(upright.y - 1) < 1e-9);
  assert.ok(Math.abs(sightElevationDegrees(upright)) < 1e-9);
  assert.ok(Math.abs(rollDegrees(upright)) < 1e-9);

  const faceUp = upVectorFromOrientation(0, 0);
  assert.ok(Math.abs(faceUp.z - 1) < 1e-9);
  assert.ok(Math.abs(sightElevationDegrees(faceUp) + 90) < 1e-6);

  const lookUp = { x: 0, y: Math.cos((30 * Math.PI) / 180), z: -Math.sin((30 * Math.PI) / 180) };
  assert.ok(Math.abs(sightElevationDegrees(lookUp) - 30) < 1e-6);

  const flipped = asUpVector({ x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: -1 });
  assert.ok(flipped.z > 0);
});

test('smoothing moves toward the next sample without jumping', () => {
  const next = smoothVector({ x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, 0.25);
  assert.equal(next.y, 0.25);
  assert.equal(next.z, 0.75);
  assert.deepEqual(smoothVector(null, { x: 1, y: 2, z: 3 }, 0.5), { x: 1, y: 2, z: 3 });
});
