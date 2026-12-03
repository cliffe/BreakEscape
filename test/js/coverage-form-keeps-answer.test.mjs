// P10b-E11: the coverage decision form keeps its answer. With submittedVar, a
// submit saves the answers; a reopen shows them read-only and runs no action
// again. headerOrg replaces the insurer name in the subtitle; without either
// key the form behaves as before.
// Run with: bin/test-js test/js/coverage-form-keeps-answer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { CoverageDecisionFormMinigame } = await import(pathToFileURL(join(js, 'minigames/coverage-decision-form/coverage-decision-form-minigame.js')).href);

function fresh(globals = {}) {
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    window.gameState = { globalVariables: globals };
    window.npcManager = undefined;
    return document.getElementById('mg');
}

const opts = (id) => [{ value: `${id}a`, label: 'A', sublabel: '' }, { value: `${id}b`, label: 'B', sublabel: '' }];
const base = (extra = {}) => ({
    headerRef: 'REF-1', claimsManager: 'Ms X',
    sections: [{ id: 's1', title: 'T1', description: 'd', options: opts('s1') }, { id: 's2', title: 'T2', description: 'd', options: opts('s2') }],
    completionActions: [{ setVariable: 'decision', fromSection: 's1' }, { setVariable: 'done', value: true }],
    ...extra,
});
const make = (md, globals) => {
    const mg = new CoverageDecisionFormMinigame(fresh(globals), { lockable: { scenarioData: { minigameData: md } } });
    mg.init();
    return mg;
};
const pick = (mg, name, value) => {
    const r = mg._radios(name).find(x => x.value === value);
    r.checked = true;
    r.dispatchEvent(new window.Event('change'));
};

test('submit then reopen: answers shown read-only, no action run twice', () => {
    const md = base({ submittedVar: 'form_answers' });
    const first = make(md);
    pick(first, 's1', 's1b');
    pick(first, 's2', 's2a');
    first._onSubmit();
    const globals = window.gameState.globalVariables;
    assert.deepEqual(globals.form_answers, { s1: 's1b', s2: 's2a' });
    assert.equal(globals.decision, 's1b');

    // A reopen with the saved globals; count writes
    const writes = [];
    const saved = { ...globals };
    const second = make(md, saved);
    const orig = second._setGlobalAndNotify.bind(second);
    second._setGlobalAndNotify = (n, v) => { writes.push(n); orig(n, v); };
    second._onSubmit();
    assert.equal(second._submitted, true);
    assert.equal(second._checked('s1').value, 's1b');
    assert.equal(second._checked('s2').value, 's2a');
    assert.ok(second._radios('s1').every(r => r.disabled), 'radios read-only');
    assert.ok(second.gameContainer.querySelector('#cdf-submitted-badge').classList.contains('visible'));
    assert.deepEqual(writes, [], 'no action re-run');
});

test('a fresh form with submittedVar unset is still open', () => {
    const mg = make(base({ submittedVar: 'form_answers' }));
    assert.equal(mg._submitted, false);
    assert.ok(mg._radios('s1').every(r => !r.disabled && !r.checked));
});

test('without the new keys: submit writes the same globals, no extra one', () => {
    const mg = make(base());
    pick(mg, 's1', 's1a');
    pick(mg, 's2', 's2b');
    mg._onSubmit();
    assert.deepEqual(window.gameState.globalVariables, { decision: 's1a', done: true });
    // A reopen of a keyless form is blank
    const again = make(base(), { ...window.gameState.globalVariables });
    assert.equal(again._submitted, false);
});

test('headerOrg replaces the insurer name; default unchanged', () => {
    assert.match(make(base()).consoleSubtitle(), /^Meridian Cyber Insurance — Policy Ref: REF-1/);
    assert.match(make(base({ headerOrg: 'Acme Re' })).consoleSubtitle(), /^Acme Re — Policy Ref: REF-1/);
});

test('a {} default for submittedVar is not a submission; a non-empty object is', () => {
    const open = make(base({ submittedVar: 'form_answers' }), { form_answers: {} });
    assert.equal(open._submitted, false);
    assert.ok(open._radios('s1').every(r => !r.disabled));
    const done = make(base({ submittedVar: 'form_answers' }), { form_answers: { s1: 's1a', s2: 's2b' } });
    assert.equal(done._submitted, true);
});

