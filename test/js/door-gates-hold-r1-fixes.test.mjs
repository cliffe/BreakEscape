// E-Gate gate-hold review R1 fixes (GATEHOLD_R1): the side check is local (B1), scripted walkers
// are outside the hold (M1), side memory follows the centre line (m1), put-back re-syncs the body
// (m2), the put-back log is rate-limited (m3), and the check works on a side (east/west) door (m5).
// door-gates.js is loaded by data URL, so it keeps no static imports but the phaser-alive helper (helpers/phaser-alive-fs.mjs).
// Run with: NODE_PATH=<repo>/node_modules node test/js/door-gates-hold-r1-fixes.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = globalThis.window || {};
window.seating = undefined;
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
const { NPCBehavior } = await import('../../public/break_escape/js/systems/npc-behavior.js');

const NEAR = { x: 100, y: 150 };   // within openRadius (56) of the north gate centre (100, 100)
const BODY_OFF = 31;               // body centre sits this far below the sprite origin
let logs = 0;
const quiet = (fn) => {
    const l = console.log, w = console.warn;
    console.log = () => { logs++; }; console.warn = () => {};
    try { return fn(); } finally { console.log = l; console.warn = w; }
};

// A north gate (doorway rect x 84..116, y 68..132), a plain walker whose body models the Phaser 3.60
// reset pitfall: reset() puts the centre at the sprite position until updateFromGameObject re-syncs.
function setup({ startY = 170, behaviour = null, side = false } = {}) {
    const events = [];
    const vel = { x: 0, y: 0 };
    const sprite = { npcId: 'priya', x: 100, y: startY - BODY_OFF, visible: true, active: true };
    const centre = { x: 100, y: startY };
    sprite.body = {
        enable: true, center: centre,
        setVelocity(x, y) { vel.x = x; vel.y = y; },
        reset(x, y) { sprite.x = x; sprite.y = y; centre.x = x; centre.y = y; vel.x = 0; vel.y = 0; },
        updateFromGameObject() { centre.x = sprite.x; centre.y = sprite.y + BODY_OFF; }
    };
    window.npcManager = { npcs: new Map([['priya', { id: 'priya', _sprite: sprite }]]) };
    window.npcBehaviorManager = { getBehavior: (id) => (id === 'priya' ? behaviour : null) };
    window.player = side ? { x: 100 - 30, y: 100 } : { ...NEAR };
    window.currentPlayerRoom = side ? 'hall' : 'lobby';
    window.lastPlayerRoom = window.currentPlayerRoom;
    window.gameState = { globalVariables: { disguised: false } };
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    window.playUISound = () => {};
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, markSideDoorCorridor() {}, rebuildWorldGrid() {} };
    const gates = new DoorGates();
    const cfg = { openFor: ['priya'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'disguised' };
    if (side) {
        // Side doorway on x = 100 at y = 100: rect x 68..132, y 84..116
        const mk = (roomId, connectedRoom, direction, x) => ({
            x, y: 100, active: true, body: { enable: true },
            doorProperties: { roomId, connectedRoom, direction, worldX: x, worldY: 100, isSideDoor: true, open: false }
        });
        gates.register(mk('hall', 'store', 'east', 84), cfg);
        gates.register(mk('store', 'hall', 'west', 116), null);
    } else {
        const mk = (roomId, connectedRoom, direction, extra = {}) => ({
            x: 100, y: 100, active: true, body: { enable: true },
            doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false, ...extra }
        });
        gates.register(mk('lobby', 'vault', 'north', { requires: 'vault_badge', lockType: 'rfid', locked: false }), cfg);
        gates.register(mk('vault', 'lobby', 'south'), null);
    }
    window.doorGates = gates;
    const g = [...gates.groups.values()][0];
    const put = (x, y) => { centre.x = x; centre.y = y; sprite.x = x; sprite.y = y - BODY_OFF; };
    return { sprite, centre, vel, gates, g, events, put };
}

test('B1: a jump far along the doorway column (a placement in the room) is left alone and recorded', () => {
    const s = setup({ startY: 170 });
    quiet(() => s.gates.update(0));
    s.put(100, -400);
    quiet(() => s.gates.update(50));
    assert.equal(s.centre.y, -400, 'not dragged 535 px back to the doorway');
    assert.equal(s.g.walkerSide.get('priya').side, -1, 'new side recorded');
});

test('B1: a jump to the far side from a stale memory, or from a spot well away from the doorway, is left alone', () => {
    const stale = setup({ startY: 170 });
    quiet(() => stale.gates.update(0));
    stale.put(100, 40);
    quiet(() => stale.gates.update(5000));
    assert.equal(stale.centre.y, 40, 'memory 5 s old');
    const away = setup({ startY: 300 });
    quiet(() => away.gates.update(0));
    away.put(100, 40);
    quiet(() => away.gates.update(50));
    assert.equal(away.centre.y, 40, 'last seen 168 px from the doorway edge');
});

test('B1: a recent near jump across the held gate is still put back, and she is zeroed at the edge', () => {
    const s = setup({ startY: 170 });
    quiet(() => s.gates.update(0));
    s.put(100, 60); s.vel.y = -80;
    quiet(() => s.gates.update(50));
    assert.ok(s.centre.y > 132 && s.centre.y <= 138, `y ${s.centre.y}`);
    assert.equal(s.vel.y, 0);
});

