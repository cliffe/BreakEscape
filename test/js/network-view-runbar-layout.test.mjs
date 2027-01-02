// Real browser layout of the map's Run bar on short screens: "Mythos: Read its mail" does not wrap to three
// lines, alone or beside the assistant's button, and the Open button above stays wholly in view. The real CSS
// and the real scene on a saved view; the mail module is stood in for. No server.
// Run with: node test/js/network-view-runbar-layout.test.mjs  (SHOTS=<folder> saves screenshots)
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
async function open(w, h, { attacks, fresh = false }) {
    const body = JSON.parse(JSON.stringify(fixture));
    body.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1' } };
    delete body.techniqueHints;
    const entry = body.footholds[0];
    for (const row of [...entry.hosts, ...entry.networks.flatMap((x) => x.hosts)]) {
        for (const f of row.findings) delete f.fits;
        if (row.id === 'web') {
            row.kind = 'pc';
            row.host = 'Web gateway';
            if (!fresh) row.session = { displayName: 'Agnes Whitcombe', via: 'technique', openHere: true };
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
        const view = new NetworkViewMinigame(container, { title: 'Drop box: office', footholdId: foothold.id, refetchMs: 1e9,
            refetchIdleMs: 1e9, assistant: { tokens: 12000, name: 'Mythos', people: true }, hailGapMs: 0 });
        window.MinigameFramework = { currentMinigame: view, mainGameScene: {}, endMinigame() {} };
        view.init();
        view.start();
        window.view = view;
        await document.fonts.ready;
    }, body);
    await page.waitForSelector('[data-panel-host="web"]', { state: 'attached' });
    await page.waitForTimeout(100);
    await page.evaluate(() => { window.view.mailbox = { mailWaiting: () => 2, mythosBusy: () => false }; window.view.redraw(); });
    await page.waitForTimeout(100);
    await page.click('[data-choose="web"]');
    await page.waitForTimeout(400);
    page.errors = errors;
    return page;
}

const measure = (page) => page.evaluate(() => {
    const panel = document.querySelector('[data-panel-host="web"]');
    const box = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
    const lines = (n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    };
    const bar = panel.querySelector('.nv-runbar');
    const buttons = [...bar.querySelectorAll('button')].filter((b) => b.offsetParent && b.getBoundingClientRect().width > 2);
    const openButton = panel.querySelector('.nv-panel-rows [data-action="open"]');
    if (!openButton) return { noOpen: panel.innerHTML.slice(0, 1500) };
    const o = box(openButton);
    const seen = [[o.left + 3, o.top + 3], [o.right - 3, o.bottom - 3], [o.left + o.width / 2, o.top + o.height / 2]]
        .every(([x, y]) => openButton.contains(document.elementFromPoint(x, y)));
    return { bar: box(bar), panel: box(panel), open: o, openSeen: seen,
        buttons: buttons.map((b) => ({ text: b.textContent, lines: lines(b), ...box(b) })) };
});

for (const [w, h] of [[844, 390], [667, 375], [360, 740]]) {
    for (const attacks of [false, true, 'full', 'ended']) {
        test(`${w}x${h}, ${attacks === 'ended' ? 'after a Mythos run' : attacks === 'full' ? 'with the Mythos button beside it' : attacks ? 'with attacks' : 'the mail button alone'}: no three-line button, Open wholly in view`, async () => {
            const page = await open(w, h, { attacks });
            // The rest of the assistant's bar, as hailParts draws it for a machine with something left to break
            if (attacks === 'full' || attacks === 'ended') {
                await page.evaluate((ended) => {
                    const mail = document.querySelector('[data-panel-host="web"] .nv-runbar [data-assistant-mail]');
                    mail.insertAdjacentHTML('beforebegin', (ended ? '<span class="nv-hail-status" data-hail-result>Nothing more got in. Tried 3 attacks.</span>' : '<span class="nv-hail-status">One vulnerability left here.</span>')
                        + '<span class="nv-hail-meter" data-assistant-meter="">You have 12,000 tokens.</span>'
                        + '<button type="button" class="nv-hail-what" data-assistant-help>?</button>');
                    mail.insertAdjacentHTML('afterend', '<button type="button" class="minigame-button network-row-action nv-hail" data-hail>Mythos</button>');
                }, attacks === 'ended');
                await page.waitForTimeout(200);
            }
            const m = await measure(page);
            assert.ok(!m.noOpen, m.noOpen);
            if (SHOTS) await page.screenshot({ path: join(SHOTS, `net-${w}x${h}-${typeof attacks === 'string' ? attacks : attacks ? 'both' : 'alone'}.png`) });
            const mail = m.buttons.find((b) => b.text === 'Mythos: Read its mail');
            assert.ok(mail, JSON.stringify(m.buttons));
            if (!attacks) assert.equal(mail.lines, w > 360 ? 1 : Math.min(mail.lines, 2), JSON.stringify(mail));
            for (const b of m.buttons) {
                assert.ok(b.lines <= 2, `${b.text} on ${b.lines} lines ${JSON.stringify(m)}`);
                assert.ok(b.left >= m.bar.left - 0.5 && b.right <= m.bar.right + 0.5, `${b.text} inside the bar ${JSON.stringify(m)}`);
                assert.ok(b.right <= Math.min(m.panel.right, w) + 0.5, `${b.text} cut off on the right ${JSON.stringify(m)}`);
                assert.ok(b.height >= 43.5, `${b.text} ${JSON.stringify(b)}`);
            }
            if (attacks === 'ended') {
                const line = await page.evaluate(() => { const r = document.querySelector('[data-hail-result]').getBoundingClientRect(); return { width: r.width, height: r.height }; });
                assert.ok(line.width > 200 && line.height >= 16, `the run's ending shown ${JSON.stringify(line)}`);
            } else if (h === 375 && attacks === 'full') assert.ok(m.open.bottom - m.bar.top <= 6, `Open covered ${JSON.stringify(m)}`); // its edge only
            else if (w > h || !attacks) assert.ok(m.openSeen, `Open hidden ${JSON.stringify(m)}`);
            assert.deepEqual(page.errors, []);
            await page.close();
        });
    }
}

