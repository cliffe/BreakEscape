// Server trust S9 R3 m2: asking an NPC for an item again while the first give is still awaiting the
// server must not add a second copy, and must not splice the NPC's list by a stale index (which
// dropped the next item: the RFID guide in m03, an owed relay in m05).
// Run with: node test/js/npc-give-double-ask.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const realLog = console.log;
for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
globalThis.window = globalThis.window || {};
const { NPCGameBridge, isGiveInFlight } = await import('../../public/break_escape/js/systems/npc-game-bridge.js');

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const deferred = () => { let resolve; const promise = new Promise((a) => { resolve = a; }); return { promise, resolve }; };
const tick = () => new Promise((r) => setTimeout(r, 5));
// A regression must fail on an assertion, not hang: any server answer the test has not given within
// LATE_MS is given for it, so a wrongly issued second POST resolves and the asserts report the damage.
const LATE_MS = 150;

// Inventory stub standing in for addToInventory: it POSTs through a stubbed fetch whose answers the
// test resolves in any order, and pushes into the tray on success. No de-duplication, like the tray.
function setup() {
    const npc = { id: 'haxs', itemsHeld: [
        { type: 'phone', id: 'p1' }, { type: 'guide', id: 'g1' }, { type: 'relay', id: 'r1' },
    ] };
    const tray = [];
    const posts = [];
    window.fetch = (url, opts) => { const d = deferred(); posts.push(d); setTimeout(d.resolve, LATE_MS); return d.promise; };
    window.NPCGameBridge = new NPCGameBridge();
    window.npcManager = { getNPC: () => npc };
    window.eventDispatcher = { emit() {} };
    window.addToInventory = async (sprite) => {
        await window.fetch('/inventory', {});
        tray.push(sprite.scenarioData);
        return { ok: true, reason: 'added' };
    };
    return { npc, tray, posts, bridge: window.NPCGameBridge };
}

test('a second give of the same entry while the first is in flight adds nothing and touches nothing', async () => {
    const { npc, tray, posts, bridge } = setup();
    const first = bridge.giveItem('haxs', 'phone');
    await tick();
    const second = await bridge.giveItem('haxs', 'phone');
    assert.equal(second.success, false);
    assert.equal(second.inFlight, true, 'flagged so the chat shows no warning toast');
    assert.equal(posts.length, 1, 'no second server POST');
    posts[0].resolve();
    const r1 = await first;
    assert.equal(r1.success, true);
    assert.deepEqual(tray.map((i) => i.id), ['p1'], 'one copy in the tray');
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['g1', 'r1'], 'the other held items are untouched');
}, { timeout: 3000 });

test('two concurrent gives with answers out of order: the right entries leave, none is lost', async () => {
    const { npc, tray, posts, bridge } = setup();
    const a = bridge.giveItem('haxs', 'phone');
    const b = bridge.giveItem('haxs', 'guide'); // a different entry, so allowed alongside the first
    const c = bridge.giveItem('haxs', 'phone'); // duplicate ask for the first entry
    await tick();
    assert.equal(posts.length, 2);
    posts[1].resolve(); // the later give answers first
    posts[0].resolve();
    const [ra, rb, rc] = await Promise.all([a, b, c]);
    assert.deepEqual([ra.success, rb.success, rc.success], [true, true, false]);
    assert.deepEqual(tray.map((i) => i.id).sort(), ['g1', 'p1']);
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['r1'], 'the relay is still owed');
}, { timeout: 3000 });

test('a give with no type skips an entry already in flight and takes the next', async () => {
    const { npc, tray, posts, bridge } = setup();
    const a = bridge.giveItem('haxs');
    const b = bridge.giveItem('haxs');
    await tick();
    posts[1].resolve();
    posts[0].resolve();
    await Promise.all([a, b]);
    assert.deepEqual(tray.map((i) => i.id).sort(), ['g1', 'p1']);
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['r1']);
}, { timeout: 3000 });

