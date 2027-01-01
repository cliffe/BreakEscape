// Owner playtest 29 Dec points 30 and 31: behavior.hostile.roomTether ("stay" / "follow") and hostile.fightTip.
// "follow": once it has chased it keeps the chase through doors (leash, chaseRange and aggroDistance aside) until the
// player is knocked out or its fight ends; with no path it waits by the door towards the player.
// "stay": never leaves its home room; from outside that room the player's punches do nothing, and the player's regen
// is held while its fight is on. fightTip: a toast when its chase first starts; Tough only after a lost attempt.
// Run with: node test/js/npc-room-tether.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'npc-room-tether-'));
writeFileSync(join(dir, 'constants-stub.mjs'), 'export const TILE_SIZE = 32;');
writeFileSync(join(dir, 'pathfinding-stub.mjs'), 'export class NPCPathfindingManager {}');
writeFileSync(join(dir, 'combat-config.mjs'), readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
writeFileSync(join(dir, 'npc-chase-leash.mjs'), readFileSync(join(js, 'systems/npc-chase-leash.js'), 'utf8'));
writeFileSync(join(dir, 'hostile-config.mjs'), readFileSync(join(js, 'systems/hostile-config.js'), 'utf8'));
writeFileSync(join(dir, 'fight-styles.mjs'), readFileSync(join(js, 'systems/fight-styles.js'), 'utf8'));
writeFileSync(join(dir, 'player-regen.mjs'), readFileSync(join(js, 'systems/player-regen.js'), 'utf8'));
writeFileSync(join(dir, 'npc-behavior.mjs'), readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants-stub.mjs'")
    .replace("'./npc-pathfinding.js'", "'./pathfinding-stub.mjs'")
    .replace("'../config/combat-config.js'", "'./combat-config.mjs'")
    .replace("'./hostile-config.js'", "'./hostile-config.mjs'")
    .replace("'./npc-chase-leash.js'", "'./npc-chase-leash.mjs'")
    .replace("'./fight-styles.js'", "'./fight-styles.mjs'"));

const store = new Map();
globalThis.sessionStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
};
globalThis.window = { gameState: { globalVariables: {} } };
const silently = fn => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const leash = await import(pathToFileURL(join(dir, 'npc-chase-leash.mjs')).href);
const { regenAmount } = await import(pathToFileURL(join(dir, 'player-regen.mjs')).href);
const { parseHostileConfig } = await import(pathToFileURL(join(dir, 'hostile-config.mjs')).href);
const { default: behaviorModule } = await silently(() => import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href));
const { NPCBehavior, NPCBehaviorManager } = behaviorModule;

// ── parsing ─────────────────────────────────────────────────────────────────────────────────────────────
const deps = { combatConfig: { npc: { chaseRange: 400 } }, resolveChaseRange: leash.resolveChaseRange };
test('parseHostileConfig: roomTether keeps only stay or follow', () => {
    assert.equal(parseHostileConfig({ hostile: { roomTether: 'stay' } }, deps).roomTether, 'stay');
    assert.equal(parseHostileConfig({ hostile: { roomTether: 'follow' } }, deps).roomTether, 'follow');
    assert.equal(parseHostileConfig({ hostile: { roomTether: 'roam' } }, deps).roomTether, undefined);
    assert.equal(parseHostileConfig({ hostile: {} }, deps).roomTether, undefined);
});

test('parseHostileConfig: fightTip is trimmed and capped at 160 characters; blank is none', () => {
    assert.equal(parseHostileConfig({ hostile: { fightTip: '  Block, then hit back.  ' } }, deps).fightTip, 'Block, then hit back.');
    assert.equal(parseHostileConfig({ hostile: { fightTip: '   ' } }, deps).fightTip, undefined);
    assert.equal(parseHostileConfig({ hostile: { fightTip: 7 } }, deps).fightTip, undefined);
    assert.equal(parseHostileConfig({ hostile: { fightTip: 'x'.repeat(200) } }, deps).fightTip.length, 160);
    assert.equal(leash.parseFightTip('x'.repeat(200)).length, leash.FIGHT_TIP_MAX);
});

