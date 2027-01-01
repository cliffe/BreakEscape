// The phone strip's arrow alone reaches every item, from the start, the middle and the end.
// Run with: node test/js/inventory-tray-arrow.test.mjs
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { openHud, KIT, BAG, LAPTOP } from './helpers/bag-hud.mjs';

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

const CB = ['casebook', 'case-file', 'Casebook', 'notes2', { minigameData: { mode: 'deduction' } }];
const KITS = [KIT[0], KIT[1], LAPTOP, KIT[2], KIT[3]];

/** Runs in the page: from each starting place, tap the arrow and note what shows whole. */
async function walk() {
    const c = document.getElementById('inventory-container');
    const rest = () => new Promise(r => setTimeout(r, 60));
    const slots = () => [...c.querySelectorAll(':scope > .inventory-slot')].filter(s => s.getClientRects().length);
    const id = s => s.querySelector('img').scenarioData.id;
    // With no arrow all fit, and a swipe only nudges the strip: two thirds of a slot showing is enough to tap
    const need = () => (document.getElementById('inventory-more-arrow')?.hidden === false ? 0.999 : 0.66);
    const whole = () => {
        const clip = c.getBoundingClientRect().left + c.clientLeft + c.clientWidth;
        const pinned = s => /\btray-\w+-pinned\b/.test(s.className);
        const edge = Math.max(0, ...slots().filter(pinned).map(s => s.getBoundingClientRect().right));
        return slots().filter(s => {
            const r = s.getBoundingClientRect();
            return pinned(s) || (Math.min(r.right, clip) - Math.max(r.left, edge)) / r.width >= need() - 0.001;
        }).map(id);
    };
    const max = c.scrollWidth - c.clientWidth;
    const out = [];
    for (const from of [0, max / 2, max]) {
        c.scrollLeft = from;
        await rest();
        const seen = new Set(whole());
        const arrows = [];
        const arrow = document.getElementById('inventory-more-arrow');
        for (let i = 0; arrow && !arrow.hidden && seen.size < slots().length && i < 2 * slots().length + 2; i++) {
            arrows.push(arrow.textContent);
            const atEnd = arrow.textContent === '\u25C0';
            const before = c.scrollLeft;
            arrow.click();
            await rest();
            // from the end, one press goes all the way back
            if (atEnd && c.scrollLeft > 40) return [{ error: `back press left ${c.scrollLeft} from ${before}` }];
            whole().forEach(x => seen.add(x));
        }
        out.push({ from, seen: seen.size, count: slots().length, arrows: arrows.join('') });
    }
    return out;
}

describe('arrow alone', { concurrency: 8 }, () => {
for (const [w, h] of [[360, 640], [390, 844], [667, 375], [844, 390]]) {
    for (const casebook of [false, true]) {
        test(`${w}x${h}, ${casebook ? 'casebook' : 'no casebook'}: 3 to 12 items, by arrow alone`, async () => {
            for (let n = 3; n <= 12; n++) {
                const kit = [...KITS.slice(0, Math.min(n, 5) - (casebook ? 1 : 0)), ...(casebook ? [CB] : [])];
                const bag = BAG.slice(0, n - kit.length);
                const page = await openHud(browser, w, h, { open: false, touch: true, kit, bag, pins: bag.slice(0, 2).map(b => b[0]) });
                await page.waitForTimeout(150);
                for (const r of await page.evaluate(walk)) {
                    assert.ok(!r.error && r.seen === r.count, `${n} held: ${JSON.stringify(r)}`);
                }
                assert.deepEqual(page.errors, []);
                await page.close();
            }
        });
    }
}
});
