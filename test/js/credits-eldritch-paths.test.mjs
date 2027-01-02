// Which picture the credits screen draws. Under the eldritch theme the sea view runs and the
// visualiser (draw loop, matrix rain, log filler) does not; other themes never load the sea
// module; close, reopen and a theme change leave no sea canvas, listener or animation frame behind.
// Run with: node test/js/credits-eldritch-paths.test.mjs
import test, { after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const moduleSrc = process.env.BV_SRC || join(js, 'music/bond-visualiser.js');
const url = (p) => pathToFileURL(join(js, p)).href;

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const win = dom.window;
Object.assign(globalThis, { window: win, document: win.document });

// Draw calls, counted by the canvas they went to
const calls = new Map();
win.HTMLCanvasElement.prototype.getContext = function () {
    const name = this.id || this.className || 'other';
    const gradient = { addColorStop() {} };
    return new Proxy({}, {
        set: () => true,
        get: (_, prop) => (...a) => {
            if (prop === 'createImageData') return { data: new Uint8ClampedArray(a[0] * a[1] * 4) };
            calls.set(name, (calls.get(name) || 0) + 1);
            return /Gradient$/.test(String(prop)) ? gradient : { width: 0, data: [] };
        },
    });
};
const drawn = (name) => calls.get(name) || 0;

// A hand-driven animation frame queue
const frames = new Map();
let nextId = 1;
const raf = (f) => { frames.set(nextId, f); return nextId++; };
const caf = (id) => { frames.delete(id); };
for (const g of [globalThis, win]) { g.requestAnimationFrame = raf; g.cancelAnimationFrame = caf; }
let now = 1e6;
globalThis.performance.now = () => now;
const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
        now += 16;
        const f = [...frames.values()];
        frames.clear();
        f.forEach(cb => cb(now));
    }
};

// The listeners the visualiser and the sea add to the window and the document
const listeners = new Map();
for (const [name, target] of [['win', win], ['doc', win.document]]) {
    const add = target.addEventListener.bind(target), remove = target.removeEventListener.bind(target);
    target.addEventListener = (type, fn, o) => { (listeners.get(`${name}:${type}`) || listeners.set(`${name}:${type}`, new Set()).get(`${name}:${type}`)).add(fn); add(type, fn, o); };
    target.removeEventListener = (type, fn, o) => { listeners.get(`${name}:${type}`)?.delete(fn); remove(type, fn, o); };
}
const listening = (key) => listeners.get(key)?.size || 0;

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
after(() => { mock.timers.reset(); win.close(); });
const warnings = [];
for (const k of ['log', 'info', 'debug']) console[k] = () => {};
console.warn = (...a) => { warnings.push(a.map(String).join(' ')); };

globalThis.__seaLoads = 0;
const src = readFileSync(moduleSrc, 'utf8')
    .replace("import MusicController from './music-controller.js';",
        "const MusicController = { isLeader: true, requestLeadership() {}, getState: () => ({ playing: false, isLeader: true }), skip() {}, pause() {}, resume() {}, stopAfterCurrentTrack() {} };")
    .replace(/import \{ silenceBackgroundForEnding, AUDIO_HOLD_TEXT \} from '\.\/ending-audio\.js';/, "const silenceBackgroundForEnding = () => {}; const AUDIO_HOLD_TEXT = 'HOLD';")
    .replace("'../utils/display-dashes.js'", `'${url('utils/display-dashes.js')}'`)
    .replace("'./credits-theme.js'", `'${url('music/credits-theme.js')}'`)
    .replace("'./closing-sequence.js'", `'${url('music/closing-sequence.js')}'`)
    .replace("import { returnToMissions } from '../ui/success-screen.js';", "const returnToMissions = () => { globalThis.__exits = (globalThis.__exits || 0) + 1; };")
    .replace("import { cctvFeeds } from './cctv-feeds.js';", "const cctvFeeds = () => [];")
    .replace("import { ASSETS_PATH } from '../config.js';", "const ASSETS_PATH = '';")
    .replace("import('./eldritch-sea-view.js')", `(globalThis.__seaLoads++, import(globalThis.__seaUrl || '${url('music/eldritch-sea-view.js')}'))`);
