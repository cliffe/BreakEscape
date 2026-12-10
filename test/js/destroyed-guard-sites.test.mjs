// A removed NPC (removeNpcFromScene -> sprite.destroy()) must vanish from every reader of room.npcSprites.
// Phaser 3.60 destroy() sets active=false, visible=false, body=undefined, scene=undefined and never `.destroyed`.
// Each test fails if its guard goes back to `.destroyed`, and the list tests fail if removeNpcFromScene stops
// splicing the sprite out of room.npcSprites. Real code under test: NPCGameBridge.removeNpcFromScene, NPCCombat,
// PlayerCombat.nearestHostile, and game.js findNPCsAtPosition / allNpcSprites / roomHasActiveHostile (cut from source).
// Run with: bin/test-js test/js/destroyed-guard-sites.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';
import { isGone } from '../../public/break_escape/js/utils/phaser-alive.js';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
if (!process.env.REC_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const { NPCCombat } = await import(pathToFileURL(join(js, 'systems/npc-combat.js')).href);
const { AttackTelegraphSystem } = await import(pathToFileURL(join(js, 'systems/attack-telegraph.js')).href);
const { NPCGameBridge } = await import(engineModuleUrl('systems/npc-game-bridge.js'));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', {
    stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK, 'systems/npc-sprites.js': STUB_NPC_SPRITES,
        'systems/interaction-walls.js': 'export const wallClearFrom = () => true; export const playerFeet = (p) => p;' } }));

// ── cut the three game.js helpers out of source ──
const gameSrc = readFileSync(join(js, 'core/game.js'), 'utf8');
function fnSource(name) {
    const at = gameSrc.indexOf(`\nfunction ${name}(`);
    assert.ok(at >= 0, `game.js has ${name}`);
    let depth = 0;
    for (let i = gameSrc.indexOf('{', gameSrc.indexOf(')', at)); i < gameSrc.length; i++) {
        if (gameSrc[i] === '{') depth++;
        if (gameSrc[i] === '}' && --depth === 0) return gameSrc.slice(at + 1, i + 1);
    }
    throw new Error('unbalanced');
}
const gameFns = new Function('isGone', 'playerFeet', 'sameRoomFrom',
    `${fnSource('allNpcSprites')}\n${fnSource('findNPCsAtPosition')}\n${fnSource('roomHasActiveHostile')}\nreturn { allNpcSprites, findNPCsAtPosition, roomHasActiveHostile };`)(
    isGone, (p) => p, () => true);

function phaserDestroy(s) { s.active = false; s.visible = false; s.body = undefined; s.scene = undefined; }
function makeScene() {
    const scene = { time: { now: 0 }, timers: [] };
    scene.time.delayedCall = (ms, fn) => { const t = { at: scene.time.now + ms, fn, dead: false, remove() { t.dead = true; } }; scene.timers.push(t); return t; };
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
const chain = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'destroy' ? () => {} : k === 'then' ? undefined : chain()), apply: () => chain() });

/** A hostile NPC sprite in room r1, listeners kept so a stale animationcomplete can fire. */
function makeNpc(id = 'n') {
    const listeners = new Set();
    const known = new Set([`npc-${id}-attack-down`, `npc-${id}-hit-down`, `npc-${id}-idle-down`]);
    const s = {
        npcId: id, _isNPC: true, x: 100, y: 100, active: true, visible: true, played: [],
        scene: { anims: { exists: (k) => known.has(k) } }, anims: { isPlaying: false, stop() {} },
        getBounds: () => ({ left: s.x - 40, right: s.x + 40, top: s.y - 40, bottom: s.y + 40 }),
        play(k) { s.played.push(k); },
        once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
        off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
        complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } },
        destroy() { phaserDestroy(s); }
    };
    return s;
}

