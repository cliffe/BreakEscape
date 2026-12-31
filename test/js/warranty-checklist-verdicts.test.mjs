// Warranty checklist opt-in fields: verdictVar, feedback after submit, hintOnRequest.
// Without them the checklist behaves as before. The real module runs against jsdom.
// Run with: node test/js/warranty-checklist-verdicts.test.mjs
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

const { WarrantyChecklistMinigame } = await import(
    pathToFileURL(join(js, 'minigames/warranty-checklist/warranty-checklist-minigame.js')).href);

const HOSTILE = 'Vault <u class="x">bold</u> <img src=x onerror="window.__pwned=1"> & "q" \'s\'';

const plain = () => [
    { id: 'w1', code: 'W-1', title: 'One', context: 'c', hint: 'hint one' },
    { id: 'w2', code: 'W-2', title: 'Two', context: 'c', hint: 'hint two' }
];
const rich = () => plain().map((w, i) => ({
    ...w,
    verdictVar: `${w.id}_verdict`,
    hintOnRequest: true,
    feedback: { compliant: `c${i}`, arguable: `a${i}`, breached: `b${i}` }
}));

let emitted;
let broadcast;

function fresh(globals = {}) {
    emitted = [];
    broadcast = [];
    window.__pwned = undefined;
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    window.gameScenario = { globalVariables: {} };
    window.gameState = { globalVariables: { warranty_evidence_reviewed: true, ...globals } };
    window.eventDispatcher = { emit: (name, data) => emitted.push([name, data.value]) };
    window.npcConversationStateManager = { broadcastGlobalVariableChange: (n, v) => broadcast.push([n, v]) };
}

function open(warranties, extra = {}) {
    document.body.innerHTML = '<div id="mg"></div>';
    const mg = new WarrantyChecklistMinigame(document.getElementById('mg'),
        { lockable: { scenarioData: { minigameData: { warranties, ...extra } } } });
    mg.init();
    return mg;
}

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const pick = (id, v) => $(`.wcc-verdict-btn[data-warranty="${id}"][data-verdict="${v}"]`).click();
const submit = () => $('#wcc-submit-btn').click();
const feedbackText = () => $$('.wcc-feedback').map((e) => e.textContent);

test('no new fields: hint shown, no button, no feedback, the same globals as before', () => {
    fresh();
    open(plain());
    assert.deepEqual($$('.wcc-hint').map((e) => e.textContent), ['hint one', 'hint two']);
    assert.equal($('.wcc-hint-btn'), null);
    assert.equal($('.wcc-hint-block'), null);
    pick('w1', 'compliant');
    pick('w2', 'breached');
    submit();
    assert.equal($('.wcc-feedback'), null);
    assert.equal($('.wcc-hint'), null);
    assert.deepEqual(broadcast.map((b) => b[0]),
        ['warranty_checklist_complete', 'ins001_assessed', 'ins003_assessed']);
});

test('verdictVar: written on submit only, synced and emitted, before the completion global', () => {
    fresh();
    open(rich());
    pick('w1', 'arguable');
    pick('w2', 'breached');
    assert.equal(window.gameState.globalVariables.w1_verdict, undefined);
    submit();
    for (const store of [window.gameState.globalVariables, window.gameScenario.globalVariables]) {
        assert.equal(store.w1_verdict, 'arguable');
        assert.equal(store.w2_verdict, 'breached');
    }
    assert.deepEqual(broadcast.slice(0, 3).map((b) => b[0]), ['w1_verdict', 'w2_verdict', 'warranty_checklist_complete']);
    assert.ok(emitted.some(([n, v]) => n === 'global_variable_changed:w2_verdict' && v === 'breached'));
});

test('feedback: only after submit, matching the verdict, and again on reopen', () => {
    fresh();
    const mg = open(rich());
    pick('w1', 'compliant');
    pick('w2', 'arguable');
    assert.equal($('.wcc-feedback'), null);
    assert.ok(!document.body.textContent.includes('c0'));
    submit();
    assert.deepEqual(feedbackText(), ['c0', 'a1']);
    mg.cleanup?.();
    open(rich());
    assert.deepEqual(feedbackText(), ['c0', 'a1']);
});

test('reload: verdicts and feedback come from the saved verdict globals', () => {
    fresh({ warranty_checklist_complete: true, w1_verdict: 'breached', w2_verdict: 'compliant' });
    assert.equal(window.gameState.warrantyChecklist, undefined);
    open(rich());
    assert.deepEqual(feedbackText(), ['b0', 'c1']);
    assert.deepEqual($$('.wcc-verdict-btn.selected').map((b) => b.dataset.verdict), ['breached', 'compliant']);
});

