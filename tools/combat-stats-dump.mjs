#!/usr/bin/env node
// Dumps every NPC's combat numbers as the engine's own resolvers compute them, for the stats golden
// (test/fixtures/combat_stats_golden.json, test/js/combat-stats-golden.test.mjs).
//
// Each scenario.json.erb is rendered with the validator's ERB binding (lib/break_escape/scenario_binding.rb),
// then every NPC's behavior config goes through systems/hostile-config.js (parseHostileConfig,
// configuredHostileStats, createHostileState) with the real COMBAT_CONFIG, resolveChaseRange and
// evaluateGlobalCondition passed in as deps, the way npc-behavior.js and npc-hostile.js do.
// NPCs with no hostile block all resolve to the engine defaults; they are listed by id per scenario
// and the defaults are resolved once.
//
// Usage: node tools/combat-stats-dump.mjs            print the JSON
//        node tools/combat-stats-dump.mjs --write    rewrite the golden fixture
//        node tools/combat-stats-dump.mjs --check    exit 1 if the golden differs
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const js = join(root, 'public/break_escape/js');
export const GOLDEN = join(root, 'test/fixtures/combat_stats_golden.json');

// These modules import nothing (bar global-condition's './parse-literal.js', pointed at the real file), so a
// data: URL of the source loads them without a package type.
const parseLiteralUrl = pathToFileURL(join(js, 'utils/parse-literal.js')).href;
const load = (rel) => import('data:text/javascript;base64,' + Buffer.from(readFileSync(join(js, rel), 'utf8')
    .split("'./parse-literal.js'").join(`'${parseLiteralUrl}'`)).toString('base64'));
const { parseHostileConfig, configuredHostileStats, createHostileState, resolveFightDifficulty, scenarioAuthorsHostiles } = await load('systems/hostile-config.js');
const { resolveFightStyle, resolvePoise, resolveStaggerMs, restAfterSwing, resolveGuardReactivity, resolveGuardBreakAt } = await load('systems/fight-styles.js');
const { COMBAT_CONFIG } = await load('config/combat-config.js');
const { resolveChaseRange } = await load('systems/npc-chase-leash.js');
const { evaluateGlobalCondition } = await load('utils/global-condition.js');

const RENDER = `$PROGRAM_NAME = 'x'
require 'json'
require 'erb'
require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
out = {}
Dir.glob(File.join(${JSON.stringify(join(root, 'scenarios'))}, '*', 'scenario.json.erb')).sort.each do |path|
  id = File.basename(File.dirname(path))
  begin
    s = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(path), {}))
  rescue StandardError => e
    out[id] = { 'error' => e.class.to_s }
    next
  end
  npcs = []
  (s['rooms'] || {}).each do |room_id, room|
    (room['npcs'] || []).each { |n| npcs << { 'id' => n['id'], 'room' => room_id, 'behavior' => n['behavior'] } }
  end
  out[id] = { 'globals' => s['globalVariables'] || {}, 'npcs' => npcs, 'fightDifficulty' => (s['combat'].is_a?(Hash) ? s['combat']['fightDifficulty'] : nil), 'scenario' => { 'rooms' => (s['rooms'] || {}).transform_values { |r| { 'npcs' => (r['npcs'] || []).map { |n| { 'behavior' => { 'hostile' => (n['behavior'].is_a?(Hash) ? n['behavior']['hostile'] : nil) } } } } } } }
end
puts JSON.generate(out)`;

const stateKeys = ['maxHP', 'currentHP', 'startHP', 'attackDamage', 'attackRange', 'attackCooldown'];

