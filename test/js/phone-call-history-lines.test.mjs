// A voiced call keeps all its lines in the call view (earlier ones dimmed, thread scrolls), and the
// thread history written by a call holds the greeting once (the home knot's preloaded copy is not
// recorded again). A text thread (non-call) is unchanged. Call-mode history draw keeps this call's
// lines and hides rows from before it started.
// Run with: node test/js/phone-call-history-lines.test.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js/minigames/phone-chat');
const dir = join(root, 'tmp/callview-r1/phone-call-history-lines');
mkdirSync(dir, { recursive: true });
for (const f of ['phone-chat-history', 'phone-chat-speaker']) {
    writeFileSync(join(dir, `${f}.js`), readFileSync(join(js, `${f}.js`), 'utf8'));
}
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
const PhoneChatHistory = (await import(pathToFileURL(join(dir, 'phone-chat-history.js')).href)).default;
const speaker = await import(pathToFileURL(join(dir, 'phone-chat-speaker.js')).href);
globalThis.window = globalThis.window || {};

const GREETING = 'IT desk. How can I help?';

/** A history over a fake manager: rows pushed by addMessage like the real one. */
function make(rows = []) {
    const store = rows.map(r => ({ ...r }));
    const mgr = {
        getConversationHistory: () => store,
        addMessage: (id, type, text, meta = {}) => { store.push({ type, text, ...meta }); },
    };
    return { h: new PhoneChatHistory('it_desk', mgr), store };
}

// Lift the real _showStoryLine (S3): a local copy of its guard would miss a dropped isCallMode check.
const mgSrc = readFileSync(join(js, 'phone-chat-minigame.js'), 'utf8');
function method(name) {
    const start = mgSrc.indexOf(`    async ${name}(`);
    assert.ok(start >= 0, `${name} not found`);
    const end = mgSrc.indexOf('\n    }\n', start);
    return mgSrc.slice(start, end + 6).trim();
}
const lifted = new Function('deps', `
    const { classifyPhoneLine, whenSessionOverlayClosed, isVoicedCall } = deps;
    return { ${method('_showStoryLine')} };
`)({
    classifyPhoneLine: speaker.classifyPhoneLine,
    whenSessionOverlayClosed: async () => {},
    isVoicedCall: (p) => p && p.voiced === true,
});

function fakeCall({ history, isCallMode = true, params = {}, store = null }) {
    const drawn = [];
    const mg = Object.assign({
        params: { voiced: isCallMode, ...params },
        isConversationActive: true,
        _typeoutRun: 0,
        _pace: () => Promise.resolve(),
        _pendingNpcMessages: [],
        currentNPCId: 'it_desk',
        npcManager: {
            getNPC: () => ({ id: 'it_desk', displayName: 'IT desk' }),
            addMessage: (id, type, text, meta = {}) => { if (store) store.push({ type, text, ...meta }); },
        },
        ui: {
            isCallMode,
            isTerminalTheme: false,
            elements: { messagesContainer: {} },
            showTypingIndicator() {}, hideTypingIndicator() {}, scrollToBottom() {},
            async addMessage(type, text) { drawn.push([type, text]); },
        },
        history,
        _markLineTyped() {},
        _callKnotForRecord() { return null; }, _isCallReplay() { return false; }, _supersedeForReplay() {}, _callRowTags() { return {}; },
        _markFlushedRowHeard() {},
        _speakCallLine: async () => {},
        _terminalSpeaks() { return false; },
    }, lifted);
    return { mg, drawn };
}

async function say(mg, text) {
    return mg._showStoryLine(text, 0);
}

test('call after a preloaded home-knot greeting: the greeting is in the history once', async () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    const { mg } = fakeCall({ history: h, params: { callViewFrom: 1 } });
    await say(mg, GREETING);
    await say(mg, 'You: I need an account reset.');
    await say(mg, 'Fill in the form.');
    assert.deepEqual(store.map(r => r.text), [GREETING, 'I need an account reset.', 'Fill in the form.']);
    assert.equal(store[0].read, true, 'the kept copy counts as heard');
    assert.equal(mg.params.callViewFrom, 0, 'the claimed greeting is this call\'s first row');
});

test('call with no preloaded copy: the greeting is the only copy and is written', async () => {
    const { h, store } = make();
    const { mg } = fakeCall({ history: h });
    await say(mg, GREETING);
    assert.deepEqual(store.map(r => r.text), [GREETING]);
});

test('a later repeat of the same words in the call is written (only a preloaded row is claimed, once)', async () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true }]);
    const { mg } = fakeCall({ history: h });
    await say(mg, GREETING);
    await say(mg, 'You: Hang up.');
    await say(mg, GREETING);
    assert.equal(store.filter(r => r.text === GREETING).length, 2);
});

test('the same greeting twice in one call with no reply: the second is written (once-only claim)', async () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true }]);
    const { mg } = fakeCall({ history: h });
    await say(mg, GREETING);
    await say(mg, GREETING);
    assert.equal(store.filter(r => r.text === GREETING).length, 2);
});

test('a two-line preloaded opening is matched line by line', async () => {
    const { h, store } = make([
        { type: 'npc', text: 'Line A', preloaded: true },
        { type: 'npc', text: 'Line B', preloaded: true },
    ]);
    const { mg } = fakeCall({ history: h });
    await say(mg, 'Line A');
    await say(mg, 'Line B');
    assert.deepEqual(store.map(r => r.text), ['Line A', 'Line B']);
});

