// Two calls from one contact due at once (m10: HaX's gallery call and her cut call). A call from a
// onceOnly mapping is never replaced by a later call from the contact (ringer row 4): the later one
// queues and rings after it. A repeatable call is still replaced, as before. The real npc-manager +
// phone-ringer-dom adapter on the shared harness.
// Copy list (shared with phone-ring-harness.mjs): npc-manager.js (npc-los.js, phone-chat-speaker.js),
// phone-ringer-dom.js (phone-ringer.js, phone-ring-config.js).
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';
import { RING_TIMEOUT_MS } from '../../public/break_escape/js/minigames/phone-chat/phone-ringer.js';

const hax = { id: 'agent_0x99', displayName: 'Agent HaX', avatar: 'assets/x.png' };
const call = (knot, extra = {}) => ({
    handlerIndex: 0, knot, targetKnot: knot, conversationMode: 'phone-chat',
    ring: { onMissed: 'callback' }, cooldown: 0, ...extra,
});

test('a onceOnly call ringing is not replaced by a second call from the contact; the second rings after it', async () => {
    const w = makeWorld({ npcs: [hax] });
    try {
        w.nm._handleEventMapping('agent_0x99', 'global_variable_changed:gallery_open', call('gallery_open_call', { onceOnly: true }), {});
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('cut_call'), {});
        await w.advance(1000);
        assert.equal(w.ringer.current()?.knot, 'gallery_open_call', 'the onceOnly call keeps ringing');
        assert.equal(w.ringer.queueLength(), 1, 'the second call waits');
        await w.advance(RING_TIMEOUT_MS + 1000);
        assert.equal(w.ringer.current()?.knot, 'cut_call', 'the second call rings once the first has rung out');
    } finally { w.restore(); }
});

test('a onceOnly call arriving second replaces a repeatable call, as row 4 always did', async () => {
    const w = makeWorld({ npcs: [hax] });
    try {
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('cut_call'), {});
        w.nm._handleEventMapping('agent_0x99', 'global_variable_changed:gallery_open', call('gallery_open_call', { onceOnly: true }), {});
        await w.advance(1000);
        assert.equal(w.ringer.current()?.knot, 'gallery_open_call');
        assert.equal(w.ringer.queueLength(), 0);
    } finally { w.restore(); }
});

test('two repeatable calls: the later still replaces the earlier', async () => {
    const w = makeWorld({ npcs: [hax] });
    try {
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('cut_call'), {});
        w.nm._handleEventMapping('agent_0x99', 'room_entered:server_hall', call('hall_call'), {});
        await w.advance(1000);
        assert.equal(w.ringer.current()?.knot, 'hall_call');
        assert.equal(w.ringer.queueLength(), 0);
    } finally { w.restore(); }
});

const saveOf = (w) => JSON.parse(JSON.stringify(w.nm.exportPhoneState()));

test('a missed onceOnly call keeps its callback while the second call rings, and the save holds both', async () => {
    const w = makeWorld({ npcs: [hax] });
    try {
        w.nm._handleEventMapping('agent_0x99', 'global_variable_changed:gallery_open', call('gallery_open_call', { onceOnly: true }), {});
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('cut_call', { onceOnly: true, handlerIndex: 1 }), {});
        await w.advance(1000);
        const slot = saveOf(w).agent_0x99.pendingCall;
        assert.equal(slot.live.knot, 'gallery_open_call');
        assert.deepEqual(slot.queuedOnce.map((r) => r.knot), ['cut_call']);
        await w.advance(RING_TIMEOUT_MS + 1000);
        assert.equal(w.ringer.current()?.knot, 'cut_call');
        assert.equal(w.ringer.callbackFor('agent_0x99')?.knot, 'gallery_open_call', 'the first call can still be called back');
        assert.equal(saveOf(w).agent_0x99.pendingCall.callback.knot, 'gallery_open_call');
    } finally { w.restore(); }
});

test('a reload with a onceOnly call ringing and a second queued: the first is a callback, the second rings again', async () => {
    const w = makeWorld({ npcs: [hax] });
    let w2;
    try {
        w.nm._handleEventMapping('agent_0x99', 'global_variable_changed:gallery_open', call('gallery_open_call', { onceOnly: true }), {});
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('cut_call', { onceOnly: true, handlerIndex: 1 }), {});
        await w.advance(1000);
        const saved = saveOf(w);
        w2 = makeWorld({ npcs: [hax] });
        w2.nm.restorePhoneState(saved);
        w2.dispatcher.emit('game_loaded', {});
        await w2.advance(100);
        assert.equal(w2.ringer.callbackFor('agent_0x99')?.knot, 'gallery_open_call');
        assert.equal(w2.ringer.stateOf('agent_0x99'), 'queued', 'the second call waits out the load delay');
        await w2.advance(4000);
        assert.equal(w2.ringer.current()?.knot, 'cut_call', 'and then rings');
        assert.equal(w2.ringer.callbackFor('agent_0x99')?.knot, 'gallery_open_call');
    } finally { w.restore(); w2?.restore(); }
});

