// Live proof for the fight difficulty dial (combat rework slice 1). Real keys and real menu clicks through
// Playwright; reads the live systems. One fresh game per mode (tools/playtest/new-game.sh <mission>), one
// browser at a time, closed at the end.
//
//   node tools/playtest/combat-difficulty-proof.mjs --port 3742 --mode swing  --game <id> --npc sarah_martinez
//       walks next to the NPC, turns it hostile (its behavior's own setHostile) and stands still: prints the
//       player's HP drop for each landed swing and the NPC's resolved damage.
//   node tools/playtest/combat-difficulty-proof.mjs --port 3742 --mode toggle --game <id> --npc arena_guarded
//       reads the NPC's damage, turns Story mode on through the menu (Esc menu, Display page, checkbox), reads it
//       again (unchanged: nothing applies mid-fight), reloads the page (what a Respawn does) and reads it a third
//       time (scaled).
//   node tools/playtest/combat-difficulty-proof.mjs --port 3742 --mode roomchange --game <id> --npc door_guard_a --npc2 door_guard_b
//       (test_combat_doors) reads both guards' damage, turns Story on through the menu (no reload), walks north
//       through the real door with arrow keys and reads both guards again (30 -> 18 expected).
//   node tools/playtest/combat-difficulty-proof.mjs --port 3742 --mode bystander --game <id>
//       mashes real F presses on a calm NPC (--npc, else the nearest) and prints its damage per landed hit, the swing counters, the
//       bystander flag and the difficulty. Needs a scenario without disableAttacks (ca* episodes set it: punches are refused there).
import { createRequire } from 'node:module';
import { readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const port = arg('port'), mode = arg('mode'), game = arg('game'), npc = arg('npc');
if (!port || !mode || !game) { console.error('usage: --port N --mode swing|toggle|bystander --game ID [--npc id]'); process.exit(2); }
if ([3000, 3001, 3085, 3086, 3098, 3099].includes(Number(port))) { console.error('refusing port', port); process.exit(2); }
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');
const cache = process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache/ms-playwright');
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const exe = process.env.PLAYWRIGHT_EXEC || join(cache, shell, readdirSync(join(cache, shell)).find((d) => existsSync(join(cache, shell, d, 'chrome-headless-shell'))), 'chrome-headless-shell');
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 200)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
const url = `http://127.0.0.1:${port}/break_escape/games/${game}?skip_resume=1`;

