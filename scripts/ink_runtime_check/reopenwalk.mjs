#!/usr/bin/env node
// Reopen walk: drives each person-chat NPC's compiled ink with inkjs and the real reopen helpers
// (person-chat-reopen.js), and reports what goes wrong when a chat is closed and opened again.
// Sibling of inklint.mjs (static, on the .ink source); this one runs the story, so a finding is a
// behaviour it reproduced, not a pattern it guessed.
//
//   node scripts/ink_runtime_check/reopenwalk.mjs <scenario dir>... [--json] [--all]
//
// From every resting choice point a breadth-first walk reaches (from the NPC's currentKnot, scenario
// globals at their starting values), the chat is reopened the way person-chat-minigame.js does it:
//   - closed with X (or Esc, or a reload): refreshReopenedChoices on the saved state (the call stack is
//     kept, so a tunnel rest is safe since bdad1658a8);
//   - closed by #exit_conversation while the story already rests on choices: the minigame re-enters the
//     knot that owns them (ChoosePathString), which empties the call stack.
// A "flip" is a scenario global the story reads, set to a value some other file writes (another ink,
// a #set_global tag, a scenario setGlobal): something the world can do while the chat is closed.
//
//   exit-in-tunnel   (warning) An #exit_conversation step runs on into choices that sit inside a tunnel
//                    (`-> knot ->`). The next visit re-enters the knot with no tunnel to return to, and a
//                    pick that reaches `->->` fails ("An error occurred when processing your choice"); the
//                    scene stalls until a reload. Reproduced: the pick is driven and the error caught.
//   skipped-guard    (warning) After a flip, a fresh visit from the NPC's start knot no longer reaches a
//                    choice that changes the world (writes a scenario global or carries a world tag), but
//                    reopening at the rest still offers it: a guard above the menu is skipped, so a deal
//                    stays on offer after the world has moved on. Only rests the player can close at are
//                    used (exit rests only, when every person-chat mapping has disableClose).
//   fresh-only-scene (note, --all) At a rest after #exit_conversation (the NPC parks at its hub), a flip
//                    makes a fresh visit enter a knot that the hub reopen does not reach in one pick: a
//                    scene that plays only for players whose story ended or restarted.
//
// Budgets (rests per NPC, picks per walk) keep a run short; a story too big for them is walked in part
// and says so. Exit code 0 always: this is an editor's aid.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { WORLD_TAGS, scenarioChat } from './inklint.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..');
const JS = join(REPO, 'public/break_escape/js');
const WORLD_TAG_RE = new RegExp(`^(${WORLD_TAGS.join('|')})\\b`);
const isExit = t => /^(exit|end)_conversation\b/i.test(String(t).trim());

let R = null, InkEngine = null;
/** Load the engine modules once (copies under the checkout's gitignored tmp/, as reopencheck does). */
export async function loadEngine() {
  if (R) return;
  mkdirSync(join(REPO, 'tmp'), { recursive: true });
  const tmp = mkdtempSync(join(REPO, 'tmp', 'reopenwalk-'));
  writeFileSync(join(tmp, 'reopen.mjs'), readFileSync(join(JS, 'minigames/person-chat/person-chat-reopen.js'), 'utf8'));
  writeFileSync(join(tmp, 'ink-engine.mjs'), readFileSync(join(JS, 'systems/ink/ink-engine.js'), 'utf8'));
  globalThis.window ||= { gameState: { globalVariables: {} } };
  globalThis.inkjs ||= createRequire(import.meta.url)(join(REPO, 'public/break_escape/assets/vendor/ink.js'));
  R = await import(pathToFileURL(join(tmp, 'reopen.mjs')).href);
  InkEngine = (await import(pathToFileURL(join(tmp, 'ink-engine.mjs')).href)).default;
}

const quietly = fn => { const l = console.log, w = console.warn, e = console.error; console.log = console.warn = console.error = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; console.error = e; } };
const sp = c => (c ? (c.sourcePath || (c._sourcePath && c._sourcePath.toString()) || '') : '');
const depthOf = story => story.state.callStack?.depth ?? 1;
const valEq = (a, b) => Object.is(a?.valueObject ?? a, b?.valueObject ?? b);

/**
 * A copy of the compiled story in which every knot counts its visits (the "#f" flag bit 1, as
 * inklecate -c sets it). Ink only counts the knots it reads; this changes no behaviour, and lets the
 * walk see which knots a run entered.
 */
