// Toast layout (m02 live check, 5 Dec): a wide panel must not squeeze the toast lane to a
// one-letter column, and toasts and phone texts stacked in one lane must never overlap, so the
// enter and exit animations do not slide them into each other.
// Run with: bin/test-js test/js/toast-lane-width-and-stack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = process.env.SWEEP_JS_ROOT || join(here, '../../public/break_escape/js');
const css = (f) => readFileSync(join(here, '../../public/break_escape/css', f), 'utf8');
const L = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')).href);

test('computeLanes: the terminal phone (880 px of 1280) leaves the lane its minimum width, not 164 px', () => {
    // phone right edge 1080, as in the m02 shot: 1260 - (1080 + 16) = 164 before the floor
    const l = L.computeLanes({ vw: 1280, vh: 720, compact: false, topBarBottom: 20, dockTop: 640, leftPanelRight: 1080,
        notifyMinWidth: L.NOTIFY_MIN_WIDTH });
    assert.equal(l.notify.width, L.NOTIFY_MIN_WIDTH);
    assert.equal(l.notify.left + l.notify.width, 1280 - L.DESKTOP_RIGHT, 'still ends at the right gutter');
});

test('computeLanes: the floor scales with the HUD zoom and never exceeds the preferred width', () => {
    const z = computeZoom(1.5);
    assert.equal(z.notify.width, Math.round(L.NOTIFY_MIN_WIDTH * 1.5));
    const small = L.computeLanes({ vw: 1280, vh: 720, compact: false, leftPanelRight: 1000, notifyWidth: 200, notifyMinWidth: 320 });
    assert.ok(small.notify.width <= 200, 'a lane preferred narrower than the floor keeps that');
});
function computeZoom(z) {
    return L.computeLanes({ vw: 1920, vh: 1080, compact: false, topBarBottom: 20, dockTop: 900, leftPanelRight: 1750,
        notifyWidth: 600 * z, notifyMinWidth: L.NOTIFY_MIN_WIDTH * z });
}

test('computeLanes: roomy and phone layouts are unchanged by the floor', () => {
    const wide = L.computeLanes({ vw: 1400, vh: 1000, compact: false, topBarBottom: 72, dockTop: 892, leftPanelRight: 300 });
    assert.equal(wide.notify.width, 600);
    const phone = L.computeLanes({ vw: 390, vh: 844, compact: true, topBarBottom: 56, dockTop: 640 });
    assert.equal(phone.notify.width, 390 - 2 * L.SIDE_GUTTER);
    // a panel that leaves 300 px is lifted to the 320 floor
    const mid = L.computeLanes({ vw: 1280, vh: 720, compact: false, leftPanelRight: 944 });
    assert.equal(mid.notify.width, 320);
    const ok = L.computeLanes({ vw: 1280, vh: 720, compact: false, leftPanelRight: 800 });
    assert.equal(ok.notify.width, 1260 - (800 + L.SIDE_GUTTER), 'above the floor: as before');
});

test('stackMembers: each member starts a gap below the one before, so a column never overlaps', () => {
    const s = L.stackMembers([156, 128, 82], 1000);
    assert.equal(s[0].offset, 0);
    assert.equal(s[1].offset, 156 + L.LANE_GAP);
    assert.equal(s[2].offset, 156 + L.LANE_GAP + 128 + L.LANE_GAP);
});

test('bark enter and exit animations are a fade, never a vertical slide into the neighbour', () => {
    const c = css('npc-barks.css');
    for (const name of ['bark-slide-up', 'bark-slide-out']) {
        const at = c.indexOf(`@keyframes ${name}`);
        assert.ok(at >= 0, `${name} exists`);
        const body = c.slice(at, c.indexOf('\n}\n', at));
        assert.doesNotMatch(body, /transform|translate/, `${name} moves nothing`);
        assert.match(body, /opacity/);
    }
    const toasts = css('notifications.css');
    assert.match(toasts, /\.notification \{[^}]*transition: none;/, 'system toasts do not animate');
    assert.match(toasts, /\.notification \{[^}]*transform: none;/);
});
