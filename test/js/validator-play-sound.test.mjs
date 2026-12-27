// scripts/validate_scenario.rb check_action_keys for the play_sound action, and the sound keys it
// reads from systems/sound-manager.js. Inline fixtures only.
// Run with: node test/js/validator-play-sound.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
if (skip) console.error(`validator-play-sound: skipped, ${skip}`);

const ruby = (expr, input) => {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    input = JSON.parse(STDIN.read)
    puts JSON.generate(${expr})`;
  const r = rubySync(['-e', script], { input: JSON.stringify(input), encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};
const check = (actions) => ruby('check_action_keys(input)', {
  globalVariables: {},
  rooms: {
    plant: { npcs: [{ id: 'jun', npcType: 'person', eventMappings: [{ eventPattern: 'x', actions }] }] },
    hall: {}
  }
});
const errors = (l) => l.filter((s) => /ERROR/.test(s));
const warns = (l) => l.filter((s) => /WARNING/.test(s));
const soundNamesFromSrc = (src) => {
  const block = src.match(/const soundNames = \[([\s\S]*?)\];/);
  assert.ok(block, 'sound-manager.js has a soundNames array');
  return [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
};

test('the validator reads the same sound keys SoundManager can play', { skip }, () => {
  const src = readFileSync(join(root, 'public/break_escape/js/systems/sound-manager.js'), 'utf8');
  const keys = soundNamesFromSrc(src);
  const fromRuby = ruby('preloaded_sound_keys', {});
  assert.deepEqual([...fromRuby].sort(), [...new Set(keys)].sort());
  assert.ok(fromRuby.includes('klaxon'));
});

test('klaxon is both loaded and in the manager sound list', () => {
  const src = readFileSync(join(root, 'public/break_escape/js/systems/sound-manager.js'), 'utf8');
  assert.match(src, /load\.audio\('klaxon', 'sounds\/klaxon\.mp3'\)/);
  assert.ok(soundNamesFromSrc(src).includes('klaxon'));
});

test('shredder_run (m09) is loaded, in the manager sound list and on disk', () => {
  const src = readFileSync(join(root, 'public/break_escape/js/systems/sound-manager.js'), 'utf8');
  assert.match(src, /load\.audio\('shredder_run', 'sounds\/shredder_run\.mp3'\)/);
  assert.ok(soundNamesFromSrc(src).includes('shredder_run'));
  assert.ok(existsSync(join(root, 'public/break_escape/assets/sounds/shredder_run.mp3')), 'the clip is committed');
});

test('the validator knows shredder_run and passes it as a play_sound key', { skip }, () => {
  assert.ok(ruby('preloaded_sound_keys', {}).includes('shredder_run'));
  const out = check([{ type: 'play_sound', sound: 'shredder_run', volume: 0.25, inRooms: ['plant'] }]);
  assert.deepEqual(errors(out), []);
  assert.deepEqual(warns(out), []);
});

test('a well-formed play_sound passes', { skip }, () => {
  assert.deepEqual(check([
    { type: 'play_sound', sound: 'klaxon' },
    { type: 'play_sound', sound: 'klaxon', volume: 0.5, times: 2, gapMs: 300, inRooms: ['plant', 'hall'] }
  ]), []);
});

test('a missing sound is an error; an unknown key is an error', { skip }, () => {
  const out = check([{ type: 'play_sound' }, { type: 'play_sound', sound: 'airhorn' }]);
  assert.match(out.join('\n'), /actions\[0\]' \(play_sound\) is missing required key 'sound'/);
  assert.match(out.join('\n'), /actions\[1\]' \(play_sound\) names sound 'airhorn', which SoundManager cannot play/);
  assert.equal(errors(out).length, 2);
});

test('every loaded key is in the manager sound list, so play_sound can play it', () => {
  const src = readFileSync(join(root, 'public/break_escape/js/systems/sound-manager.js'), 'utf8');
  const loaded = [...src.matchAll(/load\.audio\(\s*'([^']+)'/g)].map((m) => m[1]);
  const playable = new Set(soundNamesFromSrc(src));
  assert.deepEqual(loaded.filter((k) => !playable.has(k)), []);
});

test('desk_phone_ring is on disk and passes as a play_sound key', { skip }, () => {
  assert.ok(existsSync(join(root, 'public/break_escape/assets/sounds/desk_phone_ring.mp3')), 'the clip is committed');
  const out = check([{ type: 'play_sound', sound: 'desk_phone_ring', times: 3, gapMs: 700, volume: 0.8 }]);
  assert.deepEqual(errors(out), []);
  assert.deepEqual(warns(out), []);
});

test('out-of-range volume, times and gapMs warn; a non-number is an error', { skip }, () => {
  const out = check([{ type: 'play_sound', sound: 'klaxon', volume: 2, times: 9, gapMs: 9000 }, { type: 'play_sound', sound: 'klaxon', times: 'two' }]);
  assert.equal(warns(out).length, 3, out.join('\n'));
  assert.match(out.join('\n'), /'volume' is 2, outside 0 to 1/);
  assert.match(out.join('\n'), /'times' is 9, outside 1 to 5/);
  assert.match(out.join('\n'), /'gapMs' is 9000, outside 0 to 5000/);
  assert.equal(errors(out).length, 1);
  assert.match(errors(out)[0], /'times' must be a number/);
});

test('inRooms must name declared rooms; an unknown key is an error', { skip }, () => {
  const out = check([{ type: 'play_sound', sound: 'klaxon', inRooms: ['plant', 'nowhere'] }, { type: 'play_sound', sound: 'klaxon', room: 'plant' }]);
  assert.match(out.join('\n'), /'inRooms' names room 'nowhere'/);
  assert.match(out.join('\n'), /has unknown key\(s\): room/);
  assert.equal(errors(out).length, 2);
});
