// Route driver for crypto3_aes_symmetric (Brindle Street Payroll). Ink only: globals start from
// DEFAULTS below (the scenario's globalVariables) plus the route's "globals"; ink `~` writes to a
// shared global carry over to every other story, as the engine's observer does.
// usage: node scripts/ink_runtime_check/crypto3_aes_symmetric_routes/route.js <route.json>
//
// Route file: { "mission": "crypto3_aes_symmetric", "globals": {...}, "steps": [ step, ... ] }
//   {"note": "..."}                                  a heading in the output
//   {"set": {...}}                                   globals the scenario would set (task events)
//   {"talk": "meera", "knot": "resend", "picks": ["substr", ...]}
//        a talk with no knot re-enters the knot that owns the choices the story rests on, as a
//        reopen does (a fresh story enters "start"). It stops when picks run out, at an
//        #exit_conversation, or at END/DONE.
//   {"expect": {"global": value}}                    assert globals
//   {"tasks": {"agree_send": true}}                  assert whether #complete_task:<id> has fired
//   {"choices": {"has": [...], "lacks": [...]}}      the choices the last talk stopped at
//   {"said": [...]} / {"notSaid": [...]}             substrings of lines since the last check
const path = require('path'); const fs = require('fs');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (route.mission !== 'crypto3_aes_symmetric') { console.log('[FAIL: "mission" must be crypto3_aes_symmetric]'); process.exit(1); }
const DIR = path.join(REPO, 'scenarios', route.mission, 'ink');
const DEFAULTS = {
  leak_reported: false, key_found: false, payrun_opened: false, run_sent: false,
  warned_meera: false, resent_ecb: false, key_choice: '', pay_run_done: false, callum_ko: false,
  key_decided: false,
};
// Task onComplete.setGlobal from the scenario, applied when the ink completes the task.
const TASK_SETS = { decide_key: { key_decided: true }, wrap_up: { pay_run_done: true } };
const G = Object.assign({}, DEFAULTS, route.globals || {});
const stories = {}; const TASKS = new Set();
let heard = []; let lastChoices = []; let fails = 0;
function fail(m) { console.log(`   [FAIL: ${m}]`); fails++; }
function load(npc) {
  if (!stories[npc]) {
    const s = new inkjs.Story(fs.readFileSync(path.join(DIR, npc + '.json'), 'utf8').replace(/^\uFEFF/, ''));
    s.onError = (m) => fail(`ink (${npc}): ${m}`);
    stories[npc] = { s, fresh: true };
  }
  return stories[npc];
}
function syncIn(s) { for (const k of Object.keys(G)) if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = G[k]; }
function syncOut(s) { for (const k of Object.keys(G)) if (s.variablesState.GlobalVariableExistsWithName(k)) G[k] = s.variablesState[k]; }
// Runs to the next choices; returns true when an #exit_conversation tag was seen.
function play(s) {
  let exited = false;
  while (s.canContinue) {
    const l = s.Continue().trim();
    const sets = {};
    for (const t of s.currentTags || []) {
      const tag = t.trim();
      if (tag.startsWith('complete_task:')) {
        const id = tag.slice('complete_task:'.length);
        TASKS.add(id);
        Object.assign(sets, TASK_SETS[id] || {});
      }
      if (tag === 'exit_conversation') exited = true;
    }
    if (l) { console.log('   ' + l); heard.push(l); }
    syncOut(s);
    Object.assign(G, sets);
    syncIn(s);
  }
  return exited;
}
function owningKnot(s) {
  const c = s.currentChoices[0];
  const p = c && c.sourcePath ? String(c.sourcePath) : '';
  return p.split('.')[0] || null;
}
for (const step of route.steps) {
  if (step.note) console.log('## ' + step.note);
  for (const [k, v] of Object.entries(step.set || {})) G[k] = v;
  if (step.talk) {
    const rec = load(step.talk); const s = rec.s;
    syncIn(s);
    let knot = step.knot;
    if (!knot) knot = rec.fresh ? 'start' : owningKnot(s);
    rec.fresh = false;
    if (knot) {
      try { s.ChoosePathString(knot); } catch (e) { fail(`no ink knot ${knot}`); continue; }
    }
    let exited = play(s);
    for (const p of step.picks || []) {
      if (exited) { fail(`chat closed before pick "${p}"`); break; }
      const texts = s.currentChoices.map((c) => c.text);
      const i = texts.findIndex((t) => t.includes(p));
      if (i < 0) { fail(`no choice "${p}" in ${JSON.stringify(texts)}`); break; }
      console.log('   > ' + texts[i]); s.ChooseChoiceIndex(i); exited = play(s);
    }
    lastChoices = s.currentChoices.map((c) => c.text);
  }
  for (const [k, v] of Object.entries(step.expect || {})) if (G[k] !== v) fail(`global ${k} is ${JSON.stringify(G[k])}, expected ${JSON.stringify(v)}`);
  for (const [k, v] of Object.entries(step.tasks || {})) if (TASKS.has(k) !== v) fail(`task ${k} ${v ? 'not completed' : 'completed'}`);
  const ch = step.choices || {};
  for (const t of ch.has || []) if (!lastChoices.some((c) => c.includes(t))) fail(`not offered: ${t}`);
  for (const t of ch.lacks || []) if (lastChoices.some((c) => c.includes(t))) fail(`offered: ${t}`);
  const all = heard.join('\n');
  for (const t of step.said || []) if (!all.includes(t)) fail(`not said: ${t}`);
  for (const t of step.notSaid || []) if (all.includes(t)) fail(`said: ${t}`);
  if (step.said || step.notSaid) heard = [];
}
console.log(fails ? `ROUTE FAILED (${fails})` : 'ROUTE OK');
process.exit(fails ? 1 : 0);
