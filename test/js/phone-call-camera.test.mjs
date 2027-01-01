// The phone call camera (systems/phone-call-camera.js): its maths, and the runtime on a fake scene and camera, with
// the real camera owner list from camera-look.js. Run: node test/js/phone-call-camera.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHONE_CALL_CAMERA, callOffset, createPhoneCallCamera } from '../../public/break_escape/js/systems/phone-call-camera.js';
import { createCameraLook } from '../../public/break_escape/js/systems/camera-look.js';

console.log = () => {};

// A 1000 x 600 view centred on the player at (2000, 2000): x 1500 to 2500, y 1700 to 2300
const base = { player: { x: 2000, y: 2000 }, saved: { x: 0, y: 0 }, view: { width: 1000, height: 600 } };
const at = (x, y, side, strip, extra = {}) => callOffset({ ...base, person: { x, y }, side, strip, ...extra });
const M = PHONE_CALL_CAMERA.marginPx;

test('each side: the person ends up clear of the strip by the margin', () => {
    // top: clear y is 1700 + 72 + 64 = 1836 downwards. The view moves up, so the offset grows.
    assert.deepEqual(at(2000, 1750, 'top', 72).offset, { x: 0, y: 1700 + 72 + M - 1750 });
    assert.deepEqual(at(2000, 2250, 'bottom', 72).offset, { x: 0, y: -(2250 - (2300 - 72 - M)) });
    assert.deepEqual(at(1700, 2000, 'left', 458).offset, { x: 1500 + 458 + M - 1700, y: 0 });
    assert.deepEqual(at(2300, 2000, 'right', 458).offset, { x: -(2300 - (2500 - 458 - M)), y: 0 });
});

test('the saved offset is the starting view, and is kept on an axis that needn\'t move', () => {
    const o = callOffset({ ...base, saved: { x: 3, y: 7 }, person: { x: 2000, y: 1750 }, side: 'top', strip: 72 });
    assert.equal(o.offset.x, 3);
    assert.equal(o.offset.y, 2000 - (1993 + (1750 - (1693 + 72 + M))));
});

test('nothing to do: already clear, too far, strip as wide as the view, bad input', () => {
    assert.deepEqual(at(2000, 2000, 'top', 72).offset, { x: 0, y: 0 });
    assert.deepEqual(at(2300, 2000, 'left', 458).offset, { x: 0, y: 0 });
    assert.deepEqual(at(3100, 2000, 'top', 72), { offset: null, reason: 'too far' });
    assert.deepEqual(at(2000, 900, 'top', 72), { offset: null, reason: 'too far' });
    assert.equal(at(2000, 2000, 'left', 1000).reason, 'no view');
    assert.equal(at(2000, 2000, 'middle', 72).reason, 'no view');
    assert.equal(at(NaN, 2000, 'top', 72).reason, 'no view');
});

test('never past the camera bounds', () => {
    const bounds = { x: 1500, y: 1700, width: 1100, height: 600 };
    assert.deepEqual(at(1800, 1750, 'left', 458, { bounds }).offset, { x: 0, y: 0 }, 'no room to move left or up');
    assert.deepEqual(at(2560, 2000, 'top', 72, { bounds }).offset, { x: -100, y: 0 }, 'capped at the right edge');
});

// ---- runtime ------------------------------------------------------------------------------------------------------

const SAVED = { x: 3, y: 7 };

