// The Cthulhu fight's drawing layer (systems/cthulhu-view.js): its pure maths, and that the interface runs on a fake
// scene with and without ART1's layers (no Phaser). Run: node test/js/cthulhu-view.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { PICTURE, cropRows, wholeScale, riseShare, createCthulhuView } from '../../public/break_escape/js/systems/cthulhu-view.js';
import { resolveFightConfig } from '../../public/break_escape/js/systems/cthulhu-fight.js';
import { worldEdges } from '../../public/break_escape/js/systems/cthulhu-scenery.js';

test('crop rows never below the water or past the picture', () => {
    assert.equal(cropRows(-5), 0);
    assert.equal(cropRows(250.7), 250);
    assert.equal(cropRows(999), PICTURE.h);
});

test('whole-number scale: 1 on phones, 2 on a 1920x1080 view at zoom 1', () => {
    assert.equal(wholeScale(844, 390), 1);
    assert.equal(wholeScale(932, 430), 1);
    assert.equal(wholeScale(1920, 1080), 2);
    assert.equal(wholeScale(300, 200), 1);
});

test('rise: tips, dome, full, under; three stills under reduced motion', () => {
    assert.equal(riseShare(0), 0);
    assert.ok(Math.abs(riseShare(0.25) - 0.15) < 1e-9);
    assert.ok(Math.abs(riseShare(0.58) - 0.6) < 1e-9);
    assert.equal(riseShare(0.83), 1);
    assert.equal(riseShare(1), 0);
    assert.deepEqual([0.1, 0.4, 0.7, 0.9].map((p) => riseShare(p, true)), [0.15, 0.6, 1, 0]);
});

test('rise that stays (the lost ram, SEA4): as before to 0.83, then held up to the end; reduced motion: the last still is full height', () => {
    for (const p of [0, 0.1, 0.25, 0.4, 0.58, 0.7, 0.83]) assert.equal(riseShare(p, false, true), riseShare(p), `p ${p}`);
    for (const p of [0.84, 0.9, 0.99, 1, 1.5]) assert.equal(riseShare(p, false, true), 1, `p ${p}`);
    assert.deepEqual([0.1, 0.4, 0.7, 0.9, 1].map((p) => riseShare(p, true, true)), [0.15, 0.6, 1, 1, 1]);
    assert.equal(riseShare(1), 0, 'the normal fight still sinks him');
});

function fakeScene(withArt) {
    const made = [];
    const node = () => {
        const n = new Proxy({ destroyed: false }, { get: (t, k) => (k in t ? t[k] : (...a) => { if (k === 'destroy') t.destroyed = true; return p; }) });
        const p = n; made.push(n); return n;
    };
    const handlers = {};
    return {
        made, handlers,
        textures: { exists: () => withArt },
        add: { image: node, graphics: node, container: node },
        events: { on: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } },
        cameras: { main: { width: 844, height: 390, flash() {}, shake() {} } },
        time: { now: 0 }
    };
}

for (const withArt of [true, false]) {
    test(`the interface runs end to end (${withArt ? 'ART1 layers' : 'flat shapes'})`, () => {
        globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
        const sc = fakeScene(withArt);
        const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false });
        v.setVisible(true);
        for (const s of ['high', 'sinking', 'low', 'rising', 'recoil']) { v.setState(s); v.setHeight(280); sc.handlers.update(); }
        const slam = { x: 100, y: 200, side: 'port' };
        v.slamWarn(slam); sc.handlers.update(); v.slam(slam); v.horn(slam); v.slamCancel(slam);
        v.runUp(true); v.hit(1); v.damage(2); v.recoil(); sc.handlers.update();
        v.rise(0.5); v.rise(1); v.rise(null);
        for (const b of [1, 2, 3]) { v.beat(b); sc.handlers.update(); }
        v.destroy();
        assert.equal(sc.handlers.update, undefined);
        assert.ok(sc.made.length > 0);
    });
}

test('rise(0, true) returns true once the picture is up; closing it returns nothing true', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const sc = fakeScene(true);
    const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false });
    v.setVisible(true);
    assert.equal(v.rise(0, true), true);
    assert.notEqual(v.rise(null), true);
    v.destroy();
});

test('camera: eases to the framing on the fight clock, adds the recoil look-up, puts the old offset back exactly', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const sc = fakeScene(true);
    const offs = [];
    sc.cameras.main.followOffset = { x: 3, y: -7 };
    sc.cameras.main.setFollowOffset = (x, y) => offs.push([x, y]);
    let t = 1000;
    const cfg = resolveFightConfig({ room: 'run_deck' });
    const v = createCthulhuView(sc, cfg, { reducedMotion: false, touch: true, now: () => t, viewMetrics: () => ({ viewH: 390, hudPx: 80 }) });
    v.setVisible(true);
    assert.deepEqual(offs.at(-1), [3, -7], 'starts from the old offset');
    t += 200; sc.handlers.update();
    assert.ok(offs.at(-1)[1] > -7 && offs.at(-1)[1] < 105, 'half way');
    t += 250; sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, 105]);
    v.setState('recoil'); v.recoil(); t += 1500; sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, 105 + 60]);
    v.setState('high'); sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, 105]);
    v.setVisible(false);
    assert.deepEqual(offs.at(-1), [3, -7], 'leaving the room');
    v.setVisible(true); t += 500; sc.handlers.update();
    // The ending's own framing (waterline 180 on a phone: offset 180 + 168 - 195 = 153), eased over endEaseMs.
    const END = 153;
    v.setState('ending'); v.beat(1); sc.handlers.update();   // the ease starts on the first frame of the ending
    let el = 0;
    for (const [n, ms] of [[1, 2500], [2, 3000], [3, 4900]]) {
        if (n > 1) v.beat(n);
        for (let e = 0; e < ms; e += 500) {
            const step = Math.min(500, ms - e); t += step; el += step; sc.handlers.update();
            if (el >= 1200) assert.deepEqual(offs.at(-1), [3, END], `held in beat ${n}`);
            else assert.ok(offs.at(-1)[1] > 105 && offs.at(-1)[1] < END, `easing to the ending framing (${offs.at(-1)[1]} at ${el} ms)`);
        }
    }
    t += 100; v.setState('down'); v.beat(3); sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, END], 'held as the down state takes over');
    t += 600; sc.handlers.update();
    assert.ok(offs.at(-1)[1] > -7 && offs.at(-1)[1] < END, 'easing back');
    t += 650; sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, -7], 'eased back once the ending is over');
    v.setState('high'); t += 500; sc.handlers.update();
    v.destroy();
    assert.deepEqual(offs.at(-1), [3, -7], 'destroy');
});

test('camera walk rule: never higher than at the wheel; follows down only once the feet near the HUD (short views: 40 px from the bottom); never past it', () => {
    for (const [name, viewH, hudPx, touch] of [['844x390', 390, 58, true], ['1920x1080 (zoom 2)', 540, 45, false], ['1920x1080 (zoom 1)', 1080, 90, false]]) {
        globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
        const sc = fakeScene(true);
        let off = 0;
        sc.cameras.main.followOffset = { x: 0, y: 0 };
        sc.cameras.main.setFollowOffset = (x, y) => { off = y; };
        let t = 0;
        const p = { y: 192, body: { bottom: 228 } };
        const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false, touch, now: () => t,
            viewMetrics: () => ({ viewH, hudPx }), player: () => p });
        v.setVisible(true); v.setState('high'); v.setHeight(310);
        const at = (y) => { p.y = y; p.body.bottom = y + 36; t += 50; sc.handlers.update(); return { scroll: y - off - viewH / 2, feet: viewH / 2 + off + 36 }; };
        at(192); t += 1000;
        const wheel = at(192);
        const limit = viewH < 500 ? viewH - 40 : viewH - hudPx - 12;   // short views: the tray is out of the player's column
        assert.ok(wheel.feet <= limit, `${name}: at the wheel the feet are clear of the HUD (${wheel.feet} <= ${limit})`);
        let moved = null;
        for (let y = 40; y <= 304; y += 4) {
            const r = at(y);
            assert.ok(r.feet <= limit, `${name}: y ${y} feet ${r.feet} over the HUD line ${limit}`);
            assert.ok(r.scroll >= wheel.scroll, `${name}: y ${y} scrolled higher than at the wheel`);
            if (y <= 192) assert.equal(r.scroll, wheel.scroll, `${name}: y ${y} toward the bow the view stays`);
            if (r.scroll > wheel.scroll && moved === null) { moved = y; assert.ok(r.feet >= limit - 4, `${name}: follows only at the HUD line`); }
            if (moved !== null) assert.equal(r.feet, limit, `${name}: y ${y} following, feet on the line`);
        }
        v.destroy();
    }
});

test('camera: reduced motion has no recoil look-up', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const sc = fakeScene(true);
    const offs = [];
    sc.cameras.main.setFollowOffset = (x, y) => offs.push(y);
    let t = 0;
    const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: true, touch: true, now: () => t, viewMetrics: () => ({ viewH: 390, hudPx: 80 }) });
    v.setVisible(true); t += 500; sc.handlers.update();
    v.setState('recoil'); v.recoil(); t += 1500; sc.handlers.update();
    assert.equal(Math.max(...offs), 105);
    v.destroy();
});

