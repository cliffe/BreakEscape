// Art sets (systems/art-sets.js): held room art, props and lazy door styles load only for scenarios that use them.
// Checks the registry against the files on disk and the maps, the lazy door styles against the door catalogue, a fake
// scene's load queue for the camp_i gallery (exactly camp_i's files) and for m01..m10 (m01 and m02 their own rooms'
// sets, m03 its painted hall, m06 its checkpoint and server room, m04 its angled-wall sheets, m07 its painted control
// room, the rest nothing), the `when` trigger with atlas and spritesheet files, `requires`, preloadRoom's wait and the
// failure log.
// Run with: node test/js/art-sets.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const assets = join(root, 'public/break_escape/assets');
const art = await import(join(js, 'systems/art-sets.js'));
const doors = await import(join(js, 'systems/door-styles.js'));
const { ART_SETS } = art;

// ---- a fake Phaser scene: records what is queued ---------------------------------------------------------------
function fakeScene({ textures = [], tilemaps = [] } = {}) {
    const tex = new Set(textures);
    const maps = new Set(tilemaps);
    const handlers = {};
    const calls = [];
    const anims = new Set();
    const scene = {
        calls,
        textures: { exists: (k) => tex.has(k) },
        cache: { tilemap: { exists: (k) => maps.has(k) } },
        anims: {
            exists: (k) => anims.has(k),
            create: (cfg) => { if (anims.has(cfg.key)) throw new Error('animation made twice: ' + cfg.key); anims.add(cfg.key); },
            generateFrameNumbers: () => [],
        },
        load: {
            list: { entries: [] },
            started: 0,
            on(ev, fn) { (handlers[ev] ||= []).push(fn); },
            off(ev, fn) { handlers[ev] = (handlers[ev] || []).filter(f => f !== fn); },
            isLoading: () => false,
            start() { this.started++; },
            tilemapTiledJSON: (key, url) => calls.push(['tilemap', key, url]),
            image: (key, url) => calls.push(['image', key, url]),
            spritesheet: (key, url, cfg) => calls.push(['spritesheet', key, url, cfg]),
            atlas: (key, url, atlasUrl) => calls.push(['atlas', key, url, atlasUrl]),
        },
        // finish the queued files: each loads, except the keys in `fail`
        finish(fail = []) {
            for (const [kind, key, url] of calls.splice(0)) {
                if (fail.includes(key)) { for (const fn of handlers.loaderror || []) fn({ key, url, type: kind }); continue; }
                (kind === 'tilemap' ? maps : tex).add(key);
                for (const fn of handlers.filecomplete || []) fn(key, kind);
            }
        },
    };
    return scene;
}

const setFiles = (id) => art.filesForSets([id]).map(f => f.key).sort();

// ---- registry against disk and maps ---------------------------------------------------------------------------
test('every file a set names exists', () => {
    for (const [id, set] of Object.entries(ART_SETS)) {
        for (const f of set.files) {
            assert.ok(existsSync(join(assets, f.url)), `${id}: ${f.key} -> ${f.url} is missing`);
            if (f.kind === 'atlas') assert.ok(existsSync(join(assets, f.atlasUrl)), `${id}: ${f.atlasUrl} is missing`);
        }
    }
});

test('a key shared by two sets has the same file in both', () => {
    const seen = new Map();
    for (const [id, set] of Object.entries(ART_SETS)) {
        for (const f of set.files) {
            const space = `${f.kind === 'tilemap' ? 'map' : 'tex'}:${f.key}`;
            const prev = seen.get(space);
            if (prev) assert.equal(f.url, prev.url, `${f.key}: ${id} and ${prev.id} load different files`);
            else seen.set(space, { id, url: f.url });
        }
    }
});