function rig({ reduced = false } = {}) {
    const player = { x: 2000, y: 2000 };
    const cam = {
        followOffset: { ...SAVED },
        worldView: { x: 1497, y: 1693, width: 1000, height: 600 },
        _follow: player, useBounds: false,
        setFollowOffset(x, y) { this.followOffset = { x, y }; }
    };
    const handlers = {};
    const events = { on: (e, f) => { (handlers[e] ||= []).push(f); }, once: (e, f) => { (handlers[e] ||= []).push(f); }, off: () => {} };
    const scene = { events, sys: { settings: { status: 5 }, isPaused: () => false } };
    const look = createCameraLook({}, { cam: () => cam, player: () => player });
    const sprite = { x: 1600, y: 1750, visible: true, active: true };
    const w = {
        t: 0, dormant: false, listeners: new Set(), canvas: 1000,
        layers: { floor: { getTileAt() {}, visible: true } },
        npcs: { sam: { roomId: 'office', _sprite: sprite }, far: { roomId: 'office', sprite: { x: 5000, y: 2000 } }, near: { roomId: 'office', sprite: { x: 2100, y: 2000 } } }
    };
    const calls = createPhoneCallCamera(scene, {
        now: () => w.t,
        npc: (id) => w.npcs[id],
        room: () => ({ layers: w.layers }),
        dormant: () => w.dormant,
        player: () => player,
        cam: () => cam,
        look: () => look,
        canvasWidth: () => w.canvas,
        reduced: () => reduced,
        listen: (fn) => w.listeners.add(fn),
        unlisten: (fn) => w.listeners.delete(fn)
    });
    const run = (ms) => { const end = w.t + ms; while (w.t < end) { w.t += 16; for (const f of handlers.update || []) f(); } };
    const shutdown = () => { for (const f of handlers.shutdown || []) f(); };
    return { calls, cam, player, sprite, scene, look, w, run, shutdown };
}

const restored = (r) => {
    assert.deepEqual(r.cam.followOffset, SAVED, 'the saved offset is back');
    assert.deepEqual(r.look.heldBy(), [], 'the camera is let go');
    assert.equal(r.w.listeners.size, 0);
};
const moved = (r) => r.cam.followOffset;
const LEFT = (() => {   // sam with the phone docked left: clear x starts at 1497 + 458 + 64, clear y at 1693 + 64
    return { x: 3 + (1497 + 458 + M - 1600), y: 7 + (1693 + M - 1750) };
})();

test('eases there, holds, eases back to the exact saved offset and then lets go', () => {
    const r = rig();
    r.calls.start('sam', { side: 'left' });
    assert.deepEqual(r.look.heldBy(), ['phone-call']);
    r.run(150);
    assert.ok(moved(r).x > 3 && moved(r).x < LEFT.x, 'part way');
    r.run(300);
    assert.deepEqual(moved(r), LEFT);
    r.calls.stop();
    r.run(100);
    assert.deepEqual(r.look.heldBy(), ['phone-call'], 'held while easing back');
    r.run(300);
    restored(r);
    r.calls.stop();
    restored(r);
});

test('stop without a start leaves the camera alone', () => {
    const r = rig();
    r.calls.stop();
    r.calls.stop();
    restored(r);
});

test('a retarget works from the first saved offset', () => {
    const r = rig();
    r.calls.start('sam', { side: 'top' });
    r.run(400);
    assert.deepEqual(moved(r), { x: 3, y: 7 + (1693 + 72 + M - 1750) });
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    assert.deepEqual(moved(r), LEFT);
    r.calls.start('near', { side: 'top' });
    r.run(400);
    assert.deepEqual(moved(r), SAVED, 'already clear from the saved view');
    r.calls.stop();
    restored(r);
});

test('a start during the ease back keeps the original saved offset', () => {
    const r = rig();
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    r.calls.stop();
    r.run(100);
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    assert.deepEqual(moved(r), LEFT);
    r.calls.stop();
    r.run(100);
    r.calls.start('far', { side: 'left' });   // nothing to show: the ease back goes on
    r.run(400);
    restored(r);
});

test('each do-nothing case leaves the view alone and the camera free', () => {
    const cases = {
        'no such person': (r) => { delete r.w.npcs.sam; },
        'no sprite': (r) => { r.w.npcs.sam = { roomId: 'office' }; },
        'sprite hidden': (r) => { r.sprite.visible = false; },
        'sprite inactive': (r) => { r.sprite.active = false; },
        'room not drawn': (r) => { r.w.layers.floor.visible = false; },
        'dormant': (r) => { r.w.dormant = true; },
        'camera not following the player': (r) => { r.cam._follow = null; },
        'another owner': (r) => { r.look.take('cthulhu'); },
        'too far': (r) => { r.sprite.x = 5000; },
        'already clear': (r) => { r.sprite.x = 2100; r.sprite.y = 2000; }
    };
    for (const [name, set] of Object.entries(cases)) {
        const r = rig();
        set(r);
        r.calls.start('sam', { side: 'left' });
        r.run(400);
        assert.deepEqual(moved(r), SAVED, name);
        assert.ok(!r.look.heldBy().includes('phone-call'), name);
        assert.equal(r.w.listeners.size, 0, name);
    }
    const r = rig();
    assert.doesNotThrow(() => { r.calls.start('sam'); r.calls.start('sam', { side: 'middle' }); });
    restored(r);
});

