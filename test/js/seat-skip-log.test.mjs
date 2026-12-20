// Silent returns in updateNeedsSeat used to leave a standing desk worker with no seat_* log
// (eh_lodge Siobhan, IDEAS_BACKLOG "Desk worker stands beside her PC"). Each lasting skip
// now writes one seat_skip entry with a reason; transient waits stay unlogged.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const seating = await import('../../public/break_escape/js/systems/seating.js');

function skipRig({ feetX = 235, chairs = {}, home = undefined, rec = {}, texture = 'lab_worker' } = {}) {
    const pc = { id: 'staff_pc_2', roomId: 'open_plan', x: 204, y: 140, affordance: { satisfies: 'work', useFrom: { dx: 0, dy: 1 } } };
    const sprite = {
        x: feetX, y: 172, displayOriginX: 40, displayOriginY: 40, scaleX: 1, scaleY: 1,
        texture: { key: texture }, frame: { name: 'breathing-idle_east_frame_000' }, anims: { isPlaying: false },
        body: { offset: { x: 30, y: 35 }, width: 20, height: 10, checkCollision: { none: false }, immovable: false,
            velocity: { x: 0, y: 0 }, setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; }, reset(x, y) { sprite.x = x; sprite.y = y; },
            setSize(w, h) { this.width = w; this.height = h; }, setOffset(x, y) { this.offset.x = x; this.offset.y = y; } },
        setPosition(x, y) { this.x = x; this.y = y; }, setFrame(n) { this.frame.name = n; }, setDepth(d) { this.depth = d; }
    };
    const behavior = { npcId: 'pierce', roomId: 'open_plan', sprite, isMoving: false, _freshDone: true, playAnimation() {} };
    const ns = { npcId: 'pierce', mode: 'idle', atPost: true, job: null,
        home: home === undefined ? { x: 204, y: 172, roomId: 'open_plan', objectId: 'staff_pc_2' } : home };
    const log = [];
    const saved = {};
    for (const k of ['npcNeedsSystem', 'npcManager', 'rooms', 'game', 'pathfindingManager']) saved[k] = window[k];
    window.npcNeedsSystem = {
        states: new Map([['pierce', ns]]),
        world: { npcStatus: () => ({}), getObject: id => (id === 'staff_pc_2' ? pc : null), inChatWith: () => false },
        clockMs: 0,
        _log: (npc, ev, data) => log.push({ npc, ev, ...data })
    };
    window.npcManager = { getNPC: id => (id === 'pierce' ? { needsHome: 'staff_pc_2', ...rec } : null) };
    window.rooms = { open_plan: { objects: chairs } };
    window.game = { textures: { get: () => ({ has: () => true }) } };
    window.pathfindingManager = null;
    const restore = () => { for (const [k, v] of Object.entries(saved)) window[k] = v; };
    return { sprite, behavior, ns, log, restore, pc };
}

function skips(log) {
    return log.filter(e => e.ev === 'seat_skip');
}

function swivelFar(id, extra = {}) {
    return Object.assign({
        isSwivelChair: true, originalTexture: 'chair-white-1-rotate1', currentFrame: 0,
        texture: { key: 'chair-white-1-rotate1' },
        x: 196, y: 280, width: 16, height: 26, depth: 306, active: true, objectId: id
    }, extra);
}

test('postHomePending: a post with no home logs one seat_skip post_home_wait, not one per tick', () => {
    const rig = skipRig({ home: null });
    try {
        for (let i = 0; i < 8; i++) {
            window.npcNeedsSystem.clockMs = i * 1000;
            assert.equal(seating.updateSeatedNPC(rig.behavior, null), false, 'still waiting for the home');
        }
        const got = skips(rig.log);
        assert.equal(got.length, 1, 'one seat_skip for the wait');
        assert.equal(got[0].npc, 'pierce');
        assert.equal(got[0].reason, 'post_home_wait');
        assert.equal(got[0].stop, 'at:staff_pc_2');
    } finally { rig.restore(); }
});

test('no fetchable chair: standing at the post with none in range logs one seat_skip no_fetchable_chair', () => {
    const rig = skipRig({ chairs: {} });
    try {
        for (let i = 0; i < 6; i++) {
            window.npcNeedsSystem.clockMs = i * 4000;
            assert.equal(seating.updateSeatedNPC(rig.behavior, null), false, 'works standing');
        }
        const got = skips(rig.log);
        assert.equal(got.length, 1, 'one seat_skip while the reason holds');
        assert.equal(got[0].reason, 'no_fetchable_chair');
        assert.equal(got[0].seen, 0);
    } finally { rig.restore(); }
});

