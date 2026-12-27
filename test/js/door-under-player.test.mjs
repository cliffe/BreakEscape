// An N/S door style whose sheets are opaque (a doorway with no door) sets `ns.underPlayer` to draw under figures.
// The real doors.js builds and opens the doors; only Phaser's scene is faked (the shared-doorway.test.mjs harness).
// Run with: node test/js/door-gap-depth.test.mjs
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
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
await import(dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8')));
const pathDoorways = await import(dataUrl(readFileSync(join(js, 'systems/path-doorways.js'), 'utf8')));

let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
stub('./unlock-system.js', 'export const handleUnlock = (...a) => { (globalThis.__unlockCalls ||= []).push(a); }, notifyServerUnlock = async () => ({ success: true }), playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => Promise.resolve(p).then(() => ({ ready: true, room: get() }));');
const doors = await import(dataUrl(src));
const reach = await import(join(js, 'systems/interaction-reach.js'));

const pfSrc = readFileSync(join(js, 'systems/npc-pathfinding.js'), 'utf8')
    .replace("'../utils/constants.js'", `'${dataUrl('export const TILE_SIZE = 32, PATHFINDING_STEP = 8;')}'`)
    .replace("'./path-doorways.js'", `'${dataUrl(readFileSync(join(js, 'systems/path-doorways.js'), 'utf8'))}'`)
    .replace("'./path-avoid.js'", `'${dataUrl(readFileSync(join(js, 'systems/path-avoid.js'), 'utf8'))}'`);
const { NPCPathfindingManager } = await import(dataUrl(pfSrc));
const realLog = console.log;
console.log = () => {}; console.error = () => {}; console.warn = () => {};

// ---- layout through the real rooms.js ----
const tilemaps = { get: (t) => ({ json: { width: Number(/^w(\d+)/.exec(t)[1]), height: 10 } }) };
function layout(spec) {
    const sc = { startRoom: Object.keys(spec)[0], rooms: {} };
    for (const [id, [w, connections]] of Object.entries(spec)) sc.rooms[id] = { type: `w${w}`, connections };
    window.gameScenario = sc;
    const positions = rooms.calculateRoomPositions({ cache: { tilemap: tilemaps } });
    return { sc, positions, dims: window.roomDimensions };
}
const doorsOf = (L, id) => doors.calculateDoorPositionsForRoom(id, L.positions[id], L.dims[id],
    L.sc.rooms[id].connections || {}, L.positions, L.dims, L.sc);
const doorTo = (L, id, to) => doorsOf(L, id).find(d => d.connectedRoom === to);

// ---- a fake Phaser scene: enough for createDoorSpritesForRoom and the open path ----
function fakeScene() {
    const made = [];
    const sprite = (x, y, key) => {
        const s = {
            x, y, key, active: true, visible: true, alpha: 1, flipX: false, frame: 0, depth: 0, scene: {}, body: null,
            setFrame(f) { this.frame = f; return this; }, setFlipX(v) { this.flipX = v; return this; },
            setOrigin() { return this; }, setDepth(d) { this.depth = d; return this; },
            setAlpha(a) { this.alpha = a; return this; }, setVisible(v) { this.visible = v; return this; },
            setTint() { return this; }, setActive(v) { this.active = v; return this; },
            play(a) { this.played = a; return this; }, playReverse() { return this; }, once() {},
            destroy() { this.active = false; this.scene = null; this.destroyed = true; }
        };
        made.push(s);
        return s;
    };
    return {
        made,
        add: { sprite, zone: (x, y) => ({ x, y, setInteractive() { return this; }, destroy() {} }), graphics: () => mk() },
        physics: {
            add: {
                existing(s) { s.body = { enable: true, setSize() {}, setOffset() {}, setImmovable() {} }; },
                collider() {}
            }
        },
        cache: { tilemap: tilemaps }
    };
}

/** Build both rooms' door sprites the way createRoom does, in `order`, and publish them as window.rooms. */
function buildWorld(spec, order, { gate = null, loaded = null } = {}) {
    const L = layout(spec);
    const scene = fakeScene();
    window.rooms = {};
    window.discoveredRooms = new Set();
    doors.initializeDoors(scene, window.rooms);
    window.game = { scene: { isActive: () => true } };
    window.doorGates = gate ? new DoorGates() : undefined;
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit() {} };
    window.npcManager = { npcs: new Map() };
    window.npcBehaviorManager = { getBehavior: () => null };
    window.player = { x: 0, y: 0, body: null };
    doors.doorwayVisuals.clear();
    for (const id of order) {
        const full = gate && gate.room === id ? { doors: [{ connectedRoom: gate.to, direction: gate.direction, gate: gate.cfg }] } : null;
        window.rooms[id] = { position: L.positions[id], map: { widthInPixels: L.dims[id].widthPx, heightInPixels: L.dims[id].heightPx } };
        window.rooms[id].doorSprites = doors.createDoorSpritesForRoom(id, L.positions[id], full);
        window.discoveredRooms.add(id);
    }
    return { L, scene };
}
const sideSprites = (id) => window.rooms[id].doorSprites.filter(s => s.doorProperties.isSideDoor);
const drawn = () => Object.values(window.rooms).flatMap(r => r.doorSprites).filter(s => s.visible && s.alpha > 0);