test('every art_holding picture a set\'s maps use is loaded by that set or its requires, under the key the engine asks for', () => {
    for (const [id, set] of Object.entries(ART_SETS)) {
        const files = art.filesForSets(art.withRequires([id]));
        const byKey = new Map(files.filter(f => f.kind !== 'tilemap').map(f => [f.key, f.url]));
        for (const m of set.files.filter(f => f.kind === 'tilemap')) {
            const map = JSON.parse(readFileSync(join(assets, m.url), 'utf8'));
            for (const ts of map.tilesets) {
                const want = [];
                // a sheet tileset is bound by its name; a collection's tiles by their file name
                if (ts.image) want.push([ts.name, ts.image]);
                for (const tile of ts.tiles || []) if (tile.image) want.push([basename(tile.image, '.png'), tile.image]);
                for (const [key, img] of want) {
                    if (!img.includes('art_holding/')) continue;
                    const url = img.replace(/^(\.\.\/)+/, '');
                    assert.equal(byKey.get(key), url, `${id}: map ${m.key} uses ${img} as '${key}', which the set does not load`);
                }
            }
        }
    }
});

test('the map lines are written so the Ruby validators can read them', () => {
    const src = readFileSync(join(js, 'systems/art-sets.js'), 'utf8').replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, '').replace(/(^|[ \t])\/\/.*$/gm, '$1');
    const ruby = Object.fromEntries([...src.matchAll(/tilemapTiledJSON\('([^']+)',\s*'rooms\/([^']+)'\)/g)].map(m => [m[1], 'rooms/' + m[2]]));
    for (const [id, set] of Object.entries(ART_SETS)) {
        for (const f of set.files.filter(f => f.kind === 'tilemap')) assert.equal(ruby[f.key], f.url, `${id}: ${f.key} not readable`);
    }
    const registered = Object.values(ART_SETS).flatMap(s => s.files.filter(f => f.kind === 'tilemap').map(f => f.key));
    assert.deepEqual(Object.keys(ruby).sort(), [...new Set(registered)].sort(), 'a map line outside the registry');
    // and no held room type is also loaded by game.js for every player
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    for (const type of Object.keys(ruby)) assert.ok(!game.includes(`tilemapTiledJSON('${type}'`), `${type} is still in game.js`);
});

// ---- lazy door styles ----------------------------------------------------------------------------------------
test('lazy door styles: left out of the catalogue, each in exactly one set', () => {
    const catalogue = new Set(doors.catalogueTextures().map(t => t.key));
    for (const [styleId, entry] of Object.entries(doors.DOOR_STYLES)) {
        if (!entry.lazy) continue;
        for (const t of doors.styleTextures(styleId)) assert.ok(!catalogue.has(t.key), `${styleId}: ${t.key} loads for everyone`);
        const owners = Object.entries(ART_SETS).filter(([, s]) => (s.doorStyles || []).includes(styleId)).map(([id]) => id);
        assert.equal(owners.length, 1, `lazy style ${styleId} is in sets [${owners}]`);
    }
    for (const [id, set] of Object.entries(ART_SETS)) {
        for (const styleId of set.doorStyles || []) assert.equal(doors.DOOR_STYLES[styleId]?.lazy, true, `${id}: ${styleId} is not a lazy style`);
    }
});

