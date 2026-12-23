// The tray's "more" cue sits in a gutter outside the scrolling area (the 12th-slot-under-the-arrow
// bug, 1366x768). Pure layout maths: no slot overlaps the cue gutter at any scroll position,
// every slot is reachable, and the cue appears only when the slots do not fit the full width.
// Run with: node --test test/js/inventory-tray-layout.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'inventory-tray-layout-'));
const stub = (out, c) => writeFileSync(join(dir, out), c);
stub('rooms-stub.mjs', 'export const rooms = {};');
stub('ink-stub.mjs', 'export default class InkEngine {}');
stub('config-stub.mjs', "export const CSRF_TOKEN = 'x';");
stub('info-label-stub.mjs', 'export function setHudLabel() {} export function clearHudLabel() {}');
stub('guard-stub.mjs', 'export function inventoryBlockedByForcedMinigame() { return false; }');
stub('consumables-stub.mjs', 'export function markObjectConsumed() {}');
let code = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
for (const [a, b] of [
    ["'../core/rooms.js'", "'./rooms-stub.mjs'"], ["'./ink/ink-engine.js'", "'./ink-stub.mjs'"],
    ["'../config.js'", "'./config-stub.mjs'"], ["'../ui/info-label.js'", "'./info-label-stub.mjs'"],
    ["'./forced-minigame-guard.js'", "'./guard-stub.mjs'"], ["'./consumables.js'", "'./consumables-stub.mjs'"],
]) code = code.replace(a, b);
writeFileSync(join(dir, 'inventory.mjs'), code);
globalThis.window = { addEventListener() {} };
globalThis.document = { getElementById: () => null };
const { trayOverflowFromMetrics, trayLayoutSnap, traySnapScroll, traySnapWindow, trayRevealWindow, trayHiddenUnderGroup } = await import(pathToFileURL(join(dir, 'inventory.mjs')).href);

const SLOT = 64;          // 60px slot + 2 x 2px margin
const GUTTER = 48;        // the cue's gutter at zoom 1
const widths = [
    { vw: 1920, lead: 252 + 40 }, { vw: 1366, lead: 252 + 40 }, { vw: 1280, lead: 252 + 40 },
    { vw: 400, lead: 80 + 4 + 16 },
];

for (const { vw, lead } of widths) {
    for (const n of [11, 12, 13, 20]) {
        test(`${vw}px wide, ${n} items: cue clear of every slot, all reachable`, () => {
            const scrollWidth = lead + n * SLOT;
            const fits = scrollWidth <= vw + 1;
            // First pass: no gutter; if it overflows, the gutter turns on and the strip narrows
            const first = trayOverflowFromMetrics({ scrollWidth, clientWidth: vw, scrollLeft: 0, gutter: 0 });
            assert.equal(first === null, fits);
            if (fits) return;
            const clientWidth = vw - GUTTER;
            const maxScroll = scrollWidth - clientWidth;
            // Stable once the gutter is on (no flip-flop)
            assert.notEqual(trayOverflowFromMetrics({ scrollWidth, clientWidth, scrollLeft: 0, gutter: GUTTER }), null);
            assert.equal(trayOverflowFromMetrics({ scrollWidth, clientWidth, scrollLeft: maxScroll, gutter: GUTTER }), 'left');
            // The scrolling area ends where the gutter starts. Scroll each slot to the right edge of
            // that area: it is fully inside it (so never under the cue), and the last slot is reachable.
            for (let i = 0; i < n; i++) {
                const slotRight = lead + (i + 1) * SLOT;
                const s = Math.max(0, Math.min(slotRight - clientWidth, maxScroll));
                const left = lead + i * SLOT - s;
                const right = left + SLOT;
                assert.ok(right <= clientWidth + 0.001, `slot ${i + 1} ends before the gutter (${vw}px)`);
                assert.ok(right <= vw - GUTTER + 0.001, `slot ${i + 1} clear of the cue`);
            }
            assert.ok(maxScroll + clientWidth >= scrollWidth, 'the last slot scrolls fully into view');
        });
    }
}

test('content that fits the full width but not the narrowed one shows no cue', () => {
    assert.equal(trayOverflowFromMetrics({ scrollWidth: 1350, clientWidth: 1366 - GUTTER, scrollLeft: 0, gutter: GUTTER }), null);
});

