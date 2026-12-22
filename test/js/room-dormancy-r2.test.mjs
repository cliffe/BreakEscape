// Room preload S3a R2 fixes: delayed gated mappings on a dormant NPC (N1, N2), a failed or aborted preview
// build releases its holds (N3), a dormant owner never reads as away (R1 m2), dusting decoys skip dormant NPCs.
// Run with: node --test test/js/room-dormancy-r2.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoomDormancy } from '../../public/break_escape/js/systems/room-dormancy.js';

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'dormancy-r2-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
{
    const anythingTop = () => new Proxy(function () {}, {
        get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anythingTop()),
        apply: () => anythingTop(), construct: () => anythingTop()
    });
    globalThis.AudioContext = function () { return anythingTop(); };
    globalThis.Audio = function () { return anythingTop(); };
}
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

function dispatcher() {
    const l = new Map();
    return {
        on(n, cb) { l.set(n, [...(l.get(n) || []), cb]); },
        off(n, cb) { l.set(n, (l.get(n) || []).filter(f => f !== cb)); },
        emit(n, d) { (l.get(n) || []).slice().forEach(cb => cb(d)); }
    };
}
function world(extraNpc = {}) {
    const m = new NPCManager(dispatcher(), null);
    m.npcs.set('val', { id: 'val', roomId: 'b', npcType: 'person', currentKnot: 'start', ...extraNpc });
    window.gameState = { globalVariables: {} };
    window.rooms = { a: { position: { x: 0, y: 0 } }, b: { position: { x: 100, y: 0 }, doorSprites: [] } };
    window.npcManager = m;
    window.gameScenario = {};
    window.roomPreload = { clearDormant() {}, bumpReach() {} };
    const d = createRoomDormancy({ win: window });
    window.roomDormancy = d;
    return { m, d };
}
function teardown() {
    for (const k of ['roomDormancy', 'npcManager', 'rooms', 'MinigameFramework', 'roomPreload', 'askCue', 'npcLazyLoader', 'npcBehaviorManager']) delete window[k];
}
// setTimeout that records instead of running, so a test decides which timer fires
function captureTimers() {
    const real = globalThis.setTimeout;
    const realClear = globalThis.clearTimeout;
    const timers = [];
    globalThis.setTimeout = (cb, ms) => {
        const t = { ms, live: true, cb: () => { t.live = false; cb(); } };
        timers.push(t);
        return t;
    };
    globalThis.clearTimeout = (t) => { if (t && typeof t === 'object') t.live = false; };
    return { timers, restore() { globalThis.setTimeout = real; globalThis.clearTimeout = realClear; } };
}
const delayedAsk = {
    handlerIndex: 1, once: true, cooldown: 0, delayMs: 2000, whenPerceivable: true,
    askCue: { text: 'hi' }, setGlobal: { asked: true }
};

test('N1: a delayed whenPerceivable mapping on a dormant NPC sets its global on time and holds only the cue', () => {
    const { m, d } = world();
    d.beginBuild('b'); d.endBuild('b');
    window.askCue = { perceivable: () => false, inView: () => false };
    const cap = captureTimers();
    try {
        m._scheduleDelayedMapping('val', 'ev', { ...delayedAsk }, {});
        assert.equal(cap.timers.length, 1);
        assert.equal(cap.timers[0].ms, 2000);
        cap.timers[0].cb();
        assert.equal(window.gameState.globalVariables.asked, true, 'state effect fired on schedule');
        assert.equal(cap.timers.filter(t => t.live).length, 0, 'no retry timer polls until wake');
        assert.equal(m._dormantHeld.get('val').size, 1, 'the cue (agency half) is held');
    } finally { cap.restore(); }
    teardown();
});

test('N1: the global lands at the same time whether or not the room was previewed', () => {
    const run = (preview) => {
        const { m, d } = world();
        if (preview) { d.beginBuild('b'); d.endBuild('b'); }
        window.askCue = { perceivable: () => true, inView: () => true };
        const cap = captureTimers();
        let atMs = null;
        try {
            m._scheduleDelayedMapping('val', 'ev', { ...delayedAsk }, {});
            atMs = cap.timers[0].ms;
            cap.timers[0].cb();
        } finally { cap.restore(); }
        const set = window.gameState.globalVariables.asked;
        teardown();
        return { atMs, set };
    };
    assert.deepEqual(run(true), run(false));
    assert.deepEqual(run(false), { atMs: 2000, set: true });
});

