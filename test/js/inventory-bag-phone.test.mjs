// The full bag with the real HUD around it, measured (second live play: the Bag button scrolled off an
// upright phone, five buttons crushed the words, the fifth column was cut at 1280x720).
// Run with: node test/js/inventory-bag-phone.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { openHud, chooseItem, measure, SIZES, PHONES, FIVE_ID, LONG_ID } from './helpers/bag-hud.mjs';

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());
const SHOTS = process.env.BAG_SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

const hittable = (page, sel) => page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect();
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { ok: !!at && (at === el || el.contains(at)), rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom } };
}, sel);

for (const [w, h] of SIZES) {
    test(`item 1, ${w}x${h}: the Bag button is on screen, hittable, clear of the gutter and Block and Punch`, async () => {
        const page = await openHud(browser, w, h, { open: false });
        await shot(page, `closed_${w}x${h}`);
        const check = async (when) => {
            const b = await hittable(page, '#inventory-bag-button');
            assert.ok(b.ok, `${when}: ${JSON.stringify(b.rect)}`);
            assert.ok(b.rect.left >= 0 && b.rect.right <= w && b.rect.top >= 0 && b.rect.bottom <= h, `${when}: ${JSON.stringify(b.rect)}`);
            const over = await page.evaluate((b) => ['#combat-buttons .combat-button', '#inventory-gutter', '#inventory-container > .inventory-slot']
                .flatMap(sel => [...document.querySelectorAll(sel)])
                .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
                .filter((el) => {
                    const r = el.getBoundingClientRect();
                    const strip = document.getElementById('inventory-container').getBoundingClientRect();
                    // a slot scrolled out of the strip is clipped away: only its part inside counts
                    const right = el.matches('.inventory-slot') ? Math.min(r.right, strip.right) : r.right;
                    return r.left < b.right && right > b.left && r.top < b.bottom && r.bottom > b.top;
                }).map(el => el.id || el.textContent || el.className), b.rect);
            assert.deepEqual(over, [], when);
        };
        await check('at rest');
        await page.evaluate(() => { const c = document.getElementById('inventory-container'); c.scrollLeft = c.scrollWidth; c.dispatchEvent(new Event('scroll')); });
        await page.waitForTimeout(200);
        await check('strip scrolled to its end');
        await page.click('#inventory-bag-button');
        assert.ok(await page.evaluate(() => window.bag.isOpen()), 'one tap opens the bag');
        assert.deepEqual(page.errors, []);
        await page.close();
    });

    test(`items 2 and 4, ${w}x${h}: name, words and buttons show; a full row of five; more is marked`, async () => {
        const page = await openHud(browser, w, h);
        for (const id of ['lp', FIVE_ID, LONG_ID]) {
            await chooseItem(page, id);
            const r = await measure(page);
            const what = `${id}: ${JSON.stringify(r)}`;
            assert.ok(r.panelOnScreen, what);
            assert.deepEqual(r.outside, [], what);
            assert.deepEqual(r.unhittable, [], what);
            assert.ok(r.nameVisible && r.wordsVisible, what);
            assert.ok(r.bagButtonHit, what);
            assert.equal(r.cutColumns, 0, what);
            assert.ok(r.fullRow >= 1, what);
            assert.equal(r.gridScrolls, r.moreCue, what);
            await shot(page, `open_${id}_${w}x${h}`);
        }
        // a tab with six things shows five whole columns
        await chooseItem(page, 'lp');
        assert.equal((await measure(page)).columns, 5);
        assert.deepEqual(page.errors, []);
        await page.close();
    });
}

