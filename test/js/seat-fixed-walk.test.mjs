// A needs NPC whose only chair is fixed (it cannot be fetched) walks to it when the chair has the
// Tiled property walkTo, the NPC is at its post and the chair is within FIXED_WALK_RANGE
// (eh_lodge Siobhan stood beside her exec chair). A fixed chair without walkTo keeps the 36 px rule
// (m01 Maya's chair), loose chairs keep the 36 px / fetch rules, and a walkTo chair at another NPC's
// post, reserved, or with no clear straight mount is skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const seating = await import('../../public/break_escape/js/systems/seating.js');

// A desk across the straight line below the post (x 190-220, y 200-208), as a static body
function deskScene() {
    const desk = { left: 190, top: 200, right: 220, bottom: 208, enable: true, immovable: false, physicsType: 1, gameObject: { name: 'desk' } };
    return { physics: { world: { staticBodies: { iterate(fn) { fn(desk); } }, bodies: { iterate() {} } } } };
}

function rig({ chairs = {}, seat = null, colleagueHome = null, pm = null, post = true, scene = null, ownChairId = null } = {}) {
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
    if (scene) sprite.scene = scene;
    const behavior = { npcId: 'pierce', roomId: 'open_plan', sprite, isMoving: false, _freshDone: true,
        playAnimation() {}, goToAndStay: () => true };
    if (ownChairId) behavior._ownChairId = ownChairId;
    // post: false is a work use at some other desk (the stop's target is not the NPC's home)
    const ns = post
        ? { npcId: 'pierce', mode: 'idle', atPost: true, job: null,
            home: { x: 204, y: 172, roomId: 'open_plan', objectId: 'staff_pc_2' } }
        : { npcId: 'pierce', mode: 'job', atPost: false, job: { kind: 'use', need: 'work', phase: 'using', targetId: 'staff_pc_2' },
            home: { x: 204, y: 172, roomId: 'open_plan', objectId: 'home_pc' } };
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
    window.npcManager = { getNPC: id => (id === 'pierce' ? { needsHome: post ? 'staff_pc_2' : 'home_pc' } : null) };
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

function walkOnto(r) {
    for (let i = 0; i < 200 && !r.behavior._seat; i++) {
        const v = r.sprite.body.velocity;
        r.sprite.x += v.x * 0.05; r.sprite.y += v.y * 0.05;
        seating.updateSeatedNPC(r.behavior, null);
    }
}

for (const [dist, seat] of [[50, null], [84, 'near']]) {
    test(`a walkTo chair ${dist} px from the post: a seat move, she sits, no seat_skip`, () => {
        const chair = chairAt('exec', dist, { fixedChair: true, walkToChair: true });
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

test('m4: a walkTo chair 84 px away on a fresh first try is walked to, never seatInstant (no teleport)', () => {
    const chair = chairAt('exec', 84, { fixedChair: true, walkToChair: true });
    const r = rig({ chairs: { exec: chair }, seat: 'near' });
    r.behavior._freshDone = false;
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), true);
        assert.equal(r.behavior._seat, undefined, 'not seated at once');
        assert.equal(r.behavior._seatMove?.chair, chair, 'a seat move walks her there');
        assert.ok(!r.log.some(e => e.ev === 'seat_placed'), 'no placement');
        assert.equal(r.sprite.x, 235, 'she did not jump');
        walkOnto(r);
        assert.ok(r.behavior._seat, 'then she sits');
        assert.deepEqual([chair.x, chair.y], [196, 230]);
    } finally { r.restore(); }
});

test('a fixed chair within NEAR_CHAIR on a fresh first try is still placed at once (unchanged)', () => {
    const chair = chairAt('exec', 20, { fixedChair: true });
    const r = rig({ chairs: { exec: chair }, seat: 'near' });
    r.behavior._freshDone = false;
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), true);
        assert.ok(r.behavior._seat, 'sat at once');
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

test('a walkTo chair at another needs NPC post (on top of it) is skipped', () => {
    const r = rig({ chairs: { theirs: chairAt('theirs', 50, { fixedChair: true, walkToChair: true }) }, seat: 'near',
        colleagueHome: { x: 204, y: 225 } });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        assert.equal(r.behavior._seatMove, undefined);
        assert.equal(skips(r.log)[0].reason, 'no_near_chair');
    } finally { r.restore(); }
});

