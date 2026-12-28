// The door log that opens one name (RULES_V63_SPEC.md section 1, "How it looks"): the real ops-log screen, ApiClient
// and stylesheets on a static page in a real browser engine, GET log_rows answered here as the server answers a pick
// reader. Checks the sealed list, the plain one-name line, the confirm, the opened row, "Already known", a dropped
// call that uses nothing up, keyboard and screen-reader wiring, 44px targets at four sizes, and that a plain log still
// draws its table. The pick itself goes through window.deductionRuntime.logPick (stubbed here; the runtime's own
// test is in social-deduction-runtime.test.mjs). Skipped when Playwright or its Chromium is not installed.
// Run with: node test/js/ops-log-pick-view.test.mjs   (BE_SHOTS=<dir> also saves a picture of each step)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const css = ['fonts', 'main', 'minigames-framework', 'ops-log-minigame']
    .map((n) => `<link rel="stylesheet" href="/break_escape/css/${n}.css">`).join('');
const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">${css}<body></body>`;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const SHOTS = process.env.BE_SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const PEOPLE = [['ash', 'Ash Morrow'], ['grace', 'Grace'], ['cole', 'Cole Brennan'], ['dara', 'Dara Okafor'], ['eve', 'Eve Lindqvist']];
// As OpsLog#log_rows_for_client sends a pick reader: sealed rows carry the person only; Dara's location is held
const sealedRows = () => PEOPLE.map(([suspect, name], i) => ({ id: `sealed_${i + 1}`, suspect, name, sealed: true, ...(suspect === 'dara' ? { known: true } : {}) }));
const openedRows = (pick) => PEOPLE.map(([suspect, name], i) => (suspect === pick
    ? { id: `seed_${i + 1}`, at: 'Mon 22:25', event: 'badge_swipe', as: suspect, result: 'ok', note: 'Slipway gate', suspect, name, opened: true, found: 'down at the slipway' }
    : { id: `sealed_${i + 1}`, suspect, name, sealed: true, ...(suspect === 'dara' ? { known: true } : {}) }));
const PLAIN = { rev: 'p1', title: 'Network log', rows: [{ id: 'r1', at: 'Mon 21:00', event: 'login', as: 'admin', where: 'Server room', result: 'ok' }] };

let browser = null;
let why = null;
try {
    const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
    browser = await chromium.launch({ args: ['--mute-audio'] });
} catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }

// A page with the real screen open on one log. `logs` answers GET log_rows in turn; `picks` answers logPick in turn.
async function open(size, { logs, picks = [] }) {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, hasTouch: size[0] < 900 });
    let n = 0;
    await page.route('http://h.test/**', (r) => {
        const u = new URL(r.request().url());
        if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html });
        if (u.pathname === '/log_rows') {
            const body = logs[Math.min(n, logs.length - 1)];
            n += 1;
            return r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
        }
        if (u.pathname === '/log_read') return r.fulfill({ contentType: 'application/json', body: '{}' });
        const f = join(root, 'public', u.pathname);
        if (!existsSync(f)) return r.fulfill({ status: 404, body: '' });
        return r.fulfill({ contentType: TYPES[extname(f)] || 'application/octet-stream', body: readFileSync(f) });
    });
    await page.goto('http://h.test/');
    await page.evaluate(async ({ picks }) => {
        window.gameState = { globalVariables: {} };
        window.gameScenario = { social: { deduction: { topicClues: {} } } };
        window.stateSync = { sync() {} };
        window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
        window.__pickCalls = [];
        window.deductionRuntime = {
            async logPick(args) {
                window.__pickCalls.push({ reader: args.reader, suspect: args.suspect, place: args.place });
                const r = picks.shift();
                if (r && r.hold) await new Promise((res) => { window.__release = res; });
                return r && r.reply ? r.reply : { ok: false, reason: 'request' };
            }
        };
        const { OpsLogMinigame } = await import('/break_escape/js/minigames/ops-log/ops-log-minigame.js');
        const box = document.createElement('div');
        box.className = 'minigame-container';
        box.style.cssText = 'position:fixed;inset:0;';
        document.body.appendChild(box);
        const scene = new OpsLogMinigame(box, { sprite: { scenarioData: { id: 'door_terminal', name: 'Door controller', minigameData: { logSource: 'door_log' } } } });
        window.MinigameFramework.currentMinigame = scene;
        scene.init(); scene.start();
        await document.fonts.ready;
    }, { picks });
    await page.waitForSelector('.ol-pick, .ol-table');
    return page;
}

const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };

