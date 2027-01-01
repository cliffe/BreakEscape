// Mission stills over the eldritch credits sea (music/credits-stills.js, scenario "creditsStills").
// Run with: node test/js/credits-stills.test.mjs
import test, { after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const url = (p) => pathToFileURL(join(js, p)).href;
const S = await import(url('music/credits-stills.js'));

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const win = dom.window;
Object.assign(globalThis, { window: win, document: win.document });
win.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, {
    set: () => true,
    get: (_, p) => (...a) => (p === 'createImageData' ? { data: new Uint8ClampedArray(a[0] * a[1] * 4) }
        : { addColorStop() {}, width: 0, data: [] }),
});
for (const g of [globalThis, win]) { g.requestAnimationFrame = () => 1; g.cancelAnimationFrame = () => {}; }
const size = (w, h) => {
    Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
};
let reduced = false;
win.matchMedia = (q) => ({ matches: reduced && q.includes('reduced-motion'), addEventListener() {} });

const listeners = new Map();
{
    const add = win.addEventListener.bind(win), remove = win.removeEventListener.bind(win);
    win.addEventListener = (t, f, o) => { (listeners.get(t) || listeners.set(t, new Set()).get(t)).add(f); add(t, f, o); };
    win.removeEventListener = (t, f, o) => { listeners.get(t)?.delete(f); remove(t, f, o); };
}
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
// jsdom's own timers are not mocked: the view calls win.setInterval
win.setInterval = (f, ms) => setInterval(f, ms);
win.clearInterval = (id) => clearInterval(id);
after(() => { mock.timers.reset(); win.close(); });
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

globalThis.__stillLoads = 0;
const src = readFileSync(join(js, 'music/bond-visualiser.js'), 'utf8')
    .replace("import MusicController from './music-controller.js';",
        "const MusicController = { isLeader: true, requestLeadership() {}, getState: () => ({ playing: false, isLeader: true }), skip() {}, pause() {}, resume() {}, stopAfterCurrentTrack() {} };")
    .replace(/import \{ silenceBackgroundForEnding, AUDIO_HOLD_TEXT \} from '\.\/ending-audio\.js';/, "const silenceBackgroundForEnding = () => {}; const AUDIO_HOLD_TEXT = 'HOLD';")
    .replace("'../utils/display-dashes.js'", `'${url('utils/display-dashes.js')}'`)
    .replace("'./credits-theme.js'", `'${url('music/credits-theme.js')}'`)
    .replace("'./closing-sequence.js'", `'${url('music/closing-sequence.js')}'`)
    .replace("import { returnToMissions } from '../ui/success-screen.js';", "const returnToMissions = () => {};")
    .replace("import { cctvFeeds } from './cctv-feeds.js';", "const cctvFeeds = () => [];")
    .replace("import { ASSETS_PATH } from '../config.js';", "const ASSETS_PATH = '/assets';")
    .replace("import('./eldritch-sea-view.js')", `import('${url('music/eldritch-sea-view.js')}')`)
    .replace("import('./credits-stills.js')", `(globalThis.__stillLoads++, import('${url('music/credits-stills.js')}'))`);
assert.ok(src.includes('__stillLoads++'), 'the stills import was found');
const { BondVisualiser } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };
const credits = Array.from({ length: 6 }, (_, i) => ({ text: `CREDIT LINE ${i + 1}`, style: 'entry' }));
const layer = () => document.querySelector('.bv-stills');
const imgs = () => [...document.querySelectorAll('img.bv-still')];
const up = () => imgs().filter((i) => i.style.opacity === '1').length;
const load = () => imgs().forEach((i) => i.onload());
const tick = (ms) => { for (let t = 0; t < ms; t += 50) mock.timers.tick(50); };
const open = async (stills, theme = 'eldritch') => {
    window.gameScenario = { creditsTheme: theme, ...(stills ? { creditsStills: stills } : {}) };
    BondVisualiser.open({ credits });
    await settle();
};
// open() never closes a disableClose screen here, so each test just closes
const close = () => BondVisualiser.close();

const two = ['credits/a.png', 'credits/b.png'];

