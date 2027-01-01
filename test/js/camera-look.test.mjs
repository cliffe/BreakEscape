// A room's camera look (systems/camera-look.js): its pure maths, and the runtime on a fake scene and camera (no
// Phaser, no DOM). Run: node test/js/camera-look.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA_LOOK, lookSettings, stepFor, shouldLook, lookOffset, lookOffsetX, lookShare, lookBlockedBy, createCameraLook } from '../../public/break_escape/js/systems/camera-look.js';

console.log = () => {};   // the runtime's one-line notes

// ---- pure maths ---------------------------------------------------------------------------------------------------

test('settings: y is required; steps sorted; ms and marginPx clamped with defaults', () => {
    assert.equal(lookSettings(null), null);
    assert.equal(lookSettings({ global: 'g' }), null);
    const s = lookSettings({ y: 0.5, global: 'doom_level', steps: [80, 35, 'x', 55, 100] });
    assert.deepEqual(s, { y: 0.5, x: null, global: 'doom_level', steps: [35, 55, 80, 100], ms: CAMERA_LOOK.ms.dflt, panMs: null, marginPx: CAMERA_LOOK.marginPx.dflt });
    assert.ok(s.ms >= 1500 && s.ms <= 2000, 'the default look is 1.5 to 2 s in all');
    assert.equal(lookSettings({ y: 1, ms: 99999, marginPx: -5 }).ms, CAMERA_LOOK.ms.max);
    assert.equal(lookSettings({ y: 1, ms: 99999, marginPx: -5 }).marginPx, 0);
});

test('steps reached', () => {
    const steps = [35, 55, 80, 100];
    assert.equal(stepFor(20, steps), 0);
    assert.equal(stepFor(35, steps), 1);
    assert.equal(stepFor(79, steps), 2);
    assert.equal(stepFor(100, steps), 4);
    assert.equal(stepFor(undefined, steps), 0);
    assert.equal(stepFor('55', steps), 2);
});

test('when a look is due', () => {
    assert.equal(shouldLook({ seen: false, lastStep: 0, step: 0 }), 'arrival');
    assert.equal(shouldLook({ seen: true, lastStep: 1, step: 1 }), null);
    assert.equal(shouldLook({ seen: true, lastStep: 1, step: 2 }), 'step');
    assert.equal(shouldLook({ seen: true, lastStep: 3, step: 2 }), null);
});

test('offset: the target row marginPx below the top; zoom via the view height; never past the bounds; never down', () => {
    // player at y 900, row at y 400, view 720 high: centre must be 400 - 40 + 360 = 720, so offset 900 - 720 = 180
    assert.deepEqual(lookOffset({ playerY: 900, targetY: 400, viewH: 720, marginPx: 40 }), { y: 180, reason: null });
    // a phone view (844x390) at zoom 1: a shorter view needs a larger look
    assert.equal(lookOffset({ playerY: 900, targetY: 400, viewH: 390, marginPx: 40 }).y, 345);
    // zoom 2 on the same phone: worldView height 195
    assert.equal(lookOffset({ playerY: 900, targetY: 400, viewH: 195, marginPx: 40 }).y, 443);   // 442.5, rounded
    // bounds: the view's top may not go above y 500, so the look stops there
    const b = lookOffset({ playerY: 900, targetY: 400, viewH: 390, marginPx: 40, bounds: { y: 500, height: 2000 } });
    assert.equal(b.y, 900 - 500 - 195);
    // already in view (or the bounds leave nothing to show)
    assert.deepEqual(lookOffset({ playerY: 500, targetY: 400, viewH: 720, marginPx: 40 }), { y: null, reason: 'in view' });
    assert.equal(lookOffset({ playerY: 900, targetY: 400, viewH: 390, marginPx: 40, bounds: { y: 900 - 195, height: 2000 } }).reason, 'in view');
    assert.equal(lookOffset({ playerY: 900, targetY: 400, viewH: 0 }).reason, 'no view');
});

