// Summarise combat-live-probe JSON against the combo slice's live gates (SLICE_COMBO_PLAN.md, "Gates" G1 to G5).
//
//   node tools/playtest/combo-gate-summary.mjs --table <json> [--table <json> ...]       one row per cell (npc, policy)
//     [--pair <name>=<json>[,<json>]]  G1 pair: needs policies mash and read on a --chain group (R >= 0.9 and D >= 1.5)
//     [--trio <name>=<json>]       G1 trio: same, with R >= 1.25 and D >= 2
//     [--guarded <json>]           G2: arena_guarded read takes 0 damage, KO ratio read/mash <= 1.27
//     [--single <json> --base <json>]   G3: read, block-combo and block-hold times against a stored before file (+10%, +10%, +15%)
//     [--touch <json> --keys <json>]    G4: touch read-human opens >= 80%, KO time within 10% of keyboard; touch mash against keyboard mash
//     [--story <json>]             G5: mash beats every foe with no player KO (repeat --story for each file)
//
// Every file argument except --table may be several files joined by commas: rows of the same npc and policy are pooled (several batches,
// or mash and read run apart). Every gate prints a line, "no data" with the policies found when a cell is missing.
// A group or guarded gate where mash lost every run (player KO or not cleared) and read won every run has no ratio: it prints
// "mash lost every run" and passes on the restated gate (SLICE_COMBO_PLAN.md, Gates, decision note of 11 Dec, BE0 to confirm).
//
// A cell row is: runs, mean time to KO (s), mean damage taken, glancing share of landed punches (glanceHits over open plus glance hits),
// share of landed punches in the punish window (the engine's isInPunishWindow at the moment each punch was classified; staggered foes are counted
// apart), player KOs, fps, chainResets. Group rows use the group totals. No gate line is a pass without numbers: a missing file prints "no data".
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const all = (name) => { const out = []; args.forEach((a, i) => { if (a === `--${name}` && args[i + 1]) out.push(args[i + 1]); }); return out; };
const one = (name) => all(name)[0] ?? null;
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const mean = (xs) => { const v = xs.filter((x) => typeof x === 'number' && Number.isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const f = (x, d = 1) => (x === null || x === undefined || Number.isNaN(x) ? 'n/a' : Number(x).toFixed(d));
const secs = (x) => (x === null || x === undefined || Number.isNaN(x) ? 'not cleared' : `${Number(x).toFixed(1)} s`);
const pct = (x) => (x === null || x === undefined ? 'n/a' : `${Math.round(x * 100)}%`);

// One row's numbers, whether it is a single fight or the head of a group
function rowStats(r) {
  const group = Array.isArray(r.chain) && r.chain.length > 0;
  const gl = group ? r.groupGlancing : r.glancing;
  const pu = group ? r.groupPunish : (r.punish?.ids?.[r.npcId] || null);
  const open = gl?.openHits ?? 0, glance = gl?.glanceHits ?? 0;
  const guarded = group ? null : (r.glancing?.guardedHits ?? 0); // a group's counters are pooled and carry no guarded split: null, shown as n/a
  const guardedN = guarded ?? 0;
  const landedAll = pu?.landed ?? 0;
  return {
    ko: group ? r.groupTimeMs : r.timeToKoMs,
    dmg: group ? r.groupDamage : r.playerDamage,
    swingsLanded: group ? r.groupSwingsLanded : (r.counters?.landed ?? null),
    glanceShare: open + glance > 0 ? glance / (open + glance) : null,
    openShare: open + glance > 0 ? open / (open + glance) : null,
    windowShare: landedAll > 0 ? (pu.inWindow ?? 0) / landedAll : null,
    windowShareUnguarded: landedAll - guardedN > 0 ? (pu.inWindow ?? 0) / (landedAll - guardedN) : null,
    landed: landedAll, inWindow: pu?.inWindow ?? 0, guardedHits: guarded,
    playerKo: group ? !!r.groupPlayerKo : !!r.playerKo,
    won: group ? r.groupTimeMs != null : r.stoppedBecause === 'npc-ko',
    stops: group ? (r.memberStops || [{ npc: r.npcId, stoppedBecause: r.stoppedBecause }, ...(r.chain || []).map((c) => ({ npc: c.npcId, stoppedBecause: c.stoppedBecause }))]).map((m) => `${m.npc}:${m.stoppedBecause ?? 'n/a'}`).join(' ') : null,
    fps: r.fps ?? null,
    chainResets: gl?.chainResets ?? null,
    windupHits: group ? null : (r.glancing?.windupHits ?? null)
  };
}

function cells(json) {
  const out = [];
  for (const [npc, pols] of Object.entries(json.measured || {})) {
    for (const [policy, rows] of Object.entries(pols)) {
      const st = rows.map(rowStats);
      const wins = st.filter((x) => x.won);
      const landed = st.reduce((a, x) => a + x.landed, 0), inWin = st.reduce((a, x) => a + x.inWindow, 0);
      out.push({
        npc, policy, runs: rows.length, wins: wins.length, st,
        ko: wins.length ? mean(wins.map((x) => x.ko)) / 1000 : null, dmg: mean(st.map((x) => x.dmg)), swingsLanded: mean(st.map((x) => x.swingsLanded)),
        glanceShare: mean(st.map((x) => x.glanceShare)), windowShare: landed ? inWin / landed : null, // pooled over every punch of every run
        windowShareUnguarded: mean(st.map((x) => x.windowShareUnguarded)), guardedHits: mean(st.map((x) => x.guardedHits)),
        playerKos: st.filter((x) => x.playerKo).length, fps: mean(st.map((x) => x.fps)), chainResets: mean(st.map((x) => x.chainResets)),
        windupHits: mean(st.map((x) => x.windupHits)), opens: mean(st.map((x) => x.openShare))
      });
    }
  }
  return out;
}

function printTable(label, json) {
  console.log(`\n${label}  (commit ${json.commit}, sprite ${json.sprite}, fps throttle ${json.fpsThrottle}, ${json.ruleOff ? 'rule OFF, ' : ''}${json.jitterMs ? `jitter ${json.jitterMs} ms` : 'no jitter'})`);
  console.log('npc / policy                         runs  KO s   dmg   glance  window  win(unguarded)  guarded  swingsLanded  pKO  fps   resets');
  for (const c of cells(json)) {
    console.log(`${(`${c.npc} / ${c.policy}`).padEnd(36)} ${String(c.runs).padEnd(5)} ${(c.wins ? f(c.ko) : 'none').padEnd(6)} ${f(c.dmg).padEnd(5)} ${pct(c.glanceShare).padEnd(7)} ${pct(c.windowShare).padEnd(7)} ${pct(c.windowShareUnguarded).padEnd(15)} ${f(c.guardedHits).padEnd(8)} ${f(c.swingsLanded).padEnd(13)} ${String(c.playerKos).padEnd(4)} ${f(c.fps).padEnd(5)} ${f(c.chainResets, 2)}`);
    for (const x of c.st) if (x.stops) console.log(`    group: ${x.stops}${x.won ? '' : ' (not cleared)'}`);
  }
}

const verdict = (ok) => (ok ? 'PASS' : 'FAIL');
const cell = (json, policy, npc = null) => cells(json).find((c) => c.policy === policy && (npc ? c.npc === npc : true));
// A file argument may be several files joined by commas: rows of the same npc and policy are pooled (concatenated)
const loadMerged = (files) => files.split(',').map(load).reduce((a, j) => {
  for (const [npc, pols] of Object.entries(j.measured || {})) {
    a.measured[npc] = a.measured[npc] || {};
    for (const [pol, rows] of Object.entries(pols)) a.measured[npc][pol] = [...(a.measured[npc][pol] || []), ...rows];
  }
  a.commit = a.commit ? `${a.commit}+${j.commit}` : j.commit;
  return a;
}, { measured: {}, commit: null });
const policiesIn = (j) => [...new Set(Object.values(j.measured || {}).flatMap((p) => Object.keys(p)))].join(', ') || 'none';
const lostEvery = (m, r) => m.wins === 0 && r.wins === r.runs && r.runs > 0;
function pair(name, file, minR, minD) {
  const j = loadMerged(file); const m = cell(j, 'mash'), r = cell(j, 'read');
  if (!m || !r) { console.log(`G1 ${name}: no data (needs mash and read cells; found ${policiesIn(j)})`); return; }
  if (!m.wins || !r.wins) {
    const stops = (c) => c.st.map((x, i) => `run ${i + 1}: ${x.stops || (x.won ? 'cleared' : 'not cleared')}`).join('; ');
    const restated = lostEvery(m, r);
    console.log(`G1 ${name}: ${restated ? 'mash lost every run' : 'not cleared'} (mash ${m.wins}/${m.runs} won, ${m.playerKos} player KO; read ${r.wins}/${r.runs} won, ${r.playerKos} player KO, ${secs(r.ko)}, ${f(r.dmg)} HP), no R: ${restated ? 'PASS (restated gate, BE0 to confirm)' : 'FAIL'}  [mash ${f(m.dmg)} HP, ${f(m.swingsLanded)} swings; mash ${stops(m)}; read ${stops(r)}]`);
    return;
  }
  const R = m.ko / r.ko, D = m.swingsLanded - r.swingsLanded;
  console.log(`G1 ${name}: R (mash time over read time) ${f(R, 2)} (needs >= ${minR}), D (mash swings landed minus read) ${f(D, 1)} (needs >= ${minD}): ${verdict(R >= minR && D >= minD)}`
    + `  [mash ${secs(m.ko)}, ${f(m.dmg)} HP, ${m.wins}/${m.runs} won, ${m.playerKos} KO; read ${secs(r.ko)}, ${f(r.dmg)} HP, ${r.wins}/${r.runs} won; mash window ${pct(m.windowShare)}, glance ${pct(m.glanceShare)}; open share per mash run ${m.st.map((x) => pct(x.openShare)).join(' ')}]`);
}

for (const p of all('table')) printTable(p, load(p));
for (const a of all('pair')) { const [n, p] = a.split('='); pair(n, p, 0.9, 1.5); }
for (const a of all('trio')) { const [n, p] = a.split('='); pair(n, p, 1.25, 2); }

const g = one('guarded');
if (g) {
  const j = loadMerged(g); const m = cell(j, 'mash', 'arena_guarded'), r = cell(j, 'read', 'arena_guarded');
  if (!m || !r) console.log(`G2: no data (needs arena_guarded mash and read; found ${policiesIn(j)})`);
  else {
    const zero = r.st.every((x) => x.dmg === 0);
    const tail = `[read ${r.wins}/${r.runs} won, ${f(r.ko)} s; mash ${m.wins}/${m.runs} won, ${m.playerKos} player KO, ${m.wins ? `${f(m.ko)} s over its wins` : 'no KO'}, ${f(m.dmg)} HP taken; windupHits per mash run ${f(m.windupHits, 1)}]`;
    if (!m.wins) {
      const restated = lostEvery(m, r);
      console.log(`G2 guarded: read damage 0 in every run ${zero ? 'yes' : 'NO'}, mash lost every run, no KO ratio: ${restated && zero ? 'PASS (restated gate, BE0 to confirm)' : 'FAIL'}  ${tail}`);
    } else {
      const ratio = r.ko / m.ko;
      console.log(`G2 guarded: read damage 0 in every run ${zero ? 'yes' : 'NO'}, KO ratio read/mash ${f(ratio, 2)} (needs <= 1.27; mash time is over its ${m.wins} win(s) only): ${verdict(zero && ratio <= 1.27)}  ${tail}`);
    }
  }
}

const s = one('single'), b = one('base');
if (s && b) {
  const j = loadMerged(s), base = loadMerged(b);
  for (const [policy, limit] of [['read', 1.10], ['block-combo', 1.10], ['block-hold', 1.15]]) {
    for (const npc of Object.keys(j.measured || {})) {
      const c = cell(j, policy, npc), o = cell(base, policy, npc);
      if (!c || !o) { console.log(`G3 ${npc} ${policy}: no data`); continue; }
      const glance = mean(c.st.map((x) => x.glanceShare));
      console.log(`G3 ${npc} ${policy}: ${f(c.ko)} s against base ${f(o.ko)} s = ${f(c.ko / o.ko, 2)} (needs <= ${limit}): ${verdict(c.ko / o.ko <= limit)}  [runs ${c.wins}/${c.runs} and base ${o.wins}/${o.runs}; per run ${c.st.map((x) => f(x.ko / 1000)).join(' ')} against ${o.st.map((x) => f(x.ko / 1000)).join(' ')}; glance ${pct(glance)}; chainResets ${f(c.chainResets, 2)}]`);
    }
  }
} else if (s || b) console.log('G3: needs both --single and --base');
else console.log('G3: no data (no --single and --base)');

const t = one('touch'), k = one('keys');
if (t && k) {
  const jt = loadMerged(t), jk = loadMerged(k);
  for (const npc of Object.keys(jt.measured || {})) {
    const rt = cell(jt, 'read-human', npc), rk = cell(jk, 'read-human', npc);
    if (!rt || !rk) console.log(`G4 ${npc} read-human: no data (touch has ${Object.keys(jt.measured[npc] || {}).join(', ') || 'none'}; keyboard has ${Object.keys(jk.measured?.[npc] || {}).join(', ') || 'none'})`);
    else console.log(`G4 ${npc} read-human: open share ${pct(rt.opens)} (needs >= 80%), KO ${f(rt.ko)} s against keyboard ${f(rk.ko)} s = ${f(rt.ko / rk.ko, 2)} (needs <= 1.10): ${verdict(rt.opens >= 0.8 && rt.ko / rk.ko <= 1.1)}`);
    const mt = cell(jt, 'mash', npc), mk = cell(jk, 'mash', npc);
    if (!mt || !mk) console.log(`G4 ${npc} mash: no data (needs mash in both the touch and keyboard files)`);
    else {
      const gt = mean(mt.st.map((x) => x.glanceShare)), gk = mean(mk.st.map((x) => x.glanceShare));
      console.log(`G4 ${npc} mash: touch (333 ms) glance share ${pct(gt)} against keyboard (143 ms) ${pct(gk)}, KO ${f(mt.ko)} s against ${f(mk.ko)} s (diff ${f(mt.ko - mk.ko, 2)} s, needs <= 0.5): ${verdict(Math.abs(mt.ko - mk.ko) <= 0.5 && Math.abs(gt - gk) <= 0.1 * Math.max(gk, 0.01))}  [fps ${f(mt.fps)} / ${f(mk.fps)}, chainResets ${f(mt.chainResets, 2)} / ${f(mk.chainResets, 2)}]`);
    }
  }
}

if (!(t && k)) console.log(`G4: no data (needs --touch and --keys${t || k ? `; got only --${t ? 'touch' : 'keys'}` : ''})`);

// Derek (m01) needs 2 of 3 wins (plan G5); every other story foe needs every run, and no player KO in a win-counted run
const storyNeed = (c) => (c.npc === 'derek_lawson' ? Math.ceil((2 * c.runs) / 3) : c.runs);
if (!all('story').length) console.log('G5: no data (no --story)');
for (const st5 of all('story')) {
  const j = loadMerged(st5);
  for (const c of cells(j).filter((x) => x.policy === 'mash')) console.log(`G5 ${c.npc} mash on story: won ${c.wins}/${c.runs}, player KOs ${c.playerKos}, ${f(c.ko)} s, ${f(c.dmg)} HP: ${verdict(c.wins >= storyNeed(c) && c.playerKos <= c.runs - storyNeed(c))} (needs ${storyNeed(c)}/${c.runs})`);
}
