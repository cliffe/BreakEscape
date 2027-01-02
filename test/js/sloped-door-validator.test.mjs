// scripts/validate_scenario.rb check_sloped_doors: a door that cannot draw sloped gets a warning naming
// the failed rule (it draws flat at run time). Built against a throwaway repo root with tiny maps.
// Run with: node test/js/sloped-door-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function mapJson(w, mut) {
    const n = w * 10;
    const j = {
        width: w, height: 10, tilewidth: 32, tileheight: 32, infinite: false,
        tilesets: [{ firstgid: 1, name: 'shell', columns: 4, tilewidth: 32, tileheight: 32 }],
        layers: [
            { type: 'tilelayer', name: 'room', width: w, height: 10, data: new Array(n).fill(5) },
            { type: 'tilelayer', name: 'walls', width: w, height: 10, data: new Array(n).fill(1) },
            { type: 'tilelayer', name: 'doors', width: w, height: 10, data: new Array(n).fill(0) }
        ]
    };
    if (mut) mut(j);
    return j;
}
function fakeRepo(maps) {
    const dir = mkdtempSync(join(tmpdir(), 'sloped-validator-'));
    mkdirSync(join(dir, 'public/break_escape/js/core'), { recursive: true });
    mkdirSync(join(dir, 'public/break_escape/assets/rooms'), { recursive: true });
    let game = '';
    for (const [type, json] of Object.entries(maps)) {
        game += `this.load.tilemapTiledJSON('${type}', 'rooms/${type}.json');\n`;
        writeFileSync(join(dir, `public/break_escape/assets/rooms/${type}.json`), JSON.stringify(json));
    }
    writeFileSync(join(dir, 'public/break_escape/js/core/game.js'), game);
    return dir;
}
function check(repo, scenario, prelude = '') {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      ${prelude}
      sc = JSON.parse(STDIN.read)
      puts JSON.generate(check_sloped_doors(sc, ${JSON.stringify(repo)}))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const pair = (extra = {}) => ({
    startRoom: 'a', doorStyle: 'sd2',
    rooms: { a: { type: 'w11', connections: { east: 'b' } }, b: { type: 'w10', connections: { west: 'a' } } }, ...extra
});

test('a good 11|10 pair draws sloped: no warnings', { skip }, () => {
    assert.deepEqual(check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), pair()), []);
});

test('no sd2 style anywhere: no warnings, whatever the maps', { skip }, () => {
    const sc = pair(); delete sc.doorStyle;
    assert.deepEqual(check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc), []);
});

test('a 10|11 pair is not on a shared column', { skip }, () => {
    const sc = pair({ rooms: { a: { type: 'w10', connections: { east: 'b' } }, b: { type: 'w11', connections: { west: 'a' } } } });
    const out = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc);
    assert.equal(out.length, 1);
    assert.match(out[0], /uses sd2 but it is not on a shared wall column/);
});

test('a wall with two doors placed at different heights warns (rule 2)', { skip }, () => {
    const sc = pair({ rooms: { a: { type: 'w11', connections: { east: ['b', 'c'] } }, b: { type: 'w10', connections: { west: 'a' } }, c: { type: 'w10', connections: { west: 'a' } } } });
    const out = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc);
    assert.ok(out.length >= 1 && out.every(s => /different heights/.test(s)), out.join('\n'));
});

// The engine decides rules 5 and 6 from the painter room (a, the west room: its map, its last column, the row of
// the door in its own frame), the same as doors.js slopedDecisionFor. The owner's (b) map does not enter.
test('a flipped tile in the painter map warns (rule 6); a missing door-cell tile warns (rule 5)', { skip }, () => {
    const flipped = check(fakeRepo({ w11: mapJson(11, j => { j.layers[0].data[0] = 5 + 2147483648; }), w10: mapJson(10) }), pair());
    assert.equal(flipped.length, 1);
    assert.match(flipped[0], /flipped tile/);
    // the door cell of the painter (a): its last column (10), row 2
    const bare = check(fakeRepo({ w11: mapJson(11, j => { j.layers[0].data[2 * 11 + 10] = 0; }), w10: mapJson(10) }), pair());
    assert.equal(bare.length, 1);
    assert.match(bare[0], /the painter room has no visible tile at the door cell/);
});

test('the owner map alone does not matter: a flipped tile or a bare door cell there stays clean, as in the engine', { skip }, () => {
    const flipped = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10, j => { j.layers[0].data[0] = 5 + 2147483648; }) }), pair());
    assert.deepEqual(flipped, []);
    const bare = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10, j => { j.layers[0].data[2 * 10] = 0; }) }), pair());
    assert.deepEqual(bare, []);
});

