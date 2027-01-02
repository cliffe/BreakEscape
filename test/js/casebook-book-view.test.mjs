// The casebook book (deduction-book-view.js) in jsdom: five boxes a row, hearsay in place of an empty tile, the clue's
// words and source on hover and tap, the read-only verdict in the row, the "new" mark, and boards without the flag left
// as they were. The jsdom set-up and copy list are the icon board view test's.
// Run with: bin/test-js test/js/casebook-book-view.test.mjs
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

const dir = mkdtempSync(join(tmpdir(), 'casebook-book-view-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/intel-board/intel-board-minigame.js', 'minigames/intel-board/board-model.js',
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/deduction-book-view.js', 'minigames/intel-board/icon-art.js',
    'systems/social-deduction.js', 'systems/deduction-strings.js', 'systems/doom-model.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'utils/npc-headshot.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/global-writer.js', 'systems/social-influence.js',
    'systems/deduction-runtime.js', 'systems/body-search.js', 'systems/player-idle.js', 'systems/social-intel.js', 'ui/influence-bar.js']) {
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
const { ledgerPlaces, addCopies, keyNames, placeTip } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-book-view.js')));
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
async function open({ social, globals, caseView = {}, params = {}, heard = [] }) {
    current?.cleanup?.();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    delete window.doomBar;
    window.gameState = { globalVariables: globals, deductionCase: { heard } };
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
const card = (scene, id) => scene.container.querySelector(`.ded-card[data-suspect="${A}${id}"]`);
const tiles = (scene, id) => [...card(scene, id).querySelectorAll('.ded-tile')];
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const openKeyTab = (scene) => click(scene.container.querySelector('[data-control="key-sheet"]'));
const rowOf = (scene, id) => scene.container.querySelector(`.ded-book-row[data-suspect="${A}${id}"]`);
const boxes = (scene, id) => [...rowOf(scene, id).querySelectorAll('.ded-book-tiles .ded-book-tile, .ded-book-tiles .ded-book-hs')];
const tipOf = (scene) => scene.container.querySelector('.ded-cluetip:not([hidden])');
const hover = (el) => el.dispatchEvent(new window.MouseEvent('mouseenter'));
const leave = (el) => el.dispatchEvent(new window.MouseEvent('mouseleave'));

/** A book case: the icon case with casebook "book" and a third thing Okafor carries, so a row has five clues. */
function bookFx() {
    const f = iconify(FX.A, (d) => { d.casebook = 'book'; d.skeleton.a_okafor_carry_3 = { suspect: `${A}okafor`, slot: 'carry' }; });
    const c = clone(f.intelFacts.a_okafor_carry_2);
    c.label = 'Okafor: a third thing';
    c.text = 'Okafor: a third thing.';
    f.intelFacts.a_okafor_carry_3 = c;
    return f;
}
async function openBook(held, { heard = [], seen = [] } = {}) {
    const { social, globals } = pub(held, null, bookFx());
    for (const id of seen) globals[`ded_seen:${id}`] = true;
    return open({ social, globals, heard });
}
const HEARD = [{ n: 1, about: `${A}okafor`, topic: 'want', clue: 'wants_codex', from: `${A}venn`, text: 'Okafor wants the Codex, I hear.' }];

test('a row has one box per clue: five tiles, found or not', async () => {
    const { scene } = await openBook(['a_okafor_pass', 'a_okafor_carry_1']);
    assert.ok(scene.container.querySelector('.ded-book'));
    assert.equal(boxes(scene, 'okafor').length, 5);
    assert.equal(boxes(scene, 'okafor').filter((b) => b.dataset.state === 'shown').length, 2);
});

test('an answer asked in chat is pencilled on their page at once, counted, with its clue icon and name', async () => {
    const { installDeductionRuntime } = await import(pathToFileURL(join(dir, 'systems/deduction-runtime.js')));
    const { social, globals } = pub(['a_okafor_pass'], null, bookFx());
    window.gameState = { globalVariables: globals };
    window.gameScenario = { social };
    const answer = { asked: true, heard: HEARD, line: 'Okafor wants the Codex, I hear.' };
    const rt = installDeductionRuntime({ scenario: { social }, api: { post: async () => clone(answer) } });
    try {
        assert.equal((await rt.ask({ speaker: `${A}venn`, about: `${A}okafor`, topic: 'want' })).ok, true);
        current?.cleanup?.();
        document.body.innerHTML = '';
        const container = document.createElement('div');
        document.body.appendChild(container);
        const scene = new IntelBoardMinigame(container, { mode: 'deduction', runtime: rt });
        scene._sceneType = 'intel-board';
        window.MinigameFramework.currentMinigame = scene;
        scene.init();
        scene.start();
        await scene.deductionReady;
        current = scene;
        assert.equal(boxes(scene, 'okafor').find((b) => b.classList.contains('ded-book-hs'))?.dataset.state, 'pencil');
        const page = scene.container.querySelector('.ded-book-person');
        const line = page.querySelector('.ded-book-clue.ded-hs-pencil');
        const label = social.deduction.clues.wants_codex.label;
        assert.equal(line.querySelector('.ded-book-cluename').textContent, label);
        assert.match(line.querySelector('.ded-book-clueart .ded-glyph-img').getAttribute('src'), /ic-wants-codex/);
        assert.match(page.querySelector('.ded-book-count').textContent, /^2 of 5 clues/);
        assert.match(scene.container.querySelector('.ded-book-total').textContent, /^2 of /);
    } finally {
        rt.uninstall();
    }
});

test('hearsay takes the place of an empty tile of its topic, not a sixth box', async () => {
    const { scene } = await openBook(['a_okafor_pass'], { heard: HEARD });
    const b = boxes(scene, 'okafor');
    assert.equal(b.length, 5);
    assert.equal(b.filter((x) => x.classList.contains('ded-book-hs')).length, 1);
    assert.ok(b[1].classList.contains('ded-book-hs'), 'the want box holds the hearsay');
    assert.equal(b[1].dataset.slot, 'want');
    assert.equal(b[1].dataset.state, 'pencil');
});

test('hover and tap on a ledger clue show its words and where it came from', async () => {
    const { scene } = await openBook(['a_okafor_pass'], { heard: HEARD, seen: ['a_okafor_pass'] });
    const [found, heard] = boxes(scene, 'okafor');
    hover(found);
    assert.equal(tipOf(scene).querySelector('.ded-cluetip-text').textContent, 'Certain: Okafor: In the lecture hall. From the pass notes in the hall.');
    leave(found);
    assert.equal(tipOf(scene), null);
    hover(heard);
    assert.match(tipOf(scene).textContent, /^Hearsay: Okafor wants the Codex, I hear\. Helen Venn said so\./);
    leave(heard);
    click(found);
    assert.ok(tipOf(scene).classList.contains('is-pinned'));
    assert.match(tipOf(scene).textContent, /From the pass notes in the hall\./);
    leave(boxes(scene, 'okafor')[0]);
    assert.ok(tipOf(scene), 'a pinned clue stays up');
    click(boxes(scene, 'okafor')[0]);
    assert.equal(tipOf(scene), null);
});

test('the verdict in a row is read-only: the mark buttons are on the person page', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    const row = rowOf(scene, 'okafor');
    const v = row.querySelector(`[data-control="verdict-${A}okafor"]`);
    assert.equal(v.tagName, 'SPAN');
    assert.equal(v.dataset.mark, 'undecided');
    assert.equal(row.querySelector('.ded-marks, .ded-radio, [data-control^="mark-"]'), null);
    assert.ok(scene.container.querySelector('.ded-book-person [data-control^="mark-"]'));
});

test('without casebook "book" the icon and text boards are as before', async () => {
    const t = pub(['a_okafor_pass'], null, clone(FX.A));
    const { scene: text } = await open(t);
    const icons = pub(['a_okafor_pass']);
    const check = (scene) => {
        assert.equal(scene.container.querySelector('.ded-book'), null);
        assert.equal(scene.container.querySelector('[data-casebook]'), null);
        assert.equal(document.getElementById('intel-board-casebook-book-css'), null);
    };
    check(text);
    assert.ok(text.container.querySelector('.ded-profiles'));
    const { scene } = await open(icons);
    check(scene);
    assert.ok(scene.container.querySelector('.ded-cards-icons'));
    assert.equal(tiles(scene, 'okafor').length, 4);
});

test('the new mark: only on a found tile with no ded_seen, and gone once it is looked at', async () => {
    const { scene } = await openBook(['a_okafor_pass', 'a_okafor_carry_1'], { seen: ['a_okafor_pass'] });
    const marked = [...rowOf(scene, 'okafor').querySelectorAll('.ded-book-new')];
    assert.equal(marked.length, 1);
    const tile = marked[0].closest('.ded-book-tile');
    assert.equal(tile.dataset.fact, 'a_okafor_carry_1');
    hover(tile);
    assert.equal(tile.querySelector('.ded-book-new'), null);
    leave(tile);
    click(boxes(scene, 'okafor')[0]);
    assert.equal(rowOf(scene, 'okafor').querySelector('.ded-book-new'), null, 'it stays gone after a redraw');
});

test('the person page has no pop-up: the row says it, with what proved a hearsay item', async () => {
    const { scene } = await openBook(['a_okafor_pass', 'a_okafor_want'], { heard: HEARD });
    const page = scene.container.querySelector('.ded-book-person');
    assert.equal(page.querySelector('[data-tip], button.ded-book-cluebtn'), null);
    for (const row of page.querySelectorAll('.ded-book-cluebtn')) { hover(row); click(row); }
    assert.equal(tipOf(scene), null);
    const proof = page.querySelector('.ded-book-proof').textContent;
    assert.match(proof, /Helen Venn/, 'the proof names who said it');
    assert.match(proof, /^.+ backs Helen Venn up\.$|^Helen Venn was wrong: .+\.$/, `a backed or proved-false sentence: ${proof}`);
});

test('a clue only someone told you is hearsay in pencil, never Certain, and the same clue from them shows once', async () => {
    const f = bookFx();
    f.intelFacts.a_okafor_want.origin = { how: 'talk', from: `${A}venn` };
    const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want'], null, f);
    globals['ded_seen:a_okafor_pass'] = true; globals['ded_seen:a_okafor_want'] = true;
    const { scene } = await open({ social, globals, heard: HEARD });
    const b = boxes(scene, 'okafor');
    const told = b.find((x) => x.dataset.fact === 'a_okafor_want');
    assert.ok(told.classList.contains('ded-book-told') && !told.classList.contains('ded-ink'));
    assert.ok(told.querySelector('.ded-book-pencil'), 'the pencil mark');
    assert.equal(b.filter((x) => x.classList.contains('ded-book-hs')).length, 0, "Venn's same clue is not drawn again");
    hover(told);
    assert.equal(tipOf(scene).querySelector('.ded-cluetip-text').textContent, 'Hearsay: Okafor: wants the Codex. Heard from Helen Venn.');
    leave(told);
    const page = scene.container.querySelector('.ded-book-person');
    assert.doesNotMatch(page.textContent, /Certain\. Helen Venn|Helen Venn said so/);
    const rows = [...page.querySelectorAll('.ded-book-clue.is-pencil')].filter((li) => /wants the Codex/.test(li.textContent));
    assert.equal(rows.length, 1, 'one row for the clue Venn told you');
    assert.match(rows[0].textContent, /Hearsay\. Heard from Helen Venn/);
});

test('Escape closes pinned words and they stay closed; the next Escape closes the casebook', async () => {
    const { scene } = await openBook(['a_okafor_pass'], { heard: HEARD });
    let ended = 0;
    window.MinigameFramework.endMinigame = () => { ended += 1; };
    const found = boxes(scene, 'okafor')[0];
    found.focus();
    click(found);
    assert.ok(tipOf(scene).classList.contains('is-pinned'));
    scene.requestClose();
    assert.equal(tipOf(scene), null, 'the words are shut, not shown again unpinned');
    assert.equal(document.activeElement.dataset.tip, found.dataset.tip, 'focus stays on the clue');
    scene._deduction.render();
    assert.equal(tipOf(scene), null, 'a redraw keeps them shut');
    assert.equal(ended, 0);
    scene.requestClose();
    assert.ok(ended > 0 || !scene.container.querySelector('.ded-book'), 'the second Escape closes the casebook');
});

test('Escape closes words shown on hover or focus before it closes the casebook (WCAG 1.4.13)', async () => {
    const { scene } = await openBook(['a_okafor_pass'], { heard: HEARD });
    let ended = 0;
    window.MinigameFramework.endMinigame = () => { ended += 1; };
    const found = boxes(scene, 'okafor')[0];
    found.focus();
    assert.ok(tipOf(scene), 'focus shows the words');
    assert.equal(found.getAttribute('aria-describedby'), 'ded-cluetip');
    scene.requestClose();
    assert.equal(tipOf(scene), null);
    assert.equal(ended, 0, 'the casebook is still open');
    assert.equal(scene.container.querySelectorAll('[aria-describedby]').length, 0, 'no stale describedby');
    hover(boxes(scene, 'okafor')[1]);
    assert.ok(tipOf(scene), 'hover on another clue shows its words');
    scene.requestClose();
    assert.equal(tipOf(scene), null);
    assert.equal(ended, 0);
});

test('pinned words are a note with a labelled X; a tap elsewhere closes them and still reaches what it hit', async () => {
    const { scene } = await openBook(['a_okafor_pass'], { heard: HEARD });
    click(boxes(scene, 'okafor')[0]);
    const tip = tipOf(scene);
    assert.equal(tip.getAttribute('role'), 'note');
    assert.equal(tip.querySelector('.ded-cluetip-close').getAttribute('aria-label'), 'Close clue text');
    const tab = scene.container.querySelector('[data-control="book-counts"]');
    tab.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
    assert.equal(tipOf(scene), null);
    assert.ok(tab.isConnected, 'no redraw between pointerdown and click');
    click(tab);
    assert.ok(scene.container.querySelector('.ded-book-counts'), 'one tap opened the tab');
});

test('phone: tapping a name puts focus on that person page heading', async () => {
    const mm = window.matchMedia;
    window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
    try {
        const { scene } = await openBook(['a_okafor_pass']);
        const who = scene.container.querySelector(`[data-control="person-${A}okafor"]`);
        who.focus();
        click(who);
        const el = document.activeElement;
        assert.equal(el.dataset.control, 'person-head');
        assert.equal(el.dataset.suspect, `${A}okafor`);
    } finally { window.matchMedia = mm; }
});

test('the key says how to read it, above the lines, and its count has no "x" (x2 on a line means copies)', async () => {
    const f = bookFx();
    f.deduction.guiltyCount = 2;
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    const { scene } = await open({ social, globals });
    openKeyTab(scene);
    const key = scene.container.querySelector('.ded-book-key');
    const how = key.querySelector('.ded-book-keyhow');
    assert.equal(how.textContent, S0.bookKeyIntro);
    const lines = key.querySelector('.ded-book-keylines');
    assert.ok(how.compareDocumentPosition(lines) & window.Node.DOCUMENT_POSITION_FOLLOWING, 'the teaching line comes before the key lines');
    const count = key.querySelector('[data-control="guilty-count"]');
    assert.equal(count.textContent, '2 to find');
});

test('ledger hearsay: only a not-found tile takes it, never an out-of-reach or quiet one; the rest show as a count', () => {
    const br = {
        tiles: [{ slot: 'a', state: 'found', clue: 'x' }, { slot: 'a', state: 'unknown' }, { slot: 'b', state: 'out' }, { slot: 'b', state: 'quiet' }],
        hearsay: [{ slot: 'a', clue: 'y', state: 'pencil' }, { slot: 'a', clue: 'z', state: 'pencil' }, { slot: 'b', clue: 'w', state: 'pencil' }, { slot: 'a', clue: 'x', state: 'pencil' }]
    };
    const out = ledgerPlaces(br);
    assert.deepEqual([...out.entries()], [[1, 0]]);
    assert.deepEqual(out.extra, { a: 1, b: 1 }, 'the clue already found (x) is not counted again');
});

test('every row\'s topic group is as wide as the widest row\'s, so tiles stay under the heads', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    const groups = [...scene.container.querySelectorAll('.ded-book-row .ded-tilegroup[data-slot="carry"]')];
    assert.ok(groups.length > 1);
    const heads = scene.container.querySelectorAll('.ded-book-head[data-slot="carry"] .ded-book-headcell').length;
    for (const g of groups) assert.equal(g.style.getPropertyValue('--n').trim(), String(heads));
});

