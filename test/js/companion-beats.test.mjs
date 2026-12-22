// Play companion slice 3: story beats. Only the server's list of beats is sent, ids only, no event
// data; old ring entries and anything from a time with no guide are never sent; minigame and
// conversation starts come from comparing currentMinigame between ticks; nothing here throws into
// the game.
// Run with: node test/js/companion-beats.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { beatFromEntry, beatsFrom, createBeatWatcher, BEATS_PER_MINUTE } from '../../public/break_escape/js/companion/beats.js';

const ev = (seq, event, data) => ({ seq, kind: 'event', event, data });

test('only the listed beats are sent, with ids only', () => {
    assert.deepEqual(beatFromEntry(ev(1, 'room_entered', { roomId: 'lobby', previousRoom: 'hall', firstVisit: true })), { event: 'room_entered', room: 'lobby' });
    assert.equal(beatFromEntry(ev(1, 'room_entered', { roomId: 'lobby', firstVisit: false })), null, 'a second visit is not a beat');
    assert.deepEqual(beatFromEntry(ev(2, 'objective_aim_completed', { aimId: 'find_usb', title: 'Find the USB' }), 'lobby'), { event: 'aim_complete', aim: 'find_usb', room: 'lobby' });
    assert.deepEqual(beatFromEntry(ev(3, 'objective_task_completed', { taskId: 't1', aimId: 'a1', value: '4921' })), { event: 'task_complete', task: 't1', aim: 'a1' });
    assert.equal(beatFromEntry(ev(3, 'objective_task_completed', { taskId: 't1', aimId: 'a1', _reconcile: true })), null, 'load-time reconcile is skipped');
    assert.deepEqual(beatFromEntry(ev(4, 'mission_concluded', { aimId: 'end' })), { event: 'mission_end', aim: 'end' });
    for (const name of ['global_variable_changed', 'item_picked_up', 'door_unlocked', 'minigame_completed', 'conversation_ended', 'player_moved']) {
        assert.equal(beatFromEntry(ev(5, name, { roomId: 'x', npcId: 'y', id: 'z' })), null, name);
    }
    assert.equal(beatFromEntry({ seq: 6, kind: 'action', event: 'room_entered', data: { roomId: 'x', firstVisit: true } }), null, 'actions are not events');
});

test('odd ids are dropped: a required one drops the beat, an optional one only itself', () => {
    for (const bad of ['../x', '<script>', 'a'.repeat(65), 'two words', 'line\u2028sep', 42, null, '', '-lead']) {
        assert.equal(beatFromEntry(ev(1, 'room_entered', { roomId: bad, firstVisit: true })), null, String(bad));
    }
    assert.deepEqual(beatFromEntry(ev(1, 'objective_task_completed', { taskId: 't1', aimId: '<b>' }), '../x'), { event: 'task_complete', task: 't1' });
    assert.ok(beatFromEntry(ev(1, 'room_entered', { roomId: 'a'.repeat(64), firstVisit: true })), '64 chars is fine');
});

test('beatsFrom keeps seq order and moves the mark past skipped entries', () => {
    const entries = [ev(7, 'mission_concluded', {}), ev(5, 'room_entered', { roomId: 'a', firstVisit: true }), ev(6, 'item_picked_up', {}), ev(3, 'room_entered', { roomId: 'old', firstVisit: true })];
    const r = beatsFrom(entries, 4);
    assert.deepEqual(r.beats.map(b => b.event), ['room_entered', 'mission_end']);
    assert.equal(r.last, 7);
});

/** A game window with a ring and a minigame framework the test moves by hand. */
function game() {
    class PersonChat {}
    class PhoneChat {}
    class Keypad {}
    const ring = [];
    let seq = 0;
    const win = {
        currentPlayerRoom: 'lobby',
        MinigameFramework: { currentMinigame: null, registeredScenes: { 'person-chat': PersonChat, 'phone-chat': PhoneChat, keypad: Keypad } },
        __test: { peekLog: (n) => ring.slice(-n) }
    };
    return {
        win,
        emit(event, data) { ring.push({ seq: ++seq, t: 0, kind: 'event', event, data }); },
        open(kind, extra = {}) {
            const C = { person: PersonChat, phone: PhoneChat, keypad: Keypad }[kind];
            win.MinigameFramework.currentMinigame = Object.assign(new C(), extra);
        },
        close() { win.MinigameFramework.currentMinigame = null; }
    };
}

