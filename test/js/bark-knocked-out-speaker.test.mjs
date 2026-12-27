// KB1: a knocked-out person never speaks an undelayed event-mapping bark ("Did you see that?" from
// someone lying on the floor). Real path, as in bark-once-real-path: npc-manager.js builds and fires
// the mapping, npc-barks.js renders it; only the DOM (jsdom), ink and the hostile system's isNPCKO
// are faked. The rest of the mapping still runs; the speaker's own npc_ko line and phone speakers
// are untouched; a dropped once-only line is given back (bark-only) or owed (mixed), as the
// delayed knocked-out drop in _delayBark does.
// Run with: node test/js/bark-knocked-out-speaker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.__hudLanesDisabled = true;
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const NPCBarkSystem = (await imp('systems/npc-barks.js')).default;
const NPCManager = (await imp('systems/npc-manager.js')).default;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

const LINE = 'Did you see that?';
const gv = () => window.gameState.globalVariables;
const heard = () => document.body.textContent.split(LINE).length - 1;
const down = new Set();

function setup(mapping, { npc = {}, saved = null } = {}) {
    document.body.innerHTML = '';
    down.clear();
    window.gameState = { globalVariables: {} };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.npcWorldBubbles = null;
    window.phoneRinger = null;
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'hall', sprite: { x: 0, y: 0 } }) };
    window.npcHostileSystem = { isNPCKO: (id) => down.has(id) };
    const disp = makeDispatcher();
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    if (saved) m.restoreTriggeredEvents(saved);
    m.npcs.set('guard', { id: 'guard', npcType: 'person', displayName: 'Guard', roomId: 'hall', storyPath: 'guard.json', eventMappings: [mapping], ...npc });
    m._setupEventMappings('guard', [mapping]);
    const pat = mapping.eventPattern;
    return { m, sys, key: `guard:${pat}:0`, fire: (d = {}) => disp.emit(pat, d) };
}

const ping = { eventPattern: 'ping', bark: LINE, cooldown: 0 };
const once = { ...ping, onceOnly: true };
const mixed = { ...once, setGlobal: { alarm_raised: true } };

test('control: a person standing says the line', async () => {
    const t = setup(ping);
    t.fire();
    await sleep(5);
    assert.equal(heard(), 1);
});

test('a knocked-out person: the direct-text bark is not spoken, and not added to their history', async () => {
    const t = setup(ping);
    down.add('guard');
    t.fire();
    await sleep(5);
    assert.equal(heard(), 0);
    assert.equal((t.m.conversationHistory?.get?.('guard') || []).filter(m => m.text === LINE).length, 0);
});

test('a knocked-out person: the knot bark is not spoken and the knot never runs', async () => {
    const t = setup({ eventPattern: 'ping', knot: 'shout', cooldown: 0 });
    const calls = { n: 0 };
    globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
    t.m.inkEngineCache.set('guard', { story: {}, goToKnot() { calls.n++; }, continue() { return { text: LINE, tags: [] }; } });
    down.add('guard');
    t.fire();
    await sleep(20);
    assert.equal(heard(), 0);
    assert.equal(calls.n, 0);
    down.clear();
    t.fire();
    await sleep(20);
    assert.equal(heard(), 1, 'control: standing again, the knot line plays');
});

test('the rest of the mapping still runs: setGlobal is written though the line is dropped', async () => {
    const t = setup(mixed);
    down.add('guard');
    t.fire();
    await sleep(5);
    assert.equal(heard(), 0);
    assert.equal(gv().alarm_raised, true);
});

test('their own npc_ko line still plays while they are down', async () => {
    const t = setup({ eventPattern: 'npc_ko:guard', bark: LINE, cooldown: 0 });
    down.add('guard');
    t.fire({ npcId: 'guard' });
    await sleep(5);
    assert.equal(heard(), 1);
});

test('another person\'s npc_ko line is still dropped when this speaker is down', async () => {
    const t = setup({ eventPattern: 'npc_ko:other', bark: LINE, cooldown: 0 });
    down.add('guard');
    t.fire({ npcId: 'other' });
    await sleep(5);
    assert.equal(heard(), 0);
});

test('a phone speaker whose person record is down still sends the line', async () => {
    const t = setup(ping, { npc: { npcType: 'phone', phoneId: 'player_phone' } });
    down.add('guard');
    t.fire();
    await sleep(5);
    assert.equal(heard(), 1);
});

test('bark-only once-only: a dropped line is not used, in session or after a reload', async () => {
    const t = setup(once);
    down.add('guard');
    t.fire();
    await sleep(5);
    assert.equal(heard(), 0);
    assert.equal(t.m.triggeredEvents.get(t.key).count, 0, 'count given back');
    assert.equal(t.m.triggeredEvents.get(t.key).pendingBarks || 0, 0);
    const saved = t.m.exportTriggeredEvents();
    assert.deepEqual(saved, {}, 'nothing saved for a line nobody heard');
    // Same session: up again, the next event plays it
    down.clear();
    t.fire();
    await sleep(5);
    assert.equal(heard(), 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
    // A reload from the saved state taken while it was dropped: it plays then too
    const r = setup(once, { saved });
    r.fire();
    await sleep(5);
    assert.equal(heard(), 1);
});

test('mixed once-only: the count stays (effects ran once); the line is owed in this session, lost on reload', async () => {
    const t = setup(mixed);
    down.add('guard');
    t.fire();
    await sleep(5);
    assert.equal(heard(), 0);
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1);
    const saved = t.m.exportTriggeredEvents();
    assert.deepEqual(saved, { [t.key]: 1 }, 'saved as fired: setGlobal must not re-run');
    assert.ok(t.m._barkOwed.has(t.key), 'owed');
    // Still down at the next event: dropped again, still owed
    t.fire();
    await sleep(5);
    assert.equal(heard(), 0);
    assert.ok(t.m._barkOwed.has(t.key));
    // Up again: the owed line plays on the next event, once
    down.clear();
    t.fire();
    await sleep(5);
    assert.equal(heard(), 1);
    assert.equal(t.m._barkOwed.has(t.key), false);
    // A reload from the state saved while it was dropped: the owed line is not carried over
    const r = setup(mixed, { saved });
    r.fire();
    await sleep(5);
    assert.equal(heard(), 0);
});