test('a text thread (not a call) records every line as before', async () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true }]);
    const { mg } = fakeCall({ history: h, isCallMode: false });
    await say(mg, GREETING);
    assert.equal(store.length, 2);
});

test('one clock time per message: the bubble shows the time its stored row holds', async () => {
    const { h, store } = make();
    const { mg } = fakeCall({ history: h, isCallMode: false });
    const drawnTimes = [];
    mg.ui.addMessage = async (type, text, scroll, meta) => { drawnTimes.push(meta?.gameTime); };
    let clock = 1000;
    mg.npcManager._gameTimeAt = () => ({ gameTime: clock += 60000 });
    await say(mg, 'First text.');
    await say(mg, 'You: A reply.');
    assert.equal(drawnTimes.length, 2);
    assert.ok(drawnTimes.every(Number.isFinite));
    assert.deepEqual(drawnTimes, store.map(r => r.gameTime), 'drawn time = stored time');
    // A row written ahead of its bubble keeps the time it was written with
    mg._aheadRows = [{ type: 'npc', text: 'Waiting text.', gameTime: 777 }];
    await say(mg, 'Waiting text.');
    assert.equal(drawnTimes.at(-1), 777);
});

test('a row that is not preloaded is never claimed; player lines never match', () => {
    const { h, store } = make([{ type: 'npc', text: GREETING }, { type: 'player', text: 'Hi', preloaded: true }]);
    assert.equal(h.claimPreloadedRepeat('npc', GREETING), false);
    assert.equal(h.claimPreloadedRepeat('player', 'Hi'), false);
    assert.equal(store.length, 2);
});

test('a missed-call row after the preload: the greeting is written again', async () => {
    const { h, store } = make([
        { type: 'npc', text: GREETING, preloaded: true, read: false },
        { type: 'call', callEvent: 'missed', text: 'Missed call' },
    ]);
    const { mg } = fakeCall({ history: h });
    await say(mg, GREETING);
    assert.equal(store.filter(r => r.text === GREETING).length, 2);
});

test('a timed text after the preload: the greeting is written again', async () => {
    const { h, store } = make([
        { type: 'npc', text: GREETING, preloaded: true, read: false },
        { type: 'npc', text: 'Ring me when you can.', timed: true },
    ]);
    const { mg } = fakeCall({ history: h });
    await say(mg, GREETING);
    assert.equal(store.filter(r => r.text === GREETING).length, 2);
});

test('_showStoryLine source still guards the claim with a call screen or a ringer call', () => {
    assert.match(mgSrc, /\(this\.ui\.isCallMode \|\| this\.params\?\.ringerCall\) && this\.history\.claimPreloadedRepeat\?\.\(line\.type, raw\)/);
});

// ---- a terminal-look phone takes a ringer call without the call screen ----
const preloadedRow = () => ({ type: 'npc', text: GREETING, preloaded: true, read: false });

test('terminal ringer call saying the preloaded greeting: one copy, 0 unread', async () => {
    const { h, store } = make([preloadedRow()]);
    const { mg } = fakeCall({ history: h, isCallMode: false, params: { ringerCall: { id: 'c1' }, callViewFrom: 1 }, store });
    await say(mg, GREETING);
    assert.equal(store.length, 1);
    assert.equal(h.getUnreadCount(), 0);
    assert.equal(mg.params.callViewFrom, 0);
});

test('terminal ringer call: missed call and voicemail rows still count as unread', async () => {
    const { h } = make([
        { type: 'call', callEvent: 'missed', text: 'Missed call', read: false },
        { type: 'npc', text: 'Voicemail: ring me.', voicemail: true, read: false },
        preloadedRow(),
    ]);
    const before = h.getUnreadCount();
    const { mg } = fakeCall({ history: h, isCallMode: false, params: { ringerCall: { id: 'c1' } } });
    await say(mg, GREETING);
    assert.equal(h.getUnreadCount(), before - 1, 'only the heard greeting is cleared');
});

test('an ordinary terminal text chat leaves the preloaded row alone', async () => {
    const { h, store } = make([preloadedRow()]);
    const { mg } = fakeCall({ history: h, isCallMode: false, store });
    await say(mg, GREETING);
    assert.equal(store.length, 2);
    assert.equal(store[0].read, false);
});