test('no list, or another theme: no module, no nodes', async () => {
    for (const [stills, theme] of [[null, 'eldritch'], [[], 'eldritch'], [two, 'safetynet']]) {
        await open(stills, theme);
        assert.equal(layer(), null);
        assert.equal(document.querySelectorAll('img.bv-still').length, 0);
        close();
    }
    assert.equal(globalThis.__stillLoads, 0);
});

/** Run the whole roll, sampling how many stills are up each 250 ms. */
function roll(limit = 200000) {
    const changes = [];
    let last = up();
    for (let t = 250; t <= limit; t += 250) {
        tick(250);
        if (up() !== last) { last = up(); changes.push(t); }
    }
    return changes;
}

test('timing: sea first, the first still after the first item, the rest evenly, the last stays', async () => {
    size(1280, 720);
    await open(two);
    load();
    assert.equal(up(), 0);
    const at = roll();
    assert.equal(at.length, 2);
    assert.equal(up(), 2);
    // six entries of 3450 ms: the first after one, the second half way through what is left
    assert.ok(Math.abs(at[0] - 3450) <= 500 && Math.abs(at[1] - 12075) <= 500, `${at}`);
    assert.match(imgs()[0].style.transition, /opacity 1500ms/);
    assert.equal(imgs()[0].getAttribute('src'), '/assets/credits/a.png');
    close();
});

test('PAUSE holds the stills; skip and REPLAY follow the roll', async () => {
    await open(two);
    load();
    tick(1000);
    document.getElementById('bv-pause-btn').click();
    tick(100000);
    assert.equal(up(), 0);
    document.getElementById('bv-pause-btn').click();
    tick(100000);
    assert.equal(up(), 2);
    document.getElementById('bv-replay-btn').click();
    await settle();
    load();
    assert.equal(document.querySelectorAll('.bv-stills').length, 1);
    assert.equal(up(), 0, 'a replay starts on the sea again');
    tick(3000);
    document.getElementById('bv-skip-btn').click();
    assert.equal(up(), 2, 'skipped to the end: the last still');
    close();
});

test('reduced motion cuts', async () => {
    reduced = true;
    await open(two);
    load();
    assert.deepEqual(imgs().map((i) => i.style.transition), ['none', 'none']);
    close();
    reduced = false;
});

test('a picture that fails is left out and the rest share the time', async () => {
    await open(two);
    imgs()[0].onerror();
    load();
    assert.equal(imgs().length, 1);
    assert.equal(up(), 0);
    assert.equal(roll().length, 1);
    assert.equal(up(), 1);
    close();
});

test('unsafe names are never requested', async () => {
    const bad = ['../x.png', 'a/../x.png', '/x.png', 'http://e.example/x.png', '//e.example/x.png',
        'data:image/png;base64,AA', '"><img src=x>.png', 'x.png?y', 'x.jpg', '.hidden.png', 'a\\b.png', '..\\x.png', '%2e%2e/x.png', '%2E%2E%2Fx.png', 7, null];
    for (const name of bad) assert.equal(S.safeStillName(name), false, String(name));
    assert.ok(S.safeStillName('credits/lodge-1_a.v2.png'));
    await open(bad);
    assert.equal(layer(), null);
    close();
    await open([...bad, ...two]);
    assert.equal(imgs().length, 2);
    close();
});

test('close and reopen leave no node, listener or late layer behind', async () => {
    const count = () => ['resize', 'orientationchange'].map((t) => listeners.get(t)?.size || 0);
    await open(null);
    close();
    const before = count();
    for (let i = 0; i < 3; i++) {
        await open(two);
        assert.equal(document.querySelectorAll('.bv-stills').length, 1);
        close();
        assert.equal(layer(), null);
        assert.deepEqual(count(), before);
    }
    window.gameScenario = { creditsTheme: 'eldritch', creditsStills: two };
    BondVisualiser.open({ credits });
    close();
    await settle();
    assert.equal(layer(), null);
});