// ── pure helpers ────────────────────────────────────────────────────────────────────────────────────────
test('followKeepsChase: only an engaged, hostile follower with the player up', () => {
    const base = { tether: 'follow', engaged: true, isHostile: true, playerKO: false };
    assert.equal(leash.followKeepsChase(base), true);
    assert.equal(leash.followKeepsChase({ ...base, engaged: false }), false);
    assert.equal(leash.followKeepsChase({ ...base, isHostile: false }), false);
    assert.equal(leash.followKeepsChase({ ...base, playerKO: true }), false);
    assert.equal(leash.followKeepsChase({ ...base, tether: 'stay' }), false);
});

test('playerOutsideTether: stay only, another room, an open outdoor join counts as inside', () => {
    const p = { tether: 'stay', homeRoomId: 'shrine', playerRoomId: 'hall' };
    assert.equal(leash.playerOutsideTether(p), true);
    assert.equal(leash.playerOutsideTether({ ...p, playerRoomId: 'shrine' }), false);
    assert.equal(leash.playerOutsideTether({ ...p, tether: 'follow' }), false);
    assert.equal(leash.playerOutsideTether({ ...p, playerRoomId: null }), false);
    assert.equal(leash.playerOutsideTether({ ...p, roomsJoined: () => true }), false);
});

test('shouldShowFightTip: Easy/Normal at once, Tough only after a loss, once', () => {
    assert.equal(leash.shouldShowFightTip({ tip: 't', hintLayers: true }), true);
    assert.equal(leash.shouldShowFightTip({ tip: 't', hintLayers: undefined }), true);
    assert.equal(leash.shouldShowFightTip({ tip: 't', hintLayers: false, lost: false }), false);
    assert.equal(leash.shouldShowFightTip({ tip: 't', hintLayers: false, lost: true }), true);
    assert.equal(leash.shouldShowFightTip({ tip: 't', hintLayers: true, alreadyShown: true }), false);
    assert.equal(leash.shouldShowFightTip({ tip: undefined, hintLayers: true }), false);
});

test('lost latch: per game and fight, another game is ignored, Restart (clearBossWake) forgets it', () => {
    store.clear();
    assert.equal(leash.bossLostFight(sessionStorage, 'g1', 'shrine'), false);
    assert.equal(leash.latchBossLost(sessionStorage, 'g1', 'shrine'), true);
    assert.equal(leash.bossLostFight(sessionStorage, 'g1', 'shrine'), true);
    assert.equal(leash.bossLostFight(sessionStorage, 'g2', 'shrine'), false);
    assert.equal(leash.bossLostFight(sessionStorage, 'g1', 'hall'), false);
    leash.clearBossWake(sessionStorage);
    assert.equal(leash.bossLostFight(sessionStorage, 'g1', 'shrine'), false);
});

test('doorWaitPoint: the floor inside the door to the player\'s room, else the door nearest the player', () => {
    const doors = [
        { to: 'hall', direction: 'north', x: 100, y: 0 },
        { to: 'yard', direction: 'east', x: 300, y: 200 },
        { to: 'cellar', direction: 'west', x: 0, y: 200 }
    ];
    assert.deepEqual(leash.doorWaitPoint(doors, 'yard', { x: 0, y: 0 }), { x: 260, y: 200, to: 'yard' });
    assert.deepEqual(leash.doorWaitPoint(doors, 'hall', null), { x: 100, y: 40, to: 'hall' });
    assert.deepEqual(leash.doorWaitPoint(doors, 'far', { x: -50, y: 210 }), { x: 40, y: 200, to: 'cellar' });
    assert.equal(leash.doorWaitPoint([], 'hall', null), null);
});

test('regenAmount: held gives nothing; not held is unchanged', () => {
    const config = { delayMs: 0, tickMs: 2000, hpPerTick: 1, capFraction: 0.5 };
    const args = { hp: 10, maxHP: 100, ko: false, now: 50000, lastHitAt: 0, config };
    assert.equal(regenAmount(args), 1);
    assert.equal(regenAmount({ ...args, held: true }), 0);
});