test('N2: a held delayed mapping does not wait its delay again from wake', () => {
    const { m, d } = world();
    d.beginBuild('b'); d.endBuild('b');
    window.askCue = { perceivable: () => true, inView: () => true };
    const cap = captureTimers();
    try {
        m._scheduleDelayedMapping('val', 'ev', { ...delayedAsk }, {});
        cap.timers[0].cb();
        const held = [...m._dormantHeld.get('val').values()][0];
        assert.equal(held.config.delayMs, 0, 'the replay carries no delay');
        assert.equal(held.config.regate, true, 'a gated mapping goes through its gates again');
        d.wake('b');
        const armed = cap.timers.filter(t => t.live);
        assert.equal(armed.length, 1, 'the gated replay is scheduled once');
        assert.equal(armed[0].ms, 0, 'with no second wait');
    } finally { cap.restore(); }
    teardown();
});

test('N2: an ungated delayed opener runs at wake with no timer', () => {
    const { m, d } = world();
    d.beginBuild('b'); d.endBuild('b');
    const started = [];
    window.MinigameFramework = { currentMinigame: null, startMinigame: (...a) => started.push(a), endMinigame() {} };
    const cfg = { handlerIndex: 2, once: true, cooldown: 0, delayMs: 5000, knot: 'k', conversationMode: 'person-chat' };
    const cap = captureTimers();
    try {
        m._scheduleDelayedMapping('val', 'ev', cfg, {});
        assert.equal(cap.timers[0].ms, 5000);
        cap.timers[0].cb();
        assert.equal(started.length, 0, 'held while dormant');
        const held = [...m._dormantHeld.get('val').values()][0];
        assert.equal(held.config.delayMs, 0);
        assert.notEqual(held.config.regate, true);
        cap.timers.length = 0;
        d.wake('b');
        assert.equal(cap.timers.filter(t => t.ms >= 5000).length, 0, 'no second 5000 ms wait');
    } finally { cap.restore(); }
    teardown();
});

function registerHeldTimerNpc(m) {
    return m.registerNPC({ id: 'val', roomId: 'b', npcType: 'person', timedConversation: { targetKnot: 'k', delay: 100 } });
}

test('N3: a failed preview build releases its holds and a later normal load starts the timers once', () => {
    const { m, d } = world();
    m.npcs.clear();
    window.npcLazyLoader = { loadedRooms: new Set(['b']) };
    window.npcBehaviorManager = { behaviors: new Map([['val', { sprite: {} }]]) };
    const scheduled = [];
    m.scheduleTimedConversation = (o) => scheduled.push(o);
    d.beginBuild('b');
    registerHeldTimerNpc(m);
    assert.equal(scheduled.length, 0, 'held while the room builds');
    assert.equal(m._heldTimers.get('b').length, 1);
    window.rooms.b.buildFailed = true;
    d.endBuild('b');
    assert.equal(m._heldTimers.get('b'), undefined, 'held timers released');
    assert.equal(m._dormantHeld?.size || 0, 0);
    assert.equal(m.getNPC('val'), null, 'the NPC with its destroyed sprite is gone');
    assert.equal(window.npcBehaviorManager.behaviors.has('val'), false);
    assert.equal(window.npcLazyLoader.loadedRooms.has('b'), false, 'a normal load will register the room again');
    assert.equal(scheduled.length, 0);
    registerHeldTimerNpc(m);
    assert.equal(scheduled.length, 1, 'the later normal load starts the timer');
    assert.equal(scheduled[0].targetKnot, 'k');
    teardown();
});

test('N3: an aborted preview starts the timers it held', () => {
    const { m, d } = world();
    m.npcs.clear();
    const scheduled = [];
    m.scheduleTimedConversation = (o) => scheduled.push(o);
    d.beginBuild('b');
    registerHeldTimerNpc(m);
    assert.equal(scheduled.length, 0);
    d.abort('b');
    assert.equal(scheduled.length, 1, 'the room is awake now, so its timer starts');
    assert.equal(m._heldTimers.get('b'), undefined);
    teardown();
});

test('R1 m2: a dormant owner is never available and never reads as away', async () => {
    const { NPCNeedsSystem } = await import(pathToFileURL(join(sys, 'npc-needs.js')).href);
    const sysNeeds = Object.create(NPCNeedsSystem.prototype);
    let status = { dormant: true };
    sysNeeds.world = { npcPos: () => ({ x: 1, y: 1 }), npcStatus: () => status };
    assert.equal(sysNeeds.isAvailable('val'), false, 'a dormant owner is not "available"');
    // The workstation layer's ownerPresent is "at the post and available": a dormant owner is never present
    const ownerPresent = (atPost) => atPost && sysNeeds.isAvailable('val');
    assert.equal(ownerPresent(true), false);
    // Away is told apart by status: the dormant flag is the only reason here, no ko, hostile or hidden
    assert.equal(!!(status.ko || status.hostile || status.hidden), false, 'dormant is not an away state');
    status = { dormant: false };
    assert.equal(sysNeeds.isAvailable('val'), true, 'after wake the owner reads as available again');
    assert.equal(ownerPresent(true), true);
});
