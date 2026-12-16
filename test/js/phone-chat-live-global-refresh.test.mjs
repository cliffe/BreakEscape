// A global that changes while the phone thread is open and resting on choices must reach the
// choices: m06 game 127, HaX's hub was drawn with ready_to_extract false, the mapping then set it
// (and texted "That's both calls made"), and "I'm done here. Bring me in." showed only after the
// player picked another choice. Uses the real compiled m06 HaX ink, the real PhoneChatConversation
// re-run (reopenWithCurrentGlobals) and the real PhoneChatMinigame methods.
// Run with: node --test test/js/phone-chat-live-global-refresh.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const chat = join(root, 'public/break_escape/js/minigames/phone-chat');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const inkJson = readFileSync(join(root, 'scenarios/m06_follow_the_money/ink/m06_phone_agent_0x99.json'), 'utf8').replace(/^﻿/, '');
console.log = () => {};
console.warn = () => {};

const dir = mkdtempSync(join(tmpdir(), 'phone-live-global-refresh-'));
for (const f of ['phone-chat-speaker', 'phone-chat-conversation']) {
    let s = readFileSync(join(chat, `${f}.js`), 'utf8');
    s = s.replace(/'\.\/phone-chat-speaker\.js'/g, "'./phone-chat-speaker.mjs'");
    writeFileSync(join(dir, `${f}.mjs`), s);
}
const PhoneChatConversation = (await import(pathToFileURL(join(dir, 'phone-chat-conversation.mjs')).href)).default;

const header = `
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {} class PhoneChatConversation {}
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}), classifyPhoneLine = () => ({}),
  displayPhoneLine = () => ({}), phoneStepLines = (t) => (t && t.trim() ? [t] : []), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = () => false,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(),
  callStartKnots = () => new Set(), callHomeKnot = (npc) => String(npc?.homeKnot || 'start'), deliveryFromTags = () => null,
  resolvePhoneApp = () => ({}), npcDmFields = () => ({}), profileLaunch = () => ({}),
  menuShouldLapse = () => false, KEEP_OPEN_TAG = 'keep_open', isKeepOpenTag = () => false;
function noop() {}
`;
// MINIGAME_SRC lets the red run point at the pre-fix file
const src = readFileSync(process.env.MINIGAME_SRC || join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import('data:text/javascript;base64,' + Buffer.from(header + src).toString('base64'));

const EXIT = "I'm done here. Bring me in.";
const texts = (story) => story.currentChoices.map((c) => c.text);

/** HaX's phone resting on the hub with ready_to_extract still false in the story, as drawn. */
function setup({ buttons = true } = {}) {
    const globals = { ready_to_extract: false };
    globalThis.window = {
        gameState: { globalVariables: globals },
        npcConversationStateManager: {
            syncGlobalVariablesToStory(story) {
                for (const [k, v] of Object.entries(globals)) {
                    if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v;
                }
            },
        },
    };
    const story = new Story(inkJson);
    story.ChoosePathString('hub');
    while (story.canContinue) story.Continue();
    const npc = { id: 'hax', homeKnot: 'hub', currentKnot: 'hub', lastEnteredKnot: 'hub' };
    const rows = [{ type: 'npc', text: 'Remind me', timed: true }];
    const npcManager = { getNPC: () => npc, getConversationHistory: () => rows };
    const conv = Object.create(PhoneChatConversation.prototype);
    Object.assign(conv, { npcId: 'hax', npcManager, storyLoaded: true, engine: { story, goToKnot: (k) => story.ChoosePathString(k) } });
    conv.getCurrentState = () => ({ choices: story.currentChoices.map((c) => ({ text: c.text, index: c.index })), canContinue: story.canContinue, hasEnded: false });
    const drawn = [];
    const inst = Object.create(PhoneChatMinigame.prototype);
    Object.assign(inst, { params: {}, currentNPCId: 'hax', isConversationActive: true, npcManager, conversation: conv, saves: 0,
        gameState: { isActive: true } });
    inst.saveStoryState = () => { inst.saves++; };
    inst._presentReopened = (reopen) => { drawn.push(reopen.result.choices.map((x) => x.text)); };
    inst.ui = {
        elements: { choicesContainer: { querySelector: () => (buttons ? {} : null) } },
        clearChoices: () => { drawn.push('clear'); }, addChoices: (c) => { drawn.push(c.map((x) => x.text)); },
    };
    return { inst, story, globals, drawn, npc };
}

test('the hub drawn before ready_to_extract does not offer the exit', () => {
    const t = setup();
    assert.ok(!texts(t.story).includes(EXIT));
});

test('a global changing while the hub is open redraws the choices with the exit', () => {
    const t = setup();
    t.globals.ready_to_extract = true;
    assert.equal(t.inst.refreshChoicesForGlobals(), true);
    assert.ok(texts(t.story).includes(EXIT), 'the story re-evaluated the gated choice');
    assert.equal(t.drawn[0], 'clear');
    assert.ok(t.drawn[1].includes(EXIT), 'and the player sees it');
    assert.equal(t.inst.saves, 1);
});

test('nothing changed: the choices are left alone', () => {
    const t = setup();
    assert.equal(t.inst.refreshChoicesForGlobals(), false);
    assert.deepEqual(t.drawn, []);
});

test('mid-choice, in a call, at an ending question or with no buttons up: left alone', () => {
    for (const [label, tweak, opts] of [
        ['handling a choice', (t) => { t.inst._handlingChoice = true; }, {}],
        ['ending question', (t) => { t.inst._endingAsking = true; }, {}],
        ['ringer call', (t) => { t.inst.params = { ringerCall: true }; }, {}],
        ['no choice buttons', () => {}, { buttons: false }],
    ]) {
        const t = setup(opts);
        tweak(t);
        t.globals.ready_to_extract = true;
        assert.equal(t.inst.refreshChoicesForGlobals(), false, label);
        assert.deepEqual(t.drawn, [], label);
    }
});

test('a text arriving in the open thread refreshes a menu that does not lapse', () => {
    const t = setup();
    t.inst.ui.elements.choicesContainer.querySelector = () => ({});
    t.inst.lapseStaleMenu = () => false;
    t.globals.ready_to_extract = true;
    assert.equal(t.inst.onNewThreadMessage(), true);
    assert.ok(texts(t.story).includes(EXIT));
});

test('the live listener refreshes once per burst of global changes', async () => {
    const t = setup();
    const handlers = {};
    globalThis.window.eventDispatcher = { on: (n, f) => { handlers[n] = f; }, off: (n, f) => { if (handlers[n] === f) delete handlers[n]; } };
    t.inst._watchChoiceGlobals();
    const fire = handlers['global_variable_changed:*'];
    assert.equal(typeof fire, 'function');
    t.inst._watchChoiceGlobals();
    assert.equal(t.inst._choiceWatch, fire, 'one listener per phone');
    t.globals.ready_to_extract = true;
    fire(); fire(); fire();
    assert.deepEqual(t.drawn, [], 'waits for the burst to settle');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(t.drawn.length, 2, 'one redraw');
    assert.ok(t.drawn[1].includes(EXIT));
});