export function countKnotVisits(json) {
  const copy = JSON.parse(JSON.stringify(json));
  const named = Array.isArray(copy.root) ? copy.root[copy.root.length - 1] : null;
  if (!named || typeof named !== 'object' || Array.isArray(named)) return copy;
  for (const [name, knot] of Object.entries(named)) {
    if (name.startsWith('#') || !Array.isArray(knot)) continue;
    const last = knot[knot.length - 1];
    if (last && typeof last === 'object' && !Array.isArray(last)) last['#f'] = (last['#f'] || 0) | 1;
    else if (last === null) knot[knot.length - 1] = { '#f': 1 };
    else knot.push({ '#f': 1 });
  }
  return copy;
}

/** Names the compiled story reads ({"VAR?": name}). */
function readVars(json) {
  const out = new Set();
  const walk = n => {
    if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) { if (k === 'VAR?' && typeof v === 'string') out.add(v); else walk(v); }
  };
  walk(json.root);
  return out;
}

/**
 * Walk one NPC's story. Returns { findings, rests, partial }.
 * @param {Object} o
 * @param {Object} o.json - compiled ink
 * @param {string} o.npcId
 * @param {string} [o.startKnot='start']
 * @param {boolean} [o.closable=true] - false: every person-chat mapping has disableClose
 * @param {Object} [o.globals] - scenario globals { name: initial value }
 * @param {Object} [o.flips] - { name: [values written elsewhere] }
 */
