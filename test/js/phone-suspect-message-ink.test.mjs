// The test mission's text threads: only the leaving reply counts as "nothing sent".
// Real InkEngine and PhoneChatConversation.choiceOnlyLeaves over the compiled ink.
// Run with: node test/js/phone-suspect-message-ink.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: PhoneChatConversation } = await imp('minigames/phone-chat/phone-chat-conversation.js');

for (const name of ['nadia_phone', 'tom_phone']) {
    test(`${name}: two messages and a way out`, () => {
        window.gameState = { globalVariables: {} };
        const engine = new InkEngine(name);
        engine.loadStory(readFileSync(join(root, `scenarios/test_phone_suspect/ink/${name}.json`), 'utf8').replace(/^\uFEFF/, ''));
        const conv = Object.create(PhoneChatConversation.prototype);
        Object.assign(conv, { npcId: name, npcManager: { getNPC: () => ({ id: name }) }, engine });
        engine.goToKnot('home');
        engine.continue();
        const before = engine.story.state.ToJson();
        assert.deepEqual([0, 1, 2].map((i) => conv.choiceOnlyLeaves(i)), [false, false, true]);
        assert.equal(engine.story.currentChoices.length, 3);
        assert.equal(engine.story.state.ToJson(), before, 'the story is left as it was');
    });
}
