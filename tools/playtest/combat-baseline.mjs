// Records the fightProbe behaviour baseline (combat plan P0) for the four test_combat_arena NPCs, or,
// with --m01, for derek_lawson, kevin_park and maya_chen in a fresh m01 game.
//   node tools/playtest/combat-baseline.mjs <gameId> <port> [--m01] [--write] [--runs N]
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
const [gid, port] = process.argv.slice(2);
const m01 = process.argv.includes('--m01');
const write = process.argv.includes('--write');
const runs = Number(process.argv[process.argv.indexOf('--runs') + 1]) || 3;
if (!gid || !port) { console.error('usage: combat-baseline.mjs <gameId> <port> [--m01] [--write] [--runs N]'); process.exit(2); }

const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');
const cache = join(process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache/ms-playwright'));
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const exe = process.env.PLAYWRIGHT_EXEC || join(cache, shell, readdirSync(join(cache, shell))[0], 'chrome-headless-shell');

const npcs = m01 ? ['derek_lawson', 'kevin_park', 'maya_chen'] : ['arena_brawler', 'arena_guarded', 'arena_slugger', 'arena_cower'];
const policies = ['stand-still', 'punch-spam', 'punch-spam-approach', 'block-punish'];

const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test?.combat && window.player?.body, null, { timeout: 90000 });
await page.waitForTimeout(3000);

const result = { source: m01 ? 'm01' : 'test_combat_arena', runs, measured: {} };
for (const id of npcs) {
  result.measured[id] = {};
  for (const policy of policies) {
    const rows = [];
    for (let i = 0; i < runs; i++) {
      // a fresh fight each run: restart the game state between runs by reloading the page
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__test?.combat && window.player?.body, null, { timeout: 90000 });
      await page.waitForTimeout(3000);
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