test('N1: a second reload while the second once call is still queued keeps the first callback and rings the second', async () => {
    const w = makeWorld({ npcs: [hax] });
    let w2; let w3;
    try {
        w.nm._handleEventMapping('agent_0x99', 'global_variable_changed:gallery_open', call('gallery_open_call', { onceOnly: true }), {});
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('cut_call', { onceOnly: true, handlerIndex: 1 }), {});
        await w.advance(1000);
        w2 = makeWorld({ npcs: [hax] });
        w2.nm.restorePhoneState(saveOf(w));
        w2.dispatcher.emit('game_loaded', {});
        await w2.advance(100);
        assert.equal(w2.ringer.stateOf('agent_0x99'), 'queued');
        const second = saveOf(w2).agent_0x99.pendingCall;
        assert.equal(second.live.knot, 'cut_call');
        w3 = makeWorld({ npcs: [hax] });
        w3.nm.restorePhoneState(saveOf(w2));
        w3.dispatcher.emit('game_loaded', {});
        await w3.advance(100);
        assert.equal(w3.ringer.callbackFor('agent_0x99')?.knot, 'gallery_open_call', 'the first callback survives');
        assert.equal(w3.ringer.stateOf('agent_0x99'), 'queued', 'the second call is queued again, not a missed row');
        await w3.advance(4000);
        assert.equal(w3.ringer.current()?.knot, 'cut_call');
        assert.equal(w3.ringer.callbackFor('agent_0x99')?.knot, 'gallery_open_call');
    } finally { w.restore(); w2?.restore(); w3?.restore(); }
});

test('N3: a maxTriggers above 1 stays repeatable: a later call replaces it', async () => {
    const w = makeWorld({ npcs: [hax] });
    try {
        w.nm._handleEventMapping('agent_0x99', 'global_variable_changed:gallery_open', call('gallery_open_call', { maxTriggers: 3 }), {});
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('cut_call'), {});
        await w.advance(1000);
        assert.equal(w.ringer.current()?.knot, 'cut_call');
        assert.equal(w.ringer.queueLength(), 0);
    } finally { w.restore(); }
});

test('a timedConversation ring call is not replaced by a mapping ring call for the contact', async () => {
    const w = makeWorld({ npcs: [hax] });
    try {
        w.nm.scheduleTimedConversation({ npcId: 'agent_0x99', targetKnot: 'opening_call', delay: 0, ring: true, opening: true });
        const conv = w.nm.timedConversations[0];
        conv.delivered = true;
        w.nm._deliverTimedConversation(conv);
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('cut_call'), {});
        await w.advance(1000);
        assert.equal(w.ringer.current()?.knot, 'opening_call');
        assert.equal(w.ringer.queueLength(), 1);
    } finally { w.restore(); }
});

test('a maxTriggers ring mapping counts as once: a later call from the contact queues behind it', async () => {
    const w = makeWorld({ npcs: [hax] });
    try {
        w.nm._handleEventMapping('agent_0x99', 'global_variable_changed:gallery_open', call('gallery_open_call', { maxTriggers: 1 }), {});
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('cut_call'), {});
        await w.advance(1000);
        assert.equal(w.ringer.current()?.knot, 'gallery_open_call');
        assert.equal(w.ringer.queueLength(), 1);
    } finally { w.restore(); }
});

test('R3: a once call ringing and a repeatable queued behind it: a reload makes the once call a callback and rings the repeatable', async () => {
    const w = makeWorld({ npcs: [hax] });
    let w2; let w3;
    try {
        w.nm._handleEventMapping('agent_0x99', 'global_variable_changed:gallery_open', call('gallery_open_call', { onceOnly: true }), {});
        w.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('later_call', { handlerIndex: 1 }), {});
        await w.advance(1000);
        assert.equal(w.ringer.current()?.knot, 'gallery_open_call');
        const slot = saveOf(w).agent_0x99.pendingCall;
        assert.deepEqual(slot.queuedOnce.map((r) => r.knot), ['later_call'], 'the repeatable is saved too');
        assert.notEqual(slot.queuedOnce[0].once, true, 'and keeps its repeatable flag');
        w2 = makeWorld({ npcs: [hax] });
        w2.nm.restorePhoneState(saveOf(w));
        w2.dispatcher.emit('game_loaded', {});
        await w2.advance(100);
        assert.equal(w2.ringer.callbackFor('agent_0x99')?.knot, 'gallery_open_call', 'the once call is a missed callback');
        assert.equal(w2.ringer.stateOf('agent_0x99'), 'queued', 'the repeatable is queued again');
        // its trigger firing again is deduped by knot (row 3), not rung twice
        w2.nm._handleEventMapping('agent_0x99', 'room_entered:power_room', call('later_call', { handlerIndex: 1 }), {});
        assert.equal(w2.ringer.queueLength(), 1);
        // a second reload before it rings still keeps it
        w3 = makeWorld({ npcs: [hax] });
        w3.nm.restorePhoneState(saveOf(w2));
        w3.dispatcher.emit('game_loaded', {});
        await w3.advance(100);
        assert.equal(w3.ringer.stateOf('agent_0x99'), 'queued');
        await w3.advance(4000);
        assert.equal(w3.ringer.current()?.knot, 'later_call', 'the repeatable rings');
        assert.equal(w3.ringer.callbackFor('agent_0x99')?.knot, 'gallery_open_call');
    } finally { w.restore(); w2?.restore(); w3?.restore(); }
});
