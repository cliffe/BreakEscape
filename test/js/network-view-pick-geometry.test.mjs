// A picked attack is not left under the Run bar: the real stylesheets, the scene's own markup and its own
// showPicked, laid out in chromium. Run: tools/heavy-slot.sh --pool browser node test/js/network-view-pick-geometry.test.mjs
// Set SHOTS=<folder> to save a screenshot of each size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { chromium } from 'playwright';
import { mount, loadFixture } from './support/network-view-harness.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public');
const types = { '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' };
const source = readFileSync(join(root, 'break_escape/js/minigames/network-view/network-view-map.js'), 'utf8');
const method = (name) => source.match(new RegExp(`\\n    (${name}\\([^)]*\\) \\{[\\s\\S]*?\\n    \\})\\n`))[1];
const methods = ['showPicked', 'showStep', 'headRoom'].map(method).join(',\n');

// The panel of one machine with a weak spot and its attacks, as the scene draws it
const h = await mount(loadFixture('techniques'));
const pick = '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]';
const button = document.querySelector(pick);
assert.ok(button, 'the fixture draws the attack');
button.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
// The game puts the shell's class on the scene's own root; the harness mounts without it
document.querySelector('.minigame-console').classList.add('minigame-container');
const markup = document.body.innerHTML;
h.end();

const sheets = ['fonts', 'main', 'utilities', 'minigames-framework', 'network-view-minigame', 'network-view-map', 'network-console'];
const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
${sheets.map(n => `<link rel="stylesheet" href="/break_escape/css/${n}.css">`).join('')}</head><body>${markup}</body></html>`;

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

for (const [w, ht] of [[1280, 720], [844, 390], [390, 844]]) {
    test(`${w}x${ht}: the picked attack shows above the Run bar, and stays put once it does`, async () => {
        const page = await browser.newPage({ viewport: { width: w, height: ht }, deviceScaleFactor: 1 });
        await page.route('http://nv.test/**', (route) => {
            const path = join(root, new URL(route.request().url()).pathname);
            if (!existsSync(path) || statSync(path).isDirectory()) return route.fulfill({ contentType: 'text/html', body: html });
            route.fulfill({ contentType: types[extname(path)] || 'application/octet-stream', body: readFileSync(path) });
        });
        await page.goto('http://nv.test/');
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(400);
        const got = await page.evaluate((code) => {
            const proto = new Function(`return {${code}}`)();
            const game = document.querySelector('.nv-layout');
            const item = game.querySelector('[data-finding="f1"] [data-technique="phish"]');
            const panel = item.closest('[data-panel-host]');
            const scene = { ...proto, game, chosen: panel.dataset.panelHost, panelElement: () => panel,
                findingElement: () => item.closest('[data-finding]') };
            const box = game.querySelector('.nv-target');
            const bar = panel.querySelector('.nv-runbar');
            const ok = scene.showPicked('f1', 'phish');
            const at = item.getBoundingClientRect();
            const head = scene.headRoom();
            const out = { ok, top: at.top, bottom: at.bottom, ceil: box.getBoundingClientRect().top + head,
                floor: bar.getBoundingClientRect().top, button: item.querySelector('button').getBoundingClientRect().bottom,
                padding: box.style.scrollPaddingBottom, bar: bar.getBoundingClientRect().height, focus: document.activeElement === document.body };
            // A small scroll that keeps it wholly visible is left as it is
            const spare = Math.floor(Math.min(out.floor - out.bottom, 3));
            if (spare > 0) box.scrollTop -= spare;
            const kept = box.scrollTop;
            scene.showPicked('f1', 'phish');
            out.still = spare > 0 ? box.scrollTop === kept : true;
            return out;
        }, methods);
        if (process.env.SHOTS) {
            mkdirSync(process.env.SHOTS, { recursive: true });
            await page.screenshot({ path: join(process.env.SHOTS, `networks-pick-${w}x${ht}.png`) });
        }
        assert.equal(got.ok, true);
        assert.ok(got.button <= got.floor, `the pick button is above the bar: ${JSON.stringify(got)}`);
        assert.ok(got.top >= got.ceil - 1, `its top is in view: ${JSON.stringify(got)}`);
        if (got.bottom - got.top <= got.floor - got.ceil) assert.ok(got.bottom <= got.floor, `all of it: ${JSON.stringify(got)}`);
        assert.equal(got.still, true);
        assert.equal(got.focus, true, 'focus is not moved');
        assert.equal(got.padding, `${Math.ceil(got.bar)}px`);
        await page.close();
    });
}
