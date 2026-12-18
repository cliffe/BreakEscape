// m02 playtest 2 (review R2 M1+M2): what a punch does to a patient in a bed versus a walker.
// landPunch (player-combat.js) runs for real. A static-sprite NPC takes the damage and emits
// npc_attacked but is NOT turned hostile (so it can still be talked to, no threat music, no
// fight-mode input). An immovable NPC that walks turns hostile and chases like any ordinary NPC,
// but takes no knockback. An ordinary NPC is unchanged.
// Run with: bin/test-js test/js/npc-punch-static-hostile.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (f) => readFileSync(join(js, f), 'utf8');
const silently = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };

const emitted = [];
const hostileSet = new Set();
globalThis.window = {
    eventDispatcher: { emit: (type, data) => emitted.push({ type, data }) },
    gameState: { globalVariables: {} },
    rooms: {},
};
window.npcHostileSystem = {
    isNPCKO: () => false,
    isNPCKOImmune: () => false,
    isNPCHostile: (id) => hostileSet.has(id),
    setNPCHostile: (id, v) => { v ? hostileSet.add(id) : hostileSet.delete(id); },
};

// Real player-combat.js, with the knockback module real too (it needs Phaser.Math.Angle)
globalThis.Phaser = { Math: { Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } } };
const knockbackUrl = engineModuleUrl('utils/knockback.js');
const { landPunch } = await silently(() => import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD } })));
const { applyKnockback } = await import(knockbackUrl);

// Real NPCBehavior for the chase half
const dir = mkdtempSync(join(tmpdir(), 'npc-punch-static-'));
writeFileSync(join(dir, 'constants-stub.mjs'), 'export const TILE_SIZE = 32;');
writeFileSync(join(dir, 'pathfinding-stub.mjs'), 'export class NPCPathfindingManager {}');
for (const [n, f] of [['combat-config', 'config/combat-config.js'], ['npc-chase-leash', 'systems/npc-chase-leash.js'],
    ['hostile-config', 'systems/hostile-config.js'], ['fight-styles', 'systems/fight-styles.js']]) {
    writeFileSync(join(dir, `${n}.mjs`), read(f));
}
writeFileSync(join(dir, 'npc-behavior.mjs'), read('systems/npc-behavior.js')
    .replace("'../utils/constants.js'", "'./constants-stub.mjs'")
    .replace("'./npc-pathfinding.js'", "'./pathfinding-stub.mjs'")
    .replace("'../config/combat-config.js'", "'./combat-config.mjs'")
    .replace("'./hostile-config.js'", "'./hostile-config.mjs'")
    .replace("'./npc-chase-leash.js'", "'./npc-chase-leash.mjs'")
    .replace("'./fight-styles.js'", "'./fight-styles.mjs'"));
const { default: behaviorModule } = await silently(() => import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href));
const { NPCBehavior } = behaviorModule;

function npcSprite(npcId, { staticSprite = false, immovable = false } = {}) {
    const body = { immovable, velocity: { x: 0, y: 0 }, x: 100, y: 100, width: 20, height: 10,
        setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; } };
    return { npcId, x: 110, y: 110, body, _staticNpc: staticSprite || undefined,
        scene: { time: { now: 0, delayedCall: () => ({ remove() {} }) } } };
}
function behaviorFor(sprite, config) {
    const b = Object.create(NPCBehavior.prototype);
    Object.assign(b, { npcId: sprite.npcId, roomId: 'ward', homeRoomId: 'ward', homePosition: { x: 0, y: 0 },
        returningHome: false, chasePath: [], chasePathIndex: 0, _chaseAnchor: null, _lastChaseAt: 0,
        _gaveUpChase: false, direction: 'down', isMoving: false, playAnimation() {}, sprite });
    b.config = silently(() => b.parseConfig(config));
    b.npcBodyPos = () => ({ x: 0, y: 0 });
    b.canSeePlayerToFace = () => true;
    return b;
}
function punch(sprite, damage = 10) {
    const hits = [];
    const combat = { applyDamage: (id, d) => hits.push([id, d]) };
    window.rooms = { ward: { npcSprites: [sprite] } };
    emitted.length = 0;
    silently(() => landPunch(combat, sprite.npcId, damage));
    // what the real punch does next: knockback (the target is hit from the west)
    applyKnockback(sprite, 50, sprite.y);
    return hits;
}

