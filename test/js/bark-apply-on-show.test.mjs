// (copy of bark-once-real-path setup) Once-only barks through the REAL hold -> release -> stillValid-drop path: npc-manager.js builds the
// mapping, npc-barks.js holds it behind an open person-chat (showBark -> deferredBarkQueue ->
// drainDeferredBarks -> releaseHeldBarks -> _renderBark). Only the DOM (jsdom) and the Phaser/ink
// edges are faked. Fix R1: M1, m1, m2, m3, m4, n1.
// Run with: node --test test/js/bark-apply-on-show.test.mjs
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

const LINE = 'Stand clear.';
const gv = () => window.gameState.globalVariables;
const heard = (sys) => document.body.textContent.split(LINE).length - 1;
const hold = (on) => { window.currentConversationMinigameType = on ? 'person-chat' : null; };

function setup(mapping, { npc = {}, globals = { armed: true }, mappings = null } = {}) {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: { ...globals } };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.npcWorldBubbles = null;
    window.phoneRinger = null;
    const disp = makeDispatcher();
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    m.npcs.set('guard', { id: 'guard', npcType: 'person', displayName: 'Guard', roomId: 'hall', storyPath: 'guard.json', ...npc });
    window.currentPlayerRoom = 'hall';
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    m._setupEventMappings('guard', mappings || [mapping]);
    const pat = (mappings ? mappings[0] : mapping).eventPattern;
    return { m, sys, disp, key: `guard:${pat}:0`, fire: (d = {}) => disp.emit(pat, d) };
}

const applied = { eventPattern: 'ping', onceOnly: true, bark: LINE, cooldown: 0, condition: 'globalVars.armed', applyOnShow: true, setGlobal: { heard: true } };
const emits = [];
const watchEmits = (t) => { emits.length = 0; window.eventDispatcher = { emit: (n, d) => emits.push(n) }; };

test('1 applyOnShow held behind a chat: global unset and nothing exported; on show it is set once, emitted once, counted', async () => {
    const t = setup(applied);
    watchEmits(t);
    hold(true);
    t.fire();
    assert.equal(t.sys.deferredBarkQueue.length, 1);
    assert.equal(gv().heard, undefined, 'not applied at fire');
    assert.deepEqual(t.m.exportTriggeredEvents(), {});
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(heard(t.sys), 1);
    assert.equal(gv().heard, true);
    assert.equal(emits.filter(n => n === 'global_variable_changed:heard').length, 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
    t.fire();
    await sleep(5);
    assert.equal(heard(t.sys), 1, 'once only');
    window.eventDispatcher = null;
});

test('2 the m10 shape (condition reads its own latch): shown, not self-dropped; a sibling fired during the hold drops stale', async () => {
    const mk = (extra) => ({ eventPattern: 'ping', onceOnly: true, cooldown: 0, applyOnShow: true, bark: LINE,
        condition: '!globalVars.said', setGlobal: { said: true }, ...extra });
    const t = setup(null, { globals: { armed: true }, mappings: [mk({}), mk({ bark: 'Other variant.' })] });
    hold(true);
    t.fire();
    assert.equal(t.sys.deferredBarkQueue.length, 2, 'both held, neither latched');
    assert.equal(gv().said, undefined);
    hold(false);
    await t.sys.drainDeferredBarks();
    await sleep(5);
    assert.equal(heard(t.sys), 1, 'the first is shown');
    assert.equal(document.body.textContent.includes('Other variant.'), false, 'the sibling dropped stale');
    assert.equal(gv().said, true);
    assert.equal(t.m.triggeredEvents.get('guard:ping:1').count, 0, 'the sibling count is released');
    assert.deepEqual(t.m.exportTriggeredEvents(), { 'guard:ping:0': 1 });
});

test('3 applyOnShow dropped stale: global never set, count 0, next event fires it again and sets it on show', async () => {
    const t = setup(applied);
    hold(true);
    t.fire();
    gv().armed = false;
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(heard(t.sys), 0);
    assert.equal(gv().heard, undefined);
    assert.equal(t.m.triggeredEvents.get(t.key).count, 0);
    gv().armed = true;
    t.fire();
    await sleep(5);
    assert.equal(heard(t.sys), 1);
    assert.equal(gv().heard, true);
});

test('4 applyOnShow knot that gives no text: global not set, count back, cooldown kept', async () => {
    const t = setup({ eventPattern: 'ping', onceOnly: true, knot: 'warn', cooldown: 60000, applyOnShow: true, setGlobal: { heard: true } });
    const calls = { n: 0 };
    knotNpc(t, calls, '');
    t.fire();
    await sleep(30);
    assert.equal(calls.n, 1);
    assert.equal(gv().heard, undefined);
    const rec = t.m.triggeredEvents.get(t.key);
    assert.equal(rec.count, 0);
    assert.ok(rec.lastTime > 0);
});

test('5 applyOnShow knot with no storyPath: applied at fire (a progression latch is never stranded)', () => {
    const t = setup({ eventPattern: 'ping', onceOnly: true, knot: 'warn', cooldown: 0, applyOnShow: true, setGlobal: { heard: true } }, { npc: { storyPath: undefined } });
    t.fire();
    assert.equal(gv().heard, true);
});

test('6 applyOnShow plus _reconcile eventData: nothing runs', async () => {
    const t = setup(applied);
    t.fire({ _reconcile: true });
    await sleep(5);
    assert.equal(gv().heard, undefined);
    assert.equal(heard(t.sys), 0);
    assert.equal(t.m.triggeredEvents.get(t.key)?.count || 0, 1, 'the count is not what this guards');
});

test('7 default mapping (no flag) with bark and setGlobal: global at fire, saved at fire', async () => {
    const t = setup({ ...applied, applyOnShow: undefined });
    hold(true);
    t.fire();
    assert.equal(gv().heard, true, 'applied at fire');
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 }, 'saved at fire');
});

