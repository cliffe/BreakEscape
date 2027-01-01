// Moving effects on a conversation's background picture (chat-background-fx.js), alone and inside
// PersonChatPortraits. Everything about particular pictures is read from the catalogue, so a new entry is
// checked without editing this file. The canvas, timers, listeners and clock are stubs.
// Run with: node test/js/chat-background-fx.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const assets = join(here, '../../public/break_escape/assets');
const dir = mkdtempSync(join(tmpdir(), 'chat-fx-'));
mkdirSync(join(dir, 'minigames/person-chat'), { recursive: true });
mkdirSync(join(dir, 'ui'), { recursive: true });
mkdirSync(join(dir, 'utils'), { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
copyFileSync(join(js, 'config.js'), join(dir, 'config.js'));
for (const f of ['person-chat-portraits.js', 'lip-sync.js', 'person-chat-camera.js', 'gesture-timeline.js', 'chat-background-fx.js', 'chat-background-fx-catalogue.js']) {
    copyFileSync(join(js, 'minigames/person-chat', f), join(dir, 'minigames/person-chat', f));
}
copyFileSync(join(js, 'utils/player-avatar.js'), join(dir, 'utils/player-avatar.js'));
writeFileSync(join(dir, 'ui/pretext-chrome.js'), 'export function influenceTintFilter() { return "none"; }\n');

// ---------------------------------------------------------------- stubs: listeners, timers, clock, canvas, Image
function target() {
    const on = new Map();
    return {
        on,
        addEventListener(type, fn) { if (!on.has(type)) on.set(type, new Set()); on.get(type).add(fn); },
        removeEventListener(type, fn) { on.get(type)?.delete(fn); },
        fire(type) { for (const fn of [...(on.get(type) || [])]) fn(); },
        count() { return [...on.values()].reduce((s, set) => s + set.size, 0); }
    };
}
const win = target();
const doc = target();
const timers = new Map();
let timerId = 0;
let clock = 5000;
let rafCalls = 0;
let reducedMotion = false;

function fakeCtx(log = []) {
    const ctx = { log, fillStyle: '', filter: 'none', globalAlpha: 1, imageSmoothingEnabled: true };
    for (const op of ['fillRect', 'clearRect', 'save', 'restore', 'translate', 'scale', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'clip', 'putImageData', 'fillText']) {
        ctx[op] = (...a) => { log.push({ op, a: op === 'putImageData' ? [] : a, style: ctx.fillStyle, alpha: ctx.globalAlpha }); };
    }
    ctx.drawImage = (img, ...a) => { log.push({ op: 'drawImage', img, a, alpha: ctx.globalAlpha }); };
    ctx.createImageData = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
    ctx.getImageData = (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(90) });
    return ctx;
}
function fakeCanvas(width = 0, height = 0) {
    const ctx = fakeCtx();
    return { width, height, ctx, getContext: () => ctx };
}

const images = [];
class FakeImage {
    constructor() { this.width = 400; this.height = 400; images.push(this); }
}

globalThis.window = globalThis;
globalThis.addEventListener = win.addEventListener;
globalThis.removeEventListener = win.removeEventListener;
globalThis.document = Object.assign(doc, { hidden: false, getElementById: () => null, querySelector: () => null, createElement: () => fakeCanvas() });
globalThis.matchMedia = () => ({ matches: reducedMotion });
globalThis.Image = FakeImage;
globalThis.setInterval = (fn, ms) => { timers.set(++timerId, { fn, ms }); return timerId; };
globalThis.clearInterval = (id) => { timers.delete(id); };
globalThis.requestAnimationFrame = () => ++rafCalls;
globalThis.cancelAnimationFrame = () => {};
performance.now = () => clock;
console.log = () => {}; console.warn = () => {}; console.error = () => {};

const load = (f) => import(pathToFileURL(join(dir, 'minigames/person-chat', f)));
const Portraits = (await load('person-chat-portraits.js')).default;
const fxm = await load('chat-background-fx.js');
const { CHAT_FX } = await load('chat-background-fx-catalogue.js');
const { createRegistry } = await import(pathToFileURL(join(js, 'systems/atmosphere/registry.js')));

const LISTED = Object.keys(CHAT_FX);
const UNLISTED = 'not_in_the_catalogue.png';
assert.ok(LISTED.length > 0 && !LISTED.includes(UNLISTED));

function reset() {
    timers.clear();
    win.on.clear();
    doc.on.clear();
    images.length = 0;
    clock = 5000;
    rafCalls = 0;
    reducedMotion = false;
    doc.hidden = false;
    delete globalThis.atmosphere;
}

function make({ cw = 1280, ch = 720 } = {}) {
    const p = new Portraits(
        { textures: { get: () => ({ key: 'k', get: () => ({ source: { image: { name: 'sheet' } }, cutX: 0, cutY: 0, cutWidth: 64, cutHeight: 64 }) }) } },
        { id: 'sam' }, { clientWidth: cw, clientHeight: ch }, null);
    p.canvas = fakeCanvas(cw, ch);
    p.ctx = p.canvas.getContext('2d');
    p.parallaxStartTime = 0;           // parallax finished
    return p;
}

/** Set a background and let it load; returns the picture. */
function show(p, path) {
    p.setBackground(path);
    const img = images.at(-1);
    img.onload();
    return img;
}

/** The main canvas's operations for one render(). */
function rendered(p) {
    p.ctx.log.length = 0;
    p.render();
    return p.ctx.log.slice();
}
const pictures = (log) => log.filter(e => e.op === 'drawImage');
const snapshot = (p) => JSON.stringify({
    main: rendered(p).map(e => [e.op, e.a, e.alpha, e.style]),
    layer: p._fx?.layer ? p._fx.layer.ctx.log.map(e => [e.op, e.a, e.alpha, e.style]) : null
});

const speakers = {
    'viseme sheet': (p) => { p.visemeSheet = { image: { name: 'viseme' }, frameSize: 128, columnFor: { rest: 0 } }; },
    'talk image': (p) => { p.useSpriteTalk = true; p.spriteTalkImage = { name: 'talk', width: 256, height: 256 }; },
    'sprite sheet': (p) => { p.spriteSheet = 'k'; p.frameIndex = 0; },
    'scene shot': (p) => { p._characterHidden = true; }
};

// ---------------------------------------------------------------- the catalogue

function pngSize(name) {
    const file = ['backgrounds', 'backgrounds/rooms', 'rooms'].map(d => join(assets, d, name)).find(existsSync);
    if (!file) return null;
    const head = readFileSync(file).subarray(0, 24);
    return [head.readUInt32BE(16), head.readUInt32BE(20)];
}

/** The parts of a raw `area` / `ground` value, each as its list of points. */
function rawParts(area) {
    if (area === 'all') return [[]];
    if (area.length === 4 && area.every(Number.isFinite)) { const [x, y, w, h] = area; return [[[x, y], [x + w, y + h]]]; }
    if (area.every(p => Array.isArray(p) && p.length === 2)) return [area];
    return area.flatMap(rawParts);
}

test('every catalogue picture exists, uses known kinds and keeps its areas inside the picture', () => {
    for (const [name, entry] of Object.entries(CHAT_FX)) {
        assert.equal(name, fxm.fxKeyFor(name), `${name}: key must be a lower-case file name`);
        const size = pngSize(name);
        assert.ok(size, `${name}: no such picture`);
        const [W, H] = size;
        for (const kind of Object.keys(entry)) assert.ok(fxm.KINDS[kind], `${name}: unknown kind ${kind}`);
        for (const { kind, spec } of fxm.entryEffects(entry)) {
            for (const key of ['area', 'ground']) {
                if (spec[key] === undefined) continue;
                const parts = rawParts(spec[key]);
                assert.equal(fxm.normaliseAreas(spec[key], W, H).length, parts.length, `${name} ${kind}.${key}: a part is dropped`);
                for (const [x, y] of parts.flat()) assert.ok(x >= 0 && x <= W && y >= 0 && y <= H, `${name} ${kind}.${key}: ${x},${y}`);
            }
            if (spec.at) assert.ok(spec.at[0] >= 0 && spec.at[0] <= W && spec.at[1] >= 0 && spec.at[1] <= H, `${name} ${kind}.at`);
        }
    }
});

test('every catalogue entry prepares all its effects and paints', () => {
    for (const name of LISTED) {
        reset();
        const fx = fxm.createChatBackgroundFx({ path: `assets/backgrounds/${name}`, image: new FakeImage() });
        fx.paint(1);
        assert.deepEqual(fx.effects.map(e => e.kind), fxm.entryEffects(CHAT_FX[name]).map(e => e.kind), name);
        fx.destroy();
    }
});

// ---------------------------------------------------------------- in the portrait renderer

test('the layer goes straight after the picture, on the same rectangle, under the portrait, on every path', () => {
    for (const name of LISTED) {
        for (const [label, speaker] of Object.entries(speakers)) {
            for (const [cw, ch] of [[1280, 720], [390, 844]]) {
                reset();
                const p = make({ cw, ch });
                speaker(p);
                const img = show(p, name);
                const draws = pictures(rendered(p));
                const at = draws.findIndex(d => d.img === img);
                const what = `${name} ${label} ${cw}x${ch}`;
                assert.equal(at, 0, `${what}: the picture is drawn first`);
                assert.equal(draws[1].img, p._fx.layer, `${what}: then the effects`);
                assert.deepEqual(draws[1].a, [0, 0, 400, 400, ...draws[0].a], `${what}: same crop and scale`);
                assert.equal(draws.length, label === 'scene shot' ? 2 : 3, what);
                p.destroy();
            }
        }
    }
});

test('an unlisted picture draws as before: one drawImage, no timer, no listeners', () => {
    reset();
    const p = make();
    p._characterHidden = true;
    const img = show(p, UNLISTED);
    const draws = pictures(rendered(p));
    assert.equal(p._fx, null);
    assert.equal(draws.length, 1);
    assert.equal(draws[0].img, img);
    assert.equal(draws[0].a.length, 4);
    assert.equal(timers.size, 0);
    assert.equal(win.count() + doc.count(), 0);
});

test('a background set before the first has loaded leaves no effect or timer from the first', () => {
    for (const second of [UNLISTED, 'none', ...LISTED]) {
        reset();
        const p = make();
        p.setBackground(LISTED[0]);
        const first = images.at(-1);
        p.setBackground(second);
        const next = second === 'none' ? null : images.at(-1);
        first.onload();                      // late, before the second
        assert.equal(p._fx, null, second);
        assert.equal(p.backgroundImage, null, second);
        assert.equal(timers.size, 0, second);
        next?.onload();
        first.onload();                      // late again, after the second
        assert.equal(p.backgroundImage, next, second);
        assert.equal(p._fx?.image ?? null, CHAT_FX[second] ? next : null, second);
        assert.ok(timers.size <= 1, second);
        p.destroy();
        assert.equal(timers.size, 0, second);
    }
});

test('closing the chat or changing the background removes the timer and every listener', () => {
    reset();
    const p = make();
    for (const name of LISTED) {
        show(p, name);
        assert.equal(timers.size, 1, name);
        assert.equal(win.count(), 2, name);
        assert.equal(doc.count(), 1, name);
    }
    for (const away of [UNLISTED, 'none']) {
        show(p, LISTED[0]);
        p.setBackground(away);
        assert.equal(timers.size + win.count() + doc.count(), 0, away);
    }
    show(p, LISTED[0]);
    p.destroy();
    assert.equal(timers.size + win.count() + doc.count(), 0, 'destroy');

    const late = make();
    late.setBackground(LISTED[0]);
    late.destroy();
    images.at(-1).onload();
    assert.equal(timers.size + win.count() + doc.count(), 0, 'closed before the picture loaded');
});

test('the timer stops while the tab is hidden', () => {
    reset();
    const p = make();
    show(p, LISTED[0]);
    doc.hidden = true;
    doc.fire('visibilitychange');
    assert.equal(timers.size, 0);
    doc.hidden = false;
    doc.fire('visibilitychange');
    assert.equal(timers.size, 1);
    p.destroy();
});

test('reduced motion: no timer, cheap kinds only, and the drawing stays the same', () => {
    for (const name of LISTED) {
        reset();
        reducedMotion = true;
        const p = make();
        p._characterHidden = true;
        show(p, name);
        const before = snapshot(p);
        clock += 12345;
        assert.equal(snapshot(p), before, name);
        assert.equal(timers.size, 0, name);
        const cheap = fxm.entryEffects(CHAT_FX[name]).filter(e => fxm.KINDS[e.kind].cheap).map(e => e.kind);
        assert.deepEqual((p._fx.effects || []).map(e => e.kind), cheap, name);
        assert.equal(pictures(rendered(p)).length, cheap.length ? 2 : 1, name);
        p.destroy();
    }
});

test('room effects Off, and Off chosen while a chat is open: picture only, no timer', () => {
    for (const name of LISTED) {
        reset();
        const p = make();
        p._characterHidden = true;
        show(p, name);
        globalThis.atmosphere = { effectiveLevel: () => 'off' };
        win.fire('be:atmosphere-changed');
        assert.equal(timers.size, 0, name);
        const before = snapshot(p);
        clock += 12345;
        assert.equal(snapshot(p), before, name);
        assert.equal(pictures(rendered(p)).length, 1, name);
        p.destroy();
    }
});

test('the per-effect switches in Settings turn a kind off (registry.switchedOff)', async () => {
    const registry = createRegistry();
    assert.equal(registry.switchedOff('rain'), false);
    registry.setOff(['rain']);
    assert.equal(registry.switchedOff('rain'), true);
    assert.equal(registry.switchedOff('lightning'), false);

    const switches = Object.values(fxm.KINDS).map(k => k.setting).filter(Boolean);
    const { ATMOSPHERE_KEYS } = await import(pathToFileURL(join(js, 'systems/atmosphere/keys.js')));
    for (const k of Object.values(fxm.KINDS)) {
        const room = ATMOSPHERE_KEYS.find(r => r.id === k.setting);
        if (k.setting === 'flicker') assert.equal(room, undefined);          // chat backgrounds only
        else assert.equal(k.label, room?.label, `${k.setting}: same name as the room effect's switch`);
    }
    for (const name of LISTED) {
        reset();
        globalThis.atmosphere = { effectiveLevel: () => 'full', switchedOff: (id) => switches.includes(id) };
        const p = make();
        show(p, name);
        rendered(p);
        const left = [];                   // every kind has a switch
        assert.deepEqual((p._fx.effects || []).map(e => e.kind), left, name);
        assert.equal(timers.size, left.length ? 1 : 0, name);
        p.destroy();
    }
});

test('a tick redraws without restarting lip sync, talk frames or anything else', () => {
    for (const [label, speaker] of Object.entries(speakers)) {
        reset();
        const p = make();
        speaker(p);
        const tts = { isPlaying: () => true, isSpeaking: () => true, currentText: 'Hello there', audio: { duration: 3, currentTime: 1 } };
        p.ttsManager = tts;
        show(p, LISTED[0]);
        rendered(p);
        const state = () => [p._visemeTimeline, p._visemeTimelineKey, p._lastRenderedTalkFrame, p.animationFrameId, p.parallaxStartTime, p.spriteTalkImage, p.visemeSheet];
        const before = state();
        const rafs = rafCalls, loads = images.length;
        const portrait = () => pictures(p.ctx.log).slice(2).map(d => [d.img, d.a]);
        const first = portrait();
        const [timer] = timers.values();
        assert.equal(timer.ms, 100);
        let redraws = 0;
        const render = p.render.bind(p);
        p.render = () => { redraws++; p.ctx.log.length = 0; render(); };
        for (let i = 0; i < 3; i++) {
            clock += 100;
            timer.fn();
        }
        assert.equal(redraws, 3, label);
        timer.fn();                                   // same stepped frame: nothing to redraw
        assert.equal(redraws, 3, label);
        state().forEach((v, i) => assert.equal(v, before[i], `${label}: state ${i}`));
        assert.equal(rafCalls, rafs, label);
        assert.equal(images.length, loads, label);
        // The talk sheet cycles on the wall clock, so only its rectangle is fixed
        const rects = (list) => list.map(([img, a]) => [img, a.slice(-4)]);
        assert.deepEqual(rects(portrait()), rects(first), label);
        p.destroy();
    }
});

// ---------------------------------------------------------------- flicker, reduced motion, setup, switches

test('flicker: at most one level a frame, no more than 2 changes a second, never off', () => {
    const levels = fxm.FLICKER_LEVELS;
    assert.ok(Math.min(...levels) > 0);
    for (const fast of [false, true]) {
        for (let seed = 1; seed <= 40; seed++) {
            const changes = [];                          // the frames at which the level changed
            let last = levels.indexOf(fxm.flickerLevel(0, seed * 7919, fast));
            for (let f = 1; f <= 3000; f++) {
                const now = levels.indexOf(fxm.flickerLevel(f, seed * 7919, fast));
                assert.ok(now >= 0, `seed ${seed} frame ${f}: a lit level`);
                assert.ok(Math.abs(now - last) <= 1, `seed ${seed} frame ${f}: ${last} to ${now}`);
                if (now !== last) changes.push(f);
                last = now;
            }
            assert.ok(changes.length > 0);
            // No window of one second (FX_FPS frames) holds more than two changes
            for (let i = 2; i < changes.length; i++) assert.ok(changes[i] - changes[i - 2] >= fxm.FX_FPS, `seed ${seed} fast ${fast} at ${changes[i]}`);
        }
    }
});

/** A controller on its own, counting redraws, picture reads and canvases made. */
function controller(name = LISTED[0], w = globalThis) {
    const count = { frames: 0, reads: 0, canvases: 0 };
    const fx = fxm.createChatBackgroundFx({
        path: name, image: new FakeImage(), win: w, onFrame: () => count.frames++,
        makeCanvas: (cw, ch) => {
            count.canvases++;
            const canvas = fakeCanvas(cw, ch);
            const read = canvas.ctx.getImageData;
            canvas.ctx.getImageData = (...a) => { count.reads++; return read(...a); };
            return canvas;
        }
    });
    return { fx, count };
}

test('reduced motion turned on during a chat stops the movement with no atmosphere event', () => {
    for (const name of LISTED) {
        for (const registry of [false, true]) {
            reset();
            // With the registry: a mission with no room atmosphere, which never watches the media query itself
            if (registry) globalThis.atmosphere = createRegistry({ deps: { getScenario: () => ({}), dispatcher: () => null, reducedMotion: () => reducedMotion } });
            const { fx } = controller(name);
            const [timer] = timers.values();
            reducedMotion = true;
            clock += 100;
            timer.fn();
            assert.equal(timers.size, 0, `${name} registry ${registry}`);
            assert.equal(fx.still, true);
            fx.destroy();
        }
    }
});

test('reduced motion turned off again starts the movement again (change event, or the old addListener)', () => {
    const before = globalThis.matchMedia;
    for (const modern of [true, false]) {
        reset();
        const query = target();
        Object.defineProperty(query, 'matches', { get: () => reducedMotion });
        if (!modern) {
            query.addListener = (fn) => query.addEventListener('change', fn);
            query.removeListener = (fn) => query.removeEventListener('change', fn);
            delete query.addEventListener; delete query.removeEventListener;
            const on = query.on;
            query.addListener = (fn) => { if (!on.has('change')) on.set('change', new Set()); on.get('change').add(fn); };
            query.removeListener = (fn) => on.get('change')?.delete(fn);
        }
        globalThis.matchMedia = () => query;
        try {
            const { fx } = controller(LISTED[0]);
            assert.equal(query.count(), 1, `modern ${modern}: listening`);
            // On: the next tick stops the timer
            reducedMotion = true;
            clock += 100;
            [...timers.values()][0].fn();
            assert.equal(timers.size, 0);
            assert.equal(fx.still, true);
            // Off: no timer is left to notice, so the media query's change event brings it back
            reducedMotion = false;
            query.fire('change');
            assert.equal(timers.size, 1, `modern ${modern}: timer back`);
            assert.equal(fx.still, false);
            fx.destroy();
            assert.equal(query.count(), 0, `modern ${modern}: listener removed`);
        } finally {
            globalThis.matchMedia = before;
        }
    }
});

test('office rain stays on the glass: the six panes from x170, never on the frame or the glazing bars', () => {
    // The glass as measured on the picture; the frame runs x164-169 and the bars between the panes
    const GLASS = [[170, 131, 18, 15], [191, 131, 17, 15], [170, 148, 18, 16], [191, 148, 17, 16], [170, 166, 18, 31], [190, 166, 17, 31]];
    // The drawing is clipped to the panes (checked below), so a bead's shadow one row under a pane is cut off;
    // everything else must touch the glass
    const onGlass = (x, y, w, h) => GLASS.some(([gx, gy, gw, gh]) => x < gx + gw && x + w > gx && y < gy + gh + 1 && y + h > gy);
    const glassCorners = new Set(GLASS.flatMap(([x, y, w, h]) => [`${x},${y}`, `${x + w},${y}`, `${x + w},${y + h}`, `${x},${y + h}`]));
    for (const name of LISTED.filter(n => n.startsWith('eh_lodge_office'))) {
        reset();
        assert.deepEqual(Object.keys(CHAT_FX[name]), ['windowRain'], name);
        const { fx } = controller(name);
        let drops = 0;
        for (let f = 0; f < 400; f += 3) {
            const log = fx.paint(f).ctx.log;
            for (const e of log.splice(0)) {
                if (e.op === 'moveTo' || e.op === 'lineTo') assert.ok(glassCorners.has(`${e.a[0]},${e.a[1]}`), `${name}: clip corner ${e.a} not on the glass`);
                if (e.op !== 'fillRect') continue;
                drops++;
                const [x, y, w, h] = e.a;
                if (w <= 0 || h <= 0) continue;                 // draws nothing
                assert.ok(onGlass(x, y, w, h), `${name} frame ${f}: ${x},${y} ${w}x${h} off the glass`);
            }
        }
        assert.ok(drops > 100, `${name}: rain drawn (${drops})`);
        fx.destroy();
    }
});

test('screens: one area per monitor, and every band and line stays on one monitor\'s glass', () => {
    const screens = LISTED.filter(n => CHAT_FX[n].screen);
    assert.ok(screens.length >= 8, 'screen pictures listed');
    for (const name of screens) {
        const [W, H] = pngSize(name);
        const specs = fxm.entryEffects(CHAT_FX[name]).filter(e => e.kind === 'screen');
        const all = specs.map(e => fxm.normaliseAreas(e.spec.area, W, H));
        // Each monitor is its own area, with at least a pixel of frame between two: areas that touch or overlap
        // are one area drawn across a frame or a gap
        const flat = all.flat();
        for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) {
            const a = flat[i], b = flat[j];
            const apart = a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y;
            assert.ok(apart, `${name}: screen areas ${i} and ${j} touch (${a.x},${a.y} ${a.w}x${a.h} / ${b.x},${b.y} ${b.w}x${b.h})`);
        }
        reset();
        const { fx } = controller(name);
        let rows = 0;
        for (let f = 0; f < 300; f += 1) {
            const log = fx.paint(f).ctx.log;
            let clipPts = 0, inClip = 0;
            for (const e of log.splice(0)) {
                if (e.op === 'beginPath') { clipPts = 0; inClip = 0; }
                if (e.op === 'moveTo') clipPts++;
                if (e.op === 'clip') inClip = clipPts;
                if (e.op === 'restore') inClip = 0;
                if (e.op !== 'drawImage' || e.a.length !== 8 || e.a[7] !== 1) continue;
                const [, , , , dx, dy, dw] = e.a;
                const own = flat.find(a => dx >= a.x && dx + dw <= a.x + a.w && dy >= a.y && dy < a.y + a.h);
                assert.ok(own, `${name} frame ${f}: a row at ${dx},${dy} ${dw} wide is not inside one screen`);
                if (dw > 7) assert.equal(inClip, 1, `${name} frame ${f}: a band clipped to ${inClip} areas, not its own monitor`);
                rows++;
            }
        }
        assert.ok(rows > 100, `${name}: bands and lines drawn (${rows})`);
        fx.destroy();
    }
});

