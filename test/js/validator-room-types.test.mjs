// Step 4 (plan item 6): the room `type` enum is replaced by a check against the engine's own room
// map registry. scripts/validate_scenario.rb check_room_types reads the tilemapTiledJSON keys from
// public/break_escape/js/core/game.js (load_valid_room_types) and errors on any room whose type no
// map registers, the same way the sprite check reads the object asset files. A hand-kept enum can
// no longer drift, and room_test_desk_seating (a registered map) stays valid.
// Run with: node --test test/js/validator-room-types.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function roomTypeIssues(scenario, repoRoot = root) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_room_types(JSON.parse(STDIN.read), ${JSON.stringify(repoRoot)}))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' },
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const withRooms = (rooms) => ({ scenario_brief: 'x', startRoom: Object.keys(rooms)[0], rooms });

test('a registered room type is accepted', { skip }, () => {
    assert.deepEqual(roomTypeIssues(withRooms({ a: { type: 'room_office', connections: {} } })), []);
});

test('room_test_desk_seating stays valid (plan item 6)', { skip }, () => {
    assert.deepEqual(roomTypeIssues(withRooms({ a: { type: 'room_test_desk_seating', connections: {} } })), []);
});

test('an unregistered room type is an error naming the room and the type', { skip }, () => {
    const out = roomTypeIssues(withRooms({ lobby: { type: 'room_ghost_never', connections: {} } }));
    assert.equal(out.length, 1);
    assert.match(out[0], /^❌ ERROR/);
    assert.match(out[0], /room 'lobby'/);
    assert.match(out[0], /type 'room_ghost_never'/);
});

test('the three stale enum-only types (no map) are now rejected', { skip }, () => {
    for (const t of ['room_office3_meeting', 'room_office4_meeting', 'room_office5_it']) {
        const out = roomTypeIssues(withRooms({ a: { type: t, connections: {} } }));
        assert.equal(out.length, 1, `${t} should be rejected (no tilemapTiledJSON registration)`);
    }
});

test('a missing or unparseable game.js fails loudly, never as a silent pass (R2 minor 1)', { skip }, () => {
    const scenario = withRooms({ a: { type: 'room_office', connections: {} } });
    const missing = mkdtempSync(join(tmpdir(), 'roomtypes-missing-'));
    const empty = mkdtempSync(join(tmpdir(), 'roomtypes-empty-'));
    mkdirSync(join(empty, 'public/break_escape/js/core'), { recursive: true });
    writeFileSync(join(empty, 'public/break_escape/js/core/game.js'), '// no room maps here\n');
    for (const r of [missing, empty]) {
        const out = roomTypeIssues(scenario, r);
        assert.equal(out.length, 1);
        assert.match(out[0], /^⚠️ WARNING: room type check skipped/);
    }
});

test('the room type error carries no em or en dash (R2 minor 2)', { skip }, () => {
    const out = roomTypeIssues(withRooms({ lobby: { type: 'room_ghost_never', connections: {} } }));
    assert.doesNotMatch(out[0], /[\u2013\u2014]/);
});

test('art-sets.js: a registered held map is accepted; a type named only in a comment is still an error', { skip }, () => {
    const fake = mkdtempSync(join(tmpdir(), 'roomtypes-artsets-'));
    mkdirSync(join(fake, 'public/break_escape/js/core'), { recursive: true });
    mkdirSync(join(fake, 'public/break_escape/js/systems'), { recursive: true });
    writeFileSync(join(fake, 'public/break_escape/js/core/game.js'), "this.load.tilemapTiledJSON('room_base', 'rooms/base.json');\n");
    writeFileSync(join(fake, 'public/break_escape/js/systems/art-sets.js'), `/**
 *   files: [ tilemapTiledJSON('room_in_block', 'rooms/x.json') ]
 */
// tilemapTiledJSON('room_in_line', 'rooms/x.json'),
export const ART_SETS = { a: { files: [
    tilemapTiledJSON('room_held', 'rooms/held.json'), // was tilemapTiledJSON('room_trailing', 'rooms/x.json')
] } };
`);
    assert.deepEqual(roomTypeIssues(withRooms({ a: { type: 'room_held' }, b: { type: 'room_base' } }), fake), []);
    for (const t of ['room_in_block', 'room_in_line', 'room_trailing']) {
        const out = roomTypeIssues(withRooms({ a: { type: t } }), fake);
        assert.equal(out.length, 1, `${t} is only in a comment`);
        assert.match(out[0], /core\/game\.js or systems\/art-sets\.js/);
    }
});

test('the placeholders in the real art-sets.js doc comment are not room types', { skip }, () => {
    for (const t of ['room_x_art', '<type>']) {
        assert.equal(roomTypeIssues(withRooms({ a: { type: t, connections: {} } })).length, 1, t);
    }
});
