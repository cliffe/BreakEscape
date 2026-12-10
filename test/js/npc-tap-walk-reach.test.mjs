// NPC tap-to-talk reach (plan npc-talk-reach): where the tap walk aims, whether the walk's stop rule keeps it inside
// talk range, why the old 24+3px formula lost the coin toss, which people a talk is refused for, and what the path
// avoid rule does with a stand point beside a body. Real interaction-reach.js, npc-reach.js and path-avoid.js, no stubs.
// Run: bin/test-js test/js/npc-tap-walk-reach.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const root = '../../public/break_escape/js/';
const { npcStandPoint, npcTalkBlocked } = await import(root + 'systems/interaction-reach.js');
const { npcReachDistSq } = await import(root + 'systems/npc-reach.js');
const { crossesAvoidRect } = await import(root + 'systems/path-avoid.js');
const C = await import(root + 'utils/constants.js');

const RANGE = C.INTERACTION_RANGE;                 // 32
const ARRIVAL = C.ARRIVAL_THRESHOLD;               // 8: the walk ends this close to its target
const STAND = RANGE - ARRIVAL - 2;                 // 22: game.js NPC_STAND_OFFSET
const FOOT_D = { x: 0, y: 31 };                    // the player's body centre sits 31px below its sprite centre
const SIDES = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => {
    const l = Math.hypot(x, y); return { x: x / l, y: y / l };
});

test('constants the build leans on', () => {
    assert.equal(RANGE, 32);
    assert.equal(ARRIVAL, 8);
    assert.equal(STAND, 22);
    assert.equal(C.SPRITE_PADDING_BOTTOM_ATLAS, 6);
    assert.equal(C.SPRITE_PADDING_BOTTOM_LEGACY, 4);
});

// ── helpers ─────────────────────────────────────────────────────────────────────────────────────────────

/** The talk reach as interactions.js measures it: sprite centre to sprite centre, or her body for a static NPC. */
function reach(playerSprite, npc) {
    const player = { x: playerSprite.x, y: playerSprite.y, body: { center: { x: playerSprite.x + FOOT_D.x, y: playerSprite.y + FOOT_D.y } } };
    const plain = (player.x - npc.x) ** 2 + (player.y - npc.y) ** 2;
    return Math.sqrt(npcReachDistSq(player, npc, plain));
}

/** movePlayerToPoint's stop rule: a straight walk that ends the first step its feet are within ARRIVAL of the target. */
function walk(startFeet, target, step = 0.5) {
    let f = { ...startFeet };
    for (let i = 0; i < 100000; i++) {
        const dx = target.x - f.x, dy = target.y - f.y, d = Math.hypot(dx, dy);
        if (d <= ARRIVAL) return f;
        const s = Math.min(step, d);
        f = { x: f.x + dx / d * s, y: f.y + dy / d * s };
    }
    throw new Error('walk did not end');
}
const spriteOfFeet = (f) => ({ x: f.x - FOOT_D.x, y: f.y - FOOT_D.y });

/** A player 150px out on one of the 8 sides, walking at the new stand point; returns the reach the walk ends at. */
function newEnd(npc, side, bodyRect = null, maxOffset = STAND) {
    const playerSprite = { x: npc.x + side.x * 150, y: npc.y + side.y * 150 };
    const stand = npcStandPoint({ playerSprite, playerFootD: FOOT_D, npcCentre: { x: npc.x, y: npc.y }, bodyRect, maxOffset });
    const startFeet = { x: playerSprite.x + FOOT_D.x, y: playerSprite.y + FOOT_D.y };
    const ended = walk(startFeet, stand);
    return { stand, endReach: reach(spriteOfFeet(ended), npc) };
}

