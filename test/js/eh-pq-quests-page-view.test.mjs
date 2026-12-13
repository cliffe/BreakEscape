// Personal quests, slice 6b: the Quests page in jsdom (key, rows, ticks, stamps, no verdict radios) and the gauge line.
// Run with: node test/js/eh-pq-quests-page-view.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));

const dir = mkdtempSync(join(tmpdir(), 'social-deduction-board-icons-view-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/intel-board/intel-board-minigame.js', 'minigames/intel-board/board-model.js',
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/icon-art.js',
    'systems/social-deduction.js', 'systems/deduction-strings.js', 'systems/doom-model.js', 'utils/global-condition.js', 'utils/npc-headshot.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><head></head><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.Image = class { set src(v) { this._src = v; setTimeout(() => this.onerror?.(), 0); } get src() { return this._src; } };
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
window.stateSync = { sync: () => {} };
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };

const { IntelBoardMinigame } = await import(pathToFileURL(join(dir, 'minigames/intel-board/intel-board-minigame.js')));
const { deductionStrings } = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')));
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')));
const S0 = deductionStrings({});

const clone = (o) => JSON.parse(JSON.stringify(o));
const A = 'ded_a_';
const OKAFOR = ['a_okafor_pass', 'a_okafor_want', 'a_okafor_carry_1', 'a_okafor_carry_2'];

function iconify(fx, extra) {
    const f = clone(fx);
    const d = f.deduction;
    d.boardView = 'icons';
    for (const [c, def] of Object.entries(d.clues)) def.icon = `ic-${c.replace(/_/g, '-')}`;
    d.slots.forEach((y, i) => { y.icon = `slot-${i}`; y.short = `s${i}`; });
    if (extra) extra(d, f);
    return f;
}
function pub(held = [], mutate, fx = iconify(FX.A)) {
    const f = clone(fx);
    const social = { deduction: f.deduction, people: f.people, intelFacts: {} };
    for (const id of held) social.intelFacts[id] = f.intelFacts[id];
    if (mutate) mutate(social);
    const globals = {};
    for (const id of held) globals[`se_intel_${id}`] = true;
    return { social, globals };
}
function grant(scene, ...ids) {
    for (const id of ids) { scene.social.intelFacts[id] = FX.A.intelFacts[id]; window.gameState.globalVariables[`se_intel_${id}`] = true; }
}

function stubRuntime(globals, caseView = {}) {
    const rt = {
        calls: [], verdicts: {}, caseView,
        setMark(s, mark, opts = {}) {
            rt.calls.push(['setMark', s, mark, opts]);
            globals[`ded_mark:${s}`] = mark === 'undecided' ? null : { mark, profile: opts.profile || null, because: opts.because || [] };
            return { ok: true };
        },
        markDeducedSeen(sid) { rt.calls.push(['markDeducedSeen', sid]); if (globals[`ded_dseen:${sid}`] === true) return false; globals[`ded_dseen:${sid}`] = true; return true; },
        markSeen() {}, async submitFinal() { return { ok: true }; }, async retryCall() { return { ok: true }; }, async declineRetry() { return { ok: true }; },
        finishDebrief() { return Promise.resolve(); },
        lastVerdict(s) { return rt.verdicts[s] || null; },
        markTipSeen(tip) { rt.calls.push(['markTipSeen', tip]); if (globals['ded_tip:count'] === true) return false; globals['ded_tip:count'] = true; return true; },
        questSteps: () => rt.steps || null, refreshQuestSteps: async () => rt.steps || null,
        getState() { return { case: caseView, truth: null, held: [], decidable: {} }; }
    };
    return rt;
}

let current = null;
async function open({ social, globals, caseView = {}, params = {} }) {
    current?.cleanup?.();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    delete window.doomBar;
    window.gameState = { globalVariables: globals };
    window.gameScenario = { social };
    const rt = stubRuntime(globals, caseView);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new IntelBoardMinigame(container, { mode: 'deduction', runtime: rt, ...params });
    scene._sceneType = 'intel-board';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    await scene.deductionReady;
    current = scene;
    return { scene, rt };
}
const tick = () => new Promise((r) => setTimeout(r, 0));
const card = (scene, id) => scene.container.querySelector(`.ded-card[data-suspect="${A}${id}"]`);
const tiles = (scene, id) => [...card(scene, id).querySelectorAll('.ded-tile')];
const live = (scene) => scene.container.querySelector('.ded-live').textContent;
const key = (e, k) => e.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true }));
const esc = () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));


