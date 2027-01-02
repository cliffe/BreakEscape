// Real browser layout of the box Mythos reads mail in (systems/mythos-mailbox.js) over the network view on a
// phone: "Back to map" stays in view and pressable while the box is open, running or finished. The real CSS and
// the real scene on a saved view. No server.
// Run with: node test/js/mythos-mailbox-back-layout.test.mjs  (SHOTS=<folder> saves screenshots)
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
const state = (page) => page.evaluate(() => {
    const box = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
    const back = document.querySelector('.nv-back');
    const b = back && box(back);
    const mail = document.querySelector('.mythos-mailbox-box');
    const hit = !!b && b.width > 0 && [0.15, 0.5, 0.85].every((fx) => [0.2, 0.5, 0.8].every((fy) => back.contains(document.elementFromPoint(b.left + b.width * fx, b.top + b.height * fy))));
    const buttons = mail ? [...mail.querySelectorAll('button')].filter((x) => x.offsetParent && !x.hidden).map((x) => {
        const r = box(x);
        return { text: x.textContent, ...r, hit: x.contains(document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)) };
    }) : [];
    return { back: b, shown: !!b && b.width > 0, hit, mail: mail && box(mail), buttons, vh: innerHeight };
});

for (const [w, h] of [[390, 844], [844, 390], [360, 740], [1366, 768]]) {
    test(`${w}x${h}: "Back to map" stays pressable while Mythos's mail box is open, running and finished`, async () => {
        const page = await open(w, h, { attacks: false });
        const before = await state(page);
        await page.evaluate(async () => {
            window.gameScenario = { networkView: { assistant: { name: 'Mythos', tokens: 6400, tokensGlobal: 'tk', people: true } } };
            window.gameState = { globalVariables: { tk: 5200 } };
            window.stateSync = { syncConfirmed: async () => {} };
            window.applyActions = async () => {};
            window.ApiClient.mythosRead = (body) => new Promise((r) => { window.answer = () => r({ read: true, message: body.message, charged: true, facts: {} }); });
            const mb = await import('/break_escape/js/systems/mythos-mailbox.js');
            Object.keys(mb.MAILBOX_PACE).forEach((k) => { mb.MAILBOX_PACE[k] = 0; });
            window.run = mb.runMail({ host: 'web' }, { count: 1, cost: 100, messages: ['m1'] }, "Agnes's PC");
        });
        await page.waitForFunction(() => !!window.answer);
        const shot = (name) => (SHOTS ? page.screenshot({ path: join(SHOTS, `back-${w}x${h}-${name}.png`) }) : null);
        const check = async (name) => {
            await page.waitForTimeout(100);
            await shot(name);
            const s = await state(page);
            assert.equal(s.shown, before.shown, name);
            if (s.shown) assert.ok(s.hit, `${name}: Back covered ${JSON.stringify(s)}`);
            assert.ok(s.buttons.length && s.buttons.every((b) => b.hit && b.bottom <= s.vh), `${name}: the box's buttons ${JSON.stringify(s)}`);
        };
        await check('running');
        if (before.shown) {
            // Back to the map and onto the machine again, with no new line in the box meanwhile
            await page.click('.nv-back');
            await page.waitForTimeout(400);
            await page.click('[data-choose="web"]');
            await page.waitForTimeout(400);
            await check('chosen-again');
        }
        await page.evaluate(() => window.answer());
        await page.evaluate(() => window.run);
        await check('finished');
        assert.deepEqual(page.errors, []);
        await page.close();
    });
}
