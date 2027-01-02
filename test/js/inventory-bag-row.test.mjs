// The strip on the phone layouts (third live play, item 7): with a laptop and a weapon held: phone, laptop, weapon, Notepad, then the pinned things,
// then the rest of the kit; the row runs up to the Bag button with a yellow arrow when there is more.
// Run with: node test/js/inventory-bag-row.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { openHud, PHONES, KIT, BAG, LAPTOP, MORE } from './helpers/bag-hud.mjs';

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());
const FULL = { open: false, kit: [...KIT, LAPTOP], bag: [...BAG, ...MORE], touch: true };

const row = (page) => page.evaluate(() => {
    const c = document.getElementById('inventory-container');
    const C = c.getBoundingClientRect();
    const slots = [...c.querySelectorAll(':scope > .inventory-slot')].filter(s => s.getClientRects().length)
        .map(s => ({ id: s.querySelector('img').scenarioData.id, r: s.getBoundingClientRect(), label: s.dataset.bagGroup || '' }))
        .sort((a, b) => a.r.left - b.r.left);
    const bag = document.getElementById('inventory-bag-button').getBoundingClientRect();
    const arrow = document.getElementById('inventory-more-arrow');
    const y = slots[0].r.top + slots[0].r.height / 2;
    const clip = C.left + c.clientLeft + c.clientWidth;
    const A = arrow && !arrow.hidden ? arrow.getBoundingClientRect() : null;
    return {
        ids: slots.map(s => s.id), labels: slots.map(s => s.label).filter(Boolean),
        keys: window.bag.stripItems().map(el => el.scenarioData.id),
        right: C.right, gap: bag.left - C.right, scrollMax: c.scrollWidth - c.clientWidth,
        cut: slots.some(s => s.r.left < clip - 1 && s.r.right > clip + 1),
        arrowHit: !!A && document.elementFromPoint(A.left + A.width / 2, A.top + A.height / 2) === arrow,
        arrowFrom: A ? A.left - clip : 0, arrowToBag: A ? bag.left - A.right : 0,
        arrow: arrow && !arrow.hidden ? arrow.textContent : '',
        laptopSeen: slots.some(s => s.id === 'laptop' && s.r.left >= 0 && s.r.right <= clip + 0.5),
        gunSeen: slots.some(s => s.id === 'gun' && s.r.left >= 0 && s.r.right <= clip + 0.5),
    };
});

for (const [w, h] of PHONES) {
    test(`${w}x${h}: phone, laptop, weapon, Notepad, pins, rest; the row fills up to the Bag, arrow while there is more`, async () => {
        const page = await openHud(browser, w, h, FULL);
        const r = await row(page);
        const what = JSON.stringify(r);
        assert.deepEqual(r.ids, ['phone', 'laptop', 'gun', 'notepad', 'lp', 'card', 'ring'], what);
        assert.deepEqual(r.keys, ['notepad', 'phone', 'laptop', 'ring', 'gun', 'lp', 'card'], 'keys 1 to 7 keep their numbers');
        assert.deepEqual(r.labels, [], 'no KIT or PINNED');
        assert.ok(r.gap >= 0 && r.gap <= 8, what);
        assert.ok(r.scrollMax > 0 && !r.cut, `no slot cut where the row ends: ${what}`);
        // No casebook: the narrow arrow may lie over the edge of a peeking slot (its own 16px at most)
        assert.ok(r.arrowHit && r.arrowFrom >= -16 && r.arrowToBag >= 0, `the arrow takes its own tap, short of the Bag: ${what}`);
        assert.equal(r.arrow, '\u25B6', what);
        assert.ok(r.gunSeen, what);
        assert.ok(r.laptopSeen, what);
        await page.evaluate(() => { const c = document.getElementById('inventory-container'); c.scrollLeft = c.scrollWidth; window.updateTrayOverflow(); });
        await page.waitForTimeout(300);
        assert.equal((await row(page)).arrow, '\u25C0', 'at the end');
        assert.deepEqual(page.errors, []);
        await page.close();
    });

    test(`${w}x${h}: everything fits: no arrow`, async () => {
        const page = await openHud(browser, w, h, { open: false, kit: KIT.slice(0, 2), bag: [], pins: [] });
        assert.equal((await row(page)).arrow, '');
        await page.close();
    });
}

