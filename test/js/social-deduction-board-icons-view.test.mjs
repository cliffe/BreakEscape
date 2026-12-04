// The icon board's view in jsdom (ICON_BOARD_PLAN §1, §1.7, §9; packet B1): the key, the supply pips, a row per suspect
// with a tile for every cell, the Fits click, the result strip, the one-time count tip, full rows, keyboard roving,
// the Words toggle, the phone key sheet, and that a hidden or destroyed tile leaks nothing.
// The model is A1's real buildDeductionModel; the runtime is a stub with the shape of §5.5 plus lastVerdict and markTipSeen.
// Run with: bin/test-js test/js/social-deduction-board-icons-view.test.mjs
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

test('the icon view is drawn for boardView icons: the key on top, a card per suspect, the two sheets linked', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    assert.equal(scene.container.querySelector('.ded-icons').dataset.view, 'icons');
    assert.ok(document.getElementById('intel-board-deduction-icons-css'));
    assert.equal(document.getElementById('intel-board-deduction-icons-css').getAttribute('href'), '/break_escape/css/intel-board-deduction-icons.css');
    const cards = scene.container.querySelectorAll('.ded-card');
    assert.deepEqual([...cards].map((c) => c.dataset.suspect), FX.A.deduction.suspects);
    // the key comes before the rows; the profile prose and the card progress lines are gone
    const html = scene.container.querySelector('.ded-icons').innerHTML;
    assert.ok(html.indexOf('ded-key') < html.indexOf('ded-cards-icons'));
    assert.ok(!scene.container.querySelector('.ded-profiles'));
    assert.ok(!scene.container.querySelector('.ded-card-progress'));
    // a text-view case is untouched
    const t = pub(['a_okafor_pass'], null, clone(FX.A));
    const { scene: s2 } = await open(t);
    assert.ok(s2.container.querySelector('.ded-profiles'));
    assert.ok(!s2.container.querySelector('.ded-icons'));
});

test('an undrawable rule falls back to the text view at run time', async () => {
    const f = iconify(FX.A, (d) => { d.profiles[0].rule = { not: { all: [{ has: 'garden' }] } }; });
    const { scene } = await open(pub([], null, f));
    assert.ok(!scene.container.querySelector('.ded-icons'));
    assert.ok(scene.container.querySelector('.ded-profiles'));
    assert.equal(scene.getTestState().board.deduction.boardView, 'text');
});

test('the key: one line per profile with a badge, name and accessible sentence; the count and ready chips', async () => {
    const f = iconify(FX.A, (d) => { d.guiltyCount = 2; d.nudge = 'summary'; d.showMarked = true; });
    const { social, globals } = pub(['a_okafor_pass', 'a_okafor_carry_1', 'a_venn_pass', 'a_venn_want', 'a_marsh_carry_1'], null, f);
    const { scene } = await open({ social, globals });
    const lines = [...scene.container.querySelectorAll('.ded-key-body .ded-keyline')];
    assert.deepEqual(lines.map((l) => l.dataset.profile), ['keyholder', 'courier', 'devotee']);
    assert.equal(lines[0].getAttribute('aria-label'), 'Keyholder: carries the brass Tesseract key');
    assert.equal(lines[0].querySelector('.ded-keyname').textContent, 'Keyholder');
    assert.equal(lines[0].querySelector('.ded-eq').textContent, '=');
    // courier = has + has + a "no" chip: icons keep alts, joiners are visible glyphs hidden from AT
    const courier = lines[1];
    assert.equal(courier.querySelectorAll('.ded-term').length, 3);
    assert.equal(courier.querySelector('.ded-term-not .ded-no-word').textContent, 'no');
    for (const j of courier.querySelectorAll('.ded-join')) assert.equal(j.getAttribute('aria-hidden'), 'true');
    assert.equal(courier.querySelector('.ded-term-has img.ded-glyph-img').getAttribute('alt'), 'In the Archive');
    assert.match(lines[2].getAttribute('aria-label'), /at least 3 cult sign/);
    assert.equal(scene.container.querySelector('.ded-chip-count').textContent, 'x 2 to find');
    assert.match(scene.container.querySelector('.ded-chip-ready').textContent, /^x \d+ ready$/);
    // a key line from a case with a heading of its own
    const f2 = iconify(FX.A, (d) => { d.strings = { keyHeading: 'The circle\'s signs' }; });
    const { scene: s2 } = await open(pub([], null, f2));
    assert.equal(s2.container.querySelector('.ded-key-title').textContent, 'The circle\'s signs');
});

test('the lodge setting nudge false plus countTip true: no ready chip, the tip stays on', async () => {
    const f = iconify(FX.A, (d) => { d.nudge = false; d.countTip = true; });
    const { social, globals } = pub(['a_okafor_pass', 'a_okafor_carry_1', 'a_venn_pass', 'a_venn_want', 'a_marsh_carry_1'], null, f);
    const { scene } = await open({ social, globals });
    assert.ok(!scene.container.querySelector('.ded-chip-ready'));
    assert.equal(scene.getTestState().board.deduction.iconBoard.tip.enabled, true);
});

test('tiles: one per cell, found ones with the icon and name, hidden and destroyed ones with a frame and a name only', async () => {
    const { social, globals } = pub(['a_okafor_pass', 'a_okafor_carry_1'], null);
    globals['ded_faded:a_okafor_want'] = true;
    const { scene } = await open({ social, globals });
    const t = tiles(scene, 'okafor');
    assert.equal(t.length, 4);
    assert.deepEqual(t.map((x) => x.dataset.state), ['shown', 'destroyed', 'shown', 'hidden']);
    assert.equal(t[0].getAttribute('aria-label'), 'Where they were: Okafor: In the lecture hall, new', 'a cell not yet looked at is new');
    assert.ok(t[0].querySelector('img.ded-badge[src$="/badge-new.png"]'));
    assert.equal(t[0].querySelector('img.ded-glyph-img').getAttribute('src'), '/break_escape/assets/icons/deduction/ic-lecture-hall.png');
    assert.equal(t[0].dataset.fact, 'a_okafor_pass');
    assert.equal(t[1].getAttribute('aria-label'), 'What they want: destroyed');
    assert.equal(t[3].getAttribute('aria-label'), 'What they carry: not found yet');
    assert.equal(t[3].querySelector('.ded-q').textContent, '?');
    // marked clue: a star badge and the word
    assert.ok(t[2].querySelector('img.ded-badge[src$="/star.png"]'));
    assert.equal(t[2].querySelector('.ded-marked').textContent, 'cult sign');
    assert.match(t[2].getAttribute('aria-label'), /, cult sign$/);
    // the cross badge marks a destroyed tile; badges are decorative
    assert.ok(t[1].querySelector('img.ded-badge[src$="/mark-cross.png"]'));
    for (const b of scene.container.querySelectorAll('img.ded-badge')) assert.equal(b.getAttribute('alt'), '');
    // a Quayle-style oneOrMore slot shows as many tiles as the suspect has cells
    assert.equal(tiles(scene, 'venn').length, 3);
});

