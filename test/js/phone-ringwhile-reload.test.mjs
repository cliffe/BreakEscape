// ring.ringWhile across a reload: a non-forced ringWhile ring that was ringing or queued is saved as queued with
// its ringCondition, so a reload rings it again (and drops it quietly once the condition fails) instead of
// writing a "Missed call" row. Rings without ringWhile keep the row 27 handling (missed on load). The real
// npc-manager + phone-ringer-dom adapter on the shared harness. Run with plain node.
// Copy list (shared with phone-ring-harness.mjs): npc-manager.js (npc-los.js, phone-chat-speaker.js),
// phone-ringer-dom.js (phone-ringer.js, phone-ring-config.js).
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const npc = { id: 'recruiter', displayName: 'The Recruiter' };
const other = { id: 'other', displayName: 'Other Caller' };
const WHILE = '!globalVars.mission_complete';
const cfg = (extra = {}) => ({
    handlerIndex: 0, knot: 'first_call', targetKnot: 'first_call', conversationMode: 'phone-chat',
    ring: { onMissed: 'callback', untilAnswered: true, ringWhile: WHILE }, once: true, cooldown: 0, ...extra,
});
const rows = (w) => w.nm.getConversationHistory('recruiter').filter((m) => m.type === 'call');
const missedEmits = (w) => w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed');

/** World A: offer the ring, run `during`, and return a deep copy of the contact's saved slot. */
async function saveSlot(config, { npcs = [npc], during } = {}) {
    const w = makeWorld({ npcs });
    try {
        w.win.gameState.globalVariables.mission_complete = false;
        if (during) await during(w);
        w.nm._handleEventMapping('recruiter', 'global_variable_changed:final_choice', config, {});
        await w.advance(1000);
        return JSON.parse(JSON.stringify(w.nm.getNPC('recruiter').pendingCall));
    } finally { w.restore(); }
}

/** World B: load with the slot, with the toast and missed-offline hooks recorded. */
function loadWith(slot, { complete = false } = {}) {
    const w = makeWorld({ npcs: [{ ...npc, pendingCall: slot }] });
    w.win.gameState.globalVariables.mission_complete = complete;
    w.toasts = [];
    w.win.showNotification = (text) => { w.toasts.push(text); };
    w.win.loadIsRespawn = false;
    return w;
}

test('1: a ringing once ringWhile ring comes back after a reload, then drops quietly when the condition flips', async () => {
    const slot = await saveSlot(cfg());
    const w = loadWith(slot);
    try {
        w.nm.resumePendingCalls();
        await w.advance(100);
        assert.deepEqual(rows(w), [], 'no Missed call row at the resume');
        assert.equal(missedEmits(w).length, 0, 'no phone_call_missed');
        assert.equal(w.toasts.length, 0, 'no toast');
        await w.advance(3500);
        assert.equal(w.ringer.stateOf('recruiter'), 'ringing', 'the ring is back after the load delay');
        w.win.gameState.globalVariables.mission_complete = true;
        await w.advance(1000);
        assert.equal(w.ringer.stateOf('recruiter'), null, 'dropped');
        assert.deepEqual(rows(w), [], 'still no row');
        assert.equal(w.ringer.callbackFor('recruiter'), null, 'no callback left');
        assert.equal(w.toasts.length, 0);
    } finally { w.restore(); }
});

test('2: the condition already false at the load: no row, and it never rings', async () => {
    const slot = await saveSlot(cfg());
    const w = loadWith(slot, { complete: true });
    try {
        w.nm.resumePendingCalls();
        await w.advance(5000);
        assert.deepEqual(rows(w), []);
        assert.equal(missedEmits(w).length, 0);
        assert.equal(w.toasts.length, 0);
        assert.equal(w.ringer.stateOf('recruiter'), null, 'never rings');
        assert.equal(w.ringer.callbackFor('recruiter'), null);
    } finally { w.restore(); }
});

test('3: a repeatable ringWhile ring stays repeatable after a reload and drops quietly on the flip', async () => {
    const slot = await saveSlot(cfg({ once: false }));
    assert.equal(slot.live.fresh, true, 'saved to re-queue on load');
    assert.notEqual(slot.live.once, true);
    const w = loadWith(slot);
    try {
        w.nm.resumePendingCalls();
        await w.advance(100);
        assert.deepEqual(rows(w), [], 'no row at the resume');
        await w.advance(3500);
        assert.equal(w.ringer.stateOf('recruiter'), 'ringing');
        w.win.gameState.globalVariables.mission_complete = true;
        await w.advance(1000);
        assert.equal(w.ringer.stateOf('recruiter'), null);
        assert.deepEqual(rows(w), []);
    } finally { w.restore(); }
});

