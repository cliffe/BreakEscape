// Live-play fixes to the casebook book of a topicClues case (LIVEFIX8 B and 2 to 7), in a real browser engine: the real
// book modules and stylesheets on a static page (no server), test_topic_clues dealt as the server deals it (seed 7), at
// 1280x720 and 667x375. The Counts tab gives numbers for key clues only; copies are explained under the key; a told clue
// a find backs up is one line on the certain card; a handed-in errand shows only its outcome; the trust-bar line shows
// only where a bar is; a relic request reads as one; "+ no medal" stays together.
// Skipped when Playwright or its Chromium is not installed.
// Run with: node test/js/casebook-livefix8.test.mjs
// With SHOTS=<dir>, also saves pictures of the Person, Counts and Quests pages there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { dealtTopicScenario } from './helpers/mapping-sim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { scenario: sc, deal, error } = dealtTopicScenario('test_topic_clues', 7);
const links = [...readFileSync(join(root, 'app/views/break_escape/games/show.html.erb'), 'utf8')
    .matchAll(/be_asset_path\('(\/break_escape\/css\/(?:fonts|minigames-framework|intel-board-minigame|hud)\.css)'\)/g)].map((m) => m[1]);
const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#000}</style>${[...new Set(links)].map((l) => `<link rel="stylesheet" href="${l}">`).join('')}<body></body>`;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const SHOTS = process.env.SHOTS || null;

let browser = null;
let why = error ? `no dealt scenario: ${error}` : null;
if (!why) {
    try {
        const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
        browser = await chromium.launch({ args: ['--mute-audio'] });
    } catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }
}
const skip = why || false;
const ded = sc && sc.social.deduction;
const clueOf = (s, t, i) => deal.tiles[s][t][i];

