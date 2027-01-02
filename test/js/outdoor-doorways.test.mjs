// Outdoor doorways (outdoorLoadAhead): which doorways load the area beyond early, and which open by themselves.
// Run with: node test/js/outdoor-doorways.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as outdoorRoomsLib from '../../public/break_escape/js/systems/outdoor-rooms.js';
import { isLeaflessDoorway } from '../../public/break_escape/js/systems/door-styles.js';

const { doorwayPreviewTarget, DOORWAY_PREVIEW_CAP } = outdoorRoomsLib;
const out = (extra = {}) => ({ outdoor: { openSides: ['east'] }, ...extra });
const scenarioRooms = { a: out(), b: out(), hall: {}, step: out({ secondStep: { kind: 'code' } }) };
const prop = (to, extra = {}) => ({ roomId: 'a', connectedRoom: to, direction: 'south', locked: false, ...extra });

test('a plain doorway between two outdoor areas is a target', () => {
    assert.equal(doorwayPreviewTarget(scenarioRooms, 'a', prop('b'), false), 'b');
});

test('indoor, locked, gated, open and second-step doorways are not targets', () => {
    const no = (from, p, gate = false) => assert.equal(doorwayPreviewTarget(scenarioRooms, from, p, gate), null);
    no('a', prop('hall'));
    no('hall', prop('b'));
    no('a', prop('nowhere'));
    no('a', prop('b', { locked: true }));
    no('a', prop('b', { locked: undefined }));
    no('a', prop('b', { open: true }));
    no('a', prop('b', { gate: {} }));
    no('a', prop('b'), true);
    no('a', prop('step'));
    no('a', undefined);
});

test('leafless doorways are the eh_gap styles, on the axes they have', () => {
    assert.equal(isLeaflessDoorway('eh_gap', 'ns'), true);
    assert.equal(isLeaflessDoorway('eh_gap', 'side'), true);
    assert.equal(isLeaflessDoorway({ style: 'eh_gap_j' }, 'ns'), true);
    assert.equal(isLeaflessDoorway('eh_gap_deck', 'side'), true);
    assert.equal(isLeaflessDoorway('eh_gap_basin', 'side'), false);
    assert.equal(isLeaflessDoorway('default', 'ns'), false);
    assert.equal(isLeaflessDoorway('eh_ship', 'ns'), false);
    assert.equal(isLeaflessDoorway(null, 'ns'), false);
});

// previewOutdoorDoorways lives in core/rooms.js, which cannot be imported in node: take its source
const roomsSource = readFileSync(new URL('../../public/break_escape/js/core/rooms.js', import.meta.url), 'utf8');
const fnStart = roomsSource.indexOf('function previewOutdoorDoorways(');
const fnSource = roomsSource.slice(fnStart, roomsSource.indexOf('\n}\n', fnStart) + 2);