test('a member stopped early on proof says so on their own page, and on no other', async () => {
    const line = (scene) => scene.container.querySelector('.ded-book-person .ded-book-caught');
    const { scene } = await openBook(['a_okafor_pass']);
    assert.equal(line(scene), null);
    for (const [who, want] of [['okafor', 'Stopped early, on proof.'], ['nobody', null]]) {
        const { social, globals } = pub(['a_okafor_pass'], null, bookFx());
        const { scene: s2 } = await open({ social, globals, caseView: { earlyCaught: [`${A}${who}`] } });
        assert.equal(line(s2)?.textContent ?? null, want);
    }
});

test('an empty clue on the person page hints at a search only when the case has one', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    const hows = [...scene.container.querySelectorAll('.ded-book-person .ded-book-clue.is-empty .ded-book-cluehow')].map((x) => x.textContent);
    assert.ok(hows.length > 0);
    for (const t of hows) assert.equal(t, S0.bookNotYetAsk);
    const { social, globals } = pub(['a_okafor_pass'], null, bookFx());
    const { scene: s2 } = await open({ social, globals, caseView: { searchBody: true } });
    const h2 = s2.container.querySelector('.ded-book-person .ded-book-clue.is-empty .ded-book-cluehow');
    assert.equal(h2.textContent, S0.bookNotYetHow);
});

test('key copies: an "any 3 of these" line (the clue-engine shape) gets a count on each listed clue', () => {
    const line = document.createElement('div');
    line.innerHTML = '<span class="ded-term ded-term-has"><span class="ded-keyframe"><img class="ded-glyph-img" src="/x/ic-a.png"></span></span>'
        + '<span class="ded-term ded-term-atleast" data-kind="atLeast"><span class="ded-keyframe" data-clue-icon="ic-b"><img class="ded-glyph-img" src="/x/ic-b.png"></span>'
        + '<span class="ded-keyframe" data-clue-icon="ic-c"><img class="ded-glyph-img" src="/x/ic-c.png"></span></span>';
    addCopies(line, { 'ic-a': 2, 'ic-b': 3, 'ic-c': 0 }, S0);
    assert.deepEqual([...line.querySelectorAll('.ded-copies')].map((x) => x.dataset.copies), ['2', '3', '0']);
    assert.equal(line.querySelectorAll('.ded-term-atleast .ded-keyframe > .ded-copies').length, 2, 'one count inside each listed frame');
});

