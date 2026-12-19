// m01 climax items 1b and 2 (device side). 1b: after ABORT or EXECUTE LAUNCH the outcome stays on
// screen for CHOICE_CLOSE_MS, then the device closes itself, but only if it is still the open
// minigame; the timer is cleared on cleanup. 2: the launch device opts in to closing for a call
// (yieldsToCall) only in launch-abort mode and not mid-submit or mid-confirm; callReopenState carries
// a half-typed code and is null once the choice is made. The real module runs against jsdom.
// Run with: node --test test/js/flag-station-choice-close.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = process.env.FLAG_JS_ROOT || join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
const { FlagStationMinigame } = await import(pathToFileURL(join(js, 'minigames/flag-station/flag-station-minigame.js')).href);

const ABORT = { setGlobal: { player_aborted_attack: true } };
const LAUNCH = { setGlobal: { player_launched_attack: true } };
const REWARDS = [{ type: 'set_global', key: 'launch_code_submitted', value: true }];
const q = (sel) => document.querySelector(sel);

// A framework that does what minigame-manager.js does on the paths used here
function makeFramework() {
    const fw = {
        currentMinigame: null,
        ended: [],
        endMinigame(success) {
            const m = this.currentMinigame;
            if (!m || m._ending) return;
            m._ending = true;
            m.cleanup();
            this.ended.push({ m, success });
            if (this.currentMinigame === m) this.currentMinigame = null;
        },
    };
    window.MinigameFramework = fw;
    return fw;
}

function build(globals = {}, extra = {}) {
    window.gameState = { globalVariables: { ...globals }, stationSubmittedFlags: {} };
    window.eventDispatcher = { emit: () => {} };
    window.playUISound = () => {};
    delete window.gameConfirm;
    globalThis.confirm = window.confirm = () => true;
    document.body.innerHTML = '<div id="mg"></div>';
    const fw = makeFramework();
    const s = new FlagStationMinigame(document.getElementById('mg'), {
        stationId: 'dev', stationName: 'Test Launch Device', mode: 'launch-abort', flagCount: 1,
        onAbort: ABORT, onLaunch: LAUNCH, flagRewards: REWARDS, operationName: 'Operation Test', gameId: 1,
        ...extra,
    });
    s.gameContainer = document.getElementById('mg');
    s._sceneType = 'flag-station';
    s.buildLaunchAbortUI();
    fw.currentMinigame = s;
    return { s, fw };
}

test('1b: the close delay is about 2.5 s', () => {
    assert.ok(FlagStationMinigame.CHOICE_CLOSE_MS >= 2000 && FlagStationMinigame.CHOICE_CLOSE_MS <= 3000);
});

for (const [branch, btn, outcome] of [['abort', '#abort-btn', 'aborted'], ['launch', '#launch-btn', 'launched']]) {
    test(`1b ${branch}: the outcome shows, then the device closes after the delay, once`, () => {
        mock.timers.enable({ apis: ['setTimeout'] });
        try {
            const { s, fw } = build({ launch_code_submitted: true });
            q(btn).click();
            assert.equal(q('.launch-abort-final')?.dataset.outcome, outcome, 'outcome on screen at once');
            mock.timers.tick(FlagStationMinigame.CHOICE_CLOSE_MS - 100);
            assert.equal(fw.currentMinigame, s, 'still open while the outcome is read');
            assert.equal(fw.ended.length, 0);
            mock.timers.tick(200);
            assert.equal(fw.ended.length, 1, 'closed once');
            assert.equal(fw.ended[0].m, s);
            assert.equal(fw.ended[0].success, true);
            assert.equal(fw.currentMinigame, null);
        } finally { mock.timers.reset(); }
    });
}

test('1b: no close if another minigame took over before the delay', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const { s, fw } = build({ launch_code_submitted: true });
        q('#abort-btn').click();
        const other = { _sceneType: 'phone-chat', _ending: false, cleanup() {} };
        fw.currentMinigame = other;   // replaced without ending the device (a stray path)
        mock.timers.tick(FlagStationMinigame.CHOICE_CLOSE_MS + 500);
        assert.equal(fw.currentMinigame, other, 'the other minigame is untouched');
        assert.equal(fw.ended.length, 0);
        assert.equal(s._choiceCloseTimer, null);
    } finally { mock.timers.reset(); }
});

