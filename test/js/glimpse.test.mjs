// The glimpse (systems/glimpse.js): a dark shape that shows at a water line, sinks and leaves a ring. The pure
// maths, the covers it waits for, where it gives up, what it destroys and what it does with bad values. The real
// module and its real default environment run; window, document, the scene and the clock are faked.
// Run: node test/js/glimpse.test.mjs
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
    GLIMPSE, createGlimpse, resetGlimpseWarnings, glimpseDepth, glimpseSpot, glimpseFrameTop, glimpseCropRows,
    glimpseRipple, glimpseTotalMs, glimpseVisibleBand, glimpseOnScreen,
} from '../../public/break_escape/js/systems/glimpse.js';
import { roomLayerDepths } from '../../public/break_escape/js/utils/room-stacking.js';
import { LIGHT_DEPTH } from '../../public/break_escape/js/utils/constants.js';

const logged = [];
const warned = [];
console.log = (...a) => logged.push(a.join(' '));
console.warn = (...a) => warned.push(a.join(' '));

// ---- the fake page -----------------------------------------------------------------------------------------------

let doc;
function makeDocument() {
    const d = { hidden: false, selectors: new Set(), byId: {}, blockers: [] };
    d.getElementById = (id) => d.byId[id] || null;
    d.querySelector = (sel) => (sel.split(',').some((s) => d.selectors.has(s.trim())) ? {} : null);
    d.querySelectorAll = () => d.blockers;
    return d;
}

beforeEach(() => {
    logged.length = 0;
    warned.length = 0;
    resetGlimpseWarnings();
    doc = makeDocument();
    globalThis.document = doc;
    globalThis.window = {
        currentPlayerRoom: 'quay',
        rooms: { quay: { position: { x: 0, y: 0 }, map: { width: 21 } } },
        player: { x: 96, y: 192 },
    };
});

const FRAME = 'walk_south_frame_000';

