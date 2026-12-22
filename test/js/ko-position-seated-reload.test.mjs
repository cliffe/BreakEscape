// KO position on reload (docs/achitechture/KO_POSITION_ON_RELOAD.md, backlog "KO'd NPC lands
// somewhere else after a reload"). A reload places a KO'd NPC so its standing body centre is on
// the stored koX,koY: npc-sprites.js createNPCSprite shifts the sprite by
// offset + half body - displayHeight * originY, 31 px for the stock 80 px atlas (18x10 at 31,66).
// So the live body lies where the reload draws it only when the live sprite ends at koY - 31.
//
// Two ways it did not, both on real code (npc-hostile.js damageNPC + seating.js unseatNPC):
//  1. A seated NPC was unseated on the next behaviour tick, after the death animation had started
//     lowering the origin (moveFeetTo then reads the feet that much low and lifts the sprite), or
//     never, when no tick ran before the animation disabled the body (the body stayed posed).
//  2. A KO in the window after Phaser 3.60's body.reset() read a stale body.center (the sprite's
//     top-left plus half the body, 66 px above the feet) and stored that.
// Run: node test/js/ko-position-seated-reload.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const fileUrl = (rel) => dataUrl(readFileSync(join(js, rel), 'utf8'));

globalThis.window = { eventDispatcher: { emit: () => {} }, gameState: { globalVariables: {} } };

