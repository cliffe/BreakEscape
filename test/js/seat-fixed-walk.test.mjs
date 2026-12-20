// A needs NPC whose only chair is fixed (it cannot be fetched) walks to it when it is within
// FIXED_WALK_RANGE of the post (eh_lodge Siobhan stood beside her exec chair). Loose chairs keep
// the 36 px / fetch rules; a fixed chair at another NPC's post or with no path is skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const seating = await import('../../public/break_escape/js/systems/seating.js');

function rig({ chairs = {}, seat = null, colleagueHome = null, pm = null } = {}) {
    const pc = { id: 'staff_pc_2', roomId: 'open_plan', x: 204, y: 140,
        affordance: { satisfies: 'work', useFrom: { dx: 0, dy: 1 }, ...(seat ? { seat } : {}) } };
    const sprite = {
        x: 235, y: 172, displayOriginX: 40, displayOriginY: 40, scaleX: 1, scaleY: 1,
        texture: { key: 'lab_worker' }, frame: { name: 'breathing-idle_east_frame_000' }, anims: { isPlaying: false },
        body: { offset: { x: 30, y: 35 }, width: 20, height: 10, checkCollision: { none: false }, immovable: false,
            velocity: { x: 0, y: 0 }, setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; }, reset(x, y) { sprite.x = x; sprite.y = y; },
            setSize(w, h) { this.width = w; this.height = h; }, setOffset(x, y) { this.offset.x = x; this.offset.y = y; } },
        setPosition(x, y) { this.x = x; this.y = y; }, setFrame(n) { this.frame.name = n; }, setDepth(d) { this.depth = d; }
    };
    const behavior = { npcId: 'pierce', roomId: 'open_plan', sprite, isMoving: false, _freshDone: true,
        playAnimation() {}, goToAndStay: () => true };
    const ns = { npcId: 'pierce', mode: 'idle', atPost: true, job: null,
        home: { x: 204, y: 172, roomId: 'open_plan', objectId: 'staff_pc_2' } };
    const log = [];
    const saved = {};
    for (const k of ['npcNeedsSystem', 'npcManager', 'rooms', 'game', 'pathfindingManager']) saved[k] = window[k];
    const states = new Map([['pierce', ns]]);
    if (colleagueHome) states.set('colleague', { npcId: 'colleague', home: colleagueHome });
    window.npcNeedsSystem = {
        states, clockMs: 0,
        world: { npcStatus: () => ({}), getObject: id => (id === 'staff_pc_2' ? pc : null), inChatWith: () => false },
        _log: (npc, ev, data) => log.push({ npc, ev, ...data })
    };
    window.npcManager = { getNPC: id => (id === 'pierce' ? { needsHome: 'staff_pc_2' } : null) };
    window.rooms = { open_plan: { objects: chairs } };
    window.game = { textures: { get: () => ({ has: () => true }) } };
    window.pathfindingManager = pm;
    const restore = () => { for (const [k, v] of Object.entries(saved)) window[k] = v; };
    return { sprite, behavior, ns, log, restore };
}

const skips = log => log.filter(e => e.ev === 'seat_skip');

// A swivel chair whose foot (x + 8, y + 26) is `dist` px straight below the post at (204, 172)
function chairAt(id, dist, extra = {}) {
    return {
        isSwivelChair: true, originalTexture: 'chair-white-1-rotate1', currentFrame: 0,
        texture: { key: 'chair-white-1-rotate1' }, objectId: id, active: true,
        x: 196, y: 146 + dist, width: 16, height: 26, depth: 306,
        body: { offset: { x: 0, y: 0 }, width: 16, height: 10, setVelocity() {}, immovable: false },
        displayOriginX: 0, displayOriginY: 0, scaleX: 1, scaleY: 1,
        ...extra
    };
}

function blockedPm() {
    return { worldGridBounds: { step: 8 }, worldPathfinder: {}, findWorldPath(x, y, gx, gy, cb) { cb([]); } };
}

function walkOnto(r) {
    for (let i = 0; i < 200 && !r.behavior._seat; i++) {
        const v = r.sprite.body.velocity;
        r.sprite.x += v.x * 0.05; r.sprite.y += v.y * 0.05;
        seating.updateSeatedNPC(r.behavior, null);
    }
}

