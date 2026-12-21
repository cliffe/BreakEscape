// Route driver: plays several m10 conversations in order with shared globals.
// Copied from scripts/ink_runtime_check/m08_routes/route.js; changes: m10 mission path, ink file and NPC tables,
// the credits step reads the night_closed music entry (m10's credits are sections of people and clauses),
// usage: node scripts/ink_runtime_check/m10_routes/route.js scripts/ink_runtime_check/m10_routes/<name>.json
// m10: conditions are also checked against the engine's evaluator rules (&&-only, no ||, no parentheses).
//
// Unlike m04's driver, the engine reactions are not hand-coded: the scenario is
// rendered (ruby ERB, the validator's stubs) and its eventMappings are run on
// the events a step raises, so the routes exercise the real wiring.
//
// Route file: { "globals": {...}, "steps": [ step, ... ] } where a step is one of
//   {"note": "..."}                          a heading in the output
//   {"set": {...}}                           globals the engine would set; each change raises
//                                            global_variable_changed:<name>
//   {"talk": "phone", "knot": "opt", "picks": ["substr", 0, ...], "reload": true|"page"|"wipe"}
//   {"wait": 15000}                          runs the delayed guard-latch clear (MI1) once that many ms have passed
//   {"enter": "room_id"}                   raises room_entered:<room_id>
//   {"pickup": "item_id"}                    picks an item up off the floor (no onRead; type looked up)
//   {"read": "item_id"}                      reads an item (its onRead setVariable)
//   {"ko": "kowalczyk_so"}                 a KO: globalVarOnKO, taskOnKO, npc_ko:<id>
//   {"event": "name", "data": {...}}         raise any other event
//   {"expect": {"global": value, ...}}       assert globals
//   {"maxRun": 9}                            assert the longest run without a choice so far is <= 9
//   {"maxChoices": 5}                        the choice list the last talk stopped at has <= 5 entries
//   {"tasks": {"task_id": "completed"|"unlocked"|"open"|"skipped"}}  assert task state as the mappings left it
//   {"music": "trigger", "expect": "playlist"}  which playlist the music events pick now ("expect": null: none fires)
//   {"credits": true}                        print the credits lines whose conditions hold now
//   {"said": [...]} / {"notSaid": [...]}     substrings of lines, choices and texts since the last check
// "reload": true restarts the story keeping every ink variable. "reload": "page" is a browser reload:
// the story restarts with the synced scenario globals and every ink-local variable restored (the
// engine saves them as npcInkVariables), but visit counts, TURNS() and position reset.
// "reload": "wipe" is the old, harsher "page": only synced scenario globals survive, ink locals are lost.
// A talk ends when an #exit_conversation tag has been
// seen and the story waits at choices, or when picks run out, or at END/DONE.
// Conversations the mappings open (phone-chat, person-chat) are reported as "[opens npc @knot]";
// the route then plays them with a talk step.
const path = require('path'); const fs = require('fs'); const { execFileSync } = require('child_process');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const MISSION = 'scenarios/m10_full_disclosure';
const DIR = path.join(REPO, MISSION, 'ink');
const FILES = { netherton: 'm10_director_netherton', hax: 'm10_hax_post', phone: 'm10_phone_agent0x99', nightshade: 'm10_nightshade',
  kowalczyk: 'm10_kowalczyk', quintero: 'm10_quintero', arakawa: 'm10_arakawa', malhotra: 'm10_malhotra', vector: 'm10_vector',
  phantom: 'm10_phantom', minder: 'm10_minders', voltage: 'm10_voltage', ghost: 'm10_ghost_phone', victoria_line: 'm10_victoria_line',
  vance: 'm10_vance_phone', elena: 'm10_elena_phone', six: 'm10_six_oclock', hearing: 'm10_hearing', citadel: 'm10_citadel',
  fp: 'm10_fp_support', guard: 'm10_guards', imran: 'm10_imran', gary: 'm10_gary', wendell: 'm10_wendell', static: 'm10_static',
  asante: 'm10_asante', mercer: 'm10_mercer', victoria: 'm10_victoria', vos: 'm10_vos', fonoti: 'm10_fonoti',
  tesseract: 'm10_tesseract', kcore: 'm10_kowalczyk_core', kso: 'm10_kowalczyk', qso: 'm10_quintero',
  kws: 'm10_kowalczyk', kpr: 'm10_kowalczyk', khall: 'm10_kowalczyk', qws: 'm10_quintero', qlock: 'm10_quintero', qcore: 'm10_quintero', aso: 'm10_arakawa', aws: 'm10_arakawa', apr: 'm10_arakawa',
  vso: 'm10_vector', qpr: 'm10_quintero', qhall: 'm10_quintero', ahall: 'm10_arakawa' };
