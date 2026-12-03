// lpp-ui2 live proof: A one plant confirm, B hot desk Captured tile, C captures tablet order and cue.
//   PORT=3096 SHOTS=<dir> node tools/playtest/lpp-ui2-proof.mjs A|B|B0|C <gameId>
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
async function loadPlaywright() {
    for (const base of [process.env.PLAYWRIGHT, join(ROOT, 'node_modules'), '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules'].filter(Boolean)) {
        try { return createRequire(join(base, '/'))('playwright'); } catch { /* next */ }
    }
    return (await import('playwright')).default;
}
function findChrome() {
    const base = process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache', 'ms-playwright');
    try { for (const d of readdirSync(base).filter(d => /^chromium/.test(d)).sort().reverse())
        for (const rel of ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/chrome', 'chrome-linux64/chrome']) { const e = join(base, d, rel); if (existsSync(e)) return e; } } catch {}
    return undefined;
}
const { chromium } = await loadPlaywright();
const PORT = process.env.PORT || 3096, SHOTS = process.env.SHOTS; mkdirSync(SHOTS, { recursive: true });
const MODE = process.argv[2], id = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'], executablePath: findChrome() });
try {
const [VW, VH] = (process.env.VP || '1200x900').split('x').map(Number); const page = await browser.newPage({ viewport: { width: VW, height: VH } });
const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch {} });
await page.goto(`http://127.0.0.1:${PORT}/break_escape/games/${id}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
await page.evaluate(() => window.__test.throttleFps(20));
const T = (fn, ...a) => page.evaluate(fn, ...a);
const clear = async () => { for (let i = 0; i < 12; i++) { const s = await T(() => { const s = window.__test.getState(); return { mg: s.activeMinigame, bl: s.blockingUi }; });
    if (s.mg) { await T(() => window.__test.minigame.close()); await sleep(300); continue; } if (s.bl) { await T(() => window.__test.dismissBlockingUi?.()); await sleep(300); continue; } break; } };
await sleep(3000); await clear();
const retry = async (fn) => { let r; for (let i = 0; i < 5; i++) { await clear(); r = await fn(); if (r?.ok || !/minigame/.test(r?.reason || '')) return r; } return r; };
const interact = (o) => retry(() => T((o) => window.__test.interact(o), o));
const enter = (r) => retry(() => T((r) => window.__test.enterRoom(r), r));
const log = (...a) => console.log(...a);
const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png` });
const tiles = () => T(() => ({ mg: window.__test.minigame.which?.()?.type, title: document.querySelector('.signin-title')?.textContent,
    tiles: [...document.querySelectorAll('.signin-tile[data-username]')].map(t => `${t.dataset.username}[${[...t.querySelectorAll('.signin-tag')].map(x => x.textContent)}]`),
    other: !!document.querySelector('.signin-other'), msg: document.querySelector('#signin-message')?.textContent, pwLen: document.querySelector('#password-field')?.value.length ?? null }));

if (MODE === 'A') {

    log('panel', JSON.stringify(await interact('p3_patch_panel')).slice(0, 160)); await sleep(1500);
    const r = await T(async () => {
        const ports = [3, 7, 9, 12]; const out = [];
        for (const p of ports) { document.querySelector(`[data-port="${p}"]`)?.click(); await new Promise(r => setTimeout(r, 60)); out.push(document.querySelectorAll('.game-confirm-overlay').length); }
        return { overlaysAfterEachClick: out, msg: document.querySelector('.game-confirm-message')?.textContent?.slice(0, 120) };
    });
    log('rapid clicks:', JSON.stringify(r)); await sleep(500); await shot('A-one-confirm');
    log('open overlays', await T(() => document.querySelectorAll('.game-confirm-overlay').length));
    log('confirm:', JSON.stringify(await T(() => window.__test.dismissBlockingUi('Plug it in')))); await sleep(2500);
    log('after:', JSON.stringify(await T(() => ({ overlays: document.querySelectorAll('.game-confirm-overlay').length, fh: window.__test.access.footholds().map(f => f.id), g: ['network_port_planted', 'voice_port_planted', 'guest_port_planted'].map(k => k + '=' + window.gameState?.globalVariables?.[k]) }))));
    await shot('A-after-confirm');
}
if (MODE === 'B' || MODE === 'B0') {
    log('hot desk', JSON.stringify(await interact('hot_desk_pc')).slice(0, 200));
    await sleep(2500); log('tiles', JSON.stringify(await tiles())); await shot(`${MODE}-hotdesk-signin`);
    if (MODE === 'B') {
        const c = await T(() => { const el = document.querySelector('.signin-tile[data-username="c.hampshire"]'); el?.click(); return !!el; });
        await sleep(600); log('chose c.hampshire', c, JSON.stringify(await tiles())); await shot('B-tile-chosen');
        const net = []; page.on('request', rq => { if (/capture_secrets|login_accounts/.test(rq.url())) net.push(rq.method() + ' ' + rq.url().slice(-40)); });
        await T(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Sign in'); b?.click(); });
        await sleep(3000); log('after submit', JSON.stringify(await T(() => ({ mg: window.__test.minigame.which?.()?.type, sessions: window.__test.access.sessions?.(), msg: document.querySelector('#signin-message')?.textContent }))));
        await shot('B-signed-in');
    }
}
if (MODE === 'C') {
    log('inv', JSON.stringify(await T(() => window.__test.getState().inventory.map(i => i.id)))); log('tablet', JSON.stringify(await T(() => window.__test.openInventoryItem('captures_terminal'))).slice(0, 160)); await sleep(2500);
    const q = () => T(() => { const l = document.querySelector('.lpb-captures-list, [class*=captures-list]'); const rows = [...document.querySelectorAll('.lpb-captures-row')];
        const cue = document.querySelector('.lpb-captures-more'); const lst = cue?.previousElementSibling;
        return { rows: rows.map(r => r.textContent.replace(/\s+/g, ' ').slice(0, 50)), cueHidden: cue ? cue.hidden : null, cueText: cue?.textContent, list: lst ? [lst.className, lst.scrollHeight, lst.clientHeight, lst.scrollTop] : null }; });
    log('top', JSON.stringify(await q())); await shot('C-top-' + (process.env.VP || 'default'));
    await T(() => { const cue = document.querySelector('.lpb-captures-more'); const l = cue?.previousElementSibling; if (l) l.scrollTop = l.scrollHeight; });
    await sleep(500); log('end', JSON.stringify(await q())); await shot('C-end-' + (process.env.VP || 'default'));
}
log('pageerrors', JSON.stringify(errs));
} finally { await browser.close(); }
