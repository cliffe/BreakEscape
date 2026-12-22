// A scripted call that meets a knock-out must arrive after Respawn, exactly once. Respawn is a page
// reload, so each test saves what the game saves (globals, fired-trigger counts, and the held list in
// localStorage), builds a new NPCManager from it and lets game_loaded restore the rest.
// Also the drop checks and clean-ups around a waiting call (stale skipIfGlobal, refused
// auto-challenge, a throwing beforeOpen).
// Tests marked "guard" pass without the KO change too; the rest fail without it.
// Real npc-manager.js and ringer. Run with: node test/js/scripted-call-ko-respawn.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

console.error = () => {};

const npcs = [
    { id: 'hax', displayName: 'Agent HaX', npcType: 'phone' },
    { id: 'vic', displayName: 'Vic', npcType: 'person' },
    { id: 'guard', displayName: 'Guard', npcType: 'person' },
];
const map = (name, conversationMode, extra = {}) => ({
    eventPattern: `global_variable_changed:${name}`, onceOnly: true, cooldown: 0, conversationMode, targetKnot: name, ...extra,
});
// kind -> the NPC and either its mapping or, for a timedConversation, its scenario entry
const KINDS = {
    'person-chat mapping': { npcId: 'vic', mapping: map('talk', 'person-chat') },
    'video call': { npcId: 'hax', mapping: map('video', 'video-call') },
    'phone-chat mapping': { npcId: 'hax', mapping: map('text', 'phone-chat') },
    'timed conversation': {
        npcId: 'vic',
        timed: { targetKnot: 'brief', delay: 0, waitForEvent: 'game_loaded', skipIfGlobal: 'brief_played', setGlobalOnStart: 'brief_played' },
    },
};

const store = new Map();
function world(kinds) {
    const w = makeWorld({ npcs });
    Object.defineProperty(w.win, 'localStorage', {
        configurable: true,
        value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    });
    w.win.breakEscapeConfig = { gameId: 9 };
    w.win.showNotification = () => {};
    w.win.playerInCombat = () => false;
    w.rearmed = [];
    w.win.sightChallengeWatcher = { rearm: (id) => w.rearmed.push(id) };
    w.ko = false;
    w.koInsideStart = false;   // the KO lands after the checks, inside startMinigame
    w.attempts = 0;
    w.win.playerIsKnockedOut = () => w.ko;
    const real = w.fw.startMinigame;
    w.fw.startMinigame = function (...a) {
        w.attempts++;
        if (w.koInsideStart) w.ko = true;
        if (w.ko) return null;   // as minigame-manager.js
        return real.apply(this, a);
    };
    const mappings = new Map();
    for (const k of kinds) {
        if (k.mapping) mappings.set(k.npcId, [...(mappings.get(k.npcId) || []), k.mapping]);
        else w.nm.scheduleTimedConversation({ npcId: k.npcId, ...k.timed });
    }
    for (const [id, list] of mappings) {
        w.nm.npcs.get(id).eventMappings = list;
        w.nm._setupEventMappings(id, list);
    }
    w.kinds = kinds;
    return w;
}
function start(kinds) {
    store.clear();
    return world(kinds);
}

/** Respawn: the page reloads with the saved game. */
async function respawn(w) {
    const globals = JSON.parse(JSON.stringify(w.win.gameState.globalVariables));
    const fired = JSON.parse(JSON.stringify(w.nm.exportTriggeredEvents()));
    w.restore();
    const next = world(w.kinds);
    Object.assign(next.win.gameState.globalVariables, globals);
    next.nm.restoreTriggeredEvents(fired);
    next.dispatcher.emit('game_loaded', {});
    await next.advance(5000);
    return next;
}

const trigger = (w, kind) => {
    if (kind.timed) { w.dispatcher.emit('game_loaded', {}); return; }
    const name = kind.mapping.eventPattern.split(':')[1];
    w.win.gameState.globalVariables[name] = true;
    w.dispatcher.emit(kind.mapping.eventPattern, { name, value: true });
};
const knotOf = (kind) => kind.timed?.targetKnot || kind.mapping.targetKnot;
// The knot each real start opened on (a timed person-chat carries it on the NPC, not in the params)
const opened = (w) => w.calls.started.map((s) => s.params.startKnot || w.nm.getNPC(s.params.npcId).currentKnot);
/** The open chat closes, by the player or by closeMinigameForKnockout: both emit conversation_closed. */
async function closeChat(w) {
    const id = w.fw.currentMinigame.params.npcId;
    w.fw.endMinigame(false);
    w.dispatcher.emit(`conversation_closed:${id}`, { npcId: id });
    await w.advance(3000);
}
const held = () => JSON.parse(store.get('be_held_conversations:9') || '[]');

