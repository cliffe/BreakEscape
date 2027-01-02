// m07: an incoming call must not take over the player's phone while another contact's
// choice menu is showing or a line is still typing. The in-phone ring (row 10) still shows.
// Real phone-ringer-dom.js and phone-ringer.js on the shared jsdom harness.
import './helpers/phaser-alive-fs.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeWorld, jsRoot } from './phone-ring-harness.mjs';

const AUTO_ANSWER_MS = 6000;
const PHONE_MENU_HOLD_MS = 20000;
const SCRIPTED_CALL_START_MS = 500;
const HIT_QUIET_MS = 4000;
const HELD_STRIP = /is on the line\. Pick a reply, or wait, and the call opens\./;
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

const mgHeader = `
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}), classifyPhoneLine = () => ({}),
  displayPhoneLine = () => ({}), phoneStepLines = () => [], choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = () => false,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({}), phoneCloseLocked = () => false, phoneEscapeAction = () => 'close',
  FORCED_CALL_END_CLOSE_MS = 0, TERMINAL_CALL_END_READ_MS = 0, placeCallFromTags = noop, startRingback = noop,
  DIAL_MS = 0, RING_OUT_MS = 0, NO_ANSWER_BEAT_MS = 0, openModalCount = () => 0, displayDashes = (s) => s,
  escapeHtml = (s) => s, threadSpeaks = () => false, savedCallPositionFinished = () => false,
  pushSetGlobalsToStory = noop, isVerdictTag = () => false, pushDeductionGlobalsToStory = noop,
  menuShouldLapse = () => false, KEEP_OPEN_TAG = 'keep_open', isKeepOpenTag = () => false;
function noop() {}
`;
const { PhoneChatMinigame } = await import(
    'data:text/javascript;base64,' + Buffer.from(mgHeader + minigameSrc.replace(/^import [\s\S]*?;\s*$/gm, '')).toString('base64')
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
            <div class="contact-list-view" style="display: none;">
                <div class="contact-list-header">Messages</div>
                <div class="contact-list"></div>
            </div>
            <div class="conversation-view" style="display: flex;">
                <div class="conversation-header" id="conversation-header">HaX</div>
                <div class="messages-container"></div>
                <div class="choices-container">
                    <button type="button" class="choice-button" id="hax-choice">Ask HaX</button>
                </div>
            </div>
        </div>`;
        const header = host.querySelector('.phone-header');
        Object.defineProperty(header, 'offsetHeight', { value: 32, configurable: true });
        const convHeader = host.querySelector('.conversation-header');
        Object.defineProperty(convHeader, 'offsetHeight', { value: 40, configurable: true });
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

test('a non-forced call answered over a menu opens at once', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        await ring(w);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        assert.ok(phone.panel);
        phone.panel.onAnswer();
        await w.advance(SCRIPTED_CALL_START_MS + 400);
        assert.ok(w.fw.currentMinigame?.params?.ringerCall, 'the call opened');
        assert.equal(phone.params._closingForCall, true);
        assert.equal(phone.wait, true, 'the menu was still showing');
    } finally { w.restore(); }
});

test('a non-forced call answered while a line types connects once it ends', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        phone.replyBusy = true;
        await ring(w);
        phone.panel.onAnswer();
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(phone.panel.typingOnly, true);
        phone.replyBusy = false;
        await w.advance(SCRIPTED_CALL_START_MS + 400);
        assert.ok(w.fw.currentMinigame?.params?.ringerCall);
        assert.equal(phone.wait, true, 'the menu did not hold it');
    } finally { w.restore(); }
});

test('a call the player answered, cut by a hit, is protected again when it rings and answers itself', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        let phone = openPhone(w);
        await ring(w, { disableClose: true });
        phone.panel.onAnswer();
        await w.advance(SCRIPTED_CALL_START_MS + 400);
        assert.ok(w.fw.currentMinigame?.params?.ringerCall, 'player answered: opened over the menu');
        phone.gameState.isActive = false;
        const hitAt = w.win.performance.now();
        w.win.lastPlayerHitAt = () => hitAt;
        w.fw.endMinigame(false);
        await w.advance(100);
        assert.equal(w.ringer.stateOf('caller'), 'queued');
        phone = openPhone(w);
        await w.advance(HIT_QUIET_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'auto-answer waits for the menu');
        assert.equal(w.fw.currentMinigame, phone);
        assert.equal(!!phone.panel.typingOnly, false);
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
        assert.match(strip.textContent, HELD_STRIP);
        assert.equal(strip.querySelector('.phone-incoming-call-answer'), null);
        assert.equal(strip.querySelector('.phone-incoming-call-decline'), null, 'forced held: no Hang up');
        const cs = w.win.getComputedStyle(strip);
        assert.equal(cs.pointerEvents, 'none');
        assert.ok(cs.borderRadius === '0' || cs.borderRadius === '0px', `no radius, got ${cs.borderRadius}`);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*pointer-events:\s*none;/);
        // In flow, the strip drops the base overlay's z-index 50 (R2 t1).
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*z-index:\s*auto;/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*border:\s*2px solid/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*border-radius:\s*0;/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*box-sizing:\s*border-box;/);
        assert.equal(phone.ui.incomingCallCollapsed(), true);
        assert.equal(phone.ui.incomingCallCoversThread(), false);
    } finally { w.restore(); }
});

test('a HaX choice click goes through while held, then the call opens at the next pause', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        phone.choice.addEventListener('click', () => { phone.wait = false; });
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        const strip = phone.host.querySelector('.phone-incoming-call-held');
        assert.ok(strip);
        phone.choice.click();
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
        phone.replyBusy = true;   // an answered call is only held by a typing line
        await ring(w);
        const ringing = phone.host.querySelector('.phone-incoming-call');
        assert.ok(ringing.querySelector('.phone-incoming-call-decline'), 'Decline while ringing');
        phone.panel.onAnswer();
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        const strip = phone.host.querySelector('.phone-incoming-call-held');
        assert.ok(strip);
        assert.equal(strip.querySelector('.phone-incoming-call-held-text').textContent,
            'Caller One is on the line. The call opens when this message ends.');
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

test('the held strip sits below the conversation header, not over it', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        const strip = phone.host.querySelector('.phone-incoming-call-held');
        const status = phone.host.querySelector('.phone-header');
        const convHeader = phone.host.querySelector('.conversation-header');
        const conv = phone.host.querySelector('.conversation-view');
        assert.ok(strip);
        assert.ok(status);
        assert.ok(convHeader);
        assert.equal(strip.previousElementSibling, convHeader, 'following sibling of the conversation header');
        assert.equal(convHeader.nextElementSibling, strip);
        assert.equal(strip.nextElementSibling, phone.host.querySelector('.messages-container'),
            'strip comes before the messages area');
        assert.equal(strip.parentElement, conv);
        const cs = w.win.getComputedStyle(strip);
        assert.notEqual(cs.position, 'absolute', 'in the layout flow, not an overlay');
        assert.equal(cs.position, 'relative');
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*position:\s*relative;/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*border:\s*2px solid/);
        assert.match(cssSrc, /\.phone-incoming-call-held-text \{[^}]*font-family:\s*'GNF'/);
        assert.match(cssSrc, /\.phone-incoming-call\.phone-incoming-call-held \{[^}]*border-radius:\s*0;/);
        assert.match(cssSrc, /\.phone-screen \.conversation-view:has\(> \.phone-incoming-call-held\) \.messages-container \{[^}]*min-height:\s*0;/);
        assert.match(cssSrc, /\.phone-screen \.conversation-view:has\(> \.phone-incoming-call-held\) \.choices-container \{[^}]*flex-shrink:\s*1;/);
        assert.doesNotMatch(uiSrc, /header\.offsetHeight/);
    } finally { w.restore(); }
});

test('hiding the held strip leaves no leftover spacing', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        const conv = phone.host.querySelector('.conversation-view');
        const convHeader = phone.host.querySelector('.conversation-header');
        const messages = phone.host.querySelector('.messages-container');
        assert.ok(phone.host.querySelector('.phone-incoming-call-held'));
        assert.equal(convHeader.nextElementSibling?.classList.contains('phone-incoming-call-held'), true);
        phone.ui.hideIncomingCall();
        assert.equal(phone.host.querySelector('.phone-incoming-call-held'), null);
        assert.equal(phone.host.querySelector('.phone-incoming-call'), null);
        assert.equal(convHeader.nextElementSibling, messages, 'header is followed by messages again');
        assert.equal(conv.style.paddingTop, '');
        assert.equal(conv.style.marginTop, '');
        assert.equal(phone.host.querySelector('.phone-screen').style.paddingTop, '');
    } finally { w.restore(); }
});

test('switching thread and contact list while held keeps the strip in flow', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        phone.ui.elements = {
            contactListView: phone.host.querySelector('.contact-list-view'),
            conversationView: phone.host.querySelector('.conversation-view'),
            conversationHeader: phone.host.querySelector('.conversation-header'),
            messagesContainer: phone.host.querySelector('.messages-container'),
            choicesContainer: phone.host.querySelector('.choices-container'),
        };
        phone.ui.npcManager = { getNPC: (id) => ({ id, displayName: id === 'other' ? 'Other' : id }) };
        phone.ui.populateContactList = () => {};
        phone.ui.updateHeader = () => {};
        phone.ui.focusIntoPhone = () => false;
        phone.ui.syncSkipHint = () => {};
        phone.ui.currentView = 'conversation';
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        const strip = phone.host.querySelector('.phone-incoming-call-held');
        const status = phone.host.querySelector('.phone-header');
        const conv = phone.host.querySelector('.conversation-view');
        const list = phone.host.querySelector('.contact-list-view');
        const convHeader = phone.host.querySelector('.conversation-header');
        assert.equal(strip.previousElementSibling, convHeader);

        phone.ui.showContactList();
        assert.equal(phone.host.querySelector('.phone-incoming-call-held'), strip, 'same strip node');
        assert.equal(strip.previousElementSibling, status, 'below the status bar on the contact list');
        assert.equal(strip.parentElement.classList.contains('phone-screen'), true);
        assert.equal(list.contains(strip), false);

        phone.ui.showConversation('other');
        assert.equal(strip.previousElementSibling, convHeader, 'back under the conversation header');
        assert.equal(strip.parentElement, conv);
        assert.equal(strip.nextElementSibling, phone.host.querySelector('.messages-container'));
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

function realMinigamePhone(w, stub) {
    const inst = Object.create(PhoneChatMinigame.prototype);
    inst._menuHoldChose = false;
    inst._handlingChoice = false;
    inst.ui = {
        incomingCallCollapsed: () => stub.panel?.menuHold === true,
        showIncomingCall: (view) => {
            stub.panel = view;
            stub.shown.push(view);
            stub.ui?.showIncomingCall?.(view);
        },
        hideIncomingCall: () => {
            stub.panel = null;
            stub.ui?.hideIncomingCall?.();
        },
    };
    inst.handleChoice = async () => {};
    stub.showIncomingCall = (view) => inst.showIncomingCall(view);
    stub.hideIncomingCall = () => inst.hideIncomingCall();
    stub.incomingCallHoldChose = () => inst.incomingCallHoldChose();
    stub._real = inst;
    w.win.phoneRinger.registerPhone(stub);
    return inst;
}

test('choosing while held sets the minigame flag; hang up then a new ring is held again', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w, { ui: true });
        const inst = realMinigamePhone(w, phone);
        phone.replyBusy = true;   // an answered call is only held by a typing line
        await ring(w, { once: false });
        phone.panel.onAnswer();
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(phone.panel.menuHold, true);
        await inst._chooseOnce(0);
        assert.equal(inst.incomingCallHoldChose(), true, 'collapsed strip: choice sets the flag');
        phone.panel.onHangUp();
        await w.advance(200);
        assert.equal(inst.incomingCallHoldChose(), false, 'hang up clears the flag');
        assert.equal(w.ringer.stateOf('caller'), null);
        await ring(w, { once: false, knot: 'ring_again' });
        phone.panel.onAnswer();
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'second call held: flag did not survive hang up');
        assert.equal(w.fw.currentMinigame, phone);
        assert.equal(!!w.fw.currentMinigame?.params?.ringerCall, false);
    } finally { w.restore(); }
});

test('a re-ring after the hold cap gets a fresh 20 s menu hold', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        let phone = openPhone(w);
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        await w.advance(PHONE_MENU_HOLD_MS + SCRIPTED_CALL_START_MS + 500);
        assert.ok(w.fw.currentMinigame?.params?.ringerCall, 'opened after the first cap');
        phone.gameState.isActive = false;
        const hitAt = w.win.performance.now();
        w.win.lastPlayerHitAt = () => hitAt;
        w.fw.endMinigame(false);
        await w.advance(100);
        assert.equal(w.ringer.stateOf('caller'), 'queued', 'row 26: forced call requeued after a hit');
        phone = openPhone(w);
        await w.advance(HIT_QUIET_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held', 're-ring held: menu-hold budget was reset');
        assert.equal(phone.panel?.menuHold, true);
        assert.equal(!!w.fw.currentMinigame?.params?.ringerCall, false);
        await w.advance(PHONE_MENU_HOLD_MS - 1000);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'fresh cap still running');
    } finally { w.restore(); }
});

test('the 20 s menu-hold budget pauses while a knock-out blocks opening', async () => {
    const w = makeWorld({ npcs: [caller, other] });
    try {
        const phone = openPhone(w);
        await ring(w, { disableClose: true });
        await w.advance(AUTO_ANSWER_MS + 200);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        await w.advance(3000);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        w.win.playerIsKnockedOut = () => true;
        await w.advance(PHONE_MENU_HOLD_MS + 1000);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'still held while knocked out');
        w.win.playerIsKnockedOut = () => false;
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), 'held', 'budget did not run during the knock-out');
        assert.equal(!!w.fw.currentMinigame?.params?.ringerCall, false);
        assert.equal(phone.wait, true);
        await w.advance(PHONE_MENU_HOLD_MS);
        const call = w.fw.currentMinigame;
        assert.ok(call?.params?.ringerCall, 'opens after the remaining menu-hold time');
    } finally { w.restore(); }
});

test('the real _chooseOnce path sets incomingCallHoldChose only while the strip is collapsed', async () => {
    const inst = Object.create(PhoneChatMinigame.prototype);
    inst._menuHoldChose = false;
    inst._handlingChoice = false;
    inst.handleChoice = async () => {};
    inst.ui = { incomingCallCollapsed: () => true };
    await inst._chooseOnce(0);
    assert.equal(inst.incomingCallHoldChose(), true);

    const idle = Object.create(PhoneChatMinigame.prototype);
    idle._menuHoldChose = false;
    idle._handlingChoice = false;
    idle.handleChoice = async () => {};
    idle.ui = { incomingCallCollapsed: () => false };
    await idle._chooseOnce(0);
    assert.equal(idle.incomingCallHoldChose(), false);

    inst.ui.hideIncomingCall = () => {};
    inst.hideIncomingCall();
    assert.equal(inst.incomingCallHoldChose(), false, 'hideIncomingCall clears the flag');

    inst._menuHoldChose = true;
    inst.ui.showIncomingCall = () => {};
    inst.showIncomingCall({ menuHold: true });
    assert.equal(inst.incomingCallHoldChose(), true, 're-showing the same held strip keeps the flag');
    inst.showIncomingCall({ menuHold: false });
    assert.equal(inst.incomingCallHoldChose(), false, 'a full panel starts the next call unchosen');
});

const repoRoot = join(jsRoot, '../../..');
const layoutCss = ['fonts.css', 'phone-chat-minigame.css', 'phone-ring.css']
    .map((f) => readFileSync(join(repoRoot, 'public/break_escape/css', f), 'utf8')).join('\n')
    .replace(/url\('\.\.\/assets\//g, `url('${pathToFileURL(join(repoRoot, 'public/break_escape/assets')).href}/`);
let layoutBrowser = null;
let layoutSkip = false;
try {
    const { chromium } = await import(pathToFileURL(join(repoRoot, 'node_modules/playwright/index.mjs')));
    layoutBrowser = await chromium.launch();
} catch (e) { layoutSkip = `no browser: ${String(e.message).split('\n')[0]}`; }
after(async () => { if (layoutBrowser) { await layoutBrowser.close(); layoutBrowser = null; } });

const heldLayoutPage = `<!doctype html><html><head><meta charset="utf-8"><style>${layoutCss}</style>
<style>body{margin:0}</style></head><body>
<div class="phone-chat-minigame"><div class="phone-messages-container"><div class="phone-screen">
<div class="phone-header"><div class="signal-bars"><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span></div><div class="battery">85%</div></div>
<div class="conversation-view" id="conversation-view" style="display:flex">
<div class="conversation-header" id="conversation-header"><button class="back-button">←</button><div class="conversation-info"><div class="conversation-avatar-placeholder">M</div><span class="npc-name">Agent HaX</span></div><div class="se-chat-header" style="height:40px;flex:0 0 auto;width:100%"></div></div>
<div class="phone-incoming-call phone-incoming-call-held"><div class="phone-incoming-call-held-text">Marcus Webb is on the line. Pick a reply, or wait, and the call opens.</div></div>
<div class="messages-container" id="messages-container"><div class="message-bubble npc">Line one of the thread with some words.</div><div class="message-bubble npc">Which do you want to ask about?</div></div>
<div class="choices-container" id="choices-container">
<button class="choice-button">Ask about the badge reader logs</button><button class="choice-button">Ask who signed the visitor book</button><button class="choice-button">Ask about the server room door</button><button class="choice-button">That is all for now</button></div>
</div></div></div></div></body></html>`;

test('held strip at 1280x600 with an influence header keeps the last reply on the phone', { skip: layoutSkip }, async () => {
    const p = await layoutBrowser.newPage({ viewport: { width: 1280, height: 600 } });
    try {
        await p.setContent(heldLayoutPage);
        await p.evaluate(() => document.fonts.ready);
        const m = await p.evaluate(() => {
            const screen = document.querySelector('.phone-screen').getBoundingClientRect();
            const choices = document.querySelector('.choices-container');
            const last = [...document.querySelectorAll('.choice-button')].pop();
            last.scrollIntoView({ block: 'nearest' });
            const lastBox = last.getBoundingClientRect();
            const choicesBox = choices.getBoundingClientRect();
            return {
                screenBottom: screen.bottom,
                choicesBottom: choicesBox.bottom,
                lastBottom: lastBox.bottom,
                lastTop: lastBox.top,
            };
        });
        assert.ok(m.choicesBottom <= m.screenBottom + 0.5,
            `choices bottom ${m.choicesBottom} must sit at or above the phone screen ${m.screenBottom}`);
        assert.ok(m.lastBottom <= m.screenBottom + 0.5,
            `last reply bottom ${m.lastBottom} must sit at or above the phone screen ${m.screenBottom}`);
        assert.ok(m.lastTop >= 0, 'last reply is on screen');
    } finally {
        await p.close();
    }
});
