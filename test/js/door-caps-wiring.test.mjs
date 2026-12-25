// The doors.js side of systems/door-caps.js: every flat door sprite it makes is handed to DoorCaps.bind, after its
// flip and frame or animation are set; sloped doors are not. Real rooms.js placement and doors.js (heavy imports
// stubbed, as side-door-backing.test.mjs does); Phaser's scene is faked. Run with: node test/js/door-caps-wiring.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const mk = (own = {}) => new Proxy(function () {}, { get: (t, k) => k in own ? own[k] : k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.Phaser = mk({ Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } });
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const rooms = await import(join(js, 'core/rooms.js'));
await import(join(js, 'systems/door-styles.js')); // window.DoorStyles: styles, tints and the sloped rules

let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
stub('./unlock-system.js', 'export const handleUnlock = () => {}, notifyServerUnlock = async () => ({ success: true }), playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => Promise.resolve(p).then(() => ({ ready: true, room: get() }));');
const doors = await import(dataUrl(src));
console.log = () => {}; console.error = () => {}; console.warn = () => {};

// A map with a tile in every wall cell: the sloped rules read the tileset and the wall layers
// Room type wN is N tiles wide: 10 gives two door points, 11 a shared wall column (which a sloped door needs).
const mapJson = (w) => ({
    width: w, height: 10, tilewidth: 32, tileheight: 32, infinite: false,
    tilesets: [{ firstgid: 1, name: 'shell', columns: 4, tilewidth: 32, tileheight: 32, tilecount: 16 }],
    layers: ['room', 'walls', 'doors'].map(name => ({ type: 'tilelayer', name, width: w, height: 10, data: new Array(w * 10).fill(name === 'doors' ? 0 : 5) })),
});
const tilemaps = { get: (t) => ({ json: mapJson(Number(t.slice(1))) }) };

function fakeScene() {
    const sprite = (x, y, key) => ({
        x, y, key, active: true, visible: true, flipX: false, frame: { name: '__BASE' }, depth: 0, scene: {}, body: null,
        setFrame(f) { this.frame = { name: f }; return this; }, setFlipX(v) { this.flipX = v; return this; },
        setOrigin() { return this; }, setDepth(d) { this.depth = d; return this; }, setAlpha() { return this; },
        setVisible(v) { this.visible = v; return this; }, setTint() { return this; }, clearTint() { return this; },
        setActive(v) { this.active = v; return this; }, setScale() { return this; }, setPosition() { return this; },
        play(a) { this.played = a; return this; }, playReverse() { return this; }, setInteractive() { return this; },
        on() {}, once() {}, destroy() { this.active = false; this.scene = null; },
    });
    return {
        add: { sprite, image: sprite, rectangle: (x, y) => sprite(x, y, 'rect'), zone: (x, y) => sprite(x, y, 'zone'), graphics: () => mk() },
        physics: { add: { existing(s) { s.body = { enable: true, setSize() {}, setOffset() {}, setImmovable() {} }; }, collider() {} } },
        cache: { tilemap: tilemaps },
        textures: {
            createCanvas: () => ({ context: { drawImage() {}, clearRect() {}, fillRect() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }, refresh() {} }),
            get: () => ({ has: () => true, add() {}, getSourceImage: () => ({}) }), exists: () => true, remove() {},
        },
        anims: { exists: () => true },
        time: { delayedCall() {} },
    };
}

