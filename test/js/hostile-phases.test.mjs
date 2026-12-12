// Boss phases and per-difficulty patches: the pure resolver (systems/hostile-phases.js) and the config parse.
// Run with: bin/test-js test/js/hostile-phases.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const P = await import(dataUrl(read('systems/hostile-phases.js')));
const HC = await import(dataUrl(read('systems/hostile-config.js')));

const stands = () => ({
  fightStyle: 'guarded', guardReactivity: 0, guardBreakAt: 60, attackDamage: 6, attackDamageAuthored: true,
  areaAttack: { radius: 2, damage: 15, windUpMs: 2000, cooldownMs: 7000, rings: 1 },
  phases: [
    { atHPFraction: 0.66, set: { guardReactivity: 0.8 } },
    { atHPFraction: 0.33, set: { tint: '#7fb069', windupScale: 0.75, recoveryMs: 1400, attackDamage: 8,
      areaAttack: { cooldownMs: 6000, windUpMs: 2100 } } }
  ],
  byDifficulty: { story: { fightStyle: 'brawler', poise: 25, windupScale: 1,
    areaAttack: { damage: 9, cooldownMs: 9000 } } }
});

test('phaseForFraction: boundaries and two thresholds in one step', () => {
  const ph = stands().phases;
  assert.equal(P.phaseForFraction(ph, 1), 1);
  assert.equal(P.phaseForFraction(ph, 0.67), 1);
  assert.equal(P.phaseForFraction(ph, 0.66), 2, 'exactly at the fraction is inside the phase');
  assert.equal(P.phaseForFraction(ph, 99 / 150), 2, 'a float quotient equal to 0.66');
  assert.equal(P.phaseForFraction(ph, 0.659), 2);
  assert.equal(P.phaseForFraction(ph, 0.34), 2);
  assert.equal(P.phaseForFraction(ph, 0.33), 3);
  assert.equal(P.phaseForFraction(ph, 0.32), 3);
  assert.equal(P.phaseForFraction(ph, 0), 3);
  assert.equal(P.phaseForFraction(ph, 0.9) , 1);
  assert.equal(P.phaseForFraction(ph, 0.2), 3, 'one hit from phase 1 to 0.2 crosses both');
  assert.equal(P.phaseForFraction(undefined, 0.1), 1);
  assert.equal(P.phaseForFraction(ph, NaN), 1);
});

test('normalisePhases: strictly falling fractions inside (0, 1), at most three', () => {
  const list = P.normalisePhases([{ atHPFraction: 0.8 }, { atHPFraction: 0.5 }, { atHPFraction: 0.2 }, { atHPFraction: 0.1 }]);
  assert.deepEqual(list.map((e) => e.atHPFraction), [0.8, 0.5, 0.2]);
  assert.deepEqual(P.normalisePhases([{ atHPFraction: 0.5 }, { atHPFraction: 0.5 }]).map((e) => e.atHPFraction), [0.5]);
  assert.deepEqual(P.normalisePhases([{ atHPFraction: 1 }]), []);
  assert.deepEqual(P.normalisePhases([{ atHPFraction: 0 }]), []);
  assert.deepEqual(P.normalisePhases('nope'), []);
});

test('resolveWorkingHostile: phases apply in order, the base is untouched, unknown keys are ignored', () => {
  const base = stands();
  const snapshot = JSON.stringify(base);
  base.phases[0].set.bogus = 5;
  base.phases[0].set.rings = 2;
  const w1 = P.resolveWorkingHostile(base, { phase: 1, dial: 'standard' });
  assert.equal(w1.phase, 1);
  assert.equal(w1.guardReactivity, 0, 'phase 1 is the base config');
  assert.equal(w1.areaAttack, base.areaAttack);
  const w2 = P.resolveWorkingHostile(base, { phase: 2, dial: 'standard' });
  assert.equal(w2.guardReactivity, 0.8);
  assert.equal(w2.bogus, undefined);
  assert.equal(w2.rings, undefined);
  assert.equal(w2.phase, 2);
  const w3 = P.resolveWorkingHostile(base, { phase: 3, dial: 'standard' });
  assert.equal(w3.guardReactivity, 0.8, 'phase 3 keeps phase 2 changes');
  assert.equal(w3.tint, '#7fb069');
  assert.equal(w3.windupScale, 0.75);
  assert.equal(w3.recoveryMs, 1400);
  delete base.phases[0].set.bogus; delete base.phases[0].set.rings;
  assert.equal(JSON.stringify(base), snapshot, 'the base is never written to');
  assert.equal(P.resolveWorkingHostile(base, { phase: 9, dial: 'standard' }).phase, 3, 'phase clamps to the entries');
});

test('resolveWorkingHostile: areaAttack is a new object when patched, the base object otherwise', () => {
  const base = stands();
  const w2 = P.resolveWorkingHostile(base, { phase: 2, dial: 'standard' });
  assert.equal(w2.areaAttack, base.areaAttack, 'nothing patched it at phase 2');
  const w3 = P.resolveWorkingHostile(base, { phase: 3, dial: 'standard' });
  assert.notEqual(w3.areaAttack, base.areaAttack);
  assert.equal(w3.areaAttack.cooldownMs, 6000);
  assert.equal(w3.areaAttack.windUpMs, 2100);
  assert.equal(w3.areaAttack.damage, 15);
  assert.equal(w3.areaAttack.radius, 2);
  assert.equal(base.areaAttack.cooldownMs, 7000, 'the base ring is not mutated');
});

