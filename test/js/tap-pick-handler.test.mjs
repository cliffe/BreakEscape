// The scene's real pointerdown handler from core/game.js, run over plain sprites (code review R1 m6).
// game.js cannot be imported in node (Phaser, the whole engine), so this test cuts the handler and
// the helpers it calls (findObjectsAtPosition, gatherInteractablesNearClick, findNPCAtPosition,
// walkToObjectThenUse, farObjectCandidate, the pending use...) out of the source text and runs
// that text as it is, with the real tap-pick.js and interaction-reach.js and stubs only for the
// engine edges (reach, rooms, movement, the menu). A change to the handler is a change here.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as tapPick from '../../public/break_escape/js/systems/tap-pick.js';
import * as npcReach from '../../public/break_escape/js/systems/npc-reach.js';
import { isGone } from '../../public/break_escape/js/utils/phaser-alive.js';
import { swallowWorldPressAfterClose } from '../../public/break_escape/js/core/world-click-guard.js';
import * as reachMod from '../../public/break_escape/js/systems/interaction-reach.js';
import * as punchReach from '../../public/break_escape/js/systems/punch-reach.js';
import { openDoorwayWalkThrough, personAgainst } from '../../public/break_escape/js/systems/path-doorways.js';
import { shutDoorForTap, openWays, openlyReachable, targetInLineWithDoor } from '../../public/break_escape/js/systems/door-tap-through.js';
import { createDoorWalkIn, sameDoorway } from '../../public/break_escape/js/systems/door-walk-in.js';
import { backWallFoot } from '../../public/break_escape/js/systems/back-wall-tap.js';
import { isRepeatInteraction, REPEAT_WINDOW_MS } from '../../public/break_escape/js/systems/interaction-repeat.js';
import { worldObservations } from '../../public/break_escape/js/utils/pc-observations.js';
import { createSeatTap, postSeatKey } from '../../public/break_escape/js/systems/seat-station.js';
// The menu icons live in ui/interaction-menu.js (shared with the action menu); it sets
// window globals as it loads, so a bare window must exist first
globalThis.window ??= {};
const menuIcons = await import('../../public/break_escape/js/ui/interaction-menu.js');

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const src = readFileSync(join(js, 'core/game.js'), 'utf8');

// ── cutting code out of game.js ──
// The index just past the brace that closes the block opening at `open` (skips strings,
// template literals, comments and regex literals)
function blockEnd(text, open) {
    let depth = 0;
    const tmpl = [];                       // brace depth at which each open template's ${ began
    for (let i = open; i < text.length; i++) {
        const c = text[i], n = text[i + 1];
        if (c === '/' && n === '/') { i = text.indexOf('\n', i); continue; }
        if (c === '/' && n === '*') { i = text.indexOf('*/', i) + 1; continue; }
        if (c === '"' || c === "'") {
            for (i++; text[i] !== c; i++) if (text[i] === '\\') i++;
            continue;
        }
        if (c === '`' || (c === '}' && tmpl.length && tmpl[tmpl.length - 1] === depth)) {
            if (c === '}') tmpl.pop();
            for (i++; i < text.length; i++) {
                if (text[i] === '\\') { i++; continue; }
                if (text[i] === '`') break;
                if (text[i] === '$' && text[i + 1] === '{') { tmpl.push(depth); i++; break; }
            }
            continue;
        }
        if (c === '/') {
            let j = i - 1;
            while (j >= 0 && /\s/.test(text[j])) j--;
            if ('(,=:[!&|?{};'.includes(text[j])) {
                for (i++; text[i] !== '/'; i++) {
                    if (text[i] === '\\') i++;
                    else if (text[i] === '[') { while (text[++i] !== ']') if (text[i] === '\\') i++; }
                }
                continue;
            }
        }
        if (c === '{') depth++;
        if (c === '}') { depth--; if (depth === 0) return i + 1; }
    }
    throw new Error('unbalanced block');
}
function fnSource(name) {
    const at = src.indexOf(`\nfunction ${name}(`);
    assert.ok(at >= 0, `game.js has function ${name}`);
    return src.slice(at + 1, blockEnd(src, src.indexOf('{', src.indexOf(')', at))));
}
function stmtSource(start) {
    const at = src.indexOf(start);
    assert.ok(at >= 0, `game.js has ${start}`);
    const end = blockEnd(src, src.indexOf('{', at));
    return src.slice(at, src.indexOf(';', end) + 1);
}
const HANDLER_START = "this.input.on('pointerdown', (pointer) => {";
function handlerSource() {
    const at = src.indexOf(HANDLER_START);
    assert.ok(at >= 0, 'game.js has the scene pointerdown handler');
    const arrow = at + "this.input.on('pointerdown', ".length;
    return src.slice(arrow, blockEnd(src, src.indexOf('{', arrow)));
}

const HELPERS = ['findObjectsAtPosition',
    'gatherInteractablesNearClick', 'useObjectInReach', 'tapAlphaAt', 'walkOptsTo', 'sayPersonInWay', 'walkToObjectThenUse', 'seatWalkStand', 'seatNeedsWalkRound',
    'findNPCsAtPosition', 'findNPCAtPosition', 'findDoorAtPosition', 'allNpcSprites', 'npcBesidePlayer',
    'standPointDeps', 'isSeatOrSwivel', 'npcIsSeated', 'coveringNpcStillInReach', 'useFarTapArrival', 'openCoverArrivalMenu', 'arrivalPointer', 'hitStackKey', 'playerAtFeet', 'inReachFrom', 'inReachNow', 'tappedInRange',
    'feetWithin', 'standsInsideNpc', 'stillThere', 'roomHasActiveHostile', 'walkToDoor', 'showTapMenu', 'tapWalkBlocked',
    'tapWalkStoppedShort', 'spriteWorldBounds', 'rectsOverlap', 'npcCoverRect', 'npcCoversFarTap', 'nearestObjectStandClearOfNpcs', 'refuseCoveredRetry', 'retryCoveredFarTap',
    'npcWalkBlocked', 'npcWalkStoppedShort', 'tapWalkBusy', 'menuEntryState', 'overlapRetryNext', 'clearOverlapWalk', 'actOnTappedNpc', 'walkTowardNpc', 'npcLineStand', 'npcStandAllSides', 'npcWalkingOut', 'npcRetryNext', 'playerFootD', 'npcReachCentre', 'overlapStoppedShort', 'overlapReachSpan', 'lineClearFromFeet', 'worldPathFromFeet', 'pathExistsFromFeet', 'pathWalkFromFeet', 'tappedScreenBox',
    'isBossNpc', 'bossCanBePunched', 'punchTurnsElsewhere', 'moveToPunchStand', 'punchLandsFromFeet', 'bossPunchLandsNow', 'bossPunchStand', 'walkToPunchReach',
    'downedUnderTap', 'tapYieldsToBody', 'bodyWalkStoppedShort', 'watchBodyWalks', 'useDoorThenOnward', 'repeatsFarTap', 'roomRectAnyState','tapThroughShutDoor', 'useTargetPastDoor', 'useBlockingTarget',
    'openWaysNow', 'pastOpenWay', 'openWayTapNow', 'doorFitsTarget',
    'seatRoomObjects', 'seatRoomStations', 'seatRoomSeats', 'ownerPost', 'otherNeedsPosts', 'useObjectInReachOrWalk'];
const STUBS = ['window', 'document', 'Phaser', 'player', 'playerIsMoving', 'pendingGateWalk', 'doorGates',
    'isObjectInInteractionRange', 'sameRoomFrom', 'playerFeet', 'wallClearFrom', 'findClearStandPoint',
    'movePlayerToPoint', 'facePlayerToward', 'startHoldWalk', 'showInteractionMenu', 'isInteractionMenuOpen',
    'closeInteractionMenu', 'resolveObjectField', 'worldObservations', 'TILE_SIZE', 'SPRITE_PADDING_BOTTOM_ATLAS',
    'SPRITE_PADDING_BOTTOM_LEGACY', 'DOOR_INTERACTION_RANGE', 'INTERACTION_RANGE', 'ARRIVAL_THRESHOLD', 'stopClickToMove',
    'menuIconsFor', 'punchOrigin', 'punchConeHalfAngle', 'COMBAT_CONFIG', 'attacksDisabled', 'roomIdOfTarget'];
// These fixtures model reach as a distance to the sprite's top-left corner; a sprite flagged topLeftReach keeps
// that measure through reachX/reachY so the overlap-walk logic is tested on its own geometry, not on the span
const legacyOr = (fn, pos) => (s, v) => (s && s.topLeftReach ? s[pos] : fn(s, v));
const IMPORTS = { backWallFoot, createSeatTap, postSeatKey, ...punchReach, sameDoorway, personAgainst,shutDoorForTap, openWays, openlyReachable, targetInLineWithDoor, REPEAT_WINDOW_MS,isGone, swallowWorldPressAfterClose, openDoorwayWalkThrough, ...tapPick, ...reachMod, reachX: legacyOr(reachMod.reachX, 'x'), reachY: legacyOr(reachMod.reachY, 'y'), openHandIcon: menuIcons.openHandIcon, jabHandIcon: menuIcons.jabHandIcon, talkIcon: menuIcons.talkIcon };
const IMPORT_NAMES = ['tapWorldPoint', 'drawnAbove', 'isGone', 'swallowWorldPressAfterClose', 'openDoorwayWalkThrough', 'tapPickList', 'npcTalkMute', 'farUnderTap', 'npcYieldsToObject', 'npcYieldTarget', 'opaqueAt', 'opaqueNear', 'objectStandPoint', 'objectWalkOpts',
    'createPendingTapUse', 'aimX', 'reachX', 'reachY', 'withoutChairsIfOthers', 'takeablesBeforeChairs', 'npcGivesWay', 'objectIdOf',
    'withoutLeavingNpcsIfObjects', 'openHandIcon', 'jabHandIcon', 'talkIcon', 'pixelHits', 'soleHit', 'objectOverNpcs', 'seatedNpcOverObject', 'overlapStandPoint', 'overlapRetryTarget',
    'seatsGiveWay', 'smallObjectSlopPoint', 'keepsTapNpc', 'ownSeatPick', 'farSeatUnderTap', 'occupantUnderTap', 'npcStandPoint', 'npcStandPointAllSides', 'sharedTwinYieldsToCurrentRoom',
    'standerYieldsToBody', 'punchLandsFrom', 'punchSearchRadius', 'isBossHostile', 'shutDoorForTap', 'openWays', 'personAgainst', 'sameDoorway',
    'openlyReachable', 'targetInLineWithDoor', 'REPEAT_WINDOW_MS', 'backWallFoot', 'createSeatTap', 'postSeatKey', 'freshCardPick'];
const body = [
    ...HELPERS.map(fnSource),
    src.match(/^const SEAT_ARRIVAL_PX = \d+;$/m)[0],
    src.match(/^const TAPPED = .*;$/m)[0],
    'let pendingCoverRepick = null;',
    'let coveredTapRetried = false;',
    'let coveredPathCache = null;',
    'let doorTapOnward = null;',
    'let lastTapScreen = null;',
    stmtSource('const pendingTapUse = createPendingTapUse({'),
    stmtSource('const seatTap = createSeatTap({'),
    src.match(/^const NPC_STAND_OFFSET = .*;$/m)[0],
    src.match(/^const NPC_RETRY_OFFSET = \d+;$/m)[0],
    'let npcRetry = { used: false, stepAt: 0, sawMove: false };',
    stmtSource('const pendingNpcTalk = createPendingTapUse({'),
    stmtSource('const pendingDoorUse = createPendingTapUse({'),
    src.match(/^const RETRY_GRACE_MS = \d+;$/m)[0],
    'let overlapRetry = { stand: null, used: false };',
    stmtSource('const pendingOverlapWalk = createPendingTapUse({'),
    stmtSource('const pendingHandoverWalk = createPendingTapUse({'),
    stmtSource('const pendingBodyLine = createPendingTapUse({'),
    'let punchReplan = { used: false, stepAt: 0, sawMove: false };',
    stmtSource('const pendingPunchReach = createPendingTapUse({'),
    `const handler = ${handlerSource()};`,
    src.match(/^ *window\.__clearPendingTapUse = .*$/m)[0],   // what the keys call (player.js)
    'return { handler, watchBodyWalks, pendingBodyLine, pendingPunchReach, pendingTapUse, pendingNpcTalk, pendingDoorUse, pendingOverlapWalk, pendingHandoverWalk, roomHasActiveHostile, inReachFrom, overlapStoppedShort, overlapReachSpan, onwardNow: () => doorTapOnward, useTargetPastDoor, useBlockingTarget, openCoverArrivalMenu };'
].join('\n\n');
// playerIsMoving is a live binding in game.js (imported from player.js); a destructured stub
// would freeze it at false, so the cut text reads it from deps each time
const LIVE = ['playerIsMoving'];
const liveBody = LIVE.reduce((t, n) => t.replace(new RegExp(`\\b${n}\\b`, 'g'), `deps.${n}`), body);
const factory = new Function('deps', `const { ${[...STUBS.filter(n => !LIVE.includes(n)), ...IMPORT_NAMES].join(', ')} } = deps;\n${liveBody}`);

// ── a world of plain sprites ──
const RANGE = 32;
// A sprite with Phaser-like bounds; `shape` (local frame pixels -> opaque) stands in for its texture
function sprite(id, x, y, w, h, extra = {}) {
    const ox = extra.originX ?? 0, oy = extra.originY ?? 0;
    return {
        id, x, y, width: w, height: h, originX: ox, originY: oy, active: true, visible: true,
        interactable: true, depth: extra.depth ?? 0, scenarioData: { id, name: id, ...(extra.data || {}) },
        texture: { key: id }, frame: { name: 0, realWidth: w, realHeight: h },
        getBounds() { const left = x - ox * w, top = y - oy * h; return { left, top, right: left + w, bottom: top + h }; },
        ...extra
    };
}
// An NPC: 80x80 frame, origin 0.5, figure a 20x40 box in the middle
function npc(id, x, y, extra = {}) {
    return sprite(id, x, y, 80, 80, { originX: 0.5, originY: 0.5, _isNPC: true, npcId: id,
        shape: (lx, ly) => lx >= 30 && lx < 50 && ly >= 22 && ly < 62, ...extra });
}

function world({ player, objects = [], npcs = [], doors = [], hostile = [], ko = [], roomOf = () => 'r1', confirmOpen = false, inUse = {}, findStand = () => null, camera = {}, wallClear = () => true }) {
    const log = [];
    const sprites = new Map([...objects, ...npcs].map(s => [s.id, s]));
    const state = { menuOpen: false, moving: false, serial: 0 };
    const ovr = { out: new Set() };   // ids forced out of reach from where the player stands
    const win = {
        player, currentPlayerRoom: roomOf(player),
        rooms: { r1: { objects: Object.fromEntries(objects.map(o => [o.id, o])), npcSprites: npcs, doorSprites: doors } },
        npcHostileSystem: { isNPCKO: (id) => ko.includes(id), isNPCHostile: (id) => hostile.includes(id) },
        handleDoorInteraction: (d) => log.push(`door:${d.id}`),
        npcManager: { getNPC: (id) => ({ displayName: id }) },
        handleObjectInteraction: (o) => log.push(`use:${o.id}`),
        tryInteractWithNPC: (s) => log.push(`talk:${s.id}`),
        showPastTalkingToast: (id) => log.push(`toast:${id}`),   // a far hostile: the toast without a walk (E7)
        seating: { isSeat: (o) => !!o.seat, queueSit: (o) => log.push(`sit:${o.id}`) },
        npcBehaviorManager: {
            getBehavior: (id) => {
                const n = npcs.find(s => s.npcId === id);
                return n?.seatChair ? { _seat: { chair: n.seatChair } } : null;
            }
        },
        pcInUseBy: (o) => inUse[o.id] || null,
        showPcInUse: (o) => log.push(`inuse:${o.id}`),
        gameAlert: (m) => log.push(`alert:${m}`),
        sayOutCold: (s) => log.push(`outcold:${s.npcId}`),
        MinigameFramework: { currentMinigame: null },
        pathfindingManager: null
    };
    const deps = {
        ...IMPORTS,
        window: win,
        document: { querySelector: (sel) => (confirmOpen && sel === '.game-confirm-overlay' ? {} : null) },
        Phaser: { Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } },
        player,
        get playerIsMoving() { return state.moving; },
        pendingGateWalk: { clear() {}, arm() {} },
        doorGates: { walkThroughTarget: () => null },
        isObjectInInteractionRange: (s, from = player, range = RANGE, { chosen = false } = {}) => !(from === player && ovr.out.has(s.id)) && (chosen || !s.freePlaceWins) && Math.hypot(IMPORTS.reachX(s, from.x) - from.x, IMPORTS.reachY(s, from.y) - from.y) <= range,   // the engine's measure: nearest part (wide or tall)
        menuIconsFor: (list) => list.map(c => (c.sprite ? { src: `icon:${c.sprite.id}` } : null)),
        stopClickToMove: () => { state.stopped = (state.stopped || 0) + 1; state.moving = false; state.serial++; },
        ARRIVAL_THRESHOLD: 8,
        sameRoomFrom: (from, t) => roomOf(from) === roomOf(t),
        roomIdOfTarget: (t) => roomOf(t),
        // A person is judged by her body's centre, as in interaction-walls.js
        playerFeet: (p) => ({ x: (p._isNPC && p.body?.center?.x) || p.x, y: (p._isNPC && p.body?.center?.y) || p.y, room: p.room }),
        wallClearFrom: wallClear,
        findClearStandPoint: (...a) => findStand(...a),
        movePlayerToPoint: (x, y, opts) => { log.push(`walk:${Math.round(x)},${Math.round(y)}`); state.moveOpts = opts; state.moving = true; },
        facePlayerToward: () => {},
        startHoldWalk: () => {},
        showInteractionMenu: (list, x, y, title, opts) => { state.lastMenu = list; state.menuOpts = opts; log.push(`menu:${list.map(c => (c.far ? `far ${c.label}` : c.label)).join('|')}`); state.menuOpen = true; },
        isInteractionMenuOpen: () => state.menuOpen,
        closeInteractionMenu: () => { state.menuOpen = false; },
        resolveObjectField: (data, f, fb) => data?.[f] ?? fb,
        worldObservations,
        TILE_SIZE: 32, SPRITE_PADDING_BOTTOM_ATLAS: 0, SPRITE_PADDING_BOTTOM_LEGACY: 0,
        DOOR_INTERACTION_RANGE: 64, INTERACTION_RANGE: RANGE,
        punchOrigin: (p) => ({ x: p.x, y: p.y }), punchConeHalfAngle: () => 40, attacksDisabled: () => !!win.attacksOff, COMBAT_CONFIG: { player: { punchRange: 32 } }
    };
    const scene = {
        cameras: { main: { scrollX: 0, scrollY: 0, ...camera } },
        textures: { getPixelAlpha: (x, y, key) => (sprites.get(key)?.shape ? (sprites.get(key).shape(x, y) ? 255 : 0) : 255) }
    };
    const { handler, watchBodyWalks, pendingBodyLine, pendingPunchReach, pendingTapUse, pendingNpcTalk, pendingDoorUse, pendingOverlapWalk, pendingHandoverWalk, roomHasActiveHostile, inReachFrom, overlapStoppedShort, overlapReachSpan, onwardNow, useTargetPastDoor, useBlockingTarget, openCoverArrivalMenu } = factory.call(scene, deps);
    const tap = (x, y, pointer = {}) => handler.call(scene, { x, y, rightButtonDown: () => false, event: {}, ...pointer });
    // cam: the scene camera, so a test can scroll it between taps (it follows the walking player)
    return { openCoverArrivalMenu, scene, watchBodyWalks, onwardNow, useTargetPastDoor, useBlockingTarget, ovr,tap, log, state, cam: scene.cameras.main, pendingBodyLine, pendingPunchReach, pendingTapUse, pendingNpcTalk, pendingDoorUse, pendingOverlapWalk, pendingHandoverWalk, roomHasActiveHostile, inReachFrom, overlapStoppedShort, overlapReachSpan, win, deps };
}
const walkedTo = (log) => log.some(l => l.startsWith('walk:'));

// ── join_proof M: a tap on a knocked-out member's body is a tap on her search spot ──
// The spot (body-search.js) sits on the torso, stepped aside off the drops; a tap on her legs or on a drop lying on
// her used to leave the spot out and open a menu of the drops alone.
function bodyScene() {
    const body = npc('ravi', 200, 100, { depth: 50 });                                         // figure: x 190-210, y 82-122
    const spot = sprite('search_ravi', 172, 70, 32, 32, { originX: 0.5, originY: 0.5, depth: 4900,
        data: { type: 'body_search', suspect: 'ravi' } });                                     // stepped aside up and left
    const charger = sprite('charger', 198, 110, 16, 16, { depth: 10 });                        // a drop on her legs
    const w = world({ player: { x: 185, y: 100 }, objects: [spot, charger], npcs: [body], ko: ['ravi'] });
    w.win.bodySearch = { bodyOf: (o) => (o === spot ? body : null) };
    return w;
}
test('handler body search: a tap on the body away from the spot and the drops searches her', () => {
    const w = bodyScene();
    w.tap(208, 95);                              // on her figure, 44 px from the spot's centre, only near the charger
    assert.deepEqual(w.log, ['use:search_ravi']);
});
test('handler body search: a tap on a drop lying on her body lists the search first, then the drop', () => {
    const w = bodyScene();
    w.tap(205, 118);                             // on her figure and on the charger's pixels
    assert.deepEqual(w.log, ['menu:search_ravi|charger']);
});
test('handler body search: a tap off her figure is unchanged (the drop alone)', () => {
    const w = bodyScene();
    w.tap(212, 124);                             // the charger, outside her figure
    assert.deepEqual(w.log, ['use:charger']);
});
// Someone standing over the body: her figure x 198-218, y 72-112, drawn above the lying one
function bodyUnderNpc(extra = {}, props = []) {
    const body = npc('ravi', 200, 100, { depth: 50 });
    const spot = sprite('search_ravi', 172, 70, 32, 32, { originX: 0.5, originY: 0.5, depth: 4900,
        data: { type: 'body_search', suspect: 'ravi' } });
    const menon = npc('menon', 208, 90, { depth: 90, ...extra });
    const w = world({ player: { x: 185, y: 100 }, objects: [spot, ...props], npcs: [body, menon], ko: ['ravi'] });
    w.win.bodySearch = { bodyOf: (o) => (o === spot ? body : null) };
    return w;
}
test('handler body search: a standing person over the body takes the tap on their figure: talk only', () => {
    const w = bodyUnderNpc();
    w.tap(208, 95);                              // on both figures, off the spot and its slop
    assert.deepEqual(w.log, ['talk:menon']);
});
test('handler body search: a tap on the clear part of the body, beside the standing person, searches', () => {
    const w = bodyUnderNpc();
    w.tap(194, 118);                             // the body's legs, outside the standing figure
    assert.deepEqual(w.log, ['use:search_ravi']);
});
test('handler body search: a leaving person over the body does not take the search away', () => {
    const prev = globalThis.window.workstationState;
    // Leaving: on the move from the desk whose empty box also holds the tap
    globalThis.window.workstationState = { leftBy: (obj, who) => obj === 'desk' && who === 'menon' };
    try {
        const desk = sprite('desk', 204, 90, 12, 12, { depth: 10, shape: () => false });
        const w = bodyUnderNpc({ body: { velocity: { x: 40, y: 0 } } }, [desk]);
        w.tap(208, 95);
        assert.ok(w.log.length === 1 && w.log[0].includes('search_ravi'), w.log.join());
    } finally { globalThis.window.workstationState = prev; }
});

// ── BT1: a tap on a body goes to the body, even with somebody standing beside it ──
// Ravi lies at (200,100), figure x 190-210, y 82-122. Menon stands beside him: the 80 px frame covers the tap on Ravi,
// the figure (20 px wide) does not.
const BESIDE = { left: 175, right: 225 };
const MOUSE = {}, TOUCH = { wasTouch: true };
function beside(side, { near, searched, objects = [], doors = [], hostile = [], menonY = 100, ko = ['ravi'] } = {}) {
    const mx = BESIDE[side];
    const body = npc('ravi', 200, 100, { depth: 50 });
    const spot = sprite('search_ravi', 200, 90, 32, 32, { originX: 0.5, originY: 0.5, depth: 4900,
        data: { type: 'body_search', suspect: 'ravi' } });
    const menon = npc('menon', mx, menonY, { depth: 90 });
    const player = near ? { x: 200, y: 110 } : { x: 420, y: 100 };
    const w = world({ player, objects: searched ? objects : [spot, ...objects], npcs: [body, menon], doors, hostile, ko });
    w.win.bodySearch = searched ? { bodyOf: () => null, spot: () => null }
        : { bodyOf: (o) => (o === spot ? body : null), spot: () => spot };
    return { ...w, spot, menon, mx };
}
const noTalk = (w) => {
    assert.ok(!w.log.some(l => l.startsWith('talk') || l.startsWith('menu')), w.log.join());
    assert.equal(w.pendingNpcTalk.get(), null, 'no walk to talk');
};
for (const side of ['left', 'right']) for (const [how, ptr] of [['click', MOUSE], ['touch', TOUCH]]) for (const near of [true, false]) {
    const name = `handler BT1: ${how} on a body, ${near ? 'near' : 'far'}, person on the ${side}`;
    test(`${name}, unsearched: searched`, () => {
        const w = beside(side, { near, searched: false });
        w.tap(200, 118, ptr);
        noTalk(w);
        if (near) assert.deepEqual(w.log, ['use:search_ravi']);
        else assert.equal(w.pendingTapUse.get()?.obj, w.spot);
    });
    test(`${name}, searched: Out cold.`, () => {
        const w = beside(side, { near, searched: true });
        w.tap(200, 118, ptr);
        noTalk(w);
        if (near) assert.deepEqual(w.log.filter(l => l.startsWith('outcold')), ['outcold:ravi']);
        else assert.ok(w.pendingBodyLine.get(), 'the line is owed on arrival');
    });
}
for (const side of ['left', 'right']) for (const searched of [false, true]) {
    test(`handler BT1: a tap on both drawings stays with the standing person (${side}, searched ${searched})`, () => {
        const w = beside(side, { near: true, searched });
        // 2 px off the figure's edge is still on the figure (opaqueNear), over the body's drawing
        const b = npc('ravi', 200, 100);
        const x = side === 'left' ? 191 : 209;
        w.menon.x = side === 'left' ? 181 : 219;              // figure edge at x 191 / 209
        assert.ok(b.shape(x - 160, 50));
        w.tap(x, 118);
        assert.ok(w.log.includes('talk:menon') || w.log.some(l => l.startsWith('menu') && l.includes('menon')), w.log.join());
    });
    test(`handler BT1: a tap on the standing person's empty margin with no body there opens their chat (${side}, searched ${searched})`, () => {
        const w = beside(side, { near: true, searched });
        w.tap(w.mx, 135);                                      // in their frame, under their feet, off the body
        assert.deepEqual(w.log, ['talk:menon']);
    });
}
for (const near of [true, false]) {
    test(`handler BT1: a hostile beside the body is unchanged (${near ? 'near' : 'far'})`, () => {
        const w = beside('right', { near, searched: true, hostile: ['menon'] });
        w.tap(200, 118);
        assert.ok(!w.log.some(l => l.startsWith('talk') || l.startsWith('toast')), w.log.join());
    });
}
test('handler BT1: two things under the tap still open their menu, with a person beside the body', () => {
    const drop = sprite('charger', 192, 110, 16, 16, { depth: 10 });
    const w = beside('right', { near: true, searched: false, objects: [drop] });
    w.tap(200, 118);
    assert.deepEqual(w.log, ['menu:search_ravi|charger']);
});
test('handler BT1: a door under the tap is unchanged (the door, not the person or the body)', () => {
    const door = sprite('door', 200, 140, 32, 64, { originX: 0.5, originY: 0.5, doorProperties: { roomId: 'r1', connectedRoom: 'r2', open: false } });
    const w = beside('right', { near: false, searched: true, doors: [door] });
    w.win.handleDoorInteraction = () => w.log.push('door');
    w.tap(200, 118);
    assert.ok(!w.log.some(l => l.startsWith('talk')), w.log.join());
    assert.equal(w.pendingNpcTalk.get(), null);
    assert.equal(w.pendingBodyLine.get(), null);
});
test('handler BT1: the arrival pick does not turn a tap on a body into a chat', () => {
    const thing = sprite('crate', 200, 118, 8, 8, { originX: 0.5, originY: 0.5 });
    const w = beside('right', { near: true, searched: true });
    w.openCoverArrivalMenu({ x: 200, y: 100, scene: w.scene, pointer: {} }, thing);
    assert.deepEqual(w.log, ['use:crate']);
});

