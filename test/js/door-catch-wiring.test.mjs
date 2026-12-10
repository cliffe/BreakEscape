// Door catch wiring in core/player.js: applyDoorCatch's latch life cycle, the seating guard at its call
// site and the order against the early returns. The real function source is extracted and run against a
// fake body. Run with: node test/js/door-catch-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'door-catch-wiring-'));
writeFileSync(join(dir, 'pd.mjs'), readFileSync(join(js, 'systems/path-doorways.js'), 'utf8'));
const { doorCatchVelocity, canonicalDoorway } = await import(pathToFileURL(join(dir, 'pd.mjs')).href);

const playerSrc = readFileSync(join(js, 'core/player.js'), 'utf8');
const fnSrc = playerSrc.match(/let doorCatchLatch = null;[^\n]*\n(?:\/\*\*[^\n]*\n)?function applyDoorCatch\(\) \{[\s\S]*?\n\}\n/)[0];
const callSrc = playerSrc.match(/if \(!window\.seating\?\.drivesPlayer\?\.\(\)\) applyDoorCatch\(\);/)[0];
assert.match(playerSrc, /import \{[^}]*doorCatchVelocity[^}]*\} from '\.\.\/systems\/path-doorways\.js';/);

const EAST = canonicalDoorway({ x: 304, y: 80, direction: 'east' });
const fakeBody = (x, y, vx, vy, blocked) => ({
    center: { x, y }, halfWidth: 9, halfHeight: 5, velocity: { x: vx, y: vy }, blocked,
    calls: [], setVelocity(a, b) { this.calls.push([a, b]); this.velocity = { x: a, y: b }; },
});
// The real shape: gameRef is the Phaser Scene, whose loop is scene.game.loop (a Scene has no .loop)
function rig(window, delta = 50, rawDelta) {
    const gameRef = { game: { loop: { delta, rawDelta } } };
    const player = { body: null };
    const run = new Function('player', 'window', 'gameRef', 'doorCatchVelocity',
        `${fnSrc}\n${'const callIt = () => { ' + callSrc + ' };'}\nreturn { applyDoorCatch, callIt, latch: () => doorCatchLatch };`);
    const dts = [];
    const api = run(player, window, gameRef, (...a) => { dts.push(a[5]); return doorCatchVelocity(...a); });
    return { player, api, dts };
}
const NONE = { none: true };

test('a blocked push below an open door is steered, and the counter runs only with the test bridge', () => {
    const win = { pathfindingManager: { openDoorways: [EAST] }, seating: { drivesPlayer: () => false } };
    const { player, api } = rig(win);
    player.body = fakeBody(279, 100, 150, 0, { right: true });
    api.applyDoorCatch();
    assert.equal(player.body.calls.length, 1);
    assert.ok(player.body.calls[0][1] < 0 && player.body.calls[0][0] === 0);
    assert.equal(api.latch(), EAST);
    assert.equal(win.__doorCatchFrames, undefined, 'production build: no window counter');
    win.__test = {};
    player.body = fakeBody(279, 100, 150, 0, { right: true });
    api.applyDoorCatch();
    assert.equal(win.__doorCatchFrames, 1);
});

