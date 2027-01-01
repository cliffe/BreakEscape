// "Door opened with <card>" is said only once the room behind the door has loaded.
// Run with: node test/js/door-card-message-waits-for-room.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { waitForRoomReady } from '../../public/break_escape/js/systems/room-ready.js';

const src = (f) => readFileSync(new URL(`../../public/break_escape/js/systems/${f}`, import.meta.url), 'utf8');
const body = src('doors.js').match(/window\.whenDoorRoomShown = [\s\S]*?\n};\n/)[0];
const make = (window, opts) => {
    new Function('window', 'waitForRoomReady', body)(window, (get, p) => waitForRoomReady(get, p, opts));
    return window.whenDoorRoomShown;
};
const door = { doorProperties: { connectedRoom: 'lab' } };

test('a loaded room says it at once', () => {
    let said = 0;
    make({ rooms: { lab: { doorSprites: [] } } })(door, () => said++);
    assert.equal(said, 1);
});

test('a room still loading says it when it arrives', async () => {
    const window = { rooms: {} };
    let said = 0;
    const done = make(window, { pollMs: 2 })(door, () => said++);
    assert.equal(said, 0);
    setTimeout(() => { window.rooms.lab = { doorSprites: [] }; }, 10);
    await done;
    assert.equal(said, 1);
});

test('a room that never loads says nothing', async () => {
    let said = 0;
    await make({ rooms: {} }, { timeoutMs: 20, pollMs: 2 })(door, () => said++);
    assert.equal(said, 0);
});

test('the card swipe line goes through the wait', () => {
    assert.match(src('unlock-system.js'), /window\.whenDoorRoomShown\(lockable, sayOpened\)/);
});