test('no leak: a hidden or destroyed tile has no clue, icon, fact id or label in any attribute or text', async () => {
    const { social, globals } = pub(['a_okafor_pass'], null);
    globals['ded_faded:a_marsh_want'] = true;
    const { scene } = await open({ social, globals });
    const bad = [...Object.keys(FX.A.deduction.clues), 'ic-', 'a_okafor_', 'a_marsh_', 'a_venn_', 'archive', 'lecture', 'garden', 'codex', 'brass', 'umbrella', 'notebook'];
    const hid = [...scene.container.querySelectorAll('.ded-cell-hidden, .ded-cell-destroyed')];
    assert.ok(hid.length > 10);
    for (const el of hid) {
        const html = el.outerHTML.toLowerCase();
        for (const w of bad) assert.ok(!html.includes(w.toLowerCase()), `${w} leaked into ${el.outerHTML}`);
        assert.equal(el.dataset.fact, undefined);
        assert.ok(!el.querySelector('img.ded-glyph-img'));
    }
    // the test state carries slot and state only for them
    const st = scene.getTestState().board.deduction;
    assert.deepEqual(Object.keys(st.tiles[`${A}okafor`][1]).sort(), ['slot', 'state']);
    assert.equal(st.boardView, 'icons');
});

test('/none icons draw the slash over the base icon', async () => {
    const f = iconify(FX.A, (d) => { d.clues.garden.icon = 'ic-garden/none'; });
    const { social, globals } = pub(['a_okafor_pass'], (s) => { s.intelFacts.a_okafor_pass = FX.A.intelFacts.a_okafor_pass; }, f);
    const gardenFact = Object.entries(FX.A.intelFacts).find(([, v]) => v.deduction.clue === 'garden')[0];
    social.intelFacts[gardenFact] = FX.A.intelFacts[gardenFact]; globals[`se_intel_${gardenFact}`] = true;
    const { scene } = await open({ social, globals });
    const t = scene.container.querySelector(`.ded-tile[data-fact="${gardenFact}"]`);
    assert.ok(t.querySelector('.ded-glyph-none img.ded-glyph-slash[src$="/overlay-none.png"]'));
    assert.equal(t.querySelector('img.ded-glyph-img').getAttribute('src'), '/break_escape/assets/icons/deduction/ic-garden.png');
});

test('supply pips: one pip per copy under each header, filled when found; all found gets the tick; nobody is named', async () => {
    const { social, globals } = pub(['a_okafor_carry_1', 'a_marsh_pass'], null);
    const { scene } = await open({ social, globals });
    const heads = [...scene.container.querySelectorAll('.ded-colhead')];
    assert.deepEqual(heads.map((x) => x.dataset.slot), ['pass', 'want', 'carry']);
    assert.equal(heads[2].querySelector('.ded-slot-short').textContent, 's2');
    const sup = (clue) => [...heads[2].querySelectorAll('.ded-supply')].find((x) => x.dataset.clueIcon === `ic-${clue}`);
    const brass = sup('brass-key');
    assert.equal(brass.querySelectorAll('.ded-pip').length, 1);
    assert.equal(brass.querySelectorAll('.ded-pip-on').length, 1);
    assert.match(brass.getAttribute('aria-label'), /^brass key: 1 of 1, all found$/);
    assert.ok(brass.querySelector('img.ded-badge[src$="/mark-tick.png"]'));
    const nb = sup('notebook');
    assert.equal(nb.querySelectorAll('.ded-pip').length, 2);
    assert.equal(nb.querySelectorAll('.ded-pip-on').length, 0);
    assert.ok(!nb.querySelector('.ded-badge'));
    assert.equal(nb.getAttribute('aria-label'), 'notebook: 0 of 2');
    for (const x of scene.container.querySelectorAll('.ded-supply')) assert.ok(!/okafor|marsh/i.test(x.outerHTML));
    // pips only: the marked clue's supply also carries the star
    assert.ok(brass.querySelector('img.ded-badge[src$="/star.png"]'));
    // the key sheet repeats them grouped by slot for the phone
    assert.ok(scene.container.querySelectorAll('.ded-key-supply .ded-supply').length >= 10);
});

test('the Fits click: after a mark and a pick, the line holds on found tiles; the tiles and key line outline; fired once per change', async () => {
    const { social, globals } = pub(['a_okafor_carry_1'], null);
    const { scene, rt } = await open({ social, globals });
    // not before a mark
    assert.ok(!scene.container.querySelector('.ded-fits'));
    click(scene.container.querySelector(`[data-control="mark-guilty"][data-suspect="${A}okafor"]`));
    await tick(); await tick();
    click(scene.container.querySelector('[data-control="profile-keyholder"]'));
    await tick(); await tick();
    const fits = card(scene, 'okafor').querySelector('.ded-fits');
    assert.ok(fits, 'the stamp shows');
    assert.match(fits.textContent, /Fits/);
    assert.equal(fits.dataset.profile, 'keyholder');
    assert.ok(fits.classList.contains('just-fit'));
    assert.match(live(scene), /Okafor: brass key fits Keyholder/);
    assert.ok(tiles(scene, 'okafor')[2].classList.contains('is-fit'));
    assert.ok(scene.container.querySelector('.ded-key-body .ded-keyline[data-profile="keyholder"].is-fit'));
    const st = scene.getTestState().board.deduction;
    assert.equal(st.fits[`${A}okafor`].profile, 'keyholder');
    // cycling to another line (same cells) repeats nothing; the stamp is not "just" fired again
    scene._deduction.live.textContent = '';
    click(scene.container.querySelector('[data-control="profile-courier"]'));
    await tick(); await tick();
    assert.doesNotMatch(live(scene), /fits/);
    assert.ok(!card(scene, 'okafor').querySelector('.ded-fits'), 'courier does not fit');
    click(scene.container.querySelector('[data-control="profile-keyholder"]'));
    await tick(); await tick();
    assert.doesNotMatch(live(scene), /fits/, 'back to the same line, same cells: no second Fits');
    assert.ok(!card(scene, 'okafor').querySelector('.ded-fits.just-fit'));
    // a change in the suspect's own cells fires it again
    grant(scene, 'a_okafor_pass');
    scene._deduction.render();
    assert.match(live(scene), /fits Keyholder/);
    assert.ok(rt.calls.some((c) => c[0] === 'setMark'));
});