// ---- call screen draws only this call's rows ----
const drawMatch = mgSrc.match(/\n    _drawOpenedHistory\(history, \{ conversationHistory, wasPreloadedFirstOpen, explicitStartKnot, callScreenOnly, conversation \}\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(drawMatch, '_drawOpenedHistory found');
const drawOpenedHistory = new Function('isVoicedCall', `return function (history, { conversationHistory, wasPreloadedFirstOpen, explicitStartKnot, callScreenOnly, conversation }) {\n${drawMatch[1]}\n};`)(() => false);

test('a call screen redraws this call\'s rows and leaves earlier texts hidden', () => {
    const history = [
        { type: 'npc', text: 'Old text from yesterday.', read: false },
        { type: 'npc', text: GREETING, preloaded: true, read: true },
        { type: 'player', text: 'I need an account reset.', read: true },
        { type: 'npc', text: 'Fill in the form.', read: true },
    ];
    const drawn = [];
    const mg = {
        params: { ringerCall: { id: 'c1' }, callViewFrom: 1 },
        ui: { isTerminalTheme: false, addMessages(rows) { drawn.push(rows.map(r => r.text)); } },
        conversation: {},
        history: { markAllRead() { throw new Error('call screen must not mark the whole thread read'); } },
        phoneId: 'player_phone',
        _terminalSpeaks() { return false; },
    };
    drawOpenedHistory.call(mg, history, {
        conversationHistory: history.filter(m => m.type !== 'call'),
        wasPreloadedFirstOpen: false, explicitStartKnot: null,
        callScreenOnly: true, conversation: mg.conversation,
    });
    assert.deepEqual(drawn, [[GREETING, 'I need an account reset.', 'Fill in the form.']]);
    assert.equal(history[0].read, false, 'the old text stays unread');
});

test('a first ringer open with callViewFrom at the end draws nothing from history', () => {
    const history = [{ type: 'npc', text: GREETING, preloaded: true }];
    const mg = {
        params: { ringerCall: { id: 'c1' }, callViewFrom: history.length },
        ui: { isTerminalTheme: false, addMessages() { throw new Error('first ringer open must not draw history'); } },
        conversation: {},
        history: { markAllRead() {} },
        phoneId: 'player_phone',
        _terminalSpeaks() { return false; },
    };
    drawOpenedHistory.call(mg, history, {
        conversationHistory: history, wasPreloadedFirstOpen: false, explicitStartKnot: 'ring_call',
        callScreenOnly: true, conversation: mg.conversation,
    });
});

test('openConversation treats a voiced non-ringer mapping as a call screen', () => {
    assert.match(mgSrc, /const callScreenOnly = !!safeParams\.ringerCall\s*\|\| \(isVoicedCall\(safeParams\) && safeParams\.theme !== 'terminal'\)/);
    assert.match(mgSrc, /this\.params\.callViewFrom = history\.length/);
});

// ---- real open / hang-up / typeout (S4, S5) ----
const OPEN_INJECT = ['PhoneChatHistory', 'PhoneChatConversation', 'isVoicedCall', 'voicedCallKnots',
    'callStartKnots', 'callHomeKnot', 'attachPretext', 'processGameActionTags'];

function asyncMethod(name, deps) {
    const m = mgSrc.match(new RegExp(`\\n    async ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const factory = new Function(...OPEN_INJECT, `return async function (${m[1]}) {\n${m[2]}\n};`);
    return factory(...OPEN_INJECT.map(k => deps[k]));
}

function syncMethod(name) {
    const m = mgSrc.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(`return function (${m[1]}) {\n${m[2]}\n};`)();
}

const closeConversation = syncMethod('closeConversation');
const isVoicedCall = (p) => p && p.voiced === true;

/**
 * Drive the real openConversation, _drawOpenedHistory, closeConversation and _showStoryLine.
 * continueStory types `opening` the way a new call knot does; a restored first open speaks
 * without typing (showCurrentChoices).
 */
function callHarness({ stores, npcs, params, opening = GREETING }) {
    const view = [];
    class Conv {
        constructor(npcId) { this.npcId = npcId; this.engine = { story: {} }; }
        static async waitForPreload() {}
        static isPreloadedOpening(npc, knot, hist) {
            return !!(npc && knot && npc.storyState && npc.preloadedKnot === knot &&
                hist.length > 0 && hist.every(m => m.preloaded));
        }
        async loadStory() { this.storyJson = { root: [] }; return true; }
        restoreState() { return true; }
        goToEntryKnot() {}
        goToKnot() {}
        goToKnotOrEntry() { return null; }
        syncItemsToInk() {}
        reopenWithCurrentGlobals() { return { renavigated: false }; }
        getCurrentState() { return { choices: [{ text: 'Hi' }], canContinue: false, hasEnded: false }; }
    }
    const deps = {
        PhoneChatHistory, PhoneChatConversation: Conv,
        isVoicedCall, voicedCallKnots: () => [],
        callStartKnots: () => [], callHomeKnot: () => 'start',
        attachPretext: async () => null, processGameActionTags() {},
    };
    const ui = {
        isCallMode: isVoicedCall(params) && params.theme !== 'terminal',
        isTerminalTheme: params.theme === 'terminal',
        elements: { messagesContainer: {} },
        showConversation() { view.length = 0; },
        showContactList() {},
        addMessages(rows) { for (const r of rows) view.push(r.text); },
        async addMessage(type, text) { view.push(text); },
        showTypingIndicator() {}, hideTypingIndicator() {}, scrollToBottom() {},
        showNotification() {}, cancelOpening() {},
    };
    const mgr = {
        getNPC: (id) => npcs[id],
        getConversationHistory: (id) => stores[id],
        addMessage: (id, type, text, meta = {}) => { stores[id].push({ type, text, ...meta }); },
    };
    const mg = {
        params: { ...params },
        gameState: { isActive: true },
        phoneId: 'player_phone',
        npcManager: mgr,
        inkEngine: {},
        ui,
        view,
        stores,
        _resetSkip() {},
        _refreshCallButton() {},
        _beginSocialRun() {},
        _runOpeningTags() {},
        _replayLastLineAfterPanel() {},
        saveStoryState() {},
        _watchChoiceGlobals() {},
        _flushPendingMessages() {},
        _endSocialRun() {},
        _emitConversationClosed() {},
        _stopDial() {},
        _pace: () => Promise.resolve(),
        _pendingNpcMessages: [],
        _typeoutRun: 0,
        _markLineTyped() {},
        _callKnotForRecord() { return null; }, _isCallReplay() { return false; }, _supersedeForReplay() {}, _callRowTags() { return {}; },   // the replay dedupe (MI2) is in phone-call-replay-history.test.mjs
        _speakCallLine: async () => {},
        _speakPreloadedOpening: async () => {},
        _terminalSpeaks() { return false; },
        showCurrentChoices() {},
        continueStory() { this._linePromise = this._showStoryLine(opening, 0); },
        _showRestoredThread(npc, npcId, conversationHistory) {
            const onlyPreloaded = conversationHistory.every(msg => msg.preloaded);
            this.showCurrentChoices();
            if (onlyPreloaded && npc.voiced === true && isVoicedCall(this.params) && !this._pretext?.resuming) {
                this._speakPreloadedOpening(conversationHistory);
            }
        },
    };
    mg.openConversation = asyncMethod('openConversation', deps);
    mg._drawOpenedHistory = drawOpenedHistory;
    mg.closeConversation = closeConversation;
    mg._registerWithRinger = () => {};
    Object.assign(mg, lifted);
    return mg;
}

async function openAndType(mg, npcId) {
    mg._linePromise = null;
    await mg.openConversation(npcId);
    if (mg._linePromise) await mg._linePromise;
}

test('S4: after a non-ringer hang-up, opening another contact draws that contact\'s thread', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const stores = {
        desk: [
            { type: 'npc', text: 'Old desk text.', read: true },
            { type: 'npc', text: GREETING, preloaded: true, read: true },
            { type: 'player', text: 'Need a reset.', read: true },
        ],
        hax: [{ type: 'npc', text: 'HaX here.', preloaded: true, read: false }],
    };
    const npcs = {
        desk: { id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'call', storyState: 'saved', voiced: true },
        hax: { id: 'hax', displayName: 'HaX', storyPath: 'h.json', currentKnot: 'start', storyState: 'saved', preloadedKnot: 'start', voiced: true },
    };
    const mg = callHarness({
        stores, npcs,
        params: { voiced: true, npcId: 'desk', startKnot: 'call', phoneId: 'player_phone' },
    });
    await openAndType(mg, 'desk');
    const deskFrom = mg.params.callViewFrom;
    assert.ok(typeof deskFrom === 'number', 'the first call records where its view starts');
    mg.closeConversation();
    await openAndType(mg, 'hax');
    assert.notEqual(mg.params.callViewFrom, deskFrom,
        'the second contact does not reuse the first call\'s index');
    assert.ok(mg.view.includes('HaX here.'),
        `the second contact's thread is drawn, got ${JSON.stringify(mg.view)}`);
});

test('S4: after hang-up, reopening the same voiced contact shows the earlier call', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const stores = {
        desk: [{ type: 'npc', text: GREETING, preloaded: true, read: false }],
    };
    const npcs = {
        desk: {
            id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'call',
            storyState: 'saved', preloadedKnot: 'start', voiced: true,
        },
    };
    const mg = callHarness({
        stores, npcs,
        params: { voiced: true, npcId: 'desk', startKnot: 'call', phoneId: 'player_phone' },
        opening: GREETING,
    });
    await openAndType(mg, 'desk');
    stores.desk.push({ type: 'player', text: 'I need an account reset.', read: true });
    mg.closeConversation();
    await openAndType(mg, 'desk');
    assert.ok(mg.view.length > 0, `reopening the same contact must not draw an empty call screen, got ${JSON.stringify(mg.view)}`);
    assert.ok(mg.view.includes(GREETING) || mg.view.includes('I need an account reset.'),
        `the earlier call is readable on reopen, got ${JSON.stringify(mg.view)}`);
});

test('S4: a form return of the same call still redraws this call\'s rows', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const stores = {
        desk: [
            { type: 'npc', text: 'Old text from yesterday.', read: false },
            { type: 'npc', text: GREETING, preloaded: true, read: true },
        ],
    };
    const npcs = {
        desk: {
            id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'call',
            storyState: 'saved', preloadedKnot: 'start', voiced: true,
        },
    };
    const first = callHarness({
        stores, npcs,
        params: { voiced: true, npcId: 'desk', startKnot: 'call', phoneId: 'player_phone' },
        opening: GREETING,
    });
    first._sceneType = 'phone-chat';
    await openAndType(first, 'desk');
    stores.desk.push({ type: 'player', text: 'I need an account reset.', read: true });
    const keptFrom = first.params.callViewFrom;
    assert.ok(typeof keptFrom === 'number', 'the live call recorded its view index');

    const launchSrc = readFileSync(join(root, 'public/break_escape/js/systems/ink-minigame-launch.js'), 'utf8');
    const reopenMatch = launchSrc.match(/function chatReopenParams\(chat\) \{[\s\S]*?\n\}/);
    assert.ok(reopenMatch, 'chatReopenParams found');
    const chatReopenParams = new Function(`${reopenMatch[0]}; return chatReopenParams;`)();
    const returnTo = { sceneType: 'phone-chat', params: chatReopenParams(first) };

    const mgrSrc = readFileSync(join(root, 'public/break_escape/js/minigames/framework/minigame-manager.js'), 'utf8');
    const startMatch = mgrSrc.match(/\n    _startReturnTo\(([^)]*)\) \{\n([\s\S]*?)\n    \},?\n/);
    assert.ok(startMatch, '_startReturnTo found');
    const startReturnTo = new Function(`return function (${startMatch[1]}) {\n${startMatch[2]}\n};`)();
    returnTo._parentParams = first.params;   // minigame-manager records the suspended parent params
    let reopenedParams = null;
    const fw = {
        currentMinigame: null,
        isNormalExit: () => true,
        startMinigame(type, _c, params) { reopenedParams = params; return { type, params }; },
    };
    assert.ok(startReturnTo.call(fw, returnTo, true, {}), 'the manager reopened the phone');
    assert.equal(reopenedParams.callViewFrom, keptFrom, 'return keeps this call\'s view index');

    const second = callHarness({ stores, npcs, params: reopenedParams, opening: GREETING });
    await second.openConversation('desk');
    assert.deepEqual(second.view, [GREETING, 'I need an account reset.']);
    assert.equal(stores.desk[0].read, false, 'the old text stays unread');
});

