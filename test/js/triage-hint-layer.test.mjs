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
    'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/global-condition.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js'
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
    options: [{ id: 'go', label: 'Go ahead', verdict: 'trust' }, { id: 'tell', label: 'Tell security', verdict: 'report' }],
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
    fn.fire = (i = log.starts.length - 1) => log.starts[i].cb();
    fn.live = () => log.starts.filter((r) => !r.cancelled);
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