/** In the page: mount the deduction board on the dealt case (as casebook-topic-key-quests.test.mjs). */
async function mount({ sc, state }) {
    window.gameState = { globalVariables: { ...state.g }, deductionCase: { heard: state.heard, ...(state.caseExtra || {}) } };
    window.gameScenario = sc;
    window.stateSync = { sync: () => {} };
    window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
    const { IntelBoardMinigame } = await import('/break_escape/js/minigames/intel-board/intel-board-minigame.js');
    const caseView = { heard: state.heard, ...(state.caseExtra || {}) };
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

const held = (ids) => Object.fromEntries(ids.map((id) => [`se_intel_${id}`, true]));
const BASE = { g: held(['tc_ash_location_0', 'tc_ash_interests_0', 'tc_cole_interests_0']), heard: [] };

async function open(w, h, state = BASE) {
    const narrow = w < 1000;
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
    await page.evaluate(mount, { sc: JSON.parse(JSON.stringify(sc)), state });
    // the book's stylesheet may still be on its way on a slow machine
    await page.waitForFunction(() => { const c = document.querySelector('.ded-book-cover'); return !c || getComputedStyle(c).borderImageSource !== 'none'; });
    return { ctx, page, errs };
}

async function shot(page, name) {
    if (!SHOTS) return;
    mkdirSync(SHOTS, { recursive: true });
    await page.evaluate(() => Promise.all([...document.querySelectorAll('img')].map((i) => (i.complete ? null : new Promise((r) => { i.onload = r; i.onerror = r; })))));
    await page.waitForTimeout(150);
    await page.screenshot({ path: join(SHOTS, name) });
}

const SIZES = [[1280, 720], [1366, 768], [667, 375]];

for (const [w, h] of SIZES) {
    // a phone has no Counts tab (the fold shows All, Key and Quests)
    if (w >= 1000) test(`B: Counts gives numbers for key clues only, key clues first, at ${w}x${h}`, { skip }, async () => {
        const { ctx, page, errs } = await open(w, h);
        await page.click('[data-control="book-counts"]');
        const f = await page.evaluate(() => {
            const sec = document.querySelector('.ded-book-counts');
            return {
                intro: (sec.querySelector('.ded-book-countsintro') || {}).textContent || null,
                lists: [...sec.querySelectorAll('.ded-book-countlist')].map((ul) => [...ul.querySelectorAll('.ded-book-countrow')].map((li) => ({
                    name: li.querySelector('.ded-book-countname').textContent,
                    copies: (li.querySelector('.ded-copies') || {}).textContent || null,
                    words: li.querySelector('.ded-copies')?.getAttribute('aria-label') || null,
                    // the number stays in its box and off the name (the sentence was drawn over it at 1366x768)
                    clear: (() => {
                        const c = li.querySelector('.ded-copies'); if (!c) return true;
                        const [r, n, b] = [c, li.querySelector('.ded-book-countname'), li].map((e) => e.getBoundingClientRect());
                        return r.right <= b.right && r.left >= n.right;
                    })()
                }))),
                text: document.querySelector('.ded-root').textContent
            };
        });
        await shot(page, `counts_${w}x${h}.png`);
        assert.equal(f.intro, 'How many of the five have each clue on the key.');
        const keyed = new Set(Object.values(ded.clues).filter((c) => Number.isInteger(c.count)).map((c) => c.label));
        for (const rows of f.lists) {
            const firstPlain = rows.findIndex((r) => !keyed.has(r.name));
            if (firstPlain >= 0) assert.ok(rows.slice(firstPlain).every((r) => !keyed.has(r.name)), `key clues first: ${rows.map((r) => r.name)}`);
            for (const r of rows) {
                if (keyed.has(r.name)) {
                    assert.match(r.copies || '', /^\d+$/, `${r.name}: its number, as on the key and the Person page`);
                    assert.match(r.words || '', /^(One person has|[A-Z][a-z]+ people have) one of these$/, `${r.name}: said in words to a screen reader and on hover`);
                    assert.ok(r.clear, `${r.name}: the number is clear of the name and inside its box`);
                }
                else assert.equal(r.copies, null, `${r.name}: no number for an ordinary clue`);
            }
        }
        assert.ok(f.lists.flat().length > keyed.size, 'ordinary clues still listed');
        assert.ok(!f.text.includes('none in play'), 'no "none in play" anywhere');
        assert.deepEqual(errs, []);
        await ctx.close();
    });

    test(`B: the Person page gives no number for an ordinary clue, at ${w}x${h}`, { skip }, async () => {
        const { ctx, page, errs } = await open(w, h);
        await page.click('[data-control="person-ash"]');
        const f = await page.evaluate(() => [...document.querySelectorAll('.ded-book-person .ded-book-cluebtn')].map((b) => ({
            name: b.querySelector('.ded-book-cluename').textContent, copies: (b.querySelector('.ded-copies') || {}).textContent || null })));
        const keyed = new Set(Object.values(ded.clues).filter((c) => Number.isInteger(c.count)).map((c) => c.label));
        assert.ok(f.length, 'a clue on the person page');
        for (const r of f) if (!keyed.has(r.name)) assert.equal(r.copies, null, `${r.name}: no number`);
        assert.deepEqual(errs, []);
        await ctx.close();
    });

    test(`2: copies explained under the key's title, the same number on the Person page, at ${w}x${h}`, { skip }, async () => {
        const { ctx, page, errs } = await open(w, h);
        const people = ([n, words]) => /^\d+$/.test(n) && /^(One person has|[A-Z][a-z]+ people have) one of these$/.test(words || '');
        await page.click('[data-control="key-sheet"]');
        const k = await page.evaluate(() => {
            const t = document.querySelector('.ded-book-key .ded-key-title');
            const next = t && t.nextElementSibling;
            return { next: next ? next.textContent : null, copies: [...document.querySelectorAll('.ded-book-key .ded-copies')].map((c) => [c.textContent, c.getAttribute('aria-label')]) };
        });
        assert.equal(k.next, 'The number by a clue: how many of the five have it.');
        assert.ok(k.copies.length && k.copies.every(people), `key numbers: ${k.copies}`);
        if (w < 1000) await page.click('[data-control="book-all"]');
        await page.click('[data-control="person-cole"]');
        const p = await page.evaluate(() => [...document.querySelectorAll('.ded-book-person .ded-copies')].map((c) => [c.textContent, c.getAttribute('aria-label')]));
        assert.ok(p.length && p.every(people), `person page numbers in the Counts page's words: ${p}`);
        assert.deepEqual(errs, []);
        await ctx.close();
    });

    test(`3: what someone told you that a find backs up is one line on the certain card; a struck one stays a card, at ${w}x${h}`, { skip }, async () => {
        const mine = deal.tiles.cole.interests;
        const other = Object.keys(ded.clues).find((c) => ded.clues[c].slot === 'interests' && !mine.includes(c));
        const heard = [
            { n: 1, about: 'cole', topic: 'interests', clue: mine[1], text: 'x', how: 'heard', from: 'cole', channel: 'person' },
            { n: 2, about: 'cole', topic: 'interests', clue: other, text: 'y', how: 'heard', from: 'eve', channel: 'person' },
            ...['ash', 'bram'].map((from, i) => ({ n: 3 + i, about: 'cole', topic: 'interests', clue: mine[1], text: 'x', how: 'heard', from, channel: 'person' }))
        ];
        const { ctx, page, errs } = await open(w, h, { g: held(['tc_cole_interests_0', 'tc_cole_interests_1']), heard });
        await page.click('[data-control="person-cole"]');
        const cards = await page.evaluate(() => [...document.querySelectorAll('.ded-book-person .ded-book-clue')].filter((li) => !li.classList.contains('is-empty')).map((li) => ({
            name: li.querySelector('.ded-book-cluename').textContent, pencil: li.classList.contains('is-pencil'),
            lines: [...li.querySelectorAll('.ded-book-cluehow')].map((p) => p.textContent) })));
        await shot(page, `person_${w}x${h}.png`);
        const backed = ded.clues[mine[1]].label;
        const same = cards.filter((c) => c.name === backed);
        assert.equal(same.length, 1, `one card for ${backed}: ${JSON.stringify(cards)}`);
        assert.equal(same[0].pencil, false, 'the certain card');
        assert.ok(same[0].lines.includes('Cole, Ash and Bram told you the same.'), `the told line on it: ${same[0].lines}`);
        const struck = cards.filter((c) => c.name === ded.clues[other].label);
        assert.equal(struck.length, 1, 'a contradicted one keeps its own card');
        assert.equal(struck[0].pencil, true);
        assert.ok(struck[0].lines.some((l) => /wrong/i.test(l)), `it says so: ${struck[0].lines}`);
        assert.deepEqual(errs, []);
        await ctx.close();
    });

    test(`4: a handed-in errand shows only its outcome, and says whether the person is in the Order, at ${w}x${h}`, { skip }, async () => {
        const relicName = ded.topicClues.relics[clueOf('cole', 'interests', 1)].name;
        const REQ = { n: 1, about: 'cole', topic: 'interests', clue: clueOf('cole', 'interests', 1), text: 'x', how: 'request', from: 'cole', channel: 'person', item: relicName };
        const read = async (g) => {
            const { ctx, page, errs } = await open(w, h, { g: { ...BASE.g, pq_ash_taken: true, pq_cole_taken: true, ...g }, heard: [REQ] });
            await page.click('[data-control="book-quests"]');
            const tg = await page.$('[data-control="quests-toggle"][aria-expanded="false"]');
            if (tg && await tg.isVisible()) await tg.click();
            const lines = await page.evaluate(() => [...document.querySelectorAll('[data-quest="cole"] .ded-qbody .ded-line')].map((p) => p.textContent).filter(Boolean));
            return { ctx, page, errs, lines };
        };
        const open1 = await read({});
        assert.ok(open1.lines.includes(`Wants ${relicName}.`), `open: the want line: ${open1.lines}`);
        assert.equal(open1.lines.filter((l) => l.includes(relicName)).length, 1, `open: the item is named once: ${open1.lines}`);
        assert.ok(!open1.lines.some((l) => /Order/.test(l)), `open: nothing about the Order: ${open1.lines}`);
        await open1.ctx.close();
        const inOrder = await read({ pq_cole_handed: true, pq_cole_revealed: true });
        assert.ok(!inOrder.lines.some((l) => l.startsWith('Wants')), `handed: no want line: ${inOrder.lines}`);
        assert.ok(inOrder.lines.includes(`You gave ${relicName} to Cole.`), `handed: what you did: ${inOrder.lines}`);
        assert.ok(inOrder.lines.includes('Cole is one of the Order.'), `handed, in the Order: ${inOrder.lines}`);
        await inOrder.ctx.close();
        const notIn = await read({ pq_cole_handed: true });
        assert.ok(notIn.lines.includes('Cole is not one of the Order, and trusts you now.'), `handed, not in the Order: ${notIn.lines}`);
        await shot(notIn.page, `quests_${w}x${h}.png`);
        assert.deepEqual([...open1.errs, ...inOrder.errs, ...notIn.errs], []);
        await notIn.ctx.close();
    });

    test(`6: a relic request reads as one, not as something heard, at ${w}x${h}`, { skip }, async () => {
        const item = ded.topicClues.relics[clueOf('cole', 'interests', 1)].name;
        const REQ = { n: 1, about: 'cole', topic: 'interests', clue: clueOf('cole', 'interests', 1), text: 'x', how: 'request', from: 'cole', channel: 'person', item };
        const { ctx, page, errs } = await open(w, h, { g: BASE.g, heard: [REQ] });
        await page.click('[data-control="person-cole"]');
        const f = await page.evaluate(() => ({ how: [...document.querySelectorAll('.ded-book-person .is-pencil .ded-book-cluehow')].map((p) => p.textContent),
            text: document.querySelector('.ded-root').textContent }));
        assert.ok(f.how.includes(`Hearsay. Asked you for ${item}.`), `the request line: ${f.how}`);
        assert.ok(!f.text.includes('Heard from Cole'), 'not "Heard from Cole"');
        assert.deepEqual(errs, []);
        await ctx.close();
        // once a find backs it, the certain card says the same, not that they "told you" it
        const found = await open(w, h, { g: held(['tc_cole_interests_1']), heard: [REQ] });
        await found.page.click('[data-control="person-cole"]');
        const card = await found.page.evaluate(() => [...document.querySelectorAll('.ded-book-person .is-ink .ded-book-cluehow')].map((p) => p.textContent));
        assert.ok(card.includes(`Asked you for ${item}.`), `on the certain card: ${card}`);
        assert.ok(!card.some((t) => /told you the same/.test(t)), `not told: ${card}`);
        assert.deepEqual(found.errs, []);
        await found.ctx.close();
    });
}

// the key wraps differently at each width, so the small and large screens are all tried
for (const [w, h] of [...SIZES, [844, 390], [390, 844], [1920, 1080]]) {
    test(`7: every "+" on the key stays on the row of the term after it, at ${w}x${h}`, { skip }, async () => {
        const { ctx, page, errs } = await open(w, h);
        await page.click('[data-control="key-sheet"]');
        const f = await page.evaluate(() => [...document.querySelectorAll('.ded-book-key .ded-alt .ded-join')].map((j) => {
            let n = j.nextElementSibling;
            const a = j.getBoundingClientRect(), b = n.getBoundingClientRect();
            const mid = (a.top + a.bottom) / 2;
            return { line: j.closest('.ded-keyline').dataset.profile, same: mid > b.top && mid < b.bottom && a.right <= b.left + 1 };
        }));
        await shot(page, `key_${w}x${h}.png`);
        assert.ok(f.length, 'some "+" on the key');
        assert.deepEqual(f.filter((x) => !x.same), []);
        assert.deepEqual(errs, []);
        await ctx.close();
    });
}

// the footer's words stay readable: neither the scroll chevron nor a page-edge tab lies over them
for (const [w, h] of [[667, 375], [844, 390], [390, 844], [1280, 720], [1920, 1080]]) {
    test(`footer words are clear of the chevron and the tabs at ${w}x${h}`, { skip }, async () => {
        const { ctx, page, errs } = await open(w, h);
        const covered = () => page.evaluate(() => {
            const words = [...document.querySelectorAll('.ded-book-foot .ded-footer-line')].flatMap((p) => {
                const r = document.createRange(); r.selectNodeContents(p); return [...r.getClientRects()]; });
            const over = [...document.querySelectorAll('.ded-more-cue:not([hidden]), .ded-book-tab')].filter((e) => {
                const a = e.getBoundingClientRect();
                return a.height > 0 && words.some((b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1);
            }).map((e) => e.textContent || e.className);
            return { words: words.length, over };
        });
        for (const control of ['person-cole', w < 1000 ? 'key-sheet' : 'book-counts', 'book-quests']) {
            await page.click(`[data-control="${control}"]`);
            await page.waitForTimeout(150);
            const f = await covered();
            assert.ok(f.words, 'a footer line');
            assert.deepEqual(f.over, [], `after ${control}`);
        }
        assert.deepEqual(errs, []);
        await ctx.close();
    });
}

// the footer is part of the book: on a wide screen its words sit on the cover's leather, joined to the cover
// a sideways phone gives the list the height: the words end the page's scroll
test('at 667x375 the footer words end the scrolling page', { skip }, async () => {
    const { ctx, page, errs } = await open(667, 375);
    assert.equal(await page.evaluate(() => !!document.querySelector('.ded-book-page > .ded-book-foot.is-inpage:last-child')), true);
    await shot(page, 'footer_667x375.png');
    assert.deepEqual(errs, []);
    await ctx.close();
});

for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    test(`footer words are inside the book at ${w}x${h}`, { skip }, async () => {
        const { ctx, page, errs } = await open(w, h);
        const f = await page.evaluate(() => {
            const foot = document.querySelector('.ded-book-foot'), cover = document.querySelector('.ded-book-cover').getBoundingClientRect();
            const r = foot.getBoundingClientRect();
            return { leather: getComputedStyle(foot).borderImageSource, gap: r.top - cover.bottom, bottom: r.bottom, left: r.left - cover.left, right: cover.right - r.right };
        });
        await shot(page, `footer_${w}x${h}.png`);
        assert.match(f.leather, /casebook_leather9/);
        assert.ok(f.gap <= 0, `joined to the cover: ${f.gap}`);
        assert.ok(f.bottom <= h && f.left >= -1 && f.right >= -1, JSON.stringify(f));
        assert.deepEqual(errs, []);
        await ctx.close();
    });
}

test.after(async () => { if (browser) await browser.close(); });

// Phones: every clue tile shows whole on the Everyone page, "Helped" sits on the name's line, and Quests opens unfolded.
const HANDED = { g: { ...BASE.g, pq_cole_taken: true, pq_cole_handed: true }, heard: [] };

for (const w of [360, 390, 430]) {
    test(`phones: all five tiles of a row show whole and nothing overlaps, at ${w}x844`, { skip }, async () => {
        const { ctx, page, errs } = await open(w, 844, HANDED);
        const f = await page.evaluate(() => {
            const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
            const pg = document.querySelector('.ded-book-left');
            const tabs = document.querySelector('.ded-book-tabs');
            return {
                page: box(pg), tabsLeft: Math.min(...[...tabs.children].map((c) => c.getBoundingClientRect().left)),
                rows: [...pg.querySelectorAll('.ded-book-row')].map((row) => ({
                    id: row.dataset.suspect, box: box(row), name: box(row.querySelector('.ded-name')), who: box(row.querySelector('.ded-book-who')),
                    tiles: [...row.querySelectorAll('.ded-book-tiles [data-control^="tile-"]')].map(box),
                    art: [...row.querySelectorAll('.ded-book-tiles .ded-glyph-img')].map((i) => [i.getBoundingClientRect().width, i.getBoundingClientRect().height]),
                    stamps: [...row.querySelectorAll('.ded-markcell > *')].filter((e) => e.getBoundingClientRect().width > 1).map(box)
                }))
            };
        });
        await shot(page, `r_start_${w}x844.png`);
        const hit = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
        const inside = (a, o) => a.l >= o.l - 0.5 && a.r <= o.r + 0.5;
        assert.equal(f.rows.length, 5);
        assert.ok(f.rows.some((r) => r.stamps.length), 'the Helped stamp is on the page');
        for (const r of f.rows) {
            assert.equal(r.tiles.length, 5, `${r.id}: five tiles`);
            r.tiles.forEach((t, i) => {
                assert.ok(inside(t, f.page) && inside(t, r.box) && t.r <= f.tabsLeft + 0.5, `${r.id} tile ${i} whole: ${JSON.stringify([t, r.box, f.page, f.tabsLeft])}`);
                assert.ok(![...r.tiles.slice(i + 1), r.who, ...r.stamps].some((o) => hit(t, o)), `${r.id} tile ${i} clear`);
            });
            for (const s of r.stamps) {
                assert.ok(inside(s, r.box) && !hit(s, r.name), `${r.id}: stamp inside the row, off the name`);
                const mid = (s.t + s.b) / 2;
                assert.ok(mid > r.who.t && mid < r.who.b, `${r.id}: stamp on the name's line`);
            }
            for (const [aw, ah] of r.art) assert.deepEqual([aw, ah], [48, 48], `${r.id}: art at 1x`);
        }
        assert.deepEqual(errs, []);
        await ctx.close();
    });
}

for (const [w, h] of [[360, 844], [390, 844], [667, 375], [844, 390]]) {
    test(`phones: the Quests page opens with its cards showing under a plain heading, at ${w}x${h}`, { skip }, async () => {
        const { ctx, page, errs } = await open(w, h, HANDED);
        await page.click('[data-control="book-quests"]');
        const f = await page.evaluate(() => {
            const seen = (e) => !!e && e.getBoundingClientRect().height > 0;
            const t = document.querySelector('.ded-quests-title');
            return { toggle: seen(document.querySelector('[data-control="quests-toggle"]')), title: seen(t) ? t.textContent : null,
                cards: [...document.querySelectorAll('.ded-qrow')].filter(seen).length };
        });
        await shot(page, `r_quests_${w}x${h}.png`);
        assert.equal(f.toggle, false, 'no bar to tap');
        assert.equal(f.title, 'Quests');
        assert.ok(f.cards > 0, 'quest cards showing');
        assert.deepEqual(errs, []);
        await ctx.close();
    });
}

// the Key tab: every tab stays on the page, its words on one line at 16 px or more, and a clue leads to its lines and back
for (const [w, h] of [[1280, 720], [1366, 768], [844, 390], [390, 844], [667, 375]]) {
    test(`Key tab: the tabs fit, and a clue opens the key at its marked lines and goes back, at ${w}x${h}`, { skip }, async () => {
        const { ctx, page, errs } = await open(w, h);
        const wide = !(await page.$('.ded-narrow'));
        const tabs = await page.evaluate(() => [...document.querySelectorAll('.ded-book-tab')].map((t) => {
            const b = t.getBoundingClientRect();
            const words = document.createRange(); words.selectNodeContents(t.querySelector('.ded-book-tabword').firstChild);
            const lines = new Set([...words.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(getComputedStyle(t).writingMode.startsWith('vertical') ? r.left : r.top)));
            return { name: t.dataset.control, on: b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth, w: b.width, h: b.height, top: b.top, bottom: b.bottom, left: b.left, right: b.right,
                font: parseFloat(getComputedStyle(t).fontSize), lines: lines.size, cut: t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1 };
        }));
        assert.deepEqual(tabs.map((t) => t.name), wide ? ['book-person', 'key-sheet', 'book-counts', 'book-quests'] : ['book-all', 'key-sheet', 'book-quests']);
        for (const t of tabs) assert.ok(t.on && t.lines === 1 && !t.cut && t.font >= 16, `tab ${JSON.stringify(t)}`);
        for (let i = 1; i < tabs.length; i += 1) assert.ok(tabs[i].top >= tabs[i - 1].bottom - 1 || tabs[i].left >= tabs[i - 1].right - 1, `tabs ${i - 1} and ${i} do not overlap`);
        await page.click('[data-control="person-cole"]');
        await shot(page, `person_${w}x${h}.png`);
        const n = await page.locator('.ded-book-person .ded-book-tokey').count();
        assert.ok(n > 0, 'found clues are buttons');
        for (let i = 0; i < n; i += 1) {
            const link = page.locator('.ded-book-person .ded-book-tokey').nth(i);
            const control = await link.getAttribute('data-control');
            await link.click();
            const f = await page.evaluate(() => {
                const vis = (e) => { const b = e.getBoundingClientRect(); const x = b.left + Math.min(b.width / 2, 40), y = b.top + Math.min(b.height / 2, 12); return e.contains(document.elementFromPoint(x, y)); };
                const back = document.querySelector('[data-control="key-back"]');
                const first = document.querySelector('.ded-book-keyline.is-marked');
                const b = back.getBoundingClientRect();
                return { backSeen: vis(back), backH: b.height, font: parseFloat(getComputedStyle(back).fontSize), marked: document.querySelectorAll('.ded-book-keyline.is-marked').length, firstSeen: !first || vis(first), says: document.querySelector('.ded-book-keymark').textContent };
            });
            await shot(page, `keymark${i}_${w}x${h}.png`);
            assert.ok(f.backSeen && f.backH >= 44 && f.font >= 16, `the way back is in reach: ${JSON.stringify(f)}`);
            assert.ok(f.firstSeen, `the first marked line is in view: ${JSON.stringify(f)}`);
            await page.click('[data-control="key-back"]');
            assert.equal(await page.evaluate(() => document.activeElement.dataset.control), control);
        }
        assert.deepEqual(errs, []);
        await ctx.close();
    });
}