test('mark controls are icon buttons that keep their data-controls and carry the verdict word as their name', async () => {
    const { social, globals } = pub(['a_okafor_carry_1', 'a_okafor_pass'], null);
    const { scene } = await open({ social, globals });
    const c = card(scene, 'okafor');
    const L = scene._deduction.model.labels;
    for (const [control, word] of [['mark-undecided', L.markUndecided], ['mark-guilty', L.markGuilty], ['mark-clear', L.markClear]]) {
        const b = c.querySelector(`[data-control="${control}"]`);
        assert.ok(b.classList.contains('ded-radio'));
        assert.equal(b.getAttribute('role'), 'radio');
        assert.equal(b.getAttribute('aria-label').toLowerCase(), word.toLowerCase());
        assert.equal(b.querySelector('img').getAttribute('alt'), '');
        assert.equal(b.querySelector('.ded-radio-word').textContent.toLowerCase(), word.toLowerCase());
    }
    assert.equal(c.querySelector('[data-control="mark-undecided"]').getAttribute('aria-checked'), 'true');
    // clear opens the reasons as toggles of the held tiles
    click(c.querySelector('[data-control="mark-clear"]'));
    await tick(); await tick();
    const reasons = [...scene.container.querySelectorAll('[data-control^="reason-"]')];
    assert.deepEqual(reasons.map((r) => r.dataset.control).sort(), ['reason-a_okafor_carry_1', 'reason-a_okafor_pass']);
    assert.ok(reasons[0].closest('label').querySelector('img.ded-glyph-img'));
    // guilty opens the key lines as chips
    click(card(scene, 'okafor').querySelector('[data-control="mark-guilty"]'));
    await tick(); await tick();
    assert.deepEqual([...scene.container.querySelectorAll('.ded-profile-pick .ded-radio')].map((r) => r.dataset.control), ['profile-keyholder', 'profile-courier', 'profile-devotee']);
});

const VENN = ['a_venn_pass', 'a_venn_want', 'a_venn_carry_1'];
test('the result strip: the stamp replaces the marks, the strip shows the leaves and the tide chip, announced once; older strips fold', async () => {
    const { social, globals } = pub([...VENN, 'a_marsh_pass', 'a_marsh_want'], null);
    globals[`ded_mark:${A}venn`] = { mark: 'guilty', profile: 'courier', because: [] };
    const { scene, rt } = await open({ social, globals });
    rt.verdicts[`${A}venn`] = { outcome: 'wrong_guilty', truth: null, heldAtCall: VENN, doomEntries: [{ amount: 27, reason: 'Wrong call: the circle was warned', level: 40 }] };
    scene._deduction.render();
    const c = card(scene, 'venn');
    const stamp = c.querySelector('.ded-outcome');
    assert.ok(stamp, 'the stamp');
    assert.equal(stamp.querySelector('.ded-outcome-word').textContent, S0.outcomeWrongGuilty);
    assert.ok(stamp.querySelector('img[src$="/mark-cross.png"]'));
    assert.equal(stamp.querySelector('.ded-stamp-noun').textContent, scene._deduction.model.labels.markClear);
    assert.ok(!c.querySelector('.ded-radio'), 'marks gone');
    const strip = c.querySelector('.ded-strip');
    assert.equal(strip.hidden, false);
    assert.equal(strip.dataset.outcome, 'wrong_guilty');
    assert.ok(strip.querySelector('.ded-keyline-mini'));
    assert.equal(strip.dataset.case, 'a');
    assert.ok(strip.querySelectorAll('.ded-leaf').length >= 1);
    assert.ok(strip.querySelector('.ded-leaf-F'), 'a crossed leaf');
    assert.ok(strip.querySelector('.ded-leaf-F .ded-broke'), 'the tile that broke it sits beside it');
    const chip = strip.querySelector('.ded-chip-tide');
    assert.equal(chip.querySelector('.ded-tide-amount').textContent, '+27');
    assert.equal(chip.querySelector('.ded-tide-reason').textContent, 'Wrong call: the circle was warned');
    assert.match(live(scene), /Venn: .*\+27/);
    // announced once
    scene._deduction.live.textContent = '';
    scene._deduction.render();
    assert.equal(live(scene), '');
    // a second call: the newest is expanded, the first folds to its stamp
    globals[`ded_mark:${A}marsh`] = { mark: 'clear', profile: null, because: [] };
    rt.verdicts[`${A}marsh`] = { outcome: 'right_clear', truth: null, heldAtCall: ['a_marsh_pass', 'a_marsh_want'], doomEntries: [] };
    scene._deduction.render();
    assert.equal(card(scene, 'venn').querySelector('.ded-strip').hidden, true);
    assert.equal(card(scene, 'venn').querySelector('.ded-outcome').getAttribute('aria-expanded'), 'false');
    assert.equal(card(scene, 'marsh').querySelector('.ded-strip').hidden, false);
    click(card(scene, 'venn').querySelector('.ded-outcome'));
    assert.equal(card(scene, 'venn').querySelector('.ded-strip').hidden, false);
    const t = scene.getTestState().board.deduction;
    assert.equal(t.result[`${A}venn`].outcome, 'wrong_guilty');
    assert.equal(t.result[`${A}venn`].tide[0].amount, 27);
});

