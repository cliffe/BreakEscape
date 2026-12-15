// KO respawn wiring (core/game.js, ui/game-over-screen.js): source checks in the style of
// respawn-checkpoint.test.mjs, plus a behaviour test of restart().
// Run with: node --test test/js/ko-respawn-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { saveKoSpot, takeKoSpot, createKoWake } from '../../public/break_escape/js/core/ko-respawn.js';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const game = readFileSync(join(js, 'core/game.js'), 'utf8');
const overScreen = readFileSync(join(js, 'ui/game-over-screen.js'), 'utf8');

test('game.js imports the module and uses it on every boot', () => {
    assert.match(game, /from '\.\/ko-respawn\.js'/);
    for (const fn of ['chooseBootRoom', 'usableWakeRooms', 'takeKoSpot']) assert.match(game, new RegExp(`\\b${fn}\\b`));
    // takeKoSpot is called unconditionally (a stale spot never lingers), the rooms are filtered before the chooser
    assert.match(game, /const koSpot = takeKoSpot\(\);/);
    assert.ok(game.indexOf('usableWakeRooms(koSpot.rooms') < game.indexOf('await chooseBootRoom('));
    assert.match(game, /afterRespawn && koSpot/);
});

test('game.js positions the KO wake before resumeAt, after the checkpoint, and faces the door', () => {
    const at = game.indexOf('if (checkpoint) {\n            playerX');
    const ko = game.indexOf("else if (bootMode === 'ko')", at);
    const resume = game.indexOf('else if (resumeAt)', at);
    assert.ok(at > 0 && ko > at && resume > ko);
    assert.match(game, /facePlayerToward\(wakeFaceTo\.x, wakeFaceTo\.y\)/);
    assert.match(game, /🛏️ Respawn boot: \$\{boot\.mode\} \$\{startRoomId\}/);
});

test('game.js sets the wake grace at boot after a Respawn and starts its clock from the update loop', () => {
    assert.match(game, /window\.koWakeGrace = afterRespawn \? \{ pending: true, startedAt: null, held: 0 \} : null;/);
    assert.match(game, /if \(window\.koWakeGrace\?\.pending && !minigameBlocksAttacks\(\)\) startWakeGrace\(window, Date\.now\(\)\);/);
    const loop = game.indexOf('export function update(time, delta)');
    assert.ok(game.indexOf('startWakeGrace(window, Date.now())') > loop, 'the clock starts inside update()');
    assert.match(game, /window\.koTrail\?\.push\(startRoomId\)/);
    });

test('game-over-screen never statically imports core/ko-respawn.js (five tests copy this file and its imports)', () => {
    assert.ok(!/^import .*ko-respawn/m.test(overScreen));
    assert.match(overScreen, /window\.koRespawn\?\.capture\?\.\(\)/);
});