test('one tab stop per ledger row; the arrow keys, Home and End move inside it', async () => {
    const { scene } = await openBook(['a_okafor_pass'], { heard: HEARD });
    const b = boxes(scene, 'okafor');
    assert.deepEqual(b.map((x) => x.getAttribute('tabindex')), ['0', '-1', '-1', '-1', '-1']);
    b[0].focus();
    b[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    assert.equal(document.activeElement, b[1]);
    assert.equal(b[1].getAttribute('tabindex'), '0');
    assert.equal(b[0].getAttribute('tabindex'), '-1');
    b[1].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    assert.equal(document.activeElement, b[4]);
    scene._deduction.render();
    assert.equal(boxes(scene, 'okafor')[4].getAttribute('tabindex'), '0', 'the row remembers its stop across a redraw');
});

const phone = async (fn) => {
    const mm = window.matchMedia;
    window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
    try { return await fn(); } finally { window.matchMedia = mm; }
};

test('openKey with the book: a phone opens on the Key tab; a desktop opens on the person page, with no sheet to eat Esc', async () => {
    await phone(async () => {
        const { social, globals } = pub(['a_okafor_pass'], null, bookFx());
        const { scene } = await open({ social, globals, params: { openKey: true } });
        assert.equal(scene.container.querySelector('[data-control="key-sheet"]').getAttribute('aria-expanded'), 'true');
        assert.ok(scene.container.querySelector('.ded-book-key'), 'the key page is drawn');
    });
    const { social, globals } = pub(['a_okafor_pass'], null, bookFx());
    const { scene } = await open({ social, globals, params: { openKey: true } });
    assert.equal(scene._deduction._icon.keyOpen, false);
    assert.ok(scene.container.querySelector('.ded-book-person'));
    assert.equal(scene.container.querySelector('.ded-book-key'), null);
});

test('no leak in the book: a not-found tile has no clue, icon, fact id or label in any attribute or text', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    const bad = [...Object.keys(FX.A.deduction.clues), 'ic-', 'a_okafor_', 'a_marsh_', 'a_venn_', 'codex', 'brass', 'umbrella', 'notebook'];
    const hid = [...scene.container.querySelectorAll('.ded-book-tile.ded-cell-hidden, .ded-book-tile.ded-cell-destroyed')];
    assert.ok(hid.length > 5);
    for (const el of hid) {
        const html = el.outerHTML.toLowerCase();
        for (const w of bad) assert.ok(!html.includes(w.toLowerCase()), `${w} leaked into ${el.outerHTML}`);
        assert.equal(el.dataset.fact, undefined);
        assert.ok(!el.querySelector('img.ded-glyph-img'));
    }
    for (const li of scene.container.querySelectorAll('.ded-book-person .ded-book-clue.is-empty')) {
        assert.ok(!li.querySelector('img.ded-glyph-img'), 'an empty clue row shows only the topic type icon');
    }
});

test('the book source sets text with textContent; a hostile name or clue text stays text', async () => {
    for (const f of ['deduction-book-view.js', 'casebook-entries.js']) {
        const src = readFileSync(join(js, 'minigames/intel-board', f), 'utf8');
        assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(src), f);
    }
    const evil = '<img src=x onerror="window.__pwned=1">';
    const f = bookFx();
    for (const p of f.people) if (p.id === `${A}okafor` || p.id === `${A}venn`) p.name = `${evil}${p.name}`;
    f.intelFacts.a_okafor_pass.text = `${evil} hall.`;
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    const { scene } = await open({ social, globals, heard: HEARD });
    assert.equal(scene.container.querySelectorAll('img[onerror]').length, 0);
    assert.ok(scene.container.textContent.includes(evil), 'the name is drawn as text');
    hover(boxes(scene, 'okafor')[0]);
    assert.equal(scene.container.querySelectorAll('img[onerror]').length, 0);
    assert.ok(tipOf(scene).textContent.includes(evil));
    assert.equal(window.__pwned, undefined);
});

test('the shared "More below" cue: the book page with more below (the key under the fold) shows it, and its scroll hides it', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    const ded = scene._deduction;
    const left = scene.container.querySelector('.ded-book-left');
    let top = 0;
    Object.defineProperty(left, 'scrollHeight', { configurable: true, get: () => 1000 });
    Object.defineProperty(left, 'clientHeight', { configurable: true, get: () => 300 });
    Object.defineProperty(left, 'scrollTop', { configurable: true, get: () => top, set: (v) => { top = v; } });
    ded.updateMoreCue();
    assert.equal(ded.moreCue.hidden, false);
    assert.equal(ded.moreCue.dataset.page, 'left');
    top = 700;
    left.dispatchEvent(new window.Event('scroll'));
    assert.equal(ded.moreCue.hidden, true, 'a scroll inside the page reaches the cue');
});

test('after a clue closes by its own X, a second click, a redraw or a tab switch, the next Escape closes the casebook first time', async () => {
    const routes = {
        'its X': (scene, b) => { click(b); click(tipOf(scene).querySelector('.ded-cluetip-close')); },
        'a second click': (scene, b) => { click(b); click(boxes(scene, 'okafor')[0]); },
        'hover, then a redraw': (scene, b) => { hover(b); scene._deduction.render(); },
        'pin, then another tab': (scene, b) => { click(b); const t = scene.container.querySelector('[data-control="book-counts"]'); t.focus(); click(t); }
    };
    for (const [name, route] of Object.entries(routes)) {
        const { scene } = await openBook(['a_okafor_pass'], { heard: HEARD });
        let ended = 0;
        window.MinigameFramework.endMinigame = () => { ended += 1; };
        route(scene, boxes(scene, 'okafor')[0]);
        assert.equal(tipOf(scene), null, `${name}: no words left showing`);
        scene.requestClose();
        assert.ok(ended > 0 || !scene.container.querySelector('.ded-book'), `${name}: one Escape closes the casebook`);
    }
});

test('Escape on a hovered clue while focus is elsewhere does not keep the next clue focused by Tab silent', async () => {
    const { scene } = await openBook(['a_okafor_pass'], { heard: HEARD });
    window.MinigameFramework.endMinigame = () => {};
    const tab = scene.container.querySelector('[data-control="book-counts"]');
    tab.focus();
    hover(boxes(scene, 'okafor')[1]);
    scene.requestClose();
    assert.equal(tipOf(scene), null);
    const t = scene.container.querySelector('[data-control="book-counts"]') || document.body;
    t.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    boxes(scene, 'okafor')[0].focus();
    assert.ok(tipOf(scene), 'the clue Tab reached shows its words');
});

test('the line under the book: "Your marks are only notes. You name everyone at the end." in a final-call case; others keep their own', async () => {
    const f = bookFx();
    f.deduction.verdicts = { allowed: ['final'], when: 'final', reveal: 'now' };
    delete f.deduction.strings.notesHow;
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    const { scene } = await open({ social, globals });
    const note = scene.container.querySelector('.ded-book-foot .ded-notes');
    assert.equal(note.textContent, 'Your marks are only notes. You name everyone at the end.');
    // personal quests: people are accused as the game goes, and nobody is named at the end
    f.deduction.quests = { okafor: { title: 'Her book', want: 'She wants a book.' } };
    const q = pub(['a_okafor_pass'], null, f);
    const quests = await open({ social: q.social, globals: q.globals });
    assert.equal(quests.scene.container.querySelector('.ded-book-foot .ded-notes').textContent, 'Accuse people to their faces, before you make the final call.');
    const other = await openBook(['a_okafor_pass']);
    assert.match(other.scene.container.querySelector('.ded-book-foot .ded-notes').textContent, /accuse them to their face/);
});

test('a case that words its own keyGuilty keeps it in the book; the new book strings can be overridden', async () => {
    const f = bookFx();
    f.deduction.guiltyCount = 2;
    f.deduction.strings.keyGuilty = 'Two of them are in it';
    f.deduction.strings.bookCloseClue = 'Shut this note';
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    const { scene } = await open({ social, globals });
    openKeyTab(scene);
    assert.equal(scene.container.querySelector('.ded-book-key [data-control="guilty-count"]').textContent, 'Two of them are in it');
    click(boxes(scene, 'okafor')[0]);
    assert.equal(tipOf(scene).querySelector('.ded-cluetip-close').getAttribute('aria-label'), 'Shut this note');
});

test('phone: the book\'s Key tab is a page, so the More below cue still shows on it', async () => {
    await phone(async () => {
        const { social, globals } = pub(['a_okafor_pass'], null, bookFx());
        const { scene } = await open({ social, globals, params: { openKey: true } });
        const ded = scene._deduction;
        assert.ok(scene.container.querySelector('.ded-book-tab[data-control="key-sheet"][aria-expanded="true"]'), 'the Key tab is on');
        for (const page of scene.container.querySelectorAll('.ded-book-page')) {
            Object.defineProperty(page, 'scrollHeight', { configurable: true, get: () => 1000 });
            Object.defineProperty(page, 'clientHeight', { configurable: true, get: () => 300 });
        }
        ded.updateMoreCue();
        assert.equal(ded.moreCue.hidden, false);
    });
});

