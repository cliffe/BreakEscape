// Room tether through the real wiring: a punch from outside the room (PlayerCombat.checkForHits), and the
// regen hold as core/game.js passes it to startPlayerRegen.
// Run with: node test/js/npc-room-tether-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { engineModuleUrl, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

if (!process.env.GUARD_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
globalThis.window = globalThis;
const anyConst = () => new Proxy(function () {}, { get: () => anyConst() });
globalThis.Phaser = new Proxy({}, { get: () => anyConst() });
const stubs = {
    'systems/interaction-walls.js': 'export const wallClearFrom = () => true; export const playerFeet = (p) => ({ x: p.x, y: p.y }); export const feetClear = () => true; export const doorGapRects = () => [];',
    'systems/npc-sprites.js': STUB_NPC_SPRITES
};
const { PlayerCombat, punchOrigin } = await import(engineModuleUrl('systems/player-combat.js', { stubs }));
const { startPlayerRegen } = await import(engineModuleUrl('systems/player-regen.js'));
const { COMBAT_CONFIG } = await import(engineModuleUrl('config/combat-config.js'));
const behaviorModule = (await import(engineModuleUrl('systems/npc-behavior.js', { stubs }))).default;
const { NPCBehavior, NPCBehaviorManager } = behaviorModule;

function boss() {
    const b = Object.create(NPCBehavior.prototype);
    Object.assign(b, { npcId: 'dagon', roomId: 'shrine', homeRoomId: 'shrine', config: { hostile: { roomTether: 'stay' } }, _engaged: true, _lastChaseAt: Date.now(), _wasHurtAtLoad: false });
    const m = Object.create(NPCBehaviorManager.prototype);
    m.behaviors = new Map([['dagon', b]]);
    window.npcBehaviorManager = m;
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
    return b;
}

test('a real punch from outside the room shows the grey 0 and lands nothing; inside it is a hit', () => {
    boss();
    const scene = { time: { now: 1000, delayedCall: () => ({ remove() {} }) }, anims: { exists: () => false } };
    const pc = new PlayerCombat(scene);
    const blocked = [], applied = [];
    pc.showBlockedHit = (s, d) => blocked.push(d);
    pc.classifyHits = (hits) => { applied.push(...hits.map(h => h.npcId)); return new Map(); };
    pc.applyDamage = () => {};
    window.player = { x: 100, y: 100, lastDirection: 'right' };
    const { x: ox, y: oy } = punchOrigin(window.player);      // the feet
    const sprite = { npcId: 'dagon', x: ox + 20, y: oy, visible: true, active: true, body: { center: { x: ox + 20, y: oy }, left: ox + 10, right: ox + 30, top: oy - 10, bottom: oy + 10, width: 20, height: 20 } };
    window.rooms = { shrine: { npcSprites: [sprite] } };
    const punch = () => pc.checkForHits();
    window.currentPlayerRoom = 'hall';
    punch();
    assert.deepEqual(blocked, [0]);
    assert.deepEqual(applied, []);
    window.currentPlayerRoom = 'shrine';
    punch();
    assert.deepEqual(applied, ['dagon']);
    assert.deepEqual(blocked, [0]);
});

test('game.js wiring: the regen timer it starts heals nothing while the manager holds it', (t) => {
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1000 });
    const src = readFileSync(join(js, 'core/game.js'), 'utf8');
    const call = src.match(/window\.playerRegen = startPlayerRegen\(\{[\s\S]*?\}\);\n/)[0];
    const b = boss();
    let healed = 0;
    window.playerHealth = { getHP: () => 10, getMaxHP: () => 100, isKO: () => false, heal: (n) => { healed += n; } };
    window.eventDispatcher = { on() {}, off() {} };
    const scenario = { playerRegen: { delayMs: 0, tickMs: 1000, hpPerTick: 1, capFraction: 0.5 } };
    new Function('window', 'startPlayerRegen', 'gameScenario', 'COMBAT_CONFIG', call)(window, startPlayerRegen, scenario, COMBAT_CONFIG);
    window.currentPlayerRoom = 'hall';
    b._lastChaseAt = Date.now();
    t.mock.timers.tick(3000);
    assert.equal(healed, 0);
    window.currentPlayerRoom = 'shrine';
    t.mock.timers.tick(1000);
    assert.equal(healed, 1);
    window.playerRegen.stop();
});
