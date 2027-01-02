// Real browser layout of the mail program on short screens: Mythos writing an email (the strip starts folded,
// the composer keeps room and follows the part that went in), and the send verdict (nothing lies under Done,
// "More below" while rows are out of sight). The real CSS in the page's order and the real modules; the made-up
// mission is the one mythos-people-mail.test.mjs uses. No server.
// Run with: node test/js/mail-mythos-short-layout.test.mjs  (SHOTS=<folder> saves screenshots)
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
// The made-up mission, from the jsdom test
const social = /\nfunction social\([\s\S]*?\n}\n/.exec(readFileSync(join(here, 'mythos-people-mail.test.mjs'), 'utf8'))[0];
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const SHORT = [[844, 390], [667, 375]];

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

async function open(w, h, opts = {}) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('http://mail.test/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: html });
        const file = join(root, 'public', path);
        if (!existsSync(file) || !statSync(file).isFile()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: types[extname(file)] || 'application/octet-stream', body: readFileSync(file) });
    });
    await page.goto('http://mail.test/');
    await page.evaluate(async ({ social, opts }) => {
        const at = (p) => import(`/break_escape/js/${p}`);
        const { MailClientMinigame } = await at('minigames/mail-client/mail-client-minigame.js');
        const { MailScheduler } = await at('systems/mail-scheduler.js');
        const people = await at('systems/mythos-people.js');
        const { assistantSettings } = await at('minigames/network-view/mythos.js');
        await at('systems/mythos-run.js');
        window.stateSync = { sync: () => {} };
        window.addNote = () => {};
        window.eventDispatcher = { emit() {}, on() {}, off() {} };
        window.gameAlert = () => {};
        const sc = new Function(`${social}; return social;`)()(opts.s || {});
        window.gameScenario = { social: sc };
        window.gameState = { globalVariables: { mythos_tokens: 6400, ...Object.fromEntries(Object.keys(sc.intelFacts).map((f) => [`se_intel_${f}`, true])) } };
        window.breakEscapeConfig = { gameId: 'g1' };
        const scheduler = new MailScheduler({ now: () => 0 });
        scheduler.init({ scenario: window.gameScenario, saved: null });
        window.MinigameFramework = {
            currentMinigame: null,
            endMinigame() { const s = this.currentMinigame; this.currentMinigame = null; s?.cleanup?.(); }
        };
        window.startMailClientMinigame = () => {
            const container = document.body.appendChild(document.createElement('div'));
            container.className = 'minigame-container';
            const scene = new MailClientMinigame(container, {
                social: sc, mailClient: sc.mailClient, accountIds: ['guest', 'freemail'], scheduler,
                mailState: scheduler.state, globals: window.gameState.globalVariables, maxSends: 3
            });
            window.MinigameFramework.currentMinigame = scene;
            scene.init();
            scene.start();
            if (scene.account?.id !== 'guest') scene.switchAccount('guest');
            return scene;
        };
        Object.assign(people.PEOPLE_PACE, { postMs: 0, dwellMs: 0, loadMs: 50, sliceMs: 5, notedMs: 0, partMs: 0, resultMs: 0, charMs: 0, quickTryMs: 0, tryMs: 0 }, opts.pace || {});
        const settings = assistantSettings({ tokens: 6400, tokensGlobal: 'mythos_tokens' });
        window.mg = () => window.MinigameFramework.currentMinigame;
        window.cast = (name = 'Ruth') => {
            window.castState = { posts: 0, drafts: 0, spent: 0, ended: '', line: '', sent: false };
            window.run = people.workOnMail({ settings, npcId: 'ruth', person: 'ruth', name, targetId: 'ruth', feed: null,
                mail: { objectId: 'laptop_app_mail', scenarioData: { id: 'laptop_app_mail' } } }, window.castState);
        };
        await document.fonts.ready;
    }, { social, opts });
    page.errors = errors;
    return page;
}

const shot = (page, name) => (SHOTS ? page.screenshot({ path: join(SHOTS, `${name}.png`) }) : null);

