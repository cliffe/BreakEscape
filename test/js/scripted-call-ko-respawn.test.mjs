// A scripted call that meets a knock-out must arrive after Respawn, exactly once. Respawn is a page
// reload, so each test saves what the game saves (globals, fired-trigger counts, and the held list in
// localStorage), builds a new NPCManager from it and lets game_loaded restore the rest.
// Also the drop checks and clean-ups around a waiting call (stale skipIfGlobal, refused
// auto-challenge, a throwing beforeOpen), Respawn's real restart() order (HP reset, a slow sync, then
// the reload) and the real sight watcher against a dropped challenge.
// Tests marked "guard" pass without the KO change too; the rest fail without it.
// Real npc-manager.js, ringer, game-over-screen.js and npc-sight-challenge.js. Run with: node test/js/scripted-call-ko-respawn.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { makeWorld, jsRoot } from './phone-ring-harness.mjs';

// The KO screen and the sight watcher, with what they import
const dir = mkdtempSync(join(tmpdir(), 'scripted-call-ko-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['ui/game-over-screen.js', 'ui/session-restart-confirm.js', 'systems/player-health.js',
    'systems/player-damage-interrupt.js', 'events/combat-events.js', 'config/combat-config.js', 'utils/desktop-app.js',
    'core/respawn-checkpoint.js', 'core/resume-spawn.js', 'systems/npc-sight-challenge.js', 'systems/npc-los.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(jsRoot, rel), 'utf8'));
}
globalThis.Phaser ??= {};
globalThis.Phaser.Math = {
    Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) },
    Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) },
    RadToDeg: (r) => r * 180 / Math.PI,
};
const { GameOverScreen } = await import(pathToFileURL(join(dir, 'ui/game-over-screen.js')).href);
const { SightChallengeWatcher } = await import(pathToFileURL(join(dir, 'systems/npc-sight-challenge.js')).href);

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
    delete w.win.breakEscapeRespawning;   // page-local: a reload drops it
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

    // Closed outside the damage path (endMinigame, not closeMinigameOnDamage or closeMinigameForKnockout):
    // the chat counts as closed, so the trigger (or the timed guard) is spent and it is not played again
    // after Respawn. A chat the KO itself cuts is reopened: see scripted-chat-ko-reopen.test.mjs.
    test(`${name}: open at the KO, closed outside the KO path (endMinigame): the trigger is spent and not replayed`, async () => {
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
        assert.deepEqual(w.rearmed, [], 'the sighting is spent: nothing re-arms under a KO');
        assert.equal(w.nm.triggeredEvents.get('guard:player_in_view:guard:0').count, 0, 'trigger given back');
        assert.deepEqual(held(), []);
        n = await respawn(w);
        assert.equal(n.calls.started.length, 0, 'not rebuilt by the load');
        sighted(n);
        await n.advance(3000);
        assert.deepEqual(opened(n), ['halt']);
    } finally { w.restore(); n?.restore(); }
});

test('auto-challenge whose start is refused: trigger given back, sighting spent, the next one plays it', async () => {
    const w = start([challenge]);
    try {
        const real = w.fw.startMinigame;
        w.fw.startMinigame = () => null;
        sighted(w);
        await w.advance(3000);
        assert.deepEqual(w.rearmed, []);
        assert.equal(w.nm.triggeredEvents.get('guard:player_in_view:guard:0').count, 0, 'trigger given back');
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
        // A throw the engine lets out of its timer rejects this and fails the test
        await w.advance(4000);
        assert.deepEqual(w.calls.started.map((s) => s.params.npcId), ['guard']);
        assert.equal(drops, 1);
    } finally { w.restore(); }
});

// --- Respawn in its real order: restart() resets HP, waits for the sync, then reloads ---

/** Press Respawn on a KO'd player whose save takes 1.9 s; returns restart()'s promise. */
function pressRespawn(w) {
    w.win.playerHealth = { reset: () => { w.ko = false; } };
    w.win.stateSync = { sync: () => new Promise((resolve) => setTimeout(resolve, 1900)) };
    return new GameOverScreen().restart();
}
function dropRespawnStubs(w) { delete w.win.playerHealth; delete w.win.stateSync; }

