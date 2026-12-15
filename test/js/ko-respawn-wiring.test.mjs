// KO respawn wiring (core/game.js, ui/game-over-screen.js): source checks in the style of
// respawn-checkpoint.test.mjs, plus a behaviour test of restart().
// Run with: node --test test/js/ko-respawn-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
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
    assert.match(game, /window\.koRespawn = \{\s+capture\(\)/);
});

test('game.js sends no new field through player_state', () => {
    const sync = readFileSync(join(js, 'state-sync.js'), 'utf8');
    assert.ok(!/koRespawn|koWakeGrace|ko_respawn/.test(sync));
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
