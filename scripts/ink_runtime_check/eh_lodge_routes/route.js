// Route driver: plays the eh_lodge (Eldritch Hacker, "Members' Night") conversations with shared globals.
// PQ S7e. Pattern of scripts/ink_runtime_check/m02_routes/route.js, minus the carry-over imports, plus the two server
// answers the personal-quest finale waits for.
// usage: node scripts/ink_runtime_check/eh_lodge_routes/route.js scripts/ink_runtime_check/eh_lodge_routes/<name>.json
//
// Route-file flag "influence": true binds se_influence (adds the delta to <npc>_influence), for fixtures that assert a cost.
//
// The scenario is rendered (ruby, BreakEscape::ScenarioBinding) for its globalVariables. eventMappings are not run.
//
// Route file: { "globals": {...}, "steps": [ step, ... ] } where a step is one of
//   {"note": "..."}                          a heading in the output
//   {"set": {...}}                           globals the engine or server would set
//   {"answer": {"quest": {...}, "report_in": {...}}}
//                                            what the server writes back when the next #quest:<id> / #report_in: tag is
//                                            seen (the tag sits on a Narrator line, so the branch is read after it).
//                                            quest default: {"pq_<id>_refused": ""} plus whatever is given; a tag with
//                                            no answer fails the route.
//   {"talk": "quayle", "knot": "opt", "picks": ["substr", 0, ...], "reload": true|"page"|"wipe"}
//       talk names: handler quayle menon oduya wrona hargreaves barman steward secretary rite foes netmender
//   {"answer": {"helpdesk": "granted"|"refused"|"blocked"}}  what the browser writes to helpdesk_<desk>_result after a #helpdesk_request:<desk> tag
//   {"answer": {"clone": "saved"|"cancelled"}}  what the RFID minigame does after a #clone_keycard:<card> tag ("saved" runs the card_cloned trigger's set_global)
//   {"expect": {"global": value, ...}}       assert globals
//   {"maxRun": 9}                            assert the longest run without a choice so far is <= 9
//   {"said": [...]} / {"notSaid": [...]}     substrings of lines and choices since the last check
//   {"gave": {"<item id>": count}}           exactly these #give_item tags, no others, since the last gave check
//   {"facts": [...]} / {"noFacts": [...]}     #grant_fact:<id> tags seen since the last facts check
//   {"factWith": {"<fact>": {"global": value, ...}}}
//                                            the globals as they stood when that fact's #grant_fact tag was seen (the
//                                            client claims the fact then; the server refuses it once a closedBy global
//                                            such as ded_l_<x>_cold has synced, so a cost that brings Cold must come after)
// A talk may carry "closeOn": "substr": the player closes the chat right after the first line containing it.
// "reload": true restarts the story keeping every ink variable; "page" keeps synced globals and ink
// locals but resets visit counts; "wipe" keeps synced globals only.
// A talk ends when an #exit_conversation tag has been seen and the story waits at choices, when
// picks run out, or at END/DONE.
const path = require('path'); const fs = require('fs'); const { execFileSync } = require('child_process');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const MISSION = 'scenarios/eh_lodge';
const DIR = path.join(REPO, MISSION, 'ink');
const FILES = { handler: 'ded_l_handler', quayle: 'ded_l_quayle', menon: 'ded_l_menon', oduya: 'ded_l_oduya', wrona: 'ded_l_wrona', hargreaves: 'ded_l_hargreaves', barman: 'ded_l_barman', steward: 'ded_l_steward', secretary: 'ded_l_secretary', secretary_line: 'ded_l_secretary_line', rite: 'ded_l_rite', foes: 'ded_l_foes', netmender: 'ded_l_netmender' };