test('1b: closing the device first clears the timer (cleanup)', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const { s, fw } = build({ launch_code_submitted: true });
        q('#abort-btn').click();
        assert.ok(s._choiceCloseTimer, 'timer armed');
        fw.endMinigame(false);
        assert.equal(s._choiceCloseTimer, null, 'cleared on cleanup');
        // a new minigame opens; the old timer must not close it
        const next = { _sceneType: 'notes', _ending: false, cleanup() {} };
        fw.currentMinigame = next;
        mock.timers.tick(FlagStationMinigame.CHOICE_CLOSE_MS + 500);
        assert.equal(fw.currentMinigame, next);
        assert.equal(fw.ended.length, 1, 'only the manual close');
    } finally { mock.timers.reset(); }
});

test('1b: a cancelled confirm arms no close', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const { s, fw } = build({ launch_code_submitted: true });
        globalThis.confirm = window.confirm = () => false;
        q('#abort-btn').click();
        assert.equal(s.choiceMade, false);
        mock.timers.tick(FlagStationMinigame.CHOICE_CLOSE_MS + 500);
        assert.equal(fw.currentMinigame, s);
        assert.equal(fw.ended.length, 0);
    } finally { mock.timers.reset(); }
});

test('1b: a reopen after the choice shows the outcome and does not close itself', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const { s, fw } = build({ launch_code_submitted: true, ...ABORT.setGlobal });
        assert.equal(q('.launch-abort-final')?.dataset.outcome, 'aborted');
        mock.timers.tick(FlagStationMinigame.CHOICE_CLOSE_MS + 500);
        assert.equal(fw.currentMinigame, s);
    } finally { mock.timers.reset(); }
});

test('2: yieldsToCall only in launch-abort mode, not mid-submit or mid-confirm', () => {
    const { s } = build({});
    assert.equal(s.yieldsToCall, true);
    s.isSubmitting = true;
    assert.equal(s.yieldsToCall, false, 'a code being checked holds the call');
    s.isSubmitting = false;
    s.choicePending = true;
    assert.equal(s.yieldsToCall, false, 'the confirm dialog holds the call');
    s.choicePending = false;
    s.choiceMade = true;
    assert.equal(s.yieldsToCall, false, 'm1: no yield once the choice is made');
    s.choiceMade = false;
    s._ending = true;
    assert.equal(s.yieldsToCall, false);
    for (const mode of ['standard', 'lock']) {
        const m = new FlagStationMinigame(document.getElementById('mg'), { stationId: 'x', mode });
        assert.equal(m.yieldsToCall, false, `${mode} mode does not yield`);
    }
});

test('2: callReopenState carries the params and a half-typed code; a reopen puts the code back', () => {
    const { s } = build({});
    q('#flag-input').value = 'half-typed';
    const state = s.callReopenState();
    assert.equal(state.params.mode, 'launch-abort');
    assert.equal(state.params.stationId, 'dev');
    assert.equal(state.params._pendingInput, 'half-typed');
    // reopen with those params
    document.body.innerHTML = '<div id="mg"></div>';
    const again = new FlagStationMinigame(document.getElementById('mg'), state.params);
    again.gameContainer = document.getElementById('mg');
    again.buildLaunchAbortUI();
    assert.equal(q('#flag-input').value, 'half-typed');
});

test('2: callReopenState on the armed panel reopens armed; null once the choice is made', () => {
    const { s } = build({ launch_code_submitted: true });
    const state = s.callReopenState();
    assert.ok(state);
    assert.equal(state.params._pendingInput, undefined, 'no input on the armed panel');
    document.body.innerHTML = '<div id="mg"></div>';
    const again = new FlagStationMinigame(document.getElementById('mg'), state.params);
    again.gameContainer = document.getElementById('mg');
    again.buildLaunchAbortUI();
    assert.ok(q('#abort-btn') && q('#launch-btn'), 'armed choice back');
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const b = build({ launch_code_submitted: true });
        q('#abort-btn').click();
        assert.equal(b.s.callReopenState(), null);
    } finally { mock.timers.reset(); }
});