test('no fetchable chair: a swivel with no body is counted and named in the skip detail', () => {
    const chair = swivelFar('loose_chair'); // no body
    const rig = skipRig({ chairs: { loose_chair: chair } });
    try {
        assert.equal(seating.updateSeatedNPC(rig.behavior, null), false);
        const got = skips(rig.log);
        assert.equal(got.length, 1);
        assert.equal(got[0].reason, 'no_fetchable_chair');
        assert.equal(got[0].seen, 1);
        assert.match(String(got[0].rejected), /loose_chair:no_body/);
    } finally { rig.restore(); }
});

test('transient returns stay unlogged: isMoving, goToStay, inChatWith, retry not yet due', () => {
    const rig = skipRig({ chairs: {} });
    try {
        rig.behavior.isMoving = true;
        assert.equal(seating.updateSeatedNPC(rig.behavior, null), false);
        rig.behavior.isMoving = false;
        rig.behavior._goToStayDest = { x: 1, y: 1 };
        assert.equal(seating.updateSeatedNPC(rig.behavior, null), false);
        rig.behavior._goToStayDest = null;
        window.npcNeedsSystem.world.inChatWith = () => true;
        assert.equal(seating.updateSeatedNPC(rig.behavior, null), false);
        window.npcNeedsSystem.world.inChatWith = () => false;
        assert.equal(skips(rig.log).length, 0, 'no skip log while the NPC is busy or talking');
        // First try logs no_fetchable_chair; the 4 s post retry is not due at 1 s and must not add another
        assert.equal(seating.updateSeatedNPC(rig.behavior, null), false);
        assert.equal(skips(rig.log).length, 1);
        window.npcNeedsSystem.clockMs = 1000;
        assert.equal(seating.updateSeatedNPC(rig.behavior, null), false, 'retry not due');
        assert.equal(skips(rig.log).length, 1, 'retry-not-due stays unlogged');
    } finally { rig.restore(); }
});

test('the skip reason clears when the NPC sits, so a later stand at the same stop can log again', () => {
    const chair = { x: 192, y: 160, width: 16, height: 26, depth: 186, active: true, objectId: 'pierce_chair',
        texture: { key: 'aw_chair_north_charcoal1' }, scenarioData: { id: 'pierce_chair' } };
    const rig = skipRig({ chairs: {} });
    try {
        assert.equal(seating.updateSeatedNPC(rig.behavior, null), false);
        assert.equal(skips(rig.log)[0].reason, 'no_fetchable_chair');
        window.rooms.open_plan.objects.pierce_chair = chair;
        window.npcNeedsSystem.clockMs = 4000;
        assert.equal(seating.updateSeatedNPC(rig.behavior, { x: 320, y: 191 }), true, 'walks onto the seat');
        for (let i = 0; i < 40 && !rig.behavior._seat; i++) {
            const v = rig.sprite.body.velocity;
            rig.sprite.x += v.x * 0.05; rig.sprite.y += v.y * 0.05;
            seating.updateSeatedNPC(rig.behavior, { x: 320, y: 191 });
        }
        assert.ok(rig.behavior._seat, 'seated');
        seating.updateSeatedNPC(rig.behavior, { x: 320, y: 191 }); // seated tick, as the live loop does
        seating.unseatNPC(rig.behavior);
        rig.behavior._seatMove = null;
        rig.behavior.isMoving = false;
        delete window.rooms.open_plan.objects.pierce_chair;
        window.npcNeedsSystem.clockMs = 8000;
        assert.equal(seating.updateSeatedNPC(rig.behavior, null), false);
        assert.equal(skips(rig.log).filter(e => e.reason === 'no_fetchable_chair').length, 2,
            'sitting cleared the last skip, so the later stand at the same stop logs again');
    } finally { rig.restore(); }
});

