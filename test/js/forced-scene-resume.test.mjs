// Forced scene resume (npc-manager.js resumeForcedScene): a closing debrief (person-chat, disableClose and
// endingCheck) writes __scene_open when it opens and clears it on a real end. After a reload the record reopens
// the chat at its last rest (startKnot null, through the real _openMappingConversation) and a once-only
// room_entered backstop that completes a task waits for it, unspent. An NPC that reopens its own scene gets no
// record; a record that can no longer be rebuilt is dropped and the backstop runs as before.
// Real npc-manager.js through phone-ring-harness. Run with: node test/js/forced-scene-resume.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

console.error = () => {};

const OPENER = {
    eventPattern: 'global_variable_changed:mission_done', onceOnly: true, cooldown: 0, conversationMode: 'person-chat',
    targetKnot: 'start', disableClose: true, endingCheck: true,
};
const BACKSTOP = { eventPattern: 'room_entered:office', onceOnly: true, cooldown: 0, condition: 'globalVars.debrief_played === true', completeTask: 'hear_debrief' };
const REOPEN = { eventPattern: 'room_entered:office', cooldown: 0, conversationMode: 'person-chat', targetKnot: 'start' };
const MAPPINGS = [BACKSTOP, OPENER];   // the opener at handlerIndex 1
const rec = (extra = {}) => ({ npcId: 'debrief', eventPattern: OPENER.eventPattern, handlerIndex: 1, at: 500, ...extra });

/** A world with the debrief NPC; state is what npcConversationStateManager.getNPCState returns for it. */
function world({ mappings = MAPPINGS, globals = {}, fired = null, state = null, npc = true } = {}) {
    const w = makeWorld({ npcs: npc ? [{ id: 'debrief', displayName: 'Debrief', npcType: 'person' }] : [] });
    w.win.breakEscapeConfig = { gameId: 9 };
    w.win.showNotification = () => {};
    w.win.playerInCombat = () => false;
    w.win.missionBriefPending = false;
    w.state = state;
    w.win.npcConversationStateManager = { getNPCState: (id) => (id === 'debrief' ? w.state : null) };
    w.ko = false;
    w.win.npcHostileSystem = { isNPCKO: (id) => id === 'debrief' && w.ko };
    w.completed = [];
    w.taskCalls = [];   // every completeTask call, and whether a chat was open then
    // As objectives-manager: a completed or completing task is not completed again
    w.win.objectivesManager = { completeTask: async (id) => {
        w.taskCalls.push({ id, chatOpen: !!w.fw.currentMinigame });
        if (!w.completed.includes(id)) w.completed.push(id);
    } };
    const real = w.fw.startMinigame;
    w.fw.startMinigame = function (type, c, params) {
        const mg = real.call(this, type, c, params);
        mg.complete = () => {
            w.fw.endMinigame(false);
            w.dispatcher.emit(`conversation_closed:${params.npcId}`, { npcId: params.npcId });
        };
        return mg;
    };
    Object.assign(w.win.gameState.globalVariables, JSON.parse(JSON.stringify(globals)));
    if (npc) {
        w.nm.npcs.get('debrief').eventMappings = mappings;
        w.nm._setupEventMappings('debrief', mappings);
    }
    if (fired) w.nm.restoreTriggeredEvents(fired);
    return w;
}

const setGlobal = (w, name, value) => {
    w.win.gameState.globalVariables[name] = value;
    w.dispatcher.emit(`global_variable_changed:${name}`, { name, value });
};
const enterOffice = async (w) => {
    w.win.currentPlayerRoom = 'office';
    w.dispatcher.emit('room_entered:office', { roomId: 'office' });
    await w.advance(1000);
};
const close = async (w) => { w.fw.currentMinigame?.complete(); await w.advance(1000); };
const record = (w) => w.win.gameState.globalVariables.__scene_open;
const backstopCount = (w) => w.nm.triggeredEvents.get(`debrief:${BACKSTOP.eventPattern}:0`)?.count || 0;

