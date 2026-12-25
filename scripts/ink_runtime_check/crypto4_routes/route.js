// Route driver: plays the crypto4 (Mixed Messages) talks with shared globals: Leah in the common
// room, Josh, Leah's closing in the foyer, and Sam's and Dr Rashid's phone threads.
// Adapted from ca02_routes/route.js. Every route enters a talk at knot `start` unless it names one.
// usage: node scripts/ink_runtime_check/crypto4_routes/route.js scripts/ink_runtime_check/crypto4_routes/<name>.json
//
// Route file: { "mission": "...", "globals": {...}, "locals": {"talk": {...}}, "steps": [ step, ... ] } where a step is one of
//   {"note": "..."}                          a heading in the output
//   {"set": {...}}                           globals the engine would set
//   {"talk": "leah", "knot": "opt", "picks": ["substr", 0, ...], "reload": true|"wipe"}
//   {"expect": {"global": value, ...}}       assert globals
//   {"inkVars": {"talk": {"var": value}}}    assert a talk's own ink variables
//   {"tasks": {"meet_in_foyer": true}}       assert whether a #complete_task tag has fired
//   {"taskCount": {"read_leah_line": 1}}     assert how many times a #complete_task tag has fired
//   {"taskWhen": {"task": {"global": value}}} assert globals as they stood when the task's tag fired
//   {"choices": {"has": [...], "lacks": [...], "last": "substr", "count": n}}  the choices the last talk stopped at
//   {"maxRun": 9}                            assert the longest run without a choice so far is <= 9
//   {"said": [...]} / {"notSaid": [...]}     substrings of lines, choices and tags (as "#tag") since the last check
//   {"saidCount": {"substr": n}}             how often a substring occurs since the last check (does not reset it)
// "locals" are a talk's own ink variables, set when its story first loads (and again on a reload).
// A talk ends when an #exit_conversation tag has been seen and the story waits at choices, when
// picks run out, or at END/DONE. A talk with no knot on a story resting at choices re-enters the
// knot that owns those choices, as a reopen does.
const path = require('path'); const fs = require('fs'); const { execFileSync } = require('child_process');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const MISSION = 'scenarios/' + route.mission;
const DIR = path.join(REPO, MISSION, 'ink');
const FILES = { leah: 'leah', josh: 'josh', leah_foyer: 'leah_foyer', sam: 'sam_phone', rashid: 'rashid_phone' };

