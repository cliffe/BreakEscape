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
const { openDoorHearing, CHATTER_FAR } = await imp('systems/room-hearing.js');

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
    const guard = { id: 'guard', npcType: 'person', displayName: 'Guard', roomId: 'hall', storyPath: 'guard.json', eventMappings: mappings || [mapping], ...npc };
    m.npcs.set('guard', guard);
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'hall', sprite: { x: 0, y: 0 } }) };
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
    assert.equal(t.m.triggeredEvents.get(t.key)?.count || 0, 0, 'reconcile must not spend an applyOnShow mapping');
});

test('7 default mapping (no flag) with bark and setGlobal: global at fire, saved at fire', async () => {
    const t = setup({ ...applied, applyOnShow: undefined });
    hold(true);
    t.fire();
    assert.equal(gv().heard, true, 'applied at fire');
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 }, 'saved at fire');
});

const presence = { eventPattern: 'room_entered:hall', onceOnly: true, bark: LINE, cooldown: 0 };
const leave = () => { window.currentPlayerRoom = 'corridor'; window.lastPlayerRoom = 'corridor'; };
const openJoin = () => {
    window.gameScenario = { rooms: { corridor: { connections: { east: 'hall' } }, hall: { connections: { west: 'corridor' } } } };
    window.rooms = { corridor: { doorSprites: [] }, hall: { doorSprites: [] } };
};
const place = (px, nx = 0) => {
    window.player = { x: px, y: 0 };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'hall', sprite: { x: nx, y: 0 } }) };
};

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
    // door hearing: open door AND within chatter's far radius
    const t3 = setup({ ...presence, barkDelay: 20 });
    t3.fire({});
    window.currentPlayerRoom = 'corridor';
    window.lastPlayerRoom = 'corridor';
    openJoin();
    place(100);
    await sleep(70);
    assert.equal(heard(t3.sys), 1, 'heard through the open door within earshot: counts as heard, not dropped');
    // shut door: dropped
    const t4 = setup({ ...presence, barkDelay: 20 });
    t4.fire({});
    window.currentPlayerRoom = 'corridor';
    window.lastPlayerRoom = 'corridor';
    window.gameScenario = { rooms: { corridor: { connections: { east: 'hall' } } } };
    window.rooms = { corridor: { doorSprites: [{ doorProperties: { connectedRoom: 'hall', open: false } }] }, hall: { doorSprites: [] } };
    place(100);
    await sleep(70);
    assert.equal(heard(t4.sys), 0);
    // used door, player beyond CHATTER_FAR: dropped
    const t5 = setup({ ...presence, barkDelay: 20 });
    t5.fire({});
    window.currentPlayerRoom = 'corridor';
    window.lastPlayerRoom = 'corridor';
    openJoin();
    place(CHATTER_FAR + 40);
    await sleep(70);
    assert.equal(heard(t5.sys), 0, 'open door beyond earshot is dropped');
    assert.equal(t5.m.triggeredEvents.get(t5.key).count, 0);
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

