// Real browser focus: closing the bag gives focus to the Bag button, so a keyboard player keeps their
// place (live play 4). Space there must not press it again unless the player Tabbed to it
// (core/player.js gives Space to a focused button). The real inventory-bag.js is served from the repo.
// Run with: node test/js/inventory-bag-focus.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public');
const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

async function open() {
    const page = await browser.newPage();
    await page.route('http://bag.test/**', (route) => {
        const path = join(root, new URL(route.request().url()).pathname);
        if (!existsSync(path) || path === root + '/') {
            return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body><div id="inventory-container"></div>' });
        }
        route.fulfill({ contentType: 'text/javascript', body: readFileSync(path, 'utf8') });
    });
    await page.goto('http://bag.test/');
    await page.evaluate(async () => {
        const m = await import('/break_escape/js/ui/inventory-bag.js');
        window.inventory = { items: [] };
        window.registerTrayRule = () => () => {};
        window.eventDispatcher = { on() {} };
        window.bag = m.createInventoryBag(document, window);
        window.bag.attach();
        window.bag.layout();
    });
    return page;
}
const focused = (page) => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
const isOpen = (page) => page.evaluate(() => window.bag.isOpen());

for (const [how, act] of [
    ['B, then B', async (p) => { await p.keyboard.press('b'); await p.keyboard.press('b'); }],
    ['B, then Escape', async (p) => { await p.keyboard.press('b'); await p.keyboard.press('Escape'); }],
    ['a click, then X', async (p) => { await p.click('#inventory-bag-button'); await p.click('.bag-x'); }],
    ['a click, then B', async (p) => { await p.click('#inventory-bag-button'); await p.keyboard.press('b'); }],
]) {
    test(`${how}: focus is on the Bag button and Space does not reopen the bag`, async () => {
        const page = await open();
        await act(page);
        assert.equal(await isOpen(page), false);
        assert.equal(await focused(page), 'inventory-bag-button');
        await page.keyboard.press('Space');
        assert.equal(await isOpen(page), false);
        assert.equal(await focused(page), 'BODY', 'the next Space is the game\'s');
        await page.close();
    });
}

test('from the keyboard: Tab finds the Bag button, and closing returns to it', async () => {
    const page = await open();
    await page.keyboard.press('Tab');
    assert.equal(await focused(page), 'inventory-bag-button');
    await page.keyboard.press('Enter');
    assert.equal(await isOpen(page), true);
    await page.keyboard.press('Escape');
    assert.equal(await focused(page), 'inventory-bag-button');
    await page.close();
});

/** A thing in the bag with a Use and a Drop; `opens` puts a minigame up when Use runs. */
async function openWithThing(opens) {
    const page = await open();
    await page.evaluate((opens) => {
        const slot = document.createElement('div');
        slot.className = 'inventory-slot';
        const img = document.createElement('img');
        img.className = 'inventory-item';
        img.alt = 'Tag';
        img.scenarioData = { id: 'tag', type: 'tag', name: 'Tag' };
        slot.appendChild(img);
        document.getElementById('inventory-container').appendChild(slot);
        window.inventory.items.push(img);
        window.inventoryMenuFor = () => [{ id: 'use', label: 'Use' }, { id: 'drop', label: 'Drop here' }];
        window.MinigameFramework = { currentMinigame: null };
        window.ran = [];
        window.runInventoryMenuEntry = (el, id) => {
            window.ran.push(id);
            if (opens) { window.MinigameFramework.currentMinigame = {}; document.activeElement?.blur(); }
        };
        window.bag.layout();
    }, opens);
    return page;
}

for (const action of ['use', 'drop']) {
    test(`${action} from the bag: focus is on the Bag button, and a held Enter does not reopen`, async () => {
        const page = await openWithThing(false);
        await page.keyboard.press('b');
        await page.focus(`.bag-action[data-action="${action}"]`);
        await page.keyboard.down('Enter');
        await page.keyboard.down('Enter');   // auto-repeat
        await page.keyboard.up('Enter');
        assert.deepEqual(await page.evaluate(() => window.ran), [action]);
        assert.equal(await isOpen(page), false);
        assert.equal(await focused(page), 'inventory-bag-button');
        await page.close();
    });
}

test('Use opens something: it keeps the focus, and the Bag button gets it when that closes', async () => {
    const page = await openWithThing(true);
    await page.click('#inventory-bag-button');
    await page.click('.bag-action[data-action="use"]');
    await page.waitForTimeout(400);
    assert.equal(await focused(page), 'BODY');
    await page.evaluate(() => { window.MinigameFramework.currentMinigame = null; });
    await page.waitForTimeout(400);
    assert.equal(await focused(page), 'inventory-bag-button');
    await page.close();
});

test('something else that took the focus keeps it', async () => {
    const page = await openWithThing(true);
    await page.click('#inventory-bag-button');
    await page.click('.bag-action[data-action="use"]');
    await page.evaluate(() => {
        const i = document.createElement('input');
        i.id = 'other';
        document.body.appendChild(i);
        i.focus();
        window.MinigameFramework.currentMinigame = null;
    });
    await page.waitForTimeout(400);
    assert.equal(await focused(page), 'other');
    await page.close();
});