/** The retired game.js formula: stop 24px short on the line to a point npcBottomY, 3px+ below her feet. */
function oldStand(npc, playerSprite, { height, originY = 0.5, isAtlas }) {
    const toBottom = height * (1 - originY);
    const pad = isAtlas ? C.SPRITE_PADDING_BOTTOM_ATLAS : C.SPRITE_PADDING_BOTTOM_LEGACY;
    const npcBottomY = npc.y + toBottom - pad;
    const dx = npc.x - playerSprite.x, dy = npcBottomY - playerSprite.y, d = Math.hypot(dx, dy);
    const stop = C.TILE_SIZE * 0.75;
    return { x: npc.x - dx / d * stop, y: npcBottomY - dy / d * stop };   // a feet target, as movePlayerToPoint takes it
}
function oldEnd(npc, side, geom) {
    // movePlayerToPoint takes a feet target and the old stand was built in the feet frame (npcBottomY is her feet),
    // so the player's sprite ends 27px from hers: the plan's section 1 figure
    const playerSprite = { x: npc.x + side.x * 150, y: npc.y + side.y * 150 };
    const stand = oldStand(npc, playerSprite, geom);
    const startFeet = { x: playerSprite.x + FOOT_D.x, y: playerSprite.y + FOOT_D.y };
    return reach(spriteOfFeet(walk(startFeet, stand)), npc);
}

// ── npcStandPoint: 8 sides ──────────────────────────────────────────────────────────────────────────────

test('npcStandPoint, 80px atlas: from every side the stand is 22px from her centre in her reach frame', () => {
    const npc = { x: 300, y: 300 };
    for (const side of SIDES) {
        const playerSprite = { x: npc.x + side.x * 120, y: npc.y + side.y * 120 };
        const p = npcStandPoint({ playerSprite, playerFootD: FOOT_D, npcCentre: npc, maxOffset: STAND });
        // The feet target minus the foot offset is the sprite position the player will have there
        const sprite = { x: p.x - FOOT_D.x, y: p.y - FOOT_D.y };
        assert.ok(Math.abs(Math.hypot(sprite.x - npc.x, sprite.y - npc.y) - STAND) < 1e-9, `side ${side.x},${side.y}`);
        assert.ok(Math.abs((sprite.x - npc.x) - side.x * STAND) < 1e-9);
        assert.ok(Math.abs((sprite.y - npc.y) - side.y * STAND) < 1e-9);
    }
});

test('npcStandPoint, 80px atlas: the walk ends inside 32px of her on all 8 sides, at most 22 + 8 = 30', () => {
    const npc = { x: 300, y: 300, isAtlas: true, height: 80 };
    for (const side of SIDES) {
        const { endReach } = newEnd(npc, side);
        assert.ok(endReach <= RANGE, `side ${side.x},${side.y} ended ${endReach}`);
        assert.ok(endReach <= STAND + ARRIVAL + 1e-6, `side ${side.x},${side.y} ended ${endReach}`);
        assert.ok(endReach >= STAND - 1e-6);
    }
});

test('tall atlas (_reachDy 24): reach measures to the body-anchored centre, and a walkable stand point exists in reach', () => {
    // A 128px atlas: her sprite centre sits ~24px above her feet more than an 80px one's. The talk reach, the stand
    // point and combat all use sprite.y + _reachDy (game.js npcReachCentre, npc-reach.js).
    const DY = 24;
    const tall = { x: 300, y: 300, isAtlas: true, height: 128, _reachDy: DY, _staticNpc: false };
    const centre = { x: tall.x, y: tall.y + DY };
    for (const side of SIDES) {
        const playerSprite = { x: centre.x + side.x * 150, y: centre.y + side.y * 150 };
        const stand = npcStandPoint({ playerSprite, playerFootD: FOOT_D, npcCentre: centre, maxOffset: STAND });
        const ended = walk({ x: playerSprite.x + FOOT_D.x, y: playerSprite.y + FOOT_D.y }, stand);
        const endReach = reach(spriteOfFeet(ended), tall);
        assert.ok(endReach <= RANGE, `side ${side.x},${side.y} ended ${endReach}`);
        // The stand point itself is in reach (a walkable stand point exists within reach)
        assert.ok(reach(spriteOfFeet(stand), tall) <= STAND + 1e-6, 'the stand is within 22px by the same measure');
    }
    // From directly south, with her body (40x14 at her feet) in the way: the old plain measure put the stand 22px
    // below the raw sprite centre, which is inside her body; the new one is below it
    const south = { x: tall.x, y: tall.y + 150 };
    const stand = npcStandPoint({ playerSprite: south, playerFootD: FOOT_D, npcCentre: centre, maxOffset: STAND });
    const bodyBottom = tall.y + 31 + DY + 7;
    assert.ok(stand.y - 5 > bodyBottom - 8, `stand feet y ${stand.y} clear of her body bottom ${bodyBottom}`);
    // And measuring to the raw centre would call the same spot out of reach
    const rawFeet = { x: tall.x, y: tall.y + 24 + 22 + 31 };
    const plainOnly = Math.hypot(rawFeet.x - FOOT_D.x - tall.x, rawFeet.y - FOOT_D.y - tall.y);
    assert.ok(plainOnly > RANGE - 1 || plainOnly > STAND, 'the plain measure from that spot is beyond 22px');
    assert.ok(reach({ x: rawFeet.x - FOOT_D.x, y: rawFeet.y - FOOT_D.y }, tall) <= STAND + 1e-6, 'the composed measure is in reach');
});

