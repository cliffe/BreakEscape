// scripts/check_door_overlaps.mjs on two tiny maps (test/fixtures/door_overlap). Run: node test/js/door-overlaps.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = join(ROOT, 'test/fixtures/door_overlap');
const run = (...args) => JSON.parse(execFileSync(process.execPath,
    [join(ROOT, 'scripts/check_door_overlaps.mjs'), '--json', '--type-map', join(FIX, 'types.json'), ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
const found = (door, level) => door.findings.filter(f => f.level === level).map(f => f.piece);

// A scenario: room a (clash map) with a north and an east neighbour, both the clean map.
const mission = run(join(FIX, 'scenario.json'));
assert.deepEqual(mission.skipped, []);
const room = Object.fromEntries(mission.rooms.map(r => [r.room, r]));
const door = (id, side) => room[id].doors.find(d => d.side === side);
assert.deepEqual(found(door('a', 'north'), 'COVERS'), ['bookcase']);
assert.deepEqual(found(door('a', 'north'), 'NEAR'), ['planter']);
assert.deepEqual(found(door('a', 'east'), 'COVERS'), ['collision']);   // the side door
assert.deepEqual(door('a', 'north').findings[0].shift, { dir: 'right', px: 24, fits: true });
for (const id of ['b', 'c']) assert.deepEqual(room[id].doors.flatMap(d => d.findings), [], `${id} is clean`);

// Maps only: every door place, and the ignore list.
const [clash, clean] = run('--room', 'clash', '--room', 'clean').rooms;
assert.deepEqual(clean.doors.flatMap(d => found(d, 'COVERS')), []);
assert.ok(clash.doors.some(d => d.side === 'north' && found(d, 'COVERS').includes('bookcase')));
assert.ok(clash.doors.flatMap(d => d.ignored).some(f => f.piece === 'exit_sign1' && f.ignoredFor));
assert.ok(!clash.doors.flatMap(d => d.findings).some(f => f.piece === 'exit_sign1'));

console.log('door-overlaps: ok');
