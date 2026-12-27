// The deduction board's views in jsdom (deduction plan §6.1, §6.4 to §6.8, §11.4 "social-deduction-board";
// packet P10-H2): the board's cards, cells, marks and pickers, the nudge, the final call's confirm, the
// retry panel, the debrief, showView, the close routes, the keyboard model, the one live region, the
// §6.8 test state, the lazy import() dispatch, and T6 (the stylesheet check).
// The runtime is a stub with the shape of §5.5 "Runtime and board" (setMark, submitFinal, retryCall,
// declineRetry, getState, finishDebrief, markSeen); P10-U1/U2 build the real one.
// Fixtures: test/js/fixtures/social/deduction-board.json (B and A, shared with the model test).
// Run with: bin/test-js test/js/social-deduction-board.test.mjs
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

// ---------------------------------------------------------------- the board

test('the dispatch loads the deduction modules and stylesheet by import(); one card per suspect, headshot first', async () => {
    const { social, globals } = pub('B', ['b_okoro_access']);
    const { scene } = await open({ social, globals });
    assert.ok(document.getElementById('intel-board-deduction-css'), 'the deduction stylesheet is linked at run time');
    // F9 (milestone R1): the run-time link carries the assets version like the layout's links, and is bare without one
    assert.equal(document.getElementById('intel-board-deduction-css').getAttribute('href'), '/break_escape/css/intel-board-deduction.css');
    assert.ok(scene.root.classList.contains('ded-root'));
    const cards = scene.container.querySelectorAll('.ded-card');
    assert.equal(cards.length, 4);
    assert.deepEqual([...cards].map((c) => c.dataset.suspect), FX.B.deduction.suspects);
    const head = card(scene, 'ded_b_okoro').querySelector('.ded-card-head');
    assert.ok(head.firstElementChild.classList.contains('ded-headshot'), 'the headshot heads the card');
    assert.match(head.firstElementChild.style.backgroundImage, /pc-user-silhouette/, 'no NPC record: the silhouette');
    assert.match(head.textContent, /Ngozi Okoro.*Night operator.*1 of 3 clues found\./);
    // header: title, progress, the one shared pixel ×; no text Close or Cancel anywhere
    assert.equal(scene.container.querySelectorAll('.se-overlay-close').length, 1);
    assert.ok(scene.container.querySelector('.ded-head .se-overlay-close'));
    for (const b of scene.container.querySelectorAll('button')) assert.doesNotMatch(b.textContent, /^(Close|Cancel)$/);
    assert.match(scene.container.querySelector('.ded-title').textContent, /^Night shift$/);
    assert.match(scene.container.querySelector('.ded-progress').textContent, /^1 of \d+ clues found$/);
    assert.ok(scene.container.querySelector('.se-window-title'));
    assert.ok(scene.container.querySelector('.ded-body.pixel-scroll'));
});

test('the headshot comes from the suspect\'s NPC record through npc-headshot.js', async () => {
    const { social, globals } = pub('B');
    window.npcManager = { getNPC: (id) => (id === 'ded_b_okoro' ? { id, spriteSheet: 'okoro_sheet' } : null) };
    const { scene } = await open({ social, globals });
    await tick(); await tick();
    const box = card(scene, 'ded_b_okoro').querySelector('.ded-headshot');
    assert.match(box.dataset.headshotMissing || '', /okoro/, 'applyHeadshotBox tried the record\'s headshot keys');
    assert.match(box.style.backgroundImage, /pc-user-silhouette/, 'and fell back to the silhouette');
    delete window.npcManager;
});

test('cells read their state in words; hidden and destroyed cells carry no clue, label or fact id', async () => {
    const { social, globals } = pub('B', ['b_okoro_access'], (s) => { s.intelFacts.b_okoro_access.label = 'Okoro -- server room'; });
    globals['ded_faded:b_lindqvist_device'] = true;
    const { scene } = await open({ social, globals });
    const okoro = card(scene, 'ded_b_okoro');
    const shown = okoro.querySelector('.ded-cell-shown');
    assert.equal(shown.dataset.fact, 'b_okoro_access');
    assert.equal(shown.querySelector('.ded-cell-text').textContent, 'Okoro – server room', 'authored labels go through displayDashes');
    assert.match(shown.getAttribute('aria-label'), /^Access: Okoro – server room$|server room/);
    for (const cell of scene.container.querySelectorAll('.ded-cell-hidden, .ded-cell-destroyed')) {
        assert.equal(cell.dataset.fact, undefined);
        assert.equal(cell.dataset.clue, undefined);
        assert.ok(!cell.outerHTML.includes('b_'), 'no fact id in a hidden cell\'s DOM');
    }
    assert.equal(card(scene, 'ded_b_lindqvist').querySelector('.ded-cell-destroyed .ded-cell-text').textContent, 'Evidence destroyed');
    assert.equal(okoro.querySelector('.ded-cell-hidden .ded-cell-text').textContent, 'Hidden');
    assert.match(okoro.querySelector('.ded-cell-hidden').getAttribute('aria-label'), /: Hidden$/);
});

test('a marked cell shows the star icon and the marked word (or markedLabel); no glyphs anywhere', async () => {
    const { social, globals } = pub('A', ALL('A'));
    const { scene } = await open({ social, globals });
    const marked = scene.container.querySelector('.ded-cell-shown .ded-marked');
    assert.ok(marked, 'fixture A has a marked clue');
    assert.equal(marked.textContent, 'cult sign');
    assert.match(marked.previousElementSibling.getAttribute('src'), /icons\/star\.png$/);
    assert.match(marked.parentElement.getAttribute('aria-label'), /, cult sign$/);
    assert.doesNotMatch(text(scene), /[✦✗✓✔✘★]/);
});

