// Personal quests, slice 6b: the Quests page in jsdom (key, rows, ticks, stamps, no verdict radios) and the gauge line.
// Run with: node test/js/eh-pq-quests-page-view.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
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
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/deduction-book-view.js', 'minigames/intel-board/icon-art.js',
    'systems/social-deduction.js', 'systems/deduction-strings.js', 'systems/doom-model.js', 'utils/global-condition.js', 'utils/parse-literal.js','utils/npc-headshot.js',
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
    assert.equal(q.querySelector('[data-control="quest-gate"]').textContent, 'Members who trust you: 1 (2 opens the way down)');
    assert.equal(scene.container.querySelector('.ded-key-body').textContent.includes('Two signs: in on it. Three ruled out: cleared.'), true);
    assert.ok(scene.container.querySelector('.ded-key-body').textContent.includes('One sign proves nothing.'));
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
    assert.equal(row().querySelector('.ded-qdeparted'), null);
    globals[`pq_${V}_seen`] = true;
    scene._deduction.render();
    assert.equal(row().querySelector('.ded-qdeparted').textContent, 'Gone below to join the rite.');
});

test('a case without quests draws the usual key, marks and no page', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    assert.ok(!scene.container.querySelector('.ded-quests'));
    assert.ok(scene.container.querySelector('.ded-marks'));
    assert.ok(scene.container.querySelector('.ded-keyline'));
});

// ---- casebook legend, tappable header icons, the signs-panel mark line, quest step labels, the closed hand-in row
const LEGEND_STRINGS = {
    legendHeading: 'What the icons mean', legendStar: 'Star: a mark.', legendMail: 'Mail: what each member did with the post.', legendNew: 'New: found since you last looked.',
    keyMark: 'A mark is a find with a star on it.'
};

test('legend on: a visible legend, tappable header icons that pin a caption, and the mark line in the signs panel', async () => {
    const f = questsFx((d) => { d.strings = { ...LEGEND_STRINGS }; });
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    const { scene } = await open({ social, globals, caseView: { quests: [] } });
    const lg = scene.container.querySelector('[data-control="legend"]');
    assert.ok(lg);
    assert.equal(lg.querySelector('.ded-legend-heading').textContent, 'What the icons mean');
    assert.ok(lg.querySelectorAll('.ded-legend-row').length >= 2);
    assert.deepEqual([...lg.querySelectorAll('.ded-legend-note')].map((n) => n.textContent), [LEGEND_STRINGS.legendStar, LEGEND_STRINGS.legendMail, LEGEND_STRINGS.legendNew]);
    const keyText = scene.container.querySelector('.ded-key-body').textContent;
    assert.ok(keyText.includes(LEGEND_STRINGS.keyMark));
    assert.ok(keyText.includes('One sign proves nothing.')); // the existing lines stay
    const btns = scene.container.querySelectorAll('.ded-colhead [data-control="supply-tip"]');
    assert.ok(btns.length >= 3);
    assert.equal(scene.container.querySelector('[data-control="supply-caption"]'), null);
    click(btns[0]);
    const cap = scene.container.querySelector('[data-control="supply-caption"]');
    assert.ok(cap && cap.textContent.length > 2);
    assert.ok(!/ 0 of 0/.test(cap.textContent), 'a kind with no declared count does not say "0 of 0"');
    const capKey = scene.container.querySelector('.ded-key [data-control="supply-caption-key"]');
    assert.ok(capKey && capKey.textContent === cap.textContent, 'the phone sheet carries the same caption (CSS shows one of the two)');
    assert.equal(cap.querySelector('[data-control="supplypop-close"]').textContent, 'X');
    assert.equal(scene.container.querySelector('.ded-colhead [data-control="supply-tip"]').getAttribute('aria-expanded'), 'true');
    click(scene.container.querySelector('.ded-colhead [data-control="supply-tip"]')); // a second tap closes it
    assert.equal(scene.container.querySelector('[data-control="supply-caption"]'), null);
    click(scene.container.querySelector('.ded-colhead [data-control="supply-tip"]'));
    click(scene.container.querySelector('[data-control="supplypop-close"]'));
    assert.equal(scene.container.querySelector('[data-control="supply-caption"]'), null);
});

