// Real browser layout of the laptop's "What's new" cards: the repo's CSS, the real monitor frame
// (utils/pc-monitor.js) and the real strip (container/laptop-home.js). On a screen wider than a phone
// the cards are slim rows, one under the other, and the apps' icons stay on screen. No server.
// Run with: node test/js/laptop-news-cards-layout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.otf': 'font/otf' };
const css = ['fonts', 'main', 'utilities', 'notifications', 'panels', 'hud', 'minigames-framework', 'modals', 'container-minigame', 'pc-monitor', 'ui-themes']
    .map(n => `<link rel="stylesheet" href="/break_escape/css/${n}.css">`).join('');
const html = `<!doctype html><html data-ui-theme="general" style="--hud-zoom:1"><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0">${css}<style>body{margin:0;overflow:hidden}</style></head><body></body></html>`;

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

const LONG = 'Passwords left as the maker set them';
async function openLaptop(w, h, cardCount, third = LONG, joined = null) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.route('http://laptop.test/**', (route) => {
        let path = join(root, new URL(route.request().url()).pathname);
        if (!existsSync(path) || statSync(path).isDirectory()) return route.fulfill({ contentType: 'text/html', body: html });
        route.fulfill({ contentType: types[extname(path)] || 'application/octet-stream', body: readFileSync(path) });
    });
    await page.goto('http://laptop.test/');
    await page.evaluate(async ({ cardCount, third, joined }) => {
        window.breakEscapeConfig = { gameId: 1, assetsPath: '/break_escape/assets' };
        const { mountPcMonitor } = await import('/break_escape/js/utils/pc-monitor.js');
        const home = await import('/break_escape/js/minigames/container/laptop-home.js');
        const app = (id, name, kind, badge) => ({ id, name, laptopApp: { kind, badge } });
        const apps = [app('net', 'Networks', 'network-view'), app('catch', 'Catches', 'capture-log', 'captures'),
            app('pages', 'Page maker', 'page-builder'), app('people', 'People', 'osint-browser'),
            app('book', 'Notebook', 'notebook', 'techniques')];
        const held = [['urgency', 'Urgency', 'notes1'], ['factory', 'Factory accounts', 'notes2'], ['default', third, 'notes3']]
            .slice(0, joined ? cardCount - 1 : cardCount).map(([id, name]) => ({ type: 'technique_card', id, name: `Technique: ${name}` }));
        window.inventory = { items: held.map(scenarioData => ({ scenarioData })) };
        window.laptopApps = { isApp: (a) => !!a.laptopApp };
        window.laptopNotebook = { heldTechniques: () => held.map(card => ({ card })) };
        window.laptopBadges = {
            newsFor: (key) => (key === 'join' && joined ? { seq: 9, name: joined } : null), arrivedAt: () => 1, unread: () => held.map(c => c.id),
            count: (s) => (s === 'techniques' ? held.length : 0),
        };
        const container = document.body.appendChild(document.createElement('div'));
        container.className = 'minigame-container pixel-scroll';
        container.innerHTML = `<button class="minigame-close-button" id="minigame-close">&times;</button>
            <div class="minigame-game-container pixel-scroll"></div>`;
        const scene = { container, gameContainer: container.querySelector('.minigame-game-container'), containerItem: { scenarioData: { name: 'Attack laptop', laptopDesktop: true } } };
        scene.gameContainer.innerHTML = `<div class="container-minigame desktop-mode pc-desktop">
            <div class="desktop-background pixel-scroll"><div class="desktop-icons" id="desktop-icons"></div></div></div>`;
        const monitor = mountPcMonitor(scene, { name: 'Attack laptop', laptop: true });
        home.dressFrame(scene, monitor);
        const grid = scene.gameContainer.querySelector('.desktop-icons');
        for (const item of apps) {
            const icon = grid.appendChild(document.createElement('div'));
            icon.className = 'desktop-icon';
            icon.dataset.laptopApp = item.laptopApp.kind;
            const img = icon.appendChild(document.createElement('img'));
            img.className = 'desktop-icon-image';
            img.src = '/break_escape/assets/objects/phone.png';
            const label = icon.appendChild(document.createElement('div'));
            label.className = 'desktop-icon-label';
            label.textContent = item.name;
        }
        home.decorate(scene, apps);
        monitor.update();
        await document.fonts.ready;
        await Promise.all([...document.images].map(i => i.complete || new Promise(r => { i.onload = i.onerror = r; })));
    }, { cardCount, third, joined });
    await page.waitForTimeout(150);
    return page;
}

