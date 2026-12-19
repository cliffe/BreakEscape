// A phone call that opens a form (#helpdesk_request) is saved resting on its choices; the form
// writes helpdesk_<desk>_result while the phone is suspended; the phone reopens with the saved
// story. The reopen syncs the new value in and, because a global changed, re-runs the knot that
// owns the choices. That re-run replays the knot's `~ helpdesk_lodge_desk_result = ""`, which the
// player already passed: the replay must not win over the value the form wrote (EH vish call:
// a refusal read "Ring back when you have them" instead of "That doesn't match our records").
// Run with: node test/js/phone-chat-form-return-globals.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'phone-form-return-test-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/ink/ink-engine.js', 'ink-engine.mjs');
copy('minigames/phone-chat/phone-chat-conversation.js', 'phone-chat-conversation.mjs',
    s => s.replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.inkjs = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);
const { default: PhoneChatConversation } = await import(pathToFileURL(join(dir, 'phone-chat-conversation.mjs')).href);

const storyJson = JSON.parse(readFileSync(join(here, 'fixtures/phone_form_return.json'), 'utf8').replace(/^\uFEFF/, ''));
const RESULT = 'helpdesk_lodge_desk_result';

let events = [];
const setGlobals = g => { globalThis.window = { gameState: { globalVariables: { ...g } } }; events = []; };
const globals = () => window.gameState.globalVariables;
// The engine's global write (helpdesk-client.js -> writeGlobal): gameState first, and an event
const engineWrite = (name, value) => { globals()[name] = value; events.push({ name, value, from: 'engine' }); };

// What npc-conversation-state.js syncGlobalVariablesToStory does
const syncGlobals = story => {
    for (const [k, v] of Object.entries(globals())) {
        if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v;
    }
};

// What observeGlobalVariableChanges does: an ink assignment writes gameState and emits
function observe(story) {
    story.variablesState.variableChangedEvent = (name, newValue) => {
        const value = newValue?.valueObject ?? newValue;
        if (globals()[name] === value) return;
        globals()[name] = value;
        events.push({ name, value, from: 'ink' });
    };
}

async function newConv() {
    const conv = new PhoneChatConversation('secretary_line', { getNPC: () => null }, new InkEngine('secretary_line'));
    await conv.loadStory(storyJson);
    observe(conv.engine.story);
    return conv;
}

/** The call up to the form: reset_claim has run its reset and rests on "That's everything." */
async function callToForm() {
    const conv = await newConv();
    syncGlobals(conv.engine.story);
    conv.goToKnot('start');
    let r;
    do { r = conv.continue(); } while (!r.choices?.length && !r.hasEnded);
    assert.deepEqual(conv.engine.currentChoices.map(c => c.text), ["That's everything."]);
    assert.equal(globals()[RESULT], '', 'the knot reset the result before the form');
    return conv.saveState();   // _openReturnLaunch -> saveStoryState
}

/** The phone reopened on the saved story (minigame-manager returnTo, or a later open of the thread) */
async function reopen(saved) {
    const conv = await newConv();
    assert.equal(conv.restoreState(saved), true);
    observe(conv.engine.story);
    const out = conv.reopenWithCurrentGlobals(syncGlobals);
    return { conv, out };
}

/** Pick "That's everything." and read the verdict line */
function verdict(conv) {
    const idx = conv.engine.currentChoices.findIndex(c => c.text === "That's everything.");
    assert.ok(idx >= 0, `choices: ${JSON.stringify(conv.engine.currentChoices.map(c => c.text))}`);
    conv.engine.story.ChooseChoiceIndex(idx);
    let text = '';
    while (conv.engine.story.canContinue) text += conv.engine.story.Continue();
    return text.trim();
}

test('refused: the reopened call reads "refused", and gameState keeps it', async () => {
    setGlobals({ [RESULT]: '', other_flag: false });
    const saved = await callToForm();
    engineWrite(RESULT, 'refused');                  // helpdesk-client.js:166 while the phone is suspended
    const { conv } = await reopen(saved);
    assert.equal(conv.engine.story.variablesState[RESULT], 'refused');
    assert.equal(globals()[RESULT], 'refused');
    assert.ok(!events.some(e => e.from === 'ink' && e.name === RESULT), `no stale ink write: ${JSON.stringify(events)}`);
    assert.equal(verdict(conv), "That doesn't match our records.");
});

test('granted: the reopened call reads "granted"', async () => {
    setGlobals({ [RESULT]: '', other_flag: false });
    const saved = await callToForm();
    engineWrite(RESULT, 'granted');
    const { conv } = await reopen(saved);
    assert.equal(globals()[RESULT], 'granted');
    assert.equal(verdict(conv), 'Reset done. Check your mail.');
});

test('cancelled (form closed with X, nothing sent): the result stays empty and the else branch reads', async () => {
    setGlobals({ [RESULT]: '', other_flag: false });
    const saved = await callToForm();
    // no engine write: the form was closed without submitting
    const { conv, out } = await reopen(saved);
    assert.equal(out.renavigated, false, 'nothing changed: the saved choices stay');
    assert.equal(globals()[RESULT], '');
    assert.equal(verdict(conv), 'Ring back when you have them.');
});

test('cancelled while another global moved: the re-run still leaves the result empty', async () => {
    setGlobals({ [RESULT]: '', other_flag: false });
    const saved = await callToForm();
    engineWrite('other_flag', true);
    const { conv } = await reopen(saved);
    assert.equal(globals()[RESULT], '');
    assert.equal(verdict(conv), 'Ring back when you have them.');
});

test('hang-up while the form is open: a later reopen of the thread reads the form result', async () => {
    setGlobals({ [RESULT]: '', other_flag: false });
    const saved = await callToForm();
    engineWrite(RESULT, 'refused');                  // the form was sent, then the call was dropped
    engineWrite('other_flag', true);                 // and the world moved on before the thread was opened again
    const { conv } = await reopen(saved);            // an ordinary reopen, not a form return
    assert.equal(globals()[RESULT], 'refused');
    assert.equal(verdict(conv), "That doesn't match our records.");
});

test('hang-up after the form: the call closes on its choices and a later reopen still reads the result', async () => {
    setGlobals({ [RESULT]: '', other_flag: false });
    const saved = await callToForm();
    engineWrite(RESULT, 'refused');
    const first = await reopen(saved);               // the form's return
    const savedAgain = first.conv.saveState();       // the player hangs up before picking
    engineWrite('other_flag', true);
    const { conv } = await reopen(savedAgain);
    assert.equal(globals()[RESULT], 'refused');
    assert.equal(verdict(conv), "That doesn't match our records.");
});

test('a fresh run of the knot (a new call) still resets the result as the ink says', async () => {
    setGlobals({ [RESULT]: 'refused', other_flag: false });
    await callToForm();                              // asserts the knot's own reset reached gameState
    assert.ok(events.some(e => e.from === 'ink' && e.name === RESULT && e.value === ''));
});
