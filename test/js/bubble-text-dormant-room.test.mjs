// A speech bubble's text sits in a container, so its x, y are relative to the bubble. Room dormancy
// must not read them as a world point: on the lodge terrace the text's offset (-71, -31) fell in a
// previewed (dormant) room, the text got a camera filter and the bubble drew as a white box.
// Run with: node test/js/bubble-text-dormant-room.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const { createRoomDormancy } = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/room-dormancy.js')).href);

function rig() {
    const handlers = {};
    const events = { on: (k, f) => { (handlers[k] ||= []).push(f); } };
    const game = { cameras: { main: { id: 1 } }, sys: { events }, children: { list: [] } };
    // The library (dormant) owns everything left of x 0; the terrace (awake) the rest
    const win = {
        game,
        rooms: { lodge_library: {}, lodge_terrace: {} },
        roomOwnsPoint: (id, x) => (id === 'lodge_library' ? x < 0 : x >= 0),
    };
    const d = createRoomDormancy({ win });
    d.beginBuild('lodge_library');
    d.endBuild?.('lodge_library');
    const added = (obj) => (handlers.addedtoscene || []).forEach(f => f(obj));
    return { d, added };
}

const obj = (x, y, extra = {}) => ({ x, y, active: true, cameraFilter: 0, scrollFactorX: 1, scrollFactorY: 1, ...extra });

test('a bubble text inside a container is never hidden for a dormant room', () => {
    const { d, added } = rig();
    assert.ok(d.isDormant('lodge_library'), 'the library is dormant');
    const box = obj(800, -240);                                  // over the NPC, on the terrace
    const text = obj(-71, -31, { parentContainer: box });       // local offset, "in" the library
    added(text); added(box);
    d.sweep();
    assert.equal(text.cameraFilter, 0, 'text keeps drawing');
    assert.equal(d.isFiltered(text), false);
    assert.equal(box.cameraFilter, 0, 'the bubble over the terrace stays');
});

test('a top-level object in a dormant room is still hidden', () => {
    const { d, added } = rig();
    const prop = obj(-71, -31);
    added(prop);
    d.sweep();
    assert.equal(d.isFiltered(prop), true);
    assert.equal(prop.cameraFilter & 1, 1);
});
