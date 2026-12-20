// MI2 call-back polish, issue 1: a replayed call does not repeat its lines in the thread.
// A call hung up early and dialled again (header "Call back", a hub choice, or a forced call that
// re-rings after a hit) says its opening knot again. The thread is a call log: the lines the first
// attempt wrote and the replay says again are written once, after the "ended" row. Both recorders
// (_showStoryLine, _flushPendingMessages) are the real methods lifted from phone-chat-minigame.js.
// A plain re-dial (callback false, no replay flag) keeps both copies. Run with plain node.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js/minigames/phone-chat');
const dir = join(root, 'tmp/callview-r1/phone-call-replay-history');
mkdirSync(dir, { recursive: true });
for (const f of ['phone-chat-history', 'phone-chat-speaker']) {
    writeFileSync(join(dir, `${f}.js`), readFileSync(join(js, `${f}.js`), 'utf8'));
}
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
const PhoneChatHistory = (await import(pathToFileURL(join(dir, 'phone-chat-history.js')).href)).default;
const speaker = await import(pathToFileURL(join(dir, 'phone-chat-speaker.js')).href);
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = globalThis.window || {};

const KNOT = 'ring_call';
const ENDED = 'Call ended';

/** A history over a fake manager: rows pushed by addMessage like the real one. */
function make(rows = []) {
    const store = rows.map(r => ({ ...r }));
    const mgr = {
        getConversationHistory: () => store,
        addMessage: (id, type, text, meta = {}) => { store.push({ type, text, ...meta }); },
    };
    return { h: new PhoneChatHistory('caller', mgr), store, mgr };
}

// The real recorders, lifted from the source
const mgSrc = readFileSync(join(js, 'phone-chat-minigame.js'), 'utf8');
function method(head, name) {
    const start = mgSrc.indexOf(`    ${head}${name}(`);
    assert.ok(start >= 0, `${name} not found`);
    const end = mgSrc.indexOf('\n    }\n', start);
    return mgSrc.slice(start, end + 6).trim();
}
const lifted = new Function('deps', `
    const { classifyPhoneLine, whenSessionOverlayClosed, isVoicedCall } = deps;
    return { ${method('async ', '_showStoryLine')}, ${method('', '_flushPendingMessages')},
        ${method('', '_callKnotForRecord')}, ${method('', '_isCallReplay')} };
`)({
    classifyPhoneLine: speaker.classifyPhoneLine,
    whenSessionOverlayClosed: async () => {},
    isVoicedCall: (p) => p && p.voiced === true,
});

function fakeCall({ history, mgr, ringerCall }) {
    return Object.assign({
        params: { voiced: true, ringerCall },
        isConversationActive: true,
        _typeoutRun: 0,
        _pace: () => Promise.resolve(),
        _pendingNpcMessages: [],
        currentNPCId: 'caller',
        npcManager: { ...mgr, getNPC: () => ({ id: 'caller', displayName: 'Caller' }) },
        ui: {
            isCallMode: true,
            isTerminalTheme: false,
            elements: { messagesContainer: {} },
            showTypingIndicator() {}, hideTypingIndicator() {}, scrollToBottom() {},
            async addMessage() {},
        },
        history,
        _markLineTyped() {},
        _markFlushedRowHeard() {},
        _speakCallLine: async () => {},
        _terminalSpeaks() { return false; },
    }, lifted);
}

/** The thread after a first attempt hung up early: three call lines, then the "ended" row. */
const firstAttempt = (knot = KNOT) => [
    { type: 'npc', text: 'Earlier text', read: true },
    { type: 'npc', text: 'Sixty-one hours.', read: true, callKnot: knot },
    { type: 'npc', text: 'Nightshade went quiet.', read: true, callKnot: knot },
    { type: 'npc', text: 'His words, not mine.', read: true, callKnot: knot },
    { type: 'call', text: ENDED, read: true },
];
const texts = (store) => store.map(r => r.text);

async function replay(ringerCall, { seed = firstAttempt(), flush = false } = {}) {
    const { h, store, mgr } = make(seed);
    const mg = fakeCall({ history: h, mgr, ringerCall });
    const lines = ['You rang.', 'Nightshade went quiet.', 'His words, not mine.'];
    if (flush) {
        mg._pendingNpcMessages = lines.slice();
        mg._flushPendingMessages();
    } else {
        for (const l of lines) await mg._showStoryLine(l, 0);
    }
    return store;
}

const ONCE = ['Earlier text', 'Sixty-one hours.', ENDED, 'You rang.', 'Nightshade went quiet.', 'His words, not mine.'];

test('a Call back replay: each repeated line is in the thread once, after the ended row', async () => {
    assert.deepEqual(texts(await replay({ id: 'c2', callback: true, knot: KNOT })), ONCE);
});

test('a hit re-ring (replay flag): the repeated lines are written once, after the ended row', async () => {
    assert.deepEqual(texts(await replay({ id: 'c2', callback: false, replay: true, knot: KNOT })), ONCE);
});

test('the same replay through _flushPendingMessages (a close mid-call) is written once', async () => {
    assert.deepEqual(texts(await replay({ id: 'c2', callback: true, knot: KNOT }, { flush: true })), ONCE);
});

test('a plain re-dial (no callback, no replay) keeps both copies', async () => {
    const store = await replay({ id: 'c2', callback: false, knot: KNOT });
    assert.equal(store.filter(r => r.text === 'Nightshade went quiet.').length, 2);
    assert.equal(store.filter(r => r.text === 'His words, not mine.').length, 2);
});

test('only the same knot is replaced: rows from another call knot stay', async () => {
    const store = await replay({ id: 'c2', callback: true, knot: KNOT }, { seed: firstAttempt('other_call') });
    assert.equal(store.filter(r => r.text === 'Nightshade went quiet.').length, 2);
});

test('rows with no callKnot (a text, a preload) are never replaced', async () => {
    const seed = [
        { type: 'npc', text: 'Nightshade went quiet.', read: true, preloaded: true },
        { type: 'npc', text: 'His words, not mine.', read: true },
    ];
    const store = await replay({ id: 'c2', callback: true, knot: KNOT }, { seed });
    assert.equal(store.filter(r => r.text === 'Nightshade went quiet.').length, 2);
    assert.equal(store.filter(r => r.text === 'His words, not mine.').length, 2);
});

test('call-recorded rows carry the call knot (so a later replay can find them)', async () => {
    const { h, store, mgr } = make();
    const mg = fakeCall({ history: h, mgr, ringerCall: { id: 'c1', callback: false, knot: KNOT } });
    await mg._showStoryLine('Sixty-one hours.', 0);
    mg._pendingNpcMessages = ['Left in the queue.'];
    mg._flushPendingMessages();
    assert.deepEqual(store.map(r => [r.text, r.callKnot]), [['Sixty-one hours.', KNOT], ['Left in the queue.', KNOT]]);
});

test('supersedeEarlierAttempt removes the latest earlier non-preloaded row with the same type, text and knot', () => {
    const { h, store } = make([
        { type: 'npc', text: 'A', callKnot: KNOT },
        { type: 'npc', text: 'A', callKnot: KNOT },
        { type: 'npc', text: 'B', callKnot: KNOT },
    ]);
    assert.equal(typeof h.supersedeEarlierAttempt, 'function');
    h.supersedeEarlierAttempt('npc', 'A', KNOT);
    assert.deepEqual(store.map(r => r.text), ['A', 'B'], 'one row goes, the latest of the two');
    assert.equal(h.supersedeEarlierAttempt('npc', 'A', 'nope'), false);
});