export async function walkNpc({ json, npcId, startKnot = 'start', closable = true, globals = {}, flips = {}, maxRests = 80, maxPicks = 8, freshNodes = 120 }) {
  await loadEngine();
  const engine = new InkEngine(npcId);
  quietly(() => engine.loadStory(countKnotVisits(json)));
  const story = engine.story;
  const errs = [];
  story.onError = m => errs.push(String(m));
  const declared = new Set(Object.keys(R.snapVars(story)));
  const globalNames = Object.keys(globals).filter(g => declared.has(g));
  const isGlobal = n => globalNames.includes(n);
  for (const g of globalNames) { try { story.variablesState[g] = globals[g]; } catch (e) { /* wrong type: keep the default */ } }
  const reads = readVars(json);
  const flipList = [];
  for (const g of globalNames) if (reads.has(g)) for (const v of flips[g] || []) flipList.push([g, v]);

  // Knot visits from the saved state (every knot counts its visits: see countKnotVisits)
  const visitCounts = () => { try { const j = JSON.parse(story.state.ToJson()); const f = j.flows ? Object.values(j.flows)[0] : null; return j.visitCounts || f?.visitCounts || {}; } catch (e) { return {}; } };
  const load = s => { story.state.LoadJson(s); R.hideBlankDefaults(story); story.state.variablesState.variableChangedEvent = null; };
  const setVar = (g, v) => { try { story.variablesState[g] = v; return true; } catch (e) { return false; } };
  const choices = () => (story.currentChoices || []).filter(c => !c.isInvisibleDefault);
  /** One line at a time, as InkEngine.continue does, up to choices or the end. exit: the chat would close here. */
  const toRest = (track = false) => {
    errs.length = 0;
    let exit = false; const tags = [];
    const from = track ? visitCounts() : null;
    try {
      for (let i = 0; i < 80 && story.canContinue; i++) {
        const r = quietly(() => engine.continue());
        const t = r.tags || [];
        tags.push(...t);
        if (t.some(isExit)) exit = true; else if (r.text && r.text.trim()) exit = false;
        if (r.choices && r.choices.length) break;
      }
    } catch (e) { errs.push(e.message); }
    const now = track ? visitCounts() : {};
    const knots = !track ? new Set() : new Set(Object.keys(now).filter(k => (now[k] || 0) > (from[k] || 0)).map(k => k.split('.')[0]));
    return { exit, tags, knots, error: errs.find(Boolean) || null, atChoices: choices().length > 0 };
  };
  const pick = i => { try { story.ChooseChoiceIndex(i); return true; } catch (e) { errs.push(e.message); return false; } };
  const enter = knot => { try { story.ChoosePathString(knot); return true; } catch (e) { return false; } };

  // ---- the walk ----
  const rests = [];
  const seen = new Set();
  let partial = false;
  const base = story.state.ToJson();
  if (!enter(startKnot)) return { findings: [], rests: 0, partial: false, skipped: `no knot ${startKnot}` };
  const first = toRest();
  const queue = [];
  const addRest = (r, picks) => {
    if (!r.atChoices || r.error) return;
    const key = `${depthOf(story)}|${r.exit}|${choices().map(sp).join(',')}`;
    if (seen.has(key)) return;
    seen.add(key);
    const rest = { json: story.state.ToJson(), picks, exit: r.exit, depth: depthOf(story), owner: R.choiceOwnerKnot(story), choices: choices().map(c => ({ sp: sp(c), text: c.text })) };
    if (rests.length >= maxRests) { partial = true; return; }
    rests.push(rest); queue.push(rest);
  };
  addRest(first, []);
  while (queue.length) {
    const rest = queue.shift();
    if (rest.picks.length >= maxPicks) { partial = true; continue; }
    for (let i = 0; i < rest.choices.length; i++) {
      load(rest.json);
      const idx = choices().findIndex(c => sp(c) === rest.choices[i].sp);
      if (idx < 0 || !pick(idx)) continue;
      addRest(toRest(), [...rest.picks, rest.choices[i].sp]);
    }
  }

  // ---- reopen models ----
  const reopenAfterX = (rest, flip) => {
    load(rest.json);
    if (flip && !setVar(...flip)) return null;
    quietly(() => R.refreshReopenedChoices({ npcId, story, engine, savedJson: rest.json, isGlobal }));
    return choices().length ? story.state.ToJson() : null;
  };
  const reopenAfterExit = (rest, flip) => {
    load(rest.json);
    if (flip && !setVar(...flip)) return null;
    if (!rest.owner || !enter(rest.owner)) return null;
    const r = toRest();
    return r.atChoices && !r.error ? story.state.ToJson() : null;
  };
  /** The source paths a fresh visit (story restarted at startKnot, variables kept) offers within the pick budget. */
  const freshOffers = (rest, flip) => {
    const out = new Set();
    load(rest.json);
    if (flip && !setVar(...flip)) return null;
    if (!enter(startKnot)) return out;
    const r0 = toRest();
    if (!r0.atChoices) return out;
    const q = [{ s: story.state.ToJson(), n: 0 }];
    const keys = new Set();
    let nodes = 0;
    while (q.length && nodes < freshNodes) {
      const { s, n } = q.shift();
      load(s);
      const cs = choices().map(sp);
      const key = `${depthOf(story)}|${cs.join(',')}`;
      if (keys.has(key)) continue;
      keys.add(key); nodes++;
      cs.forEach(x => out.add(x));
      if (n >= rest.picks.length + 2) continue;
      for (let i = 0; i < cs.length; i++) {
        load(s);
        const idx = choices().findIndex(c => sp(c) === cs[i]);
        if (idx < 0 || !pick(idx)) continue;
        if (toRest().atChoices) q.push({ s: story.state.ToJson(), n: n + 1 });
      }
    }
    return out;
  };
  /** Does picking this choice change the world before the next rest? */
  const worldEffect = (stateJson, csp) => {
    load(stateJson);
    const before = {};
    for (const g of globalNames) before[g] = story.variablesState[g];
    const idx = choices().findIndex(c => sp(c) === csp);
    if (idx < 0 || !pick(idx)) return null;
    const r = toRest();
    const tag = r.tags.find(t => WORLD_TAG_RE.test(String(t).trim()));
    if (tag) return `#${String(tag).trim().split(':')[0]}`;
    const g = globalNames.find(n => !valEq(story.variablesState[n], before[n]));
    return g ? `writes ${g}` : null;
  };
  // ---- the checks ----
  const findings = [];
  const reported = new Set();
  const once = (key, f) => { if (!reported.has(key)) { reported.add(key); findings.push(f); } };
  for (const rest of rests) {
    // exit-in-tunnel
    if (rest.exit && rest.depth > 1) {
      const s = reopenAfterExit(rest, null);
      if (s) {
        load(s);
        for (const c of choices().map(sp)) {
          load(s);
          const idx = choices().findIndex(x => sp(x) === c);
          if (idx < 0) continue;
          const ok = pick(idx);
          const r = ok ? toRest() : { error: errs[0] };
          if (r.error && /tunnel onwards|->->/i.test(r.error)) {
            once(`T|${rest.owner}`, { level: 'warning', rule: 'exit-in-tunnel', npc: npcId, knot: rest.owner, choice: c,
              reason: `#exit_conversation runs on into choices inside tunnel knot "${rest.owner}"; the next visit re-enters it with an empty call stack and picking ${c} fails until a reload` });
            break;
          }
        }
      }
    }
    if (!flipList.length) continue;
    const usable = closable || rest.exit;
    let freshBase = null;
    for (const flip of flipList) {
      load(rest.json);
      if (valEq(story.variablesState[flip[0]], flip[1])) continue;
      // skipped-guard
      if (usable) {
        const s = rest.exit ? reopenAfterExit(rest, flip) : reopenAfterX(rest, flip);
        if (s) {
          load(s);
          const offered = choices().map(sp);
          freshBase ||= freshOffers(rest, null);
          let freshFlip = null;
          for (const c of offered) {
            if (reported.has(`G|${c}|${flip[0]}`) || !freshBase.has(c)) continue;
            freshFlip ||= freshOffers(rest, flip);
            if (!freshFlip || freshFlip.has(c)) continue;
            const eff = worldEffect(s, c);
            if (!eff) continue;
            once(`G|${c}|${flip[0]}`, { level: 'warning', rule: 'skipped-guard', npc: npcId, knot: rest.owner, choice: c, global: flip[0], value: flip[1],
              via: rest.exit ? 'exit' : 'close', reason: `once ${flip[0]} = ${JSON.stringify(flip[1])} (written elsewhere), a fresh visit from "${startKnot}" no longer offers ${c} (${eff}), but a chat ${rest.exit ? 'that parked on #exit_conversation' : 'closed'} at "${rest.owner}" still does` });
          }
        }
      }
      // fresh-only-scene
      if (rest.exit && rest.depth === 1) {
        const visit = f => { load(rest.json); if (f && !setVar(...f)) return null; if (!enter(startKnot)) return null; return toRest(true).knots; };
        const plain = visit(null), flipped = visit(flip);
        if (!plain || !flipped) continue;
        const fresh = [...flipped].filter(k => !plain.has(k) && k !== startKnot);
        if (!fresh.length) continue;
        // the hub reopen itself, then one pick of each of its choices
        load(rest.json);
        const reach = new Set();
        if (setVar(...flip) && rest.owner && enter(rest.owner)) {
          const r = toRest(true);
          r.knots.forEach(k => reach.add(k));
          if (r.atChoices && !r.error) {
            const s = story.state.ToJson();
            for (const c of choices().map(sp)) {
              load(s);
              const idx = choices().findIndex(x => sp(x) === c);
              if (idx < 0 || !pick(idx)) continue;
              toRest(true).knots.forEach(k => reach.add(k));
            }
          }
        }
        for (const k of fresh.filter(k => !reach.has(k))) {
          once(`S|${k}|${flip[0]}`, { level: 'note', rule: 'fresh-only-scene', npc: npcId, knot: k, hub: rest.owner, global: flip[0], value: flip[1],
            reason: `once ${flip[0]} = ${JSON.stringify(flip[1])}, a fresh visit enters "${k}", but the NPC parks at "${rest.owner}" after #exit_conversation and that reopen does not reach it in one pick` });
        }
      }
    }
  }
  load(base);
  return { findings, rests: rests.length, partial };
}