test('a scenario with the sloped pair named per door (doors[] entry) is checked too', { skip }, () => {
    const sc = pair(); delete sc.doorStyle;
    sc.rooms.b.doors = [{ connectedRoom: 'a', direction: 'west', doorStyle: 'sd2' }];
    const out = check(fakeRepo({ w11: mapJson(11, j => { j.layers[0].data[2 * 11 + 10] = 0; }), w10: mapJson(10) }), sc);
    assert.equal(out.length, 1);
});

// ---- review round 1 fixes ----
test('a locked room, or a locked or gated door entry, no longer warns: the animated leaf draws it (S6b)', { skip }, () => {
    const repo = fakeRepo({ w11: mapJson(11), w10: mapJson(10) });
    const variants = {
        'locked connected room': (sc) => { sc.rooms.b.locked = true; },
        'locked loading room': (sc) => { sc.rooms.a.locked = true; },
        'locked door entry': (sc) => { sc.rooms.a.doors = [{ connectedRoom: 'b', direction: 'east', locked: true }]; },
        'gate on the other side': (sc) => { sc.rooms.b.doors = [{ connectedRoom: 'a', direction: 'west', gate: { type: 'pin' } }]; }
    };
    for (const [name, mut] of Object.entries(variants)) {
        const sc = pair(); mut(sc);
        const out = check(repo, sc);
        assert.deepEqual(out, [], name);
    }
    assert.deepEqual(check(repo, pair()), [], 'an open pair stays clean');
});

test('a group layer, or a tileset of another tile size, in the painter map warns (rule 6)', { skip }, () => {
    const group = check(fakeRepo({ w11: mapJson(11, j => { j.layers.push({ type: 'group', name: 'g', layers: [] }); }), w10: mapJson(10) }), pair());
    assert.equal(group.length, 1); assert.match(group[0], /group layer/);
    const size = check(fakeRepo({ w11: mapJson(11, j => { j.tilesets[0].tilewidth = 16; j.tilesets[0].tileheight = 16; }), w10: mapJson(10) }), pair());
    assert.equal(size.length, 1); assert.match(size[0], /tileset .* is 16x16, the map is 32x32/);
});

test('a room with no position in the layout does not crash the check (and is not drawn)', { skip }, () => {
    const sc = pair();
    sc.rooms.z = { type: 'w11', connections: { east: 'y' } };
    sc.rooms.y = { type: 'w10', connections: { west: 'z' } };
    const out = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc);
    assert.deepEqual(out, []);
});

test('rule 4 counts the doors on both rooms of the column (b west doors too), as the engine does', { skip }, () => {
    const sc = pair();
    sc.rooms.c = { type: 'w11', connections: { east: 'b' } };
    // door heights as the layout would give them for a stacked column: a-b at 80, and b's west door to c 40 px lower
    const prelude = `def geom_side_door_ys(rooms, id, dir, positions, dims)
        return { 'b' => 80 } if id == 'a' && dir == 'east'
        return { 'a' => 80, 'c' => 120 } if id == 'b' && dir == 'west'
        {}
      end`;
    const out = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc, prelude);
    assert.ok(out.some(w => /door a–b .*another sloped door on the same wall is 40 px away/.test(w)), out.join('\n'));
    const far = prelude.replace("'c' => 120", "'c' => 240");
    assert.ok(!check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc, far).some(w => /another sloped door/.test(w)), 'far apart is fine');
});

// Rule 4 is 140 px (the JS SD2_NEIGHBOUR_MIN_PX = SD2_CUT_ROWS_ABOVE - 4): 139 warns, 140 does not
test('rule 4 is 140 px in the validator too: 139 apart warns, 140 does not', { skip }, () => {
    const sc = pair();
    sc.rooms.c = { type: 'w11', connections: { east: 'b' } };
    const withC = (dy) => `def geom_side_door_ys(rooms, id, dir, positions, dims)
        return { 'b' => 80 } if id == 'a' && dir == 'east'
        return { 'a' => 80, 'c' => ${80 + dy} } if id == 'b' && dir == 'west'
        {}
      end`;
    const repo = () => fakeRepo({ w11: mapJson(11), w10: mapJson(10) });
    const near = check(repo(), sc, withC(139));
    assert.ok(near.some(w => /another sloped door on the same wall is 139 px away \(140 needed\)/.test(w)), near.join('\n'));
    assert.ok(!check(repo(), sc, withC(140)).some(w => /another sloped door/.test(w)), '140 apart is fine');
    const js = readFileSync(join(root, 'public/break_escape/js/systems/door-styles.js'), 'utf8');
    assert.match(js, /SD2_NEIGHBOUR_MIN_PX = SD2_CUT_ROWS_ABOVE - 4/);
    assert.match(js, /SD2_CUT_ROWS_ABOVE = 144/);
});

