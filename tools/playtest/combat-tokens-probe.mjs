// Real-input crowd probe (combat rework, slice 5: attack tokens). One fresh game, the player walks at the nearest
// live authored hostile and mashes F (or stands, or holds Q) while a page-side sampler records, every 25 ms, how many
// melee wind-ups overlap, how many tokens are held, and where the token-less fighters stand. Real keys only
// (Playwright keyboard); reads come from the live systems. fps throttled to 20 with fixed steps on.
//
//   node tools/playtest/combat-tokens-probe.mjs --port 3743 --game <id> --out <json> [--policy mash|burst|stand|block-hold]
//     [--story] [--max-ms 60000] [--sprite key] [--shots <png prefix>] [--make-hostile id,id,...] [--guarded id,id,...] [--target id]
// --make-hostile stages a crowd through the page (setVisible + behaviour.setHostile) for NPCs a scenario never has hostile together
// The server is a keyless one on a port from 3700 to 3799 (never 3742 or 3744 here); the game is one you made.
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const port = arg('port'), gameId = arg('game'), out = arg('out'), policy = arg('policy', 'mash');
const makeHostile = (arg('make-hostile', '') || '').split(',').filter(Boolean);
const makeGuarded = (arg('guarded', '') || '').split(',').filter(Boolean);
const target = arg('target', null);
const story = process.argv.includes('--story'), maxMs = Number(arg('max-ms', '60000')), shots = arg('shots', null);
if (!port || !gameId) { console.error('usage: combat-tokens-probe.mjs --port N --game ID --out file [--policy mash|burst|stand|block-hold] [--story]'); process.exit(2); }
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');
const cache = join(process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache/ms-playwright'));
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const exe = process.env.PLAYWRIGHT_EXEC || join(cache, shell, readdirSync(join(cache, shell)).find((d) => existsSync(join(cache, shell, d, 'chrome-headless-shell'))), 'chrome-headless-shell');
const hash = (() => { try { return execFileSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD']).toString().trim(); } catch { return null; } })();
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 200)));
await page.addInitScript((st) => { try { localStorage.setItem('tutorial_declined', 'true'); if (st) localStorage.setItem('be_display_settings', JSON.stringify({ storyMode: true })); } catch (e) {} }, story);
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gameId}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test?.combat && window.player?.body, null, { timeout: 120000 });
await page.waitForTimeout(3000);
for (let i = 0; i < 12; i++) {
  const open = await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null);
  if (!open) { await page.waitForTimeout(1000); if (!(await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null))) break; continue; }
  await page.keyboard.press('Escape'); await page.waitForTimeout(1000);
}
const th = await page.evaluate(() => window.__test.throttleFps?.(20));
if (!th?.ok) console.error('throttleFps failed:', JSON.stringify(th));

if (makeHostile.length) {
  const staged = await page.evaluate((ids) => {
    const out = {};
    for (const id of ids) {
      let sp = null;
      for (const r of Object.values(window.rooms || {})) for (const s of (r.npcSprites || [])) if (s && (s.active && s.scene) && s.npcId === id) sp = s;
      const beh = window.npcBehaviorManager?.getBehavior?.(id);
      if (!sp || !beh) { out[id] = 'missing'; continue; }
      sp.setVisible(true); sp.setActive?.(true); if (sp.body && !sp.body.enable) sp.body.enable = true;
      beh.setHostile(true);
      out[id] = { x: Math.round(sp.x), y: Math.round(sp.y), hostile: !!window.npcHostileSystem?.getState?.(id)?.isHostile };
    }
    return out;
  }, makeHostile);
  console.error('staged:', JSON.stringify(staged));
  await page.waitForTimeout(500);
}
if (makeGuarded.length) {
  // a guarded style on those NPCs (page-side: the fight style is read from the behaviour's hostile config each call)
  const g = await page.evaluate((ids) => Object.fromEntries(ids.map((id) => { const b = window.npcBehaviorManager?.getBehavior?.(id); if (!b) return [id, 'missing']; b.config.hostile.fightStyle = 'guarded'; return [id, window.npcCombat.styleFor(id).guards === true]; })), makeGuarded);
  console.error('guarded:', JSON.stringify(g));
}
// door gaps, to count ticks where a token-less fighter stands in one
await page.evaluate(async () => {
  try {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /systems\/interaction-walls\.js/.test(n));
    window.__gapMod = await import(url || '/break_escape/js/systems/interaction-walls.js');
  } catch (e) { window.__gapMod = null; }
});

