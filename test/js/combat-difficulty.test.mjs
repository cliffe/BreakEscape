// Fight difficulty dial (combat rework slice 1): resolution order, damage scaling of authored NPCs only,
// bystanders untouched, HP never scaled, and the engine wrapper reading the Story toggle and scenario value.
// Run with: bin/test-js test/js/combat-difficulty.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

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
  .split("'../utils/global-condition.js'").join(`'${dataUrl(read('utils/global-condition.js'))}'`)
  .split("'./hostile-config.js'").join(`'${hcUrl}'`)
  .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
  .split("'./interaction-walls.js'").join(`'${dataUrl(read('systems/interaction-walls.js'))}'`);
const hc = await import(hcUrl);
const { COMBAT_CONFIG } = await import(cfgUrl);
const hostile = await import(dataUrl(hostileSrc));
const sys = hostile.initNPCHostileSystem();
const { resolveChaseRange } = await import(dataUrl(read('systems/npc-chase-leash.js')));
const { evaluateGlobalCondition } = await import(dataUrl(read('utils/global-condition.js')));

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