// ── the behaviour ───────────────────────────────────────────────────────────────────────────────────────
let now = 100000;
Date.now = () => now;
const world = { hostile: true, ko: false, playerKO: false };
const toasts = [];
function reset() {
    store.clear();
    toasts.length = 0;
    Object.assign(world, { hostile: true, ko: false, playerKO: false });
    now = 100000;
    window.currentPlayerRoom = 'shrine';
    window.beHintLayers = undefined;
    window.__fightTipsShown = undefined;
    window.breakEscapeConfig = { gameId: 'g1' };
    window.npcHostileSystem = { isNPCHostile: () => world.hostile, isNPCKO: () => world.ko, getState: () => null };
    window.playerHealth = { isKO: () => world.playerKO };
    window.eventDispatcher = { emit() {}, on() {} };
    window.npcCombat = { resetArrival() {} };
    window.showNotification = (msg, type, title) => toasts.push({ msg, type, title });
}

function npc(id, hostileCfg) {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = id;
    b.roomId = 'shrine';
    b.homeRoomId = 'shrine';
    b.homePosition = { x: 0, y: 0 };
    b.returningHome = false;
    b.chasePath = [];
    b.chasePathIndex = 0;
    b._chaseAnchor = null;
    b._lastChaseAt = 0;
    b._gaveUpChase = false;
    b._leashOutSince = null;
    b._lastHitAt = null;
    b.sprite = { x: 0, y: 0, body: { center: { x: 0, y: 0 }, setVelocity() {} } };
    b.config = silently(() => b.parseConfig({ hostile: hostileCfg }));
    b.npcBodyPos = () => ({ x: 0, y: 0 });
    b._beginReturnHome = () => { b.wentHome = true; };
    return b;
}
const tick = (b, playerRoom, pos) => { now += 50; window.currentPlayerRoom = playerRoom; return silently(() => b.determineState(pos)); };

test('follow: after its first chase it follows out of the room and past aggro and leash range', () => {
    reset();
    const add = npc('add1', { roomTether: 'follow', leash: true, chaseRange: 200, aggroDistance: 150 });
    assert.equal(tick(add, 'hall', { x: 1000, y: 0 }), 'idle', 'not yet engaged: out of aggro range it stays put');
    assert.equal(tick(add, 'shrine', { x: 100, y: 0 }), 'chase');
    assert.equal(tick(add, 'hall', { x: 1000, y: 0 }), 'chase', 'player left the room, far away: still chasing');
    assert.equal(add._gaveUpChase, false);
});

test('follow: a knocked-out player or the end of its fight lets it go', () => {
    reset();
    const add = npc('add1', { roomTether: 'follow', leash: true, chaseRange: 200, aggroDistance: 150 });
    tick(add, 'shrine', { x: 100, y: 0 });
    world.playerKO = true;
    assert.notEqual(tick(add, 'hall', { x: 1000, y: 0 }), 'chase');
    world.playerKO = false;
    assert.notEqual(tick(add, 'hall', { x: 1000, y: 0 }), 'chase', 'the KO reset it: it has to be woken again');
    tick(add, 'shrine', { x: 100, y: 0 });
    world.hostile = false;
    assert.notEqual(tick(add, 'hall', { x: 1000, y: 0 }), 'chase');
});

test('without roomTether a leashed add still gives up when the player leaves (unchanged)', () => {
    reset();
    const add = npc('add1', { leash: true, chaseRange: 700, aggroDistance: 150 });
    assert.equal(tick(add, 'shrine', { x: 100, y: 0 }), 'chase');
    assert.notEqual(tick(add, 'hall', { x: 120, y: 0 }), 'chase');
});

test('stay: never chases out of its room, even with no leash', () => {
    reset();
    const boss = npc('dagon', { roomTether: 'stay', aggroDistance: 300 });
    assert.equal(tick(boss, 'shrine', { x: 100, y: 0 }), 'chase');
    assert.notEqual(tick(boss, 'hall', { x: 120, y: 0 }), 'chase');
    assert.equal(tick(boss, 'shrine', { x: 100, y: 0 }), 'chase', 'back in the room: the fight goes on');
});