test('m1: a colleague post 50 px from a walkTo chair, nearer them than us, makes it theirs', () => {
    // chair foot (204, 256): 84 px from our post, 50 px from theirs at (204, 306)
    const r = rig({ chairs: { theirs: chairAt('theirs', 84, { fixedChair: true, walkToChair: true }) }, seat: 'near',
        colleagueHome: { x: 204, y: 306 } });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        assert.equal(r.behavior._seatMove, undefined);
        assert.equal(skips(r.log)[0].reason, 'no_near_chair');
    } finally { r.restore(); }

    // the same chair with the colleague 90 px beyond it (farther from them than from us): hers to walk to
    const r2 = rig({ chairs: { mine: chairAt('mine', 84, { fixedChair: true, walkToChair: true }) }, seat: 'near',
        colleagueHome: { x: 204, y: 400 } });
    try {
        assert.equal(seating.updateSeatedNPC(r2.behavior, null), true);
        assert.equal(r2.behavior._seatMove?.chair.objectId, 'mine');
    } finally { r2.restore(); }
});

test('M2: the straight mount is blocked while A* reports a path: no seat move', () => {
    const pm = { worldGridBounds: { step: 8 }, worldPathfinder: {},
        findWorldPath(x, y, gx, gy, cb) { cb([{ x: 204, y: 190 }, { x: 204, y: 235 }]); } };
    const chair = chairAt('exec', 84, { fixedChair: true, walkToChair: true });
    const r = rig({ chairs: { exec: chair }, seat: 'near', pm, scene: deskScene() });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        assert.equal(r.behavior._seatMove, undefined);
        assert.equal(chair.seatedBy, undefined, 'no reservation left');
        assert.equal(skips(r.log)[0].reason, 'no_near_chair');
    } finally { r.restore(); }
});

test('M2: the same layout with the line clear (no desk in the way): a seat move', () => {
    const scene = { physics: { world: { staticBodies: { iterate() {} }, bodies: { iterate() {} } } } };
    const r = rig({ chairs: { exec: chairAt('exec', 84, { fixedChair: true, walkToChair: true }) }, seat: 'near', scene });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), true);
        assert.ok(r.behavior._seatMove);
    } finally { r.restore(); }
});

test('N1: a walkTo chair in range that fails the straight mount is named fixed_unreachable', () => {
    const r = rig({ chairs: { exec: chairAt('exec', 84, { fixedChair: true, walkToChair: true }) }, scene: deskScene() });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        const got = skips(r.log);
        assert.equal(got[0].reason, 'no_fetchable_chair');
        assert.match(String(got[0].rejected), /exec:fixed_unreachable/);
    } finally { r.restore(); }

    // a plain fixed chair keeps the label fixed
    const r2 = rig({ chairs: { exec: chairAt('exec', 84, { fixedChair: true }) } });
    try {
        seating.updateSeatedNPC(r2.behavior, null);
        assert.match(String(skips(r2.log)[0].rejected), /exec:fixed(,|$)/);
    } finally { r2.restore(); }
});

test('M1: a fixed chair without walkTo at 70 px is not walked to (m01 Maya): no seat move, no_near_chair', () => {
    const r = rig({ chairs: { maya: chairAt('maya', 70, { fixedChair: true }) }, seat: 'near' });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        assert.equal(r.behavior._seatMove, undefined);
        const got = skips(r.log);
        assert.equal(got.length, 1);
        assert.equal(got[0].reason, 'no_near_chair');
        assert.equal(got[0].nearest, 70);
    } finally { r.restore(); }
});

test('m2: a non-post stop with a walkTo chair at 60 px: no seat move', () => {
    const chair = chairAt('exec', 50, { fixedChair: true, walkToChair: true });   // foot (204, 222): ~59 px from her feet
    const r = rig({ chairs: { exec: chair }, post: false });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        assert.equal(r.behavior._seatMove, undefined);
        assert.equal(r.behavior._fetch, undefined);
    } finally { r.restore(); }
});

test('m3: her own loose chair, fetchable, beats a walkTo chair in range', () => {
    const own = chairAt('own', 50);
    const exec = chairAt('exec', 84, { fixedChair: true, walkToChair: true });
    const r = rig({ chairs: { own, exec }, ownChairId: 'own' });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), true);
        assert.equal(r.behavior._fetch?.chair, own, 'fetches her own');
        assert.equal(r.behavior._seatMove, undefined);
    } finally { r.restore(); }

    // an own chair she has no id for: the walkTo chair is used
    const r2 = rig({ chairs: { own: chairAt('own', 50), exec: chairAt('exec', 84, { fixedChair: true, walkToChair: true }) } });
    try {
        assert.equal(seating.updateSeatedNPC(r2.behavior, null), true);
        assert.equal(r2.behavior._seatMove?.chair.objectId, 'exec');
    } finally { r2.restore(); }
});

