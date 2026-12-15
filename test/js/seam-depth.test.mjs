// Paint order at a shared wall column (seam depth). Rooms on 11/16/21 tile sheets share a column; the east room
// owns it, the WEST room must paint on top whichever order the rooms were created in. Pure: utils/room-stacking.js.
// Run with: node test/js/seam-depth.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const S = await import(join(js, 'utils/room-stacking.js'));
const { seamDepthBias, roomLayerDepths, ROOM_LAYER_OFFSETS, SEAM_DEPTH_MAX_X } = S;
const KINDS = Object.keys(ROOM_LAYER_OFFSETS);

// A row of rooms at y = 0: [widthTiles, stackingWidthTiles-based x]. x advances by the stacking width.
function row(widths, x0 = 0) {
    let x = x0; const out = [];
    for (const w of widths) { out.push({ w, pos: { x, y: 0 } }); x += S.stackingWidthTiles(w) * 32; }
    return out;
}
// Phaser sorts the display list by depth, ties kept in creation order (stable sort): who paints later is on top.
function topmost(a, b, kind, order) {
    const items = order.map(r => ({ r, d: roomLayerDepths(r.w, r.pos)[kind] }));
    const sorted = items.slice().sort((p, q) => p.d - q.d);
    return sorted[sorted.length - 1].r;
}

test('west room paints above east room at a seam, for every layer kind, under both load orders', () => {
    for (const widths of [[11, 10], [16, 15], [21, 20], [11, 11], [16, 21]]) {
        const [W, E] = row(widths);
        for (const kind of KINDS) {
            assert.equal(topmost(W, E, kind, [E, W]), W, `${widths} ${kind} E then W`);
            assert.equal(topmost(W, E, kind, [W, E]), W, `${widths} ${kind} W then E`);
            const dW = roomLayerDepths(W.w, W.pos)[kind]; const dE = roomLayerDepths(E.w, E.pos)[kind];
            assert.ok(dW > dE, `${widths} ${kind}: ${dW} > ${dE}`);
        }
    }
});

test('a|b|c chain: depth strictly decreases eastward, no ties, for every layer kind and load order', () => {
    const rooms = row([11, 16, 21, 11, 10]);
    for (const kind of KINDS) {
        const ds = rooms.map(r => roomLayerDepths(r.w, r.pos)[kind]);
        for (let i = 1; i < ds.length; i++) assert.ok(ds[i - 1] > ds[i], `${kind} room ${i - 1} above ${i}: ${ds}`);
    }
    // any permutation of creation order leaves the same winner at each seam
    const perms = [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0], [2, 0, 4, 1, 3], [1, 3, 0, 4, 2]];
    for (const p of perms) for (let i = 0; i + 1 < rooms.length; i++) {
        assert.equal(topmost(rooms[i], rooms[i + 1], 'walls', p.filter(k => k === i || k === i + 1).map(k => rooms[k])), rooms[i]);
    }
});

test('negative x, large x and a non-finite x keep the bias in [0.0005, 0.0055]', () => {
    for (const x of [-40000, -25000, -20000, -1, 0, 160, 5000, 20000, 25000, 90000, NaN, undefined]) {
        const b = seamDepthBias(16, x);
        assert.ok(b >= 0.0005 - 1e-12 && b <= 0.0055 + 1e-12, `x=${x} bias=${b}`);
    }
    assert.ok(SEAM_DEPTH_MAX_X >= 20000);
});

test('rooms that are not stacked are unchanged: bias 0 and the old depths exactly', () => {
    for (const w of [5, 10, 15, 20, 25]) {
        assert.equal(seamDepthBias(w, 480), 0);
        const d = roomLayerDepths(w, { x: 480, y: 96 });
        for (const [k, off] of Object.entries(ROOM_LAYER_OFFSETS)) assert.equal(d[k], 96 + 64 + off);
    }
    assert.equal(seamDepthBias(undefined, 0), 0);
});

test('a stacked room is above an unstacked east neighbour that loaded first or last', () => {
    const [W, E] = row([11, 10]);
    for (const kind of KINDS) {
        assert.ok(roomLayerDepths(W.w, W.pos)[kind] > roomLayerDepths(E.w, E.pos)[kind]);
    }
});

// ---- sprites ------------------------------------------------------------------------------------------------
// Player (core/player.js updatePlayerDepth), NPCs (npc-behavior updateDepth, npc-sprites updateNPCDepth) and
// world objects (object-physics updateSpriteDepth) all set depth = bottomY + 0.5 (+ elevation >= 0 for back-wall
// objects). Side doors at the wall use roomWallDepth = roomWorldY + bias + 0.2, the same as the wall layer.
const SPRITE_OFFSET = 0.5;
const MAX_BIAS = Math.max(...[-25000, 25000, 0, 160].map(x => seamDepthBias(16, x)));

