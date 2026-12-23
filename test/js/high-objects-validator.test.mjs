// scripts/validate_scenario.rb check_high_objects: `high` is a boolean, `highText` a non-empty string,
// highText without high is a warning, high on an NPC or a room/door is an error, and a room with a high
// object whose map has no chair to stand on is a warning. Built against a throwaway repo root with tiny maps.
// Run with: node test/js/high-objects-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function mapWith(images, layer = 'items') {
    return {
        width: 10, height: 10, tilewidth: 32, tileheight: 32,
        tilesets: [{ firstgid: 1, name: 'objs', tiles: images.map((img, i) => ({ id: i, image: `../objects/${img}.png` })) }],
        layers: [{ type: 'objectgroup', name: layer, objects: images.map((_, i) => ({ gid: 1 + i, x: 64, y: 96, width: 32, height: 64 })) }]
    };
}
function fakeRepo(maps) {
    const dir = mkdtempSync(join(tmpdir(), 'high-validator-'));
    mkdirSync(join(dir, 'public/break_escape/js/core'), { recursive: true });
    mkdirSync(join(dir, 'public/break_escape/js/systems'), { recursive: true });
    mkdirSync(join(dir, 'public/break_escape/assets/rooms'), { recursive: true });
    let game = '';
    for (const [type, json] of Object.entries(maps)) {
        game += `this.load.tilemapTiledJSON('${type}', 'rooms/${type}.json');\n`;
        writeFileSync(join(dir, `public/break_escape/assets/rooms/${type}.json`), JSON.stringify(json));
    }
    writeFileSync(join(dir, 'public/break_escape/js/core/game.js'), game);
    writeFileSync(join(dir, 'public/break_escape/js/systems/seating.js'),
        "const STATIC_SEATS = {\n    'sofa1': { facing: 'south' },\n};\n");
    return dir;
}
const repo = fakeRepo({
    swivel: mapWith(['desk1', 'chair-exec-rotate1']),
    sofa: mapWith(['sofa1']),
    bare: mapWith(['desk1']),
    hidden: mapWith(['chair-exec-rotate1'], 'conditional_items')
});
function check(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      sc = JSON.parse(STDIN.read)
      puts JSON.generate(check_high_objects(sc, ${JSON.stringify(repo)}))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const room = (type, objects, extra = {}) => ({ startRoom: 'r', rooms: { r: { type, connections: {}, objects, ...extra } } });

test('a high object in a room with a swivel chair: clean', { skip }, () => {
    assert.deepEqual(check(room('swivel', [{ id: 'n', type: 'notes', high: true, highText: 'Up there.' }])), []);
});

test('a static seat in the map counts as something to stand on', { skip }, () => {
    assert.deepEqual(check(room('sofa', [{ id: 'n', type: 'notes', high: true }])), []);
});

test('no seat in the map (or only on a conditional layer): a warning naming the room', { skip }, () => {
    for (const type of ['bare', 'hidden']) {
        const out = check(room(type, [{ id: 'n', type: 'notes', high: true }]));
        assert.equal(out.length, 1, type);
        assert.match(out[0], /WARNING: room 'r' has a high object but its map/);
    }
});

test('high must be a boolean, highText a non-empty string', { skip }, () => {
    const out = check(room('swivel', [{ id: 'a', type: 'notes', high: 'yes' }, { id: 'b', type: 'notes', high: true, highText: ' ' }]));
    assert.ok(out.some(m => /ERROR: 'rooms\/r\/objects\[0\]\(a\)\/high' must be a boolean/.test(m)), out.join('\n'));
    assert.ok(out.some(m => /ERROR: 'rooms\/r\/objects\[1\]\(b\)\/highText' must be a non-empty string/.test(m)), out.join('\n'));
});

test('highText without high is a warning', { skip }, () => {
    const out = check(room('bare', [{ id: 'a', type: 'notes', highText: 'Up there.' }]));
    assert.equal(out.length, 1);
    assert.match(out[0], /WARNING: 'rooms\/r\/objects\[0\]\(a\)' has highText but no "high": true/);
});

test('high on an NPC, a room (its door) or a door object is an error', { skip }, () => {
    const out = check(room('swivel', [{ id: 'd', type: 'door', high: true }], { high: true, npcs: [{ id: 'p', high: true }] }));
    assert.ok(out.some(m => /ERROR: 'rooms\/r' has high\/highText/.test(m)), out.join('\n'));
    assert.ok(out.some(m => /ERROR: 'rooms\/r\/npcs\[0\]' is an NPC/.test(m)), out.join('\n'));
    assert.ok(out.some(m => /ERROR: 'rooms\/r\/objects\[0\]\(d\)' is a door/.test(m)), out.join('\n'));
});

test('a high item inside a container is checked for its fields, and needs no seat warning of its own', { skip }, () => {
    const out = check(room('bare', [{ id: 'c', type: 'briefcase', contents: [{ id: 'i', type: 'notes', high: 1 }] }]));
    assert.equal(out.length, 1);
    assert.match(out[0], /objects\[0\]\(c\)\/contents\[0\]\(i\)\/high' must be a boolean/);
});

test('the demo scenario is clean against the real maps', { skip }, () => {
    const r = rubySync(['-e', `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      require 'erb'
      sc = JSON.parse(ERB.new(File.read(${JSON.stringify(join(root, 'scenarios/test_high_reach/scenario.json.erb'))})).result)
      puts JSON.generate(check_high_objects(sc, ${JSON.stringify(root)}))`], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), []);
});
