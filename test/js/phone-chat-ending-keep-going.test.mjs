// A phone line tagged #ending_check answered "Keep going" prints nothing (lab_tesseract_trials
// "I'm clear. Debrief me." printed "On my way to you." with no debrief). The gate is
// _endingKeptGoing; handleChoice and _presentOutput drop the batch's text when it is true.
// Run with: node --test test/js/phone-chat-ending-keep-going.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const H = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/helpers/chat-helpers.js')).href);
const m = src.match(/\n    async _endingKeptGoing\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(m, '_endingKeptGoing found');
const gate = new Function(`return async function (${m[1]}) {\n${m[2]}\n};`)();

test('no ending_check tag: never asks', async () => {
    let asked = 0;
    globalThis.window = { endingCheck: { confirm: async () => { asked++; return false; } } };
    assert.equal(await gate(['speaker:agent_0x99', 'set_global:x:true']), false);
    assert.equal(asked, 0);
});
test('ending_check, End: not kept going', async () => {
    globalThis.window = { endingCheck: { confirm: async () => true } };
    assert.equal(await gate(['ending_check', 'set_global:a:true']), false);
});
test('ending_check, Keep going: kept going', async () => {
    globalThis.window = { endingCheck: { confirm: async () => false } };
    assert.equal(await gate(['speaker:x', 'ending_check']), true);
});
test('ending_check without the module: not kept going', async () => {
    globalThis.window = {};
    assert.equal(await gate(['ending_check']), false);
});
test('both display paths call the gate before typing', () => {
    assert.equal((src.match(/await this\._endingKeptGoing\?\.\(/g) || []).length, 2);
});

// The in-brackets path (a choice tagged #ending_check): "Keep going" on a ringer call hangs up.
const ask = src.match(/\n    async _askEndingBeforeChoice\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(ask, '_askEndingBeforeChoice found');
function makeAsk(confirmResult) {
    const fn = new Function('choiceAsksEnding', 'confirmEndingBeforeChoice',
        `return async function (${ask[1]}) {\n${ask[2]}\n};`);
    return fn(() => true, async () => confirmResult);
}
function ctx() {
    const conversation = { engine: { story: { currentChoices: [{ tags: ['ending_check'] }] } } };
    const dims = [];
    return { conversation, isConversationActive: true, _endingAsking: false, dims, _holdChoicesWhileAsking(on) { dims.push(on); } };
}
test('A38: the choices are dimmed while the question is up and restored after, on every answer', async () => {
    for (const answer of [true, false]) {
        const c = ctx();
        await makeAsk(answer).call(c, 0);
        assert.deepEqual(c.dims, [true, false], `dim then restore (confirm ${answer})`);
    }
    const c = ctx();
    const throws = new Function('choiceAsksEnding', 'confirmEndingBeforeChoice',
        `return async function (${ask[1]}) {\n${ask[2]}\n};`)(() => true, async () => { throw new Error('x'); });
    await throws.call(c, 0).catch(() => {});
    assert.equal(c.dims[c.dims.length - 1], false, 'restored even if the question throws');
});
const dim = src.match(/\n    _holdChoicesWhileAsking\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
test('A38: _holdChoicesWhileAsking sets and clears aria-disabled and pointer-events (the shared helper)', () => {
    assert.ok(dim, '_holdChoicesWhileAsking found');
    const fn = new Function('holdChoicesWhileAsking', `return function (${dim[1]}) {\n${dim[2]}\n};`)(H.holdChoicesWhileAsking);
    const attrs = {};
    const el = {
        style: {}, classList: { toggle() {}, add() {}, remove() {} },
        setAttribute(k, v) { attrs[k] = v; }, removeAttribute(k) { delete attrs[k]; },
    };
    const self = { ui: { elements: { choicesContainer: el } } };
    fn.call(self, true);
    assert.equal(attrs['aria-disabled'], 'true');
    assert.equal(el.style.pointerEvents, 'none');
    fn.call(self, false);
    assert.equal(attrs['aria-disabled'], undefined);
    assert.notEqual(el.style.pointerEvents, 'none');
});
globalThis.window = {};
test('in-brackets check: End takes the choice (true)', async () => {
    assert.equal(await makeAsk(true).call(ctx(), 0), true);
});
test('in-brackets check: Keep going resolves "kept"', async () => {
    assert.equal(await makeAsk(false).call(ctx(), 0), 'kept');
});
test('in-brackets check: phone closed meanwhile is false, not kept', async () => {
    const c = ctx();
    const fn = new Function('choiceAsksEnding', 'confirmEndingBeforeChoice',
        `return async function (${ask[1]}) {\n${ask[2]}\n};`)(() => true, async () => { c.isConversationActive = false; return false; });
    assert.equal(await fn.call(c, 0), false);
});
test('in-brackets check: the nudge branch is false, not kept', async () => {
    const c = ctx();
    c._endingAsking = true;
    globalThis.window = { endingCheck: { isAsking: () => true, nudge() {} } };
    assert.equal(await makeAsk(false).call(c, 0), false);
    globalThis.window = {};
});
// handleChoice itself, run on a stub: lift the method body and drive the 'kept' branch.
function liftHandleChoice() {
    const start = src.indexOf('\n    async handleChoice(choiceIndex) {\n') + '\n    async handleChoice(choiceIndex) {\n'.length;
    let depth = 1, i = start;
    for (; i < src.length && depth > 0; i++) {
        if (src[i] === '{') depth++; else if (src[i] === '}') depth--;
    }
    const body = src.slice(start, i - 1);
    return new Function(`return async function (choiceIndex) {\n${body}\n};`)();
}
function choiceCtx({ taken, ringerCall = { id: 'c1' } }) {
    const calls = { exit: [], make: 0, ask: 0, sent: 0 };
    const container = {
        innerHTML: '<button class="choice-button">Keep</button>',
        querySelectorAll: () => [{ dataset: { text: 'On my way.' }, textContent: 'On my way.' }],
    };
    const self = {
        conversation: { makeChoice() { calls.make++; return { text: '', tags: [], canContinue: false, choices: [] }; } },
        isConversationActive: true,
        params: { ringerCall },
        _pace: () => Promise.resolve(), _resetSkip() {}, _beginBatch() { return 0; }, _stopOpening() {},
        ui: { fastForwardOpening: () => false, elements: { choicesContainer: container }, addMessage() { calls.sent++; } },
        playMessageSent() { calls.sent++; },
        _askEndingBeforeChoice: async () => { calls.ask++; return taken; },
        _exitRingerCall(opts) { calls.exit.push(opts); },
        _setEndingChoicesAside(i) { calls.aside = i; },
        _forcedCallHasOnlyEndingChoices: () => false,
    };
    return { self, calls, container };
}
test('handleChoice, ringer call, Keep going: the call stays up at the same choice, buttons live, nothing taken', async () => {
    const handle = liftHandleChoice();
    const { self, calls, container } = choiceCtx({ taken: 'kept' });
    await handle.call(self, 0);
    assert.equal(calls.exit.length, 0, 'no hang-up');
    assert.equal(calls.make, 0, 'the ink choice is not consumed');
    assert.equal(calls.sent, 0, 'no sent bubble');
    assert.notEqual(container.innerHTML, '', 'the call buttons are still there');
    assert.equal(calls.aside, undefined, 'the asked choice is not set aside on a call');
    assert.equal(self.isConversationActive, true, 'the call is still in progress');
});
test('handleChoice, ringer call, a second Keep going leaves the same live call', async () => {
    const handle = liftHandleChoice();
    const { self, calls } = choiceCtx({ taken: 'kept' });
    for (let n = 0; n < 2; n++) {
        await handle.call(self, 0);
        assert.equal(calls.exit.length, 0);
        assert.equal(calls.make, 0);
        assert.equal(self.isConversationActive, true);
    }
});
test('handleChoice, text thread (no ringerCall), Keep going: stays open with the choices', async () => {
    const handle = liftHandleChoice();
    const { self, calls, container } = choiceCtx({ taken: 'kept', ringerCall: null });
    await handle.call(self, 0);
    assert.equal(calls.exit.length, 0);
    assert.equal(calls.make, 0);
    assert.notEqual(container.innerHTML, '');
    assert.equal(calls.aside, 0, 'the asked choice steps aside');
    assert.equal(self.isConversationActive, true);
});
test('handleChoice, taken false (overlay gone): neither hangs up nor takes the choice', async () => {
    const handle = liftHandleChoice();
    const { self, calls } = choiceCtx({ taken: false });
    await handle.call(self, 0);
    assert.equal(calls.exit.length, 0);
    assert.equal(calls.make, 0);
});
test('_exitRingerCall({closePhone}) marks _noReopen, and the ringer adapter reports it', () => {
    const ex = src.match(/\n    _exitRingerCall\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
    assert.ok(ex);
    const calls = [];
    const self = { saveStoryState() { calls.push('save'); }, _tellRingerStoryDone() { calls.push('tell'); }, _resetAfterRingerCall() { calls.push('reset'); },
        _completeRingerCallWithBeat(v) { calls.push(['beat', v]); } };
    new Function(`return function (${ex[1]}) {\n${ex[2]}\n};`)().call(self, { closePhone: true });
    assert.equal(self._noReopen, true);
    assert.equal(self._endedByCall, true);
    assert.deepEqual(calls, ['save', 'tell', 'reset', ['beat', true]]);
    const other = { saveStoryState() {}, _tellRingerStoryDone() {}, _resetAfterRingerCall() {}, _completeRingerCallWithBeat() {} };
    new Function(`return function (${ex[1]}) {\n${ex[2]}\n};`)().call(other);
    assert.equal(other._noReopen, undefined, 'any other end leaves the reopen alone');
    const dom = readFileSync(join(here, '../../public/break_escape/js/minigames/phone-chat/phone-ringer-dom.js'), 'utf8');
    assert.match(dom, /noReopen: ending\._noReopen === true/);
});

// "Keep going" on a text thread: the ending question's own choice steps aside (m09).
const aside = src.match(/\n    _setEndingChoicesAside\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(aside, '_setEndingChoicesAside found');
function fakeButtons(n) {
    const b = Array.from({ length: n }, () => ({ hidden: false, focused: false, focus() { this.focused = true; } }));
    b.list = b;
    return { choicesContainer: { querySelectorAll: () => b } , b };
}
const setAside = new Function(`return function (${aside[1]}) {\n${aside[2]}\n};`)();
test('keep going hides the asked choice and focuses the next one', () => {
    const { choicesContainer, b } = fakeButtons(2);
    setAside.call({ ui: { elements: { choicesContainer } } }, 0);
    assert.equal(b[0].hidden, true);
    assert.equal(b[1].hidden, false);
    assert.equal(b[1].focused, true);
});
test('keep going on a lone choice leaves it showing', () => {
    const { choicesContainer, b } = fakeButtons(1);
    setAside.call({ ui: { elements: { choicesContainer } } }, 0);
    assert.equal(b[0].hidden, false);
});
test('handleChoice ignores a hidden button: nothing is asked, nothing taken', async () => {
    const handle = liftHandleChoice();
    const { self, calls } = choiceCtx({ taken: 'kept', ringerCall: null });
    self.ui.elements.choicesContainer.querySelectorAll = () => [{ hidden: true, dataset: { text: 'x' }, textContent: 'x' }];
    await handle.call(self, 0);
    assert.equal(calls.ask, 0, 'the question is not put for a hidden choice');
    assert.equal(calls.make, 0);
    assert.equal(calls.aside, undefined);
});

// m7: a forced call (close locked) whose only visible choices are ending choices would trap the player
test('handleChoice, forced ringer call with only ending choices left, Keep going: hangs up instead of trapping', async () => {
    const handle = liftHandleChoice();
    const { self, calls } = choiceCtx({ taken: 'kept' });
    self._forcedCallHasOnlyEndingChoices = () => true;
    await handle.call(self, 0);
    assert.deepEqual(calls.exit, [{ closePhone: true }], 'the old hang-up is the way out');
    assert.equal(calls.make, 0, 'the ending choice is still not taken');
});
test('handleChoice, forced ringer call with another choice visible, Keep going: the call stays live', async () => {
    const handle = liftHandleChoice();
    const { self, calls } = choiceCtx({ taken: 'kept' });
    self._forcedCallHasOnlyEndingChoices = () => false;
    await handle.call(self, 0);
    assert.equal(calls.exit.length, 0);
    assert.equal(self.isConversationActive, true);
});
const trapFn = src.match(/\n    _forcedCallHasOnlyEndingChoices\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
test('_forcedCallHasOnlyEndingChoices: true only when close is locked and every visible choice is an ending choice', () => {
    assert.ok(trapFn, '_forcedCallHasOnlyEndingChoices found');
    const fn = new Function('phoneCloseLocked', 'choiceAsksEnding',
        `return function (${trapFn[1]}) {\n${trapFn[2]}\n};`)(
        (p) => p?.disableClose === true, (tags) => (tags || []).includes('ending_check'));
    const build = ({ locked, hidden = [], tags }) => ({
        params: { disableClose: locked },
        ui: { elements: { choicesContainer: { querySelectorAll: () => tags.map((_, i) => ({ hidden: hidden.includes(i) })) } } },
        conversation: { engine: { story: { currentChoices: tags.map((t) => ({ tags: t })) } } },
    });
    const E = ['ending_check'];
    assert.equal(fn.call(build({ locked: true, tags: [E] })), true, 'a lone ending choice on a forced call');
    assert.equal(fn.call(build({ locked: true, tags: [E, []] })), false, 'another choice is visible');
    assert.equal(fn.call(build({ locked: true, tags: [E, []], hidden: [1] })), true, 'the other choice is hidden');
    assert.equal(fn.call(build({ locked: false, tags: [E] })), false, 'X works on an unlocked call');
    assert.equal(fn.call(build({ locked: true, tags: [] })), false, 'no choices shown: nothing to call a trap');
    assert.equal(fn.call(build({ locked: true, tags: [E], hidden: [0] })), false, 'every choice hidden: nothing to call a trap');
});