// Plan step 5: one binding for every renderer. Renders through the server's BreakEscape::ScenarioBinding.
const RUBY = `print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))`;
const scenario = JSON.parse(execFileSync('ruby', ['-r', path.join(REPO, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY, path.join(REPO, MISSION, 'scenario.json.erb')], { encoding: 'utf8' }));
const G = Object.assign({}, scenario.globalVariables);
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// The engine sets hearsay_dealt before the first line of every talk with a met character (systems/hearsay-stances.js),
// so routes run with it on; a route that wants the not-dealt fallback sets it false in its own globals.
G.hearsay_dealt = true;
Object.assign(G, route.globals || {});
const stories = {};
const stats = { lines: 0, choices: 0, maxRun: 0, run: 0, runs: [], fails: 0 };
let heard = [];
function out(t) { console.log(t); heard.push(t); }
function fail() { stats.fails++; }

const IMPORTED = new Set();
let answers = {}; let facts = []; const factAt = {};
let gave = {}; // #give_item ids seen since the last "gave" check

function setGlobal(k, v) {
  if (IMPORTED.has(k)) { out(`   [FAIL: write to imported read-only global ${k}=${JSON.stringify(v)}]`); fail(); return; }
  G[k] = v;
}
function load(f) {
  const s = new inkjs.Story(fs.readFileSync(path.join(DIR, f + '.json'), 'utf8').replace(/^﻿/, '')); s.allowExternalFunctionFallbacks = true; try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) {}
  // Opt-in ("influence": true in the route file): se_influence adds its delta to the NPC's influence number, so a fixture can
  // read what a push cost. Off by default (the fallback is a no-op), so older fixtures read the same.
  if (route.influence) { const v = f.replace(/_line$/, '') + '_influence'; try { s.BindExternalFunction('se_influence', (delta, reason) => { if (s.variablesState.GlobalVariableExistsWithName(v)) { s.variablesState[v] = s.variablesState[v] + delta; out(`      [se_influence ${delta} ${reason}]`); } return 0; }); } catch (e) {} }
  return s;
}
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
  if (step.facts || step.noFacts) { for (const x of step.facts || []) { const ok = facts.includes(x); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] fact granted: ${x}`); } for (const x of step.noFacts || []) { const ok = !facts.includes(x); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] fact not granted: ${x}`); } facts = []; continue; }
  if (step.factWith) {
    for (const [id, want] of Object.entries(step.factWith)) {
      const at = factAt[id];
      if (!at) { fail(); console.log(`   [FAIL] fact never granted: ${id}`); continue; }
      for (const [k, v] of Object.entries(want)) { const ok = at[k] === v; if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] at ${id}: ${k} = ${JSON.stringify(at[k])} (expected ${JSON.stringify(v)})`); }
    }
    continue;
  }
  if (step.set) { out(`   {set ${JSON.stringify(step.set)}}`); for (const [k, v] of Object.entries(step.set)) setGlobal(k, v); continue; }
  if (step.gave) {
    const show = o => JSON.stringify(Object.fromEntries(Object.entries(o).sort()));
    const ok = show(gave) === show(step.gave); if (!ok) fail();
    console.log(`   [${ok ? 'PASS' : 'FAIL'}] gave exactly ${show(step.gave)}${ok ? '' : ', got ' + show(gave)}`);
    gave = {}; continue;
  }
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
  const picks = (step.picks || []).slice(); let exited = false; let closed = false; stats.run = 0;
  while (!closed) {
    while (s.canContinue) {
      const t = s.Continue().trim(); const tags = s.currentTags;
      syncOut(s);
      for (const tg of tags) {
        if (tg.startsWith('set_global:')) { const [, k, v] = tg.split(':'); const val = v === 'true' ? true : v === 'false' ? false : (/^-?\d+$/.test(v) ? +v : v); out(`      [set_global ${k}=${v}]`); setGlobal(k, val); syncIn(s); }
        if (tg === 'exit_conversation') exited = true;
        if (tg.startsWith('give_item:')) { const p = tg.split(':'); const id = p[2] || p[1]; gave[id] = (gave[id] || 0) + 1; out(`      [give_item ${id}]`); }
        if (tg.startsWith('grant_fact:')) { facts.push(tg.slice(11)); factAt[tg.slice(11)] = Object.assign({}, G); out(`      [grant_fact ${tg.slice(11)}]`); }
        if (tg.startsWith('helpdesk_request:')) {
          const id = tg.slice(17); const r = answers.helpdesk;
          if (r === undefined) { out(`   [FAIL: ${tg} with no answer.helpdesk]`); fail(); } else { out(`      [browser writes helpdesk_${id}_result=${JSON.stringify(r)}]`); setGlobal(`helpdesk_${id}_result`, r); syncIn(s); }
        }
        if (tg.startsWith('clone_keycard:')) {
          const id = tg.slice(14); const r = answers.clone;
          if (r === undefined) { out(`   [FAIL: ${tg} with no answer.clone]`); fail(); } else if (r === 'saved') { out(`      [rfid minigame saved the copy: card_cloned ${id}]`); setGlobal('lodge_siobhan_clone_done', true); syncIn(s); } else { out('      [rfid minigame cancelled]'); }
        }
        if (tg.startsWith('quest:')) {
          const id = tg.slice(6); const a = answers.quest;
          if (!a) { out(`   [FAIL: ${tg} with no answer.quest]`); fail(); } else { const ans = Object.assign({ [`pq_${id}_refused`]: '' }, a); out(`      [server answers ${tg}: ${JSON.stringify(ans)}]`); for (const [k, v] of Object.entries(ans)) setGlobal(k, v); syncIn(s); }
        }
        if (tg === 'report_in:' || tg === 'report_in') {
          const a = answers.report_in;
          if (!a) { out('   [FAIL: report_in tag with no answer.report_in]'); fail(); } else { out(`      [server answers report_in: ${JSON.stringify(a)}]`); for (const [k, v] of Object.entries(a)) setGlobal(k, v); syncIn(s); }
        }
      }
      if (t) { out('  ' + t); stats.lines++; stats.run++; }
      if (step.closeOn && t.toLowerCase().includes(step.closeOn.toLowerCase())) { closed = true; out('  [player closes the chat]'); break; }
    }
    if (closed) break;
    syncOut(s);
    if (stats.run > stats.maxRun) { stats.maxRun = stats.run; stats.maxAt = name; }
    if (stats.run >= 6) stats.runs.push(`${name}:${stats.run}`);
    if (!s.currentChoices.length) { out('  [end]'); break; }
    if (exited && !picks.length) { out('  [chat closes]'); break; }
    const ch = s.currentChoices.map(c => c.text);
    heard.push(...ch.map(c => `[choice] ${c}`));
    // a tag written on a choice line is checkable as "[choice-tag] <tag>" (PX fix R1 M5)
    s.currentChoices.forEach(c => (c.tags || []).forEach(tg => heard.push(`[choice-tag] ${tg}`)));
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