// Snapped layout: the strip shows a whole number of slot pitches, so no slot is ever part visible.
const MIN_GUTTER = 48;
const SCEN = [
    { vw: 1920, pinned: 252, start: 20 + 252 + 2 },
    { vw: 1366, pinned: 252, start: 20 + 252 + 2 },
    { vw: 1280, pinned: 252, start: 20 + 252 + 2 },
    { vw: 400, pinned: 80, start: 8 + 80 + 4 + 2 },
];

// Slot i's border box (60px, 2px margin) with the strip scrolled to `scroll`
const box = (L, scroll, i) => {
    const left = L.start + L.e + i * L.pitch + 2 - scroll;
    return [left, left + 60];
};

for (const { vw, pinned, start } of SCEN) {
    for (const n of [11, 12, 13, 20]) {
        test(`snapped ${vw}px, ${n} items: whole pitches, no part-visible slot at start, end or after a reveal`, () => {
            const L = trayLayoutSnap({ fullWidth: vw, pinnedRight: pinned, slotStart: start, pitch: SLOT, slotBox: 60, count: n, minGutter: MIN_GUTTER });
            if (!L.overflow) {
                assert.ok(start + n * SLOT <= vw + 0.001 || L.k >= n, 'no cue only when every slot fits the snapped width');
                return;
            }
            const visibleEnd = vw - L.gutter;
            assert.ok(L.gutter >= MIN_GUTTER, 'the cue gets at least its own width');
            assert.equal((visibleEnd - L.start) % SLOT, 0, 'visible width is a whole number of pitches');
            const check = (j, label) => {
                const scroll = traySnapScroll(L, j);
                let shown = 0;
                for (let i = 0; i < n; i++) {
                    const [l, r] = box(L, scroll, i);
                    const fully = l >= pinned - 0.001 && r <= visibleEnd + 0.001;
                    const hidden = r <= pinned + 0.001 || l >= visibleEnd - 0.001;
                    assert.ok(fully || hidden, `${label}: slot ${i + 1} is part visible (${l}-${r}, window ${pinned}-${visibleEnd})`);
                    if (fully) shown++;
                }
                assert.equal(shown, L.k, `${label}: ${L.k} whole slots shown`);
            };
            check(0, 'start');
            check(L.jMax, 'end');
            for (let j = 0; j <= L.jMax; j++) check(j, `window ${j}`);
            // The scroll the browser rests on maps back to its window
            for (let j = 0; j <= L.jMax; j++) assert.equal(traySnapWindow(L, traySnapScroll(L, j)), j);
            // Reveal any slot from any window: it ends fully in view
            for (let i = 0; i < n; i++) {
                for (let j = 0; j <= L.jMax; j++) {
                    const to = trayRevealWindow(L, j, i);
                    check(to, `reveal ${i + 1} from ${j}`);
                    assert.ok(i >= to && i <= to + L.k - 1, `slot ${i + 1} in the window after the reveal`);
                }
            }
        });
    }
}

test('snapped layout: a slot cut by the old strip edge (1146px strip as in the 1366 proof) no longer shows as a sliver', () => {
    const L = trayLayoutSnap({ fullWidth: 1146, pinnedRight: 252, slotStart: 376, pitch: 64, slotBox: 60, count: 14, minGutter: MIN_GUTTER });
    assert.equal(L.overflow, true);
    assert.equal((1146 - L.gutter - L.start) % 64, 0);
});

