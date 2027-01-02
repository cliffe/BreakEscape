// Real browser layout of the drop box's view on phones: "Look round" shows whole over the mail bar when a signed-in
// machine is opened, the map shows more than one machine with its long name on one line, and the "?" help keeps its
// X in view and says while there is more below. The real CSS and the real scene; the mail module and the laptop's
// bar are stood in for. No server.
// Run with: node test/js/network-view-phone-layout.test.mjs  (SHOTS=<folder> saves screenshots)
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
const fixture = JSON.parse(readFileSync(join(here, 'fixtures/network-view/techniques.json'), 'utf8'));
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

/** The held machine "web" chosen, with unread mail. `attacks`: false leaves the mail button alone in the bar. */
/** `framed`: inside the laptop (its bar over the window). `bare`: a machine with no services. `sweep`: Find machines offered. */
async function open(w, h, { attacks, fresh = false, framed = false, bare = false, sweep = false, choose = true }) {
    const body = JSON.parse(JSON.stringify(fixture));
    body.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1' } };
    delete body.techniqueHints;
    const entry = body.footholds[0];
    entry.localLook = true;
    entry.name = 'Drop box: Great Hall';
    if (sweep) entry.networks = [{ ...entry.network, hosts: [], swept: false, ops: true }, ...entry.networks.filter((x) => x.id !== entry.network.id)];
    for (const row of [...entry.hosts, ...entry.networks.flatMap((x) => x.hosts)]) {
        for (const f of row.findings) delete f.fits;
        if (row.id === 'web') {
            row.kind = 'pc';
            row.host = 'Front-desk PC';
            row.name = 'SCANNED-INBOX-FS01';
            if (!fresh) row.session = { displayName: 'Agnes Whitcombe', via: 'password', openHere: true };
            // Not looked over yet: a panel with little above its bar
            if (fresh) { delete row.session; row.scanned = false; row.services = []; row.findings = []; }
            // Signed in as an ordinary user, with a mistake found on the machine itself that an attack held fits
            if (attacks === 'stepup') {
                row.localFindings = [{ ...row.findings[0], id: 'web.local.step', alias: 'f2', class: 'weak_setting', service: undefined, summary: 'Summary for f2.', needs: [] }];
                body.techniques.a1.worksOn = { class: 'weak_setting' };
            }
            if (!attacks) { row.findings = []; for (const s of row.services || []) s.findings = []; }
        }
    }
    if (bare) for (const row of [...entry.hosts, ...entry.networks.flatMap((x) => x.hosts)]) if (row.id === 'web') { row.services = []; row.findings = []; }
    const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('http://net.test/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: html });
        const file = join(root, 'public', path);
        if (!existsSync(file) || !statSync(file).isFile()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: types[extname(file)] || 'application/octet-stream', body: readFileSync(file) });
    });
    await page.goto('http://net.test/');
    await page.evaluate(async (body) => {
        const at = (p) => import(`/break_escape/js/${p}`);
        const { NetworkViewMinigame } = await at('minigames/network-view/network-view-minigame.js');
        const { NetworkLinks } = await at('systems/network-links.js');
        const entry = body.footholds[0];
        const { hosts, networks, techniques, ...foothold } = entry;
        window.eventDispatcher = { emit() {}, on() {}, off() {} };
        window.gameAlert = () => {};
        window.gameState = { globalVariables: {} };
        window.inventory = { items: [] };
        window.pcSessions = { noteTechniqueSession() {}, remoteViewFoothold: () => null };
        window.keyring = { refresh: () => Promise.resolve() };
        window.ApiClient = { network: async () => JSON.parse(JSON.stringify(body)) };
        window.networkLinks = new NetworkLinks();
        window.networkLinks.load([foothold], foothold.sourceId ? [foothold.sourceId] : []);
        const container = document.body.appendChild(document.createElement('div'));
        container.className = 'minigame-container';
        const view = new NetworkViewMinigame(container, { title: 'Drop box: Great Hall', footholdId: foothold.id, refetchMs: 1e9,
            refetchIdleMs: 1e9, assistant: { tokens: 12000, name: 'Mythos', people: true }, hailGapMs: 0 });
        window.MinigameFramework = { currentMinigame: view, mainGameScene: {}, endMinigame() {} };
        view.init();
        view.start();
        window.view = view;
        await document.fonts.ready;
    }, body);
    await page.waitForSelector('[data-panel-host="web"]', { state: 'attached' });
    await page.waitForTimeout(100);
    if (framed) await page.evaluate(() => {
        const c = document.querySelector('.minigame-container');
        document.body.classList.add('laptop-app-open'); c.classList.add('laptop-app-framed', 'laptop-app-inner');
        const bar = document.createElement('div'); bar.className = 'laptop-frame-bar';
        bar.innerHTML = '<button type="button" class="laptop-frame-back">&lt; Networks</button><span class="laptop-frame-name">Networks</span>';
        const x = c.querySelector('#minigame-close'); if (x) bar.appendChild(x); c.insertBefore(bar, c.firstChild);
    });
    await page.evaluate(() => { window.view.mailbox = { mailWaiting: () => 2, mythosBusy: () => false }; window.view.redraw(); });
    await page.waitForTimeout(100);
    if (choose) await page.click('[data-choose="web"]');
    await page.waitForTimeout(400);
    page.errors = errors;
    return page;
}