let dmg, scene, combat, sprite, state, room, bridge;
function setup() {
    scene = makeScene();
    combat = new NPCCombat(scene);
    sprite = makeNpc();
    room = { npcSprites: [sprite, makeNpc('other')] };
    room.npcSprites[1].x = 900; // far away
    dmg = [];
    state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 0, attackDamage: 10 };
    window.player = { x: 110, y: 100, lastDirection: 'left', body: null };
    window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
    window.playerCombat = {};
    window.npcCombat = combat;
    window.npcHostileSystem = { getState: () => state, isNPCKO: () => state.isKO, isNPCHostile: (id) => id === 'n' };
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', config: { hostile: {} } }) };
    window.npcManager = { getNPC: (id) => ({ displayName: id, roomId: 'r1', _sprite: id === 'n' ? sprite : undefined }) };
    window.rooms = { r1: room };
    window.currentPlayerRoom = 'r1';
    window.npcAreaAttacks = null;
    window.minigameBlocksAttacks = undefined;
    window.RoomStateSync = { removeNpcFromScene: async () => ({}) };   // never write a game row
    window.spriteEffects = { flashDamage() {}, applyAttackTint() {}, clearAttackTint() {} };
    scene.add = { text: () => chain(), circle: () => chain() };
    scene.tweens = { add() {} };
    scene.textures = { exists: () => false };
    scene.cache = { bitmapFont: { exists: () => false } };
    window.attackTelegraph = new AttackTelegraphSystem(scene);
    bridge = new NPCGameBridge();
}

test('removeNpcFromScene mid-swing: no damage lands, and the sprite leaves room.npcSprites', async () => {
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    assert.deepEqual(sprite.played, ['npc-n-attack-down'], 'the swing is under way');
    const list = room.npcSprites;
    const res = await bridge.removeNpcFromScene('n');
    assert.equal(res.success, true);
    sprite.complete('npc-n-attack-down');
    scene.tick(5000);
    assert.deepEqual(dmg, [], 'a removed NPC deals no damage');
    assert.equal(room.npcSprites, list, 'spliced in place: the NPC colliders hold this array');
    assert.deepEqual(room.npcSprites.map((s) => s.npcId), ['other']);
});

test('removeNpcFromScene: the removed NPC is no target for the player and no tap-to-talk hit', async () => {
    setup();
    const pc = new PlayerCombat({});
    assert.equal(pc.nearestHostile(200), sprite, 'control: a live hostile in range is the target');
    assert.deepEqual(gameFns.findNPCsAtPosition(100, 100), [sprite, ], 'control: a tap on her finds her');
    assert.equal(gameFns.roomHasActiveHostile(), true, 'control: the room has a hostile');
    await bridge.removeNpcFromScene('n');
    assert.equal(pc.nearestHostile(200), null, 'not a target');
    assert.deepEqual(gameFns.findNPCsAtPosition(100, 100), [], 'no tap-to-talk hit on her old spot');
    assert.equal(gameFns.roomHasActiveHostile(), false);
});

test('a destroyed sprite still in the list (list not yet cleaned) is skipped by every reader', () => {
    setup();
    const pc = new PlayerCombat({});
    sprite.destroy();   // getBounds, x, y still answer: a position test is no guard
    assert.equal(pc.nearestHostile(200), null);
    assert.deepEqual(gameFns.findNPCsAtPosition(100, 100), []);
    assert.deepEqual(gameFns.allNpcSprites().map((s) => s.npcId), ['other']);
    assert.equal(gameFns.roomHasActiveHostile(), false);
});

test('a picked-up-style inactive object in its scene is not "gone": allNpcSprites keeps an NPC with active=false only if scene is live', () => {
    setup();
    sprite.active = false;   // inactive, still in its scene: not destroyed
    assert.equal(isGone(sprite), false);
    assert.deepEqual(gameFns.allNpcSprites().map((s) => s.npcId), ['n', 'other']);
});

test('removeNpcFromScene splices the sprite out of every room list, also after the NPC walked to another room', async () => {
    setup();
    // the sprite was created in r1 and stays in r1's list; the walker has since moved its roomId to r2
    const r2 = { npcSprites: [makeNpc('r2other')] };
    window.rooms = { r1: room, r2 };
    window.npcManager = { getNPC: (id) => ({ displayName: id, roomId: 'r2', _sprite: undefined }) };
    const list = room.npcSprites;
    await bridge.removeNpcFromScene('n');
    assert.equal(room.npcSprites, list, 'spliced in place');
    assert.deepEqual(room.npcSprites.map((s) => s.npcId), ['other'], 'the ghost left the spawn-room list');
    assert.equal(isGone(sprite), true, 'found through the room lists although roomId points elsewhere, and destroyed');
    assert.deepEqual(r2.npcSprites.map((s) => s.npcId), ['r2other'], 'other lists are untouched');
});
