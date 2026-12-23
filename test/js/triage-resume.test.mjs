// Mid-round save for room triage workstations (backlog, minigame reuse review 2026-10-30).
// A workstation round survives a reload, a closed tab or a closed overlay through per-viewer
// localStorage only (as dusting-resume.test.mjs): keyed by game, desk, set and stage; holds only
// the player's own locked answers and the open message; a finished round, a Try again, a changed
// set and a Restart start clean; the episode runner keeps its own resume.
// Run with: node test/js/triage-resume.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'triage-resume-'));
cpSync(join(here, '../../public/break_escape/js'), join(root, 'js'), { recursive: true });
writeFileSync(join(root, 'package.json'), '{"type":"module"}');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};

const mem = new Map();
let storageThrows = false;
const fakeStorage = {
    getItem: (k) => { if (storageThrows) throw new Error('denied'); return mem.has(k) ? mem.get(k) : null; },
    setItem: (k, v) => { if (storageThrows) throw new Error('denied'); mem.set(k, String(v)); },
    removeItem: (k) => { if (storageThrows) throw new Error('denied'); mem.delete(k); },
    get length() { return mem.size; },
    key: (i) => [...mem.keys()][i] ?? null
};
Object.defineProperty(window, 'localStorage', { configurable: true, get: () => fakeStorage });
window.breakEscapeConfig = { gameId: 41 };
window.gameState = { globalVariables: { intro_done: true } };
window.stateSync = { syncConfirmed: async () => true };
window.eventDispatcher = { emit() {} };

const mod = (rel) => import(pathToFileURL(join(root, 'js', rel)).href);
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const starter = await mod('systems/triage-starter.js');
const { clearTriageRounds } = await mod('ui/session-restart-confirm.js');
const { startInboxTriageMinigame, triageProgressKey, RESUMED_NOTICE, TRIAGE_PROGRESS_INDEX, _resetTriageStarterForTests } = starter;

// The framework stub builds the real overlay from the starter's params, as MinigameFramework does.
let current = null;
window.MinigameFramework = {
    mainGameScene: {},
    currentMinigame: null,
    init() {},
    endMinigame() {},
    startMinigame(type, _c, params) {
        current?.cleanup?.();
        document.body.innerHTML = '';
        const container = document.createElement('div');
        document.body.appendChild(container);
        const scene = new InboxTriageMinigame(container, params);
        scene._sceneType = type;
        this.currentMinigame = scene;
        scene.init();
        scene.start();
        current = scene;
        return scene;
    }
};

const $ = (s, q) => s.container.querySelector(q);
const $$ = (s, q) => [...s.container.querySelectorAll(q)];
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const pick = (s, id) => click($(s, `.mail-row[data-id="${id}"]`));
function act(s, id, action) {
    pick(s, id);
    click($(s, `.tri-verdict[data-action="${action}"]`));
    click($(s, '.tri-confirm'));
}

