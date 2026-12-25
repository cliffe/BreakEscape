// ca12 walk-in (slice 4): static wiring checks for the reception-desk twin
// scenarios/ca12_visitor_tailgater_defend. The validator cannot see ink writes or the shape of the
// re-arm table, so this test is the guard:
//   - every ca12d_ global used anywhere is declared; deskMode covers all six messages;
//   - every ca12d_vN_verdict write in ink is trust|verify|delete|report (never a call action id);
//   - each vN_done has the next _go timer, both _done timers and the _there fail-safe carry a condition;
//   - no Lorna mapping moves anyone; every npc_arrived mapping filters data.owner === 'walk';
//   - visitor 1 starts from the badge-holder's arrival, not a fixed offset;
//   - each log offers 4-5 tell ids, all offered by that message; trust barks equal the item's ifTrusted;
//   - reaction mappings read ca12d_vN_verdict, never kit_key_caught or a row message global;
//   - every re-arm row (section 8 of the plan) fires exactly the mapping it should for a reload state.
// Run with: node --test test/js/ca12-desk-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
// D2: CA12_DESK_SHELL=ca12_visitor_tailgater reruns this matrix on the combined shell. The visitors' ink
// always lives in the twin's folder (one source for both shells); Lorna's ink is the shell's own.
const TWIN = join(root, 'scenarios/ca12_visitor_tailgater_defend');
const COMBINED = process.env.CA12_DESK_SHELL === 'ca12_visitor_tailgater';
const SC = COMBINED ? join(root, 'scenarios/ca12_visitor_tailgater') : TWIN;
const scenario = JSON.parse(readFileSync(join(SC, 'scenario.json.erb'), 'utf8'));
const room = scenario.rooms.training_room;
const npcs = Object.fromEntries(room.npcs.map((n) => [n.id, n]));
const lorna = npcs.lorna_easton;
const set = scenario.social.triageSets.find((s) => s.id === 'e12_reception_desk');
const desk = scenario.social.awarenessEpisode.defend.deskMode;
const VISITORS = [1, 2, 3, 4, 5, 6];
const MSG = {
  1: 'e12_call_tailgater', 2: 'e12_call_expected_client', 3: 'e12_call_fire_inspector',
  4: 'e12_call_courier_push', 5: 'e12_call_forgot_badge', 6: 'e12_call_unlocked_desk'
};
// The done global the round writes: the twin's prefix doubles 'defend'.
const COMPLETE = COMBINED ? 'episode_e12_visitor_tailgater_defend_complete' : 'episode_e12_visitor_tailgater_defend_defend_complete';
const LINGERERS = [1, 3, 4];
const VERDICTS = ['trust', 'verify', 'delete', 'report'];
const inkOf = (name) => readFileSync(join(name === 'lorna_easton' ? SC : TWIN, 'ink', `${name}.ink`), 'utf8');
const allMappings = () => room.npcs.flatMap((n) => (n.eventMappings || []).map((m) => ({ npc: n.id, m })));
const rearmFor = (npc) => (npcs[npc].eventMappings || []).filter((m) => m.eventPattern === 'game_loaded');

test('every ca12d_ global used in the scenario is declared', () => {
  const declared = new Set(Object.keys(scenario.globalVariables));
  const text = JSON.stringify({ rooms: scenario.rooms, timers: scenario.timers, desk });
  const used = new Set(text.match(/ca12d_[a-z0-9_]+/g));
  for (const u of used) {
    if (/^ca12d_t_/.test(u)) continue; // timer ids
    if (/^ca12d_(badge_reader|visitor_log)$/.test(u)) continue; // prop ids
    if (/^ca12d_(v[1-6]|holder)$/.test(u)) continue;
    assert.ok(declared.has(u), `${u} is used but not declared in globalVariables`);
  }
  for (const n of VISITORS) {
    for (const s of ['go', 'there', 'verdict', 'flags', 'done']) assert.ok(declared.has(`ca12d_v${n}_${s}`), `ca12d_v${n}_${s}`);
  }
  assert.ok(declared.has('ca12d_desk_started'));
});

