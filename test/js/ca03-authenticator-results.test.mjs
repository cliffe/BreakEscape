// ca03 caepfix part A: decision mode with a `choice.results` table. (Header of the base test follows.)
// E3 MFA-fatigue decision (E3-11, FUN_DECISIONS q_e3mfa). When the authenticator scene is given a
// `choice` block, the learner first picks WHEN to fire the prompts and HOW MANY; the burst then
// plays, the target approves, and an outcome panel explains why this combination landed and names
// the defender's control. Every combination lands — there is no dead end.
//
// The real scene runs in jsdom through the real minigame framework, with a no-op scheduler so the
// timeline is advanced by hand. The scripted (no-`choice`) path is covered by social-authenticator.
// Run with: bundle exec node --test test/js/social-authenticator-decision.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'ca03-auth-results-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/authenticator/authenticator-model.js',
    'minigames/authenticator/authenticator-minigame.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.Event = dom.window.Event;
console.log = () => {};
console.warn = () => {};
console.error = () => {};

const events = [];
window.eventDispatcher = { emit(name, data) { events.push({ name, data }); } };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { AuthenticatorMinigame } = await load('minigames/authenticator/authenticator-minigame.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('authenticator', AuthenticatorMinigame);

const noopSched = { schedule: () => 0, clearScheduled: () => {}, stepMs: 1 };


const open = (params) => {
    events.length = 0;
    document.body.querySelectorAll('.minigame-container').forEach((n) => n.remove());
    return FW.startMinigame('authenticator', null, {
        requiresKeyboardInput: true, disableClose: true, ...params, deps: noopSched
    });
};
const named = (n) => events.filter((e) => e.name === n);
const pick = (scene, group, id) => {
    const input = scene.container.querySelector(`input[name="auth-${group}"][value="${id}"]`);
    assert.ok(input, `radio auth-${group}=${id} exists`);
    input.checked = true;
    input.dispatchEvent(new window.Event('change', { bubbles: true }));
};
const drain = (scene) => { while (scene.advance()) { /* play out */ } };

const RES = () => ({
    mode: 'attacker',
    choice: {
        intro: 'Decide.', confirm: 'Start',
        timing: { legend: 'When?', options: [
            { id: 'morning', label: 'Mid-morning', at: '10:20' },
            { id: 'evening', label: 'Late evening', at: '22:40' },
            { id: 'night', label: 'Early hours', at: '02:14' }
        ] },
        count: { legend: 'How many?', options: [
            { id: 'few', label: 'Two or three', n: 3, note: 'Few.' },
            { id: 'dozen', label: 'A dozen', n: 12, note: 'Dozen.' },
            { id: 'flood', label: 'Flood', n: 30, note: 'Flood.' }
        ] },
        results: {
            morning: { few: 'deny', dozen: 'deny_report', flood: 'deny_report' },
            evening: { few: 'deny', dozen: 'approve', flood: 'approve_reported' },
            night: { few: 'none', dozen: 'approve', flood: 'approve_reported' }
        },
        outcomes: { approve: 'He taps.', approve_reported: 'He taps and mentions it.', deny: 'Denied.', deny_report: 'Reported.', none: 'Slept.' },
        hintAfterAttempts: 'Look at the hour and the count.'
    },
    pushTemplate: { app: 'SSO', account: 'g@q.example' },
    defenderNote: 'Number matching.'
});

const run = (t, c, params = RES()) => {
    const scene = open(params);
    pick(scene, 'timing', t);
    pick(scene, 'count', c);
    scene.container.querySelector('.auth-confirm').click();
    drain(scene);
    return scene;
};

test('a table cell that gives a tap plays the approval and the result is recorded', () => {
    const scene = run('night', 'dozen');
    const st = scene.getTestState().authenticator;
    assert.equal(st.approvedAt, '02:14');
    assert.equal(st.decision.result, 'approve');
    assert.ok(scene.container.querySelector('.auth-outcome').textContent.includes('He taps.'));
    assert.ok(scene.container.querySelector('.auth-outcome').textContent.includes('Number matching'));
    assert.equal(scene.closeResult().result, 'approve');
    assert.equal(scene.closeResult().finished, true);
    scene.close();
});

test('approve_reported still taps and says so', () => {
    const scene = run('evening', 'flood');
    assert.notEqual(scene.getTestState().authenticator.approvedAt, null);
    assert.ok(scene.container.querySelector('.auth-outcome').textContent.includes('mentions it'));
    assert.equal(scene.closeResult().result, 'approve_reported');
    scene.close();
});

test('a denied burst ends on a result card with no approval, and Send again returns to choosing', () => {
    const scene = run('morning', 'few');
    const st = scene.getTestState().authenticator;
    assert.equal(st.approvedAt, null, 'no tap');
    assert.equal(st.decision.result, 'deny');
    assert.ok(scene.container.querySelector('.auth-outcome').textContent.includes('Denied.'));
    assert.ok(!scene.container.querySelector('.auth-outcome').textContent.includes('Number matching'), 'defender note only on a tap');
    assert.equal(scene.closeResult().finished, false, 'closing here must not complete the stage');
    assert.equal(scene.container.querySelector('.auth-carry'), null, 'no Carry on for a plain denial');
    // m2 (27 Nov): the manual controls (Send) are hidden on a result, and the first result button has focus
    assert.equal(scene.container.querySelector('.auth-controls').hidden, true, 'Send hidden on a no-tap result');
    assert.equal(document.activeElement, scene.container.querySelector('.auth-again'), 'first result button focused');
    scene.container.querySelector('.auth-again').click();
    assert.equal(scene.container.querySelector('.auth-choice').hidden, false);
    assert.equal(scene.container.querySelector('.auth-outcome'), null);
    assert.equal(scene.container.querySelector('.auth-confirm').disabled, false, 'selection kept');
    scene.close();
});

test('slept through is a no-tap result', () => {
    const scene = run('night', 'few');
    assert.equal(scene.getTestState().authenticator.decision.result, 'none');
    assert.equal(scene.getTestState().authenticator.approvedAt, null);
    scene.close();
});

test('deny_report offers Try a different day and Carry on; Carry on finishes the stage', () => {
    const scene = run('morning', 'dozen');
    assert.equal(scene.getTestState().authenticator.decision.result, 'deny_report');
    assert.ok(scene.container.querySelector('.auth-again').textContent.includes('different day'));
    assert.ok(scene.container.querySelector('.auth-carry'));
    assert.equal(scene.closeResult().finished, false);
    scene.container.querySelector('.auth-carry').click();
    assert.equal(scene.closeResult().finished, true);
    scene.close();
});

test('the hint is added from the second burst that ended without a tap', () => {
    const scene = run('morning', 'few');
    assert.ok(!scene.container.querySelector('.auth-outcome').textContent.includes('Look at the hour'));
    scene.container.querySelector('.auth-again').click();
    pick(scene, 'timing', 'night');
    pick(scene, 'count', 'few');
    scene.container.querySelector('.auth-confirm').click();
    drain(scene);
    assert.equal(scene.getTestState().authenticator.decision.attempts, 2);
    assert.ok(scene.container.querySelector('.auth-outcome').textContent.includes('Look at the hour'));
    scene.close();
});

test('Esc before any outcome goes back to choosing; after a denial Close is a normal exit', () => {
    const scene = open(RES());
    pick(scene, 'timing', 'morning');
    pick(scene, 'count', 'few');
    scene.container.querySelector('.auth-confirm').click();
    scene.requestClose(); // mid-burst: back to choosing, not a close
    assert.equal(scene.container.querySelector('.auth-choice').hidden, false);
    pick(scene, 'timing', 'morning');
    pick(scene, 'count', 'few');
    scene.container.querySelector('.auth-confirm').click();
    drain(scene);
    let closed = false;
    const orig = scene.constructor.prototype.requestClose;
    assert.ok(orig);
    scene.requestClose();
    closed = !scene.gameState?.isActive || !document.body.contains(scene.container);
    assert.ok(closed, 'a shown denial no longer locks the exit');
});

test('without a results table nothing changes: every cell approves and the result has no result field', () => {
    const p = RES();
    delete p.choice.results;
    const scene = run('morning', 'few', p);
    assert.notEqual(scene.getTestState().authenticator.approvedAt, null);
    assert.equal('result' in scene.closeResult(), false);
    assert.equal('finished' in scene.closeResult(), false);
    scene.close();
});