const phish = (id) => ({ id, from: { name: 'IT Desk', address: 'it@tarrowbey.example' }, to: 'you@brightwell.example',
    subject: `Sign in now ${id}`, time: '09:10', body: 'Sign in.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: true, flags: ['lookalike_domain'] } });
const real = (id) => ({ id, from: { name: 'Marsh End', address: 'orders@marshend.example' }, to: 'you@brightwell.example',
    subject: `Order ${id}`, time: '09:00', body: 'Thanks.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: false, flags: [], whyFine: { default: 'A real supplier.' } } });
const makeSet = (over = {}) => ({
    id: 'desk_set', title: 'Desk', stage: 'training', scoringProfile: 'awareness', feedbackMode: 'immediate',
    headerPanel: 'off', glossary: 'closed', confirmPrompt: false, outcome: { setGlobalPrefix: 'desk_', passPercent: 0 },
    messages: [phish('p1'), real('r1'), phish('p2')], ...over
});

let SET = makeSet();
const desk = (id = 'desk_a') => ({ scenarioData: { id, name: 'Triage desk', minigameData: { triageSetId: SET.id } } });
function fresh(set = makeSet()) {
    mem.clear();
    storageThrows = false;
    _resetTriageStarterForTests();
    window.breakEscapeConfig = { gameId: 41 };
    window.gameState = { globalVariables: { intro_done: true } };
    SET = set;
    window.gameScenario = { social: { triageSets: [SET] } };
}
const open = (lockable = desk(), options = {}) => { startInboxTriageMinigame(lockable, options); return current; };
const savedKeys = () => [...mem.keys()].filter((k) => k !== TRIAGE_PROGRESS_INDEX);

test('a reload mid-round resumes with the answers given, on the open message, with one plain line', () => {
    fresh();
    let s = open();
    click($(s, '.tri-start'));
    act(s, 'p1', 'report');
    pick(s, 'p2'); // looking at p2, not yet answered
    s = open(); // the reload: a new overlay from the same desk
    assert.equal(s.answers.size, 1, 'the one answer is back');
    assert.equal(s.answers.get('p1').verdict, 'report');
    assert.ok($(s, '.tri-brief').hidden, 'brief skipped');
    assert.equal($(s, '.mail-row.selected')?.dataset.id, 'p2', 'on the message the player had open');
    const note = $(s, '.tri-resumed');
    assert.ok(note && note.textContent === RESUMED_NOTICE, 'one plain line says it was picked up');
    assert.equal($$(s, '.tri-resumed').length, 1);
    act(s, 'p2', 'report');
    assert.ok(!$(s, '.tri-resumed'), 'the line goes at the next answer');
});

test('a locked answer cannot be undone by reloading: it comes back locked', () => {
    fresh();
    let s = open();
    click($(s, '.tri-start'));
    act(s, 'r1', 'delete'); // a wrong call, feedback on screen
    s = open();
    pick(s, 'r1');
    assert.equal(s.answers.get('r1').verdict, 'delete', 'still the wrong call');
    assert.ok(!$(s, '.tri-verdict[data-action="trust"]'), 'no verdict buttons to answer again');
});

test('the save holds only the player\'s own answers and position: no truth, no unanswered content', () => {
    fresh();
    const s = open();
    click($(s, '.tri-start'));
    act(s, 'p1', 'report');
    pick(s, 'r1');
    const keys = savedKeys();
    assert.equal(keys.length, 1, 'one entry');
    assert.equal(keys[0], triageProgressKey(41, 'desk_a', 'desk_set', 'training'));
    const raw = mem.get(keys[0]);
    const o = JSON.parse(raw);
    assert.deepEqual(Object.keys(o).sort(), ['a', 'at', 'gk', 'set', 'sig', 't', 'v']);
    assert.equal(o.at, 'r1');
    assert.deepEqual(o.a.map((a) => a.id), ['p1']);
    for (const a of o.a) for (const k of Object.keys(a)) assert.ok(['id', 'verdict', 'action', 'flags', 'ms', 'unflagged', 'none', 'sheetless', 'rang'].includes(k), k);
    for (const bad of ['isPhish', 'truth', 'lookalike', 'Order r1', 'Sign in', 'marshend', 'p2', 'whyFine']) {
        assert.ok(!raw.includes(bad), `no "${bad}" in the save`);
    }
});

test('a finished round clears the save; Try again starts clean and then saves afresh', async () => {
    fresh(makeSet({ outcome: { setGlobalPrefix: 'desk_', passPercent: 100 } }));
    let s = open();
    click($(s, '.tri-start'));
    act(s, 'p1', 'trust'); act(s, 'r1', 'trust'); act(s, 'p2', 'trust'); // all wrong on the phish: fails
    click($(s, '.tri-next')); // See result
    assert.equal(s.step, 'result');
    assert.equal(savedKeys().length, 0, 'the result step clears the save');
    const again = $(s, '.tri-again');
    assert.ok(again, 'Try again is offered');
    click(again);
    assert.equal(s.step, 'brief');
    assert.equal(s.answers.size, 0);
    click($(s, '.tri-start'));
    act(s, 'p1', 'report');
    assert.equal(savedKeys().length, 1, 'the new round saves');
    s = open();
    assert.equal(s.answers.size, 1, 'and resumes the new round, not the old one');
    assert.equal(s.answers.get('p1').verdict, 'report');
    await new Promise((r) => setTimeout(r, 0));
});

test('reopening after finishing starts a fresh round at the brief', () => {
    fresh();
    let s = open();
    click($(s, '.tri-start'));
    act(s, 'p1', 'report'); act(s, 'r1', 'trust'); act(s, 'p2', 'report');
    click($(s, '.tri-next'));
    click($(s, '.tri-finish'));
    s = open();
    assert.equal(s.step, 'brief', 'brief shows');
    assert.equal(s.answers.size, 0);
    assert.ok(!$(s, '.tri-resumed'));
});

test('closing the overlay mid-round keeps it like a reload, and X does not ask first', () => {
    fresh();
    let s = open();
    click($(s, '.tri-start'));
    act(s, 'p1', 'report');
    s.requestClose();
    assert.ok(!s._closeAsk, 'no "close anyway?" step: nothing is lost');
    s = open();
    assert.equal(s.answers.size, 1, 'reopened, the round goes on');
});

test('the brief says answers are saved; with storage blocked it says a reload restarts, and nothing resumes', () => {
    fresh();
    let s = open();
    assert.match($(s, '.tri-brief-restart').textContent, /saved as you go/);
    storageThrows = true;
    s = open();
    assert.match($(s, '.tri-brief-restart').textContent, /restarts this round/);
    assert.equal(s.params.onProgress, null, 'no save hook without storage');
    click($(s, '.tri-start'));
    act(s, 'p1', 'report'); // must not throw
    s = open();
    assert.equal(s.step, 'brief');
});

test('keyed by game, desk and stage: another game, desk or player on this browser sees nothing', () => {
    fresh();
    const s = open(desk('desk_a'));
    click($(s, '.tri-start'));
    act(s, 'p1', 'report');
    assert.equal(open(desk('desk_b')).answers.size, 0, 'another desk with the same set starts clean');
    window.breakEscapeConfig = { gameId: 42 };
    assert.equal(open(desk('desk_a')).answers.size, 0, 'another game (another player\'s) starts clean');
    window.breakEscapeConfig = { gameId: 41 };
    assert.equal(open(desk('desk_a'), { stage: 'mission' }).answers.size, 0, 'another stage starts clean');
    assert.equal(open(desk('desk_a')).answers.size, 1, 'the same desk still resumes');
});

test('a changed set drops the save', () => {
    fresh();
    const s = open();
    click($(s, '.tri-start'));
    act(s, 'p1', 'report');
    SET = makeSet({ messages: [phish('p1'), real('r1'), phish('p2'), real('r9')] });
    window.gameScenario = { social: { triageSets: [SET] } };
    const s2 = open();
    assert.equal(s2.answers.size, 0);
    assert.equal(s2.step, 'brief');
    assert.equal(savedKeys().length, 0, 'the stale entry is gone');
});

test('Restart: Start over clears this game\'s rounds; a host reset (globals wiped) drops the save', () => {
    fresh();
    let s = open();
    click($(s, '.tri-start'));
    act(s, 'p1', 'report');
    mem.set(triageProgressKey(99, 'desk_a', 'desk_set', 'training'), '{"other":"game"}');
    mem.set(TRIAGE_PROGRESS_INDEX, JSON.stringify([...JSON.parse(mem.get(TRIAGE_PROGRESS_INDEX)), triageProgressKey(99, 'desk_a', 'desk_set', 'training')]));
    clearTriageRounds(41);
    assert.equal(open().answers.size, 0, 'Start over: fresh round');
    assert.ok(mem.has(triageProgressKey(99, 'desk_a', 'desk_set', 'training')), 'another game\'s round is kept');

    fresh();
    window.gameState.globalVariables = { intro_done: true, met_mentor: true, desk_unlocked: true };
    s = open();
    click($(s, '.tri-start'));
    act(s, 'p1', 'report');
    window.gameState.globalVariables = { intro_done: true }; // the reset put the globals back to the start
    s = open();
    assert.equal(s.answers.size, 0, 'a reset run starts clean');
});

test('Try the other set is not kept for this desk: reopening starts the desk\'s own set', () => {
    const other = makeSet({ id: 'desk_set_b', messages: [phish('q1'), real('q2')] });
    fresh(makeSet({ pairedWith: 'desk_set_b' }));
    window.gameScenario = { social: { triageSets: [SET, other] } };
    let s = open();
    click($(s, '.tri-start'));
    act(s, 'p1', 'report'); act(s, 'r1', 'trust'); act(s, 'p2', 'report');
    click($(s, '.tri-next'));
    click($(s, '.tri-other'));
    click($(s, '.tri-start'));
    act(s, 'q1', 'report');
    assert.equal(savedKeys().length, 0, 'nothing saved for the other set');
    s = open();
    assert.equal(s.set.id, 'desk_set');
    assert.equal(s.answers.size, 0);
});

test('the episode runner keeps its own resume: its hooks are used as given and nothing is stored here', () => {
    fresh();
    const got = [];
    let s = open(desk(), { onProgress: (a) => got.push(a.length) });
    assert.equal(s.params.restoreSelectedId, null);
    assert.equal(s.params.onOpenMessage, null);
    assert.equal(s.params.resumeNotice, null);
    click($(s, '.tri-start'));
    act(s, 'p1', 'report');
    assert.deepEqual(got, [1]);
    assert.equal(savedKeys().length, 0, 'no workstation save');
    s = open(desk(), { restoreAnswers: [{ id: 'p1', verdict: 'report', flags: [] }], onProgress() {} });
    assert.equal(s.answers.size, 1);
    assert.ok(!$(s, '.tri-resumed'), 'no workstation line under the runner');
});

test('a read-only check reopen does not resume', () => {
    fresh(makeSet({ stage: 'pre' }));
    window.gameState.globalVariables = { intro_done: true, desk_percent: 60, desk_reportRate: 50, desk_complete: true };
    const s = open();
    assert.equal(s.params.onProgress, null);
    assert.equal(s.step, 'result');
});
