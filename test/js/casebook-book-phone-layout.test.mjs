// The casebook book on a phone, in a real browser engine: the real book modules and stylesheets on a static page (no
// server), test_casebook_book's case, every page (Everyone, a person, the key, the outcome; case open and case closed) at
// 667x375, 844x390 and 390x844. On each page: every button can be brought wholly on screen with nothing over it, nothing
// lies under the X at any scroll, no word breaks across lines, names show at least their first word whole, and text is at
// least 14px. Skipped when Playwright or its Chromium is not installed.
// Run with: node test/js/casebook-book-phone-layout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sc = JSON.parse(readFileSync(join(root, 'scenarios/test_casebook_book/scenario.json.erb'), 'utf8'));
const links = [...readFileSync(join(root, 'app/views/break_escape/games/show.html.erb'), 'utf8')
    .matchAll(/be_asset_path\('(\/break_escape\/css\/(?:fonts|minigames-framework|intel-board-minigame|hud)\.css)'\)/g)].map((m) => m[1]);
const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#000}</style>${[...new Set(links)].map((l) => `<link rel="stylesheet" href="${l}">`).join('')}<body></body>`;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const SIZES = [[667, 375], [844, 390], [390, 844]];
const MIN_TEXT_PX = 14;

let browser = null;
let why = null;
try {
    const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
    browser = await chromium.launch({ args: ['--mute-audio'] });
} catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }
const skip = why || false;

/** In the page: mount the deduction board on the book case, open or closed (as tmp/handover/be0-clue-build/casebook_fix10/shots.cjs). */
async function mount({ sc, closed }) {
    const g = {};
    for (const id of Object.keys(sc.social.intelFacts)) g[`se_intel_${id}`] = true;
    const caseView = closed ? { closed: true, disclosed: true, verdicts: { ok_marlow: { kind: 'final', value: 'clear' }, ok_sethi: { kind: 'final', value: 'clear' } }, outcomes: { ok_marlow: 'right_clear', ok_sethi: 'right_clear' } } : {};
    if (closed) {
        g.deduction_closed = true;
        for (const s of ['ok_marlow', 'ok_sethi']) { g[`deduction_verdict_${s}`] = 'clear'; g[`deduction_outcome_${s}`] = 'right_clear'; }
        g['ded_mark:ok_marlow'] = { mark: 'clear', profile: null, because: [] };
    }
    window.gameState = { globalVariables: g, deductionCase: { heard: [] } };
    window.gameScenario = sc;
    window.stateSync = { sync: () => {} };
    window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
    const { IntelBoardMinigame } = await import('/break_escape/js/minigames/intel-board/intel-board-minigame.js');
    const rt = { setMark: () => ({ ok: true }), markSeen() {}, markDeducedSeen: () => false, markTipSeen: () => false, lastVerdict: () => null, finishDebrief: async () => {}, async submitFinal() { return { ok: true }; },
        getState: () => ({ case: caseView, truth: null, held: [], decidable: {} }) };
    const box = document.createElement('div');
    box.className = 'minigame-container';
    box.style.cssText = 'position:fixed;inset:0;';
    document.body.appendChild(box);
    const scene = new IntelBoardMinigame(box, { mode: 'deduction', runtime: rt, allowSubmit: true });
    scene._sceneType = 'intel-board';
    window.MinigameFramework.currentMinigame = scene;
    scene.init(); scene.start();
    await scene.deductionReady;
    window.scene = scene;
}

