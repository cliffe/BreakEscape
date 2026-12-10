// A far tap on a door: walkToDoor (core/game.js) arms createPendingTapUse with the door deps below, so the
// door opens once the walk ends in DOOR_INTERACTION_RANGE (sprite centres, as doors.js handleDoorInteraction).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPendingTapUse } from '../../public/break_escape/js/systems/tap-pick.js';

const RANGE = 64;
function rig(door) {
    const st = { player: { x: 125, y: 48 }, moving: true, used: [], blocked: 0, short: 0 };
    const pend = createPendingTapUse({
        inReach: (d) => Math.hypot(d.x - st.player.x, d.y - st.player.y) <= RANGE,
        isMoving: () => st.moving,
        use: (d) => st.used.push(d),
        alive: (d) => !!d && d.active !== false && !!d.doorProperties && !d.doorProperties.open,
        feet: () => ({ x: st.player.x, y: st.player.y + 37 }),
        onBlocked: () => { st.blocked++; },
        onStoppedShort: () => { st.short++; }
    });
    return { st, pend, door };
}
const mkDoor = () => ({ x: 304, y: 80, active: true, doorProperties: { direction: 'east', open: false } });

test('the walk ends 36px short of the door in reach: the door is opened without a second tap', () => {
    const { st, pend, door } = rig(mkDoor());
    pend.arm(door, 0);
    st.player.x = 200; pend.update(100);
    assert.equal(st.used.length, 0, 'still walking');
    st.player = { x: 268, y: 49 }; st.moving = false; pend.update(200);
    assert.deepEqual(st.used, [door]);
    assert.equal(pend.get(), null);
});

test('a walk that stops out of reach is dropped with the stopped-short message, nothing opened', () => {
    const { st, pend, door } = rig(mkDoor());
    pend.arm(door, 0);
    st.player = { x: 150, y: 49 }; st.moving = false; pend.update(100);
    pend.update(1200);
    assert.equal(st.used.length, 0);
    assert.equal(st.short, 1);
});

test('a door that opens on the way (an NPC went through) is not interacted with', () => {
    const { st, pend, door } = rig(mkDoor());
    pend.arm(door, 0);
    door.doorProperties.open = true;
    st.player = { x: 268, y: 49 }; st.moving = false; pend.update(200);
    assert.equal(st.used.length, 0);
});

test('a new tap (clear) drops it', () => {
    const { st, pend, door } = rig(mkDoor());
    pend.arm(door, 0); pend.clear();
    st.player = { x: 268, y: 49 }; st.moving = false; pend.update(200);
    assert.equal(st.used.length, 0);
});