// A held machine with unread mail and something left to attack: the scene draws both Mythos buttons itself.
for (const [w, h] of [[390, 844], [844, 390], [1366, 768]]) {
    test(`${w}x${h}, unread mail and an attack left: both Mythos buttons whole, apart and ready to press`, async () => {
        const page = await open(w, h, { attacks: 'stepup' });
        const m = await page.evaluate(() => {
            const bar = document.querySelector('[data-panel-host="web"] .nv-runbar');
            const at = (sel) => {
                const b = bar.querySelector(sel);
                if (!b) return null;
                const r = b.getBoundingClientRect();
                const range = document.createRange();
                range.selectNodeContents(b);
                const seen = [[r.left + 4, r.top + 4], [r.right - 4, r.bottom - 4], [r.left + r.width / 2, r.top + r.height / 2]]
                    .every(([x, y]) => b.contains(document.elementFromPoint(x, y)));
                return { text: b.textContent, disabled: b.disabled, left: r.left, top: r.top, right: r.right, bottom: r.bottom, height: r.height, seen,
                    lines: new Set([...range.getClientRects()].map((x) => Math.round(x.top))).size };
            };
            return { mail: at('[data-mythos-mail]'), hail: at('[data-hail]'), html: bar.outerHTML };
        });
        if (SHOTS) await page.screenshot({ path: join(SHOTS, `net-${w}x${h}-mail-and-attack.png`) });
        assert.equal(m.mail?.text, 'Mythos: Read its mail', m.html);
        assert.equal(m.hail?.text, 'Mythos', m.html);
        for (const b of [m.mail, m.hail]) {
            assert.equal(b.disabled, false, JSON.stringify(b));
            assert.ok(b.seen, `${b.text} covered ${JSON.stringify(m)}`);
            assert.ok(b.left >= 0 && b.right <= w && b.bottom <= h && b.height >= 43.5, JSON.stringify(b));
            assert.ok(b.lines <= 2, JSON.stringify(b));
        }
        const apart = m.mail.right <= m.hail.left || m.hail.right <= m.mail.left || m.mail.bottom <= m.hail.top || m.hail.bottom <= m.mail.top;
        assert.ok(apart, JSON.stringify(m));
        const o = await measure(page);
        assert.ok(o.openSeen, `Open hidden ${JSON.stringify(o)}`);
        assert.deepEqual(page.errors, []);
        await page.close();
    });
}