test('timeline: pan, hold, pan back; reduced motion cuts; -1 once over', () => {
    const ms = 1800;
    assert.equal(lookShare(0, { ms }), 0);
    assert.ok(lookShare(200, { ms }) > 0 && lookShare(200, { ms }) < 1);
    assert.equal(lookShare(900, { ms }), 1);
    assert.ok(lookShare(1700, { ms }) > 0 && lookShare(1700, { ms }) < 1);
    assert.equal(lookShare(1800, { ms }), -1);
    for (const t of [0, 1, 450, 900, 1799]) assert.equal(lookShare(t, { ms, reduced: true }), 1, `reduced at ${t}`);
    assert.equal(lookShare(1800, { ms, reduced: true }), -1);
});

test('settings: optional x and panMs; panMs clamped and never more than half the look', () => {
    const s = lookSettings({ y: 0.5, x: 9.5, ms: 2800, panMs: 450 });
    assert.equal(s.x, 9.5);
    assert.equal(s.ms, 2800);
    assert.equal(s.panMs, 450);
    assert.equal(lookSettings({ y: 1, x: 'left' }).x, null);
    assert.equal(lookSettings({ y: 1, panMs: 5 }).panMs, CAMERA_LOOK.panMs.min);
    assert.equal(lookSettings({ y: 1, ms: 1000, panMs: 1500 }).panMs, 500);
});

test('timeline with panMs: a longer look keeps the pan speed and holds longer', () => {
    const o = { ms: 2800, panMs: 450 };
    // the default 1800 ms look pans over 450 ms; so does this one
    assert.equal(lookShare(225, o), lookShare(225, { ms: 1800 }));
    assert.equal(lookShare(450, o), 1);
    assert.equal(lookShare(2350, o), 1, 'holds until the last 450 ms');
    assert.ok(lookShare(2575, o) > 0 && lookShare(2575, o) < 1);
    assert.equal(lookShare(2800, o), -1);
});

test('offset x: centres the target column; bounds; a small move is skipped', () => {
    // player at x 300, target at x 484: the view's centre moves right, offset 300 - 484
    assert.equal(lookOffsetX({ playerX: 300, targetX: 484, viewW: 844 }), -184);
    assert.equal(lookOffsetX({ playerX: 300, targetX: 304, viewW: 844 }), null, 'under minShiftPx');
    // bounds 0..900: the view's right edge may not pass 900, so the centre stops at 900 - 422 = 478
    assert.equal(lookOffsetX({ playerX: 300, targetX: 700, viewW: 844, bounds: { x: 0, width: 900 } }), 300 - 478);
    // bounds narrower than the view: centred on them (x 300, where the view already is, so nothing moves)
    assert.equal(lookOffsetX({ playerX: 300, targetX: 700, viewW: 844, bounds: { x: 0, width: 600 } }), null);
    assert.equal(lookOffsetX({ playerX: 200, targetX: 700, viewW: 844, bounds: { x: 0, width: 600 } }), -100);
    assert.equal(lookOffsetX({ playerX: 300, targetX: 700, viewW: 0 }), null);
});