// ── M1: an in-reach NPC over a far object ──
test('handler M1: a tap on Sarah\'s figure over the far directory talks to her, no menu', () => {
    const player = { x: 126, y: 71 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const directory = sprite('directory', 150, 20, 40, 40, { depth: 10, topLeftReach: true });   // far by its top edge: the point is the NPC in reach
    const w = world({ player, objects: [directory], npcs: [sarah] });
    w.tap(150, 45);                              // her head, inside the far directory's bounds
    assert.deepEqual(w.log, ['talk:sarah']);
});

test('handler M1b: the same tap with the directory measured by its footprint (40px tall, reachable) shows the Sarah/directory menu', () => {
    const player = { x: 126, y: 71 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const directory = sprite('directory', 150, 20, 40, 40, { depth: 10 });   // 40 tall: reachY clamps into its span, so it is in reach
    const w = world({ player, objects: [directory], npcs: [sarah] });
    w.tap(150, 45);
    assert.deepEqual(w.log, ['menu:sarah|directory']);
});

test('handler M1: a tap on the empty part of her frame over the far object walks to the object', () => {
    const player = { x: 126, y: 71 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const directory = sprite('directory', 165, 20, 40, 40, { depth: 10 });
    const w = world({ player, objects: [directory], npcs: [sarah] });
    w.tap(180, 30);                              // in her frame, off her figure, on the directory
    assert.ok(!w.log.some(l => l.startsWith('menu') || l.startsWith('talk')), w.log.join());
    assert.ok(walkedTo(w.log));
    assert.equal(w.pendingTapUse.get()?.obj, directory, 'the directory is used on arrival');
});

test('handler M1 (E7): an in-reach hostile over a far object does not take the tap: the object is walked to; on her alone it is the toast, no menu', () => {
    const player = { x: 126, y: 71 };
    const thug = npc('thug', 150, 60, { depth: 80 });
    const pc = sprite('pc', 165, 20, 40, 40, { depth: 10 });
    const w = world({ player, objects: [pc], npcs: [thug], hostile: ['thug'] });
    w.tap(180, 30);                              // off her figure, on the far pc: the pc wins
    assert.ok(walkedTo(w.log) && !w.log.some(l => l.startsWith('talk') || l.startsWith('menu')), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj, pc, 'the pc is used on arrival');
    const w2 = world({ player, objects: [pc], npcs: [thug], hostile: ['thug'] });
    w2.tap(150, 45);                             // on her, nothing else under it
    assert.deepEqual(w2.log, ['talk:thug']);     // routed to tryInteractWithNPC (which shows the toast, no punch)
});

test('handler E7: a hostile whose frame overlaps an in-reach object or door: the object or door is used, never the toast', () => {
    const player = { x: 140, y: 80 };
    const pc = sprite('pc', 160, 60, 10, 10);
    const a = world({ player, objects: [pc], npcs: [npc('thug', 150, 60)], hostile: ['thug'] });
    a.tap(165, 65);
    assert.deepEqual(a.log, ['use:pc']);
    const b = world({ player: { x: 110, y: 140 }, doors: [doorAt('door1', 100, 100)], npcs: [npc('thug', 116, 116)], hostile: ['thug'] });
    b.tap(116, 116);                             // on the door and on her figure
    assert.deepEqual(b.log, ['door:door1']);
});

// EH1 bossreach: a boss (hostile.bossBar) out of punch reach is walked towards, with no toast; in punch reach it is
// the same as any hostile (routed to tryInteractWithNPC, which shows the toast and never punches)
const asBoss = (w, id) => { w.win.npcBehaviorManager = { behaviors: new Map([[id, { config: { hostileBase: { bossBar: true } } }]]) }; };
test('handler bossreach: a far boss tapped alone is walked towards, no toast', () => {
    const boss = npc('dagon', 300, 100, { depth: 50 });
    boss.body = { left: 288, right: 312, top: 88, bottom: 112 };
    const w = world({ player: { x: 100, y: 100 }, npcs: [boss], hostile: ['dagon'] });
    asBoss(w, 'dagon');
    w.ovr.out.add('dagon');
    w.tap(300, 100);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.ok(!w.log.some(l => l.startsWith('toast') || l.startsWith('talk')), w.log.join());
    assert.equal(w.state.moveOpts?.avoidNpcs, true);
});
test('handler bossreach: a boss just past punch reach is walked to, not toasted', () => {
    const boss = npc('dagon', 150, 100, { depth: 50 });
    boss.body = { left: 138, right: 162, top: 88, bottom: 112 };   // nearest corner 39.8 px: past the 32 px punch
    const w = world({ player: { x: 100, y: 100 }, npcs: [boss], hostile: ['dagon'] });
    asBoss(w, 'dagon');
    w.tap(150, 100);
    assert.ok(walkedTo(w.log) && !w.log.some(l => l.startsWith('toast')), w.log.join());
});
test('handler bossreach: a boss in punch reach is faced and routed as any hostile, no walk', () => {
    const boss = npc('dagon', 120, 100, { depth: 50 });
    boss.body = { left: 112, right: 128, top: 92, bottom: 108 };
    const w = world({ player: { x: 100, y: 100 }, npcs: [boss], hostile: ['dagon'] });
    asBoss(w, 'dagon');
    w.tap(120, 100);
    assert.deepEqual(w.log, ['talk:dagon']);
});
test('handler bossreach: a chair under the boss gives way to him, far and near; an ordinary hostile\'s does not', () => {
    for (const kind of [{ seat: true }, { seat: true, isSwivelChair: true }]) {
        const boss = npc('dagon', 300, 100, { depth: 50 });
        boss.body = { left: 288, right: 312, top: 88, bottom: 112 };
        const far = world({ player: { x: 100, y: 100 }, npcs: [boss], objects: [sprite('chair', 285, 85, 30, 30, { depth: 60, ...kind })], hostile: ['dagon'] });
        asBoss(far, 'dagon');
        far.ovr.out.add('dagon');
        far.tap(300, 100);
        assert.ok(walkedTo(far.log) && far.pendingPunchReach.get(), far.log.join());
        assert.ok(!far.log.some(l => /^(sit|use|toast)/.test(l)) && !far.pendingTapUse.get(), far.log.join());

        const close = npc('dagon', 120, 100, { depth: 50 });
        close.body = { left: 112, right: 128, top: 92, bottom: 108 };
        const near = world({ player: { x: 100, y: 100 }, npcs: [close], objects: [sprite('chair', 105, 85, 30, 30, { depth: 60, ...kind })], hostile: ['dagon'] });
        asBoss(near, 'dagon');
        near.tap(120, 100);
        assert.deepEqual(near.log, ['talk:dagon']);

        const thug = world({ player: { x: 100, y: 100 }, npcs: [npc('thug', 120, 100, { depth: 50 })], objects: [sprite('chair', 105, 85, 30, 30, { depth: 60, ...kind })], hostile: ['thug'] });
        asBoss(thug, 'someone_else');
        thug.tap(120, 100);
        assert.ok(!thug.log.includes('talk:thug'), thug.log.join());
    }
});
test('handler bossreach: another object under the boss keeps the tap, chair or no chair', () => {
    const boss = npc('dagon', 300, 100, { depth: 50 });
    boss.body = { left: 288, right: 312, top: 88, bottom: 112 };
    const w = world({ player: { x: 100, y: 100 }, npcs: [boss], objects: [sprite('chair', 285, 85, 30, 30, { depth: 60, seat: true }), sprite('pc', 290, 90, 20, 20, { depth: 40 })], hostile: ['dagon'] });
    asBoss(w, 'dagon');
    w.ovr.out.add('dagon');
    w.tap(300, 100);
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'pc', w.log.join());
    assert.equal(w.pendingPunchReach.get(), null);
});
test('handler bossreach: an ordinary far hostile keeps the toast (E7)', () => {
    const w = world({ player: { x: 100, y: 100 }, npcs: [npc('thug', 300, 100, { depth: 50 })], hostile: ['thug'] });
    asBoss(w, 'someone_else');
    w.ovr.out.add('thug');
    w.tap(300, 100);
    assert.deepEqual(w.log, ['toast:thug']);
});

test('handler bossreach: a boss in punch reach but out of talk range gives the toast, not silence', () => {
    const boss = npc('dagon', 160, 100, { depth: 50 });
    boss.body = { left: 112, right: 208, top: 95, bottom: 105 };   // a big body: the punch reaches, the talk point does not
    const w = world({ player: { x: 100, y: 100 }, npcs: [boss], hostile: ['dagon'] });
    asBoss(w, 'dagon');
    w.ovr.out.add('dagon');
    w.win.tryInteractWithNPC = () => false;
    w.tap(160, 100);
    assert.deepEqual(w.log, ['toast:dagon']);
});
test('handler bossreach: a wake-held boss, or a scenario with attacks off, keeps the toast and no walk', () => {
    for (const setUp of [(w) => { w.win.npcHostileSystem.isNPCWakeHeld = () => true; }, (w) => { w.win.attacksOff = true; }]) {
        const boss = npc('dagon', 300, 100, { depth: 50 });
        boss.body = { left: 288, right: 312, top: 88, bottom: 112 };
        const w = world({ player: { x: 100, y: 100 }, npcs: [boss], hostile: ['dagon'] });
        asBoss(w, 'dagon');
        setUp(w);
        w.ovr.out.add('dagon');
        w.win.tryInteractWithNPC = () => false;
        w.tap(300, 100);
        assert.deepEqual(w.log, ['toast:dagon']);
        assert.equal(w.pendingPunchReach.get(), null);
    }
});

// The pending walk's life, run through pendingPunchReach.update. With no path grid there is no stand, so the
// re-plan needs a grid: an open one, and the real stand search
function farBossWalk() {
    const boss = npc('dagon', 304, 112, { depth: 50 });
    boss.body = { left: 292, right: 316, top: 100, bottom: 124 };
    const w = world({ player: { x: 100, y: 112 }, npcs: [boss], hostile: ['dagon'] });
    asBoss(w, 'dagon');
    w.win.pathfindingManager = { worldGrid: Array.from({ length: 20 }, () => Array(20).fill(0)),
        worldGridBounds: { minX: 0, minY: 0, cols: 20, rows: 20, step: 32 }, findNearestWalkableStartCell: () => ({ x: 100, y: 112 }),
        _npcBerthBoxes: () => [{ cx1: 9, cy1: 3, cx2: 9, cy2: 3 }] };   // his own cell, as the engine keeps it out
    w.ovr.out.add('dagon');
    w.tap(304, 112);
    const walks = () => w.log.filter((l) => l.startsWith('walk:')).length;
    return { w, boss, walks };
}
test('handler bossreach lifecycle: not moving on the first frames keeps the re-plan', () => {
    const { w, walks } = farBossWalk();
    const t0 = w.pendingPunchReach.get().at;
    w.state.moving = false;                      // the path is not found yet
    w.pendingPunchReach.update(t0 + 16);
    w.pendingPunchReach.update(t0 + 200);
    assert.equal(walks(), 1, 'no re-plan before the walk has had time to start');
    assert.ok(w.pendingPunchReach.get());
});
test('handler bossreach lifecycle: a stop short after he moved re-plans once, then lapses', () => {
    const { w, boss, walks } = farBossWalk();
    let t = w.pendingPunchReach.get().at;
    w.state.moving = true;
    w.pendingPunchReach.update(t += 50);
    boss.x += 64; boss.body.left += 64; boss.body.right += 64;   // he moved
    w.state.moving = false;                      // the walk ends where he was
    w.pendingPunchReach.update(t += 350);
    assert.equal(walks(), 2, w.log.join());
    w.pendingPunchReach.update(t += 16);         // the second path is not found yet
    assert.ok(w.pendingPunchReach.get(), 'the re-plan is given time to start');
    w.state.moving = true;
    w.pendingPunchReach.update(t += 50);
    w.state.moving = false;                      // short again
    w.pendingPunchReach.update(t += 350);
    w.pendingPunchReach.update(t += 500);
    assert.equal(walks(), 2, 'one re-plan only');
    assert.equal(w.pendingPunchReach.get(), null, 'lapsed');
    assert.ok(!w.log.some((l) => l.startsWith('toast')), 'silently');
});
test('handler bossreach lifecycle: walking past a spot where the punch would turn to an add does not stop there', () => {
    const { w } = farBossWalk();
    let t = w.pendingPunchReach.get().at;
    w.win.rooms.r1.npcSprites.push(npc('add', 280, 112, { depth: 40 }));
    w.win.npcHostileSystem.isNPCHostile = () => true;
    Object.assign(w.win.player, { x: 272, y: 112 });   // a punch would reach the boss here, but the add is nearer
    w.state.moving = true;
    w.pendingPunchReach.update(t += 50);
    assert.ok(w.pendingPunchReach.get(), 'still walking to the stand');
    assert.ok(!w.state.stopped, 'the walk goes on');
    w.win.rooms.r1.npcSprites.pop();             // the same spot with no add
    w.pendingPunchReach.update(t += 50);
    assert.equal(w.pendingPunchReach.get(), null);
    assert.equal(w.state.stopped, 1, 'stopped to face the boss');
});
test('handler bossreach: another hostile beside the boss takes the stand spots it would turn the punch from', () => {
    const feetOf = (w) => w.log.find((l) => l.startsWith('walk:'));
    const { w } = farBossWalk();
    const alone = feetOf(w);
    const [x, y] = alone.slice(5).split(',').map(Number);
    const second = farBossWalk();
    const add = npc('add', x + 8, y, { depth: 40 });     // right where the first stand was
    second.w.win.rooms.r1.npcSprites.push(add);
    second.w.win.npcHostileSystem.isNPCHostile = () => true;
    second.w.log.length = 0;
    second.w.tap(304, 112);
    assert.notEqual(feetOf(second.w), alone);
});

test('handler E7: a far hostile tapped alone gets the toast and no walk', () => {
    const w = world({ player: { x: 100, y: 100 }, npcs: [npc('thug', 300, 100, { depth: 50 })], hostile: ['thug'] });
    w.ovr.out.add('thug');
    w.tap(300, 100);
    assert.deepEqual(w.log, ['toast:thug']);
    assert.equal(w.pendingNpcTalk.get(), null);
});

test('handler E7 R2: a tap on the empty part of an in-reach hostile\'s frame walks (no toast, no talk); a tap on her figure toasts', () => {
    const player = { x: 126, y: 71 };
    const thug = npc('thug', 150, 60, { depth: 80 });
    const w = world({ player, npcs: [thug], hostile: ['thug'] });
    w.tap(185, 60);                              // inside her 80 px frame (110..190), off her 20 px figure (140..160)
    assert.ok(walkedTo(w.log), w.log.join());
    assert.ok(!w.log.some(l => l.startsWith('talk') || l.startsWith('toast')), w.log.join());
    const w2 = world({ player, npcs: [thug], hostile: ['thug'] });
    w2.tap(150, 60);                             // on her figure
    assert.deepEqual(w2.log, ['talk:thug']);     // tryInteractWithNPC shows the toast
    assert.ok(!walkedTo(w2.log));
});

test('handler E7 R2: a frame-only tap beside or behind a far hostile also walks, with no toast', () => {
    const w = world({ player: { x: 100, y: 100 }, npcs: [npc('thug', 300, 100, { depth: 50 })], hostile: ['thug'] });
    w.ovr.out.add('thug');
    w.tap(335, 100);                             // her frame, off her figure
    assert.ok(walkedTo(w.log), w.log.join());
    assert.ok(!w.log.some(l => l.startsWith('toast') || l.startsWith('talk')), w.log.join());
});

test('handler: in-reach item and far item both under the tap: the in-reach one acts at once (overlap plan D1 rule 2)', () => {
    const player = { x: 100, y: 100 };
    const coffee = sprite('coffee', 110, 110, 20, 20, { depth: 50 });
    const desk_pc = sprite('desk_pc', 125, 125, 40, 40, { depth: 40 });   // 35 px away: out of reach
    const w = world({ player, objects: [coffee, desk_pc] });
    w.tap(128, 128);
    assert.deepEqual(w.log, ['use:coffee']);
});

// ── plant hiding R2 m1: a hiding spot or host takes a tap on its own bounds only ──
test('plant hiding R2 m1: a tap 20 px beside a hosting plant does not use it; a tap on it does', () => {
    const player = { x: 100, y: 100 };
    const plant = sprite('plant', 100, 100, 40, 50, { _hpOrig: { interactable: false } });
    const w = world({ player, objects: [plant] });
    w.tap(80, 100);
    assert.deepEqual(w.log, ['walk:80,100'], 'a plain move, not a use, inside the old one-tile slop of its top-left');
    w.log.length = 0;
    w.tap(120, 120);
    assert.deepEqual(w.log, ['use:plant']);
    const spot = sprite('spot', 100, 100, 40, 50, { _hidingSpot: true });
    const w2 = world({ player, objects: [spot] });
    w2.tap(80, 100);
    assert.deepEqual(w2.log, ['walk:80,100'], 'a spot for a held device too');
    const crate = sprite('crate', 100, 100, 40, 50);
    const w3 = world({ player, objects: [crate] });
    w3.tap(80, 100);
    assert.deepEqual(w3.log, ['use:crate'], 'an ordinary object keeps the slop');
});

// ── UI PC polish 1: the menu line for a PC is its lock, and only while it is locked ──
test('handler: a PC\'s observations show in the menu while it is locked and go once it is unlocked; a note keeps its own', () => {
    const player = { x: 100, y: 100 };
    const mk = (locked) => [
        sprite('derek_pc', 108, 108, 24, 24, { depth: 40, data: { type: 'pc', lockType: 'password', locked, observations: 'password locked' } }),
        sprite('note', 112, 112, 20, 20, { depth: 50, data: { type: 'notes', observations: 'A handwritten note.' } })
    ];
    const lockedWorld = world({ player, objects: mk(true) });
    lockedWorld.tap(116, 116);
    const lockedMenu = Object.fromEntries(lockedWorld.state.lastMenu.map(c => [c.label, c.detail]));
    assert.equal(lockedMenu.derek_pc, 'password locked');
    assert.equal(lockedMenu.note, 'A handwritten note.');
    const openWorld = world({ player, objects: mk(false) });
    openWorld.tap(116, 116);
    const openMenu = Object.fromEntries(openWorld.state.lastMenu.map(c => [c.label, c.detail]));
    assert.equal(openMenu.derek_pc, null, 'an unlocked PC drops its observations');
    assert.equal(openMenu.note, 'A handwritten note.', 'a non-PC object is unchanged');
});

// ── M2: the far PC of a seated owner ──
test('handler M2: a tap on a far PC someone is using says so and does not walk', () => {
    const player = { x: 50, y: 50 };
    const pc = sprite('omar_pc', 104, 96, 32, 24, { data: { lockType: 'login' } });
    const w = world({ player, objects: [pc], inUse: { omar_pc: 'omar' } });
    w.tap(120, 108);
    assert.deepEqual(w.log, ['inuse:omar_pc']);
    assert.equal(w.pendingTapUse.get(), null);
});

// ── m1: far objects of another room ──
test('handler m1: a far object in another room is walked to but not used on arrival', () => {
    const player = { x: 50, y: 150, room: 'south' };
    const fixture = sprite('north_board', 40, 60, 30, 20, { room: 'north' });
    const roomOf = (t) => t.room || 'south';
    const w = world({ player, objects: [fixture], roomOf });
    w.tap(55, 70);
    assert.ok(walkedTo(w.log));
    assert.equal(w.pendingTapUse.get(), null);
});

// Walks nothing else watches say why they stopped (BL1 live proof step 4)
for (const [what, obj] of [
    ['an object of another room', { room: 'north' }],
    ['a chair', { room: 'south', seat: true }],
    ['a swivel prop', { room: 'south', isSwivelChair: true }],
]) {
    test(`handler BL1: a walk to ${what} carries the "someone's in the way" message`, () => {
        const w = world({ player: { x: 50, y: 150, room: 'south' }, objects: [sprite('thing', 40, 60, 30, 20, obj)], roomOf: (t) => t.room || 'south' });
        w.tap(55, 70);
        assert.ok(walkedTo(w.log), w.log.join());
        assert.equal(typeof w.state.moveOpts?.onPersonBlocks, 'function');
        w.state.moveOpts.onPersonBlocks();
        assert.deepEqual(w.log.filter(l => l.startsWith('alert:')), ["alert:Someone's in the way."]);
    });
}
test('handler BL1: a walk that ended in reach of the seat says nothing, as the player sits down', () => {
    const chair = sprite('thing', 40, 60, 30, 20, { room: 'south', seat: true });
    const w = world({ player: { x: 50, y: 150, room: 'south' }, objects: [chair], roomOf: (t) => t.room || 'south' });
    w.tap(55, 70);
    w.win.player.x = 55; w.win.player.y = 85;
    w.state.moveOpts.onPersonBlocks();
    assert.deepEqual(w.log.filter(l => l.startsWith('alert:')), []);
});
// BL1 chair tap: the walk ends at a stand the seat can be got onto from, or a line says it can't
for (const [what, cell, walked, said] of [
    ['walks round to the cell it can be got onto from', { x: 40, y: 40 }, ['walk:40,40', 'sit:thing'], []],
    ['says so and does not walk when there is no such cell', null, [], ["alert:Can't reach that seat from here."]]
]) {
    test(`handler BL1: a tap on a chair behind a desk ${what}`, () => {
        const chair = sprite('thing', 40, 60, 30, 20, { room: 'south', seat: true });
        const w = world({ player: { x: 50, y: 150, room: 'south' }, objects: [chair], roomOf: (t) => t.room || 'south' });
        Object.assign(w.win.seating, { canMountFrom: () => false, seatApproach: () => ({ target: { x: 55, y: 70 } }),
            pickSeatStand: () => cell });
        w.win.pathfindingManager = { worldGrid: [], findNearestReachableWorldCell: () => null };
        w.tap(55, 70);
        assert.deepEqual(w.log.filter(l => /^(walk|sit):/.test(l)), walked);
        assert.deepEqual(w.log.filter(l => l.startsWith('alert:')), said);
    });
}
// BL1 seat laptop: a tap on an away worker's seat at a seatTapUses desk goes down the laptop's own tap path
// Geometry is m06's own desk (room_hce_trading.json items 17 and table_items 14): chair 23x36 at (80,114), laptop 24x18
// at (90,97). A tap on the chair's lower half is over 32 px (the gather slop) from the laptop, so only the seat is
// gathered; a tap on its upper half already gathers the laptop and drops the chair (withoutChairsIfOthers), flag or not.
function seatDesk({ flag = true, away = true } = {}) {
    const chair = sprite('chair_t', 80, 114, 23, 36, { room: 'south', seat: true });
    const laptop = sprite('laptop_t', 90, 97, 24, 18, { room: 'south', data: { owner: 'tomasz', workstation: true, ...(flag ? { seatTapUses: true } : {}) } });
    const w = world({ player: { x: 115, y: 120, room: 'south' }, objects: [chair, laptop], roomOf: (t) => t.room || 'south' });
    w.win.npcManager.getNPC = (id) => (id === 'tomasz' ? { displayName: id, needsHome: 'laptop_t' } : { displayName: id });
    // No seat history (_ownChairId unset: the player came in while he was away); his post is the needs home
    w.win.npcNeedsSystem = { states: new Map([['tomasz', { home: { x: 99, y: 141 } }]]) };
    w.win.workstationState = { leftBy: (obj, npc) => obj === 'laptop_t' && npc === 'tomasz' && away, presence: () => ({ userId: null }) };
    Object.assign(w.win.seating, { seatTaken: () => false, currentSeat: () => null });
    return { w, chair, laptop };
}
const uses = (log) => log.filter(l => l.startsWith('use:'));
test('handler BL1 seat laptop: owner away, a near tap on his seat uses the laptop; tap again to sit', () => {
    const { w } = seatDesk();
    w.tap(91, 142);
    assert.deepEqual(uses(w.log), ['use:laptop_t'], w.log.join());
    w.tap(91, 142);
    assert.deepEqual(uses(w.log), ['use:laptop_t', 'use:chair_t'], 'the second tap is the seat: the player sits');
});
test('handler BL1 seat laptop: a tap on the seat near the laptop still counts, so tap again sits; the laptop itself never does', () => {
    const { w } = seatDesk();
    w.tap(91, 122);                              // the chair's pixels, inside the laptop's tap slop
    w.tap(91, 122);
    assert.deepEqual(uses(w.log), ['use:laptop_t', 'use:chair_t'], w.log.join());
    const on = seatDesk().w;
    on.tap(110, 105);                            // the laptop, clear of the chair
    on.tap(110, 105);
    assert.deepEqual(uses(on.log), ['use:laptop_t', 'use:laptop_t'], on.log.join());
    for (const opts of [{ flag: false }, { away: false }]) {
        const { w: v } = seatDesk(opts);
        v.tap(91, 122);
        v.tap(91, 122);
        assert.deepEqual(uses(v.log), ['use:laptop_t', 'use:laptop_t'], 'no seat rule: as before ' + JSON.stringify(opts));
    }
});
test('handler BL1 seat laptop: a floor tap between two seat taps starts again at the laptop', () => {
    const { w } = seatDesk();
    w.tap(91, 142);
    w.tap(30, 180);
    w.tap(91, 142);
    assert.deepEqual(uses(w.log), ['use:laptop_t', 'use:laptop_t'], w.log.join());
});
test('handler BL1 seat laptop: no flag, or the owner back, keeps the seat tap', () => {
    for (const opts of [{ flag: false }, { away: false }]) {
        const { w } = seatDesk(opts);
        w.tap(91, 142);
        assert.deepEqual(uses(w.log), ['use:chair_t'], JSON.stringify(opts));
    }
});
test('handler BL1 seat laptop: the laptop out of reach from here is walked to and used there, as a tap on it', () => {
    const { w, laptop } = seatDesk();
    w.ovr.out.add('laptop_t');
    w.tap(91, 142);
    assert.deepEqual(uses(w.log), [], 'nothing used from out of reach');
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj ?? w.pendingTapUse.get(), laptop, 'the arrival uses the laptop');
});

// BL1 seat pick (chair proof steps 5 and 6): a tap on your own chair is for it; the seat under the tap wins
function seatedWorld(objects, extra = {}) {
    const w = world({ player: { x: 100, y: 100, room: 'south' }, objects, roomOf: (t) => t.room || 'south', ...extra });
    const own = objects.find(o => o.id === 'own');
    Object.assign(w.win.seating, { seatTaken: (c) => c === own, currentSeat: () => own, isSeated: () => true });
    return w;
}
test('handler BL1 seat pick: seated, a tap on your own chair with a neighbour beside it gets off, no menu', () => {
    const own = sprite('own', 90, 90, 20, 30, { room: 'south', seat: true, depth: 60 });
    const next = sprite('next', 115, 90, 20, 30, { room: 'south', seat: true, depth: 60 });
    const w = seatedWorld([own, next]);
    w.tap(98, 110);                              // on yours; the neighbour is within the gather slop
    assert.deepEqual(w.log, ['use:own']);
    const w2 = seatedWorld([own, next]);
    w2.tap(125, 110);                            // clearly on the neighbour: today's tap on it
    assert.deepEqual(w2.log, ['use:next']);
});
test('handler BL1 seat pick: seated by a high note, a tap on your chair is the chair; a tap on the note is the note', () => {
    const own = sprite('own', 90, 95, 20, 30, { room: 'south', seat: true, depth: 60 });
    const note = sprite('note', 95, 80, 16, 20, { room: 'south', depth: 10 });
    const w = seatedWorld([own, note]);
    w.tap(100, 98);                              // the chair's top over the note's foot: the chair is drawn above
    assert.deepEqual(w.log, ['use:own']);
    const w2 = seatedWorld([own, note]);
    w2.tap(100, 85);                             // above the chair, on the note
    assert.deepEqual(w2.log, ['use:note']);
});
test('handler BL1 seat pick: standing on the chair to reach the note, a tap on its pixels is the note, the rest of the chair gets off', () => {
    const make = () => {
        const own = sprite('own', 90, 95, 20, 30, { room: 'south', seat: true, depth: 60 });
        const note = sprite('note', 95, 80, 16, 20, { room: 'south', depth: 10 });
        note.scenarioData = { ...note.scenarioData, high: true };
        const w = seatedWorld([own, note]);
        w.win.highObjects = { outOfReach: (o) => o === note && !w.standing };
        return w;
    };
    const up = make(); up.standing = true;
    up.tap(100, 98);                             // the chair's top over the note's foot
    assert.deepEqual(up.log, ['use:note']);
    const off = make(); off.standing = true;
    off.tap(100, 115);
    assert.deepEqual(off.log, ['use:own']);
    const sat = make(); sat.standing = false;    // only sitting: the tap is for the chair (it stands up on it)
    sat.tap(100, 98);
    assert.deepEqual(sat.log, ['use:own']);
});
test('handler BL1 seat pick: on the floor, a chair pushed over a high note takes the tap where it covers the note', () => {
    const make = (chairDepth) => {
        const chair = sprite('chair', 90, 95, 20, 30, { room: 'south', seat: true, depth: chairDepth });
        const note = sprite('note', 95, 80, 16, 20, { room: 'south', depth: 10 });
        note.scenarioData = { ...note.scenarioData, high: true };
        const w = seatedWorld([chair, note]);
        Object.assign(w.win.seating, { currentSeat: () => null, isSeated: () => false });
        w.win.highObjects = { outOfReach: (o) => o === note };
        return w;
    };
    const over = make(60);
    over.tap(100, 98);                           // the chair's top over the note's foot
    assert.deepEqual(over.log, ['use:chair']);
    const clear = make(60);
    clear.tap(100, 85);                          // the note's uncovered part: it says it is too high
    assert.deepEqual(clear.log, ['use:note']);
    const under = make(5);
    under.tap(100, 98);                          // the note drawn over the chair
    assert.deepEqual(under.log, ['use:note']);
});
// test_seating's lounge: standing by the armchair, a tap on the sofa (far, free, its own pixels)
function lounge({ mina = false } = {}) {
    const arm = sprite('arm', 200, 260, 30, 40, { room: 'lounge', seat: true, depth: 60 });
    const sofa = sprite('sofa', 150, 220, 60, 40, { room: 'lounge', seat: true, depth: 50 });
    const npcs = mina ? [npc('mina', 170, 225, { room: 'lounge', depth: 70 })] : [];
    const w = world({ player: { x: 230, y: 294, room: 'lounge' }, objects: [arm, sofa], npcs, roomOf: (t) => t.room || 'lounge' });
    Object.assign(w.win.seating, { seatTaken: () => false, currentSeat: () => null });
    return w;
}
test('handler BL1 seat pick: a tap on a far free seat walks to it, not onto the seat in reach beside you', () => {
    const w = lounge();
    w.tap(188, 236);
    assert.deepEqual(w.log.filter(l => /^(use|sit):/.test(l)), ['sit:sofa'], w.log.join());
    assert.ok(walkedTo(w.log));
});
test('handler BL1 seat pick: a tap that misses every seat keeps the seat in reach; a tap on Mina talks to her', () => {
    const w = lounge();
    w.tap(215, 252);                             // the floor beside the armchair, inside its slop
    assert.deepEqual(w.log, ['use:arm']);
    const w2 = lounge({ mina: true });
    w2.ovr.out.add('mina');
    w2.tap(170, 225);                            // her figure, on the sofa
    assert.ok(!w2.log.some(l => /^(use|sit):/.test(l)), w2.log.join());
    assert.equal(w2.pendingNpcTalk.get()?.obj?.id, 'mina');
});
test('handler BL1 seat pick: a far seat with no way onto it keeps today\'s pick, without the "can\'t reach" line', () => {
    const w = lounge();
    Object.assign(w.win.seating, { canMountFrom: () => false, seatApproach: () => ({ target: { x: 180, y: 250 } }), pickSeatStand: () => null });
    w.win.pathfindingManager = { worldGrid: [], findNearestReachableWorldCell: () => null };
    w.tap(188, 236);
    // today's pick: the armchair, walked round to (it cannot be got onto from here either)
    assert.deepEqual(w.log.filter(l => /^(use|sit|alert):/.test(l)), ['sit:arm'], w.log.join());
});

test('handler BL1: a walk to an object of this room leaves the message to pendingTapUse (never two)', () => {
    const w = world({ player: { x: 50, y: 150, room: 'south' }, objects: [sprite('thing', 40, 60, 30, 20, { room: 'south' })], roomOf: (t) => t.room || 'south' });
    w.tap(55, 70);
    assert.ok(walkedTo(w.log) && w.pendingTapUse.get());
    assert.equal(w.state.moveOpts?.onPersonBlocks, undefined);
});

// A walk towards someone in another room has no watcher either: it was silent (live: a tap that hit Wren)
test('handler BL1: a walk to a person in another room says when someone else is in the way, never the person tapped', () => {
    for (const [other, said] of [[true, 1], [false, 0]]) {
        const wren = npc('wren', 100, 85, { room: 'north' });
        const w = world({ player: { x: 100, y: 200, room: 'south' }, npcs: other ? [wren, npc('ned', 100, 180, { room: 'south' })] : [wren], roomOf: (t) => t.room || 'south' });
        w.tap(100, 85);
        assert.ok(walkedTo(w.log), w.log.join());
        assert.equal(typeof w.state.moveOpts?.onPersonBlocks, 'function');
        w.state.moveOpts.onPersonBlocks();
        assert.equal(w.log.filter(l => l === "alert:Someone's in the way.").length, said);
        assert.equal(w.state.moveOpts.toward, wren, 'the walk knows whom it goes to, so she is never the one in the way');
        if (!other) {
            w.state.moveOpts.onPersonBlocks(true);   // a guard known to hold the only way, not beside the player
            assert.equal(w.log.filter(l => l === "alert:Someone's in the way.").length, 1);
        }
    }
});
test('handler BL1: a walk to a person in this room leaves the message to pendingNpcTalk (never two)', () => {
    const w = world({ player: { x: 100, y: 200, room: 'south' }, npcs: [npc('wren', 100, 85, { room: 'south' })], roomOf: (t) => t.room || 'south' });
    w.tap(100, 85);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.state.moveOpts?.onPersonBlocks, undefined);
});

// ── m2: a far NPC of another room ──
test('handler m2: a far NPC of another room does not take the tap from an in-reach item', () => {
    const player = { x: 100, y: 150, room: 'south', };
    const north = npc('north_npc', 100, 85, { room: 'north' });
    const fixture = sprite('switch', 105, 125, 10, 10, { room: 'south' });   // 26 px away: in reach
    const roomOf = (t) => t.room || 'south';
    const w = world({ player, objects: [fixture], npcs: [north], roomOf });
    w.tap(100, 105);                             // on north's figure, beside the switch (slop)
    assert.deepEqual(w.log, ['use:switch']);
});

// ── m3: an object drawn over an NPC ──
test('handler m3: a far object drawn over a far NPC: one object plus only an NPC, so the object is walked to and used on arrival', () => {
    const player = { x: 150, y: 200 };
    const sarah = npc('sarah', 128, 41, { depth: 81 });
    const log_ = sprite('signin_log', 120, 50, 20, 16, { depth: 90 });
    const w = world({ player, objects: [log_], npcs: [sarah] });
    w.tap(128, 55);                              // on the log and on her figure
    assert.ok(walkedTo(w.log) && !w.log.some(l => l.startsWith('talk') || l.startsWith('use')));
    assert.equal(w.pendingTapUse.get()?.obj, log_);
    assert.equal(w.pendingOverlapWalk.get(), null);
});

test('handler m3: a far tap on a seated NPC drawn above an object talks', () => {
    const player = { x: 150, y: 200 };
    const sarah = npc('sarah', 128, 41, { depth: 81, seatChair: { active: true } });
    const board = sprite('board', 110, 20, 40, 40, { depth: 10 });
    const w = world({ player, objects: [board], npcs: [sarah] });
    w.tap(128, 40);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingNpcTalk.get()?.obj, sarah, 'the seated NPC is the target');
    assert.equal(w.pendingTapUse.get(), null, 'the board is not used');
    assert.equal(w.pendingOverlapWalk.get(), null);
    assert.ok(!w.log.some(l => l.startsWith('use:')), w.log.join());
});

test('handler m3: a standing NPC drawn above an object: walk to the object; on arrival with her still covering, the pick menu', () => {
    const player = { x: 150, y: 200 };
    const sarah = npc('sarah', 128, 41, { depth: 81 });
    const board = sprite('board', 110, 20, 40, 40, { depth: 10 });
    const w = world({ player, objects: [board], npcs: [sarah] });
    w.tap(128, 40);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj, board, 'the board is the far target');
    assert.equal(w.pendingOverlapWalk.get(), null);
    player.x = 128; player.y = 70;
    w.state.moving = false;
    w.pendingTapUse.update(Date.now());
    assert.ok(w.log.some(l => l.startsWith('menu:') && l.includes('sarah') && l.includes('board')), w.log.join());
    assert.ok(!w.log.includes('use:board'), w.log.join());
});

// ── the menu entry arms the pending use ──
// ── m4: a menu or confirm on the way drops the use ──
test('handler m4: a confirm dialog or the pick-one menu opening on the way drops the use', () => {
    const player = { x: 50, y: 50 };
    const note = sprite('note', 120, 100, 10, 10);
    const w = world({ player, objects: [note], confirmOpen: true });
    w.tap(125, 105);
    assert.equal(w.pendingTapUse.get()?.obj, note);
    w.pendingTapUse.update(Date.now());
    assert.equal(w.pendingTapUse.get(), null);
    const w2 = world({ player, objects: [note] });
    w2.tap(125, 105);
    w2.state.menuOpen = true;
    w2.pendingTapUse.update(Date.now());
    assert.equal(w2.pendingTapUse.get(), null);
});

// ── the cases the branch was built for, through the real handler ──
test('handler U3: a tap on Kim\'s stick from out of reach walks to it, not the in-reach phone', () => {
    const player = { x: 150, y: 100 };
    const stick = sprite('kim_usb', 168, 129, 13, 8);       // 34 px: out of reach
    const phone = sprite('kim_phone', 152, 129, 12, 21);    // 29 px: in reach, within slop of the tap
    const w = world({ player, objects: [stick, phone] });
    w.tap(174.5, 133);
    assert.ok(walkedTo(w.log) && !w.log.includes('use:kim_phone'), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj, stick);
    const w2 = world({ player, objects: [stick, phone] });
    w2.tap(158, 140);
    assert.deepEqual(w2.log, ['use:kim_phone']);
});

test('handler finding 6: seated owner in reach, PC out of reach: his figure talks, the PC through his frame is walked to', () => {
    const player = { x: 128, y: 130 };
    const omar = npc('omar', 120, 104, { depth: 60 });       // figure x 110-130, y 86-126
    const pc = sprite('omar_pc', 140, 92, 32, 24, { depth: 50 });
    const w = world({ player, objects: [pc], npcs: [omar] });
    w.tap(125, 95);                                          // his figure (not on the PC)
    assert.deepEqual(w.log, ['talk:omar']);
    const w2 = world({ player, objects: [pc], npcs: [omar] });
    w2.tap(150, 100);                                        // the PC, inside his frame, off his figure
    assert.ok(walkedTo(w2.log) && !w2.log.some(l => l.startsWith('talk') || l.startsWith('menu')), w2.log.join());
    assert.equal(w2.pendingTapUse.get()?.obj, pc);
});

