// "How you did" at the end of a topic-clue case (ui/case-outcome.js): when it is asked for, one retry,
// nothing shown without a list, names/marks/reasons as sent, the score line, and its mounting on the
// success screen and on the way out of the credits. Real sources in jsdom.
// Run with: node test/js/case-outcome.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'case-outcome-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['ui/case-outcome.js', 'ui/success-screen.js', 'utils/display-dashes.js', 'utils/desktop-app.js', 'utils/global-condition.js', 'utils/parse-literal.js',
    'utils/scroll-cue.js', 'utils/npc-headshot.js', 'music/conclude-mission.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.warn = () => {};

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const S = await imp('ui/success-screen.js');
const C = await imp('ui/case-outcome.js');

const DATA = {
    available: true, score: 61.6, scoreCounts: null,
    rows: [
        { id: 'b', inOrder: true, mark: 'missed', reason: 'In the Order. Got away.' },
        { id: 'a', inOrder: true, mark: 'right', reason: 'In the Order. Stopped, on proof.' },
        { id: 'c', inOrder: false, mark: 'unpaid', reason: '<b>x</b> No points: nobody in the Order was stopped.' }
    ]
};
const sync = { schedule: (fn) => fn(), retryMs: 0 };
const flush = () => new Promise((r) => setTimeout(r, 5));
const answers = (...list) => {
    const calls = [];
    return { calls, get: async (url) => { calls.push(url); const a = list[Math.min(calls.length - 1, list.length - 1)]; if (a instanceof Error) throw a; return a; } };
};
const panel = () => document.querySelector('.case-outcome');

test.beforeEach(() => {
    S._resetSuccessScreen();
    document.body.innerHTML = '';
    window.MinigameFramework = { currentMinigame: null };
    window.player = { disableMovement: false };
    window.breakEscapeConfig = {};
    window.deductionRuntime = { case: { heard: [] } };
    window.gameScenario = { social: { people: [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }, { id: 'c', name: 'Cy' }] } };
    delete window.ApiClient;
});

test('wanted: only a case whose view carries the heard list', () => {
    assert.equal(C.wanted(), true);
    window.deductionRuntime = { case: {} };
    assert.equal(C.wanted(), false);
    window.deductionRuntime = undefined;
    assert.equal(C.wanted(), false);
});

test('fetchOutcome: one retry after a failure or available: false, then nothing', async () => {
    for (const bad of [new Error('500'), { available: false }, { available: true, rows: [] }]) {
        const api = answers(bad);
        assert.equal(await C.fetchOutcome({ ...sync, get: api.get }), null);
        assert.deepEqual(api.calls, ['/case_outcome', '/case_outcome']);
    }
    const api = answers(new Error('once'), DATA);
    assert.equal(await C.fetchOutcome({ ...sync, get: api.get }), DATA);
});

test('the panel: rows as sent, name then mark then reason, icon and word, text only', () => {
    const el = C.buildPanel(DATA, {});
    assert.equal(el.querySelector('h2').textContent, 'How you did');
    assert.equal(el.querySelector('.co-score').textContent, 'SCORE 62 / 100');
    const rows = [...el.querySelectorAll('.co-row')];
    assert.deepEqual(rows.map((r) => r.querySelector('.co-name').textContent), ['Ben', 'Ada', 'Cy']);
    assert.deepEqual(rows.map((r) => r.querySelector('.co-mark').textContent), ['Missed', 'Right', 'No points']);
    for (const r of rows) {
        assert.ok(r.querySelector('.co-mark svg'));
        assert.deepEqual([...r.querySelector('.co-text').children].map((n) => n.className.split(' ')[0]), ['co-name', 'co-mark', 'co-reason']);
    }
    assert.equal(rows[2].querySelector('.co-reason b'), null);
    assert.match(rows[2].querySelector('.co-reason').textContent, /^<b>x<\/b>/);
});

test('the score line is left out with no score, showEndScore false, or when already shown', () => {
    assert.equal(C.buildPanel({ ...DATA, score: null }, {}).querySelector('.co-score'), null);
    assert.equal(C.buildPanel(DATA, { showScore: false }).querySelector('.co-score'), null);
    window.breakEscapeConfig = { showEndScore: false };
    assert.equal(C.buildPanel(DATA, {}).querySelector('.co-score'), null);
});