/** Boxes of the composer's visible part, the strip and its buttons. */
const measure = (page) => page.evaluate(() => {
    const box = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
    const client = window.mg().root;
    const strip = client.querySelector('[data-mythos-strip]');
    const composer = client.querySelector('.mail-composer');
    const buttons = [...strip.querySelectorAll('button')].filter((b) => b.offsetParent && getComputedStyle(b).display !== 'none');
    const line = strip.querySelector('.ob-mythos-line');
    return { vw: innerWidth, vh: innerHeight, strip: box(strip), composer: composer && box(composer),
        buttons: buttons.map((b) => ({ text: b.textContent, ...box(b), hit: b.contains(document.elementFromPoint(box(b).left + box(b).width / 2, box(b).top + box(b).height / 2)) })),
        line: box(line), lineHeight: parseFloat(getComputedStyle(line).lineHeight),
        foot: [...client.querySelectorAll('.mail-compose-send-bar')].some((n) => n.offsetParent && n.offsetHeight > 0),
        folded: strip.classList.contains('ob-mythos--folded'), running: client.classList.contains('mail-client--mythos-running') };
});

const ROW = { From: '[data-part="from"]', Greeting: '[data-part="greeting"]', Reason: '[data-part="pretext"]', Request: '[data-part="ask"]' };

for (const [w, h] of [...SHORT, [390, 480]]) {
    test(`${w}x${h}: while Mythos writes, the strip is folded, the form has room and the changed row is in view`, async () => {
        const page = await open(w, h, { pace: { partMs: 900 } });
        await page.evaluate(() => window.cast());
        const seen = [];
        for (const [label, sel] of Object.entries(ROW)) {
            await page.waitForFunction((l) => document.querySelector('.ob-mythos-line')?.textContent.startsWith(`${l}:`), label, { timeout: 8000 });
            await page.waitForTimeout(600); // the smooth scroll
            const m = await measure(page);
            const row = await page.evaluate((sel) => {
                const box = window.mg().composer.root;
                const node = box.querySelector(`:scope > ${sel}`) || box.querySelector(':scope > .mail-compose-sendas');
                const a = box.getBoundingClientRect();
                const b = node.getBoundingClientRect();
                return { top: b.top - a.top, bottom: b.bottom - a.top, height: box.clientHeight };
            }, sel);
            await shot(page, `writing-${w}x${h}-${label}`);
            seen.push(label);
            assert.ok(m.folded && m.running, `${label}: folded while running`);
            assert.equal(m.foot, false, 'no Send bar while running');
            assert.ok(m.composer.height >= 110, `${label}: composer ${m.composer.height}px`);
            assert.ok(m.composer.bottom <= m.strip.top + 1, 'the composer stops above the strip');
            assert.ok(row.top >= -2 && row.bottom <= row.height + 2, `${label}: row in view ${JSON.stringify(row)}`);
            assert.deepEqual(m.buttons.map((b) => b.text), ['Skip', 'Stop', 'Details']);
            for (const [i, b] of m.buttons.entries()) {
                assert.ok(b.height >= 43.5 && b.hit, `${b.text} ${JSON.stringify(b)}`);
                assert.ok(b.left >= m.strip.left && b.right <= m.strip.right && b.top >= m.strip.top && b.bottom <= m.strip.bottom + 0.5, `${b.text} inside the strip ${JSON.stringify([b, m.strip])}`);
                for (const o of m.buttons.slice(i + 1)) assert.ok(o.left >= b.right - 0.5 || o.right <= b.left + 0.5, `${b.text}/${o.text} overlap`);
            }
            assert.ok(m.line.height <= 2 * m.lineHeight + 1 && m.line.bottom <= m.strip.bottom, `line ${JSON.stringify(m.line)}`);
            assert.ok(m.strip.bottom <= m.vh);
        }
        assert.equal(seen.length, 4);
        // Details opens the strip mid-run, and again closes it
        await page.click('.ob-mythos-details');
        assert.equal((await measure(page)).folded, false);
        await shot(page, `writing-open-${w}x${h}`);
        await page.click('.ob-mythos-details');
        assert.equal((await measure(page)).folded, true);
        await page.click('.ob-mythos-stop');
        await page.evaluate(() => window.run);
        const end = await measure(page);
        assert.equal(end.running, false);
        assert.deepEqual(page.errors, []);
        await page.close();
    });
}