test('a lazy style (injected): not in catalogueTextures, loaded by its set when a room or doorway names it', () => {
    doors.DOOR_STYLES.zz_test_lazy = {
        lazy: true,
        ns: { closed: 'door_zz_ns', sheet: 'door_zz_ns', openAnim: 'door_zz_open', topAnim: 'door_zz_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'flat', sheet: 'door_zz_side', closedFrame: 0, openAnim: 'door_zz_side_open', openFrame: 4 },
    };
    try {
        const keys = doors.catalogueTextures().map(t => t.key);
        assert.ok(!keys.includes('door_zz_ns') && !keys.includes('door_zz_side'));
        assert.deepEqual(doors.styleTextures('zz_test_lazy').map(t => t.key).sort(), ['door_zz_ns', 'door_zz_side']);
        assert.deepEqual(doors.styleTextures('no_such_style'), []);
        const reg = { zz_doors: { files: [], doorStyles: ['zz_test_lazy'] } };
        const sc = (rooms, top) => ({ ...(top ? { doorStyle: top } : {}), rooms });
        assert.deepEqual(art.artSetsForScenario(sc({ a: { type: 'room_office' } }), reg), []);
        assert.deepEqual(art.artSetsForScenario(sc({ a: { type: 'room_office', doorStyle: 'zz_test_lazy' } }), reg), ['zz_doors']);
        assert.deepEqual(art.artSetsForScenario(sc({ a: { doorStyles: [{ connectedRoom: 'b', direction: 'north', doorStyle: { style: 'zz_test_lazy', tint: '#808080' } }] } }), reg), ['zz_doors']);
        assert.deepEqual(art.artSetsForScenario(sc({ a: {} }, { style: 'zz_test_lazy' }), reg), ['zz_doors']);
        assert.deepEqual(art.artSetsForRoom({ doors: [{ doorStyle: 'zz_test_lazy' }] }, reg), ['zz_doors']);
        const scene = fakeScene();
        art.queueArtSets(scene, ['zz_doors'], reg);
        assert.deepEqual(scene.calls.sort(), [
            ['spritesheet', 'door_zz_ns', 'tiles/door_zz_ns.png', { frameWidth: 32, frameHeight: 64 }],
            ['spritesheet', 'door_zz_side', 'tiles/door_zz_side.png', { frameWidth: 32, frameHeight: 32 }],
        ]);
    } finally {
        delete doors.DOOR_STYLES.zz_test_lazy;
    }
});

test('createAnimations can run again after a late load without making an animation twice', () => {
    const scene = fakeScene();
    scene.textures = { exists: () => true };
    doors.createAnimations(scene);
    assert.doesNotThrow(() => doors.createAnimations(scene));
});

// ---- conditional sets, requires ------------------------------------------------------------------------------
test('a `when` set: chosen by a test on the scenario, its atlas and spritesheet files queued', () => {
    const reg = {
        gun: {
            when: (s) => s.social?.deduction?.shot != null,
            files: [
                atlasFile('zz_gun', 'zz/gun.png', 'zz/gun.json'),
                art.spritesheet('zz_gun_fire', 'zz/gun_fire.png', { frameWidth: 48, frameHeight: 32 }),
            ],
            requires: ['cards'],
        },
        cards: { files: [art.image('zz_card_back', 'zz/card_back.png')] },
        broken: { when: () => { throw new Error('bad test'); }, files: [art.image('zz_never', 'zz/never.png')] },
    };
    const off = { rooms: { a: { type: 'room_office' } } };
    const on = { ...off, social: { deduction: { shot: { target: 'x' } } } };
    assert.deepEqual(art.artSetsForScenario(off, reg), []);
    assert.deepEqual(art.artSetsForScenario(on, reg), ['gun', 'cards']);
    const scene = fakeScene();
    const queued = art.queueForScenario(scene, on, reg);
    assert.deepEqual(queued, ['zz_gun', 'zz_gun_fire', 'zz_card_back']);
    assert.deepEqual(scene.calls, [
        ['atlas', 'zz_gun', 'zz/gun.png', 'zz/gun.json'],
        ['spritesheet', 'zz_gun_fire', 'zz/gun_fire.png', { frameWidth: 48, frameHeight: 32 }],
        ['image', 'zz_card_back', 'zz/card_back.png'],
    ]);
    // per room, `when` is not asked (it is scenario-wide), so a room build queues nothing more
    assert.deepEqual(art.artSetsForRoom(on.rooms.a, reg), []);
    // a second call queues nothing
    assert.deepEqual(art.queueForScenario(scene, on, reg), []);
});
function atlasFile(key, png, json) { return art.atlas(key, png, json); }

test('a set is also chosen by a sprite in a room\'s objects, nested contents and spriteVariants', () => {
    const reg = { props: { files: [art.image('zz_mug', 'zz/mug.png'), art.image('zz_lamp', 'zz/lamp.png')] } };
    assert.deepEqual(art.artSetsForRoom({ objects: [{ type: 'desk', contents: [{ type: 'notes', sprite: 'zz_mug' }] }] }, reg), ['props']);
    assert.deepEqual(art.artSetsForRoom({ objects: [{ type: 'lamp', spriteVariants: [{ sprite: 'zz_lamp', condition: 'x' }] }] }, reg), ['props']);
    assert.deepEqual(art.artSetsForRoom({ objects: [{ type: 'zz_lamp' }] }, reg), ['props']);
    assert.deepEqual(art.artSetsForRoom({ objects: [{ type: 'notes' }] }, reg), []);
});

// core/rooms.js only treats a tileset image as an object picture when its path has objects/ or tables/ in it;
// anything else is taken for a room sheet, so the prop is not drawn ("Invalid Tileset Image").
test('every art_holding object picture a set\'s map places is under objects/ or tables/', () => {
    const bad = [];
    for (const [id, set] of Object.entries(ART_SETS)) {
        for (const m of set.files.filter(f => f.kind === 'tilemap')) {
            const map = JSON.parse(readFileSync(join(assets, m.url), 'utf8'));
            const placed = new Set(map.layers.flatMap(l => l.objects || []).filter(o => o.gid).map(o => o.gid & 0x1fffffff));
            for (const ts of map.tilesets) {
                for (const tile of ts.tiles || []) {
                    if (!tile.image || !placed.has(ts.firstgid + tile.id) || !tile.image.includes('art_holding/')) continue;
                    if (!/\/(objects|tables)\//.test(tile.image)) bad.push(`${id}: ${m.key} places ${tile.image}`);
                }
            }
        }
    }
    assert.deepEqual(bad, []);
});

test('a room sheet keyed like its tilemap is loaded as well as the map, and preloadRoom waits for both', async () => {
    const reg = { zz: { files: [art.tilemapTiledJSON('zz_room', 'zz/room.json'), art.image('zz_room', 'zz/room.png')], sprites: ['zz_prop'] } };
    const scene = fakeScene();
    let done = false;
    const waiting = art.preloadRoom({ objects: [{ type: 'zz_prop' }] }, { scene, registry: reg }).then(() => { done = true; });
    assert.deepEqual(scene.calls.map(c => c[0]).sort(), ['image', 'tilemap']);
    const image = scene.calls.splice(scene.calls.findIndex(c => c[0] === 'image'), 1);
    scene.finish();                       // the map arrives first
    await new Promise(r => setImmediate(r));
    assert.equal(done, false, 'resolved before the sheet picture loaded');
    scene.calls.push(...image);
    scene.finish();
    await waiting;
    assert.ok(scene.textures.exists('zz_room') && scene.cache.tilemap.exists('zz_room'));
});

// ---- preloadRoom: waits, makes door animations, logs failures --------------------------------------------------
test('preloadRoom waits for the room\'s files and records a failed one', async () => {
    const reg = { props: { files: [art.image('zz_ok', 'zz/ok.png'), art.image('zz_bad', 'zz/bad.png')] } };
    const scene = fakeScene();
    const errors = [];
    const orig = console.error;
    console.error = (m) => errors.push(String(m));
    try {
        let done = false;
        const p = art.preloadRoom({ objects: [{ type: 'zz_ok' }] }, { scene, registry: reg }).then((q) => { done = true; return q; });
        await Promise.resolve();
        assert.equal(done, false, 'resolved before the files loaded');
        assert.equal(scene.load.started, 1);
        scene.finish(['zz_bad']);
        assert.deepEqual(await p, ['zz_ok', 'zz_bad']);
    } finally {
        console.error = orig;
    }
    assert.ok(art.failures.some(f => f.set === 'props' && f.key === 'zz_bad' && f.url === 'zz/bad.png'));
    assert.ok(errors.some(e => e.includes("'props'") && e.includes('zz_bad') && e.includes('zz/bad.png')), errors.join('\n'));
    // loaded now: nothing to wait for
    assert.deepEqual(await art.preloadRoom({ objects: [{ type: 'zz_ok' }] }, { scene, registry: reg }), []);
    // a room that names no set resolves at once and starts nothing
    assert.deepEqual(await art.preloadRoom({ type: 'room_office' }, { scene, registry: reg }), []);
    assert.equal(scene.load.started, 1);
});

test('held items select a set: starting or restored inventory, NPC and object itemsHeld', () => {
    const reg = { props: { files: [art.image('zz_mug', 'zz/mug.png')] } };
    const mug = { type: 'notes', sprite: 'zz_mug' };
    for (const sc of [{ rooms: {}, startItemsInInventory: [mug] }, { rooms: {}, playerInventory: [mug] },
        { rooms: {}, playerInventory: [{ scenarioData: mug }] }]) {
        assert.deepEqual(art.artSetsForScenario(sc, reg), ['props'], JSON.stringify(sc));
    }
    assert.deepEqual(art.artSetsForRoom({ npcs: [{ id: 'n', itemsHeld: [mug] }] }, reg), ['props']);
    assert.deepEqual(art.artSetsForRoom({ objects: [{ type: 'flag-station', itemsHeld: [mug] }] }, reg), ['props']);
    assert.deepEqual(art.artSetsForRoom({ npcs: [{ id: 'n' }], objects: [{ type: 'notes' }] }, reg), []);
});

test('`when` sees the bootstrap only: social.deduction.shot selects a set when present, never a stripped key', () => {
    const reg = {
        gun: { when: (s) => Boolean(s.social?.deduction?.shot), files: [art.image('zz_gun', 'zz/gun.png')] },
        fromRoom: { when: (s) => Boolean(s.rooms?.study?.objects?.length), files: [art.image('zz_room', 'zz/room.png')] },
    };
    // hand-built as GET /scenario sends it: navigation-only rooms, the public view of the case
    const boot = (deduction) => ({ startRoom: 'study', rooms: { study: { type: 'room_office', connections: {} } }, social: { deduction } });
    assert.deepEqual(art.artSetsForScenario(boot({ title: 'x', shot: true }), reg), ['gun']);
    assert.deepEqual(art.artSetsForScenario(boot({ title: 'x', shot: false }), reg), []);
    assert.deepEqual(art.artSetsForScenario(boot({ title: 'x' }), reg), []);
    // the authored scenario has objects, its bootstrap does not: a test on them is false in the game
    const authored = { rooms: { study: { type: 'room_office', objects: [{ type: 'desk' }] } } };
    assert.deepEqual(art.artSetsForScenario(authored, reg), ['fromRoom']);
    assert.deepEqual(art.artSetsForScenario(bootstrapOf(authored), reg), []);
});

// ---- preloadRoom: in flight, timeout, failed keys -------------------------------------------------------------
const settled = async (p) => { let done = false; p.then(() => { done = true; }); await new Promise(r => setImmediate(r)); return done; };

test('preloadRoom waits for a file an earlier call queued and is still loading', async () => {
    const reg = { props: { files: [art.image('zz_flight', 'zz/flight.png')] } };
    const scene = fakeScene();
    assert.deepEqual(art.queueArtSets(scene, ['props'], reg), ['zz_flight']);
    scene.load.isLoading = () => true;
    const p = art.preloadRoom({ objects: [{ type: 'zz_flight' }] }, { scene, registry: reg });
    assert.equal(await settled(p), false, 'resolved while the file was in flight');
    scene.finish();
    assert.deepEqual(await p, []);
    assert.equal(scene.load.started, 0, 'the running loader is not started again');
});

test('preloadRoom gives up after 5 s when a file stalls', async (t) => {
    const reg = { props: { files: [art.image('zz_stall', 'zz/stall.png')] } };
    const scene = fakeScene();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let done = false;
    const p = art.preloadRoom({ objects: [{ type: 'zz_stall' }] }, { scene, registry: reg }).then((q) => { done = true; return q; });
    t.mock.timers.tick(4999);
    await Promise.resolve();
    assert.equal(done, false);
    t.mock.timers.tick(1);
    assert.deepEqual(await p, ['zz_stall']);
});

test('preloadRoom does not wait for, or queue again, a key that failed before', async () => {
    const reg = { props: { files: [art.image('zz_gone', 'zz/gone.png')] } };
    const scene = fakeScene();
    const orig = console.error;
    console.error = () => {};
    try {
        const first = art.preloadRoom({ objects: [{ type: 'zz_gone' }] }, { scene, registry: reg });
        scene.finish(['zz_gone']);
        await first;
    } finally { console.error = orig; }
    assert.deepEqual(await art.preloadRoom({ objects: [{ type: 'zz_gone' }] }, { scene, registry: reg }), []);
    assert.deepEqual(scene.calls, []);
    assert.equal(scene.load.started, 1);
});

// ---- real scenarios ------------------------------------------------------------------------------------------
const MISSIONS = ['m01_first_contact', 'm02_ransomed_trust', 'm03_ghost_in_the_machine', 'm04_critical_failure',
    'm05_insider_trading', 'm06_follow_the_money', 'm07_architects_gambit', 'm08_the_mole', 'm09_digital_archaeology',
    'm10_full_disclosure'];
const GALLERY = 'test_art_hold_camp_i';
const M01_GALLERY = 'test_art_m01_rooms';
const M01_SETS = ['camp_i', 'm01_reception', 'm01_it', 'm01_server', 'm01_break', 'm01_stores', 'm01_manager', 'm01_kevin', 'm01_maya'];
const M02_SETS = ['m02_security', 'm02_kim', 'm02_corridor', 'm02_ward_hall', 'm02_ward_vestibule', 'm02_ward_approach'];
// The missions that use held room art: the sets they ask for and how many of their rooms are switched.
const SWITCHED = {
    m01_first_contact: { sets: M01_SETS, rooms: 10, type: /^room_m01_\w+_art$/ },
    m02_ransomed_trust: { sets: M02_SETS, rooms: 6, type: /^room_m02_\w+_art$/ },
    m03_ghost_in_the_machine: { sets: ['m03_hall'], rooms: 1, type: /^room_zds_hall_art$/ },
    m05_insider_trading: { sets: ['m05_server', 'm05_corridor', 'm05_server_hall'], rooms: 3, type: /^room_(camp_k_qdc_hall|qdc_(server_hall|servers)_art)$/ },
    m06_follow_the_money: { sets: ['m06_server', 'm06_checkpoint'], rooms: 2, type: /^room_hce_(hall|servers)_art$/ },
    m10_full_disclosure: { sets: ['m10_security'], rooms: 1, type: /^room_m10_security_art$/ },
};
const skip = rubySync(['-e', 'require "json"'], { encoding: 'utf8' }).status !== 0 ? 'ruby is not available' : false;
let rendered = {};
if (!skip) {
    const RENDER = `$PROGRAM_NAME = 'x'
require 'json'
require 'erb'
require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
out = {}
${JSON.stringify([...MISSIONS, GALLERY, M01_GALLERY])}.each do |d|
  out[d] = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(File.join(${JSON.stringify(join(root, 'scenarios'))}, d, 'scenario.json.erb')), {}))
end
puts JSON.generate(out)`;
    const r = rubySync(['-e', RENDER], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, LANG: 'C.UTF-8' } });
    if (r.status !== 0) throw new Error('ruby render failed: ' + r.stderr.slice(0, 500));
    rendered = JSON.parse(r.stdout.trim().split('\n').pop());
}

