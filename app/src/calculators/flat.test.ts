import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultFlatInput, flatQuantities } from './flat.ts';

test('TPO rolls, seam fasteners, and insulation boards use the editable rates', () => {
  const input = defaultFlatInput('tpo');
  input.areaSqFt = 1000;
  input.perimeterLf = 140;
  input.rollCoverageSqFt = 1000;
  input.membraneWastePct = 15;
  input.fastenerWastePct = 0;
  input.insulationWastePct = 0;
  input.insulationLayers = [{ id: 'a', thicknessIn: 2 }];
  input.edgeWastePct = 0;
  input.flashingLf = 40;
  input.flashingWastePct = 0;
  input.walkpadCount = 4;

  const lines = Object.fromEntries(flatQuantities(input).map((line) => [line.id, line.qty]));
  assert.equal(lines['flat.membraneRoll'], 2);
  assert.equal(lines['flat.fastener'], Math.ceil(1000 / 9.5));
  assert.equal(lines['flat.plate'], lines['flat.fastener']);
  assert.equal(lines['flat.insulBoard.2'], 32);
  assert.equal(lines['flat.insulFastener'], 32 * 8);
  assert.equal(lines['flat.edgeMetal'], 14);
  assert.equal(lines['flat.flashing'], 40);
  assert.equal(lines['flat.walkpad'], 4);
  assert.equal(lines['flat.seamTape'], undefined);
});

test('fully adhered TPO uses adhesive instead of seam fasteners', () => {
  const input = defaultFlatInput('tpo');
  input.attachment = 'fully-adhered';
  input.areaSqFt = 500;
  input.bondingCoverageSqFtPerGal = 50;
  input.insulationLayers = [];
  input.edgeMetal = false;
  const lines = flatQuantities(input);
  assert.equal(lines.find((line) => line.id === 'flat.membraneAdhesive')?.qty, 10);
  assert.equal(lines.some((line) => line.id === 'flat.fastener'), false);
});

test('EPDM ballast, tape, and primer follow the estimate rates', () => {
  const input = defaultFlatInput('epdm');
  input.attachment = 'ballasted';
  input.areaSqFt = 2000;
  input.ballastPsf = 10;
  input.membraneWastePct = 0;
  input.insulationLayers = [];
  input.edgeMetal = false;
  input.rollWidthFt = 10;
  input.lapFt = 0.5;
  const lines = Object.fromEntries(flatQuantities(input).map((line) => [line.id, line]));
  assert.equal(lines['flat.ballast'].qty, 10);
  assert.equal(lines['flat.seamTape'].qty, Math.ceil(2000 / 9.5 / 100));
  assert.equal(lines['flat.primer'].qty, Math.ceil(2000 / 9.5 / 300));
  assert.match(lines['flat.ballast'].note, /Estimate/);
});

test('mod-bit counts base and cap and skips single-ply fasteners when torched', () => {
  const input = defaultFlatInput('modbit');
  input.areaSqFt = 250;
  input.rollCoverageSqFt = 100;
  input.membraneWastePct = 0;
  input.insulationLayers = [];
  input.edgeMetal = false;
  input.insulationAttach = 'adhesive';
  const lines = flatQuantities(input);
  assert.equal(lines.find((line) => line.id === 'flat.modbitBase')?.qty, 3);
  assert.equal(lines.find((line) => line.id === 'flat.modbitCap')?.qty, 3);
  assert.equal(lines.some((line) => line.priceId === 'flat.fastener'), false);
});

test('cover board and a second insulation layer add boards', () => {
  const input = defaultFlatInput('pvc');
  input.areaSqFt = 320;
  input.insulationWastePct = 0;
  input.coverWastePct = 0;
  input.coverBoard = true;
  input.insulationLayers = [
    { id: 'a', thicknessIn: 2 },
    { id: 'b', thicknessIn: 1.5 },
  ];
  input.edgeMetal = false;
  input.fastenerWastePct = 0;
  const lines = flatQuantities(input);
  assert.equal(lines.find((line) => line.id === 'flat.insulBoard.2')?.qty, 10);
  assert.equal(lines.find((line) => line.id === 'flat.insulBoard.1.5')?.qty, 10);
  assert.equal(lines.find((line) => line.id === 'flat.coverBoard')?.qty, 10);
  assert.equal(lines.find((line) => line.id === 'flat.insulFastener')?.qty, 160);
});
