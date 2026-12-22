// Route driver: plays several sis03 conversations in order with shared globals.
// usage: node scripts/ink_runtime_check/sis03_routes/route.js scripts/ink_runtime_check/sis03_routes/<name>.json
// Route file: { "globals": {...}, "steps": [ {"set": {...}} | {"talk": "eleanor", "knot": "start", "picks": ["substr", 0, ...]} ] }
// "reload": true restarts the story keeping every ink variable. "reload": "page" is a browser reload:
// the story restarts with the synced scenario globals and every ink-local variable restored (the
// engine saves them as npcInkVariables), but visit counts, TURNS() and position reset.
// "reload": "wipe" is the old, harsher "page": only synced scenario globals survive, ink locals are lost.
// A talk ends when an #exit_conversation tag has been seen and the story waits at choices,
// or when picks run out (reported), or at END/DONE.
// Assertions (they set the exit code):
//   {"said": [...]} / {"notSaid": [...]}  substrings of lines and choices since the last check.
//                                         Checks with no talk between them read the same text.
//   {"notSpoken": [...]}                  as notSaid, but spoken lines only (choices left out)
//   {"expect": {"global": value}}         assert globals
//   {"maxRun": 9}                         the longest run without a choice so far is <= 9
//   {"stopAfterChoice": true}             after the last pick, play only the first reply line and stop
//                                         (chat closed or walked away before later lines ran)
// SIS03_INK_DIR overrides the compiled-ink folder (old-ink proof runs).
const path = require('path'); const fs = require('fs');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const DIR = process.env.SIS03_INK_DIR || path.join(REPO, 'scenarios/sis03_cyber_insurance/ink'); // compiled ink JSON
const FILES = { eleanor: 'npc_eleanor_vance', ngata: 'npc_robert_ngata', whitworth: 'npc_james_whitworth',
  hartley: 'npc_simon_hartley' };