// The sampler lives in the page: a record per 25 ms of real time
await page.evaluate(() => {
  const S = window.__tok = { rows: 0, maxWindups: 0, maxRecords: 0, maxHolders: 0, ticksOver: 0, windupPairMs: 0, windupSingleMs: 0, holdDist: [], holdNear: 0, holdTicks: 0, inGapTicks: 0,
    started: {}, landed: {}, seen: new Set(), samples: [], waiterPairMin: [], spotOverlapTicks: 0, pairTicks: 0, inOut: {}, wasWaiting: {}, guardUpTicks: 0, waiterTicks: 0, counterWhileWaiting: 0, counterIds: new Set(), maxWaiters: 0, counterAny: 0, counterAnyIds: new Set() };
  let last = performance.now();
  const sprites = () => { const out = []; for (const r of Object.values(window.rooms || {})) for (const s of (r.npcSprites || [])) if (s && (s.active && s.scene) && s.npcId) out.push(s); return out; };
  setInterval(() => {
    const now = performance.now(), dt = now - last; last = now;
    const nc = window.npcCombat, tk = nc?.attackTokens; if (!nc || !tk) return;
    const live = sprites().filter((s) => { const st = window.npcHostileSystem?.getState?.(s.npcId); return st && st.isHostile && !st.isKO && st.bystander === false && s.visible !== false; });
    live.forEach((s) => S.seen.add(s.npcId));
    const windups = live.filter((s) => nc.isInWindup(s.npcId)).length;
    const records = live.filter((s) => nc.attackRecord(s.npcId)).length;
    const holders = tk.count();
    S.rows++; S.maxWindups = Math.max(S.maxWindups, windups); S.maxRecords = Math.max(S.maxRecords, records); S.maxHolders = Math.max(S.maxHolders, holders);
    if (holders > tk.getMax()) S.ticksOver++;
    if (windups >= 2) S.windupPairMs += dt; else if (windups === 1) S.windupSingleMs += dt;
    const p = window.player, max = tk.getMax();
    if (live.length > max && holders >= max) {
      for (const s of live) {
        if (tk.holds(s.npcId)) continue;
        const st = window.npcHostileSystem.getState(s.npcId); const d = Math.hypot(s.x - p.x, s.y - p.y);
        S.holdTicks++; S.holdDist.push(Math.round(d)); if (d <= (st.attackRange || 32)) S.holdNear++;
        const gm = window.__gapMod; if (gm?.doorGapRects) { const gs = gm.doorGapRects(window.currentPlayerRoom, 0); if (gs.some((g) => s.x >= g.left && s.x <= g.right && s.y >= g.top && s.y <= g.bottom)) S.inGapTicks++; }
      }
    }
    // waiters = hostile fighters with no token while the crowd exceeds the cap (those the hold plans for)
    const waiters = live.filter((s) => !tk.holds(s.npcId) && nc.waitSince?.has?.(s.npcId) && (nc.sceneNow() - nc.waitSince.get(s.npcId).seenAt) <= 400);
    S.maxWaiters = Math.max(S.maxWaiters, waiters.length);
    for (const s of live) {
      const w = waiters.includes(s);
      if (S.wasWaiting[s.npcId] !== undefined && S.wasWaiting[s.npcId] !== w) S.inOut[s.npcId] = (S.inOut[s.npcId] || 0) + 1;
      S.wasWaiting[s.npcId] = w;
    }
    for (const s of live) { const r0 = nc.attackRecord(s.npcId); if (r0 && r0.kind === 'counter') { S.counterAny++; S.counterAnyIds.add(s.npcId + (tk.holds(s.npcId) ? ':held' : ':token-less')); } }
    for (let i = 0; i < waiters.length; i++) {
      S.waiterTicks++;
      if (nc.isGuarding(waiters[i].npcId)) S.guardUpTicks++;
      const rec = nc.attackRecord(waiters[i].npcId);
      if (rec && rec.kind === 'counter') { S.counterWhileWaiting++; S.counterIds.add(waiters[i].npcId); }
      for (let j = i + 1; j < waiters.length; j++) {
        const d = Math.hypot(waiters[i].x - waiters[j].x, waiters[i].y - waiters[j].y);
        S.pairTicks++; S.waiterPairMin.push(Math.round(d)); if (d < 26) S.spotOverlapTicks++;
      }
    }
    if (S.rows % 8 === 0 && S.samples.length < 400) S.samples.push({ t: Math.round(now), windups, holders, max, recs: live.map((s) => [s.npcId, nc.attackRecord(s.npcId)?.phase || '-', tk.holds(s.npcId) ? 'T' : '', Math.round(Math.hypot(s.x - p.x, s.y - p.y))]) });
  }, 25);
});