test('legend off (default): no legend, header icons stay plain images, no mark line', async () => {
    const f = questsFx();
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    const { scene } = await open({ social, globals, caseView: { quests: [] } });
    assert.equal(scene.container.querySelector('[data-control="legend"]'), null);
    assert.equal(scene.container.querySelectorAll('[data-control="supply-tip"]').length, 0);
    assert.ok(scene.container.querySelectorAll('.ded-colhead .ded-supply[role="img"]').length >= 3);
    assert.ok(!scene.container.querySelector('.ded-key-body').textContent.includes('A mark is'));
});

test('quest step labels render per step; a step without a label shows no line', async () => {
    const f = questsFx((d) => { d.quests[V].stepLabels = ['Sign in at the desk', '']; d.quests[O].stepLabels = ['Read the log', 'Ask the porter']; });
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    globals[`pq_${V}_taken`] = true; globals[`pq_${O}_taken`] = true;
    const { scene, rt } = await open({ social, globals, caseView: { quests: [] } });
    rt.steps = { [V]: [true, false], [O]: [false, false] };
    scene._deduction.render();
    const rowV = scene.container.querySelector(`.ded-qrow[data-quest="${V}"]`);
    assert.deepEqual([...rowV.querySelectorAll('.ded-qstep-text')].map((x) => x.textContent), ['Sign in at the desk']);
    assert.equal(rowV.querySelector('.ded-qstep').classList.contains('is-on'), true);
    const rowO = scene.container.querySelector(`.ded-qrow[data-quest="${O}"]`);
    assert.deepEqual([...rowO.querySelectorAll('.ded-qstep-text')].map((x) => x.textContent), ['Read the log', 'Ask the porter']);
    assert.equal(rowO.querySelectorAll('.ded-qstep.is-on').length, 0);
});

test('no step labels authored: the row renders as before (no step list)', async () => {
    const f = questsFx();
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    globals[`pq_${V}_taken`] = true;
    const { scene } = await open({ social, globals, caseView: { quests: [] } });
    assert.equal(scene.container.querySelectorAll('.ded-qsteps').length, 0);
});

test('"Ready to hand over. You cannot take it back." shows only while the hand-in is open (not once the case is closed)', async () => {
    const f = questsFx();
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    globals[`pq_${V}_taken`] = true;
    window.inventory = { items: [{ scenarioData: { id: 'key' } }] };
    const first = await open({ social, globals, caseView: { quests: [] } });
    first.rt.steps = { [V]: [true, true] };
    first.scene._deduction.render();
    assert.ok(first.scene.container.querySelector(`.ded-qrow[data-quest="${V}"] .ded-qready`).textContent.includes('cannot take it back'));
    const closed = await open({ social, globals, caseView: { quests: [], closed: true } });
    closed.rt.steps = { [V]: [true, true] };
    closed.scene._deduction.render();
    const row = closed.scene.container.querySelector(`.ded-qrow[data-quest="${V}"]`);
    assert.ok(!row.textContent.includes('cannot take it back'));
    assert.equal(row.dataset.state, 'closed');
});

// vish R1 n4: closedText through the real Quests page (questsSection in deduction-icon-view.js). Markup in it stays text:
// the row's ready line has no element children, and the hostile tag is not in the DOM anywhere.
test('a closedBy row shows closedText as plain text through the real Quests page', async () => {
    const hostile = 'Gone <img src=x onerror="window.__pwned=1"><b>now</b>';
    const f = questsFx((d) => { d.quests[V].closedBy = 'venn_gone'; d.quests[V].closedText = hostile; });
    const { social, globals } = pub([], null, f);
    globals[`pq_${V}_taken`] = true; globals.venn_gone = true;
    const { scene } = await open({ social, globals, caseView: { quests: [] } });
    const row = scene.container.querySelector(`.ded-qrow[data-quest="${V}"]`);
    assert.ok(row, 'the row is drawn');
    assert.equal(row.dataset.state, 'closed');
    const line = row.querySelector('.ded-qready');
    assert.ok(line, 'the closed line is drawn');
    assert.equal(line.textContent, hostile);
    assert.equal(line.children.length, 0, 'no element children: written with textContent');
    assert.equal(scene.container.querySelectorAll('.ded-quests img, .ded-quests b').length, 0);
    await tick();
    assert.equal(window.__pwned, undefined);
});