function watcher(g, { on = true, send } = {}) {
    const sent = [];
    const state = { on };
    const w = createBeatWatcher({ win: g.win, send: send || ((b) => { sent.push(b); return Promise.resolve({ ok: true }); }), enabled: () => state.on });
    return { w, sent, state };
}

test('the first tick sends nothing from before; later events are sent once', () => {
    const g = game();
    g.emit('room_entered', { roomId: 'lobby', firstVisit: true });
    const { w, sent } = watcher(g);
    w.tick();
    assert.deepEqual(sent, [], 'old ring entries are not sent');
    g.emit('room_entered', { roomId: 'office', previousRoom: 'lobby', firstVisit: true });
    w.tick();
    w.tick();
    assert.deepEqual(sent, [{ event: 'room_entered', room: 'office' }]);
});

test('with no guide or the setting off nothing is sent, and those events are not sent later', () => {
    const g = game();
    const { w, sent, state } = watcher(g, { on: false });
    w.tick();
    g.emit('objective_aim_completed', { aimId: 'a1' });
    g.open('keypad');
    w.tick();
    assert.deepEqual(sent, []);
    state.on = true;
    w.tick();
    assert.deepEqual(sent, [], 'nothing saved up');
    g.emit('objective_aim_completed', { aimId: 'a2' });
    w.tick();
    assert.deepEqual(sent, [{ event: 'aim_complete', aim: 'a2', room: 'lobby' }]);
});

test('minigame and conversation open and close come from currentMinigame between ticks', () => {
    const g = game();
    const { w, sent } = watcher(g);
    w.tick();
    g.open('keypad', { code: '1234' });
    w.tick();
    g.close();
    w.tick();
    g.open('person', { npcId: 'sarah' });
    w.tick();
    g.open('phone', { currentNPCId: 'hax' });
    w.tick();
    g.close();
    w.tick();
    assert.deepEqual(sent, [
        { event: 'minigame_open', minigame: 'keypad', room: 'lobby' },
        { event: 'minigame_close', minigame: 'keypad', room: 'lobby' },
        { event: 'conversation_start', npc: 'sarah', room: 'lobby' },
        { event: 'conversation_end', npc: 'sarah', room: 'lobby' },
        { event: 'conversation_start', npc: 'hax', room: 'lobby' },
        { event: 'conversation_end', npc: 'hax', room: 'lobby' }
    ]);
    assert.ok(!JSON.stringify(sent).includes('1234'), 'no minigame data');
});

test('a minigame open at the first tick is not announced, and its close is', () => {
    const g = game();
    g.open('keypad');
    const { w, sent } = watcher(g);
    w.tick();
    w.tick();
    assert.deepEqual(sent, []);
    g.close();
    w.tick();
    assert.deepEqual(sent.map(b => b.event), ['minigame_close']);
});

test('a chat whose npc is set after it opens starts once the npc is known', () => {
    const g = game();
    const { w, sent } = watcher(g);
    w.tick();
    g.open('person');
    w.tick();
    assert.deepEqual(sent, []);
    g.win.MinigameFramework.currentMinigame.npcId = 'sarah';
    w.tick();
    w.tick();
    assert.deepEqual(sent, [{ event: 'conversation_start', npc: 'sarah', room: 'lobby' }]);
});

test('an odd room or minigame key is left out, never sent', () => {
    const g = game();
    g.win.currentPlayerRoom = '<img src=x>';
    const { w, sent } = watcher(g);
    w.tick();
    g.win.MinigameFramework.currentMinigame = { constructor: { name: 'Bad Name!' } };
    w.tick();
    g.emit('objective_aim_completed', { aimId: 'a1' });
    w.tick();
    assert.deepEqual(sent, [{ event: 'aim_complete', aim: 'a1' }]);
});

