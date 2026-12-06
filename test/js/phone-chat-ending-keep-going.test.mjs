// A phone line tagged #ending_check answered "Keep going" prints nothing (lab_tesseract_trials
// "I'm clear. Debrief me." printed "On my way to you." with no debrief). The gate is
// _endingKeptGoing; handleChoice and _presentOutput drop the batch's text when it is true.
// Run with: node --test test/js/phone-chat-ending-keep-going.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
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
    return { conversation, isConversationActive: true, _endingAsking: false };
}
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
test('handleChoice hangs up a ringer call only on "kept"', () => {
    const h = src.match(/const taken = await this\._askEndingBeforeChoice\(choiceIndex\);\n([\s\S]*?)if \(!taken\) return;/);
    assert.ok(h, 'handleChoice branch found');
    assert.match(h[1], /taken === 'kept'/);
    assert.match(h[1], /if \(this\.params\?\.ringerCall\) this\._exitRingerCall\(\);/);
});