const PHONES = [[844, 390], [390, 844]];
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };

for (const [w, h] of PHONES) {
    for (const framed of [false, true]) {
        for (const [what, opts] of [['mail alone', { attacks: false, bare: true }], ['mail alone, services', { attacks: false }], ['mail and an attack', { attacks: 'stepup' }]]) {
            // Upright, the attack bar has all its words and the services are long: "Look round" is still straight under Open
            test(`${w}x${h}${framed ? ', in the laptop' : ''}, ${what}: "Look round" is whole and clear of the bar as the panel opens`, async () => {
                const page = await open(w, h, { framed, ...opts });
                await shot(page, `look-${w}x${h}-${framed ? 'laptop' : 'alone'}-${what.replace(/\W+/g, '-')}`);
                const m = await page.evaluate(() => {
                    const b = document.querySelector('[data-action="look-round"]');
                    const r = b.getBoundingClientRect();
                    const seen = [[r.left + 3, r.top + 3], [r.right - 3, r.top + 3], [r.left + 3, r.bottom - 3], [r.right - 3, r.bottom - 3], [r.left + r.width / 2, r.top + r.height / 2]]
                        .every(([x, y]) => b.contains(document.elementFromPoint(x, y)));
                    return { seen, look: [r.top, r.bottom, r.height], bar: document.querySelector('[data-panel-host="web"] .nv-runbar').getBoundingClientRect().top,
                        next: document.querySelector('.nv-next')?.textContent, scrolled: document.querySelector('.nv-target').scrollTop };
                });
                if (opts.bare) assert.match(m.next, /press Look round/, JSON.stringify(m)); // the longest wait: two lines of Next
                assert.ok(m.seen && m.look[1] <= m.bar && m.look[2] >= 43.5, JSON.stringify(m));
                assert.deepEqual(page.errors, []);
                await page.close();
            });
        }
        test(`${w}x${h}${framed ? ', in the laptop' : ''}: the map shows two machines at once, a long name on one line`, async () => {
            const page = await open(w, h, { framed, attacks: false, sweep: true });
            if (w < 600) await page.click('.nv-back');
            await page.waitForTimeout(300);
            await shot(page, `map-${w}x${h}-${framed ? 'laptop' : 'alone'}`);
            const m = await page.evaluate(() => {
                const map = document.querySelector('.nv-map').getBoundingClientRect();
                const nodes = [...document.querySelectorAll('.nv-map .nv-node-btn')].map((n) => { const r = n.getBoundingClientRect(); return { whole: r.top >= map.top && r.bottom <= map.bottom, height: r.height }; });
                const names = [...document.querySelectorAll('.nv-map .nv-node-name, .nv-map .nv-node-sub')].map((n) => {
                    const range = document.createRange();
                    range.selectNodeContents(n);
                    return { text: n.textContent, lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size };
                });
                return { nodes, names, sweep: !!document.querySelector('.nv-map .network-sweep') };
            });
            assert.ok(m.sweep, 'Find machines offered');
            assert.ok(m.nodes.filter((n) => n.whole).length >= 2 && m.nodes.every((n) => n.height >= 43.5), JSON.stringify(m));
            const long = m.names.find((n) => n.text === 'SCANNED-INBOX-FS01');
            assert.equal(long?.lines, 1, JSON.stringify(m.names));
            assert.deepEqual(page.errors, []);
            await page.close();
        });
    }
    test(`${w}x${h}: a machine that is off says why and whose session is kept, one line under the other beside its picture`, async () => {
        const page = await open(w, h, { attacks: false });
        if (w < 600) await page.click('.nv-back');
        const m = await page.evaluate(() => {
            const li = document.createElement('li');
            li.className = 'nv-node nv-node-down';
            li.innerHTML = '<span class="nv-node-btn"><span class="nv-pic nv-pic-pc" aria-hidden="true"></span><span class="nv-node-text">'
                + '<span class="nv-node-name">Front-desk PC</span><span class="nv-node-sub">SCANNED-INBOX-FS01</span>'
                + '<span class="network-row-off">Switched off at the wall.</span><span class="network-row-kept">Session kept: Agnes Whitcombe</span></span></span>';
            document.querySelector('.nv-map .nv-nodes').appendChild(li);
            const r = (q) => { const b = li.querySelector(q).getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; };
            return { pic: r('.nv-pic'), sub: r('.nv-node-sub'), off: r('.network-row-off'), kept: r('.network-row-kept') };
        });
        assert.ok(m.off.top >= m.sub.bottom - 1 && m.kept.top >= m.off.bottom - 1, JSON.stringify(m));
        assert.ok(m.kept.left >= m.pic.right && m.kept.right - m.kept.left > 100, JSON.stringify(m));
        await page.close();
    });
    test(`${w}x${h}: a long name on a kept session runs onto another line, inside the map`, async () => {
        const page = await open(w, h, { attacks: false });
        if (w < 600) await page.click('.nv-back');
        const m = await page.evaluate(() => {
            const li = document.createElement('li');
            li.className = 'nv-node nv-node-down';
            li.innerHTML = '<span class="nv-node-btn"><span class="nv-pic nv-pic-pc" aria-hidden="true"></span><span class="nv-node-text">'
                + '<span class="nv-node-name">Front-desk PC</span><span class="network-row-kept">Session kept: Bartholomew Featherstonehaugh-Cholmondeley (Administrator)</span></span></span>';
            document.querySelector('.nv-map .nv-nodes').appendChild(li);
            const kept = li.querySelector('.network-row-kept');
            const range = document.createRange();
            range.selectNodeContents(kept);
            const rects = [...range.getClientRects()];
            const btn = li.querySelector('.nv-node-btn').getBoundingClientRect();
            return { right: Math.max(...rects.map((r) => r.right)), bottom: Math.max(...rects.map((r) => r.bottom)), btn: [btn.right, btn.bottom], map: document.querySelector('.nv-map').getBoundingClientRect().right };
        });
        assert.ok(m.right <= m.btn[0] + 0.5 && m.right <= m.map && m.bottom <= m.btn[1] + 0.5, JSON.stringify(m));
        await page.close();
    });
    test(`${w}x${h}: "Look round" stays under Open, above the services, once it has found something`, async () => {
        const page = await open(w, h, { attacks: false });
        const m = await page.evaluate(() => {
            const local = document.querySelector('.nv-target .network-local');
            const top = () => local.querySelector('[data-action="look-round"]').getBoundingClientRect().top;
            const before = top();
            local.appendChild(document.createElement('div')).textContent = 'This machine: looked over.';
            return { before, after: top(), local: local.getBoundingClientRect().bottom, services: document.querySelector('.nv-target .network-service-tiles').getBoundingClientRect().top };
        });
        assert.ok(Math.abs(m.after - m.before) < 1 && m.local <= m.services + 1, JSON.stringify(m));
        await page.close();
    });
}

