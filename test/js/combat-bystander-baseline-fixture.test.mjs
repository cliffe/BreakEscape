// Shape and the 10-damage invariant of test/fixtures/combat_bystander_baseline.json (R1 M2 real-press runs).
// A bystander has no behavior.hostile block, so its damage is never scaled by the difficulty.
// Run with: bin/test-js test/js/combat-bystander-baseline-fixture.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const file = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/combat_bystander_baseline.json');
const data = JSON.parse(readFileSync(file, 'utf8'));
const runs = Object.entries(data).filter(([k]) => k !== 'note');
const COUNTERS = ['started', 'landed', 'blocked', 'parried', 'cancelledByHit', 'missedRange', 'timeout'];

test('fixture has a note and at least three runs', () => {
  assert.equal(typeof data.note, 'string');
  assert.ok(runs.length >= 3);
});

test('every run records numeric counters and a hostile-after-press value', () => {
  for (const [name, r] of runs) {
    for (const c of COUNTERS) assert.equal(typeof r.counters[c], 'number', `${name} counters.${c}`);
    assert.equal(typeof r.hostileAfterPress, 'number', `${name} hostileAfterPress`);
    assert.ok(r.counters.landed <= r.counters.started, `${name} landed <= started`);
  }
});

test('bystander damage is 10 whenever the fixture records it', () => {
  let seen = 0;
  for (const [name, r] of runs) {
    if (r.damage !== undefined) { assert.equal(r.damage, 10, name); seen++; }
    if (r.damagePerHit !== undefined) { assert.ok(r.damagePerHit.length > 0, name); for (const d of r.damagePerHit) assert.equal(d, 10, name); seen++; }
  }
  assert.ok(seen >= 2);
});
