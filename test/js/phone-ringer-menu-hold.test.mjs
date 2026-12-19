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
const cssSrc = readFileSync(join(jsRoot, '../css/phone-ring.css'), 'utf8');
const uiSrc = readFileSync(join(jsRoot, 'minigames/phone-chat/phone-chat-ui.js'), 'utf8');
const uiStubs = `
const displayPhoneLine = (type, text) => ({ type, text }), otherSpeaker = () => null,
  displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '';
const noop = () => {};
const portraitFor = () => ({}), npcDmFields = () => ({}), onAccentColour = noop;
class TTSManager {} class MusicController {} class ChatInfluence {} class PhoneChatConversation {} class InkEngine {}
const hasHiddenChoicesBelow = noop, numberedChoiceText = noop, createBottomPin = () => ({}),
  isPhoneCallMode = () => false, callLabelFor = () => 'Voice call',
  formatCallDuration = () => '0:00', callSubtitle = noop,
  CALL_STATUS_HTML = '', CALL_SPEAKING_HTML = '', CALL_CONTROLS_HTML = '';
`;
const { default: PhoneChatUI } = await import(
    'data:text/javascript;base64,' + Buffer.from(uiStubs + uiSrc.replace(/^import [\s\S]*?;\s*$/gm, '')).toString('base64')
);

const caller = { id: 'caller', displayName: 'Caller One' };
const other = { id: 'other', displayName: 'Other' };
const ringConfig = (extra = {}) => ({
    handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, ...extra,
});

function injectRingCss(w) {
    const style = w.win.document.createElement('style');
    style.textContent = cssSrc;
    w.win.document.head.appendChild(style);
}

function openPhone(w, { thread = 'other', wait = true, ui = false } = {}) {
    const shown = [];
    const mg = {
        _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone',
        gameState: { isActive: true },
        params: { phoneId: 'player_phone', title: 'Phone', npcId: thread || undefined },
        currentNPCId: thread,
        wait,
        chose: false,
        replyBusy: false,
        panel: null,
        shown,
        incomingCallShouldWait() { return this.wait === true; },
        incomingCallHoldChose() { return this.chose === true; },
        incomingCallReplyBusy() { return this.replyBusy === true; },
        showIncomingCall(view) { this.panel = view; shown.push(view); this.ui?.showIncomingCall?.(view); },
        hideIncomingCall() { this.panel = null; this.ui?.hideIncomingCall?.(); },
        callReopenState() { const p = { ...this.params }; delete p._closingForCall; return { params: p, thread: this.currentNPCId || null }; },
    };
    if (ui) {
        injectRingCss(w);
        const host = w.win.document.createElement('div');
        host.className = 'phone-chat-minigame';
        host.innerHTML = `<div class="phone-screen">
            <div class="phone-header" id="phone-status-bar">85%</div>
            <div class="conversation-view">
                <div class="choices-container">
                    <button type="button" class="choice-button" id="hax-choice">Ask HaX</button>
                </div>
            </div>
        </div>`;
        const header = host.querySelector('.phone-header');
        Object.defineProperty(header, 'offsetHeight', { value: 32, configurable: true });
        w.win.document.body.appendChild(host);
        const phoneUi = Object.create(PhoneChatUI.prototype);
        phoneUi.container = host;
        mg.ui = phoneUi;
        mg.host = host;
        mg.choice = host.querySelector('#hax-choice');
    }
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
    assert.match(minigameSrc, /incomingCallReplyBusy\(\) \{/);
    assert.match(minigameSrc, /incomingCallHoldChose\(\)/);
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
        assert.equal(!!phone.panel.menuHold, false, 'full panel while ringing');
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'answered, not opened');
        assert.equal(w.fw.currentMinigame, phone, 'the HaX thread stays open');
        assert.equal(w.calls.started.filter((s) => s.params?.ringerCall).length, 0);
        assert.ok(phone.panel?.connecting, 'Connecting panel, still in the phone');
        assert.equal(phone.panel.menuHold, true, 'collapsed while held for the menu');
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

test('while ringing the in-phone panel stays full; once held it collapses to a strip', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        await ring(w, { disableClose: true });
        const ringing = phone.host.querySelector('.phone-incoming-call');
        assert.ok(ringing, 'full panel while ringing');
        assert.equal(ringing.classList.contains('phone-incoming-call-held'), false);
        assert.equal(ringing.querySelector('.phone-incoming-call-answer')?.textContent, 'Answer');
        assert.equal(ringing.querySelector('.phone-incoming-call-decline'), null, 'forced: no Decline');
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        const strip = phone.host.querySelector('.phone-incoming-call');
        assert.ok(strip.classList.contains('phone-incoming-call-held'), 'collapsed strip');
        assert.match(strip.textContent, /is on the line\. Pick a reply and the call opens\./);
        assert.equal(strip.querySelector('.phone-incoming-call-answer'), null);
        assert.equal(strip.querySelector('.phone-incoming-call-decline'), null, 'forced held: no Hang up');
        const cs = w.win.getComputedStyle(strip);
        assert.equal(cs.pointerEvents, 'none');
        assert.equal(cs.zIndex, '50');
        assert.ok(cs.borderRadius === '0' || cs.borderRadius === '0px', `no radius, got ${cs.borderRadius}`);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*pointer-events:\s*none;/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*z-index:\s*50;/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*border:\s*2px solid/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*border-radius:\s*0;/);
        assert.equal(phone.ui.incomingCallCollapsed(), true);
        assert.equal(phone.ui.incomingCallCoversThread(), false);
    } finally { w.restore(); }
});

