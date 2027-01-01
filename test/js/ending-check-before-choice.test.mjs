// The end-of-mission check asked before a choice is taken (PHYSICAL_PENTEST_FEEDBACK_PLAN_ENGINE.md
// 8a), every "End the mission now" and the tag #ending_confirmed saved as __ending_confirmed (8b,
// review R2 n13), and the lint rule for #ending_check after a choice's bracket (8c).
// Run with: node test/js/ending-check-before-choice.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

// ending-check.js in a temp dir with its one import, so it registers window.endingCheck
const dir = mkdtempSync(join(tmpdir(), 'ending-check-choice-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const E = await import(pathToFileURL(join(dir, 'systems/ending-check.js')).href);
const H = await import(pathToFileURL(join(js, 'minigames/helpers/chat-helpers.js')).href);
const { default: InkEngine } = await import(pathToFileURL(join(js, 'systems/ink/ink-engine.js')).href);
const { structureFindings } = await import(pathToFileURL(join(root, 'scripts/ink_runtime_check/dialoguelint.mjs')).href);

/** An objectives manager with optional tasks `ids` open in one active aim. */
function manager(ids) {
    return { aims: [{ status: 'active', tasks: ids.map((id) => ({ taskId: id, title: id, optional: true, status: 'active' })) }] };
}
const clickButton = (id) => document.getElementById(id).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const tick = () => new Promise((r) => setTimeout(r, 0));
const fresh = () => { E._resetEndingCheck(); window.gameState = { globalVariables: {} }; };

// ---- the vendored runtime and InkEngine carry a choice's own tags ----

test('a tag inside the brackets is on the choice, not in its text, and InkEngine passes it on', () => {
    const eng = new InkEngine('t');
    eng.loadStory(readFileSync(join(here, 'fixtures/ending_check_choice.json'), 'utf8'));
    let r = eng.continue();
    while (r.canContinue) r = eng.continue();
    assert.equal(r.choices.length, 2);
    assert.equal(r.choices[0].text, 'Walk me through it.');
    assert.deepEqual(r.choices[0].tags, ['ending_check']);
    assert.deepEqual(r.choices[1].tags, []);
    assert.deepEqual(eng.currentChoices[0].tags, ['ending_check']);
    // Taken, the tag does not run again on the reply
    eng.choose(0);
    const after = eng.continue();
    assert.ok(!after.tags.includes('ending_check'));
    assert.match(after.text, /front door/);
});

// ---- the shared helper ----

test('choiceAsksEnding reads the choice tags', () => {
    assert.equal(H.choiceAsksEnding(['ending_check']), true);
    assert.equal(H.choiceAsksEnding([' Ending_Check ']), true);
    assert.equal(H.choiceAsksEnding(['set_global:x:true']), false);
    assert.equal(H.choiceAsksEnding(undefined), false);
});

test('choiceAsksEndingEarly detects #ending_check:early; a plain tag is not early', () => {
    assert.equal(H.choiceAsksEndingEarly(['ending_check:early']), true);
    assert.equal(H.choiceAsksEndingEarly([' Ending_Check:Early ']), true);
    assert.equal(H.choiceAsksEnding(['ending_check:early']), true, 'early still asks');
    assert.equal(H.choiceAsksEndingEarly(['ending_check']), false);
    assert.equal(H.choiceAsksEndingEarly(['set_global:x:true']), false);
    assert.equal(H.choiceAsksEndingEarly(undefined), false);
});

test('confirmEndingBeforeChoice: no tag, nothing open or no module: true at once, nothing asked', async () => {
    let asked = 0;
    const checker = { needsAnswer: () => true, confirm: async () => { asked++; return false; } };
    assert.equal(await H.confirmEndingBeforeChoice([], checker), true);
    assert.equal(await H.confirmEndingBeforeChoice(['ending_check'], { ...checker, needsAnswer: () => false }), true);
    assert.equal(await H.confirmEndingBeforeChoice(['ending_check'], null), true);
    assert.equal(asked, 0);
    assert.equal(await H.confirmEndingBeforeChoice(['ending_check'], checker), false);
    assert.equal(asked, 1);
});

test('the real popup: Keep going resolves false, End the mission now true and saves the ids', async () => {
    fresh();
    window.objectivesManager = manager(['opt_a', 'opt_b']);
    let p = H.confirmEndingBeforeChoice(['ending_check']);
    await tick();
    assert.ok(document.getElementById(E.ENDING_CHECK_ID), 'the popup is up');
    clickButton('ending-check-keep');
    assert.equal(await p, false);
    assert.equal(window.gameState.globalVariables.__ending_confirmed, undefined, 'Keep going saves nothing');
    p = H.confirmEndingBeforeChoice(['ending_check']);
    await tick();
    assert.match(document.querySelector('.ending-check-intro').textContent, /^The mission can end now\./, 'a plain ask keeps the done wording');
    clickButton('ending-check-end');
    assert.equal(await p, true);
    assert.deepEqual(window.gameState.globalVariables.__ending_confirmed, ['opt_a', 'opt_b']);
    assert.ok(window.gameState.globalVariables.__ending_committed, 'plain #ending_check commits on End now');
    // A second ask does not show the popup
    assert.equal(window.endingCheck.needsAnswer(), false);
});

test('#ending_check:early: End now records agreement and leaves __ending_committed unset', async () => {
    fresh();
    window.objectivesManager = manager(['opt_a', 'opt_b']);
    const p = H.confirmEndingBeforeChoice(['ending_check:early']);
    await tick();
    assert.ok(document.getElementById(E.ENDING_CHECK_ID), 'the popup is up');
    // Nothing has ended yet, so the dialog must not claim the mission is done or ending (m10 proof A, R4 m6)
    assert.equal(document.querySelector('.ending-check-intro').textContent,
        "There's no coming back once you go on. 2 optional objectives are still open:");
    assert.equal(document.querySelector('.ending-check-heading').textContent, 'Before you go on');
    assert.equal(document.querySelector('.ending-check-ask').textContent, 'Finish them first, or go on now?');
    assert.deepEqual([...document.querySelectorAll('.ending-check-buttons button')].map((b) => [b.id, b.textContent]),
        [['ending-check-keep', 'Finish them first'], ['ending-check-end', 'Go on now']]);
    assert.equal(document.getElementById('ending-check-close').getAttribute('aria-label'), 'Finish them first');
    assert.doesNotMatch(document.getElementById(E.ENDING_CHECK_ID).textContent, /mission/i, 'no word of the mission ending');
    clickButton('ending-check-end');
    assert.equal(await p, true);
    assert.deepEqual(window.gameState.globalVariables.__ending_confirmed, ['opt_a', 'opt_b']);
    assert.equal(window.gameState.globalVariables.__ending_committed, undefined, 'early never commits');
});

test('#ending_check:early with nothing open commits nothing; a plain tag still commits', async () => {
    fresh();
    window.objectivesManager = manager([]);
    assert.equal(await H.confirmEndingBeforeChoice(['ending_check:early']), true);
    assert.equal(window.gameState.globalVariables.__ending_committed, undefined, 'early nothing-open commits nothing');
    fresh();
    window.objectivesManager = manager([]);
    assert.equal(await H.confirmEndingBeforeChoice(['ending_check']), true);
    assert.ok(window.gameState.globalVariables.__ending_committed, 'plain nothing-open still commits');
});

// ---- person chat: the choice is not taken on Keep going ----

const pc = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
const m = pc.match(/\n    _askEndingBeforeChoice\(choiceIndex\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(m, 'person chat _askEndingBeforeChoice found');
const askEnding = new Function('choiceAsksEnding', 'choiceAsksEndingEarly', 'confirmEndingBeforeChoice', 'window',
    `return function (choiceIndex) {\n${m[1]}\n};`)(H.choiceAsksEnding, H.choiceAsksEndingEarly, H.confirmEndingBeforeChoice, window);

/** A person chat whose handleChoice runs the real gate and records the choices taken. */
function personChat(choices) {
    const taken = [];
    const chat = { taken, conversation: {}, lastResult: { choices }, _askEndingBeforeChoice: askEnding };
    chat.handleChoice = function (i, { endingAnswered = false } = {}) {
        if (!endingAnswered && this._askEndingBeforeChoice(i)) return;
        taken.push(i);
    };
    return chat;
}
const tagged = [{ text: 'Walk me through it.', tags: ['ending_check'] }, { text: 'Not yet.', tags: [] }];

test('person chat: Keep going takes nothing; End the mission now takes the choice; nothing open asks nothing', async () => {
    fresh();
    window.objectivesManager = manager(['opt_a']);
    const chat = personChat(tagged);
    chat.handleChoice(0);
    await tick();
    chat.handleChoice(1);                 // a second click while the question is up
    assert.deepEqual(chat.taken, []);
    clickButton('ending-check-keep');
    await tick(); await tick();
    assert.deepEqual(chat.taken, [], 'Keep going: the story is not moved');
    // A new visit (R2-m5: the same visit does not ask twice, ending-warning-once.test.mjs) asks again
    const chat2 = personChat(tagged);
    chat2.handleChoice(0);
    await tick();
    clickButton('ending-check-end');
    await tick(); await tick();
    assert.deepEqual(chat2.taken, [0]);
    // Nothing optional open: taken at once, with no popup
    fresh();
    window.objectivesManager = manager([]);
    const c2 = personChat(tagged);
    c2.handleChoice(0);
    assert.deepEqual(c2.taken, [0]);
    assert.ok(document.getElementById(E.ENDING_CHECK_ID) === null);
    assert.ok(window.gameState.globalVariables.__ending_committed, 'plain tag with nothing open commits');
    // Early tag, nothing open: taken at once, still uncommitted
    fresh();
    window.objectivesManager = manager([]);
    const earlyTagged = [{ text: 'Go on, then.', tags: ['ending_check:early'] }, { text: 'Not yet.', tags: [] }];
    const cEarly = personChat(earlyTagged);
    cEarly.handleChoice(0);
    assert.deepEqual(cEarly.taken, [0]);
    assert.equal(window.gameState.globalVariables.__ending_committed, undefined, 'early nothing-open commits nothing');
    // An untagged choice never asks
    fresh();
    window.objectivesManager = manager(['opt_a']);
    const c3 = personChat(tagged);
    c3.handleChoice(1);
    assert.deepEqual(c3.taken, [1]);
});

test('phone chat: asks before showing the player line or calling makeChoice', async () => {
    const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
    assert.match(pc, /if \(!endingAnswered && this\._askEndingBeforeChoice\?\.\(choiceIndex\)\) return;/);
    const body = src.slice(src.indexOf('    async handleChoice(choiceIndex) {'));
    const ask = body.indexOf('await this._askEndingBeforeChoice(choiceIndex)');
    assert.ok(ask > 0);
    assert.ok(ask < body.indexOf("this.ui.addMessage('player', choiceText)"));
    assert.ok(ask < body.indexOf('conversation.makeChoice(choiceIndex)'));
    // The phone's gate on the real popup
    const pm = src.match(/\n    async _askEndingBeforeChoice\(choiceIndex\) \{\n([\s\S]*?)\n    \}\n/);
    assert.ok(pm);
    const gate = new Function('choiceAsksEnding', 'confirmEndingBeforeChoice',
        `return async function (choiceIndex) {\n${pm[1]}\n};`)(H.choiceAsksEnding, H.confirmEndingBeforeChoice);
    fresh();
    window.objectivesManager = manager(['opt_a']);
    const phone = { isConversationActive: true, _holdChoicesWhileAsking() {}, conversation: { engine: { story: { currentChoices: [{ tags: ['ending_check'] }, { tags: [] }] } } } };
    assert.equal(await gate.call(phone, 1), true, 'untagged: taken');
    let p = gate.call(phone, 0);
    await tick();
    clickButton('ending-check-keep');
    assert.equal(await p, 'kept', 'Keep going: not taken, reported as kept (a ringer call hangs up)');
    const phone2 = { ...phone, _endingVisit: undefined };   // a new visit asks again
    p = gate.call(phone2, 0);
    await tick();
    clickButton('ending-check-end');
    assert.equal(await p, true, 'End the mission now: taken');
});

// ---- Code review R1 (engine feedback changes) ----

// m6: a question already up for another trigger does not decide the choice
test('a choice clicked while the credits\' question is up takes nothing, whatever that answer', async () => {
    fresh();
    window.objectivesManager = manager(['opt_a']);
    const credits = E.confirmEnding({ reason: 'credits' });
    await tick();
    assert.equal(window.endingCheck.isAsking(), true);
    const chat = personChat(tagged);
    chat.handleChoice(0);
    await tick();
    clickButton('ending-check-end');      // ends the mission for the credits
    assert.equal(await credits, true);
    await tick(); await tick();
    assert.deepEqual(chat.taken, [], 'the choice is not taken on the credits\' answer');
    assert.equal(window.endingCheck.isAsking(), false);
    // The phone's gate as well
    fresh();
    window.objectivesManager = manager(['opt_a']);
    const credits2 = E.confirmEnding({ reason: 'credits' });
    await tick();
    assert.equal(await H.confirmEndingBeforeChoice(['ending_check']), false, 'nothing asked, nothing taken');
    clickButton('ending-check-keep');
    assert.equal(await credits2, false);
    // Once the first question is answered, clicking the choice again asks as normal
    const again = H.confirmEndingBeforeChoice(['ending_check']);
    await tick();
    assert.ok(document.getElementById(E.ENDING_CHECK_ID));
    clickButton('ending-check-end');
    assert.equal(await again, true);
});

// m7: the phone's "message sent" sound is for a choice that is taken
test('phone chat: "message sent" plays after the ending check, not on the click', () => {
    const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
    const click = src.slice(src.indexOf("this.addEventListener(this.ui.elements.choicesContainer, 'click'"));
    assert.doesNotMatch(click.slice(0, click.indexOf('this._chooseOnce(choiceIndex);')), /message_sent/);
    const body = src.slice(src.indexOf('    async handleChoice(choiceIndex) {'));
    const ask = body.indexOf('await this._askEndingBeforeChoice(choiceIndex)');
    const sound = body.indexOf('this.playMessageSent?.();');
    assert.ok(ask > 0 && sound > ask, 'after the ending check');
    assert.ok(sound < body.indexOf("this.ui.addMessage('player', choiceText)"), 'beside the player line');
    assert.equal(src.split("sound.get('message_sent')").length - 1, 1, 'one place plays it');
});

// ---- saved across a reload ----

test('End the mission now (any trigger) is saved: after a simulated reload the credits do not ask again', async () => {
    fresh();
    window.objectivesManager = manager(['opt_a']);
    const p = E.confirmEnding({ reason: 'credits' });
    await tick();
    clickButton('ending-check-end');
    assert.equal(await p, true);
    const saved = JSON.parse(JSON.stringify(window.gameState.globalVariables));
    assert.deepEqual(saved.__ending_confirmed, ['opt_a']);
    // Reload: the module's memory is gone, the saved globals come back
    E._resetEndingCheck();
    window.gameState = { globalVariables: saved };
    assert.equal(E.endingNeedsAnswer({ manager: manager(['opt_a']) }), false);
    assert.equal(await E.confirmEnding({ reason: 'credits' }, { manager: manager(['opt_a']) }), true);
    assert.ok(document.getElementById(E.ENDING_CHECK_ID) === null);
    // An objective that opens later is still asked about
    assert.equal(E.endingNeedsAnswer({ manager: manager(['opt_a', 'opt_late']) }), true);
});

test('#ending_confirmed records the open objectives, survives a reload, and not one that opens later', async () => {
    fresh();
    window.objectivesManager = manager(['opt_a', 'opt_b']);
    window.NPCGameBridge = {};
    const results = await H.processGameActionTags(['ending_confirmed'], { showNotification() {} });
    assert.equal(results[0].success, true);
    assert.deepEqual(window.gameState.globalVariables.__ending_confirmed, ['opt_a', 'opt_b']);
    assert.equal(window.endingCheck.needsAnswer(), false, 'the credits and aim triggers would not ask');
    const saved = JSON.parse(JSON.stringify(window.gameState.globalVariables));
    E._resetEndingCheck();
    window.gameState = { globalVariables: saved };
    assert.equal(E.endingNeedsAnswer({ manager: manager(['opt_a', 'opt_b']) }), false);
    assert.equal(E.endingNeedsAnswer({ manager: manager(['opt_a', 'opt_b', 'opt_c']) }), true);
});

// ---- the lint rule ----

test('dialoguelint: #ending_check after the bracket with a divert on is reported; the other placements are not', () => {
    const rule = (src) => structureFindings(src).filter((f) => f.rule === 'ending-check-after-bracket');
    const bad = '=== hub ===\n+ [Walk me through it.] #ending_check\n    -> debrief\n=== debrief ===\nRuth: Go on.\n-> END\n';
    const found = rule(bad);
    assert.equal(found.length, 1);
    assert.equal(found[0].line, 2);
    assert.match(found[0].note, /Keep going cannot stop this debrief; put the tag inside the choice's brackets\./);
    // Inside the brackets: fine
    assert.equal(rule('=== hub ===\n+ [Walk me through it. #ending_check]\n    -> debrief\n=== debrief ===\nRuth: Go on.\n-> END\n').length, 0);
    // Followed by a tag that Keep going skips (the m01 and tesseract pattern): fine
    assert.equal(rule('=== hub ===\n+ [Debrief me.] #ending_check #set_global:start_debrief:true\n    -> debrief\n=== debrief ===\nOk.\n-> END\n').length, 0);
    assert.equal(rule('=== hub ===\n+ [Debrief me.] #ending_check\n    #set_global:start_debrief:true\n    -> debrief\n=== debrief ===\nOk.\n-> END\n').length, 0);
    // Nothing after it: fine
    assert.equal(rule('=== hub ===\n+ [Done.] #ending_check\n    -> END\n').length, 0);
});

// M01_ENDING_R2 m4: the line form of #ending_check in a call knot (warning); not in a text knot, not in the brackets.
test('dialoguelint: a line-level #ending_check in a call knot warns; text knots and the in-brackets form do not', () => {
    const rule = (src, channel = 'phone') => structureFindings(src, { channel }).filter((f) => f.rule === 'ending-check-line-in-call');
    const call = '=== extract_line_call ===\n// lint: call-knot\nReady?\n+ [On my way]\n    #ending_check\n    #set_global:end_go:true\n    Walk out.\n    #exit_conversation\n    -> END\n';
    const found = rule(call);
    assert.equal(found.length, 1);
    assert.equal(found[0].level, 'warn');
    assert.equal(found[0].line, 5);
    // reached through a divert from a marked knot: also a call knot
    assert.equal(rule('=== a ===\n// lint: call-knot\nHi.\n-> b\n=== b ===\n#ending_check\nBye.\n-> END\n').length, 1);
    // a text knot (no marker): fine
    assert.equal(rule(call.replace('// lint: call-knot\n', '')).length, 0);
    // person channel: not checked
    assert.equal(rule(call, 'person').length, 0);
    // a per-line `// lint: ignore <rule>` silences it, for a deliberate fixture; another rule's ignore does not
    assert.equal(rule(call.replace('    #ending_check\n', '    #ending_check // lint: ignore ending-check-line-in-call\n')).length, 0);
    assert.equal(rule(call.replace('    #ending_check\n', '    #ending_check // lint: ignore voiced-variable\n')).length, 1);
    // the in-brackets form in a call knot: fine
    assert.equal(rule('=== x ===\n// lint: call-knot\nReady?\n+ [On my way. #ending_check]\n    Go.\n    #exit_conversation\n    -> END\n').length, 0);
});

// M01_ENDING_FU R1 m1: m09's "Bring me in." carries the check on the choice, so Keep going returns before the
// choice is taken and the thread keeps its buttons (a line-level tag left a dead end).
test('m09 bring_in_confirm: #ending_check sits on the Bring me in choice, not on a line', () => {
    const src = readFileSync(join(root, 'scenarios/m09_digital_archaeology/ink/m09_phone_agent0x99.json'), 'utf8').replace(/^﻿/, '');
    const story = new globalThis.inkjs.Story(src);
    story.allowExternalFunctionFallbacks = true;
    try { story.BindExternalFunction('player_name', () => 'Agent'); } catch (e) { /* not declared */ }
    story.ChoosePathString('bring_in_confirm');
    const lineTags = [];
    while (story.canContinue) { story.Continue(); lineTags.push(...(story.currentTags || [])); }
    assert.ok(!lineTags.some((t) => /^ending_check\b/.test(t)), 'no line-level #ending_check before the choices');
    const bring = story.currentChoices.find((c) => /^Bring me in\./.test(c.text));
    assert.ok(bring, 'the Bring me in. choice is offered');
    assert.ok((bring.tags || []).includes('ending_check'), 'the choice carries #ending_check');
    // picking it still reaches the debrief tags and Bringing you in
    story.ChooseChoiceIndex(bring.index);
    const said = []; const tags = [];
    while (story.canContinue) { said.push(story.Continue()); tags.push(...(story.currentTags || [])); }
    assert.ok(said.some((l) => /Bringing you in/.test(l)));
    assert.ok(tags.includes('exit_conversation'));
    assert.ok(!tags.includes('ending_check'), 'the check is not repeated after the choice');
});