// ---- Eldritch Hacker lodge styles (slice E1): the validator reads the sloped ids from the catalogue ----
test('sloped_door_style_ids is read from the catalogue: sd2, sd2_grey, the four lth_* finishes and the five eh_lodge *_sd2 styles, not eh_lodge or default', { skip }, () => {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(sloped_door_style_ids)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()).sort(), [
        'eh_lodge_iron_sd2', 'eh_lodge_light_sd2', 'eh_lodge_plank_sd2', 'eh_lodge_sd2', 'eh_lodge_stone_sd2', 'lth_office', 'lth_secure', 'lth_steel', 'lth_wood', 'sd2', 'sd2_grey',
    ]);
});

const lodge = (style, extra = {}) => pair({ doorStyle: style, ...extra });

test('eh_lodge_sd2 on an eligible door (both rooms unlocked, west room 11 wide) gives no warning', { skip }, () => {
    assert.deepEqual(check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), lodge('eh_lodge_sd2')), []);
});

test('eh_lodge_sd2 set on the owner room alone is checked like sd2', { skip }, () => {
    const sc = lodge('eh_lodge_sd2'); delete sc.doorStyle;
    sc.rooms.b.doorStyle = { style: 'eh_lodge_sd2', tint: '#445566' };
    assert.deepEqual(check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc), []);
    sc.rooms.b.locked = true;
    assert.deepEqual(check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc), []);
});

test('eh_lodge_sd2 on a locked door is clean (S6b)', { skip }, () => {
    const sc = lodge('eh_lodge_sd2'); sc.rooms.b.locked = true;
    const out = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc);
    assert.deepEqual(out, []);
});

test('eh_lodge (flat side) never warns, locked or not, shared column or not', { skip }, () => {
    const repo = fakeRepo({ w11: mapJson(11), w10: mapJson(10) });
    assert.deepEqual(check(repo, lodge('eh_lodge')), []);
    const locked = lodge('eh_lodge'); locked.rooms.b.locked = true;
    assert.deepEqual(check(repo, locked), []);
    const gated = lodge('eh_lodge'); gated.rooms.b.doors = [{ connectedRoom: 'a', direction: 'west', gate: { type: 'pin' } }];
    assert.deepEqual(check(repo, gated), []);
    const narrow = lodge('eh_lodge', { rooms: { a: { type: 'w10', connections: { east: 'b' } }, b: { type: 'w11', connections: { west: 'a' } } } });
    assert.deepEqual(check(repo, narrow), []);
    const unknown = lodge('no_such_style');
    assert.deepEqual(check(repo, unknown), []);
});

test('eh_lodge_sd2 with a 10-wide west neighbour gives the rule 1 warning', { skip }, () => {
    const sc = lodge('eh_lodge_sd2', { rooms: { a: { type: 'w10', connections: { east: 'b' } }, b: { type: 'w11', connections: { west: 'a' } } } });
    const out = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10) }), sc);
    assert.equal(out.length, 1, out.join('|'));
    assert.match(out[0], /uses eh_lodge_sd2 but it is not on a shared wall column/);
    assert.doesNotMatch(out[0], /uses sd2/);
});

test('plain sd2 is clean on a locked door and on an open one', { skip }, () => {
    const repo = fakeRepo({ w11: mapJson(11), w10: mapJson(10) });
    assert.deepEqual(check(repo, pair()), []);
    const sc = pair(); sc.rooms.b.locked = true;
    assert.deepEqual(check(repo, sc), []);
});

test('sideWallDoorway through: an authored item on the shared wall column is an error naming it and the column', { skip }, () => {
    const repo = fakeRepo({ w11: mapJson(11), w10: mapJson(10) });
    const withItems = (extra, a, b) => {
        const sc = pair(extra);
        sc.rooms.a.objects = a; sc.rooms.b.objects = b;
        return sc;
    };
    const items = (x, id) => [{ id, type: 'notes', position: { x, y: 4 } }];
    const out = check(repo, withItems({ sideWallDoorway: 'through' }, items(10, 'west_memo'), items(0, 'east_memo')));
    assert.equal(out.length, 2);
    assert.match(out[0], /ERROR: object "west_memo" in a .*tile column x 10 of a/);
    assert.match(out[1], /ERROR: object "east_memo" in b .*tile column x 0 of b/);
    // one tile in from the column either side, a random spot, or no "through": nothing
    assert.deepEqual(check(repo, withItems({ sideWallDoorway: 'through' }, items(9, 'w'), items(1, 'e'))), []);
    assert.deepEqual(check(repo, withItems({ sideWallDoorway: 'through' }, [{ id: 'r', type: 'notes' }], [])), []);
    assert.deepEqual(check(repo, withItems({}, items(10, 'w'), items(0, 'e'))), []);
    assert.deepEqual(check(repo, withItems({ sideWallDoorway: 'cut' }, items(10, 'w'), items(0, 'e'))), []);
});
