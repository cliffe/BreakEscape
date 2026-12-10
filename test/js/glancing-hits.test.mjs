// Open hits and glancing hits: the pure rules (systems/glancing-hits.js) and the config pins.
// Run with: bin/test-js test/js/glancing-hits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const G = await import(dataUrl(read('systems/glancing-hits.js')));
const { COMBAT_CONFIG } = await import(dataUrl(read('config/combat-config.js')));
const FS = await import(dataUrl(read('systems/fight-styles.js')));
const glancing = COMBAT_CONFIG.player.glancing;
const dial = COMBAT_CONFIG.fightDifficulty;

test('open at landing only: staggered, ring wind-up or punish window', () => {
  assert.equal(G.isOpenAt({}), false);
  assert.equal(G.isOpenAt({ staggered: true }), true);
  assert.equal(G.isOpenAt({ ringWindup: true }), true);
  assert.equal(G.isOpenAt({ inPunishWindow: true }), true);
  assert.equal(G.punchIsOpen({ openAtLanding: true }), true);
  assert.equal(G.punchIsOpen({}), false);
});

test('a fresh press is open at its throw; a queued press is not', () => {
  assert.equal(G.punchIsOpen({ fresh: true, openAtThrow: true }), true);
  assert.equal(G.punchIsOpen({ fresh: false, openAtThrow: true }), false);
  assert.equal(G.punchIsOpen({ fresh: true, openAtThrow: false }), false);
});

test('forced open (riposte, guard-break double) and carried credit', () => {
  assert.equal(G.punchIsOpen({ forcedOpen: true }), true);
  assert.equal(G.punchIsOpen({ carried: true }), true);
});

test('combo credit: a fresh open opener carries to the next two punches only', () => {
  let c = G.nextCarry(null, { step: 0, fresh: true, openIds: ['a'], length: 3 });
  assert.deepEqual(c.carry, { ids: ['a'], left: 2 });
  assert.equal(c.carryOpen, null);
  c = G.nextCarry(c.carry, { step: 1, fresh: false, openIds: [], length: 3 });
  assert.deepEqual([...c.carryOpen], ['a']);
  assert.equal(c.carry.left, 1);
  c = G.nextCarry(c.carry, { step: 2, fresh: false, openIds: [], length: 3 });
  assert.deepEqual([...c.carryOpen], ['a']);
  assert.equal(c.carry.left, 0);
  c = G.nextCarry(c.carry, { step: 1, fresh: false, openIds: [], length: 3 });
  assert.equal(c.carryOpen, null, 'spent after two punches');
});

test('a queued combo opener earns nothing and clears an old carry', () => {
  const old = { ids: ['a'], left: 2 };
  const c = G.nextCarry(old, { step: 0, fresh: false, openIds: ['a'], length: 3 });
  assert.equal(c.carry, null);
  assert.equal(c.carryOpen, null);
});

test('punish window: lasts max(recovery, openAfterSwing), edges 699/700/701 on standard', () => {
  const win = G.punishWindow({ endedAt: 1000, recoveryMs: 0, openAfterSwingMs: dial.standard.openAfterSwingMs });
  assert.equal(G.inWindow(win, 1000 + 699), true);
  assert.equal(G.inWindow(win, 1000 + 700), false);
  assert.equal(G.inWindow(win, 1000 + 701), false);
  assert.equal(G.inWindow(win, 999), false);
});

test('punish window: the style recovery wins when longer, and the next wind-up closes it early', () => {
  const slug = G.punishWindow({ endedAt: 0, recoveryMs: 1200, openAfterSwingMs: 700 });
  assert.equal(slug.until, 1200);
  const guarded = G.punishWindow({ endedAt: 0, recoveryMs: 1000, openAfterSwingMs: 700 });
  assert.equal(guarded.until, 1000);
  const early = G.punishWindow({ endedAt: 0, recoveryMs: 0, openAfterSwingMs: 700, nextWindupAt: 400 });
  assert.equal(early.until, 400);
  // a stagger that ends later moves the start: the window never opens inside the stagger
  const afterStagger = G.punishWindow({ endedAt: 1800, recoveryMs: 0, openAfterSwingMs: 700 });
  assert.equal(G.inWindow(afterStagger, 1500), false);
  assert.equal(G.inWindow(afterStagger, 1800), true);
});

