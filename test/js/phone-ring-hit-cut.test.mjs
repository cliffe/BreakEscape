// A call cut by the first hit on the player (player-damage-interrupt.js closes the phone) is held and
// rings again once the fight is quiet (phone-ringer.js finishCall, hit-cut branch). Not missed: no event,
// no row, no callback while held. Against the live adapter, as phone-ring-hold.test.mjs does.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, endCall } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ringConfig = (extra = {}) => ({
    handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, ...extra,
});
const emitted = (w, name) => w.dispatcher.emitted.filter(([n]) => n === name).length;

function addPopup(w) {
    const doc = w.win.document;
    const laptop = doc.createElement('div');
    laptop.id = 'laptop-popup';
    laptop.style.display = 'block';
    doc.body.appendChild(laptop);
    const log = [];
    w.win.closeLaptop = () => { laptop.style.display = 'none'; log.push('closeLaptop'); w.win.phoneRinger?.onPopupClosed?.(); };
    w.win.openCryptoWorkstation = () => { laptop.style.display = 'block'; log.push('openCrypto'); };
    return { laptop, log };
}

/** An ordinary (non-forced) call, answered and open over a popup, then cut by a hit. */
async function cutByHit(w) {
    const p = addPopup(w);
    let hitAt = null;
    w.win.lastPlayerHitAt = () => hitAt;
    w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
    await w.advance(300);
    w.click('.incoming-call-answer');
    await w.advance(700);
    assert.equal(w.ringer.stateOf('caller'), 'connected');
    hitAt = w.win.performance.now();
    w.ringer.noteHitCut();                // player-damage-interrupt.js tells the ringer just before the close
    endCall(w, {});                       // the damage close: complete(false), no own-path flag
    await w.advance(200);
    return { p, hit: () => { hitAt = w.win.performance.now(); } };
}

test('M1: a hit-cut answered call is held, not missed: no event, no callback, no row, and the popup waits', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const { p } = await cutByHit(w);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 0);
        assert.equal(w.ringer.callbackFor('caller'), null, 'no callback while held');
        assert.equal(w.ringer.callActive(), false);
        assert.deepEqual(p.log, ['closeLaptop'], 'the put-aside popup stays aside during the fight');
        assert.equal(w.calls.started.length, 1, 'nothing opens mid-fight');
    } finally { w.restore(); }
});

test('M1: it rings again after HIT_QUIET_MS with no hit, from its knot; the popup returns when it ends', async () => {
    const w = makeWorld({ npcs: [{ ...npc, storyState: '{"saved":1}' }] });
    try {
        const { p, hit } = await cutByHit(w);
        await w.advance(3000);
        assert.equal(w.ringer.stateOf('caller') === 'ringing', false, 'quiet time not over');
        hit();                              // another hit restarts the quiet time
        await w.advance(3500);
        assert.equal(w.ringer.stateOf('caller') === 'ringing', false);
        await w.advance(1000);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'rings once the fight is quiet');
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(w.calls.started.length, 2);
        assert.equal(w.calls.started[1].params.startKnot, 'ring_call', 'from its knot, not the saved story');
        assert.equal(emitted(w, 'phone_call_answered:caller'), 1, 'answered once');
        endCall(w);
        await w.advance(200);
        assert.deepEqual(p.log, ['closeLaptop', 'openCrypto'], 'the popup comes back on the ordinary end path');
        assert.equal(emitted(w, 'phone_call_missed:caller'), 0);
    } finally { w.restore(); }
});

test('M1: a re-ring the player ignores follows the ordinary missed rules (event, callback, popup back)', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const { p } = await cutByHit(w);
        await w.advance(4500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        await w.advance(21000);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 1);
        assert.equal(w.ringer.callbackFor('caller')?.knot, 'ring_call');
        assert.deepEqual(p.log, ['closeLaptop', 'openCrypto']);
    } finally { w.restore(); }
});