test('handler finding 6: a seated owner at his PC: the PC tap says he is using it, no walk into him', () => {
    const player = { x: 128, y: 130 };
    const omar = npc('omar', 120, 104, { depth: 60 });
    const pc = sprite('omar_pc', 140, 92, 32, 24, { depth: 50, data: { lockType: 'login' } });
    const w = world({ player, objects: [pc], npcs: [omar], inUse: { omar_pc: 'omar' } });
    w.tap(150, 100);
    assert.deepEqual(w.log, ['inuse:omar_pc']);
});

test('handler: both in reach under the tap keeps the menu, topmost first (D14)', () => {
    const player = { x: 125, y: 100 };
    const omar = npc('omar', 120, 104, { depth: 60 });
    const pc = sprite('omar_pc', 112, 92, 32, 24, { depth: 50 });
    const w = world({ player, objects: [pc], npcs: [omar] });
    w.tap(120, 100);
    assert.deepEqual(w.log, ['menu:omar|omar_pc']);
});

// ── code review R2 ──
test('handler R2 M2: a tap on a far memo drawn over an in-reach NPC\'s figure is the memo\'s', () => {
    const player = { x: 126, y: 71 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const memo = sprite('memo', 159, 60, 12, 10, { depth: 95 });   // 34.8 px away: out of reach
    const w = world({ player, objects: [memo], npcs: [sarah] });
    w.tap(159.5, 65);                            // on the memo, with her figure behind it
    assert.ok(!w.log.some(l => l.startsWith('talk') || l.startsWith('menu')), w.log.join());
    assert.ok(walkedTo(w.log));
    assert.equal(w.pendingTapUse.get()?.obj, memo, 'the memo is used on arrival');
});

test('handler R2 M2: a seated owner in reach, his far monitor drawn in front of him: the tap says he is using it', () => {
    const player = { x: 128, y: 130 };
    const omar = npc('omar', 120, 104, { depth: 60 });                   // figure x 110-130, y 86-126
    const pc = sprite('omar_pc', 126, 96, 20, 16, { depth: 70, data: { lockType: 'login' } });   // 34 px: far
    const w = world({ player, objects: [pc], npcs: [omar], inUse: { omar_pc: 'omar' } });
    w.tap(128, 100);                             // on the monitor, over his figure
    assert.deepEqual(w.log, ['inuse:omar_pc']);
});

test('handler R2 m1: both in reach, a tap on the log drawn over her opens the menu (D5); her uncovered figure too', () => {
    const player = { x: 140, y: 80 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const log_ = sprite('signin_log', 145, 62, 12, 8, { depth: 95 });    // in reach, over her figure
    const w = world({ player, objects: [log_], npcs: [sarah] });
    w.tap(150, 65);
    assert.deepEqual(w.log, ['menu:signin_log|sarah']);
    const w2 = world({ player, objects: [log_], npcs: [sarah] });
    w2.tap(150, 58);                             // her uncovered figure, within the log's slop only
    assert.deepEqual(w2.log, ['talk:sarah']);   // slice 8: the tap is for her, the log is merely near it
});

test('handler slice 8: a tap on her figure with a prop only near it talks to her; a prop within her 2 px slop still asks (R1 m4)', () => {
    const player = { x: 140, y: 80 };
    const barman = npc('barman', 150, 60, { depth: 80 });                // figure x 140-160, y 42-82
    // A kettle whose only opaque pixel is its left column, drawn x 156-157 (inside her figure)
    const kettle = (id, left) => sprite(id, left, 60, 12, 12, { depth: 95, shape: (lx) => lx < 2 });
    const w = world({ player, objects: [kettle('kettle', 156)], npcs: [barman] });
    w.tap(158, 66);                             // on both: her figure and the kettle's pixel
    assert.ok(w.log[0].startsWith('menu:'), w.log.join());
    // The kettle's pixels are 8 px right of the tap: its box holds the tap, its pixels are not near it
    const w2 = world({ player, objects: [sprite('kettle', 150, 60, 12, 12, { depth: 95, shape: (lx) => lx >= 10 })], npcs: [barman] });
    w2.tap(152, 66);
    assert.deepEqual(w2.log, ['talk:barman']);
    // Pixels 2 px from the tap on the figure: the slop counts them
    const w3 = world({ player, objects: [sprite('kettle', 150, 60, 12, 12, { depth: 95, shape: (lx) => lx >= 4 && lx < 6 })], npcs: [barman] });
    w3.tap(152, 66);
    assert.ok(w3.log[0].startsWith('menu:'), w3.log.join());
});

test('handler slice 8 R1 m3: a tap on a leaving NPC\'s figure near her desk\'s prop does not talk to her', () => {
    const player = { x: 140, y: 80 };
    const dana = npc('dana', 150, 60, { depth: 80, body: { velocity: { x: 40, y: 0 } } });
    const prop = sprite('dana_pc', 150, 60, 12, 12, { depth: 95, shape: (lx) => lx >= 10 });
    const prev = globalThis.window.workstationState;
    globalThis.window.workstationState = { leftBy: (obj, who) => obj === 'dana_pc' && who === 'dana' };
    try {
        const w = world({ player, objects: [prop], npcs: [dana] });
        w.tap(152, 66);                           // her figure; the PC only near the tap
        assert.ok(!w.log.includes('talk:dana'), w.log.join());
    } finally { globalThis.window.workstationState = prev; }
});

test('handler R2 m1: a tap on a memo\'s pixels beside an in-reach NPC opens the memo', () => {
    const player = { x: 140, y: 80 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const memo = sprite('memo', 162, 70, 10, 8, { depth: 50 });          // beside her figure (x 140-160)
    const w = world({ player, objects: [memo], npcs: [sarah] });
    w.tap(165, 73);                              // on the memo, in her frame, off her figure
    assert.deepEqual(w.log, ['use:memo']);
});

test('handler R2 m5: a tap a pixel off an in-reach NPC\'s outline, over a far object behind her, talks to her', () => {
    const player = { x: 126, y: 71 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });                 // figure x 140-160, y 42-82
    const board = sprite('board', 155, 20, 40, 40, { depth: 10, topLeftReach: true });      // far (top-left measure), drawn behind her
    const w = world({ player, objects: [board], npcs: [sarah] });
    w.tap(161, 50);
    assert.deepEqual(w.log, ['talk:sarah']);
    const w2 = world({ player, objects: [board], npcs: [sarah] });
    w2.tap(165, 50);                             // 5 px off: the board's
    assert.ok(walkedTo(w2.log) && !w2.log.some(l => l.startsWith('talk')), w2.log.join());
    assert.equal(w2.pendingTapUse.get()?.obj, board);
});

test('handler R2 m5b: the same board measured by its footprint is in reach, so a tap a pixel off her outline gives the Sarah/board menu', () => {
    const player = { x: 126, y: 71 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const board = sprite('board', 155, 20, 40, 40, { depth: 10 });
    const w = world({ player, objects: [board], npcs: [sarah] });
    w.tap(161, 50);
    assert.deepEqual(w.log, ['menu:sarah|board']);
});

test('handler R2 M1: a keyboard walk after a far tap never uses the object', () => {
    const player = { x: 50, y: 50 };
    const note = sprite('note', 120, 100, 10, 10);
    const w = world({ player, objects: [note] });
    w.tap(125, 105);
    assert.equal(w.pendingTapUse.get()?.obj, note);
    const t0 = Date.now();
    w.state.moving = false;                      // the keys cancel click-to-move
    for (let i = 1; i <= 10; i++) { player.y += 2; w.pendingTapUse.update(t0 + i * 100); }
    player.x = 110; player.y = 95;               // walked into reach with the keys
    w.pendingTapUse.update(t0 + 1100);
    assert.ok(!w.log.includes('use:note'), w.log.join());
    assert.equal(w.pendingTapUse.get(), null);
});

test('handler R2 m4: a blocked walk drops the use with a short message', () => {
    const player = { x: 50, y: 50 };
    const note = sprite('note', 120, 100, 10, 10);
    const w = world({ player, objects: [note] });
    w.tap(125, 105);
    const t0 = Date.now();
    w.pendingTapUse.update(t0 + 1500);           // on a path, feet still
    assert.equal(w.pendingTapUse.get(), null);
    assert.ok(w.log.includes("alert:Something's in the way."), w.log.join());
    const guard = npc('guard', 60, 60);
    const w2 = world({ player, objects: [note], npcs: [guard] });
    w2.tap(125, 105);
    w2.pendingTapUse.update(Date.now() + 1500);
    assert.ok(w2.log.includes("alert:Someone's in the way."), w2.log.join());
});

test('handler R3 m1: a walk that ends out of reach says so once', () => {
    const player = { x: 50, y: 50 };
    const note = sprite('note', 120, 100, 10, 10);
    const w = world({ player, objects: [note] });
    w.tap(125, 105);
    assert.deepEqual(w.state.moveOpts, { avoidNpcs: true }, 'the walk goes round standing NPCs');
    const t0 = Date.now();
    w.state.moving = false;                      // the walk ended, still out of reach
    w.pendingTapUse.update(t0 + 500);
    w.pendingTapUse.update(t0 + 600);
    assert.equal(w.pendingTapUse.get(), null);
    assert.deepEqual(w.log.filter(l => l.startsWith('alert:')), ["alert:Can't reach it from here."]);
});

test('handler R3 m2: knocked out or frozen on the way, the use drops with no message', () => {
    const note = sprite('note', 120, 100, 10, 10);
    for (const stop of ['ko', 'frozen']) {
        const player = { x: 50, y: 50 };
        const guard = npc('guard', 60, 60);
        const w = world({ player, objects: [note], npcs: [guard] });
        w.tap(125, 105);
        assert.equal(w.pendingTapUse.get()?.obj, note);
        if (stop === 'ko') w.win.playerHealth = { isKO: () => true };
        else player.disableMovement = true;
        const t0 = Date.now();
        w.pendingTapUse.update(t0 + 1500);       // on a path, feet still: would be "blocked"
        w.state.moving = false;
        w.pendingTapUse.update(t0 + 2000);       // or stopped short
        assert.equal(w.pendingTapUse.get(), null, stop);
        assert.ok(!w.log.some(l => l.startsWith('alert:')), `${stop}: ${w.log.join()}`);
    }
});

test('handler R3 n2: a knocked-out body beside the player is not "someone" in the way', () => {
    const player = { x: 50, y: 50 };
    const note = sprite('note', 120, 100, 10, 10);
    const guard = npc('guard', 60, 60);
    const w = world({ player, objects: [note], npcs: [guard] });
    w.win.npcHostileSystem.isNPCKO = (id) => id === 'guard';
    w.tap(125, 105);
    w.pendingTapUse.update(Date.now() + 1500);
    assert.ok(w.log.includes("alert:Something's in the way."), w.log.join());
});

// ── Overlap plan: the far overlap walk, the pixel pick, hostiles and doors (handler tests 16 to 36) ──
const diamond = (lx, ly) => Math.abs(lx - 7.5) + Math.abs(ly - 7.5) <= 8;
const copierAt = () => sprite('copier', 100, 100, 35, 46, { depth: 10, topLeftReach: true });
const printoutAt = () => sprite('printout', 110, 100, 16, 16, { depth: 11, shape: diamond, topLeftReach: true });
const doorAt = (id, x, y, extra = {}) => sprite(id, x, y, 32, 32, { doorProperties: { direction: 'north', roomId: 'r1',
    connectedRoom: 'r2', open: false }, ...extra });

test('overlap 16: a far click on the printout over the copier walks to where both reach, uses nothing, opens nothing', () => {
    const player = { x: 200, y: 200 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.tap(118, 108);
    assert.deepEqual(w.log, ['walk:111,111']);
    assert.deepEqual(w.state.moveOpts, { avoidNpcs: true });
    assert.equal(w.pendingTapUse.get(), null);
    assert.deepEqual(w.pendingOverlapWalk.get()?.obj.map(h => h.id), ['printout', 'copier']);
});

test('overlap 17: the same click with both in reach opens the menu, printout first, the walk stopped', () => {
    const player = { x: 112, y: 112 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.tap(118, 108);
    assert.deepEqual(w.log, ['menu:printout|copier']);
    assert.equal(w.state.stopped, 1);
    assert.equal(w.state.menuOpts.numberKeys, true);
    assert.equal(w.state.menuOpts.keyboard, true);
    assert.equal(w.state.menuOpts.holdKeys, true);
});

test('overlap 18: printout in reach, copier far: the printout is used at once (D1 rule 2)', () => {
    const player = { x: 130, y: 120 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.tap(118, 108);
    assert.deepEqual(w.log, ['use:printout']);
});

test('overlap 19: after a walk that stopped short with one hit now in reach, the click acts on what is in reach', () => {
    const player = { x: 128, y: 118 };            // printout 24 px: in reach; copier 33: far
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.tap(118, 108);
    assert.deepEqual(w.log, ['use:printout']);
});

test('overlap 20: the only spot found is the player\'s own, hits out of reach: a plain far click on the topmost hit, no toast, no overlap walk', () => {
    const player = { x: 200, y: 200 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: () => ({ x: player.x, y: player.y }) };
    w.tap(118, 108);
    assert.ok(walkedTo(w.log));
    assert.equal(w.pendingOverlapWalk.get(), null);
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'printout');
    assert.ok(!w.log.some(l => l.startsWith('alert') || l.startsWith('menu')));
});

test('overlap 21: no spot reaches every hit: one far click on the topmost hit, walked to and used on arrival, no overlap walk', () => {
    const player = { x: 300, y: 165 };
    const tall = sprite('tall', 100, 100, 10, 80, { depth: 0, topLeftReach: true });
    const low = sprite('low', 100, 160, 10, 10, { depth: 5, topLeftReach: true });
    const w = world({ player, objects: [tall, low] });
    w.tap(105, 165);
    assert.ok(walkedTo(w.log), 'walks');
    assert.equal(w.pendingOverlapWalk.get(), null, 'no overlap walk armed');
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'low', 'the topmost hit is a normal pending use');
    assert.ok(!w.log.some(l => l.startsWith('menu') || l.startsWith('use')));
});

test('overlap 21b: the same tall and low pair with the footprint measure: one spot reaches both, so the click is an overlap walk, not a far click', () => {
    const player = { x: 300, y: 165 };
    const tall = sprite('tall', 100, 100, 10, 80, { depth: 0 });     // 80 tall: reachY clamps into its span
    const low = sprite('low', 100, 160, 10, 10, { depth: 5 });
    const w = world({ player, objects: [tall, low] });
    w.tap(105, 165);
    assert.ok(walkedTo(w.log), 'walks');
    assert.ok(w.pendingOverlapWalk.get() || w.log.some(l => l.startsWith('menu')), 'an overlap walk is armed (or the menu shows at once)');
    assert.ok(!w.log.some(l => l.startsWith('use')), 'nothing used yet');
});

test('overlap 22b (R5 M1): a walk that ends 7 px short with one hit out of reach takes one retry step past the stand point, far enough to move', () => {
    const wide = (id, x) => sprite(id, x, 100, 60, 30, { depth: id === 'b' ? 11 : 10, topLeftReach: true });
    const player = { x: 400, y: 115 };
    const w = world({ player, objects: [wide('a', 100), wide('b', 156)] });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(158, 110);
    const stand = w.log.find(l => l.startsWith('walk:')).slice(5).split(',').map(Number);
    assert.equal(w.log.length, 1);
    // The walk ended 7 px short on its approach side: b is in reach, a is not
    player.x = stand[0] + 7; player.y = stand[1]; w.state.moving = false;
    assert.ok(w.deps.isObjectInInteractionRange(w.win.rooms.r1.objects.b) && !w.deps.isObjectInInteractionRange(w.win.rooms.r1.objects.a));
    w.pendingOverlapWalk.update(Date.now() + 350);
    const walks = w.log.filter(l => l.startsWith('walk:'));
    assert.equal(walks.length, 2, `one retry step: ${w.log.join()}`);
    const [rx, ry] = walks[1].slice(5).split(',').map(Number);
    assert.ok(Math.hypot(rx - player.x, ry - player.y) > 8, `the retry target (${rx},${ry}) is more than 8 px from the feet (${player.x},${player.y})`);
    assert.ok(w.pendingOverlapWalk.get(), 'still waiting on the retry step');
    // ...and only one: back at rest still short, it finishes with what is in reach
    w.state.moving = false;
    w.pendingOverlapWalk.update(Date.now() + 1500);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 2, 'no second retry');
    assert.equal(w.pendingOverlapWalk.get(), null);
});

test('overlap 22c (R2 M1): the walk ends 7 px short with neither hit in reach: one retry step, then the far click on the topmost hit', () => {
    const player = { x: 200, y: 200 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.tap(118, 108);
    const stand = w.log.find(l => l.startsWith('walk:')).slice(5).split(',').map(Number);
    player.x = stand[0] + 5; player.y = stand[1] + 5; w.state.moving = false;
    w.ovr.out = new Set(['copier', 'printout']);
    const t0 = Date.now();
    w.pendingOverlapWalk.update(t0 + 350);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 2, 'the retry step: ' + w.log.join());
    assert.ok(w.pendingOverlapWalk.get(), 'pending while the step runs');
    w.state.moving = false;
    w.pendingOverlapWalk.update(t0 + 1500);
    assert.ok(!w.log.some(l => l.startsWith('alert')), 'no dead-end message: ' + w.log.join());
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 3, 'which walks');
    // A walk only (review R3 m1): nothing is armed to be used on arrival, and nothing is used or opened
    assert.equal(w.pendingTapUse.get(), null, 'nothing armed for arrival');
    assert.equal(w.pendingOverlapWalk.get(), null);
    assert.ok(!w.log.some(l => l.startsWith('use:') || l.startsWith('menu') || l.startsWith('sit:')), w.log.join());
    // ...and arriving does nothing either
    player.x += 1; w.state.moving = false;
    w.pendingTapUse.update(t0 + 2000);
    assert.ok(!w.log.some(l => l.startsWith('use:')), 'no use on arrival: ' + w.log.join());
});

test('overlap 22c2 (R3 m3): the hand-over to a topmost NPC walks toward her and arms nothing', () => {
    const player = { x: 300, y: 300 };
    const guard = npc('guard', 100, 100, { depth: 60 });
    const w = world({ player, npcs: [guard], objects: [copierAt()] });
    w.overlapStoppedShort([guard, w.win.rooms.r1.objects.copier]);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 1, w.log.join());
    assert.equal(w.log[0], 'walk:116,116', 'walkTowardNpc\'s stand: 22 px from her centre along the line to the player (npcStandPoint; an object stand point differs)');
    assert.equal(w.pendingTapUse.get(), null);
    assert.equal(w.pendingNpcTalk.get(), null, 'a walk only: no talk armed for her either');
    assert.ok(!w.log.some(l => l.startsWith('alert') || l.startsWith('talk') || l.startsWith('use:')), w.log.join());
});

test('overlap 22c3 (R3 m3): the hand-over to a topmost door walks to the door, no door opened', () => {
    const player = { x: 300, y: 300 };
    const door = doorAt('door1', 100, 100);
    const w = world({ player, doors: [door], objects: [copierAt()] });
    w.overlapStoppedShort([door, w.win.rooms.r1.objects.copier]);
    assert.deepEqual(w.log, ['walk:100,132'], 'one tile below a north door (walkToDoor)');
    assert.equal(w.pendingTapUse.get(), null);
});

test('overlap 22c4 (R3 m3, D27): a hostile in the room means the old toast and no walk', () => {
    const player = { x: 300, y: 300 };
    const thug = npc('thug', 40, 40, { depth: 60 });
    const w = world({ player, npcs: [thug], objects: [copierAt()], hostile: ['thug'] });
    w.overlapStoppedShort([w.win.rooms.r1.objects.copier]);
    assert.ok(w.log.some(l => l.startsWith('alert')), 'the toast: ' + w.log.join());
    assert.ok(!walkedTo(w.log), 'no walk in a fight: ' + w.log.join());
    assert.equal(w.pendingTapUse.get(), null);
});

test('overlap 22c5 (R3 m3): a hit in reach means the old toast and no walk', () => {
    const player = { x: 110, y: 110 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    const o = w.win.rooms.r1.objects;
    w.ovr.out = new Set(['copier']);   // the printout is in reach
    w.overlapStoppedShort([o.copier, o.printout]);
    assert.ok(w.log.some(l => l.startsWith('alert')), w.log.join());
    assert.ok(!walkedTo(w.log), w.log.join());
});

test('overlap 22f2 (R3 m4): overlapReachSpan covers a wide object, a wall-mounted object and a static NPC body; doors give null', () => {
    const player = { x: 0, y: 0, body: { center: { x: 0, y: 31 } } };   // fx 0, fy 31
    const w = world({ player });
    // A 128 px wide object, origin 0.5: its left and right edges
    const desk = sprite('desk', 300, 80, 128, 40, { originX: 0.5, originY: 0.5 });
    assert.deepEqual(w.overlapReachSpan(desk), { left: 236, right: 364, top: 60, bottom: 100 });
    // A wall-mounted one gives its vertical extent too
    const board = sprite('board', 200, 100, 40, 52, { originX: 0.5, originY: 0.5, data: { wallMounted: true } });
    const wm = w.overlapReachSpan(board);
    assert.ok(wm && wm.top < wm.bottom, JSON.stringify(wm));
    // A static NPC: the body rectangle moved into the sprite frame by the body offset
    const guard = npc('guard', 100, 100, { _staticNpc: true, body: { x: 90, y: 110, width: 20, height: 16 } });
    assert.deepEqual(w.overlapReachSpan(guard), { left: 90, right: 110, top: 79, bottom: 95 });
    // A walking NPC and a door are measured from their centre
    assert.equal(w.overlapReachSpan(npc('walker', 100, 100)), null);
    assert.equal(w.overlapReachSpan(doorAt('d', 10, 10)), null);
});

test('overlap 22f3: a prop under 32px tall (no wallMounted) has a span whose top equals its bottom', () => {
    const player = { x: 0, y: 0, body: { center: { x: 0, y: 31 } } };
    const w = world({ player });
    const box = sprite('box', 200, 100, 30, 20, { originX: 0.5, originY: 0.5 });
    const span = w.overlapReachSpan(box);
    assert.ok(span, 'a span');
    assert.equal(span.top, span.bottom, JSON.stringify(span));
});

test('overlap 22d (R2 M1): a second click within 8 px of the stand point with nothing in reach is never the toast: a step, or the far click', () => {
    const player = { x: 200, y: 200 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.tap(118, 108);
    const stand = w.log.find(l => l.startsWith('walk:')).slice(5).split(',').map(Number);
    player.x = stand[0] + 5; player.y = stand[1] + 5; w.state.moving = false;
    w.ovr.out = new Set(['copier', 'printout']);
    w.log.length = 0;
    w.tap(118, 108);
    assert.ok(!w.log.some(l => l.startsWith('alert')), 'no toast: ' + w.log.join());
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 1, 'it walks (past the stand point): ' + w.log.join());
    assert.ok(w.pendingOverlapWalk.get(), 'and watches the step');
    // No cell to step to (the pathfinder finds none at radius 1): the normal far click on the topmost hit
    const w2 = world({ player: { x: 200, y: 200 }, objects: [copierAt(), printoutAt()] });
    w2.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y, r) => (r === 1 ? null : { x, y }) };
    w2.tap(118, 108);
    const s2 = w2.log.find(l => l.startsWith('walk:')).slice(5).split(',').map(Number);
    const p2 = w2.deps.player; p2.x = s2[0] + 5; p2.y = s2[1] + 5; w2.state.moving = false;
    w2.ovr.out = new Set(['copier', 'printout']);
    w2.log.length = 0;
    w2.tap(118, 108);
    assert.ok(!w2.log.some(l => l.startsWith('alert')), 'no toast: ' + w2.log.join());
    assert.equal(w2.pendingOverlapWalk.get(), null);
    assert.equal(w2.pendingTapUse.get()?.obj?.id, 'printout');
});

test('overlap 22e (R2 n6): a retry step still waiting on the pathfinder is not dropped; it is after the grace', () => {
    const wide = (id, x) => sprite(id, x, 100, 60, 30, { depth: id === 'b' ? 11 : 10, topLeftReach: true });
    const player = { x: 400, y: 115 };
    const w = world({ player, objects: [wide('a', 100), wide('b', 156)] });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(158, 110);
    const stand = w.log.find(l => l.startsWith('walk:')).slice(5).split(',').map(Number);
    player.x = stand[0] + 7; player.y = stand[1]; w.state.moving = false;
    const t0 = Date.now();
    w.pendingOverlapWalk.update(t0 + 350);         // the retry starts; the player is not moving yet
    w.state.moving = false;
    w.pendingOverlapWalk.update(t0 + 450);         // inside the grace: still pending
    assert.ok(w.pendingOverlapWalk.get(), 'kept while the step is not under way');
    w.pendingOverlapWalk.update(t0 + 1200);        // grace over: finishes with what is in reach
    assert.equal(w.pendingOverlapWalk.get(), null);
});

test('overlap 22g (live c10): the retry is not spent before the path is found; a stand point in an NPC berth is not chosen', () => {
    // 1. The click has just armed the watcher; the pathfinder has not answered (not moving). That is not
    // "stopped": the retry waits, so it is still there when the real stop comes (it fired at the click
    // from the start point and the real stop had none left)
    const player = { x: 200, y: 200 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    const t0 = Date.now();                         // before the tap: the arm time is never earlier, whatever the host load
    w.tap(118, 108);
    w.state.moving = false;
    w.pendingOverlapWalk.update(t0 + 50);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 1, 'no retry at the click: ' + w.log.join());
    assert.ok(w.pendingOverlapWalk.get());
    // 2. Every candidate stand point sits in the berth the player's search keeps clear of a movable NPC
    // (EasyStar finds no path to it, and the walk went to some other cell): no joint stand, so the old
    // single far click on the topmost hit
    const w2 = world({ player: { x: 200, y: 200 }, objects: [copierAt(), printoutAt()] });
    w2.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }), hasPlayerLineOfSight: () => false, isPlayerAvoidedCell: () => true };
    w2.tap(118, 108);
    assert.equal(w2.win.__overlapStand?.joint, false, JSON.stringify(w2.win.__overlapStand));
    // 3. (R4 m1) The same berth, but the straight line from the feet is clear: player.js walks the line
    // and never runs the search that avoids the berth, so the stand points stay usable. The berth test
    // is not even asked, and the feet are passed so the search's start-cell exemption can apply (n1)
    const w3 = world({ player: { x: 200, y: 200 }, objects: [copierAt(), printoutAt()] });
    const asked = [];
    w3.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }), hasPlayerLineOfSight: () => true,
        isPlayerAvoidedCell: (...a) => { asked.push(a); return true; } };
    w3.tap(118, 108);
    assert.equal(w3.win.__overlapStand?.joint, true, JSON.stringify(w3.win.__overlapStand));
    assert.equal(asked.length, 0, 'berth not consulted when the line is clear');
    const w4 = world({ player: { x: 200, y: 200 }, objects: [copierAt(), printoutAt()] });
    const asked4 = [];
    w4.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }), hasPlayerLineOfSight: () => false,
        isPlayerAvoidedCell: (...a) => { asked4.push(a); return false; } };
    w4.tap(118, 108);
    assert.ok(asked4.length > 0 && asked4.every(a => a.length === 4 && Number.isFinite(a[2]) && Number.isFinite(a[3])), 'feet passed: ' + JSON.stringify(asked4[0]));
});

