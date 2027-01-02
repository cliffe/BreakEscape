// The strip on a phone: what can be reached without fighting it. Made-up items, no server.
// Run with: node test/js/inventory-tray-reach.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { openHud, KIT, BAG, LAPTOP } from './helpers/bag-hud.mjs';

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

const CB = ['casebook', 'case-file', 'Casebook', 'notes2', { minigameData: { mode: 'deduction' } }];
const PHONE_SIZES = [[844, 390], [667, 375], [390, 844], [360, 640]];
// 3, 6 and 12 things held. A phone's strip shows the kit and at most two pins; the rest are in the Bag
const KITS = [KIT[0], KIT[1], LAPTOP, KIT[2], KIT[3]];
const heldSet = (n, casebook) => {
    const kit = [...KITS.slice(0, Math.min(n, 5) - (casebook ? 1 : 0)), ...(casebook ? [CB] : [])];
    const bag = BAG.slice(0, n - kit.length);
    return { kit, bag, pins: bag.slice(0, 2).map(b => b[0]) };
};

async function open(w, h, n, casebook) {
    const page = await openHud(browser, w, h, { open: false, touch: true, ...heldSet(n, casebook) });
    await page.evaluate(() => {
        window.opened = [];
        document.getElementById('inventory-container').addEventListener('click', (e) => {
            const slot = e.target.closest('.inventory-slot');
            if (slot) window.opened.push(slot.querySelector('img').scenarioData.id);
        });
    });
    await page.waitForTimeout(250);
    return page;
}

const look = (page) => page.evaluate(() => {
    const c = document.getElementById('inventory-container');
    const C = c.getBoundingClientRect();
    const clip = C.left + c.clientLeft + c.clientWidth;
    const slots = [...c.querySelectorAll(':scope > .inventory-slot')].filter(s => s.getClientRects().length).map((s) => {
        const r = s.getBoundingClientRect();
        return { id: s.querySelector('img').scenarioData.id, left: r.left, right: r.right, w: r.width, pinned: /\btray-\w+-pinned\b/.test(s.className),
            label: s.dataset.bagGroup || '' };
    }).sort((a, b) => a.left - b.left);
    const edge = Math.max(0, ...slots.filter(s => s.pinned).map(s => s.right));
    const arrow = document.getElementById('inventory-more-arrow');
    const A = arrow && !arrow.hidden ? arrow.getBoundingClientRect() : null;
    const bag = document.getElementById('inventory-bag-button')?.getBoundingClientRect();
    const whole = slots.filter(s => (s.pinned || s.left >= edge - 0.5) && s.right <= clip + 0.5).map(s => s.id);
    // a scrolling slot partly shown, either beside the pinned ones or at the far end
    const slivers = slots.filter(s => !s.pinned && ((s.left < edge - 1 && s.right > edge + 1) || (s.left < clip - 1 && s.right > clip + 1))).map(s => s.id);
    // how much of each far-end slot shows: a peeking strip (no casebook) may show two thirds or more of one
    const peeks = slots.filter(s => !s.pinned && s.left < clip - 1 && s.right > clip + 1)
        .map(s => ({ id: s.id, shown: (clip - s.left) / s.w, x: (s.left + Math.min(clip, A ? A.left : clip)) / 2 }));
    return { ids: slots.map(s => s.id), whole, slivers, peeks, labels: slots.map(s => s.label).filter(Boolean), scroll: c.scrollLeft,
        pitch: slots[0].w + 4,
        arrow: A && { text: arrow.textContent, w: A.width, h: A.height, left: A.left, right: A.right, bagLeft: bag.left,
            hit: document.elementFromPoint(A.left + A.width / 2, A.top + A.height / 2) === arrow,
            overSlot: slots.some(s => s.left < Math.min(A.right, clip) - 1 && s.right > A.left + 1 && s.left < clip - 1) } };
});

/** No cut slot, save one at the far end of a strip with no casebook, at least two thirds shown. */
function noSlivers(r, casebook, what) {
    const ok = casebook ? [] : r.peeks.filter(p => p.shown >= 0.66).map(p => p.id);
    assert.deepEqual(r.slivers.filter(id => !ok.includes(id)), [], `SLIVER ${JSON.stringify([r.scroll, r.whole, r.slivers, r.peeks])}`);
    assert.ok(ok.length <= 1, what);
}

