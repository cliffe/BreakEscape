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

test('computeLanes: a phone whose right edge is at 1080 of 1280 leaves the lane its minimum width, not 164 px', () => {
    // the terminal phone is 880 px wide; its right edge at 1080 (m02 shot): 1260 - (1080 + 16) = 164 before the floor
    const l = L.computeLanes({ vw: 1280, vh: 720, compact: false, topBarBottom: 20, dockTop: 640, phoneRight: 1080,
        notifyMinWidth: L.NOTIFY_MIN_WIDTH });
    assert.equal(l.notify.width, L.NOTIFY_MIN_WIDTH);
    assert.equal(l.notify.left + l.notify.width, 1280 - L.DESKTOP_RIGHT, 'still ends at the right gutter');
});

test('computeLanes: the floor scales with the HUD zoom and never exceeds the preferred width', () => {
    const z = computeZoom(1.5);
    assert.equal(z.notify.width, Math.round(L.NOTIFY_MIN_WIDTH * 1.5));
    const small = L.computeLanes({ vw: 1280, vh: 720, compact: false, phoneRight: 1000, notifyWidth: 200, notifyMinWidth: 320 });
    assert.ok(small.notify.width <= 200, 'a lane preferred narrower than the floor keeps that');
});
function computeZoom(z) {
    return L.computeLanes({ vw: 1920, vh: 1080, compact: false, topBarBottom: 20, dockTop: 900, phoneRight: 1750,
        notifyWidth: 600 * z, notifyMinWidth: L.NOTIFY_MIN_WIDTH * z });
}

test('computeLanes: roomy and phone layouts are unchanged by the floor', () => {
    const wide = L.computeLanes({ vw: 1400, vh: 1000, compact: false, topBarBottom: 72, dockTop: 892, leftPanelRight: 300 });
    assert.equal(wide.notify.width, 600);
    const phone = L.computeLanes({ vw: 390, vh: 844, compact: true, topBarBottom: 56, dockTop: 640 });
    assert.equal(phone.notify.width, 390 - 2 * L.SIDE_GUTTER);
    // a phone that leaves 300 px is lifted to the 320 floor
    const mid = L.computeLanes({ vw: 1280, vh: 720, compact: false, phoneRight: 944 });
    assert.equal(mid.notify.width, 320);
    const ok = L.computeLanes({ vw: 1280, vh: 720, compact: false, phoneRight: 800 });
    assert.equal(ok.notify.width, 1260 - (800 + L.SIDE_GUTTER), 'above the floor: as before');
});

test('computeLanes: the floor never runs under the objectives panel, only under the phone', () => {
    // 1200x800, HUD zoom 2: the objectives panel ends at 608 - 16, the lane is 572 wide, clear of it
    const obj = L.computeLanes({ vw: 1200, vh: 800, compact: false, leftPanelRight: 592, notifyWidth: 1200, notifyMinWidth: 640 });
    assert.equal(obj.notify.left, 592 + L.SIDE_GUTTER);
    assert.equal(obj.notify.width, 1180 - 608);
    // 940x700 at zoom 1.5: the gutter stays
    const small = L.computeLanes({ vw: 940, vh: 700, compact: false, leftPanelRight: 450, notifyWidth: 900, notifyMinWidth: 480 });
    assert.ok(small.notify.left >= 450 + L.SIDE_GUTTER, 'no overlap with the objectives panel');
    // the same edge as a phone is lifted to the floor; as the objectives panel it is not
    const asPhone = L.computeLanes({ vw: 1200, vh: 800, compact: false, phoneRight: 592, notifyWidth: 1200, notifyMinWidth: 640 });
    assert.equal(asPhone.notify.width, 640);
    // both open: the floor may take the phone's space but stops at the objectives panel
    const both = L.computeLanes({ vw: 1280, vh: 720, compact: false, leftPanelRight: 1000, phoneRight: 1080, notifyMinWidth: 320 });
    assert.equal(both.notify.left, 1000 + L.SIDE_GUTTER);
    assert.equal(both.notify.width, 1260 - 1016);
});

