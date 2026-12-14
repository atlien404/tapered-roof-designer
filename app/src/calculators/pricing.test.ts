import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultPricing, priceLines } from './pricing.ts';

const line = (qty: number, priceId = 'board') => ({
  id: priceId,
  priceId,
  label: 'Boards',
  qty,
  unit: 'each',
  note: '',
});

test('markup, margin, and tax update the customer total', () => {
  const pricing = defaultPricing();
  pricing.unitCosts.board = 10;
  pricing.markupPct = 10;
  const marked = priceLines({
    materials: [line(10)],
    pricing,
    laborSquares: 0,
    laborRate: 0,
    disposalSquares: 0,
  });
  assert.equal(marked.materialsTotal, 100);
  assert.equal(marked.markupAmount, 10);
  assert.equal(marked.total, 110);

  pricing.markupMode = 'margin';
  const margin = priceLines({
    materials: [line(10)],
    pricing,
    laborSquares: 0,
    laborRate: 0,
    disposalSquares: 0,
  });
  assert.ok(Math.abs(margin.total - 100 / 0.9) < 1e-9);

  pricing.markupMode = 'markup';
  pricing.taxPct = 8;
  pricing.taxOn = 'total';
  const taxed = priceLines({
    materials: [line(10)],
    pricing,
    laborSquares: 0,
    laborRate: 0,
    disposalSquares: 0,
  });
  assert.ok(Math.abs(taxed.tax - 8.8) < 1e-9);
  assert.ok(Math.abs(taxed.total - 118.8) < 1e-9);
});

test('tax on materials leaves labor untaxed, and unit cost changes flow through', () => {
  const pricing = defaultPricing();
  pricing.unitCosts.board = 8;
  pricing.taxPct = 10;
  pricing.taxOn = 'materials';
  const result = priceLines({
    materials: [line(10)],
    pricing,
    laborSquares: 2,
    laborRate: 10,
    disposalSquares: 2,
  });
  pricing.disposalPerSquare = 5;
  const withDisposal = priceLines({
    materials: [line(10)],
    pricing,
    laborSquares: 2,
    laborRate: 10,
    disposalSquares: 2,
  });
  assert.equal(result.materialsTotal, 80);
  assert.equal(result.labor, 20);
  assert.equal(result.tax, 8);
  assert.equal(result.total, 108);
  assert.equal(withDisposal.disposal, 10);
  assert.equal(withDisposal.total, 118);

  pricing.unitCosts.board = 9;
  const repriced = priceLines({
    materials: [line(10)],
    pricing,
    laborSquares: 2,
    laborRate: 10,
    disposalSquares: 2,
  });
  assert.equal(repriced.materialsTotal, 90);
  assert.equal(repriced.total, 129);
});

test('a zero quantity does not invent cost', () => {
  const pricing = defaultPricing();
  pricing.unitCosts.board = 50;
  const result = priceLines({
    materials: [line(0)],
    pricing,
    laborSquares: 0,
    laborRate: 40,
  });
  assert.equal(result.total, 0);
});