test('"New" tags on isNew cells; the × calls markSeen() once and closes with success, never minigame_failed', async () => {
    const { social, globals } = pub('B', ['b_okoro_access', 'b_okoro_device']);
    globals['ded_seen:b_okoro_device'] = true;
    const { scene, rt } = await open({ social, globals });
    const tags = scene.container.querySelectorAll('.ded-new');
    assert.equal(tags.length, 1);
    assert.equal(tags[0].textContent, 'New');
    assert.equal(tags[0].closest('.ded-cell').dataset.fact, 'b_okoro_access');
    ended.length = 0;
    scene.closeButton.click();
    assert.deepEqual(rt.calls.filter((c) => c[0] === 'markSeen').length, 1);
    assert.equal(ended.length, 1);
    assert.equal(ended[0].success, true);
    assert.equal(ended[0].result.mode, 'deduction');
});

test('Esc on the board is a normal close too', async () => {
    const { social, globals } = pub('B');
    const { rt } = await open({ social, globals });
    ended.length = 0;
    esc();
    assert.equal(ended.length, 1);
    assert.equal(ended[0].success, true);
    assert.equal(rt.calls.filter((c) => c[0] === 'markSeen').length, 1);
});

test('the profile card: intro, profiles with parts, counts in a <details> (open when wide, closed below 700 px), stakes, brief', async () => {
    const { social, globals } = pub('A', ['a_okafor_carry_1']);
    window.innerWidth = 1024;
    let { scene } = await open({ social, globals });
    assert.ok(scene.container.querySelector('.ded-intro.se-notice'), 'the intro line until the first mark');
    assert.ok(scene.container.querySelector('.ded-stakes.se-notice'));
    const prof = scene.container.querySelector('.ded-profiles');
    assert.match(prof.textContent, /What to look for/);
    const parts = prof.querySelector('.ded-parts');
    assert.ok(parts, 'the courier profile renders its parts');
    assert.ok(parts.querySelector('.ded-joiner b'), 'items joined by a bold word');
    const det = prof.querySelector('details.ded-counts');
    assert.equal(det.open, true);
    assert.match(det.querySelector('summary').textContent, /^Clue counts \(\d+\)$/);
    assert.match(det.textContent, /Clues in this case \(guilty or not\)/);
    assert.match(det.textContent, /Found: /);
    assert.ok(det.querySelector('.ded-remaining'), 'a "Still hidden here" line under a slot with hidden cells');
    window.innerWidth = 600;
    ({ scene } = await open({ social, globals }));
    assert.equal(scene.container.querySelector('details.ded-counts').open, false);
    window.innerWidth = 1024;
});

test('mark buttons: a radio group with aria-checked; the profile picker after a guilty mark, the reasons after a clear one', async () => {
    const { social, globals } = pub('A', ['a_okafor_carry_1', 'a_okafor_want']);
    const { scene, rt } = await open({ social, globals });
    const group = card(scene, 'ded_a_okafor').querySelector('.ded-marks');
    assert.equal(group.getAttribute('role'), 'radiogroup');
    assert.equal(group.querySelector('[aria-pressed]'), null, 'aria-pressed is not valid on a radio');
    const und = ctl(scene, 'mark-undecided', 'ded_a_okafor');
    assert.equal(und.getAttribute('aria-checked'), 'true');
    assert.equal(und.getAttribute('tabindex'), '0');
    assert.equal(ctl(scene, 'mark-guilty', 'ded_a_okafor').getAttribute('tabindex'), '-1');
    assert.equal(ctl(scene, 'mark-guilty', 'ded_a_okafor').textContent, 'Cultist');
    assert.equal(card(scene, 'ded_a_okafor').querySelector('.ded-profile-pick'), null);
    assert.equal(scene.container.querySelector('.ded-extra'), null, 'no slot is reserved before a mark: nothing is in the card but the radios');
    assert.equal(scene.container.querySelector('.ded-extra-reserved'), null);
    const css = readFileSync(join(here, '../../public/break_escape/css/intel-board-deduction.css'), 'utf8');
    assert.ok(!/ded-extra-reserved|--ded-parts-rows/.test(css), 'the stylesheet reserves no height for the picker');
    assert.match(css, /\.ded-popover \{[^}]*position: absolute/, 'the popover is absolutely positioned');

    ctl(scene, 'mark-guilty', 'ded_a_okafor').click();
    await tick();
    assert.deepEqual(rt.writes, ['ded_mark:ded_a_okafor'], 'one mark, one key');
    assert.equal(ctl(scene, 'mark-guilty', 'ded_a_okafor').getAttribute('aria-checked'), 'true');
    const picker = card(scene, 'ded_a_okafor').querySelector('.ded-profile-pick');
    assert.equal(picker.getAttribute('role'), 'radiogroup');
    assert.ok(picker.parentNode.matches('.ded-verdict-row > .ded-marks + .ded-extra.ded-popover'), 'the picker opens as a popover anchored to the verdict row, in DOM order after the verdict radios');
    assert.equal(picker.parentNode.getAttribute('role'), 'group');
    assert.equal(picker.parentNode.getAttribute('aria-label'), picker.getAttribute('aria-label'), 'the popover keeps the picker label');
    assert.equal(document.activeElement, picker.querySelector('.ded-radio.is-on, .ded-radio'), 'focus moves into the popover');
    // Esc closes it and returns focus to the verdict button, without closing the board
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(card(scene, 'ded_a_okafor').querySelector('.ded-popover'), null, 'Esc closes the popover');
    assert.equal(document.activeElement, ctl(scene, 'mark-guilty', 'ded_a_okafor'), 'focus returns to the verdict button');
    assert.ok(scene.container.querySelector('.ded-root'), 'the board stays open');
    // a click on the chosen mark opens it again; a click outside closes it
    ctl(scene, 'mark-guilty', 'ded_a_okafor').click();
    await tick();
    assert.ok(card(scene, 'ded_a_okafor').querySelector('.ded-popover .ded-profile-pick'), 'clicking the chosen mark reopens the popover');
    scene.container.querySelector('.ded-title').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    assert.equal(card(scene, 'ded_a_okafor').querySelector('.ded-popover'), null, 'a click outside closes it');
    ctl(scene, 'mark-guilty', 'ded_a_okafor').click();
    await tick();
    assert.ok(card(scene, 'ded_a_okafor').querySelector('.ded-popover'));
    assert.ok(scene.container.querySelector('.ded-intro'), 'the intro stays after the first mark, so no row moves (it goes on the next visit)');
    ctl(scene, 'profile-courier', 'ded_a_okafor').click();
    await tick();
    assert.deepEqual(globals['ded_mark:ded_a_okafor'], { mark: 'guilty', profile: 'courier', because: [] });
    assert.match(scene.container.querySelector('.ded-live').textContent, /^Marked .+: Cultist \(Courier\)\.$/);
    assert.ok(card(scene, 'ded_a_okafor').querySelector('.ded-popover .ded-profile-pick + .ded-parts'), 'the chosen profile\'s parts, repeated unticked, inside the popover');

    ctl(scene, 'mark-clear', 'ded_a_venn').click();
    await tick();
    assert.deepEqual(rt.writes, ['ded_mark:ded_a_okafor', 'ded_mark:ded_a_okafor', 'ded_mark:ded_a_venn'], 'a second suspect writes only its own key');
    assert.equal(card(scene, 'ded_a_venn').querySelector('fieldset.ded-reasons'), null, 'no held clue, no reasons picker');
    ctl(scene, 'mark-clear', 'ded_a_okafor').click();
    await tick();
    const fs = card(scene, 'ded_a_okafor').querySelector('fieldset.ded-reasons');
    assert.ok(fs);
    assert.equal(fs.querySelector('legend').textContent, 'Which clues clear them? (optional: your debrief checks them)');
    const boxes = fs.querySelectorAll('input[type="checkbox"]');
    assert.equal(boxes.length, 2);
    boxes[0].checked = true;
    boxes[0].dispatchEvent(new window.Event('change'));
    await tick();
    assert.equal(globals['ded_mark:ded_a_okafor'].because.length, 1);
    assert.ok(!Object.keys(globals).some((k) => k === 'deduction_state'), 'no deduction_state global');
    assert.ok(Object.keys(globals).every((k) => k.startsWith('se_intel_') || k.startsWith('ded_mark:')), 'the board wrote nothing else');
});

