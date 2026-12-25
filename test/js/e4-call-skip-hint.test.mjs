// E4: a voiced call offers Skip from its first line, not only after a first press.
// UI-level: the Skip button in the call bar's slot fills when a clip starts, stays across the gaps
// between lines of a batch, reads "Skip all" after a counted press, and empties (the slot stays) at
// choices, under an overlay and after a batch reset. A thread that is not a call makes no slot.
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

function rig({ terminal = false, callMode = true, slot = true } = {}) {
    document.body.innerHTML = '<div id="host"><div class="phone-screen"><div id="choices-container"></div></div></div>';
    const ui = Object.create(UI.prototype);
    ui.isTerminalTheme = terminal;
    ui.isCallMode = callMode;
    ui.currentView = 'conversation';
    ui.container = document.getElementById('host');
    ui.elements = { choicesContainer: document.getElementById('choices-container') };
    if (slot) ui.container.querySelector('.phone-screen').appendChild(ui._buildSkipSlot());
    return ui;
}
const slotEl = () => document.getElementById('phone-skip-slot');
const empty = () => slotEl().classList.contains('phone-skip-slot--empty');
const label = () => slotEl().querySelector('.phone-skip-label').textContent;

test('e4a: Skip is up on the first voiced line, before any press', () => {
    const ui = rig();
    assert.equal(empty(), true, 'nothing before the call speaks');
    ui.setCallSpeaking(true);
    assert.equal(empty(), false, 'shown with the first clip');
    assert.equal(label(), uiMod.SKIP_LABEL);
    assert.match(label(), /skip/i);
});

test('e4b: it stays through the gap and the later lines', () => {
    const ui = rig();
    ui.setSkipBatch(true);              // as _beginBatch does
    ui.setCallSpeaking(true);
    ui.setCallSpeaking(false);          // gap between two lines
    assert.equal(empty(), false, 'still up between lines');
    ui.setPaceActive(true);
    assert.equal(empty(), false);
    ui.setCallSpeaking(true);           // a later line
    assert.equal(empty(), false, 'still up on a later line');
    assert.equal(label(), uiMod.SKIP_LABEL);
});

test('e4c: after a counted press it says Skip all; a batch reset clears it', () => {
    const ui = rig();
    ui.setSkipBatch(true);
    ui.setCallSpeaking(true);
    ui.setVoiceSkipHint(true);
    assert.equal(label(), uiMod.SKIP_ALL_LABEL);
    assert.equal(empty(), false);
    ui.setCallSpeaking(false);
    ui.setSkipBatch(false); ui.setVoiceSkipHint(false);   // as _resetSkip does
    assert.equal(empty(), true, 'a spent batch stays quiet until the next clip');
    ui.setSkipBatch(true);
    ui.setCallSpeaking(true);           // next batch, first clip
    assert.equal(empty(), false);
    assert.equal(label(), uiMod.SKIP_LABEL, 'back to the plain wording');
});

test('e4d: empty on a choice screen, except while an outcome line plays', () => {
    const ui = rig();
    ui.setCallSpeaking(true);
    const b = document.createElement('button');
    b.className = 'choice-button';
    ui.elements.choicesContainer.appendChild(b);
    ui.setCallSpeaking(false);
    assert.equal(empty(), true, 'empty while choices are up');
    ui.setCallSpeaking(true);
    assert.equal(empty(), false, 'a clip over choices (outcome line) can be skipped');
    ui.setCallSpeaking(false);
    assert.equal(empty(), true);
    b.remove();
    ui.setVoiceSkipHint(false);
    assert.equal(empty(), true, 'choices gone and nothing playing: quiet');
    ui.setCallSpeaking(true);
    assert.equal(empty(), false, 'the next batch shows it again');
});

test('e4e: empty under an overlay panel, the slot stays', () => {
    const ui = rig();
    ui.setCallSpeaking(true);
    const slot = slotEl();
    ui.setOverlayOpen(true);
    assert.equal(empty(), true);
    assert.ok(slotEl() === slot, 'the slot keeps its place');
    ui.setOverlayOpen(false);
    assert.equal(empty(), false);
});

test('e4f: a thread with no slot gets no call-screen hint or button from a clip', () => {
    for (const opts of [{ terminal: true, callMode: false }, { callMode: false }]) {
        rig({ ...opts, slot: false }).setCallSpeaking(true);
        assert.equal(slotEl(), null);
        assert.equal(document.querySelector('.phone-voice-skip-hint'), null);
        assert.equal(document.querySelector('button'), null);
    }
});