// Pinned-group cases measured in the live proof: slots 68px in a 72px pitch (2px margins). The
// group sits at the strip's left (252px wide at 1366 and 1280, 80px at 400); the first slot's
// margin box starts 36px right of it at 1366-style widths and 12px right of it at 400.
const PITCH = 72, BOX = 68;
const PIN = [
    { vw: 1366, pinned: 252, start: 288 },
    { vw: 1280, pinned: 252, start: 288 },
    { vw: 400, pinned: 80, start: 92 },
];
for (const { vw, pinned, start } of PIN) {
    for (const n of [11, 13, 20]) {
        test(`pinned group ${vw}px, ${n} items: shown slots sit inside [groupRight, gutterLeft] at every stop, last item reachable`, () => {
            const L = trayLayoutSnap({ fullWidth: vw, pinnedRight: pinned, slotStart: start, pitch: PITCH, slotBox: BOX, count: n, minGutter: MIN_GUTTER });
            if (!L.overflow) return;
            const gutterLeft = vw - L.gutter;
            const margin = (PITCH - BOX) / 2;
            const stops = new Set([0, L.jMax]);
            for (let j = 0; j <= L.jMax; j++) stops.add(j);
            // Every cue click from the start, and every reveal, lands on one of these windows
            let j = 0;
            while (j < L.jMax) { j = traySnapWindow(L, traySnapScroll(L, j + Math.max(1, L.k - 1))); stops.add(j); }
            for (let i = 0; i < n; i++) for (let w = 0; w <= L.jMax; w++) stops.add(trayRevealWindow(L, w, i));
            const seen = new Set();
            for (const w of stops) {
                const scroll = traySnapScroll(L, w);
                assert.ok(scroll >= 0);
                const lefts = Array.from({ length: n }, (_, i) => start + i * PITCH + margin - scroll);
                const hidden = new Set(trayHiddenUnderGroup(lefts, pinned));
                let shown = 0;
                lefts.forEach((l, i) => {
                    const r = l + BOX;
                    if (hidden.has(i)) { assert.ok(l < pinned, `slot ${i + 1} hidden only when under the group`); return; }
                    shown++; seen.add(i);
                    // Visible slots are inside the usable window, none under the group or the cue
                    if (r > pinned + 0.001 && l < gutterLeft - 0.001) {
                        assert.ok(l >= pinned - 0.001, `window ${w}: slot ${i + 1} starts right of the group (${l} vs ${pinned})`);
                        assert.ok(r <= gutterLeft + 0.001, `window ${w}: slot ${i + 1} ends before the gutter (${r} vs ${gutterLeft})`);
                    } else assert.ok(l >= gutterLeft - 0.001, `window ${w}: slot ${i + 1} is past the gutter, not part visible`);
                });
                const inWindow = lefts.filter((l, i) => !hidden.has(i) && l + BOX <= gutterLeft + 0.001).length;
                assert.equal(inWindow, L.k, `window ${w}: whole pitches in the usable window`);
                assert.ok(shown >= L.k);
            }
            // Slots at the end window: the last item is in the usable window
            const endLefts = Array.from({ length: n }, (_, i) => start + i * PITCH + margin - traySnapScroll(L, L.jMax));
            assert.ok(endLefts[n - 1] >= pinned && endLefts[n - 1] + BOX <= gutterLeft + 0.001, 'last item reachable at the end');
            for (let i = 0; i < n; i++) assert.ok(seen.has(i), `slot ${i + 1} is shown at some stop`);
        });
    }
}

test('trayHiddenUnderGroup hides exactly the slots starting left of the group edge', () => {
    assert.deepEqual(trayHiddenUnderGroup([-60, 12, 84, 156], 80), [0, 1]);
    assert.deepEqual(trayHiddenUnderGroup([80, 152], 80), []);
});

// P131: on a small phone held sideways the strip ends 220px short for Block and Punch (hud.css). With
// the hearts beside the portrait, the pinned Notepad and phone left less than a slot's width.
test('a phone held sideways always has room for a slot beside the pinned Notepad and phone', () => {
    const css = (f) => readFileSync(join(js, '../css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const themes = css('ui-themes.css');
    assert.match(css('hud.css'), /body:has\(#combat-buttons\) #inventory-container\s*\{\s*right:\s*220px/);
    const m = themes.match(/@media \(max-width: 480px\), \(orientation: landscape\) and \(max-height: 500px\) and \(max-width: (\d+)px\)\s*\{([\s\S]*?)\n\}/);
    assert.ok(m, 'the narrow portrait group covers small sideways phones');
    assert.match(m[2], /#player-hud-buttons\s*\{\s*width:\s*80px;\s*margin-right:\s*4px/);
    const slot = 68; // the pitch: a 64px slot (SLOT) and its 2px margins
    const room = (vw, pinned) => trayLayoutSnap({
        fullWidth: vw - 220, pinnedRight: pinned + 2 * slot, slotStart: pinned + 2 * slot,
        pitch: slot, slotBox: 64, count: 6, minGutter: GUTTER,
    });
    for (const vw of [568, 640, 667, 693, 720, 725, 726, 740, 780, 812, 844]) {
        const layout = room(vw, vw <= Number(m[1]) ? 84 : 254);
        assert.ok(layout.gutter >= GUTTER, `${vw}px: a whole slot fits before the cue (gutter ${layout.gutter})`);
    }
    // the fault: hearts in line left no room at 667px
    assert.ok(room(667, 254).gutter < GUTTER);
});
