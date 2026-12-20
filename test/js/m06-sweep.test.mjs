// m06 S3: fund sweep wiring. Renders the scenario through the validator's ERB path (never rails runner), checks the
// timers block, the appended mappings (indices last), && only, and runs the real ScenarioTimerDispatcher over the
// watch chain with a fake clock to count tranches by lost count.
// Run with: node --test test/js/m06-sweep.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const env = { ...process.env, LANG: 'C.UTF-8' };
const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  sc = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m06_follow_the_money/scenario.json.erb'))})
  puts JSON.generate(sc)`;
const r = rubySync(['-e', script], { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout.trim().split('\n').pop());

const npcs = [];
for (const room of Object.values(sc.rooms)) for (const n of room.npcs || []) npcs.push(n);
const phones = Object.values(sc.phoneNPCs || sc.phones || {});
const findNpc = (id) => npcs.find((n) => n.id === id) || (sc.phoneNPCs || []).find?.((n) => n.id === id);
const hax = findNpc('agent_0x99_handler') || (() => { throw new Error('no handler'); })();
const kemal = findNpc('satoshi_minder');
const maps = hax.eventMappings;
const byPat = (m, p) => m.filter((x) => x.eventPattern === p);
const timers = sc.timers;
const t = (id) => timers.find((x) => x.id === id);

test('new globals are declared false', () => {
  for (const k of ['transfer_started', 'sweep_1_lost', 'sweep_2_lost', 'sweep_3_lost', 'watch_tranche_1', 'watch_tranche_2', 'watch_tranche_3', 'transfer_stopped', 'irina_heard_arrest']) {
    assert.equal(sc.globalVariables[k], false, k);
  }
});

test('timers block: six timers, shape, fresh setGlobal key each, no repeat', () => {
  assert.deepEqual(timers.map((x) => x.id), ['fund_sweep_1', 'fund_sweep_2', 'fund_sweep_3', 'watch_timer_1', 'watch_timer_2', 'watch_timer_3']);
  const keys = timers.map((x) => Object.keys(x.setGlobal)[0]);
  assert.equal(new Set(keys).size, 6);
  for (const id of ['fund_sweep_1', 'fund_sweep_2', 'fund_sweep_3']) {
    assert.equal(t(id).label, 'FUND SWEEP'); assert.equal(t(id).showCountdown, true);
    assert.equal(t(id).cancelOnGlobal, 'assets_decided'); assert.equal(t(id).condition, '!globalVars.assets_decided');
  }
  assert.deepEqual([150000, 120000, 120000], ['fund_sweep_1', 'fund_sweep_2', 'fund_sweep_3'].map((id) => t(id).delayMs));
  assert.deepEqual(['transfer_started', 'sweep_1_lost', 'sweep_2_lost'], ['fund_sweep_1', 'fund_sweep_2', 'fund_sweep_3'].map((id) => t(id).startOnGlobal));
  for (const id of ['watch_timer_1', 'watch_timer_2', 'watch_timer_3']) {
    assert.equal(t(id).delayMs, 45000); assert.equal(t(id).showCountdown, false); assert.equal(t(id).cancelOnGlobal, undefined);
  }
  for (const x of timers) assert.equal(x.waitUntilIdle, true, x.id);
});

test('every new condition uses && only (no ||, no brackets)', () => {
  const conds = [...timers.map((x) => x.condition), ...maps.slice(-31, -14).map((m) => m.condition), ...kemal.eventMappings.slice(-2).map((m) => m.condition)].filter(Boolean);
  assert.ok(conds.length >= 20);
  for (const c of conds) assert.ok(!/\|\||[()]/.test(c), c);
});

test('HaX mappings: the S1-11 mapping is still the old tail; sweep mappings follow it in order', () => {
  const i = maps.findIndex((m) => m.eventPattern === 'conversation_closed:satoshi_minder' && /FCA line is dead now/.test(m.sendTimedMessage?.message || ''));
  assert.ok(i > 0);
  const tail = maps.slice(i + 1);
  assert.deepEqual(tail.map((m) => m.eventPattern), [
    'global_variable_changed:found_architects_fund', 'global_variable_changed:found_architects_fund', 'room_entered:executive_wing',
    'global_variable_changed:transfer_started', 'global_variable_changed:sweep_1_lost', 'global_variable_changed:sweep_2_lost', 'global_variable_changed:sweep_3_lost',
    'global_variable_changed:watch_tranche_1', 'global_variable_changed:watch_tranche_2', 'global_variable_changed:watch_tranche_3',
    'global_variable_changed:assets_decided',
    'global_variable_changed:assets_seized', 'global_variable_changed:assets_seized', 'global_variable_changed:assets_seized',
    'global_variable_changed:tracer_matched_ransom', 'global_variable_changed:tracer_matched_zeroday', 'global_variable_changed:tracer_matched_social',
    'room_entered:trading_floor',
    // Office-life delta (DELTA_PLAN 4.1): twelve appended mappings.
    'npc_attacked:trader_npc', 'npc_attacked:lerato_dlamini', 'npc_attacked:tomasz_wisniewski', 'npc_attacked:blockchain_analyst', 'npc_attacked:irina_volkova',
    'global_variable_changed:staff_struck', 'global_variable_changed:irina_struck', 'global_variable_changed:irina_struck', 'global_variable_changed:irina_struck',
    'global_variable_changed:assets_decided', 'npc_hostile_state_changed', 'npc_hostile_state_changed',
    // PX R1 slice A: appended last (index rule).
    'room_entered:data_center', 'room_entered:satoshi_office',
    // PX R1 m15: daily report read setter, appended last.
    'item_picked_up:notes',
    // R2 M2: wing-reader refused latch, appended last.
    'door_unlock_failed:executive_wing',
    // M14: signing-case tried latch, appended last.
    'biometric_scan']);
  const delta = tail.slice(18, 30);
  assert.equal(delta.length, 12);
  for (const m of delta) assert.ok(!/\|\|/.test(m.condition || ''), m.condition);
  assert.deepEqual(delta[11].setGlobal, { floor_staff_upset: false });
  assert.deepEqual(delta[10].setGlobal, { trader_struck: false, lerato_struck: false, tomasz_struck: false, analyst_struck: false, irina_struck: false });
  for (const m of delta.slice(0, 5)) { assert.equal(m.onceOnly, undefined); assert.equal(m.cooldown, 0); }
  for (const m of delta.slice(5, 10)) assert.equal(m.onceOnly, true);
  assert.deepEqual(tail[2].setGlobal, { transfer_started: true });
  assert.equal(tail[2].onceOnly, false);
  assert.deepEqual(tail[10].setGlobal, { transfer_stopped: true });
  for (const m of tail.slice(14, 17)) assert.equal(m.completeTask, 'trace_mixer_deposits');
  assert.deepEqual(tail[17].setGlobal, { ko_floor_passed: true });
  assert.equal(tail[17].onceOnly, true);
  assert.deepEqual(sc.combat.respawnCheckpoint, { room: 'trading_floor', x: 4, y: 3, whenGlobal: 'ko_floor_passed' });
  for (const m of tail.filter((x) => x.sendTimedMessage)) assert.ok(m.sendTimedMessage.message.length > 0);
});

test('in-place edits: wing mapping text, assets_seized zero-lost text and condition', () => {
  assert.ok(maps.some((m) => /You're in the wing without the vault authorisations/.test(m.sendTimedMessage?.message || '')));
  assert.ok(!JSON.stringify(sc).includes("He'll keep."));
  const seized = byPat(maps, 'global_variable_changed:assets_seized');
  assert.equal(seized.length, 4);
  assert.equal(seized[0].condition, 'value === true && globalVars.sweep_1_lost !== true');
  assert.match(seized[0].sendTimedMessage.message, /full \$12\.8M/);
});

test('Kemal: page mapping and wing-entry twin, same override, neither sets a global, appended last', () => {
  const [a, b] = kemal.eventMappings.slice(-2);
  assert.equal(a.eventPattern, 'global_variable_changed:found_architects_fund');
  assert.equal(b.eventPattern, 'room_entered:executive_wing');
  assert.equal(b.onceOnly, false); assert.equal(b.cooldown, 0);
  assert.deepEqual(a.patrolOverride, b.patrolOverride);
  assert.equal(a.patrolOverride.stopOnArrival, true);
  assert.equal(a.setGlobal, undefined); assert.equal(b.setGlobal, undefined);
  for (const k of ['minder_passed', 'minder_vouched', 'minder_hostile', 'minder_ko', 'minder_walked']) { assert.match(a.condition, new RegExp(`${k} !== true`)); assert.match(b.condition, new RegExp(`${k} !== true`)); }
});

test('exports and credits', () => {
  for (const k of ['transfer_stopped', 'sweep_1_lost', 'sweep_2_lost', 'sweep_3_lost', 'assets_seized', 'monitoring_enabled', 'architect_identity_found']) assert.ok(sc.exportGlobals.includes(k), k);
  const credits = JSON.stringify(sc);
  for (const s of ['FROZEN: $12.8M', 'FROZEN: $9.6M', 'FROZEN: $6.4M', 'FROZEN: $3.2M', 'SWEPT WHILE YOU WERE IN HIS OFFICE: $3.2M', 'SWEPT WHILE YOU WERE IN HIS OFFICE: $6.4M', 'SWEPT WHILE YOU WERE IN HIS OFFICE: $9.6M', 'SWEPT BEFORE YOU REACHED HIM: $3.2M', 'SWEPT BEFORE YOU REACHED HIM: $6.4M', 'SWEPT BEFORE YOU REACHED HIM: $9.6M',
    'ONE TRANCHE LANDED UNDER TAGS. We can follow it.', 'TWO TRANCHES LANDED UNDER TAGS. We can follow every one.', 'THREE TRANCHES LANDED UNDER TAGS. We can follow every one.', 'Every wallet it reached is tagged.', 'Every wallet it reached since is tagged.']) assert.ok(credits.includes(s), s);
  assert.ok(!credits.includes('Every recipient wallet now tagged'));
});

// ---- the real dispatcher over the watch chain
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const listeners = new Map();
const bus = {
  on(e, h) { (listeners.get(e) || listeners.set(e, []).get(e)).push(h); },
  off() {},
  emit(e, p) { for (const h of listeners.get(e) || []) h(p); }
};
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: bus };
globalThis.__applied = [];
const applyUrl = dataUrl('export function applyActions(a) { for (const x of a) globalThis.__applied.push(x); return []; }');
const src = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`).split("'../systems/apply-actions.js'").join(`'${applyUrl}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(src));
await import(join(js, 'utils/global-condition.js'));
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

const realNow = Date.now;
let fake = 0;
const base = realNow();
Date.now = () => base + fake;
const run = (initial) => {
  fake = 0;
  listeners.clear();
  const gv = { ...sc.globalVariables, ...initial };
  window.gameState.globalVariables = gv;
  const d = quiet(() => new ScenarioTimerDispatcher({ timers }, {}));
  const set = (k, v) => { gv[k] = v; quiet(() => bus.emit(`global_variable_changed:${k}`, { value: v })); };
  const settle = () => { for (const k of Object.keys(gv)) if (gv[k] === true && !seen.has(k)) { seen.add(k); quiet(() => bus.emit(`global_variable_changed:${k}`, { value: true })); } };
  const seen = new Set(Object.keys(gv).filter((k) => gv[k] === true));
  const step = (ms) => { fake = ms; quiet(() => d.update(base + ms)); settle(); };
  return { gv, set, step, d, settle };
};
const landed = (gv) => [1, 2, 3].filter((n) => gv[`watch_tranche_${n}`]).length;

for (const lost of [0, 1, 2, 3]) {
  test(`watch chain lands ${3 - lost} tranche(s) with ${lost} lost, freeze lands none`, () => {
    const init = { transfer_started: true, found_architects_fund: true, found_wallet_keys: true };
    for (let n = 1; n <= lost; n++) init[`sweep_${n}_lost`] = true;
    const m = run({ ...init, assets_decided: true });
    m.set('monitoring_enabled', true);
    for (let s = 0; s <= 200; s += 5) m.step(s * 1000);
    assert.equal(landed(m.gv), 3 - lost);
    const f = run({ ...init, assets_decided: true });
    f.set('assets_seized', true);
    for (let s = 0; s <= 200; s += 5) f.step(s * 1000);
    assert.equal(landed(f.gv), 0);
  });
}

test('sweep ticks 150 / 270 / 390 s from the start and each decision cancels the clock', () => {
  const m = run({ found_architects_fund: true, found_wallet_keys: true });
  m.set('transfer_started', true);
  m.step(0);
  m.step(149000);
  assert.equal(m.gv.sweep_1_lost, false);
  m.step(151000);
  assert.equal(m.gv.sweep_1_lost, true);
  m.step(151000 + 119000);
  assert.equal(m.gv.sweep_2_lost, false);
  m.set('assets_decided', true);
  m.step(151000 + 400000);
  assert.equal(m.gv.sweep_2_lost, false, 'the decision cancelled the next tick');
  assert.equal(m.gv.sweep_3_lost, false);
});