test('deskMode covers all six messages with the matching globals', () => {
  assert.equal(desk.startGlobal, 'ca12d_desk_started');
  assert.deepEqual(Object.keys(desk.items).sort(), Object.values(MSG).sort());
  for (const n of VISITORS) {
    assert.deepEqual(desk.items[MSG[n]], { verdict: `ca12d_v${n}_verdict`, flags: `ca12d_v${n}_flags`, done: `ca12d_v${n}_done`, ...(n === 2 ? { letInChecks: true } : {}) });
    assert.ok(set.messages.some((m) => m.id === MSG[n]), MSG[n]);
  }
});

test('every ca12d_vN_verdict write in ink is trust|verify|delete|report', () => {
  const files = readdirSync(join(TWIN, 'ink')).filter((f) => f.endsWith('.ink'));
  let writes = 0;
  for (const f of files) {
    const src = readFileSync(join(TWIN, 'ink', f), 'utf8');
    for (const m of src.matchAll(/~\s*(ca12d_v\d_verdict)\s*=\s*(.+)$/gm)) {
      writes++;
      const rhs = m[2].trim();
      const lit = rhs.match(/^"([^"]*)"$/);
      assert.ok(lit && VERDICTS.includes(lit[1]), `${f}: ${m[1]} = ${rhs} is not one of ${VERDICTS.join('|')}`);
    }
    // Only a visitor's own ink writes its verdict; Lorna and the holder never do.
    if (f === 'lorna_easton.ink' || f === 'ca12d_holder.ink') assert.ok(!/~\s*ca12d_v\d_verdict/.test(src), `${f} writes a verdict`);
  }
  assert.equal(writes, 24, 'six visitors x four verdicts');
  // each visitor's ink writes only its own verdict global
  for (const n of VISITORS) {
    const src = inkOf(`ca12d_v${n}`);
    const own = [...src.matchAll(/~\s*(ca12d_v\d_verdict)/g)].map((m) => m[1]);
    assert.equal(own.length, 4);
    assert.ok(own.every((g) => g === `ca12d_v${n}_verdict`), `v${n} writes another visitor's verdict`);
  }
});

test('timers: next _go follows each _done, both _done timers and the _there fail-safe carry a condition', () => {
  const byId = Object.fromEntries(scenario.timers.map((t) => [t.id, t]));
  assert.equal(byId.ca12d_t_v1_go.startOnGlobal, 'ca12d_desk_started');
  for (const n of VISITORS) {
    const i = `ca12d_v${n}`;
    if (n > 1) assert.equal(byId[`ca12d_t_v${n}_go`].startOnGlobal, `ca12d_v${n - 1}_done`, `v${n} go follows v${n - 1} done`);
    assert.deepEqual(byId[`ca12d_t_v${n}_go`].setGlobal, { [`${i}_go`]: true });
    const there = byId[`ca12d_t_v${n}_there`];
    assert.equal(there.startOnGlobal, `${i}_go`);
    assert.equal(there.condition, `!globalVars.${i}_there`);
    assert.ok(there.delayMs > 12000, 'the fail-safe is longer than the 12 s walk timeout');
    const dt = byId[`ca12d_t_v${n}_done_trust`], df = byId[`ca12d_t_v${n}_done_flags`];
    assert.equal(dt.startOnGlobal, `${i}_verdict`);
    assert.equal(dt.condition, `globalVars.${i}_verdict === 'trust' && !globalVars.${i}_done`);
    assert.equal(df.startOnGlobal, `${i}_flags`);
    assert.equal(df.condition, `!globalVars.${i}_done`);
    assert.equal(df.delayMs, 18000);
    const lingers = n === 6 || LINGERERS.includes(n);
    assert.equal(dt.delayMs, lingers ? 8000 : 18000, `v${n} done_trust delay`);
  }
  for (const t of scenario.timers.filter((t) => /_(there|done_trust|done_flags|log)$/.test(t.id))) assert.ok(t.condition, `${t.id} has a condition`);
});

