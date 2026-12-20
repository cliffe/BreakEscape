// R1 M1/m3/m4 (LATECLICK_R1): the REAL global-writer.js and timer dispatcher against an open chat holding a REAL compiled kit
// Story. Nothing writes the lapsed value into the story by hand: the scenario's own writer path (a timer's setGlobal) does.
// Checks: the open story sees the value, one global_variable_changed per write, and a late click on the stale choice does
// not answer (ca12: no mapping lapses "asked" while the chat is open, so the ink guards test kit_ca12_done as well).
// Run with: node --test test/js/late-click-real-writer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const inkJson = (f) => readFileSync(join(root, 'scenarios/_office_kit/ink', f), 'utf8').replace(/^﻿/, '');

const emits = [];
const cached = [];
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: { on() {}, off() {}, emit: (n, d) => emits.push([n, d]) },
    npcConversationStateManager: { isGlobalVariable: () => true, broadcastGlobalVariableChange: (n, v) => cached.push([n, v]) },
    MinigameFramework: { currentMinigame: null },
};
const { writeGlobal } = await import(dataUrl(readFileSync(join(js, 'systems/global-writer.js'), 'utf8')));
window.stateSync = { writeGlobal };
const applyUrl = dataUrl('export function applyActions() { return []; }');
const dsrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
  .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dsrc));
const quiet = (fn) => { const s = console.log; console.log = () => {}; try { return fn(); } finally { console.log = s; } };
const dispatcher = quiet(() => new ScenarioTimerDispatcher({ timers: [] }));

// Open the chat on a knot: the story's observer is attached as in the game (reports to gameState, like the real one).
function openChat(file, knot, npcId, globals) {
    const story = new Story(inkJson(file));
    Object.assign(window.gameState.globalVariables, globals);
    for (const [k, v] of Object.entries(window.gameState.globalVariables)) {
        if (story.variablesState._defaultGlobalVariables.has(k)) story.variablesState[k] = v;
    }
    story.variablesState.variableChangedEvent = (name, val) => {
        const v = val?.valueObject ?? val;
        if (window.gameState.globalVariables[name] === v) return;
        window.gameState.globalVariables[name] = v;
        emits.push([`global_variable_changed:${name}`, { name, value: v }]);
    };
    story.ChoosePathString(knot);
    while (story.canContinue) story.Continue();
    window.MinigameFramework.currentMinigame = { inkEngine: { story }, npcId };
    emits.length = 0;   // count from the open question
    return story;
}
const fired = (name) => emits.filter(([n]) => n === `global_variable_changed:${name}`).length;
const clickAll = (story, v, expect) => {
    // each answer in a fresh story would be needed in a real session; here the guard diverts, so the same story stays usable
    const n = story.currentChoices.length;
    for (let i = 0; i < n; i++) {
        const probe = story.currentChoices[i];
        story.ChooseChoiceIndex(i);
        while (story.canContinue) story.Continue();
        assert.equal(story.variablesState[v], expect, `click on "${probe.text}" re-answered ${v}`);
        return;
    }
};

test('ca12 Camila: the 150 s done timer fires while her question is open, then "go on through" does not answer', () => {
    emits.length = 0;
    const story = openChat('camila_ospina_ca12.json', 'ca12_door', 'kit_camila_ospina', { kit_ca12_door_choice: '', kit_ca12_done: false });
    assert.equal(story.variablesState.kit_ca12_door_choice, 'asked');
    assert.equal(window.gameState.globalVariables.kit_ca12_door_choice, 'asked');
    quiet(() => dispatcher._executeSetGlobal({ kit_ca12_done: true }));
    assert.equal(story.variablesState.kit_ca12_done, true, 'the open story sees the timer write');
    assert.equal(fired('kit_ca12_done'), 1, 'one event per write');
    const letIn = story.currentChoices.findIndex((c) => /go on through/.test(c.text));
    assert.ok(letIn >= 0);
    story.ChooseChoiceIndex(letIn);
    while (story.canContinue) story.Continue();
    assert.equal(story.variablesState.kit_ca12_door_choice, 'asked', 'late click wrote nothing');
    assert.equal(window.gameState.globalVariables.kit_ca12_door_choice, 'asked');
    assert.equal(fired('kit_ca12_door_choice'), 0, 'no letin / mention event');
});

