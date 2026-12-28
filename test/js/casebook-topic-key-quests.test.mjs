// The casebook book's Key and Quests pages in a topicClues case, in a real browser engine: the real book modules and
// stylesheets on a static page (no server), test_topic_clues dealt as the server deals it (seed 7, the real
// lib/break_escape/topic_clues.rb), at 1920x1080 and 390x844. The Key draws every line of the case's own key, one picture
// per clue in each rule at a whole-number size, each picture a button a screen reader can reach by its name, showing its
// card on hover, focus and tap; each number in the Counts page's words; "Any three of these"; the "no" chip drawn; no quests rule text. The
// Quests page shows no line about a trust bar (none is on it), and Cole's relic errand shows no ticks when open, held and handed.
// Skipped when Playwright or its Chromium is not installed.
// Run with: node test/js/casebook-topic-key-quests.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { dealtTopicScenario } from './helpers/mapping-sim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { scenario: sc, deal, error } = dealtTopicScenario('test_topic_clues', 7);
const links = [...readFileSync(join(root, 'app/views/break_escape/games/show.html.erb'), 'utf8')
    .matchAll(/be_asset_path\('(\/break_escape\/css\/(?:fonts|minigames-framework|intel-board-minigame|hud)\.css)'\)/g)].map((m) => m[1]);
const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#000}</style>${[...new Set(links)].map((l) => `<link rel="stylesheet" href="${l}">`).join('')}<body></body>`;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.woff': 'font/woff' };

let browser = null;
let why = error ? `no dealt scenario: ${error}` : null;
if (!why) {
    try {
        const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
        browser = await chromium.launch({ args: ['--mute-audio'] });
    } catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }
}
const skip = why || false;

const relic = sc && sc.social.deduction.topicClues.relics[deal.tiles.cole.interests[1]];
const relicName = relic ? relic.name : null;
const REQ = sc && { n: 1, about: 'cole', topic: 'interests', clue: deal.tiles.cole.interests[1], text: 'x', how: 'request', from: 'cole', channel: 'person', item: relicName };
// the server's globals and heard list for Cole's relic errand: asked, relic in the bag, handed over
const STATES = {
    open: { g: { pq_ash_taken: true }, heard: [REQ] },
    held: { g: { pq_ash_taken: true, pq_cole_taken: true, pq_cole_ready: true }, heard: [REQ] },
    handed: { g: { pq_ash_taken: true, pq_cole_taken: true, pq_cole_handed: true }, heard: [REQ] }
};

/** In the page: mount the deduction board on the dealt case with a few clues found (as livefix6/shots.mjs). */
async function mount({ sc, state }) {
    const g = { ...state.g };
    for (const id of ['tc_ash_location_0', 'tc_ash_interests_0', 'tc_cole_interests_0']) g[`se_intel_${id}`] = true;
    window.gameState = { globalVariables: g, deductionCase: { heard: state.heard } };
    window.gameScenario = sc;
    window.stateSync = { sync: () => {} };
    window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
    const { IntelBoardMinigame } = await import('/break_escape/js/minigames/intel-board/intel-board-minigame.js');
    const caseView = { heard: state.heard };
    const rt = { setMark: () => ({ ok: true }), markSeen() {}, markDeducedSeen: () => false, markTipSeen: () => false, lastVerdict: () => null, finishDebrief: async () => {}, async submitFinal() { return { ok: true }; },
        questSteps: () => ({ ash: [true, false], cole: [] }), getState: () => ({ case: caseView, truth: null, held: [], decidable: {} }) };
    const box = document.createElement('div');
    box.className = 'minigame-container';
    box.style.cssText = 'position:fixed;inset:0;';
    document.body.appendChild(box);
    const scene = new IntelBoardMinigame(box, { mode: 'deduction', runtime: rt, allowSubmit: true });
    scene._sceneType = 'intel-board';
    window.MinigameFramework.currentMinigame = scene;
    scene.init(); scene.start();
    await scene.deductionReady;
}

