// Item 7 follow-up: the save never carried `ring.callbackWhen` (its format is unchanged), so a callback
// restored after a reload lost its stale-clear condition and a stale "Call back" could never clear.
// npc-manager now recovers callbackWhen from the live ring config by knot on restore.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const ringMappingArray = [{
    conversationMode: 'phone-chat',
    targetKnot: 'ring_knot',
    ring: { onMissed: 'callback', callbackWhen: 'globalVars.esd_authorized !== true' },
}];
const savedCallbackSlot = { live: { knot: 'ring_knot', state: 'missed', onMissed: 'callback', callLabel: 'Ops desk' } };

test('item 7 follow-up: a restored callback recovers callbackWhen from the ring mapping (array form)', () => {
    const w = makeWorld({ npcs: [{ id: 'hax', displayName: 'HaX', eventMappings: ringMappingArray, pendingCall: structuredClone(savedCallbackSlot) }] });
    try {
        w.nm.resumePendingCalls();
        const cb = w.ringer.callbackFor('hax');
        assert.ok(cb, 'the callback is held again');
        assert.equal(cb.callbackWhen, 'globalVars.esd_authorized !== true', 'callbackWhen is recovered from the config');
    } finally { w.restore(); }
});

test('item 7 follow-up: the recovered condition is honoured (object-form eventMappings), and a stale one clears', () => {
    const mappingObj = { 'room_entered:area': { conversationMode: 'phone-chat', targetKnot: 'ring_knot', ring: { onMissed: 'callback', callbackWhen: 'globalVars.esd_authorized !== true' } } };
    const w = makeWorld({ npcs: [{ id: 'hax', displayName: 'HaX', eventMappings: mappingObj, pendingCall: structuredClone(savedCallbackSlot) }] });
    try {
        w.nm.resumePendingCalls();
        const cb = w.ringer.callbackFor('hax');
        assert.equal(cb.callbackWhen, 'globalVars.esd_authorized !== true', 'recovered from the object form too');
        // The condition is usable by the same evaluator the adapter uses to clear a stale callback.
        w.win.gameState.globalVariables.esd_authorized = true;   // the state the ring is now out of date for
        assert.equal(w.nm.callConditionHolds(cb.callbackWhen), false, 'the recovered condition now fails, so the callback is stale');
    } finally { w.restore(); }
});

test('item 7 follow-up: no ring config for the knot leaves callbackWhen unset (save behaviour unchanged)', () => {
    const w = makeWorld({ npcs: [{ id: 'hax', displayName: 'HaX', eventMappings: [], pendingCall: structuredClone(savedCallbackSlot) }] });
    try {
        w.nm.resumePendingCalls();
        const cb = w.ringer.callbackFor('hax');
        assert.ok(cb, 'the callback is still restored');
        assert.equal(cb.callbackWhen, undefined, 'no condition recovered when the config has none');
    } finally { w.restore(); }
});

test('a ring that was still ringing at the reload leaves its callback with callbackWhen recovered', () => {
    const ringing = { live: { knot: 'ring_knot', state: 'ringing', onMissed: 'callback', callLabel: 'Ops desk' } };
    const w = makeWorld({ npcs: [{ id: 'hax', displayName: 'HaX', eventMappings: structuredClone(ringMappingArray), pendingCall: structuredClone(ringing) }] });
    try {
        w.nm.resumePendingCalls();
        const cb = w.ringer.callbackFor('hax');
        assert.ok(cb, 'the unanswered ring became a callback');
        assert.equal(cb.callbackWhen, 'globalVars.esd_authorized !== true', 'the porch-only style condition survives the reload');
    } finally { w.restore(); }
});

test('a call that was connected at the reload leaves its callback with callbackWhen recovered', () => {
    const connected = { live: { knot: 'ring_knot', state: 'connected', answered: true, onMissed: 'callback', callLabel: 'Ops desk' } };
    const w = makeWorld({ npcs: [{ id: 'hax', displayName: 'HaX', eventMappings: structuredClone(ringMappingArray), pendingCall: structuredClone(connected) }] });
    try {
        w.nm.resumePendingCalls();
        const cb = w.ringer.callbackFor('hax');
        assert.ok(cb, 'the cut-off call became a callback');
        assert.equal(cb.callbackWhen, 'globalVars.esd_authorized !== true', 'callbackWhen is recovered for a connected call too');
    } finally { w.restore(); }
});

test('R4 m1: saved callbacks [A, B] and a live call X that was ringing reload as [A, B, X]', () => {
    const slot = {
        forced: [],
        live: { knot: 'x_ring', state: 'ringing', onMissed: 'callback', once: true },
        callback: { knot: 'a_ring', state: 'missed', onMissed: 'callback', once: true },
        callbackMore: [{ knot: 'b_ring', once: true }],
    };
    const w = makeWorld({ npcs: [{ id: 'hax', displayName: 'HaX', eventMappings: [], pendingCall: structuredClone(slot) }] });
    try {
        w.nm.resumePendingCalls();
        assert.equal(w.ringer.callbackFor('hax').knot, 'a_ring', 'A stays the head');
        const saved = w.nm.npcs?.get?.('hax')?.pendingCall || w.win.__savedSlots?.hax;
        const out = saved || null;
        if (out) {
            const order = [out.callback || out.live, ...(out.callbackMore || [])].map((e) => e.knot);
            assert.deepEqual(order, ['a_ring', 'b_ring', 'x_ring']);
        } else {
            assert.fail('no saved slot to read the order from');
        }
    } finally { w.restore(); }
});