test('390x844: a tall screen is as before: no Details, never folded, Send bar there', async () => {
    const page = await open(390, 844, { pace: { partMs: 900 } });
    await page.evaluate(() => window.cast());
    await page.waitForFunction(() => document.querySelector('.ob-mythos-line')?.textContent.startsWith('Reason:'), null, { timeout: 8000 });
    await page.waitForTimeout(500);
    const m = await measure(page);
    await shot(page, 'writing-390x844');
    assert.equal(m.folded || m.running, false);
    assert.deepEqual(m.buttons.map((b) => b.text), ['Skip', 'Stop']);
    assert.equal(m.foot, true);
    await page.close();
});

// The line under "New message" on a draft Mythos left
for (const [w, h] of [...SHORT, [390, 844]]) {
    test(`${w}x${h}: the note on Mythos's draft fits the form`, async () => {
        const page = await open(w, h);
        await page.evaluate(() => { window.startMailClientMinigame(); window.mg().openCompose({ presetContactId: 'ruth' }); });
        const m = await page.evaluate(() => {
            const title = document.querySelector('.mail-compose-title');
            const note = document.createElement('p');
            note.className = 'mythos-draft-note';
            note.textContent = "Mythos wrote this draft. It didn't convince Bartholomew Featherstonehaugh.";
            title.after(note);
            const box = window.mg().composer.root;
            return { sw: box.scrollWidth, cw: box.clientWidth, right: note.getBoundingClientRect().right, box: box.getBoundingClientRect().right, h: note.getBoundingClientRect().height };
        });
        await shot(page, `note-${w}x${h}`);
        assert.ok(m.sw <= m.cw + 1 && m.right <= m.box && m.h > 0, JSON.stringify(m));
        await page.close();
    });
}

// The send verdict: the real panel, filled with more rows than a short screen holds
const VERDICT = { replyScheduled: true, claimedFrom: 'Pat Green <pat.green@mail.example>', target: { name: 'Ruth' }, record: {},
    result: { landed: true, open: { opened: true }, factors: [
        { id: 'a', mode: 'required', pass: true, line: 'The name on it is one they already trust at work' },
        { id: 'b', mode: 'required', pass: true, line: 'The reason fits what they have been doing this week' },
        { id: 'c', mode: 'required', pass: true, line: 'What it asks for is a small thing they do every day' },
        { id: 'd', mode: 'advisory', pass: false, line: 'Nothing in it gave them a reason to answer today' }] } };

const verdict = (page) => page.evaluate(() => {
    const box = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, height: r.height }; };
    const panel = window.mg().checklistPanel;
    const scroll = panel.querySelector('.mail-checklist-scroll');
    const button = panel.querySelector('.mail-checklist-edit, .mail-checklist-done');
    const more = scroll.querySelector(':scope > .mail-more');
    const shown = !!more && !more.hidden && more.offsetHeight > 0 && getComputedStyle(more).visibility !== 'hidden' && getComputedStyle(more).display !== 'none';
    const b = box(button);
    return { panel: box(panel), scroll: box(scroll), button: b, more: shown ? box(more) : null,
        below: scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 2,
        hit: button.contains(document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2)), vh: innerHeight };
});
const apart = (a, b) => a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5;

