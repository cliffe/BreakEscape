// Room maps (systems/room-maps.js, core/game.js ROOM_MAPS): a game requests only the maps its scenario's rooms name,
// a missing map loads before a room is built, an unknown type or failed map is reported, every map that loaded for
// every player before is still reachable under its key, and every room type in scenarios/ resolves.
// Run with: node test/js/room-maps.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const assets = join(root, 'public/break_escape/assets');
const gameSrc = readFileSync(join(js, 'core/game.js'), 'utf8');
const rm = await import(join(js, 'systems/room-maps.js'));
const art = await import(join(js, 'systems/art-sets.js'));

// What the browser registers: game.js's ROOM_MAPS array, evaluated as written
const body = /\nexport const ROOM_MAPS = \[\n([\s\S]*?)\n\];\nregisterRoomMaps\(ROOM_MAPS\);/.exec(gameSrc);
assert.ok(body, 'game.js has ROOM_MAPS followed by registerRoomMaps(ROOM_MAPS)');
const ROOM_MAPS = new Function('tilemapTiledJSON', `return [\n${body[1]}\n];`)(rm.tilemapTiledJSON);
rm.registerRoomMaps(ROOM_MAPS);
const artTypes = new Set(Object.values(art.ART_SETS).flatMap(s => art.setTriggers(s).roomTypes));

function fakeScene({ tilemaps = [], pending = [] } = {}) {
    const maps = new Set(tilemaps);
    const handlers = {};
    const calls = [];
    return {
        calls,
        cache: { tilemap: { exists: (k) => maps.has(k) } },
        load: {
            list: { entries: pending.map(p => typeof p === 'string' ? { key: p, type: 'tilemapJSON' } : p) }, inflight: { entries: [] }, queue: { entries: [] },
            started: 0,
            on(ev, fn) { (handlers[ev] ||= []).push(fn); },
            off(ev, fn) { handlers[ev] = (handlers[ev] || []).filter(f => f !== fn); },
            isLoading: () => false,
            start() { this.started++; },
            // like Phaser, a queued file sits in load.list until it has loaded or failed
            tilemapTiledJSON(key, url) { calls.push([key, url]); this.list.entries.push({ key, type: 'tilemapJSON' }); },
        },
        listeners: () => Object.values(handlers).reduce((n, l) => n + l.length, 0),
        emit(ev, ...a) { for (const fn of [...(handlers[ev] || [])]) fn(...a); },
        // another kind of file with this key loads (an image, say)
        finishOther(key, type = 'image') {
            this.load.list.entries = this.load.list.entries.filter(f => !(f.key === key && f.type === type));
            this.emit('filecomplete', key, type);
        },
        // Phaser 3.60: a body that does not parse emits nothing for the file; 'complete' follows the empty pass
        finish(fail = [], { unparsed = [], complete = false } = {}) {
            for (const [key, url] of calls.splice(0)) {
                this.load.list.entries = this.load.list.entries.filter(f => !(f.key === key && f.type === 'tilemapJSON'));
                if (fail.includes(key)) { this.emit('loaderror', { key, url, type: 'tilemapJSON' }); continue; }
                if (unparsed.includes(key)) continue;
                maps.add(key);
                this.emit('filecomplete', key, 'tilemapJSON');
            }
            if (complete) this.emit('complete');
        },
    };
}

function quietErrors() {
    const seen = [];
    const orig = console.error;
    console.error = (...a) => seen.push(a.join(' '));
    return { seen, restore: () => { console.error = orig; } };
}