// Each row's name, state, text, and whether its name is a button
const rowsOf = (page) => page.$$eval('.ol-pick-row', (lis) => lis.map((li) => ({
    suspect: li.getAttribute('data-suspect'),
    state: li.getAttribute('data-state'),
    text: li.innerText.replace(/\s+/g, ' ').trim(),
    button: !!li.querySelector('button[data-action="pick"]')
})));

// Every visible button at least 44px each way and inside the screen; no sideways scroll on the page
const targetsOk = (page) => page.evaluate(() => {
    const bad = [];
    for (const b of document.querySelectorAll('.ol-pick button, .ol-pick-confirm button')) {
        const r = b.getBoundingClientRect();
        if (r.width === 0) continue;
        if (r.height < 44 || r.width < 44) bad.push(`${b.textContent} ${Math.round(r.width)}x${Math.round(r.height)}`);
        if (r.left < 0 || r.right > innerWidth + 0.5) bad.push(`${b.textContent} off screen`);
    }
    if (document.documentElement.scrollWidth > innerWidth + 0.5) bad.push('page scrolls sideways');
    return bad;
});

const SIZES = [[1280, 720], [667, 375], [844, 390], [390, 844]];

test('before a pick: five names in order, all sealed alike, the one-name line before any press, Dara known and not pressable', { skip: why || false }, async () => {
    for (const size of SIZES) {
        const tag = `${size[0]}x${size[1]}`;
        const page = await open(size, { logs: [{ rev: 'a', title: 'Door log', rows: sealedRows() }] });
        const intro = await page.textContent('[data-ops-log="pick-intro"]');
        assert.equal(intro, 'This log opens one name only. Once you open an entry, the others stay sealed.', tag);
        assert.ok(await page.isVisible('[data-ops-log="pick-intro"]'), `${tag}: the line is on screen`);
        const rows = await rowsOf(page);
        assert.deepEqual(rows.map((r) => r.suspect), PEOPLE.map(([s]) => s), `${tag}: suspect order`);
        for (const r of rows) {
            if (r.suspect === 'dara') {
                assert.equal(r.state, 'known');
                assert.equal(r.text, 'Dara Okafor Already known');
                assert.equal(r.button, false, 'a known row cannot be pressed');
            } else {
                assert.equal(r.state, 'sealed');
                assert.match(r.text, /Sealed$/); // the rule is the banner's only (live play 3, C)
                assert.equal(r.button, true);
            }
            assert.doesNotMatch(r.text, /22:|Slipway|slipway|Found/, 'a sealed row shows nothing of itself');
        }
        assert.equal(await page.$('.ol-table'), null, 'no table on a pick log');
        assert.equal(await page.isVisible('.ol-filters'), false, 'no filters on a pick log');
        assert.deepEqual(await targetsOk(page), [], tag);
        await shot(page, `logpick-1-sealed-${tag}`);
        await page.close();
    }
});

test('keyboard: Enter asks first, Escape backs out, Open it opens one row; the rest then read sealed, Dara still known', { skip: why || false }, async () => {
    for (const size of SIZES) {
        const tag = `${size[0]}x${size[1]}`;
        const log = { rev: 'b', title: 'Door log', rows: openedRows('grace') };
        const page = await open(size, { logs: [{ rev: 'a', title: 'Door log', rows: sealedRows() }], picks: [{ reply: { ok: true, log } }] });
        const grace = '[data-suspect="grace"] [data-action="pick"]';
        assert.equal(await page.getAttribute(grace, 'aria-label'), "Open Grace's entry");
        const described = await page.getAttribute(grace, 'aria-describedby');
        assert.equal(await page.textContent(`#${described}`), 'Sealed');
        await page.focus(grace);
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-ops-log="pick-confirm"]');
        assert.equal(await page.textContent('.ol-pick-prompt'), "Open Grace's entry? You can only open one.");
        assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-action')), 'pick-yes', `${tag}: focus on Open it`);
        assert.equal(await page.textContent('[data-ops-log="live"]'), "Open Grace's entry? You can only open one.", 'the screen reader hears the question');
        assert.deepEqual(await targetsOk(page), [], tag);
        await shot(page, `logpick-2-confirm-${tag}`);
        await page.keyboard.press('Escape');
        assert.equal(await page.$('[data-ops-log="pick-confirm"]'), null, 'Escape closes the question');
        assert.equal(await page.evaluate(() => document.activeElement.closest('[data-suspect]')?.getAttribute('data-suspect')), 'grace', 'focus back on Grace');
        assert.equal(await page.evaluate(() => window.__pickCalls.length), 0, 'backing out uses nothing');
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-action="pick-yes"]');
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-state="opened"]');
        assert.deepEqual(await page.evaluate(() => window.__pickCalls), [{ reader: 'door_terminal', suspect: 'grace', place: 'Door log' }]);
        const rows = await rowsOf(page);
        const opened = rows.find((r) => r.suspect === 'grace');
        assert.match(opened.text, /Time\s*Mon 22:25/);
        assert.match(opened.text, /Door\s*Slipway gate/);
        assert.match(opened.text, /Found: Grace was down at the slipway\. Added to your casebook\.$/);
        for (const r of rows.filter((x) => x.suspect !== 'grace')) {
            assert.equal(r.button, false, `${r.suspect}: nothing left to press`);
            if (r.suspect === 'dara') assert.equal(r.text, 'Dara Okafor Already known');
            else assert.match(r.text, /Sealed$/);
        }
        assert.equal(await page.textContent('[data-ops-log="pick-intro"]'), "You opened Grace's entry. The others stay sealed.");
        assert.equal(await page.textContent('[data-ops-log="live"]'), 'Found: Grace was down at the slipway. Added to your casebook.');
        assert.equal(await page.evaluate(() => document.activeElement.closest('[data-suspect]')?.getAttribute('data-suspect')), 'grace', 'focus stays on the opened row');
        assert.deepEqual(await targetsOk(page), [], tag);
        await shot(page, `logpick-3-opened-${tag}`);
        await page.close();
    }
});

