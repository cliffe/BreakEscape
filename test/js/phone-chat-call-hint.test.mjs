// Item L: a stub-only phone thread whose contact can be rung shows a static "Call to talk" row above
// the stub. Covers the pure predicate (phone-chat-choices.js), the real PhoneChatUI (jsdom, imports
// stubbed as phone-outgoing-ui.test.mjs does) and the minigame's wiring (imports stubbed as
// phone-call-button-refresh.test.mjs does). Run with plain node.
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
const choicesMod = await import(join(chat, 'phone-chat-choices.js'));
const { isHomeStubMenu, numberedChoiceText, hasHiddenChoicesBelow } = choicesMod;

// ---- the real PhoneChatUI --------------------------------------------------------------
globalThis.__real = { numberedChoiceText, hasHiddenChoicesBelow };
const stubs = `
const displayPhoneLine = (type, text) => ({ type, text }), otherSpeaker = () => null,
  displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '';
const noop = () => {};
const portraitFor = () => ({}), npcDmFields = () => ({}), onAccentColour = noop;
class TTSManager {} class MusicController {} class ChatInfluence {} class PhoneChatConversation {} class InkEngine {}
const menuHasKinds = () => false, fillKindButton = () => {};
const choicesNeedGate = () => false, gateContextFor = () => null, gateOf = () => null, applyGate = () => {}, showNudge = () => {}, regate = () => null, labelFor = () => '', applyCost = () => {}, syncInfluenceLabel = () => {};
const { numberedChoiceText, hasHiddenChoicesBelow } = globalThis.__real;
const createBottomPin = () => ({}),
  isPhoneCallMode = (p) => !!p && p.voiced === true && p.theme !== 'terminal', callLabelFor = () => 'Voice call',
  formatCallDuration = () => '0:00', callSubtitle = noop,
  CALL_STATUS_HTML = '', CALL_SPEAKING_HTML = '', CALL_CONTROLS_HTML = '';
`;
const uiSrc = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const uiMod = await import(dataUrl(stubs + uiSrc));
const UI = uiMod.PhoneChatUI || uiMod.default;

function makeUi({ voiced = false } = {}) {
    document.body.innerHTML = '<div id="host"></div>';
    const ui = Object.create(UI.prototype);
    ui.container = document.getElementById('host');
    ui.params = { voiced };
    ui.isCallMode = voiced;
    ui.isTerminalTheme = false;
    ui.container.innerHTML = `<div id="conversation-view"><div id="conversation-header"><div class="conversation-info"></div></div>
        <div id="messages"></div><div id="choices"></div></div>`;
    ui.elements = {
        conversationHeader: document.getElementById('conversation-header'),
        choicesContainer: document.getElementById('choices'),
        callTimer: null,
    };
    ui.scrollToBottom = () => {};
    ui.syncSkipHint = () => {};
    ui.syncPanelButtons = () => {};
    return ui;
}
const hints = (ui) => ui.elements.choicesContainer.querySelectorAll('.phone-call-hint');
const stub = [{ text: '(Close.)' }];
const real = [{ text: 'Owen won\'t give me the password.' }, { text: 'Ask about the files' }];

// ---- pure predicate ---------------------------------------------------------------------
test('isHomeStubMenu: a lone home-knot stub is true', () => {
    assert.equal(isHomeStubMenu([{ text: '(Close.)', sourcePath: 'start.0.c-0' }], 'start'), true);
});

test('isHomeStubMenu: a _sourcePath object with toString() is read too', () => {
    const c = { text: '(Close.)', _sourcePath: { toString: () => 'start.0' } };
    assert.equal(isHomeStubMenu([c], 'start'), true);
});

test('isHomeStubMenu: a real option is false', () => {
    assert.equal(isHomeStubMenu([{ text: 'Owen won\'t give me the password.', sourcePath: 'start.0' }], 'start'), false);
});

test('isHomeStubMenu: a stub mixed with a real option is false', () => {
    const menu = [{ text: '(Close.)', sourcePath: 'start.0' }, { text: 'Ask about the files', sourcePath: 'start.1' }];
    assert.equal(isHomeStubMenu(menu, 'start'), false);
});

test('isHomeStubMenu: a parenthesised real action outside the home knot is false', () => {
    assert.equal(isHomeStubMenu([{ text: '(Tell her the truth.)', sourcePath: 'confront.0' }], 'start'), false);
});