test('every reason it waits or ends', () => {
    const none = {};
    assert.equal(lookBlockedBy(none, null), null);
    assert.equal(lookBlockedBy(none, null, { taken: 'cthulhu' }), 'camera taken');
    assert.equal(lookBlockedBy(none, null, { following: false }), 'camera taken');
    assert.equal(lookBlockedBy(none, null, { paused: true }), 'paused');
    assert.equal(lookBlockedBy({ endingStoodDown: () => true }, null), 'ending');
    assert.equal(lookBlockedBy({ playerIsKnockedOut: () => true }, null), 'knocked out');
    assert.equal(lookBlockedBy({ playerHealth: { isKO: () => true } }, null), 'knocked out');
    assert.equal(lookBlockedBy({ playerHasChaser: () => true }, null), 'chase');
    assert.equal(lookBlockedBy({ playerInFight: () => true }, null), 'fight');
    assert.equal(lookBlockedBy({ playerInCombat: () => true }, null), 'fight');
    assert.equal(lookBlockedBy({ missionBriefPending: true }, null), 'brief');
    assert.equal(lookBlockedBy({ MinigameFramework: { currentMinigame: {} } }, null), 'minigame');
    assert.equal(lookBlockedBy({ MinigameFramework: { currentMinigame: { _ending: true } } }, null), null);
    assert.equal(lookBlockedBy({ breakEscapeSessionOverlayShowing: true }, null), 'session');
    assert.equal(lookBlockedBy({ isVmContextActive: () => true }, null), 'vm');
    assert.equal(lookBlockedBy({ openModalCount: () => 1 }, null), 'modal');
    assert.equal(lookBlockedBy({ gameConfirmOpen: () => true }, null), 'modal');
    assert.equal(lookBlockedBy({ playerInFight: () => { throw new Error('x'); } }, null), null, 'a throwing check is not a block');
    const doc = (sel, extra = {}) => ({ querySelector: (q) => (q === sel ? {} : null), querySelectorAll: () => [], getElementById: () => null, ...extra });
    assert.equal(lookBlockedBy(none, { hidden: true }), 'hidden');
    assert.equal(lookBlockedBy(none, doc('.game-menu-overlay.visible')), 'menu');
    assert.equal(lookBlockedBy(none, doc('.game-confirm-overlay, .rite-overlay')), 'dialog');
    assert.equal(lookBlockedBy(none, doc('.tutorial-prompt-overlay, .tutorial-overlay')), 'tutorial');
    assert.equal(lookBlockedBy(none, doc('', { getElementById: (id) => (id === 'lab-popup' ? { style: { display: 'block' } } : null) })), 'popup');
    assert.equal(lookBlockedBy(none, doc('', { querySelectorAll: () => [{ isConnected: true, getClientRects: () => [1] }] })), 'screen');
    assert.equal(lookBlockedBy(none, doc('', { querySelectorAll: () => [{ isConnected: true, getClientRects: () => [] }] })), null);
});

// ---- runtime ------------------------------------------------------------------------------------------------------

function rig({ reduced = false, useBounds = false, start = 'square' } = {}) {
    const player = { x: 300, y: 900 };
    const offsets = [];
    const cam = {
        followOffset: { x: 3, y: 7 },
        worldView: { height: 390, width: 844 },
        _follow: player,
        useBounds, _bounds: { y: 0, height: 4000 },
        setFollowOffset(x, y) { this.followOffset = { x, y }; offsets.push(y); }
    };
    const handlers = {};
    const scene = { events: { on: (e, f) => { handlers[e] = f; }, once: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } } };
    const w = {
        t: 0, room: start, doom: 20, block: null, listeners: new Set(),
        settings: { door_steps: { y: 0.5, global: 'doom_level', steps: [35, 55, 80, 100] } }
    };
    const look = createCameraLook(scene, {
        now: () => w.t,
        room: () => w.room,
        setting: (id) => w.settings[id],
        roomTop: (id) => (id === 'door_steps' ? 400 : 2000),
        roomLeft: (id) => (id === 'door_steps' ? 100 : 0),
        global: (n) => (n === 'doom_level' ? w.doom : undefined),
        player: () => player,
        cam: () => cam,
        reduced: () => reduced,
        blockedBy: (o) => lookBlockedBy(w.block ? { [w.block]: () => true } : {}, null, o),
        listen: (fn) => w.listeners.add(fn),
        unlisten: (fn) => w.listeners.delete(fn)
    });
    // Runs the update loop for ms (16 ms frames)
    const run = (ms) => { const end = w.t + ms; while (w.t < end) { w.t += 16; handlers.update?.(); } };
    const press = (e = { type: 'pointerdown' }) => { for (const f of [...w.listeners]) f(e); };
    return { look, cam, player, w, run, press, offsets, handlers };
}

const restored = (r) => assert.deepEqual(r.cam.followOffset, { x: 3, y: 7 }, 'the saved offset is back');

test('a room without the setting: the camera is never touched', () => {
    const r = rig();
    r.run(5000);
    assert.equal(r.offsets.length, 0);
    assert.equal(r.look.state(), null);
});