function stub({ setting = true, doors } = {}) {
    const rooms = { a: { buildComplete: true } };
    const calls = { loads: [], opened: [], woken: [] };
    const timers = [];
    const ids = doors.map(d => d.to);
    const sprites = doors.map(d => ({
        active: true,
        doorProperties: { roomId: 'a', connectedRoom: d.to, direction: 'south', locked: false, doorStyle: d.style || null }
    }));
    rooms.a.doorSprites = sprites;
    const window = {
        gameScenario: {
            startRoom: 'a',
            ...(setting ? { outdoorLoadAhead: true } : {}),
            rooms: Object.fromEntries(['a', ...ids].map(id => [id, out()]))
        },
        roomPreload: { enabled: () => true, doorwayBudgetOpen: () => true },
        roomDormancy: { isDormant: () => false, wake: (id) => calls.woken.push(id) },
        DoorStyles: { isLeaflessDoorway },
        openLeaflessDoorway: (s) => calls.opened.push(s.doorProperties.connectedRoom),
        loadRoom: (id, opts) => {
            calls.loads.push([id, opts]);
            rooms[id] = { buildComplete: true };
            return Promise.resolve();
        }
    };
    const fn = new Function('window', 'rooms', 'outdoorRoomsLib', 'setTimeout', `${fnSource}; return previewOutdoorDoorways;`)(
        window, rooms, outdoorRoomsLib, (f, ms) => timers.push({ f, ms }));
    return { run: () => fn('a'), calls, window, sprites, rooms, timers };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
const four = [{ to: 'b' }, { to: 'c', style: 'eh_gap' }, { to: 'd' }, { to: 'e', style: 'eh_gap' }];

test('at most the cap is previewed, and only the leafless doorway among them opens', async () => {
    const s = stub({ doors: four });
    s.run();
    await settle();
    assert.equal(DOORWAY_PREVIEW_CAP, 3);
    assert.deepEqual(s.calls.loads, ['b', 'c', 'd'].map(id => [id, { preview: true }]));
    assert.deepEqual(s.calls.woken, ['c']);
    assert.deepEqual(s.calls.opened, ['c']);
});

test('without the setting nothing is loaded or opened', async () => {
    const s = stub({ setting: false, doors: four });
    s.run();
    await settle();
    assert.deepEqual(s.calls, { loads: [], opened: [], woken: [] });
});

test('no gap opens once the player has left, has tapped it, or the build failed', async () => {
    const gap = [{ to: 'c', style: 'eh_gap' }];
    const left = stub({ doors: gap });
    left.run();
    left.window.currentPlayerRoom = 'elsewhere';
    const tapped = stub({ doors: gap });
    tapped.sprites[0].playerTappedAt = Date.now();
    tapped.run();
    const failed = stub({ doors: gap });
    failed.window.loadRoom = () => { failed.rooms.c = { buildFailed: true }; return Promise.resolve(); };
    failed.run();
    const refused = stub({ doors: gap });
    refused.window.loadRoom = () => Promise.resolve();   // a quiet 403 or a failed fetch: no room
    refused.run();
    await settle();
    for (const s of [left, tapped, failed, refused]) {
        assert.deepEqual(s.calls.opened, []);
        assert.deepEqual(s.calls.woken, []);
    }
});

test('the cap counts loads started: an area already built still opens', async () => {
    const s = stub({ doors: [...four, { to: 'f', style: 'eh_gap' }] });
    s.rooms.f = { buildComplete: true };
    s.run();
    await settle();
    assert.deepEqual(s.calls.loads.map(l => l[0]), ['b', 'c', 'd']);
    assert.deepEqual(s.calls.opened.sort(), ['c', 'f']);
});

const gapTo = (extra = {}) => stub({ doors: [{ to: 'c', style: 'eh_gap', ...extra }] });
const ran = async (s) => { s.run(); await settle(); return s.calls; };

test('nothing is loaded from a dormant room, a room he is not in, through a gate, or on a shut budget', async () => {
    const dormant = gapTo();
    dormant.window.roomDormancy.isDormant = (id) => id === 'a';
    const elsewhere = gapTo();
    elsewhere.window.currentPlayerRoom = 'c';
    const gated = gapTo();
    gated.window.doorGates = { isGate: () => true };
    const full = gapTo();
    full.window.roomPreload.doorwayBudgetOpen = () => false;
    for (const s of [dormant, elsewhere, gated, full]) assert.deepEqual(await ran(s), { loads: [], opened: [], woken: [] });
});

test('a built area opens with no load; an opening door and a basin gap on a side stay as they are', async () => {
    const built = gapTo();
    built.rooms.c = { buildComplete: true };
    assert.deepEqual(await ran(built), { loads: [], opened: ['c'], woken: ['c'] });
    const opening = gapTo();
    opening.sprites[0].doorProperties.opening = true;
    assert.deepEqual((await ran(opening)).opened, []);
    const basin = gapTo({ style: 'eh_gap_basin' });
    basin.sprites[0].doorProperties.direction = 'east';
    const calls = await ran(basin);
    assert.equal(calls.loads.length, 1);
    assert.deepEqual(calls.opened, []);
});

test('a gap with a sighted guard or a fighter beyond is loaded but waits for the tap', async () => {
    for (const npc of [{ los: { enabled: true } }, { los: { enabled: false } }, { behavior: { hostile: true } }, { id: 'angry' }]) {
        const s = gapTo();
        s.window.npcManager = { npcs: new Map([['g', { roomId: 'c', ...npc }]]) };
        s.window.npcHostileSystem = { isNPCHostile: (id) => id === 'angry' };
        const calls = await ran(s);
        assert.equal(calls.loads.length, 1);
        assert.deepEqual(calls.opened, []);
        assert.deepEqual(calls.woken, []);
    }
    const calm = gapTo();
    calm.window.npcManager = { npcs: new Map([['g', { roomId: 'c' }], ['h', { roomId: 'a', los: { enabled: true } }]]) };
    assert.deepEqual((await ran(calm)).opened, ['c']);
});

test('after a tap that failed, the gap is looked at again and opens', async () => {
    const s = gapTo();
    s.sprites[0].playerTappedAt = Date.now() - 1000;
    assert.deepEqual((await ran(s)).opened, []);
    assert.equal(s.timers.length, 1);
    assert.ok(s.timers[0].ms > 3000 && s.timers[0].ms <= 4050, String(s.timers[0].ms));
    s.sprites[0].playerTappedAt -= 5000;   // the time has passed
    s.timers[0].f();
    assert.deepEqual(s.calls.opened, ['c']);
});

// The real doors.js open path, with only Phaser's scene faked (as in door-under-player.test.mjs)
const js = new URL('../../public/break_escape/js/', import.meta.url);
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const mk = (own = {}) => new Proxy(function () {}, { get: (t, k) => k in own ? own[k] : k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });

test('openLeaflessDoorway sends outdoor_join_opened, never door_opened, and walks nobody', async () => {
    await import('./helpers/phaser-alive-fs.mjs');
    globalThis.window = globalThis;
    globalThis.Phaser = mk();
    globalThis.document = { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
    const quiet = { log: console.log, warn: console.warn, error: console.error };
    console.log = console.warn = console.error = () => {};
    let src = readFileSync(new URL('systems/doors.js', js), 'utf8');
    const swap = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
    swap('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
    swap('./unlock-system.js', 'export const handleUnlock = () => {}, notifyServerUnlock = async () => ({}), playerHoldsRfidCredentialFor = () => false;');
    swap('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
    swap('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
    swap('./room-ready.js', 'export const waitForRoomReady = (get) => Promise.resolve({ ready: true, room: get() });');
    const doors = await import(dataUrl(src));
    const emitted = [];
    let walked = 0;
    window.rooms = { a: { doorSprites: [] }, b: { doorSprites: [] } };
    doors.initializeDoors(mk(), window.rooms);
    window.gameScenario = { rooms: { a: {}, b: {} } };
    window.roomPositions = {};   // no art for the far leaf: the open path is what is tested
    window.game = { scene: { isActive: () => true } };
    window.eventDispatcher = { emit: (name, data) => emitted.push([name, data]) };
    window.doorWalkOpened = () => { walked += 1; };
    const sprite = {
        x: 0, y: 0, active: true, body: { enable: true },
        doorProperties: { roomId: 'a', connectedRoom: 'b', direction: 'south', locked: false, doorStyle: 'eh_gap', worldX: 0, worldY: 0 },
        setActive(v) { this.active = v; return this; }, destroy() { this.destroyed = true; }
    };
    doors.openLeaflessDoorway(sprite);
    Object.assign(console, quiet);
    assert.deepEqual(emitted, [['outdoor_join_opened', { roomId: 'a', connectedRoom: 'b', direction: 'south', doorway: true }]]);
    assert.equal(walked, 0);
    assert.equal(sprite.body.enable, false);
    assert.equal(sprite.destroyed, true);
});
