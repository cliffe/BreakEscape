// "any 3 of" key lines (topic clues plan A 2.6) on the icon board: the key's small "3 of" caption and the listed icons in
// order, the negated form, the sentence as the term's name, the word fallback when a listed clue has no icon, and the
// pure iconTerm shape. Setup copied from social-deduction-board-icons-view.test.mjs.
// Run with: node test/js/social-deduction-at-least-key.test.mjs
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

const dir = mkdtempSync(join(tmpdir(), 'social-deduction-at-least-key-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/intel-board/intel-board-minigame.js', 'minigames/intel-board/board-model.js',
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/icon-art.js', 'minigames/intel-board/casebook-entries.js', 'minigames/intel-board/deduction-book-view.js',
    'systems/social-deduction.js', 'systems/deduction-strings.js', 'systems/doom-model.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'utils/npc-headshot.js',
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


const OF = ['archive_pass', 'wants_codex', 'brass_key'];
const { iconTerm } = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')));

test('iconTerm: atLeast and not atLeast give a Term with n, caption, sentence and icons in order; no icon gives null', () => {
    const d = iconify(FX.A).deduction;
    const t = iconTerm(S0, d, { atLeast: { n: 2, of: OF } });
    assert.equal(t.kind, 'atLeast');
    assert.equal(t.caption, '2 of');
    assert.deepEqual(t.of.map((x) => x.clue), OF);
    assert.equal(t.alt, `any 2 of ${OF.map((c) => d.clues[c].label).join(', ')}`);
    assert.equal(t.clause, t.alt);
    const n = iconTerm(S0, d, { not: { atLeast: { n: 2, of: OF } } });
    assert.equal(n.kind, 'notAtLeast');
    assert.match(n.alt, /^fewer than 2 of /);
    delete d.clues.brass_key.icon;
    assert.equal(iconTerm(S0, d, { atLeast: { n: 2, of: OF } }), null);
});

test('the key draws "2 of" then the listed icons in order, named by the sentence; not atLeast reads "fewer than"', async () => {
    const f = iconify(FX.A, (d) => {
        d.profiles[2].rule = { atLeast: { n: 2, of: OF } };
        d.profiles[1].rule = { all: [{ has: 'archive_pass' }, { not: { atLeast: { n: 2, of: OF } } }] };
    });
    const { scene } = await open(pub(['a_okafor_pass'], null, f));
    const lines = [...scene.container.querySelectorAll('.ded-key-body .ded-keyline')];
    const term = lines[2].querySelector('.ded-term-atleast');
    assert.ok(term, 'an atLeast term');
    assert.equal(term.dataset.kind, 'atLeast');
    assert.equal(term.querySelector('.ded-times').textContent, '2 of');
    assert.equal(term.querySelector('.ded-times').getAttribute('aria-hidden'), 'true');
    assert.deepEqual([...term.querySelectorAll('.ded-keyframe')].map((k) => k.dataset.clueIcon), OF.map((c) => `ic-${c.replace(/_/g, '-')}`));
    assert.match(term.getAttribute('aria-label'), /^any 2 of /);
    assert.match(lines[2].getAttribute('aria-label'), /^Devotee: any 2 of /);
    const neg = lines[1].querySelector('.ded-term-not-atleast');
    assert.equal(neg.querySelector('.ded-times').textContent, 'fewer than 2 of');
});

test('a listed clue with no icon sends the board to the word view', async () => {
    const f = iconify(FX.A, (d) => { d.profiles[2].rule = { atLeast: { n: 2, of: OF } }; delete d.clues.wants_codex.icon; });
    const { scene } = await open(pub([], null, f));
    assert.ok(!scene.container.querySelector('.ded-icons'));
    assert.ok(scene.container.querySelector('.ded-profiles'));
});
