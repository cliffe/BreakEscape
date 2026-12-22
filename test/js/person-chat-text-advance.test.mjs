// Dialogue "Auto / Tap to continue" (display setting textAdvance, PersonChatMinigame.setTextAdvanceMode):
// the setting's default, unknown values, storage and Reset; the menu row; tap mode holds a line until one
// press; auto mode keeps its timings; a switch mid-line neither skips nor repeats it; every step that is
// not a line to read (a minigame opening, the close after an exit, the end message, a choice's echo)
// still runs on its timer in tap mode; Skip all stops on a line that then waits; the settings listener
// goes with the chat.
// Drives the REAL PersonChatMinigame methods on compiled ink stories (harness as person-chat-skip-all).
// Run with: node test/js/person-chat-text-advance.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

if (!process.env.RT_DEBUG) for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.CustomEvent = dom.window.CustomEvent;
const store = { be_display_settings: JSON.stringify({ textAdvance: 'sideways' }) }; // an unknown stored value
globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
};
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(), construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function () { return anything(); };
globalThis.Audio = window.Audio = function () { return anything(); };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const ds = await imp('ui/display-settings.js');
const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { advanceDelayMs } = await imp('minigames/person-chat/dialogue-pacing.js');
const { default: PhoneChatConversation } = await imp('minigames/phone-chat/phone-chat-conversation.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { forgetShownText } = await imp('minigames/person-chat/person-chat-reopen.js');
const { default: stateManager } = await imp('systems/npc-conversation-state.js').then(m => ({ default: m.default || m.npcConversationStateManager }));

const CLIP_SECONDS = 1;

function world() {
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit: () => {}, on: () => () => {}, off: () => {} };
    window.currentConversationNPCId = null;
    window.NPCGameBridge = {};
    window.npcConversationStateManager = stateManager;
    window.inkMinigameLaunch = undefined;
    window.MinigameFramework = undefined;
    forgetShownText();
}

function inkFrom(lines) {
    const dir = mkdtempSync(join(tmpdir(), 'text-advance-'));
    writeFileSync(join(dir, 's.ink'), lines.join('\n') + '\n');
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(dir, 's.json'), 'utf8').replace(/^\uFEFF/, ''));
}

// A chat opened at `knot`, with a fake UI and a voice whose clips "play" for 1 s and resolve at once.
async function chat(json, knot, npcId) {
    stateManager.conversationStates?.delete?.(npcId);
    const npc = { id: npcId, displayName: 'Dana Price', currentKnot: knot, lastEnteredKnot: knot, voice: { name: 'Kore' } };
    const mgr = { getNPC: () => npc, getConversationHistory: () => [] };
    const conv = new PhoneChatConversation(npcId, mgr, new InkEngine(npcId));
    assert.equal(await conv.loadStory(json), true);
    stateManager.observeGlobalVariableChanges(conv.engine.story, npcId);
    conv.goToKnot(knot);
    const t = { shown: [], over: [], choicesShown: [], plays: [], labels: [], completed: [], choices: [] };
    const mg = Object.create(PersonChatMinigame.prototype);
    const ui = {
        showDialogue: (text, speaker) => { t.shown.push(text); t.choices = []; ui.setContinueLabel(ui.advanceLabel || 'Skip'); },
        showChoices: (c) => { t.choicesShown.push(c.length); t.choices = c; },
        hideChoices: () => { t.choices = []; },
        getChoiceButtons: () => t.choices.map(() => ({})),
        setContinueLabel: (text) => { t.labels.push(text); },
        elements: {}
    };
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId, npc, characters: {}, params: {},
        isConversationActive: true, isClickThroughMode: false, _eventListeners: [], gameState: { isActive: true },
        _lineSeq: 0, _lineShownAt: 0, _conversationOverAt: 0, _skipBlock: false,
        ui: new Proxy(ui, { get: (o, k) => (k in o ? o[k] : () => {}) }),
        ttsManager: {
            play: (_id, text) => { t.plays.push(text); return Promise.resolve(CLIP_SECONDS); },
            preload() {},
            stop() {}
        }
    });
    mg._tagOptions = () => ({});
    mg.showConversationOverMessage = (m) => { mg._skipBlock = false; t.over.push(m); mg._conversationOverAt = Date.now(); };
    mg.complete = (ok) => { t.completed.push(ok); };
    t.mg = mg; t.conv = conv;
    return t;
}

