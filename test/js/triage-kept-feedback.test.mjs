// A reopened check redraws the feedback on each message from the learner's own choices, kept in
// this browser only. The saved percent and report rate come from the server and are never changed.
// Run with: node test/js/triage-kept-feedback.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'triage-kept-'));
cpSync(join(here, '../../public/break_escape/js'), join(root, 'js'), { recursive: true });
writeFileSync(join(root, 'package.json'), '{"type":"module"}');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};

const mem = new Map();
let broken = null; // null, 'all' (blocked) or 'write' (full)
const fakeStorage = {
    getItem: (k) => { if (broken === 'all') throw new Error('denied'); return mem.get(k) ?? null; },
    setItem: (k, v) => { if (broken) throw new Error('quota'); mem.set(k, String(v)); },
    removeItem: (k) => { if (broken === 'all') throw new Error('denied'); mem.delete(k); }
};
Object.defineProperty(window, 'localStorage', { configurable: true, get: () => fakeStorage });
window.stateSync = { syncConfirmed: async () => true };
window.eventDispatcher = { emit() {} };

const mod = (rel) => import(pathToFileURL(join(root, 'js', rel)).href);
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const starter = await mod('systems/triage-starter.js');
const { clearTriageRounds } = await mod('ui/session-restart-confirm.js');

let scene = null;
window.MinigameFramework = {
    mainGameScene: {},
    currentMinigame: null,
    init() {},
    endMinigame() {},
    startMinigame(type, _c, params) {
        scene?.cleanup?.();
        document.body.innerHTML = '';
        const container = document.createElement('div');
        document.body.appendChild(container);
        scene = new InboxTriageMinigame(container, params);
        this.currentMinigame = scene;
        scene.init();
        scene.start();
        return scene;
    }
};

const SET = {
    id: 'check_set', title: 'Final check', stage: 'post', feedbackMode: 'end', scoringProfile: 'awareness',
    outcome: { setGlobalPrefix: 'aw_{stage}_' },
    messages: [
        { id: 'm1', from: 'a@example.test', subject: 'Invoice', body: 'SECRETBODY pay now',
            truth: { isPhish: true, correct: 'report', flags: ['urgency'], perFlagNote: { urgency: 'It rushes you.' } } },
        { id: 'm2', from: 'b@example.test', subject: 'Rota', body: 'Next week',
            truth: { isPhish: false, correct: 'trust', whyFine: { default: 'Expected from your team.' } } }
    ]
};
const KEY = starter.triageChoicesKey(7, 'check_set', 'post');
const NOT_KEPT = 'Feedback on each message is not kept on this device.';
const $ = (q) => scene.container.querySelector(q);
const $$ = (q) => [...scene.container.querySelectorAll(q)];

function game(id = 7, globals = {}) {
    window.breakEscapeConfig = { gameId: id };
    window.gameState = { globalVariables: globals };
    return globals;
}
function open(set = SET, options = {}) {
    starter._resetTriageStarterForTests();
    starter.startInboxTriageMinigame({ scenarioData: { id: 'desk' } }, { set, ...options });
    return scene;
}
/** Answer both messages and reach the result, as the buttons do. */
async function finish() {
    scene._start();
    scene._lockAnswer('m1', { id: 'm1', verdict: 'report', flags: ['urgency'], ms: 900 });
    scene._lockAnswer('m2', { id: 'm2', verdict: 'trust', flags: [], ms: 900, unflagged: true });
    scene._finishSort();
    await new Promise((r) => setTimeout(r, 0));
}
async function fresh() {
    mem.clear(); broken = null;
    const globals = game();
    open();
    await finish();
    return globals;
}

test('1: a reopen redraws a card per message and leaves the saved figures alone', async () => {
    const globals = await fresh();
    const saved = JSON.stringify(globals);
    open();
    assert.equal(scene.step, 'result');
    assert.equal($$('.tri-kept .tri-review-card').length, 2);
    assert.match($('.tri-kept').textContent, /It rushes you\./);
    assert.equal($('.tri-score').textContent, `${globals.aw_post_percent}%`);
    assert.equal($('.tri-not-kept'), null);
    assert.equal(JSON.stringify(globals), saved);
});

