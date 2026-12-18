// A tall NPC (Dagon, _reachDy 25) lands a hit on a player standing a little above its reach point (the centre the
// swing, the cover test and faceNearestHostile all use). The knockback must push away from that reach point; pushing
// from the raw sprite centre sends a player who is below the centre but above the reach point DOWN, into the NPC.
// Fails with the landing's applyKnockback call reverted to `npcSprite.y`.
// Run with: bin/test-js test/js/npc-combat-knockback-reach-dy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
if (!process.env.REC_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { NPCCombat } = await imp('systems/npc-combat.js');
const { AttackTelegraphSystem } = await imp('systems/attack-telegraph.js');

const chain = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'destroy' ? () => {} : k === 'then' ? undefined : chain()), apply: () => chain() });

function makeScene() {
    const scene = { time: { now: 0 }, timers: [], anims: { exists: () => false } };
    scene.time.delayedCall = (ms, fn) => {
        const t = { at: scene.time.now + ms, fn, dead: false, remove() { t.dead = true; } };
        scene.timers.push(t);
        return t;
    };
    scene.tick = (ms) => {
        const end = scene.time.now + ms;
        for (;;) {
            const due = scene.timers.filter((t) => !t.dead && t.at <= end).sort((a, b) => a.at - b.at)[0];
            if (!due) break;
            scene.time.now = due.at; due.dead = true; due.fn();
        }
        scene.time.now = end;
    };
    return scene;
}

/** One unguarded swing that lands on a player at y 200; the NPC sprite's y is `npcY`. Returns the player's knockback velocity. */
function landedHit({ npcY, reachDy }) {
    const scene = makeScene();
    const combat = new NPCCombat(scene);
    const listeners = new Set();
    const sprite = {
        npcId: 'n', x: 100, y: npcY, _reachDy: reachDy, active: true, visible: true,
        scene: { anims: { exists: () => true } },
        anims: { isPlaying: false, stop() {} },
        play() {},
        once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
        off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
        complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } }
    };
    const dmg = [];
    const velocities = [];
    const state = { isHostile: true, isKO: false, attackRange: 60, attackCooldown: 0, attackDamage: 20 };
    window.player = {
        x: 100, y: 200, lastDirection: 'right', scene,
        anims: { isPlaying: false, stop() {} }, play() {},
        body: { x: 92, y: 184, width: 16, height: 16, velocity: { x: 0, y: 0 }, setVelocity(vx, vy) { velocities.push([vx, vy]); } }
    };
    window.currentPlayerRoom = undefined;
    window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
    window.npcHostileSystem = { getState: () => state, isNPCKO: () => false };
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', config: { hostile: {} } }) };
    window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
    window.rooms = {};
    window.npcAreaAttacks = null;
    window.minigameBlocksAttacks = undefined;
    window.spriteEffects = { flashDamage() {}, applyAttackTint() {}, clearAttackTint() {} };
    window.playerCombat = { isBlocking: false, addStrain() {}, showBlockedHit() {}, consumeParry: () => false };
    scene.add = { text: () => chain(), circle: () => chain() };
    scene.tweens = { add() {} };
    scene.textures = { exists: () => false };
    scene.cache = { bitmapFont: { exists: () => false } };
    window.attackTelegraph = new AttackTelegraphSystem(scene);

    combat.performAttack('n', sprite, state);
    scene.tick(600);
    sprite.complete('npc-n-attack-down');
    scene.tick(5000);
    return { dmg, velocities };
}

test('a tall NPC whose reach point is below the player: the hit pushes the player up, away from it', () => {
    // Sprite centre 6-13 px above the player (so the player is below the centre), reach point 25 px below the centre: 12-19 px below the player.
    for (const above of [6, 9, 13]) {
        const { dmg, velocities } = landedHit({ npcY: 200 - above, reachDy: 25 });
        assert.equal(dmg.length, 1, 'the swing landed');
        assert.ok(velocities.length >= 1, "a knockback push");
        assert.ok(velocities[0][1] < 0, `${above} px below the sprite centre, the reach point below the player: pushed up (away from the reach point), got vy ${velocities[0][1]}`);
    }
});

test('control: an 80 px NPC (reachDy 0) above the player pushes it down, away, as before', () => {
    const { velocities } = landedHit({ npcY: 190, reachDy: 0 });
    assert.ok(velocities.length >= 1, "a knockback push");
    assert.ok(velocities[0][1] > 0, `pushed down, got vy ${velocities[0][1]}`);
});

test('a tall NPC whose reach point is above the player still pushes it down', () => {
    // Sprite centre 40 px above the player, reach point 15 px above: the player is below the reach point.
    const { velocities } = landedHit({ npcY: 160, reachDy: 25 });
    assert.ok(velocities.length >= 1, "a knockback push");
    assert.ok(velocities[0][1] > 0, `pushed down, got vy ${velocities[0][1]}`);
});
