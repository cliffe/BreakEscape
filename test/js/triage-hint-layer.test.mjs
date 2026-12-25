// The verdict hint layer (ca02_hint): in a CA episode's sort the verdict buttons show only their word;
// the one-line definitions come back after a wrong lock or a pause. Pure helpers and the overlay.
// Run with: node --test test/js/triage-hint-layer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'triage-hint-layer-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/global-condition.js', 'utils/parse-literal.js','minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };

const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const kinds = await mod('minigames/inbox-triage/triage-kinds.js');
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const { hintPolicy, verdictHintShown, defaultHintSchedule } = kinds;

// ── fixtures ─────────────────────────────────────────────────────────────────────────────────
const mail = (id, isPhish, extra = {}) => ({
    id, from: { name: 'Sender', address: `${id}@x.example` }, to: 'you@brightwell.example', subject: `Subject ${id}`, time: '09:00',
    body: 'Please look at this.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: isPhish ? { isPhish: true, flags: ['senderTrust'], perFlagNote: { senderTrust: 'odd sender' } }
        : { isPhish: false, flags: [], whyFine: { default: 'A genuine message.' } }, ...extra
});
const call = (id) => ({ id, kind: 'call', callerId: 'Gordon, Claims', time: '09:20', transcript: [{ who: 'Caller', text: 'Can you reset it?' }],
    truth: { isPhish: false, flags: [], whyFine: { default: 'Gordon is genuine.' } } });
const choiceCard = (id, truthExtra = {}) => ({ id, kind: 'choice', subject: 'A decision', time: '09:40', body: 'What do you do?',
    choice: { prompt: 'What do you do?', options: [{ id: 'go', label: 'Go ahead', verdict: 'trust' }, { id: 'tell', label: 'Tell security', verdict: 'report' }] },
    truth: { isPhish: false, flags: [], whyFine: { default: 'Fine.' }, ...truthExtra } });
const setOf = (messages, over = {}) => ({
    id: 'hl', title: 'HL', stage: 'mission', scoringProfile: 'awareness', verifyVerdict: true, feedbackMode: 'immediate', confirmPrompt: false,
    headerPanel: 'collapsed', glossary: 'closed', channelTells: ['vish_callback_pressure'],
    outcome: { setGlobalPrefix: 'hl_', passPercent: 0 }, messages, ...over
});

// A fake scheduler: records every start and cancel; `fire(i)` runs the i-th callback.
function fakeSched() {
    const log = { starts: [], cancels: 0 };
    const fn = (cb, ms) => {
        const rec = { cb, ms, cancelled: false };
        log.starts.push(rec);
        return () => { rec.cancelled = true; log.cancels += 1; };
    };
    fn.log = log;
    fn.fire = (i = log.starts.length - 1) => { log.starts[i].fired = true; log.starts[i].cb(); };
    fn.live = () => log.starts.filter((r) => !r.cancelled && !r.fired);
    return fn;
}
let current = null;
function open(set, params = {}) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const sched = params.hintSchedule || fakeSched();
    const s = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, skin: 'awareness', hintSchedule: sched, ...params });
    s._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = s;
    s.init();
    s.start();
    current = s;
    s.sched = sched;
    return s;
}
const $ = (s, q) => s.container.querySelector(q);
const $$ = (s, q) => [...s.container.querySelectorAll(q)];
const click = (n) => n.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const pick = (s, id) => click($(s, `.mail-row[data-id="${id}"]`));
const start = (s) => { click($(s, '.tri-start')); return s; };
const hints = (s) => $$(s, '.tri-actions .tri-verdict-hint');
const allHidden = (s) => hints(s).length > 0 && hints(s).every((h) => h.hidden === true);
const allShown = (s) => hints(s).length > 0 && hints(s).every((h) => h.hidden !== true);
function answer(s, id, action) {
    pick(s, id);
    click($(s, `.tri-verdict[data-action="${action}"]`));
    const confirm = $(s, '.tri-confirm');
    if (confirm) click(confirm);
}
const hv = (s) => s.getTestState().triage.verdictHints;

