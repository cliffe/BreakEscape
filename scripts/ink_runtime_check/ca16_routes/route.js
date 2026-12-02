// Route driver: plays the ca16 (insider risk) conversations with shared globals, and checks the
// eventMapping barks, chatter pools and needs exchanges the plan lists (PLAN.md section 8).
// On the pattern of lab_pp_routes/route.js. Routes do not run the engine, so three extra step types:
//   {"bark": {"npc": id, "event": "room_entered:open_plan", "data": {...}, "has": "substr", "count": n}}
//       evaluates every mapping on that NPC for the event in the rendered scenario. Conditions use an
//       &&-only evaluator (a || fails the route). Non-delayed mappings run in index order and see earlier
//       writes; a delayed mapping's condition is checked at the event and again when it fires (in delay
//       order), as the engine does. Exactly one bark mapping must hold, or `count`. A mapping with
//       whenPerceivable and no delayMs > 0 fails (the engine ignores it). A targetKnot bark says the first
//       line that knot prints under the route's globals.
//   {"noBark": {same fields}}                asserts no bark mapping holds
//   {"pool": {"npc": id, "id": "ca16_open_plan"}}   asserts requireGlobal holds; the lines count as said
//   {"exchange": {"npc": "craig", "knot": "ca16_cooler_talk"}}  exchangeLinesFromStory with the scenario's
//       NPC records; fails on any null speakerId
// usage: node scripts/ink_runtime_check/ca16_routes/route.js scripts/ink_runtime_check/ca16_routes/<name>.json
// Plus the lab_pp step types: note, set, talk, expect, tasks, choices, maxRun, said, notSaid.
const path = require('path'); const fs = require('fs'); const { execFileSync } = require('child_process'); const { pathToFileURL } = require('url');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const MISSION = 'scenarios/ca16_insider_risk';
const DIR = path.join(REPO, MISSION, 'ink');
const FILES = { ross: 'ross_garside', craig: 'craig_pickering', samira: 'samira_nawaz', sofia: 'sofia_marchetti_ca16' };