test('overlap 22f (R2 n1): the live-proof hooks are cleared at the start of each click', () => {
    const player = { x: 200, y: 200 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.tap(118, 108);
    assert.equal(w.win.__overlapStand?.joint, true);
    w.win.__overlapRetried = { stale: true };
    player.x = 112; player.y = 112; w.state.moving = false;
    w.tap(300, 300);                               // a plain floor click
    assert.equal(w.win.__overlapStand, null);
    assert.equal(w.win.__overlapRetried, null);
});

test('overlap 22: the overlap watcher: silent on arrival in reach, says why when stopped or blocked, cleared by a click', () => {
    const player = { x: 200, y: 200 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.tap(118, 108);
    const t0 = Date.now();
    player.x = 112; player.y = 112; w.state.moving = false;
    w.pendingOverlapWalk.update(t0 + 100);
    assert.equal(w.pendingOverlapWalk.get(), null);
    assert.deepEqual(w.log, ['walk:111,111'], 'nothing used, nothing said');
    const p2 = { x: 200, y: 200 };
    const w2 = world({ player: p2, objects: [copierAt(), printoutAt()] });
    w2.tap(118, 108); w2.state.moving = false;
    const t2 = Date.now();
    w2.pendingOverlapWalk.update(t2 + 500);                       // nothing in reach: the one retry step
    assert.equal(w2.log.filter(l => l.startsWith('walk:')).length, 2, w2.log.join());
    w2.state.moving = false;
    w2.pendingOverlapWalk.update(t2 + 1000);                      // retry spent, still nothing in reach: hand over (R2 M1)
    assert.ok(!w2.log.some(l => l.startsWith('alert')), 'no dead-end toast: ' + w2.log.join());
    assert.equal(w2.pendingOverlapWalk.get(), null);
    assert.equal(w2.pendingTapUse.get(), null, 'a walk only: nothing used on arrival (R3 m1)');
    assert.equal(w2.log.filter(l => l.startsWith('walk:')).length, 3, 'the hand-over walks');
    const p3 = { x: 200, y: 200 };
    const w3 = world({ player: p3, objects: [copierAt(), printoutAt()] });
    w3.tap(118, 108);
    w3.pendingOverlapWalk.update(Date.now() + 1500);
    assert.ok(w3.log.includes("alert:Something's in the way."), w3.log.join());
    const w4 = world({ player: { x: 200, y: 200 }, objects: [copierAt(), printoutAt()] });
    w4.tap(118, 108);
    w4.tap(300, 300);
    assert.equal(w4.pendingOverlapWalk.get(), null);
});

test('overlap 23: a far click on the copier through the printout\'s transparent corner walks to the copier (D4)', () => {
    const player = { x: 200, y: 200 };
    const w = world({ player, objects: [copierAt(), printoutAt()] });
    w.tap(110.5, 100.5);
    assert.ok(walkedTo(w.log));
    assert.equal(w.pendingTapUse.get()?.obj.id, 'copier');
});

test('overlap 24: two NPC frames, the nearer off her figure, the other on hers: walks to the other (D4)', () => {
    const player = { x: 150, y: 300 };
    const a = npc('a', 150, 45), b = npc('b', 150, 0);
    const w = world({ player, npcs: [a, b] });
    w.tap(150, 23);                              // 22 px from a's centre (off her figure), 23 from b's (on his)
    assert.deepEqual(w.log, ['walk:150,22'], 'a stand 22 px below b (npcStandPoint), not a (a would be 150,67)');
});

test('overlap 25 and 29: a door under a transparent object corner is the door\'s (D4); in reach it acts once (D10)', () => {
    const plant = () => sprite('plant', 95, 95, 20, 20, { depth: 50, shape: (lx) => lx < 5 });
    const far = world({ player: { x: 300, y: 300 }, objects: [plant()], doors: [doorAt('door1', 100, 100)] });
    far.tap(110, 110);
    assert.deepEqual(far.log, ['walk:100,132']);
    const near = world({ player: { x: 110, y: 140 }, objects: [plant()], doors: [doorAt('door1', 100, 100)] });
    near.tap(110, 110);
    assert.deepEqual(near.log, ['door:door1']);
    const alone = world({ player: { x: 110, y: 140 }, doors: [doorAt('door1', 100, 100)] });
    alone.tap(110, 110);
    assert.deepEqual(alone.log, ['door:door1'], 'one door call, no zone');
});

test('overlap 26: an NPC standing on a door: in reach the menu; far a step', () => {
    const mk = (player) => world({ player, npcs: [npc('guard', 116, 110, { depth: 60 })], doors: [doorAt('door1', 100, 100)] });
    const near = mk({ x: 116, y: 135 });
    near.tap(116, 115);
    assert.deepEqual(near.log, ['menu:guard|door1'.replace('door1', 'Door')]);
    const far = mk({ x: 300, y: 300 });
    far.tap(116, 115);
    assert.ok(walkedTo(far.log) && far.pendingOverlapWalk.get(), far.log.join());
});

test('overlap 27 and 32: seats give way; a far chair over a far PC still sits', () => {
    const chair = () => sprite('chair', 110, 110, 20, 20, { depth: 50, seat: true });
    for (const thing of [sprite('stick', 125, 125, 20, 20, { depth: 40, data: { takeable: true } }), sprite('pc', 125, 125, 20, 20, { depth: 40 })]) {
        const w = world({ player: { x: 100, y: 100 }, objects: [chair(), thing] });
        w.tap(128, 128);
        assert.ok(walkedTo(w.log) && !w.log.some(l => l.startsWith('sit')), w.log.join());
        assert.equal(w.pendingTapUse.get()?.obj.id, thing.id);
    }
    const w = world({ player: { x: 300, y: 300 }, objects: [chair(), sprite('pc', 125, 125, 20, 20, { depth: 40 })] });
    w.tap(128, 128);
    assert.ok(w.log.includes('sit:chair'), w.log.join());
});

test('overlap 28: a far NPC on her figure and a far object on its pixels: the object is walked to and used on arrival, no talk', () => {
    const box = sprite('box', 140, 50, 20, 20, { depth: 90 });
    const w = world({ player: { x: 300, y: 300 }, objects: [box], npcs: [npc('sarah', 150, 60, { depth: 80 })] });
    w.tap(150, 60);
    assert.ok(walkedTo(w.log) && !w.log.some(l => /^(talk|menu)/.test(l)), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj, box);
    assert.equal(w.pendingOverlapWalk.get(), null);
});

test('overlap 31 (E7): hostiles never join a menu and never take the tap from an object or door under it; a far hostile on her figure with an in-reach object under the tap: the object acts', () => {
    // a far hostile on her figure over a far object (E7): the object is walked to and used, no overlap walk, no walk to her
    const pcA = sprite('pc', 140, 50, 20, 20, { depth: 10 });
    const a = world({ player: { x: 150, y: 300 }, objects: [pcA], npcs: [npc('thug', 150, 60, { depth: 80 })], hostile: ['thug'] });
    a.tap(150, 60);
    assert.ok(walkedTo(a.log) && !a.pendingOverlapWalk.get(), a.log.join());
    assert.equal(a.pendingTapUse.get()?.obj, pcA);
    // a far hostile on her figure with an in-reach object under the tap: the object acts (today's rule)
    const b = world({ player: { x: 150, y: 75 }, objects: [sprite('pc', 145, 45, 10, 10)], npcs: [npc('thug', 150, 30, { depth: 80 })], hostile: ['thug'] });
    b.tap(150, 50);
    assert.deepEqual(b.log, ['use:pc']);
    // an in-reach hostile whose frame holds the tap, with an in-reach object (E7): the object, no menu, no toast
    const c = world({ player: { x: 140, y: 80 }, objects: [sprite('pc', 160, 60, 10, 10)], npcs: [npc('thug', 150, 60)], hostile: ['thug'] });
    c.tap(165, 65);
    assert.deepEqual(c.log, ['use:pc']);
    // an in-reach hostile only near the tap, an in-reach PC under it: the PC
    const d = world({ player: { x: 140, y: 80 }, objects: [sprite('pc', 150, 100, 10, 10)], npcs: [npc('thug', 120, 60)], hostile: ['thug'] });
    d.tap(155, 105);
    assert.deepEqual(d.log, ['use:pc']);
});

test('overlap 31 (R4 m4): a far hostile in another room whose frame holds the tap leaves an in-reach switch to be used', () => {
    const player = { x: 100, y: 150, room: 'south' };
    const north = npc('north_npc', 100, 85, { room: 'north' });
    const sw = sprite('switch', 105, 125, 10, 10, { room: 'south' });   // 26 px: in reach, near the tap
    const w = world({ player, objects: [sw], npcs: [north], hostile: ['north_npc'], roomOf: (t) => t.room || 'south' });
    w.tap(100, 105);
    assert.deepEqual(w.log, ['use:switch']);
});

test('overlap 33: an in-reach owner walking away from her far PC under the same tap: the PC is walked to and used', () => {
    const player = { x: 128, y: 130 };
    const omar = npc('omar', 120, 104, { depth: 60 });
    const pc = sprite('omar_pc', 140, 92, 32, 24, { depth: 50 });
    const w = world({ player, objects: [pc], npcs: [omar] });
    reachMod.walkAwayTracker.sample?.(player, () => [omar], 0);
    omar.x = 100; reachMod.walkAwayTracker.sample?.(player, () => [omar], 400);
    omar.x = 120;
    w.tap(150, 100);
    assert.ok(walkedTo(w.log) && !w.log.some(l => l.startsWith('talk')), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj, pc);
});

test('overlap 34: in a fight the far overlap runs today\'s branches and the menu holds no keys', () => {
    const thug = () => npc('thug', 400, 400);
    const far = world({ player: { x: 200, y: 200 }, objects: [copierAt(), printoutAt()], npcs: [thug()], hostile: ['thug'] });
    far.tap(118, 108);
    assert.equal(far.pendingOverlapWalk.get(), null);
    assert.equal(far.pendingTapUse.get()?.obj.id, 'printout', 'today: the topmost walked to and used');
    const near = world({ player: { x: 112, y: 112 }, objects: [copierAt(), printoutAt()], npcs: [thug()], hostile: ['thug'] });
    near.tap(118, 108);
    assert.deepEqual(near.log, ['menu:printout|copier']);
    assert.equal(near.state.stopped, undefined);
    assert.deepEqual([near.state.menuOpts.numberKeys, near.state.menuOpts.keyboard, near.state.menuOpts.holdKeys], [false, false, false]);
});

test('overlap 35: roomHasActiveHostile reads her current room and skips the knocked out', () => {
    const player = { x: 0, y: 0 };
    assert.equal(world({ player, npcs: [npc('thug', 50, 50)], hostile: ['thug'] }).roomHasActiveHostile(), true);
    assert.equal(world({ player, npcs: [npc('thug', 50, 50)], hostile: ['thug'], ko: ['thug'] }).roomHasActiveHostile(), false);
    assert.equal(world({ player, npcs: [npc('thug', 50, 50, { room: 'r2' })], hostile: ['thug'], roomOf: (t) => t.room || 'r1' }).roomHasActiveHostile(), false);
    assert.equal(world({ player, npcs: [npc('pal', 50, 50)] }).roomHasActiveHostile(), false);
});

test('overlap 36: inReachFrom converts the feet point to the sprite position and keeps a 12 px margin', () => {
    const player = { x: 0, y: 0, body: { center: { x: 0, y: 31 }, halfHeight: 10 } };
    const w = world({ player });
    const hit = { id: 'h', x: 0, y: 10 };
    assert.equal(w.inReachFrom({ x: 0, y: 41 }, hit), true, 'feet 31 below: the sprite stands on it');
    assert.equal(w.inReachFrom({ x: 0, y: 15 }, hit), false, 'feet 5 px away, sprite 26 px away');
    assert.equal(w.inReachFrom({ x: 0, y: 61 }, hit), true, '20 px: inside the margin');
    assert.equal(w.inReachFrom({ x: 0, y: 62 }, hit), false, '21 px: outside');
    assert.equal(w.inReachFrom({ x: 0, y: 92 }, { x: 0, y: 10, doorProperties: {} }), true, 'a door: 52 px');
});

// ── R2 n3: every free name in the cut source is a stub, an import or a known global ──
// The cutter runs the handler as text, so a name it uses that the harness does not pass in
// would only fail in a branch a test reaches. This lists the free names statically.
function codeOnly(text) {
    let out = '';
    const tmpl = [];
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        const c = text[i], n = text[i + 1];
        if (c === '/' && n === '/') { const e = text.indexOf('\n', i); out += ' '.repeat(e - i); i = e - 1; continue; }
        if (c === '/' && n === '*') { const e = text.indexOf('*/', i) + 2; out += ' '.repeat(e - i); i = e - 1; continue; }
        if (c === '"' || c === "'") {
            let j = i + 1; for (; text[j] !== c; j++) if (text[j] === '\\') j++;
            out += ' '.repeat(j - i + 1); i = j; continue;
        }
        if (c === '`' || (c === '}' && tmpl.length && tmpl[tmpl.length - 1] === depth)) {
            if (c === '}') tmpl.pop();
            let j = i + 1;
            for (; j < text.length; j++) {
                if (text[j] === '\\') { j++; continue; }
                if (text[j] === '`') break;
                if (text[j] === '$' && text[j + 1] === '{') { tmpl.push(depth); j++; break; }
            }
            out += ' '.repeat(j - i + 1); i = j; continue;
        }
        if (c === '/') {
            let j = out.length - 1;
            while (j >= 0 && /\s/.test(out[j])) j--;
            const before = out.slice(0, j + 1);
            if ('(,=:[!&|?{};'.includes(out[j]) || /\b(return|typeof|case)$/.test(before)) {
                let k = i + 1;
                for (; text[k] !== '/'; k++) {
                    if (text[k] === '\\') k++;
                    else if (text[k] === '[') { while (text[++k] !== ']') if (text[k] === '\\') k++; }
                }
                while (/[a-z]/.test(text[k + 1])) k++;
                out += ' '.repeat(k - i + 1); i = k; continue;
            }
        }
        if (c === '{') depth++;
        if (c === '}') depth--;
        out += c;
    }
    return out;
}
const KEYWORDS = new Set(('if else return const let var function new typeof of in for while do true false null undefined this '
    + 'try catch finally throw break continue instanceof void delete async await default switch case get set').split(' '));
const GLOBALS = new Set(('Math Object Array Number String Boolean Date JSON Infinity NaN console Set Map WeakMap Error '
    + 'isNaN isFinite parseInt parseFloat Promise setTimeout clearTimeout Symbol RegExp arguments').split(' '));
// Block ranges of the blanked code: [open, close] index pairs of matching braces
function blocks(code) {
    const pairs = [], stack = [];
    for (let i = 0; i < code.length; i++) {
        if (code[i] === '{') stack.push(i);
        else if (code[i] === '}') pairs.push([stack.pop(), i]);
    }
    return pairs;
}
// Free names, scope-aware (code review R3 n1): each declaration counts only inside the range it
// lives in, so `const player = ...` in one helper does not cover a use in another.
// const/let/var and function names: the innermost block holding them. Parameters and catch
// names: the function's or catch's block (an arrow with an expression body: from the arrow to
// the end of its enclosing block, a slight over-reach). A for-head's const: the rest of the
// enclosing block, also a slight over-reach. var is treated like let, which is stricter.
function freeNames(code) {
    const pairs = blocks(code);
    const enclosing = (pos) => {
        let best = [0, code.length];
        for (const [o, c] of pairs) if (o < pos && pos < c && o >= best[0]) best = [o, c];
        return best;
    };
    const blockAt = (open) => pairs.find(([o]) => o === open);
    const nextNonSpace = (i) => { while (i < code.length && /\s/.test(code[i])) i++; return i; };
    const decls = [];                       // [name, from, to]
    const declare = (name, [from, to]) => decls.push([name, from, to]);
    const ident = /[A-Za-z_$][\w$]*/g;
    const namesIn = (str) => (str.match(ident) || []);
    for (const m of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) declare(m[1], enclosing(m.index));
    for (const m of code.matchAll(/\b(?:const|let|var)\s+([\w$]+(?:\s*,\s*[\w$]+)+)\s*;/g)) {
        namesIn(m[1]).forEach(n => declare(n, enclosing(m.index)));
    }
    for (const m of code.matchAll(/\b(?:const|let|var)\s*([{[])/g)) {
        const open = m.index + m[0].length - 1;
        const close = code.indexOf(m[1] === '{' ? '}' : ']', open);
        namesIn(code.slice(open, close)).forEach(n => declare(n, enclosing(m.index)));
    }
    // The block that follows a `)` or `=>` at index `paren` (a function or catch body), else the
    // rest of the enclosing block
    // (from `from`, so the parameter list itself counts as inside)
    const bodyAfter = (paren, from) => {
        const b = nextNonSpace(paren + 1);
        const pair = code[b] === '{' ? blockAt(b) : null;
        return [from, pair ? pair[1] : enclosing(from)[1]];
    };
    for (const m of code.matchAll(/\bfunction\s*([A-Za-z_$][\w$]*)?\s*\(([^)]*)\)/g)) {
        if (m[1]) declare(m[1], enclosing(m.index));
        const scope = bodyAfter(m.index + m[0].length - 1, m.index);
        namesIn(m[2]).forEach(n => declare(n, scope));
    }
    for (const m of code.matchAll(/\bcatch\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g)) {
        declare(m[1], bodyAfter(m.index + m[0].length - 1, m.index));
    }
    for (const m of code.matchAll(/([A-Za-z_$][\w$]*)\s*=>/g)) {
        declare(m[1], bodyAfter(m.index + m[0].length - 1, m.index));
    }
    for (const m of code.matchAll(/\)\s*=>/g)) {
        let d = 0, k = m.index;
        for (; k >= 0; k--) { if (code[k] === ')') d++; else if (code[k] === '(' && --d === 0) break; }
        const scope = bodyAfter(m.index + m[0].length - 1, k);
        namesIn(code.slice(k, m.index)).forEach(n => declare(n, scope));
    }
    const declaredAt = (name, pos) => decls.some(([n, from, to]) => n === name && from <= pos && pos <= to);
    const free = new Set();
    for (const m of code.matchAll(ident)) {
        const name = m[0];
        if (/\d/.test(name[0])) continue;
        let b = m.index - 1;
        while (b >= 0 && /\s/.test(code[b])) b--;
        if (code[b] === '.' && code.slice(b - 2, b + 1) !== '...') continue;   // a property
        let a = m.index + name.length;
        while (a < code.length && /\s/.test(code[a])) a++;
        if (code[a] === ':' && (code[b] === '{' || code[b] === ',')) continue; // an object key
        if (KEYWORDS.has(name) || GLOBALS.has(name) || declaredAt(name, m.index)) continue;
        free.add(name);
    }
    return free;
}

test('handler R2 n3: every free name in the cut source is passed in by the harness', () => {
    const allowed = new Set([...STUBS, ...IMPORT_NAMES, 'deps']);
    const missing = [...freeNames(codeOnly(body))].filter(n => !allowed.has(n));
    assert.deepEqual(missing, [], `free names the harness does not stub: ${missing.join(', ')}`);
});

test('handler R2 n3: the free-name check finds a name no stub covers', () => {
    const free = freeNames(codeOnly("function f(a) { const b = a.x; if (b) return /x/.test(c) ? notStubbed(b) : `${a}`; }"));
    assert.deepEqual([...free], ['c', 'notStubbed']);
});

test('handler R3 n1: the free-name check is scope-aware', () => {
    // p is declared in f only; the use in g is free. The arrow's x and the catch's e stay local.
    const free = freeNames(codeOnly('function f() { const p = 1; return [1].map(x => x + p); } '
        + 'function g() { try { return p; } catch (e) { return e; } } const h = (y) => { return x + y; };'));
    assert.deepEqual([...free].sort(), ['p', 'x']);
});

test('handler R3 n1: a stub that is no longer used is caught (player: walkTowardNpc reads window.player now)', () => {
    // walkTowardNpc used the module's `player` binding as a free name; it reads window.player since the stand
    // point moved to npcStandPoint. The stub stays in the list (a local of the same name elsewhere would still
    // need it), but the cut source must not use it free: if it does again, the harness must pass it in.
    assert.ok(!freeNames(codeOnly(body)).has('player'), 'player is no longer a free name of the cut source');
    const allowed = new Set([...STUBS, ...IMPORT_NAMES, 'deps']);
    const missing = [...freeNames(codeOnly(body))].filter(n => !allowed.has(n));
    assert.deepEqual(missing, []);
});

// ── seated NPC click (fix/seated-npc-click): the person, not "A chair." ──
test('seated NPC: her figure tapped with her chair in reach and her out of it walks to her, no chair use', () => {
    const player = { x: 100, y: 100 };
    const amara = npc('amara', 120, 100, { depth: 50 });
    const chair = sprite('chair', 105, 90, 30, 30, { depth: 50.01, seat: true, seatedBy: 'amara' });
    const w = world({ player, objects: [chair], npcs: [amara] });
    w.ovr.out.add('amara');                      // the chair is in reach (nearest edge), she is not
    w.tap(120, 100);                             // her figure
    assert.ok(!w.log.some(l => l === 'use:chair' || l === 'sit:chair' || l.startsWith('menu')), w.log.join());
    assert.ok(walkedTo(w.log), 'walks towards her: ' + w.log.join());
});

test('seated NPC: both in reach, the chair is not offered beside her and she talks', () => {
    const player = { x: 100, y: 100 };
    const amara = npc('amara', 120, 100, { depth: 50 });
    const chair = sprite('chair', 105, 90, 30, 30, { depth: 50.01, seat: true, seatedBy: 'amara' });
    const w = world({ player, objects: [chair], npcs: [amara] });
    w.tap(120, 100);
    assert.deepEqual(w.log, ['talk:amara']);
});

test('seated NPC: tapped from beside the free half of her sofa, she talks and nobody walks (BL1)', () => {
    const player = { x: 100, y: 100 };
    const amara = npc('amara', 120, 100, { depth: 50, freePlaceWins: true });   // E there sits: only a tap on her reaches her
    const w = world({ player, objects: [], npcs: [amara] });
    w.tap(120, 100);
    assert.deepEqual(w.log, ['talk:amara']);
});

test('seated NPC: an empty chair under the same tap still takes it (sits, its own description path)', () => {
    const player = { x: 100, y: 100 };
    const chair = sprite('chair', 105, 90, 30, 30, { depth: 50.01, seat: true });
    const w = world({ player, objects: [chair], npcs: [] });
    w.tap(120, 100);
    assert.ok(w.log.some(l => l === 'use:chair' || l === 'sit:chair'), w.log.join());
});

test('seated NPC: a tap on her chair away from her figure still reaches the chair', () => {
    const player = { x: 100, y: 100 };
    const amara = npc('amara', 150, 100, { depth: 50 });          // frame 110..190, figure 140..160
    const chair = sprite('chair', 100, 90, 30, 30, { depth: 50.01, seat: true, seatedBy: 'amara' });
    const w = world({ player, objects: [chair], npcs: [amara] });
    w.tap(115, 100);                                               // on the chair, inside her frame (110..190) but off her figure (140..160)
    assert.ok(w.log.some(l => l === 'use:chair' || l === 'sit:chair'), w.log.join());
});

// ── sofa with one NPC on one of its two places (chair._places, seatedBy unset) ──
test('seated NPC on a sofa: her figure tapped with the sofa in reach and her out of it walks to her, never sits beside her', () => {
    const player = { x: 100, y: 100 };
    const amara = npc('amara', 140, 100, { depth: 50 });
    const sofa = sprite('sofa', 105, 90, 80, 30, { depth: 50.01, seat: true, _places: { 0: 'amara' } });
    const w = world({ player, objects: [sofa], npcs: [amara] });
    w.ovr.out.add('amara');
    w.tap(140, 100);
    assert.ok(!w.log.some(l => l === 'use:sofa' || l === 'sit:sofa' || l.startsWith('menu')), w.log.join());
    assert.ok(walkedTo(w.log), 'walks towards her: ' + w.log.join());
});

test('seated NPC on a sofa: in reach of both, she talks and the sofa is not offered', () => {
    const player = { x: 100, y: 100 };
    const amara = npc('amara', 120, 100, { depth: 50 });
    const sofa = sprite('sofa', 105, 90, 80, 30, { depth: 50.01, seat: true, _places: { 0: 'amara' } });
    const w = world({ player, objects: [sofa], npcs: [amara] });
    w.tap(120, 100);
    assert.deepEqual(w.log, ['talk:amara']);
});

test('seated NPC on a sofa: a tap on the free place away from her still sits', () => {
    const player = { x: 100, y: 100 };
    const amara = npc('amara', 150, 100, { depth: 50 });          // frame 110..190, figure 140..160
    const sofa = sprite('sofa', 105, 90, 80, 30, { depth: 50.01, seat: true, _places: { 1: 'amara' } });
    const w = world({ player, objects: [sofa], npcs: [amara] });
    w.tap(120, 100);
    assert.ok(w.log.some(l => l === 'use:sofa' || l === 'sit:sofa'), w.log.join());
});

// ── ca13 m6: a far tap on a person talks on arrival, not on a second tap ──
test('far NPC tap: the walk ends in reach and she is talked to, once', () => {
    const player = { x: 100, y: 100 };
    const graham = npc('graham', 220, 100, { depth: 50 });
    const w = world({ player, npcs: [graham] });
    w.ovr.out.add('graham');
    w.tap(220, 100);
    assert.ok(walkedTo(w.log), 'walks first: ' + w.log.join());
    assert.equal(w.pendingNpcTalk.get()?.obj, graham, 'her talk is waiting on the walk');
    assert.ok(!w.log.includes('talk:graham'), 'nothing opens before arrival');
    w.pendingNpcTalk.update(Date.now());          // still walking
    assert.ok(!w.log.includes('talk:graham'));
    player.x = 200; w.state.moving = false; w.ovr.out.clear();    // arrived in reach
    w.pendingNpcTalk.update(Date.now());
    assert.equal(w.log.filter(l => l === 'talk:graham').length, 1, w.log.join());
    assert.equal(w.pendingNpcTalk.get(), null);
});

test('far NPC tap (E7): a hostile is not walked towards, not talked to and not struck: the toast', () => {
    const player = { x: 100, y: 100 };
    const guard = npc('guard', 220, 100, { depth: 50 });
    const w = world({ player, npcs: [guard], hostile: ['guard'] });
    w.ovr.out.add('guard');
    w.tap(220, 100);
    assert.deepEqual(w.log, ['toast:guard']);
    assert.equal(w.pendingNpcTalk.get(), null);
    player.x = 200; w.state.moving = false; w.ovr.out.clear();    // arrived in reach
    w.pendingNpcTalk.update(Date.now());
    assert.ok(!w.log.includes('talk:guard'), w.log.join());
    assert.equal(w.pendingNpcTalk.get(), null, 'dropped, not waiting');
});

test('far NPC tap: she turns hostile mid-walk and is not struck on arrival', () => {
    const player = { x: 100, y: 100 };
    const guard = npc('guard', 220, 100, { depth: 50 });
    const hostile = [];
    const w = world({ player, npcs: [guard], hostile });
    w.ovr.out.add('guard');
    w.tap(220, 100);
    assert.equal(w.pendingNpcTalk.get()?.obj, guard);
    hostile.push('guard');
    player.x = 200; w.state.moving = false; w.ovr.out.clear();
    w.pendingNpcTalk.update(Date.now());
    assert.ok(!w.log.includes('talk:guard'), w.log.join());
});

test('far NPC tap: she is knocked out mid-walk and is not talked to on arrival', () => {
    const player = { x: 100, y: 100 };
    const graham = npc('graham', 220, 100, { depth: 50 });
    const ko = [];
    const w = world({ player, npcs: [graham], ko });
    w.ovr.out.add('graham');
    w.tap(220, 100);
    assert.equal(w.pendingNpcTalk.get()?.obj, graham);
    ko.push('graham');
    player.x = 200; w.state.moving = false; w.ovr.out.clear();
    w.pendingNpcTalk.update(Date.now());
    assert.ok(!w.log.includes('talk:graham'), w.log.join());
});

test('far NPC tap: she is gone (destroyed or hidden) mid-walk and is not talked to', () => {
    for (const gone of [(n) => { n.active = false; n.scene = undefined; }, (n) => { n.visible = false; }, (n) => { n.active = false; }]) {
        const player = { x: 100, y: 100 };
        const graham = npc('graham', 220, 100, { depth: 50 });
        const w = world({ player, npcs: [graham] });
        w.ovr.out.add('graham');
        w.tap(220, 100);
        assert.equal(w.pendingNpcTalk.get()?.obj, graham);
        gone(graham);
        player.x = 200; w.state.moving = false; w.ovr.out.clear();
        w.pendingNpcTalk.update(Date.now());
        assert.ok(!w.log.includes('talk:graham'), w.log.join());
    }
});

test('far NPC tap: a person in another room is walked towards, never armed to talk', () => {
    const player = { x: 100, y: 100 };
    const graham = npc('graham', 220, 100, { depth: 50 });
    const roomOf = (t) => (t.npcId === 'graham' ? 'r2' : 'r1');
    const w = world({ player, npcs: [graham], roomOf });
    w.ovr.out.add('graham');
    w.tap(220, 100);
    assert.ok(walkedTo(w.log), 'still walks: ' + w.log.join());
    assert.equal(w.pendingNpcTalk.get(), null);
    player.x = 200; w.state.moving = false; w.ovr.out.clear();
    w.pendingNpcTalk.update(Date.now());
    assert.ok(!w.log.includes('talk:graham'), w.log.join());
});

test('far NPC tap: a new tap on the floor drops the pending talk (the scene pointerdown clears it)', () => {
    const player = { x: 100, y: 100 };
    const graham = npc('graham', 220, 100, { depth: 50 });
    const w = world({ player, npcs: [graham] });
    w.ovr.out.add('graham');
    w.tap(220, 100);
    assert.equal(w.pendingNpcTalk.get()?.obj, graham);
    w.tap(40, 160);                               // empty floor, somewhere else
    assert.equal(w.pendingNpcTalk.get(), null, 'the second tap dropped it');
    player.x = 200; w.state.moving = false; w.ovr.out.clear();
    w.pendingNpcTalk.update(Date.now());
    assert.ok(!w.log.includes('talk:graham'), w.log.join());
});

// A display name that differs from the id, so a name taken from npcId fails
const named = (w) => { w.win.npcManager = { getNPC: (id) => ({ displayName: id === 'graham' ? 'Graham Hale' : id }) }; return w; };

test('far NPC tap: ending out of reach says her name, not "it"', () => {
    const player = { x: 100, y: 100 };
    const graham = npc('graham', 220, 100, { depth: 50 });
    const w = named(world({ player, npcs: [graham] }));
    w.ovr.out.add('graham');
    w.tap(220, 100);
    w.state.moving = false;                       // stopped short, her still out of reach
    w.pendingNpcTalk.update(Date.now() + 500);
    assert.ok(w.log.includes("alert:Can't reach Graham Hale from here."), w.log.join());
    assert.ok(!w.log.some(l => l.includes(' it ')), w.log.join());
});

test('far NPC tap: the target beside the feet is not "someone in the way"; a bystander is', () => {
    const player = { x: 100, y: 100 };
    const graham = npc('graham', 120, 100, { depth: 50 });      // a tile from the feet
    const w = named(world({ player, npcs: [graham] }));
    w.ovr.out.add('graham');
    w.pendingNpcTalk.arm(graham, Date.now());
    w.pendingNpcTalk.update(Date.now() + 500);          // stopped short: the one retry step is spent first
    w.state.moving = false;
    w.pendingNpcTalk.update(Date.now() + 1500);         // ...and ends out of reach: the message
    assert.ok(w.log.includes("alert:Can't reach Graham Hale from here."), w.log.join());
    assert.ok(!w.log.some(l => l.includes('in the way')), w.log.join());
    const bystander = npc('sam', 110, 100, { depth: 50 });
    const w2 = world({ player, npcs: [graham, bystander] });
    w2.ovr.out.add('graham');
    w2.pendingNpcTalk.arm(graham, Date.now());
    w2.pendingNpcTalk.update(Date.now() + 500);
    w2.state.moving = false;
    w2.pendingNpcTalk.update(Date.now() + 1500);
    assert.ok(w2.log.includes("alert:Someone's in the way."), w2.log.join());
});

test('far NPC tap: a walk that stalls says "Something\'s in the way."; a bystander makes it "Someone\'s"', () => {
    const player = { x: 100, y: 100 };
    const graham = npc('graham', 220, 100, { depth: 50 });
    const w = world({ player, npcs: [graham] });
    w.ovr.out.add('graham');
    w.tap(220, 100);
    assert.equal(w.pendingNpcTalk.get()?.obj, graham);
    w.pendingNpcTalk.update(Date.now() + 1500);   // on a path, feet still
    assert.equal(w.pendingNpcTalk.get(), null);
    assert.ok(w.log.includes("alert:Something's in the way."), w.log.join());
    assert.ok(!w.log.some(l => l.includes("Can't reach")), w.log.join());
    const bystander = npc('sam', 110, 100, { depth: 50 });
    const w2 = world({ player, npcs: [graham, bystander] });
    w2.ovr.out.add('graham');
    w2.tap(220, 100);
    w2.pendingNpcTalk.update(Date.now() + 1500);
    // The target itself beside the feet is not the blocker: the object wording would say "Someone's"
    const near = npc('graham', 120, 100, { depth: 50 });
    const w3 = world({ player, npcs: [near] });
    w3.ovr.out.add('graham');
    w3.state.moving = true;                       // on a path, feet still
    w3.pendingNpcTalk.arm(near, Date.now());
    w3.pendingNpcTalk.update(Date.now() + 1500);
    assert.ok(w3.log.includes("alert:Something's in the way."), w3.log.join());
    assert.ok(w2.log.includes("alert:Someone's in the way."), w2.log.join());
});

// ── NPC talk reach (plan npc-talk-reach): the watcher's three parts, through the cut game.js source ──
test('npc talk reach 1b: a far tap walks to a stand 22 px from her centre, on the player\'s side, from every side', () => {
    const graham = (x, y) => npc('graham', x, y, { depth: 50 });
    for (const [px, py] of [[300, 100], [100, 300], [-100, 100], [100, -100], [300, 300], [-100, -100], [300, -100], [-100, 300]]) {
        const w = world({ player: { x: px, y: py }, npcs: [graham(100, 100)] });
        w.tap(100, 100);
        const [x, y] = w.log.find(l => l.startsWith('walk:')).slice(5).split(',').map(Number);
        const d = Math.hypot(x - 100, y - 100);
        assert.ok(Math.abs(d - 22) < 1, `from ${px},${py}: stand ${x},${y} is ${d.toFixed(1)} from her`);
        assert.ok(d + 8 <= RANGE + 1e-6, 'a walk that ends 8 px short still ends in reach');
    }
});

test('npc talk reach 1a: in reach while the walk moves, she is talked to at once, the walk stopped, via moving', () => {
    const player = { x: 300, y: 100 };
    const graham = npc('graham', 100, 100, { depth: 50 });
    const w = world({ player, npcs: [graham] });
    let cancelled = 0; w.win.cancelClickToMove = () => { cancelled++; };
    w.tap(100, 100);
    assert.ok(w.pendingNpcTalk.get(), 'armed');
    const t = Date.now();
    w.pendingNpcTalk.update(t + 50);
    assert.ok(!w.log.some(l => l.startsWith('talk:')), 'still far');
    player.x = 125;                                    // 25 px: in reach, the walk still moving
    w.pendingNpcTalk.update(t + 100);
    assert.deepEqual(w.log.filter(l => l.startsWith('talk:')), ['talk:graham']);
    assert.equal(w.state.stopped, 1, 'the walk was stopped first');
    assert.equal(cancelled, 1, 'and an in-flight replan cancelled with it (m1)');
    assert.equal(w.win.__npcTalkVia, 'moving');
    assert.equal(w.pendingNpcTalk.get(), null);
});

test('npc talk reach 1a: a person across a doorway is not talked to while the walk moves', () => {
    const player = { x: 300, y: 100 };
    const graham = npc('graham', 100, 100, { depth: 50 });
    const roomOf = (t) => t.room || 'south';
    const w = world({ player, npcs: [graham], roomOf });
    w.tap(100, 100);
    const far = w.win.rooms.r1.npcSprites[0];
    player.x = 125;
    player.room = 'north';                            // the walk crossed into another room
    w.pendingNpcTalk.update(Date.now() + 100);
    assert.ok(!w.log.some(l => l.startsWith('talk:')), 'no talk through the opening: ' + w.log.join());
    assert.equal(far, graham);
});

test('npc talk reach: a person who starts walking out on the way is dropped, with no talk and no stop', () => {
    const player = { x: 300, y: 100 };
    const graham = npc('graham', 100, 100, { depth: 50 });
    const w = world({ player, npcs: [graham] });
    w.tap(100, 100);
    w.win.npcBehaviorManager = { isWalkingOut: (id) => id === 'graham' };
    player.x = 125;
    w.pendingNpcTalk.update(Date.now() + 100);
    assert.deepEqual(w.log.filter(l => l.startsWith('talk:')), []);
    assert.ok(!w.state.stopped, 'the walk was not stopped for a talk that would do nothing');
    assert.equal(w.pendingNpcTalk.get(), null);
});

test('npc talk reach 1c: a walk that stops 33 px out takes one retry step past the first stand, then talks via retried', () => {
    const player = { x: 133, y: 100 };
    const graham = npc('graham', 100, 100, { depth: 50 });
    const w = world({ player, npcs: [graham] });
    w.deps.lineClear = undefined;
    w.ovr.out.add('graham');                           // 33 px: the first walk ended just out of reach
    w.pendingNpcTalk.arm(graham, Date.now());
    const t = Date.now();
    w.state.moving = false;
    w.pendingNpcTalk.update(t + 100);
    assert.ok(!w.log.some(l => l.startsWith('walk:')), 'the grace period after the last progress has not passed');
    w.pendingNpcTalk.update(t + 400);
    const walks = w.log.filter(l => l.startsWith('walk:'));
    assert.equal(walks.length, 1, w.log.join());
    const [x] = walks[0].slice(5).split(',').map(Number);
    assert.ok(Math.abs(x - 110) < 1, 'aimed 10 px from her centre: ' + walks[0]);
    assert.deepEqual(w.state.moveOpts, { avoidNpcs: true });
    assert.ok(w.win.__npcTalkRetried && w.win.__npcTalkRetried.to, 'the proof hook records it');
    w.state.moving = false; w.state.stopped = 0;
    w.ovr.out.clear(); player.x = 110;
    w.pendingNpcTalk.update(t + 1200);
    assert.deepEqual(w.log.filter(l => l.startsWith('talk:')), ['talk:graham']);
    assert.equal(w.win.__npcTalkVia, 'retried');
});

test('npc talk reach 1c: a desk on the line to her: the retry aims at the nearest in-reach cell with a clear line (nook)', () => {
    const player = { x: 133, y: 100 };
    const graham = npc('graham', 100, 100, { depth: 50 });
    const asked = [];
    const w = world({ player, npcs: [graham], findStand: (target, p, pfm, range, opts) => { asked.push(opts); return { x: 120, y: 80 }; } });
    w.deps.lineClear = undefined;
    // A desk: the straight line to the point past the stand is blocked; the cell round it is clear
    w.win.pathfindingManager = { hasPlayerLineOfSight: (fx, fy, tx, ty) => !(Math.abs(tx - 110) < 1 && Math.abs(ty - 100) < 1) };
    w.ovr.out.add('graham');
    w.pendingNpcTalk.arm(graham, Date.now());
    const t = Date.now();
    w.state.moving = false;
    w.pendingNpcTalk.update(t + 400);
    const walks = w.log.filter(l => l.startsWith('walk:'));
    assert.deepEqual(walks, ['walk:120,80'], w.log.join());
    assert.equal(typeof asked[0].accept, 'function', 'candidates are filtered by a clear line from the feet');
    assert.equal(asked[0].accept({ x: 110, y: 100 }), false);
    assert.equal(asked[0].accept({ x: 120, y: 80 }), true);
    assert.ok(w.win.__npcTalkRetried && w.win.__npcTalkRetried.to.x === 120);
});

test('npc talk reach 1c: the only cell in reach is within 8px of the feet: the walk goes to that cell with a 2px arrival so it moves (nook)', () => {
    const player = { x: 133, y: 100 };
    const graham = npc('graham', 100, 100, { depth: 50 });
    const w = world({ player, npcs: [graham], findStand: () => ({ x: 130, y: 96 }) });
    w.win.pathfindingManager = { hasPlayerLineOfSight: (fx, fy, tx, ty) => !(Math.abs(tx - 110) < 1 && Math.abs(ty - 100) < 1) };
    w.ovr.out.add('graham');
    w.pendingNpcTalk.arm(graham, Date.now());
    w.state.moving = false;
    w.pendingNpcTalk.update(Date.now() + 400);
    // feet (133,100) to cell (130,96) is 5px: the cell itself, with the 8px arrival slack cut to 2
    assert.deepEqual(w.log.filter(l => l.startsWith('walk:')), ['walk:130,96'], w.log.join());
    assert.equal(w.state.moveOpts.arrival, 2);
});

test('npc talk reach 1b: a tall-atlas NPC (_reachDy 25) is walked to on her shifted centre, 22px out from it (R2 m5)', () => {
    const player = { x: 100, y: 300 };
    const dagon = npc('dagon', 100, 100, { depth: 50, _reachDy: 25 });
    const w = world({ player, npcs: [dagon] });
    w.tap(100, 100);
    assert.deepEqual(w.log, ['walk:100,147'], w.log.join());   // 100 + 25 + 22; an 80px atlas would aim at 122
    const plain = npc('plain', 100, 100, { depth: 50 });
    const w2 = world({ player: { x: 100, y: 300 }, npcs: [plain] });
    w2.tap(100, 100);
    assert.deepEqual(w2.log, ['walk:100,122']);
});

test('tap pick: a seat under the tap gives way to a far NPC on her figure: the walk goes to her, no sit (seat_hacker)', () => {
    const player = { x: 100, y: 125 };
    const chair = sprite('chair', 90, 90, 20, 20, { depth: 10, seat: true });
    const hacker = npc('hacker', 100, 70, { depth: 50 });
    const w = world({ player, objects: [chair], npcs: [hacker] });
    w.ovr.out.add('hacker');                           // she is far; the chair is in reach
    w.tap(100, 91);                                    // her legs over the chair's top edge
    assert.ok(!w.log.some(l => l.startsWith('sit:')), 'no sit: ' + w.log.join());
    assert.ok(w.log.some(l => l.startsWith('walk:')), 'walks to her: ' + w.log.join());
});

test('npc talk reach 1c: with a desk in the way and no cell with a clear line, no retry step is taken', () => {
    const player = { x: 133, y: 100 };
    const graham = npc('graham', 100, 100, { depth: 50 });
    const w = world({ player, npcs: [graham] });
    w.win.pathfindingManager = { hasPlayerLineOfSight: () => false };
    w.ovr.out.add('graham');
    w.pendingNpcTalk.arm(graham, Date.now());
    w.state.moving = false;
    w.pendingNpcTalk.update(Date.now() + 400);
    assert.deepEqual(w.log.filter(l => l.startsWith('walk:')), []);
});

test('npc talk reach 1c: one retry per tap; the next tap on her retries again; a placement with no step still says so', () => {
    const player = { x: 133, y: 100 };
    const graham = npc('graham', 100, 100, { depth: 50 });
    const w = world({ player, npcs: [graham] });
    w.ovr.out.add('graham');
    w.tap(100, 100);                                   // walkTowardNpc resets the once-per-tap flag
    const t = Date.now();
    w.state.moving = false;
    w.pendingNpcTalk.update(t + 400);                  // the retry
    w.state.moving = false;
    w.pendingNpcTalk.update(t + 1500);                 // no second retry: the message
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 2, 'the tap walk and one retry: ' + w.log.join());
    assert.ok(w.log.some(l => l.startsWith('alert:')), 'still out of reach: ' + w.log.join());
    const before = w.log.filter(l => l.startsWith('walk:')).length;
    w.tap(100, 100);                                   // a second tap on the same person
    w.state.moving = false;
    w.pendingNpcTalk.update(Date.now() + 400);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, before + 2, 'the second tap walks and retries again');
});

