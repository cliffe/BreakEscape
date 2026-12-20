// Esc on an open phone thread goes back to the contact list once and the phone stays open; Esc on the
// list closes it. Two document listeners see the same keydown (the phone's handleKeyPress and the base
// minigame Esc-to-close handler), in either order. The real class is loaded with its imports stubbed.
// Run with: node --test test/js/phone-chat-escape-back.test.mjs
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
const ringConfig = await import(dataUrl(readFileSync(join(chat, 'phone-ring-config.js'), 'utf8')));
const dialMod = await import(dataUrl(readFileSync(join(chat, 'phone-dial.js'), 'utf8')));

globalThis.window = { eventDispatcher: null, dismissPhoneHitNotice() {} };
globalThis.document = { listeners: [], addEventListener(t, f) { this.listeners.push(f); }, removeEventListener(t, f) { this.listeners = this.listeners.filter((x) => x !== f); } };
globalThis.__stubs = {
    history: {},
    lock,
    ringConfig,
    dialMod,
    startRingback: () => ({ stop() { (globalThis.__stubs.ringbackStops = (globalThis.__stubs.ringbackStops || 0) + 1); } }),
    callHomeKnot: (npc) => String(npc?.homeKnot || npc?.currentKnot || 'start').split('.')[0],
};
const noop = () => {};
const header = `
const S = globalThis.__stubs;
const { phoneCloseLocked, phoneEscapeAction, FORCED_CALL_END_CLOSE_MS, TERMINAL_CALL_END_READ_MS } = S.lock;
const callHomeKnot = S.callHomeKnot;
const { placeCallFromTags } = S.ringConfig;
const { DIAL_MS, RING_OUT_MS, NO_ANSWER_BEAT_MS } = S.dialMod;
const startRingback = (...a) => S.startRingback(...a);
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} start() { if (S.baseStart) S.baseStart.call(this); } closeByPlayer() { this.closedByPlayer = true; this.complete(false); } }
class PhoneChatUI {} class PhoneChatHistory { constructor() { Object.assign(this, S.history); } } class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { constructor() {} static stepKnot(story) { return story && story.__knot || null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const attachPretext = async () => null, processGameActionTags = (tags) => { (S.processed = S.processed || []).push(tags); }, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}), classifyPhoneLine = () => ({}),
  displayPhoneLine = () => ({}), phoneStepLines = () => [], choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = (p) => p && p.voiced === true,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({});
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8')
    .replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import(dataUrl(header + src));


// The base handler in base-minigame.js, mirrored (the source check below keeps it honest)
const baseSrc = readFileSync(join(here, '../../public/break_escape/js/minigames/framework/base-minigame.js'), 'utf8');
test('base Esc handler still defers to handleEscapeKey, then closeByPlayer', () => {
    assert.match(baseSrc, /typeof this\.handleEscapeKey === 'function' && this\.handleEscapeKey\(e\)\) return;\s*[\s\S]{0,120}this\.closeByPlayer\(\)/);
});

function make({ ringer = false, forced = false, view = 'conversation' } = {}) {
    const log = { shown: 0, completed: [], closedByPlayer: 0 };
    const inst = Object.create(PhoneChatMinigame.prototype);
    inst.params = { npcId: 'caller', ...(ringer ? { ringerCall: { id: 'c1' } } : {}), ...(forced ? { disableClose: true } : {}) };
    inst.currentNPCId = 'caller';
    inst.npcManager = { getNPC: () => ({ id: 'caller' }), addMessage() {} };
    inst.conversation = null;
    inst.gameState = { isActive: true };
    inst.complete = (ok) => { log.completed.push(ok); inst.gameState.isActive = false; };
    inst.closeByPlayer = () => { log.closedByPlayer++; inst.complete(false); };
    let cur = view;
    inst.ui = { showContactList() { log.shown++; cur = 'contacts'; }, getCurrentView: () => cur, cleanup() {} };
    inst.isConversationActive = view === 'conversation';
    inst._endSocialRun = noop;
    inst._pendingNpcMessages = [];
    inst._saveStoryStateFor = noop;
    window.eventDispatcher = { emit() {} };
    return { inst, log, view: () => cur };
}

// One keydown, delivered to both listeners in the given order (the base one only when it is registered)
function press(inst, order, withBase = true) {
    const ev = { key: 'Escape', preventDefault() {} };
    const phone = () => inst.handleKeyPress(ev);
    const base = () => {
        if (!withBase) return;
        if (typeof inst.handleEscapeKey === 'function' && inst.handleEscapeKey(ev)) return;
        inst.closeByPlayer();
    };
    for (const step of order === 'phone-first' ? [phone, base] : [base, phone]) step();
}

for (const order of ['phone-first', 'base-first']) {
    test(`Esc on a thread (${order}): back to the list once, phone stays open`, () => {
        const { inst, log, view } = make();
        press(inst, order);
        assert.equal(log.shown, 1, 'contact list shown once');
        assert.equal(view(), 'contacts');
        assert.deepEqual(log.completed, [], 'phone not closed');
        assert.equal(log.closedByPlayer, 0);
    });

    test(`Esc on the contact list (${order}): the phone closes`, () => {
        const { inst, log } = make({ view: 'contacts' });
        press(inst, order);
        assert.ok(log.completed.length >= 1 && log.completed.every((v) => v === false), 'phone closed');
        assert.equal(log.shown, 0);
    });

    test(`second Esc after going back closes the phone (${order})`, () => {
        const { inst, log } = make();
        press(inst, order);
        assert.deepEqual(log.completed, []);
        press(inst, order);
        assert.ok(log.completed.length >= 1);
    });
}

test('forced call (disableClose): Esc ignored, no base handler registered', () => {
    const { inst, log } = make({ forced: true });
    press(inst, 'phone-first', false);
    assert.deepEqual(log.completed, []);
    assert.equal(log.shown, 0);
    // and if a base handler were present, the phone still claims the key
    assert.equal(inst.handleEscapeKey({ key: 'Escape' }), true);
});

test('ringer call: Esc is End call (complete(true)), base handler dropped', () => {
    const { inst, log } = make({ ringer: true });
    inst.conversation = { engine: { story: { canContinue: false, currentChoices: [] } }, callKnots: new Set(), goToKnot() { return true; }, saveState() { return {}; } };
    inst._fallbackCloseHandler = () => {};
    const added = [];
    document.removeEventListener = (t, f) => added.push(f);
    inst._dropBaseEscOnRingerCall();
    assert.equal(inst._fallbackCloseHandler, null);
    press(inst, 'phone-first', false);
    assert.deepEqual(log.completed, [true]);
    assert.equal(log.closedByPlayer, 0);
});

test('m5: a held Esc (auto-repeat) goes back once and never closes the phone', () => {
    const { inst, log } = make();
    const first = { key: 'Escape', preventDefault() {} };
    const repeat = { key: 'Escape', repeat: true, preventDefault() {} };
    for (const ev of [first, repeat, { ...repeat }]) {
        inst.handleKeyPress(ev);
        if (!inst.handleEscapeKey(ev)) inst.closeByPlayer();
    }
    assert.equal(log.shown, 1);
    assert.deepEqual(log.completed, []);
    assert.equal(log.closedByPlayer, 0);
});

test('m6: the real base-minigame Esc handler, run against the phone, goes back then closes', async () => {
    // Load the real base class and let it register its handler; only the framework imports are stubbed.
    const baseCode = baseSrc.replace(/^import [\s\S]*?;\s*$/gm, '').replace(/^export /gm, '');
    const handlers = [];
    const prev = globalThis.document;
    globalThis.document = { addEventListener: (t, f) => { if (t === 'keydown') handlers.push(f); }, removeEventListener() {}, getElementById: () => null,
        createElement: () => ({ style: {}, appendChild() {}, classList: { add() {}, remove() {} }, addEventListener() {}, setAttribute() {} }), body: { appendChild() {} } };
    assert.ok(baseCode.includes('_fallbackCloseHandler'), 'real handler source present');
    // Extract just the handler closure from the real source and run it with the phone as `this`
    const m = baseCode.match(/this\._fallbackCloseHandler = (\(e\) => \{[\s\S]*?\n            \});/);
    assert.ok(m, 'handler found in base-minigame.js');
    const { inst, log } = make();
    const mk = new Function('console', `return ${m[1].replace('(e) => {', 'function (e) {')};`);
    const real = mk({ log() {} }).bind(inst);
    const ev1 = { key: 'Escape', preventDefault() {} };
    inst.handleKeyPress(ev1); real(ev1);
    assert.equal(log.shown, 1);
    assert.deepEqual(log.completed, []);
    const ev2 = { key: 'Escape', preventDefault() {} };
    inst.handleKeyPress(ev2); real(ev2);
    assert.ok(log.completed.length >= 1, 'second Esc closes');
    globalThis.document = prev;
});