/** Waits at least ms, then until the row has stopped scrolling (a busy machine draws the scroll slowly). */
async function settle(page, ms) {
    await page.waitForTimeout(ms);
    await page.evaluate(() => new Promise((done) => {
        const c = document.getElementById('inventory-container');
        const end = performance.now() + 5000;
        let last = c.scrollLeft, still = 0;
        const step = () => {
            still = c.scrollLeft === last ? still + 1 : 0;
            last = c.scrollLeft;
            if (still >= 15 || performance.now() > end) done();
            else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }));
}

/** A touch swipe to the left along the row, starting on a slot. */
async function swipe(page) {
    const from = await page.evaluate(() => {
        const slots = [...document.querySelectorAll('#inventory-container > .inventory-slot')].filter(s => s.getClientRects().length);
        const c = document.getElementById('inventory-container');
        const clip = c.getBoundingClientRect().left + c.clientLeft + c.clientWidth;
        const r = slots.map(s => s.getBoundingClientRect()).filter(r => r.right <= clip + 0.5).sort((a, b) => b.left - a.left)[0];
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let k = 1; k <= 10; k++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x - 9 * k, y: from.y }] });
        await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await settle(page, 500);
    await cdp.detach();
}

for (const [w, h] of PHONE_SIZES) {
    for (const casebook of [false, true]) {
        for (const n of [3, 6, 12]) {
            test(`${w}x${h} ${n} held, ${casebook ? 'casebook' : 'no casebook'}`, async () => {
                const page = await open(w, h, n, casebook);
                let r = await look(page);
                let what = JSON.stringify(r);
                assert.equal(await page.evaluate(() => window.inventory.items.length), n, what);
                const count = r.ids.length;   // what the strip holds (all of a phone's strip is reachable)
                noSlivers(r, casebook, what);
                // With a laptop and a weapon (6 and 12 held) the Notepad comes fourth: a narrow phone shows three
                const notepadFourth = !casebook && n > 3;
                assert.ok(r.whole.includes(casebook ? 'casebook' : notepadFourth ? 'laptop' : 'notepad'), what);
                if (notepadFourth) assert.ok(w < 667 || r.whole.includes('notepad'), what);
                // Released missions: otherwise what the old strip showed whole at rest still is
                if (!casebook) {
                    assert.ok(r.whole.includes('phone') || w < 390, what);
                    if (w >= 390) assert.ok(r.whole.length >= 3, what);
                }
                if (!r.arrow) {
                    assert.equal(r.whole.length, count, `no arrow only when all show: ${what}`);
                } else {
                    assert.ok(r.arrow.hit && (!r.arrow.overSlot || (!casebook && r.arrow.w < 32)) && r.arrow.right <= r.arrow.bagLeft, what);
                    assert.ok(r.arrow.h >= 40 && r.arrow.w >= (casebook ? 40 : 16), what);
                    // Taps page by whole slots to the end, and back, and open nothing
                    const seen = new Set(r.whole);
                    for (let i = 0; i < 14 && r.arrow.text === '\u25B6'; i++) {
                        const before = r.scroll;
                        await page.touchscreen.tap(r.arrow.left + r.arrow.w / 2, (await page.locator('#inventory-more-arrow').boundingBox()).y + 20);
                        await settle(page, 350);
                        r = await look(page);
                        what = JSON.stringify(r);
                        const moved = (r.scroll - before) / r.pitch;
                        assert.ok(moved > 0 && Math.abs(moved - Math.round(moved)) < 0.05, `whole slots: ${before} ${what}`);
                        noSlivers(r, casebook, what);
                        r.whole.forEach(id => seen.add(id));
                    }
                    assert.equal(r.arrow.text, '\u25C0', `the arrow turns round at the end: ${what}`);
                    assert.equal(seen.size, count, `every thing was shown whole on the way: ${[...seen]}`);
                }
                assert.deepEqual(await page.evaluate(() => window.opened), []);
                assert.deepEqual(page.errors, []);
                await page.close();
            });
        }
    }

    test(`${w}x${h}: a swipe scrolls, stops on whole things and opens nothing`, async () => {
        const page = await open(w, h, 12, true);
        const before = (await look(page)).scroll;
        await swipe(page);
        const r = await look(page);
        assert.ok(r.scroll > before, JSON.stringify(r));
        assert.deepEqual(r.slivers, [], JSON.stringify(r));
        assert.deepEqual(await page.evaluate(() => window.opened), []);
        await page.close();
    });

    test(`${w}x${h}: a thing picked up is brought whole into view`, async () => {
        const page = await open(w, h, 12, true);
        const last = (await look(page)).ids.at(-1);
        await page.evaluate(async (id) => {
            const inv = await import('/break_escape/js/systems/inventory.js');
            inv.revealTraySlot(window.inventory.items.find(i => i.scenarioData.id === id).parentElement);
        }, last);
        await settle(page, 900);
        const r = await look(page);
        assert.ok(r.whole.includes(last) && r.whole.includes('casebook'), `${last}: ${JSON.stringify(r)}`);
        await page.close();
    });
}