// ---- the list ------------------------------------------------------------------------------------------------
test('game.js preload requests no room map itself; the scenario hook queues them', () => {
    assert.ok(!/this\.load\.tilemapTiledJSON\(/.test(gameSrc), 'a map line is still in preload');
    assert.match(gameSrc, /filecomplete-json-gameScenarioJSON[\s\S]{0,1200}queueRoomMapsForScenario\(this, loaded\)/);
});

test('every map that loaded before is still reachable by its key, from the same file', () => {
    const before = JSON.parse(readFileSync(join(root, 'test/js/fixtures/room-maps-before.json'), 'utf8')).maps;
    assert.equal(Object.keys(before).length, 196);
    for (const [key, url] of Object.entries(before)) assert.equal(rm.roomMapUrl(key), url, `${key} lost or moved`);
    for (const { key, url } of ROOM_MAPS) assert.ok(existsSync(join(assets, url)), `${key}: ${url} is missing`);
    assert.equal(new Set(ROOM_MAPS.map(m => m.key)).size, ROOM_MAPS.length, 'a key listed twice');
    assert.equal(rm.roomMapUrl('room_it'), 'rooms/room_IT.json', 'the one key named differently from its file');
    for (const t of artTypes) assert.equal(rm.roomMapUrl(t), null, `${t} is in an art set and in ROOM_MAPS`);
});

const skip = rubySync(['-e', 'require "json"'], { encoding: 'utf8' }).status !== 0 ? 'ruby is not available' : false;

test('the validators read exactly the maps the browser registers (plus the art sets\')', { skip }, () => {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
puts JSON.generate(load_valid_room_types(${JSON.stringify(root)}).to_a)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr.slice(0, 500));
    const read = new Set(JSON.parse(r.stdout.trim().split('\n').pop()));
    const runtime = new Set([...ROOM_MAPS.map(m => m.key), ...artTypes]);
    assert.deepEqual([...runtime].filter(t => !read.has(t)), [], 'registered but not read by the validator');
    // art-sets.js's doc comment placeholder is stripped by its reader; game.js has no comment placeholder
    assert.deepEqual([...read].filter(t => !runtime.has(t)), [], 'read by the validator but never loadable');
});

// ---- queueing --------------------------------------------------------------------------------------------------
test('only the maps the scenario\'s rooms name are requested, each once', () => {
    const scene = fakeScene({ tilemaps: ['room_ceo'], pending: ['room_closet'] });
    const sc = { rooms: { a: { type: 'room_office' }, b: { type: 'room_office' }, c: { type: 'room_it' },
        d: { type: 'room_ceo' }, e: { type: 'room_closet' }, f: {} } };
    assert.deepEqual(rm.queueRoomMapsForScenario(scene, sc), ['room_office', 'room_it']);
    assert.deepEqual(scene.calls, [['room_office', 'rooms/room_office.json'], ['room_it', 'rooms/room_IT.json']]);
    assert.deepEqual(rm.queueRoomMapsForScenario(scene, { rooms: { a: { type: 'room_it' } } }), [], 'queued already');
    assert.equal(scene.load.started, 0, 'in preload the files join the running pass');
});

test('an art set\'s room type is left to art-sets.js, not reported', () => {
    const [held] = artTypes;
    if (!held) return;
    const scene = fakeScene();
    const q = quietErrors();
    try { assert.deepEqual(rm.queueRoomMaps(scene, [held]), { queued: [], unknown: [] }); } finally { q.restore(); }
    assert.deepEqual(q.seen, []);
});

test('an unknown room type is reported and the build is told so', async () => {
    const scene = fakeScene();
    const q = quietErrors();
    let ok;
    try {
        assert.deepEqual(rm.queueRoomMapsForScenario(scene, { rooms: { a: { type: 'room_ghost_never' } } }), []);
        ok = await rm.ensureRoomMap({ type: 'room_ghost_never' }, { scene });
    } finally { q.restore(); }
    assert.equal(ok, false);
    assert.equal(q.seen.filter(s => s.includes("'room_ghost_never'")).length, 2);
    assert.ok(rm.failures.some(f => f.key === 'room_ghost_never' && f.reason === 'unknown'));
});