test('scale: whole numbers, centred, cropped evenly on a small screen, following a resize', async () => {
    assert.deepEqual(S.stillRect(1280, 720), { scale: 2, width: 960, height: 540, left: 160, top: 90 });
    assert.deepEqual(S.stillRect(844, 390), { scale: 1, width: 480, height: 270, left: 182, top: 60 });
    assert.deepEqual(S.stillRect(390, 844), { scale: 1, width: 480, height: 270, left: -45, top: 287 });
    assert.deepEqual(S.stillRect(390, 844, 2), { scale: 2, width: 480, height: 270, left: -45, top: 287 });
    size(844, 390);
    await open(two);
    assert.equal(imgs()[0].style.left, '182px');
    size(390, 844);
    win.dispatchEvent(new win.Event('orientationchange'));
    assert.equal(imgs()[0].style.left, '-45px');
    close();
});

// 22 entries of 3000 ms + 450 ms gap: a 75.9 s roll
const long = Array.from({ length: 22 }, (_, i) => ({ text: `LINE ${i + 1}`, style: 'entry' }));
const stillNames = (n) => Array.from({ length: n }, (_, i) => `credits/${i}.png`);
const openWith = async (lines, stills) => {
    window.gameScenario = { creditsTheme: 'eldritch', creditsStills: stills };
    BondVisualiser.open({ credits: lines });
    await settle();
    load();
};

test('a 75 s roll with 1, 3 and 6 stills: the first within 8 s, the rest even', async () => {
    for (const n of [1, 3, 6]) {
        await openWith(long.map((l) => ({ ...l })), stillNames(n));
        const at = roll(90000);
        assert.equal(at.length, n, `${n}: ${at}`);
        assert.ok(at[0] >= 3450 && at[0] <= 3750, `${n}: first at ${at[0]}`);
        const step = (75900 - 3450) / n;
        at.forEach((t, i) => assert.ok(Math.abs(t - (3450 + i * step)) <= 500, `${n}: ${at}`));
        close();
    }
});

test('a long first item: the first still at 8 s', async () => {
    const card = { lines: Array.from({ length: 5 }, () => 'one two three four five six seven eight nine ten') };
    await openWith([card, ...long.map((l) => ({ ...l }))], two);
    const at = roll(20000);
    assert.ok(at[0] >= 8000 && at[0] <= 8250, `${at}`);
    close();
    assert.equal(S.stillsShown(7999, 75000, 3, 30000), 0);
    assert.equal(S.stillsShown(8000, 75000, 3, 30000), 1);
});

test('a line omitted mid-roll leaves the total', async () => {
    const lines = long.slice(0, 6).map((l) => ({ ...l }));
    await openWith(lines, two);
    tick(1000);
    for (const l of lines.slice(3)) l.omit = true;
    const at = roll(20000);   // three lines left: second still at 3450 + (10350 - 3450) / 2
    assert.ok(Math.abs(1000 + at[1] - 6900) <= 500, `${at}`);
    close();
});

test('a failure that arrives late never takes down a still that is up', async () => {
    await openWith(long.map((l) => ({ ...l })), stillNames(3));
    imgs()[2].onload = null;
    tick(30000);
    assert.equal(up(), 2);
    imgs()[2].onerror();   // two left: the second would not be due until 39 675 ms
    assert.equal(up(), 2);
    close();
});

test('closing drops the src of every still', async () => {
    await open(two);
    const held = imgs();
    close();
    assert.deepEqual(held.map((i) => [i.getAttribute('src'), i.onload, i.onerror]), [[null, null, null], [null, null, null]]);
});

const ratio = (dpr) => Object.defineProperty(win, 'devicePixelRatio', { value: dpr, configurable: true });
const whole = (v) => Math.abs(v - Math.round(v)) < 1e-6;

