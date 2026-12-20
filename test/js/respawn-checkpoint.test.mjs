// combat.respawnCheckpoint: a KO Respawn boots into another room (core/respawn-checkpoint.js),
// game.js wires it, the validator checks it. Run with: bin/test-js test/js/respawn-checkpoint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js/core');
const dir = mkdtempSync(join(tmpdir(), 'respawn-cp-'));
writeFileSync(join(dir, 'resume-spawn.mjs'), readFileSync(join(js, 'resume-spawn.js'), 'utf8'));
writeFileSync(join(dir, 'cp.mjs'), readFileSync(join(js, 'respawn-checkpoint.js'), 'utf8')
  .replace("'./resume-spawn.js'", "'./resume-spawn.mjs'"));
const { respawnCheckpointFor } = await import(pathToFileURL(join(dir, 'cp.mjs')).href);

const scen = (cp, extra = {}) => ({ startRoom: 'foyer', rooms: { foyer: {}, undercroft: {} },
  combat: { respawnCheckpoint: cp }, ...extra });
const cp = { room: 'undercroft', x: 5, y: 6, whenGlobal: 'finale' };

test('applies after a respawn once whenGlobal is set', () => {
  assert.deepEqual(respawnCheckpointFor(scen(cp), { finale: true }, true), { room: 'undercroft', x: 5, y: 6 });
});
test('whenGlobal read from the saved globals too', () => {
  assert.ok(respawnCheckpointFor(scen(cp, { savedGlobalVariables: { finale: 1 } }), {}, true));
});
test('before whenGlobal: the usual spawn', () => {
  assert.equal(respawnCheckpointFor(scen(cp), { finale: false }, true), null);
  assert.equal(respawnCheckpointFor(scen(cp), {}, true), null);
});
test('whenGlobal absent: always applies after a respawn', () => {
  assert.ok(respawnCheckpointFor(scen({ room: 'undercroft', x: 1, y: 3 }), {}, true));
});
test('not a respawn load: the usual spawn', () => {
  assert.equal(respawnCheckpointFor(scen(cp), { finale: true }, false), null);
});
test('no key, bad key or unknown room: the usual spawn', () => {
  assert.equal(respawnCheckpointFor({ startRoom: 'foyer', rooms: { foyer: {} } }, {}, true), null);
  assert.equal(respawnCheckpointFor(scen({ room: 'nowhere', x: 1, y: 3 }), {}, true), null);
  assert.equal(respawnCheckpointFor(scen({ room: 'undercroft', x: 'a', y: 3 }), {}, true), null);
  assert.equal(respawnCheckpointFor(null, {}, true), null);
});