test('every effect shows in some part of the picture a chat leaves clear', async () => {
    // The clear part of the picture beside the speaker (the caption excluded) in the layouts the live proof
    // measured: desktop 1280x680 at 5x, upright phone 390x576 with a fixed 384 portrait, sideways phone 844x390
    // with the 60% caption column. Parallax settled (+10 NPC view, -10 player view).
    const cam = await load('person-chat-camera.js');
    const LAYOUTS = [
        { cw: 1280, ch: 680, view: cam.FIRST_NPC_VIEW, flipped: true, captionTop: 520 },
        { cw: 1280, ch: 680, view: cam.PLAYER_VIEW, flipped: false, captionTop: 520 },
        { cw: 390, ch: 576, fixed: 384, view: cam.FIRST_NPC_VIEW, flipped: true },
        { cw: 390, ch: 576, fixed: 384, view: cam.PLAYER_VIEW, flipped: false },
        { cw: 844, ch: 390, view: cam.FIRST_NPC_VIEW, flipped: true, captionRight: 506 },
        { cw: 844, ch: 390, view: cam.PLAYER_VIEW, flipped: false, captionRight: 506 },
    ];
    const windows = (W, H) => LAYOUTS.map((L) => {
        const fit = L.fixed ? L.fixed / 128 : cam.containFit(L.cw, L.ch, 128, 128);
        const bg = cam.backgroundRect(L.view, fit, W, H, L.cw, L.ch, false, L.fixed || 0);
        bg.x += L.flipped ? 10 : -10;
        const px = (cx) => (cx - bg.x) / (bg.w / W), py = (cy) => (cy - bg.y) / (bg.h / H);
        return [px(L.captionRight || 0), py(0), px(L.cw), py(L.captionTop || L.ch)];
    });
    for (const [name, entry] of Object.entries(CHAT_FX)) {
        const [W, H] = pngSize(name);
        const wins = windows(W, H);
        for (const { kind, spec } of fxm.entryEffects(entry)) {
            let best = 0;
            for (const [x0, y0, x1, y1] of wins) {
                let n = 0;
                for (const a of fxm.normaliseAreas(spec.area ?? 'all', W, H)) {
                    for (let y = Math.max(a.y, Math.ceil(y0)); y < Math.min(a.y + a.h, y1); y++) {
                        for (let x = Math.max(a.x, Math.ceil(x0)); x < Math.min(a.x + a.w, x1); x++) if (fxm.pointInPoly(x + 0.5, y + 0.5, a.pts)) n++;
                    }
                }
                best = Math.max(best, n);
            }
            assert.ok(best >= 30, `${name} ${kind}: ${best} px in the best clear window`);
        }
    }
});

