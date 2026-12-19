// m09 S4: Tesseract heard, Tomb Beta wipe race. Reads the rendered scenario only.
//  - the beta_wipe timer entry and its three globals;
//  - the HaX (agent_0x99) eventMappings tail order (the server keys mappings by index) with a swapped-pair mutation check;
//  - the uplink lead's five actions in order, each with the condition that keeps a second tap harmless;
//  - tesseract_line is a hidden registered speaker with no story;
//  - ink: beta_wipe_started is set in the Understood choice body, tesseract_call_done on the last Tesseract line (E0-6 batch timing).
// Run with: node --test test/js/m09-s4-wipe-race.test.mjs

import { readFileSync } from 'node:fs';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const mission = join(root, 'scenarios/m09_digital_archaeology');
const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY,
  join(mission, 'scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv() }));
const G = scenario.globalVariables;

const findAll = (node, pred, out = []) => {
  if (Array.isArray(node)) node.forEach(x => findAll(x, pred, out));
  else if (node && typeof node === 'object') { if (pred(node)) out.push(node); Object.values(node).forEach(x => findAll(x, pred, out)); }
  return out;
};
const byId = (id, key) => findAll(scenario.rooms, n => n.id === id && (key ? key in n : true))[0];
const evalCond = (cond, globalVars) => new Function('globalVars', `return (${cond});`)(globalVars);

test('timers: one beta_wipe entry, 120 s, no condition, no waitUntilIdle, named globals declared', () => {
  const t = scenario.timers.filter(x => x.id === 'beta_wipe');
  assert.equal(t.length, 1);
  const w = t[0];
  assert.equal(w.delayMs, 120000);
  assert.equal(w.startOnGlobal, 'beta_wipe_started');
  assert.equal(w.cancelOnGlobal, 'beta_uplink_cut');
  assert.deepEqual(w.setGlobal, { beta_wiped: true });
  assert.equal(w.showCountdown, true);
  assert.ok(!('condition' in w) && !('waitUntilIdle' in w));
  for (const n of [w.startOnGlobal, w.cancelOnGlobal, ...Object.keys(w.setGlobal)]) assert.ok(n in G, n);
  assert.ok(w.actions.some(a => a.type === 'lighting_dip'));
  assert.ok(w.actions.some(a => a.type === 'hint' && a.tone === 'error'));
});

test('HaX mapping tail: the two S4-10 texts are last, in order; a swapped pair changes the fingerprint', () => {
  const maps = scenario.rooms.loading_dock.npcs.find(n => n.id === 'agent_0x99').eventMappings;
  const fp = list => list.map(m => `${m.eventPattern}|${m.condition}`).join('\n');
  // Found by content, not from the end: the office-life delta appends six rows after the live pointer.
  // With p the live 15 s pointer's index: the S4 pair at p-7, p-6; mid-race reload pointer p-5; four post-race
  // reload texts p-4..p-1; the pointer p; the six office-delta rows are exactly maps.slice(p + 1).
  const p = maps.findIndex(m => m.eventPattern === 'global_variable_changed:beta_wipe_started' && m.delayMs === 15000);
  assert.ok(p >= 7, 'the live 15 s pointer exists');
  assert.equal(maps.filter(m => m.eventPattern === 'global_variable_changed:beta_wipe_started' && m.delayMs === 15000).length, 1);
  const tail = maps.slice(p - 7, p - 5);
  assert.equal(maps[p - 5].eventPattern, 'game_loaded', 'the mid-race reload pointer sits right after the pair');
  assert.deepEqual(maps.slice(p - 4, p).map(m => m.eventPattern), ['game_loaded', 'game_loaded', 'game_loaded', 'game_loaded']);
  assert.deepEqual(maps.slice(p + 1, p + 7).map(m => m.eventPattern), [
    'npc_attacked:noor_haddad', 'npc_attacked:old_coyote',
    'global_variable_changed:noor_struck', 'global_variable_changed:old_coyote_struck',
    'npc_hostile_state_changed', 'npc_hostile_state_changed',
  ], 'the six office-delta rows follow the pointer, in the plan order');
  assert.ok(maps.length > p + 7, 'later PX rows append after the office-delta block');
  assert.equal(tail[0].eventPattern, 'global_variable_changed:beta_uplink_cut');
  assert.equal(tail[0].condition, 'value === true && !globalVars.beta_wiped');
  assert.equal(tail[1].eventPattern, 'global_variable_changed:beta_wiped');
  assert.equal(tail[1].condition, 'value === true && !globalVars.beta_uplink_cut');
  assert.ok(tail.every(m => m.onceOnly === true));
  const mutated = [...maps.slice(0, p - 7), tail[1], tail[0], ...maps.slice(p - 5)];
  assert.notEqual(fp(mutated), fp(maps), 'mutation check: swapping the pair must change the fingerprint');
  const signposts = maps.filter(m => m.delayMs === 15000 && m.sendTimedMessage
    && /uplink/i.test(m.sendTimedMessage.message));
  assert.equal(signposts.length, 2, 'the retired entry and the live one');
  const retired = signposts[0];
  const sp = signposts[1];
  assert.equal(maps.indexOf(sp), p, 'the live pointer is the one found by content');
  assert.ok(maps.indexOf(retired) < p - 7, 'the retired entry keeps its old index');
  assert.equal(retired.eventPattern, 'global_variable_changed:tesseract_call_done');
  for (const v of [true, false]) for (const w of [true, false]) assert.equal(evalCond(retired.condition.replace('value === true', String(v)), { beta_wipe_started: w }), false, 'retired entry is never true');
  // R2 B1: it must hang on the race start. On tesseract_call_done its first check ran before beta_wipe_started existed.
  assert.equal(sp.eventPattern, 'global_variable_changed:beta_wipe_started');
  assert.equal(sp.condition, 'globalVars.beta_wipe_started === true && !globalVars.beta_uplink_cut && !globalVars.beta_wiped');
  assert.equal(sp.sendTimedMessage.message, 'Server closet. Find his uplink.');
  const at = s => evalCond(sp.condition, s);
  assert.equal(at({ beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: false }), true, 'fires when the race has just started (event time and 15 s later)');
  assert.equal(at({ beta_wipe_started: true, beta_uplink_cut: true, beta_wiped: false }), false, 'a cut before 15 s cancels it at delivery');
  assert.equal(at({ beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: true }), false);
  assert.equal(at({ beta_wipe_started: false, beta_uplink_cut: false, beta_wiped: false }), false, 'no race, no pointer');
});

test('game_loaded texts: no pointer to "Bring me in" while the race runs; conditions use && terms only', () => {
  const maps = scenario.rooms.loading_dock.npcs.find(n => n.id === 'agent_0x99').eventMappings;
  const loaded = maps.filter(m => m.eventPattern === 'game_loaded' && m.sendTimedMessage && /beta_|tesseract_call_done/.test(m.condition));
  assert.equal(loaded.length, 7, 'two originals, the mid-race pointer, four post-race copies');
  for (const m of loaded) assert.ok(!/\|\||[()]/.test(m.condition), `engine conditions take && only: ${m.condition}`);
  const bring = loaded.filter(m => m.sendTimedMessage.message.includes('Bring me in'));
  const states = {
    before: { tesseract_call_done: true, beta_wipe_started: false, beta_uplink_cut: false, beta_wiped: false },
    running: { tesseract_call_done: true, beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: false },
    cut: { tesseract_call_done: true, beta_wipe_started: true, beta_uplink_cut: true, beta_wiped: false },
    wiped: { tesseract_call_done: true, beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: true },
  };
  const hits = s => bring.filter(m => evalCond(m.condition, { ...s, start_debrief: false, albion_notified: false })).length;
  assert.equal(hits(states.before), 1);
  assert.equal(hits(states.running), 0, 'mid-race reload: no "Bring me in" pointer');
  assert.equal(hits(states.cut), 1);
  assert.equal(hits(states.wiped), 1);
  const mid = loaded.find(m => m.sendTimedMessage.message.includes('count'));
  assert.ok(mid && evalCond(mid.condition, { ...states.running }) && !evalCond(mid.condition, { ...states.cut }));
});

test('uplink lead: hidden until the race starts, five actions in order, a second tap changes nothing', () => {
  const lead = byId('beta_uplink_lead');
  assert.ok(lead, 'lead exists');
  assert.equal(lead.revealOnGlobal, 'beta_wipe_started');
  assert.equal(lead.takeable, false);
  assert.ok(Array.isArray(lead.triggerOnInteract));
  assert.deepEqual(lead.triggerOnInteract.map(a => a.type), ['hint', 'hint', 'hint', 'give_item', 'set_global']);
  const run = state => lead.triggerOnInteract.filter(a => evalCond(a.condition, state)).map(a => a.message || a.type);
  const fresh = { beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: false };
  assert.deepEqual(run(fresh), ["You pull the lead. The wipe stops, and Tomb Beta's full defences list is saved.", 'give_item', 'set_global']);
  assert.deepEqual(run({ ...fresh, beta_uplink_cut: true }), ['Pulled. The lead hangs loose.']);
  assert.deepEqual(run({ ...fresh, beta_wiped: true }), ['Dead. Nothing left on the other end.']);
  const give = lead.triggerOnInteract[3];
  assert.equal(give.item.id, 'beta_defences_list');
  assert.equal(give.item.type, 'notes');
  assert.ok(!/\d{2,}/.test(give.item.text), 'no codes or addresses in the list text');
});

test('tesseract_line: hidden registered speaker, no story, voiced', () => {
  const n = byId('tesseract_line');
  assert.ok(n);
  assert.equal(n.behavior.initiallyHidden, true);
  assert.equal(n.koImmune, true);
  assert.ok(!('storyPath' in n));
  assert.equal(n.voice.name, 'Sadaltager');
});

test('wipe-aware states: rack, printout and credits read the beta globals', () => {
  const rack = byId('tomb_beta_rack');
  assert.equal(rack.observationVariants[0].condition, 'globalVars.beta_wiped');
  const pr = byId('mirror_job_printout');
  const iw = pr.textVariants.findIndex(v => v.condition.includes('beta_wiped'));
  const i4 = pr.textVariants.findIndex(v => v.condition === 'globalVars.flag4_submitted');
  assert.ok(iw >= 0 && iw < i4, 'beta_wiped variant listed before flag4_submitted');
  assert.ok(pr.textVariants[iw].value.endsWith('LINK LOST'));
  assert.ok(pr.textVariants[iw].value.startsWith(pr.textVariants[i4].value), 'clue text copied verbatim');
  const text = JSON.stringify(scenario);
  for (const s of ['Tomb Beta: wiped on his word.', 'DR ADRIAN TESSERACT', 'His vendor notice: held, unsent.']) assert.ok(text.includes(s), s);
});

test('ink: Understood body starts the race; the last Tesseract line carries tesseract_call_done', () => {
  const hx = readFileSync(join(mission, 'ink/m09_phone_agent0x99.ink'), 'utf8');
  const knot = hx.split('=== tesseract_call ===')[1].split(/^=== /m)[0];
  const lines = knot.split('\n');
  const startedAt = lines.findIndex(l => l.includes('#set_global:beta_wipe_started:true'));
  const choiceAt = lines.findIndex(l => l.trim().startsWith('+ [Understood.]'));
  assert.ok(choiceAt >= 0 && startedAt > choiceAt, 'beta_wipe_started sits in the choice body');
  const understood = hx.split('=== tesseract_understood ===')[1];
  assert.ok(understood && understood.includes('#set_global:beta_wipe_started:true'), 'M13 re-offer also starts the race');
  const tess = lines.filter(l => l.startsWith('tesseract_line:'));
  assert.ok(tess.length >= 5);
  assert.ok(tess[tess.length - 1].includes('#set_global:tesseract_call_done:true'));
  assert.ok(!tess.slice(0, -1).some(l => l.includes('#set_global')), 'no tag on an earlier Tesseract line');
});
