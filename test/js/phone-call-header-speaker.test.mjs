// The call header follows a third-party speaker: when Agent HaX cuts in on the Recruiter's
// call, the header shows HaX's headshot and name with "(on the line)"; the caller's own line
// puts the caller back; player and Narrator lines leave it alone.
// Choices coming up leave the header alone (the last line on screen decides); Call ended
// puts the caller back.
// Run with: node test/js/phone-call-header-speaker.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dir = mkdtempSync(join(tmpdir(), 'phone-call-header-test-'));
for (const f of ['phone-call-ui', 'phone-chat-speaker']) {
    writeFileSync(join(dir, `${f}.mjs`), readFileSync(join(js, `${f}.js`), 'utf8'));
}
const { callHeaderState, applyCallHeader, ON_THE_LINE_TEXT, callSubtitle } =
    await import(pathToFileURL(join(dir, 'phone-call-ui.mjs')).href);
const { otherSpeaker, displayPhoneLine } =
    await import(pathToFileURL(join(dir, 'phone-chat-speaker.mjs')).href);

const recruiter = { id: 'recruiter', displayName: 'The Recruiter', avatar: 'assets/npc/avatars/recruiter.png' };
const hax = { id: 'agent_hax', displayName: 'Agent HaX', avatar: 'assets/npc/avatars/hax.png' };
const mute = { id: 'mute_tech', displayName: 'Mute Tech' };   // registered, no headshot
const npcs = [recruiter, hax, mute];
const knownNames = npcs.map(n => n.displayName);
const knownIds = new Map(npcs.map(n => [n.id, n.displayName]));
const resolve = a => `/break_escape/${a}`;

function header() {
    const dom = new JSDOM(`<div class="conversation-info">
        <img class="conversation-avatar" src="/break_escape/assets/npc/avatars/recruiter.png" alt="The Recruiter">
        <span class="npc-name">The Recruiter</span></div>`);
    return dom.window.document.querySelector('.conversation-info');
}

/** Feed one raw call line through the real speaker code and apply it to the header. */
function line(info, rawType, rawText) {
    const shown = displayPhoneLine(rawType, rawText, recruiter);
    const other = shown.type === 'npc' ? otherSpeaker(shown.text, recruiter, knownNames, knownIds) : null;
    const speakerNpc = other ? npcs.find(n => n.displayName === other.name) : null;
    const state = callHeaderState(shown.type, other, speakerNpc);
    applyCallHeader(info, state, resolve);
    return state;
}

const nameOf = info => info.querySelector('.npc-name').textContent;
const srcOf = info => info.querySelector('.conversation-avatar').getAttribute('src');
const tagOf = info => info.querySelector('.npc-on-line')?.textContent ?? null;

test('a caller line keeps the caller header', () => {
    const info = header();
    assert.deepEqual(line(info, 'npc', 'We need to talk.'), { kind: 'caller' });
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/recruiter.png');
    assert.equal(tagOf(info), null);
});

test('a third-party line shows their headshot, name and (on the line)', () => {
    const info = header();
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    assert.equal(nameOf(info), 'Agent HaX');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/hax.png');
    assert.equal(info.querySelector('.conversation-avatar').getAttribute('alt'), 'Agent HaX');
    assert.equal(tagOf(info), ON_THE_LINE_TEXT);
    assert.equal(ON_THE_LINE_TEXT, '(on the line)');
    assert.equal(info.querySelectorAll('.npc-on-line').length, 1);
});

test('a second third-party line does not stack a second tag', () => {
    const info = header();
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    line(info, 'npc', 'Agent HaX: I mean it.');
    assert.equal(info.querySelectorAll('.npc-on-line').length, 1);
});

test('when the caller speaks again the header goes back to the caller', () => {
    const info = header();
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    line(info, 'npc', 'Where did you get this line?');
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/recruiter.png');
    assert.equal(info.querySelector('.conversation-avatar').getAttribute('alt'), 'The Recruiter');
    assert.equal(tagOf(info), null);
    assert.equal(info.dataset.onTheLine, undefined);
});

test('the caller prefixing their own name still counts as the caller', () => {
    const info = header();
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    line(info, 'npc', 'The Recruiter: Ignore that.');
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(tagOf(info), null);
});