// Where "Look round" and the services come in the page, and where they are drawn: Tab and a screen reader follow the page
const lookOrder = (page) => page.evaluate(() => {
    const look = document.querySelector('.nv-target [data-action="look-round"]');
    const open = document.querySelector('.nv-target [data-action="open"]');
    const tiles = document.querySelector('.nv-target .network-service-tiles');
    const before = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    return { openFirst: before(open, look), pageFirst: before(look, tiles), drawnFirst: look.getBoundingClientRect().bottom <= tiles.getBoundingClientRect().top + 1 };
});
for (const [w, h, first] of [[844, 390, true], [390, 844, true], [1366, 768, false]]) {
    test(`${w}x${h}: the page has "Look round" ${first ? 'before' : 'after'} the services, as it is drawn`, async () => {
        const page = await open(w, h, { attacks: false });
        assert.deepEqual(await lookOrder(page), { openFirst: true, pageFirst: first, drawnFirst: first });
        await page.close();
    });
}
test('the page order follows a change of size, both ways, and keeps the focus', async () => {
    const page = await open(1366, 768, { attacks: false });
    await page.focus('.nv-target [data-action="look-round"]');
    for (const [w, h, first] of [[844, 390, true], [1366, 768, false], [390, 844, true]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(150);
        assert.deepEqual(await lookOrder(page), { openFirst: true, pageFirst: first, drawnFirst: first }, `${w}x${h}`);
        assert.equal(await page.evaluate(() => document.activeElement?.dataset?.action), 'look-round', `${w}x${h}`);
    }
    assert.deepEqual(page.errors, []);
    await page.close();
});
// Sideways the panel shows beside the map before any machine is pressed
for (const use of [true, false]) {
    test(`turned upright, a panel ${use ? 'the player has used stays on screen' : 'not used yet gives way to the map'}`, async () => {
        const page = await open(844, 390, { attacks: false, choose: false });
        const host = await page.evaluate(() => document.querySelector('.nv-panel-chosen').dataset.panelHost);
        // A press that draws nothing again: the edge of the panel, on no button
        if (use) await page.click('.nv-panel-chosen', { position: { x: 3, y: 3 } });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(400);
        const shown = () => page.evaluate(() => {
            const r = document.querySelector('.nv-target').getBoundingClientRect();
            return { panel: r.left < innerWidth / 2 && r.right > 0, host: document.querySelector('.nv-panel-chosen').dataset.panelHost };
        });
        assert.deepEqual(await shown(), { panel: use, host });
        if (use) {
            await page.click('.nv-back');
            await page.waitForTimeout(400);
            assert.deepEqual(await shown(), { panel: false, host }, 'Back to map still goes back');
        }
        assert.deepEqual(page.errors, []);
        await page.close();
    });
}
test('844x390: Tab goes from Open to "Look round", then to the services', async () => {
    const page = await open(844, 390, { attacks: 'stepup' });
    await page.focus('.nv-target [data-action="open"]');
    const seen = [];
    for (let i = 0; i < 2; i++) {
        await page.keyboard.press('Tab');
        seen.push(await page.evaluate(() => { const a = document.activeElement; return a?.closest('.network-service-tiles') ? 'service' : a?.dataset?.action || a?.className || ''; }));
    }
    assert.deepEqual(seen, ['look-round', 'service'], JSON.stringify(seen));
    await page.close();
});

// The help is taller than its box on a sideways phone: an arrow says so until the end, and the X stays put.
test('844x390: the "?" help shows an arrow while there is more below, and its X stays in view', async () => {
    const page = await open(844, 390, { attacks: 'stepup' });
    await page.click('[data-panel-host="web"] [data-assistant-help]');
    await page.waitForTimeout(150);
    const box = page.locator('[data-panel-host="web"] [data-assistant-about-box]');
    // Long enough to scroll whatever the help says today
    await box.evaluate((b) => { b.querySelector('[data-assistant-about]').textContent += ' More of the help, on and on.'.repeat(12); });
    const read = () => box.evaluate((b) => {
        const shut = b.querySelector('[data-assistant-help-close]');
        const r = shut.getBoundingClientRect();
        const o = b.getBoundingClientRect();
        return { over: b.scrollHeight - b.clientHeight, top: b.scrollTop, x: [r.top - o.top, o.bottom - r.bottom], hit: shut.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
    });
    // The arrow is a background: its colour is looked for in the pixels at the box's bottom right
    const arrow = async () => {
        const r = await box.boundingBox();
        const png = await page.screenshot({ clip: { x: r.x + r.width - 44, y: r.y + r.height - 20, width: 36, height: 16 } });
        return page.evaluate(async (data) => {
            const img = new Image();
            img.src = `data:image/png;base64,${data}`;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width; c.height = img.height;
            const g = c.getContext('2d');
            g.drawImage(img, 0, 0);
            const px = g.getImageData(0, 0, c.width, c.height).data;
            let n = 0;
            for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] - 0x9e) < 8 && Math.abs(px[i + 1] - 0xe6) < 8 && px[i + 2] > 0xf6) n++;
            return n;
        }, png.toString('base64'));
    };
    const start = await read();
    await shot(page, 'help-844x390-start');
    assert.ok(start.over > 20, JSON.stringify(start));
    assert.ok(start.hit, JSON.stringify(start));
    assert.ok(await arrow() > 60, 'an arrow while there is more');
    await box.evaluate((b) => { b.scrollTop = b.scrollHeight; });
    await page.waitForTimeout(100);
    const end = await read();
    await shot(page, 'help-844x390-end');
    assert.ok(end.top > 20 && end.hit && end.x[0] >= 0 && end.x[1] >= 0, `the X stays in view ${JSON.stringify(end)}`);
    assert.equal(await arrow(), 0, 'no arrow at the end');
    assert.deepEqual(page.errors, []);
    await page.close();
});