test('nothing throws into the game: a bad bridge, a throwing send, a rejected send', async () => {
    const g = game();
    g.win.__test.peekLog = () => { throw new Error('boom'); };
    const a = watcher(g);
    assert.doesNotThrow(() => { a.w.tick(); a.w.tick(); });
    const g2 = game();
    const b = watcher(g2, { send: () => { throw new Error('send'); } });
    b.w.tick();
    g2.emit('room_entered', { roomId: 'r', firstVisit: true });
    assert.doesNotThrow(() => b.w.tick());
    const g3 = game();
    const c = watcher(g3, { send: () => Promise.reject(new Error('net')) });
    c.w.tick();
    g3.emit('room_entered', { roomId: 'r', firstVisit: true });
    c.w.tick();
    await new Promise(r => setImmediate(r));
    const g4 = { win: { get MinigameFramework() { throw new Error('getter'); } } };
    assert.doesNotThrow(() => createBeatWatcher({ win: g4.win, send: () => {}, enabled: () => true }).tick());
    assert.doesNotThrow(() => createBeatWatcher({ win: null, send: () => {}, enabled: () => { throw new Error('x'); } }).tick());
});

test('a restarted ring (seq went back) resets the mark without a flood', () => {
    const g = game();
    const { w, sent } = watcher(g);
    for (let i = 0; i < 5; i++) g.emit('item_picked_up', {});
    w.tick();
    assert.equal(w.lastSeq, 5);
    g.win.__test.peekLog = () => [ev(1, 'room_entered', { roomId: 'x', firstVisit: true })];
    w.tick();
    assert.deepEqual(sent, []);
    assert.equal(w.lastSeq, 1);
});

test('at most BEATS_PER_MINUTE are sent in a minute', () => {
    const g = game();
    let t = 0;
    const sent = [];
    const w = createBeatWatcher({ win: g.win, send: (b) => { sent.push(b); }, enabled: () => true, now: () => t });
    w.tick();
    for (let i = 0; i < BEATS_PER_MINUTE + 10; i++) g.emit('room_entered', { roomId: 'r' + i, firstVisit: true });
    w.tick();
    assert.equal(sent.length, BEATS_PER_MINUTE);
    t = 61000;
    g.emit('room_entered', { roomId: 'later', firstVisit: true });
    w.tick();
    assert.equal(sent.at(-1).room, 'later');
});

test('a room visited before a reload is not a first visit after it, per game', () => {
    const kept = new Map();
    const storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
    const load = (key) => {
        const g = game();
        g.win.sessionStorage = storage;
        const sent = [];
        const w = createBeatWatcher({ win: g.win, key, send: (b) => sent.push(b), enabled: () => true });
        return { g, w, sent };
    };
    const enter = (p, roomId) => { p.g.win.currentPlayerRoom = roomId; p.g.emit('room_entered', { roomId, firstVisit: true }); p.w.tick(); };

    const a = load('g1');
    a.g.emit('room_entered', { roomId: 'hall', firstVisit: true });   // before the first tick
    a.w.tick();
    enter(a, 'office');
    assert.deepEqual(a.sent.map(b => b.room), ['office']);

    const b = load('g1');
    b.w.tick();
    for (const r of ['lobby', 'hall', 'office']) enter(b, r);
    assert.deepEqual(b.sent, []);
    enter(b, 'vault');
    assert.deepEqual(b.sent.map(x => x.room), ['vault']);

    const other = load('g2');
    other.w.tick();
    enter(other, 'office');
    assert.equal(other.sent.length, 1, 'another game keeps its own rooms');
});

test('blocked storage still sends each first visit once', () => {
    const g = game();
    Object.defineProperty(g.win, 'sessionStorage', { get() { throw new Error('blocked'); } });
    const { w, sent } = watcher(g);
    w.tick();
    g.emit('room_entered', { roomId: 'office', firstVisit: true });
    w.tick();
    g.emit('room_entered', { roomId: 'office', firstVisit: true });
    w.tick();
    assert.equal(sent.length, 1);
});