function resolve(behavior, globals, npcId, damageScale = 1, poiseScale = 1, reactivityScale = 1, dialOpenMs = COMBAT_CONFIG.player.glancing.openAfterSwingMs) {
  const config = behavior || {};
  const parsed = parseHostileConfig(config, { combatConfig: COMBAT_CONFIG, resolveChaseRange });
  const stats = configuredHostileStats(npcId, undefined, { behaviorHostile: parsed, globals, evaluateGlobalCondition });
  const scaled = configuredHostileStats(npcId, undefined, { behaviorHostile: parsed, globals, evaluateGlobalCondition, damageScale });
  const state = createHostileState(npcId, stats, { combatConfig: COMBAT_CONFIG });
  const row = {
    chaseSpeed: parsed.chaseSpeed, fleeSpeed: parsed.fleeSpeed, aggroDistance: parsed.aggroDistance,
    chaseRange: parsed.chaseRange, pauseToAttack: parsed.pauseToAttack, leash: parsed.leash,
    chaseAcrossRooms: parsed.chaseAcrossRooms, startHostile: parsed.startHostile,
    influenceThreshold: parsed.influenceThreshold, fightStyle: parsed.fightStyle ?? null
  };
  for (const k of stateKeys) row[k] = state[k] ?? null;
  // The authored number stays in attackDamage; this is what the fight difficulty makes of it, and whether the NPC is a bystander
  row.attackDamageResolved = scaled.attackDamage ?? null;
  row.bystander = scaled.bystander;
  // Slice 2: the poise a wind-up can take (at the scenario's fight difficulty), the stagger, and the rest after a
  // swing (cooldown minus wind-up and the default 750 ms swing, floored; no jitter)
  const style = resolveFightStyle(parsed.fightStyle);
  row.poise = resolvePoise(style, parsed, poiseScale);
  row.staggerMs = resolveStaggerMs(style, parsed);
  // Slice 3: the reactive-guard chance (style or authored, times the fight difficulty's dial) and the strain that breaks the guard
  row.guardReactivity = resolveGuardReactivity(style, parsed, reactivityScale);
  row.guardBreakAt = resolveGuardBreakAt(style, parsed, COMBAT_CONFIG.npc, style.guards === true);
  row.restMs = restAfterSwing({ attackCooldown: state.attackCooldown, windupMs: style.windupMs, swingMs: 750, style, floorMs: COMBAT_CONFIG.npc.restFloorMs });
  // A bystander has no poise and keeps the cooldown from the swing's start: the engine uses neither number (R1 m6)
  // Open hits and glancing hits: the punish window after a swing (the NPC's own openAfterSwingMs, else the fight difficulty's) and the glance floor
  row.openAfterSwingMs = typeof parsed.openAfterSwingMs === 'number' ? parsed.openAfterSwingMs : dialOpenMs;
  row.glanceFloor = typeof parsed.glanceFloor === 'number' && parsed.glanceFloor > 0 ? parsed.glanceFloor : null;
  if (scaled.bystander) { row.openAfterSwingMs = null; row.glanceFloor = null; }
  if (scaled.bystander) { row.poise = null; row.restMs = null; row.guardReactivity = null; row.guardBreakAt = null; }
  if (parsed.areaAttack) row.areaAttack = parsed.areaAttack;
  // Boss phases (slice 7): the authored phase tables, difficulty patches and boss flags, as parsed
  if (parsed.phases) row.phases = parsed.phases;
  if (parsed.byDifficulty) row.byDifficulty = parsed.byDifficulty;
  if (parsed.bossBar !== undefined) row.bossBar = parsed.bossBar;
  if (parsed.keepDamageOnRespawn !== undefined) row.keepDamageOnRespawn = parsed.keepDamageOnRespawn;
  if (parsed.keptDamageLine !== undefined) row.keptDamageLine = parsed.keptDamageLine;
  if (parsed.statsWhen) row.statsWhenRows = parsed.statsWhen.map((r) => Object.keys(r || {}).sort().join(','));
  return row;
}

export function dump() {
  const r = spawnSync('ruby', ['-e', RENDER], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, LANG: 'C.UTF-8' } });
  if (r.status !== 0) throw new Error('ruby render failed: ' + r.stderr.slice(0, 500));
  const rendered = JSON.parse(r.stdout.trim().split('\n').pop());
  const defaults = resolve(undefined, {}, 'default');
  const scenarios = {};
  for (const id of Object.keys(rendered).sort()) {
    const sc = rendered[id];
    if (sc.error) { scenarios[id] = { error: sc.error }; continue; }
    const preset = resolveFightDifficulty({ scenarioValue: sc.fightDifficulty, authorsHostiles: scenarioAuthorsHostiles(sc.scenario) });
    const damageScale = COMBAT_CONFIG.fightDifficulty[preset].damage;
    const poiseScale = COMBAT_CONFIG.fightDifficulty[preset].poise;
    const reactivityScale = COMBAT_CONFIG.fightDifficulty[preset].guardReactivity;
    const hostile = {};
    const plain = [];
    for (const n of sc.npcs) {
      if (n.behavior && n.behavior.hostile) hostile[`${n.id}`] = resolve(n.behavior, sc.globals, n.id, damageScale, poiseScale, reactivityScale, COMBAT_CONFIG.fightDifficulty[preset].openAfterSwingMs);
      else plain.push(n.id);
    }
    scenarios[id] = { fightDifficulty: preset, hostile, defaultNpcs: plain.sort() };
  }
  return { note: 'Generated by tools/combat-stats-dump.mjs; regenerate with --write only on purpose (P6 rebalance).', defaultNpc: defaults, scenarios };
}


if (import.meta.url === `file://${process.argv[1]}`) {
  const out = JSON.stringify(dump(), null, 1) + '\n';
  if (process.argv.includes('--write')) { writeFileSync(GOLDEN, out); console.log('wrote', GOLDEN, out.length, 'bytes'); }
  else if (process.argv.includes('--check')) {
    const same = readFileSync(GOLDEN, 'utf8') === out;
    console.log(same ? 'golden matches' : 'golden DIFFERS'); process.exit(same ? 0 : 1);
  } else process.stdout.write(out);
}
