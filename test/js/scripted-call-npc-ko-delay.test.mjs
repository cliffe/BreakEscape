// A mapping's person-chat or video call is dropped when its NPC is knocked out between the event
// and the moment it opens: in the start delay, or while it waits in the queue (m10: a guard's
// player_spotted scene opened with the guard on the floor). The trigger stays spent.
// Tests marked "guard" pass without the change too; the rest fail without it.
// Real npc-manager.js and ringer. Run with: node test/js/scripted-call-npc-ko-delay.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const npcs = [
    { id: 'hax', displayName: 'Agent HaX', npcType: 'phone' },
    { id: 'vic', displayName: 'Vic', npcType: 'person' },
    { id: 'guard', displayName: 'Guard', npcType: 'person' },
];
const map = (name, conversationMode, extra = {}) => ({
    eventPattern: `global_variable_changed:${name}`, onceOnly: true, cooldown: 0, conversationMode, targetKnot: name, ...extra,
});

/** mappings: npcId -> list. w.down holds the knocked-out NPC ids. */
function start(mappings) {
    const w = makeWorld({ npcs });
    w.down = new Set();
    w.win.showNotification = () => {};
    w.win.playerInCombat = () => false;
    w.win.npcHostileSystem = { isNPCKO: (id) => w.down.has(id), isNPCHostile: () => false };
    for (const [id, list] of Object.entries(mappings)) {
        w.nm.npcs.get(id).eventMappings = list;
        w.nm._setupEventMappings(id, list);
    }
    const restore = w.restore;
    w.restore = () => { delete w.win.npcHostileSystem; restore(); };
    return w;
}
const fire = (w, name) => {
    w.win.gameState.globalVariables[name] = true;
    w.dispatcher.emit(`global_variable_changed:${name}`, { name, value: true });
};
const opened = (w) => w.calls.started.map((s) => s.params.startKnot);
async function closeChat(w) {
    const id = w.fw.currentMinigame.params.npcId;
    w.fw.endMinigame(false);
    w.dispatcher.emit(`conversation_closed:${id}`, { npcId: id });
    await w.advance(3000);
}
const triggerCount = (w, npcId, name) => w.nm.triggeredEvents.get(`${npcId}:global_variable_changed:${name}:0`)?.count;

/** Records, per queued conversation, whether beforeOpen ran and how often onDrop did. */
function spy(w) {
    const seen = {};
    const real = w.nm._queueScriptedConversation.bind(w.nm);
    w.nm._queueScriptedConversation = (conv) => {
        const rec = seen[conv.knot] = { beforeOpen: 0, onDrop: 0 };
        const { beforeOpen, onDrop } = conv;
        if (beforeOpen) conv.beforeOpen = () => { rec.beforeOpen++; return beforeOpen(); };
        conv.onDrop = () => { rec.onDrop++; onDrop?.(); };
        return real(conv);
    };
    return seen;
}

// A person-chat mapping that moves the NPC's knot, as a real "next time you talk" mapping does
const scene = map('scene', 'person-chat', { knot: 'scene' });
const after = map('after', 'video-call');

for (const [name, mode] of [['person-chat', 'person-chat'], ['video call', 'video-call']]) {
    test(`${name}: NPC knocked out in the start delay: no start, the next queued conversation opens`, async () => {
        const w = start({ guard: [map('scene', mode, { knot: 'scene' })], vic: [after] });
        const seen = spy(w);
        try {
            fire(w, 'scene');
            fire(w, 'after');
            await w.advance(100);
            w.down.add('guard');
            await w.advance(4000);
            assert.deepEqual(opened(w), ['after']);
            assert.equal(seen.scene.onDrop, 1);
            assert.equal(seen.scene.beforeOpen, 0);
            assert.equal(w.nm._scriptedCallQueue.length, 0);
            assert.notEqual(triggerCount(w, 'guard', 'scene'), 0, 'trigger stays spent');
        } finally { w.restore(); }
    });
}

test('person-chat: dropped in the start delay, onDrop puts the knot back', async () => {
    const w = start({ guard: [scene] });
    try {
        const guard = w.nm.getNPC('guard');
        fire(w, 'scene');
        assert.equal(guard.currentKnot, 'scene', 'the event moved the knot');
        w.down.add('guard');
        await w.advance(3000);
        assert.deepEqual(opened(w), []);
        assert.equal(guard.currentKnot, 'start');
    } finally { w.restore(); }
});

