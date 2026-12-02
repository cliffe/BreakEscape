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