test('the entry can be given again after a failed first give', async () => {
    const { npc, tray, posts, bridge } = setup();
    window.addToInventory = async () => ({ ok: false, reason: 'rejected' });
    const r = await bridge.giveItem('haxs', 'phone');
    assert.equal(r.success, false);
    window.addToInventory = async (s) => { tray.push(s.scenarioData); return { ok: true, reason: 'added' }; };
    const r2 = await bridge.giveItem('haxs', 'phone');
    assert.equal(r2.success, true);
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['g1', 'r1']);
});


test('an addToInventory that throws releases the mark: the entry stays held and can be asked for again', async () => {
    const { npc, tray, bridge } = setup();
    window.addToInventory = async () => { throw new Error('network down'); };
    const r = await bridge.giveItem('haxs', 'phone');
    assert.equal(r.success, false);
    assert.notEqual(r.inFlight, true, 'a real failure is not an in-flight refusal');
    assert.equal(isGiveInFlight(npc.itemsHeld[0]), false, 'mark released');
    window.addToInventory = async (s) => { tray.push(s.scenarioData); return { ok: true, reason: 'added' }; };
    const r2 = await bridge.giveItem('haxs', 'phone');
    assert.equal(r2.success, true);
    assert.deepEqual(tray.map((i) => i.id), ['p1']);
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['g1', 'r1']);
}, { timeout: 3000 });

test('two held entries of one type are two gifts: two asks hand over both, nothing is lost or doubled', async () => {
    const { npc, tray, posts, bridge } = setup();
    npc.itemsHeld = [{ type: 'key', id: 'k1' }, { type: 'key', id: 'k2' }];
    const a = bridge.giveItem('haxs', 'key');
    const b = bridge.giveItem('haxs', 'key'); // a different entry of the same type, so it is allowed
    const c = bridge.giveItem('haxs', 'key'); // both entries are on their way now: refused
    await tick();
    assert.equal(posts.length, 2);
    posts[1].resolve();
    posts[0].resolve();
    const [ra, rb, rc] = await Promise.all([a, b, c]);
    assert.deepEqual([ra.success, rb.success, rc.success], [true, true, false]);
    assert.equal(rc.inFlight, true);
    assert.deepEqual(tray.map((i) => i.id).sort(), ['k1', 'k2']);
    assert.deepEqual(npc.itemsHeld, []);
});

