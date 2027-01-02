// Door style catalogue and resolver (systems/door-styles.js). Run with: node test/js/door-styles.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

globalThis.window = {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const src = readFileSync(join(js, 'systems/door-styles.js'), 'utf8');
const { resolveDoorStyle, normaliseDoorStyle, doorParts, doorOwner, createAnimations, DOOR_STYLES, TINT_RE, queueDoorStyleLoads, catalogueTextures, styleTextures, GAME_JS_DOOR_KEYS } =
    await import('../../public/break_escape/js/systems/door-styles.js');

const DEF = { style: 'default', tint: null };
const scen = (rooms, extra = {}) => ({ rooms, ...extra });

test('no Phaser or other import at top level, so node can load it', () => {
    assert.equal((src.match(/^\s*import\s/gm) || []).length, 0);
});

test('it registers window.DoorStyles for doors.js, door-gates.js and game.js', () => {
    for (const k of ['resolveDoorStyle', 'normaliseDoorStyle', 'doorParts', 'doorOwner', 'createAnimations']) {
        assert.equal(typeof window.DoorStyles[k], 'function', k);
    }
});

test('normalise: string and object forms, lower-cased tint, a bad tint is dropped', () => {
    assert.deepEqual(normaliseDoorStyle('sd2'), { style: 'sd2', tint: null });
    assert.deepEqual(normaliseDoorStyle({ style: 'sd2', tint: '#B8A890' }), { style: 'sd2', tint: '#b8a890' });
    assert.deepEqual(normaliseDoorStyle({ tint: '#7a6a8a' }), { style: 'default', tint: '#7a6a8a' });
    const warn = console.warn; const warnings = []; console.warn = (m) => warnings.push(m);
    try {
        for (const bad of ['red', '#fff', '#12345g', '7a6a8a', 12, '#1234567']) {
            assert.deepEqual(normaliseDoorStyle({ style: 'default', tint: bad }), DEF, String(bad));
        }
    } finally { console.warn = warn; }
    assert.equal(warnings.length, 6, 'each bad tint is warned about');
    for (const none of [null, undefined, '', 5, [], true]) assert.equal(normaliseDoorStyle(none), null);
    assert.ok(TINT_RE.test('#aBc123') && !TINT_RE.test('#abc'));
});

test('owner room: the south room for N/S, the east room for E/W', () => {
    assert.equal(doorOwner('a', 'b', 'north'), 'a');   // a's north door: b is north of a, so a is the south room
    assert.equal(doorOwner('a', 'b', 'south'), 'b');
    assert.equal(doorOwner('a', 'b', 'east'), 'b');    // b is east of a
    assert.equal(doorOwner('a', 'b', 'west'), 'a');
});

test('resolver rung 4: nothing set gives the default, with or without rooms', () => {
    assert.deepEqual(resolveDoorStyle(scen({ a: {}, b: {} }), 'a', 'b', 'north'), DEF);
    assert.deepEqual(resolveDoorStyle({}, 'a', 'b', 'east'), DEF);
    assert.deepEqual(resolveDoorStyle(null, 'a', 'b', 'east'), DEF);
});

test('resolver rung 3: the scenario doorStyle', () => {
    const s = scen({ a: {}, b: {} }, { doorStyle: 'sd2' });
    assert.deepEqual(resolveDoorStyle(s, 'a', 'b', 'north'), { style: 'sd2', tint: null });
    assert.deepEqual(resolveDoorStyle(s, 'a', 'b', 'east'), { style: 'sd2', tint: null });
});

test('resolver rung 2: the owner room beats the scenario, whichever side asks (N/S)', () => {
    // a south of b: a owns the N/S door between them
    const s = scen({ a: { doorStyle: 'sd2' }, b: { doorStyle: { style: 'x', tint: '#112233' } } }, { doorStyle: 'scen' });
    assert.deepEqual(resolveDoorStyle(s, 'a', 'b', 'north'), { style: 'sd2', tint: null });   // asked from a (south room)
    assert.deepEqual(resolveDoorStyle(s, 'b', 'a', 'south'), { style: 'sd2', tint: null });   // asked from b (north room): same
});

test('resolver rung 2: the owner room beats the scenario, whichever side asks (E/W)', () => {
    // b is east of a: b owns
    const s = scen({ a: { doorStyle: 'west_room' }, b: { doorStyle: { style: 'east_room', tint: '#aabbcc' } } }, { doorStyle: 'scen' });
    assert.deepEqual(resolveDoorStyle(s, 'a', 'b', 'east'), { style: 'east_room', tint: '#aabbcc' });
    assert.deepEqual(resolveDoorStyle(s, 'b', 'a', 'west'), { style: 'east_room', tint: '#aabbcc' });
});

test('a non-owner room doorStyle is ignored, so both sides always match', () => {
    const s = scen({ a: {}, b: { doorStyle: 'north_room' }, e: { doorStyle: 'east_room' }, w: { doorStyle: 'west_room' } });
    // a is the south room of a-b: b's style is not used, from either side
    assert.deepEqual(resolveDoorStyle(s, 'a', 'b', 'north'), DEF);
    assert.deepEqual(resolveDoorStyle(s, 'b', 'a', 'south'), DEF);
    // e is east of w: w's style is not used
    assert.deepEqual(resolveDoorStyle(s, 'w', 'e', 'east'), { style: 'east_room', tint: null });
    assert.deepEqual(resolveDoorStyle(scen({ w: { doorStyle: 'west_room' }, e: {} }), 'e', 'w', 'west'), DEF);
});

test('resolver rung 1: a doors[] entry beats room and scenario; both entries: the owner room wins', () => {
    const s = scen({
        a: { doorStyle: 'room_a', doors: [{ connectedRoom: 'b', direction: 'north', doorStyle: { style: 'entry_a', tint: '#010203' } }] },
        b: { doorStyle: 'room_b', doors: [{ connectedRoom: 'a', direction: 'south', doorStyle: 'entry_b' }] }
    }, { doorStyle: 'scen' });
    // N/S: a is the south room, so a's entry wins
    assert.deepEqual(resolveDoorStyle(s, 'a', 'b', 'north'), { style: 'entry_a', tint: '#010203' });
    assert.deepEqual(resolveDoorStyle(s, 'b', 'a', 'south'), { style: 'entry_a', tint: '#010203' });
    // only the non-owner has an entry: it still applies (the pair has one)
    const only = scen({ a: { doorStyle: 'room_a' }, b: { doors: [{ connectedRoom: 'a', direction: 'south', doorStyle: 'entry_b' }] } });
    assert.deepEqual(resolveDoorStyle(only, 'a', 'b', 'north'), { style: 'entry_b', tint: null });
});

test('E/W: both doors[] entries, the east room wins; an entry without doorStyle is skipped', () => {
    const s = scen({
        w: { doors: [{ connectedRoom: 'e', direction: 'east', doorStyle: 'west_entry' }] },
        e: { doors: [{ connectedRoom: 'w', direction: 'west', doorStyle: 'east_entry' }] }
    });
    assert.deepEqual(resolveDoorStyle(s, 'w', 'e', 'east'), { style: 'east_entry', tint: null });
    assert.deepEqual(resolveDoorStyle(s, 'e', 'w', 'west'), { style: 'east_entry', tint: null });
    const blank = scen({ w: {}, e: { doorStyle: 'room_e', doors: [{ connectedRoom: 'w', direction: 'west', locked: true }] } });
    assert.deepEqual(resolveDoorStyle(blank, 'w', 'e', 'east'), { style: 'room_e', tint: null });
});

test('a doors[] entry for another doorway or another direction does not match', () => {
    const s = scen({ a: { doors: [{ connectedRoom: 'c', direction: 'north', doorStyle: 'wrong' }, { connectedRoom: 'b', direction: 'east', doorStyle: 'wrong2' }] }, b: {}, c: {} });
    assert.deepEqual(resolveDoorStyle(s, 'a', 'b', 'north'), DEF);
});

test('default parts are today\'s keys and frames exactly (including 5 and 4)', () => {
    assert.deepEqual(doorParts(DEF, 'ns'), {
        closed: 'door_32', sheet: 'door_sheet', openAnim: 'door_open', topAnim: 'door_top',
        staticOpenFrame: 5, staticTopFrame: 4, style: 'default', tint: null
    });
    assert.deepEqual(doorParts(DEF, 'side'), {
        kind: 'flat', sheet: 'door_side_sheet_32', closedFrame: 0, openAnim: 'door_side_open', openFrame: 4,
        closed: 'door_side_sheet_32', style: 'default', tint: null
    });
    assert.deepEqual(doorParts(undefined, 'ns'), doorParts(DEF, 'ns'));
});

test('an unknown style id falls back to default parts but keeps a valid tint', () => {
    const p = doorParts({ style: 'no_such_style', tint: '#7a6a8a' }, 'ns');
    assert.equal(p.style, 'default');
    assert.equal(p.closed, 'door_32');
    assert.equal(p.tint, '#7a6a8a');
    assert.equal(doorParts('no_such_style', 'side').openAnim, 'door_side_open');
});

test('a style without an ns or side entry falls back to default for that axis', () => {
    DOOR_STYLES.sideonly = { side: { kind: 'flat', sheet: 'x_side', closedFrame: 2, openAnim: 'x_open', openFrame: 3 } };
    try {
        assert.equal(doorParts('sideonly', 'ns').closed, 'door_32');
        const s = doorParts('sideonly', 'side');
        assert.deepEqual([s.sheet, s.closed, s.closedFrame, s.openAnim, s.style], ['x_side', 'x_side', 2, 'x_open', 'sideonly']);
    } finally { delete DOOR_STYLES.sideonly; }
});

test('createAnimations builds the three default animations with unchanged names and frames', () => {
    const made = [];
    const scene = { anims: {
        generateFrameNumbers: (key, { start, end }) => ({ gen: key, start, end }),
        create: (cfg) => made.push(cfg)
    } };
    createAnimations(scene);
    // sd2 (S6a) adds its own after the three defaults; the lodge oak N/S door (E1) adds a pair. eh_lodge_sd2 shares both, so each is made once; eh_lodge_light (doors b) adds its own pair; eh_lodge_light_sd2 shares that pair and adds its light sloped swing. The stone, iron and plank doors add a pair each; their sloped twins reuse them and add a stone and an iron swing (plank_sd2 uses the stone-mapped leaf, so door_sd2_stone_open).
    assert.deepEqual(made.map(m => m.key), ['door_open', 'door_top', 'door_side_open', 'door_sd2_open', 'door_eh_lodge_open', 'door_eh_lodge_top', 'door_side_oak_open', 'door_eh_lodge_light_open', 'door_eh_lodge_light_top', 'door_sd2_light_open',
        'door_eh_lodge_stone_open', 'door_eh_lodge_stone_top', 'door_eh_lodge_iron_open', 'door_eh_lodge_iron_top', 'door_eh_lodge_plank_open', 'door_eh_lodge_plank_top', 'door_sd2_stone_open', 'door_sd2_iron_open', 'door_sd2_grey_open',
        'door_lth_office_open', 'door_lth_office_top', 'door_sd2_office_open', 'door_lth_office_side_open', 'door_lth_steel_open', 'door_lth_steel_top', 'door_sd2_steel_open', 'door_lth_steel_side_open', 'door_lth_wood_open', 'door_lth_wood_top', 'door_sd2_wood_open', 'door_lth_wood_side_open',
        'door_lth_secure_open', 'door_lth_secure_top', 'door_sd2_secure_open', 'door_lth_secure_side_open', 'door_eh_ship_open', 'door_eh_ship_top', 'door_eh_ship_side_open',
        'door_eh_gap_open', 'door_eh_gap_top', 'door_eh_gap_side_open', 'door_eh_gap_basin_open', 'door_eh_gap_basin_top', 'door_eh_gap_deck_side_open', 'door_eh_gap_j_open', 'door_eh_gap_j_top']);
    assert.deepEqual(made[9], { key: 'door_sd2_light_open', frames: { gen: 'door_sd2_leaf_light', start: 1, end: 4 }, frameRate: 8, repeat: 0 });
    assert.deepEqual(made[0], { key: 'door_open', frames: { gen: 'door_sheet', start: 0, end: 4 }, frameRate: 8, repeat: 0 });
    assert.deepEqual(made[1], { key: 'door_top', frames: [{ key: 'door_sheet', frame: 5 }], frameRate: 1, repeat: 0 });
    assert.deepEqual(made[2], { key: 'door_side_open', frames: { gen: 'door_side_sheet_32', start: 1, end: 4 }, frameRate: 8, repeat: 0 });
    assert.deepEqual(made[3], { key: 'door_sd2_open', frames: { gen: 'door_sd2_leaf', start: 1, end: 4 }, frameRate: 8, repeat: 0 });
    assert.deepEqual(made[4], { key: 'door_eh_lodge_open', frames: { gen: 'door_eh_lodge_ns', start: 0, end: 4 }, frameRate: 8, repeat: 0 });
    assert.deepEqual(made[5], { key: 'door_eh_lodge_top', frames: [{ key: 'door_eh_lodge_ns', frame: 5 }], frameRate: 1, repeat: 0 });
    assert.deepEqual(made[7], { key: 'door_eh_lodge_light_open', frames: { gen: 'door_eh_lodge_light_ns', start: 0, end: 4 }, frameRate: 8, repeat: 0 });
    assert.deepEqual(made[8], { key: 'door_eh_lodge_light_top', frames: [{ key: 'door_eh_lodge_light_ns', frame: 5 }], frameRate: 1, repeat: 0 });
});

// ---- validator: a bad tint warns (scripts/validate_scenario.rb check_door_styles) ----
import { spawnSync } from 'node:child_process';
import { rubySync } from './helpers/ruby-preload.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
function doorStyleIssues(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_door_styles(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('validator: good tints and no doorStyle give no warning', { skip }, () => {
    assert.deepEqual(doorStyleIssues({ rooms: { a: {} } }), []);
    assert.deepEqual(doorStyleIssues({
        doorStyle: { style: 'default', tint: '#B8A890' },
        rooms: { a: { doorStyle: 'default', doors: [{ connectedRoom: 'b', direction: 'north', doorStyle: { tint: '#7a6a8a' } }] } }
    }), []);
});

test('validator: a bad tint on the scenario, a room or a doors[] entry warns, naming where', { skip }, () => {
    const out = doorStyleIssues({
        doorStyle: { tint: 'purple' },
        rooms: { crypt: { doorStyle: { tint: '#abc' }, doors: [{ connectedRoom: 'nave', direction: 'east', doorStyle: { tint: 12 } }] } }
    });
    assert.equal(out.length, 3, out.join('\n'));
    assert.ok(out[0].includes("tint \"purple\" on the scenario is not #rrggbb; the engine ignores it"), out[0]);
    assert.ok(out[1].includes('on crypt is not #rrggbb'), out[1]);
    assert.ok(out[2].includes('on crypt (door to nave) is not #rrggbb'), out[2]);
    assert.ok(out.every(m => m.startsWith('⚠️ WARNING')), 'a warning, not an error');
});

test('doorStyles (the bootstrap form of doors[] entries) resolve like doors[] entries, on either side of the doorway', () => {
    const s = { rooms: {
        plum: { doorStyles: [{ connectedRoom: 'far', direction: 'south', doorStyle: { style: 'default', tint: '#3a8a6a' } }] },
        far: { doorStyle: { style: 'default', tint: '#c9a227' } }
    } };
    assert.equal(resolveDoorStyle(s, 'plum', 'far', 'south').tint, '#3a8a6a');
    assert.equal(resolveDoorStyle(s, 'far', 'plum', 'north').tint, '#3a8a6a');
    assert.equal(resolveDoorStyle(s, 'far', 'plum', 'west').tint, '#c9a227');
});

// ---- Eldritch Hacker lodge styles (slice E1) ----
test('eh_lodge_sd2.side deep-equals sd2.side (doors.js reads DOOR_STYLES.sd2.side for the cut profile and square)', () => {
    assert.deepEqual(DOOR_STYLES.eh_lodge_sd2.side, DOOR_STYLES.sd2.side);
    assert.equal(DOOR_STYLES.eh_lodge_sd2.side.kind, 'sloped');
});

test('eh_lodge_sd2.side is a literal one-line object at four-space style indent, not a reference (the Ruby validator scans the text)', () => {
    const chunk = src.match(/^    eh_lodge_sd2: \{\n([\s\S]*?)^    \}/m)?.[1] || '';
    assert.match(chunk, /^        side: \{ kind: 'sloped',[^\n]*\}$/m);
    assert.ok(!/DOOR_STYLES|sd2\.side/.test(chunk), 'no reference to another style');
});

test('the lodge styles resolve their parts: oak ns for both, flat oak side for eh_lodge, sloped side for eh_lodge_sd2', () => {
    const oak = { closed: 'door_eh_lodge_ns', sheet: 'door_eh_lodge_ns', openAnim: 'door_eh_lodge_open', topAnim: 'door_eh_lodge_top', staticOpenFrame: 5, staticTopFrame: 4 };
    for (const style of ['eh_lodge', 'eh_lodge_sd2']) {
        const ns = doorParts({ style, tint: '#445566' }, 'ns');
        assert.deepEqual(ns, { ...oak, style, tint: '#445566' });
    }
    const flat = doorParts('eh_lodge', 'side');
    assert.equal(flat.style, 'eh_lodge');
    assert.equal(flat.kind, 'flat');
    assert.equal(flat.closed, 'door_side_sheet_oak');
    assert.equal(flat.openAnim, 'door_side_oak_open');
    const sloped = doorParts('eh_lodge_sd2', 'side');
    assert.equal(sloped.kind, 'sloped');
    assert.equal(sloped.sheet, 'door_sd2_leaf');
    assert.equal(sloped.square, 'door_sd2_square');
    // the default and sd2 are untouched
    assert.equal(doorParts('default', 'ns').closed, 'door_32');
    assert.equal(doorParts('sd2', 'ns').closed, 'door_32');
});

/** Every texture of one style is loaded by game.js, queueDoorStyleLoads or (lazy) its art set, and is on disk. */
function assertStyleLoads(id, entry) {
    const tiles = join(js, '../assets/tiles');
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    for (const part of [entry.ns, entry.side]) {
        if (!part) continue;
        for (const key of [part.closed, part.sheet, part.leaf, part.square].filter(Boolean)) {
            const m = game.match(new RegExp(`this\\.load\\.(?:image|spritesheet)\\('${key}', '([^']+)'`));
            // the newer styles load through queueDoorStyleLoads, lazy ones through art-sets.js (both tiles/<key>.png)
            const queued = entry.lazy ? styleTextures(id) : catalogueTextures();
            const file = m ? m[1] : (queued.some(t => t.key === key) ? `tiles/${key}.png` : null);
            assert.ok(file, `${id}: neither game.js nor ${entry.lazy ? 'its art set' : 'queueDoorStyleLoads'} loads ${key}`);
            assert.ok(existsSync(join(tiles, '..', file.startsWith('tiles/') ? file : `tiles/${file}`)), `${id}: ${file} is missing`);
        }
    }
}

test('a lazy style passes the load check though catalogueTextures leaves its sheets out', () => {
    // make a style with a sheet of its own lazy for the length of the test
    const uses = (key) => Object.values(DOOR_STYLES).filter(e => [e.ns, e.side].some(p => p && [p.sheet, p.leaf, p.square].includes(key))).length;
    const found = Object.entries(DOOR_STYLES).find(([id, e]) => !e.lazy && styleTextures(id).some(t => uses(t.key) === 1));
    assert.ok(found, 'a style with a sheet no other style names');
    const [id, entry] = found;
    const own = styleTextures(id).find(t => uses(t.key) === 1).key;
    entry.lazy = true;
    try {
        assert.ok(!catalogueTextures().some(t => t.key === own));
        assertStyleLoads(id, entry);
    } finally { delete entry.lazy; }
});

test('every sheet path the catalogue names exists on disk and is loaded by game.js', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    for (const [id, entry] of Object.entries(DOOR_STYLES)) assertStyleLoads(id, entry);
    // preload must call the hook after the last older door load, or the new styles never load and fall back to default
    const lastLoad = game.lastIndexOf("this.load.spritesheet('door_eh_lodge_light_ns'");
    assert.ok(lastLoad > 0, 'the last older door load line is in game.js');
    assert.match(game.slice(lastLoad), /^[^\n]*\n\s*window\.queueDoorStyleLoads\?\.\(this\);/, 'game.js calls queueDoorStyleLoads right after the older door loads');
});

test('createAnimations registers each shared openAnim once, even with two styles that use it', () => {
    const made = [];
    createAnimations({ anims: { generateFrameNumbers: (k) => k, create: (c) => made.push(c.key) } });
    for (const k of ['door_sd2_open', 'door_eh_lodge_open', 'door_eh_lodge_top']) assert.equal(made.filter(m => m === k).length, 1, k);
});

test('doors.js reads DOOR_STYLES.sd2 in exactly the two known places (single-source sloped sheet; a second sloped sheet needs a per-style profile cache)', () => {
    const doors = readFileSync(join(js, 'systems/doors.js'), 'utf8');
    const hits = doors.split('\n').filter(l => /DOOR_STYLES\.sd2/.test(l) && !/^\s*(\/\/|\*)/.test(l));
    assert.equal(hits.length, 2, hits.join('\n'));
    assert.ok(hits.some(l => /cutProfile|const side = ds\.DOOR_STYLES\.sd2\.side/.test(l)));
});

// ---- light-base lodge door (doors b) ----
test('eh_lodge_light has its own light N/S sheet and the oak side; eh_lodge stays the oak default for the lodge', () => {
    const ns = doorParts({ style: 'eh_lodge_light', tint: '#82aaa2' }, 'ns');
    assert.deepEqual(ns, { closed: 'door_eh_lodge_light_ns', sheet: 'door_eh_lodge_light_ns', openAnim: 'door_eh_lodge_light_open', topAnim: 'door_eh_lodge_light_top', staticOpenFrame: 5, staticTopFrame: 4, style: 'eh_lodge_light', tint: '#82aaa2' });
    assert.equal(doorParts('eh_lodge_light', 'side').kind, 'flat');
    assert.equal(doorParts('eh_lodge_light', 'side').style, 'eh_lodge_light');
    assert.equal(doorParts('eh_lodge', 'ns').closed, 'door_eh_lodge_ns');
    assert.equal(DOOR_STYLES.eh_lodge_light.side.sheet, 'door_side_sheet_oak');
});

// ---- Light sloped lodge door (door-style flip after B5) ----
test('eh_lodge_light_sd2: ns is eh_lodge_light\'s, side is sd2\'s geometry on the light leaf and square', () => {
    assert.deepEqual(DOOR_STYLES.eh_lodge_light_sd2.ns, DOOR_STYLES.eh_lodge_light.ns);
    const textures = ['sheet', 'leaf', 'square', 'openAnim'];
    const strip = (side) => Object.fromEntries(Object.entries(side).filter(([k]) => !textures.includes(k)));
    assert.deepEqual(strip(DOOR_STYLES.eh_lodge_light_sd2.side), strip(DOOR_STYLES.sd2.side));
    const side = doorParts({ style: 'eh_lodge_light_sd2', tint: '#82aaa2' }, 'side');
    assert.equal(side.kind, 'sloped');
    assert.equal(side.sheet, 'door_sd2_leaf_light');
    assert.equal(side.leaf, 'door_sd2_leaf_light');
    assert.equal(side.square, 'door_sd2_square_light');
    assert.equal(side.openAnim, 'door_sd2_light_open');
    assert.equal(side.tint, '#82aaa2');
    assert.equal(doorParts('eh_lodge_light_sd2', 'ns').closed, 'door_eh_lodge_light_ns');
    // the existing lodge styles are untouched
    assert.deepEqual(DOOR_STYLES.eh_lodge_sd2.side, DOOR_STYLES.sd2.side);
    assert.equal(DOOR_STYLES.eh_lodge_light.side.sheet, 'door_side_sheet_oak');
});

test('eh_lodge_light_sd2.side is a literal one-line object at four-space style indent (the Ruby validator scans the text)', () => {
    const chunk = src.match(/^    eh_lodge_light_sd2: \{\n([\s\S]*?)^    \}/m)?.[1] || '';
    assert.match(chunk, /^        side: \{ kind: 'sloped',[^\n]*\}$/m);
    assert.ok(!/DOOR_STYLES|sd2\.side/.test(chunk), 'no reference to another style');
});

// ---- stone, iron and plank lodge doors (Slice B) ----
import { readPng, alphaOf } from './helpers/read-png.mjs';
const NEW_NS = { eh_lodge_stone: 'stone', eh_lodge_iron: 'iron', eh_lodge_plank: 'plank' };
const NEW_SD2 = { eh_lodge_stone_sd2: ['stone', 'door_sd2_leaf_stone', 'door_sd2_stone_open'], eh_lodge_iron_sd2: ['iron', 'door_sd2_leaf_iron', 'door_sd2_iron_open'], eh_lodge_plank_sd2: ['plank', 'door_sd2_leaf_stone', 'door_sd2_stone_open'] };

test('the stone, iron and plank N/S styles are each on its own sheet with its own open and top animations', () => {
    for (const [id, m] of Object.entries(NEW_NS)) {
        assert.equal(DOOR_STYLES[id].side, DOOR_STYLES.eh_lodge.side, id);
        assert.deepEqual(DOOR_STYLES[id].ns, { closed: `door_eh_lodge_${m}_ns`, sheet: `door_eh_lodge_${m}_ns`, openAnim: `door_eh_lodge_${m}_open`, topAnim: `door_eh_lodge_${m}_top`, staticOpenFrame: 5, staticTopFrame: 4 }, id);
        assert.equal(doorParts(id, 'side').kind, 'flat', `${id}: E/W is the flat oak door`);
    }
});

test('the _sd2 twins: ns is the N/S style\'s, side is sd2\'s geometry on the stone, iron or plank leaf and the stone square', () => {
    const textures = ['sheet', 'leaf', 'square', 'openAnim'];
    const strip = (side) => Object.fromEntries(Object.entries(side).filter(([k]) => !textures.includes(k)));
    for (const [id, [m, leafKey, anim]] of Object.entries(NEW_SD2)) {
        assert.deepEqual(DOOR_STYLES[id].ns, DOOR_STYLES[`eh_lodge_${m}`].ns, id);
        const side = DOOR_STYLES[id].side;
        assert.deepEqual(strip(side), strip(DOOR_STYLES.sd2.side), `${id}: slope, frames, cutClearCols and cutKeepCols are sd2's`);
        assert.deepEqual([side.sheet, side.leaf, side.square, side.openAnim], [leafKey, leafKey, 'door_sd2_square_stone', anim], id);
        assert.equal(doorParts({ style: id, tint: '#6a7a7a' }, 'side').kind, 'sloped');
    }
});

test('the new _sd2 sides are literal one-line objects at four-space style indent (the Ruby validator scans the text)', () => {
    for (const id of Object.keys(NEW_SD2)) {
        const chunk = src.match(new RegExp(`^    ${id}: \\{\\n([\\s\\S]*?)^    \\}`, 'm'))?.[1] || '';
        assert.match(chunk, /^        side: \{ kind: 'sloped',[^\n]*\}$/m, id);
        assert.ok(!/DOOR_STYLES|sd2\.side/.test(chunk), `${id}: no reference to another style`);
    }
});

test('the stone, iron and plank sheets are 6 frames and keep sd2\'s alpha masks (leaves 5 frames, squares 1)', () => {
    const tiles = join(js, '../assets/tiles');
    const sd2Leaf = alphaOf(readPng(join(tiles, 'door_sd2_leaf.png')));
    const sd2Square = alphaOf(readPng(join(tiles, 'door_sd2_square.png')));
    for (const m of ['stone', 'iron', 'plank']) {
        const ns = readPng(join(tiles, `door_eh_lodge_${m}_ns.png`));
        assert.deepEqual([ns.width, ns.height], [192, 64], `${m} ns sheet`);
    }
    for (const m of ['stone', 'iron']) {
        const leaf = readPng(join(tiles, `door_sd2_leaf_${m}.png`));
        assert.deepEqual([leaf.width, leaf.height], [160, 64], `${m} leaf`);
        assert.deepEqual(alphaOf(leaf), sd2Leaf, `${m} leaf alpha equals sd2's`);
    }
    const sq = readPng(join(tiles, 'door_sd2_square_stone.png'));
    assert.deepEqual([sq.width, sq.height], [32, 64]);
    assert.deepEqual(alphaOf(sq), sd2Square, 'stone square alpha equals sd2\'s');
});

test('C6 doorstep: all four leaf sheets share one alpha; frame 4 holds a pale step under every opening column and a light edge in column 15', () => {
    const tiles = join(js, '../assets/tiles');
    const names = ['door_sd2_leaf', 'door_sd2_leaf_light', 'door_sd2_leaf_stone', 'door_sd2_leaf_iron'];
    const sheets = names.map(n => readPng(join(tiles, `${n}.png`)));
    for (let i = 1; i < 4; i++) assert.deepEqual(alphaOf(sheets[i]), alphaOf(sheets[0]), `${names[i]} alpha equals the oak leaf's`);
    sheets.forEach((img, i) => {
        const at = (x, y) => { const k = (y * img.width + 128 + x) * 4; return Array.from(img.rgba.subarray(k, k + 4)); };
        const pale = (p) => p[3] === 255 && p[0] + p[1] + p[2] > 300;
        for (let x = 1; x <= 14; x++) {
            let lo = -1;
            for (let y = 0; y < 64; y++) if (at(x, y)[3] === 77) lo = y;
            assert.ok(lo > 0, `${names[i]} column ${x} keeps its see-through opening above the step`);
            for (let y = lo + 1; y <= lo + 7; y++) assert.ok(pale(at(x, y)), `${names[i]} column ${x} row ${y} is step`);
            assert.ok(!pale(at(x, lo + 8)) && at(x, lo + 8)[3] === 255, `${names[i]} column ${x}: the outline under the step`);
        }
        for (let y = 20; y <= 45; y++) assert.ok(pale(at(15, y)), `${names[i]} column 15 row ${y} is edge or step`);
    });
});

function fakeLoadScene(loaded = []) {
    const have = new Set(loaded); const calls = [];
    return { calls, textures: { exists: (k) => have.has(k) }, load: {
        spritesheet: (key, url, cfg) => calls.push({ type: 'spritesheet', key, url, cfg }),
        image: (key, url) => calls.push({ type: 'image', key, url })
    } };
}

test('queueDoorStyleLoads queues only the keys not yet loaded, with the 32x64 frame size, and a second call queues nothing', () => {
    const scene = fakeLoadScene();
    const first = queueDoorStyleLoads(scene);
    assert.deepEqual(first.sort(), ['door_eh_lodge_iron_ns', 'door_eh_lodge_plank_ns', 'door_eh_lodge_stone_ns', 'door_sd2_leaf_grey', 'door_sd2_leaf_iron', 'door_sd2_leaf_stone', 'door_sd2_square_grey', 'door_sd2_square_stone', 'door_side_sheet_oak']);
    assert.equal(scene.calls.length, 9);
    const sheet = scene.calls.find(c => c.key === 'door_eh_lodge_stone_ns');
    assert.deepEqual(sheet, { type: 'spritesheet', key: 'door_eh_lodge_stone_ns', url: 'tiles/door_eh_lodge_stone_ns.png', cfg: { frameWidth: 32, frameHeight: 64 } });
    assert.deepEqual(scene.calls.find(c => c.key === 'door_sd2_square_stone'), { type: 'image', key: 'door_sd2_square_stone', url: 'tiles/door_sd2_square_stone.png' });
    assert.deepEqual(queueDoorStyleLoads(scene), []);
    assert.equal(scene.calls.length, 9, 'the second call queued nothing');
});

test('real preload: older keys pending in the loader (not yet textures) are never queued again, only the catalogue keys are', () => {
    const older = ['door_sheet', 'door_side_sheet_32', 'door_sd2_leaf', 'door_sd2_square', 'door_sd2_leaf_light', 'door_sd2_square_light', 'door_eh_lodge_ns', 'door_eh_lodge_light_ns'];
    const scene = fakeLoadScene();
    scene.load.list = { entries: older.map(key => ({ key })) };
    assert.deepEqual(queueDoorStyleLoads(scene).sort(), ['door_eh_lodge_iron_ns', 'door_eh_lodge_plank_ns', 'door_eh_lodge_stone_ns', 'door_sd2_leaf_grey', 'door_sd2_leaf_iron', 'door_sd2_leaf_stone', 'door_sd2_square_grey', 'door_sd2_square_stone', 'door_side_sheet_oak']);
    assert.ok(!scene.calls.some(c => older.includes(c.key)), 'no older key was queued');
});

test('catalogueTextures leaves out the keys game.js loads itself (GAME_JS_DOOR_KEYS), even with nothing pending', () => {
    const keys = catalogueTextures().map(t => t.key);
    for (const k of GAME_JS_DOOR_KEYS) assert.ok(!keys.includes(k), `${k} is game.js's`);
    assert.equal(keys.length, 9);
});

test('queueDoorStyleLoads skips a key already waiting in the loader list, and does nothing for a scene without a loader', () => {
    const scene = fakeLoadScene();
    scene.load.list = { entries: [{ key: 'door_eh_lodge_stone_ns' }] };
    assert.ok(!queueDoorStyleLoads(scene).includes('door_eh_lodge_stone_ns'));
    assert.deepEqual(queueDoorStyleLoads({}), []);
    assert.equal(typeof window.queueDoorStyleLoads, 'function', 'game.js reaches it through window');
});

test('createAnimations skips a style whose sheet failed to load (no animation on a missing texture)', () => {
    const made = [];
    const missing = new Set(['door_eh_lodge_iron_ns', 'door_sd2_leaf_iron']);
    createAnimations({ textures: { exists: (k) => !missing.has(k) }, anims: { generateFrameNumbers: (k) => k, create: (c) => made.push(c.key) } });
    assert.ok(!made.includes('door_eh_lodge_iron_open') && !made.includes('door_eh_lodge_iron_top') && !made.includes('door_sd2_iron_open'));
    assert.ok(made.includes('door_eh_lodge_stone_open') && made.includes('door_sd2_stone_open') && made.includes('door_open'));
});

// ---- the sloped door's frame-top band and lintel (pure helpers, reached through window.DoorStyles as doors.js does) ----
const KEEP = [[20, 31]];
// doorY 80: the leaf frame starts at world row 32, so frame rows 8-13 (the top) are world rows 40-45 and frame rows
// 40-43 (the near-end bar) are world rows 72-75
const TOP = [
    [20, 40, 12, 1, 'a'],
    [20, 41, 12, 1, 'a'], [21, 41, 10, 1, 'h'],
    [20, 42, 12, 1, 'a'], [21, 42, 10, 1, 'c'],
    [20, 43, 12, 1, 'a'], [21, 43, 10, 1, 'c'],
    [20, 44, 12, 1, 'a'], [21, 44, 10, 1, 'b'],
    [20, 45, 12, 1, 'a']
];
const BAR = [
    [20, 72, 12, 1, 'a'],
    [20, 73, 12, 1, 'a'], [21, 73, 10, 1, 'h'],
    [20, 74, 12, 1, 'a'], [21, 74, 10, 1, 'c'],
    [20, 75, 12, 1, 'a']
];
const BAND = [...TOP, ...BAR];

test('frameTopRects: frame rows 8-13 and the near-end bar (rows 40-43) across the cap columns, end columns outline', () => {
    assert.deepEqual(window.DoorStyles.SD2_FRAME_TOP_ROWS, ['a', 'h', 'c', 'c', 'b', 'a']);
    assert.deepEqual(window.DoorStyles.SD2_FRAME_BOTTOM_ROWS, ['a', 'h', 'c', 'a']);
    assert.deepEqual(window.DoorStyles.frameTopRects(0, 320, [80], KEEP), BAND);
    assert.deepEqual(window.DoorStyles.frameTopRects(32, 288, [80], KEEP), BAND.map(([x, y, w, h, t]) => [x, y - 32, w, h, t]), 'relative to the canvas top');
    assert.deepEqual(window.DoorStyles.frameTopRects(0, 320, [80], [[22, 23]]).map(r => r[4]), Array(10).fill('a'), 'two columns are all end columns');
});

test('frameTopRects: two doorways on one column each get a band; rows outside the canvas and no kept columns give nothing', () => {
    const { frameTopRects } = window.DoorStyles;
    assert.deepEqual(frameTopRects(0, 320, [80, 240], KEEP), [...BAND, ...BAND.map(([x, y, w, h, t]) => [x, y + 160, w, h, t])]);
    assert.deepEqual(frameTopRects(44, 100, [80], KEEP).slice(0, 3).map(r => [r[1], r[4]]), [[0, 'a'], [0, 'b'], [1, 'a']], 'clipped at the top');
    assert.deepEqual(frameTopRects(0, 43, [80], KEEP), TOP.slice(0, 5), 'clipped at the bottom');
    assert.deepEqual(frameTopRects(0, 74, [80], KEEP), [...TOP, ...BAR.slice(0, 3)], 'the bar clipped at the bottom');
    assert.deepEqual(frameTopRects(0, 320, [80], []), []);
    assert.deepEqual(frameTopRects(0, 320, [80], undefined), []);
});

test('frameTopTones: outline at the block\'s top row, shade one row down, face three rows down; light edge and mid derived', () => {
    const seen = [];
    const oak = { 12: [10, 7, 5, 255], 13: [27, 18, 13, 255], 15: [92, 66, 49, 255] };
    const t = window.DoorStyles.frameTopTones((x, y) => { seen.push([x, y]); return oak[y]; });
    assert.deepEqual(seen, [[22, 12], [22, 13], [22, 15]]);
    assert.deepEqual(t, { a: [10, 7, 5, 255], b: [27, 18, 13, 255], c: [92, 66, 49, 255], h: [146, 105, 78, 255], m: [76, 54, 40, 255] });
    assert.deepEqual(window.DoorStyles.frameTopTones(() => [200, 100, 50, 128]).h, [255, 159, 80, 128], 'light edge clamped at 255, alpha kept');
});

test('frameJambRects: frame rows 14-39, columns 20/21/30/31 as a m m a; no kept columns gives none', () => {
    const { frameJambRects } = window.DoorStyles;
    const r = frameJambRects(0, 320, [80], KEEP);
    assert.equal(r.length, 26 * 4);
    assert.deepEqual(r.slice(0, 4), [[20, 46, 1, 1, 'a'], [21, 46, 1, 1, 'm'], [30, 46, 1, 1, 'm'], [31, 46, 1, 1, 'a']], 'frame row 14 (world 46)');
    assert.deepEqual([...new Set(r.map(x => x[1]))], Array.from({ length: 26 }, (_, i) => 46 + i), 'world rows 46-71 (frame rows 14-39)');
    assert.deepEqual(frameJambRects(40, 10, [80], KEEP).map(x => x[1]), [6, 6, 6, 6, 7, 7, 7, 7, 8, 8, 8, 8, 9, 9, 9, 9], 'clipped to the canvas, relative to its top');
    assert.deepEqual(frameJambRects(0, 320, [80], []), []);
    assert.deepEqual(frameJambRects(0, 320, [80], undefined), []);
});

test('tintTone: multiply and floor per channel, alpha kept; no tint returns the tone', () => {
    const { tintTone } = window.DoorStyles;
    assert.deepEqual(tintTone([3, 200, 255, 128], '#808080'), [1, 100, 128, 128]);
    assert.deepEqual(tintTone([200, 200, 200, 255], '#ff8000'), [200, 100, 0, 255], 'channel by channel');
    const tone = [1, 2, 3, 4];
    assert.equal(tintTone(tone, null), tone);
});

test('lintelRect: the square block\'s columns and rows in world px', () => {
    assert.deepEqual(window.DoorStyles.lintelRect(336, 80), { x: 342, y: 44, w: 8, h: 32 });
    assert.deepEqual(window.DoorStyles.lintelRect(336, 80, undefined, KEEP), { x: 336 - 16 + 20, y: 80 - 40, w: 12, h: 36 }, 'with the kept columns: frame rows 8-43');
});

test('only the opaque eh_gap N/S doorways carry underPlayer', () => {
    const flagged = [];
    for (const [id, entry] of Object.entries(DOOR_STYLES)) {
        for (const axis of ['ns', 'side']) if (entry[axis]?.underPlayer) flagged.push(`${id}.${axis}`);
    }
    assert.deepEqual(flagged, ['eh_gap.ns', 'eh_gap_basin.ns', 'eh_gap_j.ns']);
});