for (const [dist, seat] of [[50, null], [84, 'near']]) {
    test(`a fixed chair ${dist} px from the post: a seat move, she sits, no seat_skip`, () => {
        const chair = chairAt('exec', dist, { fixedChair: true });
        const r = rig({ chairs: { exec: chair }, seat });
        try {
            assert.equal(seating.updateSeatedNPC(r.behavior, null), true, 'a seat move starts');
            assert.equal(r.behavior._seatMove?.chair, chair);
            const cx = chair.x, cy = chair.y;
            walkOnto(r);
            assert.ok(r.behavior._seat, 'seated');
            assert.equal(r.behavior._seat.chair, chair);
            assert.deepEqual([chair.x, chair.y], [cx, cy], 'the fixed chair did not move');
            assert.equal(skips(r.log).length, 0);
        } finally { r.restore(); }
    });
}

test('a fixed chair on a fresh first try: she is placed on it, the chair stays', () => {
    const chair = chairAt('exec', 84, { fixedChair: true });
    const r = rig({ chairs: { exec: chair }, seat: 'near' });
    r.behavior._freshDone = false;
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), true);
        assert.ok(r.behavior._seat, 'sat at once');
        assert.deepEqual([chair.x, chair.y], [196, 230]);
        assert.ok(r.log.some(e => e.ev === 'seat_placed'));
    } finally { r.restore(); }
});

test('a fixed chair 120 px away: no_near_chair with ref and nearest in the detail', () => {
    const r = rig({ chairs: { exec: chairAt('exec', 120, { fixedChair: true }) }, seat: 'near' });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        assert.equal(r.behavior._seatMove, undefined);
        const got = skips(r.log);
        assert.equal(got.length, 1);
        assert.equal(got[0].reason, 'no_near_chair');
        assert.equal(got[0].ref, '204,172');
        assert.equal(got[0].nearest, 120);
    } finally { r.restore(); }
});

test('no_near_chair with no seat in range: nearest is null', () => {
    const r = rig({ chairs: {}, seat: 'near' });
    try {
        seating.updateSeatedNPC(r.behavior, null);
        assert.equal(skips(r.log)[0].nearest, null);
    } finally { r.restore(); }
});

test('a loose chair 50 px away: the fetch path as before, no seat move', () => {
    const chair = chairAt('loose', 50);
    const r = rig({ chairs: { loose: chair } });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), true);
        assert.ok(r.behavior._fetch, 'fetch started');
        assert.equal(r.behavior._seatMove, undefined);
    } finally { r.restore(); }
});

test('a fixed chair at another needs NPC post is skipped', () => {
    const r = rig({ chairs: { theirs: chairAt('theirs', 50, { fixedChair: true }) }, seat: 'near',
        colleagueHome: { x: 204, y: 225 } });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        assert.equal(r.behavior._seatMove, undefined);
        assert.equal(skips(r.log)[0].reason, 'no_near_chair');
    } finally { r.restore(); }
});

test('an unreachable fixed chair is skipped', () => {
    const r = rig({ chairs: { exec: chairAt('exec', 84, { fixedChair: true }) }, seat: 'near', pm: blockedPm() });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        assert.equal(r.behavior._seatMove, undefined);
        assert.equal(skips(r.log)[0].reason, 'no_near_chair');
        assert.equal(skips(r.log)[0].nearest, 84);
    } finally { r.restore(); }
});

test('relief-watch layout: fixed chairs at their own posts, each NPC takes the one at its post', () => {
    const own = chairAt('own', 6, { fixedChair: true });
    const theirs = chairAt('theirs', 90, { fixedChair: true });
    const r = rig({ chairs: { own, theirs }, colleagueHome: { x: 204, y: 262 } });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), true);
        assert.equal(r.behavior._seatMove?.chair, own, 'the chair at its own post, within NEAR_CHAIR');
        assert.equal(skips(r.log).length, 0);
    } finally { r.restore(); }

    // Its own chair gone: the colleague's fixed chair is at their post, so it stays theirs
    const r2 = rig({ chairs: { theirs: chairAt('theirs', 90, { fixedChair: true }) }, colleagueHome: { x: 204, y: 262 } });
    try {
        assert.equal(seating.updateSeatedNPC(r2.behavior, null), false);
        assert.equal(r2.behavior._seatMove, undefined);
    } finally { r2.restore(); }
});