const NPC_OF = { netherton: 'director_netherton', hax: 'hax_post', phone: 'agent_0x99', nightshade: 'nightshade_table',
  kowalczyk: 'kowalczyk_post', quintero: 'quintero_post', arakawa: 'arakawa_post', malhotra: 'malhotra_post', vector: 'vector_post',
  phantom: 'phantom_post', minder: 'minder_post', voltage: 'voltage_van', ghost: 'ghost_phone', victoria_line: 'victoria_line',
  vance: 'vance_phone', elena: 'elena_phone', six: 'six_oclock', hearing: 'hearing', citadel: 'citadel',
  fp: 'darren_price', guard: 'tunnel_guard', imran: 'imran', gary: 'gary_consultant', wendell: 'wendell', static: 'static_power',
  asante: 'asante', mercer: 'mercer', victoria: 'victoria_gallery', vos: 'vos', fonoti: 'lock_guard',
  tesseract: 'tesseract', kcore: 'kowalczyk_core', kso: 'kowalczyk_so', qso: 'quintero_so',
  kws: 'kowalczyk_ws', kpr: 'kowalczyk_pr', khall: 'kowalczyk_hall', qws: 'quintero_ws', qlock: 'quintero_lock', qcore: 'quintero_core', aso: 'arakawa_so', aws: 'arakawa_ws', apr: 'arakawa_pr',
  vso: 'vector_so', qpr: 'quintero_pr', qhall: 'quintero_hall', ahall: 'arakawa_hall' };