test('scale: whole device pixels at each pixel ratio, and placed again when it changes', async () => {
    for (const [W, H] of [[1280, 720], [390, 844], [844, 390], [1536, 864]]) {
        for (const dpr of [1, 1.25, 1.5, 2, 2.625, 3]) {
            const r = S.stillRect(W, H, dpr, { top: 80, bottom: 72 });
            assert.ok(Number.isInteger(r.scale) && r.scale >= 1);
            assert.ok(whole(r.width * dpr - 480 * r.scale) && whole(r.height * dpr - 270 * r.scale));
            assert.ok(whole(r.left * dpr) && whole(r.top * dpr), `${W}x${H}@${dpr}: ${r.left},${r.top}`);
            const fits = Math.floor(Math.min(Math.round(W * dpr) / 480, Math.round(H * dpr) / 270));
            const covers = Math.ceil(Math.round(W * dpr) / 480);
            assert.equal(r.scale, Math.max(1, H > W ? covers : fits));
        }
    }
    assert.deepEqual([1, 1.25, 1.5, 2, 2.625, 3].map((d) => S.stillRect(1280, 720, d).scale), [2, 3, 4, 5, 7, 8]);
    size(1280, 720);
    ratio(1);
    await open(two);
    assert.equal(imgs()[0].style.width, '960px');
    ratio(1.25);
    tick(250);   // no resize event
    assert.equal(imgs()[0].style.width, '1152px');
    close();
    ratio(1);
});

