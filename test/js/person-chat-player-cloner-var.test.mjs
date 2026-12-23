// has_rfid_cloner says the PLAYER holds a cloner: it is set from the player's inventory when the chat opens.
// The held-items resync that runs when an NPC hands something over must leave it alone (m05 release play:
// Owen's "Lean over his log screen" choice vanished after he handed over the door log).
// Run with: node test/js/person-chat-player-cloner-var.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'person-cloner-var-test-'));
const read = p => readFileSync(join(js, p), 'utf8');
writeFileSync(join(dir, 'influence-message.mjs'), 'export const getInfluenceMessage = () => "";');
writeFileSync(join(dir, 'conversation.mjs'), read('minigames/person-chat/person-chat-conversation.js')
    .replace("'../helpers/influence-message.js'", "'./influence-message.mjs'"));
const { default: PersonChatConversation } = await import(pathToFileURL(join(dir, 'conversation.mjs')).href);

const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || inkjs.default.Story;
const owen = readFileSync(join(root, 'scenarios/m05_insider_trading/ink/m05_npc_owen_gallagher.json'), 'utf8').replace(/^\uFEFF/, '');

globalThis.window = { gameState: { globalVariables: {} } };

function open(itemsHeld, cloner) {
    const story = new Story(owen);
    const conv = new PersonChatConversation({ id: 'owen_gallagher', itemsHeld }, {});
    conv.inkEngine = {
        story,
        setVariable: (k, v) => { story.variablesState[k] = v; },
        getInkAssignedVarNames: () => new Set()
    };
    story.variablesState.has_rfid_cloner = cloner;   // what syncInventoryVariablesToStory does at open
    return { story, conv };
}
const leanOffered = story => {
    story.ChoosePathString('hub');
    while (story.canContinue) story.Continue();
    return story.currentChoices.some(c => /Lean over his log screen/.test(c.text));
};

test('the lean choice survives Owen handing something over', () => {
    const { story, conv } = open([{ type: 'notes' }], true);
    assert.ok(leanOffered(story), 'offered at open');
    conv.npc.itemsHeld = [];
    conv.syncItemsToInk();
    assert.equal(story.variablesState.has_rfid_cloner, true);
    assert.ok(leanOffered(story), 'still offered after the handover');
});

test('no cloner stays no cloner, even if the NPC holds one', () => {
    const { story, conv } = open([{ type: 'rfid_cloner' }], false);
    conv.syncItemsToInk();
    assert.equal(story.variablesState.has_rfid_cloner, false);
    assert.ok(!leanOffered(story));
});