test('a clue card on the person page is headed with the clue\'s own name; with none, a readable name, never an id', async () => {
    const names = async (mutate) => {
        const f = bookFx();
        if (mutate) mutate(f);
        const { social, globals } = pub(['a_okafor_pass'], null, f);
        const { scene } = await open({ social, globals });
        click(scene.container.querySelector(`[data-control="person-${A}okafor"]`));
        return [...scene.container.querySelectorAll('.ded-book-cluename')].map((e) => e.textContent);
    };
    const named = await names();
    assert.ok(named.includes('In the lecture hall'), `the clue label heads the card: ${named}`);
    assert.ok(!named.some((n) => n.startsWith('Okafor:')), 'not the fact label');
    const bare = await names((f) => { delete f.deduction.clues.lecture_hall.label; f.intelFacts.a_okafor_pass.label = 'a_okafor_pass'; });
    assert.ok(bare.includes('Lecture hall'), `a readable fallback: ${bare}`);
    assert.ok(!bare.some((n) => /_/.test(n)), 'no id');
});

test('the column heads and the key\'s clue icons name themselves on hover, keyboard focus and tap, with the clue card', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    const heads = [...scene.container.querySelectorAll('.ded-book-head')];
    assert.ok(heads.length >= 2);
    for (const hd of heads) assert.equal(hd.tagName, 'BUTTON');
    assert.equal(scene.container.querySelector('.ded-book-heads').getAttribute('aria-hidden'), null, 'the heads are reachable');
    hover(heads[0]);
    const words = tipOf(scene).querySelector('.ded-cluetip-text').textContent;
    assert.ok(words.length > 0 && words === heads[0].getAttribute('aria-label'), 'hover shows the topic name');
    leave(heads[0]);
    assert.equal(tipOf(scene), null);
    openKeyTab(scene);
    const keys = [...scene.container.querySelectorAll('.ded-book-key .ded-book-keybtn')];
    assert.ok(keys.length > 0, 'the key\'s clue icons are buttons');
    keys[0].focus();
    assert.equal(tipOf(scene).querySelector('.ded-cluetip-text').textContent, keys[0].getAttribute('aria-label'), 'focus shows the clue name');
    assert.ok(keys[0].getAttribute('aria-label').length > 0);
    click(keys[0]);
    assert.ok(tipOf(scene).classList.contains('is-pinned'), 'a tap pins it');
});

test('"x1" shows only where a count can be more than one; "none in play" always shows', async () => {
    const line = () => { const el = document.createElement('div');
        el.innerHTML = '<span class="ded-term ded-term-has"><span class="ded-keyframe"><img class="ded-glyph-img" src="/x/ic-a.png"></span></span>'
            + '<span class="ded-term ded-term-has"><span class="ded-keyframe"><img class="ded-glyph-img" src="/x/ic-b.png"></span></span>'; return el; };
    const ones = addCopies(line(), { 'ic-a': 1, 'ic-b': 0 }, S0);
    assert.deepEqual([...ones.querySelectorAll('.ded-copies')].map((x) => x.dataset.copies), ['0'], 'no x1 when every clue is one of a kind');
    const mixed = addCopies(line(), { 'ic-a': 1, 'ic-b': 2 }, S0);
    assert.deepEqual([...mixed.querySelectorAll('.ded-copies')].map((x) => x.dataset.copies), ['1', '2'], 'x1 means something beside an x2');
    const f = bookFx();
    for (const c of Object.values(f.deduction.clues)) if (c.count > 1) c.count = 1;
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    const { scene } = await open({ social, globals });
    click(scene.container.querySelector('[data-control="book-counts"]'));
    assert.ok(!/x1/.test(scene.container.querySelector('.ded-book-counts').textContent), 'the counts page has no x1');
    assert.ok(![...scene.container.querySelectorAll('.ded-copies')].some((x) => x.textContent === 'x1'), 'nor the key or the person page');
});

test('a new clue\'s card says "New" while it is new; opening that person\'s page clears their new marks', async () => {
    const { scene } = await openBook(['a_okafor_pass', 'a_okafor_carry_1'], { seen: ['a_okafor_pass'] });
    const tile = rowOf(scene, 'okafor').querySelector('.ded-book-new').closest('.ded-book-tile');
    hover(tile);
    assert.match(tipOf(scene).querySelector('.ded-cluetip-text').textContent, /^New\. /, 'the card says New');
    leave(tile);
    hover(tile);
    assert.doesNotMatch(tipOf(scene).querySelector('.ded-cluetip-text').textContent, /^New/, 'once seen, the word goes');
    leave(tile);
    const again = await openBook(['a_okafor_pass', 'a_okafor_carry_1'], { seen: ['a_okafor_pass'] });
    assert.ok(rowOf(again.scene, 'okafor').querySelector('.ded-book-new'));
    click(again.scene.container.querySelector(`[data-control="person-${A}okafor"]`));
    assert.equal(rowOf(again.scene, 'okafor').querySelector('.ded-book-new'), null, 'their page was looked at');
});

// ---------------------------------------------------------------- fix 9
const at = (el, type, x, y) => el.dispatchEvent(new window.MouseEvent(type, { bubbles: type !== 'mouseenter', clientX: x, clientY: y }));

test('a redraw under a resting pointer never reopens a card: Escape closes the card, the next closes the book (head and clue)', async () => {
    for (const pick of [(sc) => sc.container.querySelector('.ded-book-head'), (sc) => boxes(sc, 'okafor')[0]]) {
        const { scene } = await openBook(['a_okafor_pass'], { heard: HEARD });
        let ended = 0;
        window.MinigameFramework.endMinigame = () => { ended += 1; };
        const el = pick(scene);
        at(el, 'mouseenter', 40, 50); at(el, 'mousemove', 40, 50); at(el, 'mousedown', 40, 50); click(el);
        assert.ok(tipOf(scene).classList.contains('is-pinned'));
        scene.requestClose();
        assert.equal(tipOf(scene), null);
        // the browser's mouseenter on the fresh element under the still pointer
        at(pick(scene), 'mouseenter', 40, 50); at(pick(scene), 'mousemove', 40, 50);
        assert.equal(tipOf(scene), null, 'the still pointer does not reopen it');
        scene.requestClose();
        assert.ok(ended > 0, 'the second Escape closes the book');
        // a real move still opens words
        const fresh = await openBook(['a_okafor_pass'], { heard: HEARD });
        const e2 = pick(fresh.scene);
        at(e2, 'mousemove', 10, 10); fresh.scene._deduction.render();
        at(pick(fresh.scene), 'mouseenter', 41, 50);
        assert.ok(tipOf(fresh.scene), 'a moved pointer shows the words');
    }
});

test('a closed case on the fold: "View the debrief" heads the page on show, not the footer', async () => {
    await phone(async () => {
        const { social, globals } = pub(['a_okafor_pass'], null, bookFx());
        const { scene } = await open({ social, globals, caseView: { closed: true, disclosed: true, verdicts: {} } });
        scene.showView('board');
        const b = scene.container.querySelector('[data-control="view-debrief"]');
        assert.ok(b, 'the button is drawn');
        assert.ok(b.closest('.ded-book-page .ded-book-act'), 'inside the page on show');
        assert.equal(b.closest('.ded-book-foot'), null);
        click(scene.container.querySelector(`[data-control="person-${A}okafor"]`));
        assert.ok(scene.container.querySelector('.ded-book-page .ded-book-act [data-control="view-debrief"]'), 'and on a person page');
    });
});

test('leaving the page the book opened on clears its new marks', async () => {
    const { scene } = await openBook(['a_okafor_pass', 'a_okafor_carry_1']);
    const first = scene.container.querySelector('.ded-book-row').dataset.suspect;
    assert.ok(scene.container.querySelector(`.ded-book-row[data-suspect="${first}"] .ded-book-new`));
    const other = [...scene.container.querySelectorAll('.ded-book-row')].map((r) => r.dataset.suspect).find((x) => x !== first);
    click(scene.container.querySelector(`[data-control="person-${other}"]`));
    assert.equal(scene.container.querySelector(`.ded-book-row[data-suspect="${first}"] .ded-book-new`), null);
});

test('a new clue pinned by tap (hover then click) or by focus then Enter keeps "New." while open', async () => {
    for (const how of ['tap', 'key']) {
        const { scene } = await openBook(['a_okafor_pass', 'a_okafor_carry_1'], { seen: ['a_okafor_pass'] });
        const tile = rowOf(scene, 'okafor').querySelector('.ded-book-new').closest('.ded-book-tile');
        if (how === 'tap') hover(tile); else tile.focus();
        click(tile);
        assert.ok(tipOf(scene).classList.contains('is-pinned'));
        assert.match(tipOf(scene).querySelector('.ded-cluetip-text').textContent, /^New\. /, `${how}: the pinned card says New`);
        click(tipOf(scene).querySelector('.ded-cluetip-close'));
        hover(scene.container.querySelector(`[data-tip="${tile.dataset.tip}"]`));
        assert.doesNotMatch(tipOf(scene).querySelector('.ded-cluetip-text').textContent, /^New/, `${how}: closed, then it is seen`);
    }
});

