// has_rfid_cloner says the PLAYER carries a cloner: it is set from the player's inventory when a person chat
// opens. The held-items resync that runs when an NPC hands something over must leave it alone (m05 release
// play: Owen's "Lean over his log screen" choice vanished after he handed something over).
// Person chat runs PhoneChatConversation (person-chat-minigame.js); person-chat-conversation.js is not loaded
// by the game, so this test checks which class is wired as well.
// Run with: node test/js/person-chat-player-cloner-var.test.mjs

import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'person-cloner-var-test-'));
after(() => rmSync(dir, { recursive: true, force: true }));
const read = p => readFileSync(join(js, p), 'utf8');
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(read(src)));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/ink/ink-engine.js', 'ink-engine.mjs');
copy('minigames/phone-chat/phone-chat-conversation.js', 'phone-chat-conversation.mjs',
    s => s.replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

const listeners = {};
const eventDispatcher = {
    on: (name, fn) => { (listeners[name] ||= []).push(fn); },
    off: () => {},
    emit: (name, data) => (listeners[name] || []).forEach(fn => fn(data))
};
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);
const { default: PhoneChatConversation } = await import(pathToFileURL(join(dir, 'phone-chat-conversation.mjs')).href);
const owen = JSON.parse(readFileSync(join(root, 'scenarios/m05_insider_trading/ink/m05_npc_owen_gallagher.json'), 'utf8')
    .replace(/^\uFEFF/, ''));

async function open(id, itemsHeld, cloner) {
    const npc = { id, itemsHeld };
    const conv = new PhoneChatConversation(id, { getNPC: () => npc }, new InkEngine(id));
    await conv.loadStory(owen);
    const story = conv.engine.story;
    story.variablesState.has_rfid_cloner = cloner;   // what syncInventoryVariablesToStory does at open
    return { npc, story };
}
const leanOffered = story => {
    story.ChoosePathString('hub');
    while (story.canContinue) story.Continue();
    return story.currentChoices.some(c => /Lean over his log screen/.test(c.text));
};

test('person chat runs the conversation class tested here', () => {
    const code = read('minigames/person-chat/person-chat-minigame.js');
    assert.match(code, /import PhoneChatConversation from '\.\.\/phone-chat\/phone-chat-conversation\.js'/);
    assert.match(code, /this\.conversation = new PhoneChatConversation\(/);
});

test('the lean choice survives Owen handing something over', async () => {
    const { npc, story } = await open('owen_a', [{ type: 'notes' }, { type: 'keycard' }], true);
    assert.ok(leanOffered(story), 'offered at open');
    npc.itemsHeld = [{ type: 'notes' }];
    eventDispatcher.emit('npc_items_changed', { npcId: 'owen_a' });
    assert.equal(story.variablesState.has_rfid_cloner, true);
    assert.ok(leanOffered(story), 'still offered after the hand-over');
});

test('no cloner stays no cloner, even if the NPC holds one', async () => {
    const { story } = await open('owen_b', [{ type: 'rfid_cloner' }], false);
    eventDispatcher.emit('npc_items_changed', { npcId: 'owen_b' });
    assert.equal(story.variablesState.has_rfid_cloner, false);
    assert.ok(!leanOffered(story));
});