test('latch carries a slide with no contact; it clears on zero velocity, a vanished doorway, or free movement', () => {
    const win = { pathfindingManager: { openDoorways: [EAST] }, seating: { drivesPlayer: () => false } };
    const { player, api } = rig(win);
    player.body = fakeBody(279, 100, 150, 0, { right: true });
    api.applyDoorCatch();
    assert.equal(api.latch(), EAST);
    // next frame: the pure slide left the wall (blocked.none) but the latch keeps it going
    player.body = fakeBody(279, 96, 150, 0, NONE);
    api.applyDoorCatch();
    assert.equal(player.body.calls.length, 1, 'still steered');
    assert.equal(api.latch(), EAST);
    // the player stops pressing: zero velocity drops the latch
    player.body = fakeBody(279, 96, 0, 0, NONE);
    api.applyDoorCatch();
    assert.equal(player.body.calls.length, 0);
    assert.equal(api.latch(), null);
    // latch again, then the door shuts (leaves the list): no steer, latch gone
    player.body = fakeBody(279, 100, 150, 0, { right: true });
    api.applyDoorCatch();
    assert.equal(api.latch(), EAST);
    win.pathfindingManager.openDoorways = [];
    player.body = fakeBody(279, 96, 150, 0, NONE);
    api.applyDoorCatch();
    assert.equal(player.body.calls.length, 0);
    assert.equal(api.latch(), null);
    // latch again, then the player is free (blocked none) and the latch has nothing to hold: next call after a room change
    win.pathfindingManager.openDoorways = [EAST];
    player.body = fakeBody(279, 100, 150, 0, { right: true });
    api.applyDoorCatch();
    assert.equal(api.latch(), EAST);
    player.body = fakeBody(100, 200, 150, 0, NONE); // far from the door (a room transition moved the player)
    api.applyDoorCatch();
    assert.equal(player.body.calls.length, 0);
    assert.equal(api.latch(), null, 'out of window: latch dropped');
    // and with no latch and no contact the function leaves early without touching the body
    player.body = fakeBody(279, 100, 150, 0, NONE);
    api.applyDoorCatch();
    assert.equal(player.body.calls.length, 0);
});

test('no body, no open doorways: nothing happens and the latch is cleared', () => {
    const win = { pathfindingManager: { openDoorways: [] }, seating: { drivesPlayer: () => false } };
    const { player, api } = rig(win);
    player.body = fakeBody(279, 100, 150, 0, { right: true });
    api.applyDoorCatch();
    assert.equal(player.body.calls.length, 0);
    player.body = null;
    api.applyDoorCatch();
});

test('the call site skips the catch while seating drives the player', () => {
    for (const [drives, expected] of [[true, 0], [false, 1]]) {
        const win = { pathfindingManager: { openDoorways: [EAST] }, seating: { drivesPlayer: () => drives } };
        const { player, api } = rig(win);
        player.body = fakeBody(279, 100, 150, 0, { right: true });
        api.callIt();
        assert.equal(player.body.calls.length, expected, `drivesPlayer ${drives}`);
    }
    const { player, api } = rig({ pathfindingManager: { openDoorways: [EAST] } }); // no seating system at all
    player.body = fakeBody(279, 100, 150, 0, { right: true });
    api.callIt();
    assert.equal(player.body.calls.length, 1);
});

test('the catch runs after the early returns for KO, disabled movement and blocking, and after the input is set', () => {
    const fn = playerSrc.slice(playerSrc.indexOf('export function updatePlayerMovement()'));
    const at = (re) => { const m = fn.search(re); assert.ok(m >= 0, String(re)); return m; };
    const call = at(/applyDoorCatch\(\);/);
    assert.ok(at(/isKO\(\)\)/) < call);
    assert.ok(at(/if \(player\.disableMovement\) \{\s*player\.body\.setVelocity\(0, 0\);\s*return;/) < call);
    assert.ok(at(/playerCombat\?\.isBlocking/) < call);
    assert.ok(at(/updatePlayerKeyboardMovement\(\);/) < call);
    assert.ok(at(/updatePlayerMouseMovement\(\);/) < call);
});

test('the frame time comes from scene.game.loop: a Scene-level .loop is ignored, the larger of delta and rawDelta is used', () => {
    const win = { pathfindingManager: { openDoorways: [EAST] } };
    const { player, api, dts } = rig(win, 50);
    player.body = fakeBody(279, 100, 150, 0, { right: true });
    api.applyDoorCatch();
    assert.equal(dts[0], 0.05, 'dt is the loop delta, not the 1/60 fallback');
    const hitch = rig(win, 20, 90);
    hitch.player.body = fakeBody(279, 100, 150, 0, { right: true });
    hitch.api.applyDoorCatch();
    assert.equal(hitch.dts[0], 0.09, 'a hitch frame (raw above smoothed) widens dt');
    assert.doesNotMatch(fnSrc, /gameRef\?\.loop/, 'a Scene has no .loop');
});