// What the bootstrap keeps of a room for this purpose (game.rb filtered_scenario_for_bootstrap): type, doorStyle and
// the doors[] entries that carry a doorStyle; objects stay server-side until the room loads.
function bootstrapOf(sc) {
    const rooms = {};
    for (const [id, r] of Object.entries(sc.rooms || {})) {
        const b = {};
        if (r.type) b.type = r.type;
        if (r.doorStyle != null) b.doorStyle = r.doorStyle;
        const styled = (r.doors || []).filter(d => d && d.doorStyle != null);
        if (styled.length) b.doorStyles = styled.map(d => ({ connectedRoom: d.connectedRoom, direction: d.direction, doorStyle: d.doorStyle }));
        rooms[id] = b;
    }
    const { rooms: _r, ...top } = sc;
    return { ...top, rooms };
}

test(`${GALLERY}: the gallery queues exactly camp_i's files`, { skip }, () => {
    const sc = rendered[GALLERY];
    for (const view of [bootstrapOf(sc), sc]) {
        assert.deepEqual(art.artSetsForScenario(view), ['camp_i']);
        const scene = fakeScene();
        assert.deepEqual(art.queueForScenario(scene, view).sort(), setFiles('camp_i'));
        assert.deepEqual(art.queueForScenario(scene, view), [], 'a second call queues nothing');
    }
    assert.deepEqual(art.artSetsForRoom(sc.rooms.hall_one), ['camp_i']);
    assert.deepEqual(art.artSetsForRoom(sc.rooms.lobby), []);
});

