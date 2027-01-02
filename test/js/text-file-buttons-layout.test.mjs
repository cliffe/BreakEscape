// Real browser layout of the printout window (text-file-minigame.js): Copy, Select All and Add to Notepad are at
// least 40px high on touch screens and short or narrow ones, whole and pressable; a desktop with a mouse is as
// before. The real CSS and the real scene. No server.
// Run with: node test/js/text-file-buttons-layout.test.mjs  (SHOTS=<folder> saves screenshots)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.otf': 'font/otf' };
const sheets = [...readFileSync(join(root, 'app/views/break_escape/games/show.html.erb'), 'utf8')
    .matchAll(/rel="stylesheet" href="<%= be_asset_path\('([^']+\.css)'\)/g)].map((m) => `<link rel="stylesheet" href="${m[1]}">`).join('');
const html = `<!doctype html><html data-ui-theme="general" style="--hud-zoom:1"><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0">${sheets}</head><body></body></html>`;
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

async function open(w, h, touch) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    await page.route('http://text.test/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: html });
        const file = join(root, 'public', path);
        if (!existsSync(file) || !statSync(file).isFile()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: types[extname(file)] || 'application/octet-stream', body: readFileSync(file) });
    });
    await page.goto('http://text.test/');
    await page.evaluate(async () => {
        const { TextFileMinigame } = await import('/break_escape/js/minigames/text-file/text-file-minigame.js');
        const container = document.body.appendChild(document.createElement('div'));
        container.className = 'minigame-container';
        const view = new TextFileMinigame(container, { title: 'Till printout', fileName: 'till_printout.txt',
            fileContent: 'TILL 2\nFloat 100.00\n'.repeat(20), observations: 'A printout from the till.' });
        window.MinigameFramework = { currentMinigame: view, mainGameScene: {}, endMinigame() {} };
        view.init();
        view.start();
        await document.fonts.ready;
    });
    await page.waitForTimeout(300);
    return page;
}

const measure = (page) => page.evaluate(() => [...document.querySelectorAll('.text-file-container .action-btn')].map((b) => {
    const r = b.getBoundingClientRect();
    return { text: b.textContent.trim(), height: r.height, top: r.top, bottom: r.bottom, right: r.right, vw: innerWidth, vh: innerHeight,
        hit: b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
}));

for (const [w, h, touch] of [[390, 844, true], [844, 390, true], [667, 375, true], [1024, 768, true], [390, 844, false], [844, 390, false], [1366, 768, false]]) {
    const desktop = w === 1366;
    test(`${w}x${h}${touch ? ' touch' : ' mouse'}: the printout's buttons are ${desktop ? 'as before' : 'at least 40px'}`, async () => {
        const page = await open(w, h, touch);
        if (SHOTS) await page.screenshot({ path: join(SHOTS, `printout-${w}x${h}-${touch ? 'touch' : 'mouse'}.png`) });
        const m = await measure(page);
        assert.equal(m.length, 3);
        for (const b of m) {
            if (desktop) assert.ok(b.height < 36, JSON.stringify(b));
            else assert.ok(b.height >= 39.5, JSON.stringify(b));
            assert.ok(b.hit && b.bottom <= b.vh && b.right <= b.vw, JSON.stringify(b));
        }
        await page.close();
    });
}