test('setup happens as the picture loads; only a change to what draws redraws, and nothing is prepared twice', () => {
    for (const name of LISTED) {
        reset();
        let off = [];
        globalThis.atmosphere = { effectiveLevel: () => 'full', switchedOff: (id) => off.includes(id) };
        const { fx, count } = controller(name);
        const all = fx.effects.slice();
        assert.equal(all.length, fxm.entryEffects(CHAT_FX[name]).length, `${name}: prepared before any draw`);
        assert.equal(count.reads, 1, name);
        const made = count.canvases, frames = count.frames;
        fx.paint(1);
        assert.equal(count.reads, 1, name);
        const painted = count.canvases;
        assert.equal(painted, made, `${name}: the first paint makes nothing`);

        win.fire('be:display-settings-changed');              // HUD size, say
        assert.equal(count.frames, frames, name);
        assert.equal(fx.layerFrame, 1, name);

        const kind = all[0].kind;
        off = [fxm.KINDS[kind].setting];
        win.fire('be:display-settings-changed');
        assert.equal(count.frames, frames + 1, name);
        assert.deepEqual(fx.effects, all.filter(e => e.kind !== kind), name);
        off = [];
        win.fire('be:atmosphere-changed');
        all.forEach((e, i) => assert.equal(fx.effects[i], e, `${name}: ${e.kind} kept, not rebuilt`));
        assert.deepEqual([count.canvases, count.reads], [made, 1], name);
        fx.destroy();
    }
});

