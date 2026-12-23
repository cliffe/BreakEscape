// Reopen walk (scripts/ink_runtime_check/reopenwalk.mjs): one failing and one clean story per rule.
// Run with: node test/js/reopenwalk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { walkNpc, writtenValues, scenarioGlobals, scenarioNpcs } = await import(join(root, 'scripts/ink_runtime_check/reopenwalk.mjs'));
const dir = mkdtempSync(join(tmpdir(), 'reopenwalk-'));
let n = 0;
function compile(src) {
  const f = join(dir, `s${n++}`);
  writeFileSync(`${f}.ink`, src);
  const r = spawnSync(join(root, 'bin/inklecate'), ['-o', `${f}.json`, `${f}.ink`], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return JSON.parse(readFileSync(`${f}.json`, 'utf8').replace(/^\uFEFF/, ''));
}
const rules = r => r.findings.map(f => f.rule);

// ---- tunnels ----
// The minigame leaves choices resting inside a tunnel where they are, on either kind of reopen
// (person-chat-tunnel-exit-reopen.test.mjs), so tunnel choices break nothing. They are not
// re-checked either: skipped-guard is what finds a stale one.
const EXIT_IN_TUNNEL = `
VAR shut = false
VAR got = false
=== start ===
{ shut: -> gone }
Boss: Hello.
-> hub
=== hub ===
+ [Records] -> recs ->
  -> hub
+ [Bye] Boss: Bye. #exit_conversation
  -> hub
=== recs ===
Boss: Come back for the records. #exit_conversation
+ [The records, please.]
  ~ got = true
  Boss: Here.
  ->->
=== gone ===
Boss: Gone.
-> DONE
`;

test('tunnel: an exit that runs on into tunnel choices is not reported on its own', async () => {
  const r = await walkNpc({ json: compile(EXIT_IN_TUNNEL), npcId: 'boss', globals: { shut: false, got: false } });
  assert.deepEqual(rules(r), []);
  assert.ok(r.rests >= 2);
});

test('tunnel: a choice there that the world has since withdrawn is a skipped-guard', async () => {
  const r = await walkNpc({ json: compile(EXIT_IN_TUNNEL), npcId: 'boss', globals: { shut: false, got: false }, flips: { shut: [true] } });
  const hit = r.findings.find(f => f.knot === 'recs');
  assert.equal(hit?.rule, 'skipped-guard');
  assert.equal(hit.via, 'exit');
});

// ---- skipped-guard ----
const GUARD = `
VAR deal_closed = false
VAR deal_taken = false
=== start ===
{ deal_closed: -> too_late }
Fixer: Want a deal?
-> offer
=== offer ===
+ [Take the deal] #set_global:deal_taken:true
  Fixer: Done.
  -> DONE
+ [Not yet] Fixer: Suit yourself.
  -> offer
=== too_late ===
Fixer: That's gone.
-> DONE
`;
// The menu re-checks the guard itself
const GUARD_RECHECKED = GUARD.replace('=== offer ===\n', '=== offer ===\n{ deal_closed: -> too_late }\n');
const G = { deal_closed: false, deal_taken: false };

test('skipped-guard: a deal guarded only in the entry knot stays on offer after a reopen', async () => {
  const r = await walkNpc({ json: compile(GUARD), npcId: 'fixer', globals: G, flips: { deal_closed: [true] } });
  assert.deepEqual(rules(r), ['skipped-guard']);
  assert.equal(r.findings[0].level, 'note'); // many flips are orders play cannot produce
  const f = r.findings[0];
  assert.equal(f.knot, 'offer'); assert.equal(f.global, 'deal_closed'); assert.match(f.choice, /^offer\./);
});

test('skipped-guard: clean when the menu re-checks the guard, or when nothing else writes the global', async () => {
  assert.deepEqual(rules(await walkNpc({ json: compile(GUARD_RECHECKED), npcId: 'fixer', globals: G, flips: { deal_closed: [true] } })), []);
  assert.deepEqual(rules(await walkNpc({ json: compile(GUARD), npcId: 'fixer', globals: G, flips: {} })), []);
});

test('skipped-guard: a chat that cannot be closed is checked only at exit rests', async () => {
  const r = await walkNpc({ json: compile(GUARD), npcId: 'fixer', globals: G, flips: { deal_closed: [true] }, closable: false });
  assert.deepEqual(rules(r), []);
});

// ---- fresh-only-scene ----
const SCENE = `
VAR night = false
=== start ===
{ night: -> night_scene }
Ffion: Morning.
-> hub
=== night_scene ===
Ffion: It's late. Sit down.
-> hub
=== hub ===
+ [Chat] Ffion: Busy day.
  -> hub
+ [Leave] Ffion: See you. #exit_conversation
  -> hub
`;
const SCENE_FROM_HUB = SCENE.replace('=== hub ===\n', '=== hub ===\n{ night && not night_scene: -> night_scene }\n');

test('fresh-only-scene: a scene only start reaches is a note for a hub-parked NPC', async () => {
  const r = await walkNpc({ json: compile(SCENE), npcId: 'ffion', globals: { night: false }, flips: { night: [true] } });
  assert.deepEqual(rules(r), ['fresh-only-scene']);
  assert.equal(r.findings[0].level, 'note'); assert.equal(r.findings[0].knot, 'night_scene');
});

test('fresh-only-scene: clean when the hub routes to the scene itself', async () => {
  const r = await walkNpc({ json: compile(SCENE_FROM_HUB), npcId: 'ffion', globals: { night: false }, flips: { night: [true] } });
  assert.deepEqual(rules(r), []);
});

// ---- scenario facts ----
test('scenario facts: globals, writes elsewhere, NPC closability', () => {
  const erb = `{ "globalVariables": { "a": false, "b": 3, "c": "" },
    "npcs": [ { "id": "x", "npcType": "person", "storyPath": "scenarios/t/ink/x.json", "currentKnot": "hub",
                "eventMappings": [ { "eventPattern": "e", "conversationMode": "person-chat", "disableClose": true } ] },
              { "id": "y", "npcType": "person", "storyPath": "scenarios/t/ink/y.json" } ],
    "eventMappings": [ { "setGlobal": { "a": true } } ] }`;
  assert.deepEqual(scenarioGlobals(erb), { a: false, b: 3, c: '' });
  const w = writtenValues([erb, '~ b = 5\nBoss: Hi. #set_global:c:done\n'], new Set(['a', 'b', 'c']));
  assert.deepEqual([...w.a], [true]); assert.deepEqual([...w.b], [5]); assert.deepEqual([...w.c], ['done']);
  const npcs = scenarioNpcs(erb);
  assert.deepEqual(npcs.map(x => [x.id, x.startKnot, x.closable]), [['x', 'hub', false], ['y', 'start', true]]);
});
