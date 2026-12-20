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
