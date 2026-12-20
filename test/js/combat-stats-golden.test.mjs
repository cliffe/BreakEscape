// Combat stats golden (combat plan P0): every NPC's combat numbers, resolved by hostile-config.js,
// must equal test/fixtures/combat_stats_golden.json. An engine or scenario change that moves any NPC's
// numbers fails here; the rebalance packet regenerates the file on purpose
// (node tools/combat-stats-dump.mjs --write) and its diff is the review.
// Run with: bin/test-js test/js/combat-stats-golden.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skip = rubySync(['-e', 'require "json"'], { encoding: 'utf8' }).status !== 0 ? 'ruby is not available' : false;

test('the stats golden matches the engine resolvers over every scenario', { skip }, async () => {
  const { dump, GOLDEN } = await import(join(here, '../../tools/combat-stats-dump.mjs'));
  const golden = JSON.parse(readFileSync(GOLDEN, 'utf8'));
  assert.deepEqual(JSON.parse(JSON.stringify(dump())), golden);
});

test('the golden pins the m01 fighters the plan names', () => {
  const golden = JSON.parse(readFileSync(join(here, '../fixtures/combat_stats_golden.json'), 'utf8'));
  const m01 = golden.scenarios.m01_first_contact.hostile;
  assert.equal(m01.derek_lawson.attackDamage, 30);
  assert.equal(m01.derek_lawson.maxHP, 150);
  assert.equal(m01.kevin_park.attackDamage, 30);
  assert.equal(m01.maya_chen.fightStyle, 'cower');
  assert.equal(golden.defaultNpc.attackDamage, 10);
  assert.equal(golden.defaultNpc.chaseSpeed, 145);
  // Fight difficulty (slice 1): m01 and m02 are on story, so Derek's 30 resolves to 18; bystander defaults stay 10
  assert.equal(golden.scenarios.m01_first_contact.fightDifficulty, 'story');
  assert.equal(golden.scenarios.m02_ransomed_trust.fightDifficulty, 'story');
  assert.equal(m01.derek_lawson.attackDamageResolved, 18);
  assert.equal(m01.derek_lawson.bystander, false);
  assert.equal(golden.defaultNpc.attackDamageResolved, 10);
  assert.equal(golden.defaultNpc.bystander, true);
  assert.equal(golden.defaultNpc.poise, null, 'a bystander has no poise');
  assert.equal(golden.defaultNpc.restMs, null, 'a bystander rests from the swing start, not restAfterSwing');
  assert.equal(golden.scenarios.test_combat_arena.fightDifficulty, 'standard');
});