const erb = fs.readFileSync(path.join(REPO, 'scenarios/sis03_cyber_insurance/scenario.json.erb'), 'utf8');
// "globalVariables" by brace matching: it may hold nested objects, and braces inside strings do not count.
function objectAfter(text, key) {
  const at = text.indexOf('{', text.indexOf(key));
  let depth = 0, inString = false;
  for (let i = at; i < text.length; i++) {
    const c = text[i];
    if (inString) { if (c === '\\') i++; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && !--depth) return JSON.parse(text.slice(at, i + 1));
  }
  throw new Error(`no object after ${key}`);
}
const gv = objectAfter(erb, '"globalVariables"');
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const G = Object.assign({}, gv, route.globals || {});
const stories = {};
const stats = { lines: 0, choices: 0, maxRun: 0, run: 0, runs: [], fails: 0 };
let heard = [];
let checked = false; // the text is dropped when the next talk starts, not after each check
function fail() { stats.fails++; }
function vs(s, k) { try { return s.variablesState.$(k); } catch (e) { return undefined; } }
function syncIn(s) { for (const k of Object.keys(G)) { if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = G[k]; } }
function syncOut(s) {
  for (const k of Object.keys(G)) {
    if (s.variablesState.GlobalVariableExistsWithName(k)) G[k] = s.variablesState[k];
  }
}
function knotOfChoices(s) { const c = s.currentChoices[0]; if (!c) return null; const p = c.sourcePath || (c.targetPath && c.targetPath.toString()); return p ? p.split('.')[0] : null; }
function out(t) { console.log(t); heard.push(t); }
for (const step of route.steps) {
  if (step.set) { Object.assign(G, step.set); out(`   {set ${JSON.stringify(step.set)}}`); continue; }
  if (step.note) { out(`\n## ${step.note}`); continue; }
  if (step.notSpoken) {
    const text = heard.filter(l => !l.startsWith('[choice]') && !l.startsWith(' >')).join('\n').toLowerCase();
    for (const x of step.notSpoken) { const ok = !text.includes(x.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] not spoken: "${x}"`); }
    checked = true; continue;
  }
  if (step.said || step.notSaid) {
    const text = heard.join('\n').toLowerCase();
    for (const x of step.said || []) { const ok = text.includes(x.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] said: "${x}"`); }
    for (const x of step.notSaid || []) { const ok = !text.includes(x.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] not said: "${x}"`); }
    checked = true; continue;
  }
  if (step.expect) {
    for (const [k, v] of Object.entries(step.expect)) { const ok = G[k] === v; if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] ${k} = ${JSON.stringify(G[k])} (expected ${JSON.stringify(v)})`); }
    continue;
  }
  if (step.maxRun !== undefined) { const ok = stats.maxRun <= step.maxRun; if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] longest run ${stats.maxRun} (${stats.maxAt}) <= ${step.maxRun}`); continue; }
  if (checked) { heard = []; checked = false; }
  const name = step.talk; const f = FILES[name];
  let s = stories[name];
  out(`\n--- ${name}${step.knot ? ' @' + step.knot : ''} ---`);
  if (s && step.reload) { const old = s; s = new inkjs.Story(fs.readFileSync(path.join(DIR, f + '.json'), 'utf8').replace(/^\uFEFF/, '')); s.allowExternalFunctionFallbacks = true; try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) {} if (step.reload !== 'wipe') { for (const k of old.variablesState._globalVariables.keys()) { if (!(k in G)) s.variablesState[k] = old.variablesState[k]; } } stories[name] = s; syncIn(s); s.ChoosePathString(step.knot || 'start'); out(step.reload === 'wipe' ? '   (after a wipe: synced globals only, ink locals lost)' : '   (after a reload: variables kept, visit counts and position reset)'); }
  else if (!s) { s = new inkjs.Story(fs.readFileSync(path.join(DIR, f + '.json'), 'utf8').replace(/^﻿/, '')); s.allowExternalFunctionFallbacks = true; try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) {} stories[name] = s; syncIn(s); if (step.knot) s.ChoosePathString(step.knot); }
  else { syncIn(s); const k = step.knot || (s.currentChoices.length ? knotOfChoices(s) : 'start'); if (k) s.ChoosePathString(k); }
  const picks = (step.picks || []).slice(); let exited = false; stats.run = 0;
  while (true) {
    while (s.canContinue) {
      const t = s.Continue().trim(); const tags = s.currentTags;
      for (const tg of tags) {
        if (tg.startsWith('set_global:')) { const [, k, v] = tg.split(':'); G[k] = v === 'true' ? true : v === 'false' ? false : (/^-?\d+$/.test(v) ? +v : v); if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = G[k]; }
        if (tg === 'exit_conversation') exited = true;
      }
      if (t) { out('  ' + t); stats.lines++; stats.run++; }
    }
    syncOut(s);
    if (stats.run > stats.maxRun) { stats.maxRun = stats.run; stats.maxAt = name; }
    if (stats.run >= 6) stats.runs.push(`${name}:${stats.run}`);
    if (!s.currentChoices.length) { out('  [end]'); if (picks.length) { fail(); console.log(`   [FAIL] talk ended with picks unused: ${picks.join(', ')}`); } break; }
    if (exited && !picks.length) { out('  [chat closes]'); break; }
    const ch = s.currentChoices.map(c => c.text);
    heard.push(...ch.map(c => `[choice] ${c}`));
    if (!picks.length) { ch.forEach((c, j) => out(`     [${j}] ${c}`)); out('  [stopped: no pick]'); break; }
    let p = picks.shift(); let idx = typeof p === 'number' ? p : ch.findIndex(c => c.toLowerCase().includes(String(p).toLowerCase()));
    if (idx < 0 || idx >= ch.length) { ch.forEach((c, j) => out(`     [${j}] ${c}`)); fail(); console.log(`   [FAIL] pick not found: ${p}`); break; }
    if (ch.length > 1) out(`     (${ch.length} options)`);
    out(' > ' + ch[idx]); stats.choices++; stats.run = 0; exited = false;
    s.ChooseChoiceIndex(idx);
    if (step.stopAfterChoice && !picks.length) {
      while (s.canContinue) {
        const t = s.Continue().trim(); const tags = s.currentTags;
        for (const tg of tags) {
          if (tg.startsWith('set_global:')) { const [, k, v] = tg.split(':'); G[k] = v === 'true' ? true : v === 'false' ? false : (/^-?\d+$/.test(v) ? +v : v); if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = G[k]; }
          if (tg === 'exit_conversation') exited = true;
        }
        if (t) { out('  ' + t); stats.lines++; stats.run++; break; }
      }
      syncOut(s);
      out('  [stopped: after choice]');
      break;
    }
  }
}
out(`\n[stats] spoken/narrated lines ${stats.lines}, choices ${stats.choices}, longest run without a choice ${stats.maxRun} (${stats.maxAt}); runs>=6: ${stats.runs.join(', ')}`);
if (stats.fails) { out(`[result] ${stats.fails} FAIL(s)`); process.exitCode = 1; }