const drain = async () => { for (let i = 0; i < 200; i++) await Promise.resolve(); };
async function tick(ms) {
    for (let x = 0; x < ms; x += 50) { mock.timers.tick(50); await drain(); }
}
const last = (t) => t.shown[t.shown.length - 1] || '';
const count = (t, re) => t.shown.filter(s => re.test(s.split('\n').pop())).length;
const withTimers = (fn) => async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 });
    try { await fn(); } finally { mock.timers.reset(); }
};
// The auto delay of a voiced line: clip length plus the pacing buffer, as the engine computes it
const delayFor = (line) => advanceDelayMs(line, CLIP_SECONDS);

const THREE_THEN_CHOICE = [
    '-> start', '=== start ===',
    'Dana Price: First line.',
    'Dana Price: Second line.',
    'Dana Price: Third line.',
    '* [Ask] -> ask',
    '* [Leave] -> leave',
    '=== ask ===', 'Dana Price: The answer.', 'Dana Price: And more.', '-> END',
    '=== leave ===', 'Dana Price: Bye.', '-> END'
];

// ── The setting ──

test('textAdvance defaults to auto, and an unknown stored value reads as auto', () => {
    assert.equal(ds.DEFAULTS.textAdvance, 'auto');
    assert.deepEqual(ds.TEXT_ADVANCE_MODES.map(m => [m.value, m.label]), [['auto', 'Auto'], ['tap', 'Tap to continue']]);
    assert.equal(ds.getDisplaySettings().textAdvance, 'sideways', 'the module loaded the odd stored value');
    assert.equal(ds.textAdvanceMode(), 'auto', 'which counts as auto');
    for (const v of [undefined, null, '', 'TAP', 1, true]) assert.equal(ds.textAdvanceMode(v), 'auto', String(v));
    assert.equal(ds.textAdvanceMode('tap'), 'tap');
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, { isClickThroughMode: true, pendingContinueCallback: null, _conversationOverAt: 0 });
    mg.setTextAdvanceMode('sideways');
    assert.equal(mg.isClickThroughMode, false, 'the chat treats it as auto too');
});

test('the setting persists, sends the settings event, and Reset puts it back to auto', () => {
    const seen = [];
    const on = (e) => seen.push(e.detail?.textAdvance);
    window.addEventListener('be:display-settings-changed', on);
    try {
        ds.updateDisplaySettings({ textAdvance: 'tap' });
        assert.equal(JSON.parse(store.be_display_settings).textAdvance, 'tap', 'stored under the existing key');
        assert.equal(ds.textAdvanceMode(), 'tap');
        assert.deepEqual(seen, ['tap'], 'the usual event carries it');
        // The menu's Reset: every value from DEFAULTS
        ds.updateDisplaySettings({ ...ds.DEFAULTS, atmosphereOff: [] });
        assert.equal(JSON.parse(store.be_display_settings).textAdvance, 'auto');
        assert.equal(ds.textAdvanceMode(), 'auto');
    } finally {
        window.removeEventListener('be:display-settings-changed', on);
    }
});

test('the menu has a Dialogue row (Auto / Tap to continue) saved as a string, and Reset takes DEFAULTS', () => {
    const menu = readFileSync(join(js, 'ui/game-menu.js'), 'utf8');
    assert.match(menu, /<span>Dialogue<\/span>\s*<select data-setting="textAdvance">\$\{optionList\(TEXT_ADVANCE_MODES, textAdvanceMode\(s\.textAdvance\)\)\}<\/select>/);
    assert.match(menu, /key === 'textAdvance'\) \? sel\.value/, 'stored as the option string, not parseInt');
    assert.match(menu, /updateDisplaySettings\(\{ \.\.\.DEFAULTS, atmosphereOff: \[\] \}\)/);
});

