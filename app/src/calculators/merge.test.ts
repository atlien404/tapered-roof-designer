import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeByUpdatedAt } from './merge.ts';

test('sync keeps the newer job and records that exist on only one side', () => {
  const merged = mergeByUpdatedAt(
    [
      { id: 'a', updatedAt: '2026-05-02T00:00:00.000Z', name: 'local' },
      { id: 'b', updatedAt: '2026-05-01T00:00:00.000Z', name: 'only local' },
    ],
    [
      { id: 'a', updatedAt: '2026-05-01T00:00:00.000Z', name: 'remote' },
      { id: 'c', updatedAt: '2026-05-03T00:00:00.000Z', name: 'only remote' },
    ],
  );
  assert.deepEqual(
    merged.map((row) => row.id),
    ['c', 'a', 'b'],
  );
  assert.equal(merged.find((row) => row.id === 'a')?.name, 'local');
});
