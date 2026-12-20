// A choices-only phone menu left unanswered lapses when a newer text from the contact reaches the
// thread (m03: the field-guide offer stayed in front of HaX's next text). A menu with lines of its
// own, a knot tagged #keep_open, a call, and a menu answered normally are not touched; a reload does
// not bring the lapsed menu back. Uses the real compiled test_phone_menu_lapse ink and the real
// PhoneChatConversation.settleOnSeenLines.
// Run with: node test/js/phone-menu-lapse.test.mjs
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
const inkJson = readFileSync(join(root, 'scenarios/test_phone_menu_lapse/ink/hax_menu.json'), 'utf8').replace(/^﻿/, '');
console.log = () => {};
console.warn = () => {};

const dir = mkdtempSync(join(tmpdir(), 'phone-menu-lapse-'));
for (const f of ['phone-chat-speaker', 'phone-chat-conversation', 'phone-chat-choices']) {
    let s = readFileSync(join(chat, `${f}.js`), 'utf8');
    s = s.replace(/'\.\/phone-chat-speaker\.js'/g, "'./phone-chat-speaker.mjs'");
    writeFileSync(join(dir, `${f}.mjs`), s);
}
const choices = await import(pathToFileURL(join(dir, 'phone-chat-choices.mjs')).href);
const PhoneChatConversation = (await import(pathToFileURL(join(dir, 'phone-chat-conversation.mjs')).href)).default;
const { menuShouldLapse, KEEP_OPEN_TAG, isKeepOpenTag } = choices;