test('ending on load: beat(4) is the calm sea at once (camera stays put); beat(1) again starts the ending over', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const mk = () => {
        const sc = fakeScene(true), offs = [];
        sc.cameras.main.followOffset = { x: 3, y: -7 };
        sc.cameras.main.setFollowOffset = (x, y) => offs.push([x, y]);
        return { sc, offs };
    };
    let t = 1000;
    const opts = { reducedMotion: false, touch: true, now: () => t, viewMetrics: () => ({ viewH: 390, hudPx: 80 }) };
    const cfg = resolveFightConfig({ room: 'run_deck' });
    // Seen before: calm, the camera never moves to the fight framing.
    const a = mk(), va = createCthulhuView(a.sc, cfg, opts);
    va.setState('down'); va.beat(4); va.setVisible(true);
    for (let i = 0; i < 6; i++) { t += 300; a.sc.handlers.update(); }
    assert.deepEqual(a.offs.at(-1), [3, -7], 'calm: no framing, no replay');
    va.destroy();
    // Not seen: beats 1, 2, then 1 again (back in the room): the framing holds for a whole ending from there.
    const b = mk(), vb = createCthulhuView(b.sc, cfg, opts);
    vb.setVisible(true); t += 500; b.sc.handlers.update();
    vb.setState('ending'); vb.beat(1); t += 2500; vb.beat(2); t += 2000;
    vb.beat(1); vb.setState('down'); b.sc.handlers.update();
    for (let e = 400; e <= 8800; e += 400) {
        t += 400; b.sc.handlers.update();
        if (e >= 1200) assert.deepEqual(b.offs.at(-1), [3, 153], 'held at the ending framing: the ending runs again');
        else assert.ok(b.offs.at(-1)[1] > 105 && b.offs.at(-1)[1] < 153, 'easing from the fight framing to the ending one');
    }
    vb.destroy();
});

// ---- frame budget and hidden view ------------------------------------------------------------------------------------

/** A scene whose Graphics count their fillRect calls (and record who was drawn on while hidden). */
function countingScene(width, height) {
    const tally = { calls: 0, sea: 0 }, handlers = {}, nodes = [];
    const node = () => {
        const n = { calls: 0, destroyed: false, depth: 0, sea: false };
        const p = new Proxy(n, { get: (t, k) => (k in t ? t[k] : (...a) => {
            if (k === 'setDepth') t.depth = a[0];
            if (k === 'fillRect') { t.calls++; if (t.sea) tally.sea++; else tally.calls++; }
            // Masks made, set, cleared or freed count as drawing too: a hidden view touches none.
            if (k === 'setMask' || k === 'clearMask' || k === 'createGeometryMask' || k === 'destroy') { t.masks = (t.masks ?? 0) + 1; tally.calls++; }
            return p;
        }) });
        nodes.push(n); return p;
    };
    return {
        tally, handlers, nodes,
        textures: { exists: () => true },
        add: { image: node, graphics: node, container: node },
        make: { graphics: node },
        events: { on: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } },
        cameras: { main: { width, height, flash() {}, shake() {} } }
    };
}

/** A view at the start of the ending, with a clock that steps frames. */
function endingView(width, height, touch) {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512, heightInPixels: 320 } } } };
    const sc = countingScene(width, height);
    let t = 1000;
    const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false, touch, now: () => t, viewMetrics: () => ({ viewH: height, hudPx: 58 }) });
    // The stepped sea's Graphics (d0 - 0.00395) counts on its own (tally.sea): see the frame budget test.
    const markSea = () => { for (const n of sc.nodes) if (Math.abs(n.depth - (sc.nodes[0].depth - 0.00395)) < 1e-7) n.sea = true; };
    const step = (ms) => { t += ms; sc.tally.calls = 0; sc.tally.sea = 0; sc.handlers.update(); markSea(); return sc.tally.calls + sc.tally.sea; };
    v.setVisible(true); v.damage(2); v.setState('recoil'); v.setHeight(330); v.recoil();
    for (let i = 0; i < 30; i++) step(16);
    v.setState('ending');
    return { sc, v, step };
}

const BEATS = [2500, 3000, 5000];

// The stepped sea is its own layer with its own budget. It is drawn only on a step (8 a second at rest, at most 16 at
// the ram), never on the frames between, so its cost is a few thousand fillRects 8-16 times a second, not each frame;
// counted with the ending's beats it would put 2.6k (phone) to 4.6k (1080) on top of a beat frame every 6-8 frames.
// Putting a step off by a frame cannot help: at 1080 one step alone is over 3000. Budget: about 3000 a step for an
// 844x390 view (SEA8's aim) and 5000 for 960x540 (1.57 times the area); everything else stays at 3000 a frame.
const SEA_BUDGET = { phone: 3000, 1080: 5000 };
test('frame budget: at most 3000 fillRects a frame in every beat, phone and 1080, at 60 and 30 fps; the sea on its own budget, only on its steps', () => {
    for (const [name, w, h, touch] of [['phone', 844, 390, true], ['1080', 960, 540, false]]) for (const ms of [1000 / 60, 1000 / 30]) {
        const { sc, v, step } = endingView(w, h, touch);
        for (const [i, len] of BEATS.entries()) {
            v.beat(i + 1);
            let peak = 0, drawn = 0, seaPeak = 0, seaFrames = 0, steps = v.seaState().n;
            for (let e = 0; e < len - 0.01; e += ms) {
                const c = step(ms) - sc.tally.sea; peak = Math.max(peak, c); drawn += c;
                if (sc.tally.sea > 0) { seaFrames++; seaPeak = Math.max(seaPeak, sc.tally.sea); }
            }
            steps = v.seaState().n - steps;
            assert.ok(drawn > 1000, `${name} beat ${i + 1} draws`);
            assert.ok(peak <= 3000, `${name} beat ${i + 1} at ${Math.round(1000 / ms)} fps: ${peak} fillRects in a frame`);
            assert.ok(seaPeak > 0 && seaPeak <= SEA_BUDGET[name], `${name} beat ${i + 1}: ${seaPeak} fillRects in a sea step`);
            assert.ok(seaFrames <= steps && steps <= Math.ceil(len / 1000 * 8) + 1, `${name} beat ${i + 1}: sea drawn on ${seaFrames} frames for ${steps} steps`);
        }
        v.destroy();
    }
});

test('a hidden view draws nothing in any beat', () => {
    for (const [i, len] of BEATS.entries()) {
        const { v, step } = endingView(844, 390, true);
        for (let b = 1; b <= i + 1; b++) { v.beat(b); step(b <= i ? BEATS[b - 1] : len * 0.4); }
        v.setVisible(false);
        for (let j = 0; j < 4; j++) assert.equal(step(100), 0, `beat ${i + 1}`);
        v.destroy();
    }
});

test('sky and sea cover a very wide view, and are redrawn only when the view outgrows them', () => {
    const edges = (w, h) => worldEdges({ lineY: 24, rx: 0, ry: 0, rw: 512, rh: 320, viewW: w, viewH: h });
    assert.deepEqual(edges(844, 390), edges(0, 0), 'a phone: the edges it always had');
    assert.deepEqual(edges(960, 540), edges(0, 0), '1080p: the same');
    for (const [w, h] of [[2560, 720], [3840, 1080], [390, 844], [1920, 1600]]) {
        const e = edges(w, h);
        assert.ok(e.L <= 0 - w / 2 && e.R >= 512 + w / 2 && e.T <= 24 - h / 2 && e.B >= 320 + h - 200, `${w}x${h}`);
    }
    const { sc, v, step } = endingView(844, 390, true);
    const world = sc.nodes[PICTURE.layers.length + 1];   // after his layers and the floating chunk
    const drawn = world.calls;
    assert.ok(drawn > 1000, 'the world is painted');
    sc.cameras.main.width = 960; step(16);
    assert.equal(world.calls, drawn, 'still covered: not redrawn');
    sc.cameras.main.width = 3840; step(16);
    assert.ok(world.calls > drawn, 'wider than the paint: redrawn');
    const again = world.calls;
    step(16);
    assert.equal(world.calls, again, 'once');
    v.destroy();
});

test('the full-screen rise is laid out again when the game changes size', () => {
    const { sc, v } = endingView(844, 390, true);
    const made = () => sc.nodes.length;
    v.rise(0.5);
    const first = made();
    v.rise(0.55);
    assert.equal(made(), first, 'same size: the same layer');
    sc.cameras.main.width = 390; sc.cameras.main.height = 844;
    v.rise(0.6);
    assert.ok(made() > first, 'turned: a new layer');
    v.destroy();
});

// ---- beat 3: the gate sinks; nothing of it is left behind -------------------------------------------------------------

/** A scene that keeps each Graphics' mask, position, visibility and the fillRects since its last clear. */
function stateScene() {
    const handlers = {}, nodes = [];
    const node = (kind) => (...args) => {
        const n = { kind, depth: 0, mask: null, x: 0, y: 0, visible: true, rects: [], destroyed: false };
        const p = new Proxy(n, { get: (t, k) => (k in t ? t[k] : (...a) => {
            if (k === 'setDepth') t.depth = a[0];
            else if (k === 'setMask') t.mask = a[0];
            else if (k === 'clearMask') t.mask = null;
            else if (k === 'setPosition') { t.x = a[0]; t.y = a[1]; }
            else if (k === 'setVisible') t.visible = a[0];
            else if (k === 'clear') t.rects = [];
            else if (k === 'fillRect') t.rects.push(a[1]);
            else if (k === 'destroy') t.destroyed = true;
            return p;
        }) });
        nodes.push(n); return p;
    };
    return {
        handlers, nodes,
        textures: { exists: () => true },
        add: { image: node('image'), graphics: node('graphics'), container: node('container') },
        make: { graphics: node('shape') },
        events: { on: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } },
        cameras: { main: { width: 844, height: 390, flash() {}, shake() {} } }
    };
}