test('360x640 without a casebook: the third thing shows, opens in one tap, and the arrow still works', async () => {
    const page = await open(360, 640, 3, false);
    let r = await look(page);
    const what = JSON.stringify(r);
    assert.equal(r.peeks.length, 1, what);
    const [peek] = r.peeks;
    assert.ok(peek.id === 'laptop' && peek.shown >= 0.66, what);
    assert.ok(r.arrow && r.arrow.hit && r.arrow.w < 32 && r.arrow.right <= r.arrow.bagLeft, what);
    const y = (await page.locator('#inventory-more-arrow').boundingBox()).y + 20;
    await page.touchscreen.tap(peek.x, y);
    await settle(page, 350);
    assert.deepEqual(await page.evaluate(() => window.opened), ['laptop']);
    await page.evaluate(() => { document.getElementById('inventory-container').scrollLeft = 0; });
    await settle(page, 350);
    await page.touchscreen.tap(r.arrow.left + r.arrow.w / 2, y);
    await settle(page, 350);
    r = await look(page);
    assert.ok(r.whole.includes('laptop') && r.arrow.text === '\u25C0', JSON.stringify(r));
    assert.deepEqual(await page.evaluate(() => window.opened), ['laptop']);
    await page.close();
});

// The kit's laptop is never behind the arrow on a phone: whole and tappable at rest
async function laptopAtRest(w, h, { casebook, pins }) {
    const kit = [KIT[0], KIT[1], KIT[2], LAPTOP, ...(casebook ? [CB] : [])];
    const bag = BAG.slice(0, 4);
    const page = await openHud(browser, w, h, { open: false, touch: true, kit, bag, pins: bag.slice(0, pins).map(b => b[0]) });
    await page.waitForTimeout(250);
    const r = await look(page);
    const what = JSON.stringify(r);
    assert.ok(r.whole.includes('laptop'), what);
    if (casebook) assert.ok(r.whole.includes('casebook') && r.ids[0] === 'casebook' && r.ids[1] === 'laptop', what);
    const hit = await page.evaluate(() => {
        const slot = [...document.querySelectorAll('#inventory-container > .inventory-slot')]
            .find(s => s.querySelector('img').scenarioData.id === 'laptop');
        const b = slot.getBoundingClientRect();
        return slot.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
    });
    assert.ok(hit, what);
    assert.deepEqual(page.errors, []);
    await page.close();
}
for (const [w, h] of PHONE_SIZES) {
    for (const pins of [0, 2]) {
        test(`${w}x${h} casebook and laptop, ${pins} pins: both whole and tappable`, () => laptopAtRest(w, h, { casebook: true, pins }));
    }
}
for (const [w, h] of PHONE_SIZES.slice(0, 3)) {
    test(`${w}x${h} laptop, no casebook, 2 pins: whole and tappable`, () => laptopAtRest(w, h, { casebook: false, pins: 2 }));
}

test('1280x720: desktop keeps its order, labels and no arrow', async () => {
    const page = await open(1280, 720, 6, true);
    const r = await look(page);
    const keys = await page.evaluate(() => window.bag.stripItems().map(el => el.scenarioData.id));
    assert.deepEqual(r.ids, keys, JSON.stringify(r));
    assert.ok(r.labels.includes('KIT') && r.labels.includes('PINNED'), JSON.stringify(r));
    assert.equal(r.arrow, null);
    await page.close();
});

test('trayFreeFit and trayWasSwipe', async () => {
    const page = await open(390, 844, 3, false);
    const r = await page.evaluate(async () => {
        const { trayFreeFit: fit, trayWasSwipe: swiped } = await import('/break_escape/js/systems/inventory.js');
        return {
            all: fit({ room: 216, pitch: 72, count: 3, pinnedWanted: 2 }),
            wide: fit({ room: 234, pitch: 72, count: 7, pinnedWanted: 2 }),
            narrow: fit({ room: 234, pitch: 72, count: 7, pinnedWanted: 2, arrowMin: 16 }),
            taps: [swiped({ x: 0, y: 0, s: 0 }, { x: 5, y: 5, s: 0 }), swiped({ x: 0, y: 0, s: 0 }, { x: 30, y: 0, s: 0 }),
                swiped({ x: 0, y: 0, s: 0 }, { x: 0, y: 0, s: 72 })],
        };
    });
    assert.equal(r.all.overflow, false);
    assert.deepEqual([r.wide.pinned, r.wide.k, r.wide.gutter], [1, 1, 90]);
    assert.deepEqual([r.narrow.pinned, r.narrow.k, r.narrow.gutter], [2, 1, 18]);
    assert.deepEqual(r.taps, [false, true, true]);
    await page.close();
});