// A finished run in the mail window: the verdict line is whole or reachable by scrolling the strip, one "More below"
// row covers nothing when at rest at the end, and Done stays whole and uncovered.
const LONG = 'Bartholomew Featherstonehaughs';
for (const [w, h] of [...SHORT, [390, 844]]) {
    test(`${w}x${h}: after the run the whole line and every part can be read, and Done is uncovered`, async () => {
        assert.equal(LONG.length, 30);
        const page = await open(w, h);
        await page.evaluate((n) => window.cast(n), LONG);
        await page.evaluate(() => window.run);
        await page.evaluate((info) => window.mg()._showChecklist(info), VERDICT);
        await page.waitForTimeout(400);
        // A short screen folds the finished strip at the first press elsewhere; Details opens it again
        const folded = await page.evaluate(() => window.mg().root.querySelector('[data-mythos-strip]').classList.contains('ob-mythos--folded'));
        if (folded) await page.click('[data-mythos-strip] .ob-mythos-details');
        await page.waitForTimeout(200);
        const read = () => page.evaluate(() => {
            const box = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
            const strip = window.mg().root.querySelector('[data-mythos-strip]');
            const line = strip.querySelector('.ob-mythos-line');
            const more = strip.querySelector('.ob-mythos-more');
            const done = window.mg().checklistPanel.querySelector('.mail-checklist-edit, .mail-checklist-done');
            const d = box(done);
            return { folded: strip.classList.contains('ob-mythos--folded'), strip: box(strip), done: d,
                text: line.textContent, cutLine: line.scrollHeight - line.clientHeight, line: box(line),
                rows: [...strip.querySelectorAll('.ob-mythos-part')].map(box),
                more: more && !more.hidden ? box(more) : null,
                below: strip.scrollHeight - strip.clientHeight - strip.scrollTop,
                hit: done.contains(document.elementFromPoint((d.left + d.right) / 2, (d.top + d.bottom) / 2)), vh: innerHeight };
        });
        const check = (v, where) => {
            assert.equal(v.folded, false);
            assert.ok(v.cutLine <= 1, `${where}: the line is cut by ${v.cutLine}px`);
            assert.equal(!!v.more, v.below > 4, `${where}: "More below" ${JSON.stringify(v)}`);
            if (v.more) assert.ok(v.more.bottom <= v.strip.bottom + 0.5 && v.more.bottom >= v.strip.bottom - 4, `${where}: mark at the foot ${JSON.stringify(v)}`);
            // Above the strip, or (a phone on its side) beside it
            assert.ok(v.hit && (v.done.bottom <= v.strip.top + 0.5 || v.done.right <= v.strip.left + 0.5) && v.done.top >= 0, `${where}: Done ${JSON.stringify(v)}`);
        };
        await shot(page, `finished-${w}x${h}-top`);
        const top = await read();
        assert.ok(top.text.length > 40, top.text);
        check(top, 'top');
        await page.evaluate(() => { const s = window.mg().root.querySelector('[data-mythos-strip]'); s.scrollTop = s.scrollHeight; });
        await page.waitForTimeout(200);
        await shot(page, `finished-${w}x${h}-foot`);
        const foot = await read();
        check(foot, 'foot');
        assert.equal(foot.more, null, JSON.stringify(foot));
        assert.ok(foot.rows.length && foot.rows.at(-1).bottom <= foot.strip.bottom, `last part in view ${JSON.stringify(foot)}`);
        assert.deepEqual(page.errors, []);
        await page.close();
    });
}

for (const [w, h] of [...SHORT, [390, 844]]) {
    for (const withStrip of [false, true]) {
        test(`${w}x${h} verdict${withStrip ? " with Mythos's strip" : ''}: no text under Done, "More below" while rows are out of sight`, async () => {
            const page = await open(w, h);
            if (withStrip) {
                await page.evaluate(() => window.cast());
                await page.evaluate(() => window.run);
            } else {
                await page.evaluate(() => { window.startMailClientMinigame(); window.mg().openCompose({ presetContactId: 'ruth' }); });
            }
            await page.evaluate((info) => window.mg()._showChecklist(info), VERDICT);
            await page.waitForTimeout(300);
            for (const where of ['top', 'middle', 'foot']) {
                await page.evaluate((where) => {
                    const s = window.mg().checklistPanel.querySelector('.mail-checklist-scroll');
                    s.scrollTop = { top: 0, middle: (s.scrollHeight - s.clientHeight) / 2, foot: s.scrollHeight }[where];
                }, where);
                await page.waitForTimeout(200);
                const v = await verdict(page);
                await shot(page, `verdict-${w}x${h}${withStrip ? '-strip' : ''}-${where}`);
                assert.ok(apart(v.scroll, v.button), `${where}: text box and Done overlap ${JSON.stringify(v)}`);
                assert.equal(!!v.more, v.below, `${where}: "More below" ${JSON.stringify(v)}`);
                if (v.more) assert.ok(apart(v.more, v.scroll) && apart(v.more, v.button), `${where}: cue covers something ${JSON.stringify(v)}`);
                assert.ok(v.hit && v.button.height >= 43.5 && v.button.bottom <= v.vh, `${where}: Done ${JSON.stringify(v)}`);
                assert.ok(v.scroll.height >= 40 && v.scroll.bottom <= v.panel.bottom + 0.5, `${where}: ${JSON.stringify(v)}`);
            }
            await page.click('.mail-checklist-edit, .mail-checklist-done');
            assert.equal(await page.evaluate(() => document.querySelector('.mail-checklist, .mail-more--checklist') === null), true);
            assert.deepEqual(page.errors, []);
            await page.close();
        });
    }
}

