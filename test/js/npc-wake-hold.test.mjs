// hostile.wakeHoldGlobal (eh_lodge Dagon tiers held until the deep ones are down), behaviour not source:
// while the hold is on the NPC is dormant (no chase), untouchable (a punch passes over it, damageNPC
// refuses, so no KO and no globalVarOnKO), and on the frame the hold starts it drops any ring wind-up
// and walks back to its post. Also the depth line of the 80px deep_one atlas (feetY 76, padding -1).
// Run with: node test/js/npc-wake-hold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };

// ---- NPCBehavior (same stub set as npc-chase-leash.test.mjs)
const dir = mkdtempSync(join(tmpdir(), 'npc-wake-hold-'));
writeFileSync(join(dir, 'constants-stub.mjs'), 'export const TILE_SIZE = 32;');
writeFileSync(join(dir, 'pathfinding-stub.mjs'), 'export class NPCPathfindingManager {}');
writeFileSync(join(dir, 'combat-config.mjs'), readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
writeFileSync(join(dir, 'npc-chase-leash.mjs'), readFileSync(join(js, 'systems/npc-chase-leash.js'), 'utf8'));
writeFileSync(join(dir, 'hostile-config.mjs'), readFileSync(join(js, 'systems/hostile-config.js'), 'utf8'));
writeFileSync(join(dir, 'fight-styles.mjs'), readFileSync(join(js, 'systems/fight-styles.js'), 'utf8'));
writeFileSync(join(dir, 'npc-behavior.mjs'), readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants-stub.mjs'")
    .replace("'./npc-pathfinding.js'", "'./pathfinding-stub.mjs'")
    .replace("'../config/combat-config.js'", "'./combat-config.mjs'")
    .replace("'./hostile-config.js'", "'./hostile-config.mjs'")
    .replace("'./npc-chase-leash.js'", "'./npc-chase-leash.mjs'")
    .replace("'./fight-styles.js'", "'./fight-styles.mjs'"));

const emitted = [];
const npcs = new Map();
globalThis.window = {
    gameState: { globalVariables: {}, unlockedRooms: [] },
    eventDispatcher: { emit: (type, data) => emitted.push({ type, data }) },
    npcManager: { getNPC: (id) => npcs.get(id) || null },
    currentPlayerRoom: 'undercroft'
};
const mod = await quiet(() => import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href));
const { NPCBehavior, NPCBehaviorManager } = mod.default || mod;

const POST = { x: 320, y: 192 };
function boss(at, hostileExtra = {}) {
    const b = Object.create(NPCBehavior.prototype);
    Object.assign(b, { npcId: 'dagon', roomId: 'undercroft', homeRoomId: 'undercroft', homePosition: { ...POST },
        returningHome: false, chasePath: [], chasePathIndex: 0, _chaseAnchor: null, _lastChaseAt: 0, _gaveUpChase: false });
    b.sprite = { x: at.x, y: at.y, displayHeight: 128, _paddingBottom: 6, body: { center: { ...at }, setVelocity() {} }, setDepth(d) { this.depth = d; } };
    b.config = quiet(() => b.parseConfig({ hostile: { startHostile: true, aggroDistance: 96, wakeHoldGlobal: 'hold', ...hostileExtra } }));
    b.npcBodyPos = () => ({ x: b.sprite.x, y: b.sprite.y });
    b._isStaticSprite = () => false;
    return b;
}
const manager = (b) => { const m = Object.create(NPCBehaviorManager.prototype); m.behaviors = new Map([[b.npcId, b]]); return m; }
window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
const near = { x: 330, y: 200 };
const hold = (on) => { window.gameState.globalVariables.hold = on; };

test('determineState: held inside aggro is not a chase; released it chases; with no key it chases as before', () => {
    const b = boss({ ...POST });
    hold(true);
    assert.notEqual(quiet(() => b.determineState(near)), 'chase');
    hold(false);
    assert.equal(quiet(() => b.determineState(near)), 'chase');
    hold(true);
    const plain = boss({ ...POST }, { wakeHoldGlobal: undefined });
    assert.equal(quiet(() => plain.determineState(near)), 'chase', 'no key: the hold global changes nothing');
});

test('the manager reports a held NPC, and only while the global is true', () => {
    const b = boss({ ...POST });
    const m = manager(b);
    hold(true); assert.equal(m.isWakeHeld('dagon'), true);
    hold(false); assert.equal(m.isWakeHeld('dagon'), false);
    assert.equal(m.isWakeHeld('nobody'), false);
    hold(true);
    assert.equal(manager(boss({ ...POST }, { wakeHoldGlobal: undefined })).isWakeHeld('dagon'), false);
});