// ---- safety net ------------------------------------------------------------------------------------------------
test('a missing map is fetched before a room is built', async () => {
    const scene = fakeScene();
    const p = rm.ensureRoomMap({ type: 'room_servers' }, { scene });
    assert.deepEqual(scene.calls, [['room_servers', 'rooms/room_servers.json']]);
    assert.equal(scene.load.started, 1);
    scene.finish();
    assert.equal(await p, true);
    assert.equal(await rm.ensureRoomMap({ type: 'room_servers' }, { scene }), true);
    assert.deepEqual(scene.calls, [], 'a loaded map is not asked for again');
});

test('a map already in flight is waited for, not queued twice', async () => {
    const scene = fakeScene({ pending: ['room_lab'] });
    const p = rm.ensureRoomMap({ type: 'room_lab' }, { scene });
    assert.deepEqual(scene.calls, []);
    let done = false;
    p.then(() => { done = true; });
    await new Promise(r => setTimeout(r, 0));
    assert.equal(done, false);
    scene.calls.push(['room_lab', 'rooms/room_lab.json']);
    scene.finish();
    assert.equal(await p, true);
});

test('a map that fails to load is reported with its url', async () => {
    const scene = fakeScene();
    const q = quietErrors();
    let ok;
    try {
        const p = rm.ensureRoomMap({ type: 'room_meeting' }, { scene });
        scene.finish(['room_meeting']);
        ok = await p;
    } finally { q.restore(); }
    assert.equal(ok, false);
    assert.ok(q.seen.some(s => s.includes("'room_meeting'") && s.includes('rooms/room_meeting.json')), q.seen.join('\n'));
});

test('a stalled map is reported after the timeout', async () => {
    const scene = fakeScene();
    const q = quietErrors();
    let ok;
    try { ok = await rm.ensureRoomMap({ type: 'room_break' }, { scene, timeoutMs: 20 }); } finally { q.restore(); }
    assert.equal(ok, false);
    assert.ok(q.seen.some(s => s.includes("'room_break'") && s.includes('no answer')));
});

test('missingRoomMaps is empty when the preload pass brought every map (create() then does not wait)', () => {
    const scene = fakeScene({ tilemaps: ['room_office', 'room_it'] });
    assert.deepEqual(rm.missingRoomMaps(scene, ['room_office', 'room_it', 'room_ghost_never']), []);
    assert.deepEqual(rm.missingRoomMaps(fakeScene(), ['room_office']), ['room_office']);
});

