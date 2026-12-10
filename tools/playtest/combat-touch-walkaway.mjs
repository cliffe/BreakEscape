// Phone-viewport proof (combat slice 6): with the eh_lodge crowd chasing, hold one finger on the floor away from the nearest chaser (hold-to-walk, game.js
// pointerdown/startHoldWalk) and record the gap to every chaser, the player's HP and the swings that landed. Real CDP touch events, never a bridge move.
//   node tools/playtest/combat-touch-walkaway.mjs --port 3743 --game <id> [--ids a,b,c] [--ms 10000] [--out file]
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const port = arg('port'), game = arg('game'), out = arg('out');
const ids = arg('ids', 'ded_l_robed_doorman_1,ded_l_robed_doorman_2,ded_l_robed_figure_1,ded_l_robed_figure_2').split(',');
const ms = Number(arg('ms', '10000'));
if (!port || !game) { console.error('usage: --port --game [--ids] [--ms] [--out]'); process.exit(2); }
if ([3000, 3001, 3085, 3086, 3098, 3099, 3742, 3744].includes(Number(port))) process.exit(2);
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');
const cache = join(process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache/ms-playwright'));
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const exe = process.env.PLAYWRIGHT_EXEC || join(cache, shell, readdirSync(join(cache, shell)).find((d) => existsSync(join(cache, shell, d, 'chrome-headless-shell'))), 'chrome-headless-shell');
const browser = await chromium.launch({ headless: true, executablePath: exe });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const cdp = await page.context().newCDPSession(page);
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
let result = {};
try {
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${game}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test?.combat && window.player?.body, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  for (let i = 0; i < 12; i++) {
    const open = await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null);
    if (!open) { await page.waitForTimeout(1000); if (!(await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null))) break; continue; }
    await page.keyboard.press('Escape'); await page.waitForTimeout(1000);
  }
  await page.evaluate(() => window.__test.throttleFps(20));
  await page.evaluate((l) => { window.applyActions([{ type: 'reveal_hostiles', npcs: l }]); }, ids);
  await page.waitForTimeout(1500);
  const speeds = await page.evaluate((l) => l.map((id) => [id, window.npcHostileSystem?.getState?.(id)?.config?.chaseSpeed ?? window.npcHostileSystem?.getState?.(id)?.chaseSpeed ?? null]), ids);
  // let them close on the player first: stand still until the nearest is inside 70 px (or 8 s)
  const snap = () => page.evaluate((l) => {
    const pl = window.player; const rows = [];
    for (const id of l) { let sp = null; for (const r of Object.values(window.rooms || {})) { const s = (r.npcSprites || []).find((x) => x && x.npcId === id && !x.destroyed); if (s) { sp = s; break; } } const st = window.npcHostileSystem?.getState?.(id); rows.push({ id, x: sp?.x, y: sp?.y, d: sp ? Math.round(Math.hypot(sp.x - pl.x, sp.y - pl.y)) : null, ko: !!st?.isKO, rec: window.npcCombat?.attackRecord?.(id)?.phase ?? null }); }
    const cam = window.game.cameras.main; const c = document.querySelector('#game-container canvas') || window.game.sys.game.canvas; const rc = c.getBoundingClientRect();
    return { px: pl.x, py: pl.y, hp: window.playerHealth?.getHP?.(), rows, cam: { x: cam.worldView.x, y: cam.worldView.y, zoom: cam.zoom, w: cam.width, h: cam.height }, rc: { l: rc.left, t: rc.top, w: rc.width, h: rc.height } };
  }, ids);
  const toScreen = (s, wx, wy) => ({ x: s.rc.l + ((wx - s.cam.x) * s.cam.zoom) * (s.rc.w / s.cam.w), y: s.rc.t + ((wy - s.cam.y) * s.cam.zoom) * (s.rc.h / s.cam.h) });
  let s0 = await snap();
  const CENTRE = { x: s0.px, y: s0.py }; // the new-game start is the room's middle
  const near0 = Math.min(...s0.rows.map((r) => r.d ?? 1e9));
  const t0 = Date.now(); const samples = []; let touching = false; let aim = null; let minGap = 1e9; const hp0 = s0.hp;
  while (Date.now() - t0 < ms) {
    const s = await snap();
    const live = s.rows.filter((r) => r.d != null && !r.ko);
    const nearest = live.sort((a, b) => a.d - b.d)[0];
    if (nearest) {
      // aim 220 px beyond the player along the line away from the nearest chaser, clamped to the room's visible area
      // the player steers like a person: away from the nearest chaser, bent toward the room's middle so the walk circles instead of ending in a wall
      const dx = s.px - nearest.x, dy = s.py - nearest.y, len = Math.hypot(dx, dy) || 1;
      const cx = CENTRE.x - s.px, cy = CENTRE.y - s.py, cl = Math.hypot(cx, cy) || 1;
      const k = Math.min(1, cl / 220); // pull grows with distance from the middle
      let ax = dx / len + (cx / cl) * k * 1.2, ay = dy / len + (cy / cl) * k * 1.2; const al = Math.hypot(ax, ay) || 1;
      const wx = s.px + (ax / al) * 220, wy = s.py + (ay / al) * 220;
      const p = toScreen(s, wx, wy);
      p.x = Math.max(s.rc.l + 10, Math.min(s.rc.l + s.rc.w - 10, p.x)); p.y = Math.max(s.rc.t + 10, Math.min(s.rc.t + s.rc.h - 10, p.y));
      if (!touching) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }); touching = true; }
      else await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y }] });
      aim = p;
      minGap = Math.min(minGap, nearest.d);
    }
    samples.push({ t: Date.now() - t0, px: Math.round(s.px), py: Math.round(s.py), hp: s.hp, nearest: nearest?.id ?? null, gap: nearest?.d ?? null, phases: s.rows.map((r) => r.rec) });
    await page.waitForTimeout(250);
  }
  if (touching) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const sEnd = await snap();
  const gaps = samples.filter((x) => x.gap != null).map((x) => x.gap);
  result = { port: Number(port), game, viewport: '390x844 touch', ids, chaseSpeeds: speeds, startGap: near0, endGap: gaps[gaps.length - 1], minGap, maxGap: Math.max(...gaps), moved: Math.round(Math.hypot(sEnd.px - s0.px, sEnd.py - s0.py)), hpStart: hp0, hpEnd: sEnd.hp, damage: (hp0 ?? 0) - (sEnd.hp ?? 0), swingsStarted: samples.filter((x) => x.phases.some((p) => p === 'windup')).length, samples };
} finally { await browser.close(); }
console.log(JSON.stringify({ ...result, samples: undefined }));
if (out) writeFileSync(out, JSON.stringify(result, null, 1) + '\n');