test('npcReachDistSq: 80px and legacy sprites (no _reachDy) keep the plain measure unchanged', () => {
    const p = { x: 300, y: 330, body: { center: { x: 300, y: 361 } } };
    for (const npc of [{ x: 300, y: 300 }, { x: 300, y: 300, _reachDy: 0 }]) {
        assert.equal(npcReachDistSq(p, npc, 900), 900);
    }
});

test('npcReachDistSq: an 80px atlas with a small _reachDy (deep_one, 7) measures to the shifted centre and replaces base (build R2 m4)', () => {
    const npc = { x: 300, y: 300, _reachDy: 7 };
    const p = { x: 300, y: 327 };   // 27px below the raw centre, 20px below the shifted one
    assert.equal(npcReachDistSq(p, npc, 1), 400, 'a smaller base is not used');
    assert.equal(npcReachDistSq(p, npc, 1e6), 400, 'a larger base is not used');
    const north = { x: 300, y: 280 };   // 20px north of the raw centre, 27px from the shifted one
    assert.equal(npcReachDistSq(north, npc, 400), 729);
});

test('npcStandPoint, legacy 64px sprite: 8 sides, ends inside range', () => {
    const legacy = { x: 300, y: 300, isAtlas: false, height: 64 };
    for (const side of SIDES) {
        const { endReach } = newEnd(legacy, side);
        assert.ok(endReach <= RANGE, `side ${side.x},${side.y} ended ${endReach}`);
    }
});

test('npcStandPoint, static body rect: 8 sides, the body edge measure keeps the walk inside range', () => {
    // A static NPC's body can sit well off her sprite centre (a bed): reach is the nearer of the two measures
    const npc = { x: 300, y: 300, _staticNpc: true, body: { x: 280, y: 306, width: 40, height: 24 } };
    for (const side of SIDES) {
        const { stand, endReach } = newEnd(npc, side, npc.body);
        assert.ok(endReach <= RANGE, `side ${side.x},${side.y} ended ${endReach}`);
        // It is never a longer walk than the centre stand
        const playerSprite = { x: npc.x + side.x * 150, y: npc.y + side.y * 150 };
        const centre = npcStandPoint({ playerSprite, playerFootD: FOOT_D, npcCentre: npc, maxOffset: STAND });
        const feet = { x: playerSprite.x + FOOT_D.x, y: playerSprite.y + FOOT_D.y };
        assert.ok(Math.hypot(stand.x - feet.x, stand.y - feet.y) <= Math.hypot(centre.x - feet.x, centre.y - feet.y) + 1e-9);
    }
});

test('npcStandPoint, static body: from the north the edge stand is 22px outside the rect, nearer than the centre stand', () => {
    const body = { x: 280, y: 306, width: 40, height: 24 };
    const npc = { x: 300, y: 300 };
    const p = npcStandPoint({ playerSprite: { x: 300, y: 100 }, playerFootD: FOOT_D, npcCentre: npc, bodyRect: body, maxOffset: STAND });
    assert.ok(Math.abs(p.x - 300) < 1e-9);
    assert.ok(Math.abs(p.y - (body.y - STAND)) < 1e-9);   // the body's top edge, 22px up
    const c = npcStandPoint({ playerSprite: { x: 300, y: 100 }, playerFootD: FOOT_D, npcCentre: npc, maxOffset: STAND });
    assert.ok(p.y < c.y);   // aimed at the near edge, not at her centre (the centre stand is further down)
});