test('the mark restores from its global after a reload; one profile skips the picker', async () => {
    const { social, globals } = pub('B', ['b_okoro_access']);
    globals['ded_mark:ded_b_okoro'] = { mark: 'guilty', profile: 'insider', because: [] };
    const { scene, rt } = await open({ social, globals });
    assert.equal(ctl(scene, 'mark-guilty', 'ded_b_okoro').getAttribute('aria-checked'), 'true');
    assert.equal(card(scene, 'ded_b_okoro').querySelector('.ded-profile-pick'), null);
    ctl(scene, 'mark-guilty', 'ded_b_lindqvist').click();
    await tick();
    assert.deepEqual(rt.calls.at(-1), ['setMark', 'ded_b_lindqvist', 'guilty', { profile: 'insider' }]);
    // B's board cannot make the call (calls are reports), so the first note of the visit adds the pointer
    assert.equal(scene.container.querySelector('.ded-live').textContent, 'Marked Erik Lindqvist: ENTROPY agent (Insider). Pencilled in: a note, not a call. To make a call, report them.');
});

test('keyboard: arrow keys move and select within the radio group; focus returns to the same control after the rebuild', async () => {
    const { social, globals } = pub('B');
    const { scene } = await open({ social, globals });
    const und = ctl(scene, 'mark-undecided', 'ded_b_haddad');
    und.focus();
    und.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await tick();
    const g = ctl(scene, 'mark-guilty', 'ded_b_haddad');
    assert.notEqual(g, und, 'the card was rebuilt');
    assert.equal(g.getAttribute('aria-checked'), 'true');
    assert.equal(document.activeElement, g, 'focus restored to the same control');
    for (const el of scene.root.querySelectorAll('button, input, summary')) {
        if (el.classList.contains('se-overlay-close')) continue;
        assert.ok(el.dataset.control, `${el.outerHTML.slice(0, 60)} has data-control`);
    }
});

test('the one live region survives rebuilds and is cleared then set per message', async () => {
    const { social, globals } = pub('B');
    const { scene } = await open({ social, globals });
    const live = scene.container.querySelectorAll('[aria-live]');
    assert.equal(live.length, 1);
    assert.equal(live[0].getAttribute('role'), 'status');
    ctl(scene, 'mark-clear', 'ded_b_morgan').click();
    await tick();
    assert.equal(scene.container.querySelector('[aria-live]'), live[0], 'the same node after a rebuild');
    assert.equal(live[0].textContent, 'Marked Gwen Morgan: Not an agent. Pencilled in: a note, not a call. To make a call, report them.');
    ctl(scene, 'mark-undecided', 'ded_b_morgan').click();
    await tick();
    assert.equal(live[0].textContent, 'Marked Gwen Morgan: Undecided.');
});

test('the nudge and its how line only when on and decidable; "Verdict given" text after a verdict; outcomes only when revealed', async () => {
    const { social, globals } = pub('B', ALL('B'));
    let { scene } = await open({ social, globals });
    const nudges = card(scene, 'ded_b_okoro').querySelectorAll('.ded-nudge');
    assert.equal(nudges.length, 2);
    assert.equal(nudges[0].textContent, 'You have enough on Ngozi Okoro.');
    assert.match(nudges[1].textContent, /^Check (the counts(: .+)?|the clues against the ‘What to look for’ page|how many there are)\.$/);
    // R3-1.4: the nudge lines sit above the clue slots, and outside the marks row
    const kids = [...card(scene, 'ded_b_okoro').children];
    const firstNudge = kids.findIndex((k) => k.classList.contains('ded-nudge'));
    const firstSlot = kids.findIndex((k) => k.classList.contains('ded-slot'));
    assert.ok(firstNudge >= 0 && firstSlot > firstNudge, 'nudge above the clues');
    const off = pub('B', ALL('B'), (s) => { s.deduction.nudge = false; });
    ({ scene } = await open(off));
    assert.equal(scene.container.querySelectorAll('.ded-nudge').length, 0);
    const none = pub('B', []);
    ({ scene } = await open(none));
    assert.equal(scene.container.querySelectorAll('.ded-nudge').length, 0, 'not decidable, no nudge');

    const cv = { verdicts: { ded_b_okoro: { value: 'guilty', kind: 'report' } }, outcomes: { ded_b_okoro: 'right_guilty' } };
    ({ scene } = await open({ ...pub('B', ALL('B')), caseView: cv }));
    const ok = card(scene, 'ded_b_okoro');
    assert.equal(ok.querySelector('.ded-marks'), null, 'a locked mark is not a control');
    assert.equal(ok.querySelector('.ded-locked').textContent, 'Verdict given: ENTROPY agent (reported)');
    assert.equal(ok.querySelector('.ded-verdict'), null, 'said once: no verdict line under the locked line');
    assert.equal(ok.querySelector('.ded-outcome-word').textContent, 'Right call');
    assert.match(ok.querySelector('.ded-outcome img').getAttribute('src'), /mark-tick\.png$/);
    assert.equal(card(scene, 'ded_b_lindqvist').querySelector('.ded-outcome'), null);
});

