// Which playlist the lodge plays at each point of the evening, and that no step restarts a list.
// Runs the scenario's own conditions the way scenario-music-events.js does (every match, in order).
// Run: node test/js/eh-lodge-music-places.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../scenarios/eh_lodge/scenario.json.erb', import.meta.url), 'utf8');
const EVENTS = src.split('\n')
  .filter(l => /^\s*\{"trigger": .*"playlist": "(eh|silence)/.test(l))
  .map(l => JSON.parse(l.trim().replace(/,$/, '')));

function evening(globals = {}, playlist = null) {
  const g = { ...globals };
  const s = { playlist, switches: [], room: null };
  const window = { MusicController: { getState: () => ({ playlist: s.playlist }) }, get currentPlayerRoom() { return s.room; } };
  const fire = (trigger, data = {}) => {
    for (const e of EVENTS.filter(x => x.trigger === trigger)) {
      const keys = Object.keys(data);
      const ok = !e.condition || new Function(...keys, 'globalVars', 'window', `return (${e.condition});`)(...keys.map(k => data[k]), g, window);
      if (ok) { s.playlist = e.playlist; s.switches.push(e.playlist); }
    }
  };
  return {
    s, fire,
    load: () => fire('game_loaded'),
    set: (k, value) => { g[k] = value; fire(`global_variable_changed:${k}`, { value }); },
    enter: room => { s.room = room; fire(`room_entered:${room}`, { roomId: room }); }
  };
}

test('a whole evening: sea, unease, dread, the rite, dread, unease, one switch each', () => {
  const e = evening();
  e.load();
  e.enter('lodge_porch');
  e.enter('lodge_foyer'); e.set('lodge_inside', true);
  for (const r of ['lodge_bar', 'lodge_terrace', 'lodge_bar', 'lodge_foyer']) e.enter(r);
  e.fire('npc_hostile_state_changed', { isHostile: true });
  e.fire('all_hostiles_ko');
  assert.deepEqual(e.s.switches, ['eh_sea', 'eh']);
  e.set('pq_all_revealed', true);
  e.fire('all_hostiles_ko');
  e.set('lodge_gone_below', true);
  e.set('pq_seal', true);
  e.fire('doom_threshold:rite');
  e.enter('lodge_vestry');
  assert.deepEqual(e.s.switches, ['eh_sea', 'eh', 'eh_threat', 'eh_rite']);
  e.enter('lodge_undercroft');
  e.fire('npc_hostile_state_changed', { isHostile: true });
  e.enter('lodge_vestry'); e.enter('lodge_undercroft');
  e.set('lodge_dreamer_down', true);
  e.enter('lodge_culvert'); e.enter('lodge_undercroft');
  assert.deepEqual(e.s.switches, ['eh_sea', 'eh', 'eh_threat', 'eh_rite', 'eh_threat', 'eh']);
});

test('a lost evening: the chant on the way down, then silence once the scene speaks', () => {
  const e = evening({ lodge_inside: true, lodge_fed: true }, 'eh');
  e.set('lodge_gone_below', true);
  e.enter('lodge_vestry'); e.enter('lodge_undercroft');
  e.fire('npc_hostile_state_changed', { isHostile: true });
  assert.deepEqual(e.s.switches, ['eh_rite']);
  e.set('lodge_fed_speaks', true);
  assert.deepEqual(e.s.switches, ['eh_rite', 'silence']);
});

test('the last opponent falling only ends the threat music', () => {
  for (const [list, want] of [['eh_sea', []], ['eh', []], ['eh_rite', []], ['eh_threat', ['eh']]]) {
    const e = evening({ lodge_inside: true }, list);
    e.fire('all_hostiles_ko');
    assert.deepEqual(e.s.switches, want, list);
  }
});

test('a reload starts one list, the right one, in every state', () => {
  const RITE = ['doom_threshold_rite', 'pq_all_revealed', 'pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale'];
  const starts = g => { const e = evening(g); e.load(); return e.s.switches; };
  assert.deepEqual(starts({}), ['eh_sea']);
  assert.deepEqual(starts({ lodge_inside: true }), ['eh']);
  assert.deepEqual(starts({ lodge_inside: true, lodge_gone_below: true, lodge_fed: true }), ['eh_rite']);
  assert.deepEqual(starts({ lodge_inside: true, lodge_gone_below: true, lodge_fed: true, lodge_fed_speaks: true, deduction_closed: true }), ['silence']);
  for (const r of RITE) {
    const g = { lodge_inside: true, [r]: true };
    assert.deepEqual(starts(g), ['eh_threat'], r);
    assert.deepEqual(starts({ ...g, deduction_closed: true }), ['eh'], r);
    assert.deepEqual(starts({ ...g, lodge_gone_below: true }), ['eh_rite'], r);
    assert.deepEqual(starts({ ...g, lodge_gone_below: true, deduction_closed: true }), ['eh_rite'], r);
    assert.deepEqual(starts({ ...g, lodge_gone_below: true, lodge_dreamer_down: true }), ['eh'], r);
  }
});