// ---------- scenario facts ----------
function matchBracket(s, start) {
  const open = s[start], close = open === '{' ? '}' : ']';
  let depth = 0, inStr = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) return i;
  }
  return -1;
}
const LIT = '(true|false|-?\\d+(?:\\.\\d+)?|"[^"\\n]*")';
const lit = s => (s === 'true' ? true : s === 'false' ? false : s.startsWith('"') ? s.slice(1, -1) : Number(s));

/** Scenario globals (literal values only) from scenario.json.erb. */
export function scenarioGlobals(erb) {
  const m = erb.match(/"globalVariables"\s*:\s*\{/);
  if (!m) return {};
  const open = m.index + m[0].length - 1;
  const body = erb.slice(open, matchBracket(erb, open) + 1);
  const out = {};
  for (const x of body.matchAll(new RegExp(`"([A-Za-z_]\\w*)"\\s*:\\s*${LIT}`, 'g'))) out[x[1]] ||= lit(x[2]);
  return out;
}

/** { global: Set(values) } written by these texts: ink `~ g = v`, `#set_global:g:v`, scenario `"setGlobal": { "g": v }`. */
export function writtenValues(texts, names) {
  const out = {};
  const add = (g, v) => { if (names.has(g)) (out[g] ||= new Set()).add(v); };
  for (const t of texts) {
    for (const x of t.matchAll(new RegExp(`~\\s*([A-Za-z_]\\w*)\\s*=\\s*${LIT}\\s*$`, 'gm'))) add(x[1], lit(x[2]));
    for (const x of t.matchAll(/#\s*set_global\s*:\s*([A-Za-z_]\w*)\s*:\s*([^\s#]+)/g)) add(x[1], x[2] === 'true' ? true : x[2] === 'false' ? false : /^-?\d+$/.test(x[2]) ? Number(x[2]) : x[2]);
    for (const x of t.matchAll(/"setGlobal"\s*:\s*\{/g)) {
      const open = x.index + x[0].length - 1;
      const body = t.slice(open, matchBracket(t, open) + 1);
      for (const y of body.matchAll(new RegExp(`"([A-Za-z_]\\w*)"\\s*:\\s*${LIT}`, 'g'))) add(y[1], lit(y[2]));
    }
  }
  return out;
}

/** Person-chat NPCs of a scenario: [{ id, storyPath (absolute), startKnot, closable }]. */
export function scenarioNpcs(erb) {
  const out = [];
  for (const m of erb.matchAll(/"storyPath"\s*:\s*"([^"]+)"/g)) {
    let obj = null;
    for (let i = erb.lastIndexOf('{', m.index); i >= 0 && m.index - i < 60000; i = erb.lastIndexOf('{', i - 1)) {
      const e = matchBracket(erb, i);
      if (e > m.index) { obj = erb.slice(i, e + 1); break; }
    }
    if (!obj || m[1].includes('<%')) continue;
    const info = scenarioChat(obj)[basename(m[1])]?.npcs?.[0];
    if (!info) continue;
    const personMaps = info.mappings.filter(x => x.mode === 'person-chat');
    if (info.npcType === 'phone' && !personMaps.length) continue;
    const closable = info.npcType === 'phone' ? personMaps.some(x => !x.disableClose) : (!personMaps.length || personMaps.some(x => !x.disableClose));
    const startKnot = (obj.match(/"currentKnot"\s*:\s*"([^"]+)"/) || [])[1] || 'start';
    out.push({ id: info.id, storyPath: resolve(REPO, m[1]), startKnot, closable });
  }
  return out;
}

function inkTextsOf(dir) {
  const files = [];
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.ink')) files.push(p); } };
  if (existsSync(join(dir, 'ink'))) walk(join(dir, 'ink'));
  return files;
}

export async function walkScenario(dir) {
  const erbPath = join(dir, 'scenario.json.erb');
  if (!existsSync(erbPath)) return [];
  const erb = readFileSync(erbPath, 'utf8');
  const globals = scenarioGlobals(erb);
  const names = new Set(Object.keys(globals));
  const inks = inkTextsOf(dir);
  const out = [];
  for (const npc of scenarioNpcs(erb)) {
    if (!existsSync(npc.storyPath)) { out.push({ npc: npc.id, file: npc.storyPath, skipped: 'no compiled ink' }); continue; }
    const own = npc.storyPath.replace(/\.json$/, '.ink');
    const others = [erb, ...inks.filter(f => f !== own).map(f => readFileSync(f, 'utf8'))];
    const written = writtenValues(others, names);
    const flips = Object.fromEntries(Object.entries(written).map(([g, s]) => [g, [...s]]));
    try {
      const json = JSON.parse(readFileSync(npc.storyPath, 'utf8').replace(/^\uFEFF/, ''));
      const r = await walkNpc({ json, npcId: npc.id, startKnot: npc.startKnot, closable: npc.closable, globals, flips });
      out.push({ npc: npc.id, file: npc.storyPath, ...r });
    } catch (e) {
      out.push({ npc: npc.id, file: npc.storyPath, skipped: `walk failed: ${e.message}` });
    }
  }
  return out;
}

// ---------- CLI ----------
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json'), all = args.includes('--all');
  const dirs = args.filter(a => !a.startsWith('--'));
  if (!dirs.length) { console.error('usage: reopenwalk.mjs <scenario dir>... [--json] [--all]'); process.exit(2); }
  const report = [];
  for (const d of dirs) report.push({ scenario: basename(resolve(d)), npcs: await walkScenario(resolve(d)) });
  if (asJson) { console.log(JSON.stringify(report, null, 1)); process.exit(0); }
  for (const s of report) for (const n of s.npcs) {
    if (n.skipped) { if (all) console.log(`${s.scenario} ${n.npc}: skipped (${n.skipped})`); continue; }
    for (const f of n.findings) if (all || f.level !== 'note') console.log(`${relative(REPO, n.file)}: ${f.level.toUpperCase()} ${f.rule} [${n.npc}] ${f.reason}`);
    if (n.partial && all) console.log(`${relative(REPO, n.file)}: walked in part (${n.rests} rests)`);
  }
}