test('beat 3: the shut gate sinks out of sight on a phone and at 1080; leaving, coming back or a replay at any point leaves no mask or sunk stone', () => {
    const ENDING = BEATS.reduce((a, b) => a + b, 0);
    for (const [w, h, touch] of [[844, 390, true], [960, 540, false]]) for (let at = 0; at <= ENDING; at += 250) {
        globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512, heightInPixels: 320 } } } };
        const sc = stateScene();
        sc.cameras.main.width = w; sc.cameras.main.height = h;
        let t = 1000;
        const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false, touch, now: () => t, viewMetrics: () => ({ viewH: h, hudPx: 58 }) });
        const step = (ms) => { for (let e = 0; e < ms; e += 50) { t += 50; sc.handlers.update(); } };
        const d0 = sc.nodes.find((n) => n.kind === 'image').depth;
        const stone = sc.nodes.filter((n) => n.kind === 'graphics' && Math.abs(n.depth - (d0 + 0.0002)) < 1e-9);
        assert.equal(stone.length, 2, 'two halves');
        v.setVisible(true); v.damage(2); v.setState('ending'); v.beat(1);
        for (let b = 1, el = 0; el < at; b++) {   // the controller's beats, in step with the view's clock
            const ms = Math.min(BEATS[b - 1] ?? 50, at - el); step(ms); el += BEATS[b - 1] ?? 50;
            if (b < 3 && el < at) v.beat(b + 1);
        }
        const where = `${w}x${h} at ${at} ms`;
        // Mid-sink (beat 3, 2600-4100 ms): masked, moved down, and a short pillar (its top on screen by the end).
        const t3 = at - BEATS[0] - BEATS[1];
        if (t3 > 2700 && t3 < 4000) {
            for (const s of stone) { assert.ok(s.mask, `${where}: masked at the line`); assert.ok(s.y > 0, `${where}: sunk`); }
        }
        v.setVisible(false);
        for (const s of stone) assert.equal(s.mask, null, `${where}: hidden, no mask`);
        // Back in the room: the controller starts the ending over from beat 1.
        v.setVisible(true); v.beat(1); step(100);
        for (const s of stone) {
            assert.equal(s.mask, null, `${where}: replay, no mask`);
            assert.equal(s.y, 0, `${where}: replay, the gate in place`);
            assert.ok(Math.min(...s.rects) < 24 - 400, `${where}: replay, the whole pillar`);
        }
        // And once the ending is over: the calm sea, the stone hidden, nothing masked or kept.
        step(ENDING + 200); v.setState('down');
        step(100);
        for (const s of stone) { assert.equal(s.mask, null, `${where}: calm, no mask`); assert.equal(s.visible, false); assert.equal(s.rects.length, 0, `${where}: calm, nothing kept`); assert.equal(s.y, 0); }
        v.destroy();
        assert.ok(sc.nodes.filter((n) => n.kind === 'shape').every((n) => n.destroyed), 'the mask shape is freed');
    }
});

test('beat 3 on a phone: the crown of the sinking gate comes into view and goes under the line by 4100 ms', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512, heightInPixels: 320 } } } };
    const sc = stateScene();
    let t = 1000;
    const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false, touch: true, now: () => t, viewMetrics: () => ({ viewH: 390, hudPx: 58 }) });
    const step = (ms) => { for (let e = 0; e < ms; e += 50) { t += 50; sc.handlers.update(); } };
    const d0 = sc.nodes.find((n) => n.kind === 'image').depth;
    const stone = sc.nodes.filter((n) => n.kind === 'graphics' && Math.abs(n.depth - (d0 + 0.0002)) < 1e-9);
    v.setVisible(true); v.damage(2); v.setState('ending');
    v.beat(1); step(BEATS[0]); v.beat(2); step(BEATS[1]); v.beat(3);
    const line = 24, rowsOnScreen = 180;   // in the ending a phone shows 180 rows above the waterline
    const topNow = () => Math.min(...stone.map((s) => Math.min(...s.rects) + s.y));
    step(2400);
    assert.ok(topNow() < line - rowsOnScreen, 'shut and standing: the stone fills the view above the line');
    step(1000);   // 3400 ms: about half way down
    const mid = topNow();
    assert.ok(mid > line - rowsOnScreen && mid < line - 20, `half sunk: its crown is on screen (${mid})`);
    step(800);    // 4200 ms
    assert.ok(stone.every((s) => s.visible === false), 'gone under');
    v.destroy();
});

test('ending to calm with the player walked away: the view eases from where it is, no jump on any frame', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const sc = fakeScene(true);
    const offs = [];
    sc.cameras.main.followOffset = { x: 0, y: 0 };
    sc.cameras.main.setFollowOffset = (x, y) => offs.push(y);
    let t = 1000;
    const p = { y: 192, body: { bottom: 228 } };
    const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false, touch: true, now: () => t,
        viewMetrics: () => ({ viewH: 390, hudPx: 108 }), player: () => p });
    const run = (ms) => { for (let e = 0; e < ms; e += 16) { t += 16; sc.handlers.update(); } };
    v.setVisible(true); v.setState('high'); run(600);
    v.setState('ending'); v.beat(1); run(400);
    p.y = 192 + 68; p.body.bottom = p.y + 36;   // walks down the deck while the gate opens
    run(2100); v.beat(2); run(3000); v.beat(3); run(5000);
    const held = offs.at(-1);
    assert.ok(held > 153, `the walk offset is in the view (${held})`);
    const from = offs.length;
    v.setState('down'); run(1600);
    assert.equal(offs.at(-1), 0, 'calm: the old offset');
    const seq = [held, ...offs.slice(from)];
    const jump = Math.max(...seq.slice(1).map((y, i) => Math.abs(y - seq[i])));
    assert.ok(jump <= 8, `largest step between frames ${jump} px`);
    v.destroy();
});

test('screenLine: the waterline on screen from the camera, null while hidden', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 40 }, map: { width: 16, widthInPixels: 512 } } } };
    const sc = fakeScene(true);
    sc.cameras.main.worldView = { x: 0, y: -70, width: 844, height: 390 };
    const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false, touch: true, now: () => 0 });
    assert.equal(v.screenLine(), null);
    v.setVisible(true);
    assert.equal(v.screenLine(), 40 + 24 + 70);
    v.destroy();
});

// ---- W7b: the slam's shadow and limb ---------------------------------------------------------------------------
function recordingScene() {
    const gs = [];
    const node = () => {
        const n = { ops: [], fs: null, depth: 0, visible: true };
        const p = new Proxy(n, { get: (t, k) => (k in t ? t[k] : (...a) => {
            if (k === 'clear') t.ops = [];
            if (k === 'fillStyle') t.fs = [a[0], a[1] ?? 1];
            if (k === 'fillRect') t.ops.push(['r', t.fs[0], t.fs[1], ...a]);
            if (k === 'strokeCircle') t.ops.push(['ring', ...a]);
            if (k === 'setDepth') t.depth = a[0];
            if (k === 'setVisible') t.visible = a[0];
            return p;
        }) });
        gs.push(n); return p;
    };
    const handlers = {};
    return { gs, handlers, textures: { exists: () => true }, add: { image: node, graphics: node, container: node },
        events: { on: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } },
        cameras: { main: { width: 844, height: 390, flash() {}, shake() {} } }, time: { now: 0 } };
}
const LIMB = new Set([0x13110f, 0x2b3534, 0x445046, 0x697664, 0x7a8370, 0xafb6a0]);
// The 2 px cells of the fight's 64x64 hit square that no rect of the given colours (at least minAlpha) covers.
function uncovered(sc, s, colours, minAlpha = 0) {
    const cells = new Set();
    for (const g of sc.gs) for (const op of g.ops) {
        if (op[0] !== 'r' || !colours.has(op[1]) || op[2] < minAlpha) continue;
        const [, , , x, y, w, h] = op;
        for (let yy = y; yy < y + h; yy += 2) for (let xx = x; xx < x + w; xx += 2) cells.add(`${xx},${yy}`);
    }
    const miss = [];
    for (let y = s.y - 32; y < s.y + 32; y += 2) for (let x = s.x - 32; x < s.x + 32; x += 2) if (!cells.has(`${x},${y}`)) miss.push([x, y]);
    return miss;
}
const rects = (sc, colours) => sc.gs.reduce((a, g) => a + g.ops.filter((o) => o[0] === 'r' && colours.has(o[1])).length, 0);

for (const reduced of [false, true]) for (const side of ['port', 'starboard']) {
    test(`slam (${side}${reduced ? ', reduced motion' : ''}): the shadow and the landed tentacle cover most of the hit square (a hook round the mark); the dark end stays within 38x36 half-size; the limb goes by 700 ms; no ring`, () => {
        globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
        const sc = recordingScene();
        let t = 1000;
        const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: reduced, now: () => t });
        v.setVisible(true); v.setState('low'); v.setHeight(250);
        const s = { x: side === 'port' ? 150 : 380, y: 180, side };
        v.slamWarn(s);
        t += 1499; sc.handlers.update();
        const cells = 32 * 32, dark = uncovered(sc, s, new Set([0x050708]), 0.5);
        assert.ok(dark.length <= cells * 0.3, `the dark shadow covers at least 70% of the hit square at the end of the warning (${dark.length} cells open)`);
        const all = []; for (const g of sc.gs) for (const o of g.ops) if (o[0] === 'r' && o[1] === 0x050708 && o[2] >= 0.5) all.push(o);
        const xs = all.flatMap((o) => [o[3], o[3] + o[5]]), ys = all.flatMap((o) => [o[4], o[4] + o[6]]);
        assert.ok((Math.max(...xs) - Math.min(...xs)) / 2 <= 38 && (Math.max(...ys) - Math.min(...ys)) / 2 <= 36, 'dark end within 38x36 half-size');
        v.slam(s);
        for (const ms of [200, 350]) { t = 2499 + ms; sc.handlers.update(); assert.ok(uncovered(sc, s, LIMB).length <= cells * 0.3, `the limb covers at least 70% of the hit square at +${ms} ms`); }
        assert.ok(!sc.gs.some((g) => g.ops.some((o) => o[0] === 'ring')), 'no ring');
        t = 2499 + 600; sc.handlers.update();
        if (reduced) assert.ok(uncovered(sc, s, LIMB).length <= cells * 0.3, 'reduced motion: still lying there, not sliding');
        else assert.ok(uncovered(sc, s, LIMB).length > cells * 0.6, 'dragged back by +600 ms');
        t = 2499 + 720; sc.handlers.update();
        assert.equal(rects(sc, LIMB), 0, 'gone');
        v.destroy();
    });
}

