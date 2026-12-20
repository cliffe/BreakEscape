// Fight difficulty dial (combat rework slice 1): resolution order, damage scaling of authored NPCs only,
// bystanders untouched, HP never scaled, and the engine wrapper reading the Story toggle and scenario value.
// Run with: bin/test-js test/js/combat-difficulty.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const gcSrc = read('utils/global-condition.js').split("'./parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`);

const behaviors = new Map();
globalThis.window = {
  eventDispatcher: { emit: () => {}, on: () => {} },
  gameState: { globalVariables: {} },
  npcBehaviorManager: { getBehavior: (id) => behaviors.get(id) || null },
  gameScenario: null,
  beStoryMode: false
};

const cfgUrl = dataUrl(read('config/combat-config.js'));
const hcUrl = dataUrl(read('systems/hostile-config.js'));
const hostileSrc = read('systems/npc-hostile.js')
  .split("'../config/combat-config.js'").join(`'${cfgUrl}'`)
  .split("'../events/combat-events.js'").join(`'${dataUrl(read('events/combat-events.js'))}'`)
  .split("'../utils/global-condition.js'").join(`'${dataUrl(gcSrc)}'`)
  .split("'./hostile-config.js'").join(`'${hcUrl}'`)
  .split("'./glancing-hits.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/glancing-hits.js', import.meta.url), 'utf8')).toString('base64')}'`)
  .split("'./hostile-phases.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-phases.js', import.meta.url), 'utf8')).toString('base64')}'`)
  .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
  .split("'./interaction-walls.js'").join(`'${dataUrl(read('systems/interaction-walls.js'))}'`);
const hc = await import(hcUrl);
const { COMBAT_CONFIG } = await import(cfgUrl);
const hostile = await import(dataUrl(hostileSrc));
const sys = hostile.initNPCHostileSystem();
const { resolveChaseRange } = await import(dataUrl(read('systems/npc-chase-leash.js')));
const { evaluateGlobalCondition } = await import(dataUrl(gcSrc));

const parse = (hostileBlock) => hc.parseHostileConfig(hostileBlock === undefined ? {} : { hostile: hostileBlock }, { combatConfig: COMBAT_CONFIG, resolveChaseRange });
const stats = (hostileBlock, damageScale, globals = {}) => hc.configuredHostileStats('x', undefined, { behaviorHostile: parse(hostileBlock), globals, evaluateGlobalCondition, damageScale });

test('resolution order: toggle, scenario value, story with no authored hostile, else standard', () => {
  const r = hc.resolveFightDifficulty;
  assert.equal(r({ storyToggle: true, scenarioValue: 'hard', authorsHostiles: true }), 'story');
  assert.equal(r({ storyToggle: false, scenarioValue: 'hard', authorsHostiles: false }), 'hard');
  assert.equal(r({ scenarioValue: 'standard', authorsHostiles: false }), 'standard');
  assert.equal(r({ authorsHostiles: false }), 'story');
  assert.equal(r({ authorsHostiles: true }), 'standard');
  assert.equal(r({ scenarioValue: 'nonsense', authorsHostiles: true }), 'standard');
  assert.equal(r(), 'story');
});

test('scenarioAuthorsHostiles reads raw behavior.hostile objects in any room', () => {
  const none = { rooms: { a: { npcs: [{ id: 'n', behavior: { facePlayer: true } }] } } };
  const some = { rooms: { a: { npcs: [{ id: 'n' }] }, b: { npcs: [{ id: 'g', behavior: { hostile: { attackDamage: 5 } } }] } } };
  assert.equal(hc.scenarioAuthorsHostiles(none), false);
  assert.equal(hc.scenarioAuthorsHostiles(some), true);
  assert.equal(hc.scenarioAuthorsHostiles(null), false);
  // the live scenario has no room npcs: the NPC manager's records count (found by the 10 Dec live proof)
  assert.equal(hc.scenarioAuthorsHostiles({ rooms: { a: {} } }, new Map([['g', { behavior: { hostile: { attackDamage: 30 } } }]]).values()), true);
  assert.equal(hc.scenarioAuthorsHostiles({ rooms: { a: {} } }, new Map([['c', { behavior: {} }]]).values()), false);
  assert.equal(hc.scenarioAuthorsHostiles({ rooms: { a: { npcs: [{ behavior: { hostile: {} } }] } } }), true);
});

test('presets table: damage 0.6 / 1 / 1.4', () => {
  const t = COMBAT_CONFIG.fightDifficulty;
  assert.deepEqual([t.story.damage, t.standard.damage, t.hard.damage], [0.6, 1, 1.4]);
});

test('an authored attackDamage is scaled by the preset, never below 1', () => {
  assert.equal(stats({ attackDamage: 30 }, 0.6).attackDamage, 18);
  assert.equal(stats({ attackDamage: 30 }, 1).attackDamage, 30);
  assert.equal(stats({ attackDamage: 30 }, 1.4).attackDamage, 42);
  assert.equal(stats({ attackDamage: 1 }, 0.6).attackDamage, 1);
  assert.equal(stats({ attackDamage: 3 }, 0.6).attackDamage, 2);
});

test('a hostile block with no attackDamage is authored but keeps the unscaled default 10', () => {
  const s = stats({ chaseSpeed: 100 }, 0.6);
  assert.equal(s.bystander, false);
  assert.equal(s.attackDamage, 10);
});

test('a bystander (no hostile block) keeps 10 under every scale and is flagged', () => {
  for (const scale of [0.6, 1, 1.4]) {
    const s = stats(undefined, scale);
    assert.equal(s.attackDamage, 10);
    assert.equal(s.bystander, true);
  }
  assert.equal(parse(undefined).chaseSpeed, 145);
  assert.equal(parse(undefined).authored, false);
  assert.equal(parse({}).authored, true);
});

test('HP is never scaled, and statsWhen damage rows are scaled', () => {
  const s = stats({ attackDamage: 30, maxHP: 150, startHP: 80 }, 0.6);
  assert.equal(s.maxHP, 150);
  assert.equal(s.startHP, 80);
  const w = stats({ attackDamage: 30, statsWhen: [{ condition: 'globalVars.doom_level >= 50', attackDamage: 50, maxHP: 200 }] }, 0.6, { doom_level: 60 });
  assert.equal(w.attackDamage, 30);
  assert.equal(w.maxHP, 200);
});

test('createHostileState carries the bystander flag, defaulting to bystander', () => {
  const d = { combatConfig: COMBAT_CONFIG };
  assert.equal(hc.createHostileState('n', {}, d).bystander, true);
  assert.equal(hc.createHostileState('n', { bystander: false }, d).bystander, false);
});

test('the engine reads the Story toggle and the scenario value (reader test)', () => {
  const scen = (fd) => ({ combat: fd ? { fightDifficulty: fd } : undefined, rooms: { r: { npcs: [{ id: 'g', behavior: { hostile: { attackDamage: 30 } } }] } } });
  behaviors.set('guard', { config: { hostile: parse({ attackDamage: 30 }) } });
  window.gameScenario = scen('standard');
  window.beStoryMode = false;
  assert.equal(hostile.currentFightDifficulty(), 'standard');
  sys.setNPCHostile('guard', true);
  assert.equal(sys.getState('guard').attackDamage, 30);
  assert.equal(sys.getState('guard').bystander, false);
  window.gameScenario = scen('hard');
  assert.equal(hostile.currentFightDifficulty(), 'hard');
  window.gameScenario = scen(undefined);
  assert.equal(hostile.currentFightDifficulty(), 'standard');
  window.gameScenario = { rooms: {} };
  assert.equal(hostile.currentFightDifficulty(), 'story');
});

test('a toggle change takes effect at refresh (room entry / respawn), not mid-fight', () => {
  window.gameScenario = { rooms: { r: { npcs: [{ id: 'g2', behavior: { hostile: { attackDamage: 30 } } }] } } };
  window.beStoryMode = false;
  behaviors.set('g2', { config: { hostile: parse({ attackDamage: 30 }) } });
  sys.setNPCHostile('g2', true);
  assert.equal(sys.getState('g2').attackDamage, 30);
  window.beStoryMode = true;
  assert.equal(sys.getState('g2').attackDamage, 30, 'unchanged until refresh');
  sys.refreshStats();
  assert.equal(sys.getState('g2').attackDamage, 18);
  window.beStoryMode = false;
  sys.refreshStats();
  assert.equal(sys.getState('g2').attackDamage, 30);
});

test('a scenario whose fightDifficulty is story lowers authored damage live; a bystander stays 10', () => {
  window.beStoryMode = false;
  window.gameScenario = { combat: { fightDifficulty: 'story' }, rooms: {} };
  behaviors.set('g3', { config: { hostile: parse({ attackDamage: 30 }) } });
  behaviors.set('by', { config: { hostile: parse(undefined) } });
  sys.setNPCHostile('g3', true);
  sys.setNPCHostile('by', true);
  assert.equal(sys.getState('g3').attackDamage, 18);
  assert.equal(sys.getState('by').attackDamage, 10);
  assert.equal(sys.getState('by').bystander, true);
});

test('the server answer combat.resolvedFightDifficulty is preferred; the Story toggle still wins (R1 M3)', () => {
  window.beStoryMode = false;
  // no hostile NPC loaded in the client, but the server saw one in a later room: standard from the start
  window.npcManager = { npcs: new Map() };
  window.gameScenario = { combat: { resolvedFightDifficulty: 'standard' }, rooms: { a: {} } };
  assert.equal(hostile.currentFightDifficulty(), 'standard');
  window.gameScenario = { combat: { resolvedFightDifficulty: 'hard' }, rooms: {} };
  assert.equal(hostile.currentFightDifficulty(), 'hard');
  window.gameScenario = { combat: { resolvedFightDifficulty: 'story' }, rooms: { a: {} } };
  window.npcManager = { npcs: new Map([['g', { behavior: { hostile: { attackDamage: 30 } } }]]) };
  assert.equal(hostile.currentFightDifficulty(), 'story', 'the server value is not overridden by the loaded-so-far fallback');
  window.gameScenario = { combat: { resolvedFightDifficulty: 'standard' }, rooms: {} };
  window.beStoryMode = true;
  assert.equal(hostile.currentFightDifficulty(), 'story');
  window.beStoryMode = false;
  // an unknown word falls back to the client's own reading
  window.gameScenario = { combat: { resolvedFightDifficulty: 'nonsense' }, rooms: {} };
  assert.equal(hostile.currentFightDifficulty(), 'standard');
  window.npcManager = undefined;
  assert.equal(hostile.currentFightDifficulty(), 'story');
});

test('room_entered refreshes live hostile damage through the real event subscription (R1 M4)', () => {
  const handlers = new Map();
  const prevDispatcher = window.eventDispatcher;
  window.eventDispatcher = {
    emit: (name, data) => (handlers.get(name) || []).forEach((fn) => fn(data)),
    on: (name, fn) => { handlers.set(name, [...(handlers.get(name) || []), fn]); }
  };
  try {
    window.beStoryMode = false;
    window.gameScenario = { combat: { resolvedFightDifficulty: 'standard' }, rooms: {} };
    behaviors.set('door_guard', { config: { hostile: parse({ attackDamage: 30 }) } });
    const own = hostile.initNPCHostileSystem(); // the dispatcher is set before init, as in the game
    assert.equal((handlers.get('room_entered') || []).length, 1, 'init subscribed to room_entered');
    own.setNPCHostile('door_guard', true);
    assert.equal(own.getState('door_guard').attackDamage, 30);
    window.beStoryMode = true; // the menu toggle: nothing changes mid-room
    assert.equal(own.getState('door_guard').attackDamage, 30);
    window.eventDispatcher.emit('room_entered', { roomId: 'next' });
    assert.equal(own.getState('door_guard').attackDamage, 18, 'the next room entry applies it');
    window.beStoryMode = false;
    window.eventDispatcher.emit('room_entered', { roomId: 'back' });
    assert.equal(own.getState('door_guard').attackDamage, 30);
  } finally {
    window.eventDispatcher = prevDispatcher;
    window.beStoryMode = false;
  }
});

test('a room-entry refresh re-evaluates statsWhen damage against the current globals and leaves cooldown alone (R1 m5)', () => {
  window.beStoryMode = false;
  window.gameScenario = { combat: { fightDifficulty: 'standard' }, rooms: {} };
  window.gameState.globalVariables = { doom_level: 0 };
  behaviors.set('tier', { config: { hostile: parse({ attackDamage: 10, attackCooldown: 2000,
    statsWhen: [{ condition: 'globalVars.doom_level >= 50', attackDamage: 40, attackCooldown: 900 }] }) } });
  sys.setNPCHostile('tier', true);
  assert.equal(sys.getState('tier').attackDamage, 10);
  assert.equal(sys.getState('tier').attackCooldown, 2000);
  window.gameState.globalVariables = { doom_level: 60 };
  sys.refreshStats();
  assert.equal(sys.getState('tier').attackDamage, 40, 'the new row\'s damage applies at the door');
  assert.equal(sys.getState('tier').attackCooldown, 2000, 'cooldown keeps the value from the turn');
  window.gameState.globalVariables = {};
});