assert.ok(src.includes('__seaLoads++'), 'the sea import was found');
const { BondVisualiser } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

const loaded = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); };
const credits = Array.from({ length: 3 }, (_, i) => ({ text: `CREDIT LINE ${i + 1}`, style: 'entry' }));
const open = async (creditsTheme, opts = { credits }) => {
    window.gameScenario = creditsTheme ? { creditsTheme } : {};
    BondVisualiser.open(opts);
    await loaded();
};
const sea = () => document.querySelectorAll('canvas.bv-sea');
const classes = () => ['bond-vis-overlay', 'bv-credits-overlay'].map(id => document.getElementById(id).classList.contains('bv-eldritch'));
const tick = (n) => { for (let i = 0; i < n; i++) { now += 1000; mock.timers.tick(1000); } };
const logLines = () => document.querySelectorAll('#bv-log-scroll .bv-log-line').length;

// First, so that the count of loads is from a clean page
for (const theme of [null, 'cyber']) {
    test(`${theme || 'safetynet'}: the visualiser draws and the sea module is never loaded`, async () => {
        calls.clear();
        await open(theme);
        try {
            step(5);
            assert.ok(drawn('bv-vis-canvas') > 0, 'the visualiser draws');
            assert.equal(globalThis.__seaLoads, 0);
            assert.equal(sea().length, 0);
            assert.deepEqual(classes(), [false, false]);
            assert.equal(document.getElementById('bv-credits-overlay').style.alignItems, 'center');
        } finally {
            BondVisualiser.close();
        }
    });
}

test('eldritch: the sea runs and nothing of the visualiser draws underneath', async () => {
    calls.clear();
    await open('eldritch');
    try {
        const lines = logLines();
        step(10);
        tick(40); // past the log tick, the matrix rain and the mode auto-progression
        step(10);
        assert.equal(sea().length, 1);
        assert.ok(drawn('bv-sea') >= 10, `sea draws: ${drawn('bv-sea')}`);
        assert.equal(drawn('bv-vis-canvas'), 0);
        assert.equal(drawn('bv-matrix'), 0);
        assert.equal(logLines() - lines, 0, 'no filler or echoed lines');
        assert.deepEqual(classes(), [true, true]);
        assert.equal(document.getElementById('bv-credits-overlay').style.alignItems, 'flex-start');
        assert.match(document.getElementById('bv-cr-label').getAttribute('style'), /font-size:\s*24px/);
    } finally {
        BondVisualiser.close();
    }
});

test('eldritch: close and reopen leave no canvas, listener or animation frame behind', async () => {
    const count = () => [listening('win:resize'), listening('doc:visibilitychange'), listening('doc:keydown')];
    const before = count();
    let during = null;
    for (let i = 0; i < 3; i++) {
        await open('eldritch');
        step(3);
        assert.equal(sea().length, 1);
        during = during || count();
        assert.deepEqual(count(), during, 'listeners do not pile up');
        BondVisualiser.close();
        step(3);
        assert.equal(sea().length, 0);
        assert.equal(frames.size, 0, 'no animation frame left');
        assert.deepEqual(count().slice(0, 2), before.slice(0, 2));
        calls.clear();
        step(3);
        assert.equal(drawn('bv-sea'), 0);
    }
});

test('eldritch: closed before the module arrives, the sea never starts', async () => {
    window.gameScenario = { creditsTheme: 'eldritch' };
    BondVisualiser.open({ credits });
    BondVisualiser.close();
    await loaded();
    assert.equal(sea().length, 0);
    BondVisualiser.open({ credits });
    BondVisualiser.close();
    BondVisualiser.open({ credits });
    await loaded();
    assert.equal(sea().length, 1);
    step(2);
    BondVisualiser.close();
    step(2);
    assert.equal(sea().length, 0);
    assert.equal(frames.size, 0);
});

