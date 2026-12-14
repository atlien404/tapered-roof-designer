import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COMPLEXITY_WASTE,
  defaultResidentialInput,
  pitchFactor,
  planeArea,
  residentialQuantities,
} from './residential.ts';

test('pitch factor turns footprint into roof area', () => {
  assert.equal(pitchFactor(0), 1);
  assert.ok(Math.abs(pitchFactor(6) - Math.sqrt(1.25)) < 1e-12);
  const input = defaultResidentialInput();
  input.planes[0].footprintLengthFt = 40;
  input.planes[0].footprintWidthFt = 28;
  input.planes[0].pitchRise = 6;
  const area = planeArea(input.planes[0]);
  assert.ok(Math.abs(area - 1120 * Math.sqrt(1.25)) < 1e-6);
});

test('measured area ignores pitch, and planes add', () => {
  const input = defaultResidentialInput();
  input.planes = [
    {
      id: 'a',
      name: 'Front',
      pitchRise: 6,
      areaMode: 'measured',
      footprintLengthFt: 10,
      footprintWidthFt: 10,
      measuredSqFt: 1000,
    },
    {
      id: 'b',
      name: 'Rear',
      pitchRise: 8,
      areaMode: 'footprint',
      footprintLengthFt: 20,
      footprintWidthFt: 10,
      measuredSqFt: 0,
    },
  ];
  input.wastePct = 0;
  input.eaveLf = 0;
  input.rakeLf = 0;
  const result = residentialQuantities(input);
  const expected = 1000 + 200 * pitchFactor(8);
  assert.ok(Math.abs(result.areaSqFt - expected) < 1e-6);
  assert.equal(result.lines.find((line) => line.id === 'steep.bundle')?.qty, Math.ceil((expected / 100) * 3));
});

test('simple gable waste, starter, drip edge, valleys, and nails', () => {
  const input = defaultResidentialInput();
  input.planes[0].areaMode = 'measured';
  input.planes[0].measuredSqFt = 1000;
  input.complexity = 'simple';
  input.wastePct = COMPLEXITY_WASTE.simple;
  input.eaveLf = 80;
  input.rakeLf = 40;
  input.hipRidgeLf = 40;
  input.valleyLf = 20;
  input.pipeBoots = 2;
  input.ridgeVentLf = 36;
  const lines = Object.fromEntries(residentialQuantities(input).lines.map((line) => [line.id, line.qty]));
  assert.equal(lines['steep.bundle'], Math.ceil(10 * 3 * 1.1));
  assert.equal(lines['steep.starter'], Math.ceil((120 / 120) * 1.1));
  assert.equal(lines['steep.ridge'], Math.ceil((40 / 25) * 1.1));
  assert.equal(lines['steep.underlayment'], Math.ceil((1000 / 1000) * 1.1));
  assert.equal(lines['steep.iceWater'], Math.ceil(((20 * 3) / 200) * 1.1));
  assert.equal(lines['steep.drip'], Math.ceil((120 / 10) * 1.1));
  assert.equal(lines['steep.valley'], Math.ceil((20 / 10) * 1.1));
  assert.equal(lines['steep.pipeBoot'], 2);
  assert.equal(lines['steep.ridgeVent'], 9);
  assert.equal(lines['steep.nails'], Math.ceil(10 * 2 * 1.1));
  assert.equal(lines['steep.capNails'], Math.ceil(10 * 250 * 1.1));
});

test('turning ice and water off and eave courses on changes only that roll count', () => {
  const input = defaultResidentialInput();
  input.planes[0].areaMode = 'measured';
  input.planes[0].measuredSqFt = 500;
  input.wastePct = 0;
  input.eaveLf = 40;
  input.valleyLf = 10;
  input.iceAndWaterEaveCourses = 2;
  const withEaves = residentialQuantities(input).lines.find((line) => line.id === 'steep.iceWater');
  assert.equal(withEaves?.qty, Math.ceil((10 * 3 + 40 * 3 * 2) / 200));
  input.includeIceAndWater = false;
  assert.equal(residentialQuantities(input).lines.some((line) => line.id === 'steep.iceWater'), false);
});
