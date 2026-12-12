import { createRequire } from 'node:module';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/p-9-2-h/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port, out] = process.argv.slice(2);
const b = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await b.newPage({ viewport: { width: 1200, height: 800 } });
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.wifiPanel, null, { timeout: 90000 });
await page.waitForTimeout(2000);
for (let i = 0; i < 20; i++) {
  const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
  if (!mg) break;
  if (mg === 'person-chat' || mg === 'title-screen') await page.keyboard.press('Space');
  await page.evaluate(() => { try { window.__test.minigame.close(); } catch (e) {} });
  await page.waitForTimeout(500);
}
console.log('room', await page.evaluate(async () => { if (window.currentPlayerRoom !== 'cafe') { try { await window.__test.enterRoom('cafe'); } catch (e) {} } window.gameState.globalVariables.ca20_cafe_open = true; for (const s of Object.values(window.rooms.cafe.objects)) if (s.scenarioData?.wifiAp) s.visible = true; const r=window.rooms.cafe; return JSON.stringify(Object.values(r?.objects||{}).filter(s=>s.scenarioData?.wifiAp).map(s=>[s.scenarioData.id,s.visible,s.scenarioData.revealOnGlobal])) + Object.keys(r?.objects||{}).length + ' ' + window.currentPlayerRoom + ' aps=' + window.wifiPanel.inRange().length; }));
await page.evaluate(() => window.wifiPanel.open({ extraRows: [{ id: 'hotspot', ssid: 'Work phone hotspot', signal: 3, setGlobal: 'ca20_hotspot_used' }] }, { objectId: 'player_laptop' }));
await page.waitForSelector('.wifi-panel-row', { timeout: 10000 });
await page.waitForTimeout(800);
console.log(await page.evaluate(() => [...document.querySelectorAll('.wifi-panel-row')].map(r => [r.querySelector('.tri-wifi-ssid').textContent, getComputedStyle(r.querySelector('.tri-wifi-ssid')).color, getComputedStyle(r.querySelector('.tri-wifi-signal-word')).color, getComputedStyle(r).backgroundColor].join(' | ')).join('\n')));
const box = await page.locator('.wifi-panel').boundingBox();
await page.screenshot({ path: out, clip: { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 } });
await b.close();
