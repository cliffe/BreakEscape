// Records the fightProbe behaviour baseline (combat plan P0) for the four test_combat_arena NPCs, or,
// with --m01, for derek_lawson, kevin_park and maya_chen in a fresh m01 game.
//   node tools/playtest/combat-baseline.mjs <gameId> <port> [--m01] [--write] [--runs N] [--games <file>]
// --games takes a file of game ids, one per fight (a fight is one fresh game: a KO'd NPC and the player's HP
// are saved on the server, so a reloaded game starts with them). The first id is used for the first load
// when --games is given and <gameId> is ignored. Each run needs (npcs x policies x runs) + 1 ids.
// Needs a dev server on <port> (the port in your brief) with a game of the mission created. Each NPC
// is probed under stand-still, punch-spam, punch-spam-approach and block-punish, N runs each (default 3),
// and the min/max over the runs go to test/fixtures/combat_probe_baseline.json with --write.
// After P1-P4 the same run with no opt-ins must stay inside the recorded ranges.
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const [gid0, port] = process.argv.slice(2);
const gamesFlag = process.argv.indexOf('--games');
const pool = gamesFlag > 0 ? readFileSync(process.argv[gamesFlag + 1], 'utf8').split(/\s+/).filter(Boolean) : null;
const gid = pool ? pool[0] : gid0;
const m01 = process.argv.includes('--m01');
const write = process.argv.includes('--write');
const runs = Number(process.argv[process.argv.indexOf('--runs') + 1]) || 3;
if ((!gid0 && !pool) || !port) { console.error('usage: combat-baseline.mjs <gameId> <port> [--m01] [--write] [--runs N]'); process.exit(2); }

const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');
const cache = join(process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache/ms-playwright'));
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const exe = process.env.PLAYWRIGHT_EXEC || join(cache, shell, readdirSync(join(cache, shell))[0], 'chrome-headless-shell');

const npcs = m01 ? ['derek_lawson', 'kevin_park', 'maya_chen'] : ['arena_brawler', 'arena_guarded', 'arena_slugger', 'arena_cower'];
const policies = ['stand-still', 'punch-spam', 'punch-spam-approach', 'block-punish'];

const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
// A fresh page for every fight. After page.reload() the title screen ignores every input (Escape, click, the
// bridge close), while a new page behaves like the first load.
let page = null;
const openGame = async () => {
  if (page) await page.close();
  const id = pool ? pool.shift() : gid;
  if (!id) throw new Error('--games ran out of game ids');
  const gameUrl = `http://127.0.0.1:${port}/break_escape/games/${id}?skip_resume=1`;
  page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 200)));
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  await page.goto(gameUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  try {
    await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test?.combat && window.player?.body, null, { timeout: 120000 });
  } catch (e) {
    const st = await page.evaluate(() => ({ gameScenario: !!window.gameScenario, rooms: !!window.rooms, combat: !!window.__test?.combat, player: !!window.player?.body, overlay: window.__test?.minigame?.which?.()?.id ?? null })).catch((x) => String(x));
    console.error('game did not become ready:', JSON.stringify(st));
    throw e;
  }
  await page.waitForTimeout(3000);
};
await openGame();
// The title screen and the Mission Brief notes open on every load and block moveToNear (the punch-spam walk
// fails silently), so close every open overlay with a real Escape press before each probe.
const openOverlay = () => page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null);
const clearOverlays = async () => {
  const seen = [];
  for (let i = 0; i < 12; i++) {
    const open = await openOverlay();
    if (!open) {
      await page.waitForTimeout(1000); // the next overlay can open a moment after the last one closes
      if (!(await openOverlay())) return { ok: true, seen };
      continue;
    }
    seen.push(open);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);
  }
  return { ok: false, seen, still: await openOverlay() };
};
const cleared = await clearOverlays();
if (!cleared.ok) { console.error('could not close the start overlays', JSON.stringify(cleared)); process.exit(1); }

const result = { source: m01 ? 'm01' : 'test_combat_arena', runs, measured: {} };
for (const id of npcs) {
  result.measured[id] = {};
  for (const policy of policies) {
    const rows = [];
    for (let i = 0; i < runs; i++) {
      // a fresh fight each run: a new page, so the game state starts as it does on a first load
      await openGame();
      const c = await clearOverlays();
      if (!c.ok) { console.error('could not close the start overlays', JSON.stringify(c)); process.exit(1); }
      rows.push(await page.evaluate(([n, p]) => window.__test.combat.fightProbe(n, p, { durationMs: 30000 }), [id, policy]));
    }
    const span = (k) => { const v = rows.map((r) => r[k]).filter((x) => typeof x === 'number'); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
    result.measured[id][policy] = Object.fromEntries(['swingOpportunities', 'hitsTaken', 'fullHitsTaken', 'hitsTakenPerMinute', 'hitsLanded', 'swingsCancelled', 'fps', 'elapsedMs'].map((k) => [k, span(k)]));
    result.measured[id][policy].stoppedBecause = [...new Set(rows.map((r) => r.stoppedBecause))];
    console.log(id, policy, JSON.stringify(result.measured[id][policy]));
  }
}
await browser.close();
if (write) {
  const f = join(root, 'test/fixtures/combat_probe_baseline.json');
  writeFileSync(f, JSON.stringify(result, null, 1) + '\n');
  console.log('wrote', f);
}
