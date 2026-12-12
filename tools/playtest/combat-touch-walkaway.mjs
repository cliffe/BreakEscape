// Phone-viewport proof (combat slice 6, redone in R2): with the eh_lodge crowd chasing, a finger held on the screen walks the player (hold-to-walk, game.js
// pointerdown/startHoldWalk) and the proof records the gap to every chaser, the player's HP and the swings that landed. Real CDP touch events, never a bridge move.
//
// Modes
//   door   (default) the real way out: the finger is held on the west door the whole time (a fixed world point, no steering around the chasers). Once the
//          player is in the vestry the proof keeps sampling for --after ms to show the chase is given up (leash: the chasers stay in the undercroft).
//   corner  the bad route: the finger is held straight away from the nearest chaser until the player is cornered, with the block key (Q) held throughout.
//
//   node tools/playtest/combat-touch-walkaway.mjs --port 3743 --game <id> [--mode door|corner] [--ids a,b,c] [--start x,y] [--ms 15000] [--after 4000] [--out file]
//
// The chase speed is read from the behaviour config the engine chases with (npcBehaviorManager.getBehavior(id).config.hostile.chaseSpeed). --start x,y (room
// tiles) places the player before the reveal, so the chase starts out of attack range; nothing steers after that.
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const port = arg('port'), game = arg('game'), out = arg('out');
const mode = arg('mode', 'door');
const ids = arg('ids', 'ded_l_robed_doorman_1,ded_l_robed_doorman_2,ded_l_robed_figure_1,ded_l_robed_figure_2').split(',');
const ms = Number(arg('ms', '15000'));
const afterMs = Number(arg('after', '4000'));
const startTiles = arg('start', null);
if (!port || !game) { console.error('usage: --port --game [--mode door|corner] [--ids] [--start x,y] [--ms] [--after] [--out]'); process.exit(2); }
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
  const geo = await page.evaluate(() => {
    const r = window.rooms.lodge_undercroft; const p = r.position || { x: r.worldX, y: r.worldY };
    return { ox: p.x, oy: p.y, px: window.player.x, py: window.player.y };
  });
  if (startTiles) {
    const [tx, ty] = startTiles.split(',').map(Number);
    await page.evaluate(([x, y]) => { window.player.setPosition(x, y); window.player.body?.reset?.(x, y); }, [geo.ox + tx * 32, geo.oy + ty * 32]);
    await page.waitForTimeout(500);
  }
  // new-game --start-room skips the way in, so the west door is still locked; a player who walked down the stair has opened it. Open it the engine's own way.
  await page.evaluate(() => { const d = window.rooms.lodge_undercroft.doorSprites.find((x) => x.doorProperties?.direction === 'west'); if (d) window.unlockDoor(d); });
  await page.waitForTimeout(1500);
  await page.evaluate((l) => { window.applyActions([{ type: 'reveal_hostiles', npcs: l }]); }, ids);
  await page.waitForTimeout(300);
  const speeds = await page.evaluate((l) => l.map((id) => [id, window.npcBehaviorManager?.getBehavior?.(id)?.config?.hostile?.chaseSpeed ?? null]), ids);
  const snap = () => page.evaluate((l) => {
    const pl = window.player; const rows = [];
    for (const id of l) { let sp = null; for (const r of Object.values(window.rooms || {})) { const s = (r.npcSprites || []).find((x) => x && x.npcId === id && x.active); if (s) { sp = s; break; } } const st = window.npcHostileSystem?.getState?.(id); rows.push({ id, x: sp?.x, y: sp?.y, d: sp ? Math.round(Math.hypot(sp.x - pl.x, sp.y - pl.y)) : null, ko: !!st?.isKO, rec: window.npcCombat?.attackRecord?.(id)?.phase ?? null }); }
    const cam = window.game.cameras.main; const c = document.querySelector('#game-container canvas') || window.game.sys.game.canvas; const rc = c.getBoundingClientRect();
    return { px: pl.x, py: pl.y, hp: window.playerHealth?.getHP?.(), rows, cam: { x: cam.worldView.x, y: cam.worldView.y, zoom: cam.zoom, w: cam.width, h: cam.height }, rc: { l: rc.left, t: rc.top, w: rc.width, h: rc.height } };
  }, ids);
  const toScreen = (s, wx, wy) => ({ x: s.rc.l + ((wx - s.cam.x) * s.cam.zoom) * (s.rc.w / s.cam.w), y: s.rc.t + ((wy - s.cam.y) * s.cam.zoom) * (s.rc.h / s.cam.h) });
  const s0 = await snap();
  const startGap = Math.min(...s0.rows.map((r) => r.d ?? 1e9));
  const door = { x: geo.ox - 40, y: geo.oy + 2.5 * 32 }, doorSprite = { x: geo.ox + 16, y: geo.oy + 2.5 * 32 }; // the west door: the room's west edge at tile row 2.5, a little beyond so the finger stays on the vestry side
  const t0 = Date.now(); const samples = []; let touching = false; let minGap = 1e9; const hp0 = s0.hp; let inVestryAt = null; let lastHp = hp0; let hpDrops = 0;
  let qDown = false;
  while (Date.now() - t0 < ms) {
    const s = await snap();
    const live = s.rows.filter((r) => r.d != null && !r.ko).sort((a, b) => a.d - b.d);
    const nearest = live[0];
    const inVestry = s.px < geo.ox;
    if (inVestry && inVestryAt == null) inVestryAt = Date.now() - t0;
    if (inVestryAt != null && Date.now() - t0 > inVestryAt + afterMs) break;
    if (mode === 'corner' && !qDown && nearest && nearest.d < 170) { await page.keyboard.down('q'); qDown = true; } // block held from the moment they close in
    let wx, wy;
    if (mode === 'door') { const dx = door.x - s.px, dy = door.y - s.py, len = Math.hypot(dx, dy) || 1; wx = s.px + (dx / len) * 160; wy = s.py + (dy / len) * 160; } // always the direction of the door, a fixed 160 px ahead so the screen clamp never bends it
    else if (nearest) { const dx = s.px - nearest.x, dy = s.py - nearest.y, len = Math.hypot(dx, dy) || 1; wx = s.px + (dx / len) * 220; wy = s.py + (dy / len) * 220; }
    if (wx != null) {
      const p = toScreen(s, wx, wy);
      p.x = Math.max(s.rc.l + 10, Math.min(s.rc.l + s.rc.w - 10, p.x)); p.y = Math.max(s.rc.t + 10, Math.min(s.rc.t + s.rc.h - 10, p.y));
      if (!touching) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }); touching = true; }
      else await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y }] });
    }
    if (nearest && !inVestry) minGap = Math.min(minGap, nearest.d);
    if (s.hp != null && lastHp != null && s.hp < lastHp) hpDrops++;
    lastHp = s.hp;
    samples.push({ t: Date.now() - t0, px: Math.round(s.px), py: Math.round(s.py), hp: s.hp, vestry: inVestry, nearest: nearest?.id ?? null, gap: nearest?.d ?? null, phases: s.rows.map((r) => r.rec), chasers: s.rows.map((r) => [Math.round(r.x), Math.round(r.y)]) });
    await page.waitForTimeout(250);
  }
  if (touching) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  if (qDown) await page.keyboard.up('q');
  const doorState = await page.evaluate(() => { const d = window.rooms.lodge_undercroft.doorSprites.find((x) => x.doorProperties?.direction === 'west'); return d ? { active: d.active, open: d.doorProperties.open, locked: d.doorProperties.locked, bodyEnabled: d.body?.enable } : null; });
  const sEnd = await snap();
  const gaps = samples.filter((x) => x.gap != null).map((x) => x.gap);
  const inV = samples.filter((x) => x.vestry);
  result = { port: Number(port), game, mode, viewport: '390x844 touch', ids, chaseSpeeds: speeds, startGap, minGapBeforeVestry: minGap, endGap: gaps[gaps.length - 1], moved: Math.round(Math.hypot(sEnd.px - s0.px, sEnd.py - s0.py)), hpStart: hp0, hpEnd: sEnd.hp, damage: (hp0 ?? 0) - (sEnd.hp ?? 0), hpDrops, windupSamples: samples.filter((x) => x.phases.some((p) => p === 'windup')).length, reachedVestryAtMs: inVestryAt, doorState, chasersAtVestryEntry: inV.length ? inV[0].chasers : null, chasersAtEnd: inV.length ? inV[inV.length - 1].chasers : null, samples };
} finally { await browser.close(); }
console.log(JSON.stringify({ ...result, samples: undefined }));
if (out) writeFileSync(out, JSON.stringify(result, null, 1) + '\n');