test('isHomeStubMenu: empty, null and an empty home are false', () => {
    assert.equal(isHomeStubMenu([], 'start'), false);
    assert.equal(isHomeStubMenu(null, 'start'), false);
    assert.equal(isHomeStubMenu([{ text: '(Close.)', sourcePath: 'start.0' }], ''), false);
});

// ---- UI ---------------------------------------------------------------------------------
test('UI: an empty callable thread shows one hint row first, and the choice list is unchanged', () => {
    const ui = makeUi();
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => {});
    ui.addChoices(stub);
    ui.setHomeStubMenu(true);
    const box = ui.elements.choicesContainer;
    assert.equal(hints(ui).length, 1);
    const hint = hints(ui)[0];
    assert.equal(box.firstChild, hint);
    assert.equal(hint.querySelector('.phone-call-hint-text').textContent, 'Call to talk');
    assert.equal(hint.getAttribute('aria-label'), 'Call Patricia to talk');
    assert.equal(hint.tagName, 'BUTTON');
    const buttons = box.querySelectorAll('.choice-button');
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].textContent, '1. (Close.)');
    ui.setCallButton({ label: 'Call back', kind: 'callback' }, () => {});
    assert.equal(hints(ui).length, 1, 'replaced, not stacked');
    assert.equal(hints(ui)[0].querySelector('.phone-call-hint-text').textContent, 'Call back to talk');
});

test('UI: pressing the hint makes the same call as the header button', () => {
    const ui = makeUi();
    let calls = 0;
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => { calls += 1; });
    ui.addChoices(stub);
    ui.setHomeStubMenu(true);
    hints(ui)[0].click();
    assert.equal(calls, 1);
});

test('UI: the hint text is set with textContent, never parsed as markup', () => {
    const ui = makeUi();
    ui.setCallButton({ label: '<img src=x onerror=1>', ariaLabel: 'x' }, () => {});
    ui.addChoices(stub);
    ui.setHomeStubMenu(true);
    assert.equal(hints(ui)[0].querySelector('img'), null);
    assert.equal(hints(ui)[0].querySelector('.phone-call-hint-text').textContent, '<img src=x onerror=1> to talk');
});

test('UI: a thread with real options is byte-identical to one that never had a call state', () => {
    const withCall = makeUi();
    withCall.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => {});
    withCall.addChoices(real);
    withCall.setHomeStubMenu(false);
    const plain = makeUi();
    plain.addChoices(real);
    assert.equal(hints(withCall).length, 0);
    assert.equal(withCall.elements.choicesContainer.innerHTML, plain.elements.choicesContainer.innerHTML);
});

test('UI: a stub thread with no call button shows no hint and matches today\'s box', () => {
    const ui = makeUi();
    ui.setCallButton(null);
    ui.addChoices(stub);
    ui.setHomeStubMenu(true);
    const plain = makeUi();
    plain.addChoices(stub);
    assert.equal(hints(ui).length, 0);
    assert.equal(ui.elements.choicesContainer.innerHTML, plain.elements.choicesContainer.innerHTML);
});

test('UI: the hint follows the call button as it comes and goes mid-thread', () => {
    const ui = makeUi();
    ui.addChoices(stub);
    ui.setHomeStubMenu(true);
    assert.equal(hints(ui).length, 0);
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => {});
    assert.equal(hints(ui).length, 1);
    ui.setCallButton(null);
    assert.equal(hints(ui).length, 0);
});

test('UI: clearChoices removes the row and a later call button does not bring it back', () => {
    const ui = makeUi();
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => {});
    ui.addChoices(stub);
    ui.setHomeStubMenu(true);
    assert.equal(hints(ui).length, 1);
    ui.clearChoices();
    assert.equal(hints(ui).length, 0);
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => {});
    assert.equal(hints(ui).length, 0);
    assert.equal(ui.elements.choicesContainer.children.length, 0);
});

test('UI: a new menu drawn by addChoices drops the old flag until the minigame sets it again', () => {
    const ui = makeUi();
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => {});
    ui.addChoices(stub);
    ui.setHomeStubMenu(true);
    ui.addChoices(real);
    assert.equal(hints(ui).length, 0);
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => {});
    assert.equal(hints(ui).length, 0);
});

test('UI: call mode never shows the hint', () => {
    const ui = makeUi({ voiced: true });
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => {});
    ui.addChoices(stub);
    ui.setHomeStubMenu(true);
    assert.equal(hints(ui).length, 0);
});

