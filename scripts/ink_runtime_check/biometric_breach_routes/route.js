// Route driver: plays biometric_breach's night_guard text thread (Sarah Mensah) with shared globals.
// Written for review B1 m10: one route per branch of `stuck`, plus the once-only hub topics.
// Pattern of scripts/ink_runtime_check/ca00_routes/route.js.
// usage: node scripts/ink_runtime_check/biometric_breach_routes/route.js scripts/ink_runtime_check/biometric_breach_routes/<name>.json
//
// The thread's globals are the stage flags her event mappings set, all false at the start (the
// scenario's globalVariables declare the same eleven; bb_out is set by exercise_control's doorway mapping). They are seeded here, so this driver never renders
// the mission file; a route's "globals" or "set" steps stand in for the mappings.
//
// Route file: { "globals": {...}, "steps": [ step, ... ] } where a step is one of
//   {"note": "..."}                          a heading in the output
//   {"set": {...}}                           globals the engine would set
//   {"talk": "sarah", "knot": "opt", "picks": ["substr", 0, ...], "reload": true|"page"|"wipe"}
//   {"expect": {"global": value, ...}}       assert globals
//   {"tasks": {...}} / {"unlocked": {...}}   assert #complete_task / #unlock_task tags
//   {"choices": {"has": [...], "lacks": [...], "last": "substr", "count": N}}  the choices the last talk stopped at
//   {"maxRun": 9}                            assert the longest run without a choice so far is <= 9
//   {"said": [...]} / {"notSaid": [...]}     substrings of lines and choices since the last check
const path = require('path'); const fs = require('fs');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const MISSION = 'scenarios/biometric_breach';
const DIR = path.join(REPO, MISSION, 'ink');
const FILES = { sarah: 'night_guard' };

const G = {};
for (const k of ['bb_s1', 'bb_s2', 'bb_s3', 'bb_s4', 'bb_s5a', 'bb_s5', 'bb_s6', 'bb_s7', 'prototype_in_hand', 'prototype_taken', 'bb_out']) G[k] = false;
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
Object.assign(G, route.globals || {});
const stories = {};
const stats = { lines: 0, choices: 0, maxRun: 0, run: 0, runs: [], fails: 0 };
let heard = [];
const TASKS = new Set(); const UNLOCKED = new Set(); let lastChoices = [];
const IMPORTED = new Set();
function out(t) { console.log(t); heard.push(t); }
function fail() { stats.fails++; }

function setGlobal(k, v) {
  if (IMPORTED.has(k)) { out(`   [FAIL: write to imported read-only global ${k}=${JSON.stringify(v)}]`); fail(); return; }
  G[k] = v;
}
function load(f) { const s = new inkjs.Story(fs.readFileSync(path.join(DIR, f + '.json'), 'utf8').replace(/^﻿/, '')); s.allowExternalFunctionFallbacks = true; try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) {} return s; }
function syncIn(s) { for (const k of Object.keys(G)) { if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = G[k]; } }
function syncOut(s) {
  for (const k of Object.keys(G)) {
    if (!s.variablesState.GlobalVariableExistsWithName(k)) continue;
    const v = s.variablesState[k];
    if (G[k] === v) continue;
    if (IMPORTED.has(k)) { out(`   [FAIL: ink wrote imported read-only global ${k}=${JSON.stringify(v)}]`); fail(); s.variablesState[k] = G[k]; continue; }
    G[k] = v; out(`      [ink: ${k}=${JSON.stringify(v)}]`);
  }
}
function knotOfChoices(s) { const c = s.currentChoices[0]; if (!c) return null; const p = c.sourcePath || (c.targetPath && c.targetPath.toString()); return p ? p.split('.')[0] : null; }