test('S5: a non-ringer first open shows the preloaded greeting once on screen and in the history', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const stores = {
        desk: [{ type: 'npc', text: GREETING, preloaded: true, read: false }],
    };
    const npcs = {
        desk: {
            id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'call',
            storyState: 'saved', preloadedKnot: 'start', voiced: true,
        },
    };
    const mg = callHarness({
        stores, npcs,
        params: { voiced: true, npcId: 'desk', startKnot: 'call', phoneId: 'player_phone' },
        opening: GREETING,
    });
    await openAndType(mg, 'desk');
    assert.equal(mg.view.filter(t => t === GREETING).length, 1,
        `the greeting shows once on the call screen, got ${JSON.stringify(mg.view)}`);
    assert.equal(stores.desk.filter(r => r.text === GREETING).length, 1,
        'the greeting is in the history once');
});

test('S5: a ringer first open still types the greeting once and draws nothing from history', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const stores = {
        desk: [{ type: 'npc', text: GREETING, preloaded: true, read: false }],
    };
    const npcs = {
        desk: {
            id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'ring_call',
            storyState: 'saved', preloadedKnot: 'start', voiced: true,
        },
    };
    const mg = callHarness({
        stores, npcs,
        params: { voiced: true, ringerCall: { id: 'c1' }, npcId: 'desk', startKnot: 'ring_call', phoneId: 'player_phone' },
        opening: GREETING,
    });
    await openAndType(mg, 'desk');
    assert.deepEqual(mg.view, [GREETING]);
    assert.equal(stores.desk.filter(r => r.text === GREETING).length, 1);
});