test('arrival: pans up, holds, comes back, once', () => {
    const r = rig();
    r.run(500);
    r.w.room = 'door_steps';
    r.run(300);
    assert.equal(r.look.state(), 'playing');
    r.run(900);
    const top = Math.max(...r.offsets);
    assert.equal(top, 900 - (400 + 0.5 * 32) + 40 - 195, 'reaches the target offset');
    r.run(1500);
    assert.equal(r.look.state(), 'done');
    restored(r);
    assert.equal(r.w.listeners.size, 0, 'no press listener left');
    const n = r.offsets.length;
    r.run(3000);
    assert.equal(r.offsets.length, n, 'no repeat in the room');
    r.w.room = 'square'; r.run(500); r.w.room = 'door_steps'; r.run(3000);
    assert.equal(r.offsets.length, n, 'no repeat on coming back at the same step');
});

test('a step while in the room plays again; the same step does not', () => {
    const r = rig({ start: 'door_steps' });
    r.run(3000);
    assert.equal(r.look.state(), 'done');
    r.w.doom = 35; r.run(300);
    assert.equal(r.look.state(), 'playing');
    r.run(3000);
    restored(r);
    const n = r.offsets.length;
    r.w.doom = 40; r.run(3000);
    assert.equal(r.offsets.length, n, '40 is the same step as 35');
    r.w.doom = 100; r.run(300);
    assert.equal(r.look.state(), 'playing', 'a jump of several steps plays once');
    r.run(3000);
    restored(r);
    assert.equal(r.look.memory().door_steps.lastStep, 4);
});

test('a step while away shows on the next arrival, once', () => {
    const r = rig({ start: 'door_steps' });
    r.run(3000);
    r.w.room = 'square'; r.run(300);
    r.w.doom = 55; r.run(3000);
    assert.equal(r.look.state(), 'done', 'nothing plays elsewhere');
    const n = r.offsets.length;
    r.w.room = 'door_steps'; r.run(300);
    assert.equal(r.look.state(), 'playing');
    r.run(3000);
    restored(r);
    assert.ok(r.offsets.length > n);
});

test('reduced motion: cut up, hold, cut back', () => {
    const r = rig({ reduced: true, start: 'door_steps' });
    r.run(3000);
    const ys = [...new Set(r.offsets)];
    assert.deepEqual(ys, [900 - (400 + 0.5 * 32) + 40 - 195, 7], 'only the target and the old offset, no in-between');
    restored(r);
});

test('a tap or a new key ends it at once; a held key repeat does not', () => {
    const r = rig({ start: 'door_steps' });
    r.run(500);
    assert.equal(r.look.state(), 'playing');
    r.press({ type: 'keydown', repeat: true });
    assert.equal(r.look.state(), 'playing');
    r.press({ type: 'keydown', repeat: false });
    assert.equal(r.look.state(), 'pressed');
    restored(r);
    const r2 = rig({ start: 'door_steps' });
    r2.run(500);
    r2.press();
    assert.equal(r2.look.state(), 'pressed');
    restored(r2);
    r2.run(3000);
    assert.equal(r2.look.state(), 'pressed', 'a look cut short counts as seen');
});

for (const block of ['playerHasChaser', 'playerInFight', 'playerIsKnockedOut', 'endingStoodDown', 'openModalCount', 'gameConfirmOpen']) {
    test(`${block}: waits, and ends a running look with the offset back`, () => {
        const r = rig({ start: 'door_steps' });
        r.w.block = block;
        r.run(3000);
        assert.equal(r.offsets.length, 0, 'nothing plays while blocked');
        assert.match(r.look.state(), /^waiting: /);
        r.w.block = null;
        r.run(CAMERA_LOOK.settleMs - 100);
        assert.equal(r.offsets.length, 0, 'waits to settle');
        r.run(400);
        assert.equal(r.look.state(), 'playing');
        r.w.block = block;
        r.run(32);
        assert.notEqual(r.look.state(), 'playing');
        restored(r);
    });
}

test('camera taken (the fight view) and given back; a camera not following the player', () => {
    const r = rig({ start: 'door_steps' });
    r.run(500);
    r.look.take('cthulhu');
    assert.equal(r.look.state(), 'taken by cthulhu');
    restored(r);
    r.w.doom = 35; r.run(2000);
    assert.equal(r.look.state(), 'waiting: camera taken');
    r.look.release('cthulhu');
    r.run(1000);
    assert.equal(r.look.state(), 'playing');
    r.run(3000);
    restored(r);
    const r2 = rig({ start: 'door_steps' });
    r2.cam._follow = null;
    r2.run(2000);
    assert.equal(r2.look.state(), 'waiting: camera taken');
});