const hostileSrc = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8')
    .split("'../config/combat-config.js'").join(`'${fileUrl('config/combat-config.js')}'`)
    .split("'../events/combat-events.js'").join(`'${fileUrl('events/combat-events.js')}'`)
    .split("'../utils/global-condition.js'").join(`'${fileUrl('utils/global-condition.js')}'`)
    .split("'./hostile-config.js'").join(`'${fileUrl('systems/hostile-config.js')}'`)
    .split("'./glancing-hits.js'").join(`'${fileUrl('systems/glancing-hits.js')}'`)
    .split("'./hostile-phases.js'").join(`'${fileUrl('systems/hostile-phases.js')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
    .split("'./interaction-walls.js'").join(`'${fileUrl('systems/interaction-walls.js')}'`);
const { initNPCHostileSystem, koFeet } = await import(dataUrl(hostileSrc));
const seating = await import('../../public/break_escape/js/systems/seating.js');

const sys = initNPCHostileSystem();
window.npcHostileSystem = sys;
window.seating = seating;

// The stock 80 px atlas body (npc-sprites.js) and its restore shift: offset.y + h/2 - 80 * 0.5
const STAND = { w: 18, h: 10, ox: 31, oy: 66 };
const RESTORE_SHIFT_Y = STAND.oy + STAND.h / 2 - 40;   // 31
const RESTORE_SHIFT_X = STAND.ox + STAND.w / 2 - 40;   // 0

/** A sprite with a body that behaves like Phaser 3.60's Arcade body in the parts used here. */
function npcSprite(x, y) {
    const sprite = {
        x, y, scaleX: 1, scaleY: 1, originX: 0.5, originY: 0.5, displayWidth: 80, displayHeight: 80,
        active: true, texture: { key: 'npc_atlas' }, frame: { name: 'sit_south_frame_000' },
        get displayOriginX() { return this.originX * this.displayWidth; },
        get displayOriginY() { return this.originY * this.displayHeight; },
        setOrigin(ox, oy) { this.originX = ox; this.originY = oy; },
        setPosition(nx, ny) { this.x = nx; this.y = ny; },
        once() {}, on() {}, off() {}
    };
    const v = () => ({ x: 0, y: 0, copy(o) { this.x = o.x; this.y = o.y; } });
    sprite.body = {
        enable: true, immovable: true, width: STAND.w, height: STAND.h, offset: { x: STAND.ox, y: STAND.oy },
        position: v(), prev: v(), prevFrame: v(), center: { x: 0, y: 0 }, velocity: { x: 0, y: 0 },
        checkCollision: { none: false },
        setVelocity(a, b) { this.velocity.x = a; this.velocity.y = b; },
        setSize(w, h) { this.width = w; this.height = h; },
        setOffset(a, b) { this.offset.x = a; this.offset.y = b; },
        updateCenter() { this.center.x = this.position.x + this.width / 2; this.center.y = this.position.y + this.height / 2; },
        updateFromGameObject() {
            this.position.x = sprite.x + sprite.scaleX * (this.offset.x - sprite.displayOriginX);
            this.position.y = sprite.y + sprite.scaleY * (this.offset.y - sprite.displayOriginY);
            this.updateCenter();
        },
        // Phaser 3.60: the body goes to the sprite's top-left, ignoring the offset, until the next step
        reset(nx, ny) {
            sprite.setPosition(nx, ny);
            this.position.x = nx - sprite.displayOriginX; this.position.y = ny - sprite.displayOriginY;
            this.prev.copy(this.position); this.prevFrame.copy(this.position);
            this.updateCenter();
        }
    };
    sprite.body.updateFromGameObject();
    return sprite;
}

/** Where a reload draws the sprite for a stored koX,koY (npc-sprites.js createNPCSprite). */
function restoredSprite(koX, koY) {
    return { x: koX - RESTORE_SHIFT_X, y: koY - RESTORE_SHIFT_Y };
}

/** One live seated NPC: a swivel chair whose castor base is at (204, 178), the sprite in a sit pose above it. */
function seatedNpc(npcId) {
    const chair = { isSwivelChair: true, originalTexture: 'chair-white-1-rotate3', currentFrame: 2,
        texture: { key: 'chair-white-1-rotate3' }, x: 196, y: 156, width: 16, height: 26, depth: 190, active: true,
        objectId: `${npcId}_chair`, scaleX: 1, scaleY: 1, displayOriginX: 0, displayOriginY: 0,
        scene: { textures: { exists: () => false } } };
    // enable false: no ghost collision pair to register (no physics world here)
    chair.body = { enable: false, immovable: false, offset: { x: 0, y: 18 }, width: 16, height: 8, velocity: { x: 0, y: 0 },
        x: 196, y: 176, setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; }, reset() {} };
    const sprite = npcSprite(204, 165);   // the sit pose: hip on the seat, well above standing-on-the-castors
    // The seated block on the castor base, as fitSeatedBody leaves it
    sprite.body.setSize(16, 8);
    sprite.body.setOffset(204 - sprite.x - 8 + 40, 178 - sprite.y - 4 + 40);
    sprite.body.updateFromGameObject();
    const behavior = { npcId, sprite, roomId: 'open_plan', direction: 'down', playAnimation() {},
        _seat: { chair, seat: seating.seatSpec(chair), facing: 'east', homeFacing: 'east', place: 0, facePlayer: false,
            saved: { none: false, immovable: false, chairImmovable: false, w: STAND.w, h: STAND.h, ox: STAND.ox, oy: STAND.oy },
            standAt: null } };
    return { sprite, behavior, chair };
}

function withNpc(npcId, sprite, behavior, fn) {
    const saved = { mgr: window.npcManager, bm: window.npcBehaviorManager, rooms: window.rooms };
    window.npcManager = { getNPC: (id) => (id === npcId ? { _sprite: sprite, roomId: 'open_plan' } : null) };
    window.npcBehaviorManager = { getBehavior: (id) => (id === npcId ? behavior : null) };
    window.rooms = {};
    try { return fn(); } finally { Object.assign(window, { npcManager: saved.mgr, npcBehaviorManager: saved.bm, rooms: saved.rooms }); }
}

/** The death animation's end state (npc-hostile.js playNPCDeathAnimation): origin lowered 40 px, sprite.y kept. */
function deathOriginShift(sprite) { sprite.setOrigin(sprite.originX, sprite.originY - 0.5); }

test('seated KO, the behaviour tick comes after the death animation lowered the origin: body lies where the reload puts it', () => {
    const { sprite, behavior } = seatedNpc('sitter_late_tick');
    withNpc('sitter_late_tick', sprite, behavior, () => {
        sys.setNPCHostile('sitter_late_tick', true);
        sys.damageNPC('sitter_late_tick', 10_000);
        deathOriginShift(sprite);
        seating.updateSeatedNPC(behavior, null);   // the next behaviour tick
    });
    const rec = sys.exportHostility().sitter_late_tick;
    assert.deepEqual([rec.koX, rec.koY], [204, 178], 'stored at the seat block centre (the castor base)');
    const back = restoredSprite(rec.koX, rec.koY);
    assert.ok(Math.abs(sprite.x - back.x) <= 1 && Math.abs(sprite.y - back.y) <= 1,
        `live sprite ${sprite.x},${sprite.y} vs after reload ${back.x},${back.y}`);
    assert.equal(behavior._seat, null, 'off the seat');
});

test('seated KO with no behaviour tick before the body is disabled: body lies where the reload puts it', () => {
    const { sprite, behavior, chair } = seatedNpc('sitter_no_tick');
    chair.seatedBy = 'sitter_no_tick';
    withNpc('sitter_no_tick', sprite, behavior, () => {
        sys.setNPCHostile('sitter_no_tick', true);
        sys.damageNPC('sitter_no_tick', 10_000);
        deathOriginShift(sprite);
        sprite.body.enable = false;   // animationcomplete: NPCBehavior.update returns early from now on
    });
    const rec = sys.exportHostility().sitter_no_tick;
    const back = restoredSprite(rec.koX, rec.koY);
    assert.ok(Math.abs(sprite.x - back.x) <= 1 && Math.abs(sprite.y - back.y) <= 1,
        `live sprite ${sprite.x},${sprite.y} vs after reload ${back.x},${back.y}`);
    assert.equal(chair.seatedBy, undefined, 'the chair is let go');
    assert.equal(sprite.body.checkCollision.none, true, 'the KO keeps collisions off');
});

test('KO straight after a body.reset() (stale body.center) stores the feet, not the top-left', () => {
    const sprite = npcSprite(100, 200);
    sprite.body.reset(112, 208);   // e.g. _nudgeToWalkable or the snap home, then a punch in the same update
    assert.equal(sprite.body.center.y, 208 - 40 + 5, 'body.center is stale here (Phaser 3.60 reset)');
    withNpc('reset_then_ko', sprite, null, () => {
        sys.setNPCHostile('reset_then_ko', true);
        sys.damageNPC('reset_then_ko', 10_000);
    });
    const rec = sys.exportHostility().reset_then_ko;
    assert.deepEqual([rec.koX, rec.koY], [112, 239], 'the feet: sprite y + 31');
    assert.deepEqual(restoredSprite(rec.koX, rec.koY), { x: 112, y: 208 }, 'the reload draws it where it fell');
});

test('standing KO is unchanged: the feet are body.center when the body is in step', () => {
    const sprite = npcSprite(300, 120);
    withNpc('stander', sprite, null, () => {
        sys.setNPCHostile('stander', true);
        sys.damageNPC('stander', 10_000);
    });
    const rec = sys.exportHostility().stander;
    assert.deepEqual([rec.koX, rec.koY], [300, 151]);
    assert.deepEqual(restoredSprite(rec.koX, rec.koY), { x: 300, y: 120 });
});

test('koFeet falls back to body.center, then the sprite anchor', () => {
    assert.deepEqual(koFeet({ x: 1, y: 2, body: { center: { x: 5, y: 6 } } }), { x: 5, y: 6 });
    assert.deepEqual(koFeet({ x: 1, y: 2 }), { x: 1, y: 2 });
    const s = npcSprite(50, 60);
    assert.deepEqual(koFeet(s), { x: 50, y: 91 });
});