/** After Respawn: it has played once; after its close, a re-fired event and a second Respawn add nothing. */
async function playsOnceThenNeverAgain(w, kind) {
    let n = await respawn(w);
    try {
        assert.deepEqual(opened(n), [knotOf(kind)], 'arrives once after Respawn');
        await closeChat(n);
        trigger(n, kind);
        await n.advance(5000);
        assert.equal(n.calls.started.length, 1, 'no replay after its close');
        n = await respawn(n);
        trigger(n, kind);
        await n.advance(5000);
        assert.equal(n.calls.started.length, 0, 'no replay after another reload');
        assert.deepEqual(held(), []);
    } finally { n.restore(); }
}

for (const [name, kind] of Object.entries(KINDS)) {
    test(`${name}: refused during a KO, plays exactly once after Respawn`, async () => {
        const w = start([kind]);
        try {
            w.ko = true;
            trigger(w, kind);
            await w.advance(5000);
            assert.equal(w.attempts, 0, 'no start tried under the KO');
            assert.equal(held().length, kind.timed ? 0 : 1, 'a mapping is saved; a timed one is scheduled again by the load');
            await playsOnceThenNeverAgain(w, kind);
        } finally { w.restore(); }
    });

    test(`${name}: the KO lands inside startMinigame, plays exactly once after Respawn`, async () => {
        const w = start([kind]);
        try {
            w.koInsideStart = true;
            trigger(w, kind);
            await w.advance(5000);
            assert.equal(w.attempts, 1);
            assert.equal(w.calls.started.length, 0);
            await playsOnceThenNeverAgain(w, kind);
        } finally { w.restore(); }
    });

    test(`${name}: played and closed before the KO, does not replay after Respawn (guard)`, async () => {
        const w = start([kind]);
        let n;
        try {
            trigger(w, kind);
            await w.advance(3000);
            assert.deepEqual(opened(w), [knotOf(kind)]);
            await closeChat(w);
            w.ko = true;
            await w.advance(3000);
            n = await respawn(w);
            trigger(n, kind);
            await n.advance(5000);
            assert.equal(n.calls.started.length, 0);
        } finally { w.restore(); n?.restore(); }
    });

    // As on main: closeMinigameForKnockout completes the chat, which counts as closed, so the
    // trigger (or the timed guard) is saved and the call is not played again after Respawn.
    test(`${name}: already open when the KO lands, closed by the KO and not replayed (guard, as on main)`, async () => {
        const w = start([kind]);
        let n;
        try {
            trigger(w, kind);
            await w.advance(3000);
            assert.equal(w.calls.started.length, 1);
            w.ko = true;
            await closeChat(w);
            n = await respawn(w);
            trigger(n, kind);
            await n.advance(5000);
            assert.equal(n.calls.started.length, 0);
        } finally { w.restore(); n?.restore(); }
    });
}

test('calls queued before the KO survive it: each plays once after Respawn, the open one does not', async () => {
    const [a, b, c] = [KINDS['person-chat mapping'], KINDS['video call'], KINDS['phone-chat mapping']];
    const w = start([a, b, c]);
    let n;
    try {
        trigger(w, a);
        await w.advance(3000);
        trigger(w, b);
        trigger(w, c);
        await w.advance(1000);
        assert.deepEqual(opened(w), ['talk']);
        assert.deepEqual(held(), [], 'waiting behind a chat: not saved yet');
        w.ko = true;
        await closeChat(w);
        assert.deepEqual(held().map((r) => r.npcId), ['hax', 'hax']);
        n = await respawn(w);
        assert.deepEqual(opened(n), ['video']);
        await closeChat(n);
        assert.deepEqual(opened(n), ['video', 'text']);
        await closeChat(n);
        for (const k of [a, b, c]) trigger(n, k);
        await n.advance(5000);
        assert.equal(n.calls.started.length, 2, 'each once');
        n = await respawn(n);
        assert.equal(n.calls.started.length, 0);
        assert.deepEqual(held(), []);
    } finally { w.restore(); n?.restore(); }
});