// ── 1 to 4: the pure helpers ─────────────────────────────────────────────────────────────────
test('hintPolicy defaults: layer only for the awareness skin at a non-check stage', () => {
    assert.deepEqual(hintPolicy({}, { skin: 'awareness', stage: 'mission' }), { mode: 'layer', afterMs: 20000, afterWrong: true });
    assert.equal(hintPolicy({}, { skin: 'awareness', stage: 'pre' }).mode, 'always');
    assert.equal(hintPolicy({}, { skin: 'awareness', stage: 'post' }).mode, 'always');
    assert.equal(hintPolicy({}, { skin: null, stage: 'mission' }).mode, 'always');
    assert.equal(hintPolicy(null, { skin: 'awareness', stage: 'mission', voicemailOnly: true }).mode, 'always');
    for (const ctx of [{ skin: 'awareness', stage: 'pre' }, { skin: null }, { skin: 'awareness', voicemailOnly: true }]) {
        assert.equal(hintPolicy({ verdictHints: { mode: 'layer' } }, ctx).mode, 'layer');
        assert.equal(hintPolicy({ verdictHints: { mode: 'off' } }, ctx).mode, 'off');
    }
    assert.equal(hintPolicy({ verdictHints: { mode: 'always' } }, { skin: 'awareness', stage: 'mission' }).mode, 'always');
    assert.equal(hintPolicy({ verdictHints: { mode: 'bogus' } }, { skin: 'awareness', stage: 'mission' }).mode, 'layer');
});

test('hintPolicy: afterMs clamps, 0 turns the pause off, end mode forces afterWrong off', () => {
    const ctx = { skin: 'awareness', stage: 'mission' };
    assert.equal(hintPolicy({ verdictHints: { afterMs: 1000 } }, ctx).afterMs, 3000);
    assert.equal(hintPolicy({ verdictHints: { afterMs: 500000 } }, ctx).afterMs, 120000);
    assert.equal(hintPolicy({ verdictHints: { afterMs: 0 } }, ctx).afterMs, 0);
    assert.equal(hintPolicy({ verdictHints: { afterMs: 'x' } }, ctx).afterMs, 20000);
    assert.equal(hintPolicy({ verdictHints: { afterWrong: false } }, ctx).afterWrong, false);
    assert.equal(hintPolicy({ feedbackMode: 'end' }, ctx).afterWrong, false);
    assert.equal(hintPolicy({ feedbackMode: 'end', verdictHints: { afterWrong: true } }, ctx).afterWrong, false);
});

test('verdictHintShown truth table', () => {
    const layer = { mode: 'layer', afterWrong: true };
    assert.equal(verdictHintShown({ policy: layer, paused: false, lastTone: null }), false);
    assert.equal(verdictHintShown({ policy: layer, paused: true, lastTone: null }), true);
    assert.equal(verdictHintShown({ policy: layer, paused: false, lastTone: 'wrong' }), true);
    assert.equal(verdictHintShown({ policy: { mode: 'layer', afterWrong: false }, paused: false, lastTone: 'wrong' }), false);
    assert.equal(verdictHintShown({ policy: layer, paused: false, lastTone: 'acceptable' }), false);
    assert.equal(verdictHintShown({ policy: layer, paused: false, lastTone: 'right' }), false);
    assert.equal(verdictHintShown({ policy: { mode: 'always' }, paused: false, lastTone: null }), true);
    assert.equal(verdictHintShown({ policy: { mode: 'off' }, paused: true, lastTone: 'wrong' }), false);
});

test('defaultHintSchedule unrefs the timer and returns a cancel function', () => {
    const realSet = globalThis.setTimeout; const realClear = globalThis.clearTimeout;
    try {
        let unrefs = 0; const cleared = [];
        const handle = { unref() { unrefs += 1; } };
        globalThis.setTimeout = () => handle;
        globalThis.clearTimeout = (h) => cleared.push(h);
        const cancel = defaultHintSchedule(() => {}, 20000);
        assert.equal(unrefs, 1);
        assert.equal(typeof cancel, 'function');
        cancel();
        assert.deepEqual(cleared, [handle]);
        globalThis.setTimeout = () => 7; // browser-like: a number with no unref
        assert.doesNotThrow(() => defaultHintSchedule(() => {}, 5)());
    } finally { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; }
});

// ── 5 to 12: the overlay ─────────────────────────────────────────────────────────────────────
test('layer: first message has every line hidden and the buttons named by their label', () => {
    const s = start(open(setOf([mail('a', true), mail('b', false)])));
    pick(s, 'a');
    assert.equal(hv(s).mode, 'layer');
    assert.ok(allHidden(s));
    const btns = $$(s, '.tri-actions .tri-verdict');
    assert.deepEqual(btns.map((b) => b.getAttribute('aria-label')), ['Trust', 'Report', 'Delete', 'Verify']);
    assert.ok(btns.every((b) => !b.hasAttribute('aria-describedby')));
    assert.equal($$(s, '.tri-actions .tri-verdict-word').length, 4);
});