test('give-up expiries exhausted: one seat_skip gave_up_for_good; the give-up wait itself stays unlogged', () => {
    const rig = skipRig({ chairs: {} });
    try {
        rig.behavior._seatStopKey = 'at:staff_pc_2';
        rig.behavior._seatTriedAt = 0;
        rig.behavior._seatGaveUp = true;
        rig.behavior._seatGaveUpAt = 0;
        rig.behavior._seatGiveUpExpiries = 0;
        window.npcNeedsSystem.clockMs = 4000;
        assert.equal(seating.updateSeatedNPC(rig.behavior, null), false, 'still in the give-up wait');
        assert.equal(skips(rig.log).length, 0, 'the timed give-up wait is transient');
        rig.behavior._seatGiveUpExpiries = seating.SEAT_GIVE_UP_EXPIRIES;
        window.npcNeedsSystem.clockMs = seating.SEAT_GIVE_UP_MS + 4000;
        for (let i = 0; i < 4; i++) {
            window.npcNeedsSystem.clockMs += 4000;
            assert.equal(seating.updateSeatedNPC(rig.behavior, null), false);
        }
        const got = skips(rig.log);
        assert.equal(got.length, 1);
        assert.equal(got[0].reason, 'gave_up_for_good');
    } finally { rig.restore(); }
});

test('no sit frames, pref stand, and pref near with no chair each log their own seat_skip reason', () => {
    const noSit = skipRig({ chairs: {} });
    window.game = { textures: { get: () => ({ has: () => false }) } };
    try {
        assert.equal(seating.updateSeatedNPC(noSit.behavior, null), false);
        assert.equal(skips(noSit.log)[0]?.reason, 'no_sit_frames');
    } finally { noSit.restore(); }

    const stand = skipRig({ chairs: {}, rec: { seated: false } });
    try {
        assert.equal(seating.updateSeatedNPC(stand.behavior, null), false);
        assert.equal(skips(stand.log)[0]?.reason, 'pref_stand');
    } finally { stand.restore(); }

    const near = skipRig({ chairs: {} });
    near.pc.affordance.seat = 'near';
    try {
        assert.equal(seating.updateSeatedNPC(near.behavior, null), false);
        assert.equal(skips(near.log)[0]?.reason, 'no_near_chair');
    } finally { near.restore(); }
});

// ---- R1 fixes (SEAT_REVIEW_R1.md m1 to m7, N2, N3)

function bodied(id, extra = {}) {
    return swivelFar(id, Object.assign({
        body: { offset: { x: 0, y: 0 }, width: 16, height: 10 },
        displayOriginX: 0, displayOriginY: 0, scaleX: 1, scaleY: 1
    }, extra));
}

function blockedPm(counter) {
    return {
        worldGridBounds: { step: 8 }, worldPathfinder: {},
        findWorldPath(x, y, gx, gy, cb) { counter.n++; cb([]); }
    };
}

test('m1/m7c: the skip detail is not recomputed once the reason is logged', () => {
    const counter = { n: 0 };
    const rig = skipRig({ chairs: { far: bodied('far') } });
    window.pathfindingManager = blockedPm(counter);
    try {
        window.npcNeedsSystem.clockMs = 0;
        seating.updateSeatedNPC(rig.behavior, null);
        const first = counter.n;
        assert.equal(skips(rig.log).length, 1);
        assert.match(String(skips(rig.log)[0].rejected), /far:unreachable/, 'unreachable detail branch');
        window.npcNeedsSystem.clockMs = 4000;
        seating.updateSeatedNPC(rig.behavior, null);
        assert.equal(skips(rig.log).length, 1, 'still one line');
        assert.equal(counter.n - first, 1, 'the retry only pays for pickFetchChair, not the detail scan');
    } finally { rig.restore(); }
});

test('m7d: claimed and other_post detail branches', () => {
    const claimed = bodied('c1', { fetchedBy: 'colleague', fetchedAt: 0 });
    const rig = skipRig({ chairs: { c1: claimed } });
    try {
        seating.updateSeatedNPC(rig.behavior, null);
        assert.match(String(skips(rig.log)[0].rejected), /c1:claimed/);
    } finally { rig.restore(); }

    const rig2 = skipRig({ chairs: { c2: bodied('c2') } });
    window.npcNeedsSystem.states.set('colleague', { npcId: 'colleague', home: { x: 204, y: 300 } });
    try {
        seating.updateSeatedNPC(rig2.behavior, null);
        assert.match(String(skips(rig2.log)[0].rejected), /c2:other_post/);
    } finally { rig2.restore(); }
});

test('m6: chairs chairsNear drops (held by a colleague, no free place) show as reasons', () => {
    const held = bodied('held', { seatedBy: 'colleague' });
    const sofa = { x: 190, y: 270, width: 64, height: 30, depth: 300, active: true, objectId: 'sofa',
        texture: { key: 'leather_sofa1' }, _places: { 0: 'a', 1: 'b' } };
    const rig = skipRig({ chairs: { held, sofa } });
    try {
        seating.updateSeatedNPC(rig.behavior, null);
        const got = skips(rig.log)[0];
        assert.equal(got.seen, 0);
        assert.match(String(got.rejected), /held:held_by_colleague/);
        assert.match(String(got.rejected), /sofa:no_place/);
    } finally { rig.restore(); }
});

