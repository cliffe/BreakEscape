// scripts/validate_scenario.rb check_sloped_doors: a door that cannot draw sloped gets a warning naming
// the failed rule (it draws flat at run time). Built against a throwaway repo root with tiny maps.
// Run with: node test/js/sloped-door-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';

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
function check(repo, scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      sc = JSON.parse(STDIN.read)
      puts JSON.generate(check_sloped_doors(sc, ${JSON.stringify(repo)}))`;
    const r = spawnSync('ruby', ['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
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

test('a flipped tile in the owner map warns (rule 6); a missing door-cell tile warns (rule 5)', { skip }, () => {
    const flipped = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10, j => { j.layers[0].data[0] = 5 + 2147483648; }) }), pair());
    assert.equal(flipped.length, 1);
    assert.match(flipped[0], /flipped tile/);
    // the door cell of the owner (b): column 0, row 2
    const bare = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10, j => { j.layers[0].data[2 * 10] = 0; }) }), pair());
    assert.equal(bare.length, 1);
    assert.match(bare[0], /no visible tile at the door cell/);
});

test('a scenario with the sloped pair named per door (doors[] entry) is checked too', { skip }, () => {
    const sc = pair(); delete sc.doorStyle;
    sc.rooms.b.doors = [{ connectedRoom: 'a', direction: 'west', doorStyle: 'sd2' }];
    const out = check(fakeRepo({ w11: mapJson(11), w10: mapJson(10, j => { j.layers[0].data[2 * 10] = 0; }) }), sc);
    assert.equal(out.length, 1);
});