// A phone on its side, the run over with the form left open: the strip stands beside it, so Send as, To, Back and
// Send are in reach and the finished line is whole; a press in the form folds the strip to one row at the foot.
test('844x390: after a stopped run the form keeps its height beside the strip', async () => {
    const page = await open(844, 390, { pace: { partMs: 900 } });
    await page.evaluate(() => window.cast());
    await page.waitForFunction(() => document.querySelector('.ob-mythos-line')?.textContent.startsWith('Reason:'), null, { timeout: 8000 });
    await page.click('.ob-mythos-stop');
    await page.evaluate(() => window.run);
    await page.waitForTimeout(400);
    const read = () => page.evaluate(() => {
        const box = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
        const client = window.mg().root;
        const form = window.mg().composer.root;
        const view = form.getBoundingClientRect();
        const bar = form.querySelector('.mail-compose-send-bar').getBoundingClientRect();
        const inView = [...form.querySelectorAll('select')].slice(0, 2).map((n) => { const r = n.getBoundingClientRect(); return r.top >= view.top && r.bottom <= bar.top + 0.5; });
        const x = client.querySelector('.mail-toolbar .se-overlay-close');
        const b = x.getBoundingClientRect();
        const strip = client.querySelector('[data-mythos-strip]');
        const line = strip.querySelector('.ob-mythos-line');
        return { inView, form: box(form), strip: box(strip), x: box(x), cut: line.scrollHeight - line.clientHeight,
            folded: strip.classList.contains('ob-mythos--folded'),
            xHit: x.contains(document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2)) };
    });
    const m = await read();
    await shot(page, 'stopped-844x390');
    assert.equal(m.folded, false);
    assert.deepEqual(m.inView, [true, true], JSON.stringify(m));
    assert.ok(m.form.right <= m.strip.left && m.cut <= 1, JSON.stringify(m));
    assert.ok(m.xHit && m.x.bottom <= m.strip.top && m.x.right >= m.strip.right - 24, JSON.stringify(m));
    await page.mouse.click(m.form.left + 40, m.form.top + 12);
    await page.waitForTimeout(200);
    const after = await read();
    assert.ok(Math.abs(after.x.right - m.x.right) < 1, JSON.stringify([m.x, after.x])); // the X stays put when the strip folds
    assert.ok(after.folded && after.form.bottom <= after.strip.top + 1 && after.strip.bottom - after.strip.top <= 60, JSON.stringify(after));
    assert.deepEqual(page.errors, []);
    await page.close();
});

// Upright: "More below" has its own row at the strip's foot, and the line that row would cut in half fades out
// above it instead of stopping mid-letter.
for (const [w, h] of [[390, 844], [844, 390]]) {
    test(`${w}x${h}: above "More below" the cut line fades, and the fade goes at the end`, async () => {
        const page = await open(w, h);
        await page.evaluate(() => window.cast('Bartholomew Featherstonehaughs'));
        await page.evaluate(() => window.run);
        await page.waitForTimeout(500);
        const read = () => page.evaluate(() => {
            const more = window.mg().root.querySelector('.ob-mythos-more');
            const after = getComputedStyle(more, '::after');
            const box = more.getBoundingClientRect();
            const strip = window.mg().root.querySelector('[data-mythos-strip]').getBoundingClientRect();
            return { hidden: more.hidden, image: after.backgroundImage, height: parseFloat(after.height), place: after.position,
                // The fade's own foot sits on the mark's top edge (bottom: 100% of the mark), and it starts inside the strip
                gap: parseFloat(after.bottom) - more.clientHeight, room: box.top - parseFloat(after.height) - strip.top };
        });
        const top = await read();
        assert.ok(!top.hidden && top.image.includes('gradient') && top.height >= 16 && top.place === 'absolute' && Math.abs(top.gap) <= 1 && top.room >= 0, JSON.stringify(top));
        await page.evaluate(() => { const s = window.mg().root.querySelector('[data-mythos-strip]'); s.scrollTop = s.scrollHeight; });
        await page.waitForTimeout(200);
        assert.equal((await read()).hidden, true);
        await page.close();
    });
}