// Plan step 5: one binding for every renderer. Renders through the server's BreakEscape::ScenarioBinding.
const RUBY = `print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))`;
const scenario = JSON.parse(execFileSync('ruby', ['-r', path.join(REPO, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY, path.join(REPO, MISSION, 'scenario.json.erb')], { encoding: 'utf8' }));
const G = Object.assign({}, scenario.globalVariables);
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
Object.assign(G, route.globals || {});
const stories = {};
const stats = { lines: 0, choices: 0, maxRun: 0, run: 0, runs: [], fails: 0 };
let heard = [];
const TASKS = new Set(); let lastChoices = [];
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


// ---- mapping evaluation (an &&-only evaluator matching safeEvaluateCondition's grammar) ----
const NPCS = []; for (const r of Object.values(scenario.rooms)) for (const n of r.npcs || []) NPCS.push(n);
function operand(x, data) {
  x = x.trim();
  if (x === 'true') return true; if (x === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(x)) return +x;
  const q = /^'(.*)'$/.exec(x) || /^"(.*)"$/.exec(x); if (q) return q[1];
  if (x === 'value') return data.value;
  const g = /^globalVars\.(\w+)$/.exec(x); if (g) return G[g[1]];
  const d = /^data\.([\w.]+)$/.exec(x); if (d) return d[1].split('.').reduce((o, k) => (o == null ? undefined : o[k]), data);
  throw new Error('unsupported operand: ' + x);
}
function holds(cond, data) {
  if (!cond) return true;
  if (cond.includes('||')) { out(`   [FAIL: || in a mapping condition: ${cond}]`); fail(); return false; }
  return cond.split('&&').every(t => {
    t = t.trim();
    let m = /^(.+?)\s*(===|!==)\s*(.+)$/.exec(t);
    if (m) { const eq = operand(m[1], data) === operand(m[3], data); return m[2] === '===' ? eq : !eq; }
    if (t.startsWith('!')) return !operand(t.slice(1), data);
    return !!operand(t, data);
  });
}
function firstLine(npcKey, knot) {
  const s = load(FILES[npcKey]); syncIn(s); s.ChoosePathString(knot);
  while (s.canContinue) { const t = s.Continue().trim(); if (t) return t.replace(/^[^:]+:\s+/, ''); }
  return '';
}
const SEEN_COUNT = {};
function runBark(spec, expectNone) {
  const npcId = { ross: 'ross_garside', ross_intro: 'ross_garside_intro' }[spec.npc] || spec.npc.replace(/^(craig|samira|sofia)$/, m => ({ craig: 'craig_pickering', samira: 'samira_nawaz', sofia: 'sofia_marchetti' }[m]));
  const npc = NPCS.find(n => n.id === npcId);
  if (!npc) { out(`   [FAIL: no NPC ${npcId}]`); fail(); return; }
  const data = spec.data || {};
  const maps = (npc.eventMappings || []).map((m, i) => ({ m, i })).filter(x => x.m.eventPattern === spec.event);
  for (const { m, i } of maps) if (m.whenPerceivable && !(m.delayMs > 0)) { out(`   [FAIL: ${npcId} mapping ${i} has whenPerceivable without delayMs]`); fail(); }
  const held = []; const delayed = [];
  for (const { m, i } of maps) {
    if (m.maxTriggers !== undefined && (SEEN_COUNT[npcId + i] || 0) >= m.maxTriggers) continue;
    if (!holds(m.condition, data)) continue;
    if (m.delayMs > 0) { delayed.push({ m, i }); continue; }
    held.push({ m, i }); for (const [k, v] of Object.entries(m.setGlobal || {})) setGlobal(k, v);
  }
  delayed.sort((a, b) => a.m.delayMs - b.m.delayMs);
  for (const { m, i } of delayed) {
    if (!holds(m.condition, data)) continue;
    SEEN_COUNT[npcId + i] = (SEEN_COUNT[npcId + i] || 0) + 1;
    held.push({ m, i }); for (const [k, v] of Object.entries(m.setGlobal || {})) setGlobal(k, v);
  }
  const barks = held.filter(x => x.m.bark);
  if (expectNone) { const ok = barks.length === 0; if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] no bark: ${npcId} ${spec.event} (held ${barks.map(x => x.i)})`); return; }
  const want = spec.count === undefined ? 1 : spec.count;
  let ok = barks.length === want; if (!ok) fail();
  out(`   [${ok ? 'PASS' : 'FAIL'}] ${npcId} ${spec.event}: ${barks.length} bark mapping(s) held (expected ${want}) [indices ${barks.map(x => x.i)}]`);
  for (const { m } of barks) {
    const text = m.targetKnot ? firstLine(spec.npc, m.targetKnot) : m.bark;
    out(`  ${npc.displayName}: ${text}`);
    if (spec.has) { const hit = text.toLowerCase().includes(spec.has.toLowerCase()); if (!hit) fail(); out(`   [${hit ? 'PASS' : 'FAIL'}] bark has "${spec.has}"`); }
  }
}

async function main() {
  const { exchangeLinesFromStory } = await import(pathToFileURL(path.join(REPO, 'public/break_escape/js/systems/npc-needs-chatter.js')).href);
  for (const step of route.steps) {
    if (step.bark) { runBark(step.bark, false); continue; }
    if (step.noBark) { runBark(step.noBark, true); continue; }
    if (step.pool) {
      const npc = NPCS.find(n => n.id === step.pool.npc || n.id.startsWith(step.pool.npc + '_'));
      const p = npc && npc.chatter && npc.chatter[step.pool.id];
      if (!p) { out(`   [FAIL: no pool ${step.pool.id} on ${step.pool.npc}]`); fail(); continue; }
      const ok = Object.entries(p.requireGlobal || {}).every(([k, v]) => G[k] === v); if (!ok) fail();
      out(`   [${ok ? 'PASS' : 'FAIL'}] pool ${step.pool.id} on ${npc.id}: requireGlobal ${JSON.stringify(p.requireGlobal)} holds`);
      for (const l of p.lines) out(`  ${npc.displayName}: ${l}`);
      continue;
    }
    if (step.exchange) {
      const owner = NPCS.find(n => n.id.startsWith(step.exchange.npc));
      const s = load(FILES[step.exchange.npc]); syncIn(s);
      const lines = exchangeLinesFromStory(s, step.exchange.knot, owner.id, NPCS);
      const bad = lines.filter(l => !l.speakerId); if (bad.length || !lines.length) fail();
      out(`   [${bad.length || !lines.length ? 'FAIL' : 'PASS'}] exchange ${step.exchange.knot}: ${lines.length} lines, ${bad.length} without a speaker`);
      for (const l of lines) out(`  ${l.speakerId}: ${l.text}`);
      continue;
    }
    if (step.note) { console.log(`\n## ${step.note}`); continue; }
    if (step.set) { out(`   {set ${JSON.stringify(step.set)}}`); for (const [k, v] of Object.entries(step.set)) setGlobal(k, v); continue; }
    if (step.said || step.notSaid || step.times) {
      const text = heard.join('\n').toLowerCase();
      for (const x of step.said || []) { const ok = text.includes(x.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] said: "${x}"`); }
      for (const x of step.notSaid || []) { const ok = !text.includes(x.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] not said: "${x}"`); }
      for (const [x, n] of Object.entries(step.times || {})) { const c = text.split(x.toLowerCase()).length - 1; const ok = c === n; if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] said ${c}x (expected ${n}): "${x}"`); }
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
}
main().then(() => {
out(`\n[stats] spoken/narrated lines ${stats.lines}, choices ${stats.choices}, longest run without a choice ${stats.maxRun} (${stats.maxAt}); runs>=6: ${stats.runs.join(', ')}`);
out(stats.fails ? `[result] ${stats.fails} FAIL(s)` : '[result] all expectations met');
process.exitCode = stats.fails ? 1 : 0;
}).catch(e => { console.log('[FAIL] ' + (e && e.stack || e)); process.exitCode = 1; });