test('parity: _openDoorAdjacent matches openDoorHearing on the same fixtures', () => {
    const conn = { west: 'kitchen', east: ['lounge'] };
    const shutRooms = { office: { doorSprites: [{ active: true, doorProperties: { connectedRoom: 'kitchen', open: false } }] }, kitchen: { doorSprites: [] } };
    const openRooms = { office: { doorSprites: [] }, kitchen: { doorSprites: [] } };
    const flagged = { office: { doorSprites: [{ active: true, doorProperties: { connectedRoom: 'kitchen', open: true } }] } };
    const otherSide = { office: { doorSprites: [] }, kitchen: { doorSprites: [{ active: true, doorProperties: { connectedRoom: 'office', open: false } }] } };
    const inactive = { office: { doorSprites: [{ active: false, doorProperties: { connectedRoom: 'kitchen', open: false } }] }, kitchen: { doorSprites: [] } };
    window.gameScenario = { rooms: { office: { connections: conn } } };
    const check = (roomId, playerRoom, rooms) => {
        window.rooms = rooms;
        const want = openDoorHearing(roomId, playerRoom, rooms, conn) > 0;
        assert.equal(NPCManager._openDoorAdjacent(roomId, playerRoom), want, `${roomId} from ${playerRoom}`);
    };
    check('office', 'office', shutRooms);
    check('kitchen', 'office', shutRooms);
    check('kitchen', 'office', openRooms);
    check('kitchen', 'office', flagged);
    check('kitchen', 'office', otherSide);
    check('kitchen', 'office', inactive);
    check('lounge', 'office', openRooms);
    check('store', 'office', openRooms);
    assert.equal(NPCManager.DOOR_HEARING_FAR, CHATTER_FAR);
    // Same player point and NPC point as npc-needs-chatter.js _distance: body.center, else x/y; NPC sprite.x/y
    window.player = { x: 1, y: 2, body: { center: { x: 10, y: 20 } } };
    window.npcBehaviorManager = { getBehavior: () => ({ sprite: { x: 40, y: 60 } }) };
    const want = Math.hypot(10 - 40, 20 - 60);
    assert.equal(NPCManager._npcPlayerDistance('guard'), want, 'uses body.center and sprite.x/y');
    window.player = { x: 10, y: 20 };
    assert.equal(NPCManager._npcPlayerDistance('guard'), want, 'falls back to player.x/y like chatter');
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'hall' }) };
    assert.equal(NPCManager._npcPlayerDistance('guard'), null, 'missing sprite: no distance');
});

test('shown mixed bark is not re-owed by a late onDropped', async () => {
    const mixed = { ...presence, barkDelay: 20, setGlobal: { seen: true } };
    const t = setup(mixed);
    let captured = null;
    const orig = t.sys.showBark.bind(t.sys);
    t.sys.showBark = (payload) => { captured = payload; return orig(payload); };
    t.fire({});
    await sleep(70);
    assert.equal(heard(t.sys), 1);
    assert.equal(typeof captured?.onDropped, 'function', 'the real life is on the bark payload');
    captured.onDropped();
    assert.equal(t.m._barkOwed.has(t.key), false, 'shown line is not re-owed');
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1);
});

test('self-latch mixed mapping: owed line still shows after a presence drop', async () => {
    const mixed = { ...presence, barkDelay: 25, setGlobal: { asked: true }, condition: '!globalVars.asked' };
    const t = setup(mixed, { globals: {} });
    t.fire({});
    assert.equal(gv().asked, true, 'latch at fire');
    leave();
    await sleep(70);
    assert.equal(heard(t.sys), 0);
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    t.fire({});
    await sleep(70);
    assert.equal(heard(t.sys), 1, 'own latch does not block the owed show');
});

test('currentPlayerRoom null falls back to lastPlayerRoom', async () => {
    const t = setup({ ...presence, barkDelay: 20 });
    t.fire({});
    window.currentPlayerRoom = null;
    window.lastPlayerRoom = 'corridor';
    await sleep(70);
    assert.equal(heard(t.sys), 0, 'judged by the last room, which is not the presence room');
});

test('staggered exchange: nothing heard replays from the start; a partial hear toasts the rest', async () => {
    const a = { eventPattern: 'room_entered:hall', onceOnly: true, bark: LINE, cooldown: 0, barkDelay: 20 };
    const b = { eventPattern: 'room_entered:hall', onceOnly: true, bark: 'Second line.', cooldown: 0, barkDelay: 50 };
    const t = setup(null, { mappings: [a, b] });
    t.fire({});
    leave();
    await sleep(90);
    assert.equal(heard(t.sys), 0, 'none heard: both dropped');
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    t.fire({});
    await sleep(90);
    assert.equal(heard(t.sys), 1);
    assert.equal(document.body.textContent.includes('Second line.'), true, 'whole exchange from the start');
    const t2 = setup(null, { mappings: [a, b] });
    t2.fire({});
    await sleep(35);
    assert.equal(heard(t2.sys), 1, 'first line heard');
    leave();
    await sleep(50);
    assert.equal(document.body.textContent.includes('Second line.'), true, 'remainder toasts rather than replaying a fragment later');
});

