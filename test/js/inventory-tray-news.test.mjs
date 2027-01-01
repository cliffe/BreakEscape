// The phone strip's arrow says when something out of view has news, and a press goes to it.
// Run with: node test/js/inventory-tray-news.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { openHud, KIT, BAG, LAPTOP } from './helpers/bag-hud.mjs';

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

const CB = ['casebook', 'case-file', 'Casebook', 'notes2', { minigameData: { mode: 'deduction' } }];
const SIZES = [[844, 390], [667, 375], [390, 844], [360, 640]];

async function open(w, h, casebook, touch = true) {
    const kit = casebook ? [KIT[0], KIT[1], KIT[2], KIT[3], LAPTOP, CB] : [KIT[0], KIT[1], KIT[2], KIT[3], LAPTOP];
    const bag = BAG.slice(0, 6);
    const page = await openHud(browser, w, h, { open: false, touch, kit, bag, pins: bag.slice(0, 2).map(b => b[0]) });
    await page.evaluate(async () => {
        const inv = await import('/break_escape/js/systems/inventory.js');
        inv.watchTrayOverflow(window.inventory.container);   // as the game does
        window.news = {};
        inv.registerTrayRule((item) => window.news[item.scenarioData.id] ? { badge: window.news[item.scenarioData.id] } : null);
    });
    await page.waitForTimeout(250);
    return page;
}

const setNews = async (page, news) => {
    await page.evaluate((n) => { window.news = n; window.refreshInventoryTray(); }, news);
    await page.waitForTimeout(100);
};

const look = (page) => page.evaluate(() => {
    const c = document.getElementById('inventory-container');
    const C = c.getBoundingClientRect();
    const clip = C.left + c.clientLeft + c.clientWidth;
    const arrow = document.getElementById('inventory-more-arrow');
    const A = arrow && !arrow.hidden ? arrow.getBoundingClientRect() : null;
    const slots = [...c.querySelectorAll(':scope > .inventory-slot')].filter(s => s.getClientRects().length);
    const edge = Math.max(0, ...slots.filter(s => /\btray-\w+-pinned\b/.test(s.className)).map(s => s.getBoundingClientRect().right));
    const inView = slots.filter((s) => {
        const r = s.getBoundingClientRect();
        return /\btray-\w+-pinned\b/.test(s.className) || (r.left >= edge - 1 && r.right <= clip + 1);
    }).map(s => s.querySelector('img').scenarioData.id);
    const mark = arrow?.querySelector('.inventory-more-news');
    const m = mark && mark.getClientRects().length ? getComputedStyle(mark) : null;
    return { ids: slots.map(s => s.querySelector('img').scenarioData.id), inView, arrow: !!A,
        text: arrow?.textContent, label: arrow?.getAttribute('aria-label'), scroll: c.scrollLeft,
        mark: m && { border: m.borderTopWidth, radius: m.borderTopLeftRadius } };
});

const press = async (page) => {
    await page.locator('#inventory-more-arrow').tap();
    await page.waitForTimeout(400);
};

for (const [w, h] of SIZES) {
    for (const casebook of [false, true]) {
        test(`${w}x${h}, ${casebook ? 'casebook' : 'no casebook'}: news out of view marks the arrow, a press shows it`, async () => {
            const page = await open(w, h, casebook);
            let r = await look(page);
            const ids = r.ids;
            const out = ids.filter(id => !r.inView.includes(id));
            assert.ok(out.length, JSON.stringify(r));
            assert.equal(r.mark, null);
            assert.equal(r.label, 'More items');

            // news on something in view: no mark
            await setNews(page, { [r.inView[0]]: 1 });
            r = await look(page);
            assert.equal(r.mark, null, JSON.stringify(r));

            // the nearest of two out of view comes into view; the order stays
            const far = out.at(-1), near = out[0];
            await setNews(page, { [far]: 2, [near]: 1 });
            r = await look(page);
            assert.deepEqual(r.mark, { border: '2px', radius: '0px' }, JSON.stringify(r));
            assert.equal(r.label, 'More items, something new');
            await press(page);
            r = await look(page);
            assert.ok(r.inView.includes(near), `${near}: ${JSON.stringify(r)}`);
            assert.deepEqual(r.ids, ids);

            // read: the mark goes
            await setNews(page, {});
            r = await look(page);
            assert.equal(r.mark, null, JSON.stringify(r));
            assert.ok(!/something new/.test(r.label), r.label);

            // from the far end, news back at the start: the press goes back to it
            await page.evaluate(() => { document.getElementById('inventory-container').scrollLeft = 9999; });
            await page.waitForTimeout(400);
            r = await look(page);
            const behind = ids.find(id => !r.inView.includes(id));
            await setNews(page, { [behind]: 1 });
            r = await look(page);
            assert.ok(r.mark && r.text === '\u25C0', JSON.stringify(r));
            await press(page);
            r = await look(page);
            assert.ok(r.inView.includes(behind) && !r.mark, `${behind}: ${JSON.stringify(r)}`);
            assert.deepEqual(page.errors, []);
            await page.close();
        });
    }
}

test('a phone badge counts as news too', async () => {
    const page = await open(360, 640, true);
    let r = await look(page);
    const last = r.ids.filter(id => !r.inView.includes(id)).at(-1);
    await page.evaluate((id) => {
        const img = window.inventory.items.find(i => i.scenarioData.id === id);
        const badge = document.createElement('span');
        badge.className = 'phone-badge';
        badge.textContent = '1';
        img.parentElement.appendChild(badge);
    }, last);
    await page.waitForTimeout(100);
    r = await look(page);
    assert.ok(r.mark, JSON.stringify(r));
    await page.close();
});

test('1280x720: desktop has no arrow and no mark', async () => {
    const page = await open(1280, 720, true, false);
    await setNews(page, { laptop: 2 });
    const r = await look(page);
    assert.equal(r.arrow, false);
    assert.equal(r.mark, null);
    await page.close();
});
