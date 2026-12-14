// D2: the reception desk in the combined ca12 shell.
//   - reruns the twin's wiring and reload matrix (ca12-desk-wiring.test.mjs) against the combined shell;
//   - the seven records, 30 timers, 31 globals, deskMode and Lorna's 53 hand mappings are the twin's, once
//     the done global is retargeted (the twin's prefix doubles "defend");
//   - the visitors' storyPaths point at the twin's ink (one source), and Lorna's ink has the log knots.
// Run with: node --test test/js/ca12-desk-combined.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

process.env.CA12_DESK_SHELL = 'ca12_visitor_tailgater';
await import('./ca12-desk-wiring.test.mjs');

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const load = (d) => JSON.parse(readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8'));
const twin = load('ca12_visitor_tailgater_defend');
const comb = load('ca12_visitor_tailgater');
const retarget = (o) => JSON.parse(JSON.stringify(o).split('episode_e12_visitor_tailgater_defend_defend_complete').join('episode_e12_visitor_tailgater_defend_complete'));
const npcs = (s) => Object.fromEntries(s.rooms.training_room.npcs.map((n) => [n.id, n]));

test('the visitor records are the twin\'s, retargeted, and come after the existing NPCs', () => {
  const t = npcs(twin), c = npcs(comb);
  const ids = ['ca12d_holder', 'ca12d_v1', 'ca12d_v2', 'ca12d_v3', 'ca12d_v4', 'ca12d_v5', 'ca12d_v6'];
  // The slip scene adds Salma mappings that name kit_ca12_slip_ and end in the kit_key_caught suffix; the twin has none.
  const slipRow = (m) => /kit_ca12_slip_/.test(JSON.stringify(m)) && /kit_key_caught/.test(JSON.stringify(m));
  for (const id of ids) {
    const rec = JSON.parse(JSON.stringify(c[id]));
    if (id === 'ca12d_v1') {
      const all = rec.eventMappings;
      rec.eventMappings = all.filter((m) => !slipRow(m));
      const n = all.length - rec.eventMappings.length;
      assert.ok(n > 0, 'Salma has slip rows');
      // The slip rows are appended: exactly the last n mappings, so no earlier index moves.
      assert.ok(all.slice(-n).every(slipRow), 'Salma slip rows are the tail');
      assert.ok(!all.slice(0, -n).some(slipRow), 'no slip row before the tail');
    }
    assert.deepEqual(rec, retarget(t[id]), id);
  }
  const order = comb.rooms.training_room.npcs.map((n) => n.id);
  assert.deepEqual(order.slice(-7), ids);
  assert.equal(order.indexOf('ca12_jo'), order.length - 8);
  for (const id of ids) assert.ok(existsSync(join(root, c[id].storyPath)), `${id} ink compiled`);
  assert.ok(ids.every((id) => c[id].storyPath.startsWith('scenarios/ca12_visitor_tailgater_defend/ink/')));
});

test('globals, timers and deskMode are the twin\'s', () => {
  const names = Object.keys(twin.globalVariables).filter((k) => k.startsWith('ca12d_'));
  assert.equal(names.length, 31);
  for (const k of names) assert.deepEqual(comb.globalVariables[k], twin.globalVariables[k], k);
  const tt = twin.timers.filter((t) => t.id.startsWith('ca12d_'));
  assert.equal(tt.length, 30);
  assert.deepEqual(comb.timers.filter((t) => t.id.startsWith('ca12d_')), retarget(tt));
  const d = (s) => s.social.awarenessEpisode.defend.deskMode;
  assert.deepEqual(d(comb), d(twin));
});

test('Lorna keeps her existing mappings and gets the twin\'s 53 after them', () => {
  const tl = twin.rooms.training_room.npcs[0].eventMappings.filter((m) => /ca12d_/.test(JSON.stringify(m)));
  const cl = comb.rooms.training_room.npcs[0].eventMappings;
  assert.equal(tl.length, 53);
  assert.deepEqual(cl.slice(-53), retarget(tl));
  assert.ok(!cl.slice(0, -53).some((m) => /ca12d_/.test(JSON.stringify(m))), 'no desk mapping before the appended block');
  // Every appended row is gated to the desk: a ca12d_ global change, or a reload row that needs a non-empty desk verdict.
  assert.equal(cl.length, 80);
  cl.slice(27).forEach((m, i) => {
    const gated = /^global_variable_changed:ca12d_/.test(m.eventPattern)
      || (m.eventPattern === 'game_loaded' && /ca12d_v\d_verdict !== ''/.test(String(m.condition)));
    assert.ok(gated, `appended Lorna row ${27 + i} is gated to the desk`);
  });
});

test('Lorna\'s combined ink routes a pending log from start and has the six log knots', () => {
  const src = readFileSync(join(root, 'scenarios/ca12_visitor_tailgater/ink/lorna_easton.ink'), 'utf8');
  for (let n = 1; n <= 6; n++) {
    assert.match(src, new RegExp(`=== log_v${n} ===`));
    assert.match(src, new RegExp(`ca12d_v${n}_verdict != "" && ca12d_v${n}_verdict != "trust" && ca12d_v${n}_flags == "":\\n\\s+-> log_v${n}`));
  }
  assert.ok(src.indexOf('-> log_v1') < src.indexOf('=== hub ==='), 'the log branch comes before the hub in start');
});

test('the desk set still writes the row message globals the combined shell maps', () => {
  const g = comb.social.awarenessEpisode.defend.setId;
  assert.equal(g, 'e12_reception_desk');
  const set = comb.social.triageSets.find((s) => s.id === g);
  assert.deepEqual(set.outcome.messageGlobals, { e12_call_tailgater: 'kit_key_caught', e12_call_fire_inspector: 'kit_ca12_hivis_caught' });
  assert.ok('kit_key_caught' in comb.globalVariables && 'kit_ca12_hivis_caught' in comb.globalVariables);
});