test('another system takes the camera: restored first, and stands down until stop', () => {
    const r = rig();
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    let seen = null;
    r.look.take('cthulhu');
    seen = { ...moved(r) };
    assert.deepEqual(seen, SAVED);
    assert.deepEqual(r.look.heldBy(), ['cthulhu']);
    r.look.release('cthulhu');
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    restored(r);
    r.calls.stop();
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    assert.deepEqual(moved(r), LEFT, 'the next call is framed again');
});

test('taken during the ease back: restored at once', () => {
    const r = rig();
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    r.calls.stop();
    r.run(100);
    r.look.take('cthulhu');
    assert.deepEqual(moved(r), SAVED);
    r.look.release('cthulhu');
    r.run(400);
    restored(r);
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    assert.deepEqual(moved(r), LEFT, 'no stand-down carried into the next call');
});

test('shutting down restores at once, by the event or by a stop during it', () => {
    const a = rig();
    a.calls.start('sam', { side: 'left' });
    a.run(400);
    a.shutdown();
    restored(a);
    const b = rig();
    b.calls.start('sam', { side: 'left' });
    b.run(400);
    b.scene.sys.settings.status = 8;
    b.calls.stop();
    restored(b);
});

test('reduced motion cuts both ways', () => {
    const r = rig({ reduced: true });
    r.calls.start('sam', { side: 'left' });
    assert.deepEqual(moved(r), LEFT);
    r.calls.stop();
    restored(r);
});

test('a window resize works the view out again', () => {
    const r = rig();
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    r.w.canvas = 2000;                          // twice the CSS px per world px: the strip is half as wide
    for (const f of r.w.listeners) f();
    r.run(700);
    assert.deepEqual(moved(r), { x: 3 + (1497 + 229 + M - 1600), y: LEFT.y });
    r.calls.stop();
    r.run(400);
    restored(r);
});

test('personScreenX: a share of the view, outside 0 to 1 off screen, null when unknown', () => {
    const r = rig();
    assert.equal(r.calls.personScreenX('sam'), (1600 - 1497) / 1000);
    assert.ok(r.calls.personScreenX('far') > 1);
    assert.equal(r.calls.personScreenX('nobody'), null);
    r.sprite.visible = false;
    assert.equal(r.calls.personScreenX('sam'), null);
});

test('the game installs window.phoneCallCamera', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/core/game.js', import.meta.url), 'utf8');
    assert.match(src, /^\s*window\.phoneCallCamera = createPhoneCallCamera\(this\);/m);
});

test('the phone is turned upright and back: the ask comes before the view has its new size, and is answered after', () => {
    const r = rig();
    const sizeTo = (width) => { r.cam.worldView = { ...r.cam.worldView, width }; r.w.canvas = width; };
    r.calls.start('sam', { side: 'left' });
    r.run(400);
    r.calls.stop();                        // upright: the phone covers the screen
    r.run(100);
    sizeTo(400);
    r.run(600);
    restored(r);
    r.calls.start('sam', { side: 'left' });   // docked again, still the upright view
    r.run(2000);
    restored(r);
    sizeTo(1000);
    r.run(600);
    assert.deepEqual(moved(r), LEFT);
    r.calls.stop();
    r.run(600);
    restored(r);
    sizeTo(900);
    r.run(600);
    restored(r);                           // nothing is asked for once the call is over
});

test('a view that changes size in steps is followed to the last one, with no resize event', () => {
    const r = rig();
    r.calls.start('sam', { side: 'left' });
    r.cam.worldView = { ...r.cam.worldView, width: 1100 };
    r.w.canvas = 1100;
    r.run(1500);
    const wide = { ...moved(r) };
    r.cam.worldView = { ...r.cam.worldView, width: 1000 };
    r.w.canvas = 1000;
    r.run(1500);
    assert.notDeepEqual(wide, LEFT);
    assert.deepEqual(moved(r), LEFT);
});
