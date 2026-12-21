// A tap 1-2 px off a small object's art still uses it (tap-pick.js smallObjectSlopPoint,
// game.js pointerdown). Plain: node test/js/tap-object-slop.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { smallObjectSlopPoint, opaqueAt, opaqueNear, pixelHits } from '../../public/break_escape/js/systems/tap-pick.js';

// A top-left-origin sprite of w x h, fully opaque inside its box
const sprite = (id, x, y, w, h, extra = {}) => ({
    id, x, y, width: w, height: h, originX: 0, originY: 0, scaleX: 1, scaleY: 1, rotation: 0,
    frame: { realWidth: w, realHeight: h, name: '__BASE' }, texture: { key: 't_' + id },
    interactable: true, active: true, visible: true, alpha: 1, depth: 10, ...extra
});
const alphaAt = () => 255;      // opaque everywhere inside the box (opaqueAt bounds-checks first)
const deps = (extra = {}) => ({ alphaAt, exactHit: () => false, ...extra });

// Panel 16x16 at (266,99): box x 266..282, y 99..115
const panel = () => sprite('panel', 266, 99, 16, 16);

test('a small object tapped 1 and 2 px outside its box is hit, snapped to its nearest pixel', () => {
    const p = panel();
    const one = smallObjectSlopPoint(264.5, 105, [p], deps());       // 1.5 px left of x 266
    assert.ok(one && one.object === p);
    assert.ok(opaqueAt(p, one.x, one.y, alphaAt), 'the snapped point is on the art');
    const two = smallObjectSlopPoint(264, 105, [p], deps());          // exactly 2 px left
    assert.ok(two && two.object === p && opaqueAt(p, two.x, two.y, alphaAt));
    const below = smallObjectSlopPoint(270, 117, [p], deps());        // 2 px under y 115
    assert.ok(below && below.object === p);
});

test('3 px outside is not a hit', () => {
    assert.equal(smallObjectSlopPoint(263, 105, [panel()], deps()), null);
    assert.equal(smallObjectSlopPoint(270, 118, [panel()], deps()), null);
});

test('a large object keeps the exact test', () => {
    const desk = sprite('desk', 100, 100, 48, 24);
    assert.equal(smallObjectSlopPoint(98, 110, [desk], deps()), null, '2 px off a large desk is no hit');
    const wide = sprite('rail', 100, 100, 17, 17);
    assert.equal(smallObjectSlopPoint(98, 105, [wide], deps()), null, 'over 16 px on both sides is large');
    const edge = sprite('edge', 100, 100, 16, 17);
    assert.ok(smallObjectSlopPoint(98, 105, [edge], deps()), '16 x 17 is small: short side 16, long side under 32');
});

test('an exact hit on A beats a slop hit on adjacent B', () => {
    // tap is exactly on A (exactHit true): no snap towards B at all
    const a = sprite('a', 100, 100, 16, 16), b = sprite('b', 117, 100, 16, 16);
    assert.equal(smallObjectSlopPoint(116, 108, [a, b], deps({ exactHit: () => true })), null);
    // without an exact hit, the nearer of the two wins (a 1 px off, b 2 px off)
    const b2 = sprite('b2', 118, 100, 16, 16, { depth: 99 });
    assert.equal(smallObjectSlopPoint(116.5, 108, [a, b2], deps()).object, a, 'nearer beats topmost');
});

test('the nearer of two slop hits wins, then the topmost', () => {
    const a = sprite('a', 100, 100, 16, 16, { depth: 5 }), b = sprite('b', 120, 100, 16, 16, { depth: 9 });
    assert.equal(smallObjectSlopPoint(117, 108, [a, b], deps()).object, a, 'a is 1 px off, b 3 px');
    // d is 1 px away, c 2 px: d wins
    const c = sprite('c', 100, 100, 16, 16, { depth: 5 }), d = sprite('d', 118, 100, 16, 16, { depth: 9 });
    assert.equal(smallObjectSlopPoint(117, 108, [c, d], deps()).object, d);
});

test('an NPC figure, a door or any exact hit at the tap stops the slop (exactHit)', () => {
    // game.js builds exactHit from objects on their pixels, a door and an NPC figure within its 2 px slop
    const p = panel();
    let npcFigureAtTap = true;
    const npc = sprite('npc', 250, 90, 20, 32);
    const exactHit = () => npcFigureAtTap && opaqueNear(npc, 264, 105, alphaAt);
    assert.equal(smallObjectSlopPoint(264, 105, [p], deps({ exactHit })), null, 'the NPC keeps the tap');
    npcFigureAtTap = false;
    assert.ok(smallObjectSlopPoint(264, 105, [p], deps({ exactHit })), 'without the NPC the panel takes it');
});

