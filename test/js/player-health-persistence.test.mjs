// m05 E6 (user 2026-10-17): player HP survives a reload. It lived only in the
// page, so a reload mid-fight was a free full heal. player-health.js exports
// { hp, maxHP } (state-sync.js playerHealth), game.js restores it from
// savedPlayerHealth, a save at 0 HP comes back as full health, and the KO
// screen's Restart resets it before it syncs and reloads.
// Server side: Game#merge_player_health!, test/controllers/.../reload_persistence_test.rb.
// Run with: node --test test/js/player-health-persistence.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'player-health-persistence-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('config/combat-config.js', 'combat-config.mjs');
copy('events/combat-events.js', 'combat-events.mjs');
copy('systems/player-damage-interrupt.js', 'interrupt.mjs');
copy('systems/player-health.js', 'player-health.mjs', s => s
    .replace("'../config/combat-config.js'", "'./combat-config.mjs'")
    .replace("'../events/combat-events.js'", "'./combat-events.mjs'")
    .replace("'./player-damage-interrupt.js'", "'./interrupt.mjs'"));
const toMjs = s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);

globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } };
globalThis.document = { querySelector: () => null };
const quiet = fn => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const { initPlayerHealth, markRespawn, takeRespawnMark } = await import(pathToFileURL(join(dir, 'player-health.mjs')).href);
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);

test('export gives the current HP; a hit lowers it', () => {
    const h = quiet(() => initPlayerHealth());
    assert.deepEqual(h.exportState(), { hp: 100, maxHP: 100 });
    quiet(() => h.damage(36));
    assert.deepEqual(h.exportState(), { hp: 64, maxHP: 100 });
});

test('restore brings back hurt HP', () => {
    const h = quiet(() => initPlayerHealth());
    assert.equal(quiet(() => h.restore({ hp: 48, maxHP: 100 })), true);
    assert.equal(h.getHP(), 48);
    assert.equal(h.isKO(), false);
});

test('a save at 0 HP, a full save or a bad one restores full health', () => {
    for (const saved of [{ hp: 0, maxHP: 100 }, { hp: 100, maxHP: 100 }, { hp: 120, maxHP: 100 },
                         { hp: -3, maxHP: 100 }, { hp: 'x', maxHP: 100 }, { hp: 10, maxHP: 0 }, null, 'yes']) {
        const h = quiet(() => initPlayerHealth());
        assert.equal(quiet(() => h.restore(saved)), false, JSON.stringify(saved));
        assert.equal(h.getHP(), 100);
        assert.equal(h.isKO(), false);
    }
});

test('a save made under a different max HP keeps its fraction', () => {
    const h = quiet(() => initPlayerHealth());
    quiet(() => h.restore({ hp: 30, maxHP: 60 }));
    assert.equal(h.getHP(), 50);
});

test('state-sync sends playerHealth when it changes, not when it does not', () => {
    const h = quiet(() => initPlayerHealth());
    globalThis.window.playerHealth = h;
    const sync = new StateSync();
    const first = sync.buildChanges();
    assert.deepEqual(first.body.playerHealth, { hp: 100, maxHP: 100 });
    sync.confirm(first);
    assert.equal(sync.buildChanges(), null, 'nothing changed');
    quiet(() => h.damage(20));
    assert.deepEqual(sync.buildChanges().body.playerHealth, { hp: 80, maxHP: 100 });
    delete globalThis.window.playerHealth;
});

test('the unload flush keeps playerHealth when it trims an oversized body', () => {
    const src = readFileSync(join(js, 'state-sync.js'), 'utf8');
    // The reduced bodies are built in _sizeFlushBody (state sync review R2)
    const flush = src.slice(src.indexOf('  _sizeFlushBody('));
    const trims = flush.match(/sent = \{ globalVariables[^}]*\}/g);
    assert.equal(trims.length, 2);
    for (const t of trims) assert.match(t, /playerHealth/);
});

test('game.js restores savedPlayerHealth and shows it in the hearts', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    const initAt = game.indexOf('window.playerHealth = initPlayerHealth()');
    const restoreAt = game.indexOf('window.playerHealth.restore(gameScenario?.savedPlayerHealth)');
    const uiAt = game.indexOf('window.healthUI = new HealthUI()');
    const showAt = game.indexOf('window.healthUI.updateHP(window.playerHealth.getHP()');
    assert.ok(initAt > 0 && restoreAt > initAt && uiAt > restoreAt && showAt > uiAt);
});

test('Restart resets HP before it syncs and reloads', () => {
    const screen = readFileSync(join(js, 'ui/game-over-screen.js'), 'utf8');
    const restart = screen.slice(screen.indexOf('async restart() {'), screen.indexOf('mainMenu() {'));
    const resetAt = restart.indexOf('window.playerHealth.reset()');
    const syncAt = restart.indexOf('window.stateSync.sync()');
    const reloadAt = restart.indexOf('window.location.href = url.toString()');
    assert.ok(resetAt > 0 && syncAt > resetAt && reloadAt > syncAt);
    assert.doesNotMatch(restart, /reset\.length && window\.stateSync/, 'the sync runs even when no NPC was reset');
});