test('resolveWorkingHostile: a phase attackDamage marks the damage authored', () => {
  const base = stands();
  delete base.attackDamageAuthored;
  base.attackDamage = 10; // the parser default when nothing was authored
  const w3 = P.resolveWorkingHostile(base, { phase: 3, dial: 'standard' });
  assert.equal(w3.attackDamage, 8);
  assert.equal(w3.attackDamageAuthored, true);
  const w2 = P.resolveWorkingHostile(base, { phase: 2, dial: 'standard' });
  assert.equal(w2.attackDamage, 10);
  assert.notEqual(w2.attackDamageAuthored, true);
});

test('byDifficulty is final: story at phase 3 keeps its ring numbers, style and windupScale', () => {
  const base = stands();
  const w = P.resolveWorkingHostile(base, { phase: 3, dial: 'story' });
  assert.equal(w.fightStyle, 'brawler');
  assert.equal(w.poise, 25);
  assert.equal(w.windupScale, 1, 'the story pin beats phase 3 (0.75)');
  assert.equal(w.areaAttack.cooldownMs, 9000, 'story cooldown beats phase 3 (6000)');
  assert.equal(w.areaAttack.damage, 9);
  assert.equal(w.areaAttack.windUpMs, 2100, 'a key story does not name still takes the phase value');
  assert.equal(w.recoveryMs, 1400, 'a phase key story does not name still applies');
  assert.equal(w.tint, '#7fb069');
  const std = P.resolveWorkingHostile(base, { phase: 3, dial: 'standard' });
  assert.equal(std.fightStyle, 'guarded');
  assert.equal(std.areaAttack.cooldownMs, 6000);
});

test('byDifficulty cannot name attackDamage', () => {
  const base = { attackDamage: 5, byDifficulty: { hard: { attackDamage: 99, poise: 10 } } };
  const w = P.resolveWorkingHostile(base, { phase: 1, dial: 'hard' });
  assert.equal(w.attackDamage, 5);
  assert.equal(w.poise, 10);
});

test('the working object is cached per base, phase and dial', () => {
  const base = stands();
  const a = P.resolveWorkingHostile(base, { phase: 3, dial: 'standard' });
  assert.equal(P.resolveWorkingHostile(base, { phase: 3, dial: 'standard' }), a);
  assert.notEqual(P.resolveWorkingHostile(base, { phase: 2, dial: 'standard' }), a);
  assert.notEqual(P.resolveWorkingHostile(base, { phase: 3, dial: 'story' }), a);
  assert.notEqual(P.resolveWorkingHostile(stands(), { phase: 3, dial: 'standard' }), a, 'another base, another object');
});

test('a base with neither phases nor byDifficulty comes back as it is', () => {
  const plain = { fightStyle: 'slugger' };
  assert.equal(P.resolveWorkingHostile(plain, { phase: 1, dial: 'story' }), plain);
  assert.equal(P.hasPhasesOrDifficulty(plain), false);
  assert.equal(P.hasPhasesOrDifficulty(stands()), true);
});

test('windupScale and recoveryMs are clamped to their ranges', () => {
  const base = { phases: [{ atHPFraction: 0.5, set: { windupScale: 5, recoveryMs: 10 } }] };
  const w = P.resolveWorkingHostile(base, { phase: 2 });
  assert.equal(w.windupScale, 1.5);
  assert.equal(w.recoveryMs, 300);
});

test('hostile-config keeps phases, byDifficulty and keptDamageLine, and the base is the parsed block', () => {
  const deps = { combatConfig: { npc: { chaseRange: 400 } }, resolveChaseRange: (v, d) => v ?? d };
  const raw = { hostile: { ...stands(), keptDamageLine: 'Still wounded.', bossBar: 'The Dreamer', keepDamageOnRespawn: true } };
  const parsed = HC.parseHostileConfig(raw, deps);
  assert.deepEqual(parsed.phases, raw.hostile.phases);
  assert.deepEqual(parsed.byDifficulty, raw.hostile.byDifficulty);
  assert.equal(parsed.keptDamageLine, 'Still wounded.');
  assert.equal(parsed.bossBar, 'The Dreamer');
  const none = HC.parseHostileConfig({ hostile: { maxHP: 5 } }, deps);
  assert.equal(none.phases, undefined);
  assert.equal(none.byDifficulty, undefined);
  assert.equal(none.keptDamageLine, undefined);
  const junk = HC.parseHostileConfig({ hostile: { phases: 'x', byDifficulty: [1], keptDamageLine: 7 } }, deps);
  assert.equal(junk.phases, undefined);
  assert.equal(junk.byDifficulty, undefined);
  assert.equal(junk.keptDamageLine, undefined);
});

test('tintToNumber reads "#rrggbb", "0xrrggbb" and numbers, and nothing else', () => {
  assert.equal(P.tintToNumber('#8fbf4a'), 0x8fbf4a);
  assert.equal(P.tintToNumber('0xFF0000'), 0xff0000);
  assert.equal(P.tintToNumber(' #00ff00 '), 0x00ff00);
  assert.equal(P.tintToNumber(0x123456), 0x123456);
  for (const bad of ['red', '#fff', '#12345g', '', null, undefined, -1, 0x1000000, 1.5, {}]) assert.equal(P.tintToNumber(bad), null, String(bad));
});