test('beat 3: his eye is open while the stone starts to close and its lid is down just before the gate shuts', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    for (const reduced of [false]) {
        const sc = recordingScene();
        let t = 1000;
        const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: reduced, now: () => t });
        v.setVisible(true); v.damage(2); v.setState('ending');
        v.beat(1); t += 2500; v.beat(2); t += 3000; v.beat(3);
        const lidRows = () => sc.gs.reduce((a, g) => a + g.ops.filter((o) => o[0] === 'r' && o[1] === 0x232b29).length, 0);
        t += 1200; sc.handlers.update();
        assert.equal(lidRows(), 0, 'open at 1.2 s');
        t += 1600 - 1200; sc.handlers.update();
        const half = lidRows();
        assert.ok(half >= 1, 'on its way down at 1.6 s');
        t += 2050 - 1600; sc.handlers.update();
        assert.ok(lidRows() > half, 'further down at 2.05 s than at 1.6 s');
        assert.ok(lidRows() >= 5, 'lid down at 2.05 s (the gate shuts at 2.1 s)');
        v.destroy();
    }
});

test('lighting: the painted sea and deck join the room\'s light while shown (south, east, west open), and leave it when hidden or destroyed', () => {
    const calls = [];
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512, heightInPixels: 320 } } },
        lightingSystem: { setRoomExtension: (id, ext) => calls.push([id, ext]) } };
    const sc = fakeScene(true);
    let t = 1000;
    const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false, touch: true, now: () => t, viewMetrics: () => ({ viewH: 390, hudPx: 80 }) });
    v.setVisible(true); t += 500; sc.handlers.update();
    const set = calls.filter(([, e]) => e);
    assert.ok(set.length >= 1, 'registered');
    const [id, ext] = set.at(-1);
    assert.equal(id, 'run_deck');
    assert.deepEqual([...ext.open].sort(), ['east', 'south', 'west']);
    const r = ext.rects[0];
    assert.ok(r.x <= 0 && r.x + r.w >= 512 && r.y + r.h >= 320 && r.y > 0, `covers the room's width and runs below it from the waterline (${JSON.stringify(r)})`);
    const n = calls.length;
    t += 500; sc.handlers.update();
    assert.equal(calls.length, n, 'not set again while nothing moves');
    v.setVisible(false);
    assert.deepEqual(calls.at(-1), ['run_deck', null], 'hidden: cleared');
    v.setVisible(true); t += 500; sc.handlers.update();
    assert.ok(calls.at(-1)[1], 'shown again: set again');
    v.destroy();
    assert.deepEqual(calls.at(-1), ['run_deck', null], 'destroyed: cleared');
});

// ---- LR4: the lost ram's wheel framing --------------------------------------------------------------------------

test('wheel framing (lost ram): eased in, his eyes and the held player in view wherever the player stands, painted world covers the view, eased back, old offset back exactly', () => {
    // heldY: the follow offset (y) with the player held at y 290 (98 px below the wheel), high (SEA4 M1; SEA5: the player's
    // head and shoulders before his eyes when both cannot fit, so 844x390 and 667x375 sit lower). recoilUp: what the
    // hit adds on top. Short views and 960x540 are too short for the at-the-wheel view plus the look-up; 1920x1080 is not.
    const sizes = [['844x390', 844, 390, 58, true, 191, 0], ['667x375', 667, 375, 58, true, 183, 0], ['1920x1080 (zoom 1)', 1920, 1080, 90, false, 27, 60], ['1920x1080 (zoom 2)', 960, 540, 45, false, 230, 0]];
    const F = { below: 168, eyeRow: 226 };
    for (const [name, viewW, viewH, hudPx, touch, heldY, recoilUp] of sizes) {
        globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
        const sc = fakeScene(true);
        sc.cameras.main.width = viewW; sc.cameras.main.height = viewH;
        let off = null;
        sc.cameras.main.followOffset = { x: 3, y: -7 };
        sc.cameras.main.setFollowOffset = (x, y) => { off = [x, y]; };
        let t = 0;
        const cfg = resolveFightConfig({ room: 'run_deck' });
        const p = { x: 256, y: 192, body: { bottom: 228 } };
        const v = createCthulhuView(sc, cfg, { reducedMotion: false, touch, now: () => t, viewMetrics: () => ({ viewH, hudPx }), player: () => p });
        const step = (ms) => { t += ms; sc.handlers.update(); return { cx: p.x - off[0], cy: p.y - off[1] }; };   // the view's centre
        v.setVisible(true); v.setState('high'); v.setHeight(310);
        step(1000);
        const wheel = step(16);   // the view with the player at the wheel
        // Held aft and to starboard, where the live run had him.
        p.x = 400; p.y = 290; p.body.bottom = 326;
        const normal = step(16);
        assert.equal(off[0], 3, `${name}: the normal framing never moves x`);
        v.wheelFraming(true);
        let last = normal, most = 0;
        for (let e = 0; e < 600; e += 16) {
            const c = step(16);
            most = Math.max(most, Math.abs(c.cx - last.cx), Math.abs(c.cy - last.cy));
            last = c;
        }
        const span = Math.max(Math.abs(wheel.cx - normal.cx), Math.abs(wheel.cy - normal.cy));
        assert.ok(most <= Math.ceil(span * 0.07) + 1, `${name}: eased, no snap (${most} px a frame of ${span})`);
        // x as at the wheel; y as at the wheel (plus the held look-up) only where his eyes and the player both stay in view.
        const rest = { cx: wheel.cx, cy: p.y - heldY };
        assert.deepEqual(last, rest, `${name}: framed`);
        const py = viewH / 2 + heldY;   // the player's centre on screen
        assert.ok(py - F.below - 98 - 310 + F.eyeRow >= 0, `${name}: his eyes in view`);
        assert.ok(py - 40 <= viewH - 28, `${name}: at least the player's head and shoulders in view`);
        const edges = worldEdges({ lineY: 24, rx: 0, ry: 0, rw: 512, rh: 320, viewW, viewH });
        const covered = (c) => c.cx - viewW / 2 >= edges.L && c.cx + viewW / 2 <= edges.R && c.cy - viewH / 2 >= edges.T && c.cy + viewH / 2 <= edges.B;
        assert.ok(covered(last), `${name}: the painted world covers the view`);
        v.setState('recoil'); v.recoil();
        for (let e = 0; e < 3000; e += 100) { const c = step(100); assert.ok(covered(c), `${name}: covered in the recoil at ${e} ms`); }
        assert.equal(step(100).cy, rest.cy, `${name}: the hit's look-up is over`);
        v.setState('high'); step(16);
        // In the recoil the look-up is not capped by the walk rule, only by his eyes and the player's head.
        v.setState('recoil'); v.recoil(); const up = step(1500);
        assert.equal(rest.cy - up.cy, recoilUp, `${name}: the recoil's look-up`);
        v.setState('high'); step(16);
        v.wheelFraming(false);
        last = step(16); most = 0;
        for (let e = 0; e < 600; e += 16) { const c = step(16); most = Math.max(most, Math.abs(c.cx - last.cx), Math.abs(c.cy - last.cy)); last = c; }
        assert.ok(most <= Math.ceil(span * 0.07) + 1, `${name}: eased back (${most})`);
        assert.deepEqual(last, normal, `${name}: back to the normal framing`);
        v.wheelFraming(true); step(200);
        v.setVisible(false);
        assert.deepEqual(off, [3, -7], `${name}: leaving the room puts the old offset back`);
        v.setVisible(true); step(500);
        assert.equal(off[0], 3, `${name}: back in the room the normal framing until told again`);
        v.destroy();
        assert.deepEqual(off, [3, -7]);
    }
});

test('wheel framing: reduced motion has no look-up there either', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const sc = fakeScene(true);
    const offs = [];
    sc.cameras.main.setFollowOffset = (x, y) => offs.push(y);
    let t = 0;
    const p = { x: 256, y: 192, body: { bottom: 228 } };
    const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: true, touch: true, now: () => t,
        viewMetrics: () => ({ viewH: 390, hudPx: 80 }), player: () => p });
    v.setVisible(true); v.wheelFraming(true); t += 500; sc.handlers.update();
    const rest = offs.at(-1);
    v.setState('recoil'); v.recoil(); t += 1500; sc.handlers.update();
    assert.equal(offs.at(-1), rest);
    v.destroy();
});