/** Play up to the debrief's open chat and reload: the next page gets the globals and fired triggers. */
async function reloadMidDebrief(extraGlobals = {}) {
    const w = world();
    setGlobal(w, 'mission_done', true);
    await w.advance(2000);
    w.win.gameState.globalVariables.debrief_played = true;   // the debrief's first line
    const globals = { ...JSON.parse(JSON.stringify(w.win.gameState.globalVariables)), ...extraGlobals };
    const fired = JSON.parse(JSON.stringify(w.nm.exportTriggeredEvents()));
    w.restore();
    return { globals, fired };
}

test('the record is written when the debrief opens, kept on a close without an end, cleared on a real end', async () => {
    const w = world();
    try {
        setGlobal(w, 'mission_done', true);
        await w.advance(2000);
        assert.equal(w.calls.started.length, 1);
        assert.equal(w.calls.started[0].params.startKnot, 'start', 'a first opening keeps its knot');
        const r = record(w);
        assert.deepEqual({ ...r, at: 0 }, { npcId: 'debrief', eventPattern: OPENER.eventPattern, handlerIndex: 1, at: 0 });
        w.state = { hasEnded: false };
        await close(w);
        assert.deepEqual(record(w), r, 'a close without an end keeps it');

        const e = world();
        setGlobal(e, 'mission_done', true);
        await e.advance(2000);
        e.state = { hasEnded: true };
        await close(e);
        assert.equal(record(e), undefined, 'a real end clears it');
        e.restore();
    } finally { w.restore(); }
});

test('an exit flag settled before the debrief opened (an earlier chat) is not its end', async () => {
    const w = world();
    try {
        w.state = { hasEnded: false, settled: { x: true, at: 1 } };
        setGlobal(w, 'mission_done', true);
        await w.advance(2000);
        await close(w);
        assert.ok(record(w), 'kept: the exit belongs to an earlier chat');
    } finally { w.restore(); }
});

test('an NPC with a repeatable opening row (m08 to m10) gets no record', async () => {
    const w = world({ mappings: [BACKSTOP, OPENER, REOPEN] });
    try {
        setGlobal(w, 'mission_done', true);
        await w.advance(2000);
        assert.equal(w.calls.started.length, 1);
        assert.equal(record(w), undefined);
    } finally { w.restore(); }
});

test('after a reload the debrief reopens at its rest (startKnot null), the backstop waits unspent and fires after the end', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        await enterOffice(n);   // the boot room entry fires before game_loaded
        assert.deepEqual(n.completed, [], 'the backstop is held');
        assert.equal(backstopCount(n), 0, 'and not spent');
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1, 'reopened by itself');
        const p = n.calls.started[0].params;
        assert.equal(p.npcId, 'debrief');
        assert.equal(p.startKnot, null, 'no knot: the saved rest comes back');
        assert.equal(p.disableClose, true);
        await enterOffice(n);
        assert.deepEqual(n.completed, [], 'still held while the resumed chat is open');
        n.state = { hasEnded: false, settled: { x: true, at: record(n).at + 1 } };
        await close(n);
        assert.equal(record(n), undefined, 'the real end clears the record');
        await enterOffice(n);
        assert.deepEqual(n.completed, ['hear_debrief'], 'the backstop fires once the hold is over');
        setGlobal(n, 'mission_done', true);
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1, 'the opener does not play it again');
    } finally { n.restore(); }
});

test('the opener coming round again at load, its latch unsaved, does not start the debrief from the top', async () => {
    const { globals, fired } = await reloadMidDebrief();
    delete globals.debrief_played;
    delete globals.mission_done;
    const n = world({ globals, fired });
    try {
        setGlobal(n, 'mission_done', true);   // before game_loaded
        await n.advance(2000);
        assert.equal(n.calls.started.length, 0, 'the opener waits for the resume');
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        setGlobal(n, 'mission_done', true);   // and while the resumed chat is open
        await n.advance(6000);
        assert.equal(n.calls.started.length, 1, 'one chat');
        assert.equal(n.calls.started[0].params.startKnot, null, 'at its rest, not from the top');
    } finally { n.restore(); }
});

test('a resumed chat closed before its end releases the hold and keeps the record', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        n.state = { hasEnded: false };
        await close(n);
        assert.ok(record(n));
        await enterOffice(n);
        assert.deepEqual(n.completed, ['hear_debrief']);
    } finally { n.restore(); }
});