// ---- leftovers: reload, N2 claim flag, N3 flush ----
const gameSrc = readFileSync(join(root, 'public/break_escape/js/core/game.js'), 'utf8');
const nmSrc = readFileSync(join(root, 'public/break_escape/js/systems/npc-manager.js'), 'utf8');
const persistSrc = readFileSync(join(here, 'phone-call-persistence.test.mjs'), 'utf8');
const ringerSrc = readFileSync(join(root, 'public/break_escape/js/minigames/phone-chat/phone-ringer.js'), 'utf8');
const flushMatch = mgSrc.match(/\n    _flushPendingMessages\(\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(flushMatch, '_flushPendingMessages found');
const flushPending = new Function('classifyPhoneLine', `return function () {\n${flushMatch[1]}\n};`)(speaker.classifyPhoneLine);

test('item 1: a reload never leaves a call open; load restores phone state and does not reopen phone-chat', () => {
    assert.match(gameSrc, /window\.npcManager\?\.restorePhoneState\?\.\(gameScenario\.savedPhoneState/);
    assert.match(gameSrc, /window\.eventDispatcher\.emit\('game_loaded'/);
    assert.doesNotMatch(gameSrc, /startMinigame\(['"]phone-chat['"]/);
    assert.match(nmSrc, /Forced calls ring again through phoneRinger\.restore\(\)/);
    assert.match(nmSrc, /A non-forced call that was queued,\s*\n\s*\* ringing, held or connected is missed/);
    assert.match(ringerSrc, /An outgoing call is the player's own and never saved: a reload mid-call is no missed call/);
    assert.match(persistSrc, /a non-forced call saved while \$\{state\} is missed after a reload/);
    assert.match(persistSrc, /a forced call rings again RERING_AFTER_LOAD_MS after game_loaded and opens with resume/);
});

test('item 1: a redial or new ringer open with callViewFrom unset draws none of the old thread', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const stores = {
        desk: [
            { type: 'npc', text: 'Old desk text.', read: true },
            { type: 'npc', text: GREETING, preloaded: true, read: true },
            { type: 'player', text: 'Need a reset.', read: true },
            { type: 'call', callEvent: 'incoming', text: 'Incoming call, 0:12', read: true },
        ],
    };
    const npcs = {
        desk: {
            id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'ring_call',
            storyState: 'saved', preloadedKnot: 'start', voiced: true,
        },
    };
    const mg = callHarness({
        stores, npcs,
        params: { voiced: true, ringerCall: { id: 'c2' }, npcId: 'desk', startKnot: 'ring_call', phoneId: 'player_phone' },
        opening: GREETING,
    });
    assert.equal(mg.params.callViewFrom, undefined, 'a fresh load has no saved callViewFrom');
    await openAndType(mg, 'desk');
    assert.equal(mg.view.includes('Old desk text.'), false,
        `a new call must not draw the old thread, got ${JSON.stringify(mg.view)}`);
    assert.equal(mg.view.includes('Need a reset.'), false,
        `a new call must not draw the previous call, got ${JSON.stringify(mg.view)}`);
    assert.deepEqual(mg.view, [GREETING]);
});

test('S2: a resumed forced call redraws this call\'s earlier NPC lines, including the last question, and none from earlier calls', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const QUESTION = 'What is the asset tag?';
    const stores = {
        desk: [
            { type: 'npc', text: 'Old desk text.', read: true },
            { type: 'npc', text: 'Need a reset last week.', read: true },
            { type: 'call', callEvent: 'incoming', text: 'Incoming call, 0:12', read: true },
            { type: 'npc', text: GREETING, read: true },
            { type: 'player', text: 'Need a reset.', read: true },
            { type: 'npc', text: QUESTION, read: true },
        ],
    };
    const npcs = {
        desk: {
            id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'ring_call',
            storyState: 'saved', preloadedKnot: 'start', voiced: true,
        },
    };
    const mg = callHarness({
        stores, npcs,
        params: {
            voiced: true, ringerCall: { id: 'c2' }, npcId: 'desk',
            startKnot: null, resume: true, phoneId: 'player_phone',
        },
        opening: GREETING,
    });
    await mg.openConversation('desk');
    assert.equal(mg.view.includes('Old desk text.'), false,
        `resume must not draw an earlier call, got ${JSON.stringify(mg.view)}`);
    assert.equal(mg.view.includes('Need a reset last week.'), false,
        `resume must not draw lines from before this call, got ${JSON.stringify(mg.view)}`);
    assert.equal(mg.view.includes('Incoming call, 0:12'), false,
        `resume must not draw the previous call row, got ${JSON.stringify(mg.view)}`);
    assert.ok(mg.view.includes(GREETING),
        `resume must redraw this call's greeting, got ${JSON.stringify(mg.view)}`);
    assert.ok(mg.view.includes(QUESTION),
        `resume must redraw the last question, got ${JSON.stringify(mg.view)}`);
    assert.deepEqual(mg.view, [GREETING, 'Need a reset.', QUESTION]);
});

test('S2: a non-resume ringer open still starts at history.length and draws none of this call\'s stored rows', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const stores = {
        desk: [
            { type: 'npc', text: 'Old desk text.', read: true },
            { type: 'call', callEvent: 'incoming', text: 'Incoming call, 0:12', read: true },
            { type: 'npc', text: GREETING, read: true },
            { type: 'npc', text: 'What is the asset tag?', read: true },
        ],
    };
    const npcs = {
        desk: {
            id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'ring_call',
            storyState: 'saved', preloadedKnot: 'start', voiced: true,
        },
    };
    const mg = callHarness({
        stores, npcs,
        params: { voiced: true, ringerCall: { id: 'c3' }, npcId: 'desk', startKnot: 'ring_call', phoneId: 'player_phone' },
        opening: GREETING,
    });
    const stored = stores.desk.length;
    await openAndType(mg, 'desk');
    assert.equal(mg.params.callViewFrom, stored,
        'a fresh ringer open starts at history.length');
    assert.equal(mg.view.includes('Old desk text.'), false);
    assert.equal(mg.view.includes('What is the asset tag?'), false,
        `a new ringer call must not redraw stored rows, got ${JSON.stringify(mg.view)}`);
    assert.deepEqual(mg.view, [GREETING]);
});

test('item 1: line-728 on a fresh voiced reopen with no ringer and no start knot shows the thread once the player has spoken', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const stores = {
        desk: [
            { type: 'npc', text: 'Old desk text.', read: true },
            { type: 'npc', text: GREETING, preloaded: true, read: true },
            { type: 'player', text: 'Need a reset.', read: true },
        ],
    };
    const npcs = {
        desk: {
            id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'call',
            storyState: 'saved', preloadedKnot: 'start', voiced: true,
        },
    };
    const mg = callHarness({
        stores, npcs,
        params: { voiced: true, npcId: 'desk', phoneId: 'player_phone' },
    });
    mg.continueStory = () => {};
    await mg.openConversation('desk');
    assert.equal(mg.params.callViewFrom, 0, 'ordinary reopen after speech falls back to the whole thread');
    assert.ok(mg.view.includes('Old desk text.'),
        `ordinary reopen draws the thread, got ${JSON.stringify(mg.view)}`);
});

test('N2: a text-mode open marks the greeting read; the next call still claims it', async () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    h.markAllRead();
    assert.equal(store[0].read, true, 'text-mode open marks the greeting read');
    const { mg } = fakeCall({ history: h, params: { callViewFrom: 1 }, store });
    await say(mg, GREETING);
    assert.equal(store.filter(r => r.text === GREETING).length, 1,
        'the call claims the read preloaded greeting instead of writing a second copy');
    assert.equal(store.length, 1, 'after markAllRead the next call writes no second greeting row');
    const reclaim = new PhoneChatHistory('it_desk', {
        getConversationHistory: () => store,
        addMessage: (id, type, text, meta = {}) => { store.push({ type, text, ...meta }); },
    });
    assert.equal(reclaim.claimPreloadedRepeat('npc', GREETING), store[0],
        'the claim returns the same greeting row');
});

test('N2: claim still matches a trailing preloaded row after markAllRead, and a hang-up after the greeting lets the next call reclaim it', async () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    const first = h.claimPreloadedRepeat('npc', GREETING);
    assert.equal(first, store[0], 'first call claims the greeting row');
    h.markAllRead();
    const nextHistory = new PhoneChatHistory('it_desk', {
        getConversationHistory: () => store,
        addMessage: (id, type, text, meta = {}) => { store.push({ type, text, ...meta }); },
    });
    const again = nextHistory.claimPreloadedRepeat('npc', GREETING);
    assert.equal(again, store[0], 'hang-up straight after the greeting lets the next call reclaim the same row');
    assert.equal(store.length, 1);
});

test('N2: after a call adds real rows the next call records its greeting normally', async () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    const { mg } = fakeCall({ history: h, store });
    await say(mg, GREETING);
    await say(mg, 'You: I need an account reset.');
    const nextHistory = new PhoneChatHistory('it_desk', {
        getConversationHistory: () => store,
        addMessage: (id, type, text, meta = {}) => { store.push({ type, text, ...meta }); },
    });
    assert.equal(nextHistory.claimPreloadedRepeat('npc', GREETING), false,
        'a later row ends the trailing preloaded run');
});

test('N3: close mid-greeting flushes by claiming the preloaded row, not appending a copy', async () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    const { mg } = fakeCall({ history: h, params: { callViewFrom: 1 }, store });
    mg._flushPendingMessages = flushPending;
    let release;
    mg.ui.addMessage = () => new Promise((resolve) => { release = resolve; });
    mg._pendingNpcMessages = [GREETING];
    const typing = mg._showStoryLine(GREETING, 0);
    for (let i = 0; i < 20 && !release; i++) await Promise.resolve();
    assert.ok(release, 'the greeting typeout is in flight');
    mg.isConversationActive = false;
    mg._flushPendingMessages();
    release(true);
    assert.equal(await typing, false);
    assert.equal(store.filter(r => r.text === GREETING).length, 1,
        `flush must claim the preloaded greeting, got ${JSON.stringify(store.map(r => r.text))}`);
    assert.equal(store.length, 1, 'flush writes no second greeting row');
    const reclaim = new PhoneChatHistory('it_desk', {
        getConversationHistory: () => store,
        addMessage: (id, type, text, meta = {}) => { store.push({ type, text, ...meta }); },
    });
    assert.equal(reclaim.claimPreloadedRepeat('npc', GREETING), store[0],
        'the flush claim returns the same greeting row');
});