test('ca12 Thandiwe: the done timer then "Your screen was open" does not write mention', () => {
    emits.length = 0;
    const story = openChat('thandiwe_moyo_ambient.json', 'ca12_screen', 'kit_thandiwe_moyo',
        { kit_ca12_screen_choice: '', kit_ca12_screen_seen: true, kit_ca12_done: false });
    assert.equal(story.variablesState.kit_ca12_screen_choice, 'asked');
    quiet(() => dispatcher._executeSetGlobal({ kit_ca12_done: true }));
    assert.equal(story.variablesState.kit_ca12_done, true);
    const i = story.currentChoices.findIndex((c) => /screen was open/.test(c.text));
    assert.ok(i >= 0);
    story.ChooseChoiceIndex(i);
    while (story.canContinue) story.Continue();
    assert.equal(story.variablesState.kit_ca12_screen_choice, 'asked');
    assert.equal(fired('kit_ca12_screen_choice'), 0);
});

test('ca07 Graham: the reply window lapses the choice through the timer path, then every click is refused', () => {
    emits.length = 0;
    const story = openChat('graham_whitfield_ambient.json', 'ca07_call', 'kit_graham_whitfield', { kit_ca07_call_choice: '', kit_ca07_done: false });
    assert.equal(story.variablesState.kit_ca07_call_choice, 'asked');
    quiet(() => dispatcher._executeSetGlobal({ kit_ca07_call_choice: 'silent' }));
    assert.equal(story.variablesState.kit_ca07_call_choice, 'silent');
    assert.equal(fired('kit_ca07_call_choice'), 1);
    quiet(() => dispatcher._executeSetGlobal({ kit_ca07_done: true }));
    assert.equal(fired('kit_ca07_done'), 1);
    clickAll(story, 'kit_ca07_call_choice', 'silent');
    assert.equal(fired('kit_ca07_call_choice'), 1, 'still the one lapse event');
});

test('m1: a guarded late click lands on the asking knot, so a moved ca18 beat gets ca18_after_reset', () => {
    const story = openChat('lorna_easton_ambient.json', 'ca18_reset', 'kit_lorna_easton', { kit_ca18_reset_choice: '', kit_ca18_moved: false, kit_ca18_done: false });
    quiet(() => dispatcher._executeSetGlobal({ kit_ca18_reset_choice: 'silent' }));
    quiet(() => dispatcher._executeSetGlobal({ kit_ca18_moved: true }));
    story.ChooseChoiceIndex(0);
    let text = '';
    while (story.canContinue) text += story.Continue();
    assert.match(text, /Fenlow locked me out/);
    assert.equal(story.variablesState.kit_ca18_reset_choice, 'silent');
});

test('m3: a write with deferEmit (the dropped-ring undo) reaches the open story and emits nothing', () => {
    emits.length = 0;
    const story = openChat('graham_whitfield_ambient.json', 'ca07_call', 'kit_graham_whitfield', { kit_ca07_call_choice: '', kit_ca07_done: false });
    const r = writeGlobal('kit_ca07_done', true, { openChat: true, deferEmit: true });
    assert.equal(story.variablesState.kit_ca07_done, true);
    assert.equal(r.events.length, 1);
    assert.equal(fired('kit_ca07_done'), 0, 'deferEmit emitted nothing');
    writeGlobal('kit_ca07_done', false, { openChat: true, deferEmit: true });
    assert.equal(story.variablesState.kit_ca07_done, false, 'undo reaches the open story');
    assert.equal(fired('kit_ca07_done'), 0);
    const ringer = readFileSync(join(js, 'minigames/phone-chat/phone-ringer-dom.js'), 'utf8');
    assert.match(ringer, /restoreGlobals[\s\S]*?writeGlobal\?\.\(name, rec\.prev, \{ openChat: true, deferEmit: true \}\)/);
});

test('R2 m2: ca12 Camila with the beat done and the door choice still "" says the stub line, offers no dead question and writes nothing', () => {
    emits.length = 0;
    Object.assign(window.gameState.globalVariables, { kit_ca12_door_choice: '', kit_ca12_done: true });
    const story = new Story(inkJson('camila_ospina_ca12.json'));
    story.variablesState.kit_ca12_door_choice = '';
    story.variablesState.kit_ca12_done = true;
    story.ChoosePathString('ca12_door');
    let text = '';
    while (story.canContinue) text += story.Continue();
    assert.match(text, /Sorry, I'll try the desk\./);
    assert.doesNotMatch(text, /Hi, I'm Camila/, 'the question is not asked');
    assert.deepEqual(story.currentChoices.map(c => c.text), ['See you later.'], 'only the goodbye, no buttons that do nothing');
    assert.equal(story.variablesState.kit_ca12_door_choice, '', 'the choice is not marked asked');
});