const challenge = { npcId: 'guard', mapping: { eventPattern: 'player_in_view:guard', onceOnly: true, cooldown: 0, conversationMode: 'person-chat', targetKnot: 'halt' } };
const sighted = (w) => w.dispatcher.emit('player_in_view:guard', {});

test('auto-challenge during a KO: no start tried, not saved, trigger given back; the next sighting after Respawn plays it', async () => {
    const w = start([challenge]);
    let n;
    try {
        w.ko = true;
        sighted(w);
        await w.advance(3000);
        assert.equal(w.attempts, 0);
        assert.deepEqual(w.rearmed, ['guard']);
        assert.equal(w.nm.triggeredEvents.get('guard:player_in_view:guard:0').count, 0, 'trigger given back');
        assert.deepEqual(held(), []);
        n = await respawn(w);
        assert.equal(n.calls.started.length, 0, 'not rebuilt by the load');
        sighted(n);
        await n.advance(3000);
        assert.deepEqual(opened(n), ['halt']);
    } finally { w.restore(); n?.restore(); }
});

test('auto-challenge whose start is refused: trigger given back and sighting re-armed, so it can fire again', async () => {
    const w = start([challenge]);
    try {
        const real = w.fw.startMinigame;
        w.fw.startMinigame = () => null;
        sighted(w);
        await w.advance(3000);
        assert.deepEqual(w.rearmed, ['guard']);
        w.fw.startMinigame = real;
        sighted(w);
        await w.advance(3000);
        assert.deepEqual(opened(w), ['halt']);
    } finally { w.restore(); }
});

for (const [name, kind] of Object.entries({
    'video call': { npcId: 'hax', mapping: map('video', 'video-call', { skipIfGlobal: 'dealt' }) },
    'timed conversation': { npcId: 'vic', timed: { targetKnot: 'brief', delay: 0, waitForEvent: 'game_loaded', skipIfGlobal: 'dealt' } },
})) {
    test(`${name}: waiting after a refused start, dropped once its skipIfGlobal is set`, async () => {
        const w = start([kind]);
        try {
            const real = w.fw.startMinigame;
            w.fw.startMinigame = () => null;
            trigger(w, kind);
            await w.advance(600);
            assert.equal(w.nm._scriptedCallQueue.length, 1, 'waiting for the retry');
            w.fw.startMinigame = real;
            w.win.gameState.globalVariables.dealt = true;
            await w.advance(5000);
            assert.equal(w.calls.started.length, 0);
            assert.equal(w.nm._scriptedCallQueue.length, 0);
        } finally { w.restore(); }
    });

    test(`${name}: held for a KO, not played after Respawn when its skipIfGlobal was saved set (guard)`, async () => {
        const w = start([kind]);
        let n;
        try {
            w.ko = true;
            trigger(w, kind);
            await w.advance(3000);
            w.win.gameState.globalVariables.dealt = true;
            n = await respawn(w);
            assert.equal(n.calls.started.length, 0);
            assert.deepEqual(held(), []);
        } finally { w.restore(); n?.restore(); }
    });
}

test('a beforeOpen that throws is dropped with one onDrop and the next queued conversation opens', async () => {
    const w = start([]);
    try {
        let drops = 0;
        const conv = (npcId, extra) => ({ npcId, sceneType: 'person-chat', label: npcId, startDelayMs: 500, params: () => ({ npcId }), ...extra });
        w.nm._queueScriptedConversation(conv('vic', { beforeOpen: () => { throw new Error('boom'); }, onDrop: () => { drops++; } }));
        w.nm._queueScriptedConversation(conv('guard'));
        // The harness clock does not catch a throwing timer as a browser does
        for (let k = 0; k < 8; k++) { try { await w.advance(500); } catch (e) { assert.match(e.message, /boom/); } }
        assert.deepEqual(w.calls.started.map((s) => s.params.npcId), ['guard']);
        assert.equal(drops, 1);
    } finally { w.restore(); }
});