test('npcStandPoint: feet inside the body, no body, an empty body and a player on her centre all give a usable point', () => {
    const npc = { x: 300, y: 300 };
    const centre = npcStandPoint({ playerSprite: { x: 300, y: 80 }, playerFootD: FOOT_D, npcCentre: npc, maxOffset: STAND });
    // Feet inside the body: no side to stand on, so the centre stand
    const inside = npcStandPoint({ playerSprite: { x: 300, y: 290 - 31 }, playerFootD: FOOT_D, npcCentre: npc,
        bodyRect: { x: 280, y: 280, width: 40, height: 40 }, maxOffset: STAND });
    assert.ok(Number.isFinite(inside.x) && Number.isFinite(inside.y));
    for (const bodyRect of [null, undefined, { x: 0, y: 0, width: 0, height: 10 }, { x: 0, y: 0, width: 10, height: 0 }]) {
        assert.deepEqual(npcStandPoint({ playerSprite: { x: 300, y: 80 }, playerFootD: FOOT_D, npcCentre: npc, bodyRect, maxOffset: STAND }), centre);
    }
    const on = npcStandPoint({ playerSprite: { x: 300, y: 300 }, playerFootD: FOOT_D, npcCentre: npc, maxOffset: STAND });
    assert.deepEqual(on, { x: 300, y: 300 + STAND + FOOT_D.y });   // no direction: due south
    const noFoot = npcStandPoint({ playerSprite: { x: 300, y: 80 }, npcCentre: npc, maxOffset: STAND });
    assert.deepEqual(noFoot, { x: 300, y: 300 - STAND });
    const nan = npcStandPoint({ playerSprite: { x: 300, y: 80 }, playerFootD: { x: NaN, y: undefined }, npcCentre: npc, maxOffset: STAND });
    assert.deepEqual(nan, noFoot);
});

test('npcStandPoint: the retry offset (10px) aims past the first stand, nearer her', () => {
    const npc = { x: 300, y: 300 };
    const first = npcStandPoint({ playerSprite: { x: 300, y: 80 }, playerFootD: FOOT_D, npcCentre: npc, maxOffset: STAND });
    const retry = npcStandPoint({ playerSprite: { x: 300, y: 80 }, playerFootD: FOOT_D, npcCentre: npc, maxOffset: 10 });
    assert.ok(Math.abs(Math.hypot(retry.x - first.x, retry.y - first.y) - (STAND - 10)) < 1e-9);
});

// ── the stop rule ───────────────────────────────────────────────────────────────────────────────────────

test('stop rule: a walk ends 0 to 8px short of its target, never past it', () => {
    const target = { x: 100, y: 100 };
    for (const side of SIDES) {
        for (const step of [0.5, 1, 2.7, 5]) {
            const start = { x: target.x + side.x * 200, y: target.y + side.y * 200 };
            const end = walk(start, target, step);
            const d = Math.hypot(end.x - target.x, end.y - target.y);
            assert.ok(d <= ARRIVAL + 1e-9, `step ${step} ended ${d} out`);
            assert.ok(d > ARRIVAL - step - 1e-9);
            // It stays on its side of the target: nearer her than the start, never beyond the target
            assert.ok(Math.hypot(end.x - start.x, end.y - start.y) <= Math.hypot(target.x - start.x, target.y - start.y) + 1e-9);
        }
    }
});

test('stop rule: stand offset 22 plus the 8px threshold is the 30px worst case, 2px inside the 32px range', () => {
    assert.equal(STAND + ARRIVAL, 30);
    assert.ok(STAND + ARRIVAL < RANGE);
    // Worst case of all: a fine step makes the walk stop at exactly the threshold
    const npc = { x: 300, y: 300 };
    for (const side of SIDES) {
        const { endReach } = newEnd(npc, side);
        assert.ok(endReach <= 30 + 1e-6);
    }
});

// ── the old formula ─────────────────────────────────────────────────────────────────────────────────────

