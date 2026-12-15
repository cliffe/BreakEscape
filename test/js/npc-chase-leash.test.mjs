// 7.1a (m06 D8, m07 U10, m08 E11): a hostile NPC with behavior.hostile.leash
// gives up the chase past chaseRange from its post (combat-config.js, or
// behavior.hostile.chaseRange) or when the player leaves its room, and goes
// back to its post. Without leash it follows the player anywhere.
// Run with: node --test test/js/npc-chase-leash.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'npc-chase-leash-'));
writeFileSync(join(dir, 'constants-stub.mjs'), 'export const TILE_SIZE = 32;');
writeFileSync(join(dir, 'pathfinding-stub.mjs'), 'export class NPCPathfindingManager {}');
writeFileSync(join(dir, 'combat-config.mjs'), readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
writeFileSync(join(dir, 'npc-chase-leash.mjs'), readFileSync(join(js, 'systems/npc-chase-leash.js'), 'utf8'));
writeFileSync(join(dir, 'hostile-config.mjs'), readFileSync(join(js, 'systems/hostile-config.js'), 'utf8'));
writeFileSync(join(dir, 'fight-styles.mjs'), readFileSync(join(js, 'systems/fight-styles.js'), 'utf8'));
writeFileSync(join(dir, 'npc-behavior.mjs'), readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants-stub.mjs'")
    .replace("'./npc-pathfinding.js'", "'./pathfinding-stub.mjs'")
    .replace("'../config/combat-config.js'", "'./combat-config.mjs'")
    .replace("'./hostile-config.js'", "'./hostile-config.mjs'")
    .replace("'./npc-chase-leash.js'", "'./npc-chase-leash.mjs'")
    .replace("'./fight-styles.js'", "'./fight-styles.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
const silently = fn => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const { hostileMayChase, resolveChaseRange } = await import(pathToFileURL(join(dir, 'npc-chase-leash.mjs')).href);
const { COMBAT_CONFIG } = await import(pathToFileURL(join(dir, 'combat-config.mjs')).href);
const { default: behaviorModule } = await silently(() => import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href));
const { NPCBehavior } = behaviorModule;

const post = { x: 0, y: 0, roomId: 'office' };

test('the leash: inside the range and the room, the NPC chases', () => {
    assert.equal(hostileMayChase({ playerPos: { x: 100, y: 0 }, playerRoomId: 'office', anchor: post, chaseRange: 400 }), true);
});

test('the leash: a player in a room joined to the post room by an open outdoor join does not count as having left it', () => {
    const joined = (a, b) => (a === 'quay_w' && b === 'office') || (a === 'office' && b === 'quay_w');
    const args = { playerPos: { x: 100, y: 0 }, anchor: post, chaseRange: 400 };
    assert.equal(hostileMayChase({ ...args, playerRoomId: 'quay_w' }), false);
    assert.equal(hostileMayChase({ ...args, playerRoomId: 'quay_w', roomsJoined: joined }), true);
    assert.equal(hostileMayChase({ ...args, playerRoomId: 'cliff', roomsJoined: joined }), false);
    // the range still applies across the join
    assert.equal(hostileMayChase({ ...args, playerPos: { x: 500, y: 0 }, playerRoomId: 'quay_w', roomsJoined: joined }), false);
});

test('the leash: past the range, it gives up', () => {
    assert.equal(hostileMayChase({ playerPos: { x: 401, y: 0 }, playerRoomId: 'office', anchor: post, chaseRange: 400 }), false);
    assert.equal(hostileMayChase({ playerPos: { x: 150, y: 0 }, playerRoomId: 'office', anchor: post, chaseRange: 128 }), false);
});

test('the leash: at its own door, it gives up unless chaseAcrossRooms', () => {
    const p = { playerPos: { x: 60, y: 0 }, playerRoomId: 'lobby', anchor: post, chaseRange: 400 };
    assert.equal(hostileMayChase(p), false);
    assert.equal(hostileMayChase({ ...p, acrossRooms: true }), true);
});

test('chaseRange: a positive scenario value wins, else the combat-config default', () => {
    assert.equal(resolveChaseRange(200, 400), 200);
    assert.equal(resolveChaseRange(undefined, 400), 400);
    assert.equal(resolveChaseRange(-1, 400), 400);
    assert.equal(resolveChaseRange('200', 400), 400);
});

// A hostile guard standing at its post (0, 0) in 'office'; the NPC is at `at`.
function guard(config = {}, at = { x: 0, y: 0 }) {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'guard';
    b.roomId = 'office';
    b.homeRoomId = 'office';
    b.homePosition = { x: 0, y: 0 };
    b.returningHome = false;
    b.chasePath = [];
    b.chasePathIndex = 0;
    b._chaseAnchor = null;
    b._lastChaseAt = 0;
    b._gaveUpChase = false;
    b.sprite = { x: at.x, y: at.y, body: { center: { ...at }, setVelocity() {} } };
    b.config = silently(() => b.parseConfig(config));
    b.npcBodyPos = () => ({ ...at });
    return b;
}
window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };

test('parseConfig: chaseRange defaults to combat-config.js; a scenario can override it', () => {
    assert.equal(guard().config.hostile.chaseRange, COMBAT_CONFIG.npc.chaseRange);
    assert.equal(guard({ hostile: { chaseRange: 96 } }).config.hostile.chaseRange, 96);
    assert.equal(guard().config.hostile.chaseAcrossRooms, false);
    assert.equal(guard({ hostile: { chaseAcrossRooms: true } }).config.hostile.chaseAcrossRooms, true);
});

test('a hostile chases the player inside its room', () => {
    window.currentPlayerRoom = 'office';
    assert.equal(guard().determineState({ x: 100, y: 0 }), 'chase');
});

test('the player steps through the door: the hostile gives up and walks home', () => {
    window.currentPlayerRoom = 'lobby';
    // Chased 120 px from its post; the home-push logic has set a walk home
    const b = guard({ hostile: { leash: true } }, { x: 120, y: 0 });
    b.returningHome = true;
    b.config.patrol.enabled = true;
    const state = silently(() => b.determineState({ x: 150, y: 0 }));
    assert.equal(state, 'patrol', 'walks back rather than chasing or staring');
    assert.equal(b._gaveUpChase, true);

    window.currentPlayerRoom = 'office';
    assert.equal(b.determineState({ x: 150, y: 0 }), 'chase', 'back inside the leash: chases again');
});

test('past a per-NPC chaseRange the hostile gives up, even in its own room', () => {
    window.currentPlayerRoom = 'office';
    const b = guard({ hostile: { leash: true, chaseRange: 64, aggroDistance: 200 } }, { x: 40, y: 0 });
    assert.notEqual(silently(() => b.determineState({ x: 120, y: 0 })), 'chase');
    assert.equal(b.determineState({ x: 60, y: 0 }), 'chase');
});

test('leashed, chaseAcrossRooms: true still follows through doors', () => {
    window.currentPlayerRoom = 'lobby';
    assert.equal(guard({ hostile: { leash: true, chaseAcrossRooms: true } }).determineState({ x: 100, y: 0 }), 'chase');
});

test('parseConfig: the leash is off unless leash: true', () => {
    assert.equal(guard().config.hostile.leash, false);
    assert.equal(guard({ hostile: { leash: 'yes' } }).config.hostile.leash, false);
    assert.equal(guard({ hostile: { leash: true } }).config.hostile.leash, true);
});

test('unleashed (the default), a hostile follows through doors and past chaseRange', () => {
    window.currentPlayerRoom = 'lobby';
    assert.equal(guard().determineState({ x: 100, y: 0 }), 'chase');
    window.currentPlayerRoom = 'office';
    const b = guard({ hostile: { chaseRange: 64, aggroDistance: 200 } }, { x: 40, y: 0 });
    assert.equal(b.determineState({ x: 120, y: 0 }), 'chase');
});

// Stale post on a patroller (m04 E1 proof, 15 Dec): the post was taken where the guard stood when
// the player first came inside aggro distance, then never moved while the guard patrolled on.
test('shouldRefreshChaseAnchor: only a patroller with a post that has been idle past the grace', async () => {
    const { shouldRefreshChaseAnchor } = await import(pathToFileURL(join(dir, 'npc-chase-leash.mjs')).href);
    const base = { patrolling: true, hasAnchor: true, lastChaseAt: 0, now: 5000 };
    assert.equal(shouldRefreshChaseAnchor(base), true);
    assert.equal(shouldRefreshChaseAnchor({ ...base, now: 1000 }), false, 'mid-fight: keep the post');
    assert.equal(shouldRefreshChaseAnchor({ ...base, patrolling: false }), false, 'stationary or walking home: home is the post');
    assert.equal(shouldRefreshChaseAnchor({ ...base, hasAnchor: false }), false);
});

test('a patroller that gave up in one room chases from where it now stands', () => {
    window.currentPlayerRoom = 'lobby';
    let at = { x: 0, y: 0 };
    const b = guard({ hostile: { leash: true, chaseRange: 160, aggroDistance: 400 }, patrol: { enabled: true } }, at);
    b.npcBodyPos = () => ({ ...at });
    // Player in the next room: it gives up, post = (0,0) in 'office'
    assert.equal(silently(() => b.determineState({ x: 100, y: 0 })), 'patrol');
    assert.equal(b._chaseAnchor.roomId, 'office');
    // The guard patrols through the door into the lobby; 2 s later the player is beside it
    b.roomId = 'lobby';
    at = { x: 300, y: 0 };
    b._lastChaseAt = Date.now() - 2000;
    assert.equal(silently(() => b.determineState({ x: 330, y: 0 })), 'chase', 'fresh post in the player room');
    assert.deepEqual({ x: b._chaseAnchor.x, roomId: b._chaseAnchor.roomId }, { x: 300, roomId: 'lobby' });
});

test('a chase under way keeps its post (no refresh while chasing each frame)', () => {
    window.currentPlayerRoom = 'office';
    let at = { x: 0, y: 0 };
    const b = guard({ hostile: { leash: true, chaseRange: 160, aggroDistance: 400 }, patrol: { enabled: true } }, at);
    b.npcBodyPos = () => ({ ...at });
    assert.equal(b.determineState({ x: 50, y: 0 }), 'chase');
    at = { x: 100, y: 0 };
    assert.equal(b.determineState({ x: 150, y: 0 }), 'chase');
    assert.equal(b._chaseAnchor.x, 0, 'post is where the chase began');
    assert.equal(silently(() => b.determineState({ x: 260, y: 0 })), 'patrol', 'past 160 px of the post it still gives up');
});

// eh_lodge doormen: one deferred waypoint, leashed. The post is the waypoint, not where it stopped.
const wp = (x, y) => ({ worldX: x, worldY: y, dwellTime: 500 });

test('nearestPatrolPost: the nearest usable waypoint, or null', async () => {
    const { nearestPatrolPost } = await import(pathToFileURL(join(dir, 'npc-chase-leash.mjs')).href);
    assert.deepEqual(nearestPatrolPost([wp(300, 0), wp(0, 0)], { x: 250, y: 10 }), { x: 300, y: 0 });
    assert.equal(nearestPatrolPost(null, { x: 0, y: 0 }), null);
    assert.equal(nearestPatrolPost([{ dwellTime: 0 }], { x: 0, y: 0 }), null);
});

test('a leashed patroller posts on its waypoint, not where it stood when the player came near', () => {
    window.currentPlayerRoom = 'office';
    const at = { x: 380, y: 0 };
    const b = guard({ hostile: { leash: true, chaseRange: 160, aggroDistance: 400 }, patrol: { enabled: true } }, at);
    b.config.patrol.waypoints = [wp(300, 0)];
    b.npcBodyPos = () => ({ ...at });
    assert.equal(silently(() => b.determineState({ x: 400, y: 0 })), 'chase');
    assert.equal(b._chaseAnchor.x, 300);
});

test('a lured leashed patroller gives up near its waypoint and re-posts there, so it cannot be led away in steps', () => {
    window.currentPlayerRoom = 'office';
    let at = { x: 300, y: 0 };
    const b = guard({ hostile: { leash: true, chaseRange: 160, aggroDistance: 400 }, patrol: { enabled: true } }, at);
    b.config.patrol.waypoints = [wp(300, 0)];
    b.npcBodyPos = () => ({ ...at });
    assert.equal(b.determineState({ x: 340, y: 0 }), 'chase');
    // Player backs off 200 px past the post: the guard stops where the leash ends (about 460)
    at = { x: 455, y: 0 };
    assert.equal(silently(() => b.determineState({ x: 520, y: 0 })), 'patrol', 'past 160 px of the waypoint: gives up');
    // 2 s later, standing 155 px out, it re-posts on the waypoint, not on its own spot
    b._lastChaseAt = Date.now() - 2000;
    assert.equal(silently(() => b.determineState({ x: 520, y: 0 })), 'patrol', 'still refused: 220 px from the waypoint');
    assert.equal(b._chaseAnchor.x, 300);
    // On its walk back to the waypoint the player is no longer within reach of the post
    at = { x: 310, y: 0 };
    assert.equal(b.determineState({ x: 330, y: 0 }), 'chase', 'back at the waypoint it takes the fight again');
    assert.ok(Math.abs(at.x - 300) < 30, 'ends near its waypoint');
});

// EH1: a leashed hostile whose patrol is deferred (start_patrol never fired) is a stationary NPC
// for the leash: it posts on its spawn, never on the spot where it stopped.
test('a deferred-patrol hostile woken and led off posts on its spawn, and is sent home', () => {
    window.currentPlayerRoom = 'office';
    const b = guard({ hostile: { leash: true, chaseRange: 100, aggroDistance: 400 }, patrol: { enabled: true, startDeferred: true } }, { x: 0, y: 0 });
    assert.equal(b.config.patrol.enabled, false, 'deferred patrol stays off until start_patrol');
    b.config.patrol.waypoints = [wp(64, 0)];
    let at = { x: 60, y: 0 };
    b.npcBodyPos = () => ({ ...at });
    // Woken 60 px out; its post is the spawn (0,0), not where it stands
    assert.equal(silently(() => b.determineState({ x: 90, y: 0 })), 'chase');
    assert.deepEqual({ x: b._chaseAnchor.x, y: b._chaseAnchor.y }, { x: 0, y: 0 });
    // Player escapes beyond the leash; 2 s later it still posts on the spawn, so it gives up again
    at = { x: 95, y: 0 };
    assert.notEqual(silently(() => b.determineState({ x: 200, y: 0 })), 'chase');
    b._lastChaseAt = Date.now() - 2000;
    assert.notEqual(silently(() => b.determineState({ x: 200, y: 0 })), 'chase');
    assert.equal(b._chaseAnchor.x, 0, 'the post did not move to where it stopped');
});

// Live failure (test_leash_patrol 6b): it gave up 16 px from its spawn, inside the 32 px
// home-push threshold, so nothing sent it home and it stood where it stopped.
test('a stationary hostile that gives up within the home-push threshold still walks home', () => {
    window.currentPlayerRoom = 'office';
    const b = guard({ hostile: { leash: true, chaseRange: 100, aggroDistance: 400 }, patrol: { enabled: true, startDeferred: true } }, { x: 0, y: 0 });
    let at = { x: 16, y: 0 };
    b.npcBodyPos = () => ({ ...at });
    assert.equal(silently(() => b.determineState({ x: 60, y: 0 })), 'chase');
    assert.notEqual(silently(() => b.determineState({ x: 400, y: 0 })), 'chase');
    assert.equal(b._gaveUpChase, true);
    silently(() => b.checkAndHandleHomePush());
    assert.equal(b.returningHome, true, 'sent home');
    assert.equal(b.config.patrol.enabled, true, 'home walk is a one-waypoint patrol');
    assert.equal(b.config.patrol.waypoints[0].worldX, 0, 'its waypoint is the spawn');
    assert.equal(silently(() => b.determineState({ x: 400, y: 0 })), 'patrol');
});

// Live proof 4 (6b again): the walk home ends on a grid cell up to a tile from the spawn, so the
// 12 px arrival test never passed and the guard stood 17 px short with patrol on for good.
test('a finished walk home that ends 17 px short of the spawn counts as arrived', () => {
    window.currentPlayerRoom = 'office';
    let at = { x: 17, y: 0 };
    const b = guard({ hostile: { leash: true, chaseRange: 100, aggroDistance: 400 }, patrol: { enabled: true, startDeferred: true } }, { x: 0, y: 0 });
    b.npcBodyPos = () => ({ ...at });
    silently(() => b.determineState({ x: 60, y: 0 }));
    silently(() => b.determineState({ x: 400, y: 0 }));
    silently(() => b.checkAndHandleHomePush());
    assert.equal(b.returningHome, true);
    assert.equal(b.patrolReachedTime, 0, 'walk not yet done');
    silently(() => b.checkAndHandleHomePush());
    assert.equal(b.returningHome, true, 'still walking: not arrived at once');
    let reset = null;
    b.sprite.body.reset = (x, y) => { reset = { x, y }; };
    b.sprite.x = 17; b.sprite.y = 0;
    b.patrolReachedTime = 5000;       // updatePatrol: path complete
    b.pathFollowingActive = false;
    silently(() => b.checkAndHandleHomePush());
    assert.equal(b.returningHome, false, 'arrived');
    assert.deepEqual(reset, { x: 0, y: 0 }, 'snapped the last stretch onto the spawn');
    assert.equal(b.config.patrol.enabled, false, 'stands at home again');
});