function manager(...bs) {
    const m = Object.create(NPCBehaviorManager.prototype);
    m.behaviors = new Map(bs.map(b => [b.npcId, b]));
    return m;
}

test('stay: hits from outside do nothing; regen is held outside only while the fight is on', () => {
    reset();
    const boss = npc('dagon', { roomTether: 'stay', aggroDistance: 300 });
    const m = manager(boss);
    window.currentPlayerRoom = 'hall';
    assert.equal(m.isTetheredAway('dagon'), true);
    assert.equal(m.regenHeldByTether(), false, 'never fought: nothing to hold');
    tick(boss, 'shrine', { x: 100, y: 0 });
    assert.equal(m.isTetheredAway('dagon'), false, 'inside: hits land');
    assert.equal(m.regenHeldByTether(), false, 'inside: regen as today');
    window.currentPlayerRoom = 'hall';
    assert.equal(m.regenHeldByTether(), true, 'stepped out mid-fight: no healing gap');
    world.ko = true;
    assert.equal(m.regenHeldByTether(), false, 'fight over');
    world.ko = false; world.hostile = false;
    assert.equal(m.regenHeldByTether(), false, 'calm');
    assert.equal(m.isTetheredAway('nobody'), false);
});

test('fightTip: shown once when the chase starts on Easy/Normal', () => {
    reset();
    const boss = npc('dagon', { roomTether: 'stay', aggroDistance: 300, fightTip: 'Block his swipe, then hit.' });
    tick(boss, 'shrine', { x: 100, y: 0 });
    tick(boss, 'shrine', { x: 100, y: 0 });
    assert.deepEqual(toasts.map(t => t.msg), ['Block his swipe, then hit.']);
    // the lodge swaps Dagon's NPC id by stage: the same tip text is not repeated
    const next = npc('dagon2', { roomTether: 'stay', aggroDistance: 300, fightTip: 'Block his swipe, then hit.' });
    tick(next, 'shrine', { x: 100, y: 0 });
    assert.equal(toasts.length, 1);
});

test('fightTip: on Tough only after the player lost to it here (survives the Respawn reload via sessionStorage)', () => {
    reset();
    window.beHintLayers = false;
    const boss = npc('dagon', { roomTether: 'stay', aggroDistance: 300, fightTip: 'Block his swipe, then hit.' });
    tick(boss, 'shrine', { x: 100, y: 0 });
    assert.equal(toasts.length, 0, 'first attempt on Tough: no tip');
    manager(boss).noteFightsLost();
    // the Respawn reloads the page: a fresh behaviour, a fresh shown-set, the same tab storage
    window.__fightTipsShown = undefined;
    const again = npc('dagon', { roomTether: 'stay', aggroDistance: 300, fightTip: 'Block his swipe, then hit.' });
    tick(again, 'shrine', { x: 100, y: 0 });
    assert.equal(toasts.length, 1, 'after a lost attempt: the tip shows');
});

test('noteFightsLost: an NPC that never fought, or has no tip, latches nothing', () => {
    reset();
    const quiet = npc('dagon', { roomTether: 'stay', aggroDistance: 300, fightTip: 'Tip' });
    const noTip = npc('add1', { roomTether: 'follow' });
    tick(noTip, 'shrine', { x: 100, y: 0 });
    manager(quiet, noTip).noteFightsLost();
    assert.equal(leash.bossLostFight(sessionStorage, 'g1', 'Tip'), false);
});

// ── R1 review and the owner's decisions ────────────────────────────────────────────────────────────────
const BOSS = { roomTether: 'stay', aggroDistance: 96, leash: true, chaseRange: 700 };
const ADD = { roomTether: 'follow', leash: true, chaseRange: 700, aggroDistance: 150 };

