// FIX2 (exit-wait proof 2): while a self-closing call holds its last line, the phone says a tap hangs
// up ("Tap to hang up" on touch, "Click or press Enter to hang up" otherwise), in the voice skip hint's
// pixel style, in place of the skip hints; it goes when the hold ends. Real PhoneChatUI on JSDOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

console.log = () => {};
console.warn = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const uiStubs = `
const displayPhoneLine = (type, text) => ({ type, text }), otherSpeaker = () => null,
  displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '';
const noop = () => {};
const portraitFor = () => ({}), npcDmFields = () => ({}), onAccentColour = noop;
class TTSManager {} class MusicController {} class ChatInfluence {} class PhoneChatConversation {} class InkEngine {}
const hasHiddenChoicesBelow = noop, numberedChoiceText = noop, createBottomPin = () => ({ destroy: noop, pin: noop }),
  isPhoneCallMode = () => false, callLabelFor = noop, formatCallDuration = noop, callSubtitle = noop,
  CALL_STATUS_HTML = '', CALL_SPEAKING_HTML = '', CALL_CONTROLS_HTML = '', escHtml = (s) => s;
`;
const uiSrc = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const uiMod = await import(dataUrl(uiStubs + uiSrc));
const { hangUpHintText } = uiMod;
const UI = uiMod.PhoneChatUI || uiMod.default;

function ui({ callMode = true } = {}) {
    document.body.innerHTML = '<div id="c"><div class="phone-screen"><div class="choices-container"></div></div></div>';
    const u = Object.create(UI.prototype);
    u.container = document.getElementById('c');
    u.isCallMode = callMode; u.isTerminalTheme = false; u.currentView = 'conversation';
    u.elements = { choicesContainer: u.container.querySelector('.choices-container') };
    u.incomingCallCoversThread = () => false;
    u.isTypewriting = () => false;
    u.elements.conversationView = u.container;
    return u;
}

test('hangUpHintText: "Tap" on touch, keys and click otherwise', () => {
    const mm = window.matchMedia;
    try {
        window.matchMedia = () => ({ matches: false });
        assert.equal(hangUpHintText(), 'Click or press Enter to hang up');
        window.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });
        assert.equal(hangUpHintText(), 'Tap to hang up');
    } finally { window.matchMedia = mm; }
});

test('setHangUpHint: one pixel-styled hint in place of the Skip button, removed when off', () => {
    const u = ui();
    u.container.querySelector('.phone-screen').appendChild(u._buildSkipSlot());
    const empty = () => u.container.querySelector('#phone-skip-slot').classList.contains('phone-skip-slot--empty');
    u.setCallSpeaking(true);
    assert.equal(empty(), false, 'the Skip button is up during the clip');
    u.setHangUpHint(true);
    const hint = u.container.querySelectorAll('.phone-hangup-hint');
    assert.equal(hint.length, 1);
    assert.ok(hint[0].classList.contains('phone-voice-skip-hint'), 'the voice skip hint style (GNF, 2px border, no radius)');
    assert.equal(hint[0].textContent, hangUpHintText());
    assert.equal(hint[0].children.length, 0, 'text only');
    assert.equal(empty(), true, 'the Skip slot is empty: a press now hangs up');
    u.setHangUpHint(true);
    assert.equal(u.container.querySelectorAll('.phone-hangup-hint').length, 1, 'no duplicate');
    u.setHangUpHint(false);
    assert.equal(u.container.querySelectorAll('.phone-hangup-hint').length, 0, 'removed');
    assert.equal(empty(), false, 'Skip back to its own rule');
});

test('setHangUpHint works without a call screen (thread or terminal look)', () => {
    const u = ui({ callMode: false });
    u.setHangUpHint(true);
    assert.equal(u.container.querySelector('.phone-screen .phone-hangup-hint')?.textContent, hangUpHintText());
    u.setHangUpHint(false);
    assert.equal(u.container.querySelector('.phone-hangup-hint'), null);
});
