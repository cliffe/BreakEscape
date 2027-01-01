// Calling someone in the building, the ringer's side (phone-ringer-dom.js): the check at the press,
// busy handed to the dial, and one release for every way a call ends. Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const nadia = { id: 'nadia_phone', displayName: 'Nadia', inRoom: 'nadia', call: { knot: 'k' } };

function openPhone(w) {
    const mg = {
        _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone', gameState: { isActive: true }, notices: [],
        params: { phoneId: 'player_phone', title: 'Phone', npcId: 'nadia_phone' }, currentNPCId: 'nadia_phone',
        showIncomingCall() {}, hideIncomingCall() {}, showSeenNotice(id) { mg.notices.push(id); }, refusals: [],
        showCallRefusal(id, why) { mg.refusals.push(why); },
        callReopenState() { const p = { ...this.params }; delete p._closingForCall; return { params: p, thread: 'nadia_phone' }; },
    };
    w.fw.currentMinigame = mg;
    w.win.phoneRinger.registerPhone(mg);
    return mg;
}
function world(result = 'ok') {
    const w = makeWorld({ npcs: [nadia] });
    const s = { result, checks: 0, released: [] };
    w.win.suspectCalls = { check: () => { s.checks++; return { result: s.result }; }, release: (id) => s.released.push(id) };
    const done = () => { delete w.win.suspectCalls; w.restore(); };
    return { w, s, done };
}
const rows = (w) => (w.nm.conversationHistory.get('nadia_phone') || []).filter((m) => m.type === 'call');

test('seen at the press: no dial, no call row, no missed call; the next press dials', async () => {
    const { w, s, done } = world('seen');
    try {
        const phone = openPhone(w);
        assert.equal(w.ringer.placeCall('nadia_phone', {}), false);
        assert.deepEqual(phone.notices, ['nadia_phone']);
        assert.equal(w.calls.started.length, 0);
        await w.advance(10000);
        assert.deepEqual(rows(w), []);
        assert.equal(w.nm.getNPC('nadia_phone').pendingCall || null, null);
        s.result = 'ok';
        assert.equal(w.ringer.placeCall('nadia_phone', {}), true);
        assert.equal(w.calls.started.at(-1).params.dial.suspect, undefined);
    } finally { done(); }
});

test('busy at the press dials and tells the dial; noAnswer dials as usual', () => {
    for (const [result, suspect] of [['busy', 'busy'], ['noAnswer', undefined]]) {
        const { w, done } = world(result);
        try {
            openPhone(w);
            assert.equal(w.ringer.placeCall('nadia_phone', {}), true);
            assert.equal(w.calls.started.at(-1).params.dial.suspect, suspect);
        } finally { done(); }
    }
});

test('every way a call ends releases once, and a ring-back after it works', async () => {
    const ends = {
        goodbye: { _endedByCall: true, _callFinished: true },
        hangUp: { _endedByCall: true, _hungUpEarly: true },
        dialHangUp: { _endedByCall: true },
        failed: { _endedByCall: true, _noAnswer: true },
        forced: {},
    };
    for (const [name, flags] of Object.entries(ends)) {
        const { w, s, done } = world();
        try {
            openPhone(w);
            w.ringer.placeCall('nadia_phone', {});
            assert.deepEqual(s.released, [], `${name}: the closing thread releases nothing`);
            Object.assign(w.fw.currentMinigame, flags);
            w.fw.endMinigame(true);
            assert.deepEqual(s.released, ['nadia_phone'], name);
            await w.advance(2000);
            openPhone(w);
            assert.equal(w.ringer.placeCall('nadia_phone', {}), true, `${name}: ring back`);
            assert.equal(s.checks, 2);
        } finally { done(); }
    }
});

test('a reload mid-call holds nobody: the mid-call resume path starts nothing', () => {
    const { w, done } = world();
    const calls = [];
    try {
        w.win.suspectCalls = new Proxy({}, { get: (_, k) => (...a) => calls.push([k, ...a]) });
        const npc = w.nm.getNPC('nadia_phone');
        npc.currentKnot = 'k';
        w.nm._resumeMidCallStory(npc);
        assert.deepEqual(calls, []);
    } finally { done(); }
});

// Nadia is in the building and hostile; `hostile` is her behaviour config, `fight` is playerInFight
function angryWorld({ result = 'busy', hostile = {}, fight = false, ko = false, angry = true, dormant = false, personId = 'nadia' } = {}) {
    const x = world(result);
    Object.assign(x.w.win, {
        playerInFight: () => fight,
        npcHostileSystem: { isNPCHostile: () => angry, isNPCKO: () => ko },
        npcBehaviorManager: { getBehavior: () => ({ config: { hostile } }) },
        roomDormancy: { isNpcDormant: () => dormant },
    });
    x.w.win.suspectCalls.check = () => ({ result: x.s.result, personId });
    return { ...x, done: () => { for (const k of ['playerInFight', 'npcHostileSystem', 'npcBehaviorManager', 'roomDormancy']) delete x.w.win[k]; x.done(); } };
}

test('someone hostile is not dialled: the reason at the press, no call row, and only a person who calms down gets "try again"', () => {
    const calms = { leash: true, calmAfterLeashMs: 5000 };
    const cases = [
        [{ hostile: calms }, 'angry'],
        [{ hostile: calms, result: 'seen' }, 'angry'],   // moving out of sight would not help
        [{ hostile: { leash: true, calmAfterLeashMs: 0 } }, 'angryForGood'],
        [{ hostile: { leash: false, calmAfterLeashMs: 5000 } }, 'angryForGood'],
        [{ hostile: calms, dormant: true }, 'angryForGood'],   // their room isn't running
        [{ hostile: calms, fight: true }, 'fighting'],
        [{ angry: false, result: 'ok', fight: true }, 'fighting'],
    ];
    for (const [opts, why] of cases) {
        const { w, done } = angryWorld(opts);
        try {
            const phone = openPhone(w);
            assert.equal(w.ringer.placeCall('nadia_phone', {}), false);
            assert.deepEqual(phone.refusals, [why], JSON.stringify(opts));
            assert.deepEqual(phone.notices, []);
            assert.equal(w.calls.started.length, 0);
            assert.deepEqual(rows(w), []);
        } finally { done(); }
    }
});

test('no refusal once they are calm, when they are knocked out, hidden or gone, or for a contact who is nobody in the building', () => {
    for (const opts of [{ angry: false, result: 'ok' }, { ko: true, result: 'noAnswer' }, { hostile: { leash: true, calmAfterLeashMs: 5000 }, result: 'noAnswer' }, { personId: null, result: 'ok', fight: true }]) {
        const { w, done } = angryWorld(opts);
        try {
            const phone = openPhone(w);
            assert.equal(w.ringer.placeCall('nadia_phone', {}), true, JSON.stringify(opts));
            assert.deepEqual(phone.refusals, []);
        } finally { done(); }
    }
});