// ---- a KO while the give is awaiting the server ---------------------------------------------------
// One real npc-hostile.js, with the same stubs combat-room-rule.test.mjs uses. The item must end in
// exactly one place: the tray if the give succeeds; with the NPC (not on the floor) if it fails.
const rooms = { north: { position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 320 }, objects: {} } };
const wallsUrl = dataUrl(read('systems/interaction-walls.js'));
const swap = (src) => src
    .split("'../config/combat-config.js'").join(`'${dataUrl(read('config/combat-config.js'))}'`)
    .split("'./interaction-walls.js'").join(`'${wallsUrl}'`)
    .split("'../events/combat-events.js'").join(`'${dataUrl(read('events/combat-events.js'))}'`)
    .split("'../utils/global-condition.js'").join(`'${dataUrl(read('utils/global-condition.js'))}'`)
    .split("'./hostile-config.js'").join(`'${dataUrl(read('systems/hostile-config.js'))}'`)
    .split("'./glancing-hits.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/glancing-hits.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-phases.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-phases.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`);
const hostileSrc = swap(read('systems/npc-hostile.js'));
const bodyAt = (cx, cy, w, h) => ({
    x: cx - w / 2, y: cy - h / 2, width: w, height: h, halfHeight: h / 2,
    center: { x: cx, y: cy }, left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2
});

async function koMidGive(giveOk, firstItem = null, koReleased = null, koSyncMs = 0) {
    const { npc, tray, posts, bridge } = setup();
    if (firstItem) Object.assign(npc.itemsHeld[0], firstItem);
    npc.id = 'haxs';
    npc.roomId = 'north';
    npc._sprite = { npcId: 'haxs', x: 120, y: 150, body: Object.assign(bodyAt(120, 180, 18, 10), { setVelocity() {}, checkCollision: {} }), once() {}, anims: {}, play() {} };
    for (const r of Object.values(rooms)) r.objects = {};
    const synced = [];
    const order = [];
    window.addToInventory = async (sprite) => {
        await window.fetch('/inventory', {});
        if (!giveOk) return { ok: false, reason: 'rejected' };
        tray.push(sprite.scenarioData);
        return { ok: true, reason: 'added' };
    };
    Object.assign(window, {
        rooms,
        game: { textures: { exists: () => true }, add: { sprite: () => { const s = { x: 0, y: 0, texture: {}, setOrigin() { return s; }, setInteractive() { return s; }, setDepth() { return s; } }; return s; } } },
        npcBehaviorManager: { getBehavior: () => null },
        gameState: { globalVariables: {} },
        RoomStateSync: { updateNpcState: () => { if (koReleased) npc.koDropPending = [...koReleased]; return new Promise((r) => setTimeout(() => { order.push('ko'); r(true); }, koSyncMs)); }, addItemToRoom: (room, item) => { synced.push(item.id); order.push('add:' + item.id); return Promise.resolve(true); } }
    });
    const mod = await import(dataUrl(hostileSrc + `\n// ${Math.random()}`));
    const sys = mod.initNPCHostileSystem();
    window.npcHostileSystem = sys;
    const give = bridge.giveItem('haxs', 'phone');
    await tick();
    sys.setNPCHostile('haxs', true);
    sys.damageNPC('haxs', 10_000);
    await new Promise((r) => setTimeout(r, 20)); // the drop syncs after the KO sync resolves
    posts[0].resolve();
    const result = await give;
    await new Promise((r) => setTimeout(r, 20 + koSyncMs));
    return { npc, tray, synced, result, order, sys };
}

test('KO mid-give, give succeeds: the item is in the tray once and not on the floor', async () => {
    const { npc, tray, synced, result } = await koMidGive(true);
    assert.equal(result.success, true);
    assert.deepEqual(tray.map((i) => i.id), ['p1'], 'one copy in the tray');
    assert.equal(synced.includes('p1'), false, 'no copy dropped on the floor');
    assert.equal(rooms.north.objects.p1, undefined);
    assert.deepEqual(synced.sort(), ['g1', 'r1'], 'the other held items still drop');
    assert.deepEqual(npc.itemsHeld, []);
}, { timeout: 3000 });

test('KO mid-give, give refused: the entry goes to the floor, it is not stuck held by the KO\'d NPC', async () => {
    const { npc, tray, synced, result } = await koMidGive(false);
    assert.equal(result.success, false);
    assert.equal(result.notDelivered, true, 'the caller can tell the player got nothing');
    assert.deepEqual(tray, []);
    assert.deepEqual(synced.sort(), ['g1', 'p1', 'r1'], 'dropped once the refusal settled it');
    assert.ok(rooms.north.objects.p1, 'on the floor');
    assert.deepEqual(npc.itemsHeld, []);
}, { timeout: 3000 });

test('KO mid-give, gated give refused: the entry stays with its giver (the server has not freed it)', async () => {
    const { npc, tray, synced, result } = await koMidGive(false, { giveRequires: { npcKo: 'haxs' } });
    assert.equal(result.success, false);
    assert.deepEqual(tray, []);
    assert.equal(synced.includes('p1'), false, 'not dropped');
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['p1'], 'still held, so a re-ask can reach it');
}, { timeout: 3000 });

