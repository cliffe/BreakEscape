// A desk computer near a room's back wall, tapped from mid-room. Before the door in that wall
// was opened the computer opened; after it was opened (the next room loaded behind the wall),
// the same tap walked the player through the doorway to behind the back wall and the computer
// never opened (a playtester at 844x390, 3 times out of 3).
//
// objectStandPoint's ring search found no cell 4 px inside reach: the first free row in front of
// the desk is 29 px from the computer. Its fallback then kept the nearest by reach alone, and the
// nearest was a cell in the strip behind the back wall, which belongs to the next room, where the
// use is refused. A usable cell now beats an unusable one; reach decides between equals.
//
// Real interactions.js (isObjectInInteractionRange), interaction-reach.js, interaction-walls.js,
// tap-pick.js and the NPCPathfindingManager nearest-cell snap; a synthetic layout.
// BE_JS_ROOT (optional) points the imports at another copy of public/break_escape/js.
//
// Run with: node test/js/tap-stand-own-room.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = process.env.BE_JS_ROOT || join(here, '../../public/break_escape/js');
const mod = (p) => import(pathToFileURL(join(js, p)).href);
const { objectStandPoint, objectWalkOpts, createPendingTapUse } = await mod('systems/tap-pick.js');
const { reachX, reachY } = await mod('systems/interaction-reach.js');
const { sameRoomFrom, wallClearFrom, playerFeet } = await mod('systems/interaction-walls.js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const dir = mkdtempSync(join(tmpdir(), 'standownroom-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const stubs = {
    '../utils/constants.js': 'export const INTERACTION_RANGE=32, INTERACTION_RANGE_SQ=1024, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
    '../core/rooms.js': 'export const rooms = (globalThis.__testRooms = {});',
    '../core/player.js': 'export function facePlayerToward(){}',
    './unlock-system.js': 'export function handleUnlock(){}',
    './doors.js': 'export function handleDoorInteraction(){}',
    './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
    './inventory.js': 'export function addToInventory(){return true;} export function createItemIdentifier(){return "";}',
    './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
    './apply-actions.js': 'export function applyActions(){}',
    '../utils/conditional-text.js': 'export function resolveObjectField(obj,key){ return obj ? obj[key] : undefined; }',
    '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
    './npc-reach.js': 'export function npcReachDistSq(p, s, d){return d;}',
    './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
    './combat-input.js': 'export function showPastTalkingToast(){}',
    './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
    './talk-closed.js': 'export function refuseTalkIfClosed(){return false;} export function talkClosedByScene(){return false;}',
    './interaction-walls.js': readFileSync(join(js, 'systems/interaction-walls.js'), 'utf8'),
    '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
    './requires-item-hint.js': 'export function requiresItemHint(){ return ""; }',
    './pc-policy.js': readFileSync(join(js, 'systems/pc-policy.js'), 'utf8'),
    './interaction-reach.js': readFileSync(join(js, 'systems/interaction-reach.js'), 'utf8'),
    './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
    '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
    '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
    './inventory-menu.js': 'export function hasTriggerOnInteract(){return false;} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
};
let src = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, body] of Object.entries(stubs)) {
    const before = src;
    src = src.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
    if (src === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), src);
globalThis.window = globalThis.window || {};
const { isObjectInInteractionRange } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);
const { NPCPathfindingManager } = await mod('systems/npc-pathfinding.js');

// Layout (world px). The server room (north) at y 0, the office (south) at y 256; each 10x10 tiles.
// The office's two back-wall rows (y 256-320) overlap the foot of the server room, so feet in that
// strip stand in the server room (interaction-walls.js SAME-ROOM RULE). The wall's foot (y 312-328)
// is blocked except at the door (x 48-80) once it is open. A desk against the office's back wall
// blocks feet x 112-208 down to y 352. The computer sits on it: 32x24 at (144, 296), origin 0,0.
const TILE = 32, STEP = 8, COLS = 40, ROWS = 72;
const mapOf = () => ({ width: 10, height: 10, widthInPixels: 320, heightInPixels: 320, tileWidth: TILE, tileHeight: TILE });
const pc = { x: 144, y: 296, displayWidth: 32, displayHeight: 24, originX: 0, originY: 0, active: true, visible: true,
    interactable: true, name: 'desk_pc', objectId: 'desk_pc', roomId: 'office', scenarioData: { id: 'desk_pc', name: 'Desk PC', type: 'pc' } };
const rooms = {
    server: { position: { x: 0, y: 0 }, map: mapOf(), objects: {} },
    office: { position: { x: 0, y: 256 }, map: mapOf(), objects: { desk_pc: pc } }
};
window.rooms = rooms;
Object.assign(globalThis.__testRooms, rooms);