/** In the page: what the Key shows. */
function keyFacts() {
    const key = document.querySelector('.ded-book-key');
    const lines = [...key.querySelectorAll('.ded-book-keyline')].map((l) => ({
        profile: l.dataset.profile,
        pictures: [...l.querySelectorAll('.ded-book-keybtn img.ded-glyph-img')].map((i) => i.getAttribute('src').split('/').pop().replace(/\.png$/, '')),
        names: [...l.querySelectorAll('.ded-book-keybtn')].map((b) => b.getAttribute('aria-label') || ''),
        anyCap: (l.querySelector('.ded-book-anycap') || {}).textContent || null,
        anyRole: (l.querySelector('.ded-term-atleast') || { getAttribute: () => null }).getAttribute('role'),
        anyItemCaps: [...l.querySelectorAll('.ded-book-anyitem .ded-cap')].map((c) => c.textContent)
    }));
    const scale = [...key.querySelectorAll('img.ded-glyph-img')].map((i) => i.getBoundingClientRect().width / i.naturalWidth);
    const chip = key.querySelector('.ded-nochip');
    return {
        lines, scale,
        copies: [...key.querySelectorAll('.ded-copies')].map((c) => [c.textContent, c.getAttribute('aria-label')]),
        questText: key.querySelectorAll('.ded-qkey-line').length,
        inImg: key.querySelectorAll('[role="img"] .ded-book-keybtn').length,
        chipEdge: chip ? getComputedStyle(chip).borderImageSource : null
    };
}