test('4: a once ringWhile ring queued behind another contact\'s call is dropped when it flips after a reload', async () => {
    const slot = await saveSlot(cfg(), {
        npcs: [npc, other],
        during: async (w) => {
            w.nm._handleEventMapping('other', 'x:y', {
                handlerIndex: 0, knot: 'o_call', targetKnot: 'o_call', conversationMode: 'phone-chat',
                ring: { onMissed: 'callback' }, once: true, cooldown: 0,
            }, {});
            await w.advance(1000);
            assert.equal(w.ringer.stateOf('other'), 'ringing', 'the other call holds the line');
        },
    });
    assert.equal(slot.live.state, 'queued');
    assert.equal(slot.live.ringCondition, WHILE, 'the condition is saved');
    const w = loadWith(slot);
    try {
        w.nm.resumePendingCalls();
        await w.advance(100);
        assert.equal(w.ringer.stateOf('recruiter'), 'queued');
        w.win.gameState.globalVariables.mission_complete = true;
        await w.advance(4000);
        assert.equal(w.ringer.stateOf('recruiter'), null, 'dropped, not rung');
        assert.deepEqual(rows(w), []);
    } finally { w.restore(); }
});

test('5: control, a real miss after a reload still writes one Missed call row and a callback', async () => {
    const slot = await saveSlot(cfg());
    const w = loadWith(slot);
    try {
        w.nm.resumePendingCalls();
        await w.advance(3500);
        assert.equal(w.ringer.stateOf('recruiter'), 'ringing');
        w.click('.incoming-call-decline');
        await w.advance(200);
        const r = rows(w);
        assert.equal(r.length, 1);
        assert.match(r[0].text, /Missed call/);
        assert.equal(w.ringer.callbackFor('recruiter')?.knot, 'first_call');
    } finally { w.restore(); }
});

test('6: control, a ring without ringWhile cut by a reload is still a missed row and a toast (row 27)', () => {
    const slot = { live: { knot: 'first_call', state: 'ringing', onMissed: 'callback', callLabel: 'Recruiter' } };
    const w = loadWith(slot);
    try {
        w.nm.resumePendingCalls();
        assert.equal(rows(w).length, 1);
        assert.match(rows(w)[0].text, /Missed call/);
        assert.equal(w.toasts.length, 1);
    } finally { w.restore(); }
});

test('7: slot shape, a ringing ringWhile offer saves as queued with its condition; a plain ring saves as ringing', async () => {
    const slot = await saveSlot(cfg());
    assert.equal(slot.live.state, 'queued');
    assert.equal(slot.live.ringCondition, WHILE);
    assert.equal(slot.live.once, true);
    const plain = await saveSlot(cfg({ ring: { onMissed: 'callback' } }));
    assert.equal(plain.live.state, 'ringing');
    assert.equal(plain.live.ringCondition, undefined);
});

// ---- the mapping's own setGlobal latch comes back on a quiet drop after a reload --------------------------
const latched = () => cfg({ setGlobal: { ring_latch: true } });
async function saveLatched() {
    return saveSlot(latched(), { during: (w) => { w.win.gameState.globalVariables.ring_latch = false; } });
}

test('8: a ringWhile ring with setGlobal, reloaded, then flipped: the latch goes back to its previous value', async () => {
    const slot = await saveLatched();
    assert.deepEqual(slot.live.ringSetGlobalRestore, { ring_latch: { wrote: true, prev: false } }, 'saved as plain data');
    const w = loadWith(slot);
    try {
        // The reload keeps the global the ring wrote
        w.win.gameState.globalVariables.ring_latch = true;
        w.nm.resumePendingCalls();
        await w.advance(3500);
        assert.equal(w.ringer.stateOf('recruiter'), 'ringing');
        w.win.gameState.globalVariables.mission_complete = true;
        await w.advance(1000);
        assert.equal(w.ringer.stateOf('recruiter'), null);
        assert.equal(w.win.gameState.globalVariables.ring_latch, false, 'restored');
        assert.deepEqual(rows(w), []);
    } finally { w.restore(); }
});

test('9: control, a global changed by something else after the ring is not reverted by the drop', async () => {
    const slot = await saveLatched();
    const w = loadWith(slot);
    try {
        w.win.gameState.globalVariables.ring_latch = 'changed_by_story';
        w.nm.resumePendingCalls();
        await w.advance(3500);
        w.win.gameState.globalVariables.mission_complete = true;
        await w.advance(1000);
        assert.equal(w.ringer.stateOf('recruiter'), null);
        assert.equal(w.win.gameState.globalVariables.ring_latch, 'changed_by_story', 'a later write stands');
    } finally { w.restore(); }
});

test('10: the condition already false at the load also restores the latch', async () => {
    const slot = await saveLatched();
    const w = loadWith(slot, { complete: true });
    try {
        w.win.gameState.globalVariables.ring_latch = true;
        w.nm.resumePendingCalls();
        await w.advance(5000);
        assert.equal(w.ringer.stateOf('recruiter'), null);
        assert.equal(w.win.gameState.globalVariables.ring_latch, false);
    } finally { w.restore(); }
});