for (const [who, extra] of [['the player', { seatedBy: 'player' }], ['another NPC', { seatedBy: 'colleague' }]]) {
    test(`a walkTo chair held by ${who} is skipped`, () => {
        const r = rig({ chairs: { exec: chairAt('exec', 84, { fixedChair: true, walkToChair: true, ...extra }) }, seat: 'near' });
        try {
            assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
            assert.equal(r.behavior._seatMove, undefined);
            assert.equal(r.behavior._seat, undefined);
            assert.equal(skips(r.log)[0].reason, 'no_near_chair');
            assert.equal(r.log.filter(e => e.ev === 'seat_walk_fixed').length, 0);
        } finally { r.restore(); }
    });
}

test('a walk interrupted mid-mount by a stop change: seat_move_end, reservation cleared, the next try works', () => {
    const chair = chairAt('exec', 84, { fixedChair: true, walkToChair: true });
    const r = rig({ chairs: { exec: chair }, seat: 'near' });
    try {
        assert.equal(seating.updateSeatedNPC(r.behavior, null), true);
        for (let i = 0; i < 400 && r.behavior._seatMove?.stage !== 'mount'; i++) {
            const v = r.sprite.body.velocity;
            r.sprite.x += v.x * 0.05; r.sprite.y += v.y * 0.05;
            seating.updateSeatedNPC(r.behavior, null);
        }
        assert.equal(r.behavior._seatMove?.stage, 'mount', 'mid-mount');
        assert.equal(chair.seatedBy, 'pierce', 'reserved while she walks');

        const post = { mode: r.ns.mode, atPost: r.ns.atPost, job: r.ns.job };
        Object.assign(r.ns, { mode: 'job', atPost: false, job: { kind: 'use', need: 'work', phase: 'using', targetId: 'elsewhere' } });
        assert.equal(seating.updateSeatedNPC(r.behavior, null), false);
        const end = r.log.find(e => e.ev === 'seat_move_end');
        assert.equal(end?.reason, 'stop_changed');
        assert.equal(end?.stage, 'mount');
        assert.equal(r.behavior._seatMove, null);
        assert.equal(chair.seatedBy, undefined, 'reservation cleared');

        Object.assign(r.ns, post);
        window.npcNeedsSystem.clockMs = 5000;   // past POST_SEAT_RETRY_MS
        assert.equal(seating.updateSeatedNPC(r.behavior, null), true, 'the next try starts a new move');
        assert.equal(r.behavior._seatMove?.chair, chair);
        walkOnto(r);
        assert.ok(r.behavior._seat, 'and she sits');
    } finally { r.restore(); }
});

test('seat_walk_fixed is logged when the walk pass picks a chair: chair key, rounded distance, fresh flag', () => {
    const r = rig({ chairs: { exec: chairAt('exec', 84, { fixedChair: true, walkToChair: true }) }, seat: 'near' });
    try {
        seating.updateSeatedNPC(r.behavior, null);
        const got = r.log.filter(e => e.ev === 'seat_walk_fixed');
        assert.equal(got.length, 1);
        assert.equal(got[0].chair, 'exec');
        assert.equal(got[0].dist, 84);
        assert.equal(got[0].fresh, false);
    } finally { r.restore(); }

    const r2 = rig({ chairs: { exec: chairAt('exec', 84, { fixedChair: true, walkToChair: true }) }, seat: 'near' });
    r2.behavior._freshDone = false;
    try {
        seating.updateSeatedNPC(r2.behavior, null);
        assert.equal(r2.log.find(e => e.ev === 'seat_walk_fixed')?.fresh, true);
    } finally { r2.restore(); }

    // a chair within NEAR_CHAIR is no walk pass: no entry
    const r3 = rig({ chairs: { exec: chairAt('exec', 20, { fixedChair: true, walkToChair: true }) }, seat: 'near' });
    try {
        seating.updateSeatedNPC(r3.behavior, null);
        assert.equal(r3.log.filter(e => e.ev === 'seat_walk_fixed').length, 0);
    } finally { r3.restore(); }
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