test('N1: flush claim leaves an unseen preloaded greeting unread', () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    const { mg } = fakeCall({ history: h, store });
    mg._flushPendingMessages = flushPending;
    mg._pendingNpcMessages = [GREETING];
    mg._flushPendingMessages();
    assert.equal(store.length, 1, 'flush claims the preloaded greeting instead of appending a copy');
    assert.equal(store[0].read, false, 'a greeting that never showed stays unread');
    assert.equal(h.getUnreadCount(), 1, 'the unread badge still counts the unseen greeting');
});

test('terminal ringer call flushed before the greeting shows: one copy, still unread', () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    const { mg } = fakeCall({ history: h, isCallMode: false, params: { ringerCall: { id: 'c1' } }, store });
    mg._flushPendingMessages = flushPending;
    mg._pendingNpcMessages = [GREETING];
    mg._flushPendingMessages();
    assert.equal(store.length, 1);
    assert.equal(store[0].read, false);
});

test('N1: a live claim still marks the shown greeting read', () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    const claimed = h.claimPreloadedRepeat('npc', GREETING);
    assert.equal(claimed, store[0]);
    assert.equal(store[0].read, true, 'a greeting that showed is marked read');
});

test('N3: flush still writes a later pending line that is not the preloaded greeting', () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    const { mg } = fakeCall({ history: h, store });
    mg._flushPendingMessages = flushPending;
    mg._pendingNpcMessages = [GREETING, 'Fill in the form.'];
    mg._flushPendingMessages();
    assert.deepEqual(store.map(r => r.text), [GREETING, 'Fill in the form.']);
    assert.equal(store.filter(r => r.text === GREETING).length, 1,
        'flush claims the greeting and still writes the later line');
});