const held = new Set();
async function setHeld(want) { for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); } for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); } }
let fDown = false;
async function pressF() { if (fDown) return; fDown = true; await page.keyboard.down('f'); setTimeout(async () => { await page.keyboard.up('f').catch(() => {}); fDown = false; }, 60); }
const look = () => page.evaluate((want) => {
  const p = window.player; let best = null; const nc = window.npcCombat;
  for (const r of Object.values(window.rooms || {})) for (const s of (r.npcSprites || [])) {
    if (!s || !s.active || !s.scene || !s.npcId || s.visible === false) continue;
    const st = window.npcHostileSystem?.getState?.(s.npcId); if (!st || !st.isHostile || st.isKO || st.bystander !== false) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y); if (!best || (want && s.npcId === want && best.id !== want) || ((!want || best.id !== want) && d < best.d)) best = { id: s.npcId, x: s.x, y: s.y, d };
  }
  return { px: p.x, py: p.y, hp: window.playerHealth?.getHP?.(), ko: !!window.playerHealth?.isKO?.(), t: best, dial: window.npcHostileSystem?.fightDifficulty?.(), max: nc?.attackTokens?.getMax?.(), room: window.currentPlayerRoom };
}, target);

const t0 = Date.now(); let shotDone = false, why = 'duration', minHp = 999, startHp = null;
const kos = new Set();
for (;;) {
  const now = Date.now(); const s = await look();
  if (startHp === null) startHp = s.hp;
  minHp = Math.min(minHp, s.hp ?? 999);
  if (s.ko) { why = 'player-ko'; break; }
  if (!s.t) { const seen = await page.evaluate(() => [...window.__tok.seen]); if (seen.length) { why = 'all-down'; break; } if (now - t0 > 20000) { why = 'nobody-hostile'; break; } await page.waitForTimeout(200); continue; }
  if (now - t0 > maxMs) break;
  const want = new Set(); let ad = 0;
  if (policy !== 'stand') {
    const dx = s.t.x - s.px, dy = s.t.y - s.py;
    if (s.t.d > 30) { if (Math.abs(dx) > 14) want.add(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); if (Math.abs(dy) > 14 || !want.size) want.add(dy > 0 ? 'ArrowDown' : 'ArrowUp'); }
    else ad = 1;
  }
  if (policy === 'block-hold') want.add('q');
  await setHeld(want);
  if ((policy === 'mash' || (policy === 'burst' && (now - t0) % 2400 < 1200)) && s.t.d < 48) await pressF();
  if (shots && !shotDone) { const c = await page.evaluate(() => window.__tok.maxWindups); if (c >= 2 && story === false) { await page.screenshot({ path: `${shots}-two-windups.png` }); shotDone = true; } }
  await page.waitForTimeout(40);
}
await setHeld(new Set());
const res = await page.evaluate(() => {
  const S = window.__tok; const nc = window.npcCombat; const o = {};
  for (const id of S.seen) o[id] = nc.outcomesFor(id);
  const hd = S.holdDist.slice().sort((a, b) => a - b);
  return { rows: S.rows, maxWindups: S.maxWindups, maxRecords: S.maxRecords, maxHolders: S.maxHolders, ticksOverMax: S.ticksOver, windupPairMs: Math.round(S.windupPairMs), windupSingleMs: Math.round(S.windupSingleMs),
    holdTicks: S.holdTicks, holdInsideAttackRange: S.holdNear, holdInDoorGapTicks: S.inGapTicks, gapCheckLoaded: !!window.__gapMod, holdDistMin: hd[0] ?? null, holdDistMedian: hd[Math.floor(hd.length / 2)] ?? null, reclaimedByAudit: nc.attackTokens.reclaimed, unheldOpen: nc.attackTokens.unheldOpen, maxWaiters: S.maxWaiters, counterAnyTicks: S.counterAny, counterAnyIds: [...S.counterAnyIds], waiterPairTicks: S.pairTicks, waiterPairMinDist: (S.waiterPairMin.length ? Math.min(...S.waiterPairMin) : null), waiterPairMedianDist: (S.waiterPairMin.length ? S.waiterPairMin.slice().sort((a, b) => a - b)[Math.floor(S.waiterPairMin.length / 2)] : null), waiterPairUnder26Ticks: S.spotOverlapTicks, waiterInOutSwaps: S.inOut, waiterTicks: S.waiterTicks, waiterGuardUpTicks: S.guardUpTicks, counterWhileWaitingTicks: S.counterWhileWaiting, counterWhileWaitingIds: [...S.counterIds], holdersNow: [...nc.attackTokens.holders],
    maxAttackers: nc.attackTokens.getMax(), dial: window.npcHostileSystem.fightDifficulty(), seen: [...S.seen], outcomes: o, samples: S.samples.slice(0, 60) };
});
const result = { source: 'combat-tokens-probe', commit: hash, port: Number(port), game: gameId, policy, story, stoppedBecause: why, durationMs: Date.now() - t0, playerStartHp: startHp, playerMinHp: minHp, ...res };
if (shots) await page.screenshot({ path: `${shots}-end.png` });
if (out) writeFileSync(out, JSON.stringify(result, null, 1));
console.log(JSON.stringify({ ...result, samples: undefined, outcomes: undefined }));
await browser.close();
