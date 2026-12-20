// resumeSpawn gains an optional `room` and a list form (lodge engine packet E-SP): a reload may start in
// another room than startRoom once a global holds. Run with: bin/test-js test/js/resume-spawn-room.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js/core');
const { resumeSpawnFor } = await import(join(js, 'resume-spawn.js'));

const saved = { savedGlobalVariables: { seen: 1 } };
const rooms = { quay: {}, foyer: {}, vestry: {} };
const sc = (resumeSpawn, extra = {}) => ({ startRoom: 'quay', rooms, resumeSpawn, ...saved, ...extra });

test('a room-less entry is as before: { x, y } only', () => {
  assert.deepEqual(resumeSpawnFor(sc({ x: 6, y: 3 }), {}), { x: 6, y: 3 });
});
test('an entry with a room returns it, once whenGlobal holds', () => {
  const spec = { room: 'foyer', x: 2, y: 6, whenGlobal: 'lodge_inside' };
  assert.equal(resumeSpawnFor(sc(spec), {}), null, 'before the global: startRoom');
  assert.deepEqual(resumeSpawnFor(sc(spec), { lodge_inside: true }), { room: 'foyer', x: 2, y: 6 });
  assert.deepEqual(resumeSpawnFor(sc(spec, { savedGlobalVariables: { lodge_inside: true } }), {}), { room: 'foyer', x: 2, y: 6 });
});
test('a fresh game (no saved globals) never takes it', () => {
  assert.equal(resumeSpawnFor({ startRoom: 'quay', rooms, resumeSpawn: { room: 'foyer', x: 2, y: 6 } }, {}), null);
});
test('a room the scenario does not have, or a non-string room, is skipped, never a blank boot', () => {
  assert.equal(resumeSpawnFor(sc({ room: 'nowhere', x: 2, y: 6 }), {}), null);
  assert.equal(resumeSpawnFor(sc({ room: 7, x: 2, y: 6 }), {}), null);
  assert.equal(resumeSpawnFor(sc({ room: '', x: 2, y: 6 }), {}), null);
});
test('a list: the last entry whose whenGlobal holds wins; none holding is the usual spawn', () => {
  const list = [{ room: 'foyer', x: 2, y: 6, whenGlobal: 'inside' }, { room: 'vestry', x: 8, y: 2.5, whenGlobal: 'below' }];
  assert.equal(resumeSpawnFor(sc(list), {}), null);
  assert.deepEqual(resumeSpawnFor(sc(list), { inside: true }), { room: 'foyer', x: 2, y: 6 });
  assert.deepEqual(resumeSpawnFor(sc(list), { inside: true, below: true }), { room: 'vestry', x: 8, y: 2.5 });
  assert.deepEqual(resumeSpawnFor(sc(list), { below: true }), { room: 'vestry', x: 8, y: 2.5 });
  assert.equal(resumeSpawnFor(sc([]), { inside: true }), null);
});
test('a list may mix a room entry and a startRoom entry', () => {
  const list = [{ x: 1, y: 3 }, { room: 'foyer', x: 2, y: 6, whenGlobal: 'inside' }];
  assert.deepEqual(resumeSpawnFor(sc(list), {}), { x: 1, y: 3 });
  assert.deepEqual(resumeSpawnFor(sc(list), { inside: true }), { room: 'foyer', x: 2, y: 6 });
});

test('game.js boots the resume room, falls back when refused, and still registers the start room NPCs', () => {
  const g = readFileSync(join(js, 'game.js'), 'utf8');
  assert.match(g, /let resumeAt = checkpoint \? null : resumeSpawnFor\(/);
  // the chooser boots the resume room (after the checkpoint) and falls back to startRoom
  assert.match(g, /chooseBootRoom\(\{\s*checkpoint, resumeAt, startRoom: gameScenario\.startRoom/);
  assert.match(g, /resumeAt = boot\.resumeAt;/);
  assert.match(g, /gameScenario\.startRoom && gameScenario\.startRoom !== startRoomId && window\.npcLazyLoader/);
});

const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
function issues(scenario) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    puts JSON.generate(check_resume_spawn(JSON.parse(STDIN.read), ${JSON.stringify(root)}))`;
  const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const vs = (c) => ({ startRoom: 'a', globalVariables: { inside: false },
  rooms: { a: { type: 'room_reception' }, b: { type: 'room_reception' } }, resumeSpawn: c });

test('validator: no key, and a room-less or good room entry, are clean', { skip }, () => {
  assert.deepEqual(issues({ rooms: {} }), []);
  assert.deepEqual(issues(vs({ x: 3, y: 4 })), []);
  assert.deepEqual(issues(vs({ room: 'b', x: 3, y: 4, whenGlobal: 'inside' })), []);
});
test('validator: unknown room, x,y outside the room, undeclared whenGlobal', { skip }, () => {
  assert.match(issues(vs({ room: 'zz', x: 3, y: 4 }))[0], /ERROR.*resumeSpawn\.room 'zz'/);
  assert.match(issues(vs({ room: 'b', x: 99, y: 4 }))[0], /ERROR.*outside room 'b'/);
  assert.match(issues(vs({ x: 3, y: 0 }))[0], /ERROR.*outside room 'a'/);
  assert.match(issues(vs({ x: 3, y: 4, whenGlobal: 'nope' }))[0], /ERROR.*whenGlobal 'nope'/);
});
test('validator: a list is checked entry by entry', { skip }, () => {
  const bad = issues(vs([{ room: 'b', x: 3, y: 4 }, { room: 'zz', x: 3, y: 4 }]));
  assert.equal(bad.length, 1);
  assert.match(bad[0], /resumeSpawn\[1\]\.room 'zz'/);
});
