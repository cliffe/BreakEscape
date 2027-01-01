// A chat reopened while a hand-in's answer is still out shows its background behind the waiting note, not the
// black frame the portrait holds until the first line. The method is lifted out of the source and run on a stub.
// Run with: node test/js/person-chat-reopen-wait-background.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/person-chat/person-chat-minigame.js'), 'utf8');
const m = src.match(/\n    async _awaitQuestAnswerOnReopen\(\) \{\n([\s\S]*?)\n    \}\n/);
const AsyncFunction = (async () => {}).constructor;
console.log = () => {};
globalThis.window = {};

function run(pending) {
    window.deductionRuntime = { questHandInSent: () => true };
    const wait = new AsyncFunction('questTagPending', 'pushDeductionGlobalsToStory', m[1]);
    const calls = [];
    const chat = {
        npcId: 'n', _holdQuestTags() {},
        ui: {
            revealPortrait: () => calls.push('reveal'), // brings the person in: not during the wait
            portraitRenderer: { _holdingForContent: true, render() { calls.push(this._holdingForContent ? 'black' : 'background'); } }
        },
        _waitNote: async (p) => { calls.push('note'); await p; }
    };
    return { calls, done: wait.call(chat, () => pending, () => {}) };
}

test('with an answer out: the background alone is shown before the waiting note', async () => {
    const { calls, done } = run(Promise.resolve());
    assert.equal(await done, true);
    assert.deepEqual(calls, ['background', 'note']);
});

test('with nothing out: the first line decides what is shown, as before', async () => {
    const { calls, done } = run(null);
    assert.equal(await done, true);
    assert.deepEqual(calls, []);
});