test('a theme change while open swaps the picture both ways', async () => {
    await open('eldritch');
    try {
        step(2);
        calls.clear();
        await open(null);
        step(3);
        assert.equal(sea().length, 0);
        assert.deepEqual(classes(), [false, false]);
        assert.ok(drawn('bv-vis-canvas') > 0);
        assert.equal(drawn('bv-sea'), 0);
        await open('eldritch');
        calls.clear();
        step(3);
        assert.equal(sea().length, 1);
        assert.equal(drawn('bv-vis-canvas'), 0);
        assert.ok(drawn('bv-sea') > 0);
    } finally {
        BondVisualiser.close();
    }
});

test('swapping from the sea to the visualiser sizes its canvas again', async () => {
    window.gameScenario = {};
    BondVisualiser.toggle('sea');
    await loaded();
    const cv = document.getElementById('bv-vis-canvas');
    // as in a browser: the box is empty while .bv-eldritch hides it
    cv.parentElement.getBoundingClientRect = () => (document.getElementById('bond-vis-overlay').classList.contains('bv-eldritch')
        ? { width: 0, height: 0 } : { width: 800, height: 400 });
    try {
        cv.width = cv.height = 0;
        BondVisualiser.open();      // the victory playlist's opening, over Night Sea
        assert.ok(cv.width > 0 && cv.height > 0, `canvas is ${cv.width}x${cv.height}`);
    } finally {
        delete cv.parentElement.getBoundingClientRect;
        BondVisualiser.close();
    }
});

test('the sea buttons are 16px with 44px touch targets, and eldritch letter spacing is whole px', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/bond-visualiser.css'), 'utf8');
    const own = css.slice(css.indexOf("/* The sea's own buttons"), css.indexOf('/* ── end of the eldritch credits rules'));
    assert.match(own, /\.bv-close-btn \{ font-size: 16px; \}/);
    assert.match(own, /@media \(pointer: coarse\), \(hover: none\) \{[^}]*\.bv-close-btn \{ min-height: 44px; min-width: 44px; \}/);
    assert.match(own, /bv-cr-tighter \{ letter-spacing: 0 !important; \}/);
    assert.match(own, /\.bv-cr-card-line \{ letter-spacing: 1px; \}/);
});

// ── The music HUD's two views (BondVisualiser.toggle(view)) ──────────────────
const ov = () => document.getElementById('bond-vis-overlay');
const info = () => document.getElementById('bv-track-info');
const h1 = () => ov().querySelector('.bv-title-block h1').textContent;
// everything a theme writes: unchanged after a HUD opening means the credits find the overlay as they left it
const words = () => [...ov().querySelectorAll('.bv-title-block, .bv-status-block, .bv-side-panel .bv-panel-title, .bv-footer > span:first-child, .bv-ticker-inner')]
    .map((e) => e.textContent.replace(/\s+/g, ' ').trim());
const pickHud = async (creditsTheme, view) => {
    window.gameScenario = creditsTheme ? { creditsTheme } : {};
    BondVisualiser.toggle(view);
    await loaded();
    step(3);
};