test('pause fire: lines appear in place, described by id, focus kept', () => {
    const s = start(open(setOf([mail('a', true), mail('b', false)])));
    pick(s, 'a');
    assert.equal(s.sched.live().length, 1);
    assert.equal(s.sched.live()[0].ms, 20000);
    const first = $(s, '.tri-actions .tri-verdict'); first.focus?.();
    const focused = document.activeElement; const pane = s.reader.readPane; const top = pane.scrollTop;
    const row = $(s, '.tri-actions');
    s.sched.fire();
    assert.ok(allShown(s));
    assert.equal($(s, '.tri-actions'), row, 'no redraw');
    for (const b of $$(s, '.tri-actions .tri-verdict')) {
        const id = b.getAttribute('aria-describedby');
        assert.ok(id && document.getElementById(id) === b.querySelector('.tri-verdict-hint'));
    }
    assert.equal(document.activeElement, focused);
    assert.equal(pane.scrollTop, top); // jsdom keeps 0; the live proof is the real scroll check
    assert.equal(hv(s).shown, true);
});

test('pause fire after Show details un-hides the rebuilt row', () => {
    const s = start(open(setOf([mail('a', true), mail('b', false)])));
    pick(s, 'a');
    const oldRow = $(s, '.tri-actions'); const oldHints = hints(s);
    click($(s, '.mail-details-toggle'));
    const newRow = $(s, '.tri-actions');
    assert.notEqual(newRow, oldRow);
    s.sched.fire();
    assert.ok(allShown(s));
    assert.ok(oldHints.every((h) => h.hidden === true), 'old nodes untouched');
});

test('Back then fire changes nothing; reopen hides the lines and starts a fresh timer', () => {
    const s = start(open(setOf([mail('a', true), mail('b', false)])));
    pick(s, 'a');
    const firstStart = s.sched.log.starts.length - 1;
    s.reader.back();
    s.sched.fire(firstStart);
    assert.equal(hv(s)?.shown ?? false, false);
    pick(s, 'a');
    assert.ok(allHidden(s));
    assert.equal(s.sched.live().length, 1);
});

test('re-selecting the open message restarts the pause and the old callback does nothing', () => {
    const s = start(open(setOf([mail('a', true), mail('b', false)])));
    pick(s, 'a');
    const before = s.sched.log.starts.length;
    pick(s, 'a');
    assert.equal(s.sched.log.starts.length, before + 1);
    assert.equal(s.sched.log.starts[before - 1].cancelled, true);
    s.sched.fire(before - 1);
    assert.ok(allHidden(s));
    s.sched.fire(before);
    assert.ok(allShown(s));
});

test('reopening a message after its pause fired shows the lines at once with no new timer', () => {
    const s = start(open(setOf([mail('a', true), mail('b', false)])));
    pick(s, 'a');
    s.sched.fire();
    pick(s, 'b');
    const n = s.sched.log.starts.length;
    pick(s, 'a');
    assert.ok(allShown(s));
    assert.equal(s.sched.log.starts.length, n);
});

test('opening another message before the fire cancels the timer', () => {
    const s = start(open(setOf([mail('a', true), mail('b', false)])));
    pick(s, 'a');
    const first = s.sched.log.starts.length - 1;
    pick(s, 'b');
    assert.equal(s.sched.log.starts[first].cancelled, true);
    s.sched.fire(first);
    assert.ok(allHidden(s));
});

test('sheet open when the timer fires: lines un-hidden behind it, still shown on Back', () => {
    const s = start(open(setOf([mail('a', true), mail('b', false)], { confirmPrompt: true })));
    pick(s, 'a');
    click($(s, '.tri-verdict[data-action="report"]'));
    assert.ok($(s, '.tri-sheet'), 'the sheet is open');
    s.sched.fire();
    click($(s, '.tri-cancel'));
    assert.equal($(s, '.tri-sheet'), null);
    assert.ok(allShown(s));
});

test('no timer on an answered message or a choice card', () => {
    const s = start(open(setOf([mail('a', true), choiceCard('c')])));
    pick(s, 'c');
    assert.equal(s.sched.live().length, 0);
    assert.equal(hv(s).pending, false);
    answer(s, 'a', 'delete');
    const n = s.sched.log.starts.length;
    pick(s, 'a');
    assert.equal(s.sched.log.starts.length, n);
});