function makeWorld({ frames = [FRAME] } = {}) {
    let now = 1000;
    let nextId = 1;
    const timers = new Map();
    const made = [];
    const listeners = { update: [], shutdown: [] };
    const status = { active: true, paused: false };

    const node = (kind, extra) => {
        const n = { kind, destroyed: false, destroy() { this.destroyed = true; }, ...extra };
        made.push(n);
        return n;
    };
    const scene = {
        sys: { isActive: () => status.active && !status.paused, isPaused: () => status.paused },
        textures: {
            exists: (k) => k === 'deep_one',
            // as Phaser 3.60: a missing frame name is answered with the first frame
            getFrame: () => ({ width: 80, height: 80, realWidth: 80, realHeight: 80 }),
            get: () => ({ has: (f) => frames.includes(f) }),
        },
        add: {
            sprite: (x, y, texture, frame) => node('sprite', {
                x, y, texture, frame, alpha: 1, crop: null, tint: null, depth: 0,
                setOrigin() { return this; }, setTint(t) { this.tint = t; return this; },
                setAlpha(a) { this.alpha = a; return this; }, setDepth(d) { this.depth = d; return this; },
                setCrop(cx, cy, w, h) { this.crop = { x: cx, y: cy, w, h }; return this; },
                setY(v) { this.y = v; return this; },
            }),
            graphics: () => node('ring', {
                ellipses: [], alpha: null, depth: 0,
                setDepth(d) { this.depth = d; return this; }, clear() { this.ellipses = []; return this; },
                lineStyle(w, c, a) { this.alpha = a; return this; },
                strokeEllipse(x, y, w, h) { this.ellipses.push({ x, y, w, h }); return this; },
            }),
        },
        events: {
            on: (e, fn) => listeners[e].push(fn),
            once: (e, fn) => listeners[e].push(fn),
            off: (e, fn) => { listeners[e] = listeners[e].filter((f) => f !== fn); },
        },
        cameras: { main: { worldView: { x: -224, y: 12, width: 640, height: 360 } } },
        game: { canvas: { getBoundingClientRect: () => ({ top: 0, height: 720 }) } },
    };
    const sounds = [];
    const expected = [];
    window.expectPanelWithin = (ms) => expected.push(ms);
    window.soundManager = { play: (key) => { const s = { key, stopped: false, stop() { this.stopped = true; } }; sounds.push(s); return s; } };

    const glimpse = createGlimpse(scene, {
        now: () => now,
        setTimeout: (fn, ms) => { const id = nextId++; timers.set(id, { fn, at: now + ms }); return id; },
        clearTimeout: (id) => timers.delete(id),
    });

    // Move the clock on, running due timers in order.
    const advance = (ms) => {
        const until = now + ms;
        for (;;) {
            const due = [...timers.entries()].filter(([, t]) => t.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
            if (!due) break;
            timers.delete(due[0]);
            now = due[1].at;
            due[1].fn();
        }
        now = until;
    };
    // One scene update, ms later.
    const frame = (ms = 16) => { advance(ms); for (const fn of [...listeners.update]) fn(); };
    const emit = (e) => { for (const fn of [...listeners[e]]) fn(); };
    return {
        glimpse, scene, status, sounds, expected, timers, listeners, made, advance, frame, emit,
        sprites: () => made.filter((n) => n.kind === 'sprite'),
        standing: () => made.filter((n) => !n.destroyed).length,
    };
}

const action = (o = {}) => ({
    type: 'glimpse', room: 'quay', texture: 'deep_one', frame: FRAME, tint: '#0b1418', alpha: 0.85, showPx: 30,
    edgeY: 8.5, xFromPlayer: 5, xRange: [2, 19], fadeMs: 250, sinkMs: 1050, ripple: true, ...o,
});

function assertNothingMade(w) {
    assert.equal(w.made.length, 0);
    assert.equal(w.timers.size, 0);
}

// ---- pure functions ----------------------------------------------------------------------------------------------

test('depth sits just over the water overlay and under the light map', () => {
    const position = { x: 320, y: 640 };
    const overlay = roomLayerDepths(21, position).other + 0.05;
    const d = glimpseDepth(21, position);
    assert.ok(d > overlay && d - overlay < 0.02, `${d} against ${overlay}`);
    assert.ok(d < LIGHT_DEPTH);
    assert.equal(glimpseDepth(21, { x: 0, y: LIGHT_DEPTH * 2 }), LIGHT_DEPTH - 1);
});

test('the spot is xFromPlayer tiles from the player, clamped to the room range, on whole pixels', () => {
    const base = { roomX: 320, roomY: 640, xFromPlayer: 5, xRange: [2, 19], edgeY: 8.5 };
    assert.deepEqual(glimpseSpot({ ...base, playerX: 320 + 96.4 }), { x: 576, lineY: 912 });
    assert.equal(glimpseSpot({ ...base, playerX: 320 - 400 }).x, 320 + 2 * 32);
    assert.equal(glimpseSpot({ ...base, playerX: 320 + 640 }).x, 320 + 19 * 32);
    assert.equal(glimpseSpot({ ...base, xRange: null, playerX: 320 + 640 }).x, 320 + 25 * 32);
});

test('the frame top holds through the fade, then eases down to the line', () => {
    const top = (t) => glimpseFrameTop(t, 272, 30, 250, 1050);
    assert.equal(top(0), 242);
    assert.equal(top(250), 242);
    assert.equal(top(250 + 525), 257);
    assert.equal(top(1300), 272);
    assert.equal(top(9999), 272);
    let last = top(0);
    for (let t = 0; t <= 1300; t += 10) { assert.ok(top(t) >= last); last = top(t); }
});

test('crop rows are those above the line: never below it, never negative, never more than the frame', () => {
    assert.equal(glimpseCropRows(242, 272, 80), 30);
    assert.equal(glimpseCropRows(241.6, 272, 80), 30);
    assert.equal(glimpseCropRows(272, 272, 80), 0);
    assert.equal(glimpseCropRows(300, 272, 80), 0);
    assert.equal(glimpseCropRows(0, 272, 80), 80);
});

test('the ring is null outside its window and widens as it fades', () => {
    const at = 250 + 1050 * GLIMPSE.ripple.atFrac;
    assert.equal(glimpseRipple(at - 1, 250, 1050), null);
    assert.equal(glimpseRipple(at + GLIMPSE.ripple.ms, 250, 1050), null);
    const first = glimpseRipple(at, 250, 1050);
    const late = glimpseRipple(at + 600, 250, 1050);
    assert.equal(first.w, GLIMPSE.ripple.w0);
    assert.equal(first.alpha, GLIMPSE.ripple.a0);
    assert.ok(late.w > first.w && late.w <= GLIMPSE.ripple.w1 && late.alpha < first.alpha && late.h >= 2);
});

test('the total length is the sink, or the ring when that ends later', () => {
    assert.equal(glimpseTotalMs(250, 1050, false), 1300);
    assert.equal(glimpseTotalMs(250, 1050, true), 250 + 1050 * GLIMPSE.ripple.atFrac + GLIMPSE.ripple.ms);
    assert.equal(glimpseTotalMs(0, 4000, true), 4000);
});

test('the visible band is cut at the HUD strip, and onScreen keeps the margin on every side', () => {
    const view = { x: 100, y: 12, width: 640, height: 360 };
    assert.deepEqual(glimpseVisibleBand(view, { top: 0, height: 720 }, 640), { x0: 100, y0: 12, x1: 740, y1: 332 });
    assert.equal(glimpseVisibleBand(view, { top: 0, height: 720 }, 900).y1, 372);
    assert.equal(glimpseVisibleBand(view, null, 640).y1, 372);
    assert.equal(glimpseVisibleBand(view, { top: 0, height: 720 }, NaN).y1, 372);
    const band = { x0: 0, y0: 0, x1: 100, y1: 100 };
    const fits = { x0: 12, y0: 12, x1: 88, y1: 88 };
    assert.equal(glimpseOnScreen(fits, band), true);
    for (const k of ['x0', 'y0']) assert.equal(glimpseOnScreen({ ...fits, [k]: 11 }, band), false, k);
    assert.equal(glimpseOnScreen({ ...fits, x1: 89 }, band), false, 'x1');
    assert.equal(glimpseOnScreen({ ...fits, y1: 100 - GLIMPSE.bottomMarginPx }, band), true);
    assert.equal(glimpseOnScreen({ ...fits, y1: 101 - GLIMPSE.bottomMarginPx }, band), false, 'y1');
    assert.equal(GLIMPSE.bottomMarginPx, 4);
});

// ---- playing -----------------------------------------------------------------------------------------------------

test('with nothing in the way it plays at once: tinted, at the spot, then destroys everything', () => {
    const w = makeWorld();
    assert.equal(w.glimpse.play(action()), 'held');
    assert.equal(w.glimpse.state(), 'playing');
    const [sprite] = w.sprites();
    assert.deepEqual([sprite.x, sprite.y, sprite.alpha, sprite.tint], [256, 242, 0, 0x0b1418]);
    assert.equal(w.standing(), 2);
    assert.equal(w.glimpse.play(action()), 'busy');
    for (let t = 0; t < 1700; t += 50) w.frame(50);
    assert.equal(w.glimpse.state(), 'done');
    assert.equal(w.standing(), 0);
    assert.equal(w.listeners.update.length + w.listeners.shutdown.length, 0);
});

test('nothing is ever drawn below the water line, and the ring opens late on it', () => {
    const w = makeWorld();
    w.glimpse.play(action({ sinkMs: 1050 }));
    const [sprite] = w.sprites();
    const ring = w.made.find((n) => n.kind === 'ring');
    let shown = 0, rings = 0;
    while (w.glimpse.state() === 'playing') {
        assert.ok(sprite.y + sprite.crop.h <= 272, `drew to ${sprite.y + sprite.crop.h}`);
        if (sprite.crop.h === 0) assert.equal(sprite.alpha, 0);
        if (sprite.alpha > 0) shown++;
        for (const e of ring.ellipses) { rings++; assert.equal(e.y, 273); assert.equal(e.x, 256); }
        w.frame(16);
    }
    assert.ok(shown > 20 && rings > 10, `${shown} shape frames, ${rings} ring frames`);
});

test('sound: none by default; a named one plays once and is stopped with the rest', () => {
    const quietWorld = makeWorld();
    quietWorld.glimpse.play(action({ sound: null }));
    assert.equal(quietWorld.sounds.length, 0);
    const w = makeWorld();
    w.glimpse.play(action({ sound: 'gulp' }));
    assert.deepEqual(w.sounds.map((s) => s.key), ['gulp']);
    w.glimpse.stop();
    assert.equal(w.sounds[0].stopped, true);
    assert.equal(w.standing(), 0);
});

// ---- waiting -----------------------------------------------------------------------------------------------------

const el = () => ({ isConnected: true, getClientRects: () => [1] });
const COVERS = {
    'Mission Brief (missionBriefPending)': [() => { window.missionBriefPending = true; }, () => { window.missionBriefPending = false; }],
    'minigame': [() => { window.MinigameFramework = { currentMinigame: {} }; }, () => { window.MinigameFramework.currentMinigame = null; }],
    'session overlay': [() => { window.breakEscapeSessionOverlayShowing = true; }, () => { window.breakEscapeSessionOverlayShowing = false; }],
    'VM view': [() => { window.isVmContextActive = () => true; }, () => { window.isVmContextActive = () => false; }],
    'modal': [() => { window.openModalCount = () => 1; }, () => { window.openModalCount = () => 0; }],
    'confirm dialog': [() => { window.gameConfirmOpen = () => true; }, () => { window.gameConfirmOpen = () => false; }],
    'hidden tab': [() => { doc.hidden = true; }, () => { doc.hidden = false; }],
    'game menu': [() => doc.selectors.add('.game-menu-overlay.visible'), () => doc.selectors.clear()],
    'rite screen': [() => doc.selectors.add('.rite-overlay'), () => doc.selectors.clear()],
    'tutorial prompt': [() => doc.selectors.add('.tutorial-prompt-overlay'), () => doc.selectors.clear()],
    'lab popup': [() => { doc.byId['lab-popup'] = { style: { display: 'flex' } }; }, () => { doc.byId['lab-popup'].style.display = 'none'; }],
    'full-screen card': [() => { doc.blockers = [el()]; }, () => { doc.blockers = []; }],
};

for (const [name, [cover, uncover]] of Object.entries(COVERS)) {
    test(`held under the ${name}, plays 500 ms after it closes`, () => {
        const w = makeWorld();
        cover();
        assert.equal(w.glimpse.play(action()), 'held');
        w.advance(3000);
        assert.equal(w.glimpse.state(), 'held');
        assert.equal(w.made.length, 0);
        uncover();
        w.advance(GLIMPSE.settleMs.dflt - 1);
        assert.equal(w.glimpse.state(), 'held');
        w.advance(GLIMPSE.pollMs + 2);
        assert.equal(w.glimpse.state(), 'playing');
    });
}

test('a paused scene (game menu, preferences) holds it and does not drop it', () => {
    const w = makeWorld();
    w.status.paused = true;
    w.glimpse.play(action());
    w.advance(2000);
    assert.equal(w.glimpse.state(), 'held');
    w.status.paused = false;
    w.advance(GLIMPSE.settleMs.dflt + GLIMPSE.pollMs);
    assert.equal(w.glimpse.state(), 'playing');
});

test('a cover that comes back during the settle restarts the 500 ms', () => {
    const w = makeWorld();
    window.missionBriefPending = true;
    w.glimpse.play(action());
    w.advance(1000);
    window.missionBriefPending = false;
    w.advance(400);
    window.missionBriefPending = true;
    w.advance(400);
    window.missionBriefPending = false;
    w.advance(400);
    assert.equal(w.glimpse.state(), 'held');
    w.advance(500);
    assert.equal(w.glimpse.state(), 'playing');
});

test('off screen it keeps waiting, then plays once the spot is in view', () => {
    const w = makeWorld();
    const view = w.scene.cameras.main.worldView;
    view.y = -200;               // the line is under the bottom of the view
    w.glimpse.play(action());
    w.advance(5000);
    assert.equal(w.glimpse.state(), 'held');
    assert.equal(w.made.length, 0);
    view.y = 12;
    w.advance(GLIMPSE.pollMs);
    assert.equal(w.glimpse.state(), 'playing');
});

test('behind the HUD strip counts as off screen', () => {
    const w = makeWorld();
    doc.byId['inventory-container'] = { getBoundingClientRect: () => ({ top: 500, height: 80 }) };   // world y 262
    w.glimpse.play(action());
    w.advance(1000);
    assert.equal(w.glimpse.state(), 'held');
    delete doc.byId['inventory-container'];
    w.advance(GLIMPSE.pollMs);
    assert.equal(w.glimpse.state(), 'playing');
});

test('it gives up after 15 s and leaves no timer behind', () => {
    const w = makeWorld();
    window.missionBriefPending = true;
    w.glimpse.play(action());
    w.advance(GLIMPSE.maxWaitMs);
    assert.equal(w.glimpse.state(), 'held');
    w.advance(GLIMPSE.pollMs);
    assert.equal(w.glimpse.state(), `held over ${GLIMPSE.maxWaitMs} ms`);
    window.missionBriefPending = false;
    w.advance(2000);
    assertNothingMade(w);
});

test('leaving the room during the wait ends it for good', () => {
    const w = makeWorld();
    window.missionBriefPending = true;
    w.glimpse.play(action());
    window.currentPlayerRoom = 'porch';
    w.advance(GLIMPSE.pollMs);
    assert.equal(w.glimpse.state(), 'left room');
    window.currentPlayerRoom = 'quay';
    window.missionBriefPending = false;
    w.advance(2000);
    assertNothingMade(w);
});

test('a scene that has gone ends a held glimpse', () => {
    const w = makeWorld();
    window.missionBriefPending = true;
    w.glimpse.play(action());
    w.status.active = false;
    w.advance(GLIMPSE.pollMs);
    assert.equal(w.glimpse.state(), 'scene gone');
    assertNothingMade(w);
});

for (const [name, leave, result] of [
    ['leaving the room', (w) => { window.currentPlayerRoom = 'porch'; w.frame(); }, 'left room'],
    ['the scene shutting down', (w) => w.emit('shutdown'), 'shutdown'],
]) {
    test(`${name} mid-sink destroys every object, listener and sound at once`, () => {
        const w = makeWorld();
        w.glimpse.play(action({ sound: 'gulp' }));
        for (let t = 0; t < 950; t += 50) w.frame(50);
        assert.equal(w.standing(), 2);
        leave(w);
        assert.equal(w.glimpse.state(), result);
        assert.equal(w.standing(), 0);
        assert.equal(w.sounds[0].stopped, true);
        assert.equal(w.listeners.update.length + w.listeners.shutdown.length, 0);
        assert.equal(w.glimpse.liveForTest(), null);
    });
}

test('settleMs 0 plays on the first poll after the cover closes, within 50 ms', () => {
    const w = makeWorld();
    window.missionBriefPending = true;
    w.glimpse.play(action({ settleMs: 0 }));
    w.advance(1000);
    assert.equal(w.glimpse.state(), 'held');
    window.missionBriefPending = false;
    w.advance(GLIMPSE.quickPollMs);
    assert.equal(w.glimpse.state(), 'playing');
});

test('the shape alone must be in view: 4 px under the water line is enough, the ring may be hidden', () => {
    const hudAt = (worldY) => ({ getBoundingClientRect: () => ({ top: (worldY - 12) * 2, height: 80 }) });
    const w = makeWorld();
    doc.byId['inventory-container'] = hudAt(275);
    w.glimpse.play(action());
    w.advance(1000);
    assert.equal(w.glimpse.state(), 'held');
    doc.byId['inventory-container'] = hudAt(276);
    w.advance(GLIMPSE.pollMs);
    assert.equal(w.glimpse.state(), 'playing');
});

test('toasts are asked to wait for its length, once, and only when it starts', () => {
    const w = makeWorld();
    window.missionBriefPending = true;
    w.glimpse.play(action());
    w.advance(1000);
    assert.deepEqual(w.expected, []);
    window.missionBriefPending = false;
    w.advance(GLIMPSE.settleMs.dflt + GLIMPSE.pollMs);
    w.frame(100);
    assert.deepEqual(w.expected, [glimpseTotalMs(250, 1050, true)]);
});

test('the scene shutting down ends a held glimpse at once, hook and timer gone', () => {
    const w = makeWorld();
    window.missionBriefPending = true;
    w.glimpse.play(action());
    w.emit('shutdown');
    assert.equal(w.glimpse.state(), 'shutdown');
    assert.equal(w.listeners.shutdown.length, 0);
    assertNothingMade(w);
});

// ---- bad values --------------------------------------------------------------------------------------------------

test('out-of-range and non-number values are clamped or defaulted, with one warning each', () => {
    const w = makeWorld();
    w.glimpse.play(action({ alpha: 9, showPx: 500, sinkMs: 10, fadeMs: -5, xFromPlayer: 'far', tint: 'black', xRange: [9, 2] }));
    const c = w.glimpse.liveForTest().cfg;
    assert.deepEqual(
        [c.alpha, c.showPx, c.sinkMs, c.fadeMs, c.xFromPlayer, c.tint, c.xRange],
        [1, 80, 300, 0, 5, GLIMPSE.tint, null]);
    const n = warned.length;
    assert.equal(n, 7, warned.join('\n'));
    w.glimpse.stop();
    w.glimpse.play(action({ alpha: 9 }));
    assert.equal(warned.length, n);
});

test('an unknown texture warns once and does nothing', () => {
    const w = makeWorld();
    assert.equal(w.glimpse.play(action({ texture: 'kraken' })), 'bad');
    assert.equal(w.glimpse.play(action({ texture: 'kraken' })), 'bad');
    assert.equal(warned.length, 1);
    assert.match(warned[0], /'kraken' is not loaded/);
    assertNothingMade(w);
});

test('a frame the texture lacks does nothing, though getFrame answers with another', () => {
    const w = makeWorld();
    assert.equal(w.glimpse.play(action({ frame: 'walk_up' })), 'bad');
    assert.equal(warned.length, 1);
    assertNothingMade(w);
});

test('a missing room, texture or edgeY is refused', () => {
    const w = makeWorld();
    for (const k of ['room', 'texture', 'edgeY']) assert.equal(w.glimpse.play(action({ [k]: undefined })), 'bad', k);
    assert.equal(w.glimpse.play(), 'bad');
    assertNothingMade(w);
});
