// R3-E2 (BLIND_FIXES_R3 R3-6.3(b)): a confirm_action run from an open coverage form's submit is
// drawn over the form on the same click. The real coverage form, scenario triggers, applyActions
// and gameConfirm run against jsdom; the form stays open (never closed) until the confirm is
// answered. The CSS is read from the stylesheets, because jsdom does not lay out: the dialog's
// layer must sit above the minigame container's.
// Run with: bin/test-js test/js/confirm-over-form.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const js = join(root, 'js');
const url = (p) => pathToFileURL(join(js, p)).href;

const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;

await import(url('systems/notifications.js'));
const { applyActions } = await import(url('systems/apply-actions.js'));
const { installScenarioTriggers } = await import(url('systems/scenario-triggers.js'));
const { default: Dispatcher } = await import(url('systems/npc-events.js'));
const { evaluateActionCondition } = await import(url('utils/global-condition.js'));
const { CoverageDecisionFormMinigame } = await import(url('minigames/coverage-decision-form/coverage-decision-form-minigame.js'));

const tick = () => new Promise((r) => setTimeout(r, 0));

const TRIGGER = {
    id: 't_review_done',
    on: 'global_variable_changed:review_done',
    where: { value: true },
    condition: '!globalVars.closed',
    actions: [{
        type: 'confirm_action',
        text: 'Send the review?',
        confirmLabel: 'Send it',
        cancelLabel: 'Not yet',
        onConfirm: [{ type: 'set_global', key: 'sent', value: true }]
    }]
};

const FORM = {
    headerRef: 'R-1', claimsManager: 'Lead',
    sections: [{ id: 's1', title: 'T', description: 'd', options: [{ value: 'a', label: 'A', sublabel: '' }, { value: 'b', label: 'B', sublabel: '' }] }],
    completionActions: [{ setVariable: 'review_done', value: true }]
};

function setup(deduction = false) {
    window.gameScenario = deduction ? { social: { deduction: { suspects: [] } } } : {};
    document.body.innerHTML = '<div id="notification-container"></div><div id="mg" class="minigame-container"></div>';
    const dispatcher = new Dispatcher();
    window.eventDispatcher = dispatcher;
    window.gameState = { globalVariables: { review_done: false, closed: false, sent: false } };
    window.npcManager = undefined;
    window.evaluateActionCondition = evaluateActionCondition;
    window.applyActions = applyActions;
    window.ended = [];
    window.MinigameFramework = { currentMinigame: null, endMinigame: (ok) => window.ended.push(ok) };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    const triggers = installScenarioTriggers({ scenario: { triggers: [TRIGGER] }, dispatcher, applyActions });
    dispatcher.emit('game_loaded', {});
    const mg = new CoverageDecisionFormMinigame(document.getElementById('mg'), { lockable: { scenarioData: { minigameData: FORM } } });
    mg.init();
    window.MinigameFramework.currentMinigame = mg;
    return { mg, triggers };
}

const zOf = (file, selector) => {
    const css = readFileSync(join(root, 'css', file), 'utf8');
    const esc = selector.replace(/[.]/g, '\\.');
    const block = css.match(new RegExp(`(?:^|\\n)${esc}\\s*\\{([^}]*)\\}`))?.[1] || '';
    return Number((block.match(/z-index:\s*(\d+)/) || [])[1]);
};

test('the confirm is in the DOM, on top and focused on the same click as the submit, form still open', async () => {
    const { mg, triggers } = setup();
    mg._radios('s1')[0].checked = true;
    mg._radios('s1')[0].dispatchEvent(new window.Event('change'));
    mg.gameContainer.querySelector('#cdf-submit-btn').click();   // the player's click

    // Same click: nothing awaited, the form was not closed
    const overlay = document.querySelector('.game-confirm-overlay');
    assert.ok(overlay, 'the confirm is in the DOM straight after the submit');
    assert.ok(document.getElementById('mg').isConnected, 'the form is still open');
    assert.equal(window.gameState.globalVariables.review_done, true);
    assert.equal(overlay.parentElement, document.body, 'drawn on the body, not inside the form');
    assert.equal(document.body.lastElementChild, overlay, 'last in the body: above the form in paint order');
    assert.ok(!overlay.hidden && overlay.style.display !== 'none', 'visible');
    assert.equal(document.activeElement, overlay.querySelector('.game-confirm-cancel'), 'the safe choice takes focus');
    assert.equal(overlay.querySelector('.game-confirm-ok').textContent, 'Send it');
    assert.equal(overlay.querySelector('.game-confirm-cancel').textContent, 'Not yet');
    assert.ok(zOf('notifications.css', '.game-confirm-overlay') > zOf('minigames-framework.css', '.minigame-container'),
        'the confirm layer is above the minigame container layer');
    assert.equal(window.gameState.globalVariables.sent, false, 'nothing runs before the answer');

    overlay.querySelector('.game-confirm-ok').click();
    await tick();
    assert.equal(window.gameState.globalVariables.sent, true, 'Send it runs onConfirm');
    assert.equal(document.querySelector('.game-confirm-overlay'), null, 'the confirm closes');
    assert.ok(document.getElementById('mg').isConnected, 'and the form is still there');
    triggers.uninstall();
});

