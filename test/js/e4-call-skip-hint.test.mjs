// E4: a voiced call shows the skip hint from its first line, not only after a first press.
// UI-level: the call screen's hint is armed when a clip starts, stays across the gaps between
// lines, says "press again" after a counted press, and is gone at choices, skip-all and a batch
// reset. The terminal look keeps its own hint; a text-only call never gets one.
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
  CALL_STATUS_HTML = '', CALL_SPEAKING_HTML = '', CALL_CONTROLS_HTML = '';
`;
const uiSrc = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const uiMod = await import(dataUrl(uiStubs + uiSrc));
const UI = uiMod.PhoneChatUI || uiMod.default;

function rig({ terminal = false, callMode = true } = {}) {
    document.body.innerHTML = '<div id="host"><div class="phone-screen"><div id="choices-container"></div></div></div>';
    const ui = Object.create(UI.prototype);
    ui.isTerminalTheme = terminal;
    ui.isCallMode = callMode;
    ui.currentView = 'conversation';
    ui.container = document.getElementById('host');
    ui.elements = { choicesContainer: document.getElementById('choices-container') };
    return ui;
}
const hint = () => document.querySelector('.phone-voice-skip-hint');

test('e4a: the hint is up on the first voiced line, before any press', () => {
    const ui = rig();
    assert.equal(hint(), null, 'nothing before the call speaks');
    ui.setCallSpeaking(true);
    assert.ok(hint() && !hint().hidden, 'hint shown with the first clip');
    assert.equal(hint().textContent, uiMod.skipHintText());
    assert.match(hint().textContent, /skip/i);
});

test('e4b: it stays through the gap and the later lines', () => {
    const ui = rig();
    ui.setCallSpeaking(true);
    ui.setCallSpeaking(false);          // gap between two lines
    assert.equal(hint().hidden, false, 'still up between lines');
    ui.setPaceActive(true);
    assert.equal(hint().hidden, false);
    ui.setCallSpeaking(true);           // a later line
    assert.equal(hint().hidden, false, 'still up on a later line');
    assert.equal(hint().textContent, uiMod.skipHintText());
});

test('e4c: after a counted press it says press again; a batch reset clears it', () => {
    const ui = rig();
    ui.setCallSpeaking(true);
    ui.setVoiceSkipHint(true);
    assert.equal(hint().textContent, uiMod.voiceSkipAgainText());
    assert.equal(hint().hidden, false);
    ui.setVoiceSkipHint(false);         // skip-all or batch reset
    assert.equal(hint().hidden, true);
    ui.setCallSpeaking(false);
    assert.equal(hint().hidden, true, 'a spent batch stays quiet until the next clip');
    ui.setCallSpeaking(true);           // next batch, first clip
    assert.equal(hint().hidden, false);
    assert.equal(hint().textContent, uiMod.skipHintText(), 'back to the plain wording');
});

test('e4d: not shown on a choice screen', () => {
    const ui = rig();
    ui.setCallSpeaking(true);
    const b = document.createElement('button');
    b.className = 'choice-button';
    ui.elements.choicesContainer.appendChild(b);
    ui.setCallSpeaking(false);
    assert.equal(hint().hidden, true, 'hidden while choices are up');
    ui.setCallSpeaking(true);
    assert.equal(hint().hidden, true, 'a clip over choices (outcome line) does not bring it back');
    // a pick starts the next batch: the reset disarms, so only the next clip brings it back
    b.remove();
    ui.setVoiceSkipHint(false);
    assert.equal(hint().hidden, true, 'choices gone and nothing playing: quiet');
    ui.setCallSpeaking(true);
    assert.equal(hint().hidden, false, 'the next batch shows it again');
});

test('e4e: hidden under an overlay panel', () => {
    const ui = rig();
    ui.setCallSpeaking(true);
    ui.setOverlayOpen(true);
    assert.equal(hint().hidden, true);
    ui.setOverlayOpen(false);
    assert.equal(hint().hidden, false);
});

test('e4f: the terminal look and a non-call thread make no call-screen hint', () => {
    rig({ terminal: true }).setCallSpeaking(true);
    assert.equal(hint(), null, 'terminal has its own hint');
    rig({ callMode: false }).setCallSpeaking(true);
    assert.equal(hint(), null, 'not a call screen');
});