// The desk's south edge (feet blocked above it). DESK_FOOT 352 puts the first free row at feet y 356,
// 29 px from the computer: in reach (32) but not 4 px inside it.
const DESK_FOOT = Number(process.env.DESK_FOOT || 352);
function walkable(x, y, { serverLoaded, doorOpen }) {
    if (x < 40 || x > 280) return false;                        // side walls
    if (y >= 76 && y <= 308) return serverLoaded;               // server floor, the strip behind the office's back wall included
    if (y > 308 && y < 332) return doorOpen && serverLoaded && x >= 48 && x <= 80;   // the wall's foot; the doorway
    if (y >= 332 && y <= 560) return !(x >= 112 && x <= 208 && y < DESK_FOOT);       // office floor, less the desk
    return false;
}
function pathfinder(state) {
    const grid = Array.from({ length: ROWS }, (_, cy) => Array.from({ length: COLS },
        (_, cx) => (walkable(cx * STEP + STEP / 2, cy * STEP + STEP / 2, state) ? 0 : 1)));
    const pm = new NPCPathfindingManager({ time: { delayedCall() {} } });
    pm.worldGrid = grid;
    pm.worldGridBounds = { minX: 0, minY: 0, cols: COLS, rows: ROWS, step: STEP };
    return pm;
}

const FOOT = 31, HALF = 5;
const playerAtFeet = (fx, fy) => ({ x: fx, y: fy - FOOT, direction: 'up', body: { center: { x: fx, y: fy }, halfHeight: HALF } });
// game.js standPointDeps, with the real functions
const standDeps = (pm, player) => ({
    range: 32,
    reachX: (o, x) => reachX(o, x),
    reachY: (o, y) => reachY(o, y),
    findCell: (x, y, r) => pm.findNearestWalkableWorldCell(x, y, r),
    wallClear: (p, o) => wallClearFrom(p, o),
    sameRoom: (p, o) => sameRoomFrom({ x: p.x, y: p.y, half: playerFeet(player)?.half, isPlayer: true }, o)
});
const roomAt = (p) => (p.y + HALF >= 320 ? 'office' : 'server');

// The tap walk as game.js runs it: stand point, walk, arrive, pendingTapUse decides on arrival
function tapFrom(fx, fy, state) {
    const pm = pathfinder(state);
    window.player = playerAtFeet(fx, fy);
    const stand = objectStandPoint(pc, window.player, standDeps(pm, window.player));
    const used = [];
    const pending = createPendingTapUse({ inReach: (o) => isObjectInInteractionRange(o), isMoving: () => false, use: (o) => used.push(o.name) });
    pending.arm(pc, 0);
    window.player = playerAtFeet(stand.x, stand.y);
    pending.update(10);
    return { stand, used, room: roomAt(stand) };
}
const tapFromMidRoom = (state) => tapFrom(160, 480, state);

test('before the door is opened (next room not loaded) the tap walks in front of the desk and uses the computer', () => {
    const { stand, used, room } = tapFromMidRoom({ serverLoaded: false, doorOpen: false });
    assert.equal(room, 'office', `stand ${JSON.stringify(stand)}`);
    assert.deepEqual(used, ['desk_pc']);
});

test('after the door is opened the tap still stands in the office, not behind its back wall, and uses the computer', () => {
    const { stand, used, room } = tapFromMidRoom({ serverLoaded: true, doorOpen: true });
    assert.equal(room, 'office', `stand ${JSON.stringify(stand)} must be in the computer's room`);
    assert.ok(sameRoomFrom({ ...stand, half: HALF, isPlayer: true }, pc), 'the same-room rule agrees');
    assert.deepEqual(used, ['desk_pc'], 'used on arrival');
});

test('the walk to that stand ends tight, so it does not stop short of reach', () => {
    const pm = pathfinder({ serverLoaded: true, doorOpen: true });
    const player = playerAtFeet(160, 480);
    const stand = objectStandPoint(pc, player, standDeps(pm, player));
    const inReachWith = (p, margin) => isObjectInInteractionRange(pc, playerAtFeet(p.x, p.y), 32 - margin);
    assert.deepEqual(objectWalkOpts(stand, inReachWith, 8), { avoidNpcs: true, arrival: 2 });
    // Anywhere within that 2 px arrival is in reach
    for (const [dx, dy] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
        window.player = playerAtFeet(stand.x + dx, stand.y + dy);
        assert.equal(isObjectInInteractionRange(pc), true, `feet ${stand.x + dx},${stand.y + dy}`);
    }
});

test('a player already standing in front of the desk, in reach, uses the computer without a walk', () => {
    window.player = playerAtFeet(160, 356);
    assert.equal(isObjectInInteractionRange(pc), true);
});

test('with no usable cell at all the result is as before (nearest by reach)', () => {
    const pm = pathfinder({ serverLoaded: true, doorOpen: true });
    const player = playerAtFeet(160, 480);
    const never = { ...standDeps(pm, player), sameRoom: () => false };
    // Every cell refused: the pick is the nearest by reach, a strip cell behind the wall, the cell
    // main's code (c64ccc6eea) picks for these deps
    const a = objectStandPoint(pc, player, never);
    assert.deepEqual(a, { x: 148, y: 308 });
    assert.equal(roomAt(a), 'server');
});