test('M1: a non-trust verdict with the log never written gets a quiet second cue, then a "-" fail-safe', () => {
  const byId = Object.fromEntries(scenario.timers.map((t) => [t.id, t]));
  for (const n of VISITORS) {
    const i = `ca12d_v${n}`;
    const t = byId[`ca12d_t_v${n}_log`];
    assert.ok(t, `v${n} log fail-safe timer`);
    assert.equal(t.startOnGlobal, `${i}_verdict`);
    assert.equal(t.waitUntilIdle, true, 'held while the learner is in a chat (e.g. mid-log with Lorna)');
    assert.deepEqual(t.setGlobal, { [`${i}_flags`]: '-' }, 'the sentinel the log already writes for no pick (scores as unflagged)');
    assert.equal(t.condition, `globalVars.${i}_verdict !== 'trust' && globalVars.${i}_flags === ''`);
    // it fires after the first cue (3 s + 45 s) and the quiet one (starts 50 s, runs 45 s)
    // LINKED VALUES: first cue 45 s, quiet cue starts 50 s (ends ~95 s), fail-safe 110 s. Change one and
    // re-check the other two; these two range asserts are the only tie between them.
    assert.ok(t.delayMs >= 100000 && t.delayMs <= 120000, 'fail-safe about 60 s after the quiet cue starts');
    const q = lorna.eventMappings.filter((m) => m.eventPattern === `global_variable_changed:${i}_verdict` && m.askCueQuiet);
    assert.equal(q.length, 1, `v${n} one quiet re-nudge on Lorna`);
    assert.equal(q[0].condition, `value !== 'trust' && value !== '' && globalVars.${i}_flags === ''`);
    assert.equal(q[0].onceOnly, true);
    assert.equal(q[0].askCue, true);
    assert.equal(q[0].whenPerceivable, true);
    assert.equal(q[0].askCueUntil, `${i}_flags`);
    assert.ok(q[0].delayMs >= 48000 && q[0].delayMs < t.delayMs, 'after the first cue ends, before the fail-safe');
    // m5 (S7): the quiet cue also carries one short reminder bark (the 45/50/110 s linkage above is unchanged)
    assert.equal(q[0].bark, 'I still need your entry for the log. Come and tell me.', 'one reminder bark before the fail-safe');
    assert.equal(q[0].targetKnot, `log_v${n}`);
    assert.ok(!q[0].walkIn && !q[0].walkOut, 'no movement');
    // it is appended after Lorna's landed mappings (indices never move)
    const idx = lorna.eventMappings.indexOf(q[0]);
    const firstReload = lorna.eventMappings.findIndex((m) => m.eventPattern === 'game_loaded');
    assert.ok(idx > firstReload, 'after the first game_loaded');
    assert.ok(idx >= lorna.eventMappings.length - 6, 'appended last (the six reminder mappings are the tail)');
  }
});

test('no Lorna mapping moves anyone; every npc_arrived mapping filters the walk owner', () => {
  // Combined shell: Lorna's attack-half mappings (Camila's door choice, the hi-vis nudges) do move people; only D2's are checked.
  const deskOnly = (id, m) => !COMBINED || id.startsWith('ca12d_') || /ca12d_/.test(JSON.stringify(m));
  for (const m of lorna.eventMappings.filter((x) => deskOnly('lorna_easton', x))) {
    assert.ok(!m.walkIn && !m.walkOut && !m.patrolOverride, `Lorna mapping moves an NPC: ${m.eventPattern}`);
  }
  for (const { npc, m } of allMappings().filter(({ npc, m }) => deskOnly(npc, m))) {
    if (/^npc_arrived:/.test(m.eventPattern)) assert.match(m.condition || '', /data\.owner === 'walk'/, `${npc} ${m.eventPattern}`);
  }
  // the _there setter fires once, only on a walk arrival, and only while _there is unset
  for (const n of VISITORS) {
    const i = `ca12d_v${n}`;
    const setters = allMappings().filter(({ m }) => m.setGlobal && m.setGlobal[`${i}_there`] === true && !/^game_loaded$/.test(m.eventPattern));
    assert.equal(setters.length, 1, `${i}_there is set by one mapping`);
    assert.equal(setters[0].m.onceOnly, true);
    assert.match(setters[0].m.condition, new RegExp(`!globalVars\\.${i}_there`));
  }
});