test('wheel framing: a resize or rotation while framed is followed, and the old offset still comes back', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const LAND = { viewW: 844, viewH: 390, hudPx: 58 }, PORT = { viewW: 390, viewH: 844, hudPx: 90 };
    // A view on a screen that can change size; the centre of what the camera shows.
    const rig = (size, at) => {
        const sc = fakeScene(true), p = { x: at.x, y: at.y, body: { bottom: at.y + 36 } };
        let off = null, t = 0, now = size;
        const resize = (s) => { now = s; sc.cameras.main.width = s.viewW; sc.cameras.main.height = s.viewH; };
        resize(size);
        sc.cameras.main.followOffset = { x: 3, y: -7 };
        sc.cameras.main.setFollowOffset = (x, y) => { off = [x, y]; };
        const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }),
            { reducedMotion: false, touch: true, now: () => t, viewMetrics: () => ({ viewH: now.viewH, hudPx: now.hudPx }), player: () => p });
        const run = () => { for (let e = 0; e < 3000; e += 16) { t += 16; sc.handlers.update(); } return { cx: p.x - off[0], cy: p.y - off[1] }; };
        v.setVisible(true); v.setState('high'); v.setHeight(310);
        return { v, run, resize, off: () => off };
    };
    const atWheel = (size) => { const r = rig(size, { x: 256, y: 192 }); const c = r.run(); r.v.destroy(); return c; };
    assert.notDeepEqual(atWheel(LAND), atWheel(PORT), 'the two sizes frame differently');
    const r = rig(LAND, { x: 400, y: 290 });
    r.v.wheelFraming(true);
    const held = () => { const c = atWheel(LAND); return { cx: c.cx, cy: 290 - 191 }; };   // short: the player down to the shoulders 4 px off the bottom, his eyes at 36 (SEA5)
    assert.deepEqual(r.run(), held(), 'framed');
    r.resize(PORT);
    assert.deepEqual(r.run(), atWheel(PORT), 'framed after rotating to portrait');
    r.resize(LAND);
    assert.deepEqual(r.run(), held(), 'and after rotating back');
    r.resize(PORT); r.run();
    r.v.setVisible(false);
    assert.deepEqual(r.off(), [3, -7]);
    r.v.destroy();
});

// ---- LR7: a short view holds the look-up for the whole lost ram ---------------------------------------------------
// SEA4 M1: held only as far as the player's feet stay heldEdgePx off the bottom edge (50 px at 844x390, 36 at 667x375).

for (const [name, viewW, viewH, held, normalHit] of [['844x390', 844, 390, 50, 14], ['667x375', 667, 375, 36, 0], ['1920x1080', 1920, 1080, 0, 60]]) {
    test(`LR7 ${name}: ${held} px of look-up held through run-up and standing, the hit adds nothing on top of it, the normal fight is as before`, () => {
        globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
        const sc = fakeScene(true);
        sc.cameras.main.width = viewW; sc.cameras.main.height = viewH;
        let off = null, t = 0;
        sc.cameras.main.setFollowOffset = (x, y) => { off = y; };
        const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false, touch: viewH < 500, now: () => t,
            viewMetrics: () => ({ viewH, hudPx: 58 }), player: () => ({ x: 256, y: 192, body: { bottom: 228 } }) });
        const step = (ms = 16) => { t += ms; sc.handlers.update(); return off; };
        v.setVisible(true); v.setState('high'); v.setHeight(310);
        const normal = step(1000);
        v.setState('recoil'); v.recoil();
        assert.equal(step(1500) - normal, normalHit, 'normal fight: the hit looks up as before (capped on a short view)');
        v.setState('high');
        assert.equal(step(), normal, 'normal fight: and back');
        v.wheelFraming(true);
        assert.equal(step(1000), normal + held, 'at the start');
        v.runUp(true);
        assert.equal(step(2000), normal + held, 'run-up');
        v.runUp(false); v.setState('recoil'); v.recoil();
        for (let e = 100; e < 3000; e += 100) {
            const y = step(100) - normal;
            assert.ok(y >= held && y <= 60, `recoil at ${e} ms: ${y}`);
            if (held) assert.equal(y, held, `recoil at ${e} ms: nothing on top`);
        }
        v.setState('high');
        assert.equal(step(4000), normal + held, 'standing');
        v.wheelFraming(false);
        let last = step(), most = 0;
        for (let e = 0; e < 600; e += 16) { const y = step(); most = Math.max(most, Math.abs(y - last)); last = y; }
        assert.ok(most <= Math.ceil(held * 0.07) + 1, `eased back (${most} px a frame)`);
        assert.equal(last, normal);
        v.destroy();
    });
}

// ---- SEA2: the streaming sea ----------------------------------------------------------------------------------------

/** A scene whose Graphics record draws, clears, position, alpha, visibility, depth and masks. */
function flowScene() {
    const nodes = [];
    const node = () => {
        const n = { fills: 0, clears: 0, x: 0, y: 0, alpha: 1, visible: true, depth: 0, mask: null, positions: [], destroyed: false, tone: 0, drawn: [] };
        const p = new Proxy(n, { get: (t, k) => (k in t ? t[k] : (...a) => {
            if (k === 'fillRect') { t.fills++; t.drawn.push([a[0], a[1], a[2], a[3], t.tone]); }
            if (k === 'fillStyle') t.tone = a[0];
            if (k === 'clear') { t.clears++; t.drawn = []; }
            if (k === 'setPosition') { t.x = a[0]; t.y = a[1] ?? 0; t.positions.push([t.x, t.y]); }
            if (k === 'setAlpha') t.alpha = a[0];
            if (k === 'setVisible') t.visible = a[0];
            if (k === 'setDepth') t.depth = a[0];
            if (k === 'setMask') t.mask = a[0];
            if (k === 'clearMask') t.mask = null;
            if (k === 'destroy') t.destroyed = true;
            return p;
        }) });
        nodes.push(n); return p;
    };
    const handlers = {};
    return { nodes, handlers, textures: { exists: () => true }, add: { image: node, graphics: node, container: node }, make: { graphics: node },
        events: { on: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } },
        cameras: { main: { width: 844, height: 390, flash() {}, shake() {} } } };
}
async function flowView({ reduced = false } = {}) {
    const { FLOW } = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512, heightInPixels: 320 } } } };
    const sc = flowScene();
    const clock = { t: 1000 };
    const cfg = resolveFightConfig({ room: 'run_deck' });
    const v = createCthulhuView(sc, cfg, { reducedMotion: reduced, touch: true, now: () => clock.t, viewMetrics: () => ({ viewH: 390, hudPx: 58 }) });
    v.setVisible(true); v.setState('sinking'); v.setHeight(280);
    const step = (ms) => { clock.t += ms; sc.handlers.update(); };
    for (let i = 0; i < 3; i++) step(16);
    const world = sc.nodes[PICTURE.layers.length + 1];
    // Anything just over the world and under the gateway (d0 - 0.001): the streaming sea's layer used to be there.
    const flow = sc.nodes.find((n) => n !== world && n.depth > world.depth && n.depth < world.depth + 0.001);
    const seaG = sc.nodes.find((n) => Math.abs(n.depth - (world.depth + 0.00005)) < 1e-7);   // the stepped sea's Graphics
    return { sc, v, clock, step, flow, world, cfg, FLOW, seaG };
}

test('streaming sea: still in every state with no run; rises through the run-up, fastest at the ram; drops after a hit and after a miss; runUp(false) alone stops it', async () => {
    const { v, clock, step, FLOW, cfg } = await flowView();
    for (const s of ['high', 'sinking', 'low', 'rising', 'recoil']) { v.setState(s); step(100); assert.equal(v.seaSpeed(), 0, s); }
    const ms = cfg.ms.runUp;
    v.runUp(true, { at: clock.t, ms });
    let last = -1;
    for (let e = 0; e < ms; e += 100) { step(100); assert.ok(v.seaSpeed() >= last, 'builds up'); last = v.seaSpeed(); }
    assert.equal(v.seaSpeed(), FLOW.vmax, 'fastest at the ram');
    step(300); assert.equal(v.seaSpeed(), FLOW.vmax, 'held at full while the ram waits for the low');
    v.runUp(false); v.hit(1);
    assert.equal(v.seaSpeed(), FLOW.vmax, 'the hit starts from the impact speed');
    step(100); const mid = v.seaSpeed();
    assert.ok(mid > 0 && mid < FLOW.vmax, `eases off (${mid})`);
    step(FLOW.hitMs); assert.equal(v.seaSpeed(), 0, 'stopped by the hit');
    v.runUp(true, { at: clock.t, ms }); step(ms);
    v.runUp(false); v.miss();
    step(FLOW.hitMs + 50); assert.ok(v.seaSpeed() > 0, 'a miss eases off longer');
    step(FLOW.missMs); assert.equal(v.seaSpeed(), 0, 'stopped after the miss');
    v.runUp(true, { at: clock.t, ms }); step(ms / 2);
    assert.ok(v.seaSpeed() > 0 && v.seaSpeed() < FLOW.vmax, 'half way: under way');
    v.runUp(false); assert.equal(v.seaSpeed(), 0, 'cut short (knock-out, suspend): stopped at once');
    step(50); v.hit(1); assert.equal(v.seaSpeed(), 0, 'a later hit does not restart it');
    v.destroy();
});

test('streaming sea: hidden or fresh (a reload mid-run) it is still; a frozen clock freezes it; reduced motion never streams', async () => {
    const a = await flowView();
    a.v.runUp(true, { at: a.clock.t, ms: a.cfg.ms.runUp }); a.step(1000);
    assert.ok(a.v.seaSpeed() > 0);
    a.v.setVisible(false); assert.equal(a.v.seaSpeed(), 0, 'hidden');
    a.v.setVisible(true); a.step(100); assert.equal(a.v.seaSpeed(), 0, 'shown again: no run until told');
    a.v.runUp(true, { at: a.clock.t, ms: a.cfg.ms.runUp }); a.step(800);
    const sp = a.v.seaSpeed();
    for (let i = 0; i < 10; i++) { a.sc.handlers.update(); }   // paused: the fight clock stands still
    assert.equal(a.v.seaSpeed(), sp, 'frozen clock, frozen speed');
    a.v.destroy();
    const b = await flowView();
    assert.equal(b.v.seaSpeed(), 0, 'a fresh view');
    b.v.destroy();
    const r = await flowView({ reduced: true });
    r.v.runUp(true, { at: r.clock.t, ms: r.cfg.ms.runUp });
    for (let i = 0; i < 40; i++) { r.step(50); assert.equal(r.v.seaSpeed(), 0); }
    r.v.runUp(false); r.v.hit(1); r.step(50);
    assert.equal(r.v.seaSpeed(), 0);
    r.v.destroy();
});