// ---- minigame wiring --------------------------------------------------------------------
globalThis.window = { eventDispatcher: null, dismissPhoneHitNotice() {}, phoneRinger: null };
globalThis.document = { addEventListener() {}, removeEventListener() {} };
globalThis.__stubs = { isHomeStubMenu };
const header = `
const S = globalThis.__stubs;
const { isHomeStubMenu } = S;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}), classifyPhoneLine = () => ({}),
  displayPhoneLine = () => ({}), phoneStepLines = () => [], choiceIndexFromKey = () => -1, menuShouldLapse = () => false,
  isKeepOpenTag = () => false, whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = (p) => p && p.voiced === true,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = (npc) => (npc && npc.homeKnot) || 'start', deliveryFromTags = () => null,
  resolvePhoneApp = () => ({}), npcDmFields = () => ({}), profileLaunch = () => ({}), startRingback = () => ({ stop() {} }),
  placeCallFromTags = () => ({ found: false }), DIAL_MS = 1, RING_OUT_MS = 1, NO_ANSWER_BEAT_MS = 1;
function noop() {}
`;
const mgSrc = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import(dataUrl(header + mgSrc));
// The UI tests above run later and need the jsdom globals back
globalThis.window = dom.window;
globalThis.document = dom.window.document;

function wired({ choices, params = {}, ui = {}, npc = {} }) {
    const calls = [];
    const inst = Object.create(PhoneChatMinigame.prototype);
    inst.params = params;
    inst.currentNPCId = 'patricia';
    inst.npcManager = { getNPC: () => npc };
    inst.conversation = { engine: { story: { currentChoices: choices } } };
    inst.ui = { isCallMode: false, setHomeStubMenu: (on) => calls.push(on), ...ui };
    return { inst, calls };
}

test('wiring: a home-knot stub on a text thread turns the hint on', () => {
    const { inst, calls } = wired({ choices: [{ text: '(Close.)', sourcePath: 'start.0' }] });
    inst._syncHomeStubHint();
    assert.deepEqual(calls, [true]);
});

test('wiring: a ringer call turns it off', () => {
    const { inst, calls } = wired({ choices: [{ text: '(Close.)', sourcePath: 'start.0' }], params: { ringerCall: true } });
    inst._syncHomeStubHint();
    assert.deepEqual(calls, [false]);
});

test('wiring: choices from another knot turn it off', () => {
    const { inst, calls } = wired({ choices: [{ text: '(Close.)', sourcePath: 'hub.0' }] });
    inst._syncHomeStubHint();
    assert.deepEqual(calls, [false]);
});

test('wiring: a UI without setHomeStubMenu is left alone', () => {
    const { inst } = wired({ choices: [{ text: '(Close.)', sourcePath: 'start.0' }] });
    inst.ui = {};
    assert.doesNotThrow(() => inst._syncHomeStubHint());
});

test('wiring: showCurrentChoices draws the choices, then syncs the hint from the raw story', () => {
    const order = [];
    const choices = [{ text: '(Close.)', sourcePath: 'start.0' }];
    const { inst, calls } = wired({ choices, ui: { addChoices: () => order.push('addChoices') } });
    inst.isConversationActive = true;
    inst.conversation.getCurrentState = () => ({ choices, canContinue: false, hasEnded: false });
    const set = inst.ui.setHomeStubMenu;
    inst.ui.setHomeStubMenu = (on) => { order.push('setHomeStubMenu'); set(on); };
    inst.showCurrentChoices();
    assert.deepEqual(order, ['addChoices', 'setHomeStubMenu']);
    assert.deepEqual(calls, [true]);
});

test('source: every this.ui.addChoices( in the minigame is followed by this._syncHomeStubHint();', () => {
    const lines = mgSrc.split('\n');
    // The Ask about menu's `render` and `restoreHub` callbacks are left out: neither menu is ever a lone home stub
    const sites = lines.map((l, i) => (l.includes('this.ui.addChoices(') && !/^\s*(render|restoreHub):/.test(l) ? i : -1)).filter((i) => i >= 0);
    assert.ok(sites.length >= 4, `found ${sites.length} addChoices sites`);
    for (const i of sites) {
        assert.equal(lines[i + 1].trim(), 'this._syncHomeStubHint();', `line after addChoices at source line ${i + 1}`);
    }
});