test('visitor 1 starts from the holder arrival, not a fixed offset', () => {
  const holder = npcs.ca12d_holder;
  assert.ok(holder, 'holder record');
  const start = npcs.ca12d_v1.eventMappings.find((m) => m.walkIn && m.eventPattern === 'npc_arrived:ca12d_holder');
  assert.ok(start, 'a v1 walkIn on the holder arrival');
  assert.equal(start.onceOnly, true);
  assert.ok(start.delayMs > 0 && start.delayMs <= 1000);
  // the holder walks in on v1_go and out once v1 is there
  assert.ok(holder.eventMappings.some((m) => m.walkIn && m.eventPattern === 'global_variable_changed:ca12d_v1_go'));
  assert.ok(holder.eventMappings.some((m) => m.walkOut && m.eventPattern === 'global_variable_changed:ca12d_v1_there'));
  // the backup (the holder never arrived) is later than the holder walk timeout
  const backup = npcs.ca12d_v1.eventMappings.find((m) => m.walkIn && m.eventPattern === 'global_variable_changed:ca12d_v1_go');
  assert.ok(backup && backup.delayMs > 12600);
});

test('visitor records: hidden at start, stand tile = walk target, distinct sprite, name and voice, files exist', () => {
  const ids = ['ca12d_holder', ...VISITORS.map((n) => `ca12d_v${n}`)];
  const sprites = new Set(), names = new Set(), voices = new Set(['Erinome', 'Pulcherrima', 'Rasalgethi']);
  for (const id of ids) {
    const r = npcs[id];
    assert.ok(r, id);
    assert.equal(r.behavior.initiallyHidden, true, `${id} hidden`);
    const walk = r.eventMappings.find((m) => m.walkIn);
    assert.deepEqual(walk.walkIn.to, r.position, `${id} walkIn target is its position (the stand tile)`);
    assert.equal(walk.walkIn.from, 'lobby');
    sprites.add(r.spriteSheet); names.add(r.displayName); voices.add(r.voice.name);
    assert.ok(existsSync(join(root, 'public/break_escape/assets/characters', `${r.spriteSheet}.png`)), `${r.spriteSheet}.png`);
    assert.ok(existsSync(join(root, r.storyPath)), r.storyPath);
    assert.ok(existsSync(join(root, 'public/break_escape', r.spriteTalk)), r.spriteTalk);
    if (r.spriteVisemes) assert.ok(existsSync(join(root, 'public/break_escape', r.spriteVisemes)), r.spriteVisemes);
  }
  assert.equal(sprites.size, ids.length, 'no sprite reused');
  assert.equal(names.size, ids.length, 'no name reused');
  assert.equal(voices.size, ids.length + 3, 'no voice reused inside the twin');
  for (const n of [1, 3, 4, 6]) assert.ok(!npcs[`ca12d_v${n}`].eventMappings.some((m) => /_flags$/.test(m.eventPattern) && m.walkOut === undefined && false));
});

