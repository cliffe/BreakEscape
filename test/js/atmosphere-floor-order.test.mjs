// The floor-level draw order (systems/atmosphere/floor-depths.js): floor tiles, daylight, drop shadows, then the
// thing casting each shadow. Uses the real layer depths, daylight depth and shadow depth.
// Run with: node test/js/atmosphere-floor-order.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { rooms: {}, gameState: { globalVariables: {} } };
const { floorPatchDepth, BACK_WALL_PX } = await import('../../public/break_escape/js/systems/atmosphere/window-light.js');
const { shadowDepth } = await import('../../public/break_escape/js/systems/atmosphere/shadows.js');
const { roomLayerDepths, SEAM_DEPTH_MAX_X } = await import('../../public/break_escape/js/utils/room-stacking.js');

// Plain and stacked (seam-biased) widths, at both ends of the bias range
const ROOMS = [[10, 0, 0], [10, 640, 500], [11, -SEAM_DEPTH_MAX_X, 0], [11, SEAM_DEPTH_MAX_X, -640], [21, 320, 4000]];

test('floor tiles, then daylight, then floor shadows, then whatever casts them', () => {
    for (const [width, x, y] of ROOMS) {
        const position = { x, y };
        const layerDepths = roomLayerDepths(width, position);
        const layers = Object.fromEntries(Object.entries(layerDepths).map(([k, depth]) => [k, { depth }]));
        const daylight = floorPatchDepth({ position, layers });
        // the highest thing anything can be: an object, person or rug sprite whose bottom is on the floor's top edge
        const lowestOwner = { depth: y + BACK_WALL_PX + 0.5 };
        const shadow = shadowDepth(lowestOwner);
        const at = `width ${width} at ${x},${y}`;
        for (const [k, d] of Object.entries(layerDepths)) assert.ok(d < daylight, `${k} layer under daylight, ${at}`);
        assert.ok(daylight < shadow, `daylight under shadows, ${at}`);
        assert.ok(shadow < lowestOwner.depth, `shadows under their owner, ${at}`);
    }
});

test('without tile layers daylight still lies under the shadows', () => {
    const daylight = floorPatchDepth({ position: { x: 0, y: 500 } });
    assert.ok(daylight > 500 + BACK_WALL_PX && daylight < shadowDepth({ depth: 500 + BACK_WALL_PX + 0.5 }));
});