const presence = { eventPattern: 'room_entered:hall', onceOnly: true, bark: LINE, cooldown: 0 };
const leave = () => { window.currentPlayerRoom = 'corridor'; };

test('8 presence bark-only with delayMs: the player leaves inside the delay: no bark, no toast, count back; re-entry plays it', async () => {
    const t = setup({ ...presence, delayMs: 40 });
    t.fire({});
    leave();
    await sleep(90);
    assert.equal(heard(t.sys), 0, 'no toast');
    assert.equal(t.m.triggeredEvents.get(t.key)?.count || 0, 0, 'count back');
    window.currentPlayerRoom = 'hall';
    t.fire({});
    await sleep(90);
    assert.equal(heard(t.sys), 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
});

test('9 presence with barkDelay: leaving during the delay drops it', async () => {
    const t = setup({ ...presence, barkDelay: 40 });
    t.fire({});
    leave();
    await sleep(90);
    assert.equal(heard(t.sys), 0);
    assert.equal(t.m.triggeredEvents.get(t.key).count, 0);
    window.currentPlayerRoom = 'hall';
    t.fire({});
    await sleep(90);
    assert.equal(heard(t.sys), 1);
});

test('stay case: the player stays in the room and hears it once', async () => {
    const t = setup({ ...presence, delayMs: 30 });
    t.fire({});
    await sleep(80);
    assert.equal(heard(t.sys), 1);
    t.fire({});
    await sleep(60);
    assert.equal(heard(t.sys), 1);
});

test('10 presence, mixed: effects stay at fire; the bark is owed, shown on re-entry; not after the owed expiry; not if the condition lapsed', async () => {
    const mixed = { ...presence, barkDelay: 30, setGlobal: { seen: true }, condition: 'globalVars.armed' };
    const t = setup(mixed);
    t.fire({});
    assert.equal(gv().seen, true, 'effect at fire, not moved');
    leave();
    await sleep(80);
    assert.equal(heard(t.sys), 0);
    window.currentPlayerRoom = 'hall';
    t.fire({});
    await sleep(80);
    assert.equal(heard(t.sys), 1, 'owed line shown on return');
    t.fire({});
    await sleep(80);
    assert.equal(heard(t.sys), 1, 'never twice');
    // expiry
    const t2 = setup(mixed);
    t2.fire({});
    leave();
    await sleep(80);
    const realNow = Date.now;
    Date.now = () => realNow() + NPCManager.OWED_BARK_MAX_MS + 1000;
    try { window.currentPlayerRoom = 'hall'; t2.fire({}); await sleep(80); } finally { Date.now = realNow; }
    assert.equal(heard(t2.sys), 0, 'an owed bark older than the limit is forgotten');
    // condition lapsed
    const t3 = setup(mixed);
    t3.fire({});
    leave();
    await sleep(80);
    gv().armed = false;
    window.currentPlayerRoom = 'hall';
    t3.fire({});
    await sleep(80);
    assert.equal(heard(t3.sys), 0);
});

test('11 not presence: a global trigger with the player elsewhere is still an off-room toast; barkOffRoom keeps it; an open door counts as heard', async () => {
    const t = setup({ eventPattern: 'ping', onceOnly: true, bark: LINE, cooldown: 0 });
    leave();
    t.fire();
    await sleep(10);
    assert.equal(heard(t.sys), 1);
    const t2 = setup({ ...presence, barkOffRoom: true, barkDelay: 20 });
    t2.fire({});
    leave();
    await sleep(70);
    assert.equal(heard(t2.sys), 1, 'barkOffRoom: toast as before');
    // door hearing: the corridor joins the hall by an open door
    const t3 = setup({ ...presence, barkDelay: 20 });
    t3.fire({});
    window.currentPlayerRoom = 'corridor';
    window.gameScenario = { rooms: { corridor: { connections: { east: 'hall' } } } };
    window.rooms = { corridor: { doorSprites: [] }, hall: { doorSprites: [] } };
    await sleep(70);
    assert.equal(heard(t3.sys), 1, 'heard through the open door: counts as heard, not dropped');
    // shut door: dropped
    const t4 = setup({ ...presence, barkDelay: 20 });
    t4.fire({});
    window.currentPlayerRoom = 'corridor';
    window.gameScenario = { rooms: { corridor: { connections: { east: 'hall' } } } };
    window.rooms = { corridor: { doorSprites: [{ doorProperties: { connectedRoom: 'hall', open: false } }] }, hall: { doorSprites: [] } };
    await sleep(70);
    assert.equal(heard(t4.sys), 0);
});

test('12 dormancy: an applyOnShow mapping on a dormant NPC sets nothing until it wakes and shows', async () => {
    const t = setup(applied);
    window.roomDormancy = { isNpcDormant: () => true };
    t.fire();
    await sleep(5);
    assert.equal(gv().heard, undefined);
    assert.equal(heard(t.sys), 0);
    window.roomDormancy = { isNpcDormant: () => false };
    t.m.onRoomWoken('hall');
    await sleep(10);
    assert.equal(heard(t.sys), 1);
    assert.equal(gv().heard, true);
});

function knotNpc(t, calls, text) {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
    t.m.inkEngineCache.set('guard', {
        story: {}, goToKnot() { calls.n++; },
        continue() { return { text, tags: [] }; }
    });
}
