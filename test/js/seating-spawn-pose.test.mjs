// Office-life NPCs appear in place. On room load (and when the needs system first comes up for the
// start room) an idle-at-post NPC is seated at once, with no walk, no chair fetch and no tween; later
// activity changes still walk. Owner report: NPCs showed at their default spot, then walked or
// snapped into their seat.
// Run with: node test/js/seating-spawn-pose.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
window.matchMedia = () => ({ matches: false });
window.eventDispatcher = { emit() {} };
const seating = await import('../../public/break_escape/js/systems/seating.js');

function rig({ feetX = 235, withChair = true, fetchable = false } = {}) {
    const chair = { x: 192, y: 160, width: 16, height: 26, depth: 186, active: true, objectId: 'pierce_chair',
        texture: { key: 'aw_chair_north_charcoal1' }, scenarioData: { id: 'pierce_chair' } };
    const pc = { id: 'staff_pc_2', roomId: 'open_plan', x: 204, y: 140, affordance: { satisfies: 'work', useFrom: { dx: 0, dy: 1 } } };
    const sprite = {
        x: feetX, y: 172, displayOriginX: 40, displayOriginY: 40, scaleX: 1, scaleY: 1, visible: true,
        texture: { key: 'lab_worker' }, frame: { name: 'breathing-idle_east_frame_000' }, anims: { isPlaying: false },
        body: { enable: true, offset: { x: 30, y: 35 }, width: 20, height: 10, checkCollision: { none: false }, immovable: false,
            velocity: { x: 0, y: 0 }, setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; }, reset(x, y) { sprite.x = x; sprite.y = y; },
            setSize(w, h) { this.width = w; this.height = h; }, setOffset(x, y) { this.offset.x = x; this.offset.y = y; } },
        setPosition(x, y) { this.x = x; this.y = y; }, setFrame(n) { this.frame.name = n; }, setDepth(d) { this.depth = d; }
    };
    const behavior = { npcId: 'pierce', roomId: 'open_plan', sprite, isMoving: false, playAnimation() {} };
    const ns = { npcId: 'pierce', mode: 'idle', atPost: true, job: null, home: { x: 204, y: 172, roomId: 'open_plan', objectId: 'staff_pc_2' } };
    const saved = {};
    for (const k of ['npcNeedsSystem', 'npcManager', 'rooms', 'game', 'pathfindingManager', 'npcBehaviorManager']) saved[k] = window[k];
    const settled = [];
    window.npcNeedsSystem = { states: new Map([['pierce', ns]]), settleHome: id => settled.push(id),
        world: { npcStatus: () => ({}), getObject: id => (id === 'staff_pc_2' ? pc : null), inChatWith: () => false }, clockMs: 0 };
    window.npcManager = { getNPC: id => (id === 'pierce' ? { needsHome: 'staff_pc_2' } : null) };
    window.rooms = { open_plan: { objects: withChair ? { pierce_chair: chair } : {} } };
    window.game = { textures: { get: () => ({ has: () => true }) } };
    window.pathfindingManager = null;
    window.npcBehaviorManager = { behaviors: new Map([['pierce', behavior]]) };
    const restore = () => { for (const [k, v] of Object.entries(saved)) window[k] = v; };
    return { chair, sprite, behavior, ns, settled, restore };
}

test('spawnFresh: true for the first 6 s after the first look, never again once marked done', () => {
    const b = {};
    assert.equal(seating.spawnFresh(b, 1000), true, 'first call opens the window');
    assert.equal(seating.spawnFresh(b, 6900), true, 'inside the window');
    assert.equal(seating.spawnFresh(b, 7100), false, 'after the window');
    const c = { _freshDone: true };
    assert.equal(seating.spawnFresh(c, 0), false, 'already done');
});

test('a fresh needs NPC at its post is seated on the first update: no walk, no pull, no fetch', () => {
    const r = rig();
    try {
        seating.updateSeatedNPC(r.behavior, null);
        assert.ok(r.behavior._seat, 'seated at once');
        assert.equal(r.behavior._seatMove, undefined, 'no seat walk started');
        assert.equal(r.behavior._fetch, undefined, 'no chair fetch started');
        assert.equal(r.chair.seatedBy, 'pierce');
        assert.match(r.sprite.frame.name, /^sit_/, 'seated pose on the first frame');
    } finally { r.restore(); }
});

test('a fresh NPC whose chair is out of reach is placed with the chair slid to its desk, not fetched', () => {
    const r = rig({ feetX: 300 });
    r.chair.x = 400; r.chair.y = 300; // a loose chair well away from the post
    try {
        seating.updateSeatedNPC(r.behavior, null);
        assert.equal(r.behavior._fetch, undefined, 'no walk to fetch the chair');
        assert.equal(r.behavior._seatMove, undefined, 'no seat walk');
    } finally { r.restore(); }
});

test('a behaviour past its spawn window still walks to the seat (later activity changes still walk)', () => {
    const r = rig();
    r.behavior._freshDone = true;
    try {
        seating.updateSeatedNPC(r.behavior, null);
        assert.ok(r.behavior._seatMove, 'walks onto the seat');
        assert.equal(r.behavior._seat, undefined, 'not seated yet');
    } finally { r.restore(); }
});

test('settleRoomNPCs: seats a room NPC and resolves its home; other rooms, hidden and seated NPCs are skipped', () => {
    const r = rig();
    const other = { ...r.behavior, npcId: 'elsewhere', roomId: 'lobby', sprite: r.sprite };
    const hidden = { ...r.behavior, npcId: 'hidden', sprite: { ...r.sprite, body: { ...r.sprite.body, enable: false } } };
    window.npcBehaviorManager.behaviors.set('elsewhere', other);
    window.npcBehaviorManager.behaviors.set('hidden', hidden);
    try {
        seating.settleRoomNPCs('open_plan');
        assert.ok(r.behavior._seat, 'the room NPC is seated before any tick');
        assert.deepEqual(r.settled, ['pierce'], 'home settled for the room NPC only');
        assert.equal(other._seat, undefined);
        assert.equal(hidden._seat, undefined);
    } finally { r.restore(); }
});

test('settleRoomNPCs: a hostile NPC is not seated', () => {
    const r = rig();
    window.npcNeedsSystem.world.npcStatus = () => ({ hostile: true });
    try {
        seating.settleRoomNPCs('open_plan');
        assert.equal(r.behavior._seat, undefined);
    } finally { r.restore(); }
});

test('settleRoomNPCs is safe with no behaviour manager or no needs system', () => {
    const r = rig();
    window.npcBehaviorManager = undefined;
    try { seating.settleRoomNPCs('open_plan'); } finally { r.restore(); }
    const r2 = rig();
    window.npcNeedsSystem = undefined;
    try { seating.settleRoomNPCs('open_plan'); } finally { r2.restore(); }
});