// ---- SEA8/SEA9: the stepped sea (lodge-style marks), on the fight clock ---------------------------------------------

/** Runs the view frame by frame (10 ms: at most one step a frame at 16 a second) and records every step. */
function seaRun(f, ms, steps, onFrame = () => {}) {
    for (let e = 0; e < ms; e += 10) {
        const before = f.v.seaState(), clears = f.seaG.clears, fills = f.seaG.fills;
        f.step(10); onFrame();
        const S = f.v.seaState();
        if (S.n === before.n) {
            assert.deepEqual([f.seaG.clears, f.seaG.fills], [clears, fills], 'nothing redrawn between steps');
            assert.equal(S.off, before.off);
            continue;
        }
        assert.equal(S.n, before.n + 1, 'one step a frame at most at 10 ms frames');
        assert.equal(f.seaG.clears, clears + 1, 'redrawn once on a step');
        steps.push({ n: S.n, off: S.off, dOff: S.off - before.off, d: S.d, k: S.k, v: f.v.seaSpeed(), drawn: f.seaG.drawn.slice() });
    }
}

test('stepped sea: a boxed mark moves aft and never back; the step is largest at the ram; nothing is redrawn between steps', async () => {
    const S = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    const f = await flowView();
    assert.ok(f.seaG && f.seaG.mask, 'the sea has its own masked Graphics over the painted world');
    assert.ok(f.seaG.depth < f.sc.nodes[0].depth, 'under him');
    const steps = [];
    seaRun(f, 600, steps);                                      // at rest
    f.v.runUp(true, { at: f.clock.t, ms: f.cfg.ms.runUp });
    seaRun(f, f.cfg.ms.runUp + 300, steps);                     // run-up and the ram held
    f.v.runUp(false); f.v.hit(1);
    seaRun(f, f.FLOW.hitMs + 600, steps);                       // easing off, then at rest again
    assert.ok(steps.length > 20);
    // The field never moves forwards, and moves at all on every step.
    for (const s of steps) assert.ok(s.dOff >= 0 && s.d > 0, `step ${s.n}: ${s.dOff} px`);
    const rest = steps.filter((s) => s.v === 0), ram = steps.filter((s) => s.v === f.FLOW.vmax);
    assert.ok(rest.length > 5 && ram.length > 2);
    for (const s of rest) assert.ok(s.d <= 1 && s.k === 0, `at rest ${s.d} px a step`);
    const most = Math.max(...steps.map((s) => s.d));
    assert.ok(ram.every((s) => s.d === most) && most > 10, `largest step at the ram (${most} px)`);
    // Every mark of every cell, as drawn: from one step of its life to the next it never moves up the screen. A mark is
    // found in a step's drawing by its stamp's first rect (same x, width and height, within 3 rows of where it should be).
    const byBox = steps.map((s) => { const m = new Map(); for (const d of s.drawn) { const k = `${d[0]},${d[2]},${d[3]}`; if (!m.has(k)) m.set(k, []); m.get(k).push(d[1]); } return m; });
    const drawnY = (q, m) => {
        const r = S.MARK_RECTS[m.stamp], ys = byBox[q].get(`${m.x + r[0]},${r[2]},${r[3]}`), want = m.y + steps[q].off + r[1];
        let best = null;
        for (const y of ys ?? []) if (Math.abs(y - want) <= 3 && (best === null || Math.abs(y - want) < Math.abs(best - want))) best = y;
        return best === null ? null : best - r[1];
    };
    let pairs = 0;
    for (let q = 1; q < steps.length; q++) {
        for (let iy = -10; iy < 60; iy++) for (let ix = -30; ix < 60; ix++) {
            const m0 = S.seaMarkAt(ix, iy, steps[q - 1].n), m1 = S.seaMarkAt(ix, iy, steps[q].n);
            if (!m0 || !m1) continue;
            const y0 = drawnY(q - 1, m0), y1 = drawnY(q, m1);
            if (y0 === null || y1 === null) continue;
            pairs++;
            assert.ok(y1 >= y0, `cell ${ix},${iy} step ${steps[q].n}: drawn ${y1 - y0} px, forwards`);
        }
    }
    assert.ok(pairs > 1000, `${pairs} mark steps followed in the drawing`);
    // One boxed mark seen in the drawing itself: a mark on an always-shown row, drawn on the first step of the run-up,
    // followed through its life; its stamp's first rect is in each step's drawing, lower each time the field moves.
    const first = steps.findIndex((s) => s.v > 0);
    const at = (s, m) => { const r = S.MARK_RECTS[m.stamp]; return [m.x + r[0], m.y + s.off + r[1], r[2], r[3]]; };
    const has = (s, box) => s.drawn.some((d) => d[0] === box[0] && d[1] === box[1] && d[2] === box[2] && d[3] === box[3]);
    let boxed = null;
    for (let iy = 0; iy < 40 && !boxed; iy += 4) for (let ix = 0; ix < 40 && !boxed; ix++) {
        let len = 0;
        while (first + len < steps.length && S.seaMarkAt(ix, iy, steps[first + len].n)) len++;
        if (len >= 3 && has(steps[first], at(steps[first], S.seaMarkAt(ix, iy, steps[first].n)))) boxed = { ix, iy, len };
    }
    assert.ok(boxed, 'a mark drawn and living three steps from the run-up');
    let lastY = -Infinity;
    for (let q = first; q < first + boxed.len; q++) {
        const box = at(steps[q], S.seaMarkAt(boxed.ix, boxed.iy, steps[q].n));
        if (has(steps[q], box) || q === first) { assert.ok(box[1] >= lastY, `boxed mark at step ${q - first}: up the screen`); lastY = box[1]; }
    }
    assert.ok(lastY > at(steps[first], S.seaMarkAt(boxed.ix, boxed.iy, steps[first].n))[1], 'the boxed mark went aft');
    // Foam only while the ship moves: none of its tones in a drawing at rest.
    const foam = new Set(S.SEA_TONES.foam);
    assert.ok(ram.some((s) => s.drawn.some((d) => foam.has(d[4]))), 'foam at the ram');
    for (const s of rest) assert.ok(!s.drawn.some((d) => foam.has(d[4])), 'no foam at rest');
    f.v.destroy();
    assert.ok(f.seaG.destroyed);
});

test('stepped sea: still under reduced motion and a paused clock; a stopped or lost-ram ship only drifts, with no foam', async () => {
    const S = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    const foam = new Set(S.SEA_TONES.foam), restPx = S.SEA_RUN.drift / S.SEA_RUN.rest;
    const r = await flowView({ reduced: true });
    const c0 = r.seaG.clears, f0 = r.seaG.fills;
    r.v.runUp(true, { at: r.clock.t, ms: r.cfg.ms.runUp });
    for (let i = 0; i < 60; i++) r.step(50);
    r.v.runUp(false); r.v.hit(1); r.step(500);
    assert.deepEqual([r.v.seaState().n, r.v.seaState().off], [0, 0], 'reduced motion: no step');
    assert.deepEqual([r.seaG.clears, r.seaG.fills], [c0, f0], 'reduced motion: drawn once, never again');
    assert.ok(f0 > 0, 'but drawn');
    r.v.destroy();
    // Paused: the fight clock stands still, so does the water, mid-run.
    const p = await flowView();
    p.v.runUp(true, { at: p.clock.t, ms: p.cfg.ms.runUp }); p.step(800);
    const held = p.v.seaState(), pc = p.seaG.clears;
    for (let i = 0; i < 20; i++) p.sc.handlers.update();
    assert.deepEqual([p.v.seaState().n, p.v.seaState().off, p.seaG.clears], [held.n, held.off, pc], 'paused');
    p.v.destroy();
    // Stopped (the run cut short: a knock-out or suspend) and the lost ram (cut short, the wheel framing, his rise
    // staying up): the sea goes on at rest, 1 px a step, no foam, a later hit does not start it again.
    for (const lost of [false, true]) {
        const f = await flowView();
        f.v.runUp(true, { at: f.clock.t, ms: f.cfg.ms.runUp }); f.step(f.cfg.ms.runUp / 2);
        assert.ok(f.v.seaSpeed() > 0);
        f.v.runUp(false);
        if (lost) f.v.wheelFraming(true);
        const steps = [];
        seaRun(f, 400, steps, () => { if (lost) f.v.rise(0.5, true); });
        f.v.hit(1);
        seaRun(f, 1200, steps, () => { if (lost) f.v.rise(0.9, true); });
        assert.ok(steps.length >= 10, `${lost ? 'lost' : 'stopped'}: still steps at rest`);
        for (const s of steps) {
            assert.deepEqual([s.v, s.k, s.d], [0, 0, restPx], `${lost ? 'lost' : 'stopped'} step ${s.n}`);
            assert.ok(!s.drawn.some((d) => foam.has(d[4])), 'no foam');
        }
        f.v.destroy();
    }
});