test('a slop hit does not revive an object or door that the rules drop: only eligible, shown, interactable ones count', () => {
    const p = panel();
    assert.equal(smallObjectSlopPoint(264, 105, [{ ...p, interactable: false }], deps()), null);
    assert.equal(smallObjectSlopPoint(264, 105, [{ ...p, visible: false }], deps()), null);
    assert.equal(smallObjectSlopPoint(264, 105, [{ ...p, active: false }], deps()), null);
    assert.equal(smallObjectSlopPoint(264, 105, [{ ...p, alpha: 0 }], deps()), null);
    assert.equal(smallObjectSlopPoint(264, 105, [p], deps({ eligible: () => false })), null, 'another room, a seat or swivel prop');
    assert.equal(smallObjectSlopPoint(264, 105, [p], { exactHit: () => false }), null, 'no alpha test, no slop');
});

test('the snapped point is an exact pixel hit, so pixelHits (rules E and F) treat it like an exact tap', () => {
    const p = panel();
    const snap = smallObjectSlopPoint(264, 105, [p], deps());
    const hits = pixelHits({ objectsUnderTap: [p], npcsUnderTap: [] }, {
        onPixels: (s) => opaqueAt(s, snap.x, snap.y, alphaAt, { unreadable: false }), npcOnFigure: () => false
    });
    assert.deepEqual(hits.allHits, [p]);
    // and the unsnapped tap, as before, is no hit
    const miss = pixelHits({ objectsUnderTap: [p], npcsUnderTap: [] }, {
        onPixels: (s) => opaqueAt(s, 264, 105, alphaAt, { unreadable: false }), npcOnFigure: () => false
    });
    assert.deepEqual(miss.allHits, []);
});

test('NPC behaviour is unchanged: opaqueNear keeps 2 px and objects keep opaqueAt exactness', () => {
    const npc = sprite('npc', 100, 100, 20, 32);
    assert.equal(opaqueNear(npc, 98, 110, alphaAt), true);
    assert.equal(opaqueNear(npc, 97, 110, alphaAt), false);
    assert.equal(opaqueAt(panel(), 264, 105, alphaAt), false, 'opaqueAt itself is still exact');
});

test('a scaled small object: slop is 2 art pixels', () => {
    const s = sprite('s', 100, 100, 8, 8, { scaleX: 2, scaleY: 2 });     // displays 16x16, art 8x8
    assert.ok(smallObjectSlopPoint(96, 108, [s], deps()), '4 world px = 2 art px off');
    assert.equal(smallObjectSlopPoint(94, 108, [s], deps()), null);
});

test('a thin 13x22 object (the dropped launch device) with a transparent corner: a tap 2 px off its opaque pixels hits it', () => {
    const dev = sprite('device', 100, 100, 13, 22);
    const corner = (x, y) => (x < 2 && y < 2 ? 0 : 255);       // transparent top-left corner
    const d = { alphaAt: corner, exactHit: () => false };
    const s = smallObjectSlopPoint(99, 100.5, [dev], d);        // in the corner: 1 px left of the first opaque pixel at y 100.5 is x 102
    assert.ok(s && s.object === dev, 'the tap snaps to the device');
    assert.ok(corner(s.x - 100, s.y - 100) > 0, 'the snapped point is on opaque art');
    const out = smallObjectSlopPoint(98, 100.5, [dev], d);      // 2 px left of the box
    assert.ok(out && out.object === dev && corner(out.x - 100, out.y - 100) > 0);
    assert.equal(smallObjectSlopPoint(97, 110, [dev], d), null, '3 px off is no hit');
});

test('a tap a fraction past 2 px (screen-to-world rounding) still hits; 2.6 px off does not', () => {
    const dev = sprite('device', 150, 209, 13, 22);
    assert.ok(smallObjectSlopPoint(147.6, 220, [dev], deps()), '2.4 px left of the box');
    assert.equal(smallObjectSlopPoint(147.4, 220, [dev], deps()), null, '2.6 px left');
    assert.ok(smallObjectSlopPoint(155, 233.4, [dev], deps()), '2.4 px below');
});

test('a 13x40 object is too long for the slop (long side over 32)', () => {
    const pole = sprite('pole', 100, 100, 13, 40);
    assert.equal(smallObjectSlopPoint(98, 110, [pole], deps()), null);
});

test('a 20x20 object is too wide for the slop (short side over 16)', () => {
    const crate = sprite('crate', 100, 100, 20, 20);
    assert.equal(smallObjectSlopPoint(98, 110, [crate], deps()), null);
});

test('art inset in its box (transparent 2 px margin, like the emergency button): 2 px off the box and a tap in the margin both hit; 3 px off does not', () => {
    const p = panel();
    const inset = (x, y) => (x >= 2 && x < 14 && y >= 2 && y < 14 ? 255 : 0);
    const d = { alphaAt: inset, exactHit: () => false };
    for (const [x, y] of [[264, 107], [268, 117], [274, 98], [266, 99], [270, 107]]) {
        const s = smallObjectSlopPoint(x, y, [p], d);
        assert.ok(s && s.object === p && inset(s.x - 266, s.y - 99) > 0, `tap ${x},${y} lands on the art`);
    }
    assert.equal(smallObjectSlopPoint(263, 107, [p], d), null);
    assert.equal(smallObjectSlopPoint(270, 118, [p], d), null);
});
