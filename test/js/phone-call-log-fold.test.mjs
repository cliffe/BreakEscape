// MI2 call-log: a finished replay folds the call-log rows of the cut attempts it replaces into its own,
// so one story call reads as one call. Real adapter, ringer and NPCManager (phone-ring-harness). A cut
// attempt's "Incoming call" row carries its call id; the replay that finishes removes the rows of the
// attempts it replays and writes its own "Outgoing call" row. A replay that is itself cut folds nothing.
// Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { makeWorld } from './phone-ring-harness.mjs';

// The real PhoneChatHistory, which the minigame calls at a replay's start to supersede the cut attempt's lines
const chatJs = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/minigames/phone-chat');
const histDir = join(dirname(fileURLToPath(import.meta.url)), '../../tmp/callview-r1/phone-call-log-fold');
mkdirSync(histDir, { recursive: true });
for (const f of ['phone-chat-history', 'phone-chat-speaker']) writeFileSync(join(histDir, `${f}.js`), readFileSync(join(chatJs, `${f}.js`), 'utf8'));
writeFileSync(join(histDir, 'package.json'), '{"type":"module"}');
const PhoneChatHistory = (await import(pathToFileURL(join(histDir, 'phone-chat-history.js')).href)).default;

const npc = { id: 'caller', displayName: 'Caller One' };
const cfg = (extra = {}) => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, cooldown: 0, callLabel: 'Caller', ...extra });
const HUNG = { _endedByCall: true, _hungUpEarly: true };
const DONE = { _endedByCall: true };
// Cut by something else (no end report: the M2 backstop), after the story had run to its end / before it did
const CUT_AFTER_STORY = { _storyDone: true };
const CUT = {};
const callRows = (w) => w.nm.getConversationHistory('caller').filter((m) => m.type === 'call').map((m) => m.text);

function openPhone(w) {
    const mg = {
        _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone', gameState: { isActive: true },
        params: { phoneId: 'player_phone', title: 'Phone', npcId: 'caller' },
        currentNPCId: 'caller', showIncomingCall() {}, hideIncomingCall() {}, _refreshCallButton() {},
        callReopenState() { const p = { ...this.params }; delete p._closingForCall; return { params: p, thread: 'caller' }; },
    };
    w.fw.currentMinigame = mg;
    w.win.phoneRinger.registerPhone(mg);
    return mg;
}
async function ringAnswerHangUp(w, seconds = 15000) {
    w.nm._handleEventMapping('caller', 'room_entered', cfg(), {});
    await w.advance(300);
    w.click('.incoming-call-answer');
    await w.advance(800);
    await w.advance(seconds);
    Object.assign(w.fw.currentMinigame, HUNG);
    w.fw.endMinigame(true);
    await w.advance(100);
}
/** Call back, let `seconds` pass on the line, then end it with `flags`. */
async function callBack(w, flags, seconds = 60000) {
    openPhone(w);
    assert.equal(w.ringer.placeCall('caller', {}), true);
    const p = w.calls.started.at(-1).params;
    w.ringer.outgoingConnected('caller', p.ringerCall.id);
    await w.advance(seconds);
    if (flags === DONE || flags === CUT_AFTER_STORY) w.ringer.callStoryDone(p.ringerCall.id);
    Object.assign(w.fw.currentMinigame, flags);
    w.fw.endMinigame(true);
    await w.advance(100);
}

test('a cut attempt with no lines, then a replay that finishes: one call row (the replay\'s)', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerHangUp(w);
        assert.deepEqual(callRows(w), ['Incoming call, 0:15'], 'the cut attempt leaves its row');
        await callBack(w, DONE);
        assert.deepEqual(callRows(w), ['Outgoing call, 1:00']);
    } finally { w.restore(); }
});

test('the cut attempt\'s row is tagged with its call id, and the replay\'s row is not folded into itself', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerHangUp(w);
        const first = w.nm.getConversationHistory('caller').find((m) => m.type === 'call');
        assert.match(first.callAttempt, /^call-/);
        await callBack(w, DONE);
        const rows = w.nm.getConversationHistory('caller').filter((m) => m.type === 'call');
        assert.equal(rows.length, 1);
        assert.notEqual(rows[0].callAttempt, first.callAttempt);
    } finally { w.restore(); }
});

test('a replay that is itself cut leaves the earlier rows unchanged and adds its own', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerHangUp(w);
        await callBack(w, HUNG, 20000);
        assert.deepEqual(callRows(w), ['Incoming call, 0:15', 'Outgoing call, 0:20']);
    } finally { w.restore(); }
});

test('a cut attempt that played lines keeps its row when the replay is cut; its lines stay too', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerHangUp(w);
        const attempt = w.nm.getConversationHistory('caller').find((m) => m.type === 'call').callAttempt;
        w.nm.getConversationHistory('caller').push({ type: 'npc', text: 'Hello.', callKnot: 'ring_call', callAttempt: attempt });
        await callBack(w, HUNG, 5000);
        assert.deepEqual(callRows(w), ['Incoming call, 0:15', 'Outgoing call, 0:05']);
        assert.ok(w.nm.getConversationHistory('caller').some((m) => m.text === 'Hello.'));
    } finally { w.restore(); }
});

test('a call row of an attempt the replay does not name stays (another call on the contact)', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerHangUp(w);
        // the row a hang-up of another story call writes (tagged with that call's id)
        w.nm.addCallRow('caller', 'incoming', { seconds: 7, attempt: 'call-other-9' });
        await callBack(w, DONE);
        assert.deepEqual(callRows(w), ['Incoming call, 0:07', 'Outgoing call, 1:00']);
    } finally { w.restore(); }
});