async function load() {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test?.combat && window.player?.body, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  for (let i = 0; i < 12; i++) {
    const open = await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null);
    if (!open) { await page.waitForTimeout(1000); if (!(await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null))) break; continue; }
    await page.keyboard.press('Escape'); await page.waitForTimeout(1000);
  }
  await page.evaluate(() => window.__test.throttleFps?.(20));
}
const me = () => page.evaluate(() => ({ x: window.player.x, y: window.player.y, hp: window.playerHealth.getHP() }));
const held = new Set();
async function walkNear(id, stop = 26, maxMs = 25000) {
  const t0 = Date.now();
  for (;;) {
    const n = await page.evaluate((i) => { for (const r of Object.values(window.rooms || {})) { const s = (r.npcSprites || []).find((x) => x && x.npcId === i && (x.active && x.scene)); if (s) return { x: s.x, y: s.y }; } return null; }, id);
    const p = await me();
    if (!n) throw new Error('no sprite for ' + id);
    const dx = n.x - p.x, dy = n.y - p.y;
    const want = new Set();
    if (Math.hypot(dx, dy) > stop) { if (Math.abs(dx) > 14) want.add(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); if (Math.abs(dy) > 14 || !want.size) want.add(dy > 0 ? 'ArrowDown' : 'ArrowUp'); }
    for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
    for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
    if (!want.size) return p;
    if (Date.now() - t0 > maxMs) throw new Error('could not reach ' + id);
    await page.waitForTimeout(80);
  }
}
const readNpc = (id) => page.evaluate((i) => { const s = window.npcHostileSystem.getState(i); if (!s) return { id: i, notLoaded: true, difficulty: window.npcHostileSystem.fightDifficulty(), storyMode: window.beStoryMode }; return { id: i, attackDamage: s.attackDamage, maxHP: s.maxHP, bystander: s.bystander, hostile: s.isHostile, difficulty: window.npcHostileSystem.fightDifficulty(), storyMode: window.beStoryMode, scenarioValue: window.gameScenario?.combat?.fightDifficulty ?? null }; }, id);
const out = { mode, game, npc };
try {
  await load();
  if (mode === 'swing') {
    out.before = await readNpc(npc);
    await walkNear(npc);
    for (const k of [...held]) { await page.keyboard.up(k); held.delete(k); }
    await page.evaluate((i) => window.npcBehaviorManager.getBehavior(i).setHostile(true), npc);
    const hits = []; let last = (await me()).hp; const t0 = Date.now();
    while (Date.now() - t0 < 20000 && hits.length < 2) {
      await page.waitForTimeout(100);
      const hp = (await me()).hp;
      if (hp < last) hits.push(last - hp);
      last = hp;
      if (hp <= 0) break;
    }
    out.after = await readNpc(npc); out.landedDamage = hits;
  } else if (mode === 'toggle') {
    out.beforeToggle = await readNpc(npc);
    await page.click('#hud-menu-button'); await page.waitForTimeout(400);
    await page.click('.game-menu-item[data-page="display"]'); await page.waitForTimeout(300);
    await page.click('input[data-setting="storyMode"]'); await page.waitForTimeout(300);
    out.stored = await page.evaluate(() => localStorage.getItem('be_display_settings'));
    out.afterToggleSamePage = await readNpc(npc);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await load();
    out.afterReload = await readNpc(npc);
    await page.evaluate(() => window.beSetStoryMode(false)); // leave the proof browser's setting off
  } else if (mode === 'roomchange') {
    const npc2 = arg('npc2');
    const room = () => page.evaluate(() => window.currentPlayerRoom);
    out.room0 = await room();
    out.before = { a: await readNpc(npc), b: await readNpc(npc2) };
    await page.click('#hud-menu-button'); await page.waitForTimeout(400);
    await page.click('.game-menu-item[data-page="display"]'); await page.waitForTimeout(300);
    await page.click('input[data-setting="storyMode"]'); await page.waitForTimeout(300);
    out.afterToggle = { a: await readNpc(npc), b: await readNpc(npc2) };
    await page.click('.game-menu-close'); await page.waitForTimeout(500);
    out.menuOpen = await page.evaluate(() => !!document.querySelector('.game-menu-overlay.open, .game-menu-overlay[style*="flex"]'));
    out.doors = await page.evaluate(() => Object.entries(window.rooms || {}).flatMap(([id, r]) => Object.values(r.doorSprites || r.doors || {}).map((d) => ({ room: id, x: Math.round(d.x), y: Math.round(d.y), dir: d.doorDirection || d.direction || null }))).slice(0, 6));
    out.focus = await page.evaluate(() => ({ active: document.activeElement?.tagName, mg: window.__test?.minigame?.which?.()?.id ?? null, paused: window.game?.scene?.scenes?.[0]?.physics?.world?.isPaused ?? null, ui: !!document.querySelector('.minigame-container, .modal, .popup, #mission-brief') }));
    out.reloaded = false; // no page.goto between the reads
    // Walk north with real arrow keys until the room changes (up to 120 s). Hostile guards may hit us; HP is recorded.
    const t0 = Date.now(); const path = []; let stall = 0, lastP = { x: -99, y: -99 }, lastDir = null;
    while (Date.now() - t0 < 120000) {
      const r = await room(); const p = await me();
      if (path.length === 0 || path[path.length - 1].room !== r) path.push({ room: r, x: Math.round(p.x), y: Math.round(p.y), hp: p.hp });
      if (r && r !== out.room0) break;
      if (p.hp <= 0) { out.died = true; break; }
      const door = (out.doors || []).find((d) => d.room === out.room0) || { x: p.x };
      // Up while far from the wall, then along it to the door, then up through it. A stall (blocked by a prop) tries the other axis for a second.
      stall = Math.hypot(p.x - lastP.x, p.y - lastP.y) < 2 ? stall + 1 : 0; lastP = p;
      let want;
      if (stall > 12) { want = new Set([lastDir === 'ArrowUp' ? 'ArrowDown' : 'ArrowUp']); if (stall > 22) stall = 0; }
      else if (p.y > 80 && Math.abs(p.x - door.x) > 10) want = new Set(['ArrowUp']);
      else if (Math.abs(p.x - door.x) > 10) want = new Set([p.x > door.x ? 'ArrowLeft' : 'ArrowRight']);
      else want = new Set(['ArrowUp']);
      if (p.y < 60 && Math.abs(p.x - door.x) <= 10) { await page.keyboard.down('e'); await page.waitForTimeout(60); await page.keyboard.up('e'); out.interactTaps = (out.interactTaps || 0) + 1; } // E opens the shut door
      lastDir = [...want][0]; if (Math.round((Date.now() - t0) / 1000) % 5 === 0 && !globalThis.__lg?.[Math.round((Date.now() - t0) / 1000)]) { (globalThis.__lg ??= {})[Math.round((Date.now() - t0) / 1000)] = 1; console.error('walk', Math.round((Date.now() - t0) / 1000), Math.round(p.x), Math.round(p.y), lastDir, stall, r); }
      for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
      for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
      await page.waitForTimeout(100);
    }
    for (const k of [...held]) { await page.keyboard.up(k); held.delete(k); }
    await page.waitForTimeout(1500);
    out.path = path; out.endPos = await me(); out.room1 = await room(); out.hpEnd = (await me()).hp;
    out.after = { a: await readNpc(npc), b: await readNpc(npc2) };
    await page.evaluate(() => window.beSetStoryMode(false)); // leave the proof browser's setting off
  } else if (mode === 'bystander') {
    const id = npc || await page.evaluate(() => {
      const p = window.player; let best = null;
      for (const r of Object.values(window.rooms || {})) for (const s of (r.npcSprites || [])) {
        if (!s || !s.active || !s.scene || !s.npcId || s.visible === false) continue;
        if (window.npcHostileSystem.isNPCHostile(s.npcId)) continue;
        const d = Math.hypot(s.x - p.x, s.y - p.y); if (!best || d < best.d) best = { id: s.npcId, d };
      }
      return best?.id;
    });
    out.npc = id; out.before = await readNpc(id);
    out.attacksDisabled = await page.evaluate(() => window.gameScenario?.disableAttacks === true);
    await walkNear(id, 24);
    for (const k of [...held]) { await page.keyboard.up(k); held.delete(k); }
    // Face the NPC: tap the arrow toward it (a blocked step still turns the player)
    for (let t = 0; t < 3; t++) {
      const n = await page.evaluate((i) => { for (const r of Object.values(window.rooms || {})) { const s = (r.npcSprites || []).find((x) => x && x.npcId === i && (x.active && x.scene)); if (s) return { x: s.x, y: s.y }; } return null; }, id);
      const p = await me(); const dx = n.x - p.x, dy = n.y - p.y;
      const key = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
      await page.keyboard.down(key); await page.waitForTimeout(150); await page.keyboard.up(key); await page.waitForTimeout(100);
    }
    // Real F presses, 140 ms apart (as the live probe's mash policy), until the NPC is KO, the player is KO, or 40 s pass.
    // The player stays where the walk stopped; the NPC chases and swings, and every HP drop is one landed hit.
    await page.evaluate((i) => { window.npcCombat?.resetOutcomes?.(i); }, id);
    const hits = []; let last = (await me()).hp; const t0 = Date.now(); let presses = 0; let hostileAfterFirst = null;
    while (Date.now() - t0 < 40000) {
      await page.keyboard.down('f'); await page.waitForTimeout(60); await page.keyboard.up('f'); presses++;
      await page.waitForTimeout(80);
      const st = await page.evaluate((i) => { const s = window.npcHostileSystem.getState(i); return { hp: window.playerHealth.getHP(), ko: s.isKO, hostile: s.isHostile }; }, id);
      if (hostileAfterFirst === null && st.hostile) hostileAfterFirst = presses;
      if (st.hp < last) hits.push(last - st.hp);
      last = st.hp;
      if (st.ko || st.hp <= 0) break;
      if (arg('stand') && st.hostile) {
        // --stand: the punch turned it hostile; now stand still and let it swing (3 landed hits or 25 s)
        const t1 = Date.now();
        while (Date.now() - t1 < 25000 && hits.length < 3) {
          await page.waitForTimeout(100);
          const hp = (await me()).hp; if (hp < last) hits.push(last - hp); last = hp;
          if (hp <= 0) break;
        }
        break;
      }
    }
    out.playerPos = await me(); out.npcPos = await page.evaluate((i) => { for (const r of Object.values(window.rooms || {})) { const s = (r.npcSprites || []).find((x) => x && x.npcId === i); if (s) return { x: s.x, y: s.y }; } return null; }, id);
    out.presses = presses; out.hostileAfterPress = hostileAfterFirst; out.damagePerHit = hits;
    out.counters = await page.evaluate((i) => window.npcCombat.outcomesFor(i), id);
    out.npcKo = await page.evaluate((i) => window.npcHostileSystem.getState(i).isKO, id);
    out.after = await readNpc(id);
    out.playerHpEnd = (await me()).hp;
  }
} finally {
  for (const k of [...held]) await page.keyboard.up(k).catch(() => {});
  console.log(JSON.stringify(out, null, 1));
  await page.close().catch(() => {}); await browser.close().catch(() => {});
}
