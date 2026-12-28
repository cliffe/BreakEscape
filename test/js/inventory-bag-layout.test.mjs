// Real browser layout: the open bag never covers the player, who stands at the screen's centre
// (FIX_LIVE1 item 1). The real inventory-bag.js and its CSS are served from the repo.
// Run with: node test/js/inventory-bag-layout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { chromium } from 'playwright';
import { bagLayout, PLAYER_CLEAR_PX, BAG_COLS } from '../../public/break_escape/js/ui/inventory-bag.js';
import { openHud } from './helpers/bag-hud.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const css = ['main', 'hud', 'inventory-bag', 'ui-themes'].map(n => `<link rel="stylesheet" href="/break_escape/css/${n}.css">`).join('');
const html = `<!doctype html><html data-ui-theme="general" style="--hud-zoom:1"><head>${css}</head>`
    + '<body><div id="inventory-container"></div></body></html>';
const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

const ITEMS = [['lp', 'lockpick', 'Lockpick'], ['fp', 'fingerprint_kit', 'Fingerprint kit'], ['bt', 'bluetooth_scanner', 'Scanner'],
    ['rf', 'rfid_cloner', 'Cloner'], ['pc', 'pin-cracker', 'Pin cracker'], ['lps', 'lockpickset', 'Pick set'],
    ['card', 'keycard', 'Keycard'], ['key', 'key', 'Shed key'], ['memo', 'notes', 'Memo'], ['bell', 'bell', 'Brass bell']];

async function openAt(w, h) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.route('http://bag.test/**', (route) => {
        const path = join(root, new URL(route.request().url()).pathname);
        if (path === root + '/' || !existsSync(path)) return route.fulfill({ contentType: 'text/html', body: html });
        route.fulfill({ contentType: types[extname(path)] || 'application/octet-stream', body: readFileSync(path) });
    });
    await page.goto('http://bag.test/');
    await page.evaluate(async (items) => {
        const m = await import('/break_escape/js/ui/inventory-bag.js');
        const c = document.getElementById('inventory-container');
        window.inventory = { items: [] };
        for (const [id, type, name] of items) {
            const slot = document.createElement('div');
            slot.className = 'inventory-slot';
            const img = document.createElement('img');
            img.className = 'inventory-item';
            img.alt = name;
            img.scenarioData = { id, type, name };
            slot.appendChild(img);
            c.appendChild(slot);
            window.inventory.items.push(img);
        }
        window.registerTrayRule = () => () => {};
        window.eventDispatcher = { on() {} };
        window.bag = m.createInventoryBag(document, window);
        window.bag.attach();
        window.bag.layout();
        window.bag.open();
    }, ITEMS);
    return page;
}

const panelRect = (page) => page.evaluate(() => {
    const r = document.getElementById('bag-panel').getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
});

for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
    test(`${w}x${h}: the panel is on the left, its right edge at least ${PLAYER_CLEAR_PX}px left of the centre`, async () => {
        const page = await openAt(w, h);
        const r = await panelRect(page);
        assert.ok(r.right <= w / 2 - PLAYER_CLEAR_PX, `right edge ${r.right}, centre ${w / 2}`);
        assert.ok(r.left >= 0 && r.top >= 0 && r.bottom <= h, JSON.stringify(r));
        if (w === 1280) assert.ok(r.right - r.left >= 560, 'about 568px wide at 1280x720');
        // five across: the sixth tool starts a second row
        const tops = await page.evaluate(() => [...document.querySelectorAll('#bag-group-tools .bag-cell')].map(c => c.getBoundingClientRect().top));
        assert.equal(tops.length, 6);
        assert.equal(new Set(tops.slice(0, BAG_COLS)).size, 1, 'first five on one row');
        assert.ok(tops[5] > tops[0], 'the sixth wraps');
        await page.close();
    });
}

for (const [w, h] of [[667, 375], [844, 390]]) {
    test(`${w}x${h}: a right-hand column, its left edge at least ${PLAYER_CLEAR_PX}px right of the centre, nothing cut off`, async () => {
        const page = await openAt(w, h);
        const r = await panelRect(page);
        assert.ok(r.left >= w / 2 + PLAYER_CLEAR_PX, `left edge ${r.left}, centre ${w / 2}`);
        assert.ok(r.right <= w && r.top >= 0 && r.bottom <= h, JSON.stringify(r));
        // five cells fit across, and every cell, the name and the buttons lie inside the panel
        const inside = await page.evaluate(() => {
            const p = document.getElementById('bag-panel').getBoundingClientRect();
            const els = [...document.querySelectorAll('#bag-panel .bag-cell, #bag-panel .bag-tab, #bag-panel .bag-x')]
                .filter(e => !e.closest('[hidden]'));
            return els.filter(e => { const b = e.getBoundingClientRect(); return b.left < p.left || b.right > p.right; }).length;
        });
        assert.equal(inside, 0, 'no cell, tab or the X sticks out sideways');
        await page.close();
    });
}

test('390x844: an upright phone keeps the lower half', async () => {
    const page = await openAt(390, 844);
    const r = await panelRect(page);
    assert.ok(r.top >= 844 / 2, `top ${r.top}`);
    assert.ok(r.left >= 0 && r.right <= 390);
    await page.close();
});

test('bagLayout: the pure rule', () => {
    assert.equal(bagLayout(1280, 720).style.width, '568px');
    assert.equal(bagLayout(1920, 1080).style.width, '780px');
    assert.equal(bagLayout(667, 375).mode, 'side');
    assert.equal(bagLayout(667, 375).style.width, '269px');
    assert.equal(bagLayout(390, 844).mode, 'portrait');
    assert.equal(bagLayout(1024, 768).stack, true, 'a 440px panel puts the detail under the grid');
    assert.equal(bagLayout(0, 0).mode, 'wide', 'no window size: the CSS fallback');
});

for (const [w, h] of [[667, 375], [844, 390]]) {
    test(`${w}x${h}: a worn vest's words show whole or not at all`, async () => {
        const page = await openHud(browser, w, h, { open: false, touch: true, pins: ['lp', 'vest'] });
        const cut = await page.evaluate(() => {
            const el = window.inventory.items.find(i => i.scenarioData.id === 'vest');
            el.alt += ' (worn)';
            el.parentElement.classList.add('tray-worn');
            document.getElementById('inventory-bag-button').click();
            for (const t of [...document.querySelectorAll('.bag-tab')].map(b => b.dataset.bagTab)) {
                document.querySelector(`.bag-tab[data-bag-tab="${t}"]`).click();
                const c = document.querySelector('.bag-cell[aria-label^="Hi-vis"]');
                if (c.getClientRects().length) { c.click(); break; }
            }
            const box = document.querySelector('.bag-detail-text').getBoundingClientRect();
            return [...document.querySelectorAll('.bag-detail-words, .bag-detail-tags')]
                .filter(n => n.getClientRects().length)
                .map(n => [n.className, Math.round(n.getBoundingClientRect().bottom), Math.round(box.bottom), n.closest('.bag-detail-text') !== null])
                .filter(([, bottom, edge, inText]) => inText && bottom > edge);
        });
        assert.deepEqual(cut, []);
        await page.close();
    });
}
