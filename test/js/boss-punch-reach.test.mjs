// EH1 bossreach: (1) a tap on a boss out of punch reach walks to a spot a punch lands from
// (systems/punch-reach.js, wired in core/game.js); ordinary hostiles keep the E7 toast.
// (2) a boss that woke this game chases from chaseRange in his home room after a reload
// (npc-chase-leash.js wake latch, read by npc-behavior.js determineState).
// Run with: node test/js/boss-punch-reach.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'boss-punch-reach-'));
writeFileSync(join(dir, 'punch-reach.mjs'), readFileSync(join(js, 'systems/punch-reach.js'), 'utf8'));
writeFileSync(join(dir, 'constants-stub.mjs'), 'export const TILE_SIZE = 32;');
writeFileSync(join(dir, 'desktop-app-stub.mjs'), 'export const safeShellUrl = () => null;');
writeFileSync(join(dir, 'restart.mjs'), readFileSync(join(js, 'ui/session-restart-confirm.js'), 'utf8')
    .replace("'../utils/desktop-app.js'", "'./desktop-app-stub.mjs'")
    .replace("'../systems/npc-chase-leash.js'", "'./npc-chase-leash.mjs'"));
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

globalThis.window = { gameState: { globalVariables: {} } };
const silently = fn => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const PR = await import(pathToFileURL(join(dir, 'punch-reach.mjs')).href);
const FS = await import(pathToFileURL(join(dir, 'fight-styles.mjs')).href);
const L = await import(pathToFileURL(join(dir, 'npc-chase-leash.mjs')).href);
const { default: behaviorModule } = await silently(() => import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href));
const { NPCBehavior } = behaviorModule;

// ---- punch-reach.js ----
// A 24x24 body centred on (200, 200). The engine samples the 4 corners and the centre (bodyOverlapsCone), not edges.
const body = { left: 188, right: 212, top: 188, bottom: 212 };
const aim = { x: 200, y: 200 };
const geom = { originD: { x: 0, y: 0 }, aim, body, range: 32, halfAngleDeg: 40 };

test('snapDirection matches fight-styles directionToward for every octant', () => {
    for (let a = 0; a < 360; a += 7) {
        const dx = Math.cos(a * Math.PI / 180) * 50;
        const dy = Math.sin(a * Math.PI / 180) * 50;
        assert.equal(PR.snapDirection(dx, dy), FS.directionToward(dx, dy), `angle ${a}`);
    }
});

test('punchLandsFrom: from just left of the body the punch lands; from far off it does not', () => {
    // origin (165, 200) faces right; the top-left corner is 25.9 px away at -27.5 degrees
    assert.equal(PR.punchLandsFrom({ x: 165, y: 200 }, geom), true);
    assert.equal(PR.punchLandsFrom({ x: 100, y: 200 }, geom), false);
});

test('punchLandsFrom: the punch origin offset (feet below the sprite) is used', () => {
    // sprite (165, 169), origin 31 px lower at (165, 200); the auto-face is down-right from the sprite
    assert.equal(PR.punchLandsFrom({ x: 165, y: 169 }, { ...geom, originD: { x: 0, y: 31 } }), true);
    assert.equal(PR.punchLandsFrom({ x: 165, y: 120 }, { ...geom, originD: { x: 0, y: 31 } }), false);
});

test('punchLandsFrom: an origin inside the body always lands', () => {
    assert.equal(PR.punchLandsFrom({ x: 200, y: 200 }, geom), true);
});

test('punchLandsFrom: slack takes px off the range', () => {
    assert.equal(PR.punchLandsFrom({ x: 165, y: 200 }, { ...geom, slack: 4 }), true);
    assert.equal(PR.punchLandsFrom({ x: 165, y: 200 }, { ...geom, slack: 8 }), false);
});

test('punchLandsFrom: the cone faces the aim point, as the auto-face does', () => {
    // Below the body: faces up at the aim, the bottom-left corner is 25.9 px away inside the cone
    assert.equal(PR.punchLandsFrom({ x: 200, y: 235 }, geom), true);
    // The same spot with the aim far to the right: the punch faces right and misses the body above
    assert.equal(PR.punchLandsFrom({ x: 200, y: 235 }, { ...geom, aim: { x: 400, y: 235 } }), false);
});

test('punchLandsFrom: missing inputs never land', () => {
    assert.equal(PR.punchLandsFrom(null, geom), false);
    assert.equal(PR.punchLandsFrom({ x: 165, y: 200 }, { ...geom, body: null }), false);
    assert.equal(PR.punchLandsFrom({ x: 165, y: 200 }, { ...geom, range: 0 }), false);
});