// ── Tap and auto ──

test('tap mode: a line stays past its delay, then one press moves on exactly one line, and the voice played once', withTimers(async () => {
    world();
    const t = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_tap');
    t.mg.setTextAdvanceMode('tap');
    t.mg.showCurrentDialogue();
    await drain();
    assert.match(last(t), /First line\./);
    assert.equal(t.labels[t.labels.length - 1], 'Continue', 'the bottom button reads Continue');
    await tick(30000);
    assert.match(last(t), /First line\./, 'held long past its delay');
    assert.equal(t.plays.length, 1, 'voiced once, not replayed');
    t.mg.handleContinueButtonClick();
    await drain();
    assert.match(last(t), /Second line\./, 'one press, one line');
    assert.equal(count(t, /Third line\./), 0, 'not two');
    await tick(30000);
    assert.match(last(t), /Second line\./);
    t.mg.handleContinueButtonClick();
    await drain();
    t.mg.handleContinueButtonClick(); // a double press lands inside the guard: ignored
    await drain();
    assert.match(last(t), /Third line\./);
    assert.equal(t.choicesShown.length, 0, 'the guard kept the second press from going on');
    await tick(300);
    t.mg.handleContinueButtonClick();
    await drain();
    assert.deepEqual(t.choicesShown, [2], 'the last line before a choice leads to the choices on a press');
    assert.equal(count(t, /First line\./) + count(t, /Second line\./) + count(t, /Third line\./), 3, 'each line shown once');
}));

test('auto mode is unchanged: each line moves on by itself after its own delay', withTimers(async () => {
    world();
    const t = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_auto');
    t.mg.setTextAdvanceMode('auto');
    assert.equal(t.mg.isClickThroughMode, false);
    t.mg.showCurrentDialogue();
    await drain();
    assert.equal(t.labels[t.labels.length - 1], 'Skip', 'the bottom button reads Skip');
    const d1 = delayFor('Dana Price: First line.');
    await tick(d1 - 100);
    assert.match(last(t), /First line\./, 'not before its delay');
    await tick(150);
    assert.match(last(t), /Second line\./, 'on at its delay');
    await tick(delayFor('Dana Price: Second line.') + 50);
    assert.match(last(t), /Third line\./);
    await tick(delayFor('Dana Price: Third line.') + 50);
    assert.deepEqual(t.choicesShown, [2]);
}));

test('switching auto to tap mid-line keeps the line; tap to auto starts its timer; nothing skipped or repeated', withTimers(async () => {
    world();
    const t = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_switch');
    t.mg.showCurrentDialogue();
    await drain();
    await tick(300);
    t.mg.setTextAdvanceMode('tap');
    assert.equal(t.mg.autoAdvanceTimer, null, 'the pending timer is cancelled');
    assert.equal(t.mg.pendingContinueCallback?.isLineAdvance, true, 'the line advance is kept for the press');
    assert.equal(t.labels[t.labels.length - 1], 'Continue', 'relabelled at once');
    await tick(30000);
    assert.match(last(t), /First line\./, 'the line stays');
    assert.equal(t.shown.length, 1, 'and is not shown again');
    assert.equal(t.plays.length, 1, 'or voiced again');
    t.mg.handleContinueButtonClick();
    await drain();
    assert.match(last(t), /Second line\./);
    // Back to auto on the held second line
    await tick(300);
    t.mg.setTextAdvanceMode('auto');
    await drain();
    assert.equal(t.labels[t.labels.length - 1], 'Skip');
    assert.equal(t.shown.length, 2, 'switching shows nothing new');
    assert.equal(t.plays.length, 2, 'and replays nothing');
    const d2 = delayFor('Dana Price: Second line.');
    await tick(d2 - 100);
    assert.match(last(t), /Second line\./, 'the timer starts from the switch');
    await tick(150);
    assert.match(last(t), /Third line\./, 'then moves on');
    assert.equal(count(t, /Second line\./), 1, 'the second line was not repeated');
    assert.equal(count(t, /Third line\./), 1, 'and the third was not skipped');
    // A repeated setting event in the same mode changes nothing
    t.mg.setTextAdvanceMode('auto');
    await tick(delayFor('Dana Price: Third line.') + 50);
    assert.deepEqual(t.choicesShown, [2]);
    assert.equal(t.shown.length, 3);
}));