test('toastSpot: the wide lane over a phone thread (choices, long wrapped texts) moves off the text and the buttons', () => {
    // 1280x720, terminal phone x 220-1060, lane x 940-1260 (the floor runs 120 px into the phone)
    const lane = { top: 86, left: 940, width: 320 };
    const texts = [{ left: 240, top: 100, right: 1040, bottom: 190 }, { left: 240, top: 200, right: 1040, bottom: 300 }];
    const controls = [{ left: 240, top: 480, right: 1040, bottom: 520 }, { left: 240, top: 530, right: 1040, bottom: 570 }];
    const xs = [{ left: 700, top: 70, right: 730, bottom: 96 }];
    const args = { vw: 1280, vh: 720, lane, z: 1, heightAt: () => 90, texts, controls, xs, titles: xs };
    const s = L.toastSpot(args);
    assert.notEqual(s.name, 'lane', 'the lane covers the text, so the block moves');
    const hit = (r) => s.left < r.right && r.left < s.left + s.width && s.top < r.bottom && r.top < s.top + s.height;
    for (const r of [...texts, ...controls, ...xs]) assert.equal(hit(r), false, JSON.stringify(r));
    // the gap between the texts (y 300) and the choices (y 480) is where it lands, wider than the lane
    assert.ok(s.top >= 300 - 4 && s.top + s.height <= 480 + 4 || s.left >= 1060, 'in the gap under the texts or right of the phone');
    // without the text blockers the lane is taken (the pre-fix answer): the text is what moves it
    assert.equal(L.toastSpot({ ...args, texts: [] }).name, 'lane');
});

test('toastSpot: with no clear place the fallback never covers the newest text, then touches the fewest, never the X', () => {
    // Five full-width texts fill the scroller (x 240-1040, y 100-460, 72 px each); the lane is
    // x 940-1260. Every place over the thread covers a strip down the right of the lines.
    const lane = { top: 86, left: 940, width: 320 };
    const texts = [0, 1, 2, 3, 4].map(i => ({ left: 240, top: 100 + i * 72, right: 1040, bottom: 164 + i * 72, newest: i === 4 }));
    const xs = [{ left: 1000, top: 60, right: 1030, bottom: 84 }];
    const base = { vw: 1280, vh: 480, lane, z: 1, heightAt: () => 150, texts, xs, titles: xs };
    const hit = (s, r) => s.left < r.right && r.left < s.left + s.width && s.top < r.bottom && r.top < s.top + s.height;
    const s = L.toastSpot(base);
    assert.equal(s.name, 'fallback');
    assert.equal(hit(s, texts[4]), false, 'the newest text is untouched');
    assert.equal(hit(s, xs[0]), false, 'the X is never covered');
    // and it touches no more texts than the best place that also spares the newest
    const touched = texts.filter(k => hit(s, k)).length;
    assert.ok(touched <= 3, `a 150 px toast covers at most three 72 px lines, got ${touched}`);
});

test('toastSpot: when every place touches the newest text, the fewest texts are touched, then the fewest pixels', () => {
    // One tall text (the newest) fills the thread and the toast cannot go anywhere else
    const lane = { top: 40, left: 940, width: 320 };
    const texts = [{ left: 16, top: 8, right: 1100, bottom: 712, newest: true }];
    const xs = [{ left: 1100, top: 8, right: 1130, bottom: 30 }];
    const s = L.toastSpot({ vw: 1280, vh: 720, lane, z: 1, heightAt: () => 90, texts, xs, titles: xs });
    assert.equal(s.name, 'fallback');
    const over = Math.max(0, Math.min(s.left + s.width, 1100) - Math.max(s.left, 16)) * s.height;
    assert.ok(over <= 160 * 90, `covers only the lane's overlap, got ${over}`);
});

test('toastSpot: in the fallback a tie keeps the side the block is on (no swap for a few pixels)', () => {
    // Two full-height texts: the left and right gutters cost the same, so the block stays put
    const lane = { top: 40, left: 940, width: 320 };
    const texts = [{ left: 0, top: 0, right: 1280, bottom: 720, newest: false }, { left: 0, top: 0, right: 1280, bottom: 720, newest: false }];
    const base = { vw: 1280, vh: 720, lane, z: 1, heightAt: () => 90, texts };
    const left = L.toastSpot({ ...base, current: { side: 'left', left: 16, top: 40, width: 320 } });
    assert.equal(left.side, 'left');
    const centre = L.toastSpot({ ...base, current: { side: 'centre', left: 480, top: 40, width: 320 } });
    assert.equal(centre.side, 'centre');
});

test('stackMembers: each member starts a gap below the one before, so a column never overlaps', () => {
    const s = L.stackMembers([156, 128, 82], 1000);
    assert.equal(s[0].offset, 0);
    assert.equal(s[1].offset, 156 + L.LANE_GAP);
    assert.equal(s[2].offset, 156 + L.LANE_GAP + 128 + L.LANE_GAP);
});

test('bark enter and exit animations are a fade, never a vertical slide into the neighbour', () => {
    const c = css('npc-barks.css');
    for (const name of ['bark-fade-in', 'bark-fade-out']) {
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
