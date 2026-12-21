// nonCombatant R1 M2 and m1: every path that tries to turn a non-combatant hostile is refused
// quietly (no toast, no npc_became_hostile, no behaviour flag), and a stale or forged saved
// hostile record restores calm. The real npc-hostile.js, chat-helpers.js and social-influence.js run;
// NPCBehavior.setHostile is lifted from the source.
// Run with: node test/js/noncombatant-hostile-paths.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { engineModuleUrl, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const emitted = [];
const npcs = new Map([['patient', { id: 'patient', nonCombatant: true }], ['nurse', { id: 'nurse' }], ['guard', { id: 'guard' }], ['stringly', { id: 'stringly', nonCombatant: 'true' }]]);
globalThis.window = {
    eventDispatcher: { emit: (type, data) => emitted.push({ type, data }) },
    gameState: { globalVariables: {} },
    npcManager: { getNPC: (id) => npcs.get(id) || null },
    npcBehaviorManager: { getBehavior: () => null }
};

const hostileUrl = engineModuleUrl('systems/npc-hostile.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'systems/npc-sprites.js': STUB_NPC_SPRITES } });
const { initNPCHostileSystem, restoreHostility, takeRestoredHostility } = await import(hostileUrl);
const sys = initNPCHostileSystem();
window.npcHostileSystem = sys;
const { processGameActionTags } = await import(engineModuleUrl('minigames/helpers/chat-helpers.js'));

window.NPCGameBridge = {};
function ui() { const t = []; return { toasts: t, showNotification: (m, k) => t.push({ m, k }) }; }

test('setNPCHostile returns true for a combatant (turned, and again when already hostile), false for a nonCombatant', () => {
    assert.equal(sys.setNPCHostile('nurse', true), true);
    assert.equal(sys.setNPCHostile('nurse', true), true, 'already hostile still reports true');
    assert.equal(sys.setNPCHostile('patient', true), false);
    assert.equal(sys.setNPCHostile('patient', false), true, 'calming is harmless');
    assert.equal(sys.setNPCHostile('', true), false);
    sys.setNPCHostile('nurse', false);
});

test('an ink #hostile tag on a nonCombatant shows no toast and emits no npc_became_hostile', async () => {
    emitted.length = 0;
    const u = ui();
    const r = await processGameActionTags(['hostile:patient'], u);
    assert.equal(u.toasts.length, 0);
    assert.equal(emitted.some(e => e.type === 'npc_became_hostile'), false);
    assert.equal(sys.isNPCHostile('patient'), false);
    assert.ok(!r.some(x => x?.success), 'no success result');
});

test('the same tag on a combatant still toasts, turns it and emits the event', async () => {
    emitted.length = 0;
    const u = ui();
    await processGameActionTags(['hostile:nurse'], u);
    assert.equal(u.toasts.length, 1);
    assert.equal(emitted.filter(e => e.type === 'npc_became_hostile').length, 1);
    assert.equal(sys.isNPCHostile('nurse'), true);
    sys.setNPCHostile('nurse', false);
});

test('a string "true" nonCombatant is not the flag: the tag turns it', async () => {
    emitted.length = 0;
    await processGameActionTags(['hostile:stringly'], ui());
    assert.equal(sys.isNPCHostile('stringly'), true);
});

// NPCBehavior.setHostile, lifted from the source with a fake `this`
const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/systems/npc-behavior.js'), 'utf8');
const m = src.match(/\n    setHostile\(hostile\) \{\n([\s\S]*?)\n    \}\n\n/);
assert.ok(m, 'setHostile found');
const setHostile = new Function('return function (hostile) {\n' + m[1] + '\n};')();

test('NPCBehavior.setHostile(true) on a nonCombatant returns early: hostile stays false, no event', () => {
    emitted.length = 0;
    const b = { npcId: 'patient', hostile: false, config: {}, _startHostileOnReveal: false };
    setHostile.call(b, true);
    assert.equal(b.hostile, false);
    assert.equal(emitted.some(e => e.type === 'npc_hostile_changed'), false);
    const c = { npcId: 'nurse', hostile: false, config: {}, _startHostileOnReveal: false };
    setHostile.call(c, true);
    assert.equal(c.hostile, true, 'a combatant still turns');
    assert.equal(emitted.some(e => e.type === 'npc_hostile_changed'), true);
    sys.setNPCHostile('nurse', false);
});

test('a saved hostile record for a nonCombatant restores calm; a combatant stays hostile', () => {
    restoreHostility({ patient: { hostile: true, ko: false }, guard: { hostile: true, ko: false } });
    assert.deepEqual(takeRestoredHostility('patient'), { hostile: false, ko: false });
    assert.equal(sys.isNPCHostile('patient'), false);
    assert.deepEqual(takeRestoredHostility('guard'), { hostile: true, ko: false });
    assert.equal(sys.isNPCHostile('guard'), true);
});
