import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyze } from '../../../js/engine.js';
import { sampleProject } from '../../../js/sample.js';
import { taperQuantityLines } from './taper-quote.ts';
import { defaultPricing, priceLines } from './pricing.ts';

test('taper order lines price panels, fill, and cricket without double counting', () => {
  const lines = taperQuantityLines({
    squares: 10,
    panels: [
      { letter: 'X', order: 4 },
      { letter: 'Y', order: 6 },
    ],
    fillBoards: [{ orderSheets: 3 }],
    baseBoards: [{ orderSheets: 2 }],
    cricket: { panels: [{ order: 5 }], orderBoardFeet: 80 },
  });
  assert.equal(lines.find((line) => line.id === 'taper.panel')?.qty, 10);
  assert.equal(lines.find((line) => line.id === 'taper.fill')?.qty, 3);
  assert.equal(lines.find((line) => line.id === 'taper.base')?.qty, 2);
  assert.equal(lines.find((line) => line.id === 'taper.cricketPanel')?.qty, 5);
  assert.equal(lines.some((line) => line.id === 'taper.cricketBoardFoot'), false);

  const boardFeet = taperQuantityLines({
    squares: 1,
    panels: [],
    fillBoards: [],
    baseBoards: [],
    cricket: { panels: [], orderBoardFeet: 12.34 },
  });
  assert.equal(boardFeet[0].qty, 12.3);
  assert.equal(boardFeet[0].unit, 'board ft');
});

test('the shared engine takeoff prices from order quantity', () => {
  const result = analyze(sampleProject());
  const lines = taperQuantityLines(result);
  const panels = lines.find((line) => line.id === 'taper.panel');
  assert.ok(panels);
  assert.equal(
    panels.qty,
    result.panels.reduce((sum, row) => sum + row.order, 0),
  );
  assert.ok(panels.qty > result.panels.reduce((sum, row) => sum + row.net, 0));
  const pricing = defaultPricing();
  pricing.unitCosts['taper.panel'] = 10;
  pricing.laborTaperPerSquare = 2;
  const priced = priceLines({
    materials: lines.filter((line) => line.priceId === 'taper.panel'),
    pricing,
    laborSquares: result.squares,
    laborRate: pricing.laborTaperPerSquare,
  });
  assert.equal(priced.materialsTotal, panels.qty * 10);
  assert.ok(Math.abs(priced.labor - result.squares * 2) < 1e-9);
  assert.ok(priced.total > priced.materialsTotal);
});
