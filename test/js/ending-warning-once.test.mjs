// R2-m5: the ending warning is asked once per conversation visit and never over a live choice menu.
//  - m10 shape (person chat): two #ending_check:early choices; "Keep going" on one, then the other is
//    taken without a second warning; the menu is hidden while the question is up and back after.
//  - m01 shape (phone text thread / outgoing call): "Go ahead." asks, the call menu is held while the
//    question is up, "Keep going" leaves "Not yet." live.
//  - a new visit (a new chat instance) warns again; a newly opened objective warns again.
// Run with: node --test test/js/ending-warning-once.test.mjs
// Copy list: ending-check.js (utils/display-dashes.js) in a temp dir, as ending-check-before-choice.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };

const dir = mkdtempSync(join(tmpdir(), 'ending-once-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const E = await import(pathToFileURL(join(dir, 'systems/ending-check.js')).href);
const H = await import(pathToFileURL(join(js, 'minigames/helpers/chat-helpers.js')).href);

function manager(ids) {
    return { aims: [{ status: 'active', tasks: ids.map((id) => ({ taskId: id, title: id, optional: true, status: 'active' })) }] };
}
const clickButton = (id) => document.getElementById(id).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const tick = () => new Promise((r) => setTimeout(r, 0));
const overlay = () => document.getElementById(E.ENDING_CHECK_ID);
const fresh = (ids = ['opt_a', 'opt_b']) => { E._resetEndingCheck(); window.gameState = { globalVariables: {} }; window.objectivesManager = manager(ids); };

// ---- the helper: once per visit ----

test('questionIds lists the open optional ids and whether required work blocks', () => {
    fresh();
    assert.deepEqual(E.endingQuestionIds(), { ids: ['opt_a', 'opt_b'], blocked: false });
    assert.equal(typeof window.endingCheck.questionIds, 'function');
});

test('once per visit: Keep going on one ending choice, the other goes ahead without a second warning (m10)', async () => {
    fresh();
    const visit = new Set();
    let p = H.confirmEndingBeforeChoice(['ending_check:early'], undefined, visit);
    await tick();
    assert.ok(overlay(), 'the first click asks');
    clickButton('ending-check-keep');
    assert.equal(await p, false);
    assert.deepEqual([...visit].sort(), ['opt_a', 'opt_b'], 'the visit remembers what it warned about');
    // the second early choice ("Step away from the console first")
    p = H.confirmEndingBeforeChoice(['ending_check:early'], undefined, visit);
    await tick();
    assert.equal(overlay(), null, 'no second dialog in the same visit');
    assert.equal(await p, true, 'the choice is taken');
    assert.equal(window.gameState.globalVariables.__ending_committed, undefined, 'an early ask commits nothing');
});

test('once per visit, plain tag: the repeat click takes the choice and commits the ending', async () => {
    fresh();
    const visit = new Set();
    let p = H.confirmEndingBeforeChoice(['ending_check'], undefined, visit);
    await tick();
    clickButton('ending-check-keep');
    assert.equal(await p, false);
    assert.equal(window.gameState.globalVariables.__ending_committed, undefined, 'Keep going commits nothing');
    p = H.confirmEndingBeforeChoice(['ending_check'], undefined, visit);
    await tick();
    assert.equal(overlay(), null);
    assert.equal(await p, true);
    assert.ok(window.gameState.globalVariables.__ending_committed, 'taken, so the ending is committed');
});

test('a newly opened objective is asked about even in the same visit', async () => {
    fresh(['opt_a']);
    const visit = new Set();
    let p = H.confirmEndingBeforeChoice(['ending_check'], undefined, visit);
    await tick();
    clickButton('ending-check-keep');
    await p;
    window.objectivesManager = manager(['opt_a', 'opt_c']);
    p = H.confirmEndingBeforeChoice(['ending_check'], undefined, visit);
    await tick();
    assert.ok(overlay(), 'opt_c is new this visit');
    clickButton('ending-check-keep');
    assert.equal(await p, false);
    assert.deepEqual([...visit].sort(), ['opt_a', 'opt_c']);
});

test('a new visit (a fresh Set) warns again', async () => {
    fresh();
    let p = H.confirmEndingBeforeChoice(['ending_check'], undefined, new Set());
    await tick();
    clickButton('ending-check-keep');
    await p;
    p = H.confirmEndingBeforeChoice(['ending_check'], undefined, new Set());
    await tick();
    assert.ok(overlay(), 'leaving and coming back asks again');
    clickButton('ending-check-keep');
    await p;
});

test('End the mission now is not remembered as a Keep going (the choice just proceeds)', async () => {
    fresh();
    const visit = new Set();
    const p = H.confirmEndingBeforeChoice(['ending_check'], undefined, visit);
    await tick();
    clickButton('ending-check-end');
    assert.equal(await p, true);
    assert.equal(visit.size, 0);
});

test('required work that blocks the ending is asked every time (informational, never skipped)', async () => {
    const visit = new Set(['opt_a', 'opt_b']);
    let asked = 0;
    const checker = {
        isAsking: () => false, needsAnswer: () => true,
        questionIds: () => ({ ids: ['opt_a', 'opt_b'], blocked: true }),
        confirm: async () => { asked++; return false; },
    };
    assert.equal(await H.confirmEndingBeforeChoice(['ending_check'], checker, visit), false);
    assert.equal(asked, 1);
});

// ---- holding the menu ----

test('holdChoicesWhileAsking hides and disables the menu, then restores it', () => {
    const box = document.createElement('div');
    H.holdChoicesWhileAsking(box, true);
    assert.equal(box.getAttribute('aria-disabled'), 'true');
    assert.ok(box.classList.contains('ending-asking'));
    assert.equal(box.style.pointerEvents, 'none');
    assert.equal(box.style.visibility, 'hidden');
    H.holdChoicesWhileAsking(box, false);
    assert.equal(box.getAttribute('aria-disabled'), null);
    assert.ok(!box.classList.contains('ending-asking'));
    assert.equal(box.style.visibility, '');
    H.holdChoicesWhileAsking(null, true);   // no container: no throw
});

// ---- the real person chat gate (m10 shape), lifted from source ----

const pcSrc = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
const ask = pcSrc.match(/\n    _askEndingBeforeChoice\(choiceIndex\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(ask, 'person chat _askEndingBeforeChoice found');
const hold = pcSrc.match(/\n    _holdChoicesWhileAsking\(on\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(hold, 'person chat _holdChoicesWhileAsking found');
const askEnding = new Function('choiceAsksEnding', 'choiceAsksEndingEarly', 'confirmEndingBeforeChoice', 'window',
    `return function (choiceIndex) {\n${ask[1]}\n};`)(H.choiceAsksEnding, H.choiceAsksEndingEarly, H.confirmEndingBeforeChoice, window);
const holdMenu = new Function('holdChoicesWhileAsking', `return function (on) {\n${hold[1]}\n};`)(H.holdChoicesWhileAsking);

/** A person chat stub at Tesseract's "I'll wait" menu: two early ending choices and "Not yet". */
function tesseractChat() {
    const box = document.createElement('div');
    document.body.appendChild(box);
    const result = { choices: [
        { text: 'Go on, then.', tags: ['ending_check:early'] },
        { text: 'Step away from the console first.', tags: ['ending_check:early'] },
        { text: 'Not yet. I want to finish something.', tags: [] },
    ] };
    const chat = {
        box, taken: [], conversation: {}, lastResult: result, ui: { elements: { choicesContainer: box } },
        replays: 0, _askEndingBeforeChoice: askEnding, _holdChoicesWhileAsking: holdMenu,
    };
    chat.handleChoice = function (i, { endingAnswered = false } = {}) {
        if (!endingAnswered && this._askEndingBeforeChoice(i)) return;
        this.taken.push(i);
    };
    return chat;
}

test('m10: the menu is hidden under the question, Keep going brings it back untouched, the second ending choice does not warn', async () => {
    fresh();
    const chat = tesseractChat();
    const before = chat.lastResult;
    chat.handleChoice(0);
    await tick();
    assert.ok(overlay(), 'the question is up');
    assert.equal(chat.box.style.visibility, 'hidden', 'the menu is not live under the dialog');
    assert.equal(chat.box.style.pointerEvents, 'none');
    clickButton('ending-check-keep');
    await tick();
    assert.equal(chat.box.style.visibility, '', 'the same menu is back');
    assert.equal(chat.lastResult, before, 'ink did not move: no line replayed');
    assert.deepEqual(chat.taken, [], 'Keep going took nothing');
    // "Step away from the console first": no second dialog
    chat.handleChoice(1);
    await tick();
    assert.equal(overlay(), null, 'warned once this visit');
    assert.deepEqual(chat.taken, [1], 'the choice went ahead');
});

test('m10: "Not yet" is never behind a dialog, and Keep going then "Not yet" asks nothing', async () => {
    fresh();
    const chat = tesseractChat();
    chat.handleChoice(0);
    await tick();
    clickButton('ending-check-keep');
    await tick();
    chat.handleChoice(2);
    await tick();
    assert.equal(overlay(), null);
    assert.deepEqual(chat.taken, [2]);
});

test('m10: a new visit (a new chat) warns again', async () => {
    fresh();
    let chat = tesseractChat();
    chat.handleChoice(0);
    await tick();
    clickButton('ending-check-keep');
    await tick();
    chat = tesseractChat();
    chat.handleChoice(1);
    await tick();
    assert.ok(overlay(), 'a second visit asks again');
    clickButton('ending-check-keep');
    await tick();
});

test('m10: End the mission now takes the choice and restores the menu first', async () => {
    fresh();
    const chat = tesseractChat();
    chat.handleChoice(0);
    await tick();
    clickButton('ending-check-end');
    await tick();
    assert.equal(chat.box.style.visibility, '');
    assert.deepEqual(chat.taken, [0]);
});

// ---- the real phone chat gate (m01 shape: a call's "Go ahead." / "Not yet."), lifted from source ----

const phSrc = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const pAsk = phSrc.match(/\n    async _askEndingBeforeChoice\(choiceIndex\) \{\n([\s\S]*?)\n    \}\n/);
const pDim = phSrc.match(/\n    _holdChoicesWhileAsking\(on\) \{\n([\s\S]*?)\n    \}\n/);
const pAside = phSrc.match(/\n    _setEndingChoicesAside\(askedIndex\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(pAsk && pDim && pAside, 'phone chat methods found');
const phoneAsk = new Function('choiceAsksEnding', 'confirmEndingBeforeChoice', 'window',
    `return async function (choiceIndex) {\n${pAsk[1]}\n};`)(H.choiceAsksEnding, H.confirmEndingBeforeChoice, window);
const phoneDim = new Function('holdChoicesWhileAsking', `return function (on) {\n${pDim[1]}\n};`)(H.holdChoicesWhileAsking);
const phoneAside = new Function(`return function (askedIndex) {\n${pAside[1]}\n};`)();

function hax() {
    const box = document.createElement('div');
    for (const t of ['Go ahead.', 'Not yet.']) {
        const b = document.createElement('button');
        b.className = 'choice-button';
        b.textContent = t;
        box.appendChild(b);
    }
    document.body.appendChild(box);
    return {
        box, _endingAsking: false, isConversationActive: true,
        conversation: { engine: { story: { currentChoices: [{ tags: ['ending_check'] }, { tags: [] }] } } },
        ui: { elements: { choicesContainer: box } },
        _askEndingBeforeChoice: phoneAsk, _holdChoicesWhileAsking: phoneDim, _setEndingChoicesAside: phoneAside,
    };
}

test('m01: the call menu is held while the warning is up; Keep going leaves "Not yet." live', async () => {
    fresh();
    const call = hax();
    const p = call._askEndingBeforeChoice(0);
    await tick();
    assert.ok(overlay(), 'the question is up');
    assert.equal(call.box.style.visibility, 'hidden', 'the call menu is not shown under the dialog');
    assert.equal(call.box.style.pointerEvents, 'none', 'and not usable');
    clickButton('ending-check-keep');
    assert.equal(await p, 'kept');
    assert.equal(call.box.style.visibility, '');
    call._setEndingChoicesAside(0);
    const [go, notYet] = call.box.querySelectorAll('.choice-button');
    assert.equal(go.hidden, true, 'the asked choice steps aside');
    assert.equal(notYet.hidden, false, '"Not yet." is live');
});

test('m01: a second ask in the same call visit does not warn again', async () => {
    fresh();
    const call = hax();
    let p = call._askEndingBeforeChoice(0);
    await tick();
    clickButton('ending-check-keep');
    assert.equal(await p, 'kept');
    p = call._askEndingBeforeChoice(0);
    await tick();
    assert.equal(overlay(), null);
    assert.equal(await p, true);
});

// ---- R1 fixes: the skipped repeat click is the agreement (B1) ----

test('B1 early tag: after Keep going then the skipped repeat click, nothing is left to ask and the credits and aim triggers pass silently', async () => {
    fresh();
    const visit = new Set();
    let p = H.confirmEndingBeforeChoice(['ending_check:early'], undefined, visit);
    await tick();
    clickButton('ending-check-keep');
    assert.equal(await p, false);
    assert.equal(window.endingCheck.needsAnswer(), true, 'Keep going alone records nothing');
    p = H.confirmEndingBeforeChoice(['ending_check:early'], undefined, visit);
    await tick();
    assert.equal(overlay(), null);
    assert.equal(await p, true);
    assert.equal(window.endingCheck.needsAnswer(), false, 'the skip recorded the agreement');
    assert.equal(window.gameState.globalVariables.__ending_committed, undefined, 'an early tag still commits nothing');
    assert.deepEqual([...window.gameState.globalVariables.__ending_confirmed].sort(), ['opt_a', 'opt_b']);
    // the later triggers: credits (scenario-music-events) and a concluding aim (objectives-manager) both gate on needsAnswer, then confirmEnding
    assert.equal(await E.confirmEnding({ reason: 'credits' }), true);
    assert.equal(overlay(), null, 'no warning over the credits');
    assert.equal(await E.confirmEnding({ reason: 'aim' }, { exceptTaskId: 'aim_task' }), true);
    assert.equal(overlay(), null, 'no warning at the concluding aim');
});

test('B1 plain tag: the skipped repeat click commits and records the agreement', async () => {
    fresh();
    const visit = new Set();
    let p = H.confirmEndingBeforeChoice(['ending_check'], undefined, visit);
    await tick();
    clickButton('ending-check-keep');
    await p;
    assert.equal(await H.confirmEndingBeforeChoice(['ending_check'], undefined, visit), true);
    assert.equal(window.endingCheck.needsAnswer(), false);
    assert.ok(window.gameState.globalVariables.__ending_committed);
});

test('B1: a skip over blocking required work records nothing (it never skips)', async () => {
    const visit = new Set(['opt_a']);
    let confirmed = 0;
    const checker = {
        isAsking: () => false, needsAnswer: () => true, commit() {}, confirmOpen() { confirmed++; },
        questionIds: () => ({ ids: ['opt_a'], blocked: true }), confirm: async () => false,
    };
    await H.confirmEndingBeforeChoice(['ending_check'], checker, visit);
    assert.equal(confirmed, 0);
});

// ---- m3: a person chat closed under its own question ----

test('m3: person chat cleanup answers the open question Keep going; a later End now commits nothing', async () => {
    fresh();
    const chat = tesseractChat();
    chat.handleChoice(0);
    await tick();
    assert.ok(overlay());
    const m = pcSrc.match(/(if \(this\._endingAsking\) \{\n\s+try \{ window\.endingCheck\?\.dismissQuestion[\s\S]*?\n        \})/);
    assert.ok(m, 'person chat cleanup guard found');
    assert.ok(pcSrc.indexOf(m[1]) > pcSrc.indexOf('    cleanup() {'), 'the guard sits in cleanup()');
    chat.conversation = null;   // the chat closed
    new Function(m[1]).call(chat);
    await tick();
    assert.equal(overlay(), null, 'the question is gone');
    assert.equal(chat.box.style.visibility, '', 'menu restored');
    assert.deepEqual(chat.taken, [], 'the choice was never taken');
    assert.equal(window.gameState.globalVariables.__ending_committed, undefined);
    assert.equal(window.endingCheck.needsAnswer(), true);
});
