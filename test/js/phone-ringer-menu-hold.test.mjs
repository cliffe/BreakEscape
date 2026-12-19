// m07: an incoming call must not take over the player's phone while another contact's
// choice menu is showing or a line is still typing. The in-phone ring (row 10) still shows.
// Real phone-ringer-dom.js and phone-ringer.js on the shared jsdom harness.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeWorld, jsRoot } from './phone-ring-harness.mjs';

const AUTO_ANSWER_MS = 6000;
const PHONE_MENU_HOLD_MS = 20000;
const SCRIPTED_CALL_START_MS = 500;
const ringerSrc = readFileSync(join(jsRoot, 'minigames/phone-chat/phone-ringer.js'), 'utf8');
const minigameSrc = readFileSync(join(jsRoot, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');

const caller = { id: 'caller', displayName: 'Caller One' };
const other = { id: 'other', displayName: 'Other' };
const ringConfig = (extra = {}) => ({
    handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, ...extra,
});

function openPhone(w, { thread = 'other', wait = true } = {}) {
    const shown = [];
    const mg = {
        _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone',
        gameState: { isActive: true },
        params: { phoneId: 'player_phone', title: 'Phone', npcId: thread || undefined },
        currentNPCId: thread,
        wait,
        panel: null,
        shown,
        incomingCallShouldWait() { return this.wait === true; },
        showIncomingCall(view) { this.panel = view; shown.push(view); },
        hideIncomingCall() { this.panel = null; },
        callReopenState() { const p = { ...this.params }; delete p._closingForCall; return { params: p, thread: this.currentNPCId || null }; },
    };
    w.fw.currentMinigame = mg;
    w.win.phoneRinger.registerPhone(mg);
    return mg;
}

async function ring(w, extra = {}) {
    w.nm._handleEventMapping('caller', 'room_entered', ringConfig(extra), {});
    await w.advance(300);
}

test('PHONE_MENU_HOLD_MS is 20 s', () => {
    assert.match(ringerSrc, /export const PHONE_MENU_HOLD_MS = 20000;/);
});

test('phone-chat reports a menu or a typing line to the ringer', () => {
    assert.match(minigameSrc, /incomingCallShouldWait\(\) \{/);
    assert.match(minigameSrc, /ui\?\._choicesUp\?\.\(\)/);
    assert.match(minigameSrc, /ui\?\.isTypewriting\?\.\(\)/);
});

test('a forced call rings in the phone and is held while a menu shows on another contact', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        await ring(w, { disableClose: true });
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        assert.ok(phone.panel, 'in-phone ring');
        assert.equal(phone.panel.forced, true);
        assert.equal(phone.panel.onDecline, undefined);
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'answered, not opened');
        assert.equal(w.fw.currentMinigame, phone, 'the HaX thread stays open');
        assert.equal(w.calls.started.filter((s) => s.params?.ringerCall).length, 0);
        assert.ok(phone.panel?.connecting, 'Connecting panel, still in the phone');
    } finally { w.restore(); }
});

test('after the menu clears (a choice, then a pause) the held call connects', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        phone.wait = false;
        await w.advance(SCRIPTED_CALL_START_MS + 400);
        const call = w.fw.currentMinigame;
        assert.ok(call?.params?.ringerCall, 'the call opened');
        assert.equal(call.params.npcId, 'caller');
        assert.equal(phone.params._closingForCall, true);
    } finally { w.restore(); }
});

test('closing the phone lets the held call connect', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        openPhone(w);
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        w.fw.endMinigame(false);
        await w.advance(SCRIPTED_CALL_START_MS + 400);
        const call = w.fw.currentMinigame;
        assert.ok(call?.params?.ringerCall, 'the call opened after the phone closed');
        assert.equal(call.params.npcId, 'caller');
    } finally { w.restore(); }
});

test('a forced call connects after the hold limit even if the menu is still showing', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        await w.advance(PHONE_MENU_HOLD_MS + SCRIPTED_CALL_START_MS + 500);
        const call = w.fw.currentMinigame;
        assert.ok(call?.params?.ringerCall, 'opened after the hold limit');
        assert.equal(phone.params._closingForCall, true);
        assert.equal(phone.wait, true, 'the menu was still showing');
    } finally { w.restore(); }
});

test('a non-forced call answered over a menu is held, then connects after the hold limit', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        await ring(w);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        assert.ok(phone.panel);
        phone.panel.onAnswer();
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(w.fw.currentMinigame, phone);
        await w.advance(PHONE_MENU_HOLD_MS + SCRIPTED_CALL_START_MS + 500);
        const call = w.fw.currentMinigame;
        assert.ok(call?.params?.ringerCall, 'opened after the hold limit');
        assert.equal(phone.wait, true);
    } finally { w.restore(); }
});

test('a non-forced call answered over a menu connects once the menu clears', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        await ring(w);
        phone.panel.onAnswer();
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        phone.wait = false;
        await w.advance(SCRIPTED_CALL_START_MS + 400);
        assert.ok(w.fw.currentMinigame?.params?.ringerCall);
    } finally { w.restore(); }
});

test('the caller\'s own thread does not hold: a forced call still opens over it', async () => {
    const w = makeWorld({ npcs: [caller] });
    try {
        const phone = openPhone(w, { thread: 'caller', wait: true });
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + SCRIPTED_CALL_START_MS + 400);
        assert.ok(w.fw.currentMinigame?.params?.ringerCall, 'own thread is not a different contact');
        assert.equal(phone.params._closingForCall, true);
    } finally { w.restore(); }
});

test('combat still blocks the ring: the call stays queued', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        openPhone(w);
        w.win.playerInCombat = () => true;
        await ring(w, { disableClose: true });
        assert.equal(w.ringer.stateOf('caller'), 'queued');
        assert.equal(w.fw.currentMinigame._sceneType, 'phone-chat');
        assert.ok(!w.fw.currentMinigame.params?.ringerCall);
    } finally { w.restore(); }
});
