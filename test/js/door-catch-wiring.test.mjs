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
    center: { x, y }, halfWidth: 5, halfHeight: 5, velocity: { x: vx, y: vy }, blocked,
    calls: [], setVelocity(a, b) { this.calls.push([a, b]); this.velocity = { x: a, y: b }; },
});
// the feet box is 10 high, 10 wide here for the E/W maths (halfWidth is unused for an E door)
function rig(window) {
    const gameRef = { loop: { delta: 50 } };
    const player = { body: null };
    const run = new Function('player', 'window', 'gameRef', 'doorCatchVelocity',
        `${fnSrc}\n${'const callIt = () => { ' + callSrc + ' };'}\nreturn { applyDoorCatch, callIt, latch: () => doorCatchLatch };`);
    const api = run(player, window, gameRef, doorCatchVelocity);
    return { player, api };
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