test('old 24+3px formula: an 80px atlas tapped from due south ends 27 to 35px out, so it fails above 32', () => {
    const npc = { x: 300, y: 300 };
    const south = SIDES[0];
    const geom = { height: 80, originY: 0.5, isAtlas: true };
    // The stand's sprite offset is 27: the plan's measured 27.7 to 34.4
    const stand = oldStand(npc, { x: 300, y: 450 }, geom);
    assert.equal(stand.y - npc.y - FOOT_D.y, 27);
    // Whole band, by walking at it with each step size (the stop lands anywhere 0 to 8 short)
    const ends = [];
    for (const step of [0.5, 1, 1.7, 2.9, 4.3, 6.1, 7.9]) {
        const playerSprite = { x: 300, y: 450 };
        ends.push(reach(spriteOfFeet(walk({ x: playerSprite.x, y: playerSprite.y + FOOT_D.y }, stand, step)), npc));
    }
    assert.ok(Math.min(...ends) >= 27 - 1e-6 && Math.max(...ends) <= 35 + 1e-6);
    assert.ok(ends.some((e) => e > RANGE), 'some stops are out of range: the coin toss');
    assert.ok(ends.some((e) => e <= RANGE), 'and some are in range');
    // The new stand never does that
    for (const step of [0.5, 1, 1.7, 2.9, 4.3, 6.1, 7.9]) {
        const playerSprite = { x: 300, y: 450 };
        const p = npcStandPoint({ playerSprite, playerFootD: FOOT_D, npcCentre: npc, maxOffset: STAND });
        const e = reach(spriteOfFeet(walk({ x: playerSprite.x, y: playerSprite.y + FOOT_D.y }, p, step)), npc);
        assert.ok(e <= RANGE, `new formula, step ${step}: ${e}`);
    }
    // Fine-step worst case (a stop at the threshold) on the south side is out of range with the old, in range with the new
    assert.ok(oldEnd(npc, south, geom) > RANGE);
    assert.ok(newEnd(npc, south).endReach <= RANGE);
});

test('old formula, tall atlas: never in range from the south, the new one is', () => {
    const npc = { x: 300, y: 300, _reachDy: -8 };
    const tall = { height: 96, originY: 0.5, isAtlas: true };
    assert.ok(oldEnd(npc, SIDES[0], tall) > RANGE);
    // The new stand is aimed at the body-anchored centre the reach measures to (game.js npcReachCentre)
    const centre = { x: npc.x, y: npc.y + npc._reachDy };
    const playerSprite = { x: centre.x, y: centre.y + 150 };
    const stand = npcStandPoint({ playerSprite, playerFootD: FOOT_D, npcCentre: centre, maxOffset: STAND });
    const ended = walk({ x: playerSprite.x, y: playerSprite.y + FOOT_D.y }, stand);
    assert.ok(reach(spriteOfFeet(ended), npc) <= RANGE);
});

test('old formula over 8 sides: at least one side ends out of range for the 80px atlas, none with the new stand', () => {
    const npc = { x: 300, y: 300 };
    const geom = { height: 80, originY: 0.5, isAtlas: true };
    const oldOut = SIDES.filter((s) => oldEnd(npc, s, geom) > RANGE);
    assert.ok(oldOut.length >= 1);
    for (const s of SIDES) assert.ok(newEnd(npc, s).endReach <= RANGE);
});

// ── npcTalkBlocked ──────────────────────────────────────────────────────────────────────────────────────

function withWorld({ hostile = [], walkingOut = [] } = {}, fn) {
    const saved = { h: window.npcHostileSystem, b: window.npcBehaviorManager };
    window.npcHostileSystem = { isNPCHostile: (id) => hostile.includes(id), isNPCKO: () => false };
    window.npcBehaviorManager = { isWalkingOut: (id) => walkingOut.includes(id) };
    try { return fn(); } finally { window.npcHostileSystem = saved.h; window.npcBehaviorManager = saved.b; }
}

test('npcTalkBlocked: hostile and walking-out people are refused, a plain NPC is not', () => {
    withWorld({ hostile: ['guard'], walkingOut: ['visitor'] }, () => {
        assert.equal(npcTalkBlocked({ npcId: 'guard' }), true);
        assert.equal(npcTalkBlocked({ npcId: 'visitor' }), true);
        assert.equal(npcTalkBlocked({ npcId: 'gwen' }), false);
    });
});