// ---- render the scenario (validator stubs: no VM context) ----
// Plan step 5: one binding for every renderer. Renders through the server's BreakEscape::ScenarioBinding.
const RUBY = `print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))`;
const scenario = JSON.parse(execFileSync('ruby', ['-r', path.join(REPO, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY, path.join(REPO, MISSION, 'scenario.json.erb')], { encoding: 'utf8' }));
const G = Object.assign({}, scenario.globalVariables);
const MAPPINGS = []; const NPCS = {}; const ITEMS = {};
function collectItems(node) {
  if (Array.isArray(node)) return node.forEach(collectItems);
  if (node && typeof node === 'object') { if (node.id && node.type && !node.npcType) ITEMS[node.id] = node; Object.values(node).forEach(collectItems); }
}
collectItems(scenario.rooms); collectItems(scenario.startItemsInInventory || []);
for (const [roomId, room] of Object.entries(scenario.rooms)) {
  for (const npc of room.npcs || []) {
    NPCS[npc.id] = npc;
    (npc.eventMappings || []).forEach((m, i) => MAPPINGS.push({ npc: npc.id, idx: i, m, fired: false }));
  }
}
const TASKS = {};
for (const aim of scenario.objectives || []) for (const t of aim.tasks) TASKS[t.taskId] = t.status === 'locked' ? 'locked' : 'open';

// Alignment C2 (n10): print usage instead of crashing with no argument.
if (!process.argv[2]) { console.error('usage: node scripts/ink_runtime_check/m10_routes/route.js scripts/ink_runtime_check/m10_routes/<name>.json'); process.exit(2); }
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
Object.assign(G, route.globals || {});
const stories = {};
const stats = { lines: 0, choices: 0, maxRun: 0, run: 0, runs: [], fails: 0 };
let heard = [];
let lastStory = null;
function out(t) { console.log(t); heard.push(t); }
function fail() { stats.fails++; }

// ---- carry-over imports (docs/agents/CARRY_OVER_PLAN.md) ----
// Every import starts at its default, which is a player who never finished the source mission.
// A route's "imports": {"m06_assets_seized": true, ...} stands for a finished earlier run.
// Imports are read-only: any write to one, from ink, a tag or a mapping, fails the route.
const IMPORTED = new Set();
for (const e of scenario.importGlobals || []) {
  const isCompleted = Object.prototype.hasOwnProperty.call(e, 'completed');
  const prefix = (String(e.from).match(/^((?:m|sis)\d\d)_/) || [])[1];
  const name = isCompleted ? e.completed : (e.as || `${prefix}_${e.var}`);
  IMPORTED.add(name); G[name] = isCompleted ? false : e.default;
}
for (const k of Object.keys(route.globals || {})) if (IMPORTED.has(k)) { out(`   [FAIL: ${k} is imported; set it under "imports", not "globals"]`); fail(); }
for (const [k, v] of Object.entries(route.imports || {})) {
  if (!IMPORTED.has(k)) { out(`   [FAIL: route imports ${k}, which the scenario does not import]`); fail(); }
  G[k] = v;
}
if (route.imports) out(`   [imports: ${JSON.stringify(route.imports)}]`);

// ---- conditions, as the engine evaluates them ----
function evalCond(cond, ctx) {
  if (!cond) return true;
  if (/\|\||[()]/.test(cond)) { out(`   [FAIL engine can't evaluate (&&-only): ${cond}]`); fail(); return false; }
  try { return !!(new Function('value', 'data', 'globalVars', 'isHostile', 'restored', `return (${cond});`))(ctx.value, ctx.data || {}, G, ctx.isHostile, ctx.restored); }
  catch (e) { out(`   [condition error: ${cond}]`); return false; }
}
// ---- the event dispatcher: runs every mapping on the pattern ----
let depth = 0;
function emit(pattern, ctx = {}) {
  if (depth > 20) { out(`   [emit depth exceeded at ${pattern}]`); return; }
  depth++;
  for (const e of MAPPINGS) {
    if (e.m.eventPattern !== pattern) continue;
    if ((e.m.onceOnly || e.m.once) && e.fired) continue;
    if (!evalCond(e.m.condition, ctx)) continue;
    // MI1: a state-only delayMs mapping on a global that it writes back itself (the guard latch's grace
    // clear) waits for a {"wait": ms} step, as the engine waits that long; other delayMs mappings run at once.
    if (e.m.delayMs > 0 && pattern === `global_variable_changed:${Object.keys(e.m.setGlobal || {})[0]}` && !e.m.targetKnot && !e.m.conversationMode) {
      if (!DELAYED.some(d => d.e === e)) DELAYED.push({ e, ctx, at: e.m.delayMs, pattern });
      continue;
    }
    e.fired = true;
    act(e.npc, e.m);
  }
  depth--;
}
const DELAYED = [];
// {"wait": ms}: runs the delayed mappings due within ms, re-checking their condition as the engine does when the delay is up
function wait(ms) {
  for (const d of DELAYED.splice(0)) {
    if (d.at > ms) { DELAYED.push({ ...d, at: d.at - ms }); continue; }
    if (evalCond(d.e.m.condition, d.ctx)) { d.e.fired = true; act(d.e.npc, d.e.m); }
  }
}
function setGlobal(k, v, always) {
  if (IMPORTED.has(k)) { out(`   [FAIL: write to imported read-only global ${k}=${JSON.stringify(v)}]`); fail(); return; }
  const old = G[k]; G[k] = v;
  if (old !== v || always) emit(`global_variable_changed:${k}`, { value: v, data: { name: k, value: v } });
}
function act(npcId, m) {
  if (m.setGlobal) for (const [k, v] of Object.entries(m.setGlobal)) { out(`      [mapping ${npcId}: set ${k}=${JSON.stringify(v)}]`); setGlobal(k, v, true); }
  if (m.completeTask) { if (TASKS[m.completeTask] !== 'completed') out(`      [task: ${m.completeTask}]`); TASKS[m.completeTask] = 'completed'; }
  if (m.skipTask) { if (TASKS[m.skipTask] !== 'completed' && TASKS[m.skipTask] !== 'skipped') { TASKS[m.skipTask] = 'skipped'; out(`      [task skipped: ${m.skipTask}]`); } }
  if (m.unlockTask) { if (TASKS[m.unlockTask] === 'locked') { TASKS[m.unlockTask] = 'unlocked'; out(`      [task unlocked: ${m.unlockTask}]`); } }
  if (m.unlockAim) out(`      [aim unlocked: ${m.unlockAim}]`);
  if (m.setVisible) out(`      [${npcId} shown]`);
  if (m.sendTimedMessage) {
    const t = m.sendTimedMessage;
    if (t.skipIfGlobal && G[t.skipIfGlobal]) out(`      [text from ${npcId} skipped: ${t.skipIfGlobal}]`);
    else out(`   [text ${npcId} +${t.delay}ms] ${t.message}`);
  }
  if (m.conversationMode) out(`   [opens ${npcId} @${m.targetKnot || 'start'} (${m.conversationMode})]`);
}
// ---- items handed over by ink (#give_item) or picked up ----
function receive(id, viaNpc) {
  const it = ITEMS[id];
  if (!it) { out(`   [unknown item ${id}]`); fail(); return; }
  out(`      [kit: ${it.name}]`);
  if (viaNpc && it.type === 'notes') readItem(id, true);  // npc-game-bridge.js _receiveNote fires onRead on hand-over
  emit(`item_picked_up:${it.type}`, { data: { itemId: id, itemName: it.name, itemType: it.type } });
}
function readItem(id, quiet) {
  const it = ITEMS[id]; if (!it) { out(`   [unknown item ${id}]`); fail(); return; }
  if (!quiet) out(`      [reads: ${it.name}]`);
  const sv = (it.onRead || it.onPickup || {}).setVariable || {};
  for (const [k, v] of Object.entries(sv)) setGlobal(k, v);
}
function load(f) { const s = new inkjs.Story(fs.readFileSync(path.join(DIR, f + '.json'), 'utf8').replace(/^﻿/, '')); s.state.storySeed = 0; s.allowExternalFunctionFallbacks = true; try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) {} return s; }
function syncIn(s) {
  // Engine rule (npc-conversation-state.js isGlobalVariable): any ink VAR named global_* is synced with no globalVariables entry.
  for (const k of s.variablesState._globalVariables.keys()) { if (k.startsWith('global_') && !(k in G)) G[k] = s.variablesState[k]; }
  for (const k of Object.keys(G)) { if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = G[k]; } }
