// Shared launcher for the CA0 live proofs: headless Chromium, tutorial declined, resume skipped, physics throttled to 20 fps.
// Node 24 (~/.cache/ms-playwright-go/1.57.0/node). Playwright comes from the main checkout's node_modules.
import fs from 'node:fs';
import { chromium } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/playwright/index.mjs';
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function launch(gid, port, out, { fps = 20, setup = null, width = 1280, height = 800, keepRinger = false } = {}) {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: EXEC });
  const page = await browser.newPage({ viewport: { width, height } });
  const log = [], errs = [], posts = [];
  page.on('console', m => { const t = m.text(); log.push(`${Date.now()} [${m.type()}] ${t.slice(0, 300)}`); });
  page.on('pageerror', e => { errs.push(String(e).slice(0, 300)); log.push('[pageerror] ' + String(e).slice(0, 300)); });
  page.on('request', r => { if (r.method() === 'POST') posts.push({ t: Date.now(), url: r.url().replace(/^https?:\/\/[^/]+/, ''), body: (r.postData() || '').slice(0, 200) }); });
  const imgs = []; // character/portrait image responses: url path + HTTP status
  page.on('response', r => { const u = r.url(); if (/\/assets\/characters\//.test(u)) imgs.push({ url: u.replace(/^https?:\/\/[^/]+/, ''), status: r.status() }); });
  if (setup) await setup(page);
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  // A fresh game opens on the title card, which closes on a Space/Enter/click once the prompt shows. Press Space for it (no-op otherwise).
  for (let t = 0; t < 360; t++) {
    const shown = await page.evaluate(() => { const p = document.querySelector('.title-screen-prompt'); return !!p && getComputedStyle(p).visibility !== 'hidden'; }).catch(() => false);
    if (shown) { await page.keyboard.press('Space'); await sleep(1500); break; }
    await sleep(500);
  }
  await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body, null, { timeout: 300000 });
  await sleep(2500);
  for (let i = 0; i < 6; i++) { // clear title/brief/ringer
    const s = await page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    if (!keepRinger) await page.evaluate(() => { try { window.phoneRinger?.close?.(); } catch (_) {} });  // close() shuts the ringer for good: later ring offers are refused
    if (s?.blockingUi) { await page.evaluate(b => window.__test.dismissBlockingUi(/tutorial/i.test((b.classes || '') + b.text) ? 'figure it out' : null), s.blockingUi).catch(() => {}); await sleep(700); continue; }
    if (s?.activeMinigame) { await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(700); continue; }
    break;
  }
  // No Escape press here: it opens the pause menu (game-menu-overlay) and freezes every NPC. Close the menu if it is up.
  await page.evaluate(() => { const o = document.getElementById('game-menu-overlay'); if (o?.classList.contains('visible')) o.querySelector('button')?.click(); });
  await sleep(500);
  const thr = await page.evaluate(f => window.__test.throttleFps(f), fps);
  return { browser, page, log, errs, posts, imgs, thr, out, shot: async n => { const f = `${out}/${n}.png`; await page.screenshot({ path: f }); return f; },
    save: (name, obj) => fs.writeFileSync(`${out}/${name}`, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 1)) };
}
