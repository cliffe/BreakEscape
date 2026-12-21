// Chat-close cluster (backlog Engine and UI line 81): a phone call whose ink diverts into the contact's
// home knot (the text thread's menu, where voicing stops) used to stay on the call screen with the
// home choices showing. It now ends through the normal hang-up path (the "Call ended" beat), and the
// thread underneath rests on its home knot. A call that stays in its own knots, a text thread and a call
// whose start knot is the home knot are unchanged.
// Drives the real PhoneChatMinigame._presentOutput on a stub instance (as phone-call-exit-read-hold does).
// Run with: node test/js/phone-call-home-knot-ends.test.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

console.log = () => {};
console.warn = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const lock = await import(dataUrl(readFileSync(join(chat, 'phone-call-lock.js'), 'utf8')));
const docListeners = [];
globalThis.window = { eventDispatcher: null, dismissPhoneHitNotice() {}, phoneRinger: null };
globalThis.document = {
    body: {}, documentElement: {},
    addEventListener(type, fn) { docListeners.push({ type, fn }); },
    removeEventListener(type, fn) { const k = docListeners.findIndex((l) => l.fn === fn); if (k >= 0) docListeners.splice(k, 1); }
};
globalThis.__stubs = { lock };
const header = `
const S = globalThis.__stubs;
const { phoneCloseLocked, phoneEscapeAction, FORCED_CALL_END_CLOSE_MS, TERMINAL_CALL_END_READ_MS } = S.lock;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}),
  classifyPhoneLine = (type, text) => (/^You: /.test(text) ? { type: 'player', text: text.slice(5) } : { type, text }),
  displayPhoneLine = () => ({}), phoneStepLines = (t) => (t ? [t] : []), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = (p) => !!p && p.voiced === true,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = () => 'hub', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({}), placeCallFromTags = () => ({ found: false }),
  openModalCount = () => 0;
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const mod = await import(dataUrl(header + src));
const { PhoneChatMinigame, exitLineReadMs, exitHoldMs, EXIT_READ_MAX_MS, lastSpokenIndex } = mod;



/** A stub call at a choice point: the story's first choice comes from `knot`. */
function call({ knot, ringer = true, callKnots = ['hax_call'], choices = 2 } = {}) {
    const state = { beats: [], exits: 0, choicesShown: 0, saved: 0 };
    const i = Object.create(PhoneChatMinigame.prototype);
    i.params = ringer ? { ringerCall: { id: 'c1' }, voiced: true } : {};
    i.gameState = { isActive: true };
    i.currentNPCId = 'hax';
    const story = { canContinue: false, currentChoices: Array.from({ length: choices }, () => ({ sourcePath: `${knot}.0.c-0` })) };
    i.conversation = { engine: { story }, callKnots: new Set(callKnots), storyJson: {} };
    i.ui = { addChoices() { state.choicesShown++; }, syncPanelButtons() {}, setCallSpeaking() {} };
    i.npcManager = { getNPC: () => ({ id: 'hax' }), getConversationHistory: () => [] };
    i.saveStoryState = () => { state.saved++; };
    i._exitRingerCall = () => { state.exits++; };
    return { i, state, result: { choices: story.currentChoices, canContinue: false, hasEnded: false } };
}

test('a call that rests on the home knot hangs up through the normal exit path', async () => {
    const { i, state, result } = call({ knot: 'hub' });
    await i._presentOutput([], [], result);
    assert.equal(state.exits, 1, '_exitRingerCall ran (the "Call ended" beat)');
    assert.equal(state.choicesShown, 0, 'the home menu is not put up on the call screen');
});

test('a call that stays in its own knots keeps its choices', async () => {
    const { i, state, result } = call({ knot: 'hax_call' });
    await i._presentOutput([], [], result);
    assert.equal(state.exits, 0);
    assert.equal(state.choicesShown, 1);
});

test('a text thread (not a ringer call) on its home knot is left alone', async () => {
    const { i, state, result } = call({ knot: 'hub', ringer: false });
    await i._presentOutput([], [], result);
    assert.equal(state.exits, 0);
    assert.equal(state.choicesShown, 1);
});

test('a call whose own knots include the home knot is left alone', async () => {
    const { i, state, result } = call({ knot: 'hub', callKnots: ['hub'] });
    await i._presentOutput([], [], result);
    assert.equal(state.exits, 0);
    assert.equal(state.choicesShown, 1);
});