await import(join(js, 'systems/door-styles.js'));
const { DOOR_STYLES } = window.DoorStyles;
// A synthetic opaque doorway: the default sheets with the flag on. No shipped style needs to exist for this test.
DOOR_STYLES.test_opaque = { ns: { ...DOOR_STYLES.default.ns, underPlayer: true } };

test('no door style is flagged by default', () => {
    const flagged = Object.entries(DOOR_STYLES).filter(([id, e]) => id !== 'test_opaque' && (e.ns?.underPlayer || e.side?.underPlayer));
    assert.deepEqual(flagged.map(([id]) => id), []);
});

/** Build a south room `s` and the room `n` north of it, open from `opener`, and return every door sprite made. */
async function openPair(style, opener) {
    const { L, scene } = buildWorld({ s: [10, { north: 'n' }], n: [10, { south: 's' }] }, []);
    window.gameScenario.doorStyle = style;
    window.roomPositions = L.positions;
    window.pathfindingManager = undefined;
    for (const id of ['s', 'n']) {
        window.rooms[id] = { position: L.positions[id], map: {} };
        window.rooms[id].doorSprites = doors.createDoorSpritesForRoom(id, L.positions[id], null);
    }
    const door = window.rooms[opener].doorSprites[0];
    const closed = scene.made.map(x => x.depth);
    const y = door.y;
    doors.openDoorForNpc(door, 'npc');
    await new Promise(r => setImmediate(r));
    return { closed, open: scene.made.slice(closed.length), y };
}

for (const opener of ['s', 'n']) {
    test(`underPlayer styles: shut, opening, top and far-side sprites all sit under a figure (opened from ${opener})`, async () => {
        for (const style of ['test_opaque']) {
            const { closed, open, y } = await openPair(style, opener);
            const doorTop = y - 32;
            assert.equal(open.length, 4, `${style}: leaf, top, and the two static sprites`);
            for (const d of [...closed, ...open.map(x => x.depth)]) {
                assert.equal(d, doorTop - 8, style);
                assert.ok(d < doorTop + 0.5, 'under a figure whose feet are at the doorway top');
            }
        }
    });

    test(`other styles keep the arch over figures (opened from ${opener})`, async () => {
        for (const style of ['default', 'eh_lodge', 'eh_ship']) {
            const { closed, open, y } = await openPair(style, opener);
            const bottom = y + 32;
            assert.deepEqual(closed, [bottom + 0.45, bottom + 0.45], style);
            assert.deepEqual(open.map(x => x.depth), [bottom + 0.45, bottom + 0.55, bottom + 0.45, bottom + 0.55], style);
        }
    });
}