test('1280x720: the desktop order and labels are unchanged', async () => {
    const page = await openHud(browser, 1280, 720, FULL);
    const r = await row(page);
    assert.deepEqual(r.ids, r.keys);
    assert.ok(r.labels.includes('KIT') && r.labels.includes('PINNED'), JSON.stringify(r));
    await page.close();
});

test('turning the phone to a wide window puts the desktop order back', async () => {
    const page = await openHud(browser, 390, 844, FULL);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(300);
    const r = await row(page);
    assert.deepEqual(r.ids, r.keys);
    assert.equal(r.arrow, '', JSON.stringify(r));
    await page.close();
});

// Live play 4: a bare yellow triangle over a worn hi-vis vest read as part of its art
for (const [w, h] of PHONES) {
    for (const worn of [false, true]) {
        for (const pinned of [false, true]) {
            test(`${w}x${h}: the arrow has its own plate above the slots (vest ${worn ? 'worn' : 'not worn'}, ${pinned ? 'pinned' : 'not pinned'})`, async () => {
                const page = await openHud(browser, w, h, { open: false, touch: true, pins: pinned ? ['vest', 'lp'] : ['card', 'lp'] });
                if (worn) await page.evaluate(() => window.inventory.items.find(i => i.scenarioData.id === 'vest').parentElement.classList.add('tray-worn'));
                await page.waitForTimeout(150);
                const a = await page.evaluate(() => {
                    const el = document.getElementById('inventory-more-arrow');
                    const r = el.getBoundingClientRect();
                    const s = getComputedStyle(el);
                    el.style.pointerEvents = 'auto';
                    const onTop = [[r.left + 1, r.top + 1], [r.right - 1, r.bottom - 1], [r.left + r.width / 2, r.top + r.height / 2]]
                        .every(([x, y]) => document.elementFromPoint(x, y) === el);
                    el.style.pointerEvents = '';
                    return { shown: !el.hidden, onTop, bg: s.backgroundColor, border: s.borderTopWidth, w: r.width, h: r.height,
                        toBag: document.getElementById('inventory-bag-button').getBoundingClientRect().left - r.right };
                });
                const what = JSON.stringify(a);
                assert.ok(a.shown && a.onTop, what);
                assert.match(a.bg, /^rgb\(/, `an opaque plate: ${what}`);
                assert.equal(a.border, '2px', what);
                // No casebook here: the arrow may be narrower than 40px, and then reaches into the Bag's gap
                assert.ok(a.w >= 16 && a.h >= 40 && a.toBag >= 0 && a.toBag <= 7, what);
                await page.close();
            });
        }
    }
}

test('390x844: a swipe rests on a whole slot, and swipes reach the end', async () => {
    const page = await openHud(browser, 390, 844, FULL);
    const cdp = await page.context().newCDPSession(page);
    const at = () => page.evaluate(() => {
        const c = document.getElementById('inventory-container');
        const pinned = Math.max(...[...c.querySelectorAll(':scope > .tray-notepad-pinned, :scope > .tray-phone-pinned, :scope > .tray-item-pinned')]
            .map(s => s.getBoundingClientRect().right));
        const C = c.getBoundingClientRect();
        const slots = [...c.querySelectorAll(':scope > .inventory-slot:not(.tray-phone-pinned):not(.tray-notepad-pinned):not(.tray-item-pinned)')].map(s => s.getBoundingClientRect());
        return { left: c.scrollLeft, end: c.scrollLeft >= c.scrollWidth - c.clientWidth - 1,
            whole: slots.filter(r => r.left >= pinned - 0.5 && r.right <= C.right + 0.5).map(r => Math.round(r.left - pinned)) };
    });
    const y = await page.evaluate(() => { const r = document.querySelector('#inventory-container > .inventory-slot').getBoundingClientRect(); return r.top + r.height / 2; });
    const seen = [];
    for (let i = 0; i < 8; i++) {
        const to = 280 - 90 - 13 * (i % 3);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 280, y }] });
        for (let k = 1; k <= 12; k++) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 280 + (to - 280) * k / 12, y }] });
            await page.waitForTimeout(16);
        }
        await page.waitForTimeout(150);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(600);
        const r = await at();
        assert.equal(r.whole.length, 1, `swipe ${i}: ${JSON.stringify(r)}`);
        assert.ok(r.whole[0] <= 8 || r.end, `swipe ${i}: ${JSON.stringify(r)}`);
        seen.push(r.left);
        if (r.end) break;
    }
    assert.ok(seen[0] > 0, `${seen}`);
    assert.ok((await at()).end, `${seen}`);
    await page.close();
});
