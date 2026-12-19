// scripts/validate_scenario.rb check_action_keys for the play_sound action, and the sound keys it
// reads from systems/sound-manager.js. Inline fixtures only.
// Run with: node --test test/js/validator-play-sound.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';
if (skip) console.error(`validator-play-sound: skipped, ${skip}`);

const ruby = (expr, input) => {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    input = JSON.parse(STDIN.read)
    puts JSON.generate(${expr})`;
  const r = spawnSync('ruby', ['-e', script], { input: JSON.stringify(input), encoding: 'utf8', env });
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

test('the validator reads the same sound keys sound-manager.js preloads', { skip }, () => {
  const src = readFileSync(join(root, 'public/break_escape/js/systems/sound-manager.js'), 'utf8');
  const keys = [...src.matchAll(/load\.audio\(\s*'([^']+)'/g)].map((m) => m[1]);
  const fromRuby = ruby('preloaded_sound_keys', {});
  assert.deepEqual(fromRuby, [...new Set(keys)]);
  assert.ok(fromRuby.includes('klaxon'));
});

test('klaxon is both preloaded and added to the manager sound list', () => {
  const src = readFileSync(join(root, 'public/break_escape/js/systems/sound-manager.js'), 'utf8');
  assert.match(src, /load\.audio\('klaxon', 'sounds\/klaxon\.mp3'\)/);
  assert.match(src, /'klaxon'\s*\n\s*\];/);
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
  assert.match(out.join('\n'), /actions\[1\]' \(play_sound\) names sound 'airhorn', which SoundManager does not preload/);
  assert.equal(errors(out).length, 2);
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