test('foam at the waterline: with him still under, only the dark horizon foam shows; risen, the bright foam gathers by him', async () => {
    const S = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    const [dim, body, lit, hi] = S.SEA_TONES.foam;
    const waterline = async (h) => {
        const f = await flowView();
        f.v.setHeight(h); f.step(50);
        const line = f.cfg.waterlineY, seen = new Set();   // the room sits at 0, 0
        for (const n of f.sc.nodes) for (const [, y, , rh, col] of n.drawn) if (y < line && y + rh >= line) seen.add(col);
        f.v.destroy();
        return seen;
    };
    const under = await waterline(0), up = await waterline(310);
    assert.ok(under.has(dim) || under.has(body), 'some foam under');
    assert.ok(!under.has(lit) && !under.has(hi), 'none of it bright');
    assert.ok(up.has(lit), 'bright by him once he is up');
});

// ---- SEA4: the wake picture (the room picture's own key + "_wake"), faded with the ship's speed ---------------------------

function wakeScene(loaded, hull = false, city = false) {
    const nodes = [];
    const node = (kind) => (...args) => {
        const n = { kind, key: kind === 'image' ? args[2] : null, x: 0, y: 0, alpha: 1, alphas: 0, visible: true, depth: 0, destroyed: false, fills: 0 };
        const p = new Proxy(n, { get: (t, k) => (k in t ? t[k] : (...a) => {
            if (k === 'setPosition') { t.x = a[0]; t.y = a[1] ?? 0; }
            if (k === 'setAlpha') { t.alpha = a[0]; t.alphas++; }
            if (k === 'setVisible') t.visible = a[0];
            if (k === 'setDepth') t.depth = a[0];
            if (k === 'setTint') { t.tint = a[0]; t.tints = (t.tints ?? 0) + 1; }
            if (k === 'setCrop') t.crop = a.slice(0, 4);
            if (k === 'fillRect') { t.fills++; t.area = (t.area ?? 0) + a[2] * a[3]; }
            if (k === 'clear') t.area = 0;
            if (k === 'destroy') t.destroyed = true;
            return p;
        }) });
        nodes.push(n); return p;
    };
    const handlers = {};
    return { nodes, handlers, textures: { exists: (k) => (k !== 'eh04k_run_deck_wake' || loaded) && (k !== 'eh04k_run_deck_hull' || hull) && (k !== 'eh04k_run_deck_city' || city) }, add: { image: node('image'), graphics: node('graphics'), container: node('container') },
        make: { graphics: node('shape') }, events: { on: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } },
        cameras: { main: { width: 844, height: 390, flash() {}, shake() {} } } };
}
function wakeView({ loaded = true, hull = false, city = false, light = null, reduced = false, tilesets = [{ name: 'eh04k_run_deck', columns: 16, image: { key: 'eh04k_run_deck' } }] } = {}) {
    globalThis.window = { rooms: { run_deck: { position: { x: 64, y: 32 }, map: { width: 16, widthInPixels: 512, heightInPixels: 320, tilesets } } } };
    if (light) globalThis.window.lightingSystem = { setRoomExtension: (id, ext) => light.push([id, ext]), rooms: light.rooms ?? new Map() };
    const sc = wakeScene(loaded, hull, city);
    const clock = { t: 1000 };
    const cfg = resolveFightConfig({ room: 'run_deck' });
    const v = createCthulhuView(sc, cfg, { reducedMotion: reduced, touch: true, now: () => clock.t, viewMetrics: () => ({ viewH: 390, hudPx: 58 }) });
    v.setVisible(true); v.setState('high'); v.setHeight(310);
    const step = (ms) => { clock.t += ms; sc.handlers.update(); };
    for (let i = 0; i < 3; i++) step(16);
    const img = sc.nodes.find((n) => n.key === 'eh04k_run_deck_wake');
    const hullImg = sc.nodes.find((n) => n.key === 'eh04k_run_deck_hull');
    const cityImg = sc.nodes.find((n) => n.key === 'eh04k_run_deck_city');
    return { sc, v, clock, step, cfg, img, hullImg, cityImg };
}

test('wake picture: at the room origin, over the room picture and under him; hidden still, faded in with the run-up in 1/20 steps set only on change, out with the hit', async () => {
    const { FLOW } = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    const { v, clock, step, cfg, img, sc } = wakeView();
    assert.ok(img, 'made from the room picture\'s key');
    assert.deepEqual([img.x, img.y], [64, 32]);
    const world = sc.nodes[PICTURE.layers.length + 1], d0 = sc.nodes[0].depth;
    assert.ok(img.depth > world.depth && img.depth < d0, 'over the painted world, under him');
    const streaks = sc.nodes.find((n) => n.kind === 'graphics' && n !== world && n.fills > 0 && n.depth > d0 - 0.00393 && n.depth < img.depth);   // above the stepped sea (d0 - 0.00395)
    // SEA12: the wake past the picture's edges runs with the water on the stepped sea's layer (drawSeaMarks' lace),
    // so nothing is drawn under the wake picture any more.
    assert.equal(streaks, undefined, 'no still wake streaks under the picture');
    assert.equal(img.visible, false, 'still: no wake');
    v.runUp(true, { at: clock.t, ms: cfg.ms.runUp });
    let sets = img.alphas, frames = 0, last = 0;
    for (let e = 0; e < cfg.ms.runUp; e += 16) {
        step(16); frames++;
        const a = img.visible ? img.alpha : 0;
        assert.equal(Math.round(a * 20), a * 20, 'in 1/20 steps');
        assert.ok(a >= last, 'builds up'); last = a;
    }
    assert.ok(img.alphas - sets <= 21 && img.alphas - sets < frames, `set only on change (${img.alphas - sets} of ${frames})`);
    assert.equal(img.visible, true); assert.equal(img.alpha, 1, 'full at the ram');
    assert.equal(v.seaSpeed(), FLOW.vmax);
    v.runUp(false); v.hit(1); step(FLOW.hitMs + 50);
    assert.equal(img.visible, false, 'gone with the hit');
    v.runUp(true, { at: clock.t, ms: cfg.ms.runUp }); step(1000);
    v.setVisible(false);
    assert.equal(img.visible, false, 'hidden with the fight');
    v.destroy();
    assert.equal(img.destroyed, true);
});

test('wake picture: reduced motion keeps it still (hidden); not loaded, or no tileset, everything is made and drawn exactly as now', () => {
    const r = wakeView({ reduced: true });
    r.v.runUp(true, { at: r.clock.t, ms: r.cfg.ms.runUp }); r.step(r.cfg.ms.runUp);
    assert.equal(r.img?.visible ?? false, false);
    r.v.destroy();
    const shape = (w) => w.sc.nodes.map((n) => [n.kind, n.key, n.depth, n.fills]);
    const none = wakeView({ loaded: false }), bare = wakeView({ tilesets: null });
    assert.equal(none.img, undefined);
    assert.deepEqual(shape(none), shape(bare), 'not loaded: as with no wake at all');
    const world = (w) => w.sc.nodes[PICTURE.layers.length + 1].fills;
    const withWake = wakeView();
    assert.equal(world(withWake), world(none), 'SEA12: the world is the same with or without the picture (no still wake in it)');
    for (const w of [none, bare, withWake]) w.v.destroy();
});

// ---- SEA8/SEA9: the ship's cut-out sheet (the room picture's own key + "_hull") ------------------------------------

test('hull sheet: made from the room key + "_hull" at the room origin, over the sea and the wake, under him; shown only with the fight, hidden on hide, freed on destroy', () => {
    const w = wakeView({ hull: true });
    const { hullImg, img, sc, v } = w;
    assert.ok(hullImg, 'made from the room picture\'s key');
    assert.deepEqual([hullImg.x, hullImg.y], [64, 32], 'at the room origin');
    const world = sc.nodes[PICTURE.layers.length + 1], d0 = sc.nodes[0].depth;
    const seaG = sc.nodes.find((n) => n.kind === 'graphics' && Math.abs(n.depth - (world.depth + 0.00005)) < 1e-7);
    assert.ok(seaG, 'the sea Graphics');
    assert.ok(hullImg.depth > seaG.depth && hullImg.depth > img.depth && hullImg.depth > world.depth, 'over the sea, its marks and the wake');
    assert.ok(hullImg.depth < d0, 'under him');
    assert.equal(v.seaState().hull, true);
    assert.deepEqual([hullImg.visible, seaG.visible], [true, true], 'shown with the fight');
    v.setVisible(false);
    assert.deepEqual([hullImg.visible, seaG.visible, world.visible], [false, false, false], 'hidden with the fight: the room picture shows again');
    w.step(100);
    assert.deepEqual([hullImg.visible, seaG.visible], [false, false], 'and stays hidden');
    v.setVisible(true); w.step(16);
    assert.deepEqual([hullImg.visible, seaG.visible], [true, true], 'back with the fight');
    v.destroy();
    assert.deepEqual([hullImg.destroyed, seaG.destroyed], [true, true]);
});

test('hull sheet: not loaded, none is made and the marks stay clear of the hull; loaded, they run up to it', () => {
    const S = { without: wakeView(), with: wakeView({ hull: true }) };
    assert.equal(S.without.hullImg, undefined);
    assert.equal(S.without.v.seaState().hull, false);
    // The sea's mask shape: under the sheet it reaches closer to the ship (margin 0, not SEA_RUN.hullMargin), so covers more.
    const shape = (w) => w.sc.nodes.findLast((n) => n.kind === 'shape' && n.fills > 0);   // made last, with the sea
    assert.ok(shape(S.with) && shape(S.without));
    assert.ok(shape(S.with).area > shape(S.without).area, `${shape(S.with).area} > ${shape(S.without).area} px`);
    const world = (w) => w.sc.nodes[PICTURE.layers.length + 1].fills;
    assert.notEqual(world(S.with), world(S.without), 'with the sheet the world fills under the whole picture');
    for (const w of Object.values(S)) w.v.destroy();
});

