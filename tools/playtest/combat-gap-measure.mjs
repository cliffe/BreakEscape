// Measures, live, the door-gap rects (interaction-walls doorGapRects) against the room floor, for every door of the current
// room (combat slice 5 R1 m5): for each door, the floor depth the rect covers on the room side, with pad 0 and pad 8.
//   node tools/playtest/combat-gap-measure.mjs --port 3743 --game ID --out file.json
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const port = arg('port'), gameId = arg('game'), out = arg('out');
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');
const cache = join(process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache/ms-playwright'));
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const exe = process.env.PLAYWRIGHT_EXEC || join(cache, shell, readdirSync(join(cache, shell)).find((d) => existsSync(join(cache, shell, d, 'chrome-headless-shell'))), 'chrome-headless-shell');
const browser = await chromium.launch({ headless: true, executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gameId}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.player?.body, null, { timeout: 120000 });
await page.waitForTimeout(3000);
const res = await page.evaluate(async () => {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /systems\/interaction-walls\.js/.test(n)) || '/break_escape/js/systems/interaction-walls.js';
  const W = await import(url);
  const dg = await import(url.replace('interaction-walls.js', 'doors.js'));
  const rows = [];
  for (const rid of Object.keys(window.gameScenario.rooms)) {
    const pos = window.roomPositions?.[rid], dims = window.roomDimensions?.[rid];
    if (!pos || !dims) continue;
    const doors = dg.calculateDoorPositionsForRoom(rid, pos, dims, window.gameScenario.rooms[rid].connections || {}, window.roomPositions, window.roomDimensions, window.gameScenario);
    const gaps0 = W.doorGapRects(rid, 0);
    const floorTop = pos.y + 64, floorBottom = pos.y + dims.heightPx - 10, floorLeft = pos.x + 34, floorRight = pos.x + dims.widthPx - 34;
    doors.forEach((d, i) => {
      const g = gaps0[i];
      // floor depth the live rect covers on the room side, and the same for the rect before the fix (door centre +- the wall, no reach)
      const live = { north: g.bottom - floorTop, south: floorBottom - g.top, east: floorRight - g.left, west: g.right - floorLeft }[d.direction];
      const oldRect = { north: (d.y + 32) - floorTop, south: floorBottom - (d.y - 32), east: floorRight - (d.x - 32), west: (d.x + 32) - floorLeft }[d.direction];
      // probe points: 16 px into the floor in front of the door centre; is it inside a live gap?
      const pt = { north: [d.x, floorTop + 16], south: [d.x, floorBottom - 16], east: [floorRight - 16, d.y], west: [floorLeft + 16, d.y] }[d.direction];
      const inside = W.inAnyRect ? null : (g.left <= pt[0] && pt[0] <= g.right && g.top <= pt[1] && pt[1] <= g.bottom);
      rows.push({ room: rid, dir: d.direction, door: [d.x, d.y], floorCoverBefore: Math.round(oldRect), floorCoverAfter: Math.round(live), pointInFront: pt, pointInsideAfter: inside });
    });
  }
  return { current: window.currentPlayerRoom, rows };
});
if (out) writeFileSync(out, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res).slice(0, 3000));
await browser.close();