test('1: choices that do not score to the saved result give the one line', async () => {
    const globals = await fresh();
    globals.aw_post_percent = 3;
    open();
    assert.equal($('.tri-not-kept').textContent, NOT_KEPT);
    assert.equal($$('.tri-review-card').length, 0);
    assert.equal($('.tri-score').textContent, '3%');
    assert.equal(globals.aw_post_percent, 3);
});

test('2: only choices and ticks are stored, under the game, and another game sees none', async () => {
    const globals = await fresh();
    const text = mem.get(KEY);
    assert.doesNotMatch(text, /SECRETBODY|example\.test|Invoice|percent|"ms"|score/);
    assert.deepEqual(JSON.parse(text).a[0], { id: 'm1', verdict: 'report', flags: ['urgency'] });
    game(8, { ...globals });
    open();
    assert.equal($('.tri-not-kept').textContent, NOT_KEPT);
});

test('2: with no game id nothing is stored', async () => {
    mem.clear(); game(null);
    open();
    await finish();
    assert.equal([...mem.keys()].some((k) => k.startsWith(starter.TRIAGE_CHOICES_PREFIX)), false);
});

test('3: a new attempt and a Restart clear them; one entry per game', async () => {
    await fresh();
    assert.equal([...mem.keys()].filter((k) => k === KEY).length, 1);
    game(); open(); // the server has no result: a new attempt
    assert.equal(mem.has(KEY), false);
    await finish();
    assert.equal(mem.has(KEY), true);
    clearTriageRounds(7);
    assert.equal(mem.has(KEY), false);
});

test('4: blocked, full or damaged storage gives the fallback and no error', async () => {
    for (const mode of ['all', 'write']) {
        mem.clear(); broken = mode;
        game();
        open();
        await finish();
        open();
        assert.equal($('.tri-not-kept').textContent, NOT_KEPT, mode);
    }
    for (const bad of ['{oops', '{"v":1,"set":"check_set","a":[null]}', 'null']) {
        await fresh();
        mem.set(KEY, bad);
        open();
        assert.equal($('.tri-not-kept').textContent, NOT_KEPT, bad);
    }
});

test('End check: a reopen offers no ring-back the learner did not make', async () => {
    const set = { ...SET, messages: [SET.messages[0], { ...SET.messages[1], kind: 'call', callback: {
        prompt: 'Which number?', options: [{ id: 'dir', number: '1000', label: 'Directory', answer: { text: 'Yes, that was us.' } }] } }] };
    mem.clear(); broken = null; game();
    open(set);
    await finish();
    open(set);
    assert.equal($$('.tri-kept .tri-review-card').length, 2);
    assert.equal($('.tri-callback'), null);
});

test('5: another set or stage launched in the game leaves the entry; Restart clears them all', async () => {
    await fresh();
    const kept = mem.get(KEY);
    const other = { ...SET, id: 'other_set' };
    const otherKey = starter.triageChoicesKey(7, 'other_set', 'post');
    game(); open(other);
    assert.equal(mem.get(KEY), kept);
    await finish();
    assert.equal(mem.has(otherKey), true);
    game(); open(SET, { stage: 'training' });
    game(); open(SET, { stage: 'pre' });
    assert.equal(mem.get(KEY), kept);
    game(); open(other); // a new attempt of the other set only
    assert.equal(mem.has(otherKey), false);
    assert.equal(mem.get(KEY), kept);
    await finish();
    clearTriageRounds(7);
    assert.equal(mem.has(KEY), false);
    assert.equal(mem.has(otherKey), false);
});

test('6: a runner check (options.set with its own onProgress) keeps and redraws the feedback', async () => {
    mem.clear(); broken = null; game();
    const runner = { skin: 'awareness', answersRecorded: true, episodeTrims: true, restoreAnswers: null, onProgress: () => {} };
    open(SET, runner);
    await finish();
    assert.equal(mem.has(KEY), true);
    open(SET, runner);
    assert.equal(scene.step, 'result');
    assert.equal($$('.tri-kept .tri-review-card').length, 2);
    assert.equal($('.tri-not-kept'), null);
});