test('B1: not close to the gate (past openRadius + 48) a near-memory jump is not put back either', () => {
    // In line with the doorway, recent and near memory, held: only closeNow fails (110 px > 104)
    const s = setup({ startY: 170 });
    quiet(() => s.gates.update(0));
    s.put(100, -10);
    quiet(() => s.gates.update(50));
    assert.equal(s.centre.y, -10, 'in line but past openRadius + 48: left alone');
    assert.equal(s.g.walkerSide.get('priya').side, -1, 'new side recorded');
    const off = setup({ startY: 170 });
    quiet(() => off.gates.update(0));
    off.put(100 + 140, 60);   // 140 px sideways: outside the lateral line too, and far from the gate
    quiet(() => off.gates.update(50));
    assert.equal(off.centre.x, 240);
});

test('M1: a scripted walk-in/walk-out walker is not kept back from a held gate, and never waits or halts at it', () => {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'priya'; b.roomId = 'lobby'; b._walk = { farRoom: 'vault' };
    const s = setup({ startY: 170, behaviour: b });
    quiet(() => s.gates.update(0));
    assert.equal(s.g.walkerSide.has('priya'), false, 'no side memory while she walks');
    s.put(100, 120); s.vel.y = -80;
    quiet(() => s.gates.update(50));
    assert.equal(s.g.walkerSide.has('priya'), false, 'still none mid-walk');
    assert.equal(s.centre.y, 120, 'in the doorway, left alone');
    assert.equal(s.vel.y, -80, 'velocity kept');
    s.put(100, 60);
    quiet(() => s.gates.update(100));
    assert.equal(s.centre.y, 60, 'crossed, left alone');
    const gate = { roomId: 'vault', connectedRoom: 'lobby' };
    assert.equal(b.wantsToCrossGate(gate), false);
    b.npcBodyPos = () => ({ x: 100, y: 150 });
    assert.equal(b._haltNoPath(), true, 'a walker with no path halts like everyone (GATE_HOLD m4)');
    assert.equal(s.gates.heldGateNear('priya', { x: 100, y: 150 }), true, 'the gate itself is held (control)');
    // The walk ends on the far side: the first tick records her side, with no stale-side put-back
    b._walk = null;
    quiet(() => s.gates.update(150));
    assert.equal(s.centre.y, 60, 'not put back after the walk ends');
    assert.equal(s.g.walkerSide.get('priya').side, -1, 'far side recorded fresh');
});

test('m1: force-shut the moment she steps out of the doorway: she is not dragged back through the shut door', () => {
    const s = setup({ startY: 100 - 8 });   // walking north through the doorway, just past the centre line
    window.player = { x: 400, y: 400 };      // nobody barring: only the story force-close holds it
    s.g.open = true;
    quiet(() => s.gates.update(0));
    assert.equal(s.g.walkerSide.get('priya').side, -1, 'past the centre line the side is the far one');
    s.put(100, 60);                           // physics steps her out of the doorway ...
    quiet(() => s.gates.closeNow('vault', { force: true, now: 20 }));   // ... then the story shuts it
    quiet(() => s.gates.update(30));
    assert.equal(s.centre.y, 60, 'left on the side she had reached');
});

test('m1: held with her inside, past the centre line: she is put out on the side of the line she is on', () => {
    const s = setup({ startY: 170 });
    quiet(() => s.gates.update(0));
    s.put(100, 90);   // north of the centre line (100), remembered side is south
    quiet(() => s.gates.update(50));
    assert.ok(s.centre.y < 68 && s.centre.y >= 62, `north edge, y ${s.centre.y}`);
});

test('m2: the put-back leaves the body centre where it was meant to be (offset-correct reset)', () => {
    const s = setup({ startY: 170 });
    quiet(() => s.gates.update(0));
    s.put(100, 120);
    quiet(() => s.gates.update(50));
    assert.equal(s.centre.y, 135, 'body centre at the south edge + 3 px');
    assert.equal(s.sprite.y, 135 - BODY_OFF, 'sprite sits the body offset above it');
});

test('m3: a mover pressing into the held doorway every tick is put back each time but logged once a second', () => {
    const s = setup({ startY: 170 });
    quiet(() => s.gates.update(0));
    logs = 0;
    for (let t = 50; t <= 1500; t += 50) { s.put(100, 125); quiet(() => s.gates.update(t)); }
    assert.ok(s.g.putBacks >= 25, `put back ${s.g.putBacks} times`);
    assert.ok(logs <= 3, `${logs} log lines`);
});

test('m5: a side (east/west) doorway: same side keeping, same locality', () => {
    const s = setup({ side: true });
    s.put(40, 100);                 // west of the doorway
    quiet(() => s.gates.update(0));
    assert.equal(s.g.side, true);
    s.put(95, 100); s.vel.x = 80;   // pushed into the doorway: west of the centre line
    quiet(() => s.gates.update(50));
    assert.ok(s.centre.x < 68 && s.centre.x >= 62, `west edge, x ${s.centre.x}`);
    s.put(160, 100);                // jumped across, recent and near: back west
    quiet(() => s.gates.update(100));
    assert.ok(s.centre.x < 68 && s.centre.x >= 62, `back west, x ${s.centre.x}`);
    s.put(100, -400);               // far along the other axis: not in line, left alone
    quiet(() => s.gates.update(150));
    assert.equal(s.centre.y, -400);
});