const measure = (page) => page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect();
    const strip = document.querySelector('.laptop-news');
    const zoom = box(strip).width / strip.offsetWidth;   // the monitor's UI scale (2 on big screens)
    const pad = parseFloat(getComputedStyle(strip).paddingLeft) * zoom;
    const view = box(document.querySelector('.desktop-background'));
    const cards = [...strip.querySelectorAll('.laptop-card')].filter(c => c.getClientRects().length);
    const bad = [];
    for (const card of cards) {
        const C = box(card);
        for (const el of card.querySelectorAll('*')) {
            if (!el.getClientRects().length) continue;
            const r = box(el);
            if (r.left < C.left - 0.5 || r.right > C.right + 0.5 || r.top < C.top - 0.5 || r.bottom > C.bottom + 0.5) bad.push(`over the edge: ${el.className} by ${Math.round(Math.max(C.left - r.left, r.right - C.right, C.top - r.top, r.bottom - C.bottom))}px`);
        }
        for (const el of card.querySelectorAll('.laptop-card-name, .laptop-card-line, .laptop-card-open')) {
            if (el.getClientRects().length && (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1)) bad.push(`cut: ${el.textContent}`);
            // a word on two lines has two boxes
            for (const node of [...el.childNodes].filter(n => n.nodeType === 3)) {
                for (const m of node.textContent.matchAll(/\S+/g)) {
                    const range = document.createRange();
                    range.setStart(node, m.index);
                    range.setEnd(node, m.index + m[0].length);
                    if (range.getClientRects().length > 1) bad.push(`broken word: ${m[0]}`);
                }
            }
        }
    }
    const icons = [...document.querySelectorAll('.desktop-icon:not([hidden])')];
    return {
        stripBottom: Math.round(box(strip).bottom),
        cardsBottom: Math.round(Math.max(...cards.map(c => box(c).bottom))),
        zoom,
        heights: cards.map(c => Math.round(box(c).height / zoom)),   // CSS px
        widths: cards.map(c => Math.round(box(c).width)),
        full: Math.round(box(strip).width - 2 * pad),
        head: Math.round(box(strip.querySelector('.laptop-news-head')).width),
        lefts: cards.map(c => Math.round(box(c).left)),
        tops: cards.map(c => Math.round(box(c).top)),
        iconsShown: icons.filter(i => box(i).bottom <= view.bottom + 0.5).length,
        icons: icons.length,
        bad,
    };
});

// main's strip (picture beside the words, cards side by side) ended its cards at y280 at 1920x1080
const WIDE = [[1920, 1080], [1366, 768], [1280, 800]];
for (const [w, h] of WIDE) {
    for (const n of [1, 2, 3]) {
        test(`${w}x${h}, ${n} card(s): slim full-width rows, whole words`, async () => {
            const page = await openLaptop(w, h, n);
            const m = await measure(page);
            if (process.env.SHOW) console.log(w, h, n, JSON.stringify(m));
            assert.equal(m.heights.length, n);
            assert.deepEqual(m.bad, []);
            // (a long title in a narrow row takes a second line: 64px)
            assert.ok(m.heights.every(x => x <= (n === 3 ? 64 : 56)), `heights ${m.heights}`);
            assert.ok(m.widths.every(x => x >= m.full - m.head - 40), `widths ${m.widths} of ${m.full} beside a ${m.head} heading`);
            assert.equal(new Set(m.lefts).size, 1, 'one under the other');
            assert.equal(new Set(m.tops).size, n);
            assert.ok(m.cardsBottom <= (n === 3 ? 424 : 280), `cards end at ${m.cardsBottom}`);   // main's three ended at 424
            if (w === 1920 && n < 3) assert.equal(m.iconsShown, m.icons, 'every icon on screen');
            await page.close();
        });
    }
}

for (const [w, h] of [[844, 390], [390, 844]]) {
    for (const n of [2, 3]) {
        test(`${w}x${h}, ${n} cards: nothing cut, broken or over an edge; every icon shows`, async () => {
            const page = await openLaptop(w, h, n, 'Default logins');   // phones cap a long title at two lines with its kicker
            const m = await measure(page);
            if (process.env.SHOW) console.log(w, h, n, JSON.stringify(m));
            assert.deepEqual(m.bad, []);
            assert.equal(m.iconsShown, m.icons);
            await page.close();
        });
    }
}

