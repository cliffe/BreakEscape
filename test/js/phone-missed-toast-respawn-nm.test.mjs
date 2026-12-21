// The "Missed call" toast on the load after a KO Respawn, through the real NPCManager and adapter. A saved
// live call that is missed on load toasts only when window.loadIsRespawn is true (a plain reload stays quiet,
// A6), and a slot already saved as missed never toasts. Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One' };
const mapping = { conversationMode: 'phone-chat', targetKnot: 'ring_call', ring: { onMissed: 'callback' } };
const slotWith = (state) => ({ live: { knot: 'ring_call', state, onMissed: 'callback', callLabel: 'Caller' } });

/** A world with the saved slot, a recorder on missedOffline and on the notifications the adapter raises. */
function load(state, respawn) {
    const w = makeWorld({ npcs: [{ ...npc, eventMappings: [mapping], pendingCall: slotWith(state) }] });
    const missed = [];
    const toasts = [];
    const real = w.win.phoneRinger.missedOffline;
    w.win.phoneRinger.missedOffline = (...args) => { missed.push(args); return real.apply(w.win.phoneRinger, args); };
    w.win.showNotification = (text, type, title, ms, opts) => { toasts.push([text, opts]); };
    w.win.loadIsRespawn = respawn;
    return { w, missed, toasts };
}

test('(e) a load after a KO Respawn passes notify true for a saved ringing call, and the toast shows', () => {
    const { w, missed, toasts } = load('ringing', true);
    try {
        w.nm.resumePendingCalls();
        assert.equal(missed.length, 1);
        assert.equal(missed[0][0], 'caller');
        assert.equal(missed[0][2]?.notify, true);
        assert.equal(toasts.length, 1);
        assert.equal(toasts[0][0], 'Missed call from Caller One.');
        assert.equal(toasts[0][1].action.label, 'Call back');
        assert.equal(toasts[0][1].untilClose, true);
        assert.equal(typeof toasts[0][1].staleIf, 'function');
    } finally { w.restore(); }
});

test('(f) a plain reload passes notify false and shows no toast', () => {
    const { w, missed, toasts } = load('ringing', false);
    try {
        w.nm.resumePendingCalls();
        assert.equal(missed.length, 1);
        assert.equal(missed[0][2]?.notify, false);
        assert.equal(toasts.length, 0);
        assert.equal(w.ringer.callbackFor('caller')?.knot, 'ring_call', 'the callback is still left');
    } finally { w.restore(); }
});

test('(g) a slot already saved as missed never calls missedOffline or toasts, even after a Respawn', () => {
    const { w, missed, toasts } = load('missed', true);
    try {
        w.nm.resumePendingCalls();
        assert.equal(missed.length, 0);
        assert.equal(toasts.length, 0);
        assert.equal(w.ringer.callbackFor('caller')?.knot, 'ring_call', 'the saved callback is handed back');
    } finally { w.restore(); }
});

test('(h) a contact registered after the boot pass resolves its missed call quietly, even after a Respawn', () => {
    const { w, missed, toasts } = load('ringing', true);
    try {
        w.nm.resumePendingCalls();
        assert.equal(missed.length, 1, 'the boot pass handled the first contact');
        toasts.length = 0;
        // A room built later registers a second contact whose saved slot holds a live call
        w.nm._savedPhoneState.set('late', { pendingCall: slotWith('ringing') });
        w.nm.registerNPC({ id: 'late', displayName: 'Late Caller', eventMappings: [mapping] });
        const late = missed.filter((m) => m[0] === 'late');
        assert.equal(late.length, 1, 'the late contact went through the late resume path');
        assert.equal(late[0][2]?.notify, false);
        assert.equal(toasts.length, 0, 'no toast minutes after the KO');
        assert.equal(w.nm._respawnNotify, false);
        assert.equal(w.ringer.callbackFor('late')?.knot, 'ring_call', 'the callback is still left');
    } finally { w.restore(); }
});

// Held-ring indicator: the "Missed call" toast and the call-waiting pill never describe the same call. A live
// (non-forced) call goes to missedOffline; only forced entries are restored into the queue, which is all the pill reads.
function loadSlot(slot, respawn) {
    const w = makeWorld({ npcs: [{ ...npc, eventMappings: [mapping], pendingCall: slot }] });
    const toasts = [];
    w.win.showNotification = (text) => { toasts.push(text); };
    w.win.loadIsRespawn = respawn;
    return { w, toasts };
}
const pills = (w) => [...w.win.document.querySelectorAll('#phone-ring-layer .incoming-call-hold')];

// Intended: the toast and the pill show together here. The toast is the missed live call (B); the pill is the
// forced call (A) that is still owed. Two calls, both accurate.
test('(i) a Respawn load with a forced call A and a live call B: the toast is for B, the pill is only for A (both showing together is intended)', () => {
    const { w, toasts } = loadSlot({ forced: [{ knot: 'call_a', state: 'ringing', disableClose: true }],
        live: { knot: 'ring_call', state: 'ringing', onMissed: 'callback' } }, true);
    try {
        w.nm.resumePendingCalls();
        assert.equal(toasts.length, 1);
        assert.equal(toasts[0], 'Missed call from Caller One.');
        assert.equal(w.ringer.callbackFor('caller')?.knot, 'ring_call');
        assert.equal(pills(w).length, 1, 'one pill');
        assert.equal(w.ringer.stateOf('caller'), 'queued', 'for the restored forced call, not for B');
        assert.equal(pills(w)[0].querySelector('.incoming-call-status').textContent, 'Caller One · call waiting');
        assert.equal(pills(w)[0].dataset.npcId, 'caller', 'the pill names the contact (it does not expose the knot)');
    } finally { w.restore(); }
});

test('(j) a slot with only a live call: the toast (Respawn) and no pill', () => {
    const { w, toasts } = loadSlot(slotWith('ringing'), true);
    try {
        w.nm.resumePendingCalls();
        assert.equal(toasts.length, 1);
        assert.equal(pills(w).length, 0);
    } finally { w.restore(); }
});

test('(k) a plain reload with only a forced call: the pill and no toast', () => {
    const { w, toasts } = loadSlot({ forced: [{ knot: 'call_a', state: 'ringing', disableClose: true }] }, false);
    try {
        w.nm.resumePendingCalls();
        assert.equal(toasts.length, 0);
        assert.equal(pills(w).length, 1);
    } finally { w.restore(); }
});
