// Live proof (combat slice 5, R2 m1): remove a fighter mid wind-up through the real path (window.npcRemoveFromScene, the
// ink/mapping entry that reaches NPCGameBridge.removeNpcFromScene) and show its token is free at once and unheldOpen stays 0.
//   node tools/playtest/combat-slice5c-removal-proof.mjs --port 3743 --game <id> --out <json> [--make-hostile a,b]
// Keyless server on 3700-3799; the game is one you made. Only the server-side persistence call is stubbed, so no game row is written.
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const port = arg('port'), gameId = arg('game'), out = arg('out');
const makeHostile = (arg('make-hostile', 'arena_brawler,arena_slugger') || '').split(',').filter(Boolean);
if (!port || !gameId || !out) { console.error('usage: --port N --game ID --out file'); process.exit(2); }
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');
const cache = join(process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache/ms-playwright'));
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const exe = process.env.PLAYWRIGHT_EXEC || join(cache, shell, readdirSync(join(cache, shell)).find((d) => existsSync(join(cache, shell, d, 'chrome-headless-shell'))), 'chrome-headless-shell');
const hash = (() => { try { return execFileSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD']).toString().trim(); } catch { return null; } })();
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 200)));
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gameId}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test?.combat && window.player?.body, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  for (let i = 0; i < 12; i++) { // close any opening popup, as the other probes do
    const open = await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null);
    if (!open) { await page.waitForTimeout(1000); if (!(await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null))) break; continue; }
    await page.keyboard.press('Escape'); await page.waitForTimeout(1000);
  }
  const th = await page.evaluate(() => window.__test.throttleFps?.(20));
  await page.evaluate((ids) => {
    for (const id of ids) {
      for (const r of Object.values(window.rooms || {})) for (const s of (r.npcSprites || [])) if (s && s.scene && s.npcId === id) { s.setVisible(true); s.setActive?.(true); if (s.body && !s.body.enable) s.body.enable = true; }
      window.npcBehaviorManager.getBehavior(id).setHostile(true);
    }
    if (window.RoomStateSync) window.RoomStateSync.removeNpcFromScene = async () => true; // no row write
    window.__proof = { removed: null };
    const nc = window.npcCombat;
    const iv = setInterval(() => {
      if (window.__proof.removed) return clearInterval(iv);
      for (const [id, rec] of nc.attacks) {
        if (rec.kind === 'melee' && rec.phase === 'windup' && nc.attackTokens.holds(id)) {
          const sprite = window.npcManager.getNPC(id)?._sprite || window.npcManager.getNPC(id)?.sprite || Object.values(window.rooms).flatMap((r) => r.npcSprites || []).find((s) => s.npcId === id);
          const before = { id, phase: rec.phase, holders: [...nc.attackTokens.holders], hasRecord: nc.attacks.has(id), spriteAlive: !!sprite && !!sprite.active && !!sprite.scene, at: nc.sceneNow() };
          const p = window.npcRemoveFromScene(id); // the real entry point
          const justAfter = { holders: [...nc.attackTokens.holders], hasRecord: nc.attacks.has(id), holdsToken: nc.attackTokens.holds(id), spriteDestroyed: !!sprite && !sprite.scene, spriteActive: sprite?.active, spriteHasScene: !!sprite?.scene, unheldOpen: nc.attackTokens.unheldOpen, at: nc.sceneNow() };
          window.__proof.removed = { before, justAfter, promise: true };
          window.__proof.p = p;
          return;
        }
      }
    }, 5);
  }, makeHostile);
  const held = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    if (await page.evaluate(() => !!window.__proof.removed)) break;
    // walk (real arrow keys) at the nearest live hostile so it winds up
    const t = await page.evaluate((ids) => {
      const p = window.player; let best = null;
      for (const r of Object.values(window.rooms || {})) for (const s of (r.npcSprites || [])) {
        if (!s || !s.active || !s.scene || !ids.includes(s.npcId) || s.visible === false) continue;
        const st = window.npcHostileSystem?.getState?.(s.npcId); if (!st || !st.isHostile || st.isKO) continue;
        const d = Math.hypot(s.x - p.x, s.y - p.y); if (!best || d < best.d) best = { x: s.x, y: s.y, d };
      }
      return best && { dx: best.x - p.x, dy: best.y - p.y, d: best.d };
    }, makeHostile);
    const want = new Set();
    if (t && t.d > 60) { if (Math.abs(t.dx) > 14) want.add(t.dx > 0 ? 'ArrowRight' : 'ArrowLeft'); if (Math.abs(t.dy) > 14 || !want.size) want.add(t.dy > 0 ? 'ArrowDown' : 'ArrowUp'); }
    for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
    for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
    if ((Date.now() - t0) % 5000 < 80) console.error(JSON.stringify(await page.evaluate(() => ({ p: [Math.round(window.player.x), Math.round(window.player.y)], hp: window.playerHealth?.getHP?.(), atk: [...window.npcCombat.attacks].map(([i, r]) => [i, r.phase]), st: Object.fromEntries(['arena_brawler','arena_slugger'].map((i) => { const s = window.npcHostileSystem.getState(i); return [i, [s.isHostile, s.isKO]]; })) })), t));
    await page.waitForTimeout(60);
  }
  for (const k of [...held]) await page.keyboard.up(k);
  const removed = await page.evaluate(() => window.__proof.removed);
  await page.waitForTimeout(3500); // two audits (2 s) and the old 2 s safety window
  const after = await page.evaluate(() => {
    const nc = window.npcCombat, tk = nc.attackTokens;
    tk.audit();
    return { holders: [...tk.holders], unheldOpen: tk.unheldOpen, unheldNow: tk.unheldNow, reclaimed: tk.reclaimed, openRecords: [...nc.attacks.keys()], max: tk.getMax() };
  });
  const result = { commit: hash, port, game: gameId, throttle: th, makeHostile, removed, after,
    pass: !!removed && !removed.justAfter.holdsToken && !removed.justAfter.hasRecord && (removed.justAfter.spriteDestroyed || (!removed.justAfter.spriteActive && !removed.justAfter.spriteHasScene)) && removed.justAfter.unheldOpen === 0 && after.unheldOpen === 0 && after.reclaimed === 0 };
  writeFileSync(out, JSON.stringify(result, null, 1));
  console.log(JSON.stringify(result));
} finally { await browser.close(); }