test('player and Narrator lines leave the header unchanged', () => {
    const info = header();
    assert.equal(line(info, 'npc', 'You: I will think about it.'), null);
    assert.equal(line(info, 'npc', 'Narrator: The line hisses.'), null);
    assert.equal(nameOf(info), 'The Recruiter');
    line(info, 'npc', 'Agent HaX: Do not sign that.');
    assert.equal(line(info, 'npc', 'You: Who is this?'), null);
    assert.equal(line(info, 'player', 'Who is this?'), null);
    assert.equal(line(info, 'npc', 'Narrator: Static.'), null);
    assert.equal(nameOf(info), 'Agent HaX');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/hax.png');
    assert.equal(tagOf(info), ON_THE_LINE_TEXT);
});

test('a speaker with no headshot keeps the caller portrait but shows their name and (on the line)', () => {
    const info = header();
    line(info, 'npc', 'Mute Tech: Patched in.');
    assert.equal(nameOf(info), 'Mute Tech');
    assert.equal(srcOf(info), '/break_escape/assets/npc/avatars/recruiter.png');
    assert.equal(tagOf(info), ON_THE_LINE_TEXT);
    line(info, 'npc', 'Back with me.');
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(tagOf(info), null);
});

test('an unknown speaker prefix is the caller speaking: the header stays on the caller', () => {
    const info = header();
    const state = line(info, 'npc', 'Stranger: I know your name.');
    assert.deepEqual(state, { kind: 'caller' });
    assert.equal(nameOf(info), 'The Recruiter');
    assert.equal(tagOf(info), null);
    // and the subtitle keeps the whole line under the caller's name
    assert.deepEqual(callSubtitle('npc', 'Stranger: I know your name.', recruiter, null),
        { speaker: 'The Recruiter', text: 'Stranger: I know your name.' });
});

test('the speaker name goes in as text, never markup', () => {
    const info = header();
    applyCallHeader(info, { kind: 'other', name: '<img src=x onerror=alert(1)>', avatar: null }, resolve);
    assert.equal(nameOf(info), '<img src=x onerror=alert(1)>');
    assert.equal(info.querySelectorAll('img').length, 1);
});

test('no header or no state is a no-op', () => {
    assert.doesNotThrow(() => applyCallHeader(null, { kind: 'caller' }, resolve));
    const info = header();
    applyCallHeader(info, null, resolve);
    assert.equal(nameOf(info), 'The Recruiter');
});

