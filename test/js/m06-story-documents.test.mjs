// m06 S1: documents and scenario text carry one clock (signed Tuesday late, pays out 72 hours after signing; every line says 72 hours, none says tomorrow night).
// Renders the scenario through the validator's ERB path (never rails runner).
// Run with: node --test test/js/m06-story-documents.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

let rendered = '';
let sc = null;
if (!skip) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    sc = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m06_follow_the_money/scenario.json.erb'))})
    puts JSON.generate(sc)`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(r.status, 0, r.stderr);
  rendered = r.stdout.trim().split('\n').pop();
  sc = JSON.parse(rendered);
}

const NEW = [
  'Signed: Tuesday, late, on this device',
  'Advances paid (last week): $3.2M',
  'Goes out on its own in 72 hours unless the wallet is moved first.',
  'goes out in 72 hours on a pre-signed release',
  'SUBJECT: Phase 3 Funding',
  'Tell him I know what he keeps in his safe, and what he set it to.',
  "Irina's research notes, with a scribble at the bottom",
  'frozen tonight or left to pay out under watch',
  'look at whose name is on the holds',
  'the spare executive badge',
  'The FCA line is dead now.',
];
const OLD = ['tomorrow night', 'Cold Storage Recovery Keys', 'The financial database account also drives the door controllers', 'Signed: 4 Aug', '4 August', 'Phase 2 Funding', 'watched for weeks', 'Carried since Albion',
  'set to the year the last bitcoin is mined', "Satoshi's spare badge", 'then released them', 'in the last three lines',
  'Whatever she thinks of you, she might want out.', 'He set the code to a year that matters to him. Tell him I know.',
  "Irina's research notes, with a note to herself at the bottom"];

test('the new documents text is present', { skip }, () => {
  for (const t of NEW) assert.ok(rendered.includes(t), 'missing: ' + t);
});

test('the old clock and answer-giving text is gone', { skip }, () => {
  for (const t of OLD) assert.ok(!rendered.includes(t), 'still present: ' + t);
});

const allObjects = () => Object.values(sc.rooms).flatMap((r) => r.objects || []);
const findMappings = (npcId) => {
  for (const room of Object.values(sc.rooms)) for (const n of room.npcs || []) if (n.id === npcId) return n.eventMappings;
  return null;
};

test('Cold Storage Procedure stays on the desk and reads in the game display', { skip }, () => {
  const o = allObjects().find((x) => x.id === 'wallet_recovery_keys');
  assert.equal(o.takeable, false);
  assert.equal(o.readDisplay, 'gameDisplay');
  assert.equal(o.addToNotes, false);
});

test('HaX minder mappings: old one stops once the fund is found, new one appended after the old ones', { skip }, () => {
  const maps = findMappings('agent_0x99_handler');
  const minder = maps.filter((m) => m.eventPattern === 'conversation_closed:satoshi_minder');
  const old = minder.find((m) => /He won't take the FCA now/.test(m.sendTimedMessage?.message || ''));
  assert.ok(old.condition.includes('globalVars.found_architects_fund !== true'));
  const fresh = minder.find((m) => /The FCA line is dead now\./.test(m.sendTimedMessage?.message || ''));
  assert.ok(fresh.condition.includes('globalVars.found_architects_fund === true'));
  assert.equal(fresh.onceOnly, true);
  // Later slices append after it (S3 sweep wiring); it must still come after the mapping it complements.
  assert.ok(maps.indexOf(fresh) > maps.indexOf(old), 'appended after the old mapping');
  // Later slices keep appending after it; it must stay after the mapping it complements.
  assert.ok(maps.indexOf(fresh) >= maps.length - 80, 'still in the appended tail');
});

test('executive wing door sign names the wing, not a lift', { skip }, () => {
  assert.equal(sc.rooms.executive_wing.door_sign, 'Executive Wing');
});
