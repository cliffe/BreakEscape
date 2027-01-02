// Route driver: plays the eh04 (Eldritch Hacker, "R'lyeh") conversations with shared globals.
// Pattern of scripts/ink_runtime_check/eh_lodge_routes/route.js. Assertions are on behaviour (which knot, how often,
// which variables), never on whole lines, so wording can change.
// usage: node scripts/ink_runtime_check/eh04_routes/route.js scripts/ink_runtime_check/eh04_routes/<name>.json
//
// The scenario is rendered (ruby, BreakEscape::ScenarioBinding) for its globalVariables. eventMappings are not run.
// Every line heard in any step is held to the 30-word cap.
//
// Route file: { "globals": {...}, "steps": [ step, ... ] } where a step is one of
//   {"note": "..."}                    a heading in the output
//   {"set": {...}}                     globals the engine or server would set
//   {"answer": {...}}                  what the server writes back at the next #quest:<id> tag (refused defaults to "")
//                                      or at a #favour_ask:<id> / #favour:<id> tag
//   {"talk": "samira", "knot": "x", "picks": ["substr", 0], "reload": "page"|"wipe", "cutAfter": n}
//       "page" keeps synced globals and ink locals, "wipe" keeps synced globals only.
//       cutAfter stops the talk n lines after the last pick (a reload part-way through).
//   {"expect": {"name": value}}        a global, or else an ink variable of the last talk
//   {"visits": {"knot": n}}            times the last talk's NPC has entered the knot, across reloads
//   {"lines": {"Narrator": n, "*": n}} lines by speaker in the last talk ("*" = all)
//   {"says": ["substr"], "notSays": ["substr"]}   substrings of the lines heard in the last talk
//   {"newLine": "Handler"}          that speaker's first line of the last talk differs from every earlier newLine
//   {"choiceCount": n}                 choices waiting at the end of the last talk
//   {"offered": [...]} / {"notOffered": [...]}   substrings of the waiting choices
//   {"tags": {"quest:v_x": n}}         times a tag has been seen since the route began
//   {"explore": {"talk": "x", "events": [{...globals}], "never": [knots], "reaches": [knots]}}
//                                      every choice, reopen and event order from a fresh start
//   {"wordCap": 30}                    every spoken line in every compiled eh04 ink
const path = require('path'); const fs = require('fs'); const { execFileSync } = require('child_process');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const MISSION = 'scenarios/eh04_rlyeh';
const DIR = path.join(REPO, MISSION, 'ink');
const FILES = { handler: 'r_handler', handler_here: 'r_handler_here', captain: 'r_captain', kit: 'r_kit', pilar: 'r_pilar', clerk: 'r_clerk', solheim: 'r_solheim', brooks: 'r_brooks', bell: 'r_bell', ito: 'r_ito', karimi: 'r_karimi', steps: 'r_steps', deep: 'r_deep', captain_run: 'r_captain_run' };
const CAP = 30;

