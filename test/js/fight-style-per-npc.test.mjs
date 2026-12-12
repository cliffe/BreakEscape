// A boss phase's windupScale and recoveryMs give the NPC its own copy of its fight style (NPCCombat.styleFor); the shared
// FIGHT_STYLES are never written to, and restAfterSwing keeps the style's own rest while recoveryMs widens the open time.
// Run with: bin/test-js test/js/fight-style-per-npc.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

if (!process.env.GUARD_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const stubs = { 'systems/interaction-walls.js': 'export const wallClearFrom = () => true; export const playerFeet = (p) => ({ x: p.x, y: p.y + 31 }); export const feetClear = () => true; export const doorGapRects = () => [];' };
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js', { stubs }));
const { FIGHT_STYLES, restAfterSwing } = await import(engineModuleUrl('systems/fight-styles.js'));
const { resolveWorkingHostile } = await import(engineModuleUrl('systems/hostile-phases.js'));

const base = { fightStyle: 'guarded', phases: [{ atHPFraction: 0.5, set: { windupScale: 0.75, recoveryMs: 1400 } }, { atHPFraction: 0.2, set: { windupScale: 0.5 } }] };
let hostiles;
const combat = new NPCCombat({ time: { now: 1000 } });
window.npcBehaviorManager = { getBehavior: (id) => ({ config: { hostile: hostiles[id] } }) };

test('a phase with windupScale and recoveryMs gets a scaled copy; the shared style and other NPCs are untouched', () => {
  const snapshot = JSON.stringify(FIGHT_STYLES);
  hostiles = { boss: resolveWorkingHostile(base, { phase: 2 }), other: { fightStyle: 'guarded' } };
  const s = combat.styleFor('boss');
  assert.equal(s.windupMs, Math.round(FIGHT_STYLES.guarded.windupMs * 0.75));
  assert.equal(s.recoveryMs, 1400);
  assert.equal(s.restRecoveryMs, FIGHT_STYLES.guarded.recoveryMs, 'the style\'s own recovery, for the rest');
  assert.equal(JSON.stringify(FIGHT_STYLES), snapshot, 'FIGHT_STYLES never written to');
  const o = combat.styleFor('other');
  assert.equal(o.windupMs, FIGHT_STYLES.guarded.windupMs);
  assert.equal(o.recoveryMs, FIGHT_STYLES.guarded.recoveryMs);
  assert.equal(o.restRecoveryMs, undefined);
});

test('the copy is cached while the working object is the same and rebuilt after a crossing', () => {
  hostiles = { boss: resolveWorkingHostile(base, { phase: 2 }) };
  const a = combat.styleFor('boss');
  assert.equal(combat.styleFor('boss'), a, 'same object, same copy');
  hostiles.boss = resolveWorkingHostile(base, { phase: 3 });
  const b = combat.styleFor('boss');
  assert.notEqual(b, a);
  assert.equal(b.windupMs, Math.round(FIGHT_STYLES.guarded.windupMs * 0.5));
  assert.equal(b.recoveryMs, 1400, 'phase 3 still carries the phase-2 recovery');
});

test('a style with neither key is returned as resolveFightStyle gives it', () => {
  hostiles = { plain: { fightStyle: 'brawler' } };
  assert.equal(combat.styleFor('plain').windupMs, FIGHT_STYLES.brawler.windupMs);
  assert.equal(combat.styleFor('plain').restRecoveryMs, undefined);
});

test('restAfterSwing floors the rest at restRecoveryMs + 600, not at the widened open time', () => {
  const input = { attackCooldown: 0, windupMs: 0, swingMs: 0 };
  const widened = { guards: true, recoveryMs: 1400, restRecoveryMs: 1000 };
  assert.equal(restAfterSwing({ ...input, style: widened }), 1600);
  assert.equal(restAfterSwing({ ...input, style: { guards: true, recoveryMs: 1000 } }), 1600, 'a plain style is unchanged');
  assert.equal(restAfterSwing({ ...input, style: { guards: true, recoveryMs: 1400 } }), 2000, 'without restRecoveryMs the recovery is the floor');
});
