// The test bridge's worldToClient / isWorldPointOnScreen allow for camera zoom: the exact inverse of
// tapWorldPoint (B4c follow-up). A synthetic click at worldToClient(p) must land on world point p.
import test from 'node:test';
import assert from 'node:assert/strict';
import { worldToClient, isWorldPointOnScreen } from '../../public/break_escape/js/systems/test-bridge/input.js';
import { tapWorldPoint } from '../../public/break_escape/js/systems/tap-pick.js';

// A canvas drawn at 2x CSS scale, offset on the page
const RECT = { left: 30, top: 20, width: 800, height: 600 };
function install(cam) {
    const canvas = { getBoundingClientRect: () => RECT };
    globalThis.window = { game: { cameras: { main: cam }, sys: { game: { canvas } } } };
}
const base = { scrollX: 100, scrollY: 50, width: 400, height: 300 };

test('zoom 1 (and no zoom field): worldToClient is the old mapping, scroll then CSS scale', () => {
    for (const zoom of [undefined, 1]) {
        install({ ...base, ...(zoom ? { zoom } : {}) });
        assert.deepEqual(worldToClient(120, 80), { clientX: 30 + 20 * 2, clientY: 20 + 30 * 2 });
    }
});

test('round trip: the pointer in game pixels that worldToClient gives maps back to the world point, at zoom 1 and 2', () => {
    for (const zoom of [1, 2, 0.5]) {
        const cam = { ...base, zoom };
        install(cam);
        for (const [wx, wy] of [[120, 80], [320, 200], [250, 140], [105, 55]]) {
            const c = worldToClient(wx, wy);
            const pointer = { x: (c.clientX - RECT.left) / (RECT.width / cam.width), y: (c.clientY - RECT.top) / (RECT.height / cam.height) };
            const back = tapWorldPoint(pointer, cam);
            assert.ok(Math.abs(back.x - wx) < 1e-9 && Math.abs(back.y - wy) < 1e-9, `zoom ${zoom}: (${wx},${wy}) came back as (${back.x},${back.y})`);
        }
    }
});

test('isWorldPointOnScreen follows the zoom: a point inside the unzoomed view can be off a zoomed one', () => {
    install({ ...base, zoom: 1 });
    assert.equal(isWorldPointOnScreen(110, 60), true);
    install({ ...base, zoom: 2 });
    // zoom 2 shows world x 200..400, y 125..275
    assert.equal(isWorldPointOnScreen(110, 60), false);
    assert.equal(isWorldPointOnScreen(300, 200), true);
    assert.equal(isWorldPointOnScreen(450, 200), false, 'inside the unzoomed view, past the zoomed edge');
});
