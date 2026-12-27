// View test for the hearsay pencils on the icon board and the lie lines in the debrief (mistakes-cost plan slice B, review m2):
// the real icon view and debrief view in jsdom, on the test_mistakes_cost_info scenario. The pencils carry data-state and a
// visible state word; the debrief draws a heading over its lie lines; counts alone settle nothing and false-about-the-guilty items read right.
// Run with: bin/test-js test/js/social-deduction-hearsay-view.test.mjs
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
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/deduction-book-view.js', 'minigames/intel-board/icon-art.js',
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
const { renderDebrief } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-view.js')));
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')));
const scen = JSON.parse(readFileSync(join(root, 'scenarios/test_mistakes_cost_info/scenario.json.erb'), 'utf8').replace(/^<%#.*%>\n/, ''));
const clone = (o) => JSON.parse(JSON.stringify(o));
const g = (...ids) => Object.fromEntries(ids.map((i) => [`se_intel_${i}`, true]));
const H_TRUE = 'mci_hs_ada_tattoo';
const H_FALSE = 'mci_hs_ben_hall';
const social = (extra) => { const s = clone(scen.social); if (extra) extra(s); return s; };
function stubRuntime(globals, caseView = {}) {
    const rt = {
        calls: [], verdicts: {}, caseView,
        setMark(s, mark, opts = {}) {
            rt.calls.push(['setMark', s, mark, opts]);
            globals[`ded_mark:${s}`] = mark === 'undecided' ? null : { mark, profile: opts.profile || null, because: opts.because || [] };
            return { ok: true };
        },
        markDeducedSeen(sid) { rt.calls.push(['markDeducedSeen', sid]); if (globals[`ded_dseen:${sid}`] === true) return false; globals[`ded_dseen:${sid}`] = true; return true; },
        markHearsayStruck() { rt.calls.push(['markHearsayStruck']); if (globals.ded_hs_struck === true) return false; globals.ded_hs_struck = true; return true; },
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
const pencils = (scene) => [...scene.container.querySelectorAll('.ded-hs')].map((e) => ({
    fact: e.dataset.fact, state: e.dataset.state, word: e.querySelector('.ded-hs-word')?.textContent, cap: e.querySelector('.ded-hs-cap')?.textContent,
    cls: e.className, owner: e.closest('.ded-card')?.dataset.suspect
}));

test('the board draws a pencil per held item under its suspect, with data-state and a visible state word', async () => {
    const { scene } = await open({ social: social(), globals: g(H_TRUE, H_FALSE) });
    const p = pencils(scene);
    assert.equal(p.length, 2);
    const ben = p.find((x) => x.fact === H_FALSE);
    assert.equal(ben.state, 'pencil');
    assert.equal(ben.word, 'Unconfirmed');
    assert.equal(ben.owner, 'mci_ben');
    assert.match(ben.cap, /Heard from Ada Quill/);
    assert.ok(/ded-hs-pencil/.test(ben.cls));
    assert.equal(p.find((x) => x.fact === H_TRUE).owner, 'mci_ada');
});

test('struck and inked by a cell read as WRONG / CONFIRMED words; a count alone leaves the claim unconfirmed', async () => {
    let r = await open({ social: social(), globals: g(H_TRUE, H_FALSE, 'mci_ben_where', 'mci_ada_sign_1') });
    let p = pencils(r.scene);
    assert.deepEqual([p.find((x) => x.fact === H_FALSE).state, p.find((x) => x.fact === H_FALSE).word], ['struck', 'Wrong']);
    assert.deepEqual([p.find((x) => x.fact === H_TRUE).state, p.find((x) => x.fact === H_TRUE).word], ['inked', 'Confirmed']);
    // never by count: Ada's register takes the only in_hall, but Ben's hall item stays pencilled until a tile of his own
    // is held (hearsay deal, 346786841a)
    r = await open({ social: social(), globals: g(H_FALSE, 'mci_ada_where') });
    p = pencils(r.scene);
    assert.deepEqual([p.find((x) => x.fact === H_FALSE).state, p.find((x) => x.fact === H_FALSE).word], ['pencil', 'Unconfirmed']);
});

test('a false item about the guilty suspect and a true item about the innocent one read by the same rule', () => {
    const s = social((x) => {
        x.intelFacts.mci_hs_ada_terrace = { text: 'Ben Rowe says Ada Quill was on the terrace all evening.', label: 'Ben says: Ada was on the terrace', subject: 'mci_ada', source: 'mci_ben', hearsay: { suspect: 'mci_ada', clue: 'on_terrace', slot: 'where', source: 'mci_ben' } };
        x.intelFacts.mci_hs_ben_terrace = { text: 'Ada Quill says Ben Rowe was on the terrace all evening.', label: 'Ada says: Ben was on the terrace', subject: 'mci_ben', source: 'mci_ada', hearsay: { suspect: 'mci_ben', clue: 'on_terrace', slot: 'where', source: 'mci_ada' } };
    });
    const gl = g('mci_hs_ada_terrace', 'mci_hs_ben_terrace', 'mci_ada_where', 'mci_ben_where');
    const m = M.buildDeductionModel(s, gl, {});
    const st = (id, f) => m.suspects.find((x) => x.id === id).hearsay.find((x) => x.fact === f).state;
    assert.equal(st('mci_ada', 'mci_hs_ada_terrace'), 'struck'); // false about the guilty
    assert.equal(st('mci_ben', 'mci_hs_ben_terrace'), 'inked'); // true about the innocent
});

test('the debrief draws a heading over the lie lines, then one .ded-lie line per false item held', () => {
    const dm = M.buildDebriefModel(social(), g(H_TRUE, H_FALSE), { closed: true });
    const root = document.createElement('div');
    renderDebrief(root, dm, { S: dm.S || M.deductionStrings?.({}) || {}, finish() {} });
    const lies = [...root.querySelectorAll('.ded-lie')];
    assert.equal(lies.length, 1);
    assert.equal(lies[0].dataset.fact, H_FALSE);
    assert.match(lies[0].textContent, /Ada Quill says Ben Rowe was in the hall all evening\. That was wrong\./);
    const heading = root.querySelector('.ded-lies-heading');
    assert.ok(heading, 'a lies heading');
    assert.equal(heading.textContent, dm.headings.hearsay);
    assert.ok(heading.compareDocumentPosition(lies[0]) & window.Node.DOCUMENT_POSITION_FOLLOWING);
    // no lie, no heading
    const dm2 = M.buildDebriefModel(social(), g(H_TRUE), { closed: true });
    const r2 = document.createElement('div');
    renderDebrief(r2, dm2, { S: dm.S || {}, finish() {} });
    assert.equal(r2.querySelector('.ded-lies-heading'), null);
});

test('an item may carry its own debriefText for the past-tense line, read from the reveal only (MCI B R2 M1)', () => {
    const line = 'Ada told you Ben was in the hall. He was not.';
    // in the reveal: used
    const s = social((x) => { x.deduction.reveal = Object.assign(x.deduction.reveal || {}, { hearsayLines: { [H_FALSE]: line } }); });
    assert.equal(M.buildDebriefModel(s, g(H_FALSE), { closed: true }).lies[0].line, line);
    // on the fact itself (the old, leaking place): ignored
    const s2 = social((x) => { x.intelFacts[H_FALSE].debriefText = line; });
    assert.notEqual(M.buildDebriefModel(s2, g(H_FALSE), { closed: true }).lies[0].line, line);
});

// MCI L: the view no longer writes ded_hs_struck (the runtime does, wherever a cell is learned, so an unopened casebook still fires it)
test('MCI L: drawing a struck hearsay writes no flag from the view', async () => {
    const gl = g(H_TRUE, H_FALSE, 'mci_ben_where', 'mci_ada_sign_1');
    const { scene, rt } = await open({ social: social(), globals: gl });
    assert.equal(pencils(scene).find((x) => x.fact === H_FALSE).state, 'struck');
    assert.equal(rt.calls.filter((c) => c[0] === 'markHearsayStruck').length, 0);
    assert.equal(gl.ded_hs_struck, undefined);
});

// A dealt card's `said`: the tile shows only the words, so a true and a false rumour differ in nothing else.
test('a rumour with said shows the words and the source, with no icon and no star', async () => {
    const withSaid = (says, said) => social((x) => {
        Object.assign(x.intelFacts[H_FALSE].hearsay, { said, says });
    });
    const tile = async (s, extra = []) => {
        const { scene } = await open({ social: s, globals: g(H_FALSE, ...extra) });
        return scene.container.querySelector(`.ded-hs[data-fact="${H_FALSE}"]`);
    };
    let el = await tile(withSaid('mark', 'Went past <b>the</b> desk'));
    const span = el.querySelector('.ded-hs-said');
    assert.equal(span.textContent, 'Went past <b>the</b> desk');
    assert.equal(span.children.length, 0, 'text, never markup');
    assert.equal(el.querySelector('img, .ded-ic, .ded-hs-icon, .ded-hs-short'), null);
    assert.equal(el.querySelector('.ded-hs-cap').textContent, 'Heard from Ada Quill');
    assert.equal(el.querySelector('.ded-hs-word').textContent, 'Unconfirmed');
    assert.equal(el.getAttribute('title'), 'Heard from Ada Quill: "Went past <b>the</b> desk" (Unconfirmed)');
    assert.equal(el.getAttribute('aria-label'), el.getAttribute('title'));
    // the evidence arrives: the state still settles
    el = await tile(withSaid('mark', 'Went past the desk'), ['mci_ben_where', 'mci_ada_sign_1']);
    assert.equal(el.querySelector('.ded-hs-word').textContent, 'Wrong');
    // a true one settles as Confirmed and keeps its words
    const trueSaid = social((x) => { Object.assign(x.intelFacts[H_TRUE].hearsay, { said: 'Seen by the desk', says: 'mark' }); });
    const { scene } = await open({ social: trueSaid, globals: g(H_TRUE, 'mci_ben_where', 'mci_ada_sign_1') });
    const ok = scene.container.querySelector(`.ded-hs[data-fact="${H_TRUE}"]`);
    assert.equal(ok.querySelector('.ded-hs-word').textContent, 'Confirmed');
    assert.equal(ok.querySelector('.ded-hs-said').textContent, 'Seen by the desk');
    // without said: the old look
    el = await tile(social());
    assert.equal(el.querySelector('.ded-hs-said'), null);
    assert.ok(el.querySelector('.ded-hs-icon, .ded-hs-short'));
});

test('before evidence, a true and a false rumour with said differ only in the words', async () => {
    const html = async (says, clue, said) => {
        const s = social((x) => { Object.assign(x.intelFacts[H_FALSE].hearsay, { said, says, clue }); });
        const { scene } = await open({ social: s, globals: g(H_FALSE) });
        return scene.container.querySelector(`.ded-hs[data-fact="${H_FALSE}"]`).outerHTML.split(said).join('SAID');
    };
    const hs = scen.social.intelFacts[H_FALSE].hearsay;
    const other = Object.keys(scen.social.deduction.clues).find((c) => c !== hs.clue && scen.social.deduction.clues[c].slot === hs.slot);
    assert.ok(other, 'a second clue in the slot');
    assert.equal(await html('mark', hs.clue, 'Words one'), await html('clean', other, 'Words two'));
});

test('every tile sits in a box that reserves its caption\'s height, so a card under it cannot cover the words', async () => {
    const { scene } = await open({ social: social(), globals: g(H_TRUE, H_FALSE) });
    const tiles = [...scene.container.querySelectorAll('.ded-card .ded-tile')];
    assert.ok(tiles.length > 0);
    for (const t of tiles) {
        assert.equal(t.parentElement.className, 'ded-tilebox');
        assert.equal(t.parentElement.dataset.cap, t.querySelector('.ded-cap')?.textContent ?? '');
    }
});
