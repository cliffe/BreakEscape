// The "more choices" cue shows only while the reply list really overflows its box (sis02: it showed
// under four choices that fit). The cue row takes height from the list, so the check measures with
// it out of the layout, and runs again on resize.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

console.log = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const stubs = `
const displayPhoneLine = (type, text) => ({ type, text }), otherSpeaker = () => null,
  displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '';
const noop = () => {};
const portraitFor = () => ({}), npcDmFields = () => ({}), onAccentColour = noop;
class TTSManager {} class MusicController {} class ChatInfluence {} class PhoneChatConversation {} class InkEngine {}
const hasHiddenChoicesBelow = (el) => el.scrollTop + el.clientHeight < el.scrollHeight - 2,
  numberedChoiceText = (t, i) => (i + 1) + '. ' + t, createBottomPin = () => ({ destroy: noop, pin: noop }),
  isPhoneCallMode = () => false, callLabelFor = noop, formatCallDuration = noop, callSubtitle = noop,
  CALL_STATUS_HTML = '', CALL_SPEAKING_HTML = '', CALL_CONTROLS_HTML = '';
`;
const src = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const mod = await import(dataUrl(stubs + src));
const UI = mod.PhoneChatUI || mod.default;


// A scroller whose visible height depends on whether the cue row is in the layout, as in the
// phone: the list gives up cueHeight px to the cue while the cue shows.
function makeUi({ contentHeight, boxHeight, cueHeight = 25 }) {
    const state = { cueVisible: false, cueOps: [] };
    const box = {
        scrollTop: 0,
        get scrollHeight() { return Math.max(contentHeight, this.clientHeight); },
        get clientHeight() { return state.cueVisible ? boxHeight - cueHeight : boxHeight; },
        addEventListener() {},
    };
    const cue = { classList: {
        contains: () => state.cueVisible,
        remove: () => { state.cueVisible = false; state.cueOps.push('remove'); },
        toggle: (_, on) => { state.cueVisible = !!on; state.cueOps.push(on ? 'show' : 'hide'); },
    } };
    const ui = Object.create(UI.prototype);
    ui.elements = { choicesContainer: box, choicesMoreCue: cue };
    return { ui, box, state };
}

test('four choices that fit show no cue', () => {
    const { ui, state } = makeUi({ contentHeight: 200, boxHeight: 212 });
    ui.updateChoicesScrollCue();
    assert.equal(state.cueVisible, false);
});

test('choices that overflow show the cue', () => {
    const { ui, state } = makeUi({ contentHeight: 300, boxHeight: 168 });
    ui.updateChoicesScrollCue();
    assert.equal(state.cueVisible, true);
});

test('a cue that only overflows because it took the list height goes away (sis02, four choices)', () => {
    // 200px of choices in a 212px list fit; with the 25px cue row the list is 187px and "overflows"
    const { ui, state } = makeUi({ contentHeight: 200, boxHeight: 212 });
    state.cueVisible = true;                 // stuck on from an earlier measure
    ui.updateChoicesScrollCue();
    assert.equal(state.cueVisible, false);
});

test('a real overflow keeps the cue across repeated checks (no flicker)', () => {
    const { ui, state } = makeUi({ contentHeight: 300, boxHeight: 168 });
    ui.updateChoicesScrollCue();
    ui.updateChoicesScrollCue();
    ui.updateChoicesScrollCue();
    assert.equal(state.cueVisible, true);
});

test('re-checks after a resize: shows when the list shrinks, hides when it grows', () => {
    const { ui, state } = makeUi({ contentHeight: 200, boxHeight: 212 });
    ui.updateChoicesScrollCue();
    assert.equal(state.cueVisible, false);
    const shrunk = makeUi({ contentHeight: 200, boxHeight: 150 });
    shrunk.ui.updateChoicesScrollCue();
    assert.equal(shrunk.state.cueVisible, true);
    shrunk.state.cueVisible = true;
    // grow the list back (rotation): same content now fits
    Object.defineProperty(shrunk.ui.elements.choicesContainer, 'clientHeight', { get: () => 212, configurable: true });
    shrunk.ui.updateChoicesScrollCue();
    assert.equal(shrunk.state.cueVisible, false);
});

test('scrolled to the end, the cue goes (nothing left below)', () => {
    const { ui, box, state } = makeUi({ contentHeight: 300, boxHeight: 168 });
    box.scrollTop = 132;
    ui.updateChoicesScrollCue();
    assert.equal(state.cueVisible, false);
});

test('rendering wires a size observer and a resize listener, and teardown drops them', () => {
    const calls = [];
    globalThis.ResizeObserver = class { constructor(cb) { this.cb = cb; calls.push('new'); } observe() { calls.push('observe'); } disconnect() { calls.push('disconnect'); } };
    const { ui } = makeUi({ contentHeight: 200, boxHeight: 212 });
    const src = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8');
    assert.match(src, /new ResizeObserver\(\(\) => this\.updateChoicesScrollCue\(\)\)/);
    assert.match(src, /addEventListener\('resize', this\._cueOnResize\)/);
    assert.match(src, /removeEventListener\('resize', this\._cueOnResize\)/);
    assert.match(src, /_cueResizeObserver\?\.disconnect/);
    assert.ok(ui);
    delete globalThis.ResizeObserver;
});