test(`${M01_GALLERY}: the gallery queues exactly the m01 sets' files, each key once`, { skip }, () => {
    const view = bootstrapOf(rendered[M01_GALLERY]);
    assert.deepEqual(art.artSetsForScenario(view).sort(), [...M01_SETS].sort());
    const want = art.filesForSets(M01_SETS).map(f => f.key).sort();
    assert.deepEqual(art.queueForScenario(fakeScene(), view).sort(), want);
});

test('an m01 set is chosen by its room type only, not by a scenario that merely places one of its pictures', () => {
    for (const f of art.filesForSets(M01_SETS)) {
        if (f.kind !== 'image') continue;
        const sc = { rooms: { a: { type: 'room_office', objects: [{ type: f.key }] } }, startItemsInInventory: [{ type: 'notes', sprite: f.key }] };
        assert.deepEqual(art.artSetsForScenario(sc), [], f.key);
    }
});

// The matched door sheets: chosen by doorStyle, so a room can ask for them on top of its own art.
const DOOR_SET = 'lth_door_finishes';
const roomArtSets = (room) => art.artSetsForRoom(room).filter(id => id !== DOOR_SET);
const withDoors = (ids) => [...ids, DOOR_SET].sort();
const keysOf = (ids) => art.filesForSets(ids).map(f => f.key).sort();
const MATCHED_DOORS = ['m01_first_contact', 'm02_ransomed_trust', 'm03_ghost_in_the_machine', 'm04_critical_failure', 'm05_insider_trading', 'm06_follow_the_money', 'm07_architects_gambit', 'm08_the_mole', 'm09_digital_archaeology', 'm10_full_disclosure'];