test('N2/N3: rejected is capped with +N, and a keyless chair is looked up by its raw key', () => {
    const chairs = {};
    for (let i = 0; i < 12; i++) chairs[`m${i}`] = swivelFar(`m${i}`, { x: 196 + i });
    const rig = skipRig({ chairs });
    try {
        seating.updateSeatedNPC(rig.behavior, null);
        const r = String(skips(rig.log)[0].rejected);
        assert.equal(r.split(',').length, 9, '8 entries and a +N tail');
        assert.match(r, /\+4$/);
    } finally { rig.restore(); }

    const keyless = bodied(undefined, { objectId: undefined, texture: {} });
    const rig2 = skipRig({ chairs: { k: keyless } });
    rig2.behavior._fetchBadChairs = new Set([undefined]);
    try {
        seating.updateSeatedNPC(rig2.behavior, null);
        assert.match(String(skips(rig2.log)[0].rejected), /\?:bad/, 'same lookup key as pickFetchChair');
    } finally { rig2.restore(); }
});

test('m2: no_near_chair and pref_stand log only at a post stop', () => {
    const near = skipRig({ chairs: {} });
    near.pc.affordance.seat = 'near';
    near.ns.atPost = false;
    near.ns.mode = 'job';
    near.ns.job = { kind: 'use', phase: 'using', targetId: 'staff_pc_2', need: 'work' };
    try {
        window.npcNeedsSystem.states.get('pierce').home = { x: 204, y: 172, roomId: 'open_plan', objectId: 'other_desk' };
        window.npcManager.getNPC = () => ({ needsHome: 'other_desk' });
        seating.updateSeatedNPC(near.behavior, null);
        assert.equal(skips(near.log).filter(e => e.reason === 'no_near_chair').length, 0, 'no line away from the post');
    } finally { near.restore(); }

    const stand = skipRig({ chairs: {}, rec: { seated: false } });
    stand.ns.atPost = false;
    stand.ns.mode = 'job';
    stand.ns.job = { kind: 'use', phase: 'using', targetId: 'staff_pc_2', need: 'work' };
    try {
        window.npcManager.getNPC = () => ({ needsHome: 'other_desk', seated: false });
        seating.updateSeatedNPC(stand.behavior, null);
        assert.equal(skips(stand.log).filter(e => e.reason === 'pref_stand').length, 0);
    } finally { stand.restore(); }
});

test('m3: post_home_wait logs only once the home is still missing after 5 s', () => {
    const rig = skipRig({ home: null });
    try {
        for (const t of [0, 1000, 4900]) {
            window.npcNeedsSystem.clockMs = t;
            seating.updateSeatedNPC(rig.behavior, null);
        }
        assert.equal(skips(rig.log).length, 0, 'no line during the timed wait');
        for (const t of [5000, 6000, 9000]) {
            window.npcNeedsSystem.clockMs = t;
            seating.updateSeatedNPC(rig.behavior, null);
        }
        assert.equal(skips(rig.log).length, 1, 'one line once the wait overruns');
        assert.equal(skips(rig.log)[0].reason, 'post_home_wait');
    } finally { rig.restore(); }
});

test('m7a: a new stop lets the same reason log again; m7b: KO or hostile clears the reason', () => {
    const rig = skipRig({ chairs: {} });
    try {
        seating.updateSeatedNPC(rig.behavior, null);
        assert.equal(skips(rig.log).length, 1);
        // KO for one tick, then back: same stop key, but the reason was cleared
        window.npcNeedsSystem.world.npcStatus = () => ({ ko: true });
        window.npcNeedsSystem.clockMs = 4000;
        seating.updateSeatedNPC(rig.behavior, null);
        window.npcNeedsSystem.world.npcStatus = () => ({});
        window.npcNeedsSystem.clockMs = 8000;
        seating.updateSeatedNPC(rig.behavior, null);
        assert.equal(skips(rig.log).length, 2, 'KO cleared the stored reason');
        window.npcNeedsSystem.world.npcStatus = () => ({ hostile: true });
        window.npcNeedsSystem.clockMs = 12000;
        seating.updateSeatedNPC(rig.behavior, null);
        window.npcNeedsSystem.world.npcStatus = () => ({});
        window.npcNeedsSystem.clockMs = 16000;
        seating.updateSeatedNPC(rig.behavior, null);
        assert.equal(skips(rig.log).length, 3, 'hostile cleared the stored reason');
        // A different stop key: the same reason logs again
        rig.pc.id = 'staff_pc_3';
        window.npcNeedsSystem.world.getObject = id => (id === 'staff_pc_3' ? rig.pc : null);
        window.npcManager.getNPC = () => ({ needsHome: 'staff_pc_3' });
        rig.ns.home = { x: 204, y: 172, roomId: 'open_plan', objectId: 'staff_pc_3' };
        window.npcNeedsSystem.clockMs = 20000;
        seating.updateSeatedNPC(rig.behavior, null);
        const got = skips(rig.log);
        assert.equal(got.length, 4, 'new stop key logs the same reason again');
        assert.equal(got[3].stop, 'at:staff_pc_3');
    } finally { rig.restore(); }
});

