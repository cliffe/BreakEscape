// A punched bystander (an NPC with no behavior.hostile block, as in every ca* episode) keeps today's numbers
// under story, standard and hard: damage 10, chase speed 145, bystander flag set, default HP and cooldown.
// Later slices extend this file with each NPC-side rule they add (poise, guard, tokens, committed swing).
// Run with: bin/test-js test/js/combat-bystander-pins.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const hc = await import(dataUrl(read('systems/hostile-config.js')));
const { COMBAT_CONFIG } = await import(dataUrl(read('config/combat-config.js')));
const { resolveChaseRange } = await import(dataUrl(read('systems/npc-chase-leash.js')));
const FS = await import(dataUrl(read('systems/fight-styles.js')));
const { evaluateGlobalCondition } = await import(dataUrl(read('utils/global-condition.js').replace("'./parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`)));

const caShaped = { rooms: { office: { npcs: [{ id: 'clerk', behavior: { facePlayer: true } }, { id: 'boss' }] } } };

for (const preset of ['story', 'standard', 'hard']) {
  test(`bystander under ${preset}: damage 10, speed 145, flagged, defaults`, () => {
    assert.equal(hc.scenarioAuthorsHostiles(caShaped), false);
    const scale = COMBAT_CONFIG.fightDifficulty[preset].damage;
    const behavior = caShaped.rooms.office.npcs[0].behavior;
    const parsed = hc.parseHostileConfig(behavior, { combatConfig: COMBAT_CONFIG, resolveChaseRange });
    const stats = hc.configuredHostileStats('clerk', undefined, { behaviorHostile: parsed, globals: {}, evaluateGlobalCondition, damageScale: scale });
    const state = hc.createHostileState('clerk', stats, { combatConfig: COMBAT_CONFIG });
    assert.equal(parsed.authored, false);
    assert.equal(parsed.chaseSpeed, 145);
    assert.equal(state.attackDamage, 10);
    assert.equal(state.maxHP, 100);
    assert.equal(state.attackCooldown, 2000);
    assert.equal(state.bystander, true);
    assert.equal(parsed.poise, undefined);
  });
}

test('an NPC with a hostile block is not a bystander', () => {
  const parsed = hc.parseHostileConfig({ hostile: { chaseSpeed: 100 } }, { combatConfig: COMBAT_CONFIG, resolveChaseRange });
  const stats = hc.configuredHostileStats('g', undefined, { behaviorHostile: parsed, globals: {}, evaluateGlobalCondition });
  assert.equal(stats.bystander, false);
});

test('hostile.bystander: true takes the leash and nothing else', () => {
  const deps = { combatConfig: COMBAT_CONFIG, resolveChaseRange };
  const plain = hc.parseHostileConfig({}, deps);
  const leashed = hc.parseHostileConfig({ hostile: { leash: true, bystander: true } }, deps);
  assert.deepEqual(leashed, { ...plain, leash: true });
  const stats = hc.configuredHostileStats('s', undefined, { behaviorHostile: leashed, globals: {}, evaluateGlobalCondition, damageScale: 2 });
  assert.deepEqual(stats, hc.configuredHostileStats('s', undefined, { behaviorHostile: plain, globals: {}, evaluateGlobalCondition, damageScale: 2 }));
  assert.equal(stats.bystander, true);
  const only = { rooms: { a: { npcs: [{ behavior: { hostile: { leash: true, bystander: true } } }] } } };
  assert.equal(hc.scenarioAuthorsHostiles(only), false);
});

test('a scenario with a hostile block anywhere resolves to standard, none to story', () => {
  assert.equal(hc.resolveFightDifficulty({ authorsHostiles: hc.scenarioAuthorsHostiles(caShaped) }), 'story');
  const withGuard = { rooms: { a: { npcs: [{ behavior: { hostile: {} } }] } } };
  assert.equal(hc.resolveFightDifficulty({ authorsHostiles: hc.scenarioAuthorsHostiles(withGuard) }), 'standard');
});

// ---- Slice 2: a bystander's swing timing is today's (rest stamped at the swing start, no first-swing delay; seeded +-15% jitter on the cooldown since Slice 4 R2 m3)
{
  if (!process.env.POISE_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
  globalThis.window = globalThis;
  const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
  const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
  globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
  const { NPCCombat } = await import(new URL('../../public/break_escape/js/systems/npc-combat.js', import.meta.url).href);

  const rig = (bystander) => {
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
    scene.anims = { exists: () => true, get: () => ({ duration: 750 }) };
    const sprite = { npcId: 'n', x: 100, y: 100, active: true, destroyed: false, scene, anims: { isPlaying: false, stop() {} }, play() {}, once() {}, off() {} };
    const state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage: 10, bystander };
    window.player = { x: 110, y: 100, lastDirection: 'left' };
    window.playerHealth = { damage() {}, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
    window.npcHostileSystem = { getState: () => state, isNPCKO: () => false };
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', config: {} }) };
    window.attackTelegraph = null;
    window.rooms = {};
    return { scene, sprite, combat: new NPCCombat(scene) };
  };

  test('bystander swing timing: starts at once, next swing one seeded-jitter cooldown after the start, whatever cancels the swing', () => {
    const { restJitterFactor } = FS;
    const due = Math.round(2000 * restJitterFactor('n', 1, COMBAT_CONFIG.npc.restJitter));
    assert.notEqual(due, 2000, 'the seed for swing 1 of n moves it off the flat 2000');
    assert.ok(due >= 1700 && due <= 2300);
    for (const cancelAt of [100, 500, 900]) {
      const { scene, sprite, combat } = rig(true);
      assert.equal(combat.attemptAttack('n', sprite), true, 'no first-swing delay');
      scene.tick(cancelAt);
      combat.cancelAttack('n', 'hit');
      assert.equal(combat.restUntil.get('n'), due, `cancel at ${cancelAt}: rest still ends at start + jittered cooldown`);
      scene.tick(due - 1 - cancelAt);
      assert.equal(combat.canAttack('n'), false);
      scene.tick(1);
      assert.equal(combat.canAttack('n'), true);
    }
  });

  test('an authored NPC does wait the first-swing delay (contrast)', () => {
    const { sprite, combat } = rig(false);
    assert.equal(combat.attemptAttack('n', sprite), false);
  });
}

// ---- Open and glancing hits: a punched bystander is never classified, so every jab is 10 (the glancing rule is for authored foes)
{
  globalThis.window = globalThis;
  const { engineModuleUrl } = await import('./helpers/engine-module-url.mjs');
  const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
  const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
  globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
  const stubs = { 'systems/interaction-walls.js': 'export const wallClearFrom = () => true; export const playerFeet = (p) => ({ x: p.x, y: p.y + 31 }); export const feetClear = () => true; export const doorGapRects = () => [];' };
  const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs }));
  test('a bystander is left out of the glancing classification (five jabs of 10 stay 10)', () => {
    window.npcCombat = { isOpenNow: () => false, isGuarding: () => false };
    window.npcHostileSystem = { getState: (id) => ({ bystander: id === 'clerk' }) };
    const infos = PlayerCombat.prototype.classifyHits.call({ throwRecord: null }, [
      { npcId: 'clerk', isHostile: true }, { npcId: 'guard', isHostile: true }]);
    assert.equal(infos.has('clerk'), false, 'no classification: applyDamage takes today\'s full-damage path');
    assert.equal(infos.has('guard'), true);
  });
}