test('a found fact with no text of its own: the card says the clue name, not the fact label', async () => {
    const f = bookFx();
    delete f.intelFacts.a_okafor_pass.text;
    const { social, globals } = pub(['a_okafor_pass'], null, f);
    const { scene } = await open({ social, globals });
    hover(boxes(scene, 'okafor')[0]);
    const words = tipOf(scene).querySelector('.ded-cluetip-text').textContent;
    assert.match(words, /In the lecture hall/);
    assert.doesNotMatch(words, /Okafor:/);
});

test('keyNames: every frame of an "any N of these" term is a named button', () => {
    const el = document.createElement('div');
    el.innerHTML = '<span class="ded-term ded-term-atleast" data-kind="atLeast"><span class="ded-keyframe" data-clue-icon="ic-b"><img class="ded-glyph-img" src="/x/ic-b.png"></span>'
        + '<span class="ded-keyframe" data-clue-icon="ic-c"><img class="ded-glyph-img" src="/x/ic-c.png"><span class="ded-cap">Cee</span></span></span>';
    const root = document.createElement('div');
    keyNames(el, { S: S0, root, st: {}, rerender() {}, handlers: { social: { deduction: { clues: { bee: { icon: 'ic-b', label: 'Bee' } } } } } });
    assert.deepEqual([...el.querySelectorAll('.ded-book-keybtn')].map((b) => b.getAttribute('aria-label')), ['Bee', 'Cee']);
});

test('a column head\'s card leaves its own label clear', () => {
    const head = document.createElement('button');
    const lab = document.createElement('span');
    lab.className = 'ded-slot-short';
    head.appendChild(lab);
    head.getBoundingClientRect = () => ({ left: 100, right: 160, top: 100, bottom: 140, width: 60, height: 40 });
    lab.getBoundingClientRect = () => ({ left: 100, right: 160, top: 140, bottom: 152, width: 60, height: 12 });
    const tip = document.createElement('div');
    Object.defineProperty(tip, 'offsetWidth', { value: 120 });
    Object.defineProperty(tip, 'offsetHeight', { value: 40 });
    placeTip(tip, head);
    const top = parseInt(tip.style.top, 10);
    assert.ok(top >= 152 || top + 40 <= 100, `the card (top ${top}) misses the label (140-152)`);
});

test('at the report form, the footer does not tell the player to go to the report form', async () => {
    const f = bookFx();
    f.deduction.verdicts = { allowed: ['final'], when: 'final', reveal: 'now' };
    f.deduction.closeRoute = 'Send the final call from the report form on the desk.';
    const away = await open({ ...pub(['a_okafor_pass'], null, f) });
    assert.match(away.scene.container.querySelector('.ded-book-foot').textContent, /report form on the desk/);
    const { scene } = await open({ ...pub(['a_okafor_pass'], null, f), params: { allowSubmit: true } });
    assert.ok(scene.container.querySelector('[data-control="make-call"]'));
    assert.doesNotMatch(scene.container.querySelector('.ded-book-foot').textContent, /report form on the desk/);
});

test('topic case: a clue only heard takes the place of one "not yet known" card of its topic', async () => {
    const empties = (scene) => scene.container.querySelectorAll('.ded-book-person .ded-book-clue.is-empty').length;
    const run = async (topic) => {
        const f = bookFx();
        if (topic) f.deduction.topicClues = {};
        const { social, globals } = pub(['a_okafor_pass'], null, f);
        return (await open({ social, globals, heard: HEARD })).scene;
    };
    assert.equal(empties(await run(false)), 4, 'other cases are as before');
    const scene = await run(true);
    assert.equal(empties(scene), 3);
    assert.equal(scene.container.querySelectorAll('.ded-book-person .ded-book-clue').length, 5);
    assert.equal(scene.container.querySelectorAll('.ded-book-person .ded-book-clue[data-slot="want"].ded-hs-pencil').length, 1);
});

test('no room loaded: a met person\'s portrait has a picture from the bootstrap face; an unmet one the silhouette', async () => {
    const { headshot } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-view.js')));
    const Old = globalThis.Image;
    globalThis.Image = class { set src(v) { setTimeout(() => { this.naturalWidth = 32; this.naturalHeight = 32; this.onload(); }, 0); } };
    try {
        assert.equal(window.npcManager, undefined, 'no NPC records: nothing is loaded');
        const social = { people: [{ id: 'ash', name: 'Ash', face: { spriteSheet: 'daniel_seo' } }, { id: 'dara', name: 'Dara' }] };
        const met = headshot('ash', social);
        const unmet = headshot('dara', social);
        await new Promise((r) => setTimeout(r, 10));
        assert.match(met.style.backgroundImage, /daniel_seo_headshot\.png/);
        assert.match(unmet.style.backgroundImage, /pc-user-silhouette/);
    } finally { globalThis.Image = Old; }
});

// ---------------------------------------------------------------- every source of a clue on hover, focus and tap
// (the owner: hovering over or clicking on the clue shows the text version including where the player obtained it)
const heardOf = (who, clue = 'wants_codex', text = 'Okafor wants the Codex, I hear.', extra = {}) => ({ about: `${A}okafor`, topic: 'want', clue, from: `${A}${who}`, text, ...extra });
const numbered = (list) => list.map((e, i) => ({ n: i + 1, ...e }));
const tipText = (scene) => tipOf(scene)?.querySelector('.ded-cluetip-text').textContent ?? null;
const wantBoxes = (scene) => boxes(scene, 'okafor').filter((b) => b.dataset.slot === 'want');
const count = (s, re) => (s.match(re) || []).length;

test('two people say the same thing: one box, no "+n", and hover, focus and tap list both, the words once', async () => {
    const heard = numbered([heardOf('venn'), heardOf('marsh', 'wants_codex', 'Okafor wants the Codex, I hear.', { channel: 'phone' })]);
    const { scene } = await openBook(['a_okafor_pass'], { heard, seen: ['a_okafor_pass'] });
    const [b] = wantBoxes(scene);
    assert.ok(b.classList.contains('ded-book-hs'));
    assert.equal(rowOf(scene, 'okafor').querySelector('.ded-book-moreheard'), null, 'one clue heard twice is not "+1"');
    hover(b);
    const words = tipText(scene);
    assert.equal(count(words, /Okafor wants the Codex, I hear\./g), 1, `said once: ${words}`);
    assert.match(words, /^Hearsay: /);
    assert.match(words, /Helen Venn said so\./);
    assert.match(words, /Imogen Marsh said so, by phone\./);
    leave(b);
    b.focus();
    assert.equal(tipText(scene), words, 'focus shows the same');
    b.blur();
    click(b);
    assert.ok(tipOf(scene).classList.contains('is-pinned'));
    assert.equal(tipText(scene), words, 'a tap shows the same');
    assert.match(scene.container.querySelector('.ded-book-total').textContent, /^2 of /, 'one clue, counted once');
});

test('a found clue and hearsay of the same answer: Certain, its source, and who told you the same', async () => {
    const heard = numbered([heardOf('venn'), heardOf('marsh')]);
    const { scene } = await openBook(['a_okafor_pass', 'a_okafor_want'], { heard, seen: ['a_okafor_pass', 'a_okafor_want'] });
    const [b] = wantBoxes(scene);
    assert.equal(b.dataset.state, 'shown');
    hover(b);
    const words = tipText(scene);
    assert.match(words, /^Certain: Okafor: wants the Codex\./);
    assert.match(words, /Helen Venn and Imogen Marsh told you the same\./);
    assert.doesNotMatch(words, /Hearsay/);
});

test('a clue someone told you and someone else said too: one pencil box, both sources', async () => {
    const f = bookFx();
    f.intelFacts.a_okafor_want.origin = { how: 'talk', from: `${A}venn` };
    const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want'], null, f);
    globals['ded_seen:a_okafor_pass'] = true; globals['ded_seen:a_okafor_want'] = true;
    const { scene } = await open({ social, globals, heard: numbered([heardOf('marsh')]) });
    const want = wantBoxes(scene);
    assert.equal(want.length, 1);
    assert.equal(rowOf(scene, 'okafor').querySelector('.ded-book-moreheard'), null);
    hover(want[0]);
    const words = tipText(scene);
    assert.match(words, /^Hearsay: Okafor: wants the Codex\./);
    assert.match(words, /Helen Venn/);
    assert.match(words, /Imogen Marsh said so\./);
    const page = scene.container.querySelector('.ded-book-person');
    const rows = [...page.querySelectorAll('.ded-book-clue')].filter((li) => /wants the Codex/.test(li.textContent));
    assert.equal(rows.length, 1, 'one card on their page, with both people');
    assert.match(rows[0].textContent, /Helen Venn/);
    assert.match(rows[0].textContent, /Imogen Marsh/);
});

