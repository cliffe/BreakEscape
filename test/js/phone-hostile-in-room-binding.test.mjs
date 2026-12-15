// E1 (m04): setupExternalFunctions binds hostile_in_player_room and it reads the live managers.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'hostile-in-room-bind-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('minigames/phone-chat/phone-chat-conversation.js', 'phone-chat-conversation.mjs',
    (s) => s.replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
copy('systems/ink/ink-engine.js', 'ink-engine.mjs');
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.inkjs = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);
const { default: PhoneChatConversation } = await import(pathToFileURL(join(dir, 'phone-chat-conversation.mjs')).href);

function bound() {
    const fns = {};
    const engine = { story: {}, bindExternalFunction: (n, f) => { fns[n] = f; } };
    const conv = new PhoneChatConversation('caller', { getNPC: () => null }, engine);
    conv.setupExternalFunctions();
    return fns;
}

test('binds hostile_in_player_room and answers from the live managers', () => {
    const fns = bound();
    assert.equal(typeof fns.hostile_in_player_room, 'function');
    window.npcManager = { getAllNPCs: () => [
        { id: 'guard_a', roomId: 'r1' }, { id: 'guard_b', roomId: 'r1' }] };
    window.npcBehaviorManager = { getBehavior: (id) => ({ roomId: id === 'guard_a' ? 'r2' : 'r3' }) };
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
    window.currentPlayerRoom = 'r2';
    assert.equal(fns.hostile_in_player_room(''), true);
    assert.equal(fns.hostile_in_player_room('guard_a'), true);
    assert.equal(fns.hostile_in_player_room('guard_b'), false);
    window.currentPlayerRoom = 'r1';
    assert.equal(fns.hostile_in_player_room(''), false, 'authored room r1 is stale');
});

test('false without the managers, no throw', () => {
    const fns = bound();
    delete window.npcManager; delete window.npcBehaviorManager; delete window.npcHostileSystem;
    window.currentPlayerRoom = 'r1';
    assert.equal(fns.hostile_in_player_room(''), false);
});

test('the demo ink: the engine binding replaces the story fallback', async () => {
    const json = JSON.parse(readFileSync(join(here, '../../scenarios/test_hostile_in_room/ink/caller.json'), 'utf8').replace(/^\uFEFF/, ''));
    async function callText(playerRoom) {
        const conv = new PhoneChatConversation('caller', { getNPC: () => null, getConversationHistory: () => [] }, new InkEngine('caller'));
        assert.equal(await conv.loadStory(json), true);
        conv.setupExternalFunctions();
        conv.goToKnot('refuse_if_hostile');
        const lines = [];
        while (conv.engine.story.canContinue) lines.push(conv.engine.story.Continue().trim());
        return lines.filter(Boolean).join(' | ');
    }
    window.npcManager = { getAllNPCs: () => [{ id: 'guard_a', roomId: 'east_room' }, { id: 'guard_b', roomId: 'west_room' }] };
    window.npcBehaviorManager = { getBehavior: (id) => ({ roomId: id === 'guard_a' ? 'mid_room' : 'west_room' }) };
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
    window.currentPlayerRoom = 'mid_room';
    assert.equal(await callText(), 'Hostile in your room. | That one is.');
    window.currentPlayerRoom = 'west_room';
    assert.equal(await callText(), 'Hostile in your room. | Not the chaser.');
    window.currentPlayerRoom = 'east_room';
    assert.equal(await callText(), 'Clear.', 'guard_a is in mid_room now, not its authored east_room');
});
