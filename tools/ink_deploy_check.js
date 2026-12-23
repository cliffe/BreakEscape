#!/usr/bin/env node
// Pre-deploy check: what an ink change does to games already in progress.
// Usage (from the repo root): node tools/ink_deploy_check.js <deployed-ref> [new-ref=HEAD]
// Compares every tracked compiled ink story under scenarios/ between the two refs and lists:
//   REMOVED-FILE  a story the deployed tree has and the new one lacks (the NPC's /ink answers 404)
//   LOST-KNOT     a knot or stitch the old story has and the new one lacks (a baked scenario,
//                 a saved phone thread, a timed message or call naming it lands on an empty story)
//   NEW-EXTERNAL  an EXTERNAL the new story calls with no ink fallback and no engine binding (throws)
//   VAR-TYPE      a global VAR whose declared type changed (a saved value keeps the old type)
//   VAR-GONE      a global VAR removed (harmless unless a scenario or another story still reads it)
//   changed       count of stories whose compiled JSON differs (in-progress person-chat positions for
//                 these restart at the NPC's start knot after a reload; phone threads try to resume)
// Exit 1 if any LOST-KNOT, REMOVED-FILE or NEW-EXTERNAL line was printed. Prints names only.
const { execFileSync } = require('child_process');
const [oldRef, newRef = 'HEAD'] = process.argv.slice(2);
if (!oldRef) { console.error('usage: node tools/ink_deploy_check.js <deployed-ref> [new-ref]'); process.exit(2); }
const BOUND = new Set(['current_mission_id', 'equipment_status', 'hostile_in_player_room', 'mission_phase', 'npc_location',
  'operational_stress_level', 'player_name', 'pretext_ask', 'pretext_say', 'se_influence']);
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const list = ref => new Set(git('ls-tree', '-r', '--name-only', ref, '--', 'scenarios').split('\n')
  .filter(p => /\/ink\/.*\.json$/.test(p)));
const show = (ref, p) => { try { return JSON.parse(git('show', `${ref}:${p}`).replace(/^\uFEFF/, '')); } catch (e) { return null; } };
// Named content paths (knots, stitches, functions) of a compiled story
function names(story) {
  const out = new Set();
  const walk = (c, prefix, depth) => {
    if (!Array.isArray(c) || depth > 2) return;
    const meta = c[c.length - 1];
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return;
    for (const [k, v] of Object.entries(meta)) {
      if (k === '#f' || k === '#n' || k === 'global decl' || /^\d+$/.test(k) || /^[cg]-\d+$/.test(k)) continue;
      const p = prefix ? `${prefix}.${k}` : k;
      out.add(p);
      walk(v, p, depth + 1);
    }
  };
  walk(story.root, '', 0);
  return out;
}
function externalsCalled(story) {
  const out = new Set();
  JSON.stringify(story.root).replace(/"x\(\)":"([^"]+)"/g, (_, n) => out.add(n));
  return out;
}
function globalTypes(story) {
  const out = new Map();
  const meta = story.root[story.root.length - 1];
  const decl = meta && meta['global decl'];
  if (!Array.isArray(decl)) return out;
  for (let i = 0; i < decl.length; i++) {
    const el = decl[i];
    if (el && typeof el === 'object' && typeof el['VAR='] === 'string') {
      const v = decl[i - 1];
      const t = typeof v === 'number' ? (Number.isInteger(v) ? 'int' : 'float') : typeof v === 'boolean' ? 'bool'
        : typeof v === 'string' ? 'string' : v && typeof v === 'object' && 'list' in v ? 'list' : v && v['^->'] ? 'divert' : 'other';
      out.set(el['VAR='], t);
    }
  }
  return out;
}
const fs = require('fs'), os = require('os'), path = require('path');
const scenCache = new Map();
// Copies of the old scenarios, for scenario_grep.rb: a temp folder, removed on exit.
let scenTmp = null;
process.on('exit', () => { if (scenTmp) fs.rmSync(scenTmp, { recursive: true, force: true }); });
function oldScenarioCopy(inkPath) {
  const m = inkPath.match(/^scenarios\/([^/]+)\/ink\//);
  if (!m) return null;
  if (scenCache.has(m[1])) return scenCache.get(m[1]);
  let file = null;
  for (const name of ['scenario.json.erb', 'scenario.json']) {
    try {
      const text = git('show', `${oldRef}:scenarios/${m[1]}/${name}`);
      if (!scenTmp) scenTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ink-deploy-'));
      const dir = path.join(scenTmp, m[1]); fs.mkdirSync(dir, { recursive: true });
      file = path.join(dir, name);
      fs.writeFileSync(file, text);
      break;
    } catch (e) { /* not in that form */ }
  }
  scenCache.set(m[1], file);
  return file;
}
function namedByOldScenario(inkPath, lost) {
  const file = oldScenarioCopy(inkPath);
  if (!file) return ['(shared story: check every scenario that uses it)'];
  const hit = re => { try { execFileSync('ruby', [path.join(__dirname, 'scenario_grep.rb'), re, file], { stdio: 'ignore' }); return true; } catch (e) { return false; } };
  const knots = [...new Set(lost.map(k => k.split('.').pop()))].filter(k => /^\w+$/.test(k));
  // One call with every lost name first; only on a hit, one call per name.
  if (!knots.length || !hit(`["'.](${knots.join('|')})["']`)) return [];
  return knots.filter(k => hit(`["'.]${k}["']`));
}
const oldFiles = list(oldRef), newFiles = list(newRef);
let bad = 0, changed = 0;
for (const p of [...oldFiles].sort()) {
  if (!newFiles.has(p)) {
    const ink = p.replace(/\.(ink\.)?json$/, '.ink');
    let hasInk = false; try { git('cat-file', '-e', `${newRef}:${ink}`); hasInk = true; } catch (e) { /* none */ }
    if (!hasInk) { console.log(`REMOVED-FILE ${p}`); bad++; }
    continue;
  }
  const a = show(oldRef, p), b = show(newRef, p);
  if (!a || !b || !a.root || !b.root) continue;
  if (JSON.stringify(a) === JSON.stringify(b)) continue;
  changed++;
  const na = names(a), nb = names(b);
  const lost = [...na].filter(n => !nb.has(n));
  if (lost.length) {
    // The dangerous subset: lost names the deployed scenario itself names (a baked game holds that
    // scenario). Looked up with tools/scenario_grep.rb on a copy of the old scenario; hit counts only.
    const named = namedByOldScenario(p, lost);
    console.log(`LOST-KNOT ${p}: ${lost.join(', ')}`);
    if (named.length) { console.log(`  NAMED-BY-SCENARIO ${named.join(', ')}`); bad++; }
  }
  const ext = [...externalsCalled(b)].filter(n => !BOUND.has(n) && !nb.has(n) && !externalsCalled(a).has(n));
  if (ext.length) { console.log(`NEW-EXTERNAL ${p}: ${ext.join(', ')}`); bad++; }
  const ga = globalTypes(a), gb = globalTypes(b);
  for (const [n, t] of ga) {
    if (!gb.has(n)) console.log(`VAR-GONE ${p}: ${n}`);
    else if (gb.get(n) !== t) console.log(`VAR-TYPE ${p}: ${n} ${t} -> ${gb.get(n)}`);
  }
}
console.log(`changed stories: ${changed} of ${oldFiles.size}`);
process.exit(bad ? 1 : 0);