test('overlapReachSpan agrees with staticNpcBodyDistSq for a static NPC from four sides', () => {
    const fx = 0, fy = 31;
    const body = { x: 90, y: 110, width: 20, height: 16 };
    const guard = npc('guard', 100, 100, { _staticNpc: true, body });
    const w = world({ player: { x: 0, y: 0, body: { center: { x: 0, y: 31 } } }, npcs: [guard] });
    for (const [sx, sy] of [[100, 40], [100, 200], [20, 100], [190, 100], [20, 40]]) {
        const p = { x: sx, y: sy, body: { center: { x: sx + fx, y: sy + fy } } };
        w.win.player = p;
        const span = w.overlapReachSpan(guard);
        const cx = Math.max(span.left, Math.min(sx, span.right)), cy = Math.max(span.top, Math.min(sy, span.bottom));
        const viaSpan = Math.hypot(sx - cx, sy - cy);
        const viaBody = Math.sqrt(reachMod.staticNpcBodyDistSq ? reachMod.staticNpcBodyDistSq(p, guard) : npcReach.staticNpcBodyDistSq(p, guard));
        assert.ok(Math.abs(viaSpan - viaBody) < 1e-6, `from ${sx},${sy}: span ${viaSpan} vs body ${viaBody}`);
    }
});

// ── Far door tap: pendingDoorUse is the real game.js object, armed by the real handler ──
test('far door 1: a far tap on a shut door walks, arms it, and opens it once the walk stops within 64 px', () => {
    const door = doorAt('door1', 100, 100);
    const w = world({ player: { x: 300, y: 300 }, doors: [door] });
    w.tap(100, 100);
    assert.deepEqual(w.log, ['walk:100,132']);
    assert.equal(w.pendingDoorUse.get()?.obj, door, 'armed');
    w.pendingDoorUse.update(Date.now());
    assert.deepEqual(w.log, ['walk:100,132'], 'still walking: nothing opened');
    w.win.player.x = 100; w.win.player.y = 140; w.state.moving = false;   // stopped 40 px from the door
    w.pendingDoorUse.update(Date.now());
    assert.deepEqual(w.log, ['walk:100,132', 'door:door1']);
    assert.equal(w.pendingDoorUse.get(), null, 'used once');
});

test('far door 2: the overlap hand-over to a door walks only, nothing armed', () => {
    const door = doorAt('door1', 100, 100);
    const w = world({ player: { x: 300, y: 300 }, doors: [door], objects: [copierAt()] });
    w.overlapStoppedShort([door, w.win.rooms.r1.objects.copier]);
    assert.deepEqual(w.log, ['walk:100,132']);
    assert.equal(w.pendingDoorUse.get(), null);
});

test('far door 3: a clear (the scene pointerdown, E, keyboard walking) drops it; another far tap re-arms it', () => {
    const door = doorAt('door1', 100, 100);
    const w = world({ player: { x: 300, y: 300 }, doors: [door] });
    w.tap(100, 100);
    w.pendingDoorUse.clear();
    w.win.player.x = 100; w.win.player.y = 140; w.state.moving = false;
    w.pendingDoorUse.update(Date.now());
    assert.ok(!w.log.includes('door:door1'), 'cleared: nothing opened');
    w.win.player.x = 300; w.win.player.y = 300;
    w.tap(100, 100);
    assert.equal(w.pendingDoorUse.get()?.obj, door);
});

test('far door 4: a door that is open when the walk ends is dropped, not used', () => {
    const door = doorAt('door1', 100, 100);
    const w = world({ player: { x: 300, y: 300 }, doors: [door] });
    w.tap(100, 100);
    door.doorProperties.open = true;
    w.win.player.x = 100; w.win.player.y = 140; w.state.moving = false;
    w.pendingDoorUse.update(Date.now());
    assert.ok(!w.log.includes('door:door1'));
    assert.equal(w.pendingDoorUse.get(), null);
});

test('far door 5: the scene pointerdown in game.js clears pendingDoorUse (source check)', () => {
    const pd = src.slice(src.indexOf("this.input.on('pointerdown'"));
    assert.ok(/pointerdown[\s\S]{0,600}pendingDoorUse\.clear\(\)/.test(pd));
});

test('far door 6: a walk that stops out of reach is dropped after the stopped-short grace, nothing opened', () => {
    const w = world({ player: { x: 300, y: 300 }, doors: [doorAt('door1', 100, 100)] });
    w.tap(100, 100);
    w.win.player.x = 200; w.win.player.y = 200; w.state.moving = false;   // stopped about 140 px away
    const t = Date.now();
    w.pendingDoorUse.update(t);
    w.pendingDoorUse.update(t + 1200);
    assert.ok(!w.log.includes('door:door1'));
    assert.ok(w.log.some(l => l.startsWith('alert:') && l.includes("Can't reach it from here")), 'told it stopped short: ' + w.log.join());
    assert.equal(w.pendingDoorUse.get(), null);
});

test('far door 7: a busy state (an open minigame) drops the use, nothing opened', () => {
    const w = world({ player: { x: 300, y: 300 }, doors: [doorAt('door1', 100, 100)] });
    w.tap(100, 100);
    w.win.MinigameFramework.currentMinigame = {};
    w.win.player.x = 100; w.win.player.y = 140; w.state.moving = false;
    w.pendingDoorUse.update(Date.now());
    assert.ok(!w.log.includes('door:door1'), w.log.join());
    assert.equal(w.pendingDoorUse.get(), null);
});

test('far door 8: a walk that keeps moving without progress is told it is blocked, nothing opened', () => {
    const w = world({ player: { x: 300, y: 300 }, doors: [doorAt('door1', 100, 100)] });
    w.tap(100, 100);
    const t = Date.now();
    w.pendingDoorUse.update(t + 5000);   // still moving, feet unchanged
    assert.ok(w.log.some(l => l.startsWith('alert:') && l.includes("in the way")), w.log.join());
    assert.ok(!w.log.includes('door:door1'));
    assert.equal(w.pendingDoorUse.get(), null);
});

// Backlog row "post_room door from across the lobby" (UX slice 15 R3, 13 Nov): test_access_work's lobby is the
// start room, room_reception at (0,0), 320 x 320, stacking height 256. doors.js puts its south door (to
// post_room) at (48, 288): sharedWallY 256 gives an even grid sum, so the left side, 1.5 tiles in, and y one tile
// above the room's bottom. walkToDoor sends the feet to (48, 272). The feet are the body centre, 31 px below the
// sprite centre (80 px frame, body 18 x 10 at offset 31,66), and the reach is measured from the sprite centre,
// so wherever the walk may end (feet within ARRIVAL_THRESHOLD, 8 px, of the stand) the door is 39-55 px away,
// inside DOOR_INTERACTION_RANGE (64). The reported stop "18 px from the door" is that stand point: the door
// stayed shut because a far door tap only walked then; 70356d54fc (10 Dec) opens it on arrival.
test('far door 8b: test_access_work lobby south door, real numbers: every arrival at the stand opens it', () => {
    const FEET_BELOW_SPRITE = 66 + 10 / 2 - 80 / 2;   // 31
    for (const feetY of [264, 270, 272, 280]) {        // the stand +-8, and the reported 18 px from the door
        const door = doorAt('door_post_room', 48, 288, { originX: 0.5, originY: 0.5,
            doorProperties: { direction: 'south', roomId: 'lobby', connectedRoom: 'post_room', open: false } });
        const w = world({ player: { x: 250, y: 100 }, doors: [door] });   // across the lobby
        w.tap(48, 288);
        assert.deepEqual(w.log, ['walk:48,272'], 'feet to 16 px above the door centre');
        w.win.player.x = 48; w.win.player.y = feetY - FEET_BELOW_SPRITE; w.state.moving = false;
        assert.ok(Math.hypot(0, 288 - w.win.player.y) <= 64, `in reach with feet at y ${feetY}`);
        w.pendingDoorUse.update(Date.now());
        assert.deepEqual(w.log, ['walk:48,272', 'door:door_post_room'], `opened on arrival, feet at y ${feetY}`);
    }
});

// ── Door walks that stop just short (B4, 16 Dec): steer round people, retry once ──
const DOOR_STAND = 'walk:100,132';
const walksTo = (log, w) => log.filter(l => l === w);

test('far door 9: the walk to a door steers round people, as the object and person walks do', () => {
    const w = world({ player: { x: 300, y: 300 }, doors: [doorAt('door1', 100, 100)] });
    w.tap(100, 100);
    assert.equal(w.state.moveOpts?.avoidNpcs, true);
});

test('far door 10: a walk that ends 65 px from a shut door (1 px out of reach) is retried once, and the door is then used', () => {
    const w = world({ player: { x: 300, y: 300 }, doors: [doorAt('door1', 100, 100)] });
    w.tap(100, 100);
    w.win.player.x = 100; w.win.player.y = 165; w.state.moving = false;   // 65 px: reach is 64
    const t = Date.now();
    w.state.moveOpts = null;                                             // the tap walk's options are gone: only the retry's own are read below
    w.pendingDoorUse.update(t + 350);
    assert.equal(walksTo(w.log, DOOR_STAND).length, 2, 'the retry walks to the same stand point: ' + w.log.join());
    assert.equal(w.state.moveOpts?.avoidNpcs, true, 'and the retry walk steers round people too');
    assert.ok(!w.log.some(l => l.startsWith('alert:')), 'no toast while the retry runs');
    assert.ok(w.pendingDoorUse.get(), 'still pending');
    w.win.player.y = 140; w.state.moving = false;                        // the retry got in reach
    w.pendingDoorUse.update(t + 800);
    assert.deepEqual(w.log.filter(l => l.startsWith('door:')), ['door:door1']);
    assert.equal(w.pendingDoorUse.get(), null);
});

test('far door 11: a walk that ends short twice is retried exactly once, then the toast, door shut', () => {
    const w = world({ player: { x: 300, y: 300 }, doors: [doorAt('door1', 100, 100)] });
    w.tap(100, 100);
    w.win.player.x = 100; w.win.player.y = 165; w.state.moving = false;
    const t = Date.now();
    w.pendingDoorUse.update(t + 350);                                    // the one retry
    w.win.player.y = 166; w.state.moving = false;                        // 66 px: still out
    w.pendingDoorUse.update(t + 900);
    w.pendingDoorUse.update(t + 1500);
    assert.equal(walksTo(w.log, DOOR_STAND).length, 2, 'the tap walk and one retry only: ' + w.log.join());
    assert.ok(w.log.some(l => l.startsWith('alert:')), 'told it stopped short: ' + w.log.join());
    assert.ok(!w.log.includes('door:door1'));
    assert.equal(w.pendingDoorUse.get(), null);
});

test('far door 12: a walk that ends more than 96 px out is not retried', () => {
    const w = world({ player: { x: 300, y: 300 }, doors: [doorAt('door1', 100, 100)] });
    w.tap(100, 100);
    w.win.player.x = 100; w.win.player.y = 200; w.state.moving = false;   // 100 px
    const t = Date.now();
    w.pendingDoorUse.update(t + 350);
    w.pendingDoorUse.update(t + 900);
    assert.equal(walksTo(w.log, DOOR_STAND).length, 1, w.log.join());
    assert.ok(w.log.some(l => l.startsWith('alert:')));
});

test('far door 13: another tap before the retry cancels it: no retry, no door use', () => {
    const w = world({ player: { x: 300, y: 300 }, doors: [doorAt('door1', 100, 100)] });
    w.tap(100, 100);
    w.win.player.x = 100; w.win.player.y = 165; w.state.moving = false;
    w.tap(250, 250);                                                     // somewhere else: the scene pointerdown clears the use
    const t = Date.now();
    w.state.moving = false;
    w.pendingDoorUse.update(t + 350);
    w.pendingDoorUse.update(t + 900);
    assert.equal(walksTo(w.log, DOOR_STAND).length, 1, w.log.join());
    assert.ok(!w.log.includes('door:door1'));
    assert.equal(w.pendingDoorUse.get(), null);
});

test('far door 14: a person holding the doorway keeps the door shut: no use while out of reach, and the door interaction refuses once in reach', () => {
    const guard = npc('guard', 100, 150);                                // between the player and the door
    const door = doorAt('door1', 100, 100);
    const w = world({ player: { x: 300, y: 300 }, doors: [door], npcs: [guard] });
    // The door interaction, as a held gate does it: while the guard stands there it refuses and says so
    const attempts = [];
    w.win.handleDoorInteraction = (d) => {
        attempts.push(d.id);
        if (w.win.rooms.r1.npcSprites.includes(guard)) { w.win.gameAlert('The guard holds the door.'); return; }
        w.log.push(`door:${d.id}`);
        d.doorProperties.open = true;
    };
    w.tap(100, 100);
    w.win.player.x = 100; w.win.player.y = 165; w.state.moving = false;  // 65 px, the guard 15 px from the feet
    const t = Date.now();
    w.pendingDoorUse.update(t + 350);                                    // the one retry runs: the guard still stops the feet
    assert.equal(walksTo(w.log, DOOR_STAND).length, 2, 'the tap walk and one retry: ' + w.log.join());
    w.state.moving = false;
    w.pendingDoorUse.update(t + 900);
    w.pendingDoorUse.update(t + 1500);
    // Out of reach all the way: the door is never used, not even to be refused
    assert.deepEqual(attempts, [], 'no door use while out of reach: ' + w.log.join());
    assert.ok(!w.log.some(l => l.startsWith('door:')), 'door stays shut: ' + w.log.join());
    assert.ok(w.log.some(l => l.startsWith('alert:') && l.includes("Someone's in the way")), 'told so: ' + w.log.join());
    assert.equal(w.pendingDoorUse.get(), null);
    // The same guard with the player in reach: the use goes through handleDoorInteraction, which refuses
    w.win.player.x = 300; w.win.player.y = 300;
    w.tap(100, 100);
    w.win.player.x = 100; w.win.player.y = 140; w.state.moving = false; // 40 px: in reach
    w.log.length = 0;
    w.pendingDoorUse.update(Date.now());
    assert.deepEqual(attempts, ['door1'], 'one use, routed through handleDoorInteraction');
    assert.ok(w.log.includes('alert:The guard holds the door.'), 'the refusal shows: ' + w.log.join());
    assert.ok(!w.log.includes('door:door1'), 'no door use logged');
    assert.equal(door.doorProperties.open, false, 'door still shut');
    assert.equal(w.pendingDoorUse.get(), null);
});

test('far door 15: the retry waits out the grace: a walk still at its start at +100 ms is not retried, one at +350 ms is (RETRY_GRACE_MS)', () => {
    const w = world({ player: { x: 100, y: 165 }, doors: [doorAt('door1', 100, 100)] });   // 65 px out, inside the 96 px retry range
    w.tap(100, 100);
    assert.deepEqual(walksTo(w.log, DOOR_STAND).length, 1, 'the tap walk: ' + w.log.join());
    w.state.moving = false;                                              // the path is not found yet: the feet have not moved
    const t = Date.now();
    w.pendingDoorUse.update(t + 100);
    assert.equal(walksTo(w.log, DOOR_STAND).length, 1, 'no second walk inside the grace: ' + w.log.join());
    assert.ok(w.pendingDoorUse.get(), 'still pending');
    assert.ok(!w.log.some(l => l.startsWith('alert:')), 'no toast yet');
    w.pendingDoorUse.update(t + 350);
    assert.equal(walksTo(w.log, DOOR_STAND).length, 2, 'one retry once the grace has passed: ' + w.log.join());
    assert.ok(w.pendingDoorUse.get(), 'still pending');
});

// ── tap on a person: the all-sides stand wiring in walkTowardNpc (R1 m4). Reverting game.js to a plain
// movePlayerToPoint(stand) must fail these ──
function standWorld({ blocked = [], berth = [], lineClear = true, hostile = [], feet = { x: 164, y: 320 }, seatedKeys = [], start = null, roomOf }) {
    const COLS = 60, ROWS = 60, STEP = 8;
    const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
    for (const [x0, y0, x1, y1] of blocked) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y][x] = 1;
    const player = { x: feet.x, y: feet.y };
    const ben = npc('ben', 164, 160, { depth: 80 });
    const w = world({ player, npcs: [ben], hostile, ...(roomOf ? { roomOf } : {}) });
    w.win.pathfindingManager = {
        worldGrid: grid, worldGridBounds: { minX: 0, minY: 0, cols: COLS, rows: ROWS, step: STEP },
        _npcBerthBoxes: () => berth, hasPlayerLineOfSight: () => lineClear,
        findNearestWalkableStartCell: (x, y) => start || ({ x, y }), seatedCellKeys: () => new Set(seatedKeys)
    };
    return { w, ben };
}
const walkTarget = (log) => { const m = log.find(l => l.startsWith('walk:')).slice(5).split(',').map(Number); return { x: m[0], y: m[1] }; };
const NPC_FIGURE = [164, 160];

test('stand wiring: open floor walks to the line stand and the all-sides search stays silent', () => {
    const { w } = standWorld({});
    w.tap(...NPC_FIGURE);
    const t = walkTarget(w.log);
    assert.equal(w.win.__npcStandAllSides.alt, null);
    assert.ok(Math.abs(t.x - 164) <= 1 && Math.abs(t.y - 182) <= 1, `the line stand 22px south of her: ${t.x},${t.y}`);
    assert.ok(!w.state.moveOpts?.arrival, 'default arrival');
});

test('stand wiring: a table on the line moves the walk to an open cell round the table, in range', () => {
    // Table south of her (rows 21-27, cols 8-32): the line stand (row 23) is in it
    const { w } = standWorld({ blocked: [[8, 21, 32, 27]] });
    w.tap(...NPC_FIGURE);
    const t = walkTarget(w.log);
    const alt = w.win.__npcStandAllSides.alt;
    assert.ok(alt, 'the search found a stand');
    assert.deepEqual(t, { x: Math.round(alt.x), y: Math.round(alt.y) }, 'the walk goes to it, not to the line stand');
    assert.notDeepEqual(t, { x: Math.round(w.win.__npcStandAllSides.line.x), y: Math.round(w.win.__npcStandAllSides.line.y) });
    assert.ok(Math.hypot(t.x - 164, t.y - 160) <= 30, 'inside talk range of her');
});

test('stand wiring: a counter with a gap: the 23-30px cell straight across wins, walked with arrival 2', () => {
    // The reviewer's R1 M1 grid: counter rows 21-22 from col 5 to 40; the gap lies at col 41 and beyond
    const { w } = standWorld({ blocked: [[5, 21, 40, 22]] });
    w.tap(...NPC_FIGURE);
    const t = walkTarget(w.log);
    assert.ok(t.y > 182, `a cell south of the counter, not behind it: ${t.x},${t.y}`);
    assert.equal(w.state.moveOpts?.arrival, 2);
});

test('stand wiring: a line stand in her berth with no direct line is searched, with a direct line it is kept', () => {
    const berth = [{ cx1: 17, cy1: 18, cx2: 24, cy2: 24 }];
    const blockedLine = standWorld({ berth, lineClear: false });
    blockedLine.w.tap(...NPC_FIGURE);
    assert.ok(blockedLine.w.win.__npcStandAllSides.alt, 'berth and no line: a stand is searched');
    const clear = standWorld({ berth, lineClear: true });
    clear.w.tap(...NPC_FIGURE);
    assert.equal(clear.w.win.__npcStandAllSides.alt, null);
});

test('stand wiring: a hostile is never walked towards, round a counter or not (E7: the toast only)', () => {
    const { w } = standWorld({ blocked: [[8, 21, 32, 27]], hostile: ['ben'] });
    w.tap(...NPC_FIGURE);
    assert.ok(!w.log.some(l => l.startsWith('walk:')), w.log.join());
    assert.deepEqual(w.log, ['toast:ben']);
});

test('stand wiring: a seated chair cell is never the stand', () => {
    const seatedKeys = [];
    for (let y = 21; y <= 27; y++) for (let x = 8; x <= 32; x++) seatedKeys.push(`${x},${y}`);
    const { w } = standWorld({ blocked: [[8, 21, 32, 27]], seatedKeys });
    w.tap(...NPC_FIGURE);
    const alt = w.win.__npcStandAllSides.alt;
    assert.ok(alt);
    assert.ok(!seatedKeys.includes(`${Math.floor(alt.x / 8)},${Math.floor(alt.y / 8)}`));
});

test('R2 m2 stand wiring: seat cells that are open in the grid are still never the stand (seated passed through)', () => {
    const seatedKeys = [];
    for (let y = 21; y <= 27; y++) for (let x = 8; x <= 32; x++) seatedKeys.push(`${x},${y}`);
    const { w } = standWorld({ seatedKeys });   // no grid block: the line stand (row 23) is open floor but seated
    w.tap(...NPC_FIGURE);
    const alt = w.win.__npcStandAllSides.alt;
    assert.ok(alt, 'the seated line stand is searched, not kept');
    assert.ok(!seatedKeys.includes(`${Math.floor(alt.x / 8)},${Math.floor(alt.y / 8)}`));
});

test('R2 m2 stand wiring: an NPC in another room is not walked round a counter', () => {
    const { w } = standWorld({ blocked: [[8, 21, 32, 27]], roomOf: (t) => (t.npcId ? 'r2' : 'r1') });
    w.tap(...NPC_FIGURE);
    assert.equal(w.win.__npcStandAllSides.alt, null);
});

test('R2 m2 stand wiring: the walk start from the pathfinder steers the stand', () => {
    const west = standWorld({ blocked: [[8, 21, 32, 27]], start: { x: 20, y: 196 } });
    west.w.tap(...NPC_FIGURE);
    const east = standWorld({ blocked: [[8, 21, 32, 27]], start: { x: 300, y: 196 } });
    east.w.tap(...NPC_FIGURE);
    assert.ok(west.w.win.__npcStandAllSides.alt.x < 164, 'west start: west stand');
    assert.ok(east.w.win.__npcStandAllSides.alt.x > 164, 'east start: east stand');
});

// ── B4c: the tap-pick debug record lives behind the test bridge only ──
// The bridge module pulls in browser-only imports, so cut its two real methods out of the source instead
const bridgeSrc = readFileSync(join(js, 'systems/test-bridge/index.js'), 'utf8');
const bridgeMethod = (name) => {
    const at = bridgeSrc.indexOf(`\n    ${name}(`);
    assert.ok(at >= 0, `the bridge defines ${name}`);
    return bridgeSrc.slice(at + 1, blockEnd(bridgeSrc, bridgeSrc.indexOf('{', at)));
};
const makeBridge = () => new Function(`return { ${bridgeMethod('recordTapPick')}, ${bridgeMethod('lastTapPick')} };`)();

test('tap pick record: with the bridge on, a tap fills lastTapPick with the candidates, flags, world point, camera and final list', () => {
    const player = { x: 140, y: 80 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const log_ = sprite('signin_log', 145, 62, 12, 8, { depth: 95 });
    const w = world({ player, objects: [log_], npcs: [sarah] });
    const bridge = makeBridge();
    w.win.__test = bridge;
    assert.equal(bridge.lastTapPick(), null, 'nothing before a tap');
    w.tap(150, 58);                              // her uncovered figure, near the log only
    assert.deepEqual(w.log, ['talk:sarah']);
    const rec = bridge.lastTapPick();
    assert.ok(rec, 'the record is filled');
    assert.equal(rec.worldX, 150);
    assert.equal(rec.worldY, 58);
    assert.equal(rec.pointerX, 150);
    assert.equal(rec.scrollX, 0);
    assert.equal(rec.zoom, 1);
    const byId = Object.fromEntries(rec.candidates.map(c => [c.label, c]));
    assert.equal(byId.sarah.isNpc, true);
    assert.equal(byId.sarah.underTap, true);
    assert.equal(byId.sarah.inBounds, true);
    assert.equal(byId.sarah.leavingNpc, false);
    assert.equal(byId.signin_log.isNpc, false);
    assert.equal(byId.signin_log.onObjectNear, false);
    assert.deepEqual(rec.shown, ['sarah']);
    assert.deepEqual(rec.far, { objects: [], npcs: [] });
});

test('tap pick record: with the bridge off, a tap records nothing and still talks to her', () => {
    const player = { x: 140, y: 80 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const log_ = sprite('signin_log', 145, 62, 12, 8, { depth: 95 });
    const w = world({ player, objects: [log_], npcs: [sarah] });
    assert.equal(w.win.__test, undefined);
    w.tap(150, 58);
    assert.deepEqual(w.log, ['talk:sarah']);
    assert.equal(w.win.__test, undefined, 'no bridge, no global record');
    assert.equal(Object.keys(w.win).some(k => /tappick/i.test(k)), false);
    assert.equal(makeBridge().lastTapPick(), null, 'a fresh bridge starts empty');
});

// ── B4c fix D: the world point of a tap carries the camera zoom ──
// Phaser keeps scroll as the top-left of the unzoomed view; a zoomed camera shows the world from
// scroll + (size - size/zoom)/2, so a screen point maps to scroll + half + (point - half)/zoom.
const zoomCam = (zoom, scrollX, scrollY, width = 400, height = 300) => ({ zoom, scrollX, scrollY, width, height });
const screenOf = (cam, wx, wy) => [(wx - cam.scrollX - cam.width / 2) * cam.zoom + cam.width / 2, (wy - cam.scrollY - cam.height / 2) * cam.zoom + cam.height / 2];

test('B4c D: at zoom 2 a tap on a small item lands on that item (the world point has the zoom term)', () => {
    const player = { x: 250, y: 190 };
    const slip = sprite('slip', 240, 160, 20, 20, { depth: 50 });
    const camera = zoomCam(2, 100, 50);
    const w = world({ player, objects: [slip], camera });
    w.tap(...screenOf(camera, 250, 170));         // the middle of the slip
    assert.deepEqual(w.log, ['use:slip']);
});

test('B4c D: at zoom 2 a tap on an NPC figure talks to her, and the bridge record shows the right world point', () => {
    const player = { x: 150, y: 85 };
    const sarah = npc('sarah', 150, 60, { depth: 80 });
    const camera = zoomCam(2, 20, 10);
    const w = world({ player, npcs: [sarah], camera });
    const bridge = makeBridge();
    w.win.__test = bridge;
    w.tap(...screenOf(camera, 150, 58));
    assert.deepEqual(w.log, ['talk:sarah']);
    const rec = bridge.lastTapPick();
    assert.ok(Math.abs(rec.worldX - 150) < 1e-9 && Math.abs(rec.worldY - 58) < 1e-9, `world point ${rec.worldX},${rec.worldY}`);
    assert.equal(rec.zoom, 2);
});

test('B4c D: at zoom 1 the mapping is unchanged (scroll plus the pointer)', () => {
    const player = { x: 250, y: 190 };
    const slip = sprite('slip', 240, 160, 20, 20, { depth: 50 });
    const camera = zoomCam(1, 100, 50);
    const w = world({ player, objects: [slip], camera });
    w.tap(150, 120);
    assert.deepEqual(w.log, ['use:slip']);
});

// ── B4c fix E: two NPCs, one figure under the tap: the other's empty frame box is not a second choice ──
test('B4c E: a tap on one NPC\'s figure inside another NPC\'s frame box talks to the first, no chooser', () => {
    const player = { x: 162, y: 82 };
    const kwame = npc('kwame', 150, 60, { depth: 80 });
    const oduya = npc('oduya', 175, 60, { depth: 79 });   // her frame (135-215) covers the tap, her figure (165-185) does not
    const w = world({ player, npcs: [kwame, oduya] });
    w.tap(150, 60);
    assert.deepEqual(w.log, ['talk:kwame']);
});

test('B4c E: a tap on both figures (overlapping bodies) still asks', () => {
    const player = { x: 162, y: 82 };
    const kwame = npc('kwame', 150, 60, { depth: 80 });
    const oduya = npc('oduya', 165, 60, { depth: 79 });   // figures 140-160 and 155-175 overlap at 157
    const w = world({ player, npcs: [kwame, oduya] });
    w.tap(157, 60);
    assert.equal(w.log.length, 1);
    assert.match(w.log[0], /^menu:/);
});

// ── far NPC: the walk ends at her, never at a prop beside the stop (m08 Julian, console side) ──
test('far NPC arrival: a tap on the empty part of a far NPC\'s frame over a far prop\'s transparent box walks to the NPC and talks to her, not the prop', () => {
    const player = { x: 300, y: 200 };
    const julian = npc('julian', 150, 60, { depth: 80 });
    const console_ = sprite('console', 100, 20, 40, 40, { depth: 90, shape: () => false });   // its box holds the tap, its pixels do not
    const w = world({ player, objects: [console_], npcs: [julian] });
    w.tap(115, 30);                              // in his frame (110-190), off his figure (140-160), inside the console's box
    assert.equal(w.pendingTapUse.get(), null, 'the prop is not armed for use on arrival');
    assert.equal(w.pendingNpcTalk.get()?.obj, julian, 'his talk is armed on arrival');
    assert.ok(walkedTo(w.log));
});

test('far NPC arrival: the same tap with the prop in reach still goes to the prop (empty part of her frame over it)', () => {
    const player = { x: 120, y: 60 };
    const julian = npc('julian', 150, 60, { depth: 80 });
    const console_ = sprite('console', 100, 20, 40, 40, { depth: 90, shape: () => false });
    const w = world({ player, objects: [console_], npcs: [julian] });
    w.tap(115, 30);
    assert.ok(!w.log.some(l => l.startsWith('walk')), w.log.join());
});

// ── small-object tap slop (tap-pick.js smallObjectSlopPoint, the block before objectsUnderTap) ──
// A 12x12 button, box x 120-132, y 100-112, drawn only inside its box (shape), so the tap's
// distance from the box decides everything
const smallObjectSlopPointAt = (x, y, objs) => tapPick.smallObjectSlopPoint(x, y, objs, { alphaAt: () => 255, exactHit: () => false });
const buttonAt = (extra = {}) => sprite('button', 120, 100, 12, 12, { depth: 20, ...extra });

test('slop (a): a tap 2 px off a small object in reach snaps onto it and uses it, no floor walk', () => {
    const player = { x: 125, y: 125 };
    const w = world({ player, objects: [buttonAt()] });
    w.tap(118, 106);                              // 2 px left of the box
    assert.deepEqual(w.log, ['use:button']);
    assert.ok(!walkedTo(w.log));
});

test('slop (a): from out of reach the 2 px tap walks to the button and arms its use on arrival, not a floor walk to the tap', () => {
    const player = { x: 300, y: 300 };
    const w = world({ player, objects: [buttonAt()] });
    w.tap(118, 106);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'button', 'the pipeline ran on the snapped point: the button is used on arrival');
    assert.equal(w.pendingOverlapWalk.get(), null);
});

test('slop (b): a tap 3 px off the button from in reach is unchanged by the slop: the old in-reach near-tap rule uses it, with no snap', () => {
    const player = { x: 125, y: 125 };
    const w = world({ player, objects: [buttonAt()] });
    w.tap(117, 106);                              // 3 px left of the box: smallObjectSlopPoint gives null
    assert.deepEqual(w.log, ['use:button'], 'what the build without the slop does');
    assert.equal(smallObjectSlopPointAt(117, 106, [w.win.rooms.r1.objects.button]), null);
});

test('slop (b): 3 px off from out of reach is a floor walk to the tap point with nothing armed', () => {
    const player = { x: 300, y: 300 };
    const w = world({ player, objects: [buttonAt()] });
    w.tap(117, 106);
    assert.deepEqual(w.log, ['walk:117,106']);
    assert.equal(w.pendingTapUse.get(), null);
});

test('slop (c): a tap on an NPC figure beside a small object goes to the NPC, not the object', () => {
    const player = { x: 140, y: 80 };
    const marek = npc('marek', 150, 60, { depth: 80 });             // figure x 140-160, y 42-82
    const mug = sprite('mug', 161, 62, 10, 10, { depth: 20 });      // box x 161-171: 1 px right of his figure
    const w = world({ player, objects: [mug], npcs: [marek] });
    w.tap(158, 66);                                                   // his figure; the mug is 3 px away
    assert.deepEqual(w.log, ['talk:marek']);
    // 2 px off the figure's edge is still his (the NPC's own 2 px slop), and it is also in the mug's box
    const w2 = world({ player, objects: [mug], npcs: [marek] });
    w2.tap(161, 66);
    assert.ok(!w2.log.includes('use:mug') || w2.log.includes('talk:marek') || w2.log[0].startsWith('menu:'), w2.log.join());
});

test('slop (c): far from Marek a tap on his figure beside the mug walks to him and arms his talk, not the mug', () => {
    const player = { x: 300, y: 300 };
    const marek = npc('marek', 150, 60, { depth: 80 });
    const mug = sprite('mug', 161, 62, 10, 10, { depth: 20 });
    const w = world({ player, objects: [mug], npcs: [marek] });
    w.tap(158, 66);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingTapUse.get(), null, 'the mug is not armed');
    assert.equal(w.pendingNpcTalk.get()?.obj, marek, 'his talk is armed on arrival');
});