test('touch: a tap asks, a dropped connection says so and uses nothing up; a second try opens the row', { skip: why || false }, async () => {
    const size = [390, 844];
    const log = { rev: 'b', title: 'Door log', rows: openedRows('ash') };
    const page = await open(size, { logs: [{ rev: 'a', title: 'Door log', rows: sealedRows() }], picks: [{ reply: { ok: false, reason: 'request' } }, { hold: true, reply: { ok: true, log } }] });
    await page.tap('[data-suspect="ash"] [data-action="pick"]');
    await page.tap('[data-action="pick-yes"]');
    await page.waitForSelector('[data-ops-log="pick-note"]');
    assert.equal(await page.textContent('[data-ops-log="pick-note"]'), "Couldn't reach the log. Nothing was used up. Try again.");
    const after = await rowsOf(page);
    assert.equal(after.filter((r) => r.button).length, 4, 'every unknown name can still be opened');
    assert.equal(await page.$('[data-state="opened"]'), null);
    await shot(page, 'logpick-4-dropped-390x844');
    await page.tap('[data-suspect="ash"] [data-action="pick"]');
    assert.equal(await page.$('[data-ops-log="pick-note"]'), null, 'the note clears on the next press');
    await page.tap('[data-action="pick-yes"]');
    // While the call is out, nothing can be pressed twice
    assert.equal(await page.isDisabled('[data-action="pick-yes"]'), true);
    assert.equal(await page.isDisabled('[data-suspect="grace"] [data-action="pick"]'), true);
    await page.evaluate(() => window.__release());
    await page.waitForSelector('[data-state="opened"]');
    assert.equal(await page.evaluate(() => window.__pickCalls.length), 2);
    await page.close();
});

test('a refusal for a location already held says so, uses nothing up, and the row comes back as Already known', { skip: why || false }, async () => {
    const known = sealedRows().map((r) => (r.suspect === 'cole' ? { ...r, known: true } : r));
    const page = await open([1280, 720], { logs: [{ rev: 'a', title: 'Door log', rows: sealedRows() }, { rev: 'c', title: 'Door log', rows: known }], picks: [{ reply: { ok: false, reason: 'known' } }] });
    await page.click('[data-suspect="cole"] [data-action="pick"]');
    await page.click('[data-action="pick-yes"]');
    await page.waitForSelector('[data-suspect="cole"][data-state="known"]');
    assert.equal(await page.textContent('[data-ops-log="pick-note"]'), 'You already know where Cole Brennan was. Nothing was used up.');
    assert.equal((await rowsOf(page)).filter((r) => r.button).length, 3);
    await page.close();
});

test('a log with no sealed or opened row draws its table as before', { skip: why || false }, async (t) => {
    t.after(() => browser.close());
    const page = await open([1280, 720], { logs: [PLAIN] });
    assert.equal(await page.$('.ol-pick'), null);
    assert.ok(await page.$('.ol-table'));
    assert.ok(await page.isVisible('.ol-filters'));
    assert.match(await page.textContent('.ol-table'), /Server room/);
    await page.close();
});