test('success screen: unchanged until the list arrives, then list above one Return button', async () => {
    let release;
    const api = { get: () => new Promise((r) => { release = r; }) };
    window.ApiClient = api;
    S.showSuccessScreen({ title: 'The night is over', body: 'Done.' }, { schedule: (fn) => fn() });
    const overlay = document.getElementById(S.SUCCESS_SCREEN_ID);
    assert.equal(panel(), null);
    await flush();
    release(DATA);
    await flush();
    assert.ok(panel());
    assert.equal(overlay.querySelectorAll('#success-screen-return').length, 1);
    assert.ok(panel().compareDocumentPosition(document.getElementById('success-screen-return')) & 4);
    assert.ok(overlay.classList.contains('has-outcome'));
    // a toast still on screen is hidden while the list is up, not left showing through behind the heading
    assert.match(document.getElementById('case-outcome-style').textContent, /body:has\(\.case-outcome\) #notification-container \{ visibility:hidden; \}/);
});

test('success screen: no list, no box, when the server has none, or the case is not a topic case', async () => {
    const api = answers({ available: false });
    window.ApiClient = api;
    S.showSuccessScreen({}, { schedule: (fn) => fn() });
    await new Promise((r) => setTimeout(r, 1200));
    assert.equal(api.calls.length, 2);
    assert.equal(panel(), null);
    S._resetSuccessScreen();
    window.deductionRuntime = { case: {} };
    api.calls.length = 0;
    S.showSuccessScreen({}, { schedule: (fn) => fn() });
    await flush();
    assert.equal(api.calls.length, 0);
});

test('after the credits: one screen, "How you did" once, one way out, score not repeated', async () => {
    window.ApiClient = answers(DATA);
    let left = 0;
    await C.leaveAfterCredits({ showScore: false, leave: () => { left++; }, deps: sync });
    const overlay = document.getElementById(S.SUCCESS_SCREEN_ID);
    assert.ok(overlay);
    assert.equal(left, 0);
    assert.equal(overlay.textContent.match(/How you did/g).length, 1);
    assert.equal(overlay.querySelectorAll('button').length, 1);
    assert.equal(overlay.querySelector('.co-score'), null);
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.ok(document.getElementById(S.SUCCESS_SCREEN_ID));
});

test('after the credits: with no list, leave straight away', async () => {
    window.ApiClient = answers(new Error('down'));
    let left = 0;
    await C.leaveAfterCredits({ leave: () => { left++; }, deps: sync });
    assert.equal(left, 1);
    assert.equal(document.getElementById(S.SUCCESS_SCREEN_ID), null);
});

test('the closing body follows the ending global, else the plain body', async () => {
    const C = await import(pathToFileURL(join(dir, 'ui/case-outcome.js')).href);
    const screen = { body: 'x', bodyVariants: [{ condition: 'globalVars.pq_rite_stopped === true', body: 'The rite is stopped.' },
        { condition: 'globalVars.pq_rite_stopped === false', body: 'The rite went ahead.' }] };
    const set = (v) => { globalThis.window.gameState = { globalVariables: v }; };
    set({ pq_rite_stopped: true }); assert.equal(C.conclusionBody(screen), 'The rite is stopped.');
    set({ pq_rite_stopped: false }); assert.equal(C.conclusionBody(screen), 'The rite went ahead.');
    set({}); assert.equal(C.conclusionBody(screen), null);
});

// The three shapes the server sends (test/models/break_escape/topic_case_score_test.rb proves the sums there)
const ENDS = {
    won: { score: 100, p: [14, 14, 14, 14, 14], aims: [15, 15] },
    partly: { score: 57, p: [14, 0, 14, 0, 14], aims: [0, 15] },
    lost: { score: 0, p: [0, 0, 0, 0, 0], aims: [0, 0] }
};

test('two aim rows after the people: title, Done / Not done, no face or reason; the points shown sum to the score', () => {
    for (const [name, end] of Object.entries(ENDS)) {
        const points = (n) => (n ? { points: n } : {});
        const el = C.buildPanel({
            available: true, score: end.score,
            rows: end.p.map((n, i) => ({ id: `s${i}`, mark: n ? 'right' : 'missed', reason: 'r', ...points(n) })),
            aims: [['The Order', end.aims[0]], ['The night', end.aims[1]]].map(([title, n]) => ({ id: title, title, mark: n ? 'right' : 'missed', ...points(n) }))
        });
        const rows = [...el.querySelectorAll('.co-row')];
        assert.equal(rows.length, 7, name);
        const aims = rows.slice(5);
        assert.deepEqual(aims.map((r) => r.querySelector('.co-name').textContent), ['The Order', 'The night']);
        assert.deepEqual(aims.map((r) => r.querySelector('.co-mark').textContent), end.aims.map((n) => (n ? 'Done' : 'Not done')));
        for (const r of aims) assert.equal(r.querySelector('.co-face, .co-reason'), null);
        const shown = [...el.querySelectorAll('.co-points')].map((n) => n.textContent);
        for (const t of shown) assert.match(t, /^\+\d+$/);
        assert.equal(shown.reduce((sum, t) => sum + Number(t), 0), end.score, name);
    }
});

test('no points when the player is shown no score', () => {
    window.breakEscapeConfig = { showEndScore: false };
    assert.equal(C.buildPanel({ rows: [{ id: 'a', mark: 'right', points: 14 }] }).querySelector('.co-points'), null);
});

test('a knocked-out innocent reads Wrong with the cross; an aim row shows the server\'s reason', () => {
    const el = C.buildPanel({
        rows: [{ id: 'a', mark: 'wrong', reason: 'r' }, { id: 'b', mark: 'missed', reason: 'r' }],
        aims: [{ id: 'all', title: 'The Order', mark: 'missed', reason: 'You knocked out someone outside the Order.' }]
    });
    const [wrong, missed] = [...el.querySelectorAll('.co-mark')];
    assert.equal(wrong.textContent, 'Wrong');
    assert.ok(wrong.classList.contains('co-mark-wrong'));
    assert.equal(wrong.querySelector('path').getAttribute('d'), missed.querySelector('path').getAttribute('d'));
    assert.equal(el.querySelector('.co-aim .co-reason').textContent, 'You knocked out someone outside the Order.');
});