test('person-chat: NPC knocked out while waiting in the queue: dropped, the one behind it opens', async () => {
    const w = start({ vic: [map('first', 'person-chat'), map('last', 'person-chat')], guard: [scene] });
    const seen = spy(w);
    try {
        const guard = w.nm.getNPC('guard');
        fire(w, 'first');
        await w.advance(1000);
        fire(w, 'scene');
        fire(w, 'last');
        await w.advance(1000);
        assert.equal(w.nm._scriptedCallQueue.length, 2);
        w.down.add('guard');
        await closeChat(w);
        assert.deepEqual(opened(w), ['first', 'last']);
        assert.equal(seen.scene.onDrop, 1);
        assert.equal(seen.scene.beforeOpen, 0);
        assert.equal(guard.currentKnot, 'start');
    } finally { w.restore(); }
});

test('person-chat: NPC knocked out after a refused start: not started at the retry (guard: its recheck already did this)', async () => {
    const w = start({ guard: [scene] });
    try {
        const real = w.fw.startMinigame;
        w.fw.startMinigame = () => null;
        fire(w, 'scene');
        await w.advance(600);
        assert.equal(w.nm._scriptedCallQueue.length, 1, 'waiting for the retry');
        w.fw.startMinigame = real;
        w.down.add('guard');
        await w.advance(5000);
        assert.deepEqual(opened(w), []);
        assert.equal(w.nm._scriptedCallQueue.length, 0);
    } finally { w.restore(); }
});

for (const when of ['in the start delay', 'waiting in the queue']) {
    test(`interrupt video call, NPC knocked out ${when}: the player's minigame stays open`, async () => {
        const w = start({ vic: [map('first', 'person-chat')], guard: [map('cut', 'video-call', { interrupt: true })] });
        try {
            if (when === 'waiting in the queue') {   // behind another scripted chat
                fire(w, 'first');
                await w.advance(1000);
            }
            fire(w, 'cut');
            await w.advance(100);
            w.down.add('guard');
            const mine = w.fw.startMinigame('notes', null, {});   // the player's own, replacing any chat
            await w.advance(5000);
            assert.equal(w.fw.currentMinigame, mine);
            assert.equal(w.nm._scriptedCallQueue.length, 0);
        } finally { w.restore(); }
    });
}

test('an npc_ko own-event scene still opens with the NPC down (guard)', async () => {
    const w = start({ guard: [{ eventPattern: 'npc_ko:guard', onceOnly: true, cooldown: 0, conversationMode: 'person-chat', targetKnot: 'ko_scene' }] });
    try {
        w.down.add('guard');
        w.dispatcher.emit('npc_ko:guard', { npcId: 'guard' });
        await w.advance(3000);
        assert.deepEqual(opened(w), ['ko_scene']);
    } finally { w.restore(); }
});

test('another NPC knocked out in the delay: the scene still opens (guard)', async () => {
    const w = start({ guard: [scene] });
    try {
        fire(w, 'scene');
        w.down.add('vic');
        await w.advance(3000);
        assert.deepEqual(opened(w), ['scene']);
    } finally { w.restore(); }
});

test('a condition that changed in the delay: the scene still opens (guard)', async () => {
    const w = start({ guard: [map('scene', 'person-chat', { condition: 'value === true && !globalVars.later' })] });
    try {
        fire(w, 'scene');
        w.win.gameState.globalVariables.later = true;
        await w.advance(3000);
        assert.deepEqual(opened(w), ['scene']);
    } finally { w.restore(); }
});

test('a phone chat still opens with its contact marked down in the delay (guard)', async () => {
    const w = start({ hax: [map('text', 'phone-chat')] });
    try {
        fire(w, 'text');
        w.down.add('hax');
        await w.advance(3000);
        assert.deepEqual(opened(w), ['text']);
    } finally { w.restore(); }
});

test('a npcDown that throws counts as not down (guard)', async () => {
    const w = start({});
    try {
        w.nm._queueScriptedConversation({ npcId: 'vic', sceneType: 'person-chat', label: 'x', startDelayMs: 500,
            params: () => ({ npcId: 'vic' }), npcDown: () => { throw new Error('boom'); } });
        await w.advance(2000);
        assert.equal(w.calls.started.length, 1);
    } finally { w.restore(); }
});