// ---------------------------------------------------------------------------------------------
// R1 t7: the real PhoneChatUI glue (_addCallSubtitle -> _followCallSpeaker, addChoices,
// showCallEnded), run on JSDOM with the real speaker, call-ui and headshot modules.
// ---------------------------------------------------------------------------------------------
writeFileSync(join(dir, 'npc-headshot.mjs'), readFileSync(join(here, '../../public/break_escape/js/utils/npc-headshot.js'), 'utf8'));
const uiSrc = readFileSync(join(js, 'phone-chat-ui.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const stubs = `
import { displayPhoneLine, otherSpeaker } from './phone-chat-speaker.mjs';
import { isPhoneCallMode, callLabelFor, formatCallDuration, callSubtitle, callHeaderState, applyCallHeader, CALL_STATUS_HTML, CALL_SPEAKING_HTML, CALL_CONTROLS_HTML } from './phone-call-ui.mjs';
import { headshotCandidates } from './npc-headshot.mjs';
const noop = () => {};
const displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '/break_escape/assets';
const portraitFor = (n) => n, npcDmFields = () => ({}), onAccentColour = noop;
class TTSManager {} class MusicController {} class ChatInfluence { constructor(opts) { this.opts = opts; } } class PhoneChatConversation {} class InkEngine {}
const menuHasKinds = () => false, fillKindButton = () => {};
const choicesNeedGate = () => false, gateContextFor = () => null, gateOf = () => null, applyGate = () => {}, showNudge = () => {}, regate = () => null, labelFor = () => '', applyCost = () => {}, syncInfluenceLabel = () => {};
const hasHiddenChoicesBelow = noop, numberedChoiceText = (t) => t, createBottomPin = () => ({ destroy: noop, pin: noop }),
  escHtml = (s) => s;
`;
writeFileSync(join(dir, 'phone-chat-ui.mjs'), stubs + uiSrc);
const uidom = new JSDOM('<!doctype html><body></body>');
globalThis.window = uidom.window;
globalThis.document = uidom.window.document;
const PhoneChatUI = (await import(pathToFileURL(join(dir, 'phone-chat-ui.mjs')).href)).default;

const cast = [
    recruiter,
    hax,
    { id: 'agent_0x99', displayName: 'Agent 0x99', avatar: 'assets/npc/avatars/x99.png' },
    { id: 'desk_guard', displayName: 'Desk Guard', spriteSheet: 'guard_sprite' },   // no avatar: derive
    { id: 'night_porter', displayName: 'Night Porter' },   // no avatar, no sprite: nothing to show
];
const placeholderCaller = { id: 'ghost', displayName: 'The Ghost' };   // no avatar at all

function ui({ caller = recruiter, callMode = true } = {}) {
    document.body.innerHTML = `<div id="c"><div id="conversation-view"><div class="conversation-header"><div class="conversation-info">
        ${caller.avatar ? `<img class="conversation-avatar" src="/break_escape/${caller.avatar}" alt="${caller.displayName}">`
            : '<div class="conversation-avatar-placeholder">P</div>'}
        <span class="npc-name">${caller.displayName}</span></div></div>
        <div class="messages-container"></div><div class="choices-container"></div></div></div>`;
    const u = Object.create(PhoneChatUI.prototype);
    u.isCallMode = callMode; u.isTerminalTheme = false; u.currentView = 'conversation';
    u.currentNPCId = caller.id;
    u.npcManager = { npcs: new Map(cast.concat([caller]).map(n => [n.id, n])), getNPC(id) { return this.npcs.get(id) || null; } };
    u.elements = {
        conversationHeader: document.querySelector('.conversation-header'),
        conversationView: document.getElementById('conversation-view'),
        messagesContainer: document.querySelector('.messages-container'),
        choicesContainer: document.querySelector('.choices-container'),
    };
    u.syncPanelButtons = () => {}; u.syncSkipHint = () => {}; u.scrollToBottom = () => {};
    u.updateChoicesScrollCue = () => {}; u.stopCallTimer = () => {};
    return u;
}
const hdr = () => document.querySelector('.conversation-info');
const say = (u, text) => u.addMessage('npc', text, false);

test('glue: an id-prefixed line ("agent_0x99:") shows that NPC, caller line puts the caller back', () => {
    const u = ui();
    say(u, 'agent_0x99: Hang up now.');
    assert.equal(nameOf(hdr()), 'Agent 0x99');
    assert.match(srcOf(hdr()), /x99\.png$/);
    assert.equal(tagOf(hdr()), ON_THE_LINE_TEXT);
    say(u, 'As I was saying.');
    assert.equal(nameOf(hdr()), 'The Recruiter');
    assert.equal(tagOf(hdr()), null);
});

test('glue: the display name matches case-insensitively', () => {
    const u = ui();
    say(u, 'AGENT HAX: Do not sign that.');
    assert.equal(nameOf(hdr()), 'Agent HaX');
    assert.match(srcOf(hdr()), /hax\.png$/);
});

test('glue: a third party with no avatar gets a headshot derived from the sprite sheet', () => {
    const u = ui();
    say(u, 'Desk Guard: Evening.');
    assert.equal(nameOf(hdr()), 'Desk Guard');
    assert.equal(srcOf(hdr()), '/break_escape/assets/characters/guard_sprite_headshot.png');
});

test('glue: a derived headshot that fails to load falls back to the caller portrait', () => {
    const u = ui();
    say(u, 'Desk Guard: Evening.');
    const img = hdr().querySelector('.conversation-avatar');
    img.onerror();
    assert.equal(srcOf(hdr()), '/break_escape/assets/npc/avatars/recruiter.png');
});

test('glue: vl1, choices up keep the third party whose line is still on screen', () => {
    // The header must not contradict the last subtitle: the replies still go to the caller's
    // ink, and the "(on the line)" tag already says HaX is a third party on the caller's call.
    const u = ui();
    say(u, 'Agent HaX: Do not sign that.');
    assert.equal(nameOf(hdr()), 'Agent HaX');
    u.addChoices([{ text: 'I will think about it.' }]);
    assert.equal(nameOf(hdr()), 'Agent HaX');
    assert.match(srcOf(hdr()), /hax\.png$/);
    assert.equal(tagOf(hdr()), ON_THE_LINE_TEXT);
    assert.equal(hdr().querySelectorAll('.choice-button').length, 0, 'choices live in their own box');
    assert.equal(document.querySelectorAll('.choices-container .choice-button').length, 1);
});

test('glue: vl1, choices up after a caller line show the caller', () => {
    const u = ui();
    say(u, 'Agent HaX: Do not sign that.');
    say(u, 'Ignore him. Sign it.');
    u.addChoices([{ text: 'I will think about it.' }]);
    assert.equal(nameOf(hdr()), 'The Recruiter');
    assert.equal(tagOf(hdr()), null);
    assert.equal(hdr().dataset.onTheLine, undefined);
});

test('glue: m2, the Call ended freeze shows the caller, never a third party', () => {
    const u = ui();
    document.body.insertAdjacentHTML('beforeend', '<div id="call-status-bar"><span class="call-status-label">ON CALL</span></div>');
    u.elements.callTimer = { textContent: '0:42' };
    say(u, 'Agent HaX: Do not sign that.');
    assert.equal(nameOf(hdr()), 'Agent HaX');
    assert.equal(u.showCallEnded(), true);
    assert.equal(nameOf(hdr()), 'The Recruiter');
    assert.equal(tagOf(hdr()), null);
});

test('glue: m3, a caller with a placeholder div gets an img for the headshot and the placeholder back after', () => {
    const u = ui({ caller: placeholderCaller });
    assert.equal(hdr().querySelector('.conversation-avatar'), null);
    say(u, 'Agent HaX: Do not sign that.');
    assert.match(srcOf(hdr()), /hax\.png$/);
    assert.equal(hdr().querySelector('.conversation-avatar-placeholder'), null);
    say(u, 'Back with me.');
    assert.equal(hdr().querySelector('.conversation-avatar'), null);
    assert.ok(hdr().querySelector('.conversation-avatar-placeholder'));
    assert.equal(nameOf(hdr()), 'The Ghost');
});

test('glue: R2 m-A, placeholder caller then a third party with no headshot: placeholder back, no empty img', () => {
    const u = ui({ caller: placeholderCaller });
    say(u, 'Agent HaX: Do not sign that.');
    assert.ok(hdr().querySelector('.conversation-avatar'));
    say(u, 'Night Porter: Who is this?');
    assert.equal(nameOf(hdr()), 'Night Porter');
    assert.equal(tagOf(hdr()), ON_THE_LINE_TEXT);
    assert.equal(hdr().querySelector('.conversation-avatar'), null);
    assert.ok(hdr().querySelector('.conversation-avatar-placeholder'));
    say(u, 'Back with me.');
    assert.equal(nameOf(hdr()), 'The Ghost');
    assert.ok(hdr().querySelector('.conversation-avatar-placeholder'));
});

test('glue: R2 m-A, placeholder caller and every headshot URL fails: placeholder back, not a broken img', () => {
    const u = ui({ caller: placeholderCaller });
    say(u, 'Desk Guard: Evening.');
    const img = hdr().querySelector('.conversation-avatar');
    assert.ok(img);
    for (let i = 0; i < 5 && img.onerror; i++) img.onerror();
    assert.equal(hdr().querySelector('.conversation-avatar'), null);
    assert.ok(hdr().querySelector('.conversation-avatar-placeholder'));
    assert.equal(nameOf(hdr()), 'Desk Guard');
    say(u, 'Back with me.');
    assert.equal(nameOf(hdr()), 'The Ghost');
    assert.ok(hdr().querySelector('.conversation-avatar-placeholder'));
});

test('glue: R2 t-A, the real onBand hook tints the caller, never a third party on the line', () => {
    const u = ui();
    const onBand = u._social().opts.onBand;
    onBand(2);
    assert.equal(hdr().querySelector('.conversation-avatar').dataset.band, '2');
    say(u, 'Agent HaX: Do not sign that.');
    onBand(3);
    const img = hdr().querySelector('.conversation-avatar');
    assert.equal(img.dataset.band, undefined);
    assert.equal(img.dataset.callerBand, '3');
    say(u, 'Back to business.');
    assert.equal(hdr().querySelector('.conversation-avatar').dataset.band, '3');
});

test('glue: t8, a third party headshot takes no influence band; the caller gets it back', () => {
    const u = ui();
    const img = hdr().querySelector('.conversation-avatar');
    img.dataset.band = '2';
    say(u, 'Agent HaX: Do not sign that.');
    assert.equal(img.dataset.band, undefined);
    say(u, 'Back with me.');
    assert.equal(img.dataset.band, '2');
});

test('glue: m6, the handle and View profile button are hidden by CSS while a third party is on the line', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/phone-chat-minigame.css'), 'utf8');
    assert.match(css, /\.conversation-info\[data-on-the-line\] \.npc-handle,[\s\S]*?\.npc-profile-link\s*\{\s*display:\s*none/);
    assert.match(css, /\.npc-on-line\s*\{[^}]*white-space:\s*nowrap[^}]*flex-shrink:\s*0/);
});

test('glue: outside call mode the header is untouched', () => {
    const u = ui({ callMode: false });
    say(u, 'Agent HaX: Do not sign that.');
    assert.equal(nameOf(hdr()), 'The Recruiter');
    assert.equal(tagOf(hdr()), null);
    assert.equal(u._revertCallHeaderToCaller(), undefined);
});