// Two rooms joined as `spec` says, their doors built with a recording DoorCaps.
function build(spec, doorStyle, width = 10) {
    const binds = [];
    window.DoorCaps = { bind: (s, opts) => { binds.push({ s, opts, flip: s.flipX, frame: s.frame.name, played: s.played }); return 'none'; } };
    const sc = { startRoom: 'a', rooms: {}, ...(doorStyle ? { doorStyle } : {}) };
    for (const [id, connections] of Object.entries(spec)) sc.rooms[id] = { type: `w${width}`, connections };
    window.gameScenario = sc;
    window.roomPositions = rooms.calculateRoomPositions({ cache: { tilemap: tilemaps } });
    window.rooms = {};
    window.discoveredRooms = new Set();
    doors.resetSlopedState?.();
    doors.initializeDoors(fakeScene(), window.rooms);
    window.game = { scene: { isActive: () => true } };
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit() {} };
    window.npcManager = { npcs: new Map() };
    window.npcBehaviorManager = { getBehavior: () => null };
    window.player = { x: 0, y: 0, body: null };
    window.pathfindingManager = { markDoorWalkable() {}, markSideDoorCorridor() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    window.removeWallTilesForDoorInRoom = () => {};
    doors.doorwayVisuals.clear();
    for (const id of Object.keys(sc.rooms)) {
        window.rooms[id] = { position: window.roomPositions[id], layers: {}, wallsLayers: [] };
        window.rooms[id].doorSprites = doors.createDoorSpritesForRoom(id, window.roomPositions[id], null);
        window.discoveredRooms.add(id);
    }
    return binds;
}

const EW = { a: { east: 'b' }, b: { west: 'a' } };
const NS = { a: { north: 'b' }, b: { south: 'a' } };
const opened = () => Object.values(window.rooms).flatMap(r => r.animatedDoors || []);

// Each sprite bound once, on the given axis, with the flip it ends with and after its frame or animation was set
function assertBound(binds, sprites, axis, label) {
    assert.equal(binds.length, sprites.length, `${label}: one bind per sprite`);
    for (const s of sprites) {
        const mine = binds.filter(b => b.s === s);
        assert.equal(mine.length, 1, `${label}: bound once`);
        assert.equal(mine[0].opts.axis, axis, `${label}: axis`);
        assert.equal(mine[0].flip, s.flipX, `${label}: flip set before bind`);
        assert.equal(mine[0].frame, s.frame.name, `${label}: frame set before bind`);
        assert.equal(mine[0].played, s.played, `${label}: play before bind`);
    }
}

for (const [name, spec, axis, perOpen, froms] of [['east/west', EW, 'side', 2, ['a', 'b']], ['north/south', NS, 'ns', 4, ['a', 'b']]]) {
    test(`flat ${name} doors: shut and opened sprites are all bound`, () => {
        for (const from of froms) {
            const binds = build(spec);
            const shut = Object.values(window.rooms).flatMap(r => r.doorSprites);
            assert.equal(shut.length, 2);
            assertBound(binds, shut, axis, `${from} shut`);
            binds.length = 0;
            assert.equal(doors.openDoorForNpc(window.rooms[from].doorSprites[0], 'npc1'), true);
            assert.equal(opened().length, perOpen, `${from}: sprites made on opening`);
            assertBound(binds, opened(), axis, `${from} open`);
        }
    });
}

test('a flat shared east/west doorway: both shut sprites and the one opening sprite are bound', () => {
    for (const from of ['a', 'b']) {
        const binds = build(EW, undefined, 11);
        assertBound(binds, Object.values(window.rooms).flatMap(r => r.doorSprites), 'side', `${from} shut`);
        binds.length = 0;
        assert.equal(doors.openDoorForNpc(window.rooms[from].doorSprites[0], 'npc1'), true);
        assert.equal(opened().length, 1);
        assertBound(binds, opened(), 'side', `${from} open`);
    }
});

test('the tint goes to bind', () => {
    const binds = build(NS, { style: 'default', tint: '#7a6a8a' });
    doors.openDoorForNpc(window.rooms.a.doorSprites[0], 'npc1');
    assert.equal(binds.length, 6);
    for (const b of binds) assert.equal(b.opts.tint, '#7a6a8a');
});

test('sloped doors are never bound, shut or open', () => {
    const binds = build(EW, 'sd2', 11);
    const shut = Object.values(window.rooms).flatMap(r => r.doorSprites);
    assert.ok(shut.length && shut.every(s => s.doorProperties.sloped === true), `the doors are sloped: ${[...doors.slopedDecisions.values()].map(d => d.reason)}`);
    assert.equal(doors.openDoorForNpc(window.rooms.a.doorSprites[0], 'npc1'), true);
    assert.ok(opened().length, 'a leaf was made');
    assert.equal(binds.length, 0);
});