test('a closed row strikes an unticked step and reads closed; a ticked step stays ticked; an open row is unchanged', async () => {
    const f = questsFx((d) => {
        d.quests[V].stepLabels = ['Sign in at the desk', 'Ask the porter'];
        d.quests[V].closedBy = 'venn_gone';
        d.quests[V].closedText = 'That chance is gone.';
        d.quests[O].stepLabels = ['Read the log', 'Ask the porter'];
    });
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    globals[`pq_${V}_taken`] = true; globals[`pq_${O}_taken`] = true; globals.venn_gone = true;
    const { scene, rt } = await open({ social, globals, caseView: { quests: [] } });
    rt.steps = { [V]: [true, false], [O]: [true, false] };
    scene._deduction.render();
    const rowV = scene.container.querySelector(`.ded-qrow[data-quest="${V}"]`);
    assert.equal(rowV.dataset.state, 'closed');
    const ticksV = [...rowV.querySelectorAll('.ded-qtick')];
    assert.equal(ticksV[0].classList.contains('is-on'), true);
    assert.equal(ticksV[0].classList.contains('is-closed'), false);
    assert.equal(ticksV[0].textContent, '');
    assert.equal(ticksV[1].classList.contains('is-on'), false);
    assert.equal(ticksV[1].classList.contains('is-closed'), true);
    assert.equal(ticksV[1].textContent, '-');
    const stepsV = [...rowV.querySelectorAll('.ded-qstep')];
    assert.equal(stepsV[0].classList.contains('is-on'), true);
    assert.equal(stepsV[0].classList.contains('is-closed'), false);
    assert.equal(stepsV[0].querySelector('.ded-qstep-mark').textContent, '');
    assert.match(stepsV[0].querySelector('.ded-qstep-mark img').getAttribute('src'), /mark-tick\.png$/);
    assert.equal(stepsV[0].querySelector('.ded-sr').textContent.trim(), 'done');
    assert.equal(stepsV[1].classList.contains('is-on'), false);
    assert.equal(stepsV[1].classList.contains('is-closed'), true);
    assert.equal(stepsV[1].querySelector('.ded-qstep-mark').textContent, '-');
    assert.equal(stepsV[1].querySelector('.ded-sr').textContent.trim(), 'closed');
    const rowO = scene.container.querySelector(`.ded-qrow[data-quest="${O}"]`);
    assert.equal(rowO.dataset.state, 'open');
    const ticksO = [...rowO.querySelectorAll('.ded-qtick')];
    assert.equal(ticksO[0].classList.contains('is-on'), true);
    assert.equal(ticksO[1].classList.contains('is-closed'), false);
    assert.equal(ticksO[1].textContent, '');
    const stepsO = [...rowO.querySelectorAll('.ded-qstep')];
    assert.equal(stepsO[1].classList.contains('is-closed'), false);
    assert.equal(stepsO[1].querySelector('.ded-qstep-mark').textContent, 'o');
    assert.equal(stepsO[1].querySelector('.ded-sr').textContent.trim(), 'to do');
});

test('a handed Helped row with an unticked held step shows no strike and no closed mark', async () => {
    const f = questsFx((d) => { d.quests[V].stepLabels = ['Sign in at the desk', 'Keep the key']; });
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    globals[`pq_${V}_taken`] = true; globals[`pq_${V}_handed`] = true;
    const { scene, rt } = await open({ social, globals, caseView: { quests: [V] } });
    rt.steps = { [V]: [true, false] };
    scene._deduction.render();
    const row = scene.container.querySelector(`.ded-qrow[data-quest="${V}"]`);
    assert.equal(row.dataset.state, 'closed');
    assert.deepEqual([...row.querySelectorAll('.ded-qstamp')].map((x) => x.textContent), ['Helped']);
    const ticks = [...row.querySelectorAll('.ded-qtick')];
    assert.equal(ticks[0].classList.contains('is-on'), true);
    assert.equal(ticks[1].classList.contains('is-closed'), false);
    assert.equal(ticks[1].textContent, '');
    const steps = [...row.querySelectorAll('.ded-qstep')];
    assert.equal(steps[1].classList.contains('is-closed'), false);
    assert.equal(steps[1].querySelector('.ded-qstep-mark').textContent, 'o');
    assert.equal(steps[1].querySelector('.ded-sr').textContent.trim(), 'to do');
});
