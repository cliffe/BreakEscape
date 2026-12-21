// MI2 call-log: a finished replay folds the call-log rows of the cut attempts it replaces into its own,
// so one story call reads as one call. Real adapter, ringer and NPCManager (phone-ring-harness). A cut
// attempt's "Incoming call" row carries its call id; the replay that finishes removes the rows of the
// attempts it replays and writes its own "Outgoing call" row. A replay that is itself cut folds nothing.
// Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One' };
const cfg = (extra = {}) => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, cooldown: 0, callLabel: 'Caller', ...extra });
const HUNG = { _endedByCall: true, _hungUpEarly: true };
const DONE = { _endedByCall: true };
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
    if (flags === DONE) w.ringer.callStoryDone(p.ringerCall.id);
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
        w.nm.getConversationHistory('caller').unshift({ type: 'call', callEvent: 'missed', text: 'Missed call', callAttempt: 'call-other-9', read: true });
        await callBack(w, DONE);
        assert.deepEqual(callRows(w), ['Missed call', 'Outgoing call, 1:00']);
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