for (const [m, { sets: roomSets, rooms, type }] of Object.entries(SWITCHED)) {
    const sets = MATCHED_DOORS.includes(m) ? [...roomSets, DOOR_SET] : roomSets;
    test(`${m}: asks for its ${rooms} switched rooms' sets and nothing else`, { skip }, () => {
        const sc = rendered[m];
        const want = art.filesForSets(sets).map(f => f.key).sort();
        // The bootstrap (types only) is what the game has when it queues the files.
        for (const view of [bootstrapOf(sc), sc]) {
            assert.deepEqual(art.artSetsForScenario(view).slice().sort(), sets.slice().sort());
            assert.deepEqual(art.queueForScenario(fakeScene(), view).sort(), want);
        }
        const switched = Object.entries(sc.rooms).filter(([, room]) => roomArtSets(room).length);
        assert.equal(switched.length, rooms);
        for (const [id, room] of switched) {
            assert.match(room.type, type, id);
            assert.equal(roomArtSets(room).length, 1, id);
        }
    });
}

test('m04_critical_failure: asks for its nine angled-wall sheets, by its room types, and nothing else', { skip }, () => {
    const sc = rendered.m04_critical_failure;
    const want = setFiles('m04_side_walls');
    assert.equal(want.length, 15);   // nine sheets, then the operations office's six clutter images
    // the bootstrap carries room types, so a game saved before the sheets existed asks for them too
    for (const view of [bootstrapOf(sc), sc]) {
        assert.deepEqual([...art.artSetsForScenario(view)].sort(), withDoors(['m04_side_walls']));
        assert.deepEqual(art.queueForScenario(fakeScene(), view).sort(), keysOf(withDoors(['m04_side_walls'])));
    }
    // chosen scenario-wide, so a room build asks for nothing more
    for (const [id, room] of Object.entries(sc.rooms)) assert.deepEqual(roomArtSets(room), [], id);
    // each map draws its room layer from a sheet the set loads, under the tileset's name
    for (const type of new Set(Object.values(sc.rooms).map((r) => r.type))) {
        const map = JSON.parse(readFileSync(join(assets, 'rooms', `${type}.json`), 'utf8'));
        const sheet = map.tilesets.find((t) => t.name === `${type}_sw`);
        assert.ok(sheet && want.includes(sheet.name), type);
        assert.equal(sheet.image, `../tiles/rooms/${type}_sw.png`);
    }
});