// A sprint at a low frame rate, 30 px off an east door, through the real applyDoorCatch dt path: the
// frame time is only what scene.game.loop.delta says (1/60 would stall it, as it did before the fix).
// stepFps is the rate the body actually moves at; it differs from the loop delta in the mismatch case.
function sprintCrossing(fps, stepFps = fps) {
    const win = { pathfindingManager: { openDoorways: [EAST] }, seating: { drivesPlayer: () => false } };
    const { player, api } = rig(win, 1000 / fps);
    let x = 279, y = 110, blocked = true, crossed = -1;
    for (let i = 0; i < 100 && crossed < 0; i++) {
        player.body = fakeBody(x, y, 225, 0, blocked ? { right: true } : NONE);
        api.applyDoorCatch();
        const [vx, vy] = player.body.calls.length ? player.body.calls.at(-1) : [225, 0];
        const nx = x + vx / stepFps, ny = y + vy / stepFps;
        const inGap = ny - 5 >= 68 && ny + 5 <= 92;
        blocked = nx >= 279 && !inGap;
        x = blocked ? Math.min(nx, 279) : nx;
        y = ny;
        if (x > 330) crossed = i + 1;
    }
    return { crossed, x, y };
}

test('a sprint at 4 to 20 fps with the player 30 px off an east door crosses through the real dt path', () => {
    for (const fps of [4, 5, 6, 8, 10, 12, 15, 20]) {
        const { crossed, x, y } = sprintCrossing(fps);
        assert.ok(crossed > 0 && crossed < 30, `${fps} fps: ended ${x.toFixed(1)},${y.toFixed(1)}`);
    }
});

test('a sprint still crosses when the physics step is longer than the loop dt', () => {
    for (const [fps, stepFps] of [[20, 12], [12, 8]]) {
        const { crossed, x, y } = sprintCrossing(fps, stepFps);
        assert.ok(crossed > 0 && crossed < 30, `dt ${fps} fps, step ${stepFps} fps: ended ${x.toFixed(1)},${y.toFixed(1)}`);
    }
});

// ---- the `shut` flag wiring (doors.js creation and openDoor, npc-pathfinding.js markDoorWalkable) ----
const doorsSrc = readFileSync(join(js, 'systems/doors.js'), 'utf8');
globalThis.window = globalThis.window || {};
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');

test('markDoorWalkable: created shut, cleared by the real open, never re-flagged by the far room', () => {
    const pm = { openDoorways: [], roomBounds: new Map() }; // no room bounds: only the doorway record runs
    const mark = (...a) => NPCPathfindingManager.prototype.markDoorWalkable.call(pm, ...a);
    mark('a', 48, 32, 'north', true); // creation of an unlocked N door
    assert.equal(pm.openDoorways.length, 1);
    assert.equal(pm.openDoorways[0].shut, true);
    mark('a', 48, 32, 'north');       // openDoor, this room
    assert.ok(!pm.openDoorways[0].shut, 'the real open clears the flag');
    mark('b', 48, 32, 'south', true); // the far room's sprite is created after the open
    assert.equal(pm.openDoorways.length, 1);
    assert.ok(!pm.openDoorways[0].shut, 'a later creation does not re-flag an open door');
    assert.equal(doorCatchVelocity({ x: 68, y: 69, halfW: 9, halfH: 5 }, { x: 0, y: -150 }, { up: true }, pm.openDoorways) !== null, true);
});

test('doors.js: the creation call passes shut=true, the two openDoor calls pass nothing', () => {
    const calls = [...doorsSrc.matchAll(/^[^\n/]*\bpathfindingManager\.markDoorWalkable\(([\s\S]*?)\);/gm)].map(m => m[1].replace(/\/\/.*$/gm, '').trim());
    assert.ok(calls.length >= 3, 'creation plus the two openDoor calls');
    const creation = calls.filter(c => /,\s*true$/.test(c));
    assert.equal(creation.length, 1, 'exactly one call passes shut=true');
    assert.equal(calls.filter(c => !/\btrue\b/.test(c)).length, calls.length - 1, 'every other call passes nothing');
    assert.match(doorsSrc.slice(doorsSrc.indexOf('!isGate && !doorSprite.doorProperties.locked')), /^[\s\S]{0,200}markDoorWalkable/);
});
