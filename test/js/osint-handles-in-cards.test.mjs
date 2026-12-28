// Live fault 11 (LIVEFIX1_BRIEF.md): profile handles ran out of their cards in the laptop's search app at 1920.
// The real search app and stylesheets on a static page (no server), test_topic_clues' own sites, in a real browser
// engine: every name and handle stays inside its card. Skipped when Playwright or its Chromium is not installed.
// Run with: node test/js/osint-handles-in-cards.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sc = JSON.parse(readFileSync(join(root, 'scenarios/test_topic_clues/scenario.json.erb'), 'utf8').replace(/<%#[\s\S]*?%>/g, ''));
const css = ['fonts', 'main', 'minigames-framework', 'osint-browser-minigame']
    .map((n) => `<link rel="stylesheet" href="/break_escape/css/${n}.css">`).join('');
const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">${css}<body></body>`;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const site = sc.social.osint.sites.find((s) => s.profiles?.length);

let browser = null;
let why = null;
try {
    const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
    browser = await chromium.launch({ args: ['--mute-audio'] });
} catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }

test('profile names and handles stay inside their cards', { skip: why || false }, async (t) => {
    t.after(() => browser.close());
    for (const [width, height] of [[1920, 1080], [667, 375], [390, 844]]) {
        const page = await browser.newPage({ viewport: { width, height } });
        await page.route('http://h.test/**', (r) => {
            const u = new URL(r.request().url()).pathname;
            if (u === '/') return r.fulfill({ contentType: 'text/html', body: html });
            const f = join(root, 'public', u);
            if (!existsSync(f)) return r.fulfill({ status: 404, body: '' });
            return r.fulfill({ contentType: TYPES[extname(f)] || 'application/octet-stream', body: readFileSync(f) });
        });
        await page.goto('http://h.test/');
        await page.evaluate(async ({ social, start }) => {
            window.gameState = { globalVariables: {} };
            window.gameScenario = { social };
            window.stateSync = { sync() {} };
            window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
            const { OsintBrowserMinigame } = await import('/break_escape/js/minigames/osint-browser/osint-browser-minigame.js');
            const box = document.createElement('div');
            box.className = 'minigame-container';
            box.style.cssText = 'position:fixed;inset:0;';
            document.body.appendChild(box);
            const scene = new OsintBrowserMinigame(box, { start });
            window.MinigameFramework.currentMinigame = scene;
            scene.init(); scene.start();
            await document.fonts.ready;
        }, { social: sc.social, start: site.id });
        const { cards, out } = await page.evaluate(() => {
            const out = [];
            const cards = [...document.querySelectorAll('.ob-profile-link')];
            for (const card of cards) {
                const c = card.getBoundingClientRect();
                for (const el of card.querySelectorAll('.ob-profile-name, .ob-handle')) {
                    const range = document.createRange();
                    range.selectNodeContents(el);
                    const rects = [...range.getClientRects()];
                    if (rects.some((r) => r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.bottom > c.bottom + 0.5)) out.push(el.textContent);
                    if (rects.length > 1) out.push(`${el.textContent} (wrapped)`);
                }
            }
            return { cards: cards.length, out };
        });
        assert.equal(cards, site.profiles.length, `${width}x${height}: cards drawn`);
        assert.deepEqual(out, [], `${width}x${height}: text outside its card or broken`);
        await page.close();
    }
});