test('the small words (no, has, ruled out, not found, "of") are strings a case can override, never English in the view', async () => {
    for (const k of ['leafNo', 'leafHas', 'leafRuledOut', 'leafNotFound', 'supplyCount']) assert.ok(typeof S0[k] === 'string' && S0[k], k);
    const words = { leafNo: 'sans', leafHas: 'avec', leafRuledOut: 'exclu', leafNotFound: 'inconnu', supplyCount: '<label>: <found> sur <count>' };
    const f = iconify(FX.A, (d) => { d.strings = words; });
    const { social, globals } = pub([...VENN, 'a_marsh_pass', 'a_marsh_want'], null, f);
    globals[`ded_mark:${A}venn`] = { mark: 'guilty', profile: 'courier', because: [] };
    const { scene, rt } = await open({ social, globals });
    // the key's "no" chip
    assert.equal(scene.container.querySelector('.ded-key-body .ded-term-not .ded-no-word').textContent, 'sans');
    // a header icon's pip count
    assert.match(scene.container.querySelector('.ded-colhead .ded-supply').getAttribute('aria-label'), /: \d sur \d/);
    // a crossed leaf, the tile that broke it, and an unfound leaf
    rt.verdicts[`${A}venn`] = { outcome: 'wrong_guilty', truth: null, heldAtCall: VENN, doomEntries: [] };
    rt.verdicts[`${A}marsh`] = { outcome: 'missed_guilty', truth: { status: 'guilty', profile: 'courier' }, heldAtCall: ['a_marsh_pass', 'a_marsh_want'], doomEntries: [] };
    scene._deduction.render();
    const crossed = card(scene, 'venn').querySelector('.ded-strip .ded-leaf-F');
    assert.match(crossed.getAttribute('aria-label'), /: exclu$/);
    assert.equal(crossed.querySelector('.ded-broke .ded-join').textContent, 'avec');
    const unknown = card(scene, 'marsh').querySelector('.ded-strip .ded-leaf-U');
    assert.ok(unknown, 'an unfound leaf');
    assert.match(unknown.getAttribute('aria-label'), /: inconnu$/);
    // none of the English defaults is left on the board
    const text = scene.container.querySelector('.ded-icons').textContent + [...scene.container.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ');
    assert.ok(!/ruled out|not found\b/.test(text.replace(/not found yet/g, '')), 'no English leaf words');
    assert.ok(!/\bhas\b/.test(scene.container.querySelector('.ded-strip .ded-broke').textContent));
});

test('a reload: no live memory, the stored outcome shows its stamp and "with what you hold now"', async () => {
    const { social, globals } = pub(VENN);
    const { scene } = await open({ social, globals, caseView: { outcomes: { [`${A}venn`]: 'right_clear' }, verdicts: {} } });
    const c = card(scene, 'venn');
    assert.ok(c.querySelector('.ded-outcome'));
    assert.equal(c.querySelector('.ded-holdnow').textContent, S0.holdNow);
    assert.ok(!c.querySelector('.ded-chip-tide'));
});

test('the count tip: opens when a row becomes full during play, once; X, Escape and the lightbulb; seen means shown', async () => {
    const { social, globals } = pub(OKAFOR.slice(0, 3), (s) => { s.deduction.countTip = true; });
    const { scene, rt } = await open({ social, globals });
    assert.ok(!scene.container.querySelector('.ded-tip'));
    assert.ok(!scene.container.querySelector('.ded-bulb'), 'no bulb before the tip');
    grant(scene, OKAFOR[3]);
    scene._deduction.render();
    assert.equal(rt.calls.filter((c) => c[0] === 'markTipSeen').length, 1);
    const tip = scene.container.querySelector('.ded-tip');
    assert.ok(tip);
    assert.equal(tip.querySelector('.ded-line').textContent, S0.countTip);
    assert.ok(!/okafor/i.test(tip.textContent));
    assert.ok(card(scene, 'okafor').classList.contains('is-pulse'), 'the full row pulses');
    assert.ok(card(scene, 'okafor').classList.contains('ded-card-full'));
    assert.ok(scene.container.querySelector('.ded-bulb.is-lit'));
    // later renders: the tip stays open, never marked again, the row no longer pulses
    scene._deduction.render();
    assert.equal(rt.calls.filter((c) => c[0] === 'markTipSeen').length, 1);
    assert.ok(scene.container.querySelector('.ded-tip'));
    assert.ok(!card(scene, 'okafor').classList.contains('is-pulse'));
    // Escape closes it, the lightbulb reopens it, X closes it
    scene._deduction.requestClose();
    assert.ok(!scene.container.querySelector('.ded-tip'));
    click(scene.container.querySelector('[data-control="tip-toggle"]'));
    assert.ok(scene.container.querySelector('.ded-tip'));
    click(scene.container.querySelector('[data-control="tip-close"]'));
    assert.ok(!scene.container.querySelector('.ded-tip'));
    assert.equal(scene.getTestState().board.deduction.iconView.tipOpen, false);
    assert.equal(rt.calls.filter((c) => c[0] === 'markTipSeen').length, 1);
});

test('the count tip does not fire for a row already full when the board opens, and countTip false never shows it', async () => {
    const { social, globals } = pub(OKAFOR);
    const { scene, rt } = await open({ social, globals });
    assert.ok(!scene.container.querySelector('.ded-tip'));
    assert.equal(rt.calls.filter((c) => c[0] === 'markTipSeen').length, 0);
    const f = iconify(FX.A, (d) => { d.countTip = false; });
    const { scene: s2, rt: r2 } = await open(pub(OKAFOR.slice(0, 3), null, f));
    grant(s2, OKAFOR[3]);
    s2._deduction.render();
    assert.ok(!s2.container.querySelector('.ded-tip'));
    assert.equal(r2.calls.filter((c) => c[0] === 'markTipSeen').length, 0);
});

test('full rows: the full frame, the lock and "Full: k of k" in the name, shown in Words mode; destroyed tiles do not count', async () => {
    const { social, globals } = pub(OKAFOR);
    const { scene } = await open({ social, globals });
    const c = card(scene, 'okafor');
    assert.equal(c.dataset.full, 'true');
    assert.ok(c.classList.contains('ded-card-full'));
    assert.ok(c.querySelector('img.ded-rowfull[src$="/row-full.png"]'));
    assert.equal(c.querySelector('.ded-rowfull-text').textContent, 'Full: 4 of 4');
    assert.ok(!card(scene, 'venn').classList.contains('ded-card-full'));
    assert.deepEqual(scene.getTestState().board.deduction.iconBoard.full, [`${A}okafor`]);
    const g2 = pub(OKAFOR.slice(0, 3));
    g2.globals['ded_faded:a_okafor_carry_2'] = true;
    const { scene: s2 } = await open(g2);
    assert.equal(card(s2, 'okafor').dataset.full, 'false');
});

test('keyboard: one tab stop on the tiles of a row; the arrow keys move along the row; Home and End', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    const t = tiles(scene, 'okafor');
    assert.deepEqual(t.map((x) => x.getAttribute('tabindex')), ['0', '-1', '-1', '-1']);
    for (const id of FX.A.deduction.suspects.map((x) => x.slice(A.length))) assert.equal(tiles(scene, id).filter((x) => x.getAttribute('tabindex') === '0').length, 1);
    t[0].focus();
    key(t[0], 'ArrowRight');
    assert.equal(document.activeElement, t[1]);
    assert.deepEqual(t.map((x) => x.getAttribute('tabindex')), ['-1', '0', '-1', '-1']);
    key(t[1], 'ArrowRight');
    key(t[2], 'ArrowRight');
    key(t[3], 'ArrowRight');
    assert.equal(document.activeElement, t[3], 'stops at the end');
    key(t[3], 'Home');
    assert.equal(document.activeElement, t[0]);
    key(t[0], 'End');
    assert.equal(document.activeElement, t[3]);
    key(t[3], 'ArrowLeft');
    assert.equal(document.activeElement, t[2]);
    // the marks keep their own roving radio group (checked one is the stop)
    const marks = [...card(scene, 'okafor').querySelectorAll('.ded-marks .ded-radio')];
    assert.deepEqual(marks.map((m) => m.getAttribute('tabindex')), ['0', '-1', '-1']);
    // a re-render keeps the roving place
    scene._deduction.render();
    assert.equal(tiles(scene, 'okafor')[2].getAttribute('tabindex'), '0');
});

