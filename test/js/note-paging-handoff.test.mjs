/**
 * Container note paging: the hand-off between readers (EH1 slice 1).
 * Run: node --max-old-space-size=2048 test/js/note-paging-handoff.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, settle, note, log, current, slots, BOX, openBox, closeViewer, MinigameFramework } from './helpers/note-paging-harness.mjs';

const NPC_ITEM = () => ({ scenarioData: { id: 'npc_jo_items', name: 'Jo' } });
const NPC_OPTS = { mode: 'npc', npcId: 'jo', npcDisplayName: 'Jo', npcAvatar: null };

// Behaviour 11: an NPC item list reopens with what is left (it has no server record to reload)
test('NPC list: after a note is read the list reopens with the remaining items', async () => {
    const items = [note('a', 'Memo A'), note('b', 'Memo B'), { type: 'key', id: 'k', name: 'Small key', takeable: true }];
    setup(items);
    window.pendingConversationReturn = { npcId: 'jo' };
    await openBox(items, NPC_ITEM(), false, false, NPC_OPTS);
    assert.equal(slots().length, 3);
    slots()[0].click();
    await settle(20);
    assert.equal(current()._sceneType, 'notes');
    await closeViewer();
    assert.equal(current()?._sceneType, 'container', 'the list is back');
    assert.equal(slots().length, 2, 'the list reopens with what is left, not empty');
});