test('the final call: blocked names the undecided; the confirm is a modal in the shared look, focus on Go back, Esc is Go back', async () => {
    const blocked = pub('B', [], (s) => { finalB(s); s.deduction.verdicts.finalCall.requiresAll = true; });
    let { scene, rt } = await open({ ...blocked, params: { allowSubmit: true } });
    ctl(scene, 'make-call').click();
    assert.match(scene.container.querySelector('.ded-live').textContent, /^Mark every suspect first\. Still undecided: Ngozi Okoro, /);
    assert.equal(scene.container.querySelector('.ded-confirm'), null);

    const fine = pub('B', [], finalB);
    ({ scene, rt } = await open({ ...fine, params: { allowSubmit: true } }));
    assert.equal(ctl(scene, 'make-call').textContent, 'Make the call');
    ctl(scene, 'make-call').click();
    const dlg = scene.container.querySelector('.ded-confirm');
    assert.ok(dlg.classList.contains('game-confirm-dialog'));
    assert.equal(dlg.getAttribute('role'), 'dialog');
    assert.equal(dlg.getAttribute('aria-modal'), 'true');
    assert.equal(dlg.querySelectorAll('.game-confirm-btn').length, 2);
    assert.equal(dlg.querySelector('.se-overlay-close'), null, 'no × on the confirm');
    assert.match(dlg.textContent, /This closes the case\./);
    assert.match(dlg.textContent, /Anyone still Undecided will be cleared\./);
    assert.equal(document.activeElement.dataset.control, 'go-back');
    assert.equal(document.activeElement.textContent, 'Go back');
    assert.deepEqual(scene.getTestState().overlay.layers, ['final-confirm']);
    ended.length = 0;
    esc();
    assert.equal(scene.container.querySelector('.ded-confirm'), null, 'Esc runs Go back');
    assert.equal(ended.length, 0, 'and the board stays open');
    assert.deepEqual(scene.getTestState().overlay.layers, []);

    // Confirm: one submitFinal(); the board does not re-render itself after it
    ctl(scene, 'make-call').click();
    const body = scene.container.querySelector('.ded-cards');
    ctl(scene, 'confirm-call').click();
    await tick();
    assert.deepEqual(rt.calls.filter((c) => c[0] === 'submitFinal').length, 1);
    assert.equal(scene.container.querySelector('.ded-cards'), body, 'no self re-render');
    // a failed request: nothing changes and the board says so
    rt.submitAnswer = { ok: false, reason: 'network' };
    ctl(scene, 'make-call').click();
    ctl(scene, 'confirm-call').click();
    await tick();
    assert.equal(scene.container.querySelector('.ded-live').textContent, "Couldn't reach the case file. Try again.");
});

test('no "Make the call" without allowSubmit; footer lines', async () => {
    const fine = pub('B', [], (s) => { finalB(s); s.deduction.closeRoute = 'Make the call -- at the case file.'; });
    const { scene } = await open(fine);
    assert.equal(ctl(scene, 'make-call'), null);
    assert.equal(scene.container.querySelector('.ded-footer-line').textContent, 'Make the call – at the case file.');
});

// ---------------------------------------------------------------- views, retry and debrief