test('Words: a real button with aria-pressed, remembered in localStorage, and working when storage throws', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    window.localStorage.clear();
    const { scene } = await open({ social, globals });
    const btn = scene.container.querySelector('[data-control="words"]');
    assert.equal(btn.tagName, 'BUTTON');
    assert.equal(btn.textContent, 'Words');
    assert.equal(btn.getAttribute('aria-pressed'), 'false');
    assert.ok(!scene.container.querySelector('.ded-icons').classList.contains('ded-words-on'));
    click(btn);
    assert.equal(btn.getAttribute('aria-pressed'), 'true');
    assert.ok(scene.container.querySelector('.ded-icons').classList.contains('ded-words-on'));
    assert.equal(window.localStorage.getItem('ded_words'), '1');
    // captions exist for every tile and key icon (CSS shows them in Words mode)
    assert.equal(tiles(scene, 'okafor')[0].querySelector('.ded-cap').textContent, 'Okafor: In the lecture hall');
    // remembered per viewer
    const { scene: s2 } = await open(pub(['a_okafor_pass']));
    assert.equal(s2.container.querySelector('[data-control="words"]').getAttribute('aria-pressed'), 'true');
    // storage that throws: the toggle still works for this visit
    const proto = Object.getPrototypeOf(window.localStorage);
    const g = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
    try {
        const { scene: s3 } = await open(pub(['a_okafor_pass']));
        const b3 = s3.container.querySelector('[data-control="words"]');
        assert.equal(b3.getAttribute('aria-pressed'), 'false');
        click(b3);
        assert.equal(b3.getAttribute('aria-pressed'), 'true');
    } finally {
        Object.defineProperty(window, 'localStorage', g);
        void proto;
        window.localStorage.clear();
    }
});

test('phone width: the key is a bar of badges, tapping opens the sheet, X and Escape close it; a tile tap opens a label popover', async () => {
    window.innerWidth = 390;
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    const bar = scene.container.querySelector('[data-control="key-sheet"]');
    assert.equal(bar.getAttribute('aria-expanded'), 'false');
    assert.equal(bar.querySelectorAll('img.ded-keybadge').length, 3);
    click(bar);
    assert.equal(scene.container.querySelector('.ded-key').classList.contains('is-open'), true);
    assert.equal(scene.container.querySelector('[data-control="key-sheet"]').getAttribute('aria-expanded'), 'true');
    // Escape closes the sheet (not the board)
    scene._deduction.requestClose();
    assert.equal(scene.container.querySelector('.ded-key').classList.contains('is-open'), false);
    click(scene.container.querySelector('[data-control="key-sheet"]'));
    click(scene.container.querySelector('[data-control="key-close"]'));
    assert.equal(scene.container.querySelector('.ded-key').classList.contains('is-open'), false);
    // a tile tap opens a popover with the tile's name; X, Escape or a second tap closes it
    click(tiles(scene, 'okafor')[1]);
    const pop = scene.container.querySelector('.ded-tilepop');
    assert.equal(pop.querySelector('.ded-tilepop-text').textContent, 'What they want: not found yet');
    click(scene.container.querySelector('[data-control="tilepop-close"]'));
    assert.ok(!scene.container.querySelector('.ded-tilepop'));
    click(tiles(scene, 'okafor')[1]);
    scene._deduction.requestClose();
    assert.ok(!scene.container.querySelector('.ded-tilepop'));
    click(tiles(scene, 'okafor')[1]);
    click(tiles(scene, 'okafor')[1]);
    assert.ok(!scene.container.querySelector('.ded-tilepop'));
    window.innerWidth = 1024;
});

