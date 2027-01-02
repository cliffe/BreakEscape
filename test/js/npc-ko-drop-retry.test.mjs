// Friendface phone review R3 m2: a KO drop must not be lost to one failed request. The KO sync
// and each dropped item's add are retried with a bounded backoff (npc-hostile.js
// withSyncRetries), and after a reload a KO'd NPC whose drop never landed drops the items the
// server lists as koDropPending again (redropPending).
// Run with: node --test test/js/npc-ko-drop-retry.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = async (fn) => {
    const saved = [console.log, console.warn, console.error];
    console.log = console.warn = console.error = () => {};
    try { return await fn(); } finally { [console.log, console.warn, console.error] = saved; }
};

const rooms = { office: { position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 320 }, objects: {} } };
globalThis.window = { rooms };

const swap = (src) => src
    .split("'../config/combat-config.js'").join(`'${dataUrl(read('config/combat-config.js'))}'`)
    .split("'./interaction-walls.js'").join(`'${dataUrl(read('systems/interaction-walls.js'))}'`)
    .split("'../events/combat-events.js'").join(`'${dataUrl(read('events/combat-events.js'))}'`)
    .split("'../utils/global-condition.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/utils/global-condition.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-config.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-config.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./glancing-hits.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/glancing-hits.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-phases.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-phases.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`);
const hostile = await import(dataUrl(swap(read('systems/npc-hostile.js'))));
const waits = [];
hostile.setRetryWait(async (ms) => { waits.push(ms); });
const sys = await quiet(() => hostile.initNPCHostileSystem());

const npcs = new Map();
function setup(id, items, { koSync = [], add = [], koReleased = null } = {}) {
    const calls = [];
    const sprite = () => {
        const s = { x: 0, y: 0, texture: {}, setOrigin() { return s; }, setInteractive() { return s; }, setDepth() { return s; } };
        return s;
    };
    const body = { center: { x: 120, y: 180 }, setVelocity() {}, checkCollision: {} };
    npcs.set(id, { id, roomId: 'office', itemsHeld: items.map(i => ({ ...i })),
        _sprite: { npcId: id, x: 120, y: 150, body, once() {}, anims: {}, play() {} } });
    const answers = { koSync: [...koSync], add: [...add] };
    Object.assign(window, {
        game: { textures: { exists: () => true }, add: { sprite } },
        npcManager: { getNPC: (n) => npcs.get(n) || null },
        npcBehaviorManager: { getBehavior: () => null },
        eventDispatcher: { emit() {} },
        gameState: { globalVariables: {} },
        RoomStateSync: {
            // Each call takes the next scripted answer; true once the script runs out
            updateNpcState: async (room, npcId) => { calls.push(['ko', npcId]); if (koReleased) npcs.get(npcId).koDropPending = koReleased; return answers.koSync.length ? answers.koSync.shift() : true; },
            addItemToRoom: async (room, item, opts) => { calls.push(['add', item.id, opts.sourceType]); return answers.add.length ? answers.add.shift() : true; }
        }
    });
    return calls;
}
const settle = () => new Promise(r => setTimeout(r, 30));

test('a KO sync that fails once is retried, and the drop is sent after it lands', async () => {
    const calls = setup('derek', [{ id: 'entropy_launch_device', type: 'launch-device', name: 'Launch device' }], { koSync: [false] });
    await quiet(async () => { sys.setNPCHostile('derek', true); sys.damageNPC('derek', 10_000); await settle(); });
    assert.deepEqual(calls, [['ko', 'derek'], ['ko', 'derek'], ['add', 'entropy_launch_device', 'npc_defeated']]);
});

test('a drop that fails is retried until the server takes it', async () => {
    const calls = setup('kevin', [{ id: 'lockpick_1', type: 'lockpick', name: 'Lockpick' }], { add: [false, false] });
    await quiet(async () => { sys.setNPCHostile('kevin', true); sys.damageNPC('kevin', 10_000); await settle(); });
    assert.deepEqual(calls.filter(c => c[0] === 'add').length, 3);
    assert.ok(rooms.office.objects.lockpick_1, 'the item lies in the room meanwhile');
});

test('retries are bounded: at most four requests per KO sync and per item, with growing waits', async () => {
    waits.length = 0;
    const calls = setup('relay', [{ id: 'master_card', type: 'keycard', name: 'Master card' }],
        { koSync: [false, false, false, false, false], add: [false, false, false, false, false] });
    await quiet(async () => { sys.setNPCHostile('relay', true); sys.damageNPC('relay', 10_000); await settle(); });
    assert.equal(calls.filter(c => c[0] === 'ko').length, 1 + hostile.SYNC_RETRY_DELAYS_MS.length);
    assert.equal(calls.filter(c => c[0] === 'add').length, 1 + hostile.SYNC_RETRY_DELAYS_MS.length);
    assert.deepEqual(waits, [...hostile.SYNC_RETRY_DELAYS_MS, ...hostile.SYNC_RETRY_DELAYS_MS]);
});

test('after a reload a KO\'d NPC drops again only the items the server lists as koDropPending', async () => {
    const calls = setup('patricia', [
        { id: 'briefcase_key', type: 'key', name: 'Key' },
        { id: 'patricia_badge', type: 'id_badge', name: 'Badge' }
    ]);
    hostile.restoreHostility({ patricia: { hostile: true, ko: true } });
    npcs.get('patricia').koDropPending = ['briefcase_key'];
    const dropped = await quiet(async () => { const n = sys.redropPending('patricia'); await settle(); return n; });
    assert.equal(dropped, 1);
    assert.deepEqual(calls, [['add', 'briefcase_key', 'npc_defeated']]);
    assert.ok(rooms.office.objects.briefcase_key);
    assert.equal(rooms.office.objects.patricia_badge, undefined);
    assert.deepEqual(npcs.get('patricia').itemsHeld.map(i => i.id), ['patricia_badge']);
    // Once only, and never for an NPC that is not KO'd
    assert.equal(sys.redropPending('patricia'), 0);
    setup('greg', [{ id: 'greg_key', type: 'key', name: 'Key' }]);
    npcs.get('greg').koDropPending = ['greg_key'];
    assert.equal(sys.redropPending('greg'), 0);
});

test('a drop never lands under the back wall of the room to the south, built or not', async () => {
    // The room below starts 64px up inside the office, so its back wall is drawn over y 256 to 320
    setup('runner', [{ id: 'tide_table', type: 'notes', name: 'Tide table' }]);
    npcs.get('runner')._sprite.body.center.y = 290;
    Object.assign(window, {
        pathfindingManager: {
            worldGrid: Array.from({ length: 40 }, () => Array(40).fill(0)),
            worldGridBounds: { minX: 0, minY: 0, cols: 40, rows: 40, step: 8 }
        },
        roomPositions: { office: { x: 0, y: 0 }, cellar: { x: 0, y: 256 } },
        roomDimensions: { office: { widthTiles: 10, heightTiles: 10 }, cellar: { widthTiles: 10, heightTiles: 10 } },
        gameScenario: { rooms: {} }
    });
    hostile.restoreHostility({ runner: { hostile: true, ko: true } });
    npcs.get('runner').koDropPending = ['tide_table'];
    await quiet(async () => { sys.redropPending('runner'); await settle(); });
    const drop = rooms.office.objects.tide_table;
    assert.ok(drop.y + 32 <= 256 + 8, `seen above the wall: ${drop.y}`);
    assert.ok(drop.y + 16 >= 200, `still the nearest such floor: ${drop.y}`);
    delete window.pathfindingManager; delete window.roomPositions; delete window.roomDimensions;
});

test('only rooms to the south with a back wall hide floor, and seen spots are left alone', () => {
    const positions = { a: { x: 0, y: 0 }, south: { x: 0, y: 256 }, open: { x: 0, y: 256 }, north: { x: 0, y: -256 }, east: { x: 320, y: 0 } };
    const dim = { widthTiles: 10, heightTiles: 10 };
    const dims = Object.fromEntries(Object.keys(positions).map(id => [id, dim]));
    const covers = hostile.koWallCovers('a', positions, dims, { open: { outdoor: { openSides: ['north'] } } });
    assert.deepEqual(covers, [{ x: 0, y: 256, w: 320, h: 64 }]);
    const cells = [{ x: 100, y: 180 }, { x: 100, y: 244 }, { x: 100, y: 276 }];
    assert.deepEqual(hostile.koSeenCells(cells, covers), cells.slice(0, 2));
    assert.deepEqual(hostile.koSeenCells(cells.slice(2), covers), cells.slice(2));
});

test('npc-sprites.js asks for the re-drop when it lays down a KO\'d NPC with koDropPending', () => {
    const src = read('systems/npc-sprites.js');
    assert.match(src, /npc\.koDropPending\.length > 0[\s\S]{0,120}redropPending\?\.\(npc\.id\)/);
});

test('review R4 n1: a definite refusal (4xx) is not retried; the drop asks for refusals to be reported', async () => {
    waits.length = 0;
    const calls = setup('gary', [{ id: 'gary_keycard', type: 'keycard', name: 'Keycard' }],
        { koSync: [hostile.SYNC_REFUSED], add: [hostile.SYNC_REFUSED] });
    let addOpts = null;
    const add = window.RoomStateSync.addItemToRoom;
    window.RoomStateSync.addItemToRoom = async (room, item, opts) => { addOpts = opts; return add(room, item, opts); };
    await quiet(async () => { sys.setNPCHostile('gary', true); sys.damageNPC('gary', 10_000); await settle(); });
    assert.equal(calls.filter(c => c[0] === 'ko').length, 1);
    assert.equal(calls.filter(c => c[0] === 'add').length, 1);
    assert.deepEqual(waits, []);
    assert.equal(addOpts.reportRefusal, true);
    assert.equal(hostile.SYNC_REFUSED, 'refused');
});

test('review R4 n1: room-state-sync answers SYNC_REFUSED for a 4xx only when asked, and false otherwise', async () => {
    const sync = await import(dataUrl(read('systems/room-state-sync.js')));
    assert.equal(sync.SYNC_REFUSED, hostile.SYNC_REFUSED);
    const saved = { config: window.breakEscapeConfig, doc: globalThis.document, fetch: globalThis.fetch };
    window.breakEscapeConfig = { gameId: 7 };
    globalThis.document = { querySelector: () => null };
    let status = 422;
    globalThis.fetch = async () => ({ status, json: async () => ({ success: false, message: 'no' }) });
    try {
        await quiet(async () => {
            assert.equal(await sync.addItemToRoom('office', { type: 'key' }, { reportRefusal: true }), 'refused');
            assert.equal(await sync.addItemToRoom('office', { type: 'key' }, {}), false);
            assert.equal(await sync.updateNpcState('office', 'gary', { isKO: true }, { reportRefusal: true }), 'refused');
            status = 429;
            assert.equal(await sync.addItemToRoom('office', { type: 'key' }, { reportRefusal: true }), false);
            status = 500;
            assert.equal(await sync.updateNpcState('office', 'gary', { isKO: true }, { reportRefusal: true }), false);
        });
    } finally {
        window.breakEscapeConfig = saved.config;
        globalThis.document = saved.doc;
        globalThis.fetch = saved.fetch;
    }
});

test('a dropped item is drawn with its own sprite, then its type, and key only as a last resort', () => {
    const loaded = new Set(['usb_stick_red', 'usb', 'keycard', 'key']);
    const exists = (k) => loaded.has(k);
    assert.equal(hostile.dropTextureFor({ type: 'usb', sprite: 'usb_stick_red' }, exists), 'usb_stick_red');
    assert.equal(hostile.dropTextureFor({ type: 'usb', sprite: 'not_loaded' }, exists), 'usb');
    assert.equal(hostile.dropTextureFor({ type: 'keycard' }, exists), 'keycard');
    assert.equal(hostile.dropTextureFor({ type: 'mystery' }, exists), 'key');
    assert.equal(hostile.dropTextureFor({}, exists), 'key');
});

test('the KO drop creates the sprite from the held item\'s own sprite', async () => {
    setup('tess', [{ id: 'tess_usb', type: 'usb', sprite: 'usb_stick_red', name: 'USB stick' }]);
    const made = [];
    const add = window.game.add.sprite;
    window.game.add.sprite = (x, y, tex) => { made.push(tex); return add(x, y, tex); };
    await quiet(async () => { sys.setNPCHostile('tess', true); sys.damageNPC('tess', 10_000); await settle(); });
    assert.deepEqual(made, ['usb_stick_red']);
});

// Server trust S8, review R1 m1: a gated entry (giveRequires, no koDrop) stays with the NPC on a KO,
// because the server refuses its room add until the gate is met; koDrop: true drops it as normal.
test('a KO leaves a gated entry with its NPC and drops the ungated and koDrop ones', async () => {
    const calls = setup('gina', [
        { id: 'gated_card', type: 'keycard', name: 'Gated card', giveRequires: { unlocked: 'vault' } },
        { id: 'forced_card', type: 'keycard', name: 'Forced card', giveRequires: { unlocked: 'vault' }, koDrop: true },
        { id: 'plain_pick', type: 'lockpick', name: 'Lockpick' }
    ]);
    await quiet(async () => { sys.setNPCHostile('gina', true); sys.damageNPC('gina', 10_000); await settle(); });
    const added = calls.filter(c => c[0] === 'add').map(c => c[1]).sort();
    assert.deepEqual(added, ['forced_card', 'plain_pick']);
    assert.deepEqual(npcs.get('gina').itemsHeld.map(i => i.id), ['gated_card'], 'the gated entry is still held');
});

// Server trust S8, review R2 m3: the KO sync answer names a gated entry whose gate is already met
// (koReleased, stored as koDropPending by room-state-sync.js), and it drops without a room reload.
test('a gated entry the KO sync answer releases drops after the KO, and an unmet one stays', async () => {
    const calls = setup('hal', [
        { id: 'met_card', type: 'keycard', name: 'Met card', giveRequires: true },
        { id: 'unmet_card', type: 'keycard', name: 'Unmet card', giveRequires: true },
        { id: 'plain_pick', type: 'lockpick', name: 'Lockpick' }
    ], { koReleased: ['met_card'] });
    await quiet(async () => { sys.setNPCHostile('hal', true); sys.damageNPC('hal', 10_000); await settle(); });
    const added = calls.filter(c => c[0] === 'add').map(c => c[1]).sort();
    assert.deepEqual(added, ['met_card', 'plain_pick']);
    assert.deepEqual(npcs.get('hal').itemsHeld.map(i => i.id), ['unmet_card']);
    assert.ok(calls.findIndex(c => c[0] === 'ko') < calls.findIndex(c => c[1] === 'met_card'), 'after the KO sync');
});

test('room-state-sync keeps the ids a KO answer releases as koDropPending on the NPC', async () => {
    const sync = await import(dataUrl(read('systems/room-state-sync.js')));
    const saved = { config: window.breakEscapeConfig, doc: globalThis.document, fetch: globalThis.fetch };
    window.breakEscapeConfig = { gameId: 7 };
    globalThis.document = { querySelector: () => null };
    const npc = { id: 'ivy' };
    window.npcManager = { getNPC: () => npc };
    globalThis.fetch = async () => ({ status: 200, json: async () => ({ success: true, koReleased: ['ivy_card', 7] }) });
    try {
        await quiet(async () => { assert.equal(await sync.updateNpcState('office', 'ivy', { isKO: true }), true); });
        assert.deepEqual(npc.koDropPending, ['ivy_card']);
    } finally {
        window.breakEscapeConfig = saved.config;
        globalThis.document = saved.doc;
        globalThis.fetch = saved.fetch;
    }
});