test('S5: a plain text thread still draws its history and is not a call screen', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    const stores = {
        desk: [
            { type: 'npc', text: 'Old desk text.', read: true },
            { type: 'npc', text: GREETING, preloaded: true, read: false },
        ],
    };
    const npcs = {
        desk: { id: 'desk', displayName: 'IT desk', storyPath: 'd.json', currentKnot: 'start', storyState: 'saved', voiced: false },
    };
    const mg = callHarness({
        stores, npcs,
        params: { npcId: 'desk', phoneId: 'player_phone' },
    });
    mg.ui.isCallMode = false;
    mg.continueStory = () => {};
    await mg.openConversation('desk');
    assert.deepEqual(mg.view, ['Old desk text.', GREETING]);
});

// ---- the call view keeps the lines (CSS) ----
const css = readFileSync(join(root, 'public/break_escape/css/phone-chat-minigame.css'), 'utf8');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim().replace(/^\/\*[\s\S]*?\*\/\s*/, ''), body: m[2] }));

test('no call rule hides an earlier subtitle; they are dimmed instead', () => {
    const older = rules.filter(r => /\.call-subtitle:has\(~ \.call-subtitle\)/.test(r.sel));
    assert.ok(older.length >= 3, 'compact, choices and base rules exist');
    for (const r of older) {
        assert.doesNotMatch(r.body, /display:\s*none/, r.sel);
        assert.match(r.body, /opacity:\s*0\.(65|7);/, r.sel);   // dimmed; 0.7 is the 4.5:1 floor on the social skin
    }
});

