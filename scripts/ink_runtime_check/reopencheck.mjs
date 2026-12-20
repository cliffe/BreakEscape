#!/usr/bin/env node
// Phone reopen check (pass-3 approval log E10/E13). Drives a phone ink through
// random conversations; at each resting choice point it changes some synced
// globals and reopens the thread the way phone-chat-minigame.js does, using the
// real PhoneChatConversation.reopenWithCurrentGlobals. Each reopen is compared
// with the old behaviour (re-run the owning knot and show everything it prints).
//
// Reports, per ink:
//   - errors, and any reopen whose choices differ from the old behaviour's (must be none)
//   - knots whose re-run output is now held back as already seen, with the tags held
//     back (these used to fire again on every reopen; check none is relied on)
//   - lines the new reopen shows that are already in the thread (shown as new content)
//
// Usage: node reopencheck.mjs <missions.json> [missionDirPrefix ...]
//   missions.json: { "<mission dir>": { globals: {...}, npcs: [{id, npcType, storyPath, currentKnot}] } }
//   (rendered from each scenario.json.erb; see the command in the E10/E13 report)

import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(REPO, 'public/break_escape/js');
// Module copies go under the checkout's own (gitignored) tmp/, never the system temp dir
mkdirSync(join(REPO, 'tmp'), { recursive: true });
const tmp = mkdtempSync(join(REPO, 'tmp', 'reopencheck-'));
writeFileSync(join(tmp, 'ink-engine.mjs'), readFileSync(join(js, 'systems/ink/ink-engine.js'), 'utf8'));
writeFileSync(join(tmp, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(tmp, 'pcc.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-conversation.js'), 'utf8')
    .replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.inkjs = createRequire(import.meta.url)(join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const quiet = console.log;
console.log = () => {};
const { default: InkEngine } = await import(pathToFileURL(join(tmp, 'ink-engine.mjs')).href);
const { default: PCC } = await import(pathToFileURL(join(tmp, 'pcc.mjs')).href);

const [, , missionsFile, ...only] = process.argv;
const WALKS = 60, STEPS = 30;

let seed = 12345;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = arr => arr[Math.floor(rand() * arr.length)];

// ---------------------------------------------------------------------------------------------
// --person <scenario dir>...: the person-chat reopen (refreshReopenedChoices) against the old path.
// Every compiled ink with a sibling .ink in the given scenario dirs; no missions.json needed.
// At each resting choice point some globals move forward, then the story is reopened two ways:
// the old path (re-run the owning knot with everything live) and the helper. Reported per run:
//   errors; choice lists that differ from the old path (expected only where the old knot top changed a
//   gating var); writes the old path made that the helper did not; `changed` reopens with their genuine
//   vars; `kept` counts by reason.
// Usage: node reopencheck.mjs --person scenarios/m0* scenarios/eh_lodge ...
// ---------------------------------------------------------------------------------------------
async function personMode(dirs) {
  const { readdirSync, existsSync } = await import('node:fs');
  writeFileSync(join(tmp, 'reopen.mjs'), readFileSync(join(js, 'minigames/person-chat/person-chat-reopen.js'), 'utf8'));
  const R = await import(pathToFileURL(join(tmp, 'reopen.mjs')).href);
  const { refreshReopenedChoices, snapVars, collectSteps, choiceOwnerKnot, rememberShownText, forgetShownText, closedByExit } = R;
  const totals = { inks: 0, reopens: 0, errors: 0, choiceDiffs: 0, oldOnlyWrites: 0, changed: 0, refreshed: 0, unchanged: 0, kept: {}, phoneSkipped: 0, postExit: 0 };
  const diffClasses = {}; // class -> { n, samples: [] } for choice lists that differ with no old-path write
  // What the engine's isGlobalVariable would say: scenario-declared globals (missions.json, where the mission is
  // listed) or the global_ prefix; for a scenario missions.json lacks (eh_lodge, labs), a VAR whose own comment says "synced global".
  const meta = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'missions.json'), 'utf8'));
  const phoneStories = new Set();
  const scenarioGlobals = new Map();
  for (const [mission, data] of Object.entries(meta)) {
    scenarioGlobals.set(mission, new Set(Object.keys(data.globals || {})));
    for (const n of data.npcs || []) if (n.npcType === 'phone' && n.storyPath) phoneStories.add(n.storyPath);
  }
  const sharedVars = new Map();
  const diffs = [];
  const oldOnly = new Map();
  const changedVars = new Map();
  const errorList = [];
  const files = [];
  for (const d of dirs) {
    const abs = d.startsWith('/') ? d : join(REPO, d);
    const inkDir = join(abs, 'ink');
    if (!existsSync(inkDir)) continue;
    for (const f of readdirSync(inkDir).sort()) {
      if (f.endsWith('.json') && !f.endsWith('.ink.json') && existsSync(join(inkDir, f.replace(/\.json$/, '.ink')))) files.push(join(inkDir, f));
    }
  }
  for (const file of files) {
    const sc = file.split('/').slice(-3, -2)[0];
    if (scenarioGlobals.has(sc)) continue;
    const seen = sharedVars.get(sc) || new Map();
    // an ink that says so in its own VAR comment ("// Synced scenario global", "synced global") declares a global;
    // the same name in several NPC inks is NOT enough (hub_quiet is ink-local in every one of them)
    for (const m of readFileSync(file.replace(/\.json$/, '.ink'), 'utf8').matchAll(/^VAR\s+(\w+)[^\n]*?\/\/[^\n]*synced[^\n]*global/gim)) seen.set(m[1], 2);
    sharedVars.set(sc, seen);
  }
  const load = async (text, id) => { const e = new InkEngine(id); e.loadStory(text); e.story.onError = () => {}; return e; };
  const entriesOf = story => {
    const out = [];
    for (const [k, c] of story.mainContentContainer.namedContent) {
      if (k === 'global decl') continue;
      out.push(k);
      if (c.namedOnlyContent) for (const sk of c.namedOnlyContent.keys()) out.push(`${k}.${sk}`);
    }
    return out;
  };
  for (const file of files) {
    const rel = file.slice(REPO.length + 1);
    const text = readFileSync(file, 'utf8').replace(/^﻿/, '');
    let probe;
    try { probe = await load(text, 'probe'); } catch (e) { errorList.push(`${rel}: load: ${e.message}`); totals.errors++; continue; }
    if (phoneStories.has(rel)) { totals.phoneSkipped++; continue; } // person-chat never runs a phone ink
    const sc = file.split('/').slice(-3, -2)[0];
    const declared = scenarioGlobals.get(sc);
    const shared = sharedVars.get(sc);
    const isGlobal = n => n.startsWith('global_') || (declared ? declared.has(n) : (shared?.get(n) || 0) >= 2);
    const allNames = Object.keys(snapVars(probe.story));
    const names = allNames.filter(isGlobal); // only these are synced from the game; the rest are ink-local and stay as saved
    const mutable = names.filter(n => ['boolean', 'number'].includes(typeof snapVars(probe.story)[n]));
    const entries = entriesOf(probe.story);
    totals.inks++;
    for (let w = 0; w < WALKS; w++) {
      const id = `rc_${totals.inks}`;
      let eng;
      try { eng = await load(text, id); } catch (e) { totals.errors++; errorList.push(`${rel}: load: ${e.message}`); break; }
      let story = eng.story;
      forgetShownText(id);
      const gs = snapVars(story); // the "synced" values the player's game holds
      const note = steps => { for (const s of steps) if (s.text && s.text.trim()) rememberShownText(id, s.text, s.tags); };
      try {
        const entry = (w === 0 && entries.includes('start')) ? 'start' : pick(entries);
        story.ChoosePathString(entry);
        note(collectSteps(story, 60).steps);
      } catch (e) { continue; }
      for (let s = 0; s < STEPS; s++) {
        story = eng.story;
        if (!story.currentChoices.length || (story.state.callStack?.depth ?? 1) > 1) break;
        // a rest right after an #exit_conversation: the game marks closedByExit and takes a fresh visit, the helper never runs
        if (closedByExit(id)) { totals.postExit++; break; }
        const n = 1 + Math.floor(rand() * 3);
        const moved = new Set();
        for (let i = 0; i < n && mutable.length; i++) {
          const g = pick(mutable);
          gs[g] = typeof gs[g] === 'boolean' ? true : gs[g] + 1;
          moved.add(g);
        }
        void story.currentChoices;
        let saved;
        try { saved = story.state.ToJson(); } catch (e) {
          // inkjs cannot serialise this walk's state (a forced global it cannot wrap): skip the walk, report it
          totals.unsavable = (totals.unsavable || 0) + 1;
          if (!totals.unsavableFirst) totals.unsavableFirst = `${rel}: ${String(e.message).slice(0, 80)} (forced: ${[...moved].join(',')})`;
          break;
        }
        // the old path: restore, sync, re-run the owning knot with everything live
        let oldChoices = null, oldWrites = [];
        try {
          const o = await load(text, 'old');
          o.story.state.LoadJson(saved);
          for (const g of names) if (g in gs) o.story.variablesState[g] = gs[g];
          const pre = snapVars(o.story);
          const knot = choiceOwnerKnot(o.story);
          if (knot) { o.story.ChoosePathString(knot); collectSteps(o.story, 60); }
          oldChoices = o.story.currentChoices.map(c => c.text);
          const post = snapVars(o.story);
          oldWrites = names.filter(g => !Object.is(pre[g], post[g]));
        } catch (e) { /* the old path cannot run from here: nothing to compare */ }
        // the helper, on a fresh load as the minigame does (restore, sync, then the helper)
        const n2 = await load(text, `${id}n`);
        n2.story.state.LoadJson(saved);
        for (const g of names) if (g in gs) n2.story.variablesState[g] = gs[g];
        const pre2 = snapVars(n2.story);
        let r;
        try {
          r = refreshReopenedChoices({ npcId: id, story: n2.story, engine: n2, savedJson: saved, isGlobal });
        } catch (e) { totals.errors++; errorList.push(`${rel}: helper threw: ${e.message}`); break; }
        totals.reopens++;
        if (r.mode === 'kept') totals.kept[r.reason] = (totals.kept[r.reason] || 0) + 1;
        else totals[r.mode] = (totals[r.mode] || 0) + 1;
        const post2 = snapVars(n2.story);
        const newWrites = names.filter(g => !Object.is(pre2[g], post2[g]));
        const newChoices = n2.story.currentChoices.map(c => c.text);
        if (r.mode === 'changed') for (const g of r.genuineGlobals || []) changedVars.set(`${rel}:${g}`, (changedVars.get(`${rel}:${g}`) || 0) + 1);
        if (oldChoices && JSON.stringify(oldChoices) !== JSON.stringify(newChoices)) {
          totals.choiceDiffs++;
          const knot = choiceOwnerKnot(n2.story) || '?';
          const gating = oldWrites.filter(g => !moved.has(g));
          const line = `${rel} @${knot}: old ${JSON.stringify(oldChoices).slice(0, 120)} new ${JSON.stringify(newChoices).slice(0, 120)}${gating.length ? ` (old knot top wrote ${gating.join(', ')})` : ' (NO old write: check)'}`;
          diffs.push(line);
          if (!gating.length) {
            // Z: a blank button (a defect); B: the helper kept the saved list (positional: the old path jumped to the knot top);
            // E: the helper entered the rest and the list still differs from the old knot-top run (positional); F: not explained
            const cls = (oldChoices.concat(newChoices)).some(t => !String(t).trim()) ? 'Z blank choice'
                : r.mode === 'kept' ? `B kept (${r.reason})` : 'E entered, list differs from the knot-top run';
            const c = diffClasses[cls] || (diffClasses[cls] = { n: 0, samples: [] });
            c.n++;
            if (c.samples.length < 4) c.samples.push(line);
          }
        }
        for (const g of oldWrites) {
          if (moved.has(g) || newWrites.includes(g)) continue;
          totals.oldOnlyWrites++;
          oldOnly.set(`${rel}:${g}`, (oldOnly.get(`${rel}:${g}`) || 0) + 1);
        }
        // carry on from the helper's story, as the player would
        eng = n2;
        story = n2.story;
        if (r.result) note([{ text: r.result.text, tags: r.result.tags }]);
        if (!story.currentChoices.length) break;
        try {
          story.ChooseChoiceIndex(Math.floor(rand() * story.currentChoices.length));
          note(collectSteps(story, 60).steps);
          const now = snapVars(story);
          for (const g of names) if (!moved.has(g) && !Object.is(now[g], gs[g])) gs[g] = now[g];
        } catch (e) { break; }
      }
    }
  }
  const top = (m, k = 12) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map(([key, c]) => `   ${c}x ${key}`);
  quiet(`\n== --person: ${totals.inks} inks, ${totals.reopens} reopens`);
  quiet(`   modes: unchanged ${totals.unchanged}, refreshed ${totals.refreshed}, changed ${totals.changed}, kept ${JSON.stringify(totals.kept)}`);
  quiet(`   errors: ${totals.errors}`);
  quiet(`   walks skipped because inkjs could not save the state: ${totals.unsavable || 0}${totals.unsavableFirst ? ` (first: ${totals.unsavableFirst})` : ''}`);
  errorList.slice(0, 10).forEach(e => quiet(`   ERROR ${e}`));
  quiet(`   choice lists that differ from the old path: ${totals.choiceDiffs} (expected only where the old knot top wrote a gating var)`);
  const noWrite = diffs.filter(d => d.includes('NO old write'));
  quiet(`   of those, with no old-path write to explain them: ${noWrite.length}`);
  quiet(`   skipped: ${totals.phoneSkipped} phone inks; ${totals.postExit} rests right after an exit (closedByExit: a fresh visit, no helper)`);
  for (const [cls, c] of Object.entries(diffClasses).sort((a, b) => b[1].n - a[1].n)) {
    quiet(`   class ${cls}: ${c.n}`);
    c.samples.forEach(s => quiet(`      DIFF ${s}`));
  }
  quiet(`   writes the old path made that the helper did not: ${totals.oldOnlyWrites} (top vars)`);
  top(oldOnly).forEach(l => quiet(l));
  quiet(`   changed reopens by genuine var (top):`);
  top(changedVars).forEach(l => quiet(l));
  process.exit(totals.errors ? 1 : 0);
}

