// Notepad and Casebook during a ringer call's exit hold (EH, 20 Dec). While a call closes itself the
// buttons stay: 'busy' (shown, disabled) through the story-end gap and the exit line's clip, 'hold'
// (shown, enabled) while the read hold runs, CALL ENDED still showing. Opening a panel from the hold
// ends the old phone (cleanup), so the panel's own close reopens a new phone that rebuilds the ended
// call (_resumeExitHold) instead of loading the story: the line as a subtitle, CALL ENDED with the same
// time, the ringer flags carried, and the hold re-armed for at least 3 s. Never stuck: the hold completes
// once, a tap, End or Esc hangs up.
// Run with: node test/js/phone-exit-hold-panels.test.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

console.log = () => {};
console.warn = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const lock = await import(dataUrl(readFileSync(join(chat, 'phone-call-lock.js'), 'utf8')));
const { FORCED_CALL_END_CLOSE_MS } = lock;

// The call bar, as the phone's UI sees it through document.getElementById
const barClasses = new Set();
const bar = { classList: { contains: (c) => barClasses.has(c), add: (c) => barClasses.add(c), remove: (c) => barClasses.delete(c) } };
const docListeners = [];
globalThis.window = { eventDispatcher: null, dismissPhoneHitNotice() {}, phoneRinger: null, MinigameFramework: { currentMinigame: null } };
globalThis.document = {
    body: {}, documentElement: {},
    getElementById: (id) => (id === 'call-status-bar' ? bar : null),
    addEventListener(type, fn) { docListeners.push({ type, fn }); },
    removeEventListener(type, fn) { const k = docListeners.findIndex((l) => l.fn === fn); if (k >= 0) docListeners.splice(k, 1); }
};
globalThis.__stubs = { lock };
const header = `
const S = globalThis.__stubs;
const { phoneCloseLocked, phoneEscapeAction, FORCED_CALL_END_CLOSE_MS, TERMINAL_CALL_END_READ_MS } = S.lock;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory { loadHistory() { return S.historyRows || []; } } class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}),
  classifyPhoneLine = (type, text) => (/^You: /.test(text) ? { type: 'player', text: text.slice(5) } : { type, text }),
  displayPhoneLine = () => ({}), phoneStepLines = (t) => (t ? [t] : []), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = (p) => !!p && p.voiced === true,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({}), placeCallFromTags = () => ({ found: false }),
  openModalCount = () => 0;
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const mod = await import(dataUrl(header + src));
const { PhoneChatMinigame, RETURN_HOLD_MIN_MS, exitLineReadMs } = mod;

// syncPanelButtons lifted out of the UI source
const uiSrc = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8');
const lift = (source, name) => {
    const m = source.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(`return function (${m[1]}) {\n${m[2]}\n};`)();
};
const syncButtons = lift(uiSrc, 'syncPanelButtons');
const startTimer = lift(uiSrc, 'startCallTimer');
globalThis.formatCallDuration = (ms) => `t${Math.floor(ms / 1000)}`;

const LINE = "That doesn't match our records. I'm not resetting anything, and I'm noting this call.";   // 86 chars: 4.3 s
const HOLD_MAX_MS = 90000;   // phone-ringer.js: the ringer's own limit on a held call

/** A fake clock on setTimeout / clearTimeout / setInterval, and the instance's _nowMs. */
function clock() {
    const c = { now: 0 };
    let seq = 0; let timers = [];
    globalThis.setTimeout = (fn, ms) => { const id = ++seq; timers.push({ id, at: c.now + (ms || 0), fn }); return id; };
    globalThis.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
    globalThis.setInterval = (fn, ms) => { const id = ++seq; timers.push({ id, at: c.now + ms, fn, every: ms }); return id; };
    globalThis.clearInterval = globalThis.clearTimeout;
    c.pending = () => timers.length;
    c.tick = (ms) => {
        const end = c.now + ms;
        for (;;) {
            const due = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
            if (!due) break;
            if (due.every) due.at += due.every; else timers = timers.filter((t) => t !== due);
            c.now = Math.max(c.now, due.at - (due.every || 0));
            due.fn();
        }
        c.now = end;
    };
    return c;
}
const flush = async () => { for (let k = 0; k < 30; k++) await Promise.resolve(); };

/** A ringer phone on the call screen with a recording UI. `states` logs panelState at every sync. */
function minigame(c, { playing = false, callMode = true, params = {} } = {}) {
    barClasses.clear();
    const state = { playing, completed: [], states: [], added: [], clicks: [], notes: null, board: null, saved: 0 };
    const i = Object.create(PhoneChatMinigame.prototype);
    i.params = { ringerCall: { id: 'c1' }, voiced: true, npcId: 'desk', onComplete: () => {}, ...params };
    i._sceneType = 'phone-chat';
    i.gameState = { isActive: true };
    i.isConversationActive = true;
    i.currentNPCId = 'desk';
    i.conversation = { id: 'conv' };
    i._typeoutRun = 1;
    const listeners = [];
    i.container = {
        addEventListener(type, fn) { listeners.push({ type, fn }); },
        removeEventListener(type, fn) { const k = listeners.findIndex((l) => l.fn === fn); if (k >= 0) listeners.splice(k, 1); },
        contains: () => false
    };
    state.listeners = listeners;
    state.tap = () => { for (const l of [...listeners]) if (l.type === 'click') l.fn({ stopPropagation() {} }); };
    state.press = (key) => { for (const l of [...docListeners]) if (l.type === 'keydown') l.fn({ key, target: document.body, stopPropagation() {}, preventDefault() {} }); };
    i.complete = (v) => { state.completed.push(v); i.gameState.isActive = false; };
    const timerEl = { textContent: '0:07' };
    i.ui = {
        isCallMode: callMode, elements: { callTimer: timerEl },
        showCallEnded() { barClasses.add('call-ended'); this.syncPanelButtons(); return callMode; },
        syncPanelButtons() { state.states.push(i._panelState()); },
        addMessage: (...a) => state.added.push(a),
        stopCallTimer() {}
    };
    i._callVoice = { stop() { state.playing = false; }, skip() { state.playing = false; }, tts: { isPlaying: () => state.playing } };
    i._nowMs = () => c.now;
    i.saveStoryState = () => { state.saved++; };
    i._saveStoryStateFor = () => { state.saved++; };
    i._resetAfterRingerCall = () => {};
    i._endSocialRun = () => {};
    i._emitConversationClosed = () => {};
    i.npcManager = { addMessage() {}, getNPC: () => ({}) };
    i._heldCasebook = () => null;
    return { i, state, timerEl };
}
const startedWith = (i) => { i._beginBatch(); i._markLineTyped(LINE); };

/** The real UI buttons for syncPanelButtons: a plain object per button. */
function buttons(panelState, { casebook = true, choices = false } = {}) {
    const notes = { hidden: true, disabled: true }, book = { hidden: true, disabled: true };
    const classes = new Set(choices ? ['call-has-choices'] : []);
    const view = { classList: { contains: (k) => classes.has(k), toggle: (k, on) => (on ? classes.add(k) : classes.delete(k)) } };
    const ui = { elements: { callNotesButton: notes, callCasebookButton: book, conversationView: view }, panelState: () => panelState, casebookHeld: () => casebook };
    syncButtons.call(ui);
    return { notes, book, classes };
}

// 1 (fails on main: the state was 'off')
test('hold: panel state is hold while the exit hold is armed', () => {
    const c = clock();
    const { i } = minigame(c);
    i._callEndedPending = true; i._endedByCall = true;
    assert.equal(i._panelState(), 'off', 'ended, before the hold');
    i._holdCallOpenThenClose(1500);
    assert.equal(i._panelState(), 'hold');
    assert.equal(i._exitHold, 'hold');
});

// 2 (fails on main: the buttons were hidden under CALL ENDED)
test('hold: syncPanelButtons shows and enables Notepad and Casebook under CALL ENDED', () => {
    barClasses.clear(); barClasses.add('call-ended');
    const b = buttons('hold');
    assert.equal(b.notes.hidden, false); assert.equal(b.notes.disabled, false);
    assert.equal(b.book.hidden, false); assert.equal(b.book.disabled, false);
    assert.ok(b.classes.has('call-panel-buttons'), 'the bar leaves room for them');
    const noBook = buttons('hold', { casebook: false });
    assert.equal(noBook.notes.hidden, false); assert.equal(noBook.book.hidden, true, 'no casebook held: its button stays hidden');
    barClasses.add('call-dialling');
    assert.equal(buttons('hold').notes.hidden, true, 'dialling is still off');
    barClasses.clear();
});

// 3
test('clip: buttons are visible but disabled while the exit clip plays, enabled once the hold starts', () => {
    const c = clock();
    const { i, state } = minigame(c, { playing: true });
    startedWith(i);
    i._exitRingerCall();
    assert.equal(i._panelState(), 'busy', 'clip playing');
    assert.ok(!barClasses.has('call-ended'), 'the bar during the clip is not yet CALL ENDED');
    const b = buttons('busy');
    assert.equal(b.notes.hidden, false); assert.equal(b.notes.disabled, true, 'shown, not clickable');
    state.playing = false;
    c.tick(300);
    assert.equal(i._panelState(), 'hold', 'clip done: the hold starts and the buttons go live');
    assert.ok(!state.states.includes('off'), `never off on the way: ${state.states}`);
    barClasses.add('call-ended');
    const under = buttons('busy');
    assert.equal(under.notes.hidden, false, 'busy under CALL ENDED stays shown (reviewer change 1)');
    barClasses.clear();
});

// 4 (reviewer change 2)
test('hold: off on dialling, ringing out, no answer and the player hang-up beat; the story-end gap is busy then hold, never off', async () => {
    for (const k of ['_dialTimer', '_ringback', '_noAnswer']) {
        const c = clock();
        const { i } = minigame(c);
        i[k] = k === '_dialTimer' ? 7 : (k === '_ringback' ? {} : true);
        assert.equal(i._panelState(), 'off', k);
    }
    {   // the player's own hang-up: the 0.9 s beat keeps them off
        const c = clock();
        const { i, state } = minigame(c);
        startedWith(i);
        i.closeConversation();
        assert.equal(i._panelState(), 'off', 'player hang-up beat');
        assert.ok(!state.states.some((s) => s !== 'off'), `only off: ${state.states}`);
    }
    {   // the story's end (no #exit_conversation): 2 s gap, then the read hold
        const c = clock();
        const { i, state } = minigame(c);
        startedWith(i);
        i._releaseForcedCall();
        await flush();
        assert.equal(i._panelState(), 'busy', 'the gap: visible, disabled');
        c.tick(FORCED_CALL_END_CLOSE_MS - 100);
        assert.equal(i._panelState(), 'busy', 'still in the gap');
        c.tick(200);
        assert.equal(i._panelState(), 'hold', 'then the hold');
        state.states.push(i._panelState());
        assert.ok(!state.states.includes('off'), `never off then on: ${JSON.stringify(state.states)}`);
        assert.deepEqual(state.completed, []);
        c.tick(1500);
        assert.deepEqual(state.completed, [true]);
    }
});

// 5
test('hold: _clearCallHold and cleanup reset _exitHold; finish() leaves the panel off', () => {
    const c = clock();
    const { i, state } = minigame(c);
    startedWith(i);
    i._exitRingerCall();
    assert.equal(i._exitHold, 'hold');
    i._clearCallHold();
    assert.equal(i._exitHold, null);
    assert.equal(i._panelState(), 'off');
    const second = minigame(c);
    startedWith(second.i);
    second.i._exitRingerCall();
    c.tick(60000);   // the hold times out
    assert.deepEqual(second.state.completed, [true]);
    assert.equal(second.i._exitHold, null, 'finish cleared it');
    assert.equal(state.completed.length, 0);
});

// 6 (fails on main: the panel was refused)
test('hold: Notepad opens from the hold with exitHoldReturn, no extra save, suspended', () => {
    const c = clock();
    const { i, state, timerEl } = minigame(c);
    window.startNotesMinigame = (...a) => { state.notes = a; window.MinigameFramework.currentMinigame = { other: true }; };
    window.notepadStartIndex = () => 2;
    window.MinigameFramework.currentMinigame = i;
    i._noReopen = true;
    startedWith(i);
    i._exitRingerCall();
    barClasses.add('call-ended');
    timerEl.textContent = '0:42';
    assert.equal(i._panelState(), 'hold');
    assert.equal(i._openPanelOverCall('notes'), true);
    const rp = state.notes[6].returnTo.params;
    assert.deepEqual(rp.exitHoldReturn, { ended: true, noReopen: true, callFinished: false, timerText: '0:42' });
    assert.equal(rp.panelReturn, true);
    assert.equal(i.params.suspended, true);
    assert.equal(state.saved, 1, 'only the exit tail\'s own save, none from the panel open');
    barClasses.clear();
    window.MinigameFramework.currentMinigame = null;
});

/** Run openConversation's hold-return branch on a fresh instance carrying the returnTo params. */
function reopened(c, over = {}, history = [{ type: 'player', text: 'Hi' }, { type: 'npc', text: LINE }]) {
    const m = minigame(c, { params: { panelReturn: true, exitHoldReturn: { ended: true, noReopen: true, callFinished: true, timerText: '0:42' }, ...over } });
    m.i.reopenWithCurrentGlobals = () => { throw new Error('story reloaded'); };
    m.i.showCurrentChoices = () => { throw new Error('choices shown'); };
    m.i.ui.showCallEnded = function () { barClasses.add('call-ended'); this.syncPanelButtons(); return true; };
    m.i._resumeExitHold(history);
    return m;
}

// 7 (reviewer change 5: the note typed in Notepad is saved, with the call-state checks)
test('hold return: no story load, line replayed once, CALL ENDED with the same time, hold re-armed', async () => {
    const c = clock();
    // The first instance, in its hold, opens Notepad; the "Notepad" saves what is typed
    const first = minigame(c);
    window.startNotesMinigame = (...a) => { first.state.notes = a; window.MinigameFramework.currentMinigame = { other: true }; };
    window.MinigameFramework.currentMinigame = first.i;
    first.i._noReopen = true; first.i._callFinished = true;
    startedWith(first.i);
    first.i._exitRingerCall();
    barClasses.add('call-ended');
    first.timerEl.textContent = '0:42';
    assert.equal(first.i._openPanelOverCall('notes'), true);
    first.i._clearCallHold();                         // the framework's cleanup of the old phone
    barClasses.clear();
    const rp = first.state.notes[6].returnTo.params;
    // The new phone: params from the parent plus returnTo.params, as _startReturnTo merges them
    const m = reopened(c, { ...rp });
    const { i, state, timerEl } = m;
    assert.equal(state.added.length, 2, 'the player choice line, then the exit line');
    assert.equal(state.added[0][0], 'player');
    assert.equal(state.added[0][1], 'Hi');
    assert.equal(state.added[1][1], LINE, 'the last NPC line, once');
    assert.equal(i._endedByCall, true);
    assert.equal(i._noReopen, true, 'carried');
    assert.equal(i._callFinished, true, 'carried');
    assert.equal(i._ringerResetDone, true);
    assert.equal(i._callEndedPending, true);
    assert.equal(i.params.exitHoldReturn, null, 'spent');
    assert.equal(i.params.panelReturn, false, 'spent');
    assert.ok(barClasses.has('call-ended'), 'CALL ENDED shows');
    assert.equal(timerEl.textContent, '0:42', 'the call time does not restart');
    assert.equal(i._panelState(), 'hold', 'buttons live for a second trip, before and after the arm tick');
    c.tick(1);
    assert.equal(i._exitHold, 'hold');
    assert.ok(i._callHoldTimer, 'a hold timer is armed');
    assert.equal(state.completed.length, 0);
    barClasses.clear();
});

// 8
test('hold return: the closing Esc/click does not hang up (listeners arm next tick); a later tap does', () => {
    const c = clock();
    const { i, state } = reopened(c);
    assert.equal(state.listeners.length, 0, 'no listeners yet: the press that closed the panel cannot reach them');
    state.tap();   // the closing click, same tick: no listener to take it
    assert.deepEqual(state.completed, []);
    c.tick(1);
    assert.ok(state.listeners.some((l) => l.type === 'click'), 'armed on the next tick');
    state.tap();
    assert.deepEqual(state.completed, [true], 'a later tap hangs up');
    c.tick(60000);
    assert.deepEqual(state.completed, [true], 'once');
});

// R1 finding 4: End / X in the one tick before the hold arms hangs up (it used to do nothing)
test('hold return: End or X in the tick before the hold arms hangs up, once', () => {
    const c = clock();
    const { i, state } = reopened(c);
    i.closeConversation();
    assert.deepEqual(state.completed, [true], 'hung up at once');
    c.tick(60000);
    assert.deepEqual(state.completed, [true], 'the armed hold does not complete it a second time');
    assert.equal(c.pending(), 0, 'no hold timer left');
});

// R1 finding 3: not ended: the buttons are synced even without showCallEnded
test('hold return: a call that is not ended still syncs the panel buttons', () => {
    const c = clock();
    const m = minigame(c, { params: { panelReturn: true } });
    m.i._resumeExitHold([{ type: 'npc', text: LINE }]);   // exitHoldReturn absent: ended false
    assert.deepEqual(m.state.states, ['hold']);
});

// Return carries the player's last choice line back (subtitle only)
test('hold return: the player line just before the exit line shows first, unvoiced, hold timing unchanged', () => {
    const c = clock();
    const longChoice = 'I would like to ask about the access logs from last Tuesday night, if that is all right. '.repeat(5);
    const history = [{ type: 'npc', text: 'Earlier.' }, { type: 'player', text: longChoice }, { type: 'npc', text: 'No.' }];
    const voiced = [];
    const m = minigame(c, { params: { panelReturn: true, exitHoldReturn: { ended: true, noReopen: true, callFinished: true, timerText: '0:42' } } });
    m.i.reopenWithCurrentGlobals = () => { throw new Error('story reloaded'); };
    m.i._callVoice.speak = (...a) => { voiced.push(a); };
    m.i._callVoice.tts.speak = (...a) => { voiced.push(a); };
    m.i._resumeExitHold(history);
    assert.deepEqual(m.state.added.map((a) => [a[0], a[1]]), [['player', longChoice], ['npc', 'No.']], 'player first, then the exit line');
    assert.deepEqual(voiced, [], 'the player line is not voiced');
    // Same hold as with the exit line alone: the 3 s floor, the long player line adds nothing
    c.tick(1);
    c.tick(2900);
    assert.deepEqual(m.state.completed, [], '3 s floor on return');
    c.tick(200);
    assert.deepEqual(m.state.completed, [true], 'completes at the exit-line time, not a longer one');
});

test('hold return: with no player line before the exit line, only the exit line shows', () => {
    const c = clock();
    const none = reopened(c, {}, [{ type: 'npc', text: 'Hello.' }, { type: 'npc', text: LINE }]);
    assert.deepEqual(none.state.added.map((a) => [a[0], a[1]]), [['npc', LINE]]);
    const first = reopened(c, {}, [{ type: 'npc', text: LINE }]);
    assert.deepEqual(first.state.added.map((a) => [a[0], a[1]]), [['npc', LINE]]);
});

// 9
test('hold return: the re-armed hold lasts at least 3 s (reviewer change 3) and then completes once', () => {
    const c = clock();
    const { i, state } = reopened(c);   // the line is 86 chars: exitLineReadMs = 4.3 s, above the 3 s floor
    c.tick(1);
    assert.equal(RETURN_HOLD_MIN_MS, 3000);
    c.tick(exitLineReadMs(LINE.length) - 100);
    assert.deepEqual(state.completed, [], 'still holding just before the read time');
    c.tick(200);
    assert.deepEqual(state.completed, [true], 'completed once');
    c.tick(120000);
    assert.deepEqual(state.completed, [true]);

    // A short line: the 3 s floor, not the first hold's 1.5 s
    const short = reopened(c, {}, [{ type: 'npc', text: 'No.' }]);
    c.tick(1);
    c.tick(2900);
    assert.deepEqual(short.state.completed, [], '3 s floor on return');
    c.tick(200);
    assert.deepEqual(short.state.completed, [true]);

    // The first hold keeps today's 1.5 s
    const first = minigame(c);
    first.i._beginBatch(); first.i._markLineTyped('No.');
    first.i._exitRingerCall();
    c.tick(1400);
    assert.deepEqual(first.state.completed, []);
    c.tick(200);
    assert.deepEqual(first.state.completed, [true], 'first hold unchanged');
});

// R1 finding 1: in a fight the phone is attackable, so the return hold has no 3 s floor
test('hold return: in combat the re-armed hold is the normal hold, out of combat the 3 s floor', () => {
    const run = (inCombat) => {
        const c = clock();
        window.playerInCombat = () => inCombat;
        const { state } = reopened(c, {}, [{ type: 'npc', text: 'No.' }]);
        c.tick(1);
        c.tick(1400);
        const early = [...state.completed];
        c.tick(200);   // 1.6 s after the arm
        const at16 = [...state.completed];
        c.tick(1600);  // 3.2 s
        return { early, at16, at32: [...state.completed] };
    };
    try {
        const fight = run(true);
        assert.deepEqual(fight.early, [], 'not before 1.5 s');
        assert.deepEqual(fight.at16, [true], 'closed at the normal 1.5 s hold in combat');
        const calm = run(false);
        assert.deepEqual(calm.at16, [], 'out of combat: still holding at 1.6 s');
        assert.deepEqual(calm.at32, [true], 'closed after the 3 s floor');
    } finally { delete window.playerInCombat; }
});

// 10
test('hold return: a forced panel close (viaChild) releases through _releaseAfterFormClose with endedByCall', () => {
    const c = clock();
    const { i, state } = minigame(c);
    const released = [];
    window.startNotesMinigame = (...a) => { state.notes = a; window.MinigameFramework.currentMinigame = { other: true }; };
    window.MinigameFramework.currentMinigame = i;
    i._releaseAfterFormClose = (conv) => released.push(conv);
    startedWith(i);
    i._exitRingerCall();
    assert.equal(i._openPanelOverCall('notes'), true);
    i.params.onComplete(false, { aborted: true, viaChild: true });
    assert.deepEqual(released, [i.conversation], 'released once through the form-close path');
    assert.equal(i._endedByCall, true, 'the ringer reads it as a call that ended');
    window.MinigameFramework.currentMinigame = null;
});

// R2 (a): the call timer text is unchanged after the return
test('R2: the call time shown is the one the call ended at, whatever the new screen counted', () => {
    const c = clock();
    const { i, timerEl } = reopened(c);
    timerEl.textContent = 't0';   // what a restarted timer would show
    // reopened() already applied the carried text; run the resume again over a screen whose timer restarted
    i.params.exitHoldReturn = { ended: true, noReopen: false, callFinished: false, timerText: '0:42' };
    i._resumeExitHold([{ type: 'npc', text: 'x' }]);
    assert.equal(timerEl.textContent, '0:42');
    // and the live timer for a not-yet-ended call carries on from the connect time (unchanged behaviour)
    const ui = { elements: { callTimer: { textContent: '' } }, params: { ringerCall: { uiStartedAt: Date.now() - 42000 } }, stopCallTimer() {} };
    startTimer.call(ui);
    assert.equal(ui.elements.callTimer.textContent, 't42');
    clearInterval(ui._callTimer);
});

// R3 (b): suspended under Notepad longer than HOLD_MAX_MS and the ringer backstop: nothing closes until X
test('R3: with the hold suspended under Notepad past HOLD_MAX_MS and the backstop, nothing closes until X', () => {
    const c = clock();
    const first = minigame(c);
    window.startNotesMinigame = (...a) => { first.state.notes = a; window.MinigameFramework.currentMinigame = { other: true }; };
    window.MinigameFramework.currentMinigame = first.i;
    startedWith(first.i);
    first.i._exitRingerCall();
    assert.equal(first.i._openPanelOverCall('notes'), true);
    first.i._clearCallHold();   // MM ends the old phone: its timer, listeners and hint go
    const rp = first.state.notes[6].returnTo.params;
    // While the panel is up the ringer still counts the call as open (callMinigameOpen: the panel's returnTo parent)
    const panel = { _ending: false, params: { returnTo: { _parentParams: { ringerCall: first.i.params.ringerCall } } } };
    window.MinigameFramework.currentMinigame = panel;
    const callMinigameOpen = () => { const m = window.MinigameFramework.currentMinigame; return !!m && !m._ending && (m.params?.ringerCall?.id === 'c1' || m.params?.returnTo?._parentParams?.ringerCall?.id === 'c1'); };
    assert.equal(callMinigameOpen(), true);
    assert.equal(c.pending(), 0, 'no timer of the old phone left to close anything');
    c.tick(HOLD_MAX_MS + 30000);
    assert.deepEqual(first.state.completed, [], 'the suspended phone did not complete');
    assert.equal(callMinigameOpen(), true, 'the ringer still sees the call open');
    // X: the new phone opens and the hold starts from there
    const m = reopened(c, { ...rp });
    c.tick(1);
    assert.deepEqual(m.state.completed, []);
    c.tick(exitLineReadMs(LINE.length) + 200);
    assert.deepEqual(m.state.completed, [true]);
    window.MinigameFramework.currentMinigame = null;
});

// R3 (c): after X the re-armed hold completes exactly once (plan test 9, repeated across a second trip)
test('R3: after X the re-armed hold completes exactly once, also after a second trip to a panel', () => {
    const c = clock();
    const m = reopened(c);
    c.tick(1);
    window.startNotesMinigame = (...a) => { m.state.notes = a; window.MinigameFramework.currentMinigame = { other: true }; };
    window.MinigameFramework.currentMinigame = m.i;
    assert.equal(m.i._panelState(), 'hold', 'live for a second trip');
    assert.equal(m.i._openPanelOverCall('notes'), true);
    assert.equal(m.state.notes[6].returnTo.params.exitHoldReturn.ended, true);
    m.i._clearCallHold();
    const m2 = reopened(c, { ...m.state.notes[6].returnTo.params });
    c.tick(1);
    c.tick(60000);
    assert.deepEqual(m2.state.completed, [true]);
    assert.deepEqual(m.state.completed, [], 'the first instance never completed');
    window.MinigameFramework.currentMinigame = null;
});

// R1 finding 2: the real return path. Real code: _openPanelOverCall (returnTo built), the manager's
// _startReturnTo (params merge, lifted from minigame-manager.js), openConversation (the exitHoldReturn
// branch, history load, the early return before any story load) and window.addNote (lifted from
// notes-minigame.js: the note goes through the store the Notepad reads). Stubbed: the framework's
// startMinigame (builds the recording phone), the Notepad's own UI (it just calls addNote), the phone's
// history/conversation/UI classes, _drawOpenedHistory. init() and start() are not run: openConversation is
// what they call, and it is entered directly.
test('real path: hold, Notepad note via addNote, X, _startReturnTo, openConversation rebuilds the ended call', async () => {
    const liftObj = (source, name) => {
        const m = source.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\},?\\n`));
        assert.ok(m, `${name} found`);
        return new Function(`return function (${m[1]}) {\n${m[2]}\n};`)();
    };
    const mgrSrc = readFileSync(join(here, '../../public/break_escape/js/minigames/framework/minigame-manager.js'), 'utf8');
    const notesSrc = readFileSync(join(here, '../../public/break_escape/js/minigames/notes/notes-minigame.js'), 'utf8');
    const addNoteSrc = notesSrc.match(/window\.addNote = function[\s\S]*?\n\};\n/)[0];
    const c = clock();
    window.gameState = { notes: [] };
    new Function('window', 'nextNoteId', addNoteSrc)(window, () => 7);
    const fw = { currentMinigame: null, isNormalExit: liftObj(mgrSrc, 'isNormalExit'), _startReturnTo: liftObj(mgrSrc, '_startReturnTo') };
    window.MinigameFramework = fw;
    const first = minigame(c);
    fw.currentMinigame = first.i;
    first.i._noReopen = true; first.i._callFinished = true;
    startedWith(first.i);
    first.i._exitRingerCall();
    barClasses.add('call-ended');
    first.timerEl.textContent = '0:42';
    let returnTo = null;
    window.startNotesMinigame = (sd, a, b, idx, x, y, opts) => { returnTo = opts.returnTo; fw.currentMinigame = { notepad: true }; };
    assert.equal(first.i._openPanelOverCall('notes'), true);
    returnTo._parentParams = first.i.params;   // what the manager records when it starts the Notepad
    // The player types in the Notepad: the note goes through the global the Notepad itself uses
    window.addNote('Desk call', 'Siobhan refused the reset');
    first.i._clearCallHold();   // the framework ends the old phone
    barClasses.clear();
    fw.currentMinigame = null;   // the Notepad has closed
    let second = null;
    fw.startMinigame = (type, _x, params) => {
        assert.equal(type, 'phone-chat');
        second = minigame(c, { params });
        second.i.ui.showConversation = () => {};
        second.i.ui.showCallEnded = function () { barClasses.add('call-ended'); this.syncPanelButtons(); return true; };
        second.i._refreshCallButton = () => {};
        second.i._drawOpenedHistory = () => {};
        second.i.reopenWithCurrentGlobals = () => { throw new Error('story reloaded'); };
        second.i.showCurrentChoices = () => { throw new Error('choices shown'); };
        fw.currentMinigame = second.i;
        return second.i;
    };
    globalThis.__stubs.historyRows = [{ type: 'player', text: 'Hi' }, { type: 'npc', text: LINE }];
    assert.ok(fw._startReturnTo(returnTo, true, {}), 'the manager reopened the phone');
    await second.i.openConversation('desk');
    delete globalThis.__stubs.historyRows;
    assert.equal(second.i.params.exitHoldReturn, null, 'the merged exitHoldReturn was consumed by the real branch');
    assert.equal(second.i.params.suspended, false);
    assert.equal(second.i._noReopen, true); assert.equal(second.i._callFinished, true);
    assert.equal(second.state.added.length, 2);
    assert.equal(second.state.added[0][1], 'Hi', 'the player choice line comes back first');
    assert.equal(second.state.added[1][1], LINE);
    assert.ok(barClasses.has('call-ended'));
    assert.equal(second.timerEl.textContent, '0:42');
    assert.equal(window.gameState.notes.length, 1);
    assert.equal(window.gameState.notes[0].text, 'Siobhan refused the reset', 'the note is in the Notepad store');
    assert.deepEqual(first.state.completed, [], 'the suspended phone never completed');
    c.tick(1);
    c.tick(exitLineReadMs(LINE.length) + 200);
    assert.deepEqual(second.state.completed, [true], 'the rebuilt phone completes once');
    c.tick(120000);
    assert.deepEqual(second.state.completed, [true]);
    barClasses.clear(); fw.currentMinigame = null;
});
