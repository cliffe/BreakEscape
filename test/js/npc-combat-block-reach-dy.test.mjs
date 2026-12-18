// A tall NPC (Dagon, _reachDy 25) standing a little above the player: raising the guard turns the player toward the
// NPC's centre (player-combat.js faceNearestHostile adds _reachDy), so the landing's cover test (npc-combat.js) must
// use the same centre, or the player faces down while the cover test sees the NPC up and every block and parry fails.
// Fails with the facingCovers call at the landing reverted to `npcSprite.y - player.y`.
// Run with: bin/test-js test/js/npc-combat-block-reach-dy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
if (!process.env.REC_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { NPCCombat } = await imp('systems/npc-combat.js');
const { AttackTelegraphSystem } = await imp('systems/attack-telegraph.js');
const { PlayerCombat } = await imp('systems/player-combat.js');

const chain = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'destroy' ? () => {} : k === 'then' ? undefined : chain()), apply: () => chain() });

function makeScene() {
    const scene = { time: { now: 0 }, timers: [] };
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

/** One swing from a tall NPC `above` px above the player's y, with the guard raised through the real faceNearestHostile. */
function swing({ above, reachDy, parry = false }) {
    const scene = makeScene();
    const combat = new NPCCombat(scene);
    const listeners = new Set();
    const sprite = {
        npcId: 'n', x: 100, y: 200 - above, _reachDy: reachDy, active: true, visible: true,
        scene: { anims: { exists: () => true } },
        anims: { isPlaying: false, stop() {} },
        play() {},
        once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
        off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
        complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } }
    };
    const dmg = [];
    const state = { isHostile: true, isKO: false, attackRange: 60, attackCooldown: 0, attackDamage: 20 };
    window.player = { x: 100, y: 200, lastDirection: 'right', body: null };
    window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
    window.npcHostileSystem = { getState: () => state, isNPCKO: () => false };
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', config: { hostile: {} } }) };
    window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
    window.rooms = {};
    window.npcAreaAttacks = null;
    window.minigameBlocksAttacks = undefined;
    window.spriteEffects = { flashDamage() {}, applyAttackTint() {}, clearAttackTint() {} };
    scene.add = { text: () => chain(), circle: () => chain() };
    scene.tweens = { add() {} };
    scene.textures = { exists: () => false };
    scene.cache = { bitmapFont: { exists: () => false } };
    window.attackTelegraph = new AttackTelegraphSystem(scene);

    // The guard goes up through the real faceNearestHostile (turns the player toward the NPC's centre)
    const pc = Object.create(PlayerCombat.prototype);
    pc.nearestHostile = () => sprite;
    assert.equal(pc.faceNearestHostile(80), true);
    const faced = window.player.lastDirection;
    window.playerCombat = { isBlocking: true, addStrain() {}, showBlockedHit() {}, consumeParry: () => parry };

    combat.performAttack('n', sprite, state);
    scene.tick(600);
    sprite.complete('npc-n-attack-down');
    scene.tick(5000);
    return { dmg, faced };
}

test('a tall NPC 6-13 px above the player: faceNearestHostile turns the player toward its centre, and the guard covers the hit', () => {
    for (const above of [6, 9, 13]) {
        const { dmg, faced } = swing({ above, reachDy: 25 });
        assert.equal(faced, 'down', `${above} px above, reachDy 25: the centre is 12-19 px below the player's y`);
        assert.equal(dmg.length, 1, 'the swing landed once');
        assert.ok(dmg[0] < 20, `${above} px above: a block lets only part of the 20 through, got ${dmg[0]}`);
    }
});

test('control: an 80 px NPC (reachDy 0) above the player is faced up and blocked as before', () => {
    const { dmg, faced } = swing({ above: 10, reachDy: 0 });
    assert.equal(faced, 'up');
    assert.ok(dmg[0] < 20, `blocked, got ${dmg[0]}`);
});

test('a parry from a tall NPC 6-13 px above the player: the press is consumed and no damage lands', () => {
    for (const above of [6, 9, 13]) {
        const { dmg, faced } = swing({ above, reachDy: 25, parry: true });
        assert.equal(faced, 'down', `${above} px above, reachDy 25: the player turns toward the centre`);
        assert.deepEqual(dmg, [], `${above} px above: a parry takes no damage at all, got ${dmg}`);
    }
});
