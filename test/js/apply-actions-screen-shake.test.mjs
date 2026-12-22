// The screen_shake scenario action (systems/apply-actions.js): a clamped camera shake through
// window.screenEffects.shake, none under reduced motion, held while an overlay is up, dropped around
// a load, merged rather than stacked, never throws. The real applyActions and screenShakeAction run;
// the environment (clock, overlays, camera) is faked.
// Run: node test/js/apply-actions-screen-shake.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

let reduced = false;
let selectors = new Set();
globalThis.window = {
    gameState: { globalVariables: {} },
    gameScenario: {},
    eventDispatcher: { on() {}, off() {}, emit() {} },
    breakEscapeConfig: { gameId: 7 },
    matchMedia: (q) => ({ matches: reduced && q === '(prefers-reduced-motion: reduce)' })
};
let popups = {};
globalThis.document = {
    hidden: false,
    getElementById: (id) => popups[id] || null,
    querySelector: (sel) => (selectors.has(sel) ? {} : null),
    querySelectorAll: () => []
};
const { applyActions, screenShakeAction, resetScreenShake, SCREEN_SHAKE } = await import(dataUrl(readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal(k, v) { window.gameState.globalVariables[k] = v; }')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`)));

const quiet = (fn) => {
    const w = console.warn, l = console.log;
    const warned = [];
    console.warn = (...a) => warned.push(a.join(' '));
    console.log = () => {};
    try { return { out: fn(), warned }; } finally { console.warn = w; console.log = l; }
};

// A camera shaped like Phaser 3.60's: shake(duration, intensity) is ignored while a shake runs
// (no force), and the shake moves only a render offset that is zeroed at the end; scroll and
// follow are never written.
const makeCamera = () => {
    const cam = {
        scrollX: 120, scrollY: 340, starts: [],
        shakeEffect: { isRunning: false, left: 0, offsetX: 0, offsetY: 0 },
        shake(duration, intensity) {
            if (this.shakeEffect.isRunning) return this;
            this.starts.push([duration, intensity]);
            Object.assign(this.shakeEffect, { isRunning: true, left: duration });
            return this;
        },
        step(ms) {
            const e = this.shakeEffect;
            if (!e.isRunning) return;
            e.left -= ms;
            if (e.left > 0) { e.offsetX = 2; e.offsetY = -1; } else Object.assign(e, { isRunning: false, offsetX: 0, offsetY: 0 });
        }
    };
    return cam;
};
// The real ScreenEffectsSystem.shake, over that camera (screen-effects.js: camera.shake(duration, intensity / 1000)).
const makeEffects = (camera) => ({ camera, shake(intensity, duration) { camera.shake(duration, intensity / 1000); } });

const makeEnv = ({ room = 'plant', loadedAt = -10000 } = {}) => {
    let now = 0;
    const jobs = [];
    const camera = makeCamera();
    const env = {
        blocker: null, room, reduced: false, camera,
        now: () => now,
        setTimeout(fn, ms) { const j = { at: now + ms, fn, dead: false }; jobs.push(j); return j; },
        clearTimeout(j) { if (j) j.dead = true; },
        room: () => env.roomNow,
        loadedAt: () => env.loadedAtNow,
        loadedAtNow: loadedAt,
        reducedMotion: () => env.reduced,
        effects: () => env.fx,
        blockedBy: () => env.blocker || (camera.shakeEffect.isRunning ? 'shaking' : null),
        fx: makeEffects(camera),
        roomNow: room,
        tick(ms) {
            const end = now + ms;
            while (true) {
                const due = jobs.filter((j) => !j.dead && j.at <= end).sort((a, b) => a.at - b.at)[0];
                if (!due) break;
                camera.step(due.at - now);
                now = due.at;
                due.dead = true;
                due.fn();
            }
            camera.step(end - now);
            now = end;
        }
    };
    return env;
};
const shake = (action, env) => quiet(() => screenShakeAction({ type: 'screen_shake', ...action }, env));

test.beforeEach(() => { resetScreenShake(); reduced = false; selectors = new Set(); popups = {}; });

test('defaults: strength 4, 500 ms, played at once through screenEffects.shake', () => {
    const env = makeEnv();
    assert.equal(shake({}, env).out, 'started');
    assert.deepEqual(env.camera.starts, [[500, 0.004]]);
    assert.equal(SCREEN_SHAKE.strength.dflt, 4);
    assert.equal(SCREEN_SHAKE.durationMs.dflt, 500);
});

test('clamps strength and duration to the caps, warns, and leaves state alone', () => {
    const env = makeEnv();
    const r = shake({ strength: 50, durationMs: 60000 }, env);
    assert.equal(r.out, 'started');
    assert.deepEqual(env.camera.starts, [[1500, 0.008]]);
    assert.ok(r.warned.some((w) => /'strength' 50 is outside 1 to 8/.test(w)), r.warned.join('\n'));
    env.tick(2000);
    const low = shake({ strength: -3, durationMs: 1 }, env);
    assert.equal(low.out, 'started');
    assert.deepEqual(env.camera.starts[1], [100, 0.001]);
    assert.deepEqual(window.gameState.globalVariables, {});
});

test('a bad value warns and falls back; a non-array inRooms shakes nothing; nothing throws', () => {
    const env = makeEnv();
    const r = shake({ strength: 'huge', durationMs: NaN }, env);
    assert.equal(r.out, 'started');
    assert.deepEqual(env.camera.starts, [[500, 0.004]]);
    assert.ok(r.warned.some((w) => /'strength' is not a number/.test(w)));
    env.tick(1000);
    assert.equal(shake({ inRooms: 'plant' }, env).out, 'bad');
    assert.equal(env.camera.starts.length, 1);
    const broken = makeEnv();
    broken.fx = { shake() { throw new Error('scene gone'); } };
    assert.doesNotThrow(() => shake({}, broken));
    const none = makeEnv();
    none.fx = undefined;
    assert.doesNotThrow(() => shake({}, none));
});

test('the camera scroll is never written, and the offset is zero once the shake ends', () => {
    const env = makeEnv();
    shake({ strength: 8, durationMs: 1500 }, env);
    env.tick(700);
    assert.equal(env.camera.shakeEffect.isRunning, true);
    env.tick(900);
    assert.equal(env.camera.shakeEffect.isRunning, false);
    assert.deepEqual([env.camera.scrollX, env.camera.scrollY], [120, 340]);
    assert.deepEqual([env.camera.shakeEffect.offsetX, env.camera.shakeEffect.offsetY], [0, 0]);
});

test('no shake at all under prefers-reduced-motion (asked or when it would play)', () => {
    const env = makeEnv();
    env.reduced = true;
    assert.equal(shake({}, env).out, 'reduced');
    env.reduced = false;
    env.blocker = 'minigame';
    assert.equal(shake({}, env).out, 'held');
    env.reduced = true;
    env.blocker = null;
    env.tick(2000);
    assert.deepEqual(env.camera.starts, []);
});

test('reduced motion through window.matchMedia on the applyActions path', () => {
    const fx = makeEffects(makeCamera());
    window.screenEffects = fx;
    window.gameLoadedAt = Date.now() - 60000;
    reduced = true;
    quiet(() => applyActions([{ type: 'screen_shake' }]));
    assert.deepEqual(fx.camera.starts, []);
    reduced = false;
    quiet(() => applyActions([{ type: 'screen_shake', strength: 6, durationMs: 300 }]));
    assert.deepEqual(fx.camera.starts, [[300, 0.006]]);
});

test('held while a minigame or conversation is open, then played 500 to 700 ms after it closes', () => {
    const env = makeEnv();
    env.blocker = 'minigame';
    assert.equal(shake({ strength: 5 }, env).out, 'held');
    env.tick(5000);
    assert.deepEqual(env.camera.starts, []);
    env.blocker = null;
    env.tick(450);   // the next check (up to 200 ms on) sees it clear, then 500 ms settle
    assert.deepEqual(env.camera.starts, []);
    env.tick(300);
    assert.deepEqual(env.camera.starts, [[500, 0.005]]);
});

test('a held shake is dropped after 20 s', () => {
    const env = makeEnv();
    env.blocker = 'menu';
    shake({}, env);
    env.tick(SCREEN_SHAKE.maxWaitMs + 500);
    env.blocker = null;
    env.tick(2000);
    assert.deepEqual(env.camera.starts, []);
    assert.equal(shake({}, env).out, 'started');
});

test('the default environment holds for an open minigame, the pause menu or a dialog', () => {
    const fx = makeEffects(makeCamera());
    window.screenEffects = fx;
    window.gameLoadedAt = Date.now() - 60000;
    window.MinigameFramework = { currentMinigame: { npcId: 'jun' } };
    assert.equal(quiet(() => screenShakeAction({})).out, 'held');
    resetScreenShake();
    window.MinigameFramework = { currentMinigame: null };
    selectors = new Set(['.game-menu-overlay.visible']);
    assert.equal(quiet(() => screenShakeAction({})).out, 'held');
    resetScreenShake();
    selectors = new Set(['.game-confirm-overlay']);
    assert.equal(quiet(() => screenShakeAction({})).out, 'held');
    resetScreenShake();
    selectors = new Set();
    assert.equal(quiet(() => screenShakeAction({})).out, 'started');
    assert.deepEqual(fx.camera.starts.length, 1);
    delete window.MinigameFramework;
});

test('the default environment holds while the lab sheet or CyberChef popup shows', () => {
    const fx = makeEffects(makeCamera());
    window.screenEffects = fx;
    window.gameLoadedAt = Date.now() - 60000;
    for (const id of ['lab-popup', 'laptop-popup']) {
        popups = { [id]: { style: { display: 'flex' } } };
        assert.equal(quiet(() => screenShakeAction({})).out, 'held', id);
        resetScreenShake();
    }
    assert.deepEqual(fx.camera.starts, []);
    popups = { 'lab-popup': { style: { display: 'none' } }, 'laptop-popup': { style: { display: '' } } };
    assert.equal(quiet(() => screenShakeAction({})).out, 'started');
});

test('the default environment holds while a tutorial overlay is up', () => {
    const fx = makeEffects(makeCamera());
    window.screenEffects = fx;
    window.gameLoadedAt = Date.now() - 60000;
    selectors = new Set(['.tutorial-prompt-overlay, .tutorial-overlay']);
    assert.equal(quiet(() => screenShakeAction({})).out, 'held');
    assert.deepEqual(fx.camera.starts, []);
});

test('a held shake asked for before the current gameLoadedAt is dropped, not played in the new world', () => {
    const env = makeEnv();
    env.blocker = 'minigame';
    assert.equal(shake({}, env).out, 'held');
    env.tick(1000);
    env.loadedAtNow = 500;   // the world was reloaded after the request (at 0)
    env.blocker = null;
    env.tick(2000);
    assert.deepEqual(env.camera.starts, []);
    env.tick(3000);
    assert.equal(shake({}, env).out, 'started');
});

test('overlapping shakes do not stack: one at a time, a merged one at the larger values, capped', () => {
    const env = makeEnv();
    shake({ strength: 3, durationMs: 400 }, env);
    // Two more while the first runs: held and merged into one.
    assert.equal(shake({ strength: 8, durationMs: 300 }, env).out, 'held');
    assert.equal(shake({ strength: 6, durationMs: 1500 }, env).out, 'merged');
    env.tick(3000);
    assert.deepEqual(env.camera.starts, [[400, 0.003], [1500, 0.008]]);
    // Never more than one shake running at once.
    assert.equal(env.camera.shakeEffect.isRunning, false);
});

test('a combat shake already running is not cut short; the scenario shake follows it', () => {
    const env = makeEnv();
    env.camera.shake(300, 6 / 1000);   // player hit (screenEffects.shakePlayerHit)
    assert.equal(shake({}, env).out, 'held');
    env.tick(200);
    assert.equal(env.camera.starts.length, 1);
    env.tick(200);
    assert.deepEqual(env.camera.starts, [[300, 0.006], [500, 0.004]]);
});

test('inRooms: nothing while the player is elsewhere, checked again when a held shake plays', () => {
    const env = makeEnv({ room: 'hall' });
    assert.equal(shake({ inRooms: ['plant'] }, env).out, 'elsewhere');
    env.roomNow = 'plant';
    env.blocker = 'minigame';
    assert.equal(shake({ inRooms: ['plant'] }, env).out, 'held');
    env.roomNow = 'hall';
    env.blocker = null;
    env.tick(1000);
    assert.deepEqual(env.camera.starts, []);
    env.roomNow = 'plant';
    assert.equal(shake({ inRooms: ['plant', 'hall'] }, env).out, 'started');
});

test('a reload does not replay an old shake: dropped before game_loaded and within 3 s of it', () => {
    assert.equal(shake({}, makeEnv({ loadedAt: null })).out, 'loading');
    resetScreenShake();
    const env = makeEnv({ loadedAt: -1000 });   // loaded 1 s ago
    assert.equal(shake({}, env).out, 'loading');
    env.tick(2500);
    assert.deepEqual(env.camera.starts, []);
    assert.equal(shake({}, env).out, 'started');
});

test('the case is wired: applyActions runs it and a missing screenEffects only warns', () => {
    window.screenEffects = undefined;
    window.gameLoadedAt = Date.now() - 60000;
    const r = quiet(() => applyActions([{ type: 'screen_shake' }]));
    assert.ok(r.warned.some((w) => /screen_shake: no screen effects/.test(w)), r.warned.join('\n'));
});
