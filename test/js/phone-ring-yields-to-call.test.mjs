// m01 climax item 2: a minigame that opts in with `yieldsToCall` (the launch device in launch-abort
// mode) is closed when a ringing call is answered, the call opens, and the minigame comes back in
// the same state after the call ends. A minigame without the flag still holds the call (row 12).
// Runs the real phone-ringer-dom.js adapter and phone-ringer.js through the shared ring harness.
// Run with: node --test test/js/phone-ring-yields-to-call.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, endCall } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ringConfig = () => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 });
const DEVICE_PARAMS = { stationId: 'dev', mode: 'launch-abort', flagCount: 1 };

async function ringOverDevice({ yields = true, reopenState } = {}) {
    const w = makeWorld({ npcs: [npc] });
    const device = w.fw.startMinigame('flag-station', null, { ...DEVICE_PARAMS });
    if (yields) device.yieldsToCall = true;
    if (reopenState !== undefined) device.callReopenState = () => reopenState;
    w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
    await w.advance(300);
    return { w, device };
}

test('opted in: Answer closes the device, the call opens, the device comes back after the call', async () => {
    const { w, device } = await ringOverDevice({ reopenState: { params: { ...DEVICE_PARAMS, _pendingInput: 'half' } } });
    try {
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        w.click('.incoming-call-answer');
        await w.advance(100);
        assert.notEqual(w.ringer.stateOf('caller'), 'held', 'not put on hold');
        await w.advance(600);
        assert.ok(w.calls.ended.includes(device), 'the device was closed for the call');
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat', 'the call is open');
        assert.equal(w.ringer.callActive(), true);
        const before = w.calls.started.length;
        endCall(w);
        await w.advance(1000);
        const back = w.calls.started.slice(before).find((s) => s.type === 'flag-station');
        assert.ok(back, 'the device reopened after the call');
        assert.equal(back.params.mode, 'launch-abort');
        assert.equal(back.params.stationId, 'dev');
        assert.equal(back.params._pendingInput, 'half', 'its reopen state carried over');
        assert.equal(w.fw.currentMinigame?._sceneType, 'flag-station');
    } finally { w.restore(); }
});

test('opted in without callReopenState: reopens with a copy of its params', async () => {
    const { w } = await ringOverDevice();
    try {
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat');
        endCall(w);
        await w.advance(1000);
        assert.equal(w.fw.currentMinigame?._sceneType, 'flag-station');
        assert.deepEqual({ ...w.fw.currentMinigame.params }, DEVICE_PARAMS);
    } finally { w.restore(); }
});

test('opted in, callReopenState null (choice already made): closed for the call, not reopened', async () => {
    const { w, device } = await ringOverDevice({ reopenState: null });
    try {
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.ok(w.calls.ended.includes(device));
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat');
        endCall(w);
        await w.advance(1000);
        assert.equal(w.fw.currentMinigame, null, 'nothing reopened');
        assert.equal(w.calls.started.filter((s) => s.type === 'flag-station').length, 1);
    } finally { w.restore(); }
});

test('not opted in: the call is held and the minigame stays open (row 12 unchanged)', async () => {
    const { w, device } = await ringOverDevice({ yields: false });
    try {
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(w.fw.currentMinigame, device, 'the minigame is untouched');
        assert.equal(w.calls.started.length, 1, 'no call opened');
        assert.ok(!w.calls.ended.includes(device));
    } finally { w.restore(); }
});

test('yielded when the ring started, not at the moment of Answer (a code being checked): held as before', async () => {
    const { w, device } = await ringOverDevice({ yields: true });
    try {
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        device.yieldsToCall = false;
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(w.fw.currentMinigame, device);
        assert.ok(!w.calls.ended.includes(device));
    } finally { w.restore(); }
});

test('stops yielding between Answer and the second check (500 ms): back on hold, device untouched', async () => {
    const { w, device } = await ringOverDevice({ yields: true });
    try {
        w.click('.incoming-call-answer');
        await w.advance(100);
        assert.equal(w.ringer.stateOf('caller'), 'connected');
        device.yieldsToCall = false;        // the player pressed Submit during the wait
        await w.advance(600);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(w.fw.currentMinigame, device);
        assert.ok(!w.calls.ended.includes(device));
        // M1: it yields again; the held call still waits for the device to close
        device.yieldsToCall = true;
        await w.advance(3000);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(w.fw.currentMinigame, device);
    } finally { w.restore(); }
});

test('M1: a call held while the device did not yield does not open by itself once it yields', async () => {
    const { w, device } = await ringOverDevice({ yields: false });
    try {
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        device.yieldsToCall = true;         // the check finished / the confirm closed
        await w.advance(5000);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'still on hold');
        assert.equal(w.fw.currentMinigame, device, 'the device is not yanked away');
        assert.ok(!w.calls.ended.includes(device));
        // closing the device lets the call open, as before
        w.fw.endMinigame(true);
        await w.advance(1000);
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat', 'the call opens once the device is closed');
        endCall(w);
        await w.advance(1000);
        assert.equal(w.calls.started.filter((s) => s.type === 'flag-station').length, 1, 'a closed device is not reopened');
    } finally { w.restore(); }
});

test('M1: a call held before the device opened (answered elsewhere) waits for it to close', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const pin = w.fw.startMinigame('pin', null, {});
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        w.fw.endMinigame(true);
        assert.ok(w.calls.ended.includes(pin));
        // the player opens the device before the held call's next tick
        const device = w.fw.startMinigame('flag-station', null, { ...DEVICE_PARAMS });
        device.yieldsToCall = true;
        await w.advance(3000);
        assert.equal(w.fw.currentMinigame, device, 'the device stays up');
        assert.equal(w.ringer.stateOf('caller'), 'held');
    } finally { w.restore(); }
});

test('a forced call auto-answering over a yielding device is held (only a pressed Answer yields)', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const device = w.fw.startMinigame('flag-station', null, { ...DEVICE_PARAMS });
        device.yieldsToCall = true;
        w.nm._handleEventMapping('caller', 'room_entered', { ...ringConfig(), disableClose: true }, {});
        await w.advance(8000);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(w.fw.currentMinigame, device);
    } finally { w.restore(); }
});

const bannerStatus = (w) => w.win.document.querySelector('#phone-ring-layer .incoming-call-status')?.textContent;

test('opted in: the banner over the device is plain "Incoming call" (Answer opens the call)', async () => {
    const { w } = await ringOverDevice({ yields: true });
    try {
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        assert.equal(bannerStatus(w), 'Incoming call');
        assert.doesNotMatch(w.banner().textContent, /puts them on hold/);
    } finally { w.restore(); }
});

test('not opted in: the banner over the minigame keeps the hold clause', async () => {
    const { w } = await ringOverDevice({ yields: false });
    try {
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        assert.equal(bannerStatus(w), 'Incoming call · Answer puts them on hold until you close this');
    } finally { w.restore(); }
});
