// Live proof (destroyed-guard): an NPC removed mid-swing through the real entry (window.npcRemoveFromScene) deals no
// damage afterwards, is not tap-to-talk, and the player's guard does not turn to its old spot; an item pick-up and a door
// still work (active=false on a live object is not "destroyed"). Scenario test_needs_attack (a lockpick, doors, the hostile cal in back_room).
//   node tools/playtest/destroyed-guard-removal-proof.mjs --port 3742 --game <id> --out <dir>
// Keyless server on 3700-3799; the game is one you made. RoomStateSync.removeNpcFromScene is stubbed, so no game row is written.
// Fixed steps stay ON; the loop is throttled with window.__test.throttleFps(20); movement uses real arrow keys.
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const port = arg('port'), gameId = arg('game'), outDir = arg('out');
if (!port || !gameId || !outDir) { console.error('usage: --port N --game ID --out dir'); process.exit(2); }
mkdirSync(outDir, { recursive: true });
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');
const cache = join(process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache/ms-playwright'));
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const exe = process.env.PLAYWRIGHT_EXEC || join(cache, shell, readdirSync(join(cache, shell)).find((d) => existsSync(join(cache, shell, d, 'chrome-headless-shell'))), 'chrome-headless-shell');
const hash = (() => { try { return execFileSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD']).toString().trim(); } catch { return null; } })();
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
const R = { commit: hash, port, game: gameId, steps: {} };
const shot = async (page, name) => { await page.screenshot({ path: join(outDir, `${name}.png`) }); };
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 200)));
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gameId}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test?.combat && window.player?.body, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  for (let i = 0; i < 12; i++) {
    const open = await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null);
    if (!open) { await page.waitForTimeout(1000); if (!(await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null))) break; continue; }
    await page.keyboard.press('Escape'); await page.waitForTimeout(1000);
  }
  R.throttle = await page.evaluate(() => window.__test.throttleFps?.(20));
  await page.evaluate(() => {
    window.__persist = [];
    if (window.RoomStateSync) window.RoomStateSync.removeNpcFromScene = async (r, n) => { window.__persist.push([r, n]); return true; }; // no row write
  });

  // 1. an item still picks up (active=false on a live inventory object must not read as destroyed)
  const inv0 = await page.evaluate(() => (window.inventory?.items || []).length);
  R.steps.pickup = await page.evaluate(async () => {
    const r = await window.__test.interact('office_lockpick');
    await new Promise((res) => setTimeout(res, 800));
    const o = window.rooms.office.objects.office_lockpick;
    return { result: r?.ok ?? r, inInventory: (window.inventory?.items || []).map((i) => i?.scenarioData?.id ?? i?.objectId ?? i?.id ?? null), spriteActive: o?.active, spriteHasScene: !!o?.scene };
  });
  R.steps.pickup.pass = R.steps.pickup.inInventory.includes('office_lockpick');
  await shot(page, '1-item-picked-up');
  for (let i = 0; i < 6 && (await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null)); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }

  // 2. a door still opens and we walk through it
  R.steps.door = await page.evaluate(async () => {
    const r = await window.__test.enterRoom('back_room');
    return { ok: r?.ok, room: window.currentPlayerRoom };
  });
  R.steps.door.pass = R.steps.door.room === 'back_room';
  await page.waitForTimeout(1500);
  await shot(page, '2-through-door');

  // 3. the locksmith goes hostile; remove him mid-swing
  await page.evaluate(() => {
    const id = 'cal';
    for (const r of Object.values(window.rooms || {})) for (const s of (r.npcSprites || [])) if (s && s.npcId === id) { s.setVisible(true); s.setActive?.(true); if (s.body && !s.body.enable) s.body.enable = true; }
    window.npcBehaviorManager.getBehavior(id).setHostile(true);
    window.__proof = { removed: null, talk: 0, hpTrace: [] };
    const orig = window.tryInteractWithNPC;
    window.tryInteractWithNPC = (...a) => { window.__proof.talk++; return orig?.(...a); };
    const nc = window.npcCombat;
    const iv = setInterval(() => {
      if (window.__proof.removed) return clearInterval(iv);
      for (const [nid, rec] of nc.attacks) {
        if (nid === id && rec.kind === 'melee' && rec.phase === 'windup' && nc.attackTokens.holds(nid)) {
          const sprite = Object.values(window.rooms).flatMap((r) => r.npcSprites || []).find((s) => s.npcId === nid);
          const before = { phase: rec.phase, x: sprite.x, y: sprite.y, hp: window.playerHealth.getHP(), inList: true };
          const room = window.npcManager.getNPC(nid).roomId;
          const p = window.npcRemoveFromScene(nid); // the real entry point
          window.__proof.removed = { before, room, spot: { x: before.x, y: before.y }, after: { active: sprite.active, hasScene: !!sprite.scene, inList: (window.rooms[room].npcSprites || []).includes(sprite), hp: window.playerHealth.getHP() } };
          window.__proof.p = p; window.__proof.sprite = sprite; return;
        }
      }
    }, 5);
  });
  const held = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    if (await page.evaluate(() => !!window.__proof.removed)) break;
    const t = await page.evaluate(() => {
      const p = window.player; const s = Object.values(window.rooms).flatMap((r) => r.npcSprites || []).find((x) => x.npcId === 'cal');
      return s && { dx: s.x - p.x, dy: s.y - p.y, d: Math.hypot(s.x - p.x, s.y - p.y) };
    });
    const want = new Set();
    if (t && t.d > 60) { if (Math.abs(t.dx) > 14) want.add(t.dx > 0 ? 'ArrowRight' : 'ArrowLeft'); if (Math.abs(t.dy) > 14 || !want.size) want.add(t.dy > 0 ? 'ArrowDown' : 'ArrowUp'); }
    for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
    for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
    await page.waitForTimeout(60);
  }
  for (const k of [...held]) await page.keyboard.up(k);
  R.steps.removal = await page.evaluate(() => window.__proof.removed);
  if (!R.steps.removal) {
    R.debug = await page.evaluate(() => ({ room: window.currentPlayerRoom, st: window.npcHostileSystem.getState('cal'), att: [...window.npcCombat.attacks].map(([i, r]) => [i, r.phase]), p: [Math.round(window.player.x), Math.round(window.player.y)], hp: window.playerHealth.getHP() }));
    writeFileSync(join(outDir, 'result-fail.json'), JSON.stringify(R, null, 1)); console.log(JSON.stringify(R)); process.exit(1);
  }
  await shot(page, '3-just-removed');
  // control for the guard: face a known direction first (the hostile is gone, so nothing may turn it)
  await page.waitForTimeout(6000); // the swing would have landed inside this
  R.steps.afterSwing = await page.evaluate(() => ({ hp: window.playerHealth.getHP(), persistCalls: window.__persist, npcSpritesInRoom: (window.rooms.back_room.npcSprites || []).map((s) => s.npcId) }));
  R.steps.removal.noDamage = !!R.steps.removal && R.steps.afterSwing.hp === R.steps.removal.after.hp && R.steps.removal.before.hp === R.steps.afterSwing.hp;
  await shot(page, '4-six-seconds-later');

  // 4. tap the old spot: no talk, and Q (guard) does not turn the player to it
  const talk0 = await page.evaluate(() => window.__proof.talk);
  const tap = await page.evaluate(async (spot) => {
    const r = await window.__test.clickAt(spot.x, spot.y);
    await new Promise((res) => setTimeout(res, 1500));
    return { r, talkCalls: window.__proof.talk, minigame: window.__test.minigame?.which?.()?.id ?? null };
  }, R.steps.removal.spot);
  // let any floor walk from the tap end (a tap on bare floor is a plain walk), then face away from the old spot
  await page.waitForFunction(() => !window.player.isMoving, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const g = await page.evaluate((spot) => {
    const p = window.player;
    const away = spot.x > p.x ? 'left' : 'right';
    p.lastDirection = away; p.direction = away;
    return { away, player: { x: Math.round(p.x), y: Math.round(p.y) }, spot };
  }, R.steps.removal.spot);
  await page.keyboard.down('q'); await page.waitForTimeout(500);
  const guard = await page.evaluate(() => ({ dir: window.player.lastDirection, blocking: !!window.playerCombat?.isBlocking }));
  await page.keyboard.up('q');
  R.steps.tap = { ...g, talkCalls: tap.talkCalls - talk0, minigame: tap.minigame, guardDir: guard.dir, guardBlocking: guard.blocking };
  R.steps.tap.pass = R.steps.tap.talkCalls === 0 && !R.steps.tap.minigame && R.steps.tap.guardDir === g.away;
  await shot(page, '5-tapped-old-spot');

  // 4b. a destroyed sprite left in the room list on purpose (the bridge's splice undone), with visible forced true so the
  // old `!sprite.visible` filter cannot hide it: only the isGone guards stand between it and the tap list, nearestHostile and Q.
  const ghostBefore = await page.evaluate(() => {
    const s = window.__proof.sprite; const list = window.rooms.back_room.npcSprites;
    s.visible = true;                          // destroy() cleared it; the guards must not rely on that
    list.push(s);
    window.__proof.talk0 = window.__proof.talk;
    return { inList: list.includes(s), active: s.active, hasScene: !!s.scene, visible: s.visible, hostile: window.npcHostileSystem.isNPCHostile('cal') };
  });
  const ghostTap = await page.evaluate(async (spot) => {
    const r = await window.__test.clickAt(spot.x, spot.y);
    await new Promise((res) => setTimeout(res, 1500));
    return { r, talkCalls: window.__proof.talk - window.__proof.talk0, minigame: window.__test.minigame?.which?.()?.id ?? null };
  }, R.steps.removal.spot);
  await page.waitForFunction(() => !window.player.isMoving, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const ghostAway = await page.evaluate((spot) => { const p = window.player; const away = spot.x > p.x ? 'left' : 'right'; p.lastDirection = away; p.direction = away; return away; }, R.steps.removal.spot);
  await page.keyboard.down('q'); await page.waitForTimeout(500);
  const ghostGuard = await page.evaluate(() => ({ dir: window.player.lastDirection, nearest: window.playerCombat.nearestHostile(2000)?.npcId ?? null }));
  await page.keyboard.up('q');
  const ghostAfter = await page.evaluate(() => { const s = window.__proof.sprite; const list = window.rooms.back_room.npcSprites; const i = list.indexOf(s); if (i >= 0) list.splice(i, 1); return { cleaned: !list.includes(s), hp: window.playerHealth.getHP() }; });
  R.steps.ghost = { before: ghostBefore, tap: ghostTap, away: ghostAway, guard: ghostGuard, after: ghostAfter };
  R.steps.ghost.pass = ghostBefore.inList && ghostBefore.visible && !ghostBefore.hasScene && ghostTap.talkCalls === 0 && !ghostTap.minigame && ghostGuard.dir === ghostAway && ghostGuard.nearest === null && ghostAfter.hp === R.steps.removal.after.hp;
  await shot(page, '5b-ghost-in-list');

  // 5. the door back still opens after the removal
  R.steps.doorBack = await page.evaluate(async () => { const r = await window.__test.enterRoom('office'); return { ok: r?.ok, room: window.currentPlayerRoom }; });
  R.steps.doorBack.pass = R.steps.doorBack.room === 'office';
  await shot(page, '6-door-back');

  R.pass = !!R.steps.doorBack.pass && !!R.steps.pickup.pass && !!R.steps.door.pass && !!R.steps.removal && R.steps.removal.noDamage && R.steps.removal.after.inList === false && R.steps.tap.pass && R.steps.ghost.pass && R.steps.afterSwing.persistCalls.length === 1;
  writeFileSync(join(outDir, 'result.json'), JSON.stringify(R, null, 1));
  console.log(JSON.stringify(R));
} finally { await browser.close(); }
