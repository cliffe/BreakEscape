// window.__test.combat (test-bridge/combat.js): loads with its two imports stubbed, reads HP from the
// live systems, and fightProbe rejects an unknown policy and a missing sprite as JSON, not a throw.
// Run with: bin/test-js test/js/test-bridge-combat.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const keys = [];
globalThis.window = {
    rooms: {}, player: { x: 0, y: 0 },
    npcHostileSystem: { getState: (id) => id === 'a' ? { currentHP: 60, maxHP: 100, isHostile: true, isKO: false } : null },
    playerHealth: { getHP: () => 90, getMaxHP: () => 100, isKO: () => false }
};
const inputStub = dataUrl(`export const keyDown = (k) => globalThis.__keys.push(['down', k]); export const keyUp = (k) => globalThis.__keys.push(['up', k]); export const sleepFrames = async () => {};`);
globalThis.__keys = keys;
const cfgUrl = dataUrl(readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
const src = readFileSync(join(js, 'systems/test-bridge/combat.js'), 'utf8')
    .split("'./input.js'").join(`'${inputStub}'`)
    .split("'../../config/combat-config.js'").join(`'${cfgUrl}'`);
const { combatBridge } = await import(dataUrl(src));

test('hp reads an NPC and the player', () => {
    assert.deepEqual(combatBridge.hp('a'), { hp: 60, maxHP: 100, hostile: true, ko: false });
    assert.deepEqual(combatBridge.hp(), { hp: 90, maxHP: 100, ko: false });
    assert.equal(combatBridge.hp('nobody'), null);
});

test('punch is F and block is Q held, as key events', async () => {
    keys.length = 0;
    await combatBridge.punch();
    combatBridge.block(true); combatBridge.block(false);
    assert.deepEqual(keys, [['down', 'f'], ['up', 'f'], ['down', 'q'], ['up', 'q']]);
});

test('fightProbe answers unknown policy and missing sprite as JSON', async () => {
    assert.equal((await combatBridge.fightProbe('a', 'dance')).reason, 'unknown-policy');
    assert.equal((await combatBridge.fightProbe('a', 'stand-still')).reason, 'no-sprite');
});

test('outcomes and resetOutcomes read the live NPCCombat counters; null when there is none', () => {
    delete window.npcCombat;
    assert.equal(combatBridge.outcomes('a'), null);
    const counts = { started: 2, landed: 1 };
    let reset = null;
    window.npcCombat = { outcomesFor: (id) => (id === 'a' ? counts : null), resetOutcomes: (id) => { reset = id; } };
    assert.deepEqual(combatBridge.outcomes('a'), counts);
    assert.deepEqual(combatBridge.resetOutcomes('a'), { ok: true });
    assert.equal(reset, 'a');
});

test('observe records one row per frame and observeStop returns them with the fps', async () => {
    assert.deepEqual(combatBridge.observeStop(), { ok: false, reason: 'not-observing' });
    const frames = [];
    let t = 1000;
    globalThis.performance = { now: () => (t += 50) };
    globalThis.requestAnimationFrame = (fn) => { frames.push(fn); return frames.length; };
    globalThis.cancelAnimationFrame = () => {};
    window.npcCombat = { outcomesFor: () => ({ started: 1 }), attackRecord: () => ({ phase: 'swing' }) };
    window.attackTelegraph = { isActive: () => true };
    combatBridge.observe('a');
    frames.shift()(); frames.shift()(); frames.shift()();
    const out = combatBridge.observeStop();
    assert.equal(out.ok, true);
    assert.equal(out.frames, 3);
    assert.deepEqual(Object.keys(out.rows[0]), ['t', 'dt', 'playerHp', 'npcHp', 'phase', 'telegraph', 'counters', 'guard']);
    assert.equal(out.rows[0].phase, 'swing');
    assert.equal(out.rows[0].playerHp, 90);
    assert.equal(out.rows[0].npcHp, 60);
    assert.equal(out.rows[0].telegraph, true);
    assert.deepEqual(combatBridge.observeStop(), { ok: false, reason: 'not-observing' });
});
