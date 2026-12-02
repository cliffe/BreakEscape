import fs from 'node:fs';
import { chromium } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/playwright/index.mjs';
const [gid, port, out] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(out, { recursive: true });
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
let ready = false;
for (let i = 0; i < 120 && !ready; i++) {
  await sleep(3000);
  if (i % 4 === 3) await page.keyboard.press('Space').catch(() => {});
  ready = await page.evaluate(() => !!(window.gameScenario && window.rooms && window.__test && window.player?.body)).catch(() => false);
}
console.log('ready', ready);
const which = () => page.evaluate(() => { const w = window.__test.minigame.which?.() ?? null; return w && typeof w === 'object' ? w.id : w; }).catch(() => null);
let w = null;
for (let i = 0; i < 120; i++) {
  w = await which();
  if (w === 'inbox-triage' && await page.$('.tri-brief')) break;
  if (w === 'title-screen') { await page.keyboard.press('Space').catch(() => {}); await sleep(1500); continue; }
  if (w === 'notes') { await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(1500); continue; }
  if (w === null && i > 2 && i % 4 === 0) { await page.evaluate(() => window.__test.interact('training_kiosk')).catch(() => {}); await sleep(2000); continue; }
  const sbx = await page.$('.epr-sbx-confirm');
  if (sbx) { await page.click('.epr-sbx-option-label').catch(() => {}); await sleep(300); await page.click('.epr-sbx-confirm').catch(() => {}); await sleep(900); continue; }
  let clicked = false;
  for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-pst-land']) {
    if (await page.$(s)) { await page.click(s).catch(() => {}); await sleep(900); clicked = true; break; }
  }
  if (!clicked) await sleep(1200);
}
console.log('which', w);
await sleep(1500);
const ts = await page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
console.log('briefText', await page.evaluate(() => document.querySelector('.tri-brief')?.innerText.replace(/\\n+/g,' | ') ?? ''));
await page.screenshot({ path: `${out}/ca08_defend_brief.png` });
await browser.close();