test('regen is held only while the fight is live: chased in the last 20 s, or a follower chasing', () => {
    reset();
    const boss = npc('dagon', BOSS), add = npc('add1', ADD);
    const m = manager(boss, add);
    tick(boss, 'shrine', { x: 50, y: 0 });
    window.currentPlayerRoom = 'hall';
    now += 19000;
    assert.equal(m.regenHeldByTether(), true, 'chased 19 s ago');
    now += 2000;
    assert.equal(m.regenHeldByTether(), false, 'over 20 s, nobody chasing');
    tick(add, 'shrine', { x: 100, y: 0 });
    window.currentPlayerRoom = 'hall';
    assert.equal(m.regenHeldByTether(), true, 'a follower is still chasing');
    world.playerKO = true;
    tick(add, 'hall', { x: 1000, y: 0 });
    world.playerKO = false;
    assert.equal(m.regenHeldByTether(), false, 'it let go');
});

test('after a reload or Respawn nothing is held until the fight starts again', () => {
    reset();
    leash.latchBossWake(sessionStorage, 'g1', 'shrine');
    const boss = npc('dagon', { ...BOSS, bossBar: true });
    boss._wasHurtAtLoad = true;
    window.currentPlayerRoom = 'hall';
    assert.equal(manager(boss).regenHeldByTether(), false);
});

test('stay: a boss already in a fight chases from chaseRange once the player steps back in', () => {
    reset();
    const boss = npc('dagon', BOSS);
    assert.equal(tick(boss, 'shrine', { x: 300, y: 0 }), 'idle', 'before the fight: aggroDistance as ever');
    assert.equal(tick(boss, 'shrine', { x: 50, y: 0 }), 'chase');
    assert.notEqual(tick(boss, 'hall', { x: 300, y: 0 }), 'chase');
    assert.equal(tick(boss, 'shrine', { x: 300, y: 0 }), 'chase');
});

test('the tether is the room it turned hostile in, not where it spawned', () => {
    reset();
    const boss = npc('dagon', BOSS);
    boss.roomId = 'hall';                       // walked here, then turned
    boss.homePosition = { x: 0, y: 0, roomId: 'hall' };
    tick(boss, 'hall', { x: 50, y: 0 });
    window.currentPlayerRoom = 'hall';
    assert.equal(manager(boss).isTetheredAway('dagon'), false, 'he can be fought where he turned');
    window.currentPlayerRoom = 'shrine';
    assert.equal(manager(boss).isTetheredAway('dagon'), true);
});

test('fightTip: once per game across reloads; Restart shows it again', () => {
    reset();
    const cfg = { ...BOSS, fightTip: 'Block, then hit.' };
    const timers = [];
    const real = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms) => timers.push({ fn, ms });
    tick(npc('dagon', cfg), 'shrine', { x: 50, y: 0 });
    assert.equal(timers[0].ms, leash.FIGHT_TIP_SEEN_MS);
    timers[0].fn();                             // up for 2 s
    globalThis.setTimeout = real;
    window.__fightTipsShown = undefined;        // the Respawn reload
    tick(npc('dagon', cfg), 'shrine', { x: 50, y: 0 });
    assert.equal(toasts.length, 1);
    leash.clearBossWake(sessionStorage);
    window.__fightTipsShown = undefined;
    tick(npc('dagon', cfg), 'shrine', { x: 50, y: 0 });
    assert.equal(toasts.length, 2);
});

