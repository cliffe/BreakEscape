// (vestry variant) : with the eh_lodge crowd chasing, a finger held on the screen walks the player (hold-to-walk, game.js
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
const mode = arg('mode', 'arrive'); // arrive: reveal the crowd the moment the player is in the undercroft, then walk back west. mid: walk to --mid tiles first, reveal, then walk back
const ids = arg('ids', 'ded_l_robed_doorman_1,ded_l_robed_doorman_2,ded_l_robed_figure_1,ded_l_robed_figure_2').split(',');
const ms = Number(arg('ms', '25000'));
const afterMs = Number(arg('after', '4000'));
const startTiles = null; const aimDoorCentre = process.argv.includes('--aim-door-centre'); // reproduces the pin: the finger on the door's own centre puts the sprite, not its feet, on the doorway row
const midTiles = arg('mid', '7,3');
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
  const roomPos = (id) => page.evaluate((i) => { const r = window.rooms[i]; if (!r) return null; const p = r.position || { x: r.worldX, y: r.worldY }; return { x: p.x, y: p.y }; }, id);
  const pre = { room: await page.evaluate(() => window.currentPlayerRoom), vestry: await roomPos('lodge_vestry'), under: await roomPos('lodge_undercroft'), loaded: await page.evaluate(() => Object.keys(window.rooms)) };
  const doors = await page.evaluate(() => Object.entries(window.rooms).flatMap(([rid, r]) => (r.doorSprites || []).map((d) => ({ rid, dir: d.doorProperties?.direction, x: d.x, y: d.y, open: d.doorProperties?.open, locked: d.doorProperties?.locked, connected: d.doorProperties?.connectedRoom }))));
  const snap = () => page.evaluate((l) => {
    const pl = window.player; const rows = [];
    for (const id of l) { let sp = null; let rid = null; for (const [k, r] of Object.entries(window.rooms || {})) { const s = (r.npcSprites || []).find((x) => x && x.npcId === id && x.active); if (s) { sp = s; rid = k; break; } } const st = window.npcHostileSystem?.getState?.(id); rows.push({ id, rid, x: sp?.x, y: sp?.y, d: sp ? Math.round(Math.hypot(sp.x - pl.x, sp.y - pl.y)) : null, ko: !!st?.isKO, rec: window.npcCombat?.attackRecord?.(id)?.phase ?? null, beh: window.npcBehaviorManager?.getBehavior?.(id)?.currentState ?? null }); }
    const cam = window.game.cameras.main; const c = document.querySelector('#game-container canvas') || window.game.sys.game.canvas; const rc = c.getBoundingClientRect();
    return { room: window.currentPlayerRoom, px: pl.x, py: pl.y, hp: window.playerHealth?.getHP?.(), rows, cam: { x: cam.worldView.x, y: cam.worldView.y, zoom: cam.zoom, w: cam.width, h: cam.height }, rc: { l: rc.left, t: rc.top, w: rc.width, h: rc.height } };
  }, ids);
  const toScreen = (s, wx, wy) => ({ x: s.rc.l + ((wx - s.cam.x) * s.cam.zoom) * (s.rc.w / s.cam.w), y: s.rc.t + ((wy - s.cam.y) * s.cam.zoom) * (s.rc.h / s.cam.h) });
  let touching = false;
  const hold = async (s, wx, wy) => {
    const dx = wx - s.px, dy = wy - s.py, len = Math.hypot(dx, dy) || 1; const tx = s.px + (dx / len) * 160, ty = s.py + (dy / len) * 160; // a fixed 160 px ahead so the screen clamp never bends it
    const p = toScreen(s, tx, ty);
    p.x = Math.max(s.rc.l + 10, Math.min(s.rc.l + s.rc.w - 10, p.x)); p.y = Math.max(s.rc.t + 10, Math.min(s.rc.t + s.rc.h - 10, p.y));
    if (!touching) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }); touching = true; }
    else await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y }] });
  };
  const release = async () => { if (touching) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); touching = false; } };
  let U = pre.under; const V = pre.vestry;
  const doorE = doors.find((d) => d.rid === 'lodge_vestry' && d.dir === 'east');
  const tap = async (wx, wy) => { const sn = await snap(); const p = toScreen(sn, wx, wy); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }); await page.waitForTimeout(80); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const log = []; const t0 = Date.now(); const stamp = (note) => log.push({ t: Date.now() - t0, note });
  // Phase A: east through the vestry door into the undercroft, finger held toward a point beyond the door (real touch)
  const feetOff = aimDoorCentre ? 0 : await page.evaluate(() => { const b = window.player.body; return (b.y + b.height / 2) - window.player.y; }); // sprite centre to feet centre: the doorway is 32 px tall and the body 10, so the FEET have to be on the door row
  pre.feetOff = feetOff;
  const eastTarget = doorE ? { x: doorE.x + 60, y: doorE.y - feetOff } : { x: U.x + 64, y: U.y + 80 };
  let s = await snap(); let tA = Date.now();
  // walk up to the door, release, and tap the door itself (the game's own door-opening input; walking into a closed door does not open it)
  while (doorE && s.px < doorE.x - 36 && Date.now() - tA < 15000) { await hold(s, eastTarget.x, eastTarget.y); await page.waitForTimeout(150); s = await snap(); }
  await release(); await page.waitForTimeout(300);
  if (doorE) { await tap(doorE.x, doorE.y); stamp('tapped east door'); await page.waitForTimeout(1500); s = await snap(); stamp(`after tap room=${s.room}`); }
  tA = Date.now();
  while (s.room !== 'lodge_undercroft' && Date.now() - tA < 20000) { await hold(s, eastTarget.x, eastTarget.y); await page.waitForTimeout(200); s = await snap(); }
  stamp(`phase A end room=${s.room} px=${Math.round(s.px)} py=${Math.round(s.py)}`);
  U = await roomPos('lodge_undercroft'); pre.underAfter = U; if (!U) { console.log(JSON.stringify({ log, pre, doors, s })); await browser.close(); process.exit(1); }
  const doors2 = await page.evaluate(() => Object.entries(window.rooms).flatMap(([rid, r]) => (r.doorSprites || []).map((d) => ({ rid, dir: d.doorProperties?.direction, x: d.x, y: d.y, open: d.doorProperties?.open, locked: d.doorProperties?.locked }))));
  const doorW = doors2.find((d) => d.rid === 'lodge_undercroft' && d.dir === 'west'); pre.doorW = doorW;
  // let the player get a little way in, then optionally on to --mid
  const target2 = mode === 'mid' ? midTiles.split(',').map(Number) : null;
  tA = Date.now();
  const inwardX = U.x + (target2 ? target2[0] * 32 : 40);
  while (s.px < inwardX && Date.now() - tA < 8000) { await hold(s, U.x + (target2 ? target2[0] * 32 : 80), U.y + (target2 ? target2[1] * 32 : 80)); await page.waitForTimeout(150); s = await snap(); }
  await release();
  stamp(`phase A2 end px=${Math.round(s.px)} py=${Math.round(s.py)}`);
  await page.evaluate((l) => { window.applyActions([{ type: 'reveal_hostiles', npcs: l }]); }, ids);
  const speeds = await page.evaluate((l) => l.map((id) => [id, window.npcBehaviorManager?.getBehavior?.(id)?.config?.hostile?.chaseSpeed ?? null]), ids);
  const leash = await page.evaluate((l) => l.map((id) => [id, window.npcBehaviorManager?.getBehavior?.(id)?.config?.hostile?.leash ?? null]), ids);
  if (mode === 'mid') { const tm = Date.now(); while (Date.now() - tm < 3500) { s = await snap(); await page.waitForTimeout(250); } } else await page.waitForTimeout(300);
  // Phase B: finger held toward the west door (under pressure), until the player is in the vestry, then keep sampling
  s = await snap();
  const s0 = s; const hp0 = s0.hp; const startGap = Math.min(...s0.rows.map((r) => r.d ?? 1e9));
  const westTarget = doorE ? { x: doorE.x - 60, y: doorE.y - feetOff } : { x: U.x - 40, y: U.y + 80 - feetOff }; // the east door of the vestry is the same sprite as the undercroft's west door
  const samples = []; let inVestryAt = null; let minGap = 1e9; let lastHp = hp0; let hpDrops = 0; const tB = Date.now();
  while (Date.now() - tB < ms) {
    s = await snap();
    const live = s.rows.filter((r) => r.d != null && !r.ko).sort((a, b) => a.d - b.d); const nearest = live[0];
    const inVestry = s.room === 'lodge_vestry';
    if (inVestry && inVestryAt == null) inVestryAt = Date.now() - tB;
    if (inVestryAt != null && Date.now() - tB > inVestryAt + afterMs) break;
    if (!inVestry || Date.now() - tB < inVestryAt + 1500) await hold(s, westTarget.x, westTarget.y); else await release();
    if (nearest && !inVestry) minGap = Math.min(minGap, nearest.d);
    if (s.hp != null && lastHp != null && s.hp < lastHp) hpDrops++; lastHp = s.hp;
    samples.push({ t: Date.now() - tB, room: s.room, px: Math.round(s.px), py: Math.round(s.py), hp: s.hp, gap: nearest?.d ?? null, rec: s.rows.map((r) => r.rec), beh: s.rows.map((r) => r.beh), chasers: s.rows.map((r) => [r.rid, Math.round(r.x), Math.round(r.y)]) });
    await page.waitForTimeout(250);
  }
  await release();
  const sEnd = await snap();
  const doorState = await page.evaluate(() => Object.values(window.rooms).flatMap((r) => (r.doorSprites || []).filter((d) => ['east', 'west'].includes(d.doorProperties?.direction)).map((d) => ({ x: d.x, y: d.y, active: d.active, open: d.doorProperties.open, locked: d.doorProperties.locked }))));
  const inV = samples.filter((x) => x.room === 'lodge_vestry');
  result = { port: Number(port), game, mode, viewport: '390x844 touch', ids, chaseSpeeds: speeds, leash, pre, doors, log, startGap, minGapBeforeVestry: minGap, moved: Math.round(Math.hypot(sEnd.px - s0.px, sEnd.py - s0.py)), hpStart: hp0, hpEnd: sEnd.hp, damage: (hp0 ?? 0) - (sEnd.hp ?? 0), hpDrops, reachedVestryAtMs: inVestryAt, finalRoom: sEnd.room, chasersAtVestryEntry: inV.length ? inV[0].chasers : null, chasersAtEnd: samples.length ? samples[samples.length - 1].chasers : null, chaserBehaviourAtEnd: sEnd.rows.map((r) => [r.id, r.rid, r.beh, r.d]), doorState, samples };
} finally { await browser.close(); }
console.log(JSON.stringify({ ...result, samples: undefined }));
if (out) writeFileSync(out, JSON.stringify(result, null, 1) + '\n');