test('a released resume (closed before its end) asks the server for an ending the page missed', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        let asked = 0;
        n.win.objectivesManager.recheckMissedConclusion = async () => { asked++; };
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1);
        assert.equal(asked, 0, 'not while the resumed chat is up');
        n.state = { hasEnded: false };
        await close(n);
        await n.advance(2000);
        assert.equal(asked, 1, 'asked once the hold is released');
    } finally { n.restore(); }
});

for (const [why, setup] of [
    ['the mission is concluded', (w) => { w.win.breakEscapeConfig.missionConcludedAt = '2026-12-23T12:00:00Z'; }],
    ['an ending is held', (w) => { w.win.gameState.globalVariables.__ending_held = { reason: 'mapping' }; }],
    ['its scene already ended (exit flag settled after the record)', (w) => { w.state = { seededFromSave: true, hasEnded: false, settled: { x: true, at: 9e15 } }; }],
    ['its NPC is knocked out', (w) => { w.ko = true; }],
    ['its mapping has changed', (w) => { w.win.gameState.globalVariables.__scene_open = rec({ handlerIndex: 0 }); }],
]) {
    test(`a loaded record is dropped when ${why}: no chat, record cleared, the backstop runs`, async () => {
        const { globals, fired } = await reloadMidDebrief();
        const n = world({ globals, fired });
        try {
            setup(n);
            n.dispatcher.emit('game_loaded', {});
            await n.advance(2000);
            assert.equal(n.calls.started.length, 0);
            assert.equal(record(n), undefined);
            await enterOffice(n);
            assert.deepEqual(n.completed, ['hear_debrief']);
        } finally { n.restore(); }
    });
}

test('a loaded record whose NPC is not registered is dropped', async () => {
    const n = world({ globals: { __scene_open: rec() }, npc: false });
    try {
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        assert.equal(n.calls.started.length, 0);
        assert.equal(record(n), undefined);
    } finally { n.restore(); }
});

test('a variables-only seed (hasEnded true from importNpcInkVariables) does not count as an end', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired, state: { seededFromSave: true, hasEnded: true, variables: {} } });
    try {
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1);
        assert.equal(n.calls.started[0].params.startKnot, null);
    } finally { n.restore(); }
});

test('the resume waits for a pending Mission Brief, but only 60 s when nothing is on screen', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        n.win.missionBriefPending = true;
        n.dispatcher.emit('game_loaded', {});
        await n.advance(30000);
        assert.equal(n.calls.started.length, 0, 'waits while the brief is pending');
        await n.advance(32000);
        assert.equal(n.calls.started.length, 1, 'a stuck pending flag gives way after 60 s');
    } finally { n.restore(); }
});

for (const [what, show, hide] of [
    ['an open Mission Brief', (w) => { w.fw.currentMinigame = { _sceneType: 'notes', _ending: false }; }, (w) => { w.fw.currentMinigame = null; }],
    ['the session overlay', (w) => { w.win.breakEscapeSessionOverlayShowing = true; }, (w) => { w.win.breakEscapeSessionOverlayShowing = false; }],
]) {
    test(`the resume waits as long as ${what} is on screen, past 60 s`, async () => {
        const { globals, fired } = await reloadMidDebrief();
        const n = world({ globals, fired });
        try {
            show(n);
            n.dispatcher.emit('game_loaded', {});
            await n.advance(120000);
            assert.equal(n.calls.started.length, 0);
            await enterOffice(n);
            assert.deepEqual(n.completed, [], 'the backstop is held meanwhile');
            hide(n);
            await n.advance(2000);
            assert.equal(n.calls.started.length, 1);
            assert.equal(n.calls.started[0].params.startKnot, null);
        } finally { n.restore(); }
    });
}

test('a resume that never opens (NPC knocked out during the wait) releases the hold', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        n.win.missionBriefPending = true;
        n.dispatcher.emit('game_loaded', {});
        await n.advance(1000);
        n.ko = true;
        n.win.missionBriefPending = false;
        await n.advance(2000);
        assert.equal(n.calls.started.length, 0);
        await enterOffice(n);
        assert.deepEqual(n.completed, ['hear_debrief'], 'the backstop runs as before');
    } finally { n.restore(); }
});

