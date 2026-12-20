// Route driver: plays the test_vish_keys desk call (vish_line) with shared globals.
// Copied from lab_pp_routes/route.js, plus {"answer": {"helpdesk": "granted"|"refused", "tries": n, "burn": true}}:
// what the browser writes after #helpdesk_request:<desk>, in its order: the onFailGlobal mirror, triesLeft, then the result.
// scripts/ink_runtime_check/m02_routes/route.js, with two extra checks the hub needs.
// usage: node scripts/ink_runtime_check/vish_routes/route.js scripts/ink_runtime_check/vish_routes/<name>.json
//
// Route file: { "globals": {...}, "steps": [ step, ... ] } where a step is one of
//   {"note": "..."}                          a heading in the output
//   {"set": {...}}                           globals the engine would set
//   {"talk": "debrief", "knot": "opt", "picks": ["substr", 0, ...], "reload": true|"page"|"wipe"}
//   {"expect": {"global": value, ...}}       assert globals
//   {"tasks": {"closing_debrief": true}}     assert whether a #complete_task tag has fired
//   {"unlocked": {"opt_pin": true, "aim:wireless": false}}  assert whether an #unlock_task (id) or #unlock_aim (aim:id) tag has fired
//   {"choices": {"has": [...], "lacks": [...], "last": "substr"}}  the choices the last talk stopped at
//   {"maxRun": 9}                            assert the longest run without a choice so far is <= 9
//   {"said": [...]} / {"notSaid": [...]}     substrings of lines and choices since the last check
// A talk ends when an #exit_conversation tag has been seen and the story waits at choices, when
// picks run out, or at END/DONE. A talk with no knot on a story resting at choices re-enters the
// knot that owns those choices, as a reopen does.
const path = require('path'); const fs = require('fs'); const { execFileSync } = require('child_process');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const MISSION = 'scenarios/test_vish_keys';
const DIR = path.join(REPO, MISSION, 'ink');
const FILES = { line: 'vish_line', clerk: 'vish_clerk' };
let answers = {};

// Plan step 5: one binding for every renderer. Renders through the server's BreakEscape::ScenarioBinding.
const RUBY = `print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))`;
const scenario = JSON.parse(execFileSync('ruby', ['-r', path.join(REPO, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY, path.join(REPO, MISSION, 'scenario.json.erb')], { encoding: 'utf8' }));
const G = Object.assign({}, scenario.globalVariables);
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
Object.assign(G, route.globals || {});
const stories = {};
const stats = { lines: 0, choices: 0, maxRun: 0, run: 0, runs: [], fails: 0 };
let heard = [];
const TASKS = new Set(); const UNLOCKED = new Set(); let lastChoices = [];
function out(t) { console.log(t); heard.push(t); }
function fail() { stats.fails++; }

// ---- carry-over imports (docs/agents/CARRY_OVER_PLAN.md) ----
const IMPORTED = new Set();
for (const e of scenario.importGlobals || []) {
  const isCompleted = Object.prototype.hasOwnProperty.call(e, 'completed');
  const prefix = (String(e.from).match(/^((?:m|sis)\d\d)_/) || [])[1];
  const name = isCompleted ? e.completed : (e.as || `${prefix}_${e.var}`);
  IMPORTED.add(name); G[name] = isCompleted ? false : e.default;
}
for (const [k, v] of Object.entries(route.imports || {})) {
  if (!IMPORTED.has(k)) { out(`   [FAIL: route imports ${k}, which the scenario does not import]`); fail(); }
  G[k] = v;
}
if (route.imports) out(`   [imports: ${JSON.stringify(route.imports)}]`);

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
  if (step.answer) { answers = step.answer; continue; }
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
        if (tg.startsWith('helpdesk_request:')) {
          const id = tg.slice(17); const a = answers;
          if (a.helpdesk === undefined) { out(`   [FAIL: ${tg} with no answer.helpdesk]`); fail(); } else {
            if (a.burn) setGlobal('vish_desk_burned', true);
            if (a.tries !== undefined) setGlobal('vish_tries_left', a.tries);
            out(`      [browser writes helpdesk_${id}_result=${JSON.stringify(a.helpdesk)}]`); setGlobal(`helpdesk_${id}_result`, a.helpdesk); syncIn(s);
          }
        }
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