test('fightTip after a knock-out: never on the page about to reload, and only counted as seen after 2 s', () => {
    reset();
    window.beHintLayers = false;
    const tip = 'Block, then hit.';
    const cfg = { ...BOSS, fightTip: tip };
    const timers = [];
    const real = globalThis.setTimeout;
    globalThis.setTimeout = (fn) => timers.push(fn);
    try {
        const boss = npc('dagon', cfg);
        tick(boss, 'shrine', { x: 50, y: 0 });
        window.playerHealth = { isKO: () => true };
        manager(boss).noteFightsLost();
        tick(boss, 'shrine', { x: 50, y: 0 });
        window.playerHealth = { isKO: () => false };
        window.breakEscapeRespawning = true;          // HP reset, the reload still to come
        tick(boss, 'shrine', { x: 50, y: 0 });
        assert.equal(toasts.length, 0);
        assert.equal(leash.fightTipShown(sessionStorage, 'g1', tip), false);
        window.breakEscapeRespawning = false;         // the next attempt
        window.__fightTipsShown = undefined;
        tick(npc('dagon', cfg), 'shrine', { x: 50, y: 0 });
        assert.equal(toasts.length, 1);
        assert.equal(leash.fightTipShown(sessionStorage, 'g1', tip), false, 'not yet 2 s');
        window.playerHealth = { isKO: () => true };   // knocked out inside the 2 s
        timers.splice(0).forEach(fn => fn());
        assert.equal(leash.fightTipShown(sessionStorage, 'g1', tip), false);
        window.playerHealth = { isKO: () => false };
        window.__fightTipsShown = undefined;
        tick(npc('dagon', cfg), 'shrine', { x: 50, y: 0 });
        assert.equal(toasts.length, 2);
        timers.splice(0).forEach(fn => fn());
        assert.equal(leash.fightTipShown(sessionStorage, 'g1', tip), true);
    } finally {
        globalThis.setTimeout = real;
        delete window.playerHealth;
        delete window.breakEscapeRespawning;
    }
});

test('fightTip on Tough: a KO elsewhere long after does not count as losing to him; storage is read once', () => {
    reset();
    window.beHintLayers = false;
    const boss = npc('dagon', { ...BOSS, fightTip: 'Block, then hit.' });
    let reads = 0;
    const get = sessionStorage.getItem;
    sessionStorage.getItem = (k) => { if (k === leash.BOSS_LOST_KEY) reads++; return get(k); };
    for (let i = 0; i < 60; i++) tick(boss, 'shrine', { x: 50, y: 0 });
    sessionStorage.getItem = get;
    assert.equal(reads, 1);
    now += 60000;
    window.currentPlayerRoom = 'hall';
    manager(boss).noteFightsLost();
    assert.equal(leash.bossLostFight(sessionStorage, 'g1', 'Block, then hit.'), false);
    window.currentPlayerRoom = 'shrine';
    manager(boss).noteFightsLost();
    assert.equal(leash.bossLostFight(sessionStorage, 'g1', 'Block, then hit.'), true);
});

test('stepping out of a live stay fight keeps the arrival (guard-break progress)', () => {
    reset();
    const boss = npc('dagon', BOSS);
    let resets = 0;
    window.npcCombat = { resetArrival: () => resets++ };
    tick(boss, 'shrine', { x: 50, y: 0 });
    now += 9000;
    tick(boss, 'hall', { x: 1000, y: 0 });
    assert.equal(boss._chaseAnchor, null);
    assert.equal(resets, 0);
});

test('followsBoss: when that NPC goes down the follower turns calm; without it, it carries on', () => {
    reset();
    const named = npc('add1', { ...ADD, followsBoss: 'dagon' }), plain = npc('add2', ADD);
    window.npcHostileSystem.isNPCKO = (id) => id === 'dagon' && world.bossKO;
    const calmed = [];
    named.setHostile = (v) => calmed.push(v);
    world.bossKO = false;
    tick(named, 'shrine', { x: 100, y: 0 });
    tick(plain, 'shrine', { x: 100, y: 0 });
    world.bossKO = true;
    assert.equal(tick(named, 'hall', { x: 1000, y: 0 }), 'idle');
    assert.deepEqual(calmed, [false]);
    assert.equal(named.wentHome, true);
    assert.equal(tick(plain, 'hall', { x: 1000, y: 0 }), 'chase');
    world.bossKO = false;
});

