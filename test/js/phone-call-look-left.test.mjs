// A voiced call the player ends goes back to the contact list in the same phone. The next thread opened
// there is an ordinary one: no ON CALL bar, its history shown, "Call to talk" offered, nothing voiced.
// The real PhoneChatUI (render and showConversation) with the real call markup, and the minigame's real
// closeConversation, in jsdom. Run with plain node.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

console.log = () => {};
console.warn = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const read = (f) => readFileSync(join(chat, f), 'utf8');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle;

const stubs = `
const displayPhoneLine = (type, text) => ({ type, text }), otherSpeaker = () => null,
  displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '';
const noop = () => {};
const portraitFor = () => ({}), npcDmFields = () => ({}), onAccentColour = noop;
class TTSManager {} class MusicController {} class ChatInfluence { mount() {} } class PhoneChatConversation {} class InkEngine {}
const menuHasKinds = () => false, fillKindButton = () => {};
const choicesNeedGate = () => false, gateContextFor = () => null, gateOf = () => null, applyGate = () => {}, showNudge = () => {}, regate = () => null, labelFor = () => '', applyCost = () => {}, syncInfluenceLabel = () => {};
const hasHiddenChoicesBelow = () => false, numberedChoiceText = (t) => t;
const createBottomPin = () => ({ destroy: noop, pin: noop, markRead: noop, follow: true });
`;
const callUi = read('phone-call-ui.js').replace(/^export /gm, '');
const uiSrc = read('phone-chat-ui.js').replace(/^import [\s\S]*?;\s*$/gm, '');
const mod = await import('data:text/javascript;base64,' + Buffer.from(stubs + callUi + uiSrc).toString('base64'));
const UI = mod.PhoneChatUI || mod.default;

const mgSrc = read('phone-chat-minigame.js');
const body = mgSrc.match(/\n    closeConversation\(\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(body, 'closeConversation found');
const closeConversation = new Function(`return function () {\n${body[1]}\n};`)();

const npcs = {
    hax: { id: 'hax', displayName: 'HaX', voiced: true },
    vector: { id: 'vector', displayName: 'Agent Vector', voiced: true },
};
let ui;
afterEach(() => ui?.stopCallTimer());

function phone(extra = {}) {
    document.body.innerHTML = '<div id="host"></div>';
    const params = { voiced: true, npcId: 'hax', phoneId: 'player_phone', ...extra };
    const npcManager = { getNPC: (id) => npcs[id] || null, getNPCsByPhone: () => [] };
    ui = new UI(document.getElementById('host'), params, npcManager);
    // The social bar is not under test
    ui.mountInfluenceBar = () => {};
    ui.focusIntoPhone = () => {};
    ui.render();
    const mg = {
        ui, params, phoneId: 'player_phone', currentNPCId: 'hax',
        _resetSkip() {}, _flushPendingMessages() {}, _endSocialRun() {}, _emitConversationClosed() {},
        _resetAfterRingerCall() {}, _callUnfinishedNow: () => false, _tellRingerStoryDone() {},
        _completeRingerCallWithBeat() { this.completed = true; },
        _registerWithRinger() { this.registeredAs = this.params.voiced; },
        closeConversation,
    };
    return mg;
}
const $ = (sel) => document.querySelector(sel);

test('a voiced call draws the call screen', () => {
    phone();
    ui.showConversation('hax');
    assert.ok($('.phone-messages-container').classList.contains('phone-call-mode'));
    assert.ok($('#call-status-bar') && $('#call-controls') && $('#phone-skip-slot'));
    assert.ok(ui._callTimer);
});

test('after End, another contact opens as an ordinary thread', async () => {
    const mg = phone();
    ui.showConversation('hax');
    ui.elements.conversationView.classList.add('call-has-choices', 'call-speaking-now');
    mg.closeConversation();
    ui.showConversation('vector');

    assert.equal($('.phone-messages-container').classList.contains('phone-call-mode'), false);
    for (const id of ['call-status-bar', 'call-timer', 'call-caption', 'call-speaking', 'call-controls', 'phone-skip-slot']) {
        assert.equal(document.getElementById(id), null, `#${id} is gone`);
    }
    assert.equal(ui._callTimer, null, 'no call time runs');
    assert.equal(/\bcall-/.test(ui.elements.conversationView.className), false);
    assert.equal(ui.elements.messagesContainer.hasAttribute('aria-live'), false);
    assert.ok($('#back-button'), 'the back arrow is there');
    assert.equal(mg.registeredAs, false, 'a call that comes in now rings inside this phone, as in one opened from the HUD');
    assert.equal(mg.params.voiced, false, 'the thread is not voiced, and the phone no longer counts as on a call');

    await ui.addMessage('npc', 'Old text from Vector.', false);
    assert.equal(document.querySelectorAll('.call-subtitle').length, 0);
    assert.match(ui.elements.messagesContainer.textContent, /Old text from Vector\./);

    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Agent Vector' }, () => {});
    ui.setHomeStubMenu(true);
    assert.match($('.phone-call-hint')?.textContent || '', /Call to talk/);
});

test('after End, the same contact reopens as an ordinary thread too', () => {
    const mg = phone();
    ui.showConversation('hax');
    mg.closeConversation();
    ui.showConversation('hax');
    assert.equal($('#call-status-bar'), null);
    assert.equal(ui.isCallMode, false);
});

test('a ringer call keeps its call screen for the "Call ended" beat', () => {
    const mg = phone({ ringerCall: { id: 'c1' } });
    ui.showConversation('hax');
    mg.closeConversation();
    assert.equal(mg.completed, true);
    assert.equal(mg.registeredAs, undefined);
    assert.equal(ui.isCallMode, true);
    assert.ok($('#call-status-bar'));
    assert.equal(mg.params.voiced, true);
});

test('the terminal look is left alone: its voiced call has no call screen to take down', () => {
    const mg = phone({ theme: 'terminal' });
    ui.showConversation('hax');
    mg.closeConversation();
    assert.equal(mg.params.voiced, true);
    assert.ok($('#phone-skip-slot'), 'the Skip slot in its header stays');
    assert.ok($('.phone-messages-container').classList.contains('phone-terminal-theme'));
});
