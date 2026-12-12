// Receptacles ("Put in <label>", ca16 desk boxes): which receptacles are in reach of the
// player for an item, nearest first. Run with: node test/js/receptacle-drop.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const { receptaclesInRange, receptacleOf } = await import(pathToFileURL(join(js, 'systems/receptacle-drop.js')).href);

// A 32x32 sprite centred at (cx, cy)
const rec = (id, cx, cy, receptacle, extra = {}) => ({
    x: cx, y: cy, displayWidth: 32, displayHeight: 32, active: true, visible: true,
    scenarioData: { id, receptacle, ...extra }
});
const at = (x, y) => ({ x, y });
const ids = (l) => l.map(r => r.id);

test('nearest first; two in range are both returned in order', () => {
    const room = { far: rec('far', 150, 100, { label: 'Far' }), near: rec('near', 120, 100, { label: 'Near' }) };
    assert.deepEqual(ids(receptaclesInRange(room, at(100, 100), null)), ['near', 'far']);
});

test('ties are broken by id', () => {
    const room = { b: rec('b', 140, 100, { label: 'B' }), a: rec('a', 60, 100, { label: 'A' }) };
    assert.deepEqual(ids(receptaclesInRange(room, at(100, 100), null)), ['a', 'b']);
});

test('radius edge: measured from the drawn rectangle, default 1.25 tiles (40px)', () => {
    // rect spans x 184..216 around centre 200; feet at 144 are exactly 40 away
    const room = { r: rec('r', 200, 100, { label: 'R' }) };
    assert.deepEqual(ids(receptaclesInRange(room, at(144, 100), null)), ['r']);
    assert.deepEqual(receptaclesInRange(room, at(143, 100), null), []);
    const wide = { r: rec('r', 200, 100, { label: 'R', radius: 3 }) };
    assert.deepEqual(ids(receptaclesInRange(wide, at(100, 100), null)), ['r']);
});

test('an explicit radius is authoritative: the near-miss minimum widens only receptacles without one', () => {
    const room = { small: rec('small', 200, 100, { label: 'S', radius: 1 }), plain: rec('plain', 400, 100, { label: 'P' }) };
    // 80px from each rect edge: inside a 3 tile (96px) minimum, outside 1 tile (32px)
    assert.deepEqual(ids(receptaclesInRange(room, at(104, 100), null, 0, 3)), []);
    assert.deepEqual(ids(receptaclesInRange(room, at(304, 100), null, 0, 3)), ['plain']);
    assert.deepEqual(ids(receptaclesInRange(room, at(160, 100), null, 0, 3)), ['small'], '24px from the edge, inside its own 32px');
    assert.deepEqual(ids(receptaclesInRange({ big: rec('big', 200, 100, { label: 'B', radius: 6 }) }, at(20, 100), null, 0, 3)), ['big'], 'a bigger own radius still reaches');
});

test('accepts filters by needsTag; no accepts takes any item', () => {
    const room = {
        only: rec('only', 100, 100, { label: 'Only', accepts: ['ca16_desk_item'] }),
        any: rec('any', 110, 100, { label: 'Any' })
    };
    assert.deepEqual(ids(receptaclesInRange(room, at(100, 100), 'ca16_desk_item')), ['any', 'only']);
    assert.deepEqual(ids(receptaclesInRange(room, at(100, 100), 'other')), ['any']);
    assert.deepEqual(ids(receptaclesInRange(room, at(100, 100), null)), ['any']);
});

test('hidden, inactive or removed receptacles are ignored; so are objects with none', () => {
    const room = {
        hidden: { ...rec('hidden', 100, 100, { label: 'H' }), visible: false },
        off: { ...rec('off', 100, 100, { label: 'O' }), active: false },
        dataOff: rec('dataOff', 100, 100, { label: 'D' }, { active: false }),
        gone: { ...rec('gone', 100, 100, { label: 'G' }), active: false, scene: undefined },
        plain: rec('plain', 100, 100, undefined),
        bad: rec('bad', 100, 100, { label: '  ' }),
        ok: rec('ok', 100, 100, { label: 'Ok' })
    };
    assert.deepEqual(ids(receptaclesInRange(room, at(100, 100), null)), ['ok']);
});

test('another room is simply not passed in; empty and missing inputs give []', () => {
    assert.deepEqual(receptaclesInRange({}, at(0, 0), null), []);
    assert.deepEqual(receptaclesInRange(null, at(0, 0), null), []);
    assert.deepEqual(receptaclesInRange({ a: rec('a', 0, 0, { label: 'A' }) }, null, null), []);
    assert.equal(receptacleOf({ scenarioData: {} }), null);
});
