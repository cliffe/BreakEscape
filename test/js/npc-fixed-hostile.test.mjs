// m02 playtest 2 F19 (review R1 B1, R2 M1): a static-sprite NPC (sprite._staticNpc, a patient in a
// bed) that is hostile must not chase, path toward the player, swing at them or be walked home.
// `immovable` alone only means 'cannot be shoved': an immovable NPC that walks chases like any other.
// Rule: a static NPC never enters the chase state (chase is also where it would attack); a punch
// still hurts it, plays its hit reaction and can knock it out, because that is player-combat.js.
// Run with: bin/test-js test/js/npc-fixed-hostile.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'npc-fixed-hostile-'));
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

globalThis.window = { gameState: { globalVariables: {} } };
const silently = fn => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const { hostileMayChase, resolveChaseRange } = await import(pathToFileURL(join(dir, 'npc-chase-leash.mjs')).href);
const { COMBAT_CONFIG } = await import(pathToFileURL(join(dir, 'combat-config.mjs')).href);
const { default: behaviorModule } = await silently(() => import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href));
const { NPCBehavior } = behaviorModule;


function fixed(config = {}, { staticSprite = false, at = { x: 0, y: 0 } } = {}) {
    const vel = [];
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'patient';
    b.roomId = 'ward';
    b.homeRoomId = 'ward';
    b.homePosition = { x: 0, y: 0 };
    b.returningHome = false;
    b.chasePath = [];
    b.chasePathIndex = 0;
    b._chaseAnchor = null;
    b._lastChaseAt = 0;
    b._gaveUpChase = false;
    b.direction = 'down';
    b.isMoving = false;
    b.playAnimation = () => {};
    b.sprite = { x: at.x, y: at.y, _staticNpc: staticSprite || undefined,
        body: { center: { ...at }, vel, setVelocity(x, y) { vel.push([x, y]); } } };
    b.config = silently(() => b.parseConfig(config));
    b.npcBodyPos = () => ({ ...at });
    b.canSeePlayerToFace = () => true;
    return b;
}
window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
window.npcCombat = { attacks: 0, attemptAttack() { this.attacks++; } };

const ticks = (b, players) => {
    for (const p of players) {
        window.currentPlayerRoom = p.room;
        const st = silently(() => b.determineState(p.pos));
        assert.notEqual(st, 'chase', 'never chases');
        silently(() => b.executeState(st, 0, 16, p.pos));
    }
};
const nearThenAway = [
    { room: 'ward', pos: { x: 60, y: 0 } },
    { room: 'ward', pos: { x: 40, y: 0 } },
    { room: 'ward', pos: { x: 20, y: 10 } },
    { room: 'corridor', pos: { x: 300, y: 0 } },
    { room: 'corridor', pos: { x: 500, y: 0 } },
];

test('parseConfig carries immovable through, true only for true', () => {
    assert.equal(fixed({ immovable: true }).config.immovable, true);
    assert.equal(fixed({}).config.immovable, false);
    assert.equal(fixed({ immovable: 'yes' }).config.immovable, false);
});

test('a static hostile NPC never chases: velocity stays zero with the player in aggro range and out of the room', () => {
    const b = fixed({}, { staticSprite: true });
    ticks(b, nearThenAway);
    assert.ok(b.sprite.body.vel.every(([x, y]) => x === 0 && y === 0), 'every velocity write is zero');
    assert.equal(window.npcCombat.attacks, 0, 'never reaches the attack call');
});

test('an immovable-config hostile NPC that walks DOES chase (immovable only blocks shoves)', () => {
    const b = fixed({ immovable: true });
    window.currentPlayerRoom = 'ward';
    assert.equal(b.config.immovable, true);
    assert.equal(b.determineState({ x: 100, y: 0 }), 'chase');
});

test('a static hostile NPC stays idle when facePlayer is off', () => {
    const b = fixed({ facePlayer: false }, { staticSprite: true });
    window.currentPlayerRoom = 'ward';
    assert.equal(b.determineState({ x: 40, y: 0 }), 'idle');
});

test('checkAndHandleHomePush never walks a static NPC home, but does an immovable walker', () => {
    const b = fixed({ immovable: true }, { staticSprite: true, at: { x: 200, y: 200 } });
    assert.equal(b.checkAndHandleHomePush(), false);
    assert.equal(b.returningHome, false);
    assert.equal(b.config.patrol.enabled, false, 'no temporary patrol switched on');
    const w = fixed({ immovable: true }, { at: { x: 200, y: 200 } });
    w.homeReturnThreshold = 50;
    silently(() => w.checkAndHandleHomePush());
    assert.equal(w.returningHome, true, 'a walking immovable NPC pushed from home still returns');
});

test('personal space never backs a static NPC away', () => {
    const b = fixed({ personalSpace: { enabled: true, distance: 80 } }, { staticSprite: true });
    window.currentPlayerRoom = 'ward';
    assert.notEqual(b.determineState({ x: 20, y: 0 }), 'maintain_space');
});

test('goToAndStay is refused for a static NPC and its position and patrol stay put', () => {
    const b = fixed({}, { staticSprite: true });
    const w = console.warn; console.warn = () => {};
    try { b.goToAndStay(300, 300, 80); } finally { console.warn = w; }
    assert.equal(b.config.patrol.enabled, false);
    assert.equal(b.sprite.x, 0);
});

test('update() on a static NPC next to a wall writes no velocity (checkAndEscapeWall guarded)', () => {
    const b = fixed({}, { staticSprite: true });
    b.updateCurrentRoom = () => {};
    b.updateDepth = () => {};
    b.lastUnstuckCheck = -1e9;
    b.unstuckCheckInterval = 0;
    b.stuckInWall = true;   // would otherwise keep retrying an escape push
    b.checkAndEscapeWall = NPCBehavior.prototype.checkAndEscapeWall;
    // A room with a wall box the body overlaps and off-centre from the sprite: without the static
    // guard the escape push would write a non-zero velocity.
    window.rooms = { ward: { wallCollisionBoxes: [{ body: { center: { x: 10, y: 0 } } }] } };
    b.scene = { physics: { overlap: () => true } };
    b.sprite.body.enable = true;   // update() returns at once for a disabled body
    window.currentPlayerRoom = 'ward';
    b.update(1000, 16, { x: 40, y: 0 });
    assert.ok(b.sprite.body.vel.every(([x, y]) => x === 0 && y === 0), 'only zero velocities');
});

test('control: a normal hostile NPC still chases', () => {
    const b = fixed({});
    window.currentPlayerRoom = 'ward';
    assert.equal(b.determineState({ x: 100, y: 0 }), 'chase');
});
