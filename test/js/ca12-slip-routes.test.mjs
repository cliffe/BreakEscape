// ca12 slip scene: structure of the mappings, the aim and the card strings in the combined shell.
// Run with: node --test test/js/ca12-slip-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const load = (d) => JSON.parse(readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8').replace(/<%[\s\S]*?%>/g, ''));
const sc = load('ca12_visitor_tailgater');
const twin = load('ca12_visitor_tailgater_defend');
const npcs = Object.fromEntries(sc.rooms.training_room.npcs.map((n) => [n.id, n]));
const SUFFIX = / && globalVars\.kit_key_caught !== true$/;

test('Julian: the six original mappings keep their indices; the slip mappings come after, all ending in the caught suffix bar the two clean-run releases', () => {
  const ms = npcs.kit_julian_sallow.eventMappings;
  assert.equal(ms.length, 22);
  const slip = ms.slice(6);
  const bare = slip.filter((m) => !SUFFIX.test(m.condition || ''));
  assert.equal(bare.length, 2, 'only the clean-run release and its reload recovery lack the suffix');
  for (const m of bare) assert.match(m.condition, /kit_key_caught === true/);
  // The server keys eventMappings by index, so the Julian-clear-of-sofa walk (15 Dec) was appended after the recovery.
  assert.equal(ms[ms.length - 2].eventPattern, 'game_loaded', 'the clean-run reload recovery sits just before the sofa walk-away');
  assert.equal(ms[ms.length - 1].eventPattern, 'global_variable_changed:kit_ca12_slip_gone', 'the sofa walk-away is appended last');
});

test('Julian: only the two reload re-arms and nothing else in the slip block are not onceOnly', () => {
  const slip = npcs.kit_julian_sallow.eventMappings.slice(6);
  const notOnce = slip.filter((m) => m.onceOnly !== true);
  assert.deepEqual(notOnce.map((m) => m.eventPattern), ['game_loaded', 'game_loaded']);
  for (const m of notOnce) assert.ok(m.delayMs >= 1000);
});

test('Julian: the call bark writes called and has a game_loaded copy that reads it', () => {
  const ms = npcs.kit_julian_sallow.eventMappings;
  const live = ms.find((m) => m.targetKnot === 'ca12_visit' && m.eventPattern !== 'game_loaded');
  const copy = ms.find((m) => m.targetKnot === 'ca12_visit' && m.eventPattern === 'game_loaded');
  assert.deepEqual(live.setGlobal, { kit_ca12_called: true });
  assert.match(copy.condition, /kit_ca12_called !== true/);
  assert.equal(live.bark, copy.bark);
});

test('Salma: six slip mappings after her original thirteen, each naming a slip global and ending in the caught suffix', () => {
  const ms = npcs.ca12d_v1.eventMappings;
  assert.equal(ms.length, 19);
  for (const m of ms.slice(13)) {
    assert.match(JSON.stringify(m), /kit_ca12_slip_/);
    assert.match(m.condition, SUFFIX);
  }
  assert.equal(ms.slice(13).filter((m) => m.eventPattern !== 'game_loaded').every((m) => m.onceOnly === true), true);
});

test('the twin shell carries none of the slip scene, bar the trust walk-out guard', () => {
  const j = JSON.stringify(twin);
  assert.ok(!/kit_ca12_slip_gone|kit_ca12_slip_talked|see_the_spare_desk/.test(j));
  assert.match(j, /kit_ca12_slip_there !== true/);
});

test('Lorna gains no mapping', () => {
  assert.equal(npcs.lorna_easton.eventMappings.length, 80);
});

test('the optional aim sits after the reception aim, starts locked and has one optional task', () => {
  const aims = sc.objectives;
  const i = aims.findIndex((a) => a.aimId === 'see_the_spare_desk_aim');
  assert.ok(i > aims.findIndex((a) => a.aimId === 'reception_desk_aim'));
  const a = aims[i];
  assert.equal(a.status, 'locked');
  assert.equal(a.tasks.length, 1);
  assert.equal(a.tasks[0].taskId, 'see_spare_desk');
  assert.equal(a.tasks[0].optional, true);
});

test('the step-away list has the watch_studio entry with slip strings', () => {
  const sa = sc.social.awarenessEpisode.stepAways;
  assert.equal(sa.length, 1);
  assert.equal(sa[0].id, 'watch_studio');
  assert.equal(sa[0].slipGlobal, 'kit_key_caught');
  for (const k of ['stepAwaySlipHeading', 'stepAwaySlip', 'stepAwaySlipGo', 'stepAwaySaving']) assert.ok(sc.social.awarenessEpisode.strings[k], k);
});
