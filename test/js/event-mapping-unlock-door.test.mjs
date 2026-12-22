// F19: an NPC eventMapping `unlockDoor: "<room_id>"` (or a list) unlocks the door
// through the server's NPC unlock path, so it persists. Checks the manager hands each
// room to NPCGameBridge.unlockDoor with the mapping's NPC, the bridge calls the 'npc'
// unlock with that NPC when no conversation is open, and the validator knows the field
// and checks the room. Run with: node --test test/js/event-mapping-unlock-door.test.mjs

import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const sys = join(root, 'public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'unlock-door-mapping-test-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(sys, '../utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
writeFileSync(join(dir, 'npc-game-bridge.mjs'), readFileSync(join(sys, 'npc-game-bridge.js'), 'utf8'));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const { NPCGameBridge } = await import(pathToFileURL(join(dir, 'npc-game-bridge.mjs')).href);

function makeDispatcher() {
    const listeners = new Map();
    const emitted = [];
    return {
        emitted,
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { emitted.push([name, data]); (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

const tick = () => new Promise(r => setTimeout(r, 0));

test('the mapping config carries unlockDoor', () => {
    const m = new NPCManager(makeDispatcher(), null);
    assert.equal(m._buildMappingConfig({ eventPattern: 'x', unlockDoor: 'vault' }, 0).unlockDoor, 'vault');
    assert.deepEqual(m._buildMappingConfig({ eventPattern: 'x', unlockDoor: ['a', 'b'] }, 0).unlockDoor, ['a', 'b']);
});

test('a firing mapping asks the bridge to unlock each room as its own NPC, in order', async () => {
    const calls = [];
    window.NPCGameBridge = { unlockDoor: async (roomId, npcId) => { calls.push([roomId, npcId]); await tick(); return { success: true }; } };
    try {
        const m = new NPCManager(makeDispatcher(), null);
        m.npcs.set('handler', { id: 'handler', npcType: 'phone' });
        m._setupEventMappings('handler', [{ eventPattern: 'global_variable_changed:alarm_off', unlockDoor: ['vault', 'annex'] }]);
        m.eventDispatcher.emit('global_variable_changed:alarm_off', { value: true });
        for (let i = 0; i < 5; i++) await tick();
        assert.deepEqual(calls, [['vault', 'handler'], ['annex', 'handler']]);
    } finally { delete window.NPCGameBridge; }
});

test('the bridge unlocks as the given NPC with no conversation open, and emits door_unlocked_by_npc', async () => {
    const unlocks = [];
    const dispatcher = makeDispatcher();
    window.ApiClient = { unlock: async (...args) => { unlocks.push(args); return { success: true }; } };
    window.breakEscapeConfig = { gameId: 7 };
    window.eventDispatcher = dispatcher;
    window.currentConversationNPCId = null;
    window.gameScenario = { rooms: { vault: { locked: true } } };
    try {
        const bridge = new NPCGameBridge();
        const result = await bridge.unlockDoor('vault', 'handler');
        assert.equal(result.success, true);
        assert.deepEqual(unlocks, [['door', 'vault', 'handler', 'npc']]);
        assert.equal(window.gameScenario.rooms.vault.locked, false);
        assert.deepEqual(dispatcher.emitted.find(([n]) => n === 'door_unlocked_by_npc')?.[1],
            { roomId: 'vault', npcId: 'handler', source: 'npc' });

        // Without an override it still needs a conversation, as before
        const noCtx = await bridge.unlockDoor('vault');
        assert.equal(noCtx.success, false);
    } finally {
        delete window.ApiClient; delete window.breakEscapeConfig; delete window.eventDispatcher; delete window.gameScenario;
    }
});

test('the bridge: quietIfRepeat stays quiet only when the server says alreadyUnlocked (E-Gate R2 M2)', async () => {
    const dispatcher = makeDispatcher();
    let answer = { success: true, alreadyUnlocked: false };
    window.ApiClient = { unlock: async () => answer };
    window.breakEscapeConfig = { gameId: 7 };
    window.eventDispatcher = dispatcher;
    window.gameScenario = { rooms: { vault: { locked: true } } };
    const fired = () => dispatcher.emitted.filter(([n]) => n === 'door_unlocked_by_npc').length;
    try {
        const bridge = new NPCGameBridge();
        let r = await bridge.unlockDoor('vault', 'handler', { quietIfRepeat: true });
        assert.equal(fired(), 1, 'first unlock fires');
        assert.equal(r.alreadyUnlocked, false);
        answer = { success: true, alreadyUnlocked: true };
        r = await bridge.unlockDoor('vault', 'handler', { quietIfRepeat: true });
        assert.equal(fired(), 1, 'a repeat the server reports stays quiet');
        assert.equal(r.alreadyUnlocked, true);
        r = await bridge.unlockDoor('vault', 'handler');
        assert.equal(fired(), 2, 'an ordinary caller (a mapping) is not silenced by a repeat');
        r = await bridge.unlockDoor('vault', 'handler', { quiet: true });
        assert.equal(fired(), 2, 'quiet still means quiet');
    } finally {
        delete window.ApiClient; delete window.breakEscapeConfig; delete window.eventDispatcher; delete window.gameScenario;
    }
});

test('the bridge (E-Gate R3 m1): a retry of this page\'s own unlock announces once; a fresh page stays quiet', async () => {
    const dispatcher = makeDispatcher();
    let answer = null;
    window.ApiClient = { unlock: async () => { if (answer instanceof Error) throw answer; return answer; } };
    window.breakEscapeConfig = { gameId: 7 };
    window.eventDispatcher = dispatcher;
    window.gameScenario = { rooms: { vault: { locked: true } } };
    const fired = () => dispatcher.emitted.filter(([n]) => n === 'door_unlocked_by_npc').length;
    try {
        // Lost answer: the server recorded the unlock, the client never heard back.
        let bridge = new NPCGameBridge();
        answer = new Error('network lost');
        let r = await bridge.unlockDoor('vault', 'handler', { quietIfRepeat: true });
        assert.equal(r.success, false);
        assert.equal(fired(), 0);
        answer = { success: true, alreadyUnlocked: true };
        r = await bridge.unlockDoor('vault', 'handler', { quietIfRepeat: true });
        assert.equal(fired(), 1, 'the retry after a lost answer announces');
        assert.equal(r.repeat, false, 'this page sent it: not a repeat');
        assert.equal(r.alreadyUnlocked, true);
        // A further retry (the room failed to load, say) does not announce twice.
        r = await bridge.unlockDoor('vault', 'handler', { quietIfRepeat: true });
        assert.equal(fired(), 1, 'announced once per page');
        assert.equal(r.repeat, false);
        // A fresh page (a reload or a second device) on the same run stays quiet.
        bridge = new NPCGameBridge();
        r = await bridge.unlockDoor('vault', 'handler', { quietIfRepeat: true });
        assert.equal(fired(), 1, 'a fresh page stays quiet');
        assert.equal(r.repeat, true);
        // Another NPC's unlock of the same room is its own key.
        answer = { success: true, alreadyUnlocked: false };
        await bridge.unlockDoor('vault', 'clerk', { quietIfRepeat: true });
        assert.equal(fired(), 2);
    } finally {
        delete window.ApiClient; delete window.breakEscapeConfig; delete window.eventDispatcher; delete window.gameScenario;
    }
});

const ruby = rubySync(['--version']);
test('validator: unlockDoor is a known mapping field and its rooms must exist',
    { skip: ruby.status !== 0 && 'ruby not found' }, () => {
        const scenario = {
            rooms: {
                hall: {
                    type: 'room_office', connections: { north: 'vault' },
                    npcs: [{
                        id: 'guard', npcType: 'person', eventMappings: [
                            { eventPattern: 'a', unlockDoor: 'vault' },
                            { eventPattern: 'b', unlockDoor: ['vault', 'nowhere'] }
                        ]
                    }]
                },
                vault: { type: 'room_office', connections: { south: 'hall' }, locked: true }
            }
        };
        const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_unknown_fields(JSON.parse(STDIN.read)))`;
        const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
        assert.equal(r.status, 0, r.stderr);
        const issues = JSON.parse(r.stdout.trim().split('\n').pop()).filter(s => s.includes('eventMappings'));
        assert.ok(!issues.some(s => s.includes("unknown field 'unlockDoor'")), issues.join('\n'));
        const bad = issues.filter(s => s.includes('/unlockDoor'));
        assert.equal(bad.length, 1, issues.join('\n'));
        assert.match(bad[0], /eventMappings\[1\]\/unlockDoor' names room "nowhere"/);
    });

test('closeDoor: the mapping config carries it and a firing mapping asks doorGates to force-close each room', async () => {
    const m = new NPCManager(makeDispatcher(), null);
    assert.deepEqual(m._buildMappingConfig({ eventPattern: 'x', closeDoor: ['a', 'b'] }, 0).closeDoor, ['a', 'b']);
    const calls = [];
    window.doorGates = { closeNow: (roomId, opts) => { calls.push([roomId, opts]); return true; } };
    try {
        m.npcs.set('guard', { id: 'guard', npcType: 'person' });
        m._setupEventMappings('guard', [{ eventPattern: 'player_in_view_near:guard', closeDoor: 'vault' }]);
        m.eventDispatcher.emit('player_in_view_near:guard', {});
        for (let i = 0; i < 3; i++) await tick();
        assert.deepEqual(calls, [['vault', { force: true }]]);
    } finally { delete window.doorGates; }
});