for (const step of route.steps) {
  if (step.note) { console.log(`\n## ${step.note}`); continue; }
  if (step.set) { out(`   {set ${JSON.stringify(step.set)}}`); for (const [k, v] of Object.entries(step.set)) setGlobal(k, v); continue; }
  if (step.said || step.notSaid) {
    const text = heard.join('\n').toLowerCase();
    for (const x of step.said || []) { const ok = text.includes(x.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] said: "${x}"`); }
    for (const x of step.notSaid || []) { const ok = !text.includes(x.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] not said: "${x}"`); }
    heard = []; continue;
  }
  if (step.expect) {
    for (const [k, v] of Object.entries(step.expect)) { const ok = G[k] === v; if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] ${k} = ${JSON.stringify(G[k])} (expected ${JSON.stringify(v)})`); }
    continue;
  }
  if (step.tasks) {
    for (const [k, v] of Object.entries(step.tasks)) { const ok = TASKS.has(k) === v; if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] task ${k} completed = ${TASKS.has(k)} (expected ${v})`); }
    continue;
  }
  if (step.unlocked) {
    for (const [k, v] of Object.entries(step.unlocked)) { const ok = UNLOCKED.has(k) === v; if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] unlock ${k} fired = ${UNLOCKED.has(k)} (expected ${v})`); }
    continue;
  }
  if (step.choices) {
    const low = lastChoices.map(c => c.toLowerCase());
    for (const x of step.choices.has || []) { const ok = low.some(c => c.includes(x.toLowerCase())); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] choice offered: "${x}"`); }
    for (const x of step.choices.lacks || []) { const ok = !low.some(c => c.includes(x.toLowerCase())); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] choice not offered: "${x}"`); }
    if (step.choices.last) { const ok = low.length > 0 && low[low.length - 1].includes(step.choices.last.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] last choice: "${step.choices.last}"`); }
    if (step.choices.count !== undefined) { const ok = low.length === step.choices.count; if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] ${low.length} choices (expected ${step.choices.count})`); }
    continue;
  }
  if (step.maxRun !== undefined) { const ok = stats.maxRun <= step.maxRun; if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] longest run ${stats.maxRun} (${stats.maxAt}) <= ${step.maxRun}`); continue; }
  // ---- a conversation ----
  const name = step.talk; const f = FILES[name];
  if (!f) { out(`[unknown talk: ${name}]`); fail(); continue; }
  let s = stories[name];
  out(`\n--- ${name}${step.knot ? ' @' + step.knot : ''} ---`);
  if (s && step.reload) {
    const old = s; s = load(f);
    if (step.reload !== 'wipe') { for (const k of old.variablesState._globalVariables.keys()) { if (!(k in G)) s.variablesState[k] = old.variablesState[k]; } }
    stories[name] = s; syncIn(s); s.ChoosePathString(step.knot || 'start');
  } else if (!s) { s = load(f); stories[name] = s; syncIn(s); s.ChoosePathString(step.knot || 'start'); }
  else { syncIn(s); const k = step.knot || (s.currentChoices.length ? knotOfChoices(s) : 'start'); if (k) s.ChoosePathString(k); }
  const picks = (step.picks || []).slice(); let exited = false; stats.run = 0;
  while (true) {
    while (s.canContinue) {
      const t = s.Continue().trim(); const tags = s.currentTags;
      syncOut(s);
      for (const tg of tags) {
        if (tg.startsWith('set_global:')) { const [, k, v] = tg.split(':'); const val = v === 'true' ? true : v === 'false' ? false : (/^-?\d+$/.test(v) ? +v : v); out(`      [set_global ${k}=${v}]`); setGlobal(k, val); syncIn(s); }
        if (tg === 'exit_conversation') exited = true;
        if (tg.startsWith('unlock_task:')) { const k = tg.slice('unlock_task:'.length).trim(); UNLOCKED.add(k); out(`      [unlock_task ${k}]`); }
        if (tg.startsWith('unlock_aim:')) { const k = 'aim:' + tg.slice('unlock_aim:'.length).trim(); UNLOCKED.add(k); out(`      [unlock_aim ${k.slice(4)}]`); }
        if (tg.startsWith('complete_task:')) { const k = tg.slice('complete_task:'.length).trim(); TASKS.add(k); out(`      [complete_task ${k}]`); }
      }
      if (t) { out('  ' + t); stats.lines++; stats.run++; }
    }
    syncOut(s);
    if (stats.run > stats.maxRun) { stats.maxRun = stats.run; stats.maxAt = name; }
    if (stats.run >= 6) stats.runs.push(`${name}:${stats.run}`);
    lastChoices = s.currentChoices.map(c => c.text);
    if (!s.currentChoices.length) { out('  [end]'); break; }
    if (exited && !picks.length) { out('  [chat closes]'); break; }
    const ch = s.currentChoices.map(c => c.text);
    heard.push(...ch.map(c => `[choice] ${c}`));
    if (!picks.length) { ch.forEach((c, j) => out(`     [${j}] ${c}`)); out('  [stopped: no pick]'); break; }
    const p = picks.shift(); const idx = typeof p === 'number' ? p : ch.findIndex(c => c.toLowerCase().includes(String(p).toLowerCase()));
    if (idx < 0 || idx >= ch.length) { ch.forEach((c, j) => out(`     [${j}] ${c}`)); out(`  [pick not found: ${p}]`); fail(); break; }
    if (ch.length > 1) out(`     (${ch.length} options)`);
    out(' > ' + ch[idx]); stats.choices++; stats.run = 0; exited = false;
    s.ChooseChoiceIndex(idx);
  }
}
out(`\n[stats] spoken/narrated lines ${stats.lines}, choices ${stats.choices}, longest run without a choice ${stats.maxRun} (${stats.maxAt}); runs>=6: ${stats.runs.join(', ')}`);
out(stats.fails ? `[result] ${stats.fails} FAIL(s)` : '[result] all expectations met');
process.exitCode = stats.fails ? 1 : 0;