// --- restart() behaviour, in the same harness as ko-restart-clarity.test.mjs
const dir = mkdtempSync(join(tmpdir(), 'ko-respawn-wiring-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const copy = (rel) => {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
};
['ui/game-over-screen.js', 'ui/session-restart-confirm.js', 'systems/player-health.js',
 'systems/player-damage-interrupt.js', 'events/combat-events.js', 'config/combat-config.js',
 'utils/desktop-app.js', 'core/respawn-checkpoint.js', 'core/resume-spawn.js'].forEach(copy);

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
globalThis.window = {
    location: { href: 'http://localhost/games/1' },
    eventDispatcher: { emit() {}, on() {} },
    addEventListener() {}
};
const { GameOverScreen } = await import(pathToFileURL(join(dir, 'ui/game-over-screen.js')));
const quiet = async (fn) => {
    const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {};
    try { return await fn(); } finally { console.log = l; console.warn = w; }
};

async function runRestart({ resetThrows = false, captureThrows = false } = {}) {
    const order = [];
    window.location = { href: 'http://localhost/games/1' };
    window.npcHostileSystem = { resetHostilesForRespawn: () => { order.push('reset'); if (resetThrows) throw new Error('reset boom'); } };
    window.koRespawn = { capture: () => { order.push('capture'); if (captureThrows) throw new Error('capture boom'); } };
    window.stateSync = { sync: async () => { order.push('sync'); } };
    const screen = new GameOverScreen();
    await quiet(() => screen.restart());
    const reloaded = /skip_resume=1/.test(window.location.href);
    return { order, reloaded };
}

test('restart(): capture runs after the reset, then the sync, then the reload', async () => {
    const { order, reloaded } = await runRestart();
    assert.deepEqual(order, ['reset', 'capture', 'sync']);
    assert.equal(reloaded, true);
});

test('restart(): a capture that throws still awaits the sync and still reloads', async () => {
    const { order, reloaded } = await runRestart({ captureThrows: true });
    assert.deepEqual(order, ['reset', 'capture', 'sync']);
    assert.equal(reloaded, true);
});

test('restart(): a reset that throws still captures, awaits the sync and reloads', async () => {
    const { order, reloaded } = await runRestart({ resetThrows: true });
    assert.deepEqual(order, ['reset', 'capture', 'sync']);
    assert.equal(reloaded, true);
});

test('restart() runs the real createKoWake capture and writes nothing into gameState, so player_state never carries a KO field (M1)', async () => {
    const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; };
    const state = { globalVariables: { met_keeper: true, nested: { n: 1 } }, player_state: { currentRoom: 'office' }, unlockedRooms: ['lobby'] };
    const before = JSON.parse(JSON.stringify(state));
    const kv = new Map();
    const store = { getItem: (k) => (kv.has(k) ? kv.get(k) : null), setItem: (k, v) => kv.set(k, String(v)), removeItem: (k) => kv.delete(k) };
    const savedStorage = globalThis.sessionStorage;
    globalThis.sessionStorage = store;
    window.gameState = deepFreeze(state); // a write throws in these strict modules; restart() catches and warns, so the compare below is what fails
    window.breakEscapeConfig = { gameId: 7 };
    window.location = { href: 'http://localhost/games/7' };
    const order = [];
    window.npcHostileSystem = { resetHostilesForRespawn: () => { order.push('reset'); return ['keeper']; } };
    // the real capture (core/ko-respawn.js createKoWake) with a fake read, saving through the real saveKoSpot
    const rooms = { lobby: { connections: { north: 'hall' } }, hall: { connections: { south: 'lobby', east: 'office' } }, office: { connections: { west: 'hall' } } };
    const logged = [];
    window.koRespawn = createKoWake({
        read: () => ({ scenario: { rooms }, fightRooms: ['office'], trail: ['lobby', 'hall', 'office'], npcs: [],
            servedRooms: ['lobby', 'hall', 'office'], knownRooms: ['lobby', 'hall', 'office'] }),
        saveSpot: (spot) => { order.push('save'); return saveKoSpot(spot); },
        onResult: (kind, inputs, got) => logged.push([kind, got])
    });
    window.stateSync = { sync: async () => { order.push('sync'); } };
    try {
        await quiet(() => new GameOverScreen().restart());
        assert.deepEqual(order, ['reset', 'save', 'sync'], 'reset, then the real capture saves the spot, then the sync');
        assert.deepEqual(logged, [['capture', ['hall', 'lobby']]]);
        assert.ok([...kv.keys()].some((k) => /ko_respawn/.test(k)), 'the spot went to sessionStorage');
        assert.deepEqual(takeKoSpot(store, 7), { fightRooms: ['office'], rooms: ['hall', 'lobby'] });
    } finally {
        globalThis.sessionStorage = savedStorage;
        window.gameState = undefined; window.breakEscapeConfig = undefined; window.koRespawn = undefined;
    }
    assert.deepEqual(state, before, 'gameState is exactly as it was');
    assert.equal(JSON.stringify(state).includes('ko'), false, 'no KO key anywhere in the synced state');
});

test('restart(): the sessionStorage spot is what the capture returned (the stubs see real arguments)', async () => {
    const seen = [];
    window.location = { href: 'http://localhost/games/1' };
    window.npcHostileSystem = { resetHostilesForRespawn: () => [] };
    window.stateSync = { sync: async () => {} };
    window.koRespawn = createKoWake({
        read: () => ({ scenario: { rooms: { a: { connections: { north: 'b' } }, b: {} } }, fightRooms: ['b'], trail: ['a', 'b'], npcs: [], servedRooms: ['a', 'b'], knownRooms: ['a', 'b'] }),
        saveSpot: (spot) => seen.push(spot)
    });
    try { await quiet(() => new GameOverScreen().restart()); } finally { window.koRespawn = undefined; }
    assert.deepEqual(seen, [{ fightRooms: ['b'], rooms: ['a'] }]);
});

test('wiring: player-health takes the snapshot at the KO, game.js builds koRespawn from createKoWake', () => {
    const health = readFileSync(join(js, 'systems/player-health.js'), 'utf8');
    assert.ok(health.indexOf('window.koRespawn?.snapshot?.()') > health.indexOf('if (knockedOut) {'));
    assert.ok(health.indexOf('window.koRespawn?.snapshot?.()') < health.indexOf('CombatEvents.PLAYER_KO, {'), 'before the PLAYER_KO event');
    assert.match(game, /window\.koRespawn = createKoWake\(/);
});