test('different answers with one box: "+1" sits on the box, and its words list every answer and every source', async () => {
    const heard = numbered([heardOf('venn'), heardOf('ishikawa', 'wants_promotion', 'Okafor wants a promotion.'), heardOf('marsh')]);
    const { scene } = await openBook(['a_okafor_pass'], { heard, seen: ['a_okafor_pass'] });
    const [b] = wantBoxes(scene);
    const more = rowOf(scene, 'okafor').querySelectorAll('.ded-book-moreheard');
    assert.equal(more.length, 1);
    assert.equal(more[0].textContent, '+1', 'one shown plus one more answer (the Codex heard twice is one)');
    assert.equal(more[0].closest('button'), b, 'the count is on the box it belongs to');
    hover(b);
    const words = tipText(scene);
    assert.match(words, /^Hearsay: Okafor wants the Codex, I hear\./, 'the answer heard first comes first');
    assert.match(words, /Helen Venn said so\./);
    assert.match(words, /Imogen Marsh said so\./);
    assert.match(words, /Hearsay: Okafor wants a promotion\. Yuki Ishikawa said so\./);
    assert.doesNotMatch(words, /Certain|Confirmed|Wrong|true|check/i, 'nothing says which is right');
    assert.match(b.getAttribute('aria-label'), /1 more heard/);
    click(b);
    assert.equal(tipText(scene), words);
});

test('five sources and two answers: the words wrap in lines and the box stays inside a phone screen', async () => {
    const heard = numbered([heardOf('venn'), heardOf('marsh', 'wants_codex', 'Okafor wants the Codex, I hear.', { channel: 'phone' }),
        heardOf('ishikawa', 'wants_promotion', 'Okafor wants a promotion.'), heardOf('delacroix'), heardOf('barstaff', 'wants_codex', 'Okafor wants the Codex, I hear.', { place: 'the bar' })]);
    const { scene } = await openBook(['a_okafor_pass'], { heard, seen: ['a_okafor_pass'] });
    const [b] = wantBoxes(scene);
    click(b);
    const words = tipText(scene);
    for (const name of ['Helen Venn', 'Imogen Marsh', 'Yuki Ishikawa', 'Luc Delacroix', 'Bar staff']) assert.match(words, new RegExp(name));
    assert.equal(count(words, /Okafor wants the Codex, I hear\./g), 1);
    assert.ok(words.split('\n').length >= 5, `a line per source: ${JSON.stringify(words)}`);
    const tip = tipOf(scene);
    assert.equal(tip.querySelector('.ded-cluetip-text').innerHTML.includes('<'), false, 'plain text');
    // placeTip keeps a tall box on the screen
    const w = window.innerWidth; const ht = window.innerHeight;
    window.innerWidth = 390; window.innerHeight = 844;
    try {
        const fake = { offsetWidth: 360, offsetHeight: 300, style: {}, dataset: {} };
        const anchor = { getBoundingClientRect: () => ({ left: 300, right: 352, top: 700, bottom: 752, width: 52, height: 52 }), querySelector: () => null };
        placeTip(fake, anchor);
        const x = parseInt(fake.style.left, 10); const y = parseInt(fake.style.top, 10);
        assert.ok(x >= 0 && x + 360 <= 390 && y >= 0 && y + 300 <= 844, `on screen: ${x},${y}`);
    } finally { window.innerWidth = w; window.innerHeight = ht; }
});

test('the clue words never hold what the casebook does not: an unheard answer is not named', async () => {
    const { scene } = await openBook(['a_okafor_pass'], { heard: numbered([heardOf('venn')]), seen: ['a_okafor_pass'] });
    hover(wantBoxes(scene)[0]);
    assert.doesNotMatch(tipText(scene), /promotion|funding/);
});

test('ledgerPlaces: one box per clue, however many told it; a found clue keeps its tellers; "+n" counts other clues', () => {
    const br = {
        tiles: [{ slot: 'a', state: 'found', clue: 'x' }, { slot: 'a', state: 'unknown' }, { slot: 'b', state: 'unknown' }],
        hearsay: [{ slot: 'a', clue: 'y', state: 'pencil' }, { slot: 'a', clue: 'y', state: 'pencil' }, { slot: 'a', clue: 'z', state: 'pencil' },
            { slot: 'a', clue: 'x', state: 'inked' }, { slot: 'a', clue: 'z', state: 'pencil' }, { slot: 'b', clue: 'w', state: 'struck' }]
    };
    const out = ledgerPlaces(br);
    assert.deepEqual([...out.entries()], [[1, 0]]);
    assert.deepEqual([...out.also.entries()], [[1, [1]], [0, [3]]]);
    assert.deepEqual(out.over, { a: [[2, 4]] });
    assert.deepEqual(out.extra, { a: 1 });
});

// ---- the Key tab, and the way from a clue to the key and back

const ctl = (scene, c) => scene.container.querySelector(`[data-control="${c}"]`);
const tabNames = (scene) => [...scene.container.querySelectorAll('.ded-book-tab')].map((t) => t.dataset.control);
const clueLinks = (scene) => [...scene.container.querySelectorAll('.ded-book-person .ded-book-tokey')];
/** The key lines that show the clue picture `icon`, worked out from the case, not from the marks. */
const linesWith = (scene, icon) => [...scene.container.querySelectorAll('.ded-book-key .ded-book-keyline')]
    .filter((l) => [...l.querySelectorAll('.ded-glyph-img')].some((g) => g.getAttribute('src').endsWith(`/${icon}.png`)));

test('the key is a tab on the right page and is drawn nowhere else; the book opens on the person page', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    assert.deepEqual(tabNames(scene).slice(0, 3), ['book-person', 'key-sheet', 'book-counts']);
    assert.ok(scene.container.querySelector('.ded-book-right .ded-book-person'), 'opens on the person page');
    assert.equal(scene.container.querySelectorAll('.ded-book-key').length, 0, 'no key under the list');
    openKeyTab(scene);
    assert.equal(scene.container.querySelectorAll('.ded-book-key').length, 1);
    assert.ok(scene.container.querySelector('.ded-book-right .ded-book-key'));
    assert.ok(rowOf(scene, 'okafor'), 'the people stay in view on the left');
    assert.equal(ctl(scene, 'key-back'), null, 'no way back is offered when the tab was pressed');
    assert.equal(scene.container.querySelectorAll('.is-marked').length, 0, 'nothing is marked');
    openKeyTab(scene);
    assert.ok(scene.container.querySelector('.ded-book-key'), 'a second press keeps the page open');
});

for (const phoneSize of [false, true]) {
    test(`a clue on a person's page opens the key with its own lines marked, and one press goes back (${phoneSize ? 'phone' : 'desktop'})`, async () => {
        const run = async () => {
            const { scene } = await openBook(['a_okafor_pass']);
            click(rowOf(scene, 'okafor').querySelector('.ded-book-who, [data-control^="person-"]') || ctl(scene, `person-${A}okafor`));
            const link = clueLinks(scene)[0];
            assert.ok(link, 'a found clue is a button');
            const { control } = link.dataset;
            const icon = link.closest('.ded-book-clue').querySelector('.ded-glyph-img').getAttribute('src').split('/').pop().replace(/\.png$/, '');
            assert.equal(link.getAttribute('aria-label'), `${link.textContent.replace(/\.$/, '')}. Find it on the key.`);
            click(link);
            const marked = [...scene.container.querySelectorAll('.ded-book-keyline.is-marked')];
            assert.deepEqual(marked, linesWith(scene, icon), 'exactly the lines that use the clue');
            assert.ok(marked.every((l) => l.getAttribute('aria-current') === 'true'));
            const says = scene.container.querySelector('.ded-book-keymark').textContent;
            assert.match(says, marked.length > 1 ? /on the marked lines\.$/ : marked.length ? /on the marked line\.$/ : /not on the key\.$/);
            assert.doesNotMatch(says, /Okafor|cult|guilty/i, 'it says nothing about the person');
            const back = ctl(scene, 'key-back');
            assert.equal(document.activeElement, back, 'the way back has the focus');
            assert.match(back.textContent, /^Back to .*Okafor/);
            click(back);
            assert.equal(scene.container.querySelector('.ded-book-key'), null);
            assert.match(scene.container.querySelector('.ded-book-person').textContent, /Okafor/);
            assert.equal(document.activeElement.dataset.control, control, 'back on the clue it left from');
        };
        if (phoneSize) await phone(run); else await run();
    });
}

test('a tap anywhere on a found clue opens the key; a clue not found yet is no button', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    click(rowOf(scene, 'okafor').querySelector('[data-control^="person-"]') || ctl(scene, `person-${A}okafor`));
    assert.equal(scene.container.querySelectorAll('.ded-book-person .is-empty .ded-book-tokey').length, 0);
    click(scene.container.querySelector('.ded-book-person .ded-book-cluebtn.is-tokey .ded-book-clueart'));
    assert.ok(ctl(scene, 'key-back'));
});

test('two clues that share a picture ("x" and "x/none") mark only their own lines', async () => {
    const plain = await openBook(['a_okafor_pass']);
    openKeyTab(plain.scene);
    const icons = [...new Set([...plain.scene.container.querySelectorAll('.ded-book-key .ded-glyph')].map((g) => g.dataset.icon))];
    click(ctl(plain.scene, 'book-person'));
    click(ctl(plain.scene, `person-${A}okafor`) || rowOf(plain.scene, 'okafor').querySelector('[data-control^="person-"]'));
    const own = clueLinks(plain.scene)[0].closest('.ded-book-clue').querySelector('.ded-glyph').dataset.icon;
    const other = icons.find((i) => i !== own);
    assert.ok(own && other, 'the key uses the clue and another one');
    const fx = bookFx();
    for (const c of Object.values(fx.clues || fx.deduction.clues)) if (c.icon === other) c.icon = `${own}/none`;
    const { social, globals } = pub(['a_okafor_pass'], null, fx);
    const { scene } = await open({ social, globals });
    click(ctl(scene, `person-${A}okafor`) || rowOf(scene, 'okafor').querySelector('[data-control^="person-"]'));
    click(clueLinks(scene)[0]);
    const using = (id) => [...scene.container.querySelectorAll('.ded-book-key .ded-glyph')].filter((g) => g.dataset.icon === id);
    assert.ok(using(`${own}/none`).length > 0, 'the key shows the slashed clue too');
    assert.ok(using(`${own}/none`).every((g) => !g.closest('.ded-book-keybtn.is-marked')), 'the slashed clue is not marked');
    assert.ok(using(own).every((g) => g.closest('.ded-book-keybtn.is-marked')), 'the clue itself is');
});

