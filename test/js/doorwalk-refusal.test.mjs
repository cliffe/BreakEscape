// A refused meet() is remembered until the player changes area or a door is unlocked.
// The real createFirstEntry and createRoomWake; only the send and the dispatcher are fakes.
// Run with: node test/js/doorwalk-refusal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
const { createFirstEntry, createRoomWake } = await import('../../public/break_escape/js/systems/room-wake.js');

function world() {
    const sends = [], on = {};
    let answer;
    const win = {
        currentPlayerRoom: 'yard',
        rooms: { yard: {}, shed: { unpromoted: true } },
        roomPreload: { enabled: () => true, isUnpromoted: () => false, clearUnpromoted() {}, noteHandshake() {} },
        npcManager: { getNPC: () => ({ roomId: 'shed' }) },
        npcBehaviorManager: { scenarioRoomOf: () => 'shed', getBehavior: () => ({ roomId: 'yard' }) },
        eventDispatcher: { on: (name, fn) => { (on[name] ||= []).push(fn); } }
    };
    win.firstEntry = createFirstEntry({
        win, setT: () => 0, clearT() {},
        send: () => new Promise((resolve, reject) => { sends.push('shed'); answer = { resolve, reject }; })
    });
    createRoomWake({ win }).install();
    const emit = (name) => (on[name] || []).forEach((fn) => fn({ roomId: 'shed', connectedRoom: 'shed' }));
    return { fe: win.firstEntry, sends, emit, answer: () => answer };
}
const refusal = Object.assign(new Error('no'), { status: 403 });
const tick = () => new Promise((r) => setImmediate(r));

for (const event of ['door_unlocked', 'door_unlocked_by_npc']) {
    test(`refused, then ${event}: asked again`, async () => {
        const w = world();
        const first = w.fe.meet('sam');
        await tick();
        w.answer().reject(refusal);
        assert.equal(await first, 'refused');
        assert.equal(w.fe.needsMeet('sam'), false);
        w.emit(event);
        assert.equal(w.fe.needsMeet('sam'), true);
        const second = w.fe.meet('sam');
        await tick();
        assert.equal(w.sends.length, 2);
        w.answer().resolve({ success: true });
        assert.equal(await second, 'met');
    });
}

test('a door unlocked while the question is out: the refusal is not remembered', async () => {
    const w = world();
    const first = w.fe.meet('sam');
    await tick();
    w.emit('door_unlocked');
    w.answer().reject(refusal);
    assert.equal(await first, 'refused');
    assert.equal(w.fe.needsMeet('sam'), true);
});