// The apps as the player sees them: how much of each is above the foot of the desktop
const apps = (page) => page.evaluate(() => {
    const view = document.querySelector('.desktop-background');
    const V = view.getBoundingClientRect();
    const zoom = V.width / view.offsetWidth;
    const scrolls = view.scrollHeight > view.clientHeight + 1;
    // the "More below" bar (22px) takes the foot of the desktop when it scrolls
    const foot = V.bottom - (scrolls ? 22 * zoom : 0);
    const icons = [...document.querySelectorAll('.desktop-icon:not([hidden])')];
    const pad = document.querySelector('.laptop-pad').getBoundingClientRect();
    const over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
    return {
        scrolls,
        icons: icons.map((icon) => {
            const I = icon.getBoundingClientRect();
            const img = icon.querySelector('img').getBoundingClientRect();
            const label = icon.querySelector('.desktop-icon-label');
            const L = label.getBoundingClientRect();
            return {
                name: label.textContent,
                full: I.bottom <= foot + 0.5 && I.right <= V.right + 0.5,
                nameShown: L.bottom <= foot + 0.5 && label.scrollWidth <= label.clientWidth,
                picture: Math.max(0, Math.min(img.bottom, foot) - img.top) / img.height,
                overPad: over(I, pad),
            };
        }),
        padSide: pad.right <= V.right + 0.5 && pad.left >= V.left,
        padShown: pad.bottom <= foot + 0.5,
    };
});

for (const [w, h] of [[1280, 800], [1280, 720], [1366, 768], [1440, 900]]) {
    for (const n of [1, 2, 3]) {
        test(`${w}x${h}, ${n} card(s): all four apps on the first screen beside the notebook`, async () => {
            const page = await openLaptop(w, h, n);
            const m = await apps(page);
            if (process.env.SHOW) console.log(w, h, n, JSON.stringify(m));
            assert.equal(m.icons.length, 4);
            assert.ok(m.padSide, 'notebook inside the screen');
            for (const i of m.icons) {
                assert.ok(!i.overPad, `${i.name} under the notebook`);
                if (n < 3) assert.ok(i.full, `${i.name} in full`);
                else assert.ok(i.nameShown && i.picture >= 0.75, `${i.name}: name and most of the picture ${JSON.stringify(i)}`);
            }
            if (n < 3) assert.ok(!m.scrolls && m.padShown, 'nothing below the fold');
            await page.close();
        });
    }
}

test('1920x1080, 3 cards: every caption is clear of the foot of the desktop', async () => {
    const page = await openLaptop(1920, 1080, 3);
    const m = await apps(page);
    assert.ok(m.icons.every(i => i.full) && !m.scrolls, JSON.stringify(m));
    await page.close();
});

test('844x390, 3 cards: a long network name is shown whole', async () => {
    const page = await openLaptop(844, 390, 3, 'Default logins', 'CryptoLodge Staff Guest');
    const name = await page.evaluate(() => {
        const el = document.querySelector('.laptop-card-join .laptop-card-name');
        const clip = el.closest('.laptop-card-text').getBoundingClientRect();
        return { text: el.textContent, out: Math.max(...[...el.getClientRects()].map(r => r.bottom - clip.bottom)) };
    });
    assert.equal(name.text, 'CryptoLodge Staff Guest');
    assert.ok(name.out <= 1, `cut by ${name.out}px`);
    assert.deepEqual((await measure(page)).bad, []);
    const m = await apps(page);
    assert.ok(m.icons.every(i => i.full) && !m.scrolls, JSON.stringify(m));
    await page.close();
});

// The Wi-Fi picture is 11x8: four times in the 44px box, twice in the 32px one on a short screen
for (const [w, h, size] of [[1280, 800, [44, 32]], [1920, 1080, [44, 32]], [390, 844, [44, 32]], [844, 390, [22, 16]]]) {
    test(`${w}x${h}: the Wi-Fi card's picture fills its box at a whole-number scale`, async () => {
        const page = await openLaptop(w, h, 2, 'Default logins', 'Guest');
        const drawn = await page.evaluate(() => {
            const img = document.querySelector('.laptop-card-join .laptop-card-art');
            const s = getComputedStyle(img);
            const inner = (a, b, c, d, e) => img[a] - parseFloat(s[b]) - parseFloat(s[c]);
            return { fit: s.objectFit, size: [inner('clientWidth', 'paddingLeft', 'paddingRight'), inner('clientHeight', 'paddingTop', 'paddingBottom')] };
        });
        assert.deepEqual(drawn, { fit: 'fill', size });
        await page.close();
    });
}