/** In the page: the faults a player would see on the page on show. */
function faults(minText) {
    const vw = innerWidth, vh = innerHeight, bad = [];
    const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    const rootEl = document.querySelector('.ded-root');
    const xBtn = rootEl.querySelector('.ded-head .se-overlay-close');
    const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden], .ded-sr'); };
    const scrollers = [...rootEl.querySelectorAll('*')].filter((el) => el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY));
    const textCheck = (where) => {
        const x = xBtn && shown(xBtn) ? xBtn.getBoundingClientRect() : null;
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
        for (let n; (n = walker.nextNode());) {
            const p = n.parentElement;
            if (!n.textContent.trim() || p.closest('.ded-sr, .se-overlay-close, [hidden]') || getComputedStyle(p).clip !== 'auto' || getComputedStyle(p).visibility === 'hidden') continue;
            const all = document.createRange(); all.selectNodeContents(n);
            const vis = [...all.getClientRects()].filter((r) => r.width > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw);
            if (!vis.length) continue;
            if (parseFloat(getComputedStyle(p).fontSize) < minText) bad.push(`small text ${getComputedStyle(p).fontSize} "${n.textContent.trim().slice(0, 20)}"`);
            for (const m of n.textContent.matchAll(/[^\s-]+/g)) {
                const range = document.createRange(); range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
                const rs = [...range.getClientRects()].filter((r) => r.width > 0);
                if (new Set(rs.map((r) => Math.round(r.top))).size > 1) bad.push(`broken word ${m[0]}`);
                // only what the scroller shows counts (a line scrolled out of its box is not under the X)
                const sc = p.closest('*') && scrollers.find((s) => s.contains(p));
                const clip = sc ? sc.getBoundingClientRect() : { top: 0, bottom: vh };
                if (x && rs.some((r) => r.bottom > clip.top + 1 && r.top < clip.bottom - 1 && hit(r, x))) bad.push(`X over text ${m[0]}${where}`);
            }
        }
    };
    textCheck('');
    for (const s of scrollers) { s.scrollTop = s.scrollHeight; }
    if (scrollers.length) textCheck(' (scrolled down)');
    for (const s of scrollers) { s.scrollTop = 0; }
    // every button: brought into view, wholly on screen, and the top thing at its middle (not under the X, a tab or the cue)
    for (const el of rootEl.querySelectorAll('button')) {
        if (!shown(el)) continue;
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
        const r = el.getBoundingClientRect();
        const name = el.dataset.control || el.dataset.tip || el.className.split(' ')[0];
        // a script can scroll a box a player cannot (overflow hidden or clip): a button only reached that way is lost
        for (let a = el.parentElement; a; a = a.parentElement) {
            if ((a.scrollTop || a.scrollLeft) && !/auto|scroll/.test(getComputedStyle(a).overflowY + getComputedStyle(a).overflowX)) bad.push(`unreachable ${name} (in ${a.className.split(' ')[0] || a.tagName})`);
            a.scrollTop = 0; a.scrollLeft = 0;
        }
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
        if (r.left < -0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.bottom > vh + 0.5) bad.push(`off screen ${name} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
        const t = document.elementFromPoint(Math.min(vw - 1, Math.max(0, (r.left + r.right) / 2)), Math.min(vh - 1, Math.max(0, (r.top + r.bottom) / 2)));
        if (t && !el.contains(t)) bad.push(`covered ${name} by ${t.className || t.tagName}`);
        if (el !== xBtn && xBtn && hit(r, xBtn.getBoundingClientRect())) bad.push(`X over ${name}`);
    }
    for (const s of scrollers) { s.scrollTop = 0; }
    for (const el of rootEl.querySelectorAll('.ded-book-row .ded-name')) {
        const first = el.textContent.split(' ')[0];
        const range = document.createRange(); range.setStart(el.firstChild, 0); range.setEnd(el.firstChild, first.length);
        const rs = [...range.getClientRects()], b = el.getBoundingClientRect(), row = el.closest('.ded-book-who').getBoundingClientRect();
        if (!(rs.length === 1 && rs[0].right <= Math.min(b.right, row.right) + 0.5 && rs[0].left >= row.left - 0.5)) bad.push(`name cut ${first}`);
    }
    // the "more" cue, shown whether or not this case overflows: above the footer's background (6px over its top), off its words and buttons
    const cue = rootEl.querySelector('.ded-more-cue'), foot = rootEl.querySelector('.ded-book-foot');
    // (a sideways phone's footer is inside the scrolling page: the cue goes when the scroll reaches it)
    if (cue && foot && shown(foot) && !foot.classList.contains('is-inpage')) {
        const was = cue.hidden;
        cue.hidden = false;
        window.scene._deduction._liftMoreCue();
        const c = cue.getBoundingClientRect();
        if (!(c.height > 0) || c.top < 0) bad.push('more cue not on screen');
        if (c.bottom > foot.getBoundingClientRect().top - 6 + 0.5) bad.push('more cue on the footer');
        const range = document.createRange(); range.selectNodeContents(foot);
        if ([...range.getClientRects(), ...[...foot.querySelectorAll('button')].map((b) => b.getBoundingClientRect())].some((r) => r.width > 0 && hit(r, c))) bad.push('more cue over footer words or a button');
        cue.hidden = was;
    }
    return [...new Set(bad)];
}

/** Open a page at one size and run every page of the book through faults(). */
async function walk(w, h, { data = sc, only = null } = {}) {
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
    const found = {};
    const look = async (name) => {
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(150);
        found[name] = await page.evaluate(faults, MIN_TEXT_PX);
        if (process.env.SHOT_DIR && name === 'person') await page.screenshot({ path: join(process.env.SHOT_DIR, `person_${w}x${h}.png`) });
    };
    try {
        if (only) {
            await page.goto('http://h.test/');
            await page.evaluate(mount, { sc: data, closed: false });
            await page.evaluate(() => document.fonts.ready);
            await page.waitForTimeout(300);
            const extra = await page.evaluate(only);
            if (process.env.SHOT_DIR) await page.screenshot({ path: join(process.env.SHOT_DIR, `book_${w}x${h}.png`) });
            return { errors, extra };
        }
        for (const closed of [false, true]) {
            const tag = closed ? 'closed ' : '';
            await page.goto('http://h.test/');
            await page.evaluate(mount, { sc, closed });
            if (closed) await page.evaluate(() => window.scene.showView('board'));
            await look(`${tag}everyone`);
            await page.click('[data-control="key-sheet"]'); await look(`${tag}key`);
            await page.click('[data-control="book-all"]');
            await page.click('[data-control="person-ok_marlow"]'); await look(`${tag}person`);
            if (closed) { await page.click('[data-control="book-all"]'); await page.click('[data-control="view-debrief"]'); await look('outcome'); }
        }
    } finally { await ctx.close(); }
    return { found, errors };
}

for (const [w, h] of SIZES) {
    test(`book at ${w}x${h}: every page fits a phone`, { skip }, async () => {
        const { found, errors } = await walk(w, h);
        assert.deepEqual(errors, [], 'no page errors');
        assert.deepEqual(Object.keys(found), ['everyone', 'key', 'person', 'closed everyone', 'closed key', 'closed person', 'outcome']);
        assert.deepEqual(Object.fromEntries(Object.entries(found).filter(([, bad]) => bad.length)), {}, `faults at ${w}x${h}`);
    });
}

for (const [w, h, rows] of [[667, 375, 4], [844, 390, 4]]) {
    test(`book at ${w}x${h}: suspect rows show, Make the call is pinned clear of the chevron and the tabs are whole`, { skip }, async () => {
        const { errors, extra } = await walk(w, h, { only: () => {
            const ledger = document.querySelector('.ded-book-ledger');
            for (let i = ledger.children.length; i < 8; i += 1) ledger.appendChild(ledger.firstElementChild.cloneNode(true));
            const page = document.querySelector('.ded-book-page').getBoundingClientRect();
            const rows = [...document.querySelectorAll('.ded-book-row')].map((e) => e.getBoundingClientRect());
            const cover = document.querySelector('.ded-book-cover').getBoundingClientRect();
            const tabs = [...document.querySelectorAll('.ded-book-tab')].map((e) => e.getBoundingClientRect());
            const call = document.querySelector('.ded-book-callbar > .ded-make-call').getBoundingClientRect();
            const cue = document.querySelector('.ded-more-cue');
            cue.hidden = false;
            const c = cue.getBoundingClientRect();
            const clear = (r) => c.left >= r.right || c.right <= r.left || c.top >= r.bottom || c.bottom <= r.top;
            return { call: call.height >= 40 && call.top >= page.bottom && call.bottom <= innerHeight, cue: c.bottom <= innerHeight && clear(call) && clear(page), full: rows.filter((r) => r.top >= page.top && r.bottom <= page.bottom).length, 
                tabs: tabs.every((r) => r.height >= 44 && r.top >= cover.top && r.bottom <= cover.bottom && r.right <= innerWidth) };
        } });
        assert.deepEqual(errors, [], 'no page errors');
        assert.ok(extra.full >= rows, `rows in full: ${extra.full}`);
        assert.equal(extra.call, true, 'Make the call on screen, 40px or more, under the page');
        assert.equal(extra.cue, true, 'chevron clear of the button and the page');
        assert.equal(extra.tabs, true, 'tabs whole and 44px or more');
    });
}

test('at 1280x800 the column heading "This morning" takes two lines at most and overlaps no row', { skip }, async () => {
    const long = structuredClone(sc);
    long.social.deduction.slots[0].short = 'This morning';
    const { errors, extra } = await walk(1280, 800, { data: long, only: () => {
        const words = [...document.querySelectorAll('.ded-book-head .ded-slot-short')].find((e) => e.textContent === 'This morning');
        const range = document.createRange(); range.selectNodeContents(words);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        const rows = [...document.querySelectorAll('.ded-book-row')].map((r) => r.getBoundingClientRect());
        return { lines: new Set(rects.map((r) => Math.round(r.top))).size, rows: rows.length,
            over: rects.some((a) => rows.some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5)) };
    } });
    assert.deepEqual(errors, [], 'no page errors');
    assert.ok(extra.lines >= 1 && extra.lines <= 2, `lines: ${extra.lines}`);
    assert.ok(extra.rows > 0, 'rows drawn');
    assert.equal(extra.over, false, 'heading over a row');
});

test.after(async () => { if (browser) await browser.close(); });