test('a punched static NPC is not hostile but takes damage, emits npc_attacked and is not moved', () => {
    hostileSet.clear();
    const bed = npcSprite('patient_bed4', { staticSprite: true, immovable: true });
    const hits = punch(bed);
    assert.equal(window.npcHostileSystem.isNPCHostile('patient_bed4'), false, 'stays calm: still talkable');
    assert.deepEqual(hits, [['patient_bed4', 10]], 'damage still lands');
    assert.deepEqual(emitted.map((e) => e.type), ['npc_attacked:patient_bed4']);
    assert.deepEqual(bed.body.velocity, { x: 0, y: 0 }, 'no knockback');
});

test('a punched immovable NPC that walks turns hostile and chases, but takes no knockback', () => {
    hostileSet.clear();
    const walker = npcSprite('thandiwe', { immovable: true });
    const hits = punch(walker);
    assert.equal(window.npcHostileSystem.isNPCHostile('thandiwe'), true);
    assert.deepEqual(hits, [['thandiwe', 10]]);
    assert.deepEqual(emitted.map((e) => e.type), ['npc_attacked:thandiwe']);
    assert.deepEqual(walker.body.velocity, { x: 0, y: 0 }, 'immovable: no knockback');
    const b = behaviorFor(walker, { immovable: true });
    window.currentPlayerRoom = 'ward';
    assert.equal(silently(() => b.determineState({ x: 100, y: 0 })), 'chase');
});

test('an ordinary NPC is unchanged: hostile, damaged, event, knocked back, chases', () => {
    hostileSet.clear();
    const guard = npcSprite('guard');
    const hits = punch(guard);
    assert.equal(window.npcHostileSystem.isNPCHostile('guard'), true);
    assert.deepEqual(hits, [['guard', 10]]);
    assert.deepEqual(emitted.map((e) => e.type), ['npc_attacked:guard']);
    assert.ok(guard.body.velocity.x > 0, 'pushed away from the attacker');
    const b = behaviorFor(guard, {});
    window.currentPlayerRoom = 'ward';
    assert.equal(silently(() => b.determineState({ x: 100, y: 0 })), 'chase');
});

test('an already-hostile NPC gets damage only, no second event', () => {
    hostileSet.clear(); hostileSet.add('guard');
    const hits = punch(npcSprite('guard'));
    assert.deepEqual(hits, [['guard', 10]]);
    assert.equal(emitted.length, 0);
});

test('E7 R1: a punch that lands (damage above 0) stamps the NPC behaviour\'s last-hit time; a miss (0) does not', () => {
    hostileSet.clear(); hostileSet.add('guard');
    const stamps = [];
    window.npcBehaviorManager = { getBehavior: (id) => (id === 'guard' ? { noteHit: () => stamps.push(id) } : null) };
    try {
        punch(npcSprite('guard'), 10);
        assert.deepEqual(stamps, ['guard']);
        punch(npcSprite('guard'), 0);
        assert.deepEqual(stamps, ['guard'], 'a miss does not restart the calm clock');
    } finally { delete window.npcBehaviorManager; }
});

test('fallback: with no room sprite list, a static NPC found via the manager (_sprite) stays calm', () => {
    hostileSet.clear();
    const bed = npcSprite('patient_bed2', { staticSprite: true });
    const hits = [];
    const combat = { applyDamage: (id, d) => hits.push([id, d]) };
    const oldMgr = window.npcManager;
    window.rooms = {};
    window.npcManager = { getNPC: (id) => (id === 'patient_bed2' ? { _sprite: bed } : null) };
    emitted.length = 0;
    try { silently(() => landPunch(combat, 'patient_bed2', 10)); } finally { window.npcManager = oldMgr; }
    assert.equal(window.npcHostileSystem.isNPCHostile('patient_bed2'), false, 'stays calm via the fallback');
    assert.deepEqual(emitted.map((e) => e.type), ['npc_attacked:patient_bed2']);
});

test('the sprite passed in by the swing is used first, even with no rooms and no manager', () => {
    hostileSet.clear();
    const bed = npcSprite('patient_bed5', { staticSprite: true });
    window.rooms = {};
    silently(() => landPunch({ applyDamage() {} }, 'patient_bed5', 10, undefined, bed));
    assert.equal(window.npcHostileSystem.isNPCHostile('patient_bed5'), false);
});