for (const [w, h] of [[1920, 1080], [390, 844]]) {
    const narrow = w < 1000;
    const open = async (state) => {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: narrow, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        const errs = [];
        page.on('pageerror', (e) => errs.push(e.message));
        await page.route('http://h.test/**', (r) => {
            const u = new URL(r.request().url()).pathname;
            if (u === '/') return r.fulfill({ contentType: 'text/html', body: html });
            const f = join(root, 'public', u);
            if (!existsSync(f)) return r.fulfill({ status: 404, body: '' });
            r.fulfill({ contentType: TYPES[extname(f)] || 'application/octet-stream', body: readFileSync(f) });
        });
        await page.goto('http://h.test/');
        await page.evaluate(mount, { sc: JSON.parse(JSON.stringify(sc)), state: STATES[state] });
        return { ctx, page, errs };
    };

    test(`Key of a topicClues case at ${w}x${h}`, { skip }, async () => {
        const { ctx, page, errs } = await open('open');
        if (narrow) await page.click('[data-control="key-sheet"]');
        await page.evaluate(() => Promise.all([...document.querySelectorAll('.ded-book-key img')].map((i) => (i.complete ? null : new Promise((r) => { i.onload = r; i.onerror = r; })))));
        const f = await page.evaluate(keyFacts);
        const profiles = sc.social.deduction.profiles;
        const iconOf = (c) => sc.social.deduction.clues[c].icon.split('/')[0];
        const labelOf = (c) => sc.social.deduction.clues[c].label;
        const leaves = (r) => (r.has ? [r.has] : r.not ? leaves(r.not) : r.all ? r.all.flatMap(leaves) : r.any ? r.any.flatMap(leaves) : r.atLeast ? r.atLeast.of : []);
        assert.deepEqual(f.lines.map((l) => l.profile), profiles.map((p) => p.id), 'every line of the case key, in order');
        for (const p of profiles) {
            const l = f.lines.find((x) => x.profile === p.id);
            assert.deepEqual(l.pictures, leaves(p.rule).map(iconOf), `${p.id}: one picture per clue in its rule`);
            assert.ok(l.names.every((n) => n.trim()), `${p.id}: every picture has a name`);
            if (p.rule.atLeast) {
                assert.equal(l.anyCap, 'Any three of these', `${p.id}: the caption in words from n`);
                assert.equal(l.anyRole, 'group', `${p.id}: a group, so its clue buttons stay in the accessibility tree`);
                assert.deepEqual(l.anyItemCaps, p.rule.atLeast.of.map(labelOf), `${p.id}: each clue named under its picture`);
            }
        }
        assert.equal(f.inImg, 0, 'no key button inside a role="img"');
        assert.ok(f.scale.length && f.scale.every((s) => Number.isInteger(s) && s >= 1), `pictures at whole-number sizes: ${f.scale}`);
        assert.ok(f.copies.length && f.copies.every((t) => /^\d+$/.test(t[0]) ? /^(One person has|[A-Z][a-z]+ people have) one of these$/.test(t[1]) : t[0] === '-'), `numbers with their words: ${f.copies}`);
        assert.ok(f.chipEdge && f.chipEdge !== 'none', 'the "no" chip keeps its drawn edge');
        assert.equal(f.questText, 0, 'no quests rule text in the Key of a topicClues case');

        // a screen reader reaches each clue by name (role="img" would hide them all)
        const key = page.locator('.ded-book-key');
        for (const c of profiles.find((p) => p.rule.atLeast).rule.atLeast.of) {
            assert.equal(await key.getByRole('button', { name: labelOf(c), exact: true }).count() >= 1, true, `button "${labelOf(c)}" in the accessibility tree`);
        }
        // its card on keyboard focus, then on hover (pointer) or tap (touch)
        const tip = page.locator('.ded-cluetip');
        const other = key.getByRole('button', { name: labelOf('key_tattoo'), exact: true }).last();
        await other.focus();
        await page.waitForTimeout(50);
        assert.equal(await tip.isVisible(), true, 'focus shows the card');
        assert.equal((await tip.locator('.ded-cluetip-text').textContent()).trim(), labelOf('key_tattoo'));
        await page.locator('.ded-book-key .ded-key-title').click();
        const btn = key.getByRole('button', { name: labelOf('key_towns'), exact: true }).last();
        if (narrow) {
            await btn.tap();
            await page.waitForTimeout(50);
            assert.equal(await tip.isVisible(), true, 'tap shows the card');
            assert.equal((await tip.locator('.ded-cluetip-text').textContent()).trim(), labelOf('key_towns'));
            await page.keyboard.press('Escape');
        } else {
            await btn.hover();
            await page.waitForTimeout(50);
            assert.equal(await tip.isVisible(), true, 'hover shows the card');
            assert.equal((await tip.locator('.ded-cluetip-text').textContent()).trim(), labelOf('key_towns'));
            await page.mouse.move(1, 1);
        }
        assert.deepEqual(errs, []);
        await ctx.close();
    });

    test(`Quests page of a topicClues case at ${w}x${h}: no trust-bar line, Cole's relic errand plain`, { skip }, async () => {
        for (const state of ['open', 'held', 'handed']) {
            const { ctx, page, errs } = await open(state);
            await page.click('[data-control="book-quests"]');
            const tg = await page.$('[data-control="quests-toggle"][aria-expanded="false"]');
            if (tg && await tg.isVisible()) await tg.click();
            const q = await page.evaluate(() => {
                const sec = document.querySelector('.ded-book-right .ded-quests');
                const rules = sec.querySelector('[data-control="quest-rules"]');
                const cole = sec.querySelector('[data-quest="cole"]');
                const vis = (el) => !!el && el.getBoundingClientRect().height > 0;
                return {
                    rules: rules ? [...rules.querySelectorAll('li')].map((l) => l.textContent) : null,
                    rulesFirst: !!rules && rules.compareDocumentPosition(sec.querySelector('.ded-qrows')) === Node.DOCUMENT_POSITION_FOLLOWING,
                    rulesShown: vis(rules),
                    coleTicks: cole ? cole.querySelectorAll('.ded-qticks, .ded-qtick, .ded-qstep').length : null,
                    coleLines: cole ? [...cole.querySelectorAll('.ded-qbody .ded-line')].map((p) => p.textContent).filter(Boolean) : null,
                    coleState: cole ? cole.dataset.state : null
                };
            });
            assert.equal(q.rules, null, `${state}: no trust bar on this page, so no line about one (nor the "sign" rules)`);
            assert.equal(q.coleTicks, 0, `${state}: no empty ticks on a relic errand`);
            assert.ok(q.coleLines.length >= 1 && q.coleLines.some((t) => relicName && t.includes(relicName)), `${state}: plain line naming the relic: ${q.coleLines}`);
            assert.deepEqual(errs, []);
            await ctx.close();
        }
    });
}

test.after(async () => { if (browser) await browser.close(); });