test('KO mid-give, gated give refused, but the KO answer freed the entry: it goes to the floor', async () => {
    const { npc, tray, synced, result } = await koMidGive(false, { giveRequires: { npcKo: 'haxs' } }, ['p1']);
    assert.equal(result.success, false);
    assert.deepEqual(tray, []);
    assert.equal(synced.includes('p1'), true, 'the server named it released, so it is dropped');
    assert.ok(rooms.north.objects.p1);
    assert.deepEqual(npc.itemsHeld, []);
    assert.deepEqual(npc.koDropPending, [], 'no stale pending entry');
}, { timeout: 3000 });

// ---- review R1 follow-ups ---------------------------------------------------------------------------

test('KO mid-give, give refused while the KO POST is slow: the floor add waits for the KO record (m2)', async () => {
    const { synced, order } = await koMidGive(false, null, null, 120);
    assert.ok(synced.includes('p1'), 'dropped');
    assert.ok(order.indexOf('ko') !== -1 && order.indexOf('ko') < order.indexOf('add:p1'), `KO record first: ${order}`);
}, { timeout: 3000 });

test('refusal first, KO answer later: the held gated entry is dropped by redropPending (n4)', async () => {
    const { npc, synced, sys } = await koMidGive(false, { giveRequires: { npcKo: 'haxs' } });
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['p1'], 'held after the refusal');
    npc.koDropPending = ['p1'];
    assert.equal(sys.redropPending('haxs'), 1);
    await tick();
    assert.equal(synced.includes('p1'), true);
    assert.deepEqual(npc.itemsHeld, []);
}, { timeout: 3000 });

test('accepted gated give whose id the KO answer named: tray once, no floor copy, stale id harmless (n4)', async () => {
    const { npc, tray, synced, result } = await koMidGive(true, { giveRequires: { npcKo: 'haxs' } }, ['p1']);
    assert.equal(result.success, true);
    assert.deepEqual(tray.map((i) => i.id), ['p1']);
    assert.equal(synced.includes('p1'), false);
    assert.equal(rooms.north.objects.p1, undefined);
    assert.deepEqual(npc.itemsHeld, []);
}, { timeout: 3000 });

test('a throw after the server accepted is not a failed give: no notDelivered, no floor re-drop (m1)', async () => {
    const { npc, bridge } = setup();
    const redrops = [];
    window.npcHostileSystem = { redropAfterRefusedGive: (...a) => { redrops.push(a); return 0; } };
    window.playUISound = () => { throw new Error('audio failed'); };
    try {
        const r = await bridge.giveItem('haxs', 'phone');
        assert.equal(r.success, true);
        assert.notEqual(r.notDelivered, true);
        assert.deepEqual(redrops, [], 'no re-drop of an item the player already has');
        assert.ok(!npc.itemsHeld.some(h => h.type === 'phone'), 'n-2: the delivered entry leaves itemsHeld even though the throw came before the splice');
        assert.equal(r.npcId, 'haxs');
        assert.ok(r.item, 'the result still names the delivered item');
    } finally {
        delete window.playUISound;
        delete window.npcHostileSystem;
    }
}, { timeout: 3000 });

test('the failure alert says the item fell to the floor when the refusal dropped it, else "try asking again" (n3)', async () => {
    const alerts = [];
    const { bridge } = setup();
    window.gameAlert = (m) => alerts.push(m);
    window.addToInventory = async () => ({ ok: false, reason: 'rejected' });
    try {
        window.npcHostileSystem = { redropAfterRefusedGive: () => 1 };
        await bridge.giveItem('haxs', 'phone');
        assert.match(alerts[0], /fell to the floor/);
        assert.doesNotMatch(alerts[0], /asking again/);
        window.npcHostileSystem = { redropAfterRefusedGive: () => 0 };
        await bridge.giveItem('haxs', 'phone');
        assert.match(alerts[1], /Try asking again/);
    } finally {
        delete window.gameAlert;
        delete window.npcHostileSystem;
    }
}, { timeout: 3000 });