test('npcTalkBlocked: no sprite, no npcId, and missing systems are all false', () => {
    withWorld({ hostile: ['guard'] }, () => {
        assert.equal(npcTalkBlocked(null), false);
        assert.equal(npcTalkBlocked(undefined), false);
        assert.equal(npcTalkBlocked({}), false);
        assert.equal(npcTalkBlocked({ npcId: '' }), false);
    });
    const saved = { h: window.npcHostileSystem, b: window.npcBehaviorManager };
    delete window.npcHostileSystem; delete window.npcBehaviorManager;
    try { assert.equal(npcTalkBlocked({ npcId: 'gwen' }), false); }
    finally { window.npcHostileSystem = saved.h; window.npcBehaviorManager = saved.b; }
    window.npcHostileSystem = { isNPCHostile: () => true };   // a manager with no isWalkingOut is not a crash
    window.npcBehaviorManager = {};
    try { assert.equal(npcTalkBlocked({ npcId: 'x' }), true); }
    finally { window.npcHostileSystem = saved.h; window.npcBehaviorManager = saved.b; }
});

test('npcTalkBlocked: a knocked-out hostile keeps isHostile, so it stays blocked (no icon, no talk)', () => {
    const saved = { h: window.npcHostileSystem, b: window.npcBehaviorManager };
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => true };
    window.npcBehaviorManager = { isWalkingOut: () => false };
    try { assert.equal(npcTalkBlocked({ npcId: 'guard' }), true); }
    finally { window.npcHostileSystem = saved.h; window.npcBehaviorManager = saved.b; }
});

test('npcTalkBlocked: it is not the same question as a locked social channel (left to its own toast)', () => {
    withWorld({}, () => {
        assert.equal(npcTalkBlocked({ npcId: 'gwen', socialLocked: true, locked: true }), false);
    });
});

// ── crossesAvoidRect, 6px margin (R3-m5) ────────────────────────────────────────────────────────────────

test('crossesAvoidRect: a stand point within 6px of her body rect ignores that rect, so the stand wins', () => {
    // Her body rect (npc-pathfinding getNpcBodyRects) as the avoid rect; the walk comes from the north and ends beyond it
    const body = { left: 280, top: 300, right: 320, bottom: 324 };
    // 4px past the bottom edge: inside the 6px skip, so a walk straight through her is not refused
    assert.equal(crossesAvoidRect(300, 100, 300, body.bottom + 4, [body]), false);
    // Exactly at the 6px edge still skips
    assert.equal(crossesAvoidRect(300, 100, 300, body.bottom + 6, [body]), false);
    // 7px past: the rect counts and the walk through it is refused
    assert.equal(crossesAvoidRect(300, 100, 300, body.bottom + 7, [body]), true);
});

test('crossesAvoidRect: a stand point that stops 22px outside her body, short of the rect, never crosses it', () => {
    const body = { left: 280, top: 300, right: 320, bottom: 324 };
    // From the north, stand 22px above the top edge: clear of the rect and its 2px margin
    assert.equal(crossesAvoidRect(300, 100, 300, body.top - 22, [body]), false);
    // The start inside the rect (a player already standing against her) is skipped too
    assert.equal(crossesAvoidRect(300, body.top + 5, 300, 500, [body]), false);
    // Walking across the rect to a stand point on the far side crosses it, once the end is more than 6px beyond
    assert.equal(crossesAvoidRect(300, 100, 300, body.bottom + 22, [body]), true);
});

test('crossesAvoidRect: the stand-inside-the-body case wins over the plain check, on every side of the rect', () => {
    const body = { left: 280, top: 300, right: 320, bottom: 324 };
    const ends = [[300, body.top - 5], [300, body.bottom + 5], [body.left - 5, 312], [body.right + 5, 312]];
    const starts = [[300, 100], [300, 500], [100, 312], [500, 312]];
    ends.forEach(([ex, ey], i) => {
        const [sx, sy] = starts[i];
        assert.equal(crossesAvoidRect(sx, sy, ex, ey, [body]), false, `end ${ex},${ey}`);
    });
});

test('game.js: both stand searches centre their rings on her reach centre (build R2 m3)', async () => {
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const src = readFileSync(fileURLToPath(new URL('../../public/break_escape/js/core/game.js', import.meta.url)), 'utf8');
    const calls = src.split('findClearStandPoint(npc,').slice(1).map((c) => c.slice(0, c.indexOf('})') + 2));
    assert.equal(calls.length, 2, 'the retry search and the through-a-wall walk');
    for (const c of calls) assert.match(c, /centre: npcReachCentre\(npc\)/);
});