test('a due-reaction token on the dropped bark is settled, so nothing waits on it', async () => {
    const t = setup({ ...ping, delayMs: 20 });
    window.MinigameFramework = { currentMinigame: { x: 1 } };
    t.fire();
    assert.equal(t.m.dueReactions(), 1, 'armed as a due reaction');
    window.MinigameFramework = { currentMinigame: null };
    down.add('guard');
    await sleep(60);
    assert.equal(heard(), 0);
    assert.equal(t.m.dueReactions(), 0);
});

test('presence bark heard through an open door: dropped when the speaker is down', async () => {
    const t = setup({ eventPattern: 'room_entered:hall', bark: LINE, cooldown: 0, onceOnly: true });
    const prev = NPCManager._hearsThroughOpenDoor;
    NPCManager._hearsThroughOpenDoor = () => true;
    try {
        window.currentPlayerRoom = 'office';
        window.lastPlayerRoom = 'office';
        down.add('guard');
        t.fire({});
        await sleep(5);
        assert.equal(heard(), 0);
        assert.equal(t.m.triggeredEvents.get(t.key).count, 0, 'given back');
        down.clear();
        t.fire({});
        await sleep(5);
        assert.equal(heard(), 1, 'control: standing, the door line plays');
    } finally { NPCManager._hearsThroughOpenDoor = prev; }
});

test('presence bark waiting for earshot: knocked out during the wait, it is dropped and given back', async () => {
    const prev = NPCManager.EARSHOT_POLL_MS;
    NPCManager.EARSHOT_POLL_MS = 15;
    try {
        const t = setup({ eventPattern: 'room_entered:hall', bark: LINE, cooldown: 0, onceOnly: true });
        let onCamera = false;
        const said = [];
        window.npcWorldBubbles = {
            viewFacts: () => ({ hasSprite: true, npcRoom: 'hall', playerRoom: 'hall', dark: false, minigameOpen: false, onCamera }),
            say: (id, text) => { said.push(text); return { setAudioMs() {} }; }
        };
        t.fire({});
        await sleep(40);
        assert.equal(heard() + said.length, 0, 'waiting: off camera');
        down.add('guard');
        await sleep(40);
        onCamera = true;
        await sleep(40);
        assert.equal(heard() + said.length, 0);
        assert.equal(t.m.triggeredEvents.get(t.key).count, 0, 'given back');
        assert.deepEqual(t.m.exportTriggeredEvents(), {});
    } finally { NPCManager.EARSHOT_POLL_MS = prev; window.npcWorldBubbles = null; }
});

test('a gate refusal beside a knocked-out person is not marked answered, so the notice and hint are kept', async () => {
    const t = setup({ eventPattern: 'door_gate_denied', bark: LINE, cooldown: 0 });
    window.npcWorldBubbles = {
        viewFacts: () => ({ hasSprite: true, npcRoom: 'hall', playerRoom: 'hall', dark: false, minigameOpen: false, onCamera: true }),
        say: () => ({ setAudioMs() {} })
    };
    const standing = { answerFollowUp: 'HINT' };
    t.fire(standing);
    assert.equal(standing.answeredInView, true, 'control: standing, their bubble answers');
    await sleep(5);
    down.add('guard');
    const denied = { answerFollowUp: 'HINT' };
    t.fire(denied);
    assert.equal(denied.answeredInView, undefined);
    assert.equal(denied.answerFollowUpTaken, undefined);
});

test('an applyOnShow row from a knocked-out person still shows and writes its global', async () => {
    const t = setup({ ...once, setGlobal: { alarm_raised: true }, applyOnShow: true });
    down.add('guard');
    t.fire();
    await sleep(5);
    assert.equal(heard(), 1);
    assert.equal(gv().alarm_raised, true);
});

test('a line held behind a minigame: knocked out before release, it is not spoken and is given back', async () => {
    const t = setup(once);
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    t.fire();
    await sleep(5);
    assert.equal(heard(), 0, 'held');
    assert.equal(t.sys.deferredBarkQueue.length, 1, 'held in the bark system');
    down.add('guard');
    window.MinigameFramework = { currentMinigame: null };
    await t.sys.drainDeferredBarks();
    await sleep(20);
    assert.equal(t.sys.deferredBarkQueue.length, 0, 'released');
    assert.equal(heard(), 0);
    assert.equal(t.m.triggeredEvents.get(t.key).count, 0, 'given back');
    assert.deepEqual(t.m.exportTriggeredEvents(), {});
});