// The finished mail box (mythos-mailbox.js): its X is top right, covering none of the words.
for (const [w, h] of [[390, 844], [844, 390], [1366, 768]]) {
    test(`${w}x${h}, Mythos has read the mail: the box's X is top right and covers nothing`, async () => {
        const page = await open(w, h, { attacks: false });
        const m = await page.evaluate(async () => {
            window.gameScenario = { networkView: { assistant: { name: 'Mythos', tokens: 6400, tokensGlobal: 'tk', people: true } } };
            window.gameState = { globalVariables: { tk: 5200 } };
            window.stateSync = { syncConfirmed: async () => {} };
            window.applyActions = async () => {};
            window.ApiClient.mythosRead = async (body) => ({ read: true, message: body.message, charged: true, facts: {} });
            const mb = await import('/break_escape/js/systems/mythos-mailbox.js');
            Object.keys(mb.MAILBOX_PACE).forEach((k) => { mb.MAILBOX_PACE[k] = 0; });
            await mb.runMail({ host: 'web' }, { count: 1, cost: 100, messages: ['m1'] }, "Agnes's PC");
            const box = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
            const root = document.querySelector('.mythos-mailbox-box');
            return { box: box(root), x: box(root.querySelector('.mythos-mailbox-close')),
                words: ['who', 'line', 'tokens'].map((k) => ({ k, text: root.querySelector(`.ob-mythos-${k}`).textContent, ...box(root.querySelector(`.ob-mythos-${k}`)) })) };
        });
        if (SHOTS) await page.screenshot({ path: join(SHOTS, `mailbox-${w}x${h}.png`) });
        assert.ok(m.box.right - m.x.right <= 16 && m.x.top - m.box.top <= 14, JSON.stringify(m));
        for (const t of m.words) {
            assert.ok(t.text.trim(), t.k);
            assert.ok(t.right <= m.x.left || t.top >= m.x.bottom, `${t.k} under the X ${JSON.stringify(m)}`);
        }
        assert.deepEqual(page.errors, []);
        await page.close();
    });
}

// The "?" help opens from the bar. On a machine not looked over yet there is little above the bar, and the box
// must still be whole in its pane: its first line, its last and its X, by sight or by scrolling.
for (const [w, h] of [[1366, 768], [1280, 800], [1920, 1080], [844, 390], [667, 375], [390, 844], [360, 740]]) {
    for (const fresh of [true, false]) {
        test(`${w}x${h}, ${fresh ? 'a new machine' : 'a machine with attacks'}: the "?" help can be read from its first line to its last`, async () => {
            const page = await open(w, h, { attacks: true, fresh });
            if (!fresh) {
                // A taller panel, with the help as a machine with something left to break has it
                await page.evaluate(() => {
                    const bar = document.querySelector('[data-panel-host="web"] .nv-runbar');
                    if (!bar.querySelector('[data-assistant-about-box]')) bar.insertAdjacentHTML('afterbegin', '<button type="button" class="nv-hail-what" data-assistant-help>?</button>'
                        + '<div class="nv-hail-about-box" data-assistant-about-box role="region" tabindex="-1" hidden><span class="nv-hail-about" data-assistant-about hidden></span>'
                        + '<button type="button" class="nv-hail-about-close" data-assistant-help-close>x</button></div>');
                });
            }
            await page.click('[data-panel-host="web"] [data-assistant-help]');
            await page.waitForTimeout(150);
            const m = await page.evaluate(() => {
                const box = document.querySelector('[data-panel-host="web"] [data-assistant-about-box]');
                const words = box.querySelector('[data-assistant-about]');
                const shut = box.querySelector('[data-assistant-help-close]');
                // What clips the box: every scrolling or clipping box around it, and the screen
                const view = () => {
                    let top = 0, bottom = innerHeight;
                    for (let n = box.parentElement; n; n = n.parentElement) {
                        if (getComputedStyle(n).overflowY === 'visible') continue;
                        const r = n.getBoundingClientRect();
                        top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom);
                    }
                    const b = box.getBoundingClientRect();
                    return { top: Math.max(top, b.top), bottom: Math.min(bottom, b.bottom), box: [b.top, b.bottom], pane: [top, bottom] };
                };
                const lines = () => { const r = document.createRange(); r.selectNodeContents(words); return [...r.getClientRects()]; };
                const hit = (n) => { const r = n.getBoundingClientRect(); return n.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); };
                const out = { text: words.textContent.length, start: view(), first: lines()[0].top, shut: hit(shut) };
                box.scrollTop = box.scrollHeight;
                out.end = view();
                out.last = lines().at(-1).bottom;
                return out;
            });
            if (SHOTS) await page.screenshot({ path: join(SHOTS, `help-${w}x${h}-${fresh ? 'new' : 'attacks'}.png`) });
            assert.ok(m.text > 100, JSON.stringify(m));
            assert.ok(m.start.box[0] >= m.start.pane[0] - 0.5 && m.start.box[1] <= m.start.pane[1] + 0.5, `the box cut off ${JSON.stringify(m)}`);
            assert.ok(m.first >= m.start.top - 0.5, `first line hidden ${JSON.stringify(m)}`);
            assert.ok(m.last <= m.end.bottom + 0.5, `last line hidden ${JSON.stringify(m)}`);
            assert.ok(m.shut, `its X hidden ${JSON.stringify(m)}`);
            assert.deepEqual(page.errors, []);
            await page.close();
        });
    }
}
