// Person-chat: every conversation-over path shows the one shared END_PROMPT (touch first: "Tap Close
// or press Space."), and the bottom button reads "Close" on that line and "Skip" again on
// the next line. Video-call mode shares the UI, so it is covered by the same tests.
// Run with: node test/js/person-chat-end-prompt.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const minigameSrc = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');

// ---- the UI, copied into a temp tree with the heavy renderer stubbed (as social-video-call-label does)
const dir = mkdtempSync(join(tmpdir(), 'pc-end-prompt-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/person-chat/person-chat-ui.js', 'minigames/person-chat/person-chat-camera.js', 'minigames/person-chat/more-below.js', 'systems/sprite-breath.js', 'utils/display-dashes.js', 'minigames/helpers/choice-kinds.js', 'minigames/helpers/choice-gate.js', 'minigames/helpers/influence-view.js', 'systems/deduction-strings.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
writeFileSync(join(dir, 'minigames/person-chat/person-chat-portraits.js'),
    'export default class PersonChatPortraits { constructor() {} init() {} }\n');
writeFileSync(join(dir, 'utils/portrait-variants.js'), 'export function portraitFor() { return null; }\n');
mkdirSync(join(dir, 'ui'), { recursive: true });
writeFileSync(join(dir, 'ui/pretext-chrome.js'), 'export class ChatInfluence {}\n');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
console.error = () => {};

const PersonChatUI = (await import(pathToFileURL(join(dir, 'minigames/person-chat/person-chat-ui.js')))).default;

function ui(params = {}) {
    const u = new PersonChatUI(document.createElement('div'), { npc: { id: 'n', displayName: 'N' }, playerData: {}, ...params }, { getNPC: () => null });
    u.elements.root = document.createElement('div');
    u.createMainContent();
    document.body.appendChild(u.elements.root);
    u.revealPortrait = () => {};
    u.updatePortraitForSpeaker = () => {};
    return u;
}
const label = (u) => u.elements.continueButton.querySelector('.person-chat-continue-label').textContent;

test('the button starts as Skip', () => {
    assert.equal(label(ui()), 'Skip');
});

test('the end line sets the button to Close; a new line sets it back to Skip', () => {
    for (const params of [{}, { videoCall: true }]) {
        const u = ui(params);
        u.showDialogue('A line.', 'npc');
        assert.equal(label(u), 'Skip');
        u.setContinueLabel('Close');
        assert.equal(label(u), 'Close');
        u.showDialogue('Another line.', 'npc');
        assert.equal(label(u), 'Skip', 'a new line');
    }
});

test('the label survives showContinueButton re-binding (cloneNode)', () => {
    const u = ui();
    u.setContinueLabel('Close');
    u.showContinueButton(() => {});
    assert.equal(label(u), 'Close');
});

// ---- the minigame: showConversationOverMessage relabels the button, and a pretext call does not
// The minigame needs a browser-ish global scope and ink (as in person-chat-seeded-restart)
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(),
    construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function () { return anything(); };
globalThis.Audio = window.Audio = function () { return anything(); };
globalThis.inkjs = createRequire(import.meta.url)(join(js, '../assets/vendor/ink.js'));
const { PersonChatMinigame, END_PROMPT } = await import(pathToFileURL(join(js, 'minigames/person-chat/person-chat-minigame.js')).href)
;

test('END_PROMPT is exported and names Close and Space', () => {
    assert.equal(END_PROMPT, 'Tap Close or press Space.');
});

test('showConversationOverMessage shows the prompt and relabels the button Close', () => {
    const u = ui();
    u.showDialogue('Last line.', 'npc');
    const self = { _pretext: null, params: {}, ui: u, _conversationOverAt: 0 };
    PersonChatMinigame.prototype.showConversationOverMessage.call(self, END_PROMPT);
    assert.equal(u.elements.dialogueText.textContent, END_PROMPT);
    assert.equal(label(u), 'Close');
    u.showDialogue('Fresh line.', 'npc');
    assert.equal(label(u), 'Skip');
});

test('a pretext call leaves the button alone', () => {
    const u = ui();
    const self = { _pretext: { finished: true, finish() {} }, params: {}, ui: u, _conversationOverAt: 0 };
    PersonChatMinigame.prototype.showConversationOverMessage.call(self, END_PROMPT);
    assert.equal(label(u), 'Skip');
});

// ---- every end path passes the shared string
test('every showConversationOverMessage call passes END_PROMPT (usual end, retalk "exit", "No more dialogue")', () => {
    const calls = [...minigameSrc.matchAll(/this\.showConversationOverMessage\(([^)]*)\)/g)].map((m) => m[1].trim());
    assert.ok(calls.length >= 8, `found ${calls.length} call sites`);
    for (const arg of calls) assert.equal(arg, 'END_PROMPT', arg);
    assert.doesNotMatch(minigameSrc, /Space or ESC/);
    assert.doesNotMatch(minigameSrc, /No more dialogue available/);
    assert.doesNotMatch(minigameSrc, /End of conversation - press/);
});

// ---- touch: a phone player is never told to press a key (m01 touch item 4b)
function withPointer(coarse, fn) {
    const prev = window.matchMedia;
    window.matchMedia = (q) => ({ matches: coarse ? /coarse|hover: none/.test(q) : /fine|hover: hover/.test(q) });
    try { return fn(); } finally { window.matchMedia = prev; }
}

test('on touch the end line says only "Tap Close."; a mouse and keyboard keep END_PROMPT', () => {
    for (const [coarse, want] of [[true, 'Tap Close.'], [false, END_PROMPT]]) {
        const u = ui();
        const self = { _pretext: null, params: {}, ui: u, _conversationOverAt: 0 };
        withPointer(coarse, () => PersonChatMinigame.prototype.showConversationOverMessage.call(self, END_PROMPT));
        assert.equal(u.elements.dialogueText.textContent, want, coarse ? 'touch' : 'keyboard');
        assert.equal(label(u), 'Close');
    }
});