test('punchSearchRadius: punch range plus half the body diagonal', () => {
    assert.equal(Math.round(PR.punchSearchRadius(body, 32)), Math.round(32 + Math.hypot(24, 24) / 2));
    assert.equal(PR.punchSearchRadius(null, 32), 32);
});

test('isBossHostile: only a hostile block with bossBar', () => {
    assert.equal(PR.isBossHostile({ bossBar: true }), true);
    assert.equal(PR.isBossHostile({ bossBar: 'Dagon' }), true);
    assert.equal(PR.isBossHostile({}), false);
    assert.equal(PR.isBossHostile(null), false);
});

// ---- against the engine's own punch test ----
const combat = readFileSync(join(js, 'systems/player-combat.js'), 'utf8');
const method = (name) => {
    const at = combat.search(new RegExp(`^  ${name}\\(`, 'm'));
    assert.ok(at > 0, name);
    return combat.slice(at, combat.indexOf('\n  }\n', at) + 4);
};
const COMBAT = (await import(pathToFileURL(join(dir, 'combat-config.mjs')).href)).COMBAT_CONFIG;
const halfAngle = COMBAT.player.punchConeHalfAngle;
const cone = new Function('punchConeHalfAngle', `return { ${method('bodyOverlapsCone')}, ${method('isInCone')} };`)(() => halfAngle);

test('punchLandsFrom agrees with bodyOverlapsCone + directionToward over a grid (80 and 128 px bodies)', () => {
    const range = COMBAT.player.punchRange;
    // [name, body width, height, reach centre offset from the body centre, punch origin offset]
    const cases = [['80 px', 18, 10, { x: 0, y: -31 }, 31], ['80 px legacy', 15, 10, { x: 0, y: -23 }, 23], ['128 px dagon', 40, 14, { x: 0, y: -20 }, 31]];
    for (const [name, w, h, aimOff, footY] of cases) {
        const b = { left: 200 - w / 2, right: 200 + w / 2, top: 200 - h / 2, bottom: 200 + h / 2, width: w, height: h };
        const target = { x: 200 + aimOff.x, y: 200 + aimOff.y };
        let lands = 0;
        for (let x = 120; x <= 280; x += 3) {
            for (let y = 100; y <= 260; y += 3) {
                const dir = FS.directionToward(target.x - x, target.y - y);
                const expected = cone.bodyOverlapsCone(b, x, y + footY, dir, range);
                const got = PR.punchLandsFrom({ x, y }, { originD: { x: 0, y: footY }, aim: target, body: b, range, halfAngleDeg: halfAngle });
                assert.equal(got, expected, `${name} from ${x},${y}`);
                if (got) lands++;
            }
        }
        assert.ok(lands > 0, `${name}: some spots land`);
    }
});

