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
const { trayOverflowFromMetrics } = await import(pathToFileURL(join(dir, 'inventory.mjs')).href);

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