test('the stylesheet: one art-size switch, no stray 48/96 literals, no rounding, a narrow rule, no fixed widths past 390', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction-icons.css'), 'utf8');
    assert.equal((css.match(/--ded-art-px:\s*48px/g) || []).length, 1, 'the art size is declared once');
    assert.equal((css.match(/--ded-icon-size:\s*var\(--ded-art-px\)/g) || []).length, 2, 'the 1x size and the 2x key reset follow the switch');
    // no hard-coded icon size: 32, 48 and 96 px appear only in the switch, the headshot rules (a portrait, not icon art) and the 2x badge / frame maths
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--ded-art-px:\s*48px;/, '').replace(/--ded-badge-size:\s*32px;/g, '')
        .replace(/\.ded-headshot[^{]*\{[^}]*\}/g, '').replace(/calc\(var\(--ded-icon-size\) \+ (12|24)px\)/g, '');
    assert.ok(!/(?<![\w.-])(32|48|96)px/.test(stripped), `stray literal icon size: ${(stripped.match(/.{30}(?<![\w.-])(32|48|96)px.{10}/) || [''])[0]}`);
    assert.ok(!/border-radius:\s*[1-9]/.test(css));
    assert.ok(!/box-shadow|linear-gradient|radial-gradient/.test(css));
    assert.ok(!/@media \(max-width: 699px\)/.test(css), 'the phone rules key on .ded-narrow (body.hud-compact or a measured overflow), not a 699 px media query');
    assert.match(css, /prefers-reduced-motion: reduce/);
    assert.ok(!/[^-]width:\s*(?:[4-9]\d\d|\d{4,})px/.test(css), 'no fixed width that could force a horizontal scroll on a phone');
    for (const m of css.matchAll(/font-size:\s*([^;}]+)/g)) assert.match(m[1].trim(), /^\d+px$/, `font-size ${m[1]}`);
    for (const m of css.matchAll(/(?<![\w-])border(?:-(?:top|right|bottom|left))?:\s*(\d+)px/g)) assert.ok(m[1] === '0' || m[1] === '2', `border ${m[0]}`);
    assert.match(css, /\.ded-rowfull \{[^}]*width: var\(--ded-icon-size\); height: var\(--ded-icon-size\)/);
    assert.match(css, /\.ded-bulb \{[^}]*width: calc\(var\(--ded-icon-size\) \+ 4px\)/, 'the bulb box follows the icon size');
    assert.match(css, /\.ded-icons:not\(\.ded-narrow\) \.ded-key \{ position: static; \}/, 'off a phone the key is not sticky');
    // the open narrow sheet is absolute and inset 0, so its parent must not be the sticky key (it would clamp it to the bar)
    assert.match(css, /\.ded-narrow \.ded-key\.is-open \{ position: static; \}/);
});

test('48 px art: 2x is a board-width container query, integer scales, the key stays 1x, the narrow board wraps its tile groups', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction-icons.css'), 'utf8');
    assert.match(css, /\.ded-body:has\(> \.ded-icons\) \{ container: ded-board \/ inline-size;/);
    const a = css.indexOf('@container ded-board');
    assert.ok(a > 0, 'a container query, not a viewport media query');
    const wide = css.slice(a, css.indexOf('@keyframes ded-flash'));
    assert.match(wide, /--ded-icon-size: calc\(var\(--ded-art-px\) \* 2\)/, 'the 2x size is exactly twice the art');
    assert.match(wide, /--ded-tile-size: calc\(var\(--ded-icon-size\) \+ 24px\)/, 'the 60 px frame art is shown at exactly 2x');
    assert.match(wide, /\.ded-2x \.ded-key \{[^}]*--ded-icon-size: var\(--ded-art-px\)/, 'the key stays at 1x inside the 2x board');
    assert.match(wide, /\.ded-2x \.ded-popover \.ded-radio-icon \{ width: calc\(var\(--ded-art-px\) \* 2\)/, 'the profile picker popover goes to 2x');
    assert.ok(!/@media \(min-width: 1600px\)/.test(css));
    // rule order: the 1x tip rule comes before the narrow reset, so a narrow board's tip is 1x
    assert.ok(css.indexOf('.ded-tip-ic {') < css.indexOf('.ded-icons.ded-narrow .ded-tip-ic {'));
    const narrow = css.slice(css.indexOf('/* ---- phone or narrow board'));
    assert.match(narrow, /\.ded-tilegroup \{[^}]*flex-wrap: wrap;[^}]*max-width: 100%/, 'a tile group wraps inside the card');
    assert.ok(!/--ded-icon-size/.test(narrow), 'the narrow board keeps the 1x size');
});

