// m02 playtest 2 F19 (review R1 B1): a fixed NPC (sprite._staticNpc or behavior.immovable) that a
// punch made hostile must not chase, path toward the player, swing at them or be walked home.
// Rule: a fixed NPC never enters the chase state (chase is also where it would attack); a punch
// still hurts it, plays its hit reaction and can knock it out, because that is player-combat.js.
// Run with: bin/test-js test/js/npc-fixed-hostile.test.mjs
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

test('an immovable-config hostile NPC never chases either', () => {
    const b = fixed({ immovable: true });
    ticks(b, nearThenAway);
    assert.ok(b.sprite.body.vel.every(([x, y]) => x === 0 && y === 0));
    assert.equal(window.npcCombat.attacks, 0);
});

test('a fixed hostile NPC stays idle when facePlayer is off', () => {
    const b = fixed({ immovable: true, facePlayer: false });
    window.currentPlayerRoom = 'ward';
    assert.equal(b.determineState({ x: 40, y: 0 }), 'idle');
});

test('checkAndHandleHomePush never walks a fixed NPC home', () => {
    const b = fixed({ immovable: true }, { staticSprite: true, at: { x: 200, y: 200 } });
    assert.equal(b.checkAndHandleHomePush(), false);
    assert.equal(b.returningHome, false);
    assert.equal(b.config.patrol.enabled, false, 'no temporary patrol switched on');
});

test('control: a normal hostile NPC still chases', () => {
    const b = fixed({});
    window.currentPlayerRoom = 'ward';
    assert.equal(b.determineState({ x: 100, y: 0 }), 'chase');
});