// m07 keeps its room type: room_pnw_scada.json itself carries the painted control room, so the set is chosen by `when`.
test('m07_architects_gambit: asks for the painted control room set by its room type, and nothing else', { skip }, () => {
    const sc = rendered.m07_architects_gambit;
    const want = setFiles('m07_scada');
    for (const view of [bootstrapOf(sc), sc]) {
        assert.deepEqual([...art.artSetsForScenario(view)].sort(), withDoors(['m07_scada']));
        assert.deepEqual(art.queueForScenario(fakeScene(), view).sort(), keysOf(withDoors(['m07_scada'])));
    }
    for (const [id, room] of Object.entries(sc.rooms)) assert.deepEqual(roomArtSets(room), [], id);
    // every held picture the map draws is a file of the set, under the key the engine asks for
    const map = JSON.parse(readFileSync(join(assets, 'rooms', 'room_pnw_scada.json'), 'utf8'));
    const held = [];
    for (const ts of map.tilesets) {
        if (ts.image?.includes('art_holding/')) held.push(ts.name);
        for (const tile of ts.tiles || []) if (tile.image?.includes('art_holding/')) held.push(basename(tile.image, '.png'));
    }
    assert.ok(held.includes('camp_d_scada_floor'), 'room_pnw_scada draws the painted floor');
    for (const key of held) assert.ok(want.includes(key), key);
});