// ── 13 to 15: the carry ──────────────────────────────────────────────────────────────────────
test('wrong carry: a wrong lock shows the lines next; a right or acceptable one clears them', () => {
    const s = start(open(setOf([mail('p1', true), mail('p2', true), mail('r1', false), mail('p3', true)])));
    answer(s, 'p1', 'delete'); // Delete on a phish: not full marks
    pick(s, 'p2');
    assert.ok(allShown(s), 'after a wrong lock');
    answer(s, 'p2', 'report'); // right
    pick(s, 'r1');
    assert.ok(allHidden(s), 'after a right lock');
    answer(s, 'r1', 'report'); // Report on a real item: acceptable
    pick(s, 'p3');
    assert.ok(allHidden(s));
});

test('wrong carry through choice cards', () => {
    const wrongOverride = choiceCard('cx', { verdictPoints: { report: 30 } });
    const s = start(open(setOf([mail('p1', true), choiceCard('c1'), wrongOverride, mail('e1', false), mail('e2', false)])));
    answer(s, 'p1', 'trust'); // wrong
    pick(s, 'c1'); click($(s, '.tri-choice-option[data-action="go"]')); // right (Trust a real item)
    pick(s, 'e1');
    assert.ok(allHidden(s), 'a right choice clears the carry');
    pick(s, 'cx'); click($(s, '.tri-choice-option[data-action="tell"]')); // Report scores 30: tone acceptable, not right
    pick(s, 'e2');
    assert.ok(allShown(s), 'a not-full-marks choice brings the lines back');
});

test('end mode: a wrong lock does not leak, the pause still shows', () => {
    const s = start(open(setOf([mail('p1', true), mail('e1', false)], { feedbackMode: 'end', verdictHints: { mode: 'layer' } })));
    answer(s, 'p1', 'trust');
    pick(s, 'e1');
    assert.ok(allHidden(s));
    s.sched.fire();
    assert.ok(allShown(s));
});

test('reload: the most recent restored answer decides, and the resumed message gets the lines', () => {
    const ans = (id, verdict) => ({ id, verdict, flags: [], ms: 1, action: verdict });
    const msgs = () => [mail('p1', true), mail('p2', true), mail('e1', false)];
    // [wrong, right]: the last answer is right, so the resumed message (e1) is hidden, no click needed
    let s = open(setOf(msgs()), { restoreAnswers: [ans('p1', 'trust'), ans('p2', 'report')] });
    assert.equal(s.reader.selectedId, 'e1');
    assert.ok(allHidden(s), '[wrong, right] hides');
    assert.equal(hv(s).shown, false);
    // [right, wrong]: shown, and no pause is waiting
    s = open(setOf(msgs()), { restoreAnswers: [ans('p2', 'report'), ans('p1', 'trust')] });
    assert.equal(s.reader.selectedId, 'e1');
    assert.ok(allShown(s), '[right, wrong] shows');
    assert.equal(hv(s).shown, true);
    assert.equal(hv(s).pending, false, 'no extra timer when the carry already shows the lines');
    // a restored wrong choice card last
    const cx = choiceCard('cx', { verdictPoints: { report: 30 } });
    s = open(setOf([mail('p2', true), cx, mail('e1', false)]), { restoreAnswers: [ans('p2', 'report'), ans('cx', 'report')] });
    assert.equal(s.reader.selectedId, 'e1');
    assert.ok(allShown(s), 'a restored not-full-marks choice shows');
});

test('restart clears the carry and the pause record', () => {
    const s = start(open(setOf([mail('p1', true), mail('p2', true), mail('e1', false)])));
    pick(s, 'p1');
    s.sched.fire(); // the pause fires on p1
    assert.ok(s.hintShownFor.has('p1'));
    answer(s, 'p1', 'trust'); // wrong lock
    pick(s, 'p2');
    assert.ok(allShown(s), 'carry is on');
    s._restart(s.set);
    assert.equal(s.hintShownFor.size, 0);
    assert.equal(s.answers.size, 0);
    click($(s, '.tri-start'));
    pick(s, 'p1');
    assert.ok(allHidden(s), 'first message after a restart is hidden');
    assert.equal(hv(s).pending, true, 'with a fresh timer');
});

// ── 16: always mode renders what main renders ────────────────────────────────────────────────
test('mode always: the verdict row matches the snapshot captured from main', () => {
    const snap = JSON.parse(readFileSync(join(here, 'fixtures/triage_actions_always.json'), 'utf8'));
    assert.ok(snap.cases.length >= 6);
    for (const c of snap.cases) {
        const s = start(open(c.set, { skin: undefined, ...c.params }));
        pick(s, c.set.messages[0].id);
        const row = $(s, '.tri-actions').cloneNode(true);
        row.querySelector('.scroll-cue')?.remove(); // the pane's "More below" label, not part of the row
        assert.equal(row.outerHTML, c.actionsHtml, c.name);
        assert.equal(s.sched.log.starts.length, 0, `${c.name}: no timer`);
    }
});