test('both room builds check the map first: the start room in game.js and loadRoomOnce in rooms.js', () => {
    const start = gameSrc.indexOf('ensureRoomMap(startingRoomData');
    assert.ok(start > 0 && start < gameSrc.indexOf('createRoom(startRoomId', start));
    const bounds = gameSrc.indexOf('const worldBounds = calculateWorldBounds(this)');
    const miss = gameSrc.indexOf('missingRoomMaps(this, roomTypesOf(gameScenario))');
    assert.ok(miss > 0 && miss < bounds, 'missing maps load before sizes and positions are read');
    const rooms = readFileSync(join(js, 'core/rooms.js'), 'utf8');
    const net = rooms.indexOf('window.RoomMaps?.ensureRoomMap?.(roomData)');
    assert.ok(net > 0 && net < rooms.indexOf('createRoom(roomId, roomData, position)', net));
    // createRoom has no other caller that could skip the check
    const callers = [...rooms.matchAll(/\bcreateRoom\(/g)].length + [...gameSrc.matchAll(/\bcreateRoom\(/g)].length;
    assert.equal(callers, 3, 'rooms.js definition and call, game.js start room');
});

// ---- files that share a key, passes that end without the map --------------------------------------------------
const settled = (p, ms = 20) => Promise.race([p, new Promise(r => setTimeout(() => r('waiting'), ms))]);

test('an image with the room type\'s key neither counts as queued nor ends the wait', async () => {
    const scene = fakeScene({ pending: [{ key: 'room_office', type: 'image' }] });
    const p = rm.ensureRoomMap({ type: 'room_office' }, { scene, timeoutMs: 200 });
    assert.equal(scene.calls.length, 1, 'the map is queued beside the image');
    scene.finishOther('room_office');
    assert.equal(await settled(p), 'waiting');
    scene.finish();
    assert.equal(await p, true);
    assert.equal(scene.listeners(), 1, 'only the scene-long loaderror reporter stays');
});

test('a map that does not parse is reported when the pass completes, not at the timeout', async () => {
    const scene = fakeScene();
    const q = quietErrors();
    let ok;
    try {
        const p = rm.ensureRoomMap({ type: 'room_office' }, { scene, timeoutMs: 300 });
        scene.finish([], { unparsed: ['room_office'], complete: true });
        ok = await settled(p);
    } finally { q.restore(); }
    assert.equal(ok, false);
    assert.ok(q.seen.some(s => s.includes("'room_office'") && s.includes('finished without it')), q.seen.join('\n'));
    assert.equal(scene.listeners(), 1);
});

test('\'complete\' from an earlier pass does not end the wait while the map is still queued', async () => {
    const scene = fakeScene();
    const q = quietErrors();
    try {
        const p = rm.ensureRoomMap({ type: 'room_office' }, { scene, timeoutMs: 300 });
        scene.emit('complete');
        assert.equal(await settled(p), 'waiting');
        scene.finish([], { unparsed: ['room_office'], complete: true });
        assert.equal(await settled(p), false);
    } finally { q.restore(); }
    assert.equal(q.seen.length, 1, q.seen.join('\n'));
});

test('a room whose registered map failed is not built, and its door stays shut for another try', () => {
    const rooms = readFileSync(join(js, 'core/rooms.js'), 'utf8');
    const once = rooms.slice(rooms.indexOf('async function loadRoomOnce'));
    const give = once.search(/if \(!mapReady && window\.RoomMaps\?\.roomMapUrl\?\.\(roomData\?\.type\)\) return;/);
    assert.ok(give > 0, 'loadRoomOnce returns on a failed registered map');
    assert.ok(give < once.indexOf('acquireBuildSlot') && give < once.indexOf('loadNPCsForRoom') && give < once.indexOf('createRoom('));
    const doors = readFileSync(join(js, 'systems/doors.js'), 'utf8');
    const open = doors.slice(doors.indexOf('function openDoor(doorSprite'));
    const check = open.indexOf('ensureRoomMap({ type: farType })');
    assert.ok(check > 0 && check < open.indexOf('doorSprite.body.enable = false'), 'the map is checked before the door changes');
});

// ---- every scenario ---------------------------------------------------------------------------------------------
test('every room type in every scenarios/ folder resolves (validator check_room_types, and the browser registry)', { skip }, () => {
    const script = `$PROGRAM_NAME = 'x'
require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
types = Hash.new { |h, k| h[k] = [] }
bad = []
issues = []
Dir.glob(File.join(${JSON.stringify(join(root, 'scenarios'))}, '*', 'scenario.json.erb')).sort.each do |f|
  d = File.basename(File.dirname(f))
  begin
    sc = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(f), {}))
  rescue StandardError, ScriptError => e
    bad << [d, e.class.name]
    next
  end
  (sc['rooms'] || {}).each_value { |r| types[r['type']] << d if r.is_a?(Hash) && r['type'].is_a?(String) }
  issues << d unless check_room_types(sc, ${JSON.stringify(root)}).empty?
end
puts JSON.generate({ types: types.transform_values(&:uniq), bad: bad, issues: issues })`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, 'scenario render failed');
    const out = JSON.parse(r.stdout.trim().split('\n').pop());
    assert.deepEqual(out.bad, [], 'scenarios that did not render');
    assert.deepEqual(out.issues, [], 'scenarios with a room type the validator rejects');
    const types = Object.keys(out.types);
    assert.ok(types.length > 100, `only ${types.length} room types found`);
    const scene = fakeScene();
    const q = quietErrors();
    let unknown;
    try { ({ unknown } = rm.queueRoomMaps(scene, types)); } finally { q.restore(); }
    assert.deepEqual(unknown, [], 'room types the browser cannot load');
});