test('slop (d): an exact hit on a large object is not changed by a small object near it', () => {
    const player = { x: 125, y: 125 };
    const desk = sprite('desk', 100, 100, 48, 24, { depth: 10 });
    const w = world({ player, objects: [desk] });
    w.tap(110, 110);
    assert.deepEqual(w.log, ['use:desk']);
    // the same tap with a button 2 px from it: the desk has the tap exactly, so the button is not snapped to
    const w2 = world({ player, objects: [desk, sprite('button', 114, 110, 6, 6, { depth: 20, shape: (lx) => lx >= 4 })] });
    w2.tap(110, 110);
    assert.ok(!w2.log.includes('use:button') || w2.log.includes('use:desk') || w2.log[0].startsWith('menu:'), w2.log.join());
    assert.ok(!w2.log.some(l => l.startsWith('walk')), w2.log.join());
});

// ── far object under a roaming NPC (m02 bed2_pump_dock and the ward nurse) ──
test('handler far-tap: a standing or moving NPC over a dock: the object is walked to, no overlap walk', () => {
    const player = { x: 301, y: 224 };
    const dock = sprite('dock', 276, 28, 22, 70, { depth: 10 });
    const nurse = npc('nurse', 287, 63, { depth: 80 });
    const w = world({ player, objects: [dock], npcs: [nurse] });
    w.tap(287, 63);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.ok(!w.log.some(l => l.startsWith('talk') || l.startsWith('menu')), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj, dock, 'the dock is the far target');
    assert.equal(w.pendingOverlapWalk.get(), null, 'no overlap walk that uses nothing');
    const moving = npc('nurse', 287, 63, { depth: 80, body: { velocity: { x: 20, y: 0 } } });
    const w2 = world({ player: { x: 301, y: 224 }, objects: [dock], npcs: [moving] });
    w2.tap(287, 63);
    assert.equal(w2.pendingTapUse.get()?.obj, dock, 'a walking NPC still yields the dock');
});

test('handler far-tap: arrival with the NPC still covering opens the pick menu, not a silent use', () => {
    const player = { x: 301, y: 224 };
    const dock = sprite('dock', 276, 28, 22, 70, { depth: 10 });
    const nurse = npc('nurse', 287, 63, { depth: 80 });
    const w = world({ player, objects: [dock], npcs: [nurse] });
    w.tap(287, 63);
    assert.equal(w.pendingTapUse.get()?.obj, dock);
    player.x = 287; player.y = 90;
    w.state.moving = false;
    w.pendingTapUse.update(Date.now());
    assert.ok(w.log.some(l => l.startsWith('menu:') && l.includes('nurse') && l.includes('dock')), w.log.join());
    assert.ok(!w.log.includes('use:dock'), w.log.join());
});

test('handler far-tap: arrival after the NPC walked on uses the object', () => {
    const player = { x: 301, y: 224 };
    const dock = sprite('dock', 276, 28, 22, 70, { depth: 10 });
    const nurse = npc('nurse', 287, 63, { depth: 80 });
    const w = world({ player, objects: [dock], npcs: [nurse] });
    w.tap(287, 63);
    nurse.x = 150; nurse.y = 63;
    nurse.getBounds = () => ({ left: 110, top: 23, right: 190, bottom: 103 });
    player.x = 287; player.y = 90;
    w.state.moving = false;
    w.pendingTapUse.update(Date.now());
    assert.ok(w.log.includes('use:dock'), w.log.join());
    assert.ok(!w.log.some(l => l.startsWith('menu:')), w.log.join());
});

test('handler far-tap: the nurse tapped alone (off the dock) still talks', () => {
    const player = { x: 126, y: 71 };
    const dock = sprite('dock', 276, 28, 22, 70, { depth: 10 });
    const nurse = npc('nurse', 150, 63, { depth: 80 });
    const w = world({ player, objects: [dock], npcs: [nurse] });
    w.tap(150, 63);
    assert.deepEqual(w.log, ['talk:nurse']);
});

test('handler far-tap: two far objects plus an NPC keep the overlap walk', () => {
    const player = { x: 300, y: 300 };
    const a = sprite('box_a', 140, 50, 20, 20, { depth: 40 });
    const b = sprite('box_b', 145, 52, 20, 20, { depth: 50 });
    const nurse = npc('nurse', 150, 60, { depth: 80 });
    const w = world({ player, objects: [a, b], npcs: [nurse] });
    w.tap(150, 60);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingTapUse.get(), null, 'two objects: not a sole object use');
    assert.ok(w.pendingOverlapWalk.get(), 'the overlap walk still runs');
});

test('handler far-tap: a near tap is unchanged: NPC in reach talks, object in reach is used', () => {
    const dock = sprite('dock', 276, 28, 22, 70, { depth: 10 });
    const nurseNear = npc('nurse', 287, 63, { depth: 80 });
    const nearNpc = world({ player: { x: 287, y: 90 }, objects: [dock], npcs: [nurseNear] });
    nearNpc.tap(287, 63);
    assert.ok(nearNpc.log.some(l => l.startsWith('menu:') || l === 'talk:nurse'), nearNpc.log.join());
    assert.equal(nearNpc.pendingTapUse.get(), null);
    const crate = sprite('crate', 100, 100, 20, 20, { depth: 10 });
    const farNurse = npc('nurse', 100, 40, { depth: 80 });
    const nearObj = world({ player: { x: 110, y: 125 }, objects: [crate], npcs: [farNurse] });
    nearObj.ovr.out.add('nurse');
    nearObj.tap(110, 110);
    assert.deepEqual(nearObj.log, ['use:crate']);
});

test('handler far-tap: a seated NPC over a login PC talks, and does not walk to the PC', () => {
    const player = { x: 128, y: 220 };
    const omar = npc('omar', 120, 104, { depth: 60, seatChair: { active: true } });
    const pc = sprite('omar_pc', 112, 92, 32, 24, { depth: 50, data: { lockType: 'login' } });
    const w = world({ player, objects: [pc], npcs: [omar] });
    w.tap(120, 100);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingNpcTalk.get()?.obj, omar, 'the seated worker is the target');
    assert.equal(w.pendingTapUse.get(), null);
    assert.ok(!w.log.some(l => l.startsWith('inuse:') || l.startsWith('use:')), w.log.join());
});

test('handler far-tap: a seated NPC in a sit_ animation over a PC also talks', () => {
    const player = { x: 128, y: 220 };
    const omar = npc('omar', 120, 104, { depth: 60, anims: { currentAnim: { key: 'sit_south' } } });
    const pc = sprite('omar_pc', 112, 92, 32, 24, { depth: 50 });
    const w = world({ player, objects: [pc], npcs: [omar] });
    w.tap(120, 100);
    assert.equal(w.pendingNpcTalk.get()?.obj, omar, w.log.join());
    assert.equal(w.pendingTapUse.get(), null);
});

// ── far tap on a covered target that stops short (m02 cov1) ──
const cov1Dock = () => sprite('bed2_pump_dock', 276, 28, 22, 70, { depth: 10 });
const cov1Nurse = () => npc('roaming_ward_nurse', 254, 101, { depth: 80 });   // frame 214,61 80x80
// findClearStandPoint rings only 32 px round the dock origin (back wall); a floor stand
// beside it is further than that, so these two cases feed the retry's accept/walkOf a
// live-like pair: the blocked stand in her body, and a reachable cell to the dock's right
const cov1StandSearch = (cands) => (obj, player, pfm, range, opts) => {
    let best = null, bestWalk = Infinity;
    for (const c of cands) {
        if (opts?.accept && !opts.accept(c)) continue;
        const walk = typeof opts?.walkOf === 'function' ? opts.walkOf(c) : Math.hypot(c.x - player.x, c.y - player.y);
        if (!Number.isFinite(walk) || !(walk < bestWalk)) continue;
        best = { x: c.x, y: c.y };
        bestWalk = walk;
    }
    return best;
};