globalThis.window = { eventDispatcher: null, dismissPhoneHitNotice() {}, phoneRinger: null };
globalThis.document = { addEventListener() {}, removeEventListener() {} };
globalThis.__stubs = { menuShouldLapse, KEEP_OPEN_TAG, isKeepOpenTag };
const header = `
const S = globalThis.__stubs;
const { menuShouldLapse, KEEP_OPEN_TAG, isKeepOpenTag } = S;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {} class PhoneChatConversation {}
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}), classifyPhoneLine = () => ({}),
  displayPhoneLine = () => ({}), phoneStepLines = (t) => (t && t.trim() ? [t] : []), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = () => false,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = (npc) => String(npc?.homeKnot || 'start'), deliveryFromTags = () => null,
  resolvePhoneApp = () => ({}), npcDmFields = () => ({}), profileLaunch = () => ({});
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import('data:text/javascript;base64,' + Buffer.from(header + src).toString('base64'));

const player = (text) => ({ type: 'player', text });
const ink = (text) => ({ type: 'npc', text });
const timed = (text) => ({ type: 'npc', text, timed: true });
const bark = (text) => ({ type: 'npc', text, isBark: true });

/** A story resting on `knot`'s choices, wrapped as the minigame sees it. */
function setup(knot, rows, { params = {}, uiExtra = {}, json = null, buttons = true } = {}) {
    const story = new Story(inkJson);
    if (json) story.state.LoadJson(json);
    else { story.ChoosePathString(knot); while (story.canContinue) story.Continue(); }
    const npc = { id: 'hax', homeKnot: 'hub', currentKnot: knot, lastEnteredKnot: knot };
    const npcManager = { getNPC: () => npc, getConversationHistory: () => rows };
    const conv = Object.create(PhoneChatConversation.prototype);
    Object.assign(conv, { npcId: 'hax', npcManager, storyLoaded: true, engine: { story, goToKnot: (k) => story.ChoosePathString(k) } });
    conv.getCurrentState = () => ({ choices: story.currentChoices.map((c) => ({ text: c.text, index: c.index })), canContinue: story.canContinue, hasEnded: false });
    const drawn = [];
    const inst = Object.create(PhoneChatMinigame.prototype);
    Object.assign(inst, { params, currentNPCId: 'hax', isConversationActive: true, npcManager, conversation: conv, saves: 0 });
    inst.saveStoryState = () => { inst.saves++; };
    inst.ui = {
        elements: { choicesContainer: { querySelector: () => (buttons ? {} : null) } },
        clearChoices: () => { drawn.push('clear'); }, addChoices: (c) => { drawn.push(c.map((x) => x.text)); }, ...uiExtra,
    };
    return { inst, story, npc, drawn, conv };
}
const texts = (story) => story.currentChoices.map((c) => c.text);

test('menuShouldLapse: only a player row (no text of its own) followed by a newer text lapses', () => {
    assert.equal(menuShouldLapse([player('Open'), timed('Newer')]), true);
    assert.equal(menuShouldLapse([ink('Hello'), player('Open'), bark('Newer'), timed('And more')]), true);
    assert.equal(menuShouldLapse([player('Open'), { type: 'call', text: 'Missed call' }, timed('Newer')]), true);
    assert.equal(menuShouldLapse([player('Open')]), false, 'nothing newer');
    assert.equal(menuShouldLapse([player('Open'), { type: 'call', text: 'Missed call' }]), false, 'a missed call is not a text to answer');
    assert.equal(menuShouldLapse([player('Open'), ink('A line of its own'), timed('Newer')]), false, 'the menu has text of its own');
    assert.equal(menuShouldLapse([timed('Older'), player('Open')]), false, 'the text is older than the menu');
    assert.equal(menuShouldLapse([timed('Only text')]), false, 'no player row');
    assert.equal(menuShouldLapse([], {}), false);
    assert.equal(menuShouldLapse(null), false);
    assert.equal(menuShouldLapse([player('Open'), timed('Newer')], { keepOpen: true }), false, 'opted out');
});

test('a newer text lapses a choices-only menu: the choices go and the hub is shown', () => {
    const t = setup('field_guides', [player('Open the field guide menu.'), timed('Newer text')]);
    assert.deepEqual(texts(t.story), ['The lock guide.', 'The network guide.', 'Send the wrap-up.', 'Not now.']);
    assert.equal(t.inst.onNewThreadMessage(), true);
    assert.deepEqual(texts(t.story), ['Open the field guide menu.', 'Ask about the plan.', 'Open the pinned menu.', 'Nothing right now.']);
    assert.deepEqual(t.drawn, ['clear', texts(t.story)]);
    assert.equal(t.npc.currentKnot, 'hub');
    assert.equal(t.inst.saves, 1, 'the new position is saved');
});

test('a menu with lines of its own stays open', () => {
    const t = setup('ask_plan', [player('Ask about the plan.'), ink('Here is the plan: in, out, no noise.'), timed('Newer text')]);
    const before = texts(t.story);
    assert.equal(t.inst.onNewThreadMessage(), false);
    assert.deepEqual(texts(t.story), before);
    assert.deepEqual(t.drawn, []);
});

test('a knot tagged keep_open stays open', () => {
    const t = setup('pinned_menu', [player('Open the pinned menu.'), timed('Newer text')]);
    assert.ok((t.story.TagsForContentAtPath('pinned_menu') || []).some((x) => x.trim() === KEEP_OPEN_TAG));
    assert.equal(t.inst.onNewThreadMessage(), false);
    assert.deepEqual(texts(t.story), ['Take the pinned option.', 'Back.']);
});

test('the menu already on the home knot is left alone; a call and a hidden menu are not lapsed', () => {
    assert.equal(setup('hub', [player('Back'), timed('Newer')]).inst.onNewThreadMessage(), false);
    const rows = [player('Open the field guide menu.'), timed('Newer text')];
    assert.equal(setup('field_guides', rows, { params: { ringerCall: true } }).inst.onNewThreadMessage(), false);
    assert.equal(setup('field_guides', rows, { uiExtra: { isCallMode: true } }).inst.onNewThreadMessage(), false);
    assert.equal(setup('field_guides', rows, { buttons: false }).inst.onNewThreadMessage(), false, 'no menu on screen');
});

test('a menu answered normally still works, with or without an older text in the thread', () => {
    const t = setup('field_guides', [timed('Older text'), player('Open the field guide menu.')]);
    assert.equal(t.inst.onNewThreadMessage(), false);
    t.story.ChooseChoiceIndex(0);
    const lines = [];
    while (t.story.canContinue) lines.push(t.story.Continue().trim());
    assert.deepEqual(lines, ['Lock guide sent.']);
    assert.equal(t.story.currentChoices[0].text, 'Open the field guide menu.');
    // answered with "Not now." straight to the hub
    const u = setup('field_guides', [player('Open the field guide menu.')]);
    u.story.ChooseChoiceIndex(2);
    while (u.story.canContinue) u.story.Continue();
    assert.equal(u.story.currentChoices[0].text, 'Open the field guide menu.');
});

test('reopen: the saved menu lapses once, and the lapsed menu does not come back after a reload', () => {
    const rows = [player('Open the field guide menu.'), timed('Newer text')];
    const t = setup('field_guides', rows);
    // the reopen path moves the story only; the choices are drawn after
    assert.equal(t.inst.lapseStaleMenu(), true);
    const saved = t.story.state.ToJson();
    const r = setup('hub', rows, { json: saved });
    assert.equal(r.inst.lapseStaleMenu(), false, 'already home: nothing to do');
    assert.equal(texts(r.story)[0], 'Open the field guide menu.');
    assert.deepEqual(r.conv.getCurrentState().choices.map((c) => c.text), texts(r.story));
    // the same thread opened later with more history and no new text since still shows the hub
    const later = setup('hub', [...rows, player('Open the field guide menu.')], { json: saved });
    assert.equal(later.inst.lapseStaleMenu(), false);
});

test('reopen without a newer text keeps the saved menu', () => {
    const t = setup('field_guides', [player('Open the field guide menu.')]);
    assert.equal(t.inst.lapseStaleMenu(), false);
    assert.deepEqual(texts(t.story), ['The lock guide.', 'The network guide.', 'Send the wrap-up.', 'Not now.']);
});

test('a home knot that would print an unseen line leaves the menu where it was', () => {
    const t = setup('field_guides', [player('Open the field guide menu.'), timed('Newer text')]);
    t.conv.settleOnSeenLines = () => false;
    const before = texts(t.story);
    assert.equal(t.inst.lapseStaleMenu(), false);
    assert.deepEqual(texts(t.story), before);
    assert.equal(t.npc.currentKnot, 'field_guides');
});

test('a choice being handled or an ending question up: no lapse, menu and index intact', () => {
    const rows = [player('Open the field guide menu.'), timed('Newer text')];
    for (const flag of ['_handlingChoice', '_endingAsking']) {
        const t = setup('field_guides', rows);
        t.inst[flag] = true;
        const before = texts(t.story);
        assert.equal(t.inst.onNewThreadMessage(), false, flag);
        assert.equal(t.inst.lapseStaleMenu(), false, flag);
        assert.deepEqual(texts(t.story), before, 'the story still offers the menu the player tapped');
        assert.equal(t.npc.currentKnot, 'field_guides');
        assert.deepEqual(t.drawn, []);
        assert.equal(t.inst.saves, 0);
        t.inst[flag] = false;
        assert.equal(t.inst.onNewThreadMessage(), true, 'lapses once the choice is done');
    }
});

test('a pending knot move (currentKnot differs from lastEnteredKnot) is not overwritten by a lapse', () => {
    const t = setup('field_guides', [player('Open the field guide menu.'), timed('Newer text')]);
    t.npc.currentKnot = 'ask_plan';
    assert.equal(t.inst.lapseStaleMenu(), false);
    assert.equal(t.npc.currentKnot, 'ask_plan');
    assert.deepEqual(texts(t.story), ['The lock guide.', 'The network guide.', 'Send the wrap-up.', 'Not now.']);
});

test('keep_open: with trailing text, and on a stitch, still opts out', () => {
    for (const k of ['keep_open', 'keep_open: reason', ' Keep_Open - why', 'keep_open reason']) assert.equal(isKeepOpenTag(k), true, k);
    for (const k of ['keep_opened', 'keep_openx: no', 'keep', 'speaker:keep_open']) assert.equal(isKeepOpenTag(k), false, k);
    const rows = [player('Open it.'), timed('Newer text')];
    const a = setup('reasoned_menu', rows);
    assert.equal(a.inst.onNewThreadMessage(), false, 'knot tag with a reason');
    assert.deepEqual(texts(a.story), ['Take the reasoned option.', 'Back.']);
    const b = setup('stitched_menu', rows);
    assert.match(b.story.currentChoices[0].sourcePath, /^stitched_menu\.options/);
    assert.equal(b.inst.onNewThreadMessage(), false, 'stitch tag');
    assert.deepEqual(texts(b.story), ['Take the stitch option.', 'Back.']);
});

test('the bark system tells the open thread when a text is folded in', () => {
    const barks = readFileSync(join(root, 'public/break_escape/js/systems/npc-barks.js'), 'utf8');
    assert.match(barks, /this\._markThreadRead\(payload\.npcId\);\s*\n\s*\/\/[^\n]*\n\s*try \{ m\.onNewThreadMessage\?\.\(\); \}/);
});