test('the frame the hold starts: wind-up cancelled, chase dropped, sent home; a held-since-spawn boss at its post is left alone', () => {
    const b = boss({ x: 420, y: 192 });   // chased 100px off its post
    b._chaseAnchor = { ...POST }; b.chasePath = [{ x: 1, y: 1 }];
    const cancelled = [];
    window.npcAreaAttacks = { isWindingUp: (id) => id === 'dagon', cancel: (id, sp) => cancelled.push([id, sp]) };
    hold(false);
    assert.equal(b._syncWakeHold(), false, 'not held: nothing happens');
    assert.equal(b.returningHome, false);
    hold(true);
    assert.equal(b._syncWakeHold(), true);
    assert.deepEqual(cancelled, [['dagon', b.sprite]], 'the wind-up that had started is called off');
    assert.equal(b.returningHome, true);
    assert.equal(b.config.patrol.enabled, true);
    assert.deepEqual(b.config.patrol.waypoints[0].worldX, POST.x);
    assert.deepEqual(b.chasePath, []);
    assert.equal(b._chaseAnchor, null);
    assert.equal(quiet(() => b.determineState(near)), 'patrol', 'it walks home rather than freezing or chasing');
    assert.equal(b._syncWakeHold(), false, 'only the first frame');

    const rested = boss({ ...POST });
    hold(false); rested._syncWakeHold(); hold(true);
    assert.equal(rested._syncWakeHold(), true);
    assert.equal(rested.returningHome, false, 'already at its post: no walk');
    delete window.npcAreaAttacks;
});

test('released after the walk home it chases again', () => {
    const b = boss({ x: 420, y: 192 });
    hold(false); b._syncWakeHold(); hold(true); b._syncWakeHold();
    b.sprite.x = POST.x; b.sprite.y = POST.y;
    quiet(() => b.checkAndHandleHomePush());
    assert.equal(b.returningHome, false);
    hold(false);
    assert.equal(quiet(() => b.determineState(near)), 'chase');
});

test('the 80px deep_one atlas (feetY 76, padding -1) sits the same 11px under its feet as the 80px cast', () => {
    const depthBelowFeet = (padding, feetY) => {
        const b = boss({ ...POST });
        b.sprite = { ...b.sprite, y: 100, displayHeight: 80, _paddingBottom: padding, body: b.sprite.body };
        b.updateDepth();
        return b.sprite.depth - (100 - 40 + feetY);
    };
    assert.equal(depthBelowFeet(6, 69), 11.5, 'the 80px cast: feetY 69, padding 6');
    assert.equal(depthBelowFeet(-1, 76), 11.5, 'deep_one: feetY 76, padding -1');
    const big = boss({ ...POST });
    big.sprite = { ...big.sprite, y: 100, displayHeight: 128, _paddingBottom: 5, body: big.sprite.body };
    big.updateDepth();
    assert.equal(big.sprite.depth - (100 - 64 + 118), 11.5, 'dagon: 128px, feetY 118, padding 5');
});