test('the call thread scrolls and bottom-aligns a short call; pixel-art look kept', () => {
    const base = rules.find(r => r.sel === '.phone-call-mode .messages-container' && /max-height:\s*190px/.test(r.body));
    assert.ok(base);
    assert.match(base.body, /overflow-y:\s*auto/);
    assert.doesNotMatch(base.body, /justify-content:\s*flex-end/, 'flex-end with overflow-y:auto clips lines above the fold');
    assert.match(base.body, /justify-content:\s*flex-start/);
    assert.ok(rules.some(r => r.sel === '.phone-call-mode .messages-container > :first-child' && /margin-top:\s*auto/.test(r.body)));
    assert.ok(rules.some(r => r.sel === '.phone-call-mode .messages-container > .call-subtitle' && /display:\s*block/.test(r.body)));
    for (const r of rules.filter(x => /messages-container > (\.call-subtitle|:first-child)/.test(x.sel))) {
        assert.doesNotMatch(r.body, /border-radius|blur|gradient|font-family:\s*(sans|system)/i, r.sel);
    }
});

const layoutCss = readFileSync(join(root, 'public/break_escape/css/phone-chat-minigame.css'), 'utf8');
let layoutBrowser = null;
let layoutSkip = false;
try {
    const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
    layoutBrowser = await chromium.launch();
} catch (e) { layoutSkip = `no browser: ${String(e.message).split('\n')[0]}`; }
after(async () => { if (layoutBrowser) { await layoutBrowser.close(); layoutBrowser = null; } });

function callPage({ choices = false, lines = 12 } = {}) {
    const subs = Array.from({ length: lines }, (_, i) =>
        `<div class="call-subtitle npc"><span class="call-subtitle-speaker">IT DESK:</span> <span class="call-subtitle-text">Line ${i + 1} of the call with enough words to wrap.</span></div>`
    ).join('');
    const choiceBlock = choices
        ? '<div class="choices-container" id="choices-container"><button class="choice-button">One</button></div>'
        : '<div class="choices-container" id="choices-container"></div>';
    const viewClass = choices ? 'call-has-choices' : '';
    return `<!doctype html><html><head><meta charset="utf-8"><style>${layoutCss}</style>
<style>body{margin:0} .phone-screen{height:640px;display:flex;flex-direction:column} .conversation-view{display:flex;flex-direction:column;flex:1;min-height:0}</style>
</head><body class="phone-call-mode">
<div class="phone-chat-minigame phone-call-mode"><div class="phone-screen">
<div class="conversation-view ${viewClass}" id="conversation-view">
<div class="messages-container" id="messages-container">${subs}</div>
${choiceBlock}
</div></div></div></body></html>`;
}

async function measure(page, html, viewport) {
    await page.setViewportSize(viewport);
    await page.setContent(html);
    return page.evaluate(() => {
        const box = document.getElementById('messages-container');
        const first = box.querySelector('.call-subtitle');
        box.scrollTop = 0;
        const boxRect = box.getBoundingClientRect();
        const firstRect = first.getBoundingClientRect();
        return {
            scrollHeight: box.scrollHeight,
            clientHeight: box.clientHeight,
            firstTop: firstRect.top,
            boxTop: boxRect.top,
            justify: getComputedStyle(box).justifyContent,
        };
    });
}

test('base call thread: many lines overflow and the first line is reachable', { skip: layoutSkip }, async () => {
    const page = await layoutBrowser.newPage();
    try {
        const m = await measure(page, callPage({ lines: 12 }), { width: 1280, height: 800 });
        assert.equal(m.justify, 'flex-start');
        assert.ok(m.scrollHeight > m.clientHeight, `scrollHeight ${m.scrollHeight} > clientHeight ${m.clientHeight}`);
        assert.ok(m.firstTop >= m.boxTop - 1, `first line at ${m.firstTop} is inside the thread at ${m.boxTop}`);
    } finally {
        await page.close();
    }
});

test('desktop-height call with choices: many lines still scroll', { skip: layoutSkip }, async () => {
    const page = await layoutBrowser.newPage();
    try {
        const m = await measure(page, callPage({ choices: true, lines: 12 }), { width: 1280, height: 800 });
        assert.ok(m.scrollHeight > m.clientHeight, `choices layout scrollHeight ${m.scrollHeight} > clientHeight ${m.clientHeight}`);
        assert.ok(m.firstTop >= m.boxTop - 1, 'first line reachable with choices showing');
    } finally {
        await page.close();
    }
});

test('compact 44px call thread: many lines still scroll', { skip: layoutSkip }, async () => {
    const page = await layoutBrowser.newPage();
    try {
        // Choices showing keeps the compact 44px thread; with the choices box empty the
        // speaking-phase rule lets the thread grow, which is a different layout.
        const m = await measure(page, callPage({ choices: true, lines: 8 }), { width: 740, height: 360 });
        assert.ok(m.clientHeight <= 48, `compact thread stays short, clientHeight ${m.clientHeight}`);
        assert.ok(m.scrollHeight > m.clientHeight, `compact scrollHeight ${m.scrollHeight} > clientHeight ${m.clientHeight}`);
        assert.ok(m.firstTop >= m.boxTop - 1, 'first line reachable in the compact thread');
    } finally {
        await page.close();
    }
});
