// "What do you bring?" on the start screens: the role cards' layout, with made-up roles and the real
// stylesheets. Run: tools/heavy-slot.sh --pool browser node test/js/role-pick-geometry.test.mjs
// Set SHOTS=<folder> to save a screenshot of each size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public');
const types = { '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' };

// The markup of games/role.html.erb and _start_role_card.html.erb
const art = (cls, px) => `<img class="${cls}" src="/break_escape/assets/objects/phone.png" alt="" width="${px}" height="${px}">`;
const group = (id, words, word) => `<span class="ss-group" data-group="${id}">${art('ss-group-pic', 64)}<span class="ss-group-name">${words}<span class="ss-group-word">${word}<span class="ss-plus">++</span></span></span></span>`;
const card = ([name, summary, kit], i) => `<div class="role-card ss-role-card${i ? '' : ' selected'}">
  <label class="ss-role-main">
    <input type="radio" name="roleId" value="r${i}" class="role-card-radio"${i ? '' : ' checked'}>
    <span class="role-card-head">${art('ss-role-icon', 64)}<span class="role-card-name">${name}</span><span class="role-card-tag" aria-hidden="true"></span></span>
    <span class="role-card-summary">${summary}</span>
    <span class="role-card-kit">${kit.map(k => `<span class="role-kit-item">${art('', 24)}${k}</span>`).join('')}</span>
    <span class="ss-groups">${group('hacking', '', 'Hacking')}${group('social', 'Social ', 'Engineering')}</span>
  </label>
  <details class="ss-techs"><summary class="ss-techs-summary">All starting techniques (12)</summary>
    <ul class="ss-tech-list">${Array.from({ length: 12 }, (_, n) => `<li class="ss-tech-row"><button type="button" class="ss-tech"><span class="ss-tech-name">Made-up technique ${n}</span></button></li>`).join('')}</ul>
  </details>
</div>`;
const ROLES = [
    ['Network analyst', 'Reads the wires and finds the odd one.', ['Card cloner', 'Lockpicks', 'Scanner']],
    ['Insider', 'Talks the way past the front desk.', ['Staff badge']],
    ['Locksmith', 'Opens doors that were meant to stay shut.', ['Lockpicks']],
    ['Analyst', 'Follows the paper trail to the person.', ['Casebook']],
];
const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="/break_escape/css/fonts.css"><link rel="stylesheet" href="/break_escape/css/player_preferences.css"></head>
<body class="configuration-page role-pick-page ss-pick-page"><main class="role-pick"><h1 class="role-pick-title">What do you bring?</h1>
<form class="role-pick-form"><fieldset class="role-pick-cards" data-count="4">
<legend class="role-pick-legend">Choose one role. It adds its tools to your kit for this game.</legend>${ROLES.map(card).join('')}</fieldset>
<div class="role-pick-bar"><p class="role-pick-final">This kit stays until a new mystery.</p><p class="role-pick-message"></p>
<button type="submit" class="btn btn-primary role-pick-confirm">Start with this role</button></div></form></main></body></html>`;

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

async function open(w, h) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.route('http://role.test/**', (route) => {
        const path = join(root, new URL(route.request().url()).pathname);
        if (!existsSync(path) || statSync(path).isDirectory()) return route.fulfill({ contentType: 'text/html', body: html });
        route.fulfill({ contentType: types[extname(path)] || 'application/octet-stream', body: readFileSync(path) });
    });
    await page.goto('http://role.test/');
    await page.evaluate(() => document.fonts.ready);
    if (process.env.SHOTS) {
        mkdirSync(process.env.SHOTS, { recursive: true });
        await page.screenshot({ path: join(process.env.SHOTS, `role-${w}x${h}.png`) });
    }
    return page;
}

test('844x390: each card shows whole above the bar, and the end of the page clears it', async () => {
    const page = await open(844, 390);
    const r = await page.evaluate(() => {
        const bar = () => document.querySelector('.role-pick-bar').getBoundingClientRect().top;
        const bottom = (el) => el.getBoundingClientRect().bottom;
        const parts = [...document.querySelectorAll('.role-card-name, .role-card-summary, .role-card-kit, .ss-group')];
        const folds = [...document.querySelectorAll('.ss-techs-summary')].map(el => el.getBoundingClientRect());
        const sizes = [...document.querySelectorAll('.role-pick *')].filter(el => el.textContent.trim() && el.getClientRects().length)
            .map(el => parseFloat(getComputedStyle(el).fontSize));
        const out = {
            hidden: parts.filter(el => bottom(el) > bar()).map(el => el.textContent.trim()),
            // the folded list's row is above the bar or below it, never cut
            cut: folds.filter(f => f.top < bar() && f.bottom > bar()).length,
            shortest: Math.min(...folds.map(f => f.height)),
            smallest: Math.min(...sizes),
            icon: document.querySelector('.ss-role-icon').getBoundingClientRect().width,
        };
        window.scrollTo(0, document.documentElement.scrollHeight);
        out.end = [...document.querySelectorAll('.ss-role-card')].every(c => bottom(c) <= bar());
        return out;
    });
    const what = JSON.stringify(r);
    assert.deepEqual(r.hidden, [], what);
    assert.equal(r.cut, 0, what);
    assert.ok(r.shortest >= 44 && r.smallest >= 14 && r.end, what);
    assert.ok(r.icon <= 36, what);   // 32px art at its own size, plus the border
    await page.close();
});

test('667x375: no folded technique list is cut by the bar', async () => {
    const page = await open(667, 375);
    assert.equal(await page.evaluate(() => {
        const bar = document.querySelector('.role-pick-bar').getBoundingClientRect().top;
        return [...document.querySelectorAll('.ss-techs-summary')].map(el => el.getBoundingClientRect())
            .filter(f => f.top < bar && f.bottom > bar).length;
    }), 0);
    await page.close();
});

for (const [w, h] of [[667, 375], [390, 844], [1280, 720]]) {
    test(`${w}x${h}: no sideways scroll`, async () => {
        const page = await open(w, h);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
        await page.close();
    });
}
