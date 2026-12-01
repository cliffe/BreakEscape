import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/p-9-2-h/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port, jsonPath] = process.argv.slice(2);
const want = Object.keys(JSON.parse(fs.readFileSync(jsonPath)).frames);
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
page.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text().slice(0, 200)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const r = await page.evaluate((want) => {
  const g = window.game; const t = g.textures;
  if (!t.exists('len')) return { exists: false, keys: t.getTextureKeys().filter(k => /len|okafor/i.test(k)) };
  const names = t.get('len').getFrameNames();
  const w = new Set(want); const n = new Set(names);
  return { exists: true, count: names.length, missing: want.filter(x => !n.has(x)), extra: names.filter(x => !w.has(x) && x !== '__BASE'),
    anims: g.anims.anims.keys ? [...g.anims.anims.keys()].filter(k => k.startsWith('len')).length : null };
}, want);
console.log(JSON.stringify(r)); console.log('errors:', JSON.stringify(errs));
await browser.close();
