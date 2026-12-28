// The counts line under the score leaves the credits when "How you did" has rows to follow them: the list is
// asked for once the mission is concluded, without holding the credits, and EXIT MISSION reuses the answer.
// Real visualiser, music events, conclude-mission and case-outcome in jsdom; audio, art and navigation stubbed.
// Run with: node test/js/credits-counts-line.test.mjs
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const realSetTimeout = globalThis.setTimeout;
console.log = () => {};
console.warn = () => {};
globalThis.setInterval = () => 0;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

const COUNTS = { tasksDone: 1, tasksTotal: 5, aimsDone: 0, aimsTotal: 2 };
const LINE = 'Tasks 1 of 5, aims 0 of 2';
const SCORE = 'SCORE 14 / 100';
const ROWS = { available: true, rows: [{ id: 'a', mark: 'right' }] };
const EMPTY = { available: true, rows: [] };

const flush = () => new Promise((r) => setImmediate(r));

// One page: its own DOM and its own module instances (the mission-over screen and the kept answer never reset).
async function page({ topic = true, teaser = false, concluded = true } = {}) {
    const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
    const win = dom.window;
    for (const k of ['document', 'navigator', 'HTMLElement', 'Node', 'Event', 'CustomEvent']) {
        Object.defineProperty(globalThis, k, { value: win[k], configurable: true, writable: true });
    }
    globalThis.window = win;
    const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ width: 0 })), set: (t, k, v) => { t[k] = v; return true; } });
    win.HTMLCanvasElement.prototype.getContext = () => ctx2d;
    win.requestAnimationFrame = () => 0;
    win.cancelAnimationFrame = () => {};
    win.setInterval = () => 0;

    // Timers are stepped by hand; the list request's one-second retry runs at once.
    const queue = [];
    let ids = 0;
    const fake = (fn, ms) => {
        if (ms === 1000) return realSetTimeout(fn, 0);
        queue.push({ id: ++ids, fn });
        return ids;
    };
    const unfake = (id) => { const i = queue.findIndex((q) => q.id === id); if (i >= 0) queue.splice(i, 1); };
    globalThis.setTimeout = fake; win.setTimeout = fake;
    globalThis.clearTimeout = unfake; win.clearTimeout = unfake;

    const dir = mkdtempSync(join(tmpdir(), 'counts-line-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    for (const sub of ['music', 'ui', 'utils']) mkdirSync(join(dir, sub));
    const put = (p, src) => writeFileSync(join(dir, p), src);
    for (const p of ['music/bond-visualiser.js', 'music/credits-theme.js', 'music/closing-sequence.js', 'music/conclude-mission.js',
        'music/scenario-music-events.js', 'ui/case-outcome.js', 'utils/display-dashes.js', 'utils/scroll-cue.js',
        'utils/npc-headshot.js', 'utils/global-condition.js', 'utils/parse-literal.js']) put(p, readFileSync(join(js, p), 'utf8'));
    put('music/music-controller.js', 'const base = { isLeader: false, context: null, analyser: null, getState() { return {}; } }; export default new Proxy(base, { get: (t, k) => (k in t ? t[k] : () => false), set: (t, k, v) => { t[k] = v; return true; } });');
    put('music/ending-audio.js', 'export const silenceBackgroundForEnding = () => {}; export const AUDIO_HOLD_TEXT = ""; export const playEndingMusic = () => null; export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
    put('music/music-config.js', 'export const MUSIC_CONFIG = {};');
    put('music/cctv-feeds.js', 'export const cctvFeeds = () => [];');
    put('ui/success-screen.js', 'export const returnToMissions = () => {};');
    put('config.js', 'export const ASSETS_PATH = "/assets";');
    const load = (p) => import(pathToFileURL(join(dir, p)).href);
    await load('ui/case-outcome.js');
    const { BondVisualiser } = await load('music/bond-visualiser.js');
    const events = await load('music/scenario-music-events.js');

    const calls = [];
    const pending = [];
    win.ApiClient = { get: (url) => { calls.push(url); return new Promise((resolve, reject) => pending.push({ resolve, reject })); } };
    win.breakEscapeConfig = { gameId: 7, missionScore: 14, missionScoreCounts: COUNTS, ...(concluded ? { missionConcludedAt: '2026-12-01' } : {}) };
    win.deductionRuntime = { case: topic ? { heard: [] } : {} };
    win.showOutcomeScreen = () => true;
    win.BondVisualiser = BondVisualiser;

    const credits = [{ text: 'THE END', style: 'entry' }];
    if (teaser) credits.push({ text: 'NEXT TIME', style: 'teaser' });
    const scenario = { music: { events: [{ trigger: 'end_now', credits }] } };

    const label = () => document.getElementById('bv-cr-label');
    const shown = [];
    const note = () => {
        const l = label();
        const t = l?.style.opacity === '1' ? l.textContent.trim() : '';
        if (t && shown.at(-1) !== t) shown.push(t);
    };
    const step = async () => { queue.shift()?.fn(); note(); await flush(); };
    const p = {
        win, scenario, events, BondVisualiser, calls, shown, label, step, queue,
        /** The reload path: credits rebuilt from the page config. */
        reload() { const o = events.endingReplayOptions(scenario, {}); BondVisualiser.open({ ...o, missionOver: true }); return o; },
        /** The live path: the ending's event, then the server's conclude answer. */
        async live(answer) {
            const handlers = new Map();
            win.eventDispatcher = { on: (n, f) => handlers.set(n, f), off() {}, emit() {} };
            win.gameState = { globalVariables: {} };
            globalThis.fetch = async (url) => { calls.push(url); return answer; };
            events.initScenarioMusicEvents(scenario);
            handlers.get('end_now')({});
            for (let i = 0; i < 6; i++) await flush();
        },
        async answer(value) {
            const next = pending.shift();
            if (value instanceof Error) next.reject(value); else next.resolve(value);
            await flush();
            await new Promise((r) => realSetTimeout(r, 5));
        },
        async until(text) { for (let i = 0; i < 40 && label()?.textContent.trim() !== text; i++) await step(); },
        async finish() { for (let i = 0; i < 60 && queue.length; i++) await step(); },
    };
    return p;
}

const all = ['THE END', SCORE, LINE];

test('reload, rows: the counts line goes, the score line stays, one request, the roll ends on the score', async () => {
    const p = await page();
    p.reload();
    assert.deepEqual(p.calls, ['/case_outcome']);
    await p.answer(ROWS);
    await p.finish();
    assert.deepEqual(p.shown, ['THE END', SCORE]);
    assert.equal(p.label().style.opacity, '1');
});

test('reload, empty or failed answers: the line stays', async () => {
    for (const bad of [EMPTY, new Error('500'), { available: false }]) {
        const p = await page();
        p.reload();
        await p.answer(bad);
        await p.answer(bad);   // the request's own one retry
        await p.finish();
        assert.deepEqual(p.shown, all);
        assert.equal(p.calls.length, 2);
    }
});

test('a late answer leaves a line already on screen alone', async () => {
    const p = await page({ teaser: true });
    p.reload();
    await p.until(LINE);
    await p.answer(ROWS);
    assert.equal(p.label().textContent.trim(), LINE);
    assert.equal(p.label().style.opacity, '1');
    await p.finish();
    assert.deepEqual(p.shown, [...all, 'NEXT TIME']);
});

test('rows in the fade before the line is drawn: the next card takes its place, on the same timer', async () => {
    const p = await page({ teaser: true });
    p.reload();
    await p.until(SCORE);
    await p.step();   // the score's hold ends: the counts line is queued behind the fade
    await p.answer(ROWS);
    await p.step();
    assert.equal(p.label().textContent.trim(), 'NEXT TIME');
    assert.equal(p.label().style.opacity, '1');
});

test('rows in the fade before a last counts line: the score stays up as the final frame', async () => {
    const p = await page();
    p.reload();
    await p.until(SCORE);
    await p.step();
    await p.answer(ROWS);
    await p.step();
    assert.equal(p.label().textContent.trim(), SCORE);
    assert.equal(p.label().style.opacity, '1');
    assert.equal(p.queue.length, 0);
});

test('a skip after the rows lands on the score', async () => {
    const p = await page();
    p.reload();
    await p.answer(ROWS);
    await p.until(SCORE);   // past the first card, so the roll can be skipped
    document.getElementById('bv-skip-btn').click();
    assert.equal(p.label().textContent.trim(), SCORE);
    assert.equal(p.label().style.opacity, '1');
});

test('rows during the score hold, then SKIP: lands on the score', async () => {
    const p = await page();
    p.reload();
    await p.until(SCORE);
    await p.answer(ROWS);
    document.getElementById('bv-skip-btn').click();
    assert.equal(p.label().textContent.trim(), SCORE);
    assert.equal(p.label().style.opacity, '1');
    await p.finish();
    assert.deepEqual(p.shown.filter((t) => t === LINE), []);
});

test('SKIP in the fade before a last counts line, after the rows: the score comes back in full', async () => {
    const p = await page();
    p.reload();
    await p.until(SCORE);
    await p.step();   // the fade before the counts line
    await p.answer(ROWS);
    assert.equal(p.label().style.opacity, '0');
    document.getElementById('bv-skip-btn').click();
    assert.equal(p.label().textContent.trim(), SCORE);
    assert.equal(p.label().style.opacity, '1');
});

test('REPLAY after the rows came has no counts line', async () => {
    const p = await page();
    p.reload();
    await p.until(LINE);   // shown the first time, before the answer
    await p.answer(ROWS);
    await p.finish();
    p.shown.length = 0;
    document.getElementById('bv-replay-btn').click();
    await p.finish();
    assert.equal(p.label().textContent.trim(), SCORE);
    assert.ok(!p.shown.includes(LINE), p.shown.join(' | '));
});

test('not a topic case: no request, and the credits are as before', async () => {
    const p = await page({ topic: false });
    p.reload();
    await p.finish();
    assert.deepEqual(p.calls, []);
    assert.deepEqual(p.shown, all);
});

const concludeAnswer = (body) => ({ ok: true, status: 200, json: async () => body });

test('live: the list is asked for after the conclude answer; rows take the line out', async () => {
    const p = await page({ concluded: false });
    await p.live(concludeAnswer({ success: true, score: 14, scoreCounts: COUNTS }));
    assert.deepEqual(p.calls, ['/break_escape/games/7/conclude', '/case_outcome']);
    await p.answer(ROWS);
    await p.finish();
    assert.deepEqual(p.shown, ['THE END', SCORE]);
});

test('live: nothing is asked for when the conclude is refused', async () => {
    const p = await page({ concluded: false });
    await p.live({ ok: false, status: 410, json: async () => ({ refused: true }) });
    await p.finish();
    assert.deepEqual(p.calls, ['/break_escape/games/7/conclude']);
});

async function exit(p) {
    let left = 0;
    const done = p.win.caseOutcome.leaveAfterCredits({ leave: () => { left++; } });
    await flush();
    return { done, left: () => left };
}

test('EXIT MISSION reuses a kept answer, and waits for one still on its way', async () => {
    for (const late of [false, true]) {
        const p = await page();
        p.reload();
        if (!late) await p.answer(ROWS);
        const e = await exit(p);
        if (late) await p.answer(ROWS);
        await e.done;
        assert.equal(p.calls.length, 1);
        assert.equal(e.left(), 0, 'the list screen is up');
    }
});

test('EXIT MISSION takes a failed early answer as it is, and leaves at once', async () => {
    const p = await page();
    p.reload();
    await p.answer(EMPTY);
    await p.answer(EMPTY);
    const e = await exit(p);
    await e.done;
    assert.equal(p.calls.length, 2);
    assert.equal(e.left(), 1);
});

test('a second game in the same page asks for its own rows', async () => {
    for (const viaCredits of [true, false]) {
        const p = await page();
        p.reload();
        await p.answer(ROWS);
        p.win.breakEscapeConfig.gameId = 8;
        if (viaCredits) p.win.caseOutcome.askEarly([]);
        const e = await exit(p);
        assert.equal(p.calls.length, 2);
        await p.answer(EMPTY);
        await p.answer(EMPTY);
        await e.done;
        assert.equal(e.left(), 1, 'the first game\'s rows are not shown');
    }
});