test('M1: a held hit-cut call survives a reload as an ordinary call (not forced) and rings again', async () => {
    const w = makeWorld({ npcs: [npc] });
    let saved;
    try {
        await cutByHit(w);
        saved = JSON.parse(JSON.stringify(w.nm.getNPC('caller').pendingCall));
    } finally { w.restore(); }
    assert.equal(saved.forced.length, 1);
    assert.equal(saved.forced[0].disableClose, false);
    assert.equal(saved.forced[0].state, 'connected');
    const w2 = makeWorld({ npcs: [{ ...npc, pendingCall: saved }] });
    try {
        w2.nm.resumePendingCalls();
        await w2.advance(4000);
        assert.equal(w2.ringer.stateOf('caller'), 'ringing');
        assert.ok(w2.banner().querySelector('.incoming-call-decline'), 'Decline is there: it is not a forced call');
        assert.equal(emitted(w2, 'phone_call_missed:caller'), 0, 'not missed by the reload');
        w2.click('.incoming-call-answer');
        await w2.advance(700);
        assert.equal(w2.calls.started[0].params.startKnot, 'ring_call');
    } finally { w2.restore(); }
});

test('a call that ends by the player\'s own close is not held, and a forced call keeps row 26', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        let hitAt = null;
        w.win.lastPlayerHitAt = () => hitAt;
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        hitAt = w.win.performance.now() - 5000;   // a hit well before: this close is not the hit's
        endCall(w, {});
        await w.advance(200);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 1, 'closed by something else: row 32 as before');
    } finally { w.restore(); }
});

async function answered(w) {
    let hitAt = null;
    w.win.lastPlayerHitAt = () => hitAt;
    w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
    await w.advance(300);
    w.click('.incoming-call-answer');
    await w.advance(700);
    assert.equal(w.ringer.stateOf('caller'), 'connected');
    return { stamp: () => { hitAt = w.win.performance.now(); } };
}

test('End call within 100 ms of a hit stamp is the player\'s own end: row 25, not held', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const { stamp } = await answered(w);
        stamp();
        await w.advance(50);
        endCall(w);                           // _endedByCall: the End call button
        await w.advance(5000);
        assert.equal(w.ringer.stateOf('caller') === 'ringing', false, 'no re-ring');
        assert.equal(w.calls.started.length, 1);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 0, 'an own end is no missed call');
    } finally { w.restore(); }
});

test('a hit during the Call-ended beat (story finished, close pending) is not held either', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const { stamp } = await answered(w);
        stamp();
        await w.advance(50);
        w.ringer.noteHitCut();                // even if the damage close fires the latch, the own flags win
        endCall(w, { _endedByCall: true, _callFinished: true });
        await w.advance(5000);
        assert.equal(w.ringer.stateOf('caller') === 'ringing', false);
        assert.equal(w.calls.started.length, 1);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 0);
    } finally { w.restore(); }
});

test('the latch is one-shot: it does not turn a later, unrelated close into a hold', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await answered(w);
        w.ringer.noteHitCut();                // set, but nothing ends the call
        await w.advance(5000);
        endCall(w, {});                       // closed by something else, long after
        await w.advance(200);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 1, 'row 32 as before');
    } finally { w.restore(); }
});

test('a close by something else within 1 s of an unrelated hit stamp, with no noteHitCut, is row 32 (missed), not held', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const { stamp } = await answered(w);
        stamp();                              // an unrelated hit just landed
        await w.advance(300);
        endCall(w, {});                       // another minigame replaces the call: complete(false), no latch
        await w.advance(200);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 1, 'missed, not held');
        assert.equal(w.ringer.callbackFor('caller')?.knot, 'ring_call', 'callback left');
        await w.advance(5000);
        assert.equal(w.ringer.stateOf('caller') === 'ringing', false, 'no hold re-ring');
        assert.equal(w.calls.started.length, 1);
    } finally { w.restore(); }
});

test('a hit while a call is still ringing (unanswered) holds nothing: it rings out and is missed as today', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        let hitAt = null;
        w.win.lastPlayerHitAt = () => hitAt;
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        hitAt = w.win.performance.now();
        await w.advance(500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'still the same ring, not held');
        await w.advance(21000);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 1);
        assert.equal(w.calls.started.length, 0);
    } finally { w.restore(); }
});