test('a resume dropped as a duplicate of a chat already starting releases the hold', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        n.nm._queueScriptedConversation({
            npcId: 'debrief', label: OPENER.eventPattern, knot: 'start', sceneType: 'person-chat', startDelayMs: 500,
            params: () => ({ npcId: 'debrief', startKnot: 'start' }), onStart: () => {},
        });
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1, 'only the first one opens');
        n.fw.endMinigame(false);
        await enterOffice(n);
        assert.deepEqual(n.completed, ['hear_debrief']);
    } finally { n.restore(); }
});

// M1: the boot room entry comes before game_loaded, so the hold refuses the backstop before the resume decides.
// When the hold ends in any way, the rows it refused run again (once, in the room the player is still in).
for (const [why, setup] of [
    ['its scene had already ended', (w) => { w.state = { seededFromSave: true, hasEnded: false, settled: { x: true, at: 9e15 } }; }],
    ['the mission is concluded', (w) => { w.win.breakEscapeConfig.missionConcludedAt = '2026-12-23T12:00:00Z'; }],
]) {
    test(`M1: a record dropped at game_loaded because ${why} gives the held boot backstop its chance, no second entry`, async () => {
        const { globals, fired } = await reloadMidDebrief();
        const n = world({ globals, fired });
        try {
            setup(n);
            let asked = 0;
            n.win.objectivesManager.recheckMissedConclusion = async () => { asked++; };
            await enterOffice(n);   // the boot room entry, before game_loaded
            assert.deepEqual(n.completed, [], 'held at boot');
            n.dispatcher.emit('game_loaded', {});
            await n.advance(2000);
            assert.equal(n.calls.started.length, 0);
            assert.deepEqual(n.completed, ['hear_debrief'], 'the held backstop ran with no room change');
            assert.equal(backstopCount(n), 1, 'and spent its once-only count');
            assert.equal(asked, 1, 'and the server is asked for an ending the page missed');
            await enterOffice(n);
            assert.equal(n.taskCalls.length, 1, 'once only');
        } finally { n.restore(); }
    });
}

test('M1: a record whose NPC is missing gives the held boot backstop its chance', async () => {
    const n = world({ globals: { __scene_open: rec(), debrief_played: true }, npc: false });
    try {
        n.nm.npcs.set('hax', { id: 'hax', npcType: 'person', currentKnot: 'start' });
        n.nm.npcs.get('hax').eventMappings = [BACKSTOP];
        n.nm._setupEventMappings('hax', [BACKSTOP]);
        await enterOffice(n);
        assert.deepEqual(n.completed, [], 'held at boot');
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        assert.equal(record(n), undefined);
        assert.deepEqual(n.completed, ['hear_debrief']);
    } finally { n.restore(); }
});

test('M1: a resumed chat closed before its end gives the held boot backstop its chance after the close, not before', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        await enterOffice(n);
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1);
        assert.deepEqual(n.completed, [], 'held while the resumed chat is open');
        n.state = { hasEnded: false };
        await close(n);
        assert.ok(record(n), 'the record stays');
        assert.deepEqual(n.completed, ['hear_debrief'], 'ran after the close with no room change');
        assert.ok(n.taskCalls.every(c => !c.chatOpen), 'never while the chat was open');
    } finally { n.restore(); }
});

test('M1: a normal resume to the end completes the task once, after the chat closed', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        await enterOffice(n);
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        await enterOffice(n);   // held again while open: still one row to run
        n.win.objectivesManager.completeTask('hear_debrief');   // the debrief's last line (the task's own completion)
        n.taskCalls.length = 0;
        n.state = { hasEnded: false, settled: { x: true, at: record(n).at + 1 } };
        await close(n);
        assert.equal(record(n), undefined);
        assert.deepEqual(n.completed, ['hear_debrief'], 'completed once');
        assert.ok(n.taskCalls.length <= 1, 'the backstop ran at most once');
        assert.ok(n.taskCalls.every(c => !c.chatOpen), 'and only after the chat closed');
        assert.equal(backstopCount(n), 1);
        await enterOffice(n);
        assert.ok(n.taskCalls.length <= 1, 'spent: the next entry does not run it again');
    } finally { n.restore(); }
});

