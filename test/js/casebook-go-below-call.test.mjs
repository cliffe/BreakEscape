// Make the call in a case that ends by going below (test_topic_clues, a quests case), on the real book modules and CSS
// at 1920x1080 and 390x844. Before a finale trigger: no button, the scenario's own callWaiting line. With pq_seal: the
// button, which closes the book and opens the rite with trigger 'seal' (never submitFinal, which the server refuses).
// Old code: the button showed with no trigger and called submitFinal. Run with: node test/js/casebook-go-below-call.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { renderScenario } = await import(pathToFileURL(join(root, 'test/js/helpers/mapping-sim.mjs')));
const sc = renderScenario('test_topic_clues').scenario;
const WAIT = sc.social.deduction.strings.callWaiting;
const links = [...readFileSync(join(root, 'app/views/break_escape/games/show.html.erb'), 'utf8')
    .matchAll(/be_asset_path\('(\/break_escape\/css\/(?:fonts|minigames-framework|intel-board-minigame|hud)\.css)'\)/g)].map((m) => m[1]);
const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#000}</style>${[...new Set(links)].map((l) => `<link rel="stylesheet" href="${l}">`).join('')}<body></body>`;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.woff': 'font/woff' };


let browser = null;
let why = null;
try {
    const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
    browser = await chromium.launch({ args: ['--mute-audio'] });
} catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }
const skip = why || false;

async function mount({ sc, g }) {
    window.gameState = { globalVariables: g, deductionCase: { heard: [] } };
    window.gameScenario = sc;
    window.stateSync = { sync: () => {} };
    window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
    window.calls = [];
    const { IntelBoardMinigame } = await import('/break_escape/js/minigames/intel-board/intel-board-minigame.js');
    const rt = { setMark: () => ({ ok: true }), markSeen() {}, markDeducedSeen: () => false, markTipSeen: () => false, lastVerdict: () => null, finishDebrief: async () => {},
        async submitFinal() { window.calls.push('submitFinal'); return { ok: false, reason: 'request' }; },
        openRite(o) { window.calls.push(`openRite:${o && o.trigger}`); return Promise.resolve(null); },
        getState: () => ({ case: { quests: Object.keys(sc.social.deduction.quests) }, truth: null, held: [], decidable: {} }) };
    const box = document.createElement('div');
    box.className = 'minigame-container';
    box.style.cssText = 'position:fixed;inset:0;';
    document.body.appendChild(box);
    const scene = new IntelBoardMinigame(box, { mode: 'deduction', runtime: rt, allowSubmit: true });
    scene._sceneType = 'intel-board';
    scene.close = () => { window.calls.push('close'); };
    window.MinigameFramework.currentMinigame = scene;
    scene.init(); scene.start();
    await scene.deductionReady;
}

for (const [w, h] of [[1920, 1080], [390, 844]]) {
    test(`go-below call at ${w}x${h}: a line until the seal, then the rite`, { skip }, async () => {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.route('http://h.test/**', (r) => {
            const u = new URL(r.request().url()).pathname;
            if (u === '/') return r.fulfill({ contentType: 'text/html', body: html });
            const f = join(root, 'public', u);
            if (!existsSync(f)) return r.fulfill({ status: 404, body: '' });
            return r.fulfill({ contentType: TYPES[extname(f)] || 'application/octet-stream', body: readFileSync(f) });
        });
        try {
            await page.goto('http://h.test/');
            await page.evaluate(mount, { sc, g: {} });
            assert.equal(await page.locator('[data-control="make-call"]').count(), 0, 'no button before a trigger');
            const line = page.locator('[data-control="call-waiting"]');
            assert.equal(await line.count(), 1);
            assert.equal((await line.textContent()).trim(), WAIT);
            assert.ok(await line.isVisible(), 'the line is on screen');
            assert.doesNotMatch(WAIT, /\d/, 'no count in the line');

            await page.goto('http://h.test/');
            await page.evaluate(mount, { sc, g: { pq_seal: true } });
            assert.equal(await page.locator('[data-control="call-waiting"]').count(), 0);
            const btn = page.locator('[data-control="make-call"]');
            await btn.scrollIntoViewIfNeeded();
            await btn.click();
            assert.deepEqual(await page.evaluate(() => window.calls), ['close', 'openRite:seal']);

            // A full threat in a topic-clue case has no way back, so the button asks first; Not yet opens nothing
            const topic = structuredClone(sc);
            topic.social.deduction.topicClues = topic.social.deduction.topicClues || {};
            const plain = structuredClone(sc);
            delete plain.social.deduction.topicClues;
            const press = async (scenario, g, yes) => {
                await page.goto('http://h.test/');
                await page.evaluate(mount, { sc: scenario, g });
                await page.evaluate((answer) => { window.gameConfirm = (text) => { window.calls.push(`ask:${text}`); return Promise.resolve(answer); }; }, yes);
                await page.locator('[data-control="make-call"]').click();
                await page.waitForTimeout(50);
                return page.evaluate(() => window.calls);
            };
            const full = { doom_threshold_rite: true };
            const ASK = "ask:Make the final call now? You can't accuse anyone after this.";
            assert.deepEqual(await press(topic, full, false), ['close', ASK]);
            assert.deepEqual(await press(topic, full, true), ['close', ASK, 'openRite:tide']);
            assert.deepEqual(await press(topic, { pq_all_revealed: true }, false), ['close', 'openRite:all_revealed'], 'nobody left to accuse');
            assert.deepEqual(await press(plain, full, false), ['close', 'openRite:tide'], 'other cases as before');

            await page.goto('http://h.test/');
            await page.evaluate(mount, { sc, g: { pq_seal: true, pq_finale: true } });
            assert.equal(await page.locator('[data-control="make-call"], [data-control="call-waiting"]').count(), 0, 'nothing after the stamp');
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    });
}

test.after(async () => { if (browser) await browser.close(); });
