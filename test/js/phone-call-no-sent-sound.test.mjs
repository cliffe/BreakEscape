// Owner, 28 Nov (ca03 trailer review): a choice on the phone call screen plays no "message
// sent" sound; a text phone thread still plays it. Runs the real method on a stand-in `this`.
// Run with: node --test test/js/phone-call-no-sent-sound.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const start = src.indexOf('    playMessageSent() {');
const end = src.indexOf('\n    }\n', start);
const body = src.slice(src.indexOf('{', start) + 1, end);
const playMessageSent = new Function(body);

function run(ui) {
    const played = [];
    globalThis.window = { game: { sound: { get: () => ({ play: (o) => played.push(o) }), add: () => null } } };
    playMessageSent.call({ ui });
    return played;
}

test('a text phone thread plays the sent sound', () => {
    assert.equal(run({ isCallMode: false }).length, 1);
    assert.equal(run(undefined).length, 1, 'no ui yet still plays');
});

test('the call screen (voiced call) plays no sent sound', () => {
    assert.deepEqual(run({ isCallMode: true }), []);
});

test('handleChoice still routes through playMessageSent', () => {
    const hc = src.slice(src.indexOf('    async handleChoice(choiceIndex) {'));
    assert.ok(hc.indexOf('this.playMessageSent?.();') > 0);
});