test('the brightest pixels are picked as a full sort would pick them', () => {
    const items = Array.from({ length: 5000 }, (_, i) => Math.floor(fxm.hash3(9, i) * 256));
    for (const n of [1, 7, 500, 4999, 6000]) {
        const got = fxm.brightest(items, n, v => v);
        assert.deepEqual(got.sort((a, b) => b - a), items.slice().sort((a, b) => b - a).slice(0, n), String(n));
    }
});

test('Settings gets a switch for each effect a met conversation background uses, flicker included', async () => {
    const fresh = await import(pathToFileURL(join(dir, 'minigames/person-chat/chat-background-fx.js')).href + '?fresh');
    const catalogue = { 'a.png': { flicker: {}, rain: {} }, 'b.png': { lightning: {} } };
    const ids = (sc) => fresh.chatSwitches(sc, catalogue).map(r => r.id);
    assert.deepEqual(ids(null), []);
    assert.deepEqual(ids({ rooms: { hall: { chatBackground: [{ image: 'assets/backgrounds/rooms/a.png' }] } } }), ['flicker', 'rain']);
    assert.deepEqual(ids({ rooms: {} }), []);
    // One shown this session (ink set it, say) is listed whatever the scenario names
    const fx = fresh.createChatBackgroundFx({ path: LISTED[0], image: new FakeImage() });
    fx.destroy();
    const shownKinds = new Set(fxm.entryEffects(CHAT_FX[LISTED[0]]).map(e => fxm.KINDS[e.kind].setting));
    assert.deepEqual(new Set(fresh.chatSwitches(null).map(r => r.id)), shownKinds);
    assert.equal(typeof globalThis.chatBackgroundFx.switches, 'function');
});
