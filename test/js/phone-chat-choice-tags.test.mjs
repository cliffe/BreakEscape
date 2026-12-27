// A tagged phone menu keeps its tags, and so its kind icons, when its choices are rebuilt: a
// thread re-run on reopen (reopenWithCurrentGlobals), a plain restore, and a live refresh while
// the thread is open (reevaluateChoicesLive). Real InkEngine, PhoneChatConversation and
// PhoneChatUI.addChoices over test/js/fixtures/phone_choice_tags.ink.
// Run with: node test/js/phone-chat-choice-tags.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

if (!process.env.RT_DEBUG) for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const inert = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : inert()),
    apply: () => inert(), construct: () => inert()
});
globalThis.AudioContext = window.AudioContext = function () { return inert(); };
globalThis.Audio = window.Audio = function () { return inert(); };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: PhoneChatConversation } = await imp('minigames/phone-chat/phone-chat-conversation.js');
const { default: PhoneChatUI } = await imp('minigames/phone-chat/phone-chat-ui.js');
const json = readFileSync(join(here, 'fixtures/phone_choice_tags.json'), 'utf8').replace(/^\uFEFF/, '');

const SHUT = [['Question.', 'ask'], ['Plain.', null], ['Bye.', 'leave']];
const OPEN = [['Gated.', 'show'], ...SHUT];

/** A conversation resting on the hub with gate false. */
function resting() {
    window.gameState = { globalVariables: { gate: false } };
    const engine = new InkEngine('hax');
    engine.loadStory(json);
    const conv = Object.create(PhoneChatConversation.prototype);
    Object.assign(conv, { npcId: 'hax', npcManager: { getNPC: () => ({ id: 'hax' }) }, engine, storyLoaded: true, storyEnded: false });
    engine.goToKnot('hub');
    engine.continue();
    conv.recordChoiceGlobals();
    return conv;
}

const sync = (s) => { s.variablesState.gate = window.gameState.globalVariables.gate; };

/** Draw with the real phone UI and read back [text, kind, has icon] per button. */
function drawn(choices) {
    const ui = Object.create(PhoneChatUI.prototype);
    ui.elements = { choicesContainer: document.createElement('div'), conversationView: document.createElement('div') };
    ui.isCallMode = false;
    for (const k of ['syncPanelButtons', 'scrollToBottom', 'updateChoicesScrollCue', 'syncSkipHint']) ui[k] = () => {};
    ui.addChoices(choices);
    return [...ui.elements.choicesContainer.querySelectorAll('button')]
        .map((b) => [b.dataset.text, b.dataset.kind || null, !!b.querySelector('img.choice-kind-icon')]);
}
const rows = (menu) => menu.map(([text, kind]) => [text, kind, !!kind]);
const check = (choices, menu) => {
    assert.deepEqual(choices.map((c) => c.index), menu.map((_, i) => i));
    assert.deepEqual(choices.map((c) => c.tags), menu.map(([, kind]) => (kind ? [`kind:${kind}`] : [])));
    assert.deepEqual(drawn(choices), rows(menu));
};

test('reopen: the re-run menu keeps its tags and icons', () => {
    const conv = resting();
    window.gameState.globalVariables.gate = true;
    const reopen = conv.reopenWithCurrentGlobals(sync, { homeKnot: 'hub' });
    assert.equal(reopen.renavigated, true);
    check(reopen.result.choices, OPEN);
});

test('reopen with nothing changed: the restored state still carries the tags', () => {
    const conv = resting();
    conv.engine.story.state.LoadJson(conv.engine.story.state.ToJson());
    assert.equal(conv.reopenWithCurrentGlobals(sync, { homeKnot: 'hub' }).renavigated, false);
    check(conv.engine.currentChoices, SHUT);
});

test('live refresh: the redrawn menu keeps its tags and icons', () => {
    const conv = resting();
    window.gameState.globalVariables.gate = true;
    const res = conv.reevaluateChoicesLive(sync);
    assert.equal(res.status, 'refreshed');
    check(res.choices, OPEN);
});
