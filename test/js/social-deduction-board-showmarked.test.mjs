// showMarked (BOARD_HINT_R1 build step 3): a per-mission board key, boolean or condition string, default true.
// It hides only the board's marked star; the solver, markedAtLeast and the debrief still read the clue's marked.
// Same jsdom harness as social-deduction-board.test.mjs.
// Run with: bin/test-js test/js/social-deduction-board-showmarked.test.mjs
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
const cssDir = join(root, 'public/break_escape/css');
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));

// The real files, copied with their relative layout into an ESM folder. deduction-view.js is loaded by
// import() and imports utils/npc-headshot.js statically, so both are on the list (§10.2).
const dir = mkdtempSync(join(tmpdir(), 'social-deduction-board-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/intel-board/intel-board-minigame.js', 'minigames/intel-board/board-model.js',
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/deduction-book-view.js', 'minigames/intel-board/icon-art.js', 'systems/doom-model.js',
    'systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'utils/npc-headshot.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><head></head><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
globalThis.Image = class { set src(v) { this._src = v; setTimeout(() => this.onerror?.(), 0); } get src() { return this._src; } };
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const ended = [];
window.stateSync = { sync: () => {} };
window.MinigameFramework = { currentMinigame: null, endMinigame(success, result) { ended.push({ success, result }); } };

const { IntelBoardMinigame } = await import(pathToFileURL(join(dir, 'minigames/intel-board/intel-board-minigame.js')));
const { deductionStrings } = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')));
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')));

const clone = (o) => JSON.parse(JSON.stringify(o));
const ALL = (k) => Object.keys(FX[k].intelFacts);

// ---------------------------------------------------------------- the stub runtime

/** A runtime stub (§5.5 "Runtime and board"): marks go to globals; the case view is held here. */
function stubRuntime(globals, caseView = {}) {
    const rt = {
        calls: [], writes: [], caseView,
        setMark(s, mark, opts = {}) {
            rt.calls.push(['setMark', s, mark, opts]);
            if (caseView.closed || caseView.verdicts?.[s]) return { ok: false, reason: 'locked' };
            const key = `ded_mark:${s}`;
            globals[key] = mark === 'undecided' ? null : { mark, profile: opts.profile || null, because: opts.because || [] };
            rt.writes.push(key);
            return { ok: true };
        },
        markSeen() { rt.calls.push(['markSeen']); },
        async submitFinal() { rt.calls.push(['submitFinal']); return rt.submitAnswer || { ok: true }; },
        async retryCall() { rt.calls.push(['retryCall']); return { ok: true }; },
        async declineRetry() { rt.calls.push(['declineRetry']); return { ok: true }; },
        finishDebrief() { rt.calls.push(['finishDebrief']); return Promise.resolve(); },
        getState() { return { case: caseView, truth: null, held: [], decidable: {}, finishEnds: rt.finishEnds }; }
    };
    return rt;
}

/** The browser's public view of fixture `k` with `held` earned (as in the model test). */
function pub(k, held = [], mutate) {
    const fx = clone(FX[k]);
    const social = { deduction: fx.deduction, people: fx.people, intelFacts: {} };
    for (const f of held) social.intelFacts[f] = fx.intelFacts[f];
    if (mutate) mutate(social);
    const globals = {};
    for (const f of held) globals[`se_intel_${f}`] = true;
    return { social, globals };
}

/** The reveal-merged social for the debrief, the server's stored per-suspect results included. */
function revealed(k, outcomes, mutate) {
    const fx = clone(FX[k]);
    const social = { deduction: fx.deduction, people: fx.people, intelFacts: fx.intelFacts };
    const held = ALL(k);
    social.deduction.reveal = { ...fx.reveal, suspects: {} };
    for (const [s, outcome] of Object.entries(outcomes)) {
        const ev = D.evaluateSuspect(s, held, fx.deduction, fx.intelFacts);
        const decided = ev.status !== 'undetermined';
        social.deduction.reveal.suspects[s] = { decided, deciders: decided ? D.heldDeciders(s, held, fx.deduction, fx.intelFacts) : [], settling: [], byCount: ev.byCount, outcome };
    }
    if (mutate) mutate(social);
    const globals = {};
    for (const f of held) globals[`se_intel_${f}`] = true;
    return { social, globals };
}

let current = null;
async function open({ social, globals, caseView = {}, params = {}, finishEnds }) {
    current?.cleanup();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    window.gameState = { globalVariables: globals };
    window.gameScenario = { social };
    const rt = stubRuntime(globals, caseView);
    rt.finishEnds = finishEnds;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new IntelBoardMinigame(container, { mode: 'deduction', runtime: rt, ...params });
    scene._sceneType = 'intel-board';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    await scene.deductionReady;
    current = scene;
    rt.scene = scene;
    return { scene, rt };
}

const text = (scene) => scene.container.textContent.replace(/\s+/g, ' ');
const card = (scene, id) => scene.container.querySelector(`.ded-card[data-suspect="${id}"]`);
const ctl = (scene, control, suspect) => scene.container.querySelector(`[data-control="${control}"]` + (suspect ? `[data-suspect="${suspect}"]` : ''));
const esc = () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
const tick = () => new Promise((r) => setTimeout(r, 0));
const S0 = deductionStrings({});
const finalB = (s) => { s.deduction.verdicts = { allowed: ['final'], when: 'final', reveal: 'end', finalCall: { requiresAll: false } }; };


// ---------------------------------------------------------------- showMarked

const HELD = ['a_okafor_carry_1', 'a_okafor_want', 'a_okafor_pass'];
const stars = (scene) => scene.container.querySelectorAll('.ded-cell-shown .ded-marked').length;
const bridgeMarked = (scene) => scene.getTestState().board.deduction.suspects.flatMap((s) => s.cells).filter((c) => c.state === 'shown' && c.marked).length;
const aria = (scene) => [...scene.container.querySelectorAll('.ded-cell-shown')].map((e) => e.getAttribute('aria-label') || '').join('|');
const withKey = (v, held = HELD) => pub('A', held, (s) => { if (v === undefined) delete s.deduction.showMarked; else s.deduction.showMarked = v; });

test('showMarked absent: the star shows exactly as before, and the bridge reports it', async () => {
    const { social, globals } = withKey(undefined);
    assert.equal('showMarked' in social.deduction, false);
    const { scene } = await open({ social, globals });
    assert.ok(stars(scene) > 0, 'marked cells show the star');
    assert.equal(stars(scene), bridgeMarked(scene));
    assert.match(aria(scene), /cult sign/);
    const t = withKey(true);
    const o = await open({ social: t.social, globals: t.globals });
    assert.equal(stars(o.scene), bridgeMarked(o.scene));
    assert.ok(stars(o.scene) > 0, 'true is the default');
});

test('showMarked false: no star, no markedLabel in the cells, and the bridge does not leak it', async () => {
    const { social, globals } = withKey(false);
    const { scene } = await open({ social, globals });
    assert.equal(stars(scene), 0);
    assert.equal(scene.container.querySelectorAll('.ded-marked').length, 0);
    assert.doesNotMatch(aria(scene), /cult sign/);
    assert.doesNotMatch(text(scene), /cult sign/);
    assert.equal(bridgeMarked(scene), 0, 'the test bridge reports no hidden marks');
    for (const s of scene.getTestState().board.deduction.suspects) for (const c of s.cells) assert.equal(c.marked, false);
    // the clue config still marks them: the solver and markedAtLeast read it
    assert.equal(social.deduction.clues.sigil_ring.marked, true);
});

test('showMarked false does not change the solver: model evaluation reads the clue config', async () => {
    const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')));
    const a = withKey(undefined, ALL('A'));
    const b = withKey(false, ALL('A'));
    const ma = M.buildDeductionModel(a.social, a.globals, {});
    const mb = M.buildDeductionModel(b.social, b.globals, {});
    const strip = (m) => JSON.stringify(m.suspects.map((s) => ({ id: s.id, mark: s.mark, decidable: s.decidable, found: s.found, cells: s.slots.flatMap((y) => y.cells).map(({ marked, ...r }) => r) })));
    assert.equal(strip(ma), strip(mb), 'only the star flag differs');
    const evalA = D.evaluateAll(new Set(D.heldFromGlobals(a.globals, a.social.intelFacts)), a.social.deduction, a.social.intelFacts);
    const evalB = D.evaluateAll(new Set(D.heldFromGlobals(b.globals, b.social.intelFacts)), b.social.deduction, b.social.intelFacts);
    assert.deepEqual(evalA, evalB);
});

test('showMarked as a condition flips mid-game when the global changes', async () => {
    const { social, globals } = withKey('globalVars.lodge_plain_read === true');
    const first = await open({ social, globals });
    assert.equal(stars(first.scene), 0, 'hidden while the global is unset');
    assert.equal(bridgeMarked(first.scene), 0);
    globals.lodge_plain_read = false;
    first.scene._deduction.render();
    assert.equal(stars(first.scene), 0, 'hidden while false');
    globals.lodge_plain_read = true;
    first.scene._deduction.render();
    assert.ok(stars(first.scene) > 0, 'shown once the global is true, same open board');
    assert.equal(stars(first.scene), bridgeMarked(first.scene));
    assert.match(aria(first.scene), /cult sign/);
    globals.lodge_plain_read = false;
    first.scene._deduction.render();
    assert.equal(stars(first.scene), 0, 'and hides again if it goes back');
});

test('showMarked hidden: a closed board always shows the star', async () => {
    for (const v of [false, 'globalVars.lodge_plain_read === true']) {
        const { social, globals } = withKey(v);
        const { scene } = await open({ social, globals, caseView: { closed: true, retry: 'used', disclosed: false, verdicts: {} }, params: { view: 'board' } });
        assert.ok(stars(scene) > 0, `closed board shows the star for showMarked ${JSON.stringify(v)}`);
        assert.equal(stars(scene), bridgeMarked(scene));
    }
});

test('showMarked save and resume: the read global survives a reload; unread stays hidden', async () => {
    const cond = 'globalVars.lodge_plain_read === true || globalVars.deduction_closed === true';
    const live = withKey(cond);
    const a = await open({ social: live.social, globals: live.globals });
    assert.equal(stars(a.scene), 0);
    live.globals.lodge_plain_read = true;                       // the handler's #set_global
    const saved = JSON.parse(JSON.stringify({ globals: live.globals, social: live.social }));   // state-sync round trip
    const b = await open({ social: saved.social, globals: saved.globals });                    // the reload
    assert.ok(stars(b.scene) > 0, 'star still shown after the reload');
    const fresh = withKey(cond);
    const c = await open({ social: fresh.social, globals: JSON.parse(JSON.stringify(fresh.globals)) });
    assert.equal(stars(c.scene), 0, 'a reload without the read stays hidden');
    // deduction_closed also opens it
    const d = withKey(cond);
    d.globals.deduction_closed = true;
    const e = await open({ social: d.social, globals: d.globals });
    assert.ok(stars(e.scene) > 0);
});

test('the bridge: hidden marks are not exposed even through the full test state', async () => {
    const { social, globals } = withKey('globalVars.lodge_plain_read === true');
    const { scene } = await open({ social, globals });
    const st = JSON.stringify(scene.getTestState());
    assert.doesNotMatch(st, /"marked":true/);
    assert.doesNotMatch(st, /cult sign/);
});
