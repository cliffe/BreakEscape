// m07 S3: the Architect's world events. New eventMappings are appended last (the server keys by index),
// the ops floor lighting variants resolve most specific first, the park_cut timer starts on its own global.
// Run with: node --test test/js/m07-s3-architect-events.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lighting-'));
writeFileSync(join(dir, 'constants.mjs'), readFileSync(join(js, 'utils/constants.js'), 'utf8'));
writeFileSync(join(dir, 'conditional-text.mjs'), readFileSync(join(js, 'utils/conditional-text.js'), 'utf8')
  .replace("'./parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
writeFileSync(join(dir, 'lighting.mjs'), readFileSync(join(js, 'systems/lighting.js'), 'utf8')
  .replace("'../utils/constants.js'", "'./constants.mjs'")
  .replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
  .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'")
  .replace("'./room-hearing.js'", "'./room-hearing.mjs'")
  .replace("'./workstation-state.js'", "'./workstation-state.mjs'")
  .replace("'./npc-los.js'", "'./npc-los.mjs'"));
for (const [a, b] of [['npc-sprite-style', 'npc-sprite-style'], ['room-hearing', 'room-hearing'], ['workstation-state', 'workstation-state'], ['npc-los', 'npc-los']]) {
  writeFileSync(join(dir, `${a}.mjs`), readFileSync(join(js, `systems/${b}.js`), 'utf8'));
}
const { resolveRoomLighting } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);

const architect = () => npcsOf(scenario).find((n) => n.id === 'the_architect');
const patterns = () => architect().eventMappings.map((m) => m.eventPattern);

test('appended Architect mappings sit last, in order: T-20 contact, then T-10 park_cut_started', { skip }, () => {
  const p = patterns();
  const a = p.lastIndexOf('global_variable_changed:architect_t20_played');
  const b = p.lastIndexOf('global_variable_changed:architect_t10_played');
  // S4 appended the redirect-call ring on projection_revised, S5 the same ring on team_assigned; both come after T-10.
  assert.equal(p[p.length - 1], 'room_entered:generator_room', 'B-3 T-30 vault-exit twin sits last');
  assert.deepEqual(p.slice(-3, -1), ['global_variable_changed:projection_revised', 'global_variable_changed:team_assigned'], 'redirect call rings sit just before the vault-exit twin');
  assert.equal(b, p.length - 4, 'T-10 world event sits just before the redirect rings');
  assert.equal(a, p.length - 5, 'T-20 contact mapping sits just before T-10');
  assert.equal(architect().eventMappings[b].setGlobal.park_cut_started, true);
  assert.equal(architect().eventMappings[a].setGlobal.architect_contact, true);
});

test('park_cut timer starts on park_cut_started and sets backup_cut', { skip }, () => {
  const t = scenario.timers.find((x) => x.id === 'park_cut');
  assert.equal(t.startOnGlobal, 'park_cut_started');
  assert.equal(t.delayMs, 480000);
  assert.deepEqual(t.setGlobal, { backup_cut: true });
  assert.equal(t.cancelOnGlobal, 'grid_saved');
});

test('ops floor lighting: T-1 pulse resolves before countdown, countdown before cascade, contact alone last', { skip }, () => {
  const lt = scenario.rooms.operations_floor.lighting;
  const at = (g) => resolveRoomLighting(lt, g).index;
  assert.equal(at({ architect_contact: true, architect_t1_played: true }), 0);
  assert.equal(at({ architect_contact: true, countdown_expired: true, cascade_armed: true }), 1);
  assert.equal(at({ architect_contact: true, cascade_armed: true }), 2);
  assert.equal(at({ architect_contact: true }), 3);
  assert.equal(at({ countdown_expired: true }), 4, 'no contact: the original variants still apply');
  assert.equal(at({ architect_contact: true, grid_saved: true }) >= 4 || at({ architect_contact: true, grid_saved: true }) === -1, true, 'grid held: red ambient reverts');
});

test('server and generator rooms hold a red emergency variant from T-20 until the grid is held', { skip }, () => {
  for (const r of ['server_room', 'generator_room']) {
    const lt = scenario.rooms[r].lighting;
    const on = resolveRoomLighting(lt, { architect_t20_played: true });
    assert.equal(on.cfg.mode, 'on');
    assert.equal(on.cfg.flicker, true);
    assert.equal(resolveRoomLighting(lt, { architect_t20_played: true, grid_saved: true }).index, -1);
    assert.equal(resolveRoomLighting(lt, {}).cfg.mode, 'motion');
  }
});

test('Okafor and Pritchard bark on architect_contact, appended last', { skip }, () => {
  for (const id of ['adaeze_okafor', 'gwen_pritchard']) {
    const m = npcsOf(scenario).find((n) => n.id === id).eventMappings;
    const contact = m.find((x) => x.eventPattern === 'global_variable_changed:architect_contact' && x.bark);
    assert.ok(contact && contact.bark.length > 5);
    assert.ok(contact.condition.includes('in_operations_floor'));
    const last = m[m.length - 1];
    assert.equal(last.eventPattern, 'room_entered:operations_floor');
    assert.ok(last.bark && last.bark.length > 5);
  }
});

test('HO-07: the badge item carries the clone name', { skip }, () => {
  const s = JSON.stringify(scenario);
  assert.ok(s.includes('Server Zone Badge - R. Hollis'));
  assert.ok(!s.includes('Facility Access Badge -- Server Zone'));
});