test('leaving the room and the scene shutting down end it with the offset back', () => {
    const r = rig({ start: 'door_steps' });
    r.run(500);
    r.w.room = 'square'; r.run(16);
    assert.equal(r.look.state(), 'left room');
    restored(r);
    const r2 = rig({ start: 'door_steps' });
    r2.run(500);
    r2.handlers.shutdown();
    assert.equal(r2.look.state(), 'shutdown');
    restored(r2);
    assert.equal(r2.handlers.update, undefined, 'no update handler left');
});

test('already in view: nothing moves, and it counts as seen', () => {
    const r = rig({ start: 'door_steps' });
    r.player.y = 500;
    r.run(3000);
    assert.equal(r.offsets.length, 0);
    assert.equal(r.look.state(), 'in view');
    assert.equal(r.look.memory().door_steps.seen, true);
});

test('x: the look also moves sideways to the column, and puts x back; without x it never moves sideways', () => {
    const r = rig({ start: 'door_steps' });
    r.w.settings.door_steps.x = 12;                  // x 100 + 12 * 32 = 484; player at 300
    const xs = [];
    const set = r.cam.setFollowOffset.bind(r.cam);
    r.cam.setFollowOffset = (x, y) => { xs.push(x); set(x, y); };
    r.run(900);
    assert.equal(Math.min(...xs), 300 - 484, 'reaches the column');
    r.run(3000);
    assert.equal(r.look.state(), 'done');
    restored(r);
    const r2 = rig({ start: 'door_steps' });
    const xs2 = [];
    const set2 = r2.cam.setFollowOffset.bind(r2.cam);
    r2.cam.setFollowOffset = (x, y) => { xs2.push(x); set2(x, y); };
    r2.run(3000);
    assert.deepEqual([...new Set(xs2)], [3], 'x stays at the saved offset');
});

test('x alone: a look with the row already in view still plays sideways', () => {
    const r = rig({ start: 'door_steps' });
    r.player.y = 500;                                // the row is in view
    r.w.settings.door_steps.x = 12;
    r.run(900);
    assert.equal(r.look.state(), 'playing');
    assert.equal(r.cam.followOffset.y, 7, 'y not moved');
    r.run(3000);
    restored(r);
});

test('camera bounds cap the look', () => {
    const r = rig({ start: 'door_steps', useBounds: true });
    r.cam._bounds = { y: 600, height: 4000 };
    r.run(900);
    assert.equal(Math.max(...r.offsets), 900 - 600 - 195);
    r.run(3000);
    restored(r);
});

test('the saved offset always comes back, whatever ends it', () => {
    const enders = [
        (r) => r.press(), (r) => { r.w.room = 'square'; }, (r) => r.look.stop(), (r) => r.look.take('x'),
        (r) => { r.w.block = 'playerInFight'; }, (r) => r.handlers.shutdown()
    ];
    for (const at of [50, 300, 900, 1600]) {
        for (const endIt of enders) {
            const r = rig({ start: 'door_steps' });
            r.run(at);
            endIt(r);
            r.run(32);
            restored(r);
        }
    }
});

test('heldBy lists the owners; onTake hears each take before the owner is added, and can unsubscribe', () => {
    const r = rig();
    const heard = [];
    assert.deepEqual(r.look.heldBy(), []);
    const off = r.look.onTake((owner) => heard.push([owner, r.look.heldBy()]));
    r.look.take('phone-call');
    r.look.take('cthulhu');
    assert.deepEqual(heard, [['phone-call', []], ['cthulhu', ['phone-call']]]);
    assert.deepEqual(r.look.heldBy(), ['phone-call', 'cthulhu']);
    r.look.release('phone-call');
    r.look.release('cthulhu');
    off();
    r.look.take('x');
    assert.equal(heard.length, 2);
});

test('onTake: a running look is already put back when the listener runs', () => {
    const r = rig({ start: 'door_steps' });
    r.run(600);
    let seen = null;
    r.look.onTake(() => { seen = { ...r.cam.followOffset }; });
    r.look.take('x');
    assert.deepEqual(seen, { x: 3, y: 7 });
});
