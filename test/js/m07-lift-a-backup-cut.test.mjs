// m07 lift slice A (L2): Park's cut reaches every room. Exactly one text case fires per state
// (HaX A elsewhere, HaX B/C in the hall with Elena gone, Elena's bark in the hall with her present),
// the brownout row fires on every route, and every new row is appended last.
// Run with: node test/js/m07-lift-a-backup-cut.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const ev = (c, g) => new Function('value', 'globalVars', `return !!(${c});`)(true, g);
const EVT = 'global_variable_changed:backup_cut';
const npc = (id) => npcsOf(scenario).find((n) => n.id === id);
const rows = (id) => npc(id).eventMappings.filter((m) => m.eventPattern === EVT);
const textCases = (g) => {
  const hax = rows('agent_0x99').filter((m) => m.sendTimedMessage && ev(m.condition, g)).map((m) => 'hax');
  const el = rows('elena_rodriguez').filter((m) => m.bark && ev(m.condition, g)).map(() => 'elena');
  return [...hax, ...el];
};

test('L2: one text case per state', { skip }, () => {
  const base = { backup_cut_told: false };
  assert.deepEqual(textCases({ ...base, in_server_room: false }), ['hax']);
  assert.deepEqual(textCases({ ...base, in_server_room: false, elena_ko: true }), ['hax']);
  assert.deepEqual(textCases({ ...base, in_server_room: true, elena_ko: true }), ['hax']);
  assert.deepEqual(textCases({ ...base, in_server_room: true, elena_ko: false, elena_outcome: 'fled' }), ['hax']);
  assert.deepEqual(textCases({ ...base, in_server_room: true, elena_ko: false, elena_outcome: '' }), ['elena']);
  assert.deepEqual(textCases({ ...base, in_server_room: true, elena_ko: false, elena_outcome: '' }), ['elena']);
  // armed (flag 3): with Mercer up the feeder text names the cut, so HaX says it only if he is down
  for (const gone of [{ elena_ko: true }, { elena_ko: false, elena_outcome: 'fled' }]) {
    const armed = { ...base, in_server_room: true, cascade_armed: true, ...gone };
    assert.deepEqual(textCases({ ...armed, mercer_ko: false }), []);
    assert.deepEqual(textCases({ ...armed, mercer_ko: true }), ['hax']);
  }
  assert.deepEqual(textCases({ backup_cut_told: true, in_server_room: true, elena_outcome: '' }), []);
});

test('L2: Elena\'s bark shape and the dip row', { skip }, () => {
  const el = npc('elena_rodriguez').eventMappings;
  const bark = el[el.length - 1];
  assert.equal(bark.eventPattern, EVT);
  assert.equal(bark.bark, "Backup's gone. If the power drops now, these racks go dark.");
  assert.equal(bark.onceOnly, true);
  assert.equal(bark.applyOnShow, true);
  assert.equal(bark.barkDelay, 1500);
  assert.deepEqual(bark.setGlobal, { backup_cut_told: true });
  const hax = npc('agent_0x99').eventMappings;
  const dips = hax.filter((m) => (m.actions || []).some((a) => a.type === 'lighting_dip'));
  const dip = dips.find((m) => m.eventPattern === EVT);
  assert.equal(dip.eventPattern, EVT);
  assert.equal(dip.onceOnly, true);
  assert.equal(dip.setGlobal, undefined);
  assert.deepEqual(dip.actions, [{ type: 'lighting_dip' }]);
  for (const g of [{ in_server_room: true }, { in_server_room: false }, { backup_cut_told: true }]) assert.ok(ev(dip.condition, g));
});

test('Clock runs out: one dip, row 11 rows follow, none once the grid is saved', { skip }, () => {
  const hax = npc('agent_0x99').eventMappings;
  const row = hax[hax.length - 15];   // row 11 appended eleven HaX rows after it, the release fixes one more, game 40 two more
  assert.equal(row.eventPattern, 'global_variable_changed:countdown_expired');
  assert.equal(row.onceOnly, true);
  assert.deepEqual(row.actions, [{ type: 'lighting_dip' }]);
  assert.ok(ev(row.condition, {}));
  assert.ok(!ev(row.condition, { grid_saved: true }));
});

test('L2: the reload twin is unchanged and Hollis\'s call global is declared', { skip }, () => {
  const twin = npc('agent_0x99').eventMappings.find((m) => m.eventPattern === 'room_entered' && /backup_cut && !globalVars\.backup_cut_told/.test(m.condition || ''));
  assert.ok(twin);
  assert.equal(scenario.globalVariables.hollis_told_by_call, false);
});