test('showView switches between the three views; the retry panel names nobody and its × and Esc decline', async () => {
    const r = revealed('B', { ded_b_okoro: 'right_guilty', ded_b_lindqvist: 'right_clear', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' });
    const cv = { closed: true, retry: 'due', disclosed: false, verdicts: {} };
    const { scene, rt } = await open({ ...r, caseView: cv });
    assert.equal(scene.getTestState().board.deduction.view, 'retry', 'closed with a retry due: the board picks the retry panel');
    const panel = scene.container.querySelector('.ded-retry-panel');
    assert.match(panel.textContent, /Some of your calls were not right\. Try again once, or see the debrief\./);
    assert.equal(ctl(scene, 'retry').textContent, 'Try again');
    assert.equal(ctl(scene, 'decline').textContent, 'See the debrief');
    for (const p of FX.B.people) assert.ok(!panel.textContent.includes(p.name), 'the retry panel names nobody');
    assert.deepEqual(scene.getTestState().overlay.layers, ['retry']);
    assert.equal(scene.getTestState().board.deduction.debrief, null);
    ended.length = 0;
    esc();
    await tick();
    scene.closeButton.click();
    await tick();
    assert.equal(rt.calls.filter((c) => c[0] === 'declineRetry').length, 2);
    assert.equal(ended.length, 0, 'the retry panel does not close the overlay itself');
    ctl(scene, 'retry').click();
    await tick();
    assert.equal(rt.calls.filter((c) => c[0] === 'retryCall').length, 1);
    assert.ok(scene.container.querySelector('.ded-retry-panel'), 'no self re-render after retryCall()');

    // the runtime switches the open board
    cv.retry = 'used'; cv.disclosed = true;
    assert.equal(scene.showView('debrief'), true);
    assert.deepEqual(scene.getTestState().overlay.layers, []);
    assert.ok(scene.container.querySelector('.ded-debrief'));
    scene.showView('board');
    assert.ok(scene.container.querySelector('.ded-marks') === null, 'closed: marks are not controls');
    assert.ok(ctl(scene, 'view-debrief'), '"View the debrief" once closed with no retry due');
    ctl(scene, 'view-debrief').click();
    assert.equal(scene.getTestState().board.deduction.view, 'debrief');
    assert.equal(scene.showView('nonsense'), false);
});

// BF-E2 R1 m4: the sticky intro is for an open board only
test('the intro line is not kept once the case has closed', async () => {
    const { social, globals } = pub('B', ['b_okoro_access']);
    const cv = { verdicts: {} };
    const { scene } = await open({ social, globals, caseView: cv });
    assert.ok(scene.container.querySelector('.ded-intro'), 'open board: the intro shows');
    cv.closed = true; cv.disclosed = false;
    scene.showView('board');
    assert.equal(scene.container.querySelector('.ded-intro'), null, 'closed board: no "Mark everyone" intro');
});

test('"View the debrief" is absent while a retry is due', async () => {
    const { social, globals } = pub('B', ALL('B'));
    const { scene } = await open({ social, globals, caseView: { closed: true, retry: 'due' }, params: { view: 'board' } });
    assert.equal(ctl(scene, 'view-debrief'), null);
});

test('the debrief: cards with Why lines, notes under the outcome words, Finish; × and Esc act as Finish', async () => {
    const r = revealed('B', { ded_b_okoro: 'right_guilty', ded_b_lindqvist: 'wrong_guilty', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' },
        (s) => { s.deduction.reveal.closingLine = 'Okoro -- all three.'; });
    r.globals.deduction_outcome_ded_b_lindqvist = 'wrong_guilty';
    r.globals['ded_mark:ded_b_lindqvist'] = { mark: 'guilty', profile: 'insider', because: [] };
    const cv = { closed: true, disclosed: true, retry: 'used', verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' }, ded_b_lindqvist: { value: 'guilty', kind: 'final' } } };
    const { scene, rt } = await open({ ...r, caseView: cv });
    assert.equal(scene.getTestState().board.deduction.view, 'debrief', 'closed and disclosed: the board picks the debrief');
    assert.equal(scene.container.querySelector('.ded-title').textContent, 'How the case stood');
    const cards = scene.container.querySelectorAll('.ded-dcard');
    assert.equal(cards.length, 4);
    const lind = card(scene, 'ded_b_lindqvist');
    assert.match(lind.querySelector('.ded-truth').textContent, /^The evidence says: Not an agent/);
    assert.ok(lind.querySelector('.ded-why li'), 'Why lines on the card');
    const outcome = lind.querySelector('.ded-outcome');
    assert.equal(outcome.querySelector('.ded-outcome-word').textContent, 'Wrong call');
    assert.match(outcome.querySelector('img').getAttribute('src'), /mark-cross\.png$/);
    const note = lind.querySelector('.ded-authored-note');
    assert.equal(note.textContent, 'The grievance alone does not make the profile. Raising it was their right.');
    assert.ok(outcome.compareDocumentPosition(note) & window.Node.DOCUMENT_POSITION_FOLLOWING, 'the note sits under the outcome words');
    assert.ok(card(scene, 'ded_b_okoro').querySelector('.ded-why li'), 'Why on a right call too');
    assert.equal(card(scene, 'ded_b_haddad').querySelector('.ded-verdict').textContent, 'Not named');
    assert.equal(scene.container.querySelector('.ded-closing').textContent, 'Okoro – all three.');
    assert.ok(scene.container.querySelector('.ded-noblame').textContent);
    assert.match(scene.container.querySelector('.ded-summary').textContent, /^Named and matched a profile: /);
    assert.equal(ctl(scene, 'finish').textContent, 'Finish');
    const st = scene.getTestState().board.deduction.debrief;
    for (const k of ['cards', 'saved', 'noBlame', 'summary']) assert.ok(k in st, k);
    for (const k of ['id', 'outcome', 'verdictKind', 'why', 'notRuledOut', 'alreadyHeld', 'settling', 'early', 'byCount', 'notes', 'otherProfile']) assert.ok(k in st.cards[0], k);

    ended.length = 0;
    esc();
    assert.equal(ended.length, 1, 'Esc acts as Finish: the overlay closes');
    assert.equal(ended[0].success, true);
    assert.equal(rt.calls.filter((c) => c[0] === 'finishDebrief').length, 1, 'then finishDebrief(), not awaited');
    assert.equal(rt.calls.filter((c) => c[0] === 'markSeen').length, 0);

    const again = await open({ ...r, caseView: cv });
    ended.length = 0;
    again.scene.closeButton.click();
    assert.equal(ended.length, 1);
    assert.equal(again.rt.calls.filter((c) => c[0] === 'finishDebrief').length, 1, 'the × acts as Finish');
    // R1-F1: no line while finishEnds is unknown; a line under Finish once it is known
    assert.equal(again.scene.container.querySelector('.ded-finish-line'), null);
    const known = await open({ ...r, caseView: cv, finishEnds: false });
    assert.equal(known.scene.container.querySelector('.ded-finish-line').textContent, 'Finish closes the case file. The mission goes on.');
    assert.equal(known.scene.container.querySelector('.ded-finish-line').nextElementSibling, ctl(known.scene, 'finish'), 'the line sits right above Finish');
    const ends = await open({ ...r, caseView: cv, finishEnds: true });
    assert.equal(ends.scene.container.querySelector('.ded-finish-line').textContent, 'Finish ends the mission.');
    const third = await open({ ...r, caseView: cv });
    ctl(third.scene, 'finish').click();
    assert.equal(third.rt.calls.filter((c) => c[0] === 'finishDebrief').length, 1);
});

// F-093: every way of leaving the debrief runs the full Finish, exactly once.
test('the debrief: every dismissal route runs Finish once (F-093)', async () => {
    const r = revealed('B', { ded_b_okoro: 'right_guilty', ded_b_lindqvist: 'wrong_guilty', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' });
    const cv = { closed: true, disclosed: true, retry: 'used', verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' } } };
    const finishes = (rt) => rt.calls.filter((c) => c[0] === 'finishDebrief').length;
    const routes = {
        'Escape (document keydown)': (scene) => esc(),
        'Escape then Escape again': (scene) => { esc(); esc(); },
        'the x button': (scene) => scene.closeButton.click(),
        'Enter on the focused Finish button': (scene) => {
            const f = ctl(scene, 'finish');
            f.focus();
            f.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            f.click();   // a browser turns Enter on a button into this click
        },
        'the base close (closeByPlayer, as the framework Esc handler does)': (scene) => scene.closeByPlayer(),
        'a forced close (complete(false), a hit or a displacing minigame)': (scene) => scene.complete(false),
        'a harness dismiss that goes straight to cleanup': (scene) => scene.cleanup()
    };
    for (const [name, go] of Object.entries(routes)) {
        const { scene, rt } = await open({ ...r, caseView: cv });
        assert.equal(scene.getTestState().board.deduction.view, 'debrief', name);
        go(scene);
        scene.cleanup();   // the framework runs cleanup after any close; it must not run Finish twice
        assert.equal(finishes(rt), 1, `${name}: finishDebrief ran exactly once`);
    }
    // not in the debrief: leaving the board runs no Finish
    const { social, globals } = pub('B', ['b_okoro_access']);
    const b = await open({ social, globals });
    b.scene.cleanup();
    assert.equal(finishes(b.rt), 0, 'the plain board never runs Finish on leaving');
});

test('leaving() in board view marks the clues seen once (Esc, forced close, harness dismiss); not in debrief', async () => {
    const seen = (rt) => rt.calls.filter((c) => c[0] === 'markSeen').length;
    const { social, globals } = pub('B', ['b_okoro_access']);
    const routes = { 'Escape': () => esc(), 'forced close': (scene) => scene.complete(false), 'harness dismiss': (scene) => scene.cleanup() };
    for (const [name, go] of Object.entries(routes)) {
        const b = await open({ social, globals });
        go(b.scene);
        b.scene.cleanup();
        assert.equal(seen(b.rt), 1, `${name}: markSeen ran once`);
    }
    const r = revealed('B', { ded_b_okoro: 'right_guilty' });
    const cv = { closed: true, disclosed: true, retry: 'used', verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' } } };
    const d = await open({ ...r, caseView: cv });
    d.scene.cleanup();
    assert.equal(seen(d.rt), 0, 'the debrief never marks clues seen on leaving');
});

test('getTestState().board.deduction carries every §6.8 key and no truth before disclosure', async () => {
    const { social, globals } = pub('B', ['b_okoro_access']);
    const { scene } = await open({ social, globals });
    const st = scene.getTestState().board;
    assert.equal(st.mode, 'deduction');
    const d = st.deduction;
    for (const k of ['view', 'title', 'closed', 'canSubmit', 'submitBlockedBy', 'progress', 'footerLine', 'clearsByDefault', 'profiles',
        'counts', 'remainingBySlot', 'stakesLine', 'briefText', 'suspects', 'live', 'debrief']) assert.ok(k in d, k);
    for (const k of ['id', 'found', 'total', 'destroyed', 'cells', 'mark', 'profile', 'locked', 'verdict', 'outcome', 'decidable', 'nudge', 'nudgeHow']) assert.ok(k in d.suspects[0], k);
    for (const k of ['fact', 'state', 'marked', 'isNew', 'recovered']) assert.ok(k in d.suspects[0].cells[0], k);
    assert.equal(d.debrief, null);
    assert.equal(d.suspects[0].outcome, null);
    assert.ok(!JSON.stringify(d).includes('"truth"'));
});

// ---------------------------------------------------------------- files and strings

test('every string the view uses is a §6.3 row or authored data; the view writes no Close/Cancel text and uses textContent', () => {
    const src = readFileSync(join(js, 'minigames/intel-board/deduction-view.js'), 'utf8');
    assert.doesNotMatch(src, /innerHTML\s*=/);
    assert.doesNotMatch(src, /'(Close|Cancel)'/);
    assert.doesNotMatch(src, /[✦✗✓✔✘★]/);
    assert.match(src, /^import \{[^}]*applyHeadshotBox[^}]*\} from '\.\.\/\.\.\/utils\/npc-headshot\.js';$/m);
    assert.match(src, /displayDashes/);
    assert.equal(S0.retryAgain, 'Try again');
});

test('intel-board-minigame.js: no new top-level import; the branch loads by import(); the ib-slot-stuck details stays', () => {
    const src = readFileSync(join(js, 'minigames/intel-board/intel-board-minigame.js'), 'utf8');
    const imports = src.match(/^import .*$/gm);
    assert.equal(imports.length, 4);
    assert.ok(!imports.some((l) => /deduction/.test(l)));
    assert.match(src, /import\('\.\/deduction-model\.js'\)/);
    assert.match(src, /import\('\.\/deduction-view\.js'\)/);
    assert.match(src, /h\('details', \{ class: 'ib-slot-stuck' \}/);
});

test('T6: the deduction stylesheet is not linked by the layout and every selector starts with the root class; pixel look only', () => {
    const css = readFileSync(join(cssDir, 'intel-board-deduction.css'), 'utf8');
    const show = readFileSync(join(root, 'app/views/break_escape/games/show.html.erb'), 'utf8');
    assert.ok(!show.includes('intel-board-deduction.css'), 'not linked by the layout');
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [...body.matchAll(/(^|[{}])\s*([^{}@]+?)\s*\{/g)].map((m) => m[2].trim()).filter(Boolean);
    assert.ok(selectors.length > 10);
    for (const sel of selectors) for (const one of sel.split(',')) assert.match(one.trim(), /^\.ded-root(\b|$)/, `selector ${one.trim()}`);
    assert.doesNotMatch(body, /border-radius|box-shadow|text-shadow|gradient\(/);
    assert.doesNotMatch(css, /Source Sans/);
    for (const m of body.matchAll(/font-family:\s*([^;]+);/g)) assert.match(m[1], /^var\(--se-font-(readable|address)\)$/);
    for (const m of body.matchAll(/font-size:\s*([^;]+);/g)) assert.match(m[1], /^\d+px$/, 'whole-pixel sizes');
    for (const m of body.matchAll(/border(?!-color)(?:-\w+)?:\s*([^;]+);/g)) assert.match(m[1], /^(2px solid|0|none)/, `border ${m[1]}`);
});

test('a repeated live message toggles a zero-width space so it is announced again (W2C-14)', async () => {
    const { social, globals } = pub('B');
    const { scene } = await open({ social, globals });
    const live = scene.container.querySelector('[aria-live]');
    const view = scene._deduction;
    view.announce('Saved.');
    assert.equal(live.textContent, 'Saved.');
    view.announce('Saved.');
    assert.equal(live.textContent, 'Saved.​', 'the second identical message differs');
    view.announce('Saved.');
    assert.equal(live.textContent, 'Saved.', 'the third returns to the plain text');
});

test('the deduction stylesheet link carries window.breakEscapeConfig.assetsVersion as ?v=', async () => {
    document.getElementById('intel-board-deduction-css')?.remove();
    window.breakEscapeConfig = { assetsVersion: 'abc123' };
    try {
        const { social, globals } = pub('B', ['b_okoro_access']);
        await open({ social, globals });
        assert.equal(document.getElementById('intel-board-deduction-css').getAttribute('href'), '/break_escape/css/intel-board-deduction.css?v=abc123');
    } finally { delete window.breakEscapeConfig; }
});

// ---------------------------------------------------------------- notes mode (blind playtests, P10-BL)

test('notes mode renders: the notes line, a pencil and "Your note:" before each suspect\'s marks, the notes look', async () => {
    const { scene } = await open(pub('A'));
    const line = scene.container.querySelector('.ded-notes');
    assert.ok(line, 'the notes line');
    assert.equal(line.textContent, 'Your marks are notes, not calls. To name a cultist, accuse them to their face.');
    assert.ok(line.querySelector('img.ded-icon[src$="pencil.png"]'));
    // above the cards, not inside one
    assert.equal(line.nextElementSibling.className, 'ded-cards');
    for (const s of FX.A.deduction.suspects) {
        const c = card(scene, s);
        assert.equal(c.querySelector('.ded-notes-label').textContent, 'Your note:');
        const group = c.querySelector('.ded-marks');
        assert.ok(group.classList.contains('ded-marks-notes'));
        assert.match(group.getAttribute('aria-label'), /: Your note:$/);
    }
    const st = scene.getTestState().board.deduction;
    assert.equal(st.notesMode, true);
    assert.equal(st.notesLine, line.textContent);
});

test('notes mode: after a mark, with no call made, the banner says so in place and the live region reads it once', async () => {
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    try {
        const { scene } = await open(pub('A'));
        const [s1, s2] = FX.A.deduction.suspects;
        const banner = () => scene.container.querySelector('.ded-notes');
        assert.equal(banner().dataset.marked, 'false');
        const cardsIndex = () => { const c = scene.container.querySelector('.ded-cards'); return [...c.parentNode.children].indexOf(c); };
        const at = cardsIndex();
        ctl(scene, 'mark-guilty', s1).click();
        await tick(); await tick();
        assert.equal(banner().textContent, 'Pencilled in: a note, not a call. To name a cultist, accuse them to their face.');
        assert.equal(banner().dataset.marked, 'true');
        assert.equal(cardsIndex(), at, 'the banner is swapped, not added: the cards keep their place');
        assert.match(scene.getTestState().board.deduction.live, /Pencilled in: a note, not a call\./);
        assert.equal(alerts.length, 0, 'no toast: it would sit behind the board');
        ctl(scene, 'mark-clear', s2).click();
        await tick(); await tick();
        assert.doesNotMatch(scene.getTestState().board.deduction.live, /Pencilled in/, 'read out once a visit');
        assert.match(banner().textContent, /^Pencilled in/);
        // back to nothing marked: the plain notes line
        ctl(scene, 'mark-undecided', s1).click(); await tick(); await tick();
        ctl(scene, 'mark-undecided', s2).click(); await tick(); await tick();
        assert.equal(banner().textContent, 'Your marks are notes, not calls. To name a cultist, accuse them to their face.');
    } finally { delete window.gameAlert; }
});

test('notes mode: no pointer once a call has been made, and none for an Undecided mark', async () => {
    const [s1, s2] = FX.A.deduction.suspects;
    const { scene } = await open({ ...pub('A'), caseView: { verdicts: { [s2]: { value: 'guilty', kind: 'accuse' } } } });
    ctl(scene, 'mark-clear', s1).click();
    await tick(); await tick();
    assert.equal(scene.container.querySelector('.ded-notes').textContent, 'Your marks are notes, not calls. To name a cultist, accuse them to their face.');
    assert.doesNotMatch(scene.getTestState().board.deduction.live, /Pencilled in/);
});

test('the board that makes the call (allowSubmit, final): verdict marks, no notes line, no pointer', async () => {
    {
        const { scene } = await open({ ...pub('B', [], finalB), params: { allowSubmit: true } });
        assert.ok(ctl(scene, 'make-call'));
        assert.equal(scene.container.querySelector('.ded-notes'), null);
        assert.equal(scene.container.querySelector('.ded-notes-label'), null);
        assert.equal(scene.container.querySelector('.ded-marks-notes'), null);
        assert.equal(scene.container.querySelector('.ded-intro').textContent, S0.boardIntro);
        const s1 = FX.B.deduction.suspects[0];
        ctl(scene, 'mark-clear', s1).click();
        await tick(); await tick();
        assert.equal(scene.container.querySelector('.ded-notes'), null);
        assert.doesNotMatch(scene.getTestState().board.deduction.live, /Pencilled in/);
        assert.equal(scene.getTestState().board.deduction.notesMode, false);
    }
});

test('the same final-call case opened without allowSubmit is notes: the call comes later', async () => {
    const { scene } = await open(pub('B', [], finalB));
    assert.equal(scene.container.querySelector('.ded-notes').textContent, 'Your marks are notes, not calls. The call comes later, naming everyone at once.');
    assert.equal(scene.container.querySelector('.ded-intro').textContent, 'Check each suspect against what to look for.');
});

// ---------------------------------------------------------------- popover review (PV-1, PV-2, PV-3, focus-out)

const VIEW = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-view.js')));
const openClear = async () => {
    const { social, globals } = pub('A', ['a_okafor_carry_1', 'a_okafor_want']);
    const r = await open({ social, globals });
    ctl(r.scene, 'mark-clear', 'ded_a_okafor').click();
    await tick();
    return r;
};
const rect = (top, bottom) => ({ top, bottom, left: 0, right: 100, width: 100, height: bottom - top });

test('PV-1: one Esc closes the clear-reasons popover with a checkbox focused, and focus returns to the mark', async () => {
    const { scene } = await openClear();
    const box = card(scene, 'ded_a_okafor').querySelector('.ded-popover input[type="checkbox"]');
    assert.ok(box);
    box.focus();
    assert.equal(document.activeElement, box, 'a reason checkbox has focus');
    ended.length = 0;
    esc();
    assert.equal(card(scene, 'ded_a_okafor').querySelector('.ded-popover'), null, 'the first Esc closes the popover (the overlay does not blur first)');
    assert.equal(document.activeElement, ctl(scene, 'mark-clear', 'ded_a_okafor'), 'focus returns to the mark');
    assert.equal(ended.length, 0, 'the board stays open');
});

test('PV-2: scroll is kept across re-renders of the same view, and each view keeps its own position', async () => {
    const { social, globals } = pub('A', ['a_okafor_carry_1']);
    const { scene } = await open({ social, globals });
    const body = scene.container.querySelector('.ded-body');
    assert.equal(scene.getTestState().board.deduction.view, 'board');
    body.scrollTop = 300;
    scene._deduction.render();
    assert.equal(body.scrollTop, 300, 'a re-render of the same view keeps the offset');
    scene.showView('debrief');
    assert.equal(body.scrollTop, 0, 'the debrief starts at the top, not at the board\'s offset');
    body.scrollTop = 40;
    scene.showView('board');
    assert.equal(body.scrollTop, 300, 'back on the board: its own saved position');
    scene.showView('debrief');
    assert.equal(body.scrollTop, 40, 'and the debrief its own');
});

test('PV-3: the clear popover opens below and is capped, so the clues above stay visible; it flips only with no usable room below', async () => {
    const { scene } = await openClear();
    const body = scene.container.querySelector('.ded-body');
    const box = card(scene, 'ded_a_okafor').querySelector('.ded-popover');
    assert.equal(box.dataset.kind, 'clear');
    const row = box.parentNode;
    Object.defineProperty(window, 'innerHeight', { value: 700, configurable: true });
    Object.defineProperty(box, 'scrollHeight', { value: 150, configurable: true });
    body.getBoundingClientRect = () => rect(0, 700);
    // 120 px below the row, 400 above: the old rule flipped up over the clues; now capped below
    row.getBoundingClientRect = () => rect(540, 580);
    VIEW.settlePopover(body);
    assert.ok(!box.classList.contains('ded-popover-up'), 'not flipped up over the clues');
    assert.equal(box.style.maxHeight, '116px', 'capped to the room below');
    // 30 px below, room above: flips, whole
    row.getBoundingClientRect = () => rect(640, 670);
    VIEW.settlePopover(body);
    assert.ok(box.classList.contains('ded-popover-up'), 'flips only when below is unusable and it fits above');
    // 30 px below and only 100 above: stays below, capped to the 88 px floor
    row.getBoundingClientRect = () => rect(100, 670);
    row.getBoundingClientRect = () => rect(100, 670);
    body.getBoundingClientRect = () => rect(0, 700);
    Object.defineProperty(box, 'scrollHeight', { value: 700, configurable: true });
    VIEW.settlePopover(body);
    assert.ok(!box.classList.contains('ded-popover-up'));
});

test('the popover closes on focus-out of its row, not on a focus loss with no target', async () => {
    const { scene } = await openClear();
    const sel = () => card(scene, 'ded_a_okafor').querySelector('.ded-popover');
    sel().querySelector('input').focus();
    sel().querySelector('input').blur();
    assert.ok(sel(), 'blur to nowhere (a re-render) leaves it open');
    ctl(scene, 'mark-clear', 'ded_a_okafor').focus();
    assert.ok(sel(), 'moving to the mark inside the row keeps it open');
    ctl(scene, 'mark-undecided', 'ded_a_venn').focus();
    assert.equal(sel(), null, 'Tab to another card closes it');
});

test('R3-E1: the grid counts view draws rows with pips and names; the summary nudge sits above the cards', async () => {
    const held = ['b_okoro_grievance', 'b_lindqvist_grievance', 'b_haddad_grievance', 'b_morgan_grievance', 'b_haddad_access', 'b_morgan_access'];
    const { social, globals } = pub('B', held, (s) => { s.deduction.countsView = 'grid'; s.deduction.nudge = 'summary'; });
    window.innerWidth = 1024;
    const { scene } = await open({ social, globals });
    const det = scene.container.querySelector('details.ded-counts');
    assert.match(det.textContent, /How many of each/);
    assert.ok(det.querySelectorAll('.ded-count-row').length > 0);
    assert.ok(det.querySelector('.ded-pip'));
    assert.equal(det.querySelector('.ded-remaining'), null, 'no "Still hidden here" line in grid mode');
    assert.doesNotMatch(det.textContent, /Still hidden|Not yet found/);
    const line = scene.container.querySelector('.ded-nudge-summary');
    assert.ok(line, 'the summary line is drawn');
    assert.match(line.textContent, /^You could settle \d+ more of them now\.$/);
    assert.equal(scene.container.querySelectorAll('.ded-nudge').length, 0, 'no per-card nudge');
    assert.ok(line.compareDocumentPosition(scene.container.querySelector('.ded-cards')) & 4, 'above the cards');
    assert.doesNotMatch(text(scene), /You have enough on/);
});