// ── R3-E2 (R3-6.3(c), R3-6.4): sectionDefaults and the label keys, all opt-in ──────
test('label keys: refLabel, managerLabel, submitLabel, submittedLabel replace the hard-coded text', () => {
    const mg = make(base({ refLabel: 'Ref', managerLabel: 'Insider-risk lead', submitLabel: 'Send to HR', submittedLabel: 'Review recorded', formTitle: 'Review form' }));
    assert.match(mg.consoleSubtitle(), /Ref: REF-1 — Insider-risk lead: Ms X$/);
    assert.equal(mg.params.title, 'Review form');
    const btn = mg.gameContainer.querySelector('#cdf-submit-btn');
    assert.equal(btn.textContent, 'Send to HR');
    assert.match(mg.gameContainer.querySelector('#cdf-submitted-badge').textContent, /Review recorded — REF-1/);
    pick(mg, 's1', 's1a');
    pick(mg, 's2', 's2a');
    mg._onSubmit();
    assert.equal(btn.textContent, 'Review recorded');
});

test('label keys: absent means today\'s text', () => {
    const mg = make(base());
    assert.match(mg.consoleSubtitle(), /Policy Ref: REF-1 — Claims Manager: Ms X$/);
    assert.equal(mg.params.title, 'Coverage Recommendation Form');
    const btn = mg.gameContainer.querySelector('#cdf-submit-btn');
    assert.equal(btn.textContent, '[SUBMIT RECOMMENDATION ▶]');
    assert.match(mg.gameContainer.querySelector('#cdf-submitted-badge').textContent, /RECOMMENDATION LOGGED/);
    pick(mg, 's1', 's1a');
    pick(mg, 's2', 's2a');
    mg._onSubmit();
    assert.equal(btn.textContent, 'RECOMMENDATION SUBMITTED');
});

test('label keys are text, never markup', () => {
    const mg = make(base({ submitLabel: '<img src=x onerror="window.__p=1">', submittedLabel: '<b>done</b>' }));
    assert.equal(mg.gameContainer.querySelector('#cdf-submit-btn img'), null);
    assert.equal(mg.gameContainer.querySelector('#cdf-submitted-badge b'), null);
});

test('sectionDefaults: a truthy global pre-selects that option; the rest start blank', () => {
    const md = base({ sectionDefaults: { s1: { fromGlobal: 'referred_s1', value: 's1b' }, s2: { fromGlobal: 'referred_s2', value: 's2b' } } });
    const mg = make(md, { referred_s1: true, referred_s2: false });
    assert.equal(mg._checked('s1').value, 's1b');
    assert.equal(mg._checked('s2'), null);
    assert.ok(mg._checked('s1').closest('.cdf-radio-row').classList.contains('cdf-selected'));
    assert.equal(mg.gameContainer.querySelector('#cdf-submit-btn').disabled, true, 'one section still open');
    pick(mg, 's2', 's2a');
    assert.equal(mg.gameContainer.querySelector('#cdf-submit-btn').disabled, false);
    mg._onSubmit();
    assert.equal(window.gameState.globalVariables.decision, 's1b', 'the default counts as the answer');
});

test('sectionDefaults: the player can change it, a bad value or section is ignored, and a saved submission wins', () => {
    const md = base({ submittedVar: 'form_answers', sectionDefaults: {
        s1: { fromGlobal: 'g', value: 's1b' }, s2: { fromGlobal: 'g', value: 'no_such_option' }, ghost: { fromGlobal: 'g', value: 'x' }, s3: 'junk' } });
    const mg = make(md, { g: true });
    assert.equal(mg._checked('s1').value, 's1b');
    assert.equal(mg._checked('s2'), null, 'a value that names no option leaves it blank');
    pick(mg, 's1', 's1a');
    assert.equal(mg._checked('s1').value, 's1a');
    const done = make(md, { g: true, form_answers: { s1: 's1a', s2: 's2b' } });
    assert.equal(done._checked('s1').value, 's1a', 'the saved answer, not the default');
    assert.equal(done._submitted, true);
});

test('sectionDefaults absent: nothing pre-selected (default unchanged)', () => {
    const mg = make(base(), { referred_s1: true });
    assert.equal(mg._checked('s1'), null);
});