test('HUD: each button opens its own scene, in an eldritch mission too; close and reopen in the other', async () => {
    for (const theme of [null, 'cyber', 'eldritch']) {
        for (const view of ['sea', 'vis', 'sea']) {
            calls.clear();
            await pickHud(theme, view);
            assert.equal(sea().length, view === 'sea' ? 1 : 0, `${theme} ${view}`);
            assert.equal(drawn('bv-sea') > 0, view === 'sea', `${theme} ${view}`);
            assert.equal(drawn('bv-vis-canvas') > 0, view === 'vis', `${theme} ${view}`);
            assert.equal(ov().classList.contains('bv-sea-only'), view === 'sea');
            assert.equal(ov().classList.contains('bv-eldritch'), view === 'sea');
            assert.equal(document.getElementById('bv-credits-overlay').style.display, 'none');
            assert.equal(document.getElementById('bv-close-btn').textContent, '✕ CLOSE');
            BondVisualiser.toggle(view);    // today's toggle rule: pressed again, it closes
            step(3);
            assert.equal(BondVisualiser.isOpen(), false);
            assert.equal(sea().length, 0);
            assert.equal(frames.size, 0, 'the loop stopped');
        }
    }
});

test('HUD: a sea opening changes none of the overlay words, and the credits then use the mission theme', async () => {
    await open(null, {});
    const before = words();
    BondVisualiser.close();
    await pickHud(null, 'sea');
    BondVisualiser.close();
    await pickHud('eldritch', 'sea');
    BondVisualiser.close();
    await open(null);
    try {
        step(3);
        assert.deepEqual(words().slice(1), before.slice(1));
        assert.equal(sea().length, 0);
        assert.deepEqual(classes(), [false, false]);
        assert.equal(ov().classList.contains('bv-sea-only'), false);
    } finally {
        BondVisualiser.close();
    }
    // eldritch mission: its credits are the sea with the title plate, also after the normal view
    await pickHud('eldritch', 'vis');
    BondVisualiser.close();
    await open('eldritch');
    try {
        step(3);
        assert.equal(sea().length, 1);
        assert.deepEqual(classes(), [true, true]);
        assert.equal(ov().classList.contains('bv-sea-only'), false);
        assert.notEqual(h1(), '');
    } finally {
        BondVisualiser.close();
    }
});

test('HUD: the player sees NOW PLAYING; the end credits keep MISSION COMPLETE, in either order', async () => {
    const COMPLETE = 'MISSION COMPLETE // AUDIO INTEL';
    const victory = () => win.dispatchEvent(new win.CustomEvent('musiccontroller:playlistchange', { detail: { playlist: 'victory' } }));
    window.gameScenario = {};
    try {
        await pickHud(null, 'vis');
        assert.equal(h1(), 'NOW PLAYING');
        await open(null);                       // the ending arrives while the player has it open
        assert.equal(h1(), COMPLETE);
        BondVisualiser.close();
        BondVisualiser.asPlayerPick(victory);   // "Victory" picked in the music menu
        assert.equal(h1(), 'NOW PLAYING');
        BondVisualiser.close();
        victory();                              // the mission's own switch
        assert.equal(h1(), COMPLETE);
    } finally {
        BondVisualiser.close();
    }
});

test('HUD: the victory playlist opening, with no view, keeps the mission picture', async () => {
    window.gameScenario = {};
    win.dispatchEvent(new win.CustomEvent('musiccontroller:playlistchange', { detail: { playlist: 'victory' } }));
    step(3);
    try {
        assert.equal(sea().length, 0);
        assert.equal(ov().classList.contains('bv-sea-only'), false);
    } finally {
        BondVisualiser.close();
    }
});

test('HUD: an ending that starts while the sea is open takes over with the mission theme', async () => {
    await pickHud(null, 'sea');
    await open(null);
    calls.clear();
    step(3);
    try {
        assert.equal(sea().length, 0);
        assert.ok(drawn('bv-vis-canvas') > 0);
        assert.deepEqual(classes(), [false, false]);
        assert.equal(ov().classList.contains('bv-sea-only'), false);
        assert.match(document.getElementById('bv-cr-label').textContent, /CREDIT LINE/);
        BondVisualiser.open({ view: 'sea' });   // while credits are up the view is ignored
        await loaded();
        assert.equal(sea().length, 0);
    } finally {
        BondVisualiser.close();
    }
});