const RUBY = `print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))`;
const scenario = JSON.parse(execFileSync('ruby', ['-r', path.join(REPO, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY, path.join(REPO, MISSION, 'scenario.json.erb')], { encoding: 'utf8' }));
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let G = Object.assign({}, scenario.globalVariables);
G.hearsay_dealt = true; // the engine sets it before the first line of every talk with a met character
Object.assign(G, route.globals || {});

let fails = 0; let answer = null;
const tagCounts = {}; const stories = {}; const carried = {}; const seenFirstLines = new Set();
let last = null; // { name, story, lines: [] }

function check(ok, what) { if (!ok) fails++; console.log(`   [${ok ? 'PASS' : 'FAIL'}] ${what}`); }
const speakerOf = (t) => { const m = t.match(/^([A-Z][A-Za-z' ]{0,30}): /); return m ? m[1] : ''; };
const wordsIn = (t) => t.replace(/^(?:[A-Z][A-Za-z' ]{0,30}|[a-z][a-z0-9_]{0,30}): /, '').split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;

function countVisits(container) {
  container.visitsShouldBeCounted = true;
  for (const child of container.namedContent.values()) if (child && child.namedContent) countVisits(child);
}
function load(name) {
  const s = new inkjs.Story(fs.readFileSync(path.join(DIR, FILES[name] + '.json'), 'utf8').replace(/^﻿/, ''));
  s.allowExternalFunctionFallbacks = true;
  for (const child of s.mainContentContainer.namedContent.values()) if (child && child.namedContent) countVisits(child);
  return s;
}
const has = (s, k) => s.variablesState.GlobalVariableExistsWithName(k);
function syncIn(s) { for (const k of Object.keys(G)) if (has(s, k)) s.variablesState[k] = G[k]; }
function syncOut(s) { for (const k of Object.keys(G)) if (has(s, k)) G[k] = s.variablesState[k]; }
const choiceKnot = (s) => { const c = s.currentChoices[0]; return c ? c.sourcePath.split('.')[0] : null; };
const visitsOf = (name, s, knot) => (carried[name]?.[knot] || 0) + s.state.VisitCountAtPathString(knot);

// Continues to the next choice or the end, applying tags. Returns { exited, cut }.
function run(s, onLine, limit) {
  let exited = false; let n = 0;
  while (s.canContinue) {
    if (limit !== undefined && n >= limit) return { exited, cut: true };
    const t = s.Continue().trim(); const tags = s.currentTags;
    syncOut(s);
    for (const tg of tags) {
      tagCounts[tg] = (tagCounts[tg] || 0) + 1;
      if (tg.startsWith('set_global:')) { const [, k, v] = tg.split(':'); G[k] = v === 'true' ? true : v === 'false' ? false : v; syncIn(s); }
      if (tg === 'exit_conversation') exited = true;
      // A favour's server writes (taken, wants, done) come from the same {"answer"}; without one, nothing changes.
      if ((tg.startsWith('favour_ask:') || tg.startsWith('favour:')) && answer) { Object.assign(G, answer(tg.split(':')[1])); syncIn(s); }
      if (tg.startsWith('quest:')) {
        const id = tg.slice(6);
        if (!answer) check(false, `${tg} with no {"answer"} before it`);
        else { Object.assign(G, { [`pq_${id}_refused`]: '' }, answer(id)); syncIn(s); }
      }
    }
    if (t) { n++; onLine(t); }
  }
  syncOut(s);
  return { exited, cut: false };
}

function talk(step) {
  const name = step.talk;
  if (!FILES[name]) return check(false, `unknown talk ${name}`);
  let s = stories[name];
  console.log(`\n--- ${name}${step.knot ? ' @' + step.knot : ''}${step.reload ? ` (reload: ${step.reload})` : ''} ---`);
  if (s && step.reload) {
    const old = s; s = load(name);
    carried[name] = carried[name] || {};
    for (const knot of old.mainContentContainer.namedContent.keys()) {
      if (knot === 'global decl') continue;
      carried[name][knot] = (carried[name][knot] || 0) + old.state.VisitCountAtPathString(knot);
    }
    if (step.reload === 'page') for (const k of old.variablesState._globalVariables.keys()) { if (!(k in G)) s.variablesState[k] = old.variablesState[k]; }
    syncIn(s); s.ChoosePathString(step.knot || 'start');
  } else if (!s) { s = load(name); syncIn(s); s.ChoosePathString(step.knot || 'start'); }
  else { syncIn(s); s.ChoosePathString(step.knot || choiceKnot(s) || 'start'); }
  stories[name] = s;
  last = { name, story: s, lines: [] };
  const onLine = (t) => {
    console.log('  ' + t); last.lines.push(t);
    if (wordsIn(t) > CAP) check(false, `over ${CAP} words: ${t}`);
  };
  const picks = (step.picks || []).slice();
  while (true) {
    const { exited, cut } = run(s, onLine, picks.length ? undefined : step.cutAfter);
    if (cut) { console.log('  [cut]'); break; }
    if (!picks.length) { if (step.cutAfter !== undefined) check(false, `cutAfter ${step.cutAfter} never reached`); break; }
    const ch = s.currentChoices.map((c) => c.text);
    const p = picks.shift();
    const idx = typeof p === 'number' ? p : ch.findIndex((c) => c.toLowerCase().includes(p.toLowerCase()));
    if (idx < 0 || idx >= ch.length) { check(false, `pick not found: ${p} in ${JSON.stringify(ch)}${exited ? ' (chat had closed)' : ''}`); break; }
    console.log(' > ' + ch[idx]);
    s.ChooseChoiceIndex(idx);
  }
}

// Breadth-first over every choice, a reopen, and every event, from a fresh start.
function explore({ talk: name, events = [], never = [], reaches = [] }) {
  const s = load(name); const start = Object.assign({}, G); const startAnswer = answer;
  answer = (id) => ({ [`pq_${id}_handed`]: true });
  const reached = new Set(); const broken = new Set(); const seen = new Set(); const queue = [];
  const varNames = [...s.variablesState._globalVariables.keys()];
  const visit = (path_) => {
    for (const knot of reaches) if (s.state.VisitCountAtPathString(knot) > 0) reached.add(knot);
    for (const knot of never) {
      if (s.state.VisitCountAtPathString(knot) > 0 && !broken.has(knot)) { broken.add(knot); check(false, `${name}: reached ${knot} by ${path_.join(' > ')}`); }
    }
    const key = JSON.stringify([varNames.map((k) => s.variablesState[k]), G, s.currentChoices.map((c) => c.sourcePath)]);
    if (seen.has(key)) return;
    seen.add(key);
    queue.push({ state: s.state.ToJson(), g: Object.assign({}, G), path: path_ });
  };
  const onLine = (t) => { if (wordsIn(t) > CAP) check(false, `over ${CAP} words: ${t}`); };
  syncIn(s); s.ChoosePathString('start'); run(s, onLine); visit(['start']);
  const LIMIT = 20000;
  for (let i = 0; i < queue.length && seen.size < LIMIT; i++) {
    const node = queue[i];
    const restore = () => { s.state.LoadJson(node.state); G = Object.assign({}, node.g); };
    restore();
    const count = s.currentChoices.length;
    for (let c = 0; c < count; c++) {
      restore(); const text = s.currentChoices[c].text;
      s.ChooseChoiceIndex(c); run(s, onLine); visit([...node.path, text]);
    }
    for (const event of [{}, ...events]) {
      restore(); Object.assign(G, event);
      const knot = choiceKnot(s) || 'start';
      syncIn(s); s.ChoosePathString(knot); run(s, onLine); visit([...node.path, `reopen ${JSON.stringify(event)}`]);
    }
  }
  G = start; answer = startAnswer;
  check(seen.size < LIMIT, `${name}: explored ${seen.size} states, all of them`);
  for (const knot of never) if (!broken.has(knot)) check(true, `${name}: ${knot} never reached`);
  for (const knot of reaches) check(reached.has(knot), `${name}: exploration reaches ${knot}`);
}

// Static cap over the compiled inks: every text run that is not a tag or a choice's text.
function wordCap(cap) {
  let lines = 0; const over = [];
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
    const walk = (node) => {
      if (Array.isArray(node)) {
        let skip = 0;
        for (const item of node) {
          if (item === '#' || item === 'str') skip++;
          else if (item === '/#' || item === '/str') skip--;
          else if (typeof item === 'string') {
            if (!skip && item[0] === '^' && item.slice(1).trim()) { lines++; if (wordsIn(item.slice(1).trim()) > cap) over.push(`${file}: ${item.slice(1)}`); }
          } else walk(item);
        }
      } else if (node && typeof node === 'object') Object.values(node).forEach(walk);
    };
    walk(JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8').replace(/^﻿/, '')).root);
  }
  for (const line of over) check(false, `over ${cap} words: ${line}`);
  check(lines > 200 && !over.length, `${lines} compiled lines scanned, ${over.length} over ${cap} words`);
}

for (const step of route.steps) {
  if (step.note) console.log(`\n## ${step.note}`);
  else if (step.set) { console.log(`   {set ${JSON.stringify(step.set)}}`); Object.assign(G, step.set); }
  else if (step.answer) { const a = step.answer; answer = () => a; }
  else if (step.talk) talk(step);
  else if (step.expect) {
    for (const [k, v] of Object.entries(step.expect)) {
      const got = k in G ? G[k] : last?.story.variablesState[k];
      check(got === v, `${k} = ${JSON.stringify(got)} (expected ${JSON.stringify(v)})`);
    }
  } else if (step.visits) {
    for (const [knot, n] of Object.entries(step.visits)) { const got = visitsOf(last.name, last.story, knot); check(got === n, `${last.name}.${knot} entered ${got} (expected ${n})`); }
  } else if (step.lines) {
    for (const [who, n] of Object.entries(step.lines)) { const got = last.lines.filter((t) => who === '*' || speakerOf(t) === who).length; check(got === n, `${got} line(s) by ${who} (expected ${n})`); }
  } else if (step.says || step.notSays) {
    for (const x of step.says || []) check(last.lines.some((t) => t.includes(x)), `says: "${x}"`);
    for (const x of step.notSays || []) check(!last.lines.some((t) => t.includes(x)), `does not say: "${x}"`);
  } else if (step.newLine) {
    const line = last.lines.find((t) => speakerOf(t) === step.newLine);
    check(!!line && !seenFirstLines.has(line), `first ${step.newLine} line is new`);
    seenFirstLines.add(line);
  } else if (step.choiceCount !== undefined) {
    const got = last.story.currentChoices.length; check(got === step.choiceCount, `${got} choice(s) waiting (expected ${step.choiceCount})`);
  } else if (step.offered || step.notOffered) {
    const ch = last.story.currentChoices.map((c) => c.text.toLowerCase());
    for (const x of step.offered || []) check(ch.some((c) => c.includes(x.toLowerCase())), `offered: "${x}"`);
    for (const x of step.notOffered || []) check(!ch.some((c) => c.includes(x.toLowerCase())), `not offered: "${x}"`);
  } else if (step.tags) {
    for (const [tg, n] of Object.entries(step.tags)) check((tagCounts[tg] || 0) === n, `tag ${tg} seen ${tagCounts[tg] || 0} (expected ${n})`);
  } else if (step.explore) explore(step.explore);
  else if (step.wordCap) wordCap(step.wordCap);
  else check(false, `unknown step ${JSON.stringify(step)}`);
}
console.log(fails ? `\n[result] ${fails} FAIL(s)` : '\n[result] all expectations met');
process.exitCode = fails ? 1 : 0;