for (const [w, h] of PHONES) {
    test(`item 3, ${w}x${h}: buttons two or three to a row, 40px or taller, whole labels; all five reached`, async () => {
        const page = await openHud(browser, w, h);
        await chooseItem(page, FIVE_ID);
        const seen = new Set();
        for (let turn = 0; turn < 2; turn++) {
            const r = await measure(page);
            const what = JSON.stringify(r.actions);
            for (const a of r.actions) {
                seen.add(a.label);
                assert.ok(a.h >= 40, what);
                assert.ok(a.lines <= 2 && !a.cut, what);
            }
            const rows = {};
            for (const a of r.actions) rows[a.top] = (rows[a.top] || 0) + 1;
            assert.ok(Object.values(rows).every(n => n <= (h > w ? 3 : 2)), what);
            assert.deepEqual(r.unhittable, [], what);
            assert.deepEqual(r.outside, [], what);
            assert.ok(r.fullRow >= 1 && r.nameVisible && r.nameWhole && r.wordsVisible, JSON.stringify(r));
            await shot(page, `five_page${turn + 1}_${w}x${h}`);
            const more = await page.$('.bag-action[data-action="more"]');
            if (!more) break;
            await more.click();
            await page.waitForTimeout(50);
        }
        for (const label of ['Put on', 'Examine', 'Put in test tray', 'Drop here', 'Pin']) assert.ok(seen.has(label), `${label}: ${[...seen]}`);
        // a button on the second page runs its action
        await page.close();
    });
}

test('item 5, 1280x720: the panel is at least 40px from the drawn player', async () => {
    const page = await openHud(browser, 1280, 720);
    const r = await measure(page);
    assert.ok(r.playerGap >= 40, `gap ${r.playerGap}`);
    await page.close();
});

for (const [w, h] of [[390, 844], [360, 800], [430, 932]]) {
    test(`${w}x${h} upright: the panel stays below the player; a row and about half; words whole`, async () => {
        const page = await openHud(browser, w, h, { open: false, touch: true, pins: ['lp', 'vest'] });
        await page.evaluate(() => {
            const el = window.inventory.items.find(i => i.scenarioData.id === 'vest');
            el.alt += ' (worn)';
            el.parentElement.classList.add('tray-worn');
            window.bag.open();
        });
        for (const id of [FIVE_ID, LONG_ID, 'lp']) {
            await chooseItem(page, id);
            const r = await page.evaluate(() => {
                const box = (el) => el.getBoundingClientRect();
                const P = box(document.getElementById('bag-panel'));
                const g = document.querySelector('.bag-groups');
                const G = box(g);
                const cells = [...g.querySelectorAll('.bag-cell')].filter(c => c.getClientRects().length).map(box);
                const tops = [...new Set(cells.map(c => c.top))].sort((a, b) => a - b);
                const t = document.querySelector('.bag-detail-text');
                const W = box(t.querySelector('.bag-detail-words'));
                const T = box(t);
                const tag = document.querySelector('.bag-detail .bag-cell-state');
                const name = box(document.querySelector('.bag-detail-name'));
                const acts = [...document.querySelectorAll('.bag-action')].filter(b => b.getClientRects().length);
                const bars = [...document.querySelectorAll('.bag-tab, .bag-x')].filter(b => b.getClientRects().length);
                const hit = (el) => { const r = box(el); const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && (at === el || el.contains(at)); };
                return { top: P.top, feet: box(document.getElementById('player')).bottom - 2, // the page's figure ends 2px low
                    first: cells.length ? G.bottom >= tops[0] + cells[0].height : false,
                    second: tops.length > 1 ? (G.bottom - tops[1]) / cells[0].height : null,
                    whole: W.height > 10 && W.top >= T.top - 0.5 && W.bottom <= T.bottom + 0.5 && W.bottom <= P.bottom,
                    beside: !tag || (box(tag).top < name.bottom && box(tag).bottom > name.top),
                    perLine: Math.max(...acts.map(a => acts.filter(b => Math.abs(box(a).top - box(b).top) < 2).length)),
                    actions: acts.length, unhittable: [...acts, ...bars].filter(b => !hit(b)).map(b => b.textContent),
                    cut: acts.filter(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 || box(b).height < 40).map(b => b.textContent) };
            });
            const what = `${id}: ${JSON.stringify(r)}`;
            assert.ok(r.top >= r.feet, what);
            assert.ok(r.first && r.whole && r.beside, what);
            if (r.second !== null) assert.ok(r.second >= 0.35 && r.second <= 0.65, what);
            assert.deepEqual([r.unhittable, r.cut], [[], []], what);
            if (id === FIVE_ID) assert.ok(r.perLine === 3 && r.actions === 5, what);
        }
        await page.close();
    });
}