test('a clue on a "no" line: the line is marked and the words say what "no" means; a "none" clue marks it without them', async () => {
    const plain = await openBook(['a_okafor_pass']);
    click(ctl(plain.scene, `person-${A}okafor`) || rowOf(plain.scene, 'okafor').querySelector('[data-control^="person-"]'));
    const own = clueLinks(plain.scene)[0].closest('.ded-book-clue').querySelector('.ded-glyph').dataset.icon;
    for (const none of [false, true]) {
        const fx = bookFx();
        const clues = fx.clues || fx.deduction.clues;
        const id = Object.keys(clues).find((c) => clues[c].icon === own);
        // the Courier's first part becomes "none of the thing found"; for a "none" clue the thing is a second clue with the same picture
        const thing = none ? 'the_thing' : id;
        if (none) { clues[thing] = clone(clues[id]); clues[id].icon = `${own}/none`; }
        const turn = (x) => {
            if (Array.isArray(x)) return x.map(turn);
            if (!x || typeof x !== 'object') return x;
            if (x.has === 'archive_pass' && Object.keys(x).length === 1) return { not: { has: thing } };
            return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, turn(v)]));
        };
        const { scene } = await (async () => { const { social, globals } = pub(['a_okafor_pass'], null, turn(fx)); return open({ social, globals }); })();
        click(ctl(scene, `person-${A}okafor`) || rowOf(scene, 'okafor').querySelector('[data-control^="person-"]'));
        const from = clueLinks(scene)[0];
        assert.equal(from.closest('.ded-book-clue').querySelector('.ded-glyph').dataset.icon, none ? `${own}/none` : own);
        click(from);
        const hit = [...scene.container.querySelectorAll('.ded-book-key .ded-term-not .ded-book-keybtn')].find((b) => b.querySelector('.ded-glyph').dataset.icon === own);
        assert.ok(hit, 'the key has a "no" line');
        assert.doesNotMatch(hit.getAttribute('aria-label'), /^no no /i, 'the word is said once');
        assert.match(hit.getAttribute('aria-label'), /^no /i);
        assert.ok(hit.classList.contains('is-marked'));
        const says = scene.container.querySelector('.ded-book-keymark').textContent;
        if (none) assert.match(says, /on the marked lines?\.$/);
        else assert.match(says, /on the marked lines?\. "No" means they must not have it\.$/);
    }
});

test('Escape on a key opened from a clue goes back to the clue; the next Escape closes the casebook', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    click(ctl(scene, `person-${A}okafor`) || rowOf(scene, 'okafor').querySelector('[data-control^="person-"]'));
    const { control } = clueLinks(scene)[0].dataset;
    click(clueLinks(scene)[0]);
    const back = ctl(scene, 'key-back');
    assert.equal(document.getElementById(back.getAttribute('aria-describedby')), scene.container.querySelector('.ded-book-keymark'), 'the way back is read with what the marks mean');
    let ended = 0;
    window.MinigameFramework.endMinigame = () => { ended += 1; };
    scene.requestClose();
    assert.equal(ended, 0);
    assert.ok(scene.container.querySelector('.ded-book-person'), 'back on the person page');
    assert.equal(document.activeElement.dataset.control, control);
    scene.requestClose();
    assert.ok(ended > 0 || !scene.container.querySelector('.ded-book'), 'the second Escape closes the casebook');
});

test('pressing a tab drops the mark; coming back to the key shows it plain', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    click(clueLinks(scene)[0]);
    assert.ok(ctl(scene, 'key-back'));
    click(ctl(scene, 'book-counts'));
    openKeyTab(scene);
    assert.equal(ctl(scene, 'key-back'), null);
    assert.equal(scene.container.querySelectorAll('.is-marked').length, 0);
});

test('the arrow keys, Home and End move between the tabs without changing the page', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    const press = (key) => document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    ctl(scene, 'book-person').focus();
    press('ArrowDown');
    assert.equal(document.activeElement.dataset.control, 'key-sheet');
    assert.ok(scene.container.querySelector('.ded-book-person'), 'moving is not opening');
    press('ArrowRight');
    assert.equal(document.activeElement.dataset.control, 'book-counts');
    press('Home');
    assert.equal(document.activeElement.dataset.control, 'book-person');
    press('ArrowUp');
    assert.equal(document.activeElement.dataset.control, 'book-person', 'it stops at the first');
    press('End');
    assert.equal(document.activeElement.dataset.control, tabNames(scene).at(-1));
});

test('a window that crosses the fold keeps the key open, both ways', async () => {
    const { scene } = await openBook(['a_okafor_pass']);
    openKeyTab(scene);
    await phone(async () => {
        scene._deduction.render();
        assert.ok(scene.container.querySelector('.ded-narrow .ded-book-key'));
    });
    scene._deduction.render();
    assert.ok(scene.container.querySelector('.ded-book-right .ded-book-key'));
    assert.equal(scene._deduction._icon.keyOpen, false, 'no phone sheet is left to eat Esc');
});

test('a person page shows their usual place as text, and nothing extra without one', async () => {
    const plain = await openBook(['a_okafor_pass']);
    assert.equal(plain.scene.container.querySelector('.ded-book-person .ded-book-usual'), null);
    current?.cleanup?.();
    const { social, globals } = pub(['a_okafor_pass'], (s) => { for (const p of s.people) p.usualPlace = 'the <b>snug</b>'; }, bookFx());
    const { scene } = await open({ social, globals, heard: [] });
    const line = scene.container.querySelector('.ded-book-person .ded-book-usual');
    assert.equal(line.textContent, 'Usually in: the <b>snug</b>');
    assert.equal(line.querySelector('b'), null);
});

test('the clue card counts what the person\'s casebook page counts, something only heard included', async () => {
    const { installDeductionRuntime } = await import(pathToFileURL(join(dir, 'systems/deduction-runtime.js')));
    const { social, globals } = pub(['a_okafor_pass'], (s) => { s.deduction.cluePopup = true; }, bookFx());
    window.gameState = { globalVariables: globals, deductionCase: { heard: HEARD } };
    window.gameScenario = { social };
    const rt = installDeductionRuntime({ scenario: { social }, api: { post: async () => ({}) } });
    try {
        for (let i = 0; i < 100 && rt.clueCard('a_okafor_pass').total !== 2; i++) await new Promise((r) => setTimeout(r, 10));
        const c = rt.clueCard('a_okafor_pass');
        const { scene } = await open({ social, globals, heard: HEARD });
        assert.equal(`${c.total} of ${c.of}`, '2 of 5');
        assert.equal(boxes(scene, 'okafor').length, c.of);
        assert.equal(boxes(scene, 'okafor').filter((b) => ['shown', 'pencil'].includes(b.dataset.state)).length, c.total);
    } finally {
        rt.uninstall();
    }
});

// A clue Mythos gave: once the player's own find settles it, its casebook entry says how the check came out.
const RIGHT = 'You checked this another way, and Mythos was right.';
const ADVICE = 'Always check what an AI tells you.';
const mythosBook = async (clue, held, source = 'mythos', topic = false) => {
    const f = bookFx();
    if (topic) f.deduction.topicClues = {};
    f.intelFacts.mythos_a_okafor_want = { label: 'Wants', text: 'Okafor is after something.', hearsay: { suspect: `${A}okafor`, clue, slot: 'want', source } };
    const { social, globals } = pub([...held, 'mythos_a_okafor_want'], null, f);
    const { scene } = await open({ social, globals });
    return { scene, page: scene.container.querySelector('.ded-book-person') };
};
const checkedOf = (page) => [...page.querySelectorAll('.ded-book-checked')].map((p) => p.textContent);

test('Mythos clue backed by a find: the entry says so in one sentence, on the card and the ledger box', async () => {
    const { scene, page } = await mythosBook('wants_codex', ['a_okafor_want']);
    assert.deepEqual(checkedOf(page), []);
    assert.equal(page.textContent.split('Mythos up.').length, 2);
    assert.match(page.textContent, /Heard from Mythos/);
    assert.doesNotMatch(page.textContent, /\bmythos\b/);
    hover(wantBoxes(scene)[0]);
    assert.equal(tipText(scene).split(RIGHT).length, 2);
    assert.doesNotMatch(tipText(scene), /Mythos up\./);
});

test('Mythos clue contradicted by a find: the entry says Mythos was wrong once, then the advice', async () => {
    const { page } = await mythosBook('wants_promotion', ['a_okafor_want']);
    assert.deepEqual(checkedOf(page), [ADVICE]);
    assert.match(page.textContent, /Heard from Mythos/);
    assert.equal(page.textContent.split(/Mythos was wrong/).length, 2);
});

