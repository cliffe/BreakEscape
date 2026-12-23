// A timed conversation that waits on a one-off event (not game_loaded) and whose event has fired
// must survive a reload: the event never fires again, so before this the conversation was lost.
// exportTimedMessages saves its id and the time left; restoreTimedMessages counts it down again.
// Real npc-manager.js and ringer on the shared harness. Run with: node test/js/timed-conversation-reload.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

console.error = () => {};

const npcs = [
    { id: 'hax', displayName: 'Agent HaX', npcType: 'phone' },
    { id: 'vic', displayName: 'Vic', npcType: 'person' },
];
const EVENT = 'item_picked_up:dossier';
const PERSON = { npcId: 'vic', targetKnot: 'debrief', delay: 60000, waitForEvent: EVENT, skipIfGlobal: 'debrief_done', setGlobalOnStart: 'debrief_done' };
const PHONE = { npcId: 'hax', targetKnot: 'checkin', delay: 30000, waitForEvent: EVENT };
const RING = { npcId: 'hax', targetKnot: 'ring_call', delay: 30000, waitForEvent: EVENT, ring: true };

/** A page load. order 'restore-first' is game.js's order for NPCs registered after the restore. */
function load(convs, saved = null, { globals = {}, order = 'schedule-first', ringer = true } = {}) {
    const w = makeWorld({ npcs });
    if (!ringer) delete w.win.phoneRinger;
    w.ko = false;
    w.win.playerIsKnockedOut = () => w.ko;
    w.win.playerInCombat = () => false;
    w.win.showNotification = () => {};
    Object.assign(w.win.gameState.globalVariables, globals);
    const real = w.fw.startMinigame;
    w.fw.startMinigame = function (...a) { return w.ko ? null : real.apply(this, a); };
    const schedule = () => convs.forEach(c => w.nm.scheduleTimedConversation({ ...c }));
    if (order === 'restore-first') { if (saved) w.nm.restoreTimedMessages(saved); schedule(); }
    else { schedule(); if (saved) w.nm.restoreTimedMessages(saved); }
    w.dispatcher.emit('game_loaded', {});
    return w;
}
/** Let ms of game time pass and run the timed-message tick. */
async function pass(w, ms) {
    w.nm.gameStartTime -= ms;
    w.nm._checkTimedMessages();
    await w.advance(200);
}
/** The save the server keeps, through JSON as on the wire. */
const save = (w) => JSON.parse(JSON.stringify(w.nm.exportTimedMessages()));
const close = async (w) => { w.fw.endMinigame(false); await w.advance(3000); };

for (const order of ['schedule-first', 'restore-first']) {
    test(`event fired, reload before it is due: arrives once at the time left (${order})`, async () => {
        let w = load([PERSON]);
        let n;
        try {
            w.dispatcher.emit(EVENT, {});
            await pass(w, 20000);
            assert.equal(w.calls.started.length, 0);
            const s = save(w);
            assert.equal(s.conversations.length, 1);
            assert.match(s.conversations[0].id, /^convw:vic:debrief:0$/);
            assert.ok(Math.abs(s.conversations[0].remainingMs - 40000) < 1000);
            w.restore();
            n = load([PERSON], s, { order });
            await pass(n, 30000);
            assert.equal(n.calls.started.length, 0, 'not before its time');
            n.dispatcher.emit(EVENT, {});   // the event again does not restart the countdown
            await pass(n, 11000);
            assert.equal(n.calls.started.length, 1, 'arrives at the time it had left');
            assert.equal(n.nm.getNPC('vic').currentKnot, 'debrief');
            await close(n);
            await pass(n, 120000);
            assert.equal(n.calls.started.length, 1, 'once');
            const s2 = save(n);
            assert.ok(s2.delivered.includes('convw:vic:debrief:0'));
            assert.equal(s2.conversations, undefined);
            n.restore();
            n = load([PERSON], s2, { order, globals: { debrief_done: false } });
            n.dispatcher.emit(EVENT, {});
            await pass(n, 120000);
            assert.equal(n.calls.started.length, 0, 'never again after a second reload, even with its guard unset');
        } finally { w.restore(); n?.restore(); }
    });
}