// The real requestChasePath callback: a path to the player always fails, a path to the door works
function blockedFollower() {
    const add = npc('add1', ADD);
    add._followEngaged = true;
    const calls = { player: 0, door: 0 };
    add.pathfindingManager = {
        findNearestWalkableStartCell: (x, y) => ({ x, y }),
        findNearestWalkableWorldCell: (x, y) => ({ x, y }),
        smoothWorldPathForPlayer: (x, y, p) => p,
        findWorldPath: (x1, y1, x2, y2, cb) => {
            if (x2 === 900) { calls.player++; cb(add.open ? [{ x: 900, y: 0 }] : null); return; }
            calls.door++; cb([{ x: x2, y: y2 }]);
        }
    };
    window.doorwaysForRoom = () => [{ to: 'hall', direction: 'east', x: 300, y: 0 }, { to: 'yard', direction: 'west', x: -300, y: 0 }];
    window.npcBehaviorManager = { doorEpoch: 0 };
    const ask = () => silently(() => add.requestChasePath({ x: 900, y: 0 }, now));
    return { add, calls, ask };
}

test('follower with no path: walks to the door, retries after 1 s, 2 s, then every 4 s', () => {
    reset();
    const { add, calls, ask } = blockedFollower();
    window.currentPlayerRoom = 'hall';
    ask();
    assert.deepEqual(add.chasePath, [{ x: 260, y: 0 }], 'waits inside the door to the player');
    assert.equal(add._doorWaitPath, true);
    const at = [];
    const t0 = now;
    for (let i = 0; i < 300; i++) { now += 50; const n = calls.player; ask(); if (calls.player > n) at.push(now - t0); }
    assert.deepEqual(at, [1000, 3000, 7000, 11000, 15000]);
    assert.deepEqual(add.chasePath, [{ x: 260, y: 0 }]);
});

test('follower with no path: tries at once when a door opens or the player changes room, and re-picks the door', () => {
    reset();
    const { add, calls, ask } = blockedFollower();
    window.currentPlayerRoom = 'hall';
    ask();
    window.currentPlayerRoom = 'yard';
    now += 50; ask();
    assert.equal(calls.player, 2);
    assert.deepEqual(add.chasePath, [{ x: -260, y: 0 }]);
    now += 50; ask();
    assert.equal(calls.player, 2, 'backing off again');
    window.npcBehaviorManager.doorEpoch = 1;
    add.open = true;
    now += 50; ask();
    assert.equal(calls.player, 3);
    assert.deepEqual(add.chasePath, [{ x: 900, y: 0 }]);
    assert.equal(add._followRetryAt, 0);
});

// ── R2 and live findings ────────────────────────────────────────────────────────────────────────────────
function helperRig({ hostileIds = ['boss', 'helper'], ko = [], hidden = false } = {}) {
    const up = new Set(hostileIds), down = new Set(ko);
    window.npcHostileSystem = { isNPCHostile: (id) => up.has(id), isNPCKO: (id) => down.has(id), getState: () => null };
    window.npcManager = { isHiddenByMapping: () => rig.hidden, getNPC: () => null };
    const make = (npcId, hostile, roomId) => Object.assign(Object.create(NPCBehavior.prototype), {
        npcId, roomId, homePosition: { roomId: 'shrine' }, _lastChaseAt: 0,
        config: { hostile, patrol: { enabled: true } }, setHostile: () => up.delete(npcId)
    });
    const manager = Object.create(NPCBehaviorManager.prototype);
    const boss = make('boss', { roomTether: 'stay', bossBar: true, leash: true }, 'shrine');
    const helper = make('helper', { roomTether: 'follow', followsBoss: 'boss' }, 'vault');
    boss._engaged = true;
    helper._followEngaged = true;
    manager.behaviors = new Map([['boss', boss], ['helper', helper]]);
    window.npcBehaviorManager = manager;
    const rig = { manager, boss, helper, up, down, hidden };
    return rig;
}

test('R2-M1: a helper holds healing only while it has had a path to the player lately', () => {
    window.currentPlayerRoom = 'hall';
    const { manager, helper } = helperRig();
    helper._followFails = 3;
    assert.equal(manager.regenHeldByTether(), false, 'parked at a door with no path');
    helper._followReachAt = Date.now() - leash.FIGHT_LIVE_MS - 1000;
    assert.equal(manager.regenHeldByTether(), false, 'its last path is too old');
    helper._followReachAt = Date.now() - 5000;
    assert.equal(manager.regenHeldByTether(), true, 'it finds a way again and holds again');
    helper._followReachAt = 0;
    helper.roomId = 'hall';
    assert.equal(manager.regenHeldByTether(), true, 'in the player\'s room');
});