test('the fold flags the thread to go to the server whole (rows were removed, a delta cannot say so)', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerHangUp(w);
        w.nm._phoneNeedsWhole.delete('caller');
        await callBack(w, DONE);
        assert.ok(w.nm._phoneNeedsWhole.has('caller'));
    } finally { w.restore(); }
});

/** What the server would hold: the phone state, through JSON. */
const saveOf = (w) => JSON.parse(JSON.stringify(w.nm.exportPhoneState()));

test('reload round trip: the saved row keeps its call id, the callback keeps its attempts, a finished replay folds', async () => {
    const w1 = makeWorld({ npcs: [npc] });
    let saved;
    try {
        await ringAnswerHangUp(w1);
        saved = saveOf(w1);
    } finally { w1.restore(); }
    assert.match(saved.caller.history.find((m) => m.type === 'call').callAttempt, /^call-/, 'the saved row carries its id');
    const w2 = makeWorld({ npcs: [npc] });
    try {
        w2.nm.restorePhoneState(saved);
        w2.dispatcher.emit('game_loaded', {});
        await w2.advance(50);
        assert.deepEqual(callRows(w2), ['Incoming call, 0:15']);
        assert.ok(w2.ringer.callbackFor('caller'), 'the callback came back');
        await callBack(w2, DONE);
        assert.deepEqual(callRows(w2), ['Outgoing call, 1:00']);
    } finally { w2.restore(); }
});

test('an outgoing replay cut by something else after its story finished folds the cut attempt\'s row', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerHangUp(w);
        await callBack(w, CUT_AFTER_STORY);
        assert.deepEqual(callRows(w), ['Outgoing call, 1:00']);
    } finally { w.restore(); }
});

test('an outgoing replay cut by something else before its story finished folds nothing', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerHangUp(w);
        await callBack(w, CUT);
        assert.deepEqual(callRows(w), ['Incoming call, 0:15', 'Outgoing call, 1:00']);
    } finally { w.restore(); }
});

test('a replay that finishes replaces the cut attempt\'s lines and its row', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerHangUp(w);
        const attempt = w.nm.getConversationHistory('caller').find((m) => m.type === 'call').callAttempt;
        w.nm.getConversationHistory('caller').push({ type: 'npc', text: 'Hello.', callKnot: 'ring_call', callAttempt: attempt });
        // Call back: the replay's start supersedes the lines of the attempts it names, then it runs to its end
        openPhone(w);
        assert.equal(w.ringer.placeCall('caller', {}), true);
        const p = w.calls.started.at(-1).params;
        new PhoneChatHistory('caller', w.nm).supersedeAttempts('ring_call', p.ringerCall.attempts);
        w.ringer.outgoingConnected('caller', p.ringerCall.id);
        await w.advance(60000);
        w.ringer.callStoryDone(p.ringerCall.id);
        Object.assign(w.fw.currentMinigame, DONE);
        w.fw.endMinigame(true);
        await w.advance(100);
        assert.ok(!w.nm.getConversationHistory('caller').some((m) => m.text === 'Hello.'), 'the cut attempt\'s line is gone');
        assert.deepEqual(callRows(w), ['Outgoing call, 1:00']);
    } finally { w.restore(); }
});

test('an answered call closed by something else tags its Missed row, and a finished replay folds it', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.nm._handleEventMapping('caller', 'room_entered', cfg(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(800);
        await w.advance(10000);
        w.fw.endMinigame(true);   // an ending panel takes the screen: no end report from the call
        await w.advance(100);
        const row = w.nm.getConversationHistory('caller').find((m) => m.type === 'call');
        assert.equal(row.text, 'Missed call');
        assert.match(row.callAttempt || '', /^call-/, 'the row carries the call id');
        await callBack(w, DONE);
        assert.deepEqual(callRows(w), ['Outgoing call, 1:00']);
    } finally { w.restore(); }
});

/** Save mid-call (the call on the line), reload into a fresh world, let the boot pass run. */
async function reloadMidCall(answer) {
    const w1 = makeWorld({ npcs: [npc] });
    let saved;
    try {
        w1.nm._handleEventMapping('caller', 'room_entered', cfg(), {});
        await w1.advance(300);
        if (answer) {
            w1.click('.incoming-call-answer');
            await w1.advance(800);
            await w1.advance(10000);
        }
        saved = saveOf(w1);
    } finally { w1.restore(); }
    const w2 = makeWorld({ npcs: [npc] });
    w2.nm.restorePhoneState(saved);
    w2.dispatcher.emit('game_loaded', {});
    await w2.advance(50);
    return w2;
}

test('a reload with an answered call on the line tags its Missed row, and a finished replay folds it (proof F4)', async () => {
    const w = await reloadMidCall(true);
    try {
        const row = w.nm.getConversationHistory('caller').find((m) => m.type === 'call');
        assert.equal(row.text, 'Missed call');
        assert.match(row.callAttempt || '', /^call-/, 'the reload\'s row carries the call id');
        assert.ok(w.ringer.callbackFor('caller'), 'the reload leaves a callback');
        await callBack(w, DONE);
        assert.deepEqual(callRows(w), ['Outgoing call, 1:00']);
    } finally { w.restore(); }
});

test('a reload while a call only rang leaves an untagged Missed row that a finished call does not fold', async () => {
    const w = await reloadMidCall(false);
    try {
        const row = w.nm.getConversationHistory('caller').find((m) => m.type === 'call');
        assert.equal(row.text, 'Missed call');
        assert.equal(row.callAttempt, undefined, 'a missed ring is a missed call, kept');
        if (w.ringer.callbackFor('caller')) {
            await callBack(w, DONE);
            assert.deepEqual(callRows(w), ['Missed call', 'Outgoing call, 1:00']);
        }
    } finally { w.restore(); }
});