test('the settings event switches an open chat; the listener goes with the chat on cleanup', withTimers(async () => {
    world();
    ds.updateDisplaySettings({ textAdvance: 'auto' });
    const t = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_event');
    t.mg._holdPanelForFirstDisplay = () => {};
    t.mg.params = { disableClose: true };
    t.mg.startConversation = () => t.mg.showCurrentDialogue();
    PersonChatMinigame.prototype.start.call(t.mg);
    await drain();
    assert.equal(t.mg.isClickThroughMode, false, 'read at start: auto');
    assert.ok(t.mg._eventListeners.some(l => l.element === window && l.eventType === 'be:display-settings-changed'));
    await tick(300);
    ds.updateDisplaySettings({ textAdvance: 'tap' });
    assert.equal(t.mg.isClickThroughMode, true, 'followed while open');
    await tick(30000);
    assert.match(last(t), /First line\./, 'held after the menu change');
    // Base cleanup (PersonChatMinigame.cleanup ends with super.cleanup()) drops the listener
    assert.match(readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8'), /\n {8}super\.cleanup\(\);/);
    Object.getPrototypeOf(PersonChatMinigame.prototype).cleanup.call(t.mg);
    assert.equal(t.mg._eventListeners.length, 0);
    ds.updateDisplaySettings({ textAdvance: 'auto' });
    assert.equal(t.mg.isClickThroughMode, true, 'a closed chat no longer follows the setting');
    // A chat opened with tap already set starts in tap mode
    world();
    const u = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_event2');
    ds.updateDisplaySettings({ textAdvance: 'tap' });
    u.mg._holdPanelForFirstDisplay = () => {};
    u.mg.params = { disableClose: true };
    u.mg.startConversation = () => {};
    PersonChatMinigame.prototype.start.call(u.mg);
    assert.equal(u.mg.isClickThroughMode, true);
    Object.getPrototypeOf(PersonChatMinigame.prototype).cleanup.call(u.mg);
    ds.updateDisplaySettings({ textAdvance: 'auto' });
}));

// ── Steps that are not a line to read stay timed in tap mode ──

function launcher() {
    const l = { flushed: 0, pending: false };
    window.inkMinigameLaunch = {
        request: () => { l.pending = true; return { success: true, message: 'queued' }; },
        isTriggerTag: (tag) => String(tag).startsWith('trigger_minigame'),
        isDeferredTag: (tag) => String(tag).startsWith('trigger_minigame'),
        hasPending: () => l.pending,
        flush: () => { l.flushed++; l.pending = false; return true; },
        dropPending() {}
    };
    return l;
}

test('tap mode: a minigame after a line opens on its timer once the line is pressed past', withTimers(async () => {
    world();
    const l = launcher();
    const t = await chat(inkFrom([
        '-> start', '=== start ===', 'Dana Price: Try the keypad. #trigger_minigame:keypad', '* [Done] -> END'
    ]), 'start', 'ta_launch');
    t.mg.setTextAdvanceMode('tap');
    t.mg.showCurrentDialogue();
    await drain();
    await tick(30000);
    assert.equal(l.flushed, 0, 'the line waits for its press');
    t.mg.handleContinueButtonClick();
    await drain();
    await tick(1100);
    assert.equal(l.flushed, 1, 'the launch itself needs no second press');
}));

test('tap mode: a text-less minigame step and a text-less exit run on their timers', withTimers(async () => {
    world();
    const l = launcher();
    const a = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_bare_launch');
    a.mg.setTextAdvanceMode('tap');
    // A step that is only the launch tag (displayAccumulatedDialogue's text-less branch)
    l.pending = true;
    a.mg.displayAccumulatedDialogue({ text: '', tags: ['trigger_minigame:keypad'], choices: [], canContinue: false });
    await drain();
    assert.equal(l.flushed, 0);
    await tick(400);
    assert.equal(l.flushed, 1, 'opened with no press');

    world();
    const b = await chat(inkFrom(['-> start', '=== start ===', 'Dana Price: Off you go.', '# exit_conversation', '-> DONE']), 'start', 'ta_exit');
    b.mg.setTextAdvanceMode('tap');
    b.mg.showCurrentDialogue();
    await drain();
    await tick(30000);
    assert.deepEqual(b.completed, [], 'the farewell line waits');
    b.mg.handleContinueButtonClick();
    await drain();
    await tick(1100);
    assert.deepEqual(b.completed, [true], 'the close after it needs no second press');
}));

test('tap mode: the end message follows the last line on its timer; the reply to a choice comes after the echo on its timer', withTimers(async () => {
    world();
    const t = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_end');
    t.mg.setTextAdvanceMode('tap');
    t.mg.showCurrentDialogue();
    for (let i = 0; i < 3; i++) { await drain(); await tick(300); t.mg.handleContinueButtonClick(); }
    await drain();
    assert.deepEqual(t.choicesShown, [2]);
    // The player's own choice is echoed, then the reply follows after 1.5 s without a press
    t.mg.lastResult = { choices: t.choices.map((c, i) => ({ text: i === 0 ? 'Ask' : 'Leave', index: i })) };
    t.mg.handleChoice(0);
    await drain();
    assert.equal(last(t), 'Ask', 'the echo');
    await tick(1600);
    assert.match(last(t), /The answer\./, 'the reply came on its timer');
    await tick(30000);
    assert.match(last(t), /The answer\./, 'and its line waits');
    t.mg.handleContinueButtonClick();
    await drain();
    assert.match(last(t), /And more\./);
    t.mg.handleContinueButtonClick(); // inside the press guard: ignored
    await tick(30000);
    assert.equal(t.over.length, 0, 'the last line waits for its press');
    t.mg.handleContinueButtonClick();
    await drain();
    assert.equal(t.over.length, 0);
    await tick(1100);
    assert.equal(t.over.length, 1, 'the end message needs no second press');
    // On the end line a press closes, as in auto mode
    let closed = 0;
    t.mg.closeByPlayer = () => { closed++; };
    await tick(500);
    t.mg.handleContinueButtonClick();
    assert.equal(closed, 1);
}));

test('tap mode: any step without the line mark is scheduled on its timer (flush, close, verdict paths)', withTimers(async () => {
    world();
    const t = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_generic');
    t.mg.setTextAdvanceMode('tap');
    let ran = 0;
    t.mg.scheduleDialogueAdvance(() => { ran++; }, 1000);
    await tick(1100);
    assert.equal(ran, 1);
    const line = () => { ran++; };
    line.waitsForTap = true;
    t.mg.scheduleDialogueAdvance(line, 1000);
    await tick(30000);
    assert.equal(ran, 1, 'a marked line waits');
    t.mg.setTextAdvanceMode('auto');
    await tick(1100);
    assert.equal(ran, 2, 'and runs on its own delay after a switch to auto');
}));

test('tap mode: Skip all still runs to a stop line, which then waits for a press', withTimers(async () => {
    world();
    const l = launcher();
    const t = await chat(inkFrom([
        '-> start', '=== start ===', 'Dana Price: One.', 'Dana Price: Two.',
        'Dana Price: Try the keypad. #trigger_minigame:keypad', 'Dana Price: After the keypad.', '* [Done] -> END'
    ]), 'start', 'ta_skipall');
    t.mg.setTextAdvanceMode('tap');
    t.mg.showCurrentDialogue();
    await drain();
    await tick(300);
    t.mg.skipToNextChoice();
    await drain();
    assert.match(last(t), /Try the keypad\./, 'stopped on the launching line');
    await tick(30000);
    assert.match(last(t), /Try the keypad\./, 'which waits');
    assert.equal(l.flushed, 0);
    t.mg.handleContinueButtonClick();
    await drain();
    await tick(1100);
    assert.equal(l.flushed, 1, 'one press, then the minigame opens');

    world();
    const c = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_skipall_choice');
    c.mg.setTextAdvanceMode('tap');
    c.mg.showCurrentDialogue();
    await drain();
    await tick(300);
    c.mg.skipToNextChoice();
    await drain();
    assert.deepEqual(c.choicesShown, [2], 'Skip all reaches the choice in tap mode too');
}));

test('the session-resume overlay still holds a line: switched to auto under it, the delay starts at Resume', withTimers(async () => {
    world();
    const t = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_overlay');
    t.mg.setTextAdvanceMode('tap');
    t.mg.showCurrentDialogue();
    await drain();
    await tick(300);
    window.breakEscapeSessionOverlayShowing = true;
    try {
        t.mg.setTextAdvanceMode('auto');
        await tick(30000);
        assert.match(last(t), /First line\./, 'nothing moves under the overlay');
        // Back to tap under the overlay, then auto again: still one wait, not two
        t.mg.setTextAdvanceMode('tap');
        t.mg.setTextAdvanceMode('auto');
    } finally {
        window.breakEscapeSessionOverlayShowing = false;
    }
    window.dispatchEvent(new window.Event('break-escape:session-overlay-closed'));
    await drain();
    const d1 = delayFor('Dana Price: First line.');
    await tick(d1 - 100);
    assert.match(last(t), /First line\./, 'the full delay runs from Resume');
    await tick(150);
    assert.match(last(t), /Second line\./);
    assert.equal(count(t, /Second line\./), 1, 'moved on once');
}));

// ── After the merge with eh1/skipblock (setSkipAllVisible, Skip all on the reply delay, lone stop tags) ──

for (const [mode, label] of [['auto', 'Skip'], ['tap', 'Continue']]) {
    test(`real PersonChatUI + setTextAdvanceMode, ${mode}: the Close line, then a new line, reads ${label} with Skip all visible`, async () => {
        const { default: PersonChatUI } = await imp('minigames/person-chat/person-chat-ui.js');
        const ui = new PersonChatUI(document.createElement('div'), {}, { getNPC: () => ({}) });
        ui.render();
        const label$ = () => ui.elements.continueButton.querySelector('.person-chat-continue-label').textContent;
        const skipAll = ui.elements.skipAllButton;
        assert.ok(skipAll, 'the real markup has Skip all');
        const mg = Object.create(PersonChatMinigame.prototype);
        Object.assign(mg, { ui, params: {}, gameState: { isActive: true }, _conversationOverAt: 0, _eventListeners: [] });
        mg.setTextAdvanceMode(mode);
        ui.showDialogue('A line.', 'npc');
        assert.equal(label$(), label, 'a line');
        assert.notEqual(skipAll.style.display, 'none');
        PersonChatMinigame.prototype.showConversationOverMessage.call(mg, 'The end.'); // real: Close, Skip all hidden
        assert.equal(label$(), 'Close');
        assert.equal(skipAll.style.display, 'none');
        ui.showDialogue('A new line.', 'npc');
        assert.equal(label$(), label, 'a new line after Close');
        assert.notEqual(skipAll.style.display, 'none', 'Skip all is back');
        mg._conversationOverAt = 0;
        mg.setTextAdvanceMode(mode === 'tap' ? 'auto' : 'tap'); // a switch on a line relabels at once
        assert.equal(label$(), mode === 'tap' ? 'Skip' : 'Continue');
    });
}

async function choiceEchoed(id, mode) {
    const t = await chat(inkFrom(THREE_THEN_CHOICE), 'start', id);
    t.mg.setTextAdvanceMode(mode);
    t.mg.showCurrentDialogue();
    for (let i = 0; i < 3; i++) { await drain(); await tick(300); t.mg.handleContinueButtonClick(); }
    await drain();
    t.mg.lastResult = { choices: t.choices.map((c, i) => ({ text: i === 0 ? 'Ask' : 'Leave', index: i })) };
    t.mg.handleChoice(0);
    await drain();
    return t;
}

test('tap mode: the reply delay after a choice stays timed, and a press skips it', withTimers(async () => {
    world();
    const t = await choiceEchoed('ta_reply', 'tap');
    const cb = t.mg.pendingContinueCallback;
    assert.equal(cb?.isLineAdvance, true, 'Skip all may still run it');
    assert.equal(t.mg._waitsForTap(cb), false, 'but tap mode does not hold it');
    assert.notEqual(t.mg.autoAdvanceTimer, null, 'it is on a timer');
    await tick(1600);
    assert.match(last(t), /The answer\./, 'timed: the reply came without a press');

    world();
    const u = await choiceEchoed('ta_reply2', 'tap');
    await tick(300);
    u.mg.handleContinueButtonClick();
    await drain();
    assert.match(last(u), /The answer\./, 'a press shows the reply at once');
    await tick(3000);
    assert.equal(u.shown.filter(s => /The answer\./.test(s)).length, 1, 'once');

    world();
    const v = await choiceEchoed('ta_reply3', 'auto');
    v.mg.setTextAdvanceMode('tap');
    assert.notEqual(v.mg.autoAdvanceTimer, null, 'a switch to tap leaves the reply timer alone');
    await tick(1600);
    assert.match(last(v), /The answer\./);
}));

test('tap mode: Skip all stopping on a lone trailing tag leaves the last line up, waiting for a press', withTimers(async () => {
    world();
    const t = await chat(inkFrom([
        '-> start', '=== start ===',
        'Dana Price: One.', 'Dana Price: Two.', 'Dana Price: Here is the key.',
        '# give_item:notes:ta_key',
        '-> END'
    ]), 'start', 'ta_lone');
    t.mg.setTextAdvanceMode('tap');
    t.tagRuns = [];
    const realTrack = t.mg._trackTags;
    t.mg._trackTags = function (run, tags) { t.tagRuns.push(...tags); return realTrack.call(this, run, tags); };
    t.mg.showCurrentDialogue(); await drain(); await tick(300);
    t.mg.skipToNextChoice(); await drain();
    assert.match(last(t), /Here is the key\./, 'stopped on the last line');
    assert.equal(t.mg._waitsForTap(t.mg.pendingContinueCallback), true, 'it carries the line mark');
    await tick(30000);
    assert.match(last(t), /Here is the key\./, 'still up after 30 s');
    assert.equal(t.tagRuns.filter(x => x.startsWith('give_item')).length, 0, 'its tag has not run');
    t.mg.handleContinueButtonClick(); await drain(); await tick(5000);
    assert.equal(t.tagRuns.filter(x => x.startsWith('give_item')).length, 1, 'one press, then the step ran once');
}));

test('tap mode: Space on the focused Skip all makes exactly one press (the button click)', withTimers(async () => {
    world();
    const t = await chat(inkFrom(THREE_THEN_CHOICE), 'start', 'ta_space');
    t.mg.setTextAdvanceMode('tap');
    const btn = document.createElement('button');
    t.mg.ui.elements.skipAllButton = btn;
    let skipAllCalls = 0, plainCalls = 0;
    const realSkipAll = t.mg.skipToNextChoice.bind(t.mg), realPlain = t.mg.handleContinueButtonClick.bind(t.mg);
    t.mg.skipToNextChoice = () => { skipAllCalls++; realSkipAll(); };
    t.mg.handleContinueButtonClick = () => { plainCalls++; realPlain(); };
    btn.addEventListener('click', () => t.mg.skipToNextChoice());
    t.mg.showCurrentDialogue(); await drain(); await tick(300);
    let prevented = false, stopped = false;
    t.mg.onChatKeydown({ key: ' ', code: 'Space', target: btn, preventDefault: () => { prevented = true; }, stopPropagation: () => { stopped = true; } });
    assert.equal(skipAllCalls + plainCalls, 0, 'the key handler presses nothing');
    assert.equal(prevented, false);
    assert.equal(stopped, true);
    btn.click(); // the browser's own click on Space keyup
    await drain();
    assert.equal(skipAllCalls, 1, 'exactly one Skip all press');
    assert.equal(plainCalls, 0);
    assert.deepEqual(t.choicesShown, [2], 'it ran to the choices once');
}));
