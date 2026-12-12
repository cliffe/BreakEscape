// A removed NPC must not land a hit. Phaser never sets `.destroyed`, so the guards in npc-combat.js used to
// pass for a destroyed sprite; they now use isGone (active false / no scene). Each test below fails with the
// guard reverted to `.destroyed`. The sprite is destroyed the way Phaser 3.60 does it: active=false,
// visible=false, body and scene undefined, and the cancel route is NOT called (timers and stale listeners fire).
// Run with: bin/test-js test/js/npc-combat-destroyed-guard.test.mjs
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

function makeSprite({ anims = true } = {}) {
    const listeners = new Set();
    const known = new Set(anims ? ['npc-n-attack-down', 'npc-n-hit-down', 'npc-n-idle-down'] : []);
    const sprite = {
        npcId: 'n', x: 100, y: 100, active: true, visible: true, played: [],
        scene: { anims: { exists: (k) => known.has(k) } },
        anims: { isPlaying: false, stop() {} },
        play(k) { sprite.played.push(k); },
        once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
        off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
        complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } }
    };
    return sprite;
}
/** Phaser 3.60 GameObject.destroy(): the flags it sets, nothing else (no `destroyed`). */
function phaserDestroy(s) { s.active = false; s.visible = false; s.body = undefined; s.scene = undefined; }

let dmg, scene, combat, sprite, state, tints;
const chain = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'destroy' ? () => {} : k === 'then' ? undefined : chain()), apply: () => chain() });
function setup(opts = {}) {
    scene = makeScene();
    combat = new NPCCombat(scene);
    sprite = makeSprite(opts);
    dmg = [];
    tints = [];
    state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 0, attackDamage: 10 };
    window.player = { x: 110, y: 100, lastDirection: 'left', body: null };
    window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
    window.playerCombat = {};
    window.npcHostileSystem = { getState: () => state, isNPCKO: () => state.isKO };
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', config: { hostile: {} } }) };
    window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
    window.rooms = {};
    window.npcAreaAttacks = null;
    window.minigameBlocksAttacks = undefined;
    window.spriteEffects = { flashDamage() {}, applyAttackTint: (s) => tints.push(['on', s]), clearAttackTint: (s) => tints.push(['off', s]) };
    const telegraph = new AttackTelegraphSystem(scene);
    scene.add = { text: () => chain(), circle: () => chain() };
    scene.tweens = { add() {} };
    scene.textures = { exists: () => false };
    scene.cache = { bitmapFont: { exists: () => false } };
    window.attackTelegraph = telegraph;
}

test('a sprite destroyed during the wind-up: the swing never plays and no damage lands', () => {
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(200);
    phaserDestroy(sprite);
    scene.tick(5000);
    assert.deepEqual(sprite.played, [], 'no attack animation on a dead sprite');
    assert.deepEqual(dmg, []);
});

test('a sprite destroyed mid-swing: a stale animationcomplete listener deals no damage', () => {
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    assert.deepEqual(sprite.played, ['npc-n-attack-down'], 'the swing is under way');
    phaserDestroy(sprite);
    sprite.complete('npc-n-attack-down');
    scene.tick(5000);
    assert.deepEqual(dmg, []);
});

test('a sprite destroyed during the fallback swing: the landing timer deals no damage and clears no tint on it', () => {
    setup({ anims: false });
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    assert.deepEqual(tints.map((t) => t[0]), ['on'], 'the red tint went on');
    phaserDestroy(sprite);
    scene.tick(5000);
    assert.deepEqual(dmg, []);
    assert.deepEqual(tints.map((t) => t[0]), ['on'], 'clearAttackTint is not called on a dead sprite');
});

test('applyAttackDamage on a destroyed sprite deals nothing', () => {
    setup();
    phaserDestroy(sprite);
    combat.applyAttackDamage('n', sprite, state);
    assert.deepEqual(dmg, []);
});

test('control: a live sprite swing still lands once', () => {
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    sprite.complete('npc-n-attack-down');
    assert.deepEqual(dmg, [10]);
});