if (missionsFile === '--person') await personMode(only);
const missions = JSON.parse(readFileSync(missionsFile, 'utf8'));

const sync = story => {
  for (const [k, v] of Object.entries(window.gameState.globalVariables)) {
    if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v;
  }
};
// What the engine's observer does: ink writes to a synced global reach gameState
const syncBack = (story, names) => {
  for (const n of names) window.gameState.globalVariables[n] = story.variablesState[n];
};

async function newConv(json) {
  const c = new PCC('npc', { getNPC: () => null }, new InkEngine('npc'));
  await c.loadStory(json);
  return c;
}

function runToChoices(conv, history) {
  const story = conv.engine.story;
  while (story.canContinue) {
    const t = story.Continue().trim();
    if (t) history.push(t);
  }
}

let totalProblems = 0;
for (const [mission, data] of Object.entries(missions)) {
  if (only.length && !only.some(p => mission.startsWith(p))) continue;
  for (const npc of data.npcs.filter(n => n.npcType === 'phone')) {
    const file = join(REPO, npc.storyPath);
    const json = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
    const probe = await newConv(json);
    const G = Object.keys(data.globals).filter(g => probe.engine.story.variablesState.GlobalVariableExistsWithName(g));
    const mutable = G.filter(g => ['boolean', 'number'].includes(typeof data.globals[g]));
    const held = new Map();     // knot -> { texts:Set, tags:Set }
    const shownAgain = new Set();
    const problems = [];
    const inkErrors = new Set();   // ink runtime errors after a choice: about the ink, not the reopen
    let reopens = 0, renavs = 0;

    for (let w = 0; w < WALKS; w++) {
      window.gameState.globalVariables = { ...data.globals };
      const history = [];
      let conv = await newConv(json);
      sync(conv.engine.story);
      try { conv.engine.story.ChoosePathString(npc.currentKnot || 'start'); } catch (e) { problems.push(`start: ${e.message}`); break; }
      try { runToChoices(conv, history); } catch (e) { problems.push(`walk ${w}: ${e.message}`); continue; }
      syncBack(conv.engine.story, G);
      for (let s = 0; s < STEPS; s++) {
        const story = conv.engine.story;
        if (!story.currentChoices.length) break;
        // Change one to three synced globals, as the game would between visits.
        // Mission flags only move forward (false -> true, counters up), so do that.
        const n = 1 + Math.floor(rand() * 3);
        for (let i = 0; i < n && mutable.length; i++) {
          const g = pick(mutable);
          const v = window.gameState.globalVariables[g];
          window.gameState.globalVariables[g] = typeof v === 'boolean' ? true : v + 1;
        }
        const saved = story.state.ToJson();

        // Old behaviour: sync, re-run the owning knot, show everything
        const old = await newConv(json);
        old.restoreState(saved);
        const os = old.engine.story;
        const before = {};
        G.forEach(g => { before[g] = os.variablesState[g]; });
        sync(os);
        const changed = G.some(g => os.variablesState[g] !== before[g]);
        let oldSteps = null, oldChoices = os.currentChoices.map(c => c.text);
        if (changed && os.currentChoices.length) {
          const sp = os.currentChoices[0].sourcePath || os.currentChoices[0]._sourcePath?.toString();
          try {
            os.ChoosePathString(sp.split('.')[0]);
            oldSteps = PCC.collectSteps(os);
            oldChoices = os.currentChoices.map(c => c.text);
          } catch (e) { problems.push(`old re-run ${sp}: ${e.message}`); }
        }

        // New behaviour (the real code)
        const conv2 = await newConv(json);
        conv2.restoreState(saved);
        let out;
        try { out = conv2.reopenWithCurrentGlobals(sync); } catch (e) { problems.push(`reopen: ${e.message}`); break; }
        reopens++;
        const newChoices = conv2.engine.story.currentChoices.map(c => c.text);
        if (JSON.stringify(newChoices) !== JSON.stringify(oldChoices)) {
          problems.push(`choices differ at ${out.knot}: old ${JSON.stringify(oldChoices)} new ${JSON.stringify(newChoices)}`);
        }
        if (out.renavigated) {
          renavs++;
          const heldSteps = oldSteps ? oldSteps.slice(0, out.replayedSteps) : [];
          const h = held.get(out.knot) || { texts: new Set(), tags: new Set() };
          heldSteps.forEach(st => { if (st.text.trim()) h.texts.add(st.text.trim()); st.tags.forEach(t => h.tags.add(t)); });
          if (heldSteps.length) held.set(out.knot, h);
          for (const m of out.messages) if (history.includes(m)) shownAgain.add(`${out.knot}: ${m}`);
          history.push(...out.messages);
        }
        syncBack(conv2.engine.story, G);
        conv = conv2;
        const cs = conv.engine.story.currentChoices;
        if (!cs.length) break;
        const idx = Math.floor(rand() * cs.length);
        history.push(cs[idx].text);
        try {
          conv.engine.story.ChooseChoiceIndex(idx);
          runToChoices(conv, history);
        } catch (e) { inkErrors.add(e.message.replace(/^.*first issue was: /, '').slice(0, 140)); break; }
        syncBack(conv.engine.story, G);
      }
    }

    // First entry at the scenario's currentKnot, played to an end, then restarted the way
    // a reopen does (restartAfterEnd). The restart must not replay the opening lines.
    let entryNote = '';
    const entryNpc = { id: npc.id, currentKnot: npc.currentKnot || 'start' };
    const entryProbe = await newConv(json);
    const entryKnot = entryProbe.resolveEntryKnot(entryNpc.currentKnot);
    let ends = 0, introReplays = 0, greetings = 0;
    const laterKnots = new Set();   // knots offering choices after the first choice, in any walk
    const restarts = [];
    const knotOf = st => {
      const c = st.currentChoices[0];
      const sp = c && (c.sourcePath || c._sourcePath?.toString());
      return sp ? sp.split('.')[0] : null;
    };
    for (let w = 0; w < WALKS; w++) {
      window.gameState.globalVariables = { ...data.globals };
      const n = { ...entryNpc };
      const c = new PCC(npc.id, { getNPC: () => n }, new InkEngine(npc.id));
      await c.loadStory(json);
      sync(c.engine.story);
      const st = c.engine.story;
      const intro = [];
      let firstKnot = null;
      try {
        c.goToEntryKnot(n.currentKnot);
        while (st.canContinue) { const t = st.Continue().trim(); if (t) intro.push(t); }
        firstKnot = knotOf(st);
        for (let i = 0; i < 40 && st.currentChoices.length; i++) {
          st.ChooseChoiceIndex(Math.floor(rand() * st.currentChoices.length));
          while (st.canContinue) st.Continue();
          if (st.currentChoices.length) laterKnots.add(knotOf(st));
        }
      } catch (e) { inkErrors.add(e.message.slice(0, 140)); continue; }
      if (st.currentChoices.length || st.canContinue) continue;   // never reached an end
      ends++;
      c.storyEnded = true;
      if (!c.restartAfterEnd()) continue;
      const after = [];
      while (st.canContinue) { const t = st.Continue().trim(); if (t) after.push(t); }
      const sameLines = intro.length > 0 && after.length >= intro.length && intro.every((t, i) => after[i] === t);
      // A replay: back on the opening's own choices, which the player never returns to
      // in play. Back on a resting knot (a hub) after the same line is a per-call greeting.
      restarts.push({ firstKnot, knotAfter: knotOf(st), sameLines });
    }
    for (const r of restarts) {
      if (r.firstKnot && r.knotAfter === r.firstKnot && !laterKnots.has(r.firstKnot)) introReplays++;
      else if (r.sameLines) greetings++;
    }
    if (introReplays) problems.push(`restart after an end replays the opening of "${entryNpc.currentKnot}" (${introReplays}/${ends} walks)`);
    entryNote = `   entry: currentKnot "${entryNpc.currentKnot}" -> enters at "${entryKnot}"; ${ends} walk(s) ended and restarted: ${introReplays} replayed the opening, ${greetings} greeted again then the hub`;

    totalProblems += problems.length;
    let entryNoteOut = entryNote;
    quiet(`\n== ${mission} / ${npc.id} (${npc.storyPath.split('/').pop()}): ${reopens} reopens, ${renavs} re-runs, ${problems.length} problem(s)`);
    quiet(entryNoteOut);
    [...new Set(problems)].slice(0, 10).forEach(p => quiet(`   PROBLEM ${p}`));
    [...inkErrors].forEach(e => quiet(`   ink error after a choice (random global mix, not reopen-related): ${e}`));
    for (const [knot, h] of held) {
      const tags = [...h.tags].filter(t => !/^speaker:/.test(t));
      if (h.texts.size === 0 && tags.length === 0) continue;
      quiet(`   held back in ${knot}: ${h.texts.size} line(s)${tags.length ? `; tags: ${tags.join(', ')}` : ''}`);
      [...h.texts].slice(0, 3).forEach(t => quiet(`      "${t.slice(0, 90)}"`));
    }
    [...shownAgain].slice(0, 5).forEach(t => quiet(`   shown again as new output: ${t.slice(0, 110)}`));
  }
}
quiet(`\nTotal problems: ${totalProblems}`);
process.exit(totalProblems ? 1 : 0);