function questsFx(extra) {
    return iconify(FX.A, (d) => {
        d.gate = 2;
        d.tiers = [{ at: 0, label: 'Low water' }, { at: 50, label: 'Waking' }];
        d.quests = {};
        for (const s of ['venn', 'okafor', 'marsh']) d.quests[`${A}${s}`] = { title: `Job ${s}`, want: `Wants ${s} sorted`, room: 'lobby', item: 'key' };
        if (extra) extra(d);
    });
}
const V = `${A}venn`;
const O = `${A}okafor`;

test('the Quests page: key as two plain lines, a row per taken quest, no verdict radios, no count chips', async () => {
    const f = questsFx((d) => { d.guiltyCount = 2; d.nudge = 'summary'; });
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    globals[`pq_${V}_taken`] = true; globals[`pq_${O}_taken`] = true; globals.pq_gate_count = 1;
    const { scene, rt } = await open({ social, globals, caseView: { quests: [] } });
    const q = scene.container.querySelector('.ded-quests');
    assert.ok(q);
    assert.deepEqual([...q.querySelectorAll('.ded-qrow')].map((r) => r.dataset.quest), [V, O]);
    assert.equal(q.querySelector('[data-control="quest-gate"]').textContent, 'Members who trust you: 1 of 2');
    assert.equal(scene.container.querySelector('.ded-key-body').textContent.includes('Two marks: in the circle. Three clean: cleared.'), true);
    assert.ok(scene.container.querySelector('.ded-key-body').textContent.includes('One mark proves nothing.'));
    assert.equal(scene.container.querySelectorAll('.ded-marks, [data-control^="mark-"]').length, 0);
    assert.equal(scene.container.querySelectorAll('[data-control="guilty-count"], [data-control="ready-chip"]').length, 0);
    assert.equal(q.querySelectorAll('.ded-qstamp').length, 0);
    // phone fold: a header button; closed by default with nothing ready, and a click opens it
    const tg = q.querySelector('[data-control="quests-toggle"]');
    assert.ok(tg);
    assert.equal(tg.getAttribute('aria-expanded'), 'false');
    assert.equal(tg.textContent, 'Quests (2 open)'); // the folded button still says how many are waiting
    click(tg);
    assert.equal(scene.container.querySelector('.ded-quests').classList.contains('is-open'), true);
    // the choice survives a re-render, and a second click folds it again
    scene._deduction.render();
    assert.equal(scene.container.querySelector('.ded-quests').classList.contains('is-open'), true);
    click(scene.container.querySelector('[data-control="quests-toggle"]'));
    assert.equal(scene.container.querySelector('.ded-quests').classList.contains('is-open'), false);
    assert.ok(rt);
});

test('ticks arrive from the runtime; stamps appear on the row after the player acts; reveal adds In the circle', async () => {
    const f = questsFx();
    const { social, globals } = pub([], null, f);
    globals[`pq_${V}_taken`] = true;
    const { scene, rt } = await open({ social, globals, caseView: { quests: [] } });
    rt.steps = { [V]: [true, true] };
    window.inventory = { items: [{ scenarioData: { id: 'key', type: 'key' } }] };
    scene._deduction.render();
    const row = () => scene.container.querySelector(`.ded-qrow[data-quest="${V}"]`);
    assert.equal(row().dataset.state, 'ready');
    assert.equal(row().querySelectorAll('.ded-qtick.is-on').length, 2);
    assert.equal(row().querySelector('.ded-qtick').textContent, ''); // a tick image, never an X (X means close)
    window.inventory = { items: [] };
    scene._deduction.render();
    assert.equal(row().dataset.state, 'open'); // both steps done but the item is not carried
    window.inventory = { items: [{ scenarioData: { id: 'key' } }] };
    scene._deduction.render();
    globals[`pq_${V}_handed`] = true;
    scene._deduction.render();
    assert.deepEqual([...row().querySelectorAll('.ded-qstamp')].map((x) => x.textContent), ['Helped']);
    globals[`pq_${V}_revealed`] = true;
    scene._deduction.render();
    assert.deepEqual([...row().querySelectorAll('.ded-qstamp')].map((x) => x.textContent), ['In the circle']);
});

test('a case without quests draws the usual key, marks and no page', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    assert.ok(!scene.container.querySelector('.ded-quests'));
    assert.ok(scene.container.querySelector('.ded-marks'));
    assert.ok(scene.container.querySelector('.ded-keyline'));
});