test('M1: a held row whose room the player has left is not run again', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        n.state = { seededFromSave: true, hasEnded: false, settled: { x: true, at: 9e15 } };
        await enterOffice(n);
        n.win.currentPlayerRoom = 'corridor';
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        assert.deepEqual(n.completed, []);
        assert.equal(backstopCount(n), 0, 'still armed for the next entry');
        await enterOffice(n);
        assert.deepEqual(n.completed, ['hear_debrief']);
    } finally { n.restore(); }
});

test('m1: resumeHeldConversations throwing does not stop the resume', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        n.nm.resumeHeldConversations = () => { throw new Error('boom'); };
        await enterOffice(n);
        n.nm.resumePendingCalls();
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1, 'the debrief still resumes');
        assert.equal(n.calls.started[0].params.startKnot, null);
    } finally { n.restore(); }
});

test('m1: resumeForcedScene throwing does not leave the hold on', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        await enterOffice(n);
        n.nm._buildMappingConfig = () => { throw new Error('boom'); };
        n.nm.resumePendingCalls();
        await n.advance(2000);
        assert.deepEqual(n.completed, ['hear_debrief'], 'released: the held backstop ran');
    } finally { n.restore(); }
});

for (const [why, during] of [
    ['the scene ended meanwhile', (w) => { w.state = { hasEnded: false, settled: { x: true, at: 9e15 } }; }],
    ['the mission concluded meanwhile', (w) => { w.win.breakEscapeConfig.missionConcludedAt = '2026-12-23T12:00:00Z'; }],
]) {
    test(`m2: the resume checks again when it would open: ${why}`, async () => {
        const { globals, fired } = await reloadMidDebrief();
        const n = world({ globals, fired });
        try {
            await enterOffice(n);
            n.win.missionBriefPending = true;
            n.dispatcher.emit('game_loaded', {});
            await n.advance(1000);
            during(n);
            n.win.missionBriefPending = false;
            await n.advance(2000);
            assert.equal(n.calls.started.length, 0, 'not reopened');
            assert.equal(record(n), undefined, 'dropped');
            assert.deepEqual(n.completed, ['hear_debrief'], 'the held backstop ran');
        } finally { n.restore(); }
    });
}

test('m2: a chat with the NPC already open when the resume would open: no second chat, the hold ends', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        await enterOffice(n);
        n.win.missionBriefPending = true;
        n.dispatcher.emit('game_loaded', {});
        await n.advance(1000);
        n.fw.startMinigame('person-chat', null, { npcId: 'debrief', startKnot: null });
        n.fw.currentMinigame.npcId = 'debrief';
        n.win.missionBriefPending = false;
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1, 'only the chat the player opened');
        assert.ok(record(n), 'the record stays for that chat to clear at load');
        assert.deepEqual(n.completed, [], 'the backstop waits while that chat is up');
        n.fw.endMinigame(false);
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1, 'the scene does not open behind it');
        assert.deepEqual(n.completed, ['hear_debrief'], 'the hold ended: the backstop ran');
    } finally { n.restore(); }
});

test('m1: a throw when the scene reopens from a timer (behind the brief) releases the hold', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        await enterOffice(n);
        n.win.missionBriefPending = true;
        n.dispatcher.emit('game_loaded', {});
        await n.advance(1000);
        n.nm._openMappingConversation = () => { throw new Error('boom'); };
        n.win.missionBriefPending = false;
        await n.advance(2000);
        assert.deepEqual(n.completed, ['hear_debrief'], 'released: the held backstop ran');
    } finally { n.restore(); }
});

test('m3: a resumed chat that goes away with no conversation_closed (its start failed) releases the hold', async () => {
    const { globals, fired } = await reloadMidDebrief();
    const n = world({ globals, fired });
    try {
        await enterOffice(n);
        n.dispatcher.emit('game_loaded', {});
        await n.advance(2000);
        assert.equal(n.calls.started.length, 1);
        n.fw.endMinigame(false);   // torn down as _abandonFailedStart does: no close event
        await n.advance(3000);
        assert.ok(record(n), 'the record stays');
        assert.deepEqual(n.completed, ['hear_debrief'], 'released: the held backstop ran');
    } finally { n.restore(); }
});