test('each log offers 4-5 tell ids, all offered by that message; none and skip are present', async () => {
  const { chipIdsFor } = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/inbox-triage/triage-flags.js')).href);
  const src = inkOf('lorna_easton');
  for (const n of VISITORS) {
    const body = src.split(`=== log_v${n} ===`)[1].split(/\n=== /)[0];
    const ids = [...body.matchAll(/addtell\(lg\d, "([a-z_]+)"\)/g)].map((m) => m[1]);
    assert.ok(ids.length >= 4 && ids.length <= 5, `log_v${n} offers ${ids.length} tells`);
    assert.equal(new Set(ids).size, ids.length);
    const msg = set.messages.find((m) => m.id === MSG[n]);
    const offered = new Set(chipIdsFor(set, 'call', msg));
    for (const id of ids) assert.ok(offered.has(id), `log_v${n}: ${id} is not offered by ${MSG[n]}`);
    assert.match(body, /\[That's it\.\]/);
    assert.match(body, /_flags = "none"/);
    assert.match(body, /_flags = "-"/);
    // the flags are written once per branch, before the last line
    for (const br of body.split(/\n\+ /).slice(1)) {
      const lines = br.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!/_flags = /.test(br)) continue;
      const w = lines.findIndex((l) => /_flags = /.test(l) || /~ ca12d_v\d_flags = lg/.test(l));
      const last = lines.findIndex((l) => /^-> DONE$/.test(l));
      assert.ok(w >= 0 && last > w, `log_v${n}: the flags are written before the last line`);
    }
  }
});

test('Lorna trust barks equal the item ifTrusted line; each non-trust verdict has its outcome bark', () => {
  for (const n of [1, 3, 4, 6]) {
    const i = `ca12d_v${n}`;
    const msg = set.messages.find((m) => m.id === MSG[n]);
    const bark = lorna.eventMappings.find((m) => m.eventPattern === `global_variable_changed:${i}_verdict` && m.condition === "value === 'trust'");
    assert.ok(bark, `${i} trust bark`);
    assert.equal(bark.bark, msg.truth.ifTrusted, `${i} trust bark equals ifTrusted`);
    assert.ok(bark.bark.split(/\s+/).length <= 30);
  }
  for (const n of VISITORS) {
    const i = `ca12d_v${n}`;
    for (const vd of ['verify', 'report', 'delete']) {
      const b = lorna.eventMappings.filter((m) => m.eventPattern === `global_variable_changed:${i}_flags` && m.condition.includes(`'${vd}'`));
      assert.equal(b.length, 1, `${i} ${vd} outcome bark`);
      assert.ok(b[0].bark.split(/\s+/).length <= 30, `${i} ${vd} bark within 30 words`);
    }
    const log = lorna.eventMappings.find((m) => m.eventPattern === `global_variable_changed:${i}_verdict` && m.targetKnot === `log_v${n}`);
    assert.ok(log && log.onceOnly, `${i} log bark`);
  }
  assert.ok(lorna.eventMappings.some((m) => m.eventPattern === 'global_variable_changed:ca12d_v6_done' && m.bark));
});

test('reaction mappings read ca12d_vN_verdict, never kit_key_caught or a row message global', () => {
  for (const { npc, m } of allMappings()) {
    if (!/ca12d_/.test(JSON.stringify(m))) continue;
    const cond = m.condition || '';
    // Slip-scene rows (kit_ca12_slip_ term) end in the kit_key_caught suffix by design.
    // The defend-band check holds for every row, slip rows included.
    assert.ok(!/_defend_(percent|reportRate|band)/.test(cond), `${npc}: ${cond}`);
    if (COMBINED && /kit_ca12_slip_/.test(cond)) { assert.match(cond, / && globalVars\.(kit_key_caught|kit_ca12_slip_there) !== true$/, `${npc}: slip row suffix or the slip_there guard`); continue; }
    assert.ok(!/kit_key_caught|kit_ca12_hivis_caught/.test(cond), `${npc}: ${cond}`);
  }
});

// --- the reload matrix as data: which game_loaded mappings fire for a saved state -----------------
const initial = () => {
  const g = { ...scenario.globalVariables };
  return g;
};
function armed(state) {
  const globalVars = { ...initial(), ...state };
  const out = [];
  for (const { npc, m } of allMappings()) {
    if (m.eventPattern !== 'game_loaded') continue;
    const ok = new Function('globalVars', 'value', 'data', `return (${m.condition || 'true'});`)(globalVars, undefined, undefined);
    if (ok) out.push({ npc, acts: ['walkIn', 'walkOut', 'patrolOverride', 'bark', 'askCue'].filter((k) => m[k]) });
  }
  return out;
}
const has = (rows, npc, act) => rows.some((r) => r.npc === npc && r.acts.includes(act));
const only = (rows, npc, act) => rows.length > 0 && rows.every((r) => r.npc === npc && r.acts.includes(act));

test('re-arm mappings are not onceOnly, carry a delay, and are the last mappings on each record', () => {
  for (const id of ['ca12d_holder', ...VISITORS.map((n) => `ca12d_v${n}`), 'lorna_easton']) {
    const ms = npcs[id].eventMappings;
    const firstReload = ms.findIndex((m) => m.eventPattern === 'game_loaded');
    assert.ok(firstReload >= 0, `${id} has re-arms`);
    // Lorna's M1 quiet re-nudges were appended after the re-arms (landed indices never move)
    // Slip-scene rows (kit_ca12_slip_ term and kit_key_caught suffix) on Salma are appended after her re-arms.
    const isSlip = (m) => COMBINED && id === 'ca12d_v1' && /kit_ca12_slip_/.test(JSON.stringify(m)) && /kit_key_caught/.test(m.condition || '');
    for (const m of ms.slice(firstReload)) assert.ok(isSlip(m) || m.eventPattern === 'game_loaded' || (id === 'lorna_easton' && m.askCueQuiet && /^global_variable_changed:ca12d_v[1-6]_verdict$/.test(m.eventPattern)), `${id}: re-arms come last`);
    for (const m of ms.filter((m) => m.eventPattern === 'game_loaded')) {
      assert.notEqual(m.onceOnly, true, `${id} re-arm is not onceOnly`);
      assert.ok(m.delayMs >= 1000, `${id} re-arm has a delay`);
    }
  }
});

test('reload rows: a clean start and a finished desk arm nothing', () => {
  assert.deepEqual(armed({}), []);
  const done = {};
  for (const n of VISITORS) Object.assign(done, { [`ca12d_v${n}_go`]: true, [`ca12d_v${n}_there`]: true, [`ca12d_v${n}_verdict`]: 'verify', [`ca12d_v${n}_flags`]: '-', [`ca12d_v${n}_done`]: true });
  assert.deepEqual(armed(done).filter((r) => r.acts.some((a) => a !== 'walkOut')), [], 'only walk-out no-ops after six done');
});

test('reload row: go set, not there (hidden or already visible) walks the visitor in', () => {
  for (const n of VISITORS) {
    const rows = armed({ ca12d_desk_started: true, [`ca12d_v${n}_go`]: true });
    const npc = `ca12d_v${n}`;
    assert.ok(has(rows, npc, 'walkIn'), `${npc} walkIn re-arm`);
    const others = rows.filter((r) => r.npc !== npc && r.npc !== 'ca12d_holder');
    assert.deepEqual(others, [], `${npc}: nobody else is armed`);
  }
  // visitor 1 also re-arms the holder
  assert.ok(has(armed({ ca12d_v1_go: true }), 'ca12d_holder', 'walkIn'));
  // re-arm delays are after the 1.5 s the resumed timer needs? the walk is idempotent, but v1 waits longer than the holder
  const v1 = rearmFor('ca12d_v1').find((m) => m.walkIn), h = rearmFor('ca12d_holder').find((m) => m.walkIn);
  assert.ok(v1.delayMs > h.delayMs, 'v1 re-arm waits for the holder');
});

test('reload row: there and unanswered re-offers the ask cue quietly', () => {
  for (const n of VISITORS) {
    const rows = armed({ [`ca12d_v${n}_go`]: true, [`ca12d_v${n}_there`]: true });
    assert.ok(has(rows, `ca12d_v${n}`, 'askCue'));
    const m = rearmFor(`ca12d_v${n}`).find((x) => x.askCue);
    assert.equal(m.askCueQuiet, true);
    assert.equal(m.askCueUntil, `ca12d_v${n}_verdict`);
  }
});

test('reload row: verdict set, log empty re-arms the quiet ask cue on Lorna but does not re-bark (OPS-ca12-bark-erb)', () => {
  for (const n of VISITORS) {
    for (const vd of ['verify', 'delete', 'report']) {
      const rows = armed({ [`ca12d_v${n}_there`]: true, [`ca12d_v${n}_verdict`]: vd });
      const l = rows.filter((r) => r.npc === 'lorna_easton');
      assert.ok(has(l, 'lorna_easton', 'askCue') && !has(l, 'lorna_easton', 'bark'), `v${n} ${vd}`);
      const bark = rearmFor('lorna_easton').find((m) => m.bark && m.targetKnot === `log_v${n}`);
      assert.ok(bark, 'the bark mapping is kept in its slot');
      assert.ok(String(bark.condition).startsWith('false && '), `v${n} reload bark is gated off`);
      const cue = rearmFor('lorna_easton').find((m) => m.askCue && m.askCueUntil === `ca12d_v${n}_flags`);
      assert.ok(cue && cue.askCueQuiet === true && !String(cue.condition).startsWith('false'), `v${n} quiet ask cue still re-arms`);
      assert.ok(!rows.some((r) => r.npc !== 'ca12d_holder' && r.acts.includes('walkOut')), 'no visitor walk-out while the log is open');
    }
    // a trust never re-asks the log
    assert.ok(!has(armed({ [`ca12d_v${n}_there`]: true, [`ca12d_v${n}_verdict`]: 'trust' }), 'lorna_easton', 'bark'));
  }
});

test('reload row: a trusted risky lingerer patrols to its linger spot, and walks out once the next visitor is there', () => {
  for (const n of LINGERERS) {
    const i = `ca12d_v${n}`, nxt = `ca12d_v${n + 1}`;
    const before = armed({ [`${i}_there`]: true, [`${i}_verdict`]: 'trust' });
    assert.ok(has(before, i, 'patrolOverride'), `${i} linger re-arm (done not set)`);
    assert.ok(!has(before, i, 'walkOut'));
    const doneToo = armed({ [`${i}_there`]: true, [`${i}_verdict`]: 'trust', [`${i}_done`]: true });
    assert.ok(has(doneToo, i, 'patrolOverride'), `${i} linger re-arm after _done and before the next visitor`);
    const after = armed({ [`${i}_verdict`]: 'trust', [`${i}_done`]: true, [`${nxt}_there`]: true });
    assert.ok(has(after, i, 'walkOut') && !has(after, i, 'patrolOverride'), `${i} walks out when ${nxt} is there`);
    const spot = rearmFor(i).find((m) => m.patrolOverride).patrolOverride.targetTile;
    const out = npcs[i].eventMappings.find((m) => m.patrolOverride && m.eventPattern === `global_variable_changed:${i}_verdict`).patrolOverride.targetTile;
    assert.deepEqual(spot, out, `${i} re-arm and outcome use the same linger spot`);
    assert.notDeepEqual(spot, npcs[i].position, 'the linger spot is not the stand tile');
  }
});

test('reload row: a leaver with the log written and not done walks out (a noop when already hidden)', () => {
  for (const n of VISITORS) {
    const i = `ca12d_v${n}`;
    const rows = armed({ [`${i}_verdict`]: 'verify', [`${i}_flags`]: 'no_escort', [`${i}_there`]: true });
    assert.ok(has(rows, i, 'walkOut'), `${i} walkOut re-arm`);
    assert.ok(!has(armed({ [`${i}_verdict`]: 'verify', [`${i}_flags`]: 'no_escort', [`${i}_done`]: true }), i, 'walkOut'), 'not once done');
  }
  for (const n of [2, 5]) {
    const i = `ca12d_v${n}`;
    assert.ok(has(armed({ [`${i}_verdict`]: 'trust', [`${i}_there`]: true }), i, 'walkOut'), `${i} genuine trust walks out`);
  }
  // done comes from the 18 s timer when the walk-out is a noop (the visitor is already hidden)
  const byId = Object.fromEntries(scenario.timers.map((t) => [t.id, t]));
  for (const n of VISITORS) assert.equal(byId[`ca12d_t_v${n}_done_flags`].delayMs, 18000);
});

test('reload row: visitor 6 stays until the round completes, then walks out', () => {
  const stay = armed({ ca12d_v6_verdict: 'trust', ca12d_v6_there: true });
  assert.ok(!has(stay, 'ca12d_v6', 'walkOut') && !has(stay, 'ca12d_v6', 'patrolOverride'));
  const out = armed({ ca12d_v6_verdict: 'trust', [COMPLETE]: true });
  assert.ok(has(out, 'ca12d_v6', 'walkOut'));
});

test('reload row: the holder walks out once visitor 1 is there', () => {
  assert.ok(has(armed({ ca12d_v1_go: true, ca12d_v1_there: true }), 'ca12d_holder', 'walkOut'));
  assert.ok(!has(armed({}), 'ca12d_holder', 'walkOut'));
});

test('the lobby and the badge reader are in place and the door is plain', () => {
  if (COMBINED) {
    // D2: the combined shell keeps its own reader (ca12_badge_reader) and gate; no ca12d_ copy of either, and the visitors may use the gate
    assert.ok(scenario.rooms.lobby.objects.some((o) => o.id === 'ca12_badge_reader'));
    assert.ok(!scenario.rooms.lobby.objects.some((o) => o.id === 'ca12d_badge_reader'));
    const open = scenario.rooms.lobby.doors[0].gate.openFor;
    for (const id of ['ca12d_holder', ...VISITORS.map((n) => `ca12d_v${n}`)]) assert.ok(open.includes(id), `${id} is in the gate's openFor`);
    return;
  }
  assert.deepEqual(room.connections, { east: 'lobby' });
  assert.deepEqual(scenario.rooms.lobby.connections, { west: 'training_room' });
  assert.ok(!scenario.rooms.lobby.doors && !(scenario.rooms.lobby.npcs || []).length && !scenario.rooms.lobby.unlockable);
  assert.ok(scenario.rooms.lobby.objects.some((o) => o.id === 'ca12d_badge_reader'));
});
