// Picking an attack on a computer already signed in to, with "Look round", its four lines and "Read the file"
// above the attacks: the picked attack shows clear of the Run bar. The real scene, stylesheets and taps in
// chromium, on a made-up view. No server.
// Run with: tools/heavy-slot.sh --pool browser node test/js/network-view-pick-look.test.mjs  (SHOTS=<folder> saves screenshots)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.otf': 'font/otf' };
const sheets = [...readFileSync(join(root, 'app/views/break_escape/games/show.html.erb'), 'utf8')
    .matchAll(/rel="stylesheet" href="<%= be_asset_path\('([^']+\.css)'\)/g)].map((m) => `<link rel="stylesheet" href="${m[1]}">`).join('');
const html = `<!doctype html><html data-ui-theme="general" style="--hud-zoom:1"><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0">${sheets}</head><body></body></html>`;
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const PC = 'desk_pc';
const SESSION = { username: 'desk', displayName: 'Front Desk', via: 'password' };
const FILE = '/opt/deskbook/etc/deskbook.conf';
const RULE = { via: 'sudo', shape: 'sudo_rule', rule: '(root) NOPASSWD: /opt/deskbook/bin/dbctl *' };
const CARDS = ['a1', 'a2', 'a3', 'a4'];
const body = {
    localLook: true,
    techniques: Object.fromEntries(CARDS.map((id, i) => [id, { itemId: `card_${id}`, name: `Attack ${i + 1}`,
        summary: `What attack ${i + 1} does, in a sentence long enough to wrap.`, worksOn: { class: 'misconfig' } }])),
    footholds: [{ id: 'fh1', via: 'network', name: 'Office LAN', itemId: 'implant', sourceId: 'port_a', network: { id: 'lan', name: 'Office LAN' },
        hosts: [{ id: PC, kind: 'pc', name: 'Front desk PC', host: 'FD-DESK-01', system: 'linux', session: { ...SESSION },
            lookPaths: { linux: { settings: [FILE] }, windows: { settings: [] } },
            localFindings: [{ id: `${PC}.this_machine.rule`, alias: 'f3', hostId: PC, service: 'this_machine', local: true, status: 'confirmed',
                class: 'misconfig', severity: 'high', kindShown: true, summary: 'The rule lets this account run dbctl as admin.' }] }] }]
};

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

async function open(w, h) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true });
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    await page.route('http://net.test/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: html });
        const file = join(root, 'public', path);
        if (!existsSync(file) || !statSync(file).isFile()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: types[extname(file)] || 'application/octet-stream', body: readFileSync(file) });
    });
    await page.goto('http://net.test/');
    await page.evaluate(async ({ body, PC, SESSION, RULE }) => {
        const at = (p) => import(`/break_escape/js/${p}`);
        const { NetworkViewMinigame } = await at('minigames/network-view/network-view-minigame.js');
        const { NetworkLinks } = await at('systems/network-links.js');
        const { PcSessions } = await at('systems/pc-sessions.js');
        const { hosts, ...foothold } = body.footholds[0];
        window.eventDispatcher = { emit() {}, on() {}, off() {} };
        window.gameAlert = () => {};
        window.gameState = { globalVariables: {} };
        window.inventory = { items: [] };
        window.keyring = { refresh: () => Promise.resolve() };
        window.ApiClient = { network: async () => JSON.parse(JSON.stringify(body)), logout: async () => ({}) };
        window.pcSessions = new PcSessions();
        // Looked round already, the settings file not yet read
        window.pcSessions.load({ [PC]: { npcId: 'desk', ...SESSION, look: [RULE], looked: ['sudo', 'cron', 'perms'] } }, [PC]);
        window.networkLinks = new NetworkLinks();
        window.networkLinks.load([foothold], [foothold.sourceId]);
        const container = document.body.appendChild(document.createElement('div'));
        container.className = 'minigame-container';
        const view = new NetworkViewMinigame(container, { title: 'Drop box: office', footholdId: foothold.id, refetchMs: 1e9, refetchIdleMs: 1e9 });
        window.MinigameFramework = { currentMinigame: view, mainGameScene: {}, endMinigame() {} };
        view.init();
        view.start();
        window.view = view;
        await document.fonts.ready;
    }, { body, PC, SESSION, RULE });
    await page.waitForSelector(`[data-panel-host="${PC}"]`, { state: 'attached' });
    await page.waitForTimeout(100);
    await page.click(`[data-choose="${PC}"]`);
    await page.waitForTimeout(300);
    return page;
}

const measure = (page, card) => page.evaluate(({ PC, card }) => {
    const panel = document.querySelector(`[data-panel-host="${PC}"]`);
    const box = document.querySelector('.nv-target');
    const item = panel.querySelector(`[data-technique="${card}"]`);
    const button = item.querySelector('[data-action="select-technique"]').getBoundingClientRect();
    const bar = panel.querySelector('.nv-runbar').getBoundingClientRect();
    const at = item.getBoundingClientRect();
    const look = panel.querySelector('[data-action="look-round"]');
    // One button for the settings files, or one on each thing the look listed
    const read = [...panel.querySelectorAll('.network-local [data-action="read-settings"], .network-local [data-action="look-test"]')].pop();
    return { top: at.top, bottom: at.bottom, ceil: box.getBoundingClientRect().top + window.view.renderer.headRoom(), floor: bar.top,
        buttonTop: button.top, buttonBottom: button.bottom, scroll: box.scrollTop, picked: window.view.renderer.selectedTechnique,
        lookAbove: look?.getBoundingClientRect().bottom <= at.top, readAbove: read?.getBoundingClientRect().bottom <= at.top };
}, { PC, card });

for (const [w, h] of [[1366, 768], [844, 390], [390, 844]]) {
    test(`${w}x${h}: a picked attack under "Look round" and "Read the file" shows clear of the Run bar`, async () => {
        const page = await open(w, h);
        for (const card of CARDS) {
            await page.evaluate(() => { document.querySelector('.nv-target').scrollTop = 0; });
            await page.click(`[data-panel-host="${PC}"] [data-technique="${card}"] [data-action="select-technique"]`);
            await page.waitForTimeout(80);
            const got = await measure(page, card);
            const say = `${card}: ${JSON.stringify(got)}`;
            if (SHOTS) await page.screenshot({ path: join(SHOTS, `pick-look-${w}x${h}-${card}.png`) });
            assert.equal(got.picked, card, say);
            assert.ok(got.lookAbove && got.readAbove, `both steps are drawn above it: ${say}`);
            assert.ok(got.top >= got.ceil - 1, `its top is in view: ${say}`);
            assert.ok(got.buttonTop >= got.ceil - 1 && got.buttonBottom <= got.floor, `its button is clear of the bar: ${say}`);
            if (got.bottom - got.top <= got.floor - got.ceil) assert.ok(got.bottom <= got.floor + 1, `all of it is clear: ${say}`);
        }
        assert.deepEqual(page.errors, []);
        await page.close();
    });
}