// The player asks a person, whose answer earns the very cell Mythos read: hearsay itself, and still a fair check.
const toldBook = async (clue, source) => {
    const f = bookFx();
    f.intelFacts.a_okafor_want.origin = { how: 'talk', from: `${A}venn` };
    f.intelFacts.mythos_a_okafor_want = { label: 'Wants', text: 'Okafor is after something.', hearsay: { suspect: `${A}okafor`, clue, slot: 'want', source } };
    const { social, globals } = pub(['a_okafor_want', 'mythos_a_okafor_want'], null, f);
    return (await open({ social, globals })).scene.container.querySelector('.ded-book-person');
};

test('asking a person settles a Mythos clue, right or wrong, and the entry says so once', async () => {
    const right = await toldBook('wants_codex', 'mythos');
    assert.deepEqual(checkedOf(right), []);
    assert.match(right.textContent, /backs Mythos up\./);
    const wrong = await toldBook('wants_promotion', 'mythos');
    assert.deepEqual(checkedOf(wrong), [ADVICE]);
    assert.equal(wrong.textContent.split(/Mythos was wrong/).length, 2);
    assert.match(wrong.textContent, /Mythos was wrong: .+ told you otherwise\./);
});

// A message the player opens and reads says what somebody wrote: told, but the player's own, so it settles Mythos's note.
test('a message the player read settles the Mythos note about the same clue, right or wrong', async () => {
    const read = async (clue, noted = true) => {
        const f = bookFx();
        f.intelFacts.a_okafor_want.origin = { how: 'mail' };
        if (noted) f.intelFacts.mythos_a_okafor_want = { label: 'Wants', text: 'Okafor is after something.', hearsay: { suspect: `${A}okafor`, clue, slot: 'want', source: 'mythos' } };
        const { social, globals } = pub(['a_okafor_want', ...(noted ? ['mythos_a_okafor_want'] : [])], null, f);
        return (await open({ social, globals })).scene.container.querySelector('.ded-book-person');
    };
    assert.match((await read('wants_codex')).textContent, /Mythos up\./);
    assert.match((await read('wants_promotion')).textContent, /Mythos was wrong/);
    assert.doesNotMatch((await read('wants_codex', false)).textContent, /Mythos/);
});

test('one person\'s word still does not settle another person\'s', async () => {
    for (const clue of ['wants_codex', 'wants_promotion']) {
        const page = await toldBook(clue, `${A}hale`);
        assert.doesNotMatch(page.textContent, /up\.|was wrong/);
    }
});

test('Mythos clue not settled: its card stands in for the "not yet known" card of its topic; a person\'s hearsay leaves it', async () => {
    const empties = (page) => [...page.querySelectorAll('.ded-book-clue.is-empty')].filter((li) => li.dataset.slot === 'want').length;
    assert.equal(empties((await mythosBook('wants_codex', [])).page), 0);
    assert.equal(empties((await mythosBook('wants_codex', [], `${A}hale`)).page), 1);
});

test('Mythos clue not settled: no extra line', async () => {
    const { scene, page } = await mythosBook('wants_codex', ['a_okafor_pass']);
    assert.match(page.textContent, /Heard from Mythos/);
    assert.deepEqual(checkedOf(page), []);
    hover(wantBoxes(scene)[0]);
    assert.doesNotMatch(tipText(scene), /checked this/);
});

test('what a person told the player gets no check line, right or wrong', async () => {
    for (const clue of ['wants_codex', 'wants_promotion']) {
        const { scene, page } = await mythosBook(clue, ['a_okafor_want'], `${A}venn`);
        assert.deepEqual(checkedOf(page), []);
        hover(wantBoxes(scene)[0]);
        assert.doesNotMatch(tipText(scene), /checked this|Mythos/);
    }
});

test('a topic case folds the backed clue into the certain card: the line goes with it', async () => {
    const { scene, page } = await mythosBook('wants_codex', ['a_okafor_want'], 'mythos', true);
    assert.match(page.textContent, /Mythos told you the same\./);
    assert.deepEqual(checkedOf(page), [RIGHT]);
    hover(wantBoxes(scene)[0]);
    assert.equal(tipText(scene).split(RIGHT).length, 2);
});

// Two of Okafor's carry cells share a clue (carry_2 and carry_3, both the notebook): Mythos reads the third one.
const THIRD = 'mythos_a_okafor_carry_3';
async function sharedBook(clue, held) {
    const f = bookFx();
    f.intelFacts[THIRD] = { label: 'Carries', text: 'Okafor carries something.', hearsay: { suspect: `${A}okafor`, clue, slot: 'carry', source: 'mythos' } };
    const { social, globals } = pub([...held, THIRD], null, f);
    const { scene } = await open({ social, globals });
    const parts = () => [scene.container.querySelector('.ded-book-person'), ...boxes(scene, 'okafor')].filter(Boolean);
    const text = () => parts().map((e) => e.textContent).join(' | ');
    const classes = () => [...scene.container.querySelectorAll('*')].map((e) => e.getAttribute('class') || '').join(' ');
    return { scene, text, classes };
}
const EARLY = ['a_okafor_carry_1', 'a_okafor_carry_2'];

test('a Mythos note stays pencil until its own cell is held, even when another cell already has the clue', async () => {
    const right = await sharedBook('notebook', EARLY);
    const rightText = right.text();
    assert.doesNotMatch(rightText, /checked this|Confirmed|Mythos was/);
    assert.doesNotMatch(right.classes(), /\b(is-)?(inked|struck)\b/);
    const wrong = await sharedBook('umbrella', EARLY);
    assert.doesNotMatch(wrong.text(), /checked this|Confirmed|Mythos was/);
    assert.doesNotMatch(wrong.classes(), /\b(is-)?(inked|struck)\b/);
});

test('earning the source cell settles a Mythos note, right or wrong', async () => {
    const held = [...EARLY, 'a_okafor_carry_3'];
    const right = await sharedBook('notebook', held);
    assert.match(right.text(), /backs? Mythos up\./);
    const wrong = await sharedBook('umbrella', held);
    assert.ok(wrong.text().includes(ADVICE), wrong.text());
});

const calls = (scene) => [...scene.container.querySelectorAll('[data-control="make-call"]')];
async function openCall(allowSubmit) {
    const fx = bookFx();
    fx.deduction.verdicts = { allowed: ['final'], when: 'final', reveal: 'end' };
    const { social, globals } = pub(['a_okafor_pass'], null, fx);
    return open({ social, globals, params: { allowSubmit } });
}

test('sideways phone: "Make the call" is pinned outside the scrolling page, once; nothing is pinned before it is allowed', async () => {
    await phone(async () => {
        const { scene } = await openCall(true);
        const bar = () => scene.container.querySelector('.ded-book > .ded-book-callbar');
        for (const control of [null, `person-${A}okafor`, 'key-sheet']) {
            if (control) click(scene.container.querySelector(`[data-control="${control}"]`));
            assert.equal(calls(scene).length, 1, `one button (${control})`);
            assert.equal(calls(scene)[0].parentElement, bar(), `pinned (${control})`);
        }
        let made = 0;
        scene._deduction.makeCall = () => { made += 1; };
        scene._deduction.render();
        click(calls(scene)[0]);
        assert.equal(made, 1, 'the same action');
        const { scene: notYet } = await openCall(false);
        assert.equal(calls(notYet).length, 0);
        assert.equal(notYet.container.querySelector('.ded-book-callbar'), null);
    });
});

test('upright phone and desktop: "Make the call" stays in the footer', async () => {
    const mm = window.matchMedia;
    for (const narrow of [false, true]) {
        window.matchMedia = (q) => ({ matches: narrow && !q.includes('landscape'), addEventListener() {}, removeEventListener() {} });
        try {
            const { scene } = await openCall(true);
            assert.equal(calls(scene).length, 1);
            assert.ok(calls(scene)[0].closest('.ded-book > .ded-book-foot'), `footer (narrow ${narrow})`);
            assert.equal(scene.container.querySelector('.ded-book-callbar'), null);
        } finally { window.matchMedia = mm; }
    }
});

test('the list returns to its place after a person is opened, on a phone and a desktop', async () => {
    // jsdom has no layout: keep each element's scrollTop ourselves
    const tops = new WeakMap();
    const proto = window.Element.prototype;
    const was = Object.getOwnPropertyDescriptor(proto, 'scrollTop');
    Object.defineProperty(proto, 'scrollTop', { configurable: true, get() { return tops.get(this) || 0; }, set(v) { tops.set(this, v); } });
    const check = async (narrow) => {
        const { scene } = await openBook(['a_okafor_pass']);
        const list = () => scene.container.querySelector('.ded-book-left');
        list().scrollTop = 50;
        click(scene.container.querySelector(`[data-control="person-${A}okafor"]`));
        if (narrow) {
            assert.equal(list(), null, 'the person page replaced the list');
            click(scene.container.querySelector('[data-control="book-all"]'));
        }
        assert.equal(list().scrollTop, 50, narrow ? 'phone' : 'desktop');
    };
    try {
        await phone(() => check(true));
        await check(false);
    } finally {
        if (was) Object.defineProperty(proto, 'scrollTop', was); else delete proto.scrollTop;
    }
});