/** Share of the still under a plate `w` x `h` CSS px, placed as the stylesheet places the label. */
function covered(still, W, bandTop, w, h) {
    const css = readFileSync(join(js, '../css/bond-visualiser.css'), 'utf8');
    const rule = css.match(/\n#bv-credits-overlay\.bv-eldritch #bv-cr-label\.bv-cr-label \{[^}]*\}/)[0];
    const [, maxW, margin] = rule.match(/min\((\d+)px, calc\(100% - (\d+)px\)\)/);
    const width = Math.min(w, Number(maxW), W - Number(margin));
    const top = bandTop + Number(rule.match(/margin-top: (\d+)px/)[1]);
    const over = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
    return over((W - width) / 2, (W + width) / 2, still.left, still.left + still.width)
        * over(top, top + h, still.top, still.top + still.height) / (still.width * still.height);
}

test('the still sits on the bottom of the credits band, mostly clear of the plates', async () => {
    // Header bottom and controls top are what _fitCreditsBand measures (8 px is added to each)
    const proto = win.HTMLElement.prototype, rect = proto.getBoundingClientRect;
    let header = 0, controls = 0;
    proto.getBoundingClientRect = function () {
        if (this.classList.contains('bv-header')) return { top: 0, bottom: header, height: header };
        if (this.classList.contains('bv-controls')) return { top: controls, bottom: win.innerHeight, height: win.innerHeight - controls };
        return rect.call(this);
    };
    try {
        // window, header bottom, controls top, one-line plate, five-line card, most covered by each
        for (const [W, H, hd, ct, line, card, maxLine, maxCard] of [
            [1280, 720, 72, 656, [450, 49], [760, 240], 0.03, 0.34],
            [390, 844, 72, 724, [350, 80], [350, 240], 0, 0],
        ]) {
            size(W, H);
            header = hd;
            controls = ct;
            await open(two);
            tick(250);
            const s = imgs()[0].style;
            const still = { left: parseFloat(s.left), top: parseFloat(s.top), width: parseFloat(s.width), height: parseFloat(s.height) };
            assert.equal(still.top + still.height, ct - 8, `${W}x${H}: on the band's bottom`);
            const centred = S.stillRect(W, H);
            for (const [plate, max] of [[line, maxLine], [card, maxCard]]) {
                const share = covered(still, W, hd + 8, ...plate);
                assert.ok(share <= max, `${W}x${H} ${plate}: ${share}`);
                assert.ok(share <= covered(centred, W, hd + 8, ...plate));
            }
            close();
        }
    } finally {
        proto.getBoundingClientRect = rect;
    }
});

// window, ratio -> scale, picture width, height and left in CSS px
const SIZES = [
    [390, 844, 1, 1, 480, 270, -45],
    [390, 844, 2, 2, 480, 270, -45],
    [390, 844, 2.625, 3, 1440 / 2.625, 810 / 2.625, -208 / 2.625],
    [390, 844, 3, 3, 480, 270, -45],
    [360, 740, 3, 3, 480, 270, -60],
    [844, 390, 1, 1, 480, 270, 182],
    [1280, 720, 1, 2, 960, 540, 160],
    [1280, 720, 1.25, 3, 1152, 648, 64],
    [1280, 720, 2, 5, 1200, 675, 40],
];

test('each size: scale, edge to edge when upright, clear of the buttons with and without a card', () => {
    const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} != ${b}`);
    for (const [W, H, dpr, scale, w, h, left] of SIZES) {
        const at = `${W}x${H}@${dpr}`;
        const band = { top: 80, bottom: 72 };
        for (const card of [0, 443, H - 100]) {
            const r = S.stillRect(W, H, dpr, { ...band, card });
            assert.equal(r.scale, scale, at);
            near(r.width, w, at); near(r.height, h, at); near(r.left, left, at);
            assert.ok(whole(r.top * dpr) && whole(r.left * dpr), at);
            if (H <= W) {   // landscape: the card changes nothing
                assert.deepEqual(r, S.stillRect(W, H, dpr, band), at);
                continue;
            }
            assert.ok(r.left <= 0 && r.left + r.width >= W - 1 / dpr, `${at}: edge to edge`);
            assert.ok(Math.abs(-r.left - (r.left + r.width - W)) <= 1 / dpr + 1e-6, `${at}: cropped evenly`);
            assert.ok(r.top + r.height <= H - band.bottom + 1e-6, `${at}: never under the buttons`);
            const onBottom = H - band.bottom - r.height;
            const want = card ? Math.min((card + onBottom) / 2, onBottom) : onBottom;
            assert.ok(Math.abs(r.top - want) <= 1 / dpr + 1e-6, `${at} card ${card}: ${r.top} != ${want}`);
        }
    }
});

test('upright: centred under the closing card while it is up', async () => {
    const proto = win.HTMLElement.prototype, rect = proto.getBoundingClientRect;
    proto.getBoundingClientRect = function () {
        if (this.classList.contains('bv-header')) return { top: 0, bottom: 72, height: 72 };
        if (this.classList.contains('bv-controls')) return { top: 724, bottom: 844, height: 120 };
        if (this.id === 'bv-cr-label') return { top: 80, bottom: 300, height: 220 };
        return rect.call(this);
    };
    try {
        size(390, 844);
        const card = { lines: ['one two three', 'four five six'] };
        await openWith([...long.slice(0, 3).map((l) => ({ ...l })), card], two);
        tick(5000);
        assert.equal(imgs()[0].style.top, '446px', 'no card: on the band bottom');
        tick(60000);
        assert.ok(document.querySelector('#bv-cr-label .bv-cr-card-line'));
        assert.equal(imgs()[0].style.top, '373px', 'half way between 300 and 716');
        close();
    } finally {
        proto.getBoundingClientRect = rect;
    }
});

const dim = () => document.querySelector('.bv-stills-dim');

test('the sea is dimmed only while a still is up, with the still\'s fade', async () => {
    size(1280, 720);
    await open(two);
    load();
    assert.equal(dim().style.opacity, '0');
    assert.equal(dim(), layer().firstElementChild, 'under the stills');
    tick(5000);
    assert.equal(up(), 1);
    assert.ok(S.DIM_OPACITY >= 0.85 && S.DIM_OPACITY <= 0.9);
    assert.equal(dim().style.opacity, String(S.DIM_OPACITY));
    assert.equal(dim().style.transition, imgs()[0].style.transition);
    document.getElementById('bv-skip-btn').click();
    document.getElementById('bv-replay-btn').click();
    await settle();
    load();
    assert.equal(dim().style.opacity, '0', 'a replay starts on the bare sea');
    tick(100000);
    imgs().forEach((i) => i.onerror());
    assert.equal(dim().style.opacity, '0', 'no picture left');
    close();
    assert.equal(dim(), null);
});

test('reduced motion: the dimming cuts', async () => {
    reduced = true;
    await open(two);
    load();
    assert.equal(dim().style.transition, 'none');
    tick(5000);
    assert.equal(dim().style.opacity, String(S.DIM_OPACITY));
    close();
    reduced = false;
});