// One binding for every renderer. Renders through the server's BreakEscape::ScenarioBinding.
const RUBY = `print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))`;
const scenario = JSON.parse(execFileSync('ruby', ['-r', path.join(REPO, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY, path.join(REPO, MISSION, 'scenario.json.erb')], { encoding: 'utf8' }));
const G = Object.assign({}, scenario.globalVariables);
Object.assign(G, route.globals || {});
const stories = {};
const stats = { lines: 0, choices: 0, maxRun: 0, run: 0, runs: [], fails: 0 };
let heard = [];
const TASKS = new Map(); const TASK_AT = {}; let lastChoices = [];
function out(t) { console.log(t); heard.push(t); }
function fail() { stats.fails++; }

function load(name) {
  const s = new inkjs.Story(fs.readFileSync(path.join(DIR, FILES[name] + '.json'), 'utf8').replace(/^\uFEFF/, ''));
  s.allowExternalFunctionFallbacks = true;
  try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) {}
  for (const [k, v] of Object.entries((route.locals || {})[name] || {})) s.variablesState[k] = v;
  return s;
}
function syncIn(s) { for (const k of Object.keys(G)) { if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = G[k]; } }
function syncOut(s) {
  for (const k of Object.keys(G)) {
    if (!s.variablesState.GlobalVariableExistsWithName(k)) continue;
    const v = s.variablesState[k];
    if (G[k] === v) continue;
    G[k] = v; out(`      [ink: ${k}=${JSON.stringify(v)}]`);
  }
}
function knotOfChoices(s) { const c = s.currentChoices[0]; if (!c) return null; const p = c.sourcePath || (c.targetPath && c.targetPath.toString()); return p ? p.split('.')[0] : null; }
function check(ok, text) { if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] ${text}`); }

for (const step of route.steps) {
  if (step.note) { console.log(`\n## ${step.note}`); continue; }
  if (step.set) { out(`   {set ${JSON.stringify(step.set)}}`); Object.assign(G, step.set); continue; }
  if (step.saidCount) {
    const text = heard.join('\n').toLowerCase();
    for (const [x, n] of Object.entries(step.saidCount)) { const c = text.split(x.toLowerCase()).length - 1; check(c === n, `said "${x}" ${c} time(s) (expected ${n})`); }
    continue;
  }
  if (step.said || step.notSaid) {
    const text = heard.join('\n').toLowerCase();
    for (const x of step.said || []) check(text.includes(x.toLowerCase()), `said: "${x}"`);
    for (const x of step.notSaid || []) check(!text.includes(x.toLowerCase()), `not said: "${x}"`);
    heard = []; continue;
  }
  if (step.expect) {
    for (const [k, v] of Object.entries(step.expect)) check(G[k] === v, `${k} = ${JSON.stringify(G[k])} (expected ${JSON.stringify(v)})`);
    continue;
  }
  if (step.inkVars) {
    for (const [name, vars] of Object.entries(step.inkVars)) {
      const s = stories[name];
      for (const [k, v] of Object.entries(vars)) { const got = s ? s.variablesState[k] : undefined; check(got === v, `${name}.${k} = ${JSON.stringify(got)} (expected ${JSON.stringify(v)})`); }
    }
    continue;
  }
  if (step.tasks) {
    for (const [k, v] of Object.entries(step.tasks)) check(TASKS.has(k) === v, `task ${k} completed = ${TASKS.has(k)} (expected ${v})`);
    continue;
  }
  if (step.taskCount) {
    for (const [k, n] of Object.entries(step.taskCount)) check((TASKS.get(k) || 0) === n, `task ${k} tag fired ${TASKS.get(k) || 0} time(s) (expected ${n})`);
    continue;
  }
  if (step.taskWhen) {
    for (const [task, want] of Object.entries(step.taskWhen)) {
      const at = TASK_AT[task];
      for (const [k, v] of Object.entries(want)) check(!!at && at[k] === v, `when ${task} fired, ${k} = ${JSON.stringify(at && at[k])} (expected ${JSON.stringify(v)})`);
    }
    continue;
  }
  if (step.choices) {
    const low = lastChoices.map(c => c.toLowerCase());
    for (const x of step.choices.has || []) check(low.some(c => c.includes(x.toLowerCase())), `choice offered: "${x}"`);
    for (const x of step.choices.lacks || []) check(!low.some(c => c.includes(x.toLowerCase())), `choice not offered: "${x}"`);
    if (step.choices.last) check(low.length > 0 && low[low.length - 1].includes(step.choices.last.toLowerCase()), `last choice: "${step.choices.last}"`);
    if (step.choices.count !== undefined) check(low.length === step.choices.count, `${low.length} choices (expected ${step.choices.count})`);
    continue;
  }
  if (step.maxRun !== undefined) { check(stats.maxRun <= step.maxRun, `longest run ${stats.maxRun} (${stats.maxAt}) <= ${step.maxRun}`); continue; }
  // ---- a conversation ----
  const name = step.talk;
  if (!FILES[name]) { out(`[unknown talk: ${name}]`); fail(); continue; }
  let s = stories[name];
  out(`\n--- ${name}${step.knot ? ' @' + step.knot : ''} ---`);
  if (s && step.reload) {
    const old = s; s = load(name);
    if (step.reload !== 'wipe') { for (const k of old.variablesState._globalVariables.keys()) { if (!(k in G)) s.variablesState[k] = old.variablesState[k]; } }
    stories[name] = s; syncIn(s); s.ChoosePathString(step.knot || 'start');
  } else if (!s) { s = load(name); stories[name] = s; syncIn(s); s.ChoosePathString(step.knot || 'start'); }
  else { syncIn(s); const k = step.knot || (s.currentChoices.length ? knotOfChoices(s) : 'start'); if (k) s.ChoosePathString(k); }
  const picks = (step.picks || []).slice(); let exited = false; stats.run = 0;
  while (true) {
    while (s.canContinue) {
      const t = s.Continue().trim(); const tags = s.currentTags;
      syncOut(s);
      for (const tg of tags) {
        heard.push('#' + tg);
        if (tg === 'exit_conversation') exited = true;
        if (tg.startsWith('complete_task:')) {
          const k = tg.slice('complete_task:'.length).trim();
          TASKS.set(k, (TASKS.get(k) || 0) + 1); TASK_AT[k] = Object.assign({}, G);
          out(`      [complete_task ${k}]`);
        } else if (tg !== 'exit_conversation' && !tg.startsWith('delivery')) out(`      [#${tg}]`);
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