test('"Not yet" closes the confirm and runs nothing; the form stays submitted', async () => {
    const { mg, triggers } = setup();
    mg._radios('s1')[1].checked = true;
    mg._radios('s1')[1].dispatchEvent(new window.Event('change'));
    mg.gameContainer.querySelector('#cdf-submit-btn').click();
    document.querySelector('.game-confirm-cancel').click();
    await tick();
    assert.equal(document.querySelector('.game-confirm-overlay'), null);
    assert.equal(window.gameState.globalVariables.sent, false);
    assert.equal(mg._submitted, true);
    triggers.uninstall();
});

// The debrief launches only on a free screen (deduction-runtime.js idleWait: an open minigame is
// busy), so an open submitted form would hold it back after "Send it". In a deduction scenario the
// submitted form closes itself when the server marks the case closed.
test('deduction scenario: the submitted form closes when the case closes, so the debrief can show', async () => {
    const { mg, triggers } = setup(true);
    mg._radios('s1')[0].checked = true;
    mg._radios('s1')[0].dispatchEvent(new window.Event('change'));
    mg.gameContainer.querySelector('#cdf-submit-btn').click();
    assert.ok(document.querySelector('.game-confirm-overlay'), 'the confirm is over the open form');
    assert.deepEqual(window.ended, [], 'the form is open while the confirm is up');
    document.querySelector('.game-confirm-ok').click();
    await tick();
    assert.deepEqual(window.ended, [], 'Send it alone does not close the form: the server closes the case');
    window.eventDispatcher.emit('global_variable_changed:deduction_closed', { name: 'deduction_closed', value: false });
    assert.deepEqual(window.ended, [], 'a false value is not a close');
    window.eventDispatcher.emit('global_variable_changed:deduction_closed', { name: 'deduction_closed', value: true });
    assert.deepEqual(window.ended, [false], 'the form ended once');
    window.eventDispatcher.emit('global_variable_changed:deduction_closed', { name: 'deduction_closed', value: true });
    assert.equal(window.ended.length, 1, 'and is no longer listening');
    triggers.uninstall();
});

test('not a deduction scenario: the form never listens and stays open (default unchanged)', async () => {
    const { mg, triggers } = setup(false);
    mg._radios('s1')[0].checked = true;
    mg._radios('s1')[0].dispatchEvent(new window.Event('change'));
    mg.gameContainer.querySelector('#cdf-submit-btn').click();
    document.querySelector('.game-confirm-ok').click();
    await tick();
    window.eventDispatcher.emit('global_variable_changed:deduction_closed', { name: 'deduction_closed', value: true });
    assert.deepEqual(window.ended, []);
    triggers.uninstall();
});

test('closing the form by hand drops the listener', () => {
    const { mg, triggers } = setup(true);
    mg._radios('s1')[0].checked = true;
    mg._radios('s1')[0].dispatchEvent(new window.Event('change'));
    mg.gameContainer.querySelector('#cdf-submit-btn').click();
    document.querySelector('.game-confirm-cancel').click();
    mg.cleanup();
    window.eventDispatcher.emit('global_variable_changed:deduction_closed', { name: 'deduction_closed', value: true });
    assert.deepEqual(window.ended, []);
    triggers.uninstall();
});

// Fixes round 1 (m2): a reopened, already-submitted form also listens for the case closing.
test('a reopened submitted form closes itself when the case closes', () => {
    window.gameScenario = { social: { deduction: { suspects: [] } } };
    document.body.innerHTML = '<div id="mg" class="minigame-container"></div>';
    const dispatcher = new Dispatcher();
    window.eventDispatcher = dispatcher;
    window.gameState = { globalVariables: { review_done: true, review_answers: { s1: 'a' } } };
    window.ended = [];
    window.MinigameFramework = { currentMinigame: null, endMinigame: (ok) => window.ended.push(ok) };
    window.playUISound = () => {};
    const mg = new CoverageDecisionFormMinigame(document.getElementById('mg'), { lockable: { scenarioData: { minigameData: { ...FORM, submittedVar: 'review_answers' } } } });
    mg.init();
    window.MinigameFramework.currentMinigame = mg;
    assert.ok(mg._caseCloseWatch, 'the restored form is listening');
    dispatcher.emit('global_variable_changed:deduction_closed', { name: 'deduction_closed', value: true });
    assert.deepEqual(window.ended, [false]);
});

test('a reopened form that was never submitted does not listen', () => {
    window.gameScenario = { social: { deduction: { suspects: [] } } };
    document.body.innerHTML = '<div id="mg" class="minigame-container"></div>';
    window.eventDispatcher = new Dispatcher();
    window.gameState = { globalVariables: { review_answers: {} } };
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.playUISound = () => {};
    const mg = new CoverageDecisionFormMinigame(document.getElementById('mg'), { lockable: { scenarioData: { minigameData: { ...FORM, submittedVar: 'review_answers' } } } });
    mg.init();
    assert.ok(!mg._caseCloseWatch);
});