test('m4: starting a fetch clears the stored reason, so a later failure logs its new reason', () => {
    const chair = bodied('c1', { fetchedBy: 'colleague', fetchedAt: 0 });
    const rig = skipRig({ chairs: { c1: chair } });
    rig.behavior.goToAndStay = () => true;
    try {
        seating.updateSeatedNPC(rig.behavior, null);
        assert.match(String(skips(rig.log)[0].rejected), /c1:claimed/);
        window.npcNeedsSystem.clockMs = 70000;   // the claim has lapsed
        seating.updateSeatedNPC(rig.behavior, null);
        assert.ok(rig.behavior._fetch, 'fetch started');
        assert.equal(rig.behavior._seatSkipReason, undefined, 'the fetch attempt cleared the reason');
        // the fetch ends no_path: chair bad-listed, reservation gone
        rig.behavior._fetch = null;
        delete chair.seatedBy;
        rig.behavior._fetchBadChairs = new Set(['c1']);
        rig.behavior.isMoving = false;
        rig.behavior._goToStayDest = null;
        window.npcNeedsSystem.clockMs = 90000;   // past the 15 s fetch retry gap
        seating.updateSeatedNPC(rig.behavior, null);
        const got = skips(rig.log);
        assert.equal(got.length, 2);
        assert.match(String(got[1].rejected), /c1:bad/);
    } finally { rig.restore(); }
});

test('m4: starting a seat move clears the stored reason', () => {
    const chair = { x: 192, y: 160, width: 16, height: 26, depth: 186, active: true, objectId: 'pierce_chair',
        texture: { key: 'aw_chair_north_charcoal1' }, scenarioData: { id: 'pierce_chair' } };
    const rig = skipRig({ chairs: {} });
    try {
        seating.updateSeatedNPC(rig.behavior, null);
        assert.equal(rig.behavior._seatSkipReason, 'no_fetchable_chair');
        window.rooms.open_plan.objects.pierce_chair = chair;
        window.npcNeedsSystem.clockMs = 4000;
        assert.equal(seating.updateSeatedNPC(rig.behavior, { x: 320, y: 191 }), true);
        assert.ok(rig.behavior._seatMove, 'seat move under way');
        assert.equal(rig.behavior._seatSkipReason, undefined);
    } finally { rig.restore(); }
});

test('m5: a mount-stage seatNPC refusal logs seat_move_end seat_refused', () => {
    const chair = { x: 192, y: 160, width: 16, height: 26, depth: 186, active: true, objectId: 'pierce_chair',
        texture: { key: 'aw_chair_north_charcoal1' }, scenarioData: { id: 'pierce_chair' } };
    const rig = skipRig({ chairs: { pierce_chair: chair } });
    try {
        window.npcNeedsSystem.clockMs = 4000;
        rig.behavior._seatStopKey = 'at:staff_pc_2';
        seating.updateSeatedNPC(rig.behavior, { x: 320, y: 191 });
        assert.ok(rig.behavior._seatMove, 'seat move under way');
        chair.seatedBy = 'colleague';   // the place is taken before the mount
        for (let i = 0; i < 60 && rig.behavior._seatMove; i++) {
            const v = rig.sprite.body.velocity;
            rig.sprite.x += v.x * 0.05; rig.sprite.y += v.y * 0.05;
            seating.updateSeatedNPC(rig.behavior, { x: 320, y: 191 });
        }
        assert.ok(!rig.behavior._seat, 'not seated');
        const end = rig.log.find(e => e.ev === 'seat_move_end' && e.reason === 'seat_refused');
        assert.ok(end, 'seat_move_end seat_refused written');
        assert.equal(end.stage, 'mount');
    } finally { rig.restore(); }
});