// m08 keeps its room types: room_hq_ops, room_hq_intel and room_hq_interview carry the painted rooms, so the three
// sets are chosen by `when`.
test('m08_the_mole: asks for its three painted room sets by room type, and nothing else', { skip }, () => {
    const sc = rendered.m08_the_mole;
    const ids = ['m07_hq_ops', 'm08_intel', 'm08_interview'];
    const want = ids.flatMap((id) => setFiles(id)).sort();
    for (const view of [bootstrapOf(sc), sc]) {
        assert.deepEqual([...art.artSetsForScenario(view)].sort(), withDoors(ids));
        assert.deepEqual(art.queueForScenario(fakeScene(), view).sort(), keysOf(withDoors(ids)));
    }
    for (const [id, room] of Object.entries(sc.rooms)) assert.deepEqual(roomArtSets(room), [], id);
    // every held picture each map draws is a file of the sets, under the key the engine asks for
    for (const [type, floor] of [['room_hq_ops', 'camp_e_ops_floor'], ['room_hq_intel', 'camp_g_intel_floor'], ['room_hq_interview', 'camp_l_interview_floor']]) {
        const map = JSON.parse(readFileSync(join(assets, 'rooms', `${type}.json`), 'utf8'));
        const held = [];
        for (const ts of map.tilesets) {
            if (ts.image?.includes('art_holding/')) held.push(ts.name);
            for (const tile of ts.tiles || []) if (tile.image?.includes('art_holding/')) held.push(basename(tile.image, '.png'));
        }
        assert.ok(held.includes(floor), `${type} draws the painted floor`);
        for (const key of held) assert.ok(want.includes(key), `${type}: ${key}`);
    }
});

for (const m of MISSIONS.filter((x) => !SWITCHED[x] && x !== 'm04_critical_failure' && x !== 'm07_architects_gambit' && x !== 'm08_the_mole')) {
    if (MATCHED_DOORS.includes(m)) {
        test(`${m}: asks for the matched doors and no other held art`, { skip }, () => {
            const sc = rendered[m];
            assert.ok(sc?.rooms && Object.keys(sc.rooms).length, `${m} rendered no rooms`);
            for (const view of [bootstrapOf(sc), sc]) {
                assert.deepEqual(art.artSetsForScenario(view), [DOOR_SET]);
                assert.deepEqual(art.queueForScenario(fakeScene(), view).sort(), keysOf([DOOR_SET]));
            }
            for (const [id, room] of Object.entries(sc.rooms)) assert.deepEqual(roomArtSets(room), [], `${m} room ${id}`);
        });
        continue;
    }
    test(`${m}: requests no held art (bootstrap, full scenario and each room)`, { skip }, async () => {
        const sc = rendered[m];
        assert.ok(sc?.rooms && Object.keys(sc.rooms).length, `${m} rendered no rooms`);
        assert.deepEqual(art.artSetsForScenario(bootstrapOf(sc)), []);
        assert.deepEqual(art.artSetsForScenario(sc), []);
        const scene = fakeScene();
        assert.deepEqual(art.queueForScenario(scene, sc), []);
        for (const [id, room] of Object.entries(sc.rooms)) {
            assert.deepEqual(art.artSetsForRoom(room), [], `${m} room ${id}`);
            assert.deepEqual(await art.preloadRoom(room, { scene }), [], `${m} room ${id}`);
        }
        assert.deepEqual(scene.calls, []);
    });
}