test('restored before its NPC registers: waits for the NPC rather than being lost', async () => {
    const w = load([PHONE]);
    let n;
    try {
        w.dispatcher.emit(EVENT, {});
        await pass(w, 10000);
        const s = save(w);
        w.restore();
        n = load([PHONE], s);
        const hax = n.nm.npcs.get('hax');
        n.nm.npcs.delete('hax');
        await pass(n, 30000);
        assert.equal(n.calls.started.length, 0);
        assert.equal(n.nm.timedConversations[0].delivered, false, 'kept for the next tick');
        n.nm.npcs.set('hax', hax);
        await pass(n, 1000);
        assert.equal(n.calls.started.length, 1);
        assert.equal(n.calls.started[0].type, 'phone-chat');
    } finally { w.restore(); n?.restore(); }
});

test('its skipIfGlobal set before it is due: dropped, and not saved as pending again', async () => {
    const w = load([PERSON]);
    let n;
    try {
        w.dispatcher.emit(EVENT, {});
        await pass(w, 20000);
        const s = save(w);
        w.restore();
        n = load([PERSON], s, { globals: { debrief_done: true } });
        await pass(n, 60000);
        assert.equal(n.calls.started.length, 0);
        const s2 = save(n);
        assert.ok(s2.delivered.includes('convw:vic:debrief:0'));
        assert.equal(s2.conversations, undefined);
    } finally { w.restore(); n?.restore(); }
});

test('due during a knock-out: saved as due, arrives once after Respawn', async () => {
    const w = load([PERSON]);
    let n;
    try {
        w.dispatcher.emit(EVENT, {});
        w.ko = true;
        await pass(w, 61000);
        assert.equal(w.calls.started.length, 0, 'held by the KO');
        const s = save(w);
        assert.deepEqual(s.conversations, [{ id: 'convw:vic:debrief:0', remainingMs: 0 }]);
        w.restore();
        n = load([PERSON], s);
        await pass(n, 1000);
        assert.equal(n.calls.started.length, 1);
        await close(n);
        await pass(n, 60000);
        assert.equal(n.calls.started.length, 1);
    } finally { w.restore(); n?.restore(); }
});

test('a ring conversation waiting on its event survives too (id format unchanged)', async () => {
    const w = load([RING]);
    let n;
    try {
        w.dispatcher.emit(EVENT, {});
        await pass(w, 10000);
        const s = save(w);
        assert.deepEqual(s.conversations.map(c => c.id), ['conv:hax:ring_call:0']);
        w.restore();
        n = load([RING], s);
        await pass(n, 21000);
        assert.equal(n.nm.timedConversations[0].offered, true, 'rang after the reload');
        assert.ok(save(n).delivered.includes('conv:hax:ring_call:0'));
    } finally { w.restore(); n?.restore(); }
});

test('game_loaded and time-only conversations get no id and are not saved (guard)', async () => {
    const w = load([
        { npcId: 'vic', targetKnot: 'brief', delay: 5000, waitForEvent: 'game_loaded' },
        { npcId: 'vic', targetKnot: 'later', delay: 90000 },
    ]);
    try {
        await pass(w, 1000);
        assert.deepEqual(w.nm.timedConversations.map(c => c.id), [undefined, undefined]);
        assert.equal(save(w).conversations, undefined);
    } finally { w.restore(); }
});

test('a hostile save cannot schedule a conversation the scenario does not have', async () => {
    const w = load([PERSON], { pending: [], delivered: [], conversations: [
        { id: 'convw:vic:other_knot:0', remainingMs: 0 }, { id: 42, remainingMs: 0 }, null, 'x',
        { id: 'convw:vic:debrief:0', remainingMs: 'soon' },
    ] });
    try {
        await pass(w, 1000);
        assert.equal(w.calls.started.length, 1, 'only the scenario one, with a junk time read as due');
        assert.equal(w.nm.getNPC('vic').currentKnot, 'debrief');
        assert.equal(w.nm.timedConversations.length, 1);
    } finally { w.restore(); }
});

test('R1 A3: a conversation dropped after three failed starts is delivered, not replayed by a reload', async () => {
    const w = load([PERSON]);
    try {
        let tries = 0;
        w.fw.startMinigame = () => { tries++; return null; };   // refused, not knocked out
        w.dispatcher.emit(EVENT, {});
        await pass(w, 61000);
        for (let i = 0; i < 6; i++) await w.advance(3000);
        assert.ok(tries >= 3, `tried ${tries} times`);
        const s = save(w);
        assert.ok(s.delivered.includes('convw:vic:debrief:0'), JSON.stringify(s));
        assert.equal(s.conversations, undefined);
    } finally { w.restore(); }
});