test('game.js reads the mark before initPlayerHealth uses it up, and spawns in the checkpoint room', () => {
  const g = readFileSync(join(js, 'game.js'), 'utf8');
  assert.ok(g.indexOf('peekRespawnMark()') < g.indexOf('window.playerHealth = initPlayerHealth()'));
  assert.match(g, /respawnCheckpointFor\(gameScenario, window\.gameState\?\.globalVariables, afterRespawn\)/);
  // the chooser takes the checkpoint first (core/ko-respawn.js), and the player is placed by the checkpoint first
  assert.match(g, /chooseBootRoom\(\{\s*checkpoint, resumeAt, startRoom: gameScenario\.startRoom/);
  assert.match(g, /startRoomId = boot\.roomId;/);
  assert.match(g, /if \(checkpoint\) \{\s+playerX = startingRoom\.position\.x \+ checkpoint\.x \* TILE_SIZE;/);
  assert.match(g, /const startingRoom = rooms\[startRoomId\];/);
});

test('game.js falls back to startRoom when the checkpoint room is refused, and registers the start room NPCs', () => {
  const g = readFileSync(join(js, 'game.js'), 'utf8');
  // a refused checkpoint room falls to the next candidate and finally to startRoom (chooseBootRoom), never a blank game
  assert.match(g, /if \(boot\.mode !== 'checkpoint'\) checkpoint = null;/);
  assert.match(g, /resumeAt = boot\.resumeAt;/);
  assert.match(g, /startRoom: gameScenario\.startRoom, roomPositions/);
  assert.match(g, /if \(gameScenario\.startRoom && gameScenario\.startRoom !== startRoomId && window\.npcLazyLoader\)/);
  assert.match(g, /loadNPCsForRoom\(gameScenario\.startRoom, sd\)/);
});

test('a list: the last entry whose whenGlobal holds wins', () => {
  const list = [
    { room: 'foyer', x: 2, y: 6, whenGlobal: 'inside' },
    { room: 'undercroft', x: 5, y: 6, whenGlobal: 'finale' },
  ];
  const sc = (extra) => ({ startRoom: 'quay', rooms: { quay: {}, foyer: {}, undercroft: {} }, combat: { respawnCheckpoint: list }, ...extra });
  assert.equal(respawnCheckpointFor(sc(), {}, true), null, 'none holds: the usual spawn');
  assert.deepEqual(respawnCheckpointFor(sc(), { inside: true }, true), { room: 'foyer', x: 2, y: 6 });
  assert.deepEqual(respawnCheckpointFor(sc(), { inside: true, finale: true }, true), { room: 'undercroft', x: 5, y: 6 }, 'later wins');
  assert.deepEqual(respawnCheckpointFor(sc(), { inside: false, finale: true }, true), { room: 'undercroft', x: 5, y: 6 });
  assert.deepEqual(respawnCheckpointFor(sc({ savedGlobalVariables: { inside: 1 } }), {}, true), { room: 'foyer', x: 2, y: 6 }, 'saved globals count');
  assert.equal(respawnCheckpointFor(sc(), { inside: true }, false), null, 'not a respawn load');
});
test('a list: an entry without whenGlobal always holds, so a later one overrides it; a bad entry is skipped', () => {
  const sc = (list) => ({ startRoom: 'a', rooms: { a: {}, b: {}, c: {} }, combat: { respawnCheckpoint: list } });
  const list = [{ room: 'b', x: 1, y: 3 }, { room: 'c', x: 2, y: 3, whenGlobal: 'g' }, { room: 'gone', x: 1, y: 3 }, { room: 'a', x: 'q', y: 3 }];
  assert.deepEqual(respawnCheckpointFor(sc(list), {}, true), { room: 'b', x: 1, y: 3 });
  assert.deepEqual(respawnCheckpointFor(sc(list), { g: true }, true), { room: 'c', x: 2, y: 3 });
  assert.equal(respawnCheckpointFor(sc([]), {}, true), null);
  assert.equal(respawnCheckpointFor(sc(['x', 4, null]), {}, true), null);
});

const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
function issues(scenario) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    puts JSON.generate(check_respawn_checkpoint(JSON.parse(STDIN.read), ${JSON.stringify(root)}))`;
  const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const vs = (c) => ({ startRoom: 'a', globalVariables: { finale: false },
  rooms: { a: { type: 'room_reception' }, b: { type: 'room_reception' } }, combat: { respawnCheckpoint: c } });

test('validator: no key, no issues', { skip }, () => assert.deepEqual(issues({ rooms: {} }), []));
test('validator: a good key is clean', { skip }, () => assert.deepEqual(issues(vs({ room: 'b', x: 3, y: 4, whenGlobal: 'finale' })), []));
test('validator: unknown room', { skip }, () => assert.match(issues(vs({ room: 'zz', x: 3, y: 4 }))[0], /ERROR.*room 'zz'/));
test('validator: x,y outside the room', { skip }, () => {
  assert.match(issues(vs({ room: 'b', x: 99, y: 4 }))[0], /ERROR.*outside room 'b'/);
  assert.match(issues(vs({ room: 'b', x: 3, y: 0 }))[0], /ERROR.*outside room 'b'/);
});
test('validator: undeclared whenGlobal', { skip }, () => assert.match(issues(vs({ room: 'b', x: 3, y: 4, whenGlobal: 'nope' }))[0], /ERROR.*whenGlobal 'nope'/));
test('validator: a list is checked entry by entry', { skip }, () => {
  assert.deepEqual(issues(vs([{ room: 'a', x: 3, y: 4, whenGlobal: 'finale' }, { room: 'b', x: 3, y: 4 }])), []);
  const bad = issues(vs([{ room: 'a', x: 3, y: 4 }, { room: 'zz', x: 3, y: 4 }, { room: 'b', x: 3, y: 4, whenGlobal: 'nope' }]));
  assert.equal(bad.length, 2);
  assert.match(bad[0], /respawnCheckpoint\[1\]\.room 'zz'/);
  assert.match(bad[1], /respawnCheckpoint\[2\]\.whenGlobal 'nope'/);
});