test('one art size: icon-art.js is the source; the CSS variable, ICON_PX, ICON_ART_PX, the toast constant and the toast CSS follow it', async () => {
    const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction-icons.css'), 'utf8');
    const src = readFileSync(join(js, 'minigames/intel-board/icon-art.js'), 'utf8');
    const art = Number(src.match(/export const ICON_ART_PX = (\d+);/)[1]);
    assert.equal(art, 48, 'the branch is built on the 48 px art; there is no 32 px path');
    assert.equal(Number(css.match(/--ded-art-px:\s*(\d+)px/)[1]), art, 'the CSS mirror');
    const view = readFileSync(join(js, 'minigames/intel-board/deduction-view.js'), 'utf8');
    const iv = readFileSync(join(js, 'minigames/intel-board/deduction-icon-view.js'), 'utf8');
    const nt = readFileSync(join(js, 'systems/notifications.js'), 'utf8');
    assert.match(view, /import \{ ICON_ART_PX \} from '\.\/icon-art\.js'/);
    assert.match(view, /export const ICON_PX = ICON_ART_PX;/, 'ICON_PX (the mark radio img attributes) is the source, not a copy');
    assert.match(iv, /import \{ ICON_ART_PX \} from '\.\/icon-art\.js'/);
    assert.match(iv, /export \{ ICON_ART_PX \}/);
    assert.equal(Number(nt.match(/const ICON_ART_PX = (\d+)/)[1]), art, 'the toast mirror (notifications.js cannot import)');
    assert.match(nt, /const CLUE_ICON_PX = ICON_ART_PX \* 2/, 'the toast icon is the art at 2x');
    assert.match(nt, /img\.width = CLUE_ICON_PX/);
    assert.match(nt, /--clue-art-px', `\$\{ICON_ART_PX\}px`/, 'the toast tells its CSS the art size');
    const ncss = readFileSync(join(root, 'public/break_escape/css/notifications.css'), 'utf8');
    assert.match(ncss, /body\.hud-compact \.notification \.notification-icon \{ width: var\(--clue-art-px\); height: var\(--clue-art-px\); \}/, 'the compact HUD shows the toast icon at 1x');
    assert.ok(!/keep (it at )?32/i.test(css + iv + nt + view + src), 'no stale "keep 32" claim');
    // the real values at run time
    const IV = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-icon-view.js')).href);
    const VW = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-view.js')).href);
    assert.equal(IV.ICON_ART_PX, art);
    assert.equal(VW.ICON_PX, art);
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    assert.equal(scene.container.querySelector('.ded-icons').dataset.artPx, String(art), 'the board is drawn with the art size');
    assert.equal(scene.container.querySelector('.ded-radio-icon').getAttribute('width'), String(art));
});

test('the 2x gate: the JS and CSS 1000 px thresholds are the same number; a stable scrollbar gutter keeps the container from cycling', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction-icons.css'), 'utf8');
    const iv = readFileSync(join(js, 'minigames/intel-board/deduction-icon-view.js'), 'utf8');
    const jsGate = Number(iv.match(/const BOARD_2X_MIN_PX = (\d+);/)[1]);
    const cssGate = Number(css.match(/@container ded-board \(min-width: (\d+)px\)/)[1]);
    assert.equal(jsGate, cssGate);
    assert.match(iv, /contentWidth\(host\) < BOARD_2X_MIN_PX \+ 1/, 'JS asks for 1 px more than the CSS, so rounding never leaves .ded-2x on a 1x paint');
    assert.match(css, /\.ded-body:has\(> \.ded-icons\) \{ container: ded-board \/ inline-size; scrollbar-gutter: stable;/);
});

test('fitBoard: compact HUD -> narrow; overflow at 1x -> narrow; fits at 2x -> 2x; overflows at 2x -> 1x grid; no layout -> 1x grid', async () => {
    const { fitBoard } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-icon-view.js')).href);
    const mk = (clientWidth, scroll1, scroll2) => {
        const host = document.createElement('div');
        const wrap = document.createElement('div'); wrap.className = 'ded-icons';
        host.appendChild(wrap);
        Object.defineProperty(host, 'clientWidth', { value: clientWidth });
        Object.defineProperty(host, 'scrollWidth', { get: () => (wrap.classList.contains('ded-2x') ? scroll2 : scroll1) });
        return wrap;
    };
    document.body.classList.remove('hud-compact');
    let w = mk(1100, 1100, 1100); fitBoard(w); assert.ok(w.classList.contains('ded-2x') && !w.classList.contains('ded-narrow'));
    w = mk(1000, 1000, 1000); fitBoard(w); assert.ok(!w.classList.contains('ded-2x'), 'exactly 1000 px: the JS wants 1 px of margin over the CSS gate');
    w = mk(1100, 1100, 1300); fitBoard(w); assert.ok(!w.classList.contains('ded-2x') && !w.classList.contains('ded-narrow'), 'overflows at 2x: stays 1x');
    w = mk(800, 900, 900); fitBoard(w); assert.ok(w.classList.contains('ded-narrow') && !w.classList.contains('ded-2x'), 'overflows at 1x: card layout');
    w = mk(0, 0, 0); fitBoard(w); assert.equal(w.className, 'ded-icons', 'no layout: nothing changes');
    document.body.classList.add('hud-compact');
    w = mk(1100, 1100, 1100); fitBoard(w); assert.ok(w.classList.contains('ded-narrow') && !w.classList.contains('ded-2x'), 'the compact HUD is narrow');
    document.body.classList.remove('hud-compact');
});

// ---- the wiring: renderIconBoard really calls fitBoard / watchBoard (through the minigame's own render path) ----
function fakeObservers() {
    const ros = [];
    globalThis.ResizeObserver = class { constructor(cb) { this.cb = cb; this.observed = []; this.disconnected = false; ros.push(this); } observe(e) { this.observed.push(e); } disconnect() { this.disconnected = true; } };
    return ros;
}
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const setWidth = (el, w) => Object.defineProperty(el, 'clientWidth', { value: w, configurable: true });

test('wiring: on a phone (body.hud-compact) the drawn board is .ded-narrow through renderIconBoard itself, not set by hand', async () => {
    document.body.classList.add('hud-compact');
    try {
        const { social, globals } = pub(['a_okafor_pass']);
        const { scene } = await open({ social, globals });
        const wrap = scene.container.querySelector('.ded-icons');
        assert.ok(wrap.classList.contains('ded-narrow'), 'fitBoard ran after the board was appended');
        assert.ok(!wrap.classList.contains('ded-2x'));
        // and a re-render (a mark pick) keeps it
        scene._deduction.render?.();
        assert.ok(scene.container.querySelector('.ded-icons').classList.contains('ded-narrow'));
    } finally { document.body.classList.remove('hud-compact'); }
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    assert.ok(!scene.container.querySelector('.ded-icons').classList.contains('ded-narrow'), 'a desktop board with no layout stays the 1x grid');
});

test('wiring: the ResizeObserver re-fits on a width change, not on an equal width; teardown disconnects it', async () => {
    const ros = fakeObservers();
    try {
        const { social, globals } = pub(['a_okafor_pass']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-icons').parentElement;
        const ro = ros.filter((r) => r.observed.includes(body)).pop();
        assert.ok(ro, 'renderIconBoard watches the board body');
        const wrap = () => scene.container.querySelector('.ded-icons');
        // a layout: 1100 wide, the 1x columns overflow at 700
        setWidth(body, 1100);
        Object.defineProperty(body, 'scrollWidth', { value: 1100, configurable: true });
        // a re-render fits the NEW wrap on its own, with no observer callback: fitBoard must run after the wrap is appended
        // (a detached wrap has no parent to measure, so it would stay 1x and the observer's key would hide the miss)
        scene._deduction.render();
        assert.ok(wrap().classList.contains('ded-2x'), 'a re-render with no observer callback is fit after the append: 2x');
        wrap().classList.remove('ded-2x');
        ro.cb();
        assert.ok(wrap().classList.contains('ded-2x'), 'the width changed to 1100 and fits: 2x');
        setWidth(body, 700); Object.defineProperty(body, 'scrollWidth', { value: 900, configurable: true });
        ro.cb();
        assert.ok(wrap().classList.contains('ded-narrow') && !wrap().classList.contains('ded-2x'), 'the width fell to 700 and overflows: card layout');
        wrap().classList.remove('ded-narrow');
        ro.cb();
        assert.ok(!wrap().classList.contains('ded-narrow'), 'an equal width is not a re-fit');
        // the board is torn down: the observer goes
        scene._deduction.destroy();
        assert.ok(ro.disconnected, 'destroy() disconnects the ResizeObserver');
        assert.equal(body._dedWatchOff, null);
    } finally { delete globalThis.ResizeObserver; }
});

test('wiring: the re-fit observers stop when the view leaves the icon board (text view, and showView to a non-board view)', async () => {
    const ros = fakeObservers();
    try {
        for (const leave of ['text', 'retry']) {
            const { social, globals } = pub(['a_okafor_pass']);
            const { scene } = await open({ social, globals });
            const body = scene.container.querySelector('.ded-icons').parentElement;
            const ro = ros.filter((r) => r.observed.includes(body)).pop();
            assert.ok(ro && !ro.disconnected, 'the icon board is being watched');
            if (leave === 'text') {
                scene._deduction.social.deduction.boardView = 'text';
                scene._deduction.render();
                assert.ok(!scene.container.querySelector('.ded-icons'), 'the text view replaced the icon board');
                assert.ok(ro.disconnected, 'renderDeductionBoard (text view) stops the icon board watchers');
            } else {
                scene._deduction.showView('retry');
                assert.ok(ro.disconnected, 'showView to a non-board view stops the icon board watchers');
            }
            assert.equal(body._dedWatchOff, null);
        }
    } finally { delete globalThis.ResizeObserver; }
});

test('wiring: body.hud-compact toggling by height alone (same panel width) re-fits; fonts.ready re-fits once', async () => {
    fakeObservers();
    let fontsReady;
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: new Promise((r) => { fontsReady = r; }) } });
    try {
        const { social, globals } = pub(['a_okafor_pass']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-icons').parentElement;
        const wrap = () => scene.container.querySelector('.ded-icons');
        setWidth(body, 1100); Object.defineProperty(body, 'scrollWidth', { value: 1100, configurable: true });
        assert.ok(!wrap().classList.contains('ded-narrow'));
        document.body.classList.add('hud-compact');
        await wait(5);
        assert.ok(wrap().classList.contains('ded-narrow'), 'the compact class turned on with no width change');
        document.body.classList.remove('hud-compact');
        await wait(5);
        assert.ok(!wrap().classList.contains('ded-narrow') && wrap().classList.contains('ded-2x'), 'and off again');
        // the fonts settle: the board is re-fit even though the width did not change
        Object.defineProperty(body, 'scrollWidth', { value: 1300, configurable: true });
        fontsReady();
        await wait(5);
        assert.ok(!wrap().classList.contains('ded-2x'), 'a late font swap that widened the columns re-fits');
        scene._deduction.destroy();
        document.body.classList.add('hud-compact'); await wait(5); document.body.classList.remove('hud-compact');
    } finally { delete globalThis.ResizeObserver; delete document.fonts; document.body.classList.remove('hud-compact'); }
});