function syncOut(s) {  // ink assignments to synced globals raise global_variable_changed, as the observer does
  // Copy every change first, then raise the events, then push mapping results back.
  const changed = [];
  for (const k of Object.keys(G)) {
    if (!s.variablesState.GlobalVariableExistsWithName(k)) continue;
    const v = s.variablesState[k];
    if (G[k] !== v && IMPORTED.has(k)) { out(`   [FAIL: ink wrote imported read-only global ${k}=${JSON.stringify(v)}]`); fail(); continue; }
    if (G[k] !== v) { G[k] = v; changed.push(k); out(`      [ink: ${k}=${JSON.stringify(v)}]`); }
  }
  for (const k of changed) emit(`global_variable_changed:${k}`, { value: G[k], data: { name: k, value: G[k] } });
  if (changed.length) syncIn(s);
}
function knotOfChoices(s) { const c = s.currentChoices[0]; if (!c) return null; const p = c.sourcePath || (c.targetPath && c.targetPath.toString()); return p ? p.split('.')[0] : null; }

for (const step of route.steps) {
  if (step.note) { console.log(`\n## ${step.note}`); continue; }
  if (step.wait) { out(`   {wait ${step.wait} ms}`); wait(step.wait); continue; }
  if (step.set) { out(`   {set ${JSON.stringify(step.set)}}`); for (const [k, v] of Object.entries(step.set)) setGlobal(k, v); continue; }
  // m08: {"flag": 4} submits flag N at the relay: the engine completes the submit_flags task that targets it,
  // then the flagReward sets flagN_submitted (which drives the mappings).
  if (step.flag) {
    out(`   {flag ${step.flag}}`);
    for (const aim of scenario.objectives) for (const t of aim.tasks) if ((t.targetFlags || []).some(f => f.endsWith(`-flag${step.flag}`))) { TASKS[t.taskId] = 'completed'; out(`      [task: ${t.taskId}]`); }
    setGlobal(`flag${step.flag}_submitted`, true);
    continue;
  }
  // m08: {"look": "item_id", "field": "text"|"observations", "has": "substr", "lacks": "substr"} resolves textVariants /
  // observationVariants as the engine does (first matching variant wins) and checks the shown text.
  if (step.look) {
    const it = ITEMS[step.look]; const field = step.field || 'text';
    const vf = field === 'observations' ? 'observationVariants' : `${field}Variants`;
    let shown = it[field]; for (const v of it[vf] || []) { if (!v.condition || evalCond(v.condition, {})) { shown = v.value; break; } }
    // Alignment C3: "lacks" asserts a substring is absent (the brief's header before the naming).
    if (step.lacks !== undefined) {
      const okL = !String(shown).toLowerCase().includes(String(step.lacks).toLowerCase()); if (!okL) fail();
      out(`   [${okL ? 'PASS' : 'FAIL'}] ${it.name} ${field} lacks "${step.lacks}"`);
      if (step.has === undefined) continue;
    }
    const ok = String(shown).toLowerCase().includes(String(step.has).toLowerCase()); if (!ok) fail();
    out(`   [${ok ? 'PASS' : 'FAIL'}] ${it.name} ${field} shows "${step.has}"${ok ? '' : ` (shows: ${String(shown).slice(0, 80)})`}`);
    continue;
  }
  if (step.enter) { out(`   {enter ${step.enter}}`); emit(`room_entered:${step.enter}`, { data: { roomId: step.enter } }); continue; }
  if (step.pickup) { out(`   {pickup ${step.pickup}}`); receive(step.pickup, false); continue; }
  if (step.read) { readItem(step.read); continue; }
  if (step.event) { out(`   {event ${step.event}}`); emit(step.event, { data: step.data || {}, value: (step.data || {}).value }); continue; }
  if (step.ko) {
    const id = step.ko; const npc = NPCS[id]; out(`   {ko ${id}}`);
    if (npc && npc.globalVarOnKO) setGlobal(npc.globalVarOnKO, true);
    if (npc && npc.taskOnKO) { TASKS[npc.taskOnKO] = 'completed'; out(`      [task: ${npc.taskOnKO} (taskOnKO)]`); }
    emit(`npc_ko:${id}`, { data: { npcId: id } });
    continue;
  }
  if (step.said || step.notSaid) {
    const text = heard.join('\n').toLowerCase();
    for (const x of step.said || []) { const ok = text.includes(x.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] said: "${x}"`); }
    for (const x of step.notSaid || []) { const ok = !text.includes(x.toLowerCase()); if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] not said: "${x}"`); }
    heard = []; continue;
  }
  if (step.expect && !step.music) {
    for (const [k, v] of Object.entries(step.expect)) { const ok = G[k] === v; if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] ${k} = ${JSON.stringify(G[k])} (expected ${JSON.stringify(v)})`); }
    continue;
  }
  // Phase 4 dialogue C1 (D5-1): {"maxRun": 9} asserts the longest run without a choice so far.
  if (step.maxRun !== undefined) { const ok = stats.maxRun <= step.maxRun; if (!ok) fail(); console.log(`   [${ok ? 'PASS' : 'FAIL'}] longest run ${stats.maxRun} (${stats.maxAt}) <= ${step.maxRun}`); continue; }
  if (step.maxChoices !== undefined) { const n = lastStory ? lastStory.currentChoices.length : 0; const ok = n <= step.maxChoices; if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] ${n} choices on screen <= ${step.maxChoices}`); continue; }
  // m08: {"aims": {"aim_id": "completed"|"open"}}: an aim is complete when every required task is (objectives-manager);
  // {"unlocked": ["aim_id"]} checks an aim's unlockCondition (aimCompleted / aimsCompleted) holds now.
  if (step.aims || step.unlocked) {
    const done = id => { const aim = scenario.objectives.find(a => a.aimId === id); return aim.tasks.filter(t => !t.optional).every(t => TASKS[t.taskId] === 'completed'); };
    for (const [k, v] of Object.entries(step.aims || {})) { const got = done(k) ? 'completed' : 'open'; const ok = got === v; if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] aim ${k} is ${got} (expected ${v})`); }
    for (const k of step.unlocked || []) {
      const c = (scenario.objectives.find(a => a.aimId === k) || {}).unlockCondition || {};
      const need = c.aimsCompleted || (c.aimCompleted ? [c.aimCompleted] : []);
      const ok = need.every(done); if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] aim ${k} unlocked (needs ${need.join(' + ')})`);
    }
    continue;
  }
  if (step.lockedAims) {
    for (const k of step.lockedAims) {
      const c = (scenario.objectives.find(a => a.aimId === k) || {}).unlockCondition || {};
      const need = c.aimsCompleted || (c.aimCompleted ? [c.aimCompleted] : []);
      const done = id => { const aim = scenario.objectives.find(a => a.aimId === id); return aim.tasks.filter(t => !t.optional).every(t => TASKS[t.taskId] === 'completed'); };
      const ok = !need.every(done); if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] aim ${k} still locked (needs ${need.join(' + ')})`);
    }
    continue;
  }
  if (step.tasks) {
    for (const [k, v] of Object.entries(step.tasks)) { const ok = TASKS[k] === v; if (!ok) fail(); out(`   [${ok ? 'PASS' : 'FAIL'}] task ${k} is ${TASKS[k]} (expected ${v})`); }
    continue;
  }
  if (step.music) {
    const hits = (scenario.music.events || []).filter(ev => ev.trigger === step.music && evalCond(ev.condition, { value: step.value, isHostile: step.isHostile, restored: step.restored })).map(ev => ev.playlist);
    // Design C1 (m3): "expect": null asserts that no music event fires.
    const ok = step.expect === undefined ? true : step.expect === null ? hits.length === 0 : (hits.length === 1 && hits[0] === step.expect);
    if (!ok) fail();
    out(`   [${ok ? 'PASS' : 'FAIL'}] music on ${step.music}: [${hits.join(', ')}]${step.expect !== undefined ? ` (expected ${step.expect})` : ''}`);
    continue;
  }
  if (step.credits) {
    out('\n--- credits ---');
    const ev = scenario.music.events.find(e => e.credits && e.eventPattern === undefined && e.trigger === 'global_variable_changed:night_closed' && evalCond(e.condition, { value: true }));
    if (!ev) { out('   [no credits entry fires]'); fail(); continue; }
    for (const sec of ev.credits) {
      for (const p of sec.people || []) { const c = (p.clauses || []).find(c => c.text && evalCond(c.condition, {})); if (c) out(`   ${p.name ? p.name + ': ' : ''}${c.text}`); }  // first matching clause per person, as closing-sequence.js does
      for (const c of sec.lines || []) { if (c.text && evalCond(c.condition, {})) out(`   ${c.text}`); }
    }
    continue;
  }
  // ---- a conversation ----
  const name = step.talk; const f = FILES[name];
  if (!f) { out(`[unknown talk: ${name}]`); fail(); continue; }
  let s = stories[name];
  out(`\n--- ${name}${step.knot ? ' @' + step.knot : ''} ---`);
  if (s && step.reload) {
    const old = s; s = load(f);
    if (step.reload !== 'wipe') { for (const k of old.variablesState._globalVariables.keys()) { if (!(k in G)) s.variablesState[k] = old.variablesState[k]; } }
    stories[name] = s; syncIn(s); s.ChoosePathString(step.knot || 'start');
    out(step.reload === 'wipe' ? '   (after a wipe: synced globals only, ink locals lost)' : '   (after a reload: variables kept, visit counts and position reset)');
  } else if (!s) { s = load(f); stories[name] = s; syncIn(s); s.ChoosePathString(step.knot || 'start'); }
  else { syncIn(s); const k = step.knot || (s.currentChoices.length ? knotOfChoices(s) : 'start'); if (k) s.ChoosePathString(k); }
  lastStory = s;
  const picks = (step.picks || []).slice(); let exited = false, pendingCall = null; stats.run = 0;
  while (true) {
    while (s.canContinue) {
      const t = s.Continue().trim(); const tags = s.currentTags;
      syncOut(s);
      for (const tg of tags) {
        if (tg.startsWith('set_global:')) { const [, k, v] = tg.split(':'); const val = v === 'true' ? true : v === 'false' ? false : (/^-?\d+$/.test(v) ? +v : v); out(`      [set_global ${k}=${v}]`); setGlobal(k, val, true); syncIn(s); }
        if (tg === 'exit_conversation') exited = true;
        if (tg.startsWith('place_call:')) pendingCall = tg.split(':')[1];  // a hub choice rings a call knot (phone calls plan)
        if (tg === 'hostile' || tg.startsWith('hostile:')) { out(`      [engine: ${tg.includes(':') ? tg.split(':')[1] : NPC_OF[name]} hostile]`); emit('npc_hostile_state_changed', { isHostile: true }); }
        if (tg.startsWith('complete_task:')) { const id = tg.split(':')[1]; TASKS[id] = 'completed'; out(`      [task: ${id}]`); }
        if (tg.startsWith('unlock_task:')) { const id = tg.split(':')[1]; if (TASKS[id] === 'locked') TASKS[id] = 'unlocked'; out(`      [task unlocked: ${id}]`); }
        if (tg.startsWith('unlock_door:')) { const room = tg.split(':')[1]; out(`      [unlock_door ${room}]`); emit('door_unlocked', { data: { connectedRoom: room } }); emit('door_unlocked_by_npc', { data: { roomId: room, connectedRoom: room } }); }
        if (tg.startsWith('give_item:')) { const id = tg.split(':')[2]; receive(id, true); syncIn(s); }
        if (tg.startsWith('clone_keycard:')) { out('      [RFID minigame: card saved]'); emit('card_cloned', { data: { cardName: 'Director Netherton Keycard' } }); syncIn(s); }
      }
      if (t) { out('  ' + t); stats.lines++; stats.run++; }
    }
    syncOut(s);
    if (stats.run > stats.maxRun) { stats.maxRun = stats.run; stats.maxAt = name; }
    if (stats.run >= 6) stats.runs.push(`${name}:${stats.run}`);
    if (!s.currentChoices.length && pendingCall) { const k = pendingCall; pendingCall = null; out(`  [call placed: ${k}]`); s.ChoosePathString(k); exited = false; continue; }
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
  emit(`conversation_closed:${NPC_OF[name]}`, { data: { npcId: NPC_OF[name] } });
}
out(`\n[stats] spoken/narrated lines ${stats.lines}, choices ${stats.choices}, longest run without a choice ${stats.maxRun} (${stats.maxAt}); runs>=6: ${stats.runs.join(', ')}`);
out(stats.fails ? `[result] ${stats.fails} FAIL(s)` : '[result] all expectations met');
process.exitCode = stats.fails ? 1 : 0;