// ── 17 to 20 ─────────────────────────────────────────────────────────────────────────────────
test('call rows under the layer: relabelled actions get aria-labels and the same triggers', () => {
    const set = setOf([call('k1'), mail('p1', true)], { labels: { callActions: { comply: { label: 'Let them in' } } } });
    const s = start(open(set));
    pick(s, 'k1');
    assert.ok(allHidden(s));
    const names = $$(s, '.tri-actions .tri-verdict').map((b) => b.getAttribute('aria-label'));
    assert.ok(names.includes('Let them in'));
    s.sched.fire();
    assert.ok(allShown(s));
});

test('mode off: the lines never show', () => {
    const s = start(open(setOf([mail('p1', true), mail('e1', false)], { verdictHints: { mode: 'off' } })));
    answer(s, 'p1', 'trust');
    pick(s, 'e1');
    assert.ok(allHidden(s));
    assert.equal(s.sched.log.starts.length, 0);
    assert.equal(hv(s).shown, false);
});

test('cleanup and the result step cancel a pending timer', () => {
    const a = start(open(setOf([mail('p1', true), mail('e1', false)])));
    pick(a, 'p1');
    a.cleanup();
    assert.equal(a.sched.live().length, 0);
    current = null;
    const b = start(open(setOf([mail('p1', true), mail('e1', false)])));
    pick(b, 'p1');
    b._showStep('result');
    assert.equal(b.sched.live().length, 0);
});

test('getTestState reports the layer', () => {
    const s = start(open(setOf([mail('p1', true)])));
    pick(s, 'p1');
    assert.deepEqual(hv(s), { mode: 'layer', afterMs: 20000, afterWrong: true, shown: false, pending: true });
    s.sched.fire();
    assert.deepEqual(hv(s), { mode: 'layer', afterMs: 20000, afterWrong: true, shown: true, pending: false });
});

test('the check stages keep their lines even with the skin', () => {
    const s = start(open(setOf([mail('p1', true)], { stage: 'pre' }), { stage: 'pre' }));
    pick(s, 'p1');
    assert.equal(hv(s).mode, 'always');
    assert.ok(allShown(s));
});

// ── Phone group 8: the briefed class (a short screen hides the hint lines only on these rows) ──
test('phone group 8: the open verdict row is briefed only when the brief explained its buttons', () => {
    const cls = (set, id) => {
        const s = start(open({ verdictHints: { mode: 'always' }, ...set }));
        pick(s, id);
        return $(s, '.tri-actions-open').classList.contains('tri-actions-briefed');
    };
    assert.equal(cls(setOf([mail('p1', true)]), 'p1'), true, 'email: the verdict legend');
    assert.equal(cls(setOf([call('k1'), mail('p1', true)]), 'k1'), true, 'call in a mixed queue: the "On a call" line');
    assert.equal(cls(setOf([call('k1')]), 'k1'), true, 'call-only queue: legend dropped, the "On a call" line stays');
    assert.equal(cls(setOf([mail('p1', true)], { compactBrief: true }), 'p1'), false, 'compact brief: no legend');
    assert.equal(cls(setOf([call('k1')], { compactBrief: true }), 'k1'), false, 'compact brief: no call line');
});

test('phone group 8: a reload that resumes past the brief is not briefed, so the lines stay', () => {
    const set = setOf([mail('p1', true), mail('p2', true)], { verdictHints: { mode: 'always' } });
    const s = open(set, { onProgress() {}, restoreAnswers: [{ id: 'p1', verdict: 'report', flags: ['senderTrust'] }] });
    assert.equal(s.step, 'sort', 'resumed in the Sort step');
    assert.ok(allShown(s));
    assert.equal($(s, '.tri-actions-open').classList.contains('tri-actions-briefed'), false);
});

test('phone group 8: under the hint layer a line shown after a wrong lock is not on a briefed row', () => {
    const s = start(open(setOf([mail('p1', true), mail('p2', true)])));
    assert.equal(hv(s).mode, 'layer');
    pick(s, 'p1');
    assert.equal($(s, '.tri-actions-open').classList.contains('tri-actions-briefed'), false);
    answer(s, 'p1', 'trust');
    pick(s, 'p2');
    assert.ok(allShown(s), 'the lines came back');
    assert.equal($(s, '.tri-actions-open').classList.contains('tri-actions-briefed'), false);
});