for (const order of [['person-chat mapping', 'timed conversation'], ['timed conversation', 'person-chat mapping']]) {
    test(`restart(): nothing opens during the sync, then each plays once after the reload (${order[0]} first)`, async () => {
        const kinds = order.map((k) => KINDS[k]);
        const w = start(kinds);
        let n;
        try {
            w.ko = true;
            for (const k of kinds) trigger(w, k);
            await w.advance(3000);
            assert.equal(held().length, 1);
            const done = pressRespawn(w);
            assert.equal(w.ko, false, 'HP is reset before the sync');
            await w.advance(2500);
            await done;
            await w.advance(1500);   // the page has not gone yet
            assert.equal(w.attempts, 0, 'no start tried between the reset and the reload');
            assert.equal(held().length, 1, 'the saved record is still there');
            assert.ok(!w.win.gameState.globalVariables.brief_played);
            assert.ok(!store.has('breakEscapeRespawning'), 'never saved');
            dropRespawnStubs(w);
            n = await respawn(w);
            assert.equal(n.calls.started.length, 1);
            await closeChat(n);
            assert.deepEqual(opened(n).sort(), ['brief', 'talk']);
            await closeChat(n);
            for (const k of kinds) trigger(n, k);
            await n.advance(5000);
            assert.equal(n.calls.started.length, 2, 'each once');
            n = await respawn(n);
            assert.equal(n.calls.started.length, 0);
            assert.deepEqual(held(), []);
        } finally { dropRespawnStubs(w); w.restore(); n?.restore(); }
    });
}

test('restart(): a page that is still here 30 s after the reload was asked for lets conversations open again', async () => {
    const kind = KINDS['person-chat mapping'];
    const w = start([kind]);
    try {
        w.ko = true;
        trigger(w, kind);
        await w.advance(1000);
        const done = pressRespawn(w);
        await w.advance(2500);
        await done;
        await w.advance(29000);
        assert.equal(w.calls.started.length, 0);
        await w.advance(3000);
        assert.deepEqual(opened(w), ['talk']);
    } finally { dropRespawnStubs(w); w.restore(); }
});

// --- a challenge under the real sight watcher, the player standing still in the guard's cone ---

function sightWorld() {
    const w = start([challenge]);
    Object.assign(w.nm.getNPC('guard'), { roomId: 'lobby', x: 0, y: 0, facingDirection: 0,
        los: { enabled: true, range: 100, angle: 90, challengeOnSight: { event: 'player_in_view:guard', cooldown: 0 } } });
    w.win.currentPlayerRoom = 'lobby';
    w.win.player = { x: 50, y: 0 };
    w.watcher = new SightChallengeWatcher();
    w.win.sightChallengeWatcher = w.watcher;
    let now = 1000;
    w.fired = 0;
    /** n watcher checks, 150 ms apart, with the engine's timers running between them. */
    w.look = async (times) => {
        for (let k = 0; k < times; k++) {
            now += 150;
            w.fired += w.watcher.update(now, { force: true }).length;
            await w.advance(150);
        }
    };
    w.leaveAndReturn = async () => {
        w.win.player = { x: 500, y: 0 };
        await w.look(1);
        w.win.player = { x: 50, y: 0 };
    };
    const restore = w.restore;
    w.restore = () => { delete w.win.sightChallengeWatcher; delete w.win.isVmContextActive; delete w.win.player; delete w.win.currentPlayerRoom; restore(); };
    return w;
}

test('a KO\'d player in a sight-challenger\'s cone: one fire, no repeat', async () => {
    const w = sightWorld();
    try {
        w.ko = true;
        await w.look(30);
        assert.equal(w.fired, 1);
    } finally { w.restore(); }
});

test('a challenge whose start throws fires once per sighting', async () => {
    const w = sightWorld();
    try {
        let tries = 0;
        w.fw.startMinigame = () => { tries++; throw new Error('boom'); };
        await w.look(30);
        assert.deepEqual([w.fired, tries], [1, 1]);
        await w.leaveAndReturn();
        await w.look(30);
        assert.deepEqual([w.fired, tries], [2, 2]);
    } finally { w.restore(); }
});

test('a challenge dropped by a fight is re-armed: it fires after the fight without leaving the cone (guard)', async () => {
    const w = sightWorld();
    try {
        let fighting = false;
        w.win.playerInCombat = () => fighting;
        await w.look(1);
        fighting = true;   // the fight starts inside the challenge's start delay
        await w.look(30);
        assert.deepEqual([w.fired, w.calls.started.length], [1, 0]);
        fighting = false;
        await w.look(30);
        assert.deepEqual([w.fired, w.calls.started.length], [2, 1]);
    } finally { w.restore(); }
});

test('a challenge dropped on the VM is re-armed: it fires on leaving the VM without leaving the cone (as on main)', async () => {
    const w = sightWorld();
    try {
        let vm = true;
        w.win.isVmContextActive = () => vm;
        await w.look(10);
        assert.equal(w.calls.started.length, 0, 'nothing opens on the VM');
        vm = false;
        await w.look(30);
        assert.deepEqual(opened(w), ['halt']);
    } finally { w.restore(); }
});