test('HUD: the sea module fails to load: dark background and the close button still works', async () => {
    globalThis.__seaUrl = url('music/no-such-hud-sea.js');
    try {
        await pickHud(null, 'sea');
        assert.equal(sea().length, 0);
        assert.deepEqual(classes(), [true, false]);
        document.getElementById('bv-close-btn').click();
        assert.equal(BondVisualiser.isOpen(), false);
    } finally {
        delete globalThis.__seaUrl;
    }
});

test('the sea module fails to load: dark background, the credits and EXIT MISSION still work, one warning', async () => {
    globalThis.__seaUrl = url('music/no-such-sea-view.js');
    warnings.length = 0;
    calls.clear();
    const loads = globalThis.__seaLoads;
    await open('eldritch', { credits, missionOver: true });
    try {
        step(10);
        tick(3);
        await loaded();
        assert.equal(globalThis.__seaLoads, loads + 1, 'no retry loop');
        assert.equal(warnings.filter(w => w.includes('the night sea did not load')).length, 1);
        assert.equal(sea().length, 0);
        assert.equal(drawn('bv-vis-canvas'), 0, 'the visualiser does not stand in');
        assert.deepEqual(classes(), [true, true]); // .bv-eldritch carries the dark background (CSS test below)
        assert.ok(document.getElementById('bond-vis-overlay').classList.contains('bv-open'));
        assert.match(document.getElementById('bv-cr-label').textContent, /CREDIT LINE/);
        const exit = document.getElementById('bv-close-btn');
        assert.equal(exit.textContent, 'EXIT MISSION');
        mock.timers.tick(5000); now += 5000; // past the quiet time in which a new ending ignores taps
        exit.click();
        assert.equal(globalThis.__exits, 1);
        BondVisualiser.toggle('sea');           // the HUD never replaces a concluded ending
        BondVisualiser.open({ view: 'vis' });
        await loaded();
        assert.equal(BondVisualiser.isOpen(), true);
        assert.deepEqual(classes(), [true, true]);
        assert.equal(document.getElementById('bond-vis-overlay').classList.contains('bv-sea-only'), false);
    } finally {
        delete globalThis.__seaUrl;
    }
});

test('every eldritch CSS rule stays under .bv-eldritch, so safetynet and cyber cannot pick one up', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/bond-visualiser.css'), 'utf8');
    const a = css.indexOf('/* ── Eldritch Hacker credits'), b = css.indexOf('/* ── end of the eldritch credits rules');
    assert.ok(a > 0 && b > a, 'the section markers');
    const rest = (css.slice(0, a) + css.slice(b)).replace(/\/\*[\s\S]*?\*\//g, '');
    const stray = rest.replace(/#(bond-vis-overlay|bv-credits-overlay)\.bv-eldritch(?![\w-])/g, '');
    assert.doesNotMatch(stray, /eldritch|bv-sea/, 'outside the section, eldritch appears only as that scope');
    assert.match(css.slice(a, b), /#bond-vis-overlay\.bv-eldritch \{[^}]*background: #020405/, 'dark without the sea');
    const block = css.slice(a, b).replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/@keyframes\s+([\w-]+)\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, (_, name) => { assert.match(name, /^bv-eldritch-/); return ''; })
        .replace(/@media[^{]*\{/g, '');
    const selectors = [...block.matchAll(/([^{}]+)\{/g)].flatMap(m => m[1].split(',')).map(x => x.trim()).filter(Boolean);
    assert.ok(selectors.length > 25, `${selectors.length} selectors`);
    for (const sel of selectors) {
        // the one exception hides the sea's canvas outside the theme
        if (sel === '#bond-vis-overlay .bv-sea' || sel === '#bond-vis-overlay:not(.bv-eldritch) .bv-sea') continue;
        assert.match(sel, /^#(bond-vis-overlay|bv-credits-overlay)\.bv-eldritch(?![\w-])/, sel);
    }
});