test('chain: resets after a gap over chainGapMs (1299 keeps, 1301 resets), reset counted only when it was running', () => {
  const gap = glancing.chainGapMs;
  assert.equal(G.nextChain({ n: 2, lastLandedAt: 0 }, gap - 1, gap).n, 2);
  const r = G.nextChain({ n: 2, lastLandedAt: 0 }, gap + 1, gap);
  assert.equal(r.n, 0);
  assert.equal(r.reset, true);
  assert.equal(G.nextChain({ n: 0, lastLandedAt: 0 }, gap + 1, gap).reset, false);
  assert.equal(G.nextChain({ n: 0, lastLandedAt: null }, 5, gap).n, 0);
});

test('chainGapMs bounds: above the masher cadence (cross cooldown + 100), below the reader gap (1350)', () => {
  const cross = COMBAT_CONFIG.interactionModes.cross.cooldown;
  assert.ok(glancing.chainGapMs >= cross + 100, `chainGapMs ${glancing.chainGapMs} must be at least ${cross + 100}`);
  assert.ok(glancing.chainGapMs <= 1350, 'chainGapMs must stay under the reader\'s 1400 ms gap');
});

test('scales: the n-th glancing hit, the last entry repeats, the first is full', () => {
  const s = dial.standard.glanceScales;
  assert.deepEqual([0, 1, 2, 3, 4, 9].map((n) => G.glanceScale(n, s)), [1, 0.6, 0.4, 0.25, 0.25, 0.25]);
  assert.equal(G.glanceScale(0, s), 1);
});

test('glanceFloor: 1 turns the scale off, a lower floor lifts the tail', () => {
  const s = dial.standard.glanceScales;
  assert.equal(G.glanceScale(3, s, 1), 1);
  assert.equal(G.glanceScale(3, s, 0.5), 0.5);
  assert.equal(G.glanceScale(1, s, 0.5), 0.6);
});

test('glancedDamage rounds and never goes below minDamage; the split multiplies cleaveShare', () => {
  assert.equal(G.glancedDamage(10, 0.6, false, 0.5, 1), 6);
  assert.equal(G.glancedDamage(10, 0.6, true, 0.5, 1), 3);
  assert.equal(G.glancedDamage(10, 0.25, true, 0.3, 1), 1);
  assert.equal(G.glancedDamage(1, 0.25, true, 0.3, 1), 1);
});

test('cleave: a split needs two or more closed foes; one open foe beside one closed one is not split', () => {
  assert.equal(G.cleaveSplit(0), false);
  assert.equal(G.cleaveSplit(1), false);
  assert.equal(G.cleaveSplit(2), true);
  assert.equal(G.cleaveSplit(3), true);
});

test('dial rows: story gentle, standard, hard', () => {
  assert.deepEqual(dial.story.glanceScales, [1, 0.85, 0.7]);
  assert.deepEqual(dial.standard.glanceScales, [1, 0.6, 0.4, 0.25]);
  assert.deepEqual(dial.hard.glanceScales, [1, 0.5, 0.3, 0.2]);
  assert.equal(dial.story.cleaveShare, 0.75);
  assert.equal(dial.standard.cleaveShare, 0.5);
  assert.equal(dial.story.openAfterSwingMs, 900);
  assert.equal(dial.hard.openAfterSwingMs, 600);
});

test('scenario cleaveShare replaces the dial on standard and hard; story takes the larger', () => {
  assert.equal(G.resolveCleaveShare({ dialName: 'standard', dialValue: 0.5, scenarioValue: 0.3 }), 0.3);
  assert.equal(G.resolveCleaveShare({ dialName: 'hard', dialValue: 0.5, scenarioValue: 0.3 }), 0.3);
  assert.equal(G.resolveCleaveShare({ dialName: 'story', dialValue: 0.75, scenarioValue: 0.3 }), 0.75);
  assert.equal(G.resolveCleaveShare({ dialName: 'story', dialValue: 0.75, scenarioValue: 0.9 }), 0.9);
  assert.equal(G.resolveCleaveShare({ dialName: 'standard', dialValue: 0.5 }), 0.5);
});

test('every style recovery is read through the max rule (brawler and cower 0, guarded 1000, slugger 1200)', () => {
  assert.equal(FS.resolveFightStyle('brawler').recoveryMs, 0);
  assert.equal(FS.resolveFightStyle('guarded').recoveryMs, 1000);
  assert.equal(FS.resolveFightStyle('slugger').recoveryMs, 1200);
});
