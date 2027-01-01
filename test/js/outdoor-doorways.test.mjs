// Outdoor doorways (outdoorLoadAhead): which doorways load the area beyond early, and which open by themselves.
// Run with: node test/js/outdoor-doorways.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as outdoorRoomsLib from '../../public/break_escape/js/systems/outdoor-rooms.js';
import { isLeaflessDoorway } from '../../public/break_escape/js/systems/door-styles.js';

const { doorwayPreviewTarget, DOORWAY_PREVIEW_CAP } = outdoorRoomsLib;
const out = (extra = {}) => ({ outdoor: { openSides: ['east'] }, ...extra });
const scenarioRooms = { a: out(), b: out(), hall: {}, step: out({ secondStep: { kind: 'code' } }) };
const prop = (to, extra = {}) => ({ roomId: 'a', connectedRoom: to, direction: 'south', locked: false, ...extra });

test('a plain doorway between two outdoor areas is a target', () => {
    assert.equal(doorwayPreviewTarget(scenarioRooms, 'a', prop('b'), false), 'b');
});

test('indoor, locked, gated, open and second-step doorways are not targets', () => {
    const no = (from, p, gate = false) => assert.equal(doorwayPreviewTarget(scenarioRooms, from, p, gate), null);
    no('a', prop('hall'));
    no('hall', prop('b'));
    no('a', prop('nowhere'));
    no('a', prop('b', { locked: true }));
    no('a', prop('b', { locked: undefined }));
    no('a', prop('b', { open: true }));
    no('a', prop('b', { gate: {} }));
    no('a', prop('b'), true);
    no('a', prop('step'));
    no('a', undefined);
});

test('leafless doorways are the eh_gap styles, on the axes they have', () => {
    assert.equal(isLeaflessDoorway('eh_gap', 'ns'), true);
    assert.equal(isLeaflessDoorway('eh_gap', 'side'), true);
    assert.equal(isLeaflessDoorway({ style: 'eh_gap_j' }, 'ns'), true);
    assert.equal(isLeaflessDoorway('eh_gap_deck', 'side'), true);
    assert.equal(isLeaflessDoorway('eh_gap_basin', 'side'), false);
    assert.equal(isLeaflessDoorway('default', 'ns'), false);
    assert.equal(isLeaflessDoorway('eh_ship', 'ns'), false);
    assert.equal(isLeaflessDoorway(null, 'ns'), false);
});

// previewOutdoorDoorways lives in core/rooms.js, which cannot be imported in node: take its source
const roomsSource = readFileSync(new URL('../../public/break_escape/js/core/rooms.js', import.meta.url), 'utf8');
const fnStart = roomsSource.indexOf('function previewOutdoorDoorways(');
const fnSource = roomsSource.slice(fnStart, roomsSource.indexOf('\n}\n', fnStart) + 2);

function stub({ setting = true, doors } = {}) {
    const rooms = { a: { buildComplete: true } };
    const calls = { loads: [], opened: [], woken: [] };
    const ids = doors.map(d => d.to);
    const sprites = doors.map(d => ({
        active: true,
        doorProperties: { roomId: 'a', connectedRoom: d.to, direction: 'south', locked: false, doorStyle: d.style || null }
    }));
    rooms.a.doorSprites = sprites;
    const window = {
        gameScenario: {
            startRoom: 'a',
            ...(setting ? { outdoorLoadAhead: true } : {}),
            rooms: Object.fromEntries(['a', ...ids].map(id => [id, out()]))
        },
        roomPreload: { enabled: () => true, routeBudgetOpen: () => true },
        roomDormancy: { isDormant: () => false, wake: (id) => calls.woken.push(id) },
        DoorStyles: { isLeaflessDoorway },
        openLeaflessDoorway: (s) => calls.opened.push(s.doorProperties.connectedRoom),
        loadRoom: (id, opts) => {
            calls.loads.push([id, opts]);
            rooms[id] = { buildComplete: true };
            return Promise.resolve();
        }
    };
    const fn = new Function('window', 'rooms', 'outdoorRoomsLib', `${fnSource}; return previewOutdoorDoorways;`)(window, rooms, outdoorRoomsLib);
    return { run: () => fn('a'), calls, window, sprites, rooms };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
const four = [{ to: 'b' }, { to: 'c', style: 'eh_gap' }, { to: 'd' }, { to: 'e', style: 'eh_gap' }];

test('at most the cap is previewed, and only the leafless doorway among them opens', async () => {
    const s = stub({ doors: four });
    s.run();
    await settle();
    assert.equal(DOORWAY_PREVIEW_CAP, 3);
    assert.deepEqual(s.calls.loads, ['b', 'c', 'd'].map(id => [id, { preview: true }]));
    assert.deepEqual(s.calls.woken, ['c']);
    assert.deepEqual(s.calls.opened, ['c']);
});

test('without the setting nothing is loaded or opened', async () => {
    const s = stub({ setting: false, doors: four });
    s.run();
    await settle();
    assert.deepEqual(s.calls, { loads: [], opened: [], woken: [] });
});

test('no gap opens once the player has left, has tapped it, or the build failed', async () => {
    const gap = [{ to: 'c', style: 'eh_gap' }];
    const left = stub({ doors: gap });
    left.run();
    left.window.currentPlayerRoom = 'elsewhere';
    const tapped = stub({ doors: gap });
    tapped.sprites[0].playerTappedAt = Date.now();
    tapped.run();
    const failed = stub({ doors: gap });
    failed.window.loadRoom = () => { failed.rooms.c = { buildFailed: true }; return Promise.resolve(); };
    failed.run();
    const refused = stub({ doors: gap });
    refused.window.loadRoom = () => Promise.resolve();   // a quiet 403 or a failed fetch: no room
    refused.run();
    await settle();
    for (const s of [left, tapped, failed, refused]) {
        assert.deepEqual(s.calls.opened, []);
        assert.deepEqual(s.calls.woken, []);
    }
});

test('openDoor with auto sends no door_opened', () => {
    const doors = readFileSync(new URL('../../public/break_escape/js/systems/doors.js', import.meta.url), 'utf8');
    assert.match(doors, /openDoor\(doorSprite, \{ auto: true \}\)/);
    assert.match(doors, /else if \(opts\?\.auto\) \{[\s\S]{0,300}outdoor_join_opened[\s\S]{0,300}else if \(window\.eventDispatcher\) \{/);
});