// ---- SEA10: the night city on the horizon (the room picture's own key + "_city") ----------------------------------

test('city layer: made from the room key + "_city", top-left (cx - 284, waterline - 184), over the sky and under the sea, wake, hull, gateway, stone and him; shown with the fight, hidden on hide, freed on destroy', async () => {
    const { SCENERY } = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    const w = wakeView({ city: true, hull: true });
    const { cityImg, hullImg, img, sc, v, cfg } = w;
    assert.ok(cityImg, 'made from the room picture\'s key');
    const cx = Math.round(64 + cfg.pictureX), lineY = Math.round(32 + cfg.waterlineY);
    assert.deepEqual([cityImg.x, cityImg.y], [cx - 284, lineY - 184], 'its last row just above the waterline');
    assert.deepEqual([SCENERY.city.w, SCENERY.city.h], [1281, 184]);
    const world = sc.nodes[PICTURE.layers.length + 1], d0 = sc.nodes[0].depth;
    const seaG = sc.nodes.find((n) => n.kind === 'graphics' && Math.abs(n.depth - (world.depth + 0.00005)) < 1e-7);
    const stone = sc.nodes.filter((n) => n.kind === 'graphics' && Math.abs(n.depth - (d0 + 0.0002)) < 1e-7);
    const gateway = sc.nodes.filter((n) => n.kind === 'graphics' && (Math.abs(n.depth - (d0 - 0.001)) < 1e-7 || Math.abs(n.depth - (d0 - 0.0009)) < 1e-7));
    assert.ok(seaG && stone.length === 2);
    assert.ok(cityImg.depth > world.depth, 'over the sky');
    for (const [n, what] of [[seaG, 'sea marks'], [img, 'wake'], [hullImg, 'hull sheet'], ...stone.map((n) => [n, 'stone']), ...gateway.map((n) => [n, 'gateway'])])
        assert.ok(cityImg.depth < n.depth, `under the ${what}`);
    assert.ok(cityImg.depth < d0, 'under him');
    assert.equal(cityImg.visible, true, 'shown with the fight');
    v.setVisible(false);
    assert.equal(cityImg.visible, false, 'hidden with the fight');
    w.step(100);
    assert.equal(cityImg.visible, false, 'and stays hidden');
    v.setVisible(true); w.step(16);
    assert.equal(cityImg.visible, true, 'back with the fight');
    assert.equal(cityImg.alphas, 0, 'never faded');
    const at = [cityImg.x, cityImg.y];
    v.runUp(true, { at: w.clock.t, ms: cfg.ms.runUp });
    for (let e = 0; e < 2000; e += 16) { w.step(16); assert.deepEqual([cityImg.x, cityImg.y], at, 'no drift'); }
    v.destroy();
    assert.equal(cityImg.destroyed, true);
});

test('city layer (SEA13): out of the room\'s lit area, tinted to the room\'s ambient now (set only on change); its rows inside the room\'s own rect stay untinted, lit once by the room; not loaded, none is made and the lit area is exactly as now', () => {
    const lit = [], bare = [];
    const st = { drawAmbient: 0x405068 };
    lit.rooms = new Map([['run_deck', st]]);
    const w = wakeView({ city: true, light: lit });   // each view sets its own window: w is checked to the end first
    const ext = (calls) => calls.filter(([, e]) => e).at(-1)[1];
    const cx = Math.round(64 + w.cfg.pictureX), lineY = Math.round(32 + w.cfg.waterlineY);
    assert.equal(ext(lit).rects.length, 1);
    assert.equal(ext(lit).rects[0].y, lineY, 'from the waterline down');
    const cities = w.sc.nodes.filter((n) => n.key === 'eh04k_run_deck_city');
    assert.equal(cities.length, 2, 'the city and its piece inside the room');
    const [city, foot] = cities;
    assert.equal(city.tint, 0x405068, 'tinted to the room\'s ambient');
    assert.equal(foot.tints ?? 0, 0, 'the piece in the room\'s rect is never tinted (the room\'s fill darkens it once)');
    assert.deepEqual([foot.x, foot.y], [city.x, city.y], 'laid exactly over the city');
    // room (64, 32) 512 x 320; city top-left (cx - 284, lineY - 184): the overlap in the city's own px
    assert.deepEqual(foot.crop, [64 - (cx - 284), 32 - (lineY - 184), 512, lineY - 32], 'cropped to the room\'s rect');
    assert.ok(foot.depth > city.depth, 'over the tinted city');
    const seaG = w.sc.nodes.find((n) => n.kind === 'graphics' && Math.abs(n.depth - (w.sc.nodes[PICTURE.layers.length + 1].depth + 0.00005)) < 1e-7);
    assert.ok(foot.depth < seaG.depth, 'still under the sea\'s marks');
    assert.equal(foot.visible, true, 'shown with the fight');
    const sets = city.tints;
    for (let i = 0; i < 30; i++) w.step(16);
    assert.equal(city.tints, sets, 'not set again while the ambient holds');
    st.drawAmbient = 0x101424; w.step(16);
    assert.equal(city.tint, 0x101424, 'follows the room\'s ambient (lights going off, a dip)');
    assert.equal(city.tints, sets + 1, 'set once on the change');
    w.v.setVisible(false); w.step(16);
    assert.equal(foot.visible, false, 'hidden with the fight');
    w.v.destroy();
    assert.equal(foot.destroyed, true, 'freed on destroy');
    const none = wakeView({ light: bare });
    assert.deepEqual(ext(lit), ext(bare), 'the lit area is the sea and deck only, as with no city: no box above the line');
    // No lighting system: never tinted.
    const plain = wakeView({ city: true });
    assert.equal(plain.sc.nodes.find((n) => n.key === 'eh04k_run_deck_city').tints ?? 0, 0, 'no lighting: never tinted');
    assert.equal(none.cityImg, undefined);
    const shape = (x) => x.sc.nodes.map((n) => [n.kind, n.key, n.depth, n.fills]);
    const nocity = wakeView();
    assert.deepEqual(shape(none), shape(nocity), 'not loaded: as with no city at all');
    assert.deepEqual(shape(plain).filter(([, k]) => k !== 'eh04k_run_deck_city'), shape(nocity), 'loaded: only the city is added');
    for (const x of [none, nocity, plain]) x.v.destroy();
});

test('run deck art set: loads the city and the hull sheet beside the room picture, files that are there at the size the view expects', async () => {
    const { ART_SETS } = await import('../../public/break_escape/js/systems/art-sets.js');
    const { readFileSync } = await import('node:fs');
    const { SCENERY } = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    const files = ART_SETS.eh04k_run_deck.files;
    const size = (url) => { const b = readFileSync(new URL(`../../public/break_escape/assets/${url}`, import.meta.url)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
    // The hull sheet lies over the fight's sea in the room's rect: it is the room picture's size.
    const room = files.find((x) => x.key === 'eh04k_run_deck');
    const want = { eh04k_run_deck_city: [SCENERY.city.w, SCENERY.city.h], eh04k_run_deck_hull: size(room.url) };
    for (const [key, wh] of Object.entries(want)) {
        const f = files.find((x) => x.key === key);
        assert.ok(f && f.kind === 'image', `${key} is loaded`);
        assert.deepEqual(size(f.url), wh, `${key}: ${f.url}`);
    }
});

// INV1: the view is made at scene create, before the deck room loads. Its depths must follow the deck's real position,
// or the sky, sea and hull lie over everyone on the deck (feet y + 0.5) until a reload.
function depthScene() {
    const nodes = [];
    const node = () => {
        const t = { depth: null, destroyed: false };
        const p = new Proxy(t, { get: (o, k) => (k in o ? o[k] : (...a) => {
            if (k === 'setDepth') o.depth = a[0];
            if (k === 'destroy') o.destroyed = true;
            return p;
        }) });
        nodes.push(t); return p;
    };
    const handlers = {};
    return { nodes, handlers, textures: { exists: () => true }, add: { image: node, graphics: node, container: node },
        make: { graphics: node }, events: { on: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } },
        cameras: { main: { width: 844, height: 390, flash() {}, shake() {} } }, time: { now: 0 } };
}

test('depths follow the deck room, not {0, 0}, when the view is made before the room loads (INV1)', async () => {
    const { glimpseDepth } = await import('../../public/break_escape/js/systems/glimpse.js');
    const cfg = resolveFightConfig({ room: 'run_deck' });
    const at = { x: 0, y: -2400 };
    const band = (ns, pos) => { const d = glimpseDepth(16, pos); return ns.filter((n) => n.depth !== null && n.depth !== 100000 && Math.abs(n.depth - d) > 0.01).length; };
    // Planned position known, room not loaded (scene create on a normal start).
    globalThis.window = { rooms: {}, roomPositions: { run_deck: at }, roomDimensions: { run_deck: { widthTiles: 16 } } };
    const a = depthScene();
    const va = createCthulhuView(a, cfg, { reducedMotion: false });
    assert.equal(band(a.nodes, at), 0, 'made at the deck room\'s planned depth');
    va.destroy();
    // Nothing known at create: rebased once the room loads, before anything is drawn over the deck.
    globalThis.window = { rooms: {} };
    const b = depthScene();
    const vb = createCthulhuView(b, cfg, { reducedMotion: false });
    window.rooms.run_deck = { position: at, map: { width: 16, widthInPixels: 512 } };
    vb.setVisible(true);
    b.handlers.update();
    assert.equal(band(b.nodes, at), 0, 'every node moved to the loaded room\'s depth');
    assert.ok(b.nodes.every((n) => n.depth === null || n.depth < at.y + 100 || n.depth === 100000), 'nothing left above people on the deck');
    vb.destroy();
});