test('handler cov1: a far tap on the dock under the nurse walks, and a stop short retries once instead of toasting', () => {
    const player = { x: 108, y: 93 };
    const w = world({
        player, objects: [cov1Dock()], npcs: [cov1Nurse()],
        findStand: () => ({ x: 270, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'bed2_pump_dock');
    player.x = 203; player.y = 93; w.state.moving = false;   // cov1: stopped ~89 px short
    const t0 = Date.now();
    w.pendingTapUse.update(t0 + 500);
    assert.ok(!w.log.some(l => l.startsWith('alert:')), 'no toast on the covered stop: ' + w.log.join());
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 2, 'one retry walk: ' + w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'bed2_pump_dock', 'still armed to use on arrival');
    assert.ok(w.win.__overlapStand?.stand, 'the retry records a stand for the live proof');
});

test('handler cov1: the retry walk arriving in reach uses the dock when the nurse has gone', () => {
    const player = { x: 108, y: 93 };
    const nurse = cov1Nurse();
    const w = world({
        player, objects: [cov1Dock()], npcs: [nurse],
        findStand: () => ({ x: 270, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    player.x = 203; player.y = 93; w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    nurse.x = 150; nurse.y = 101;
    nurse.getBounds = () => ({ left: 110, top: 61, right: 190, bottom: 141 });
    player.x = 287; player.y = 90; w.state.moving = false;
    w.pendingTapUse.update(Date.now());
    assert.ok(w.log.includes('use:bed2_pump_dock'), w.log.join());
});

test('handler cov1: a second stop short after the retry keeps the ordinary toast', () => {
    const player = { x: 108, y: 93 };
    const w = world({
        player, objects: [cov1Dock()], npcs: [cov1Nurse()],
        findStand: () => ({ x: 270, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    player.x = 203; player.y = 93; w.state.moving = false;
    const t0 = Date.now();
    w.pendingTapUse.update(t0 + 500);
    w.state.moving = false;
    w.pendingTapUse.update(t0 + 1200);
    assert.ok(w.log.some(l => l.startsWith('alert:')), 'the second stop toasts: ' + w.log.join());
    assert.equal(w.pendingTapUse.get(), null);
});

test('handler cov1: a hostile in the room keeps the toast and does not retry', () => {
    const player = { x: 108, y: 93 };
    const w = world({
        player, objects: [cov1Dock()], npcs: [cov1Nurse()], hostile: ['roaming_ward_nurse'],
        findStand: () => ({ x: 270, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    player.x = 203; player.y = 93; w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 1, 'no retry in a fight: ' + w.log.join());
    assert.ok(w.log.some(l => l.startsWith('alert:')), w.log.join());
});

test('handler: a far tap that stops short with nobody covering still toasts', () => {
    const player = { x: 50, y: 50 };
    const note = sprite('note', 120, 100, 10, 10);
    const w = world({ player, objects: [note] });
    w.tap(125, 105);
    w.state.moving = false;
    const t0 = Date.now();
    w.pendingTapUse.update(t0 + 500);
    w.pendingTapUse.update(t0 + 600);
    assert.deepEqual(w.log.filter(l => l.startsWith('alert:')), ["alert:Can't reach it from here."]);
});

test('handler cov1: arrival after the retry opens the cover menu when the nurse is still on her figure', () => {
    const player = { x: 40, y: 80 };
    const nurse = npc('roaming_ward_nurse', 160, 80, { depth: 80 });   // figure x 150-170, y 62-102
    const dock = sprite('bed2_pump_dock', 154, 70, 12, 20, { depth: 95 });
    const w = world({
        player, objects: [dock], npcs: [nurse],
        findStand: () => ({ x: 160, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(160, 80);                              // on her figure and the dock
    assert.equal(w.pendingTapUse.get()?.obj, dock, w.log.join());
    player.x = 80; player.y = 80; w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 2, 'one retry walk: ' + w.log.join());
    player.x = 160; player.y = 90; w.state.moving = false;   // in reach of the dock and of her
    w.pendingTapUse.update(Date.now());
    assert.ok(w.log.some(l => l.startsWith('menu:')), 'cover menu on arrival: ' + w.log.join());
    assert.ok(!w.log.includes('use:bed2_pump_dock'), 'the dock is not used while she is still there: ' + w.log.join());
});

test('handler cov1: a new tap during the retry walk cancels it, and nothing is used on arrival', () => {
    const player = { x: 108, y: 93 };
    const w = world({
        player, objects: [cov1Dock()], npcs: [cov1Nurse()],
        findStand: () => ({ x: 270, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    player.x = 203; player.y = 93; w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 2, w.log.join());
    w.tap(50, 50);                               // a new tap on empty floor
    assert.equal(w.pendingTapUse.get(), null, 'the retry walk is dropped');
    player.x = 287; player.y = 90; w.state.moving = false;
    w.pendingTapUse.update(Date.now());
    assert.ok(!w.log.includes('use:bed2_pump_dock'), w.log.join());
});

test('handler cov1: a new tap mid-retry gets its own single retry on the next stop short', () => {
    const player = { x: 108, y: 93 };
    const w = world({
        player, objects: [cov1Dock()], npcs: [cov1Nurse()],
        findStand: () => ({ x: 270, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    player.x = 203; player.y = 93; w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    player.x = 108; player.y = 93;
    w.tap(287, 63);                              // new tap: coveredTapRetried is cleared
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'bed2_pump_dock');
    player.x = 203; player.y = 93; w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    assert.ok(!w.log.some(l => l.startsWith('alert:')), 'the new tap retries once: ' + w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'bed2_pump_dock');
});

test('handler cov1: a wall between the feet and the dock keeps the toast and does not retry', () => {
    const player = { x: 108, y: 93 };
    let clear = true;
    const w = world({
        player, objects: [cov1Dock()], npcs: [cov1Nurse()],
        findStand: () => ({ x: 270, y: 110 }),
        wallClear: () => clear
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    clear = false;                               // the first walk found a stand; the retry must refuse
    player.x = 203; player.y = 93; w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 1, 'no retry through a wall: ' + w.log.join());
    assert.ok(w.log.some(l => l.startsWith('alert:')), w.log.join());
});

test('handler cov1: a far tap on a shut door that stops short toasts and does not retry', () => {
    const door = doorAt('door1', 100, 100);
    const w = world({ player: { x: 300, y: 300 }, doors: [door] });
    w.tap(100, 100);
    assert.equal(w.pendingDoorUse.get()?.obj, door, w.log.join());
    w.win.player.x = 200; w.win.player.y = 200; w.state.moving = false;
    const t0 = Date.now();
    w.pendingDoorUse.update(t0 + 500);
    w.pendingDoorUse.update(t0 + 600);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 1, 'doors keep their own path: ' + w.log.join());
    assert.ok(w.log.some(l => l.startsWith('alert:')), w.log.join());
    assert.equal(w.pendingDoorUse.get(), null);
});

test('handler cov1: a covered object in another room is walked to, not armed, and does not retry', () => {
    const player = { x: 108, y: 93 };
    const dock = cov1Dock();
    const w = world({
        player, objects: [dock], npcs: [cov1Nurse()],
        findStand: () => ({ x: 270, y: 110 }),
        roomOf: (t) => (t && t.id === 'bed2_pump_dock' ? 'r2' : 'r1')
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingTapUse.get(), null, 'another room is not used on arrival');
    player.x = 203; player.y = 93; w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 1, 'no covered retry into another room: ' + w.log.join());
    assert.ok(!w.log.includes('use:bed2_pump_dock'), w.log.join());
});

test('handler cov1: the overlap hand-over still toasts on a covered stop short', () => {
    const player = { x: 108, y: 93 };
    const dock = cov1Dock();
    const w = world({
        player, objects: [dock], npcs: [cov1Nurse()],
        findStand: () => ({ x: 270, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.overlapStoppedShort([dock]);
    assert.equal(w.pendingHandoverWalk.get()?.obj, dock, w.log.join());
    player.x = 203; player.y = 93; w.state.moving = false;
    const t0 = Date.now();
    w.pendingHandoverWalk.update(t0 + 500);
    w.pendingHandoverWalk.update(t0 + 600);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 1, 'walkOnly does not retry: ' + w.log.join());
    assert.ok(w.log.some(l => l.startsWith('alert:')), w.log.join());
    assert.ok(!w.log.includes('use:bed2_pump_dock'), w.log.join());
});

test('handler cov1: a walk blocked by the covering nurse retries once onto a reachable stand', () => {
    const player = { x: 108, y: 93 };
    const w = world({
        player, objects: [cov1Dock()], npcs: [cov1Nurse()],
        findStand: () => ({ x: 270, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    w.pendingTapUse.update(Date.now() + 1500);   // on a path, feet still: blocked
    assert.ok(!w.log.some(l => l.startsWith('alert:')), 'no toast on the covered block: ' + w.log.join());
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 2, 'one retry walk: ' + w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'bed2_pump_dock', 'still armed to use on arrival');
});

test('handler cov1: covered, no straight line, a path exists: retry walks to the reachable stand and arms the use', () => {
    const player = {
        x: 108, y: 93,
        body: { center: { x: 108, y: 93 }, halfWidth: 9, halfHeight: 5, width: 18, height: 10 }
    };
    const dock = cov1Dock();
    const nurse = cov1Nurse();
    // Body covers the default stand in front of the dock, so the joint stand is unusable
    // and the retry has to take the object-only fallback (live stand 260,124 sat in her body)
    nurse.body = { enable: true, left: 230, top: 60, right: 290, bottom: 145, center: { x: 254, y: 132 } };
    const w = world({
        player, objects: [dock], npcs: [nurse],
        findStand: cov1StandSearch([{ x: 260, y: 124 }, { x: 310, y: 110 }])
    });
    w.win.pathfindingManager = {
        findNearestWalkableWorldCell: (x, y) => ({ x, y }),
        hasPlayerLineOfSight: () => false,
        getNpcBodyRects: () => [{ left: 230, top: 60, right: 290, bottom: 145 }],
        worldPathfinder: { enableSync() {}, disableSync() {} },
        findWorldPath(sx, sy, ex, ey, cb) {
            // A route round her to a stand on the dock's right (live: x ~300–320, y ~100–125)
            if (ex >= 300 && ey >= 90 && ey <= 130) cb([{ x: 200, y: 110 }, { x: ex, y: ey }]);
            else cb(null);
        }
    };
    w.tap(287, 63);
    player.x = 129; player.y = 103;
    player.body.center = { x: 129, y: 103 };
    w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    assert.ok(!w.log.some(l => l.startsWith('alert:')), 'no toast when a path exists: ' + w.log.join());
    const walks = w.log.filter(l => l.startsWith('walk:'));
    assert.equal(walks.length, 2, 'one retry walk: ' + w.log.join());
    const dest = walks[1].slice(5).split(',').map(Number);
    assert.ok(dest[0] >= 300 && dest[1] >= 90 && dest[1] <= 130, 'retry walks to the reachable stand: ' + walks[1]);
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'bed2_pump_dock', 'still armed to use on arrival');
});

test('handler cov1: covered, no straight line, no path at all: toast', () => {
    const player = {
        x: 108, y: 93,
        body: { center: { x: 108, y: 93 }, halfWidth: 9, halfHeight: 5, width: 18, height: 10 }
    };
    const dock = cov1Dock();
    const nurse = cov1Nurse();
    nurse.body = { enable: true, left: 230, top: 60, right: 290, bottom: 145, center: { x: 254, y: 132 } };
    const w = world({
        player, objects: [dock], npcs: [nurse],
        findStand: cov1StandSearch([{ x: 260, y: 124 }, { x: 310, y: 110 }])
    });
    w.win.pathfindingManager = {
        findNearestWalkableWorldCell: (x, y) => ({ x, y }),
        hasPlayerLineOfSight: () => false,
        getNpcBodyRects: () => [{ left: 230, top: 60, right: 290, bottom: 145 }],
        worldPathfinder: { enableSync() {}, disableSync() {} },
        findWorldPath(sx, sy, ex, ey, cb) { cb(null); }
    };
    w.tap(287, 63);
    player.x = 129; player.y = 103;
    player.body.center = { x: 129, y: 103 };
    w.state.moving = false;
    w.pendingTapUse.update(Date.now() + 500);
    assert.equal(w.log.filter(l => l.startsWith('walk:')).length, 1, 'no retry without a path: ' + w.log.join());
    assert.ok(w.log.some(l => l.startsWith('alert:')), 'toast when no path: ' + w.log.join());
    assert.equal(w.pendingTapUse.get(), null);
});

test('handler cov1: a second block after the retry keeps the ordinary toast', () => {
    const player = { x: 108, y: 93 };
    const w = world({
        player, objects: [cov1Dock()], npcs: [cov1Nurse()],
        findStand: () => ({ x: 270, y: 110 })
    });
    w.win.pathfindingManager = { findNearestWalkableWorldCell: (x, y) => ({ x, y }) };
    w.tap(287, 63);
    const t0 = Date.now();
    w.pendingTapUse.update(t0 + 1500);
    w.pendingTapUse.update(t0 + 3100);           // retry walk also blocked
    assert.ok(w.log.some(l => l.startsWith('alert:')), 'the second block toasts: ' + w.log.join());
    assert.equal(w.pendingTapUse.get(), null);
});

// ── Siobhan's desk (eh_lodge): an NPC not under the tap does not join a pick beside a prop ──
// PC (126,64) 28x23 and keyboard (120,89) 40x15, top-left origins; she sits at (131,96), figure 121..141 x 78..118
const lodgeDesk = (player = { x: 157, y: 78 }) => {
    const pc = sprite('pc', 126, 64, 28, 23, { depth: 108 });
    const dock = sprite('dock', 120, 89, 40, 15, { depth: 109 });
    const siobhan = npc('siobhan', 131, 96, { depth: 100 });
    return { pc, dock, w: world({ player, objects: [pc, dock], npcs: [siobhan] }) };
};
const menuLabels = (w) => (w.state.lastMenu || []).map(c => c.label);

test('handler lodge desk: a tap beside the PC, on no pixel and off her figure, lists the PC and keyboard, not Siobhan', () => {
    const { w } = lodgeDesk();
    w.tap(116, 62);
    assert.deepEqual(menuLabels(w).sort(), ['dock', 'pc']);
});

test('handler lodge desk: a tap on her figure keeps the shared menu with the keyboard over her (D5)', () => {
    const { w } = lodgeDesk();
    w.tap(131, 92);                              // her head, under the keyboard's top edge
    assert.deepEqual(menuLabels(w).sort(), ['dock', 'siobhan']);
});

test('handler lodge desk: a tap within her radial slop but off her figure still lists her with the props', () => {
    const { w } = lodgeDesk();
    w.tap(112, 96);                              // 21 px from her centre, beside the keyboard's end
    assert.deepEqual(menuLabels(w).sort(), ['dock', 'siobhan']);
});

test('handler lodge desk: a tap on bare floor beside her, no prop near it, still talks to her', () => {
    const { w } = lodgeDesk();
    w.tap(150, 125);
    assert.deepEqual(w.log, ['talk:siobhan']);
});

test('handler lodge desk: a far tap on the PC walks to the PC, not to her', () => {
    const { pc, w } = lodgeDesk({ x: 176, y: 160 });
    w.tap(140, 70);
    assert.ok(walkedTo(w.log) && !w.log.some(l => l.startsWith('talk') || l.startsWith('menu')), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj, pc);
});

// ── a walk waiting for someone to move (walk-stops-short) ──
for (const [name, parts, x, seen] of [
    ['an in-reach object', (p) => ({ objects: [sprite('card', p.x + 10, p.y, 8, 8)] }), 114, 'use:card'],
    ['an in-reach door', (p) => ({ doors: [sprite('door', p.x + 20, p.y - 16, 32, 32, { doorProperties: {} })] }), 130, 'door:door'],
    ['an in-reach person', (p) => ({ npcs: [npc('graham', p.x + 24, p.y)] }), 124, 'talk:graham']
]) {
    test(`a tap on ${name} ends a waiting walk, then acts`, () => {
        const player = { x: 100, y: 100 };
        const w = world({ player, ...parts(player) });
        w.win.isWalkWaiting = () => true;
        w.tap(x, 100);
        assert.equal(w.state.stopped, 1, 'the wait was ended');
        assert.ok(w.log.includes(seen), w.log.join());
        assert.ok(!w.log.some(l => l.startsWith('walk:')), w.log.join());
    });
}

test('the press swallowed after a panel close still ends a waiting walk', () => {
    const player = { x: 100, y: 100 };
    const w = world({ player, objects: [sprite('card', player.x + 10, player.y, 8, 8)] });
    let ended = 0;
    w.win.endWaitingWalk = () => ended++;
    globalThis.__panelPressAt = performance.now() - 100;
    globalThis.__minigameClosedAt = performance.now();
    try { w.tap(114, 100); } finally { delete globalThis.__panelPressAt; delete globalThis.__minigameClosedAt; }
    assert.equal(ended, 1);
    assert.deepEqual(w.log, [], 'and is still swallowed');
});

// ── A ground tap in the next room, past a shut door (the real tapThroughShutDoor and pendingDoorUse) ──
// r1 is his room, r2 the one north of it, through a door at (100,116..148); the tap is well inside r2
const NEXT = { x: 100, y: 20 };
const throughWorld = (player, { door = {}, gates = null, ways = [], objects = [], npcs = [], roomOf } = {}) => {
    const d = doorAt('door1', 100, 116, { doorProperties: { direction: 'north', roomId: 'r1', connectedRoom: 'r2', open: false, locked: false, ...door } });
    const w = world({ player, doors: [d, ...ways], objects, npcs, ...(roomOf ? { roomOf } : {}) });
    w.win.roomPositions = { r1: { x: 0, y: 100 }, r2: { x: 0, y: -156 } };
    w.win.roomDimensions = { r1: { widthPx: 320, heightPx: 320 }, r2: { widthPx: 320, heightPx: 288 } };
    if (gates) w.win.doorGates = gates;
    w.win.handleDoorInteraction = () => {
        const o = w.onwardNow();
        w.log.push(o ? `door:door1 onward:${o.to.x},${o.to.y}${o.to.target ? ` target:${o.to.target.id}` : ''}` : 'door:door1');
        w.lastOnward = o?.to ?? null;
    };
    return Object.assign(w, { door: d });
};
const NEAR = () => ({ x: 100, y: 150 });
const FAR = () => ({ x: 300, y: 300 });

test('tap through 1: in reach, the door is used at once with the tapped spot as the onward target, no walk into it', () => {
    const w = throughWorld(NEAR());
    w.tap(NEXT.x, NEXT.y);
    assert.deepEqual(w.log, ['door:door1 onward:100,20']);
    assert.equal(w.onwardNow(), null, 'set only while the door interaction starts');
});

test('tap through 2: from across the room, he walks to the door, uses it on arrival, the spot still in hand', () => {
    const w = throughWorld(FAR());
    w.tap(NEXT.x, NEXT.y);
    assert.equal(w.log.length, 1);
    assert.ok(w.log[0].startsWith('walk:100,') && w.log[0] !== 'walk:100,20', w.log.join());
    assert.equal(w.pendingDoorUse.get()?.obj, w.door);
    w.win.player.x = 100; w.win.player.y = 160; w.state.moving = false;
    w.pendingDoorUse.update(Date.now());
    assert.deepEqual(w.log.slice(1), ['door:door1 onward:100,20']);
});

const LEFT_ALONE = [
    ['a locked door', { door: { locked: true } }],
    ['a door of unknown lock state', { door: { locked: undefined } }],
    ['a gate by its fields', { door: { gate: {} } }],
    ['a gate door-gates.js knows', { gates: { isGate: () => true, walkThroughTarget: () => null } }],
    ['a doorway with a gate group', { gates: { groupAtPosition: () => ({}), walkThroughTarget: () => null } }]
];
for (const [what, opts] of LEFT_ALONE) {
    test(`tap through: ${what} is never handed to the door handler, near or far; the tap walks as before`, () => {
        for (const player of [NEAR(), FAR()]) {
            const w = throughWorld(player, opts);
            w.tap(NEXT.x, NEXT.y);
            assert.deepEqual(w.log, ['walk:100,20']);
            assert.equal(w.pendingDoorUse.get(), null);
            w.win.player.x = 100; w.win.player.y = 160; w.state.moving = false;
            w.pendingDoorUse.update(Date.now());
            assert.deepEqual(w.log, ['walk:100,20']);
        }
    });
}

test('tap through: the room already open through another way: the tap walks as before, the door stays shut', () => {
    const open = (from, to) => ({ doorProperties: { roomId: from, connectedRoom: to, direction: 'east', open: true }, active: false, x: -999, y: -999,
        getBounds: () => ({ left: -999, top: -999, right: -998, bottom: -998 }) });
    const w = throughWorld(NEAR(), { ways: [open('r1', 'r3'), open('r3', 'r2')] });
    for (const id of ['r1', 'r2', 'r3']) w.win.rooms[id] = { ...w.win.rooms[id], buildComplete: true };
    w.tap(NEXT.x, NEXT.y);
    assert.deepEqual(w.log, ['walk:100,20']);
});

test('tap through: in reach with a walk under way, the walk is stopped before the door is used', () => {
    const w = throughWorld(NEAR());
    w.state.moving = true;
    w.win.handleDoorInteraction = () => w.log.push(`door:door1 moving:${w.state.moving}`);
    w.tap(NEXT.x, NEXT.y);
    assert.deepEqual(w.log, ['door:door1 moving:false']);
});

test('tap through: the door locked while he walked there: left alone, he walks toward the spot', () => {
    for (const locked of [true, undefined]) {
        const w = throughWorld(FAR());
        w.tap(NEXT.x, NEXT.y);
        w.door.doorProperties.locked = locked;
        w.win.player.x = 100; w.win.player.y = 160; w.state.moving = false;
        w.pendingDoorUse.update(Date.now());
        assert.deepEqual(w.log.slice(1), ['walk:100,20']);
    }
});

// ── A tap on the back wall of his own room (systems/back-wall-tap.js, through the real handler) ──
// r1 as above with a real map: 320 wide from y 100, wall tiles in the top two rows but for the
// two door columns (x 64..128), so the wall strip is y 100..164
const walled = (player) => {
    const w = throughWorld(player);
    const layer = { getTileAt: (c, r) => (r < 2 && c !== 2 && c !== 3 ? { index: 1 } : null) };
    w.win.rooms.r1 = { ...w.win.rooms.r1, position: { x: 0, y: 100 }, map: { width: 10, widthInPixels: 320, heightInPixels: 320 }, wallsLayers: [layer] };
    return w;
};

test('wall tap: the bare wall walks to its foot, not up into the room to the north', () => {
    const w = walled({ x: 200, y: 260 });
    w.tap(220, 130);
    assert.deepEqual(w.log, ['walk:220,172']);
});

test('wall tap: beside a shut door the door is not used, near or far, and no walk to it starts', () => {
    for (const player of [{ x: 100, y: 180 }, { x: 300, y: 380 }]) {
        const w = walled(player);
        w.tap(150, 120);
        assert.deepEqual(w.log, ['walk:150,172']);
        assert.equal(w.pendingDoorUse.get(), null);
    }
});

test('wall tap: past the door column (the doorway) the tap goes through the shut door as before', () => {
    const w = walled({ x: 100, y: 180 });
    w.tap(NEXT.x, NEXT.y);
    assert.deepEqual(w.log, ['door:door1 onward:100,20']);
});

test('wall tap: inside the door gap at wall height the tap is the door\'s, not the wall\'s', () => {
    const w = walled({ x: 100, y: 180 });
    w.tap(96, 130);
    assert.deepEqual(w.log, ['door:door1']); // the door itself: no walk, no spot beyond it
});

test('tap through: off with the walk-in switch', () => {
    const w = throughWorld(NEAR());
    w.win.__doorWalkInOff = true;
    w.tap(NEXT.x, NEXT.y);
    assert.deepEqual(w.log, ['walk:100,20']);
});

// ── A tap on an object (or person) in the next room, past a shut door: through the door, then the far tap ──
// r1 is his room (y >= 116), r2 the room north of the door; the book and the lamp are r2 props
const roomByY = (p) => (p.y < 116 ? 'r2' : 'r1');
const book = () => sprite('book', 96, 10, 16, 16);
const lamp = () => sprite('lamp', 140, 10, 16, 16);
const objWorld = (player, opts = {}) => throughWorld(player, { objects: [book(), lamp()], roomOf: roomByY, ...opts });

test('object tap through 1: in reach of the door, a far object of the next room opens the door with the object as the onward target', () => {
    const w = objWorld(NEAR());
    w.tap(104, 18);
    assert.deepEqual(w.log, ['door:door1 onward:104,18 target:book']);
    assert.equal(w.pendingTapUse.get(), null, 'nothing is armed until he is through');
});

test('object tap through 2: from across the room, walked to the door, the door used on arrival with the object still in hand', () => {
    const w = objWorld(FAR());
    w.tap(104, 18);
    assert.equal(w.log.length, 1);
    assert.ok(w.log[0].startsWith('walk:100,'), w.log.join());
    assert.equal(w.pendingDoorUse.get()?.onward?.target?.id, 'book');
    w.win.player.x = 100; w.win.player.y = 160; w.state.moving = false;
    w.pendingDoorUse.update(Date.now());
    assert.deepEqual(w.log.slice(1), ['door:door1 onward:104,18 target:book']);
});

test('object tap through 3: once through, the object is the ordinary far tap: walked to, used on arrival in reach', () => {
    const w = objWorld(NEAR());
    w.tap(104, 18);
    const target = w.lastOnward.target;
    w.win.player.x = 100; w.win.player.y = 84;     // through the doorway, in r2
    w.useTargetPastDoor(target);
    assert.ok(w.log[1]?.startsWith('walk:'), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj, target);
    const [sx, sy] = w.log[1].slice(5).split(',').map(Number);   // he arrives at the stand point
    w.win.player.x = sx; w.win.player.y = sy; w.state.moving = false;
    w.pendingTapUse.update(Date.now());
    assert.deepEqual(w.log.slice(2), ['use:book']);
});

for (const [what, spoil] of [
    ['gone', (o) => { o.destroyed = true; o.active = false; }],
    ['hidden', (o) => { o.visible = false; }],
    ['no longer interactable', (o) => { o.interactable = false; }]
]) {
    test(`object tap through: an object ${what} by the time he is through is left: no walk, no use`, () => {
        const w = objWorld(NEAR());
        w.tap(104, 18);
        const target = w.lastOnward.target;
        spoil(target);
        w.win.player.x = 100; w.win.player.y = 84;
        w.useTargetPastDoor(target);
        assert.deepEqual(w.log, ['door:door1 onward:104,18 target:book']);
        assert.equal(w.pendingTapUse.get(), null);
    });
}

test('object tap through: a gate leaves the far object as before (walked towards, not used, door untouched)', () => {
    for (const opts of [{ door: { gate: {} } }, { gates: { isGate: () => true, walkThroughTarget: () => null } }]) {
        for (const player of [NEAR(), FAR()]) {
            const w = objWorld(player, opts);
            w.tap(104, 18);
            assert.equal(w.log.length, 1, w.log.join());
            assert.ok(w.log[0].startsWith('walk:'), w.log.join());
            assert.equal(w.pendingTapUse.get(), null);
            assert.equal(w.pendingDoorUse.get(), null);
        }
    }
});

// Item 8: a tap on an object or person past a LOCKED door is a tap on that door: its lock message or screen
const PAST_LOCKED = [
    ['object', {}, [104, 18]],
    ['person', { objects: [], npcs: [npc('nina', 104, 30)] }, [104, 30]]
];
for (const [kind, extra, at] of PAST_LOCKED) {
    for (const locked of [true, undefined]) {
        test(`${kind} past a locked door (locked: ${locked}), in reach of the door: the door's own tap at once, nothing onward`, () => {
            const w = objWorld(NEAR(), { ...extra, door: { locked } });
            w.tap(...at);
            assert.deepEqual(w.log, ['door:door1']);
            assert.equal(w.pendingTapUse.get(), null);
            assert.equal(w.pendingNpcTalk.get(), null);
            assert.equal(w.pendingDoorUse.get(), null);
        });
        test(`${kind} past a locked door (locked: ${locked}), far: walked to the door, its own tap there, nothing used even once unlocked`, () => {
            const w = objWorld(FAR(), { ...extra, door: { locked } });
            w.tap(...at);
            assert.equal(w.log.length, 1, w.log.join());
            assert.ok(w.log[0].startsWith('walk:100,'), w.log.join());
            assert.equal(w.pendingDoorUse.get()?.obj, w.door);
            assert.equal(w.pendingDoorUse.get()?.onward ?? null, null);
            w.win.player.x = 100; w.win.player.y = 160; w.state.moving = false;
            w.pendingDoorUse.update(Date.now());
            assert.deepEqual(w.log.slice(1), ['door:door1']);
            // unlocked and opened from the lock screen: still nothing walked on to or used
            Object.assign(w.door.doorProperties, { locked: false, open: true });
            w.win.player.y = 84;
            for (const p of [w.pendingDoorUse, w.pendingTapUse, w.pendingNpcTalk]) p.update(Date.now() + 2000);
            assert.deepEqual(w.log.slice(1), ['door:door1']);
        });
    }
}

test('a floor tap past a locked door still walks as before (item 8 is for targets only)', () => {
    for (const player of [NEAR(), FAR()]) {
        const w = objWorld(player, { door: { locked: true } });
        w.tap(200, 40);
        assert.deepEqual(w.log, ['walk:200,40']);
        assert.equal(w.pendingDoorUse.get(), null);
    }
});

// R1 minor 3: a long shared wall with a locked door at one end. A target well along the wall from it is not "just
// past" that door: no walk to it and no lock screen, the tap walks toward the target as before item 8
for (const [kind, extra, at] of [
    ['tall cabinet', { objects: [sprite('cab', 276, 0, 16, 120)] }, [284, 60]],
    ['person', { objects: [], npcs: [npc('nina', 284, 30)] }, [284, 30]]
]) {
    test(`a ${kind} far along the wall from a locked door: no lock screen, walked toward as before`, () => {
        for (const player of [NEAR(), FAR()]) {
            const w = objWorld(player, { ...extra, door: { locked: true } });
            w.tap(...at);
            assert.ok(!w.log.some(l => l.startsWith('door:')), w.log.join());
            assert.equal(w.pendingDoorUse.get(), null);
            assert.ok(w.log.some(l => l.startsWith('walk:')), w.log.join());
            assert.equal(w.pendingTapUse.get(), null);
            assert.equal(w.pendingNpcTalk.get(), null);
        }
    });
}

test('a target past a locked door that leads to another room than the target\'s: not that door', () => {
    const w = objWorld(NEAR(), { door: { locked: true }, roomOf: (p) => (p.id === 'book' ? 'r3' : roomByY(p)) });
    w.tap(104, 18);
    assert.ok(!w.log.some(l => l.startsWith('door:')), w.log.join());
});

test('an unlocked door far along the wall from the target is still the way there', () => {
    const w = objWorld(NEAR(), { objects: [sprite('cab', 276, 0, 16, 120)] });
    w.tap(284, 60);
    assert.deepEqual(w.log, ['door:door1 onward:284,60 target:cab']);
});

// Item 5: an object or person past an ALREADY OPEN door: walked to and used once, from its own room only
const openWorld = (player, opts = {}) => {
    const w = objWorld(player, { door: { open: true }, roomOf: (p) => p.room || roomByY(p), ...opts });
    w.win.rooms.r1.buildComplete = true;
    w.win.rooms.r2 = { buildComplete: true };
    return w;
};
const arrive = (w) => {
    const walk = w.log.filter(l => l.startsWith('walk:')).pop();
    const [x, y] = walk.slice(5).split(',').map(Number);
    Object.assign(w.win.player, { x, y });
    w.state.moving = false;
};
// How long a second tap at one screen spot counts as a repeat (game.js repeatsFarTap)
const SAME_SPOT_MS = 500;
const laterBy = (ms, fn) => {
    const real = Date.now;
    Date.now = () => real() + ms;
    try { return fn(); } finally { Date.now = real; }
};

test('object past an open door, far: walked to, used once on arrival in its room', () => {
    const w = openWorld(FAR());
    w.tap(104, 18);
    assert.equal(w.log.length, 1, w.log.join());
    assert.ok(w.log[0].startsWith('walk:'), w.log.join());
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'book');
    arrive(w);
    assert.ok(w.win.player.y < 116, 'the stand point is in the object\'s room');
    w.pendingTapUse.update(Date.now());
    w.pendingTapUse.update(Date.now() + 100);
    assert.deepEqual(w.log.slice(1), ['use:book']);
});

test('object past an open door: in reach but with his feet still on his own side, never used', () => {
    const w = openWorld(FAR());
    w.tap(104, 18);
    arrive(w);
    w.win.player.room = 'r1';   // in reach, but feet in his own room (a wall or the doorway between)
    for (const dt of [0, 100, 2000]) w.pendingTapUse.update(Date.now() + dt);
    assert.equal(times(w.log, 'use:book'), 0, w.log.join());
});

test('person past an open door, far: walked to, talked to once on arrival in her room', () => {
    const w = openWorld(FAR(), { objects: [], npcs: [npc('nina', 104, 30)] });
    w.tap(104, 30);
    assert.equal(w.pendingNpcTalk.get()?.obj?.id, 'nina', w.log.join());
    arrive(w);
    w.pendingNpcTalk.update(Date.now());
    assert.equal(times(w.log, 'talk:nina'), 1, w.log.join());
});

// R1 MAJOR 1: she stands just past the open doorway, so the walk ends in talk range on his side. The talk-range
// check is the one a direct tap there uses (it lets talk through an open doorway, never through a wall or shut door)
test('person just past an open doorway, the walk ending in talk range on his side: talked to once, no message', () => {
    const w = openWorld(FAR(), { objects: [], npcs: [npc('nina', 104, 30)] });
    w.tap(104, 30);
    assert.equal(w.pendingNpcTalk.get()?.obj?.id, 'nina', w.log.join());
    arrive(w);
    w.win.player.room = 'r1';   // his feet on his own side, the doorway open between them
    for (const dt of [0, 100, 2000]) w.pendingNpcTalk.update(Date.now() + dt);
    assert.equal(times(w.log, 'talk:nina'), 1, w.log.join());
    assert.ok(!w.log.some(l => l.includes("Can't reach")), w.log.join());
});

test('person past an open door, a wall or shut door between them where the walk ends: not talked to, told so', () => {
    const w = openWorld(FAR(), { objects: [], npcs: [npc('nina', 104, 30)] });
    w.tap(104, 30);
    arrive(w);
    w.win.player.room = 'r1';
    w.ovr.out.add('nina');      // the real range check fails through a wall or a shut door
    for (const dt of [0, 100, 2000, 4000]) w.pendingNpcTalk.update(Date.now() + dt);
    assert.equal(times(w.log, 'talk:nina'), 0, w.log.join());
    assert.ok(w.log.includes("alert:Can't reach nina from here."), w.log.join());
});

test('object past an open door: a later tap, or a minigame, drops the use', () => {
    const w = openWorld(FAR());
    w.tap(104, 18);
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'book', 'armed by the first tap');
    w.tap(300, 400);
    assert.equal(w.pendingTapUse.get(), null);
    const w2 = openWorld(FAR());
    w2.tap(104, 18);
    assert.equal(w2.pendingTapUse.get()?.obj?.id, 'book', 'armed by the first tap');
    w2.win.MinigameFramework.currentMinigame = {};
    arrive(w2);
    w2.pendingTapUse.update(Date.now());
    assert.equal(times(w2.log, 'use:book'), 0);
});

test('object past an open door: gone or hidden before he arrives, nothing is used', () => {
    for (const spoil of [(o) => { o.visible = false; }, (o) => { o.interactable = false; }, (o) => { o.destroyed = true; o.active = false; }]) {
        const w = openWorld(FAR());
        w.tap(104, 18);
        spoil(w.pendingTapUse.get().obj);
        arrive(w);
        w.pendingTapUse.update(Date.now());
        assert.equal(times(w.log, 'use:book'), 0, w.log.join());
    }
});

test('object past an open door: a quick second tap, the camera following him, is a repeat: used once', () => {
    const w = openWorld(FAR());
    w.tap(104, 18);
    const armed = w.pendingTapUse.get();
    w.state.moving = true;
    w.cam.scrollX += -36; w.cam.scrollY += -27;
    w.tap(104, 18);   // the same screen spot, now bare floor
    assert.equal(w.pendingTapUse.get(), armed, w.log.join());
    assert.equal(w.log.length, 1, w.log.join());
    arrive(w);
    w.pendingTapUse.update(Date.now());
    assert.equal(times(w.log, 'use:book'), 1, w.log.join());
});

// Main's "someone holds the way" word (player.js, opts.onPersonBlocks) with a use or talk armed past an open way
for (const [what, opts, spot, pend] of [
    ['object', {}, [104, 18], 'pendingTapUse'],
    ['person', { objects: [], npcs: [npc('nina', 104, 30)] }, [104, 30], 'pendingNpcTalk']]) {
    test(`${what} past an open door: someone holding the way is said once, and nothing follows on arrival`, () => {
        const w = openWorld(FAR(), opts);
        w.tap(...spot);
        assert.ok(w[pend].get(), 'armed');
        w.state.moving = false;
        w.state.moveOpts.onPersonBlocks(true);
        for (const dt of [0, 100, 2000, 4000]) w[pend].update(Date.now() + dt);
        assert.deepEqual(w.log.filter(l => l.startsWith('alert:')), ["alert:Someone's in the way."], w.log.join());
    });
    test(`${what} past an open door: a person merely against him is left to the armed watch, so said once`, () => {
        const w = openWorld(FAR(), opts);
        w.tap(...spot);
        w.state.moveOpts.onPersonBlocks(false);
        assert.ok(w[pend].get(), 'still armed');
        assert.equal(w.log.filter(l => l.startsWith('alert:')).length, 0, w.log.join());
    });
}

// R1 minor 4: the same for a person (openWayTapNow's pendingNpcTalk half)
test('person past an open door: a quick second tap, the camera following him, is a repeat: talked to once', () => {
    const w = openWorld(FAR(), { objects: [], npcs: [npc('nina', 104, 30)] });
    w.tap(104, 30);
    const armed = w.pendingNpcTalk.get();
    assert.equal(armed?.obj?.id, 'nina');
    w.state.moving = true;
    w.cam.scrollX += -44; w.cam.scrollY += -8;
    w.tap(104, 30);   // the same screen spot, now off her frame
    assert.equal(w.pendingNpcTalk.get(), armed, w.log.join());
    assert.equal(w.log.length, 1, w.log.join());
    arrive(w);
    w.pendingNpcTalk.update(Date.now());
    assert.equal(times(w.log, 'talk:nina'), 1, w.log.join());
});

// R1 minor 2: a third quick tap (250 ms gaps) is still a repeat: each repeat tap restarts the window
test('object past an open door: three quick taps 250 ms apart, the camera following him: still used once', () => {
    const w = openWorld(FAR());
    w.tap(104, 18);
    const armed = w.pendingTapUse.get();
    w.state.moving = true;
    w.cam.scrollX += -36; w.cam.scrollY += -27;
    laterBy(250, () => w.tap(104, 18));
    w.cam.scrollX += -36; w.cam.scrollY += -27;
    laterBy(500, () => w.tap(104, 18));
    assert.equal(w.pendingTapUse.get(), armed, w.log.join());
    assert.equal(w.log.length, 1, w.log.join());
    arrive(w);
    w.pendingTapUse.update(Date.now());
    assert.equal(times(w.log, 'use:book'), 1, w.log.join());
});

test('object past an open door: a second tap on it, wherever it is now, uses it once', () => {
    const w = openWorld(FAR());
    w.tap(104, 18);
    w.state.moving = true;
    laterBy(REPEAT_WINDOW_MS + 500, () => w.tap(104, 18));
    arrive(w);
    w.pendingTapUse.update(Date.now());
    w.pendingTapUse.update(Date.now() + 100);
    assert.equal(times(w.log, 'use:book'), 1, w.log.join());
});

// The double-tap fix's residual: a bare-floor tap at the old screen spot long after the first is a new tap
test('object past an open door: a floor tap at the old screen spot well after the first walks there instead', () => {
    const w = openWorld(FAR());
    w.tap(104, 18);
    w.state.moving = true;
    w.cam.scrollX += -36; w.cam.scrollY += -27;
    laterBy(SAME_SPOT_MS + 100, () => w.tap(104, 18));
    assert.equal(w.pendingTapUse.get(), null);
    assert.equal(w.log.at(-1), 'walk:68,-9');
});

test('object tap through: the next room already open another way: the object behaves as before, the door stays shut', () => {
    const open = (from, to) => ({ doorProperties: { roomId: from, connectedRoom: to, direction: 'east', open: true }, active: false, x: -999, y: -999,
        getBounds: () => ({ left: -999, top: -999, right: -998, bottom: -998 }) });
    const w = objWorld(NEAR(), { ways: [open('r1', 'r3'), open('r3', 'r2')] });
    for (const id of ['r1', 'r2', 'r3']) w.win.rooms[id] = { ...w.win.rooms[id], buildComplete: true };
    w.tap(104, 18);
    assert.ok(!w.log.some((l) => l.startsWith('door:')), w.log.join());
});

test('object tap through: a far object of his own room is the ordinary far tap, no door', () => {
    const w = objWorld(FAR(), { objects: [sprite('desk', 100, 200, 16, 16)] });
    w.tap(104, 204);
    assert.equal(w.pendingTapUse.get()?.obj?.id, 'desk');
    assert.ok(!w.log.some((l) => l.startsWith('door:')));
});

test('object tap through: a tap on the top of a tall next-room object over his own wall rows still finds the door by the object', () => {
    // a 16x120 cabinet of r2, well along the wall from the door; the tap on its base lands inside his own room's
    // rect (the rooms share the wall rows), so only the cabinet's middle finds the door
    const cab = sprite('cab', 196, 0, 16, 120);
    const w = throughWorld(NEAR(), { objects: [cab], roomOf: (p) => (p === cab || p.y < 116 ? 'r2' : 'r1') });
    w.tap(204, 110);
    assert.deepEqual(w.log, ['door:door1 onward:204,110 target:cab']);
});

test('person tap through: a far person of the next room past the shut door: the door, then a walk to talk to her', () => {
    const nina = npc('nina', 104, 30);
    const w = throughWorld(NEAR(), { npcs: [nina], roomOf: roomByY });
    w.tap(104, 30);
    assert.deepEqual(w.log, ['door:door1 onward:104,30 target:nina']);
    w.win.player.x = 100; w.win.player.y = 84;
    w.useTargetPastDoor(nina);
    assert.equal(w.pendingNpcTalk.get()?.obj, nina);
});

test('person tap through: a person knocked out by the time he is through is left alone', () => {
    const nina = npc('nina', 104, 30);
    const w = throughWorld(NEAR(), { npcs: [nina], roomOf: roomByY, });
    w.tap(104, 30);
    w.win.npcHostileSystem.isNPCKO = (id) => id === 'nina';
    w.useTargetPastDoor(nina);
    assert.deepEqual(w.log, ['door:door1 onward:104,30 target:nina']);
    assert.equal(w.pendingNpcTalk.get(), null);
});

test('object tap through: every scene tap drops the onward part of an earlier one first', () => {
    const w = objWorld(NEAR());
    let dropped = 0;
    w.win.doorWalkDropOnward = () => dropped++;
    w.tap(300, 400);
    assert.equal(dropped, 1);
});

// ── Two taps past the same shut door (the real walk-in and repeat guard behind a stand-in door handler) ──
const retargetWorld = (opts = {}) => {
    const w = throughWorld(NEAR(), opts);
    const s = { uses: 0, moves: [], clock: 1000, path: 0 };
    const glue = createDoorWalkIn({
        player: () => w.win.player,
        throughPoint: () => ({ x: 100, y: 68 }),
        moveTo: (x, y) => { s.moves.push([x, y]); w.state.serial++; },
        feet: (p) => ({ x: p.x, y: p.y }),
        range: 64,
        serial: () => w.state.serial,
        now: () => s.clock,
        every: () => 0,
        stop: () => {}
    });
    w.win.doorWalkRetarget = (d, to) => glue.retarget(d, to, REPEAT_WINDOW_MS);
    w.win.doorWalkDropOnward = () => glue.dropOnward();
    w.win.cancelClickToMove = () => { s.path++; w.state.serial++; };
    w.win.handleDoorInteraction = (d) => {
        if (isRepeatInteraction(d, s.clock)) return;
        s.uses++;
        glue.begin(d, w.onwardNow().to);
    };
    return Object.assign(w, { s, glue });
};

test('tap through twice inside the repeat window, the door answering afterwards: he walks, to the second spot', () => {
    const w = retargetWorld();
    w.tap(NEXT.x, NEXT.y);
    w.s.clock += REPEAT_WINDOW_MS - 1;
    w.tap(120, 30);
    assert.equal(w.s.uses, 1);
    assert.equal(w.glue.opened(w.door), true, w.glue.last());
    assert.deepEqual(w.glue.carrying()?.to, { x: 120, y: 30 });
});

test('tap through, a move and a second tap inside the repeat window: the second tap is not lost', () => {
    const w = retargetWorld();
    w.tap(NEXT.x, NEXT.y);
    w.state.serial++;                 // an arrow-key tap
    w.s.clock += REPEAT_WINDOW_MS - 1;
    w.tap(120, 30);
    assert.equal(w.glue.opened(w.door), true, w.glue.last());
    assert.deepEqual(w.glue.carrying()?.to, { x: 120, y: 30 });
});

test('tap through again after the window: the door is used again', () => {
    const w = retargetWorld();
    w.tap(NEXT.x, NEXT.y);
    w.s.clock += REPEAT_WINDOW_MS;
    w.tap(120, 30);
    assert.equal(w.s.uses, 2);
    assert.deepEqual(w.glue.get().onward, { x: 120, y: 30 });
});

test('tap through: a walk-in stuck opening after a failed open does not swallow a later tap', () => {
    const w = retargetWorld();
    w.tap(NEXT.x, NEXT.y);
    w.glue.opening(w.door);
    w.s.clock += 20000;
    w.tap(NEXT.x, NEXT.y);
    assert.equal(w.s.uses, 2);
});

test('object tap through: a second object tap past the same door while the first is pending retargets to it', () => {
    const w = retargetWorld({ objects: [book(), lamp()], roomOf: roomByY });
    w.tap(104, 18);
    w.s.clock += REPEAT_WINDOW_MS - 1;
    w.tap(148, 18);
    assert.equal(w.s.uses, 1);
    assert.equal(w.glue.get().onward.target.id, 'lamp');
    w.glue.cancel();
});

test('object tap through, far: a second object tap on the way to the door retargets the pending door use', () => {
    const w = objWorld(FAR());
    w.tap(104, 18);
    w.tap(148, 18);
    assert.equal(w.pendingDoorUse.get()?.onward?.target?.id, 'lamp');
});

test('object tap through: a later tap on something in reach (no move) drops the object use; the door is still walked through', () => {
    const desk = sprite('desk', 100, 160, 16, 16);
    const w = retargetWorld({ objects: [book(), desk], roomOf: roomByY });
    w.tap(104, 18);
    w.s.clock += REPEAT_WINDOW_MS;
    w.tap(104, 164);
    assert.ok(w.log.includes('use:desk'), w.log.join());
    assert.equal(w.glue.get().onward, null);
    assert.equal(w.glue.opened(w.door), true);
    assert.equal(w.glue.carrying(), null, 'no onward leg, so no surprise use');
});

test('tap through in reach: a path still being worked out is dropped when its answer arrives', () => {
    const player = readFileSync(join(js, 'core/player.js'), 'utf8');
    const block = (start) => {
        const at = player.indexOf(start);
        assert.ok(at >= 0, `player.js has ${start}`);
        return player.slice(at + start.length, blockEnd(player, player.indexOf('{', at + start.length - 1)));
    };
    // player.js's own cancel and EasyStar answer callback, over one request counter
    const cancel = block('window.cancelClickToMove = ');
    const answer = block('pathfindingManager.findWorldPath(px, py, snappedDest.x, snappedDest.y, ');
    const applied = [];
    const real = new Function('applyPath', `
        let moveSerial = 0, lastMoveTarget, playerPath, playerPathIndex, playerFollowingPath, playerFinalGoal,
            isMoving, targetPoint, holdWalkActive, playerPathRequestId = 1;
        const directWalk = {}, requestId = 1, x = 0, y = 0;
        return { cancel: ${cancel}, answer: ${answer} };`)((path) => applied.push(path));
    real.answer(['before']);
    assert.equal(applied.length, 1, 'the callback applies a path while its request is current');
    const w = retargetWorld();
    w.win.cancelClickToMove = real.cancel;
    w.tap(NEXT.x, NEXT.y);
    real.answer(['old walk']);
    assert.equal(applied.length, 1);
});

test('game.js wires the retarget to the walk-in with the repeat guard window', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/core/game.js', import.meta.url), 'utf8');
    assert.match(src, /window\.doorWalkRetarget = \(door, onward\) => doorWalkIn\.retarget\(door, onward, REPEAT_WINDOW_MS\);/);
    assert.match(src, /import \{ REPEAT_WINDOW_MS \} from '\.\.\/systems\/interaction-repeat\.js';/);
});

// ── Review fixes: the real handler, the real walk-in and the real onward leg together ──
const liveWorld = (opts = {}, { inDoorway = false } = {}) => {
    const w = throughWorld(NEAR(), opts);
    const s = { moves: [], clock: 1000, minigame: false, fns: new Set() };
    const glue = createDoorWalkIn({
        player: () => w.win.player,
        throughPoint: () => ({ x: 100, y: 68 }),
        inDoorway: () => inDoorway,
        moveTo: (x, y) => { s.moves.push([x, y]); w.state.serial++; },
        useOnward: (t) => w.useTargetPastDoor(t),
        feet: (p) => ({ x: p.x, y: p.y }),
        range: 64,
        serial: () => w.state.serial,
        minigameOpen: () => s.minigame,
        now: () => s.clock,
        every: (fn) => { const h = { fn }; s.fns.add(h); return h; },
        stop: (h) => s.fns.delete(h)
    });
    const step = (ms) => { for (let i = 0; i < ms; i += 100) { s.clock += 100; for (const h of [...s.fns]) h.fn(); } };
    w.win.doorWalkDropOnward = () => glue.dropOnward();
    w.win.doorWalkRetarget = (d, to) => glue.retarget(d, to, REPEAT_WINDOW_MS);
    w.win.handleDoorInteraction = (d) => glue.begin(d, w.onwardNow()?.to);
    return Object.assign(w, { s, glue, step });
};

for (const [what, tapXY] of [['a floor tap', [NEXT.x, NEXT.y]], ['an object tap', [104, 18]]]) {
    for (const again of [false, true]) {
        const how = again ? ', after the door itself was tapped again' : '';
        test(`past a shut door, ${what}${how}: a conversation opened by the next tap leaves no walk through`, () => {
            const desk = sprite('desk', 100, 160, 16, 16);
            const w = liveWorld({ objects: [book(), desk], roomOf: roomByY });
            w.tap(tapXY[0], tapXY[1]);
            w.glue.opening(w.door);
            w.step(200);
            if (again) w.glue.begin(w.door);
            w.s.clock += REPEAT_WINDOW_MS;
            w.tap(104, 164);                       // something in reach...
            assert.ok(w.log.includes('use:desk'), w.log.join());
            w.s.minigame = true; w.state.serial++; // ...which opens a conversation
            w.step(300);
            w.glue.opened(w.door);
            w.step(1500);
            w.s.minigame = false;
            w.step(1500);
            assert.deepEqual(w.s.moves, []);
            assert.equal(w.glue.last(), 'other-minigame');
        });
    }
}

for (const [what, kind, opts] of [
    ['an object nearer than the far side of the door', 'obj', {}],
    ['an object tapped inside the doorway zone', 'obj', { inDoorway: true }],
    ['a person nearer than the far side of the door', 'npc', {}]
]) {
    test(`past a shut door, ${what}: through first, then walked to and armed for use`, () => {
        const target = kind === 'npc' ? npc('nina', 126, 86) : sprite('mug', 126, 86, 16, 16);
        const room = { roomOf: (p) => (p === target || p.y < 116 ? 'r2' : 'r1') };
        const w = liveWorld({ ...(kind === 'npc' ? { npcs: [target] } : { objects: [target] }), ...room }, opts);
        const pending = kind === 'npc' ? w.pendingNpcTalk : w.pendingTapUse;
        w.tap(target.x, target.y);
        w.glue.opened(w.door);
        assert.deepEqual(w.s.moves, [[100, 68]], 'walks through');
        assert.equal(pending.get(), null, 'nothing yet, his feet are still in his own room');
        w.win.player.x = 100; w.win.player.y = 68;
        w.step(1000);
        assert.equal(pending.get()?.obj, target);
    });
}

test('person tap through: a person turned hostile by the time he is through is not walked to', () => {
    const nina = npc('nina', 104, 30);
    const w = throughWorld(NEAR(), { npcs: [nina], roomOf: roomByY });
    w.tap(104, 30);
    w.win.npcHostileSystem.isNPCHostile = (id) => id === 'nina';
    w.useTargetPastDoor(nina);
    assert.deepEqual(w.log, ['door:door1 onward:104,30 target:nina']);
    assert.equal(w.pendingNpcTalk.get(), null);
});

// ── The tapped person is who stops the walk through ──
const boxAt = (x, y) => ({ left: x - 10, right: x + 10, top: y - 10, bottom: y + 10, center: { x, y } });
for (const [what, { feetY, outOfReach = false, other = false, blocked = 'nina' }, expect] of [
    ['through the door and in reach: talked to', { feetY: 84 }, 'talk'],
    ['through the door, just out of reach: walked to and armed', { feetY: 84, outOfReach: true }, 'armed'],
    ['still his side, the normal reach rule allows it: talked to', { feetY: 130 }, 'talk'],
    ['still his side, the normal reach rule refuses: as before', { feetY: 130, outOfReach: true }, 'toast'],
    ['someone else is against him too: as before', { feetY: 84, other: true }, 'toast'],
    ['someone else is the one in the way: as before', { feetY: 84, blocked: 'bob' }, 'toast']
]) {
    test(`person tap through, the walk stops against a person, ${what}`, () => {
        const nina = npc('nina', 104, 30), bob = npc('bob', 300, 30);
        const w = throughWorld(NEAR(), { npcs: [nina, bob], roomOf: roomByY });
        let onBlocked = null, handled = null;
        const glue = createDoorWalkIn({
            player: () => w.win.player,
            throughPoint: () => ({ x: 100, y: 68 }),
            moveTo: (x, y, cb) => { onBlocked = cb; w.state.serial++; },
            useOnward: (t) => w.useTargetPastDoor(t),
            useBlocker: (t) => w.useBlockingTarget(t),
            feet: (p) => ({ x: p.x, y: p.y }),
            range: 64,
            serial: () => w.state.serial,
            every: () => 0, stop: () => {}
        });
        w.win.handleDoorInteraction = (d) => glue.begin(d, w.onwardNow()?.to);
        w.tap(104, 30);
        glue.opened(w.door);
        Object.assign(w.win.player, { y: feetY, body: boxAt(100, feetY) });
        nina.body = boxAt(100, blocked === 'nina' ? feetY - 20 : 500);
        bob.body = boxAt(other ? 120 : 100, other ? feetY : blocked === 'bob' ? feetY - 20 : 900);
        nina.y = blocked === 'nina' ? feetY - 20 : feetY + 20;   // within the plain reach distance
        if (outOfReach) w.ovr.out.add('nina');
        const before = w.log.length;
        handled = onBlocked();
        const after = w.log.slice(before);
        assert.equal(handled, expect !== 'toast', after.join());
        assert.equal(glue.carrying(), null);
        assert.equal(glue.last(), expect === 'toast' ? 'onward-blocked' : 'onward');
        assert.equal(after.includes('talk:nina'), expect === 'talk', after.join());
        assert.equal(w.pendingNpcTalk.get()?.obj ?? null, expect === 'armed' ? nina : null);
    });
}

test('game.js wires the blocking person to the walk-in, and says nothing when they are used', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/core/game.js', import.meta.url), 'utf8');
    assert.match(src, /useBlocker: \(target\) => useBlockingTarget\(target\),/);
    assert.match(src, /if \(!onBlocked\?\.\(\)\) window\.gameAlert\?\.\("Someone's in the way\."/);
});

// ── While the tapped thing is on its way through a door: repeat taps and other taps (the real handler,
// walk-in, repeat guard, far-tap walk and pending use; timers run by hand) ──
const carryWorld = (player, opts = {}) => {
    const w = objWorld(player, opts);
    const s = { uses: 0, moves: [], clock: 1000, fns: new Set() };
    const glue = createDoorWalkIn({
        player: () => w.win.player,
        throughPoint: () => ({ x: 100, y: 68 }),
        moveTo: (x, y) => { s.moves.push([x, y]); w.state.serial++; w.state.moving = true; },
        useOnward: (t) => w.useTargetPastDoor(t),
        feet: (p) => ({ x: p.x, y: p.y }),
        range: 64,
        serial: () => w.state.serial,
        isMoving: () => w.state.moving,
        now: () => s.clock,
        every: (fn) => { const h = { fn }; s.fns.add(h); return h; },
        stop: (h) => s.fns.delete(h)
    });
    w.win.doorWalkDropOnward = () => glue.dropOnward();
    w.win.doorWalkRetarget = (d, to) => glue.retarget(d, to, REPEAT_WINDOW_MS);
    w.win.doorWalkHeading = () => glue.heading();
    w.win.doorWalkDoor = () => glue.get()?.door;
    w.win.cancelClickToMove = () => { w.state.serial++; };
    w.win.handleDoorInteraction = (d) => {
        if (isRepeatInteraction(d, s.clock)) return;
        s.uses++;
        glue.begin(d, w.onwardNow()?.to);
    };
    const step = () => { s.clock += 100; for (const h of [...s.fns]) h.fn(); };
    // Through the open door and on to the thing: hand over, walk to the stand point, arrive
    const finish = () => {
        if (!w.door.doorProperties.open) open();
        if (glue.carrying()) {
            Object.assign(w.win.player, { x: 100, y: 68 });
            w.state.moving = false;
            s.clock += 1000; step();
        }
        const walk = w.log.filter(l => l.startsWith('walk:')).pop();
        if (walk) { const [x, y] = walk.slice(5).split(',').map(Number); Object.assign(w.win.player, { x, y }); }
        w.state.moving = false;
        s.clock += 1000;
        w.pendingTapUse.update(s.clock);
        w.pendingNpcTalk.update(s.clock);
    };
    const open = () => { w.door.doorProperties.open = true; assert.equal(glue.opened(w.door), true, glue.last()); };
    return Object.assign(w, { s, glue, step, open, finish });
};
const THINGS = [
    ['object', () => ({}), [104, 18], 'use:book'],
    ['person', () => ({ objects: [], npcs: [npc('nina', 104, 30)] }), [104, 30], 'talk:nina']
];
const STAGES = {
    'door opening, past the repeat window': () => {},
    // feet still in his own room (roomByY), the door already open: the case that lost the use
    'in the doorway, the door open': (w) => { w.open(); w.win.player.y = 120; },
    'through, on the walk to it': (w) => {
        w.open(); Object.assign(w.win.player, { x: 100, y: 68 }); w.state.moving = false; w.s.clock += 1000; w.step();
    }
};
const times = (log, line) => log.filter(l => l === line).length;

for (const [kind, opts, at, used] of THINGS) {
    for (const [stage, reach] of Object.entries(STAGES)) {
        test(`repeat tap on the ${kind}, ${stage}: used once, exactly once`, () => {
            const w = carryWorld(NEAR(), opts());
            w.tap(...at);
            reach(w);
            w.s.clock += REPEAT_WINDOW_MS + 100;
            w.tap(...at);
            assert.equal(w.s.uses, 1, 'the door is not used again');
            w.finish();
            assert.equal(times(w.log, used), 1, w.log.join());
        });
    }
    test(`repeat tap on the ${kind} while walking to the door: the walk and the door use carry on`, () => {
        const w = carryWorld(FAR(), opts());
        w.tap(...at);
        const armed = w.pendingDoorUse.get(), before = [...w.log];
        w.state.moving = true;
        w.tap(...at);
        assert.equal(w.pendingDoorUse.get(), armed);
        assert.deepEqual(w.log, before);
        Object.assign(w.win.player, { x: 100, y: 150 }); w.state.moving = false;
        w.pendingDoorUse.update(Date.now());
        w.finish();
        assert.equal(times(w.log, used), 1, w.log.join());
    });
}

// Live, 22 Dec: a person just inside the room to the south, tapped on the middle of her frame. That point is over
// the wall rows the two rooms share (so inside his own room); her feet are clear of them
test('person just inside the next room, tapped over the shared wall rows: through the door, then to her', () => {
    const nina = npc('nina', 104, 405, { body: { center: { x: 104, y: 432 }, halfHeight: 5 } });
    const south = (player) => {
        const w = throughWorld(player, { objects: [], npcs: [nina], roomOf: (t) => ((t.body?.center.y ?? t.y) > 420 ? 'r2' : 'r1'), door: { direction: 'south' } });
        Object.assign(w.door, { x: 100, y: 372 });
        w.win.roomPositions.r2 = { x: 0, y: 356 };
        return w;
    };
    const near = south({ x: 100, y: 330 });
    near.tap(104, 405);
    assert.deepEqual(near.log, ['door:door1 onward:104,405 target:nina']);
    const far = south({ x: 300, y: 150 });
    far.tap(104, 405);
    assert.equal(far.pendingDoorUse.get()?.onward?.target?.id, 'nina', far.log.join());
});

// The camera follows him (startFollow, no lerp; 150 px/s), so a double tap 300 ms apart at the same screen spot
// lands about 45 world px from the first tap: off a 16 px sign, or out of a person's 80 px frame (live, 22 Dec)
for (const [kind, opts, at, used, drift] of [
    ['object', () => ({}), [104, 18], 'use:book', [-36, -27]],
    ['person', () => ({ objects: [], npcs: [npc('nina', 104, 30)] }), [104, 30], 'talk:nina', [-44, -8]]
]) {
    test(`double tap on the ${kind} past the door, the camera following him between taps: used once`, () => {
        const w = carryWorld(FAR(), opts());
        w.tap(...at);
        const armed = w.pendingDoorUse.get();
        assert.equal(armed?.onward?.target?.id, kind === 'object' ? 'book' : 'nina');
        w.state.moving = true;
        w.cam.scrollX += drift[0]; w.cam.scrollY += drift[1];
        w.tap(...at);   // the same screen spot
        assert.equal(w.pendingDoorUse.get(), armed, w.log.join());
        Object.assign(w.win.player, { x: 100, y: 150 }); w.state.moving = false;
        w.pendingDoorUse.update(Date.now());
        w.finish();
        assert.equal(times(w.log, used), 1, w.log.join());
    });
    // Both clocks move together: the door's (w.s.clock) and Date.now, which the repeat window reads
    test(`quick second tap at the old screen spot on the ${kind} as the door opens, the camera moved, now on bare floor: a repeat, used once`, () => {
        const w = carryWorld(NEAR(), opts());
        w.tap(...at);
        w.cam.scrollX += drift[0]; w.cam.scrollY += drift[1];
        w.s.clock += REPEAT_WINDOW_MS - 100;
        laterBy(REPEAT_WINDOW_MS - 100, () => w.tap(...at));
        assert.equal(w.s.uses, 1, 'the door is not used again');
        w.finish();
        assert.equal(times(w.log, used), 1, w.log.join());
    });
    // Live, 22 Dec: 315 ms apart was past the 300 ms window, and nothing was used
    test(`slow double tap (315 ms) at one screen spot on the ${kind}, the camera moved, now on bare floor: a repeat, used once`, () => {
        const w = carryWorld(NEAR(), opts());
        w.tap(...at);
        w.cam.scrollX += drift[0]; w.cam.scrollY += drift[1];
        w.s.clock += REPEAT_WINDOW_MS + 15;
        laterBy(REPEAT_WINDOW_MS + 15, () => w.tap(...at));
        assert.equal(w.s.uses, 1, 'the door is not used again');
        w.finish();
        assert.equal(times(w.log, used), 1, w.log.join());
    });
    test(`second tap 315 ms later with the finger moved 13 px, past the ${kind}, now on bare floor: a floor tap`, () => {
        const w = carryWorld(NEAR(), opts());
        w.tap(...at);
        w.cam.scrollX += drift[0]; w.cam.scrollY += drift[1];
        w.s.clock += REPEAT_WINDOW_MS + 15;
        laterBy(REPEAT_WINDOW_MS + 15, () => w.tap(at[0] - 13, at[1]));
        assert.deepEqual(w.glue.get()?.onward, { x: at[0] + drift[0] - 13, y: at[1] + drift[1] }, w.glue.last());
        w.finish();
        assert.equal(times(w.log, used), 0, w.log.join());
    });
    test(`slow second tap at the old screen spot past the ${kind} as the door opens, the camera moved, now on bare floor: a floor tap, the ${kind} dropped`, () => {
        const w = carryWorld(NEAR(), opts());
        w.tap(...at);
        w.cam.scrollX += drift[0]; w.cam.scrollY += drift[1];
        w.s.clock += SAME_SPOT_MS + 100;
        laterBy(SAME_SPOT_MS + 100, () => w.tap(...at));
        const floor = { x: at[0] + drift[0], y: at[1] + drift[1] };
        assert.deepEqual(w.glue.get()?.onward, floor, w.glue.last());
        w.finish();
        assert.equal(times(w.log, used), 0, w.log.join());
    });
}

test('double tap: a later tap at the old screen spot that is on another thing now is that thing\'s', () => {
    const w = carryWorld(FAR());
    w.tap(104, 18);
    w.state.moving = true;
    w.cam.scrollX += 44; w.cam.scrollY += 0;   // the lamp (140..156) is under the old screen spot now
    w.tap(104, 18);
    assert.equal(w.pendingDoorUse.get()?.onward?.target?.id, 'lamp', w.log.join());
});

// Item 2 of the live run: A, then B before the door opens. With B tapped where it is on screen now, B is used
for (const [stage, player] of [['walking to the door', FAR], ['door opening', NEAR]]) {
    test(`tap A then B (where B is on screen now), ${stage}: only B is used`, () => {
        const w = carryWorld(player());
        w.tap(104, 18);
        w.state.moving = stage === 'walking to the door';
        w.cam.scrollX += -36; w.cam.scrollY += -27;
        w.s.clock += REPEAT_WINDOW_MS + 100;
        w.tap(148 + 36, 18 + 27);   // the lamp's screen spot under the moved camera
        if (stage === 'walking to the door') {
            assert.equal(w.pendingDoorUse.get()?.onward?.target?.id, 'lamp', w.log.join());
            Object.assign(w.win.player, { x: 100, y: 150 }); w.state.moving = false;
            w.pendingDoorUse.update(Date.now());
        }
        w.finish();
        assert.equal(times(w.log, 'use:lamp'), 1, w.log.join());
        assert.equal(times(w.log, 'use:book'), 0, w.log.join());
    });
}

test('on its way: a tap on a different thing still replaces the request', () => {
    const w = carryWorld(NEAR());
    w.tap(104, 18);
    STAGES['in the doorway, the door open'](w);
    w.tap(148, 18);
    assert.equal(w.glue.carrying(), null);
    w.finish();
    assert.equal(times(w.log, 'use:book'), 0, w.log.join());
    assert.ok(w.log.some(l => l.startsWith('walk:')), w.log.join());
});

for (const [what, depth, at] of [['drawn above it', 5, [124, 20]],['under the empty part of her frame', -1, [130, 50]]]) {
    test(`on its way: another far thing ${what}, away from the first tap, is not taken for a repeat`, () => {
        const nina = npc('nina', 104, 30, { depth: 0 });
        const cup = sprite('cup', at[0] - 4, at[1] - 4, 8, 8, { depth });
        const w = carryWorld(NEAR(), { objects: [cup], npcs: [nina] });
        w.tap(104, 30);
        STAGES['in the doorway, the door open'](w);
        w.tap(...at);
        assert.equal(w.glue.carrying(), null, w.log.join());
    });
}

// Within half a tile of the first tap: another thing's own pixels, off her figure, on the empty part of her frame
test('on its way: a tap on a thing drawn under her empty frame, beside the first tap, is not a repeat', () => {
    const nina = npc('nina', 104, 30, { depth: 0 });   // figure x 94..114
    const cup = sprite('cup', 116, 26, 8, 8, { depth: -1 });
    const w = carryWorld(NEAR(), { objects: [cup], npcs: [nina] });
    w.tap(104, 30);
    STAGES['in the doorway, the door open'](w);
    w.tap(118, 30);
    assert.equal(w.glue.carrying(), null, w.log.join());
    w.finish();
    assert.equal(times(w.log, 'talk:nina'), 0, w.log.join());
});

// The second tap lands on the book and on another thing over or under it, 6 px from the first
for (const [what, other, repeat] of [
    ['out of reach and drawn above', () => sprite('cup', 108, 14, 8, 8, { depth: 5 }), true],
    ['in reach and drawn under', () => sprite('tall', 96, 22, 16, 180, { depth: -1 }), false]
]) {
    test(`on its way: the same place with a thing ${what} is ${repeat ? 'still' : 'not'} a repeat`, () => {
        const b = book();
        const w = carryWorld(NEAR(), { objects: [b] });
        w.tap(104, 18);
        w.win.rooms.r1.objects.other = other();   // added after the first tap, so that tap is surely the book's
        STAGES['in the doorway, the door open'](w);
        assert.equal(w.glue.carrying()?.to.target, b, 'the first tap took the book');
        w.tap(110, repeat ? 18 : 24);
        assert.equal(!!w.glue.carrying(), repeat, w.log.join());
    });
}

// A tap on the empty part of the person's frame, over a door: another door gets it; the one she waits behind does not
const overDoor = (player) => {
    const nina = npc('nina', 104, 80);   // frame x 64..144, y 40..120; figure x 94..114
    const other = doorAt('door2', 120, 56, { doorProperties: { direction: 'north', roomId: 'r1', connectedRoom: 'r3', open: false, locked: true } });
    const w = carryWorld(player, { objects: [], npcs: [nina] });
    w.win.rooms.r1.doorSprites.push(other);
    w.tap(104, 80);
    return Object.assign(w, { other });
};
test('on its way: her empty frame over another door gives the tap to that door', () => {
    const w = overDoor(NEAR());
    assert.equal(w.s.uses, 1);
    w.s.clock += REPEAT_WINDOW_MS + 100;
    w.tap(130, 75);
    assert.equal(w.glue.get()?.onward ?? null, null, 'the far person is given up');
    assert.equal(w.pendingDoorUse.get()?.obj, w.other, w.log.join());
});
for (const [stage, player] of [['door opening', NEAR], ['walking to the door', FAR]]) {
    test(`on its way, ${stage}: her empty frame over the door she waits behind is still a repeat`, () => {
        const w = overDoor(player());
        const before = [...w.log], armed = w.pendingDoorUse.get();
        w.s.clock += REPEAT_WINDOW_MS + 100;
        w.tap(125, 118);
        assert.deepEqual(w.log, before);
        assert.equal(w.pendingDoorUse.get(), armed);
        assert.equal((armed?.onward ?? w.glue.get()?.onward)?.target?.npcId, 'nina');
    });
}

test('on its way: a door that failed to open does not swallow later taps for long', () => {
    const w = carryWorld(NEAR());
    w.tap(104, 18);
    w.glue.opening(w.door);
    w.s.clock += 8000;
    w.tap(104, 18);
    assert.equal(w.s.uses, 2);
});

// ── keepsTap: a flagged NPC in front of an object keeps a tap on her own figure (m08 Nightshade at the lockers) ──
function keepsTapWorld({ player, flagged = true, hostile = [], ko = [], boardDepth = 10 } = {}) {
    const sarah = npc('sarah', 128, 41, { depth: 81 });
    const board = sprite('board', 110, 20, 40, 40, { depth: boardDepth });
    const w = world({ player, objects: [board], npcs: [sarah], hostile, ko });
    w.win.npcManager = { getNPC: (id) => ({ displayName: id, keepsTap: flagged && id === 'sarah' }) };
    return { w, sarah, board };
}

test('handler keepsTap: both far, a tap on her head walks to her and talks on arrival, never the object', () => {
    const player = { x: 150, y: 200 };
    const { w, sarah } = keepsTapWorld({ player });
    w.tap(128, 30);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingNpcTalk.get()?.obj, sarah, 'she is the walk target');
    assert.equal(w.pendingTapUse.get(), null, 'the board is not armed');
    assert.equal(w.pendingOverlapWalk.get(), null);
    player.x = 128; player.y = 70;
    w.state.moving = false;
    w.pendingNpcTalk.update(Date.now());
    assert.ok(w.log.includes('talk:sarah'), w.log.join());
    assert.ok(!w.log.some(l => l.startsWith('use:') || l.startsWith('menu:')), w.log.join());
});

test('handler keepsTap: the unflagged twin keeps the default, the object is walked to', () => {
    const { w, board } = keepsTapWorld({ player: { x: 150, y: 200 }, flagged: false });
    w.tap(128, 30);
    assert.equal(w.pendingTapUse.get()?.obj, board);
    assert.equal(w.pendingNpcTalk.get(), null);
});

test('handler keepsTap: object in reach, NPC far: the tap walks to her, and the arrival talks', () => {
    const player = { x: 128, y: 60 };
    const { w, sarah } = keepsTapWorld({ player });
    w.ovr.out.add('sarah');
    w.tap(128, 30);
    assert.ok(!w.log.some(l => l.startsWith('use:') || l.startsWith('menu:')), w.log.join());
    assert.equal(w.pendingNpcTalk.get()?.obj, sarah);
    w.ovr.out.delete('sarah');
    w.state.moving = false;
    w.pendingNpcTalk.update(Date.now());
    assert.ok(w.log.includes('talk:sarah'), w.log.join());
    assert.ok(!w.log.includes('use:board'), w.log.join());
});

test('handler keepsTap: object in reach, NPC far, unflagged: the object is used at once (default unchanged)', () => {
    const { w } = keepsTapWorld({ player: { x: 128, y: 60 }, flagged: false });
    w.ovr.out.add('sarah');
    w.tap(128, 30);
    assert.deepEqual(w.log, ['use:board']);
});

test('handler keepsTap: both in reach, a tap on her figure talks with no menu; unflagged still asks', () => {
    const { w } = keepsTapWorld({ player: { x: 128, y: 60 } });
    w.tap(128, 30);
    assert.deepEqual(w.log, ['talk:sarah']);
    const t = keepsTapWorld({ player: { x: 128, y: 60 }, flagged: false });
    t.w.tap(128, 30);
    assert.ok(t.w.log.some(l => l.startsWith('menu:')), t.w.log.join());
});

test('handler keepsTap: a see-through pixel beside her, or an object drawn above her, stays the object\'s', () => {
    const { w, board } = keepsTapWorld({ player: { x: 150, y: 200 } });
    w.tap(145, 30);                               // on the board, off her figure (inside her frame box)
    assert.equal(w.pendingTapUse.get()?.obj, board);
    assert.equal(w.pendingNpcTalk.get(), null);
    const t = keepsTapWorld({ player: { x: 150, y: 200 }, boardDepth: 90 });
    t.w.tap(128, 30);
    assert.equal(t.w.pendingTapUse.get()?.obj, t.board);
    assert.equal(t.w.pendingNpcTalk.get(), null);
});

test('handler keepsTap: hostile or knocked out, the flag is ignored and a tap never strikes', () => {
    for (const opts of [{ hostile: ['sarah'] }, { ko: ['sarah'] }]) {
        const { w } = keepsTapWorld({ player: { x: 150, y: 200 }, ...opts });
        w.tap(128, 30);
        assert.ok(!w.log.some(l => l.startsWith('talk:')), w.log.join());
        assert.equal(w.pendingNpcTalk.get(), null, JSON.stringify(opts));
        assert.equal(w.pendingPunchReach.get(), null, JSON.stringify(opts));
    }
});

// ── people with no conversation: not offering talk takes nothing else away. A mouse click and a finger tap
// reach the same handler; the pointer's wasTouch is the only difference. Neither ever punches (E7). ──
for (const [how, pointer] of [['click', { wasTouch: false }], ['tap', { wasTouch: true }]]) {
    const mute = ({ hostile = [], ko = [], fields = {}, x = 120 } = {}) => {
        const guard = npc('guard', x, 100, { depth: 50, ...fields });
        const w = world({ player: { x: 100, y: 100 }, npcs: [guard], hostile, ko });
        w.win.npcManager = { getNPC: () => ({ id: 'guard', displayName: 'Guard', npcType: 'person' }) };
        globalThis.window = w.win;                       // interaction-reach.js reads the live window
        // as interactions.js does: a hostile is toasted first, then a person with no conversation opens no chat
        w.win.tryInteractWithNPC = (s) => {
            if (hostile.includes(s.npcId) || !reachMod.talkWithoutConversation(s.npcId)) w.log.push(`talk:${s.id}`);
            return true;
        };
        return w;
    };
    const press = (w, x = 120) => { w.tap(x, 100, pointer); return w.log; };

    test(`no conversation, not hostile (${how}): no talk is offered`, () => {
        const w = mute();
        assert.ok(!press(w).some(l => /^(talk|menu|toast)/.test(l)), w.log.join());
    });
    test(`no conversation, far (${how}): no talk walk; plain movement or the object behind takes the tap`, () => {
        const alone = mute({ x: 300 });
        assert.deepEqual(press(alone, 300), ['walk:300,100']);
        assert.ok(!alone.pendingNpcTalk.get(), 'no talk armed');
        const guard = npc('guard', 300, 100, { depth: 50 });
        const w = world({ player: { x: 100, y: 100 }, npcs: [guard], objects: [sprite('pc', 290, 90, 20, 20, { depth: 10 })] });
        w.win.npcManager = { getNPC: () => ({ id: 'guard', npcType: 'person' }) };
        globalThis.window = w.win;
        w.tap(300, 100, pointer);
        assert.ok(!w.pendingNpcTalk.get(), 'no talk armed');
        assert.equal(w.pendingTapUse.get()?.obj?.id, 'pc', w.log.join());
    });
    test(`no conversation, hostile (${how}): in reach and far, as any hostile`, () => {
        assert.deepEqual(press(mute({ hostile: ['guard'] })), ['talk:guard']);   // tryInteractWithNPC: the toast
        assert.deepEqual(press(mute({ hostile: ['guard'], x: 300 }), 300), ['toast:guard']);
    });
    test(`no conversation, turns hostile later (${how})`, () => {
        const hostile = [];
        const w = mute({ hostile });
        assert.ok(!press(w).some(l => l.startsWith('talk')), w.log.join());
        hostile.push('guard');
        w.log.length = 0;
        w.state.moving = false;
        assert.deepEqual(press(w), ['talk:guard']);
    });
    test(`no conversation, knocked out (${how}): not a talk target, as before`, () => {
        const w = mute({ ko: ['guard'] });
        assert.ok(!press(w).some(l => /^(talk|menu|toast)/.test(l)), w.log.join());
    });
    test(`a hidden person cannot be reached (${how})`, () => {
        for (const hostile of [[], ['guard']]) {
            const w = mute({ hostile, fields: { visible: false } });
            assert.ok(!press(w).some(l => /^(talk|menu|toast)/.test(l)), w.log.join());
        }
    });
}

// m01 touch item 2 (24 Dec, game 57): a far chair tap queues a sit (seating.queueSit, up to 8 s). Every later
// tap drops it, as the scene pointerdown drops a far tap on an object: a tap on an in-reach cup walks nowhere,
// so nothing else dropped it, and the player sat down by the desk once still with the chair in reach.
function queuedSitWorld() {
    const chair = sprite('chair', 200, 60, 30, 20, { seat: true });
    const cup = sprite('cup', 120, 60, 8, 8);
    const w = world({ player: { x: 110, y: 75 }, objects: [chair, cup] });
    const q = { sit: null };
    Object.assign(w.win.seating, {
        queueSit: (o) => { q.sit = o; w.log.push(`sit:${o.id}`); },
        cancelPendingSit: () => { q.sit = null; }
    });
    return { w, chair, cup, q };
}
test('handler m01 chair: a tap on an in-reach cup drops the sit queued by an earlier chair tap', () => {
    const { w, chair, q } = queuedSitWorld();
    w.tap(215, 70);                                // the far chair
    assert.equal(q.sit, chair, `the chair tap queues its sit: ${w.log.join()}`);
    w.state.moving = false;
    w.tap(124, 64);                                // the cup, in reach: used where he stands
    assert.ok(w.log.includes('use:cup'), w.log.join());
    assert.equal(q.sit, null, 'the queued sit is dropped');
});
// The same report, mid-mount: a near chair tapped, then a cup in reach before he is on it
function mountingWorld() {
    const env = queuedSitWorld();
    const m = { mounting: true, stands: 0 };
    Object.assign(env.w.win.seating, {
        isMounting: () => m.mounting,
        currentSeat: () => (m.mounting ? env.chair : null),
        standUp: () => { m.mounting = false; m.stands++; env.w.log.push('unmount'); }
    });
    return { ...env, m };
}
test('handler m01 mount: a cup tapped during the walk onto a seat cancels it, then the cup is used', () => {
    const { w, m } = mountingWorld();
    w.tap(124, 64);                                // the cup
    assert.equal(m.stands, 1, w.log.join());
    assert.ok(w.log.indexOf('unmount') < w.log.indexOf('use:cup'), w.log.join());
});
test('handler m01 mount: a floor tap during the walk onto a seat cancels it', () => {
    const { w, m } = mountingWorld();
    w.tap(300, 300);
    assert.equal(m.stands, 1, w.log.join());
});
test('handler m01 mount: a tap on that same seat does not cancel it here', () => {
    const { w, m } = mountingWorld();
    w.tap(215, 70);                                // the seat being mounted: trySit's own-chair branch decides
    assert.equal(m.stands, 0, w.log.join());
});
test('handler m01 chair: a walk on open floor may roll a swivel chair (roll: true); a walk to a thing does not', () => {
    const { w } = queuedSitWorld();
    w.tap(300, 300);                               // open floor
    assert.equal(w.state.moveOpts?.roll, true, w.log.join());
    w.state.moving = false;
    w.tap(215, 70);                                // the far chair: a walk to a thing
    assert.ok(!w.state.moveOpts?.roll, 'a walk to something to use stands the rider up');
});

// ── a knocked-out person with nothing else to offer: "Out cold." (combat-input.js sayOutCold) ──
const outCold = (log) => log.filter(l => l.startsWith('outcold:'));
const downedWorld = (px, extra = {}) => world({ player: { x: px, y: 100 }, npcs: [npc('ravi', 200, 100)], ko: ['ravi'], ...extra });
test('handler out cold: a tap on a body in reach says it once, and the walk still happens', () => {
    const w = downedWorld(185);
    w.tap(200, 100);
    assert.deepEqual(outCold(w.log), ['outcold:ravi']);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.equal(w.pendingBodyLine.get(), null, 'nothing left to say on arrival');
});
test('handler out cold: a tap on a far body walks there and says it on arrival', () => {
    const w = downedWorld(20);
    w.tap(200, 100);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.deepEqual(outCold(w.log), []);
    w.deps.player.x = 185; w.state.moving = false;
    w.pendingBodyLine.update(Date.now());
    w.pendingBodyLine.update(Date.now());
    assert.deepEqual(outCold(w.log), ['outcold:ravi']);
});
test('handler out cold: a later tap elsewhere drops the line owed', () => {
    const w = downedWorld(20);
    w.tap(200, 100);
    w.tap(400, 300);
    assert.equal(w.pendingBodyLine.get(), null);
});
test('handler out cold: a tap beside the body, or on a standing person, says nothing', () => {
    const beside = downedWorld(185);
    beside.tap(400, 300);
    const standing = downedWorld(185, { ko: [] });
    standing.tap(200, 100);
    assert.deepEqual([...outCold(beside.log), ...outCold(standing.log)], []);
});
test('handler out cold: a drop on the body takes the tap, with no line', () => {
    const w = downedWorld(185, { objects: [sprite('charger', 192, 92, 16, 16)] });
    w.tap(200, 100);
    assert.deepEqual(w.log, ['use:charger']);
});

// ── the far tap on a knocked-out person's body, away from their search spot ──
function farBody({ px = 20 } = {}) {
    const body = npc('ravi', 200, 100, { depth: 50 });                                         // figure: x 190-210, y 82-122
    const spot = sprite('search_ravi', 172, 70, 32, 32, { originX: 0.5, originY: 0.5, depth: 4900,
        data: { type: 'body_search', suspect: 'ravi' }, roomId: 'r1' });
    const w = world({ player: { x: px, y: 100 }, objects: [spot], npcs: [body], ko: ['ravi'] });
    w.win.bodySearch = { bodyOf: (o) => (o === spot ? body : null), has: (s) => s === 'ravi', spot: (s) => (s === 'ravi' ? spot : null) };
    return w;
}
const arriveAt = (w, x, y) => {
    w.deps.player.x = x; w.deps.player.y = y; w.state.moving = false;
    const t = Date.now();
    for (const at of [t, t + 100, t + 5000]) { w.pendingTapUse.update(at); w.pendingBodyLine.update(at); }
};
const said = (log) => log.filter(l => !l.startsWith('walk:'));

test('far body 1+3: the tap walks over and searches on arrival, once, with no other line', () => {
    const w = farBody();
    w.tap(194, 118);
    assert.ok(walkedTo(w.log), w.log.join());
    assert.deepEqual(said(w.log), []);
    arriveAt(w, 172, 90);
    assert.deepEqual(said(w.log), ['use:search_ravi']);
});
test('far body 2: dropped by a tap elsewhere, or a chat or minigame opening on the way', () => {
    const elsewhere = farBody();
    elsewhere.tap(194, 118);
    elsewhere.tap(400, 300);
    arriveAt(elsewhere, 172, 90);
    const chat = farBody();
    chat.tap(194, 118);
    chat.win.MinigameFramework.currentMinigame = {};
    arriveAt(chat, 172, 90);
    assert.deepEqual([...said(elsewhere.log), ...said(chat.log)], []);
});
// player.js's real keydown handler over a bare document, wired to this world's window
const playerSrc = readFileSync(join(js, 'core/player.js'), 'utf8');
function keyboardFor(w) {
    const cut = (re) => playerSrc.match(re)[0];
    let onKeyDown = null;
    const doc = { addEventListener: (type, fn) => { if (type === 'keydown') onKeyDown = fn; } };
    new Function('openModalCount', 'window', 'document', `
        let keyboardPaused = false; let isKeyboardMoving = false;
        const keyboardInput = {};
        ${cut(/function clearKeyboardMovement\(\) \{[\s\S]*?\n\}/)}
        ${cut(/const FOCUSABLE_CONTROL = [^\n]*\n[\s\S]*?\nfunction keysBelongToUi\(event\) \{[\s\S]*?\n\}/)}
        ${cut(/function setupKeyboardInput\(\) \{[\s\S]*?\n\}/)}
        setupKeyboardInput();`)(() => 0, Object.assign(w.win, { addEventListener() {} }), doc);
    return (key) => onKeyDown({ key, target: null, preventDefault() {} });
}
test('far body 2: pressing E on the way drops the search, and the line', () => {
    const search = farBody();
    search.tap(194, 118);
    keyboardFor(search)('e');
    arriveAt(search, 172, 90);
    const line = downedWorld(20);
    line.tap(200, 100);
    keyboardFor(line)('e');
    arriveAt(line, 185, 100);
    assert.deepEqual([...said(search.log), ...said(line.log)], []);
});
// Two knocked-out people, both unsearched, both spots in reach from where the walk ends
function twoBodies() {
    const ravi = npc('ravi', 200, 100, { depth: 50 });                                         // figure: x 190-210, y 82-122
    const ann = npc('ann', 240, 100, { depth: 50 });                                           // figure: x 230-250
    const spotFor = (s, x) => sprite(`search_${s}`, x, 70, 32, 32, { originX: 0.5, originY: 0.5, depth: 4900,
        data: { type: 'body_search', suspect: s } });
    const spots = { ravi: spotFor('ravi', 172), ann: spotFor('ann', 212) };
    const w = world({ player: { x: 20, y: 100 }, objects: Object.values(spots), npcs: [ravi, ann], ko: ['ravi', 'ann'] });
    w.win.bodySearch = { bodyOf: (o) => ({ search_ravi: ravi, search_ann: ann })[o.id] || null, has: (s) => !!spots[s], spot: (s) => spots[s] || null };
    return w;
}
test('far body 2: only the tapped body is searched, whichever it is', () => {
    for (const [id, x] of [['ravi', 194], ['ann', 246]]) {
        const w = twoBodies();
        w.tap(x, 118);
        arriveAt(w, 192, 72);
        assert.deepEqual(said(w.log), [`use:search_${id}`]);
    }
});
const bus = () => {
    const on = {};
    return { on: (name, fn) => { (on[name] ||= []).push(fn); }, emit: (name, data) => (on[name] || []).forEach(f => f(data)) };
};
// Tap a far body (unsearched, then searched), let `event` happen on the way, then arrive
function midWalk(name, data) {
    return [[farBody(), 194, 118, 172, 90], [downedWorld(20), 200, 100, 185, 100]].flatMap(([w, tx, ty, px, py]) => {
        const events = bus();
        w.watchBodyWalks(events);
        w.tap(tx, ty);
        events.emit(name, data);
        arriveAt(w, px, py);
        return said(w.log);
    });
}
test('far body 2: a fight starting on the way drops the search and the line', () => {
    assert.deepEqual(midWalk('npc_hostile_state_changed', { npcId: 'guard', isHostile: true }), []);
    assert.deepEqual(midWalk('npc_hostile_state_changed', { npcId: 'guard', isHostile: false }), ['use:search_ravi', 'outcold:ravi'], 'calming down is no fight');
});
test('far body 2: a fight starting leaves a walk to anything else alone', () => {
    const w = world({ player: { x: 20, y: 100 }, objects: [sprite('charger', 192, 92, 16, 16)] });
    const events = bus();
    w.watchBodyWalks(events);
    w.tap(200, 100);
    events.emit('npc_hostile_state_changed', { npcId: 'guard', isHostile: true });
    arriveAt(w, 185, 100);
    assert.deepEqual(said(w.log), ['use:charger']);
});
test('far body 2: the game listens for those events', () => {
    assert.match(src, /^    watchBodyWalks\(window\.eventDispatcher\);$/m);
});
test('far body 2: leaving the body\'s room on the way drops the search and the line', () => {
    assert.deepEqual(midWalk('room_exited', { roomId: 'r1' }), []);
    assert.deepEqual(midWalk('room_exited', { roomId: 'r0' }), ['use:search_ravi', 'outcold:ravi'], 'walking in from the next room keeps it');
});
test('far body 4: a walk that stops short of the search says so', () => {
    const w = farBody();
    w.tap(194, 118);
    arriveAt(w, 60, 100);
    assert.deepEqual(said(w.log), ["alert:Can't reach it from here."]);
});
test('far body 4: a walk that stops short of a searched body says so', () => {
    const w = downedWorld(20);
    w.tap(200, 100);
    arriveAt(w, 60, 100);
    assert.deepEqual(said(w.log), ["alert:Can't reach ravi from here."]);
});
test('far body 3: a searched body says Out cold. once on arrival', () => {
    const w = downedWorld(20);
    w.tap(200, 100);
    arriveAt(w, 185, 100);
    assert.deepEqual(said(w.log), ['outcold:ravi']);
});