test('R2-m5: a helper calms when the story calms or hides the boss it follows, not before the boss is up', () => {
    let r = helperRig({ hostileIds: ['helper'] });
    assert.equal(r.helper._stepFollowBossDown(true), false, 'boss not turned yet');
    for (const end of ['calm', 'hide', 'ko']) {
        r = helperRig();
        r.helper.config.patrol.enabled = true;
        window.npcManager.isHiddenByMapping = () => false;
        assert.equal(r.helper._stepFollowBossDown(true), false);
        if (end === 'calm') r.up.delete('boss');
        if (end === 'hide') window.npcManager.isHiddenByMapping = () => true;
        if (end === 'ko') r.down.add('boss');
        assert.equal(silently(() => r.helper._stepFollowBossDown(true)), true, end);
        assert.equal(r.up.has('helper'), false, end);
    }
});

test('m6: the tip-shown list is read once, not on every chase frame', () => {
    const { boss } = helperRig();
    boss.config.hostile.fightTip = 'Once-read tip';
    window.beHintLayers = false;
    let reads = 0;
    const real = sessionStorage.getItem;
    sessionStorage.getItem = (k) => { if (k === leash.FIGHT_TIP_SHOWN_KEY) reads++; return real(k); };
    for (let i = 0; i < 5; i++) boss._maybeShowFightTip();
    sessionStorage.getItem = real;
    delete window.beHintLayers;
    assert.equal(reads, 1);
});

test('m8: the waiting door is the shortest walk where a path is known, else the nearest', () => {
    const doors = [{ to: 'a', direction: 'north', x: 0, y: 0 }, { to: 'b', direction: 'north', x: 500, y: 0 }];
    const at = { x: 10, y: 0 };
    assert.equal(leash.doorWaitPoint(doors, 'elsewhere', at).to, 'a');
    assert.equal(leash.doorWaitPoint(doors, 'elsewhere', at, 40, (p) => (p.to === 'a' ? 900 : 600)).to, 'b');
    assert.equal(leash.doorWaitPoint(doors, 'elsewhere', at, 40, () => null).to, 'a');
});

test('L4: after a Respawn a leashed boss and its helpers hold for 3 s of play; others do not', () => {
    store.clear();
    store.set(leash.RESPAWN_GRACE_KEY, '7');
    assert.equal(leash.takeRespawnGrace(sessionStorage, 7), true);
    assert.equal(leash.takeRespawnGrace(sessionStorage, 7), false, 'once');
    assert.ok(readFileSync(join(js, 'systems/player-health.js'), 'utf8').includes(`'${leash.RESPAWN_GRACE_KEY}'`));
    const { manager, boss, helper } = helperRig();
    const other = { config: { hostile: { leash: true } }, _isBoss: () => false };
    manager.respawnGraceMs = leash.RESPAWN_GRACE_MS;
    assert.equal(manager.respawnHeld(boss), true);
    assert.equal(manager.respawnHeld(helper), true);
    assert.equal(manager.respawnHeld(other), false);
    window.playerHealth = { isKO: () => false };
    boss.npcBodyPos = () => ({ x: 0, y: 0 });
    assert.equal(boss.determineState({ x: 0, y: 0 }), 'patrol');
    window.MinigameFramework = { currentMinigame: {} };
    for (let t = 0; t <= 5000; t += 50) manager._stepRespawnGrace(t);
    assert.equal(manager.respawnGraceMs, leash.RESPAWN_GRACE_MS, 'a window over the game stops the clock');
    window.MinigameFramework = null;
    for (let t = 5050; t <= 8100; t += 50) manager._stepRespawnGrace(t);
    assert.equal(manager.respawnHeld(boss), false);
    delete window.playerHealth;
});