// ---- A punch on a held boss (npc-hostile.js + player-combat.js)
const configUrl = dataUrl(readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
const eventsUrl = dataUrl(readFileSync(join(js, 'events/combat-events.js'), 'utf8'));
const rd = (p) => dataUrl(readFileSync(join(js, p), 'utf8'));
const hostileSrc = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8')
    .split("'../config/combat-config.js'").join(`'${configUrl}'`)
    .split("'../utils/constants.js'").join(`'${dataUrl('export const overheadLift = () => 0;')}'`)
    .split("'../events/combat-events.js'").join(`'${eventsUrl}'`)
    .split("'../utils/global-condition.js'").join(`'${rd('utils/global-condition.js')}'`)
    .split("'./hostile-config.js'").join(`'${rd('systems/hostile-config.js')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
    .split("'./interaction-walls.js'").join(`'${rd('systems/interaction-walls.js')}'`);
const { initNPCHostileSystem } = await import(dataUrl(hostileSrc));
const sys = initNPCHostileSystem();
const combatSrc = readFileSync(join(js, 'systems/player-combat.js'), 'utf8')
    .split("'../config/combat-config.js'").join(`'${configUrl}'`)
    .split("'../utils/constants.js'").join(`'${dataUrl('export const overheadLift = () => 0;')}'`)
    .split("'../utils/knockback.js'").join(`'${dataUrl('export function applyKnockback() {} export function punchKnockbackFor() { return null; }')}'`)
    .split("'./fight-styles.js'").join(`'${rd('systems/fight-styles.js')}'`)
    .split("'./combat-feedback.js'").join(`'${rd('systems/combat-feedback.js')}'`)
    .split("'./npc-attack-guard.js'").join(`'${rd('systems/npc-attack-guard.js')}'`)
    .split("'./interaction-walls.js'").join(`'${rd('systems/interaction-walls.js')}'`);
const { PlayerCombat, landPunch } = await import(dataUrl(combatSrc));

function punch(ids) {
    window.player = { x: 0, y: 0, lastDirection: 'down', isAtlas: true };
    window.rooms = { undercroft: { npcSprites: ids.map((npcId) => ({ npcId, visible: true, body: {} })) } };
    const damaged = [];
    const fake = { getCurrentModeConfig: () => ({ damage: 10 }), bodyOverlapsCone: () => true,
        applyDamage: (id, dmg) => { damaged.push(id); sys.damageNPC(id, dmg); }, hitboxGraphics: null };
    quiet(() => PlayerCombat.prototype.checkForHits.call(fake));
    return damaged;
}

test('a punch on a held boss: no damage, no KO, no globalVarOnKO, no event; released, the same punch lands', () => {
    const b = boss({ ...POST });
    window.npcBehaviorManager = manager(b);
    window.npcHostileSystem = sys;
    npcs.set('dagon', { id: 'dagon', globalVarOnKO: 'lodge_dreamer_down' });
    window.gameState.globalVariables.lodge_dreamer_down = false;
    sys.setNPCHostile('dagon', true);
    const hp0 = sys.getNPCHostileState?.('dagon')?.currentHP ?? null;
    emitted.length = 0;
    hold(true);
    assert.deepEqual(punch(['dagon']), []);
    assert.equal(quiet(() => sys.damageNPC('dagon', 9999)), false, 'damageNPC refuses too (thrown items, scripts)');
    assert.equal(sys.isNPCKO('dagon'), false);
    assert.equal(window.gameState.globalVariables.lodge_dreamer_down, false);
    assert.equal(sys.getNPCHostileState?.('dagon')?.currentHP ?? null, hp0);
    assert.deepEqual(emitted, []);
    hold(false);
    assert.deepEqual(punch(['dagon']), ['dagon'], 'released: it can be fought');
});

test('a knocked-out NPC is skipped by the hold start: no returningHome or patrol flags', () => {
    const b = boss({ x: 420, y: 192 });
    hold(false); b._syncWakeHold();
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => true };
    hold(true);
    assert.equal(b._syncWakeHold(), false);
    assert.equal(b.returningHome, false);
    assert.equal(b.config.patrol.enabled, false);
    window.npcHostileSystem = sys;
});

test('a patrolling NPC given the hold keeps its route and pauseForPlayer', () => {
    const b = boss({ x: 420, y: 192 });
    b.config.patrol.enabled = true;
    b.config.patrol.pauseForPlayer = true;
    const route = [{ worldX: 1, worldY: 2 }];
    b.config.patrol.waypoints = route;
    hold(false); b._syncWakeHold(); hold(true);
    assert.equal(b._syncWakeHold(), true);
    assert.equal(b.returningHome, false);
    assert.equal(b.config.patrol.waypoints, route);
    assert.equal(b.config.patrol.pauseForPlayer, true);
});

test('landPunch with wasHostile undefined (deduction fight-confirm) returns early on a held NPC; released it lands', () => {
    const b = boss({ ...POST });
    window.npcBehaviorManager = manager(b);
    window.npcHostileSystem = sys;
    sys.setNPCHostile('dagon', true);
    const hp0 = sys.getNPCHostileState?.('dagon')?.currentHP ?? null;
    emitted.length = 0;
    hold(true);
    quiet(() => landPunch({ applyDamage: (id, dmg) => sys.damageNPC(id, dmg) }, 'dagon', 9999, undefined, { npcId: 'dagon' }));
    assert.equal(sys.isNPCKO('dagon'), false);
    assert.equal(sys.getNPCHostileState?.('dagon')?.currentHP ?? null, hp0);
    assert.deepEqual(emitted, []);
    hold(false);
    quiet(() => landPunch({ applyDamage: (id, dmg) => sys.damageNPC(id, dmg) }, 'dagon', 9999, undefined, { npcId: 'dagon' }));
    assert.equal(sys.isNPCKO('dagon'), true, 'released: the same call lands');
});