// ---- game.js wiring (read as text: game.js needs a browser) ----
const game = readFileSync(join(js, 'core/game.js'), 'utf8');
test('game.js: a tap on a boss out of punch reach walks; any other hostile keeps the toast', () => {
    const at = game.indexOf('if (hostileOnFigure) {');
    assert.ok(at > 0);
    const branch = game.slice(at, at + 700);
    assert.match(branch, /bossCanBePunched\(hostileOnFigure\) && !bossPunchLandsNow\(hostileOnFigure\)\) \{\s*walkToPunchReach\(hostileOnFigure\);/);
    assert.match(branch, /showPastTalkingToast/, 'ordinary hostile out of reach still gets the toast');
    assert.ok(branch.indexOf('walkToPunchReach') < branch.indexOf('showPastTalkingToast'));
});
test('game.js: the boss walk is cleared by any new tap and by __clearPendingTapUse, and ticked each frame', () => {
    assert.match(game, /pendingPunchReach\.clear\(\);\s*\/\/ \.\.\.and a far tap on a boss/);
    assert.match(game, /__clearPendingTapUse = \(\) => \{[^}]*pendingPunchReach\.clear\(\)/);
    assert.match(game, /pendingPunchReach\.update\(Date\.now\(\)\)/);
});
test('game.js: the boss walk never punches or talks on arrival', () => {
    const at = game.indexOf('const pendingPunchReach = createPendingTapUse({');
    const block = game.slice(at, game.indexOf('});', at));
    assert.match(block, /use: \(npc\) => facePlayerToward\(/);
    assert.doesNotMatch(block, /tryInteractWithNPC|punch\(|startPunch/);
});

// ---- wake latch helpers ----
function memStore() {
    const m = new Map();
    return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, _m: m };
}

test('wake latch: keyed by game and room; another game never inherits it', () => {
    const s = memStore();
    assert.equal(L.bossWokeInRoom(s, 7, 'undercroft'), false);
    assert.equal(L.latchBossWake(s, 7, 'undercroft'), true);
    assert.equal(L.bossWokeInRoom(s, 7, 'undercroft'), true);
    assert.equal(L.bossWokeInRoom(s, '7', 'undercroft'), true, 'game id as string or number');
    assert.equal(L.bossWokeInRoom(s, 7, 'nave'), false);
    assert.equal(L.bossWokeInRoom(s, 8, 'undercroft'), false, 'a new game starts asleep');
    L.latchBossWake(s, 8, 'nave');
    assert.equal(L.bossWokeInRoom(s, 7, 'undercroft'), false, 'the old game list is replaced, not merged');
});

test('wake latch: missing or blocked storage is today\'s behaviour', () => {
    assert.equal(L.bossWokeInRoom(null, 7, 'undercroft'), false);
    assert.equal(L.latchBossWake(null, 7, 'undercroft'), false);
    const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    assert.equal(L.bossWokeInRoom(blocked, 7, 'undercroft'), false);
    assert.equal(L.latchBossWake(blocked, 7, 'undercroft'), false);
    const junk = memStore(); junk.setItem(L.BOSS_WAKE_KEY, '{not json');
    assert.equal(L.bossWokeInRoom(junk, 7, 'undercroft'), false);
    assert.equal(L.latchBossWake(memStore(), null, 'undercroft'), false, 'no game id: nothing stored');
});

test('wakeAggroDistanceSq: only a woken boss with the player in his home room uses chaseRange', () => {
    const base = { aggroDistanceSq: 100 * 100, chaseRange: 700 };
    assert.equal(L.wakeAggroDistanceSq({ ...base, boss: true, woke: true, playerInHome: true }), 700 * 700);
    assert.equal(L.wakeAggroDistanceSq({ ...base, boss: true, woke: false, playerInHome: true }), 100 * 100);
    assert.equal(L.wakeAggroDistanceSq({ ...base, boss: true, woke: true, playerInHome: false }), 100 * 100);
    assert.equal(L.wakeAggroDistanceSq({ ...base, boss: false, woke: true, playerInHome: true }), 100 * 100);
    assert.equal(L.wakeAggroDistanceSq({ aggroDistanceSq: 900 * 900, chaseRange: 700, boss: true, woke: true, playerInHome: true }), 900 * 900, 'never shrinks');
});

test('hurtBelowStart: startHP when set, else maxHP', () => {
    assert.equal(L.hurtBelowStart({ currentHP: 90, maxHP: 100 }), true);
    assert.equal(L.hurtBelowStart({ currentHP: 100, maxHP: 100 }), false);
    assert.equal(L.hurtBelowStart({ currentHP: 60, maxHP: 100, startHP: 60 }), false);
    assert.equal(L.hurtBelowStart({ currentHP: 59, maxHP: 100, startHP: 60 }), true);
    assert.equal(L.hurtBelowStart(null), false);
});

// ---- npc-behavior.js determineState with the latch ----
function npc(id, hostile, at = { x: 0, y: 0 }) {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = id;
    b.roomId = 'undercroft';
    b.homeRoomId = 'undercroft';
    b.homePosition = { x: 0, y: 0 };
    b.returningHome = false;
    b.chasePath = [];
    b.chasePathIndex = 0;
    b._chaseAnchor = null;
    b._lastChaseAt = 0;
    b._gaveUpChase = false;
    b.sprite = { x: at.x, y: at.y, body: { center: { ...at }, setVelocity() {} } };
    b.config = silently(() => b.parseConfig({ hostile: { aggroDistance: 100, chaseRange: 700, leash: true, ...hostile } }));
    b.npcBodyPos = () => ({ ...at });
    return b;
}
let store;
let hp = {};
function freshPage(gameId = 42) {
    store = memStore();
    Object.defineProperty(globalThis, 'sessionStorage', { value: store, configurable: true, writable: true });
    window.breakEscapeConfig = { gameId };
    window.currentPlayerRoom = 'undercroft';
    hp = {};
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false, getState: (id) => hp[id] || { currentHP: 100, maxHP: 100 } };
}
const far = { x: 300, y: 0 };   // outside aggroDistance (100), inside chaseRange (700)
const near = { x: 50, y: 0 };