// L7 Part 5 run 1 and live run 3 (3 Dec): every Respawn came back at 65 HP, the HP of a mid-fight
// save, because the reload beat the reset's own sync. Respawn now marks the reload (per game, in
// sessionStorage) and the restore gives full health once for it.
const memoryStore = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), size: () => m.size }; };

test('a respawn mark makes the next restore full health, once, for that game only', () => {
    const store = memoryStore();
    globalThis.sessionStorage = store;
    try {
        assert.equal(markRespawn(store, 1), true);
        const h = quiet(() => initPlayerHealth());
        assert.equal(quiet(() => h.restore({ hp: 65, maxHP: 100 })), false, 'the stale mid-fight save is ignored');
        assert.equal(h.getHP(), 100);
        assert.equal(store.size(), 0, 'the mark is used up');
        assert.equal(quiet(() => h.restore({ hp: 65, maxHP: 100 })), true, 'a later plain reload restores as before');
        assert.equal(h.getHP(), 65);
        markRespawn(store, 2); // another game's respawn
        assert.equal(takeRespawnMark(store, 1), false);
        assert.equal(store.size(), 0, 'a mark for another game is cleared, not kept');
    } finally {
        delete globalThis.sessionStorage;
    }
});

// L7 staged review M1: the server withholds a 0 HP save, so game.js used to skip restore (and the mark's use-up) then.
test('a respawn mark is used up by a load with no saved HP, so a later reload gets no free heal', () => {
    const store = memoryStore();
    globalThis.sessionStorage = store;
    try {
        markRespawn(store, 1);
        const h = quiet(() => initPlayerHealth());
        assert.equal(quiet(() => h.restore(undefined)), false, 'no saved HP: full health');
        assert.equal(store.size(), 0, 'the mark is gone');
        assert.equal(quiet(() => h.restore({ hp: 40, maxHP: 100 })), true, 'the next plain reload restores its 40 HP');
        assert.equal(h.getHP(), 40);
    } finally {
        delete globalThis.sessionStorage;
    }
});

test('game.js calls restore unconditionally at load (it uses up the respawn mark), not only when HP was saved', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    const at = game.indexOf('window.playerHealth.restore(gameScenario?.savedPlayerHealth)');
    assert.ok(at > 0);
    assert.doesNotMatch(game.slice(Math.max(0, at - 120), at), /if \(gameScenario\?\.savedPlayerHealth\)/, 'restore is not behind a saved-HP guard');
});

test('the KO screen marks the respawn before it syncs and reloads', () => {
    const src = readFileSync(join(js, 'ui/game-over-screen.js'), 'utf8');
    const restart = src.slice(src.indexOf('async restart()'), src.indexOf('  mainMenu() {'));
    assert.ok(restart.indexOf('playerHealth.reset()') < restart.indexOf('markRespawn()'));
    assert.ok(restart.indexOf('markRespawn()') < restart.indexOf('stateSync.sync()'));
    assert.match(src, /import \{ markRespawn \} from '\.\.\/systems\/player-health\.js';/);
});

test('damagePlayer calls window.koRespawn.snapshot() only on the lethal hit, and a throwing snapshot still emits PLAYER_KO', () => {
    const emitted = [];
    let snaps = 0;
    window.eventDispatcher = { emit: (name) => emitted.push(name) };
    try {
        window.koRespawn = { snapshot: () => { snaps++; } };
        const h = quiet(() => initPlayerHealth());
        quiet(() => h.damage(30));
        quiet(() => h.damage(30));
        assert.equal(snaps, 0, 'no snapshot on non-lethal hits');
        quiet(() => h.damage(40));
        assert.equal(snaps, 1, 'one snapshot at the KO');
        assert.ok(emitted.includes('player_ko') || emitted.some((n) => /ko/i.test(n)), 'PLAYER_KO emitted');
        quiet(() => h.damage(10));
        assert.equal(snaps, 1, 'not re-taken once KO');

        emitted.length = 0;
        window.koRespawn = { snapshot: () => { throw new Error('boom'); } };
        const h2 = quiet(() => initPlayerHealth());
        quiet(() => h2.damage(999));
        assert.ok(h2.isKO());
        assert.ok(emitted.some((n) => /ko/i.test(n) && !/hp/i.test(n)), 'PLAYER_KO still emitted when snapshot throws');

        emitted.length = 0;
        window.koRespawn = undefined;
        const h3 = quiet(() => initPlayerHealth());
        quiet(() => h3.damage(999));
        assert.ok(h3.isKO());
        assert.ok(emitted.some((n) => /ko/i.test(n) && !/hp/i.test(n)), 'PLAYER_KO emitted with no koRespawn');
    } finally {
        window.koRespawn = undefined; delete window.eventDispatcher;
    }
});