test('reload: an unknown saved value gives no verdict and no feedback', () => {
    fresh({ warranty_checklist_complete: true, w1_verdict: '__proto__', w2_verdict: '' });
    open(rich());
    assert.equal($('.wcc-feedback'), null);
    assert.equal($('.wcc-verdict-btn.selected'), null);
});

test('hintOnRequest: the hint is not in the page until the button is pressed', () => {
    fresh();
    open(rich());
    assert.equal($('.wcc-hint'), null);
    assert.ok(!document.body.innerHTML.includes('hint one'));
    const btn = $('.wcc-hint-btn');
    assert.equal(btn.tagName, 'BUTTON');
    assert.equal(btn.getAttribute('type'), 'button');
    assert.equal(btn.getAttribute('aria-expanded'), 'false');
    btn.focus();
    btn.click();
    assert.equal(document.activeElement, btn, 'focus stays on the button');
    assert.equal(btn.getAttribute('aria-expanded'), 'true');
    assert.deepEqual($$('.wcc-hint').map((e) => e.textContent), ['hint one']);
    pick('w1', 'compliant');
    assert.deepEqual($$('.wcc-hint').map((e) => e.textContent), ['hint one'], 'stays open over a re-render');
    $('.wcc-hint-btn').click();
    assert.equal($('.wcc-hint'), null);
    pick('w2', 'compliant');
    submit();
    assert.equal($('.wcc-hint-btn'), null);
});

test('hostile text in feedback and hint shows as text', () => {
    fresh();
    const rows = rich();
    rows[0].hint = HOSTILE;
    rows[0].feedback.compliant = HOSTILE;
    open(rows);
    $('.wcc-hint-btn').click();
    assert.equal($('.wcc-hint').textContent, HOSTILE);
    assert.equal($('#mg u, #mg img'), null);
    pick('w1', 'compliant');
    assert.equal($('.wcc-hint').textContent, HOSTILE);
    assert.equal($('#mg u, #mg img'), null);
    pick('w2', 'compliant');
    submit();
    assert.equal($('.wcc-feedback').textContent, HOSTILE);
    assert.equal($('#mg u, #mg img'), null);
    assert.equal(window.__pwned, undefined);
});

function submitAll(extra) {
    open(rich(), extra);
    pick('w1', 'compliant');
    pick('w2', 'arguable');
    submit();
}
const pending = () => $('.wcc-pending-note')?.textContent;
const DEFAULT_PENDING = 'Submitted. Notes on your marks will appear here later.';

test('no feedbackGateVar: feedback on submit and no pending line', () => {
    fresh();
    submitAll({ feedbackPendingText: 'unused' });
    assert.deepEqual(feedbackText(), ['c0', 'a1']);
    assert.equal($('.wcc-pending-note'), null);
});

test('gate false holds feedback out of the page; true on reopen shows it', () => {
    fresh({ talked: false });
    const extra = { feedbackGateVar: 'talked' };
    open(rich(), extra);
    assert.equal($('.wcc-pending-note'), null, 'nothing before submit');
    submitAll(extra);
    assert.equal($('.wcc-feedback'), null);
    assert.ok(!document.body.textContent.includes('c0'));
    assert.equal(pending(), DEFAULT_PENDING);
    window.gameState.globalVariables.talked = true;
    open(rich(), extra);
    assert.deepEqual(feedbackText(), ['c0', 'a1']);
    assert.equal($('.wcc-pending-note'), null);
});

test('gate true before submit: feedback on submit', () => {
    fresh({ talked: true });
    submitAll({ feedbackGateVar: 'talked' });
    assert.deepEqual(feedbackText(), ['c0', 'a1']);
    assert.equal($('.wcc-pending-note'), null);
});

test('pending text comes from the scenario and shows as text', () => {
    fresh();
    submitAll({ feedbackGateVar: 'talked', feedbackPendingText: HOSTILE });
    assert.equal(pending(), HOSTILE);
    assert.equal($('#mg u, #mg img'), null);
    assert.equal(window.__pwned, undefined);
});

test('Tough (window.beHintLayers false) offers no on-request Hint; a hint that is always shown stays', () => {
    fresh();
    globalThis.beHintLayers = false;
    try {
        open(rich());
        assert.equal($('.wcc-hint-btn'), null);
        assert.equal($('.wcc-hint'), null);
        fresh();
        globalThis.beHintLayers = false;
        open(plain());
        assert.equal($$('.wcc-hint').length, 2);
        globalThis.beHintLayers = true;
        fresh();
        open(rich());
        assert.equal($$('.wcc-hint-btn').length, 2);
    } finally {
        delete globalThis.beHintLayers;
    }
});