test('UI: showConversation drops the stub flag, so a later call button adds no hint to the new thread', () => {
    const ui = makeUi();
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Patricia' }, () => {});
    ui.addChoices(stub);
    ui.setHomeStubMenu(true);
    assert.equal(hints(ui).length, 1);
    const view = document.getElementById('conversation-view');
    ui.elements.contactListView = document.createElement('div');
    ui.elements.conversationView = view;
    ui.elements.messagesContainer = document.getElementById('messages');
    ui.npcManager = { getNPC: (id) => ({ id, displayName: id }) };
    Object.assign(ui, {
        _placeHeldCallStrip() {}, updateHeader() {}, refreshBackUnread() {}, _addPrunedNotice() {},
        focusIntoPhone() {},
    });
    ui.showConversation('other_npc');
    assert.equal(hints(ui).length, 0);
    ui.setCallButton({ label: 'Call', ariaLabel: 'Call Other' }, () => {});
    assert.equal(hints(ui).length, 0);
    assert.equal(ui.elements.choicesContainer.children.length, 0);
});

// ---- a double tap on a row ---------------------------------------------------------------
// "Call to talk" comes up where the row was, so the second tap of a double tap on the row rang at once
const fwSrc = readFileSync(join(chat, '../framework/minigame-manager.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { MinigameFramework: FW } = await import(dataUrl('class MinigameScene {}\n' + fwSrc));

/** The real list listener and the real guard, over a list whose tap puts the hint under the finger. */
function phoneWithList() {
    const ui = makeUi();
    const list = document.createElement('div');
    list.innerHTML = '<div class="contact-item" data-npc-id="vector"></div><div class="contact-item" data-npc-id="other"></div>';
    ui.container.append(list);
    Object.assign(ui.elements, { contactList: list, backButton: document.createElement('button') });
    ui.container.append(ui.elements.backButton);
    let calls = 0, opened = 0;
    const inst = Object.create(PhoneChatMinigame.prototype);
    Object.assign(inst, { params: {}, container: ui.container, ui, gameState: { isActive: true }, npcManager: { getNPC: () => ({}) } });
    ui.showContactList = () => {};
    inst.addEventListener = (el, type, fn, o) => el?.addEventListener?.(type, fn, o);
    inst.openConversation = () => {
        opened += 1;
        ui.setCallButton({ label: 'Call', ariaLabel: 'Call Vector' }, () => { calls += 1; });
        ui.addChoices(stub);
        ui.setHomeStubMenu(true);
    };
    let now = 10000;
    FW.openTapGuard = new FW.openTapGuard.constructor({ now: () => now });
    FW.openTapGuard.trusts = () => true;
    FW.currentMinigame = inst;
    dom.window.MinigameFramework = FW;
    FW._armOpenTapGuard(inst, inst.container, {});
    Object.assign(globalThis, { guardChoiceTaps: () => null, phoneCloseLocked: () => false });   // imports the stub header leaves out
    inst.setupEventListeners();
    const tap = (el, at, y = 262) => {
        const fire = (type) => {
            const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: 420, clientY: y, detail: 1 });
            Object.defineProperty(e, 'pointerId', { value: at });
            Object.defineProperty(e, 'pointerType', { value: 'touch' });
            el.dispatchEvent(e);
        };
        now = at; fire('pointerdown');
        now = at + 50; fire('pointerup'); fire('click');
    };
    const row = (id) => list.querySelector(`[data-npc-id="${id}"]`);
    return { ui, inst, tap, row, calls: () => calls, opened: () => opened };
}

test('double tap: the second tap on a row does not press the "Call to talk" that came up under it', () => {
    const p = phoneWithList();
    p.tap(p.row('vector'), 20000);
    assert.equal(p.opened(), 1);
    assert.equal(hints(p.ui).length, 1);
    p.tap(hints(p.ui)[0], 20150);
    assert.equal(p.calls(), 0, 'it rang');
    p.tap(hints(p.ui)[0], 21500);
    assert.equal(p.calls(), 1, 'a later tap rings');
});

test('double tap: a quick tap elsewhere in the thread still counts', () => {
    const p = phoneWithList();
    p.tap(p.row('vector'), 30000, 225);
    p.tap(hints(p.ui)[0], 30200, 300);
    assert.equal(p.calls(), 1);
});

test('double tap: the second tap on Back does not open the row that came up under it', () => {
    const p = phoneWithList();
    p.inst._endSocialRun = p.inst._emitConversationClosed = () => {};
    p.tap(p.ui.elements.backButton, 40000, 40);
    p.tap(p.row('other'), 40150, 60);
    assert.equal(p.opened(), 0);
    p.tap(p.row('other'), 41500, 60);
    assert.equal(p.opened(), 1);
});