test('the view source sets text with textContent: no innerHTML, outerHTML, insertAdjacentHTML or document.write', () => {
    for (const f of ['deduction-icon-view.js']) {
        const src = readFileSync(join(js, 'minigames/intel-board', f), 'utf8');
        assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(src), f);
    }
});

test('the kept bridges: make-call, view-debrief, the confirm and the card classes still work on the icon DOM', async () => {
    const f = iconify(FX.A, (d) => { d.verdicts = { allowed: ['final'], when: 'final', reveal: 'end', finalCall: { requiresAll: false } }; });
    const { social, globals } = pub(['a_okafor_carry_1'], null, f);
    const { scene, rt } = await open({ social, globals, params: { allowSubmit: true } });
    const b = scene.container.querySelector('[data-control="make-call"]');
    assert.ok(b);
    click(b);
    assert.ok(scene.container.querySelector('.ded-confirm'));
    click(scene.container.querySelector('[data-control="go-back"]'));
    assert.ok(!scene.container.querySelector('.ded-confirm'));
    assert.ok(scene.container.querySelector('.ded-card .ded-radio'));
    void rt;
});

test('the tide chip is hidden while the doom bar is not shown, and shows the readout and the crossed mark when it is', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    const bar = { shown: false, level: 10, crossed: [], config: { max: 100, label: 'Tide', display: { format: 'unit', scale: 0.1, unit: 'ft', decimals: 1 }, thresholds: [{ id: 'stir', at: 30, label: 'the circle stirs' }] } };
    window.doomBar = { config: bar.config, getView: () => ({ level: bar.level, crossed: bar.crossed, recent: [], shown: bar.shown }) };
    scene._deduction.render();
    assert.ok(!scene.container.querySelector('.ded-tidechip'));
    bar.shown = true;
    scene._deduction.render();
    const chip = scene.container.querySelector('.ded-tidechip');
    assert.ok(chip);
    assert.equal(chip.querySelector('.ded-tide-read').textContent, 'Tide 1.0 ft');
    assert.ok(chip.querySelector('img[src$="/tide.png"]'));
    assert.ok(!chip.classList.contains('is-moving'));
    bar.level = 35; bar.crossed = ['stir'];
    scene._deduction.render();
    const c2 = scene.container.querySelector('.ded-tidechip');
    assert.ok(c2.classList.contains('is-moving'));
    assert.ok(c2.classList.contains('is-crossed'));
    assert.equal(c2.querySelector('.ded-tide-cross').textContent, 'the circle stirs');
    assert.equal(c2.querySelector('.ded-tide-read').textContent, 'Tide 3.5 ft');
    delete window.doomBar;
});

test('the (i) button opens the stakes line; Escape closes it', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    assert.ok(!scene.container.querySelector('.ded-info'));
    click(scene.container.querySelector('[data-control="stakes"]'));
    assert.match(scene.container.querySelector('.ded-info .ded-stakes').textContent, /^Stakes:/);
    scene._deduction.requestClose();
    assert.ok(!scene.container.querySelector('.ded-info'));
});

test('the "no" chip: its background PNG carries no baked word (the DOM word is drawn over it, so a baked one doubled up as a clipped "Mo")', () => {
    const png = readFileSync(join(root, 'public/break_escape/assets/icons/deduction/chip-no.png'));
    // 44x20 RGBA from the generator: border and one flat fill, so the compressed data stays tiny (a baked word added pixels)
    assert.ok(png.length < 150, `chip-no.png is ${png.length} bytes`);
    const gen = readFileSync(join(root, 'tools/make_deduction_icons.py'), 'utf8');
    const block = gen.slice(gen.indexOf("(44, 20)"), gen.indexOf("out['chip-no']"));
    assert.doesNotMatch(block, /text\(d/);
    const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction-icons.css'), 'utf8');
    assert.match(css, /\.ded-no-word \{[^}]*white-space: nowrap/);
});
