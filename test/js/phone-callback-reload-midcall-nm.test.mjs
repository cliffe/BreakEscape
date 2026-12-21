// MI2: a reload while a Call back is connected, through the real NPCManager and adapter. The save written
// at the connect restores as one quiet Call back (no missed row, no event, no toast); the restored one dials
// with its attempts and is spent when it finishes. Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One' };
const cfg = (extra = {}) => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, callLabel: 'Caller', ...extra });
const rows = (w, id = 'caller') => (w.nm.conversationHistory.get(id) || []).filter((m) => m.type === 'call').map((m) => m.text);
const clone = (x) => JSON.parse(JSON.stringify(x));

function openPhone(w, thread = 'caller') {
    const mg = {
        _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone', gameState: { isActive: true },
        params: { phoneId: 'player_phone', title: 'Phone', npcId: thread },
        currentNPCId: thread, showIncomingCall() {}, hideIncomingCall() {}, _refreshCallButton() {},
        callReopenState() { const p = { ...this.params }; delete p._closingForCall; return { params: p, thread: this.currentNPCId || null }; },
    };
    w.fw.currentMinigame = mg;
    w.win.phoneRinger.registerPhone(mg);
    return mg;
}
async function ringAndDecline(w, extra, id = 'caller') {
    w.nm._handleEventMapping(id, 'room_entered', cfg(extra), {});
    await w.advance(300);
    w.click('.incoming-call-decline');
    await w.advance(100);
}
const mapping = { conversationMode: 'phone-chat', targetKnot: 'ring_call', ring: { onMissed: 'callback' } };

test('N1: the save from a connected Call back restores as one Call back, no missed row', async () => {
    const a = makeWorld({ npcs: [npc] });
    let saved; let id;
    try {
        await ringAndDecline(a);
        openPhone(a);
        assert.equal(a.ringer.placeCall('caller', {}), true);
        id = a.calls.started.at(-1).params.ringerCall.id;
        a.ringer.outgoingConnected('caller', id);
        saved = clone(a.nm.getNPC('caller').pendingCall);
    } finally { a.restore(); }
    assert.ok(saved, 'the slot is saved while connected');
    assert.equal(saved.live.state, 'missed');
    assert.deepEqual(saved.live.attempts, [id]);
    const b = makeWorld({ npcs: [{ ...npc, eventMappings: [mapping], pendingCall: saved, currentKnot: 'ring_call', storyState: '{"saved":"mid call"}' }] });
    try {
        b.nm.resumePendingCalls();
        assert.deepEqual(b.ringer.callbackFor('caller').attempts, [id]);
        await b.advance(300);
        assert.ok(!b.dispatcher.emitted.some(([n]) => n === 'phone_call_missed:caller'));
        assert.ok(!rows(b).includes('Missed call'), JSON.stringify(rows(b)));
        assert.notEqual(b.nm.getNPC('caller').currentKnot, 'ring_call', 'the mid-call reset still runs');
    } finally { b.restore(); }
});

test('N2: the restored Call back dials with the attempts and is spent when it finishes', async () => {
    const a = makeWorld({ npcs: [npc] });
    let saved; let id;
    try {
        await ringAndDecline(a);
        openPhone(a);
        a.ringer.placeCall('caller', {});
        id = a.calls.started.at(-1).params.ringerCall.id;
        a.ringer.outgoingConnected('caller', id);
        saved = clone(a.nm.getNPC('caller').pendingCall);
    } finally { a.restore(); }
    assert.ok(saved, 'needs the save from N1');
    const b = makeWorld({ npcs: [{ ...npc, eventMappings: [mapping], pendingCall: saved, currentKnot: 'ring_call', storyState: '{"saved":"mid call"}' }] });
    let done;
    try {
        b.nm.resumePendingCalls();
        await b.advance(300);
        openPhone(b);
        assert.equal(b.ringer.placeCall('caller', {}), true);
        const p = b.calls.started.at(-1).params;
        assert.equal(p.ringerCall.callback, true);
        b.ringer.outgoingConnected('caller', p.ringerCall.id);
        assert.deepEqual(b.nm.getNPC('caller').pendingCall.live.attempts, [id, p.ringerCall.id]);
        Object.assign(b.fw.currentMinigame, { _endedByCall: true, _callFinished: true });
        b.fw.endMinigame(true);
        await b.advance(100);
        assert.equal(b.nm.getNPC('caller').pendingCall, null);
        done = clone(b.nm.getNPC('caller').pendingCall);
    } finally { b.restore(); }
    const c = makeWorld({ npcs: [{ ...npc, eventMappings: [mapping], pendingCall: done }] });
    try {
        c.nm.resumePendingCalls();
        assert.equal(c.ringer.callbackFor('caller'), null);
    } finally { c.restore(); }
});

test('N3 (guard): an old save with a callback and no attempts loads as before', () => {
    const w = makeWorld({ npcs: [{ ...npc, eventMappings: [mapping], pendingCall: { live: { knot: 'ring_call', state: 'missed', onMissed: 'callback', callLabel: 'Caller' } } }] });
    try {
        w.nm.resumePendingCalls();
        const cb = w.ringer.callbackFor('caller');
        assert.equal(cb.knot, 'ring_call');
        assert.equal(cb.attempts, undefined);
    } finally { w.restore(); }
});
