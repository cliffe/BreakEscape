// MS2 A: a story call hung up early whose way back is a visible authored `call` entry on the same knot
// (test_hangup_callback "twin") keeps its call id for that entry's dial, through the real NPCManager and
// DOM adapter: the dial is a replay (ringerCall.replay, attempts), its finished row folds the cut row, and
// a reload brings the ids back without counting them as a missed call. Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, endCall } from './phone-ring-harness.mjs';

const twin = { id: 'twin', displayName: 'Twin', call: [{ knot: 'twin_call' }],
    eventMappings: [{ eventPattern: 'hit_twin', conversationMode: 'phone-chat', targetKnot: 'twin_call', ring: true }] };

async function hungUpRing(w) {
    w.ringer.offer({ npcId: 'twin', knot: 'twin_call', ring: true });
    await w.advance(100);
    w.ringer.answer('twin');
    await w.advance(700);
    assert.equal(w.ringer.stateOf('twin'), 'connected');
    endCall(w, { _endedByCall: true, _hungUpEarly: true });
    await w.advance(50);
}
const callRows = (w) => (w.nm.conversationHistory.get('twin') || []).filter((r) => r.type === 'call');

test('A: hang up the ring, dial the authored Call: a replay with the cut id; heard to its end, one row', async () => {
    const w = makeWorld({ npcs: [twin] });
    try {
        await hungUpRing(w);
        assert.equal(w.ringer.callbackFor('twin'), null, 'the authored Call is the way back');
        const cutId = callRows(w)[0].callAttempt;
        assert.ok(cutId, 'the cut row carries its id');
        assert.deepEqual(w.nm.getNPC('twin').pendingCall.cutAttempts, [{ knot: 'twin_call', attempts: [cutId] }]);
        assert.equal(w.ringer.dial('twin', { knot: 'twin_call' }), 'dialling');
        const rc = w.calls.started.at(-1).params.ringerCall;
        assert.equal(rc.replay, true, 'the phone treats it as a replay (supersedes the cut lines)');
        assert.deepEqual(rc.attempts, [cutId]);
        w.ringer.outgoingConnected('twin', rc.id);
        endCall(w, { _endedByCall: true });
        await w.advance(50);
        const rows = callRows(w);
        assert.equal(rows.length, 1, 'the cut row is folded into the finished one');
        assert.equal(rows[0].callEvent, 'outgoing');
        assert.equal(w.nm.getNPC('twin').pendingCall, null, 'nothing owed any more');
        // dialled again after it was heard: a plain call, not a replay
        assert.equal(w.ringer.dial('twin', { knot: 'twin_call' }), 'dialling');
        assert.equal(w.calls.started.at(-1).params.ringerCall.replay, false);
        assert.deepEqual(w.calls.started.at(-1).params.ringerCall.attempts, []);
    } finally { w.restore(); }
});

test('A: a reload with only cut attempts saved is no missed call, and the ids survive for the dial', async () => {
    const first = makeWorld({ npcs: [twin] });
    let saved;
    try {
        await hungUpRing(first);
        saved = JSON.parse(JSON.stringify(first.nm.getNPC('twin').pendingCall));
    } finally { first.restore(); }
    const w = makeWorld({ npcs: [{ ...twin, pendingCall: saved }] });
    const toasts = [];
    w.win.showNotification = (text) => { toasts.push(text); };
    w.win.loadIsRespawn = false;
    try {
        w.nm.resumePendingCalls();
        assert.deepEqual(toasts, [], 'no Missed call toast');
        assert.equal(callRows(w).length, 0, 'no missed row');
        assert.equal(w.ringer.callbackFor('twin'), null);
        assert.deepEqual(w.ringer.cutAttemptsFor('twin', 'twin_call'), saved.cutAttempts[0].attempts);
        assert.deepEqual(w.nm.getNPC('twin').pendingCall.cutAttempts, saved.cutAttempts, 'saved again by the resume');
        assert.equal(w.ringer.dial('twin', { knot: 'twin_call' }), 'dialling');
        assert.deepEqual(w.calls.started.at(-1).params.ringerCall.attempts, saved.cutAttempts[0].attempts);
    } finally { w.restore(); }
});
