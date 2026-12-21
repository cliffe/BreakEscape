// A hurt NPC keeps its HP across the player's KO Respawn (PX after m01 #402: Derek 34/150 came back at 150).
// resetHostilesForRespawn refilled HP unless the NPC set keepDamageOnRespawn; now damage is kept unless it is false.
// Hostility after Respawn is unchanged. Run with: node test/js/respawn-keeps-npc-hp.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const emitted = [];
const behaviors = new Map();
const npcs = new Map();
globalThis.window = {
    eventDispatcher: { emit: (name, data) => emitted.push({ name, data }) },
    gameState: { globalVariables: {} },
    npcBehaviorManager: { getBehavior: (id) => behaviors.get(id) || null },
    npcManager: { getNPC: (id) => npcs.get(id) || null }
};
const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };

const configUrl = dataUrl(readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
const eventsUrl = dataUrl(readFileSync(join(js, 'events/combat-events.js'), 'utf8'));
const hostileSrc = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8')
    .split("'../config/combat-config.js'").join(`'${configUrl}'`)
    .split("'../events/combat-events.js'").join(`'${eventsUrl}'`)
    .split("'../utils/global-condition.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/utils/global-condition.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-config.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-config.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./glancing-hits.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/glancing-hits.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-phases.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-phases.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
    .split("'./interaction-walls.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/interaction-walls.js'), 'utf8'))}'`);
const { initNPCHostileSystem } = await import(dataUrl(hostileSrc));
const { parseHostileConfig } = await import(dataUrl(readFileSync(join(js, 'systems/hostile-config.js'), 'utf8')));
// sessionStorage stand-in for the keep list (node has none)
const memory = new Map();
globalThis.sessionStorage = {
    getItem: (k) => (memory.has(k) ? memory.get(k) : null),
    setItem: (k, v) => memory.set(k, String(v)),
    removeItem: (k) => memory.delete(k)
};
window.breakEscapeConfig = { gameId: 7 };
const KEEP_KEY = 'break_escape_keep_hostile_on_respawn';
const sys = quiet(() => initNPCHostileSystem());


const derekBase = () => ({ authored: true, maxHP: 150, attackDamage: 10 });
const withBehavior = (id, base) => behaviors.set(id, { config: { hostile: base, hostileBase: base }, hostile: true });

test('a plain hostile (no flag) keeps its damage on Respawn, stays calm, and saves hp/maxHP', () => {
    const base = derekBase();
    withBehavior('derek', base);
    quiet(() => { sys.setNPCHostile('derek', true, base); sys.damageNPC('derek', 116); });
    assert.equal(sys.getState('derek').currentHP, 34);
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.getState('derek').currentHP, 34, 'HP kept');
    assert.equal(sys.isNPCHostile('derek'), false, 'hostility reset as before');
    assert.deepEqual(sys.exportHostility().derek, { hostile: false, ko: false, hp: 34, maxHP: 150 }, 'saved with the HP for the reload');
});

test('a second Respawn keeps the same HP, and a later hit lowers it from there', () => {
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.getState('derek').currentHP, 34);
    quiet(() => { sys.setNPCHostile('derek', true, derekBase()); sys.damageNPC('derek', 4); });
    assert.equal(sys.getState('derek').currentHP, 30);
});

test('keepDamageOnRespawn: false opts out and refills', () => {
    const base = { ...derekBase(), keepDamageOnRespawn: false };
    withBehavior('refiller', base);
    quiet(() => { sys.setNPCHostile('refiller', true, base); sys.damageNPC('refiller', 100); });
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.getState('refiller').currentHP, 150);
    assert.deepEqual(sys.exportHostility().refiller, { hostile: false, ko: false });
});

test('keepDamageOnRespawn: false on config.hostile alone (no hostileBase) still opts out, as the KO card reads it', () => {
    const base = { ...derekBase(), keepDamageOnRespawn: false };
    behaviors.set('plain_refiller', { config: { hostile: base }, hostile: true });
    quiet(() => { sys.setNPCHostile('plain_refiller', true, base); sys.damageNPC('plain_refiller', 100); });
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.getState('plain_refiller').currentHP, 150);
});

test('a state with no behaviour (room not loaded) keeps its saved HP', () => {
    quiet(() => sys.restoreHostility({ vault_guard2: { hostile: true, ko: false, hp: 20, maxHP: 100 } }));
    quiet(() => sys.resetHostilesForRespawn());
    assert.deepEqual(sys.exportHostility().vault_guard2, { hostile: false, ko: false, hp: 20, maxHP: 100 });
});