test('bias is smaller than the smallest sprite-to-layer gap at whole-pixel positions', () => {
    // bottomY is a whole number of pixels: gap = (bottomY + 0.5) - (roomWorldY + offset), roomWorldY a whole number
    const gaps = KINDS.map(k => Math.abs(SPRITE_OFFSET - ROOM_LAYER_OFFSETS[k]));
    const minGap = Math.min(...gaps);
    assert.ok(Math.abs(minGap - 0.1) < 1e-12, `smallest gap is sprite 0.5 vs other layer 0.4: ${minGap}`);
    assert.ok(minGap > 0, 'no tie at whole-pixel positions');
    assert.ok(MAX_BIAS < 0.0055 + 1e-12 && MAX_BIAS < minGap / 10, `max bias ${MAX_BIAS} against gap ${minGap}`);
    // the same holds with the bias, for walls of both rooms of a seam, at every whole pixel around the room line
    const [W, E] = row([16, 15]);
    const dW = roomLayerDepths(W.w, W.pos); const dE = roomLayerDepths(E.w, E.pos);
    const plain = (k) => 0 + 64 + ROOM_LAYER_OFFSETS[k];
    for (let bottomY = -64; bottomY <= 192; bottomY++) {
        const sprite = bottomY + SPRITE_OFFSET;
        for (const k of KINDS) {
            for (const d of [dW[k], dE[k]]) assert.equal(sprite > d, sprite > plain(k), `bottomY ${bottomY} ${k}`);
        }
    }
});

test('fractional positions: only a sprite within the bias of a tie can differ, and a tie was arbitrary before', () => {
    // Sub-pixel y (physics floats): sweep 0.001 px steps across each layer threshold. The order against a biased
    // layer differs from the old order only where |sprite - layer| <= bias, i.e. within 0.0055 px of an exact tie.
    const [W] = row([16, 15]);
    const d = roomLayerDepths(W.w, W.pos);
    for (const k of KINDS) {
        const plain = 64 + ROOM_LAYER_OFFSETS[k];
        let flipped = 0; let lo = Infinity; let hi = -Infinity;
        for (let i = -3000; i <= 3000; i++) {
            const bottomY = 64 - 0.3 + i / 1000; // around the wall threshold; other layers are covered by offset below
            const sprite = bottomY + SPRITE_OFFSET + (plain - 64.2); // slide the sweep onto this layer's threshold
            const before = sprite > plain; const after = sprite > d[k];
            if (before !== after) { flipped++; lo = Math.min(lo, sprite - plain); hi = Math.max(hi, sprite - plain); }
        }
        assert.ok(hi <= 0.0055 + 1e-9 && lo >= -1e-9, `${k}: flips only within ${lo}..${hi} px of the old threshold`);
        assert.ok(flipped <= 6, `${k}: ${flipped} of 6001 samples`);
    }
});

test('the same sprite is on the same side of both rooms\' walls at a seam, off a tie', () => {
    // standing on the shared doorway: the sprite's depth relative to the W wall and E wall layers is the same
    // as before the bias at every position that is not within 0.0055 px of a tie, so "walk behind the back wall"
    // (sprite bottom above roomWorldY - 0.3) still puts the sprite behind both walls.
    const [W, E] = row([11, 10]);
    const dW = roomLayerDepths(W.w, W.pos).walls; const dE = roomLayerDepths(E.w, E.pos).walls;
    const wall = 64 + 0.2;
    for (let i = -2000; i <= 2000; i++) {
        const sprite = wall + i / 100; // 0.01 px steps
        for (const d of [dW, dE]) {
            if (Math.abs(sprite - wall) <= 0.0055 + 1e-9) continue;
            assert.equal(sprite > d, sprite > wall);
        }
    }
    // behind: bottomY 40 (back wall zone, 24 px above the line) is below both walls; in front: bottomY 100 is above
    assert.ok(40 + SPRITE_OFFSET < Math.min(dW, dE));
    assert.ok(100 + SPRITE_OFFSET > Math.max(dW, dE));
});

test('side-door wall depth: the real doors.js expressions (both) use roomSeamBias and tie with the wall layer', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
    const exprs = [...src.matchAll(/const roomWallDepth = (.+);/g)].map(m => m[1]);
    assert.equal(exprs.length, 2, 'doors.js has two roomWallDepth lines (door sprite, animated door)');
    const [W] = row([16, 15]);
    const wallLayer = roomLayerDepths(W.w, W.pos).walls;
    for (const e of exprs) {
        assert.match(e, /window\.roomSeamBias\?\.\(roomId\)/, 'doors.js reads window.roomSeamBias');
        const f = new Function('position', 'roomPosition', 'TILE_SIZE', 'roomId', 'window', `return ${e};`);
        const win = { roomSeamBias: () => seamDepthBias(16, W.pos.x) };
        assert.ok(Math.abs(f(W.pos, W.pos, 32, 'a', win) - wallLayer) < 1e-9, e);
        // without the hook it falls back to the old, unbiased depth
        assert.equal(f(W.pos, W.pos, 32, 'a', {}), 64.2);
    }
});