test('a HaX choice click goes through while held, then the call opens at the next pause', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        let picked = 0;
        phone.choice.addEventListener('click', () => { picked++; phone.wait = false; });
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.ok(phone.host.querySelector('.phone-incoming-call-held'));
        phone.choice.click();
        assert.equal(picked, 1, 'choice click reached the button');
        await w.advance(SCRIPTED_CALL_START_MS + 400);
        const call = w.fw.currentMinigame;
        assert.ok(call?.params?.ringerCall, 'the call opened after the pause');
        assert.equal(call.params.npcId, 'caller');
        assert.equal(phone.host.querySelector('.phone-incoming-call'), null, 'strip gone with the phone panel');
    } finally { w.restore(); }
});

test('the hold cap still opens the call while the collapsed strip is showing', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.ok(phone.host.querySelector('.phone-incoming-call-held'));
        await w.advance(PHONE_MENU_HOLD_MS + SCRIPTED_CALL_START_MS + 500);
        const call = w.fw.currentMinigame;
        assert.ok(call?.params?.ringerCall, 'opened after the hold limit');
        assert.equal(phone.params._closingForCall, true);
        assert.equal(phone.wait, true, 'the menu was still showing');
    } finally { w.restore(); }
});

test('a non-forced held strip keeps Hang up and still has no Decline', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        await ring(w);
        const ringing = phone.host.querySelector('.phone-incoming-call');
        assert.ok(ringing.querySelector('.phone-incoming-call-decline'), 'Decline while ringing');
        phone.panel.onAnswer();
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        const strip = phone.host.querySelector('.phone-incoming-call-held');
        assert.ok(strip);
        assert.equal(strip.querySelector('.phone-incoming-call-answer'), null);
        const hang = strip.querySelector('button');
        assert.equal(hang?.textContent, 'Hang up');
        assert.equal(w.win.getComputedStyle(hang).pointerEvents, 'auto');
    } finally { w.restore(); }
});

test('after a choice, the held call opens when the reply finishes even if a new menu shows', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        phone.chose = true;
        phone.replyBusy = true;
        phone.wait = true;
        await w.advance(400);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'still held while the reply is typing');
        phone.replyBusy = false;
        phone.wait = true;
        await w.advance(SCRIPTED_CALL_START_MS + 400);
        const call = w.fw.currentMinigame;
        assert.ok(call?.params?.ringerCall, 'opened after the reply, though a new menu is showing');
        assert.equal(call.params.npcId, 'caller');
        assert.equal(phone.wait, true, 'the new menu was still showing');
    } finally { w.restore(); }
});

test('with no choice, the hold cap still applies while the menu stays up', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(phone.chose, false);
        await w.advance(PHONE_MENU_HOLD_MS - 1000);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'still held before the cap');
        await w.advance(SCRIPTED_CALL_START_MS + 1500);
        const call = w.fw.currentMinigame;
        assert.ok(call?.params?.ringerCall, 'opened after the hold limit');
        assert.equal(phone.wait, true, 'the menu was still showing');
        assert.equal(phone.chose, false);
    } finally { w.restore(); }
});

test('the held strip sits below the status bar', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        const strip = phone.host.querySelector('.phone-incoming-call-held');
        const header = phone.host.querySelector('.phone-header');
        assert.ok(strip);
        assert.ok(header);
        assert.equal(strip.style.top, '32px', 'placed at the status bar height');
        assert.notEqual(strip.style.top, '0px');
        assert.match(uiSrc, /header\.offsetHeight/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*border:\s*2px solid/);
        assert.match(cssSrc, /\.phone-incoming-call-held-text \{[^}]*font-family:\s*'GNF'/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*border-radius:\s*0;/);
    } finally { w.restore(); }
});

test('a non-held answered call still shows the full Connecting panel', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { wait: false, ui: true });
        await ring(w);
        phone.panel.onAnswer();
        await w.advance(100);
        assert.equal(w.ringer.stateOf('caller'), 'connected');
        assert.equal(!!phone.panel.menuHold, false);
        const panel = phone.host.querySelector('.phone-incoming-call');
        assert.ok(panel);
        assert.equal(panel.classList.contains('phone-incoming-call-held'), false);
        assert.match(panel.textContent, /Connecting/);
        assert.equal(phone.ui.incomingCallCoversThread(), true);
    } finally { w.restore(); }
});