function setupPair(mapA, mapB, { roomB = 'hall' } = {}) {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: {} };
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
    const a = { id: 'ann', npcType: 'person', displayName: 'Ann', roomId: 'hall', storyPath: 'ann.json', eventMappings: [mapA] };
    const b = { id: 'bob', npcType: 'person', displayName: 'Bob', roomId: roomB, storyPath: 'bob.json', eventMappings: [mapB] };
    m.npcs.set('ann', a);
    m.npcs.set('bob', b);
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.npcBehaviorManager = { getBehavior: (id) => ({ roomId: id === 'bob' ? roomB : 'hall', sprite: { x: 0, y: 0 } }) };
    m._setupEventMappings('ann', [mapA]);
    m._setupEventMappings('bob', [mapB]);
    return { m, sys, disp, fire: (d = {}) => disp.emit(mapA.eventPattern, d) };
}

test('two unrelated NPCs on one entry: each line replays alone, with no toast', async () => {
    const a = { eventPattern: 'room_entered:hall', onceOnly: true, bark: 'Ann line.', cooldown: 0, barkDelay: 30 };
    const b = { eventPattern: 'room_entered:hall', onceOnly: true, bark: 'Bob line.', cooldown: 0, barkDelay: 30 };
    const t = setupPair(a, b);
    t.fire({});
    leave();
    await sleep(80);
    assert.equal(document.body.textContent.includes('Ann line.'), false, 'Ann not toasted');
    assert.equal(document.body.textContent.includes('Bob line.'), false, 'Bob not toasted');
    assert.equal(t.m.triggeredEvents.get('ann:room_entered:hall:0')?.count || 0, 0);
    assert.equal(t.m.triggeredEvents.get('bob:room_entered:hall:0')?.count || 0, 0);
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    t.fire({});
    await sleep(80);
    assert.equal(document.body.textContent.includes('Ann line.'), true);
    assert.equal(document.body.textContent.includes('Bob line.'), true);
});

test('an exchange part-heard on visit 1: the remainder toasts; visit 2 after a full drop replays from the start', async () => {
    const a = { eventPattern: 'room_entered:hall', bark: 'Ann line.', cooldown: 0, barkDelay: 20 };
    const b = { eventPattern: 'room_entered:hall', bark: 'Bob line.', cooldown: 0, barkDelay: 50 };
    const t = setupPair(a, b);
    t.fire({});
    await sleep(35);
    assert.equal(document.body.textContent.includes('Ann line.'), true, 'first line heard');
    leave();
    await sleep(50);
    assert.equal(document.body.textContent.includes('Bob line.'), true, 'remainder toasts');
    // fresh visit 2 after a full drop: nothing from visit 1 counts as heard
    document.body.innerHTML = '';
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    t.fire({});
    leave();
    await sleep(90);
    assert.equal(document.body.textContent.includes('Ann line.'), false, 'visit 2 full drop: no toast');
    assert.equal(document.body.textContent.includes('Bob line.'), false);
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    t.fire({});
    await sleep(90);
    assert.equal(document.body.textContent.includes('Ann line.'), true, 'whole exchange from the start');
    assert.equal(document.body.textContent.includes('Bob line.'), true);
});

test('missing NPC sprite through an open door: not in earshot, line owed and replays', async () => {
    const t = setup({ ...presence, barkDelay: 20 });
    t.fire({});
    window.currentPlayerRoom = 'corridor';
    window.lastPlayerRoom = 'corridor';
    openJoin();
    window.player = { x: 100, y: 0 };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'hall' }) };
    await sleep(70);
    assert.equal(heard(t.sys), 0, 'missing sprite is not earshot');
    assert.equal(t.m.triggeredEvents.get(t.key).count, 0, 'line given back, not lost');
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'hall', sprite: { x: 0, y: 0 } }) };
    t.fire({});
    await sleep(70);
    assert.equal(heard(t.sys), 1, 'owed line plays on return');
});

function knotNpc(t, calls, text) {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
    t.m.inkEngineCache.set('guard', {
        story: {}, goToKnot() { calls.n++; },
        continue() { return { text, tags: [] }; }
    });
}