test('a boss that has not woken keeps aggroDistance: the first meeting is unchanged', () => {
    freshPage();
    const dagon = npc('dagon_dim', { bossBar: true });
    assert.notEqual(silently(() => dagon.determineState(far)), 'chase');
    assert.equal(silently(() => dagon.determineState(near)), 'chase');
});

/** A reload: the same stored data, a new page (nothing read yet). */
function reload() {
    const next = memStore();
    for (const [k, v] of store._m) next.setItem(k, v);
    store = next;
    Object.defineProperty(globalThis, 'sessionStorage', { value: store, configurable: true, writable: true });
}

test('on the page where he wakes, stepping back past aggroDistance ends the chase, as before', () => {
    freshPage();
    const dagon = npc('dagon_dim', { bossBar: true });
    assert.equal(silently(() => dagon.determineState(near)), 'chase');
    dagon.sprite.body.center = { x: 0, y: 0 };
    assert.notEqual(silently(() => dagon.determineState(far)), 'chase');
    // Hurt on this page does not widen it either
    hp.dagon_dim = { currentHP: 50, maxHP: 100 };
    assert.notEqual(silently(() => dagon.determineState(far)), 'chase');
    // Nor does a next stage revealed later on the same page
    assert.notEqual(silently(() => npc('dagon_risen', { bossBar: true }).determineState(far)), 'chase');
});

test('a latch from an earlier page: after a reload, any stage in his home room chases from chaseRange', () => {
    freshPage();
    silently(() => npc('dagon_dim', { bossBar: true }).determineState(near));
    assert.equal(L.bossWokeInRoom(store, 42, 'undercroft'), true, 'latched on the first chase');
    reload();
    assert.equal(silently(() => npc('dagon_risen', { bossBar: true }).determineState(far)), 'chase');
    window.currentPlayerRoom = 'nave';
    assert.notEqual(silently(() => npc('dagon_risen', { bossBar: true }).determineState(far)), 'chase');
});

test('Start over forgets the latch: the run that follows starts with him asleep', async () => {
    freshPage();
    silently(() => npc('dagon_dim', { bossBar: true }).determineState(near));
    const clicks = {};
    const els = Object.fromEntries(['open', 'go', 'status'].map((k) => [k, { style: {}, addEventListener: (e, f) => { clicks[k] = f; } }]));
    const { installRestartConfirm } = await import(pathToFileURL(join(dir, 'restart.mjs')).href);
    let reloaded = false;
    installRestartConfirm({
        doc: { getElementById: (id) => ({ 'session-restart-btn': els.open, 'session-restart-confirm-btn': els.go, 'session-restart-status': els.status })[id] || null },
        fetchFn: async () => ({ json: async () => ({ success: true }) }),
        reload: () => { reloaded = true; }, apiBasePath: '/x', csrfToken: 't'
    });
    assert.ok(clicks.go, 'the Start over button is wired');
    clicks.go();
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(reloaded);
    assert.equal(store.getItem(L.BOSS_WAKE_KEY), null);
    reload();
    assert.notEqual(silently(() => npc('dagon_dim', { bossBar: true }).determineState(far)), 'chase');
});

test('a new game never inherits the latch', () => {
    freshPage(42);
    silently(() => npc('dagon_dim', { bossBar: true }).determineState(near));
    reload();
    window.breakEscapeConfig = { gameId: 43 };
    assert.notEqual(silently(() => npc('dagon_dim', { bossBar: true }).determineState(far)), 'chase');
});

test('below starting HP when the page loads counts as woken, even with no latch stored', () => {
    freshPage();
    Object.defineProperty(globalThis, 'sessionStorage', { value: undefined, configurable: true, writable: true });
    hp.dagon_dim = { currentHP: 80, maxHP: 100 };
    assert.equal(silently(() => npc('dagon_dim', { bossBar: true }).determineState(far)), 'chase');
});

test('an ordinary hostile never uses the latch', () => {
    freshPage();
    silently(() => npc('cultist', {}).determineState(near));
    assert.equal(L.bossWokeInRoom(store, 42, 'undercroft'), false, 'no latch for a non-boss');
    L.latchBossWake(store, 42, 'undercroft');
    hp.cultist = { currentHP: 10, maxHP: 100 };
    assert.notEqual(silently(() => npc('cultist', {}).determineState(far)), 'chase');
});
