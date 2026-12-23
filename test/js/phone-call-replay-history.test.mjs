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
import './helpers/phaser-alive-fs.mjs';
import { makeWorld, endCall } from './phone-ring-harness.mjs';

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
        _phoneNeedsWhole: new Set(),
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
        ${method('', '_callKnotForRecord')}, ${method('', '_isCallReplay')},
        ${method('', '_callRowTags')}, ${method('', '_supersedeForReplay')} };
`)({
    classifyPhoneLine: speaker.classifyPhoneLine,
    whenSessionOverlayClosed: async () => {},
    isVoicedCall: (p) => p && p.voiced === true,
});

function fakeCall({ history, mgr, ringerCall, resume }) {
    return Object.assign({
        params: { voiced: true, ringerCall, ...(resume ? { resume: true } : {}) },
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
const firstAttempt = (knot = KNOT, attempt = 'c1') => [
    { type: 'npc', text: 'Earlier text', read: true },
    { type: 'npc', text: 'Sixty-one hours.', read: true, callKnot: knot, callAttempt: attempt },
    { type: 'npc', text: 'Nightshade went quiet.', read: true, callKnot: knot, callAttempt: attempt },
    { type: 'npc', text: 'His words, not mine.', read: true, callKnot: knot, callAttempt: attempt },
    { type: 'call', text: ENDED, read: true },
];
const texts = (store) => store.map(r => r.text);

async function replay(ringerCall, { seed = firstAttempt(), flush = false, resume = false } = {}) {
    const { h, store, mgr } = make(seed);
    const mg = fakeCall({ history: h, mgr, ringerCall, resume });
    const lines = ['You rang.', 'Nightshade went quiet.', 'His words, not mine.'];
    if (flush) {
        mg._pendingNpcMessages = lines.slice();
        mg._flushPendingMessages();
    } else {
        for (const l of lines) await mg._showStoryLine(l, 0);
    }
    return store;
}

const ONCE = ['Earlier text', ENDED, 'You rang.', 'Nightshade went quiet.', 'His words, not mine.'];

test('a Call back replay: the cut attempt\'s rows go and the replay\'s are written once, after the ended row', async () => {
    assert.deepEqual(texts(await replay({ id: 'c2', callback: true, knot: KNOT, attempts: ['c1'] })), ONCE);
});

test('a hit re-ring (replay flag): the repeated lines are written once, after the ended row', async () => {
    assert.deepEqual(texts(await replay({ id: 'c2', callback: false, replay: true, knot: KNOT, attempts: ['c1'] })), ONCE);
});

test('the same replay through _flushPendingMessages (a close mid-call) is written once', async () => {
    assert.deepEqual(texts(await replay({ id: 'c2', callback: true, knot: KNOT, attempts: ['c1'] }, { flush: true })), ONCE);
});

test('a plain re-dial (no callback, no replay) keeps both copies', async () => {
    const store = await replay({ id: 'c2', callback: false, knot: KNOT });
    assert.equal(store.filter(r => r.text === 'Nightshade went quiet.').length, 2);
    assert.equal(store.filter(r => r.text === 'His words, not mine.').length, 2);
});

test('only the same knot is replaced: rows from another call knot stay', async () => {
    const store = await replay({ id: 'c2', callback: true, knot: KNOT, attempts: ['c1'] }, { seed: firstAttempt('other_call') });
    assert.equal(store.filter(r => r.text === 'Nightshade went quiet.').length, 2);
});

test('rows with no callKnot (a text, a preload) are never replaced', async () => {
    const seed = [
        { type: 'npc', text: 'Nightshade went quiet.', read: true, preloaded: true },
        { type: 'npc', text: 'His words, not mine.', read: true },
    ];
    const store = await replay({ id: 'c2', callback: true, knot: KNOT, attempts: ['c1'] }, { seed });
    assert.equal(store.filter(r => r.text === 'Nightshade went quiet.').length, 2);
    assert.equal(store.filter(r => r.text === 'His words, not mine.').length, 2);
});

test('call-recorded rows carry the call knot (so a later replay can find them)', async () => {
    const { h, store, mgr } = make();
    const mg = fakeCall({ history: h, mgr, ringerCall: { id: 'c1', callback: false, knot: KNOT } });
    await mg._showStoryLine('Sixty-one hours.', 0);
    mg._pendingNpcMessages = ['Left in the queue.'];
    mg._flushPendingMessages();
    assert.deepEqual(store.map(r => [r.text, r.callKnot, r.callAttempt]),
        [['Sixty-one hours.', KNOT, 'c1'], ['Left in the queue.', KNOT, 'c1']]);
});

test('supersedeAttempts removes every npc and player row of the named attempts on the knot, whatever the text, and returns their indices', () => {
    const { h, store, mgr } = make([
        { type: 'npc', text: 'A', callKnot: KNOT, callAttempt: 'c1' },
        { type: 'call', text: ENDED },
        { type: 'player', text: 'P', callKnot: KNOT, callAttempt: 'c1' },
        { type: 'npc', text: 'A', callKnot: KNOT, callAttempt: 'c2' },
        { type: 'npc', text: 'B', callKnot: 'other', callAttempt: 'c1' },
        { type: 'npc', text: 'C', callKnot: KNOT, callAttempt: 'c1' },
    ]);
    assert.deepEqual(h.supersedeAttempts('nope', ['c1']), []);
    assert.deepEqual(h.supersedeAttempts(KNOT), [], 'no attempt named: nothing is removed');
    assert.deepEqual(h.supersedeAttempts(KNOT, ['c9']), [], 'another attempt: nothing is removed');
    assert.equal(mgr._phoneNeedsWhole.size, 0);
    assert.deepEqual(h.supersedeAttempts(KNOT, ['c1']), [0, 2, 5]);
    assert.deepEqual(store.map(r => r.text), [ENDED, 'A', 'B'], 'the call row, the other attempt and the other knot stay');
    assert.ok(mgr._phoneNeedsWhole.has('caller'));
});

// ---- MI2 fix round 1 -------------------------------------------------------------------------

/** Drive a replay with its own script: items are strings (npc lines) or { player: text } (a chosen reply). */
async function run(script, ringerCall, seed) {
    const { h, store, mgr } = make(seed);
    const mg = fakeCall({ history: h, mgr, ringerCall });
    mg.params.callViewFrom = store.length;
    for (const it of script) {
        if (typeof it === 'string') await mg._showStoryLine(it, 0);
        else {
            mg._supersedeForReplay('player', it.player);
            h.addMessage('player', it.player, { choice: 0, ...mg._callRowTags() });
        }
    }
    return { store, mg, mgr };
}
const CB = { id: 'c2', callback: true, knot: KNOT, attempts: ['c1'] };

test('M1: a line said twice inside one replay keeps the replay\'s own earlier copy', async () => {
    const seed = [
        { type: 'npc', text: 'Hello.', read: true, callKnot: KNOT, callAttempt: 'c1' },
        { type: 'npc', text: 'Anything else?', read: true, callKnot: KNOT, callAttempt: 'c1' },
        { type: 'call', text: ENDED, read: true },
    ];
    const { store } = await run(['Hello.', 'Anything else?', { player: 'Who?' }, 'Anything else?'], CB, seed);
    assert.deepEqual(texts(store), [ENDED, 'Hello.', 'Anything else?', 'Who?', 'Anything else?']);
});

test('m1: a missed-ring callback (no attempt) removes nothing from an earlier completed call on the knot', async () => {
    const done = [
        { type: 'npc', text: 'Sixty-one hours.', read: true, callKnot: KNOT, callAttempt: 'c1' },
        { type: 'call', text: ENDED, read: true },
    ];
    const { store } = await run(['Sixty-one hours.'], { id: 'c3', callback: true, knot: KNOT }, done);
    assert.equal(store.filter(r => r.text === 'Sixty-one hours.').length, 2);
});

test('m1: only the attempt that left the callback is replaced, not another call on the same knot', async () => {
    const seed = [
        { type: 'npc', text: 'Sixty-one hours.', read: true, callKnot: KNOT, callAttempt: 'c1' },
        { type: 'call', text: ENDED, read: true },
        { type: 'npc', text: 'Sixty-one hours.', read: true, callKnot: KNOT, callAttempt: 'c2' },
        { type: 'call', text: ENDED, read: true },
    ];
    const { store } = await run(['Sixty-one hours.'], { id: 'c3', callback: true, knot: KNOT, attempts: ['c2'] }, seed);
    assert.deepEqual(store.map(r => [r.text, r.callAttempt]),
        [['Sixty-one hours.', 'c1'], [ENDED, undefined], [ENDED, undefined], ['Sixty-one hours.', 'c3']]);
});

test('m1: a callback hung up twice replaces the lines of every earlier attempt', async () => {
    const seed = [
        { type: 'npc', text: 'One.', read: true, callKnot: KNOT, callAttempt: 'c2' },
        { type: 'call', text: ENDED, read: true },
        { type: 'npc', text: 'Two.', read: true, callKnot: KNOT, callAttempt: 'c1' },
    ];
    const { store } = await run(['One.', 'Two.'], { id: 'c3', callback: true, knot: KNOT, attempts: ['c1', 'c2'] }, seed);
    assert.deepEqual(texts(store), [ENDED, 'One.', 'Two.']);
});

test('M2: a chosen reply from the cut attempt is replaced, and the replay\'s reply is tagged', async () => {
    const seed = [
        { type: 'npc', text: 'Ready?', read: true, callKnot: KNOT, callAttempt: 'c1' },
        { type: 'player', text: 'Go on.', read: true, choice: 0, callKnot: KNOT, callAttempt: 'c1' },
        { type: 'call', text: ENDED, read: true },
    ];
    const { store } = await run(['Ready?', { player: 'Go on.' }], CB, seed);
    assert.deepEqual(texts(store), [ENDED, 'Ready?', 'Go on.']);
    assert.deepEqual([store[2].callKnot, store[2].callAttempt], [KNOT, 'c2']);
});

test('M2: the real choice recorder and the teardown keeper tag their rows', () => {
    assert.match(mgSrc, /history\.addMessage\('player', choiceText, \{ choice: choiceIndex, \.\.\.this\._callRowTags\(\) \}\)/);
    const keep = method('', '_keepOutputAfterTeardown');
    assert.match(keep, /_callRowTags\(\)/);
    assert.match(keep, /_supersedeForReplay/);
});

test('M3: callViewFrom still points at the call\'s first row after lines are superseded', async () => {
    const { store, mg } = await run(['You rang.', 'Nightshade went quiet.', 'His words, not mine.'], CB, firstAttempt());
    assert.deepEqual(texts(store.slice(mg.params.callViewFrom)), ['You rang.', 'Nightshade went quiet.', 'His words, not mine.']);
});

test('a supersede flags the thread to go to the server whole', async () => {
    const { mgr } = await run(['Nightshade went quiet.'], CB, firstAttempt());
    assert.ok(mgr._phoneNeedsWhole.has('caller'));
    const none = await run(['Brand new line.'], { id: 'c3', callback: true, knot: KNOT }, firstAttempt());
    assert.equal(none.mgr._phoneNeedsWhole.size, 0, 'nothing removed, nothing flagged');
});

test('R2 m2: a hit re-ring that resumes the saved story keeps a line it repeats; one that restarts still supersedes', async () => {
    const rc = { id: 'c2', callback: false, replay: true, knot: KNOT, attempts: ['c1'] };
    const resumed = await replay(rc, { resume: true });
    assert.equal(resumed.filter(r => r.text === 'Nightshade went quiet.').length, 2, 'resumed: both rows kept');
    assert.equal(resumed.filter(r => r.text === 'His words, not mine.').length, 2);
    assert.deepEqual(texts(await replay(rc)), ONCE, 'restarting: superseded as before');
});

test('R2 m1: a replay in a new load does not remove rows tagged by an earlier load\'s call with the same sequence number', async () => {
    const seed = firstAttempt(KNOT, 'call-aaaa-1');
    const store = await replay({ id: 'call-bbbb-1', callback: true, knot: KNOT, attempts: ['call-bbbb-1'] }, { seed });
    assert.equal(store.filter(r => r.text === 'Nightshade went quiet.').length, 2, 'the finished call\'s rows stay');
});

test('a replay whose opener differs from the cut attempt\'s still removes the cut attempt\'s opener', async () => {
    const seed = [
        { type: 'npc', text: 'Earlier text', read: true },
        { type: 'npc', text: 'Owed here. I have news.', read: true, callKnot: KNOT, callAttempt: 'c1' },
        { type: 'npc', text: 'Second line.', read: true, callKnot: KNOT, callAttempt: 'c1' },
        { type: 'call', text: 'Incoming call, 0:32', callEvent: 'incoming', read: true },
        { type: 'npc', text: 'A text between.', read: true },
    ];
    const { store } = await run(['Thanks for ringing back.', 'Second line.', { player: 'Tell me.' }], CB, seed);
    assert.deepEqual(texts(store), ['Earlier text', 'Incoming call, 0:32', 'A text between.', 'Thanks for ringing back.', 'Second line.', 'Tell me.']);
});

test('the clear happens once, with the first row: later rows of the replay are never removed', async () => {
    const { store } = await run(['Thanks.', 'Same.', 'Same.'], CB, [
        { type: 'npc', text: 'Same.', read: true, callKnot: KNOT, callAttempt: 'c1' }]);
    assert.deepEqual(texts(store), ['Thanks.', 'Same.', 'Same.']);
});

test('callViewFrom drops by the number of removed rows below it', async () => {
    const { store, mg } = await run(['New one.'], CB, firstAttempt());   // three removed, call row stays
    assert.equal(mg.params.callViewFrom, 2, 'Earlier text and the ended row sit before the call');
    assert.deepEqual(texts(store.slice(mg.params.callViewFrom)), ['New one.']);
});

test('a hit re-ring that resumes removes nothing, even when its lines differ', async () => {
    const { store } = await (async () => {
        const { h, store, mgr } = make(firstAttempt());
        const mg = fakeCall({ history: h, mgr, resume: true, ringerCall: { id: 'c2', callback: false, replay: true, knot: KNOT, attempts: ['c1'] } });
        await mg._showStoryLine('Different line.', 0);
        return { store };
    })();
    assert.equal(store.filter(r => r.callAttempt === 'c1').length, 3);
});

test('MS2: ring cut short, then the authored Call on its knot: the real dial\'s ringerCall removes the cut lines', async () => {
    const w = makeWorld({ npcs: [{ id: 'twin', displayName: 'Twin', call: [{ knot: KNOT }],
        eventMappings: [{ eventPattern: 'hit_twin', conversationMode: 'phone-chat', targetKnot: KNOT, ring: true }] }] });
    let rc, cutId;
    try {
        w.ringer.offer({ npcId: 'twin', knot: KNOT, ring: true });
        await w.advance(100);
        w.ringer.answer('twin');
        await w.advance(700);
        cutId = w.calls.started.at(-1).params.ringerCall.id;
        endCall(w, { _endedByCall: true, _hungUpEarly: true });
        await w.advance(50);
        assert.equal(w.ringer.dial('twin', { knot: KNOT }), 'dialling');
        rc = w.calls.started.at(-1).params.ringerCall;
    } finally { w.restore(); }
    assert.equal(rc.callback, false);
    assert.deepEqual(texts(await replay(rc, { seed: firstAttempt(KNOT, cutId) })), ONCE);
});
