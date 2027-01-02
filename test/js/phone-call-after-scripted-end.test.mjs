// A scripted voiced call (HaX's opening call) the player ends goes back to the contact list in the same phone.
// Until that phone closes NPCManager still counts the scene, which used to refuse every Call ("Can't call right
// now") and hold every incoming ring. Calls now work from there; everything else that waits for the scene still
// waits. The real NPCManager, ringer and ringer adapter, and the phone's real closeConversation.
// Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeWorld, endCall, jsRoot } from './phone-ring-harness.mjs';

const src = readFileSync(join(jsRoot, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const method = (name) => {
    const m = src.match(new RegExp(`\\n    ${name}\\(\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(`return function () {\n${m[1]}\n};`)();
};
const closeConversation = method('closeConversation');
const registerWithRinger = method('_registerWithRinger');
const callReopenState = method('callReopenState');

let w;
afterEach(() => w?.restore());

const npcs = [
    { id: 'hax', displayName: 'HaX' },
    { id: 'vector', displayName: 'Vector', call: { knot: 'dial_out' } },
];

/** HaX's voiced call has opened by itself at the start of the game. */
async function openingCall(extra = {}) {
    w = makeWorld({ npcs });
    w.win.playerInCombat = () => false;
    w.win.showNotification = () => {};
    w.nm.scheduleTimedConversation({ npcId: 'hax', targetKnot: 'briefing_call', delay: 0, waitForEvent: 'game_loaded', voiced: true, ...extra });
    w.dispatcher.emit('game_loaded', {});
    w.nm.gameStartTime -= 5000;
    w.nm._checkTimedMessages();
    await w.advance(500);
    const phone = w.fw.currentMinigame;
    assert.equal(phone?.params?.npcId, 'hax');
    Object.assign(phone, {
        phoneId: 'player_phone', currentNPCId: 'hax', gameState: { isActive: true },
        ui: { isCallMode: true, leaveCallMode() { this.isCallMode = false; }, showContactList() {}, getCurrentView: () => 'contact-list' },
        _resetSkip() {}, _flushPendingMessages() {}, _endSocialRun() {}, _emitConversationClosed() {},
        showIncomingCall(view) { this.ringing = view; }, hideIncomingCall() { this.ringing = null; },
        _registerWithRinger: registerWithRinger, callReopenState,
    });
    return phone;
}
const end = (phone) => closeConversation.call(phone);

test('before End, a dial is refused and an incoming call waits', async () => {
    const phone = await openingCall();
    assert.equal(w.win.phoneRinger.placeCall('vector', {}), false);
    w.win.phoneRinger.offer({ npcId: 'vector', knot: 'ring_in', ring: true });
    await w.advance(3000);
    assert.equal(w.fw.currentMinigame, phone);
    assert.ok(!phone.ringing);
    // Only the strip that says a call is waiting: nothing to answer yet
    assert.ok(!/Answer/.test(w.banner()?.textContent || ''), w.banner()?.textContent);
    assert.ok(!w.banner()?.querySelector('.incoming-call-answer'));
});

test('after End, Call dials from the same phone', async () => {
    const phone = await openingCall();
    end(phone);
    assert.equal(w.win.phoneRinger.placeCall('vector', {}), true);
    await w.advance(200);
    assert.equal(w.fw.currentMinigame.params.npcId, 'vector');
    assert.equal(w.fw.currentMinigame.params.ringerCall.direction, 'outgoing');
});

test('after End, an incoming call rings inside the phone', async () => {
    const phone = await openingCall();
    end(phone);
    w.win.phoneRinger.offer({ npcId: 'vector', knot: 'ring_in', ring: true });
    await w.advance(500);
    assert.equal(w.fw.currentMinigame, phone);
    assert.ok(phone.ringing, 'the phone shows the incoming call');
});

test('after End, a scripted scene still waits for the phone to close, and opens once', async () => {
    const phone = await openingCall();
    end(phone);
    assert.equal(w.nm.scriptedConversationActive(), true, 'the scene is not over for anything but calls');
    const scene = (knot) => w.nm._queueScriptedPhoneCall({ npcId: 'vector', eventPattern: 'x', knot, params: () => ({ npcId: 'vector', startKnot: knot }) });
    scene('beat');
    await w.advance(5000);
    assert.equal(w.fw.currentMinigame, phone, 'nothing opens over the contact list');
    assert.equal(w.win.phoneRinger.placeCall('vector', {}), false, 'a waiting scene still goes before a dial');
    w.fw.endMinigame(false);
    await w.advance(5000);
    assert.equal(w.calls.started.filter((c) => c.params.startKnot === 'beat').length, 1);
});

test('the Mission Brief finds no gap to open in while a call is placed from there, and the phone comes back', async () => {
    const phone = await openingCall();
    Object.assign(phone.params, { resume: true, resumeKnot: 'briefing_call', startKnot: 'briefing_call' });
    end(phone);
    assert.equal(w.win.phoneRinger.placeCall('vector', {}), true);
    // What helpers.js briefPopupBlocked() asks
    const blocked = () => !!w.fw.currentMinigame || w.nm.hasPendingOpeningConversation();
    for (let i = 0; i < 40; i++) { await w.advance(50); assert.equal(blocked(), true, `step ${i}`); }
    endCall(w);
    await Promise.resolve();   // the phone comes back in a microtask, before any timer (the brief's poll) can run
    for (let i = 0; i < 40; i++) { assert.equal(blocked(), true, `after the call, step ${i}`); await w.advance(50); }
    const back = w.fw.currentMinigame;
    assert.equal(back.params.ringerCall, undefined);
    assert.equal(back.params.voiced, false);
    for (const key of ['npcId', 'startKnot', 'resume', 'resumeKnot']) assert.equal(back.params[key], undefined, `${key} is not carried`);
    assert.equal(w.calls.started.filter((c) => c.params.startKnot === 'briefing_call' || c.params.npcId === 'hax').length, 1, 'HaX is not replayed');
});

test('the mark counts only for the phone of the scene that ended', async () => {
    const phone = await openingCall();
    end(phone);
    w.nm._scriptedCall = { npcId: 'vector', minigame: null, sceneType: 'person-chat' };   // another scene in its start delay
    assert.equal(w.win.phoneRinger.placeCall('vector', {}), false);
});

const beat = (npcId = 'hax') => w.nm._queueScriptedPhoneCall({ npcId, eventPattern: 'x', knot: 'beat', params: () => ({ npcId, startKnot: 'beat' }) });
const starts = (knot) => w.calls.started.filter((c) => c.params.startKnot === knot).length;
const openings = () => w.calls.started.filter((c) => c.params.npcId === 'hax' && c.params.startKnot !== 'beat').length;

test('after End, an incoming call can be answered; the phone comes back and HaX is not replayed', async () => {
    const phone = await openingCall();
    end(phone);
    w.win.phoneRinger.offer({ npcId: 'vector', knot: 'ring_in', ring: true });
    await w.advance(500);
    w.win.phoneRinger.answer('vector');
    await w.advance(1500);
    assert.equal(w.fw.currentMinigame.params.npcId, 'vector');
    endCall(w);
    await w.advance(1000);
    assert.equal(w.fw.currentMinigame.params.voiced, false);
    assert.equal(openings(), 1);
    assert.equal(w.nm.scriptedConversationActive(), false);
});

for (const held of [false, true]) {
    test(`a scene that queues once a call is answered${held ? ' and on hold' : ''} waits for that call, which still opens`, async () => {
        const phone = await openingCall();
        end(phone);
        w.win.phoneRinger.offer({ npcId: 'vector', knot: 'ring_in', ring: true });
        await w.advance(500);
        let knocked = held;   // a passing block keeps the answered call on hold
        w.win.playerIsKnockedOut = () => knocked;
        w.win.phoneRinger.answer('vector');
        await w.advance(100);
        beat();
        await w.advance(1000);
        if (held) assert.equal(w.win.phoneRinger.current().state, 'held');
        knocked = false;
        await w.advance(1500);
        assert.equal(w.fw.currentMinigame.params.npcId, 'vector', 'the answered call opened');
        assert.equal(starts('beat'), 0);
        endCall(w);
        await w.advance(3000);
        assert.equal(starts('beat'), 1, 'then the scene, once');
    });
}

test('a scene that queues during a placed call opens once after it', async () => {
    const phone = await openingCall();
    end(phone);
    assert.equal(w.win.phoneRinger.placeCall('vector', {}), true);
    await w.advance(200);
    beat();
    await w.advance(1000);
    assert.equal(starts('beat'), 0);
    endCall(w);
    await w.advance(3000);
    assert.equal(starts('beat'), 1);
    assert.equal(openings(), 1);
});
