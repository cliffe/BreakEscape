// Real-input combat probe (combat rework, Step 0c). Fights one NPC per fresh game under a fixed
// policy and reports time to KO, damage taken and the attack outcome counters.
//
// Every input is a real key press through Playwright (page.keyboard.down / up: arrows to walk, F to punch,
// Q to block), never a bridge shortcut. Reads come from window.__test.combat (observe, outcomes) and the
// live systems. Needs a server on --port (tools/playtest/start-keyless-server.sh <port>; use a port from
// 3700 to 3799, never 3000, 3001, 3085, 3086, 3098 or 3099) and a games file with one fresh game id
// per fight (tools/playtest/new-game.sh <mission>; a fight is one game, because a KO'd NPC and the player's
// HP are saved on the server).
//
//   node tools/playtest/combat-live-probe.mjs --port 3742 --games <file> \
//     [--npcs arena_brawler,arena_guarded,arena_slugger,arena_cower] \
//     [--policies mash,mash-approach,stand,block-hold,read,read-human,q-mash] [--runs 3] [--out <json>] [--sprite <key>] [--rule-off] [--jitter-ms <n>]
//
// --jitter-ms <n> (off by default, so a cell repeats one run unless it is given): every policy press gap gets a seeded offset of up to +/- n ms and
// the first press waits a seeded 0 to 2000 ms, so repeated runs of one cell differ. The seed is run, policy, npc and the game's place in the batch.
// The value is stored as jitterMs in the output JSON; use it (for example 80) on the six-run proof cells. --rule-off turns glancing hits off for a baseline.
//
// BE_SPRITE: games are made with BE_SPRITE=<key> (new-game.sh pins it on the game's own row); pass the same
// key as --sprite so the output records it, and the probe runs tools/playtest/restore-sprite.sh for every
// game it used (a quiet no-op unless an older swap left a restore file), so the owner's own pick is never left changed.
// Punch and swing lengths depend on the atlas, so the sprite is part of the result.
//
// Slice combo flags: --punch-touch (with --touch: F is a CDP tap on the Punch button), --mash-ms <n> (mash press period, default 140),
// --make-hostile-all (target and every --chain member turned hostile through their behaviours), policies block-combo (block, then a whole
// jab, jab, cross) and early-reply (jab, jab, cross then a reply tap 250 ms after the cross, in its cooldown). Every row also carries playerKo,
// glancing (bridge counters), punish (page tracker: landed punches by foe class, press and throw counts) and, for groups, groupPlayerKo,
// groupSwingsLanded, groupGlancing and groupPunish. tools/playtest/combo-gate-summary.mjs reads the JSON.
//
// Dagon slice flags: --player-hp <n> (after each load, before any input, damage the player down to n HP through playerHealth.damage and sync; recorded as
// playerHpSet), --restart-on-ko <n> (on a player KO click the KO card's Respawn button, wait for the reload and the bridge, enter --enter-room again and
// resume the policy, up to n restarts; the row carries attempts and attemptLog; not with --chain), --retarget nearest (each loop the target is the nearest
// live, visible, hostile, non-KO'd NPC, so a phase add is fought when it rises and the boss again when it falls; the row carries perTarget time and damage
// and targetSwitches), --max-ms <n> (run limit, default 60000; the Dagon gates pass 150000). Ring step-out: read, read-human, guess-early, read-punch,
// block-combo and kite keep punching on a hostile_area_windup until windUpMs - walk-out time - 800 ms, then walk out (a ring it is already outside holds still, keys up, until the wave lands) along the line away from the ring's
// centre with real arrow keys and come back after the wave; mash, mash-approach and stand stay in. Rows carry ringsSeen, ringsTaken, ringsAvoided and
// ringLog (pure parts in tools/playtest/combat-probe-helpers.mjs). Every row also records phaseEvents and barkLog from the bridge when it has them.
//
// Policies in this build: kite (steps in, punches once, steps out), retreat (backs away, no punches), combo (jab, jab, cross at 450 ms, 1100 ms pause), mash, mash-approach, stand, block-hold, read (before the parry slice: it blocks
// like block-hold and throws jab, jab, cross in each NPC recovery). The slice 2 and 4 policies (read-human,
// guess-early, q-mash, q-mash-slow) are added by those slices.
// fps is throttled to 20 with fixed steps on (window.__test.throttleFps(20)), so the timings quantise to 50 ms.
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, readFileSync, existsSync, appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { RING_PAD_PX, sidestepKeys, stepBlocked, bankEvents, ringAvoiding, ringPlan, ringPhase, nearestTarget, shouldRestart, hpDamageTo, addTargetSlice, tallyRings, markEngaged, fightTimeMs, revealPlan } from './combat-probe-helpers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const port = arg('port');
const gamesFile = arg('games');
if (!port || !gamesFile) { console.error('usage: combat-live-probe.mjs --port <n> --games <file> [--npcs a,b] [--policies p,q] [--runs N] [--out file] [--sprite key] [--walk-first] [--enter-room id] [--story]'); process.exit(2); }
if ([3000, 3001, 3085, 3086, 3098, 3099].includes(Number(port))) { console.error('refusing to use port', port); process.exit(2); }
const npcs = arg('npcs', 'arena_brawler,arena_guarded,arena_slugger,arena_cower').split(',');
const policies = arg('policies', 'mash,mash-approach,stand,block-hold,read').split(',');
const runs = Number(arg('runs', '3'));
const out = arg('out');
const spriteKey = arg('sprite', process.env.BE_SPRITE || null);
const walkFirst = process.argv.includes('--walk-first'); // walk to the NPC with the bridge's real-physics moveToNear first (an NPC in another room)
const enterRoom = arg('enter-room', null);              // walk through real doors to this room first (bridge enterRoom, real-physics)
const revealIds = arg('reveal', '').split(',').filter(Boolean); // after load, reveal these hidden hostiles through the game's own reveal_hostiles action (applyActions), as a trigger would
const chainIds = arg('chain', '').split(',').filter(Boolean);   // after the target is down, fight these next in the same game (a group fought in order); damage and time are per target
const makeHostile = process.argv.includes('--make-hostile'); // after walking next to the NPC, turn it hostile through its behavior (a calm bystander)
const story = process.argv.includes('--story');       // start every game with the Story dial on (localStorage be_display_settings, set before load)
const makeHostileAll = process.argv.includes('--make-hostile-all'); // turn the target and every --chain member hostile through their behaviours (a calm trio, such as m10's security office)
const punchTouch = process.argv.includes('--punch-touch');       // with --touch: F becomes a CDP tap on the Punch button (press 60 ms, release), the way a phone player throws it
const mashMs = Number(arg('mash-ms', '140'));                    // mash and mash-approach press period (ms): 143 is a fast keyboard masher, 333 a phone masher
const maxMs = Number(arg('max-ms', '60000'));
const playerHp = arg('player-hp', null) === null ? null : Number(arg('player-hp'));      // damage the player down to this HP after each load
const restartOnKo = Number(arg('restart-on-ko', '0')) || 0;                              // click Respawn after a player KO, up to this many times
const retarget = arg('retarget', null);                                                  // 'nearest': fight the nearest live hostile each loop
if (retarget !== null && retarget !== 'nearest') { console.error('--retarget takes: nearest'); process.exit(2); }
if (restartOnKo && arg('chain', '')) { console.error('--restart-on-ko cannot be combined with --chain'); process.exit(2); }
const ruleOff = process.argv.includes('--rule-off');   // turn glancing hits off for each game through the test bridge (window.__test.combat.setGlancingRuleOff), for a G3 rule-off baseline
// --jitter-ms <n>: every policy press gap gets a seeded random offset of up to +/- n ms (seeded by run, policy, npc and the game's position in the batch), so repeated live runs are not byte-identical
const jitterMs = Math.max(0, Number(arg('jitter-ms', '0')) || 0);
let jitState = 1;
const seedJitter = (key) => { let h = 2166136261; for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); jitState = (h >>> 0) || 1; };
const jit = () => { if (!jitterMs) return 0; jitState = (jitState + 0x6D2B79F5) >>> 0; let t = jitState; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296; return Math.round((u * 2 - 1) * jitterMs); };
const traceFile = arg('trace', null);                  // write one row per loop (time, distance, phase, rest, push cooldown, keys) for the first fight of each cell
const traceRows = [];
const frameLogFile = arg('framelog', null);            // R7e diagnostic: one JSON row per game frame while a ring step-out is held (player body, flags, keys received, Dagon body)
const reactOnWindup = arg('react-on', 'cue') === 'windup';  // careful/mixed: press Q a human latency after the windup telegraph starts, not after the white cue
const cueTraceFile = arg('cue-trace', null);          // write per-frame cue/landing rows (scene time, cue, time to landing, anim time scale) and every parry decision, for the first fight of each cell
const pool = readFileSync(gamesFile, 'utf8').split(/\s+/).filter(Boolean);
const usedGames = [];

const KNOWN = ['block-combo', 'early-reply', 'mash', 'mash-approach', 'stand', 'block-hold', 'read', 'read-human', 'q-mash', 'q-mash-slow', 'q-mash-steady', 'guess-early', 'read-punch', 'q-hold', 'careful', 'mixed', 'kite', 'retreat', 'combo'];
const touch = process.argv.includes('--touch');       // 390x844 with touch: Q taps become CDP touchStart/touchEnd on the Block button
const tapMs = Number(arg('tap-ms', '1800'));           // q-mash-steady period: the top lock step plus 50 ms (standard key 1750 + 50; story key 2625 + 50 = 2675)
const shotPrefix = arg('shots', null);                 // screenshot prefix: first PARRY on screen, and the strain pips when two are lit
let runIndex = 0;
const keepFrames = process.argv.includes('--frames'); // keep the per-frame rows that changed (phase, NPC HP, guard events) for the frame sequence of a guard break
for (const p of policies) if (!KNOWN.includes(p)) { console.error('unknown policy', p, 'known:', KNOWN.join(',')); process.exit(2); }

const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');
const cache = join(process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache/ms-playwright'));
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const exe = process.env.PLAYWRIGHT_EXEC || join(cache, shell,
  readdirSync(join(cache, shell)).find((d) => existsSync(join(cache, shell, d, 'chrome-headless-shell'))), 'chrome-headless-shell');

const hash = (() => { try { return execFileSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD']).toString().trim(); } catch { return null; } })();
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
let page = null;
const ttsRequests = [];
let cdp = null;
let lastThrottle = null;
let playerHpSet = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A page error can kill Phaser's frame loop (the Dagon D1 ring-landing throw, 11 Dec): the probe's own reads keep working, so it
// would press into a frozen world for the whole duration. The run ends 'page-error' or 'game-loop-dead' and counts as invalid, not a loss.
let pageError = null;
const LOOP_STALL_MS = 5000;
let loopSeen = { frame: null, at: 0 };
async function loopDead() {
  const frame = await page.evaluate(() => window.game?.loop?.frame ?? null).catch(() => null);
  const now = Date.now();
  if (frame == null) return false;
  if (loopSeen.frame !== frame) { loopSeen = { frame, at: now }; return false; }
  return now - loopSeen.at >= LOOP_STALL_MS;
}
async function openGame() {
  if (page) await page.close();
  const id = pool.shift();
  if (!id) throw new Error('--games ran out of game ids');
  usedGames.push(id);
  page = await browser.newPage(touch ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1200, height: 800 } });
  cdp = touch ? await page.context().newCDPSession(page) : null;
  pageError = null;
  page.on('request', (rq) => { if (rq.method() === 'POST' && /\/tts(\b|\/|\?|$)/.test(new URL(rq.url()).pathname)) { try { ttsRequests.push({ at: Date.now(), body: String(rq.postData() || '').slice(0, 160) }); } catch (e) { ttsRequests.push({ at: Date.now(), body: '?' }); } } });   // round 3c: TTS requests, to prove a hidden variant never voices
  page.on('pageerror', (e) => { console.error('page error:', e.message.slice(0, 200)); if (!pageError) pageError = e.message.slice(0, 200); });
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  // Story is set before the game loads (the dial applies on room entry, never mid-room): display-settings reads this at import
  if (story) await page.addInitScript(() => { try { localStorage.setItem('be_display_settings', JSON.stringify({ storyMode: true })); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${id}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await afterLoad();
  return id;
}

// Everything that follows a page load: the bridge, the title and brief popups, the throttle, the in-page trackers, the ring listener, the player's HP.
// Run after the first load of a game and again after each Respawn reload (--restart-on-ko).
async function afterLoad() {
  await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test?.combat && window.player?.body, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  // The title screen and the Mission Brief notes open on every load and block walking: close each with a real Escape
  for (let i = 0; i < 12; i++) {
    const open = await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null);
    if (!open) { await page.waitForTimeout(1000); if (!(await page.evaluate(() => window.__test?.minigame?.which?.()?.id ?? null))) break; continue; }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);
  }
  if (ruleOff) console.error('rule-off', JSON.stringify(await page.evaluate(() => window.__test.combat.setGlancingRuleOff?.(true))));
  const th = await page.evaluate(() => window.__test.throttleFps?.(20));
  if (!th?.ok) console.error('throttleFps failed:', JSON.stringify(th));
  lastThrottle = th;
  // Press and landing tracker (in the page): every call to attack() and makeThrow(), and for every punch decided by classifyHits which punish-window
  // class the foe was in at that moment (staggered, inside the punish window, or closed) and whether the punch was open. Reset per fight or group.
  await page.evaluate(() => {
    const pc = window.playerCombat, nc = window.npcCombat;
    const pw = window.__pw = { ids: {}, throws: [], presses: [], hits: [] };
    const sn = () => Math.round(nc.sceneNow());
    const origAttack = pc.attack.bind(pc);
    pc.attack = (...a) => { const wasPunching = pc.isPunching; const q = pc.queuedPress; const r = origAttack(...a); if (pw.presses.length < 4000) pw.presses.push({ t: sn(), queuedArg: !!a[1]?.queued, busy: wasPunching, hadQueued: q, r }); return r; };
    const origMake = pc.makeThrow.bind(pc);
    pc.makeThrow = (step, fresh) => { const rec = origMake(step, fresh); if (pw.throws.length < 4000) pw.throws.push({ t: sn(), step, fresh }); return rec; };
    // every damageNPC from a punch, so a hit can be matched to its classification (pw.hits, in the same order per foe)
    const hs = window.npcHostileSystem; const origDmg = hs.damageNPC.bind(hs);
    hs.damageNPC = (id, d, ...r) => { if (pw.hits.length < 300 && pc.isPunching !== undefined) pw.dmg = (pw.dmg || []).concat([{ t: sn(), id, d }]).slice(-300); return origDmg(id, d, ...r); };
    const origClass = pc.classifyHits.bind(pc);
    pc.classifyHits = (hits) => {
      const out = origClass(hits);
      for (const [id, info] of out) {
        const r = (pw.ids[id] ||= { landed: 0, staggered: 0, inWindow: 0, closed: 0, open: 0, glanced: 0, openInWindow: 0, freshOpen: 0, carried: 0 });
        r.landed++;
        if (pw.hits.length < 300) pw.hits.push({ t: sn(), id, open: !!info.open, split: !!info.cleaveSplit, fresh: pc.throwRecord?.fresh === true });
        const stag = nc.isStaggered(id), win = !stag && nc.isInPunishWindow(id);
        if (stag) r.staggered++; else if (win) r.inWindow++; else r.closed++;
        if (info.open) r.open++; else r.glanced++;
        if (win && info.open) r.openInWindow++;
        if (pc.throwRecord?.carryOpen?.has?.(id)) r.carried++;
      }
      return out;
    };
  });
  if (story) {
    const live = await page.evaluate(() => ({ mode: window.beStoryMode === true, dial: window.npcHostileSystem?.fightDifficulty?.() }));
    if (!live.mode || live.dial !== 'story') console.error('--story did not take effect:', JSON.stringify(live));
  }
  // Ring tracker: every hostile_area_windup (with the ringing NPC's position, the ring's centre) and every wave outcome, heard through the page's
  // own dispatcher. Proved by P0 before any gate relies on it.
  await page.evaluate(() => {
    const ed = window.eventDispatcher; if (!ed || window.__ring) return;
    const spriteOf = (id) => { for (const r of Object.values(window.rooms || {})) { const x = (r.npcSprites || []).find((q) => q && q.npcId === id && !q.destroyed); if (x) return x; } return null; };
    const R = (window.__ring = { windups: [], waves: [] });
    ed.on('hostile_area_windup', (e) => { const d = e?.data ?? e; const sp = spriteOf(d.npcId); R.windups.push({ npcId: d.npcId, ring: d.ring, radius: d.radius, windUpMs: d.windUpMs, at: performance.now(), cx: sp?.body?.center?.x ?? sp?.x ?? null, cy: sp?.body?.center?.y ?? sp?.y ?? null, stepped: false }); });
    ed.on('hostile_area_wave', (e) => {
      const d = e?.data ?? e; const pl = window.player;
      const w = [...R.windups].reverse().find((q) => q.npcId === d.npcId && q.ring === d.ring) || null;
      // the player and the ring centre at the wave, for diagnosing a hit that should have missed
      R.waves.push({ npcId: d.npcId, ring: d.ring, outcome: d.outcome, damage: d.damage, at: performance.now(),
        px: pl ? (pl.body?.center?.x ?? pl.x) : null, py: pl ? (pl.body?.center?.y ?? pl.y) : null, cx: w?.cx ?? null, cy: w?.cy ?? null, radius: w?.radius ?? null });
    });
  });
  if (frameLogFile) {
    await page.evaluate((npcId) => {
      if (window.__fl) return;
      const F = window.__fl = { on: false, rows: [], keys: [] };
      const sprOf = (id) => { for (const r of Object.values(window.rooms || {})) { const x = (r.npcSprites || []).find((q) => q && q.npcId === id && !q.destroyed); if (x) return x; } return null; };
      document.addEventListener('keydown', (e) => { if (F.on) F.keys.push('v' + e.key + (e.repeat ? 'r' : '')); }, true);
      document.addEventListener('keyup', (e) => { if (F.on) F.keys.push('^' + e.key); }, true);
      window.game.events.on('postupdate', () => {
        if (!F.on || F.rows.length > 400) return;
        const p = window.player, b = p?.body, pc = window.playerCombat, sp = sprOf(npcId), nb = sp?.body;
        if (!b) return;
        F.rows.push({ t: Math.round(performance.now()), x: Math.round(b.center.x), y: Math.round(b.center.y), vx: Math.round(b.velocity.x), vy: Math.round(b.velocity.y),
          blk: ['left', 'right', 'up', 'down'].filter((k) => b.blocked[k] || b.touching[k]).join(''), guard: pc?.isBlocking === true, stun: !!pc?.isStunned?.(), punch: pc?.isPunching === true,
          dis: p.disableMovement === true, ko: !!window.playerHealth?.isKO?.(), modal: window.MinigameFramework?.currentMinigame ? 1 : 0,
          nx: nb ? Math.round(nb.center.x) : null, ny: nb ? Math.round(nb.center.y) : null, nw: nb ? Math.round(nb.width) : null, nh: nb ? Math.round(nb.height) : null,
          sepx: nb ? Math.round(b.center.x - nb.center.x) : null, sepy: nb ? Math.round(b.center.y - nb.center.y) : null, keys: F.keys.splice(0).join(',') });
      });
    }, npcs[0]);
  }
  if (playerHp !== null && Number.isFinite(playerHp)) {
    const hp = await page.evaluate(() => window.playerHealth?.getHP?.());
    const dmg = hpDamageTo(hp, playerHp);
    if (dmg > 0) await page.evaluate(async (d) => { window.playerHealth.damage(d); if (window.stateSync?.sync) await Promise.race([window.stateSync.sync(), new Promise((r) => setTimeout(r, 2000))]); }, dmg);
    playerHpSet = await page.evaluate(() => window.playerHealth?.getHP?.());
    await page.waitForTimeout(500);
  }
}

// One read of everything a policy needs, in one round trip
const look = (npcId) => page.evaluate((id) => {
  let sp = null;
  for (const r of Object.values(window.rooms || {})) { const s = (r.npcSprites || []).find((x) => x && x.npcId === id && !x.destroyed); if (s) { sp = s; break; } }
  const pl = window.player;
  const st = window.npcHostileSystem?.getState?.(id);
  const rec = window.npcCombat?.attackRecord?.(id) || null;
  return {
    px: pl.x, py: pl.y, nx: sp?.x ?? null, ny: sp?.y ?? null, pdir: pl.lastDirection ?? null, pBlk: window.playerCombat?.isBlocking === true,
    // body centres, which the engine's ring reads (npcCentre, playerFeet); sprite x/y only as the fallback
    pcx: pl.body?.center?.x ?? pl.x, pcy: pl.body?.center?.y ?? pl.y, ncx: sp?.body?.center?.x ?? sp?.x ?? null, ncy: sp?.body?.center?.y ?? sp?.y ?? null,
    pHp: window.playerHealth?.getHP?.(), pKo: !!window.playerHealth?.isKO?.(),
    nHp: st?.currentHP ?? null, nKo: !!st?.isKO, hostile: !!st?.isHostile,
    recId: rec?.id ?? null, cue: !!window.attackTelegraph?.isCue?.(id),
    phase: rec?.phase ?? null, tele: !!window.attackTelegraph?.isActive?.(id),
    attacking: !!window.npcCombat?.npcAttacking?.has?.(id),
    rest: (() => { const c = window.npcCombat; return c ? Math.round((c.restUntil.get(id) || 0) - c.sceneNow()) : null; })(),
    sincePush: (() => { const c = window.npcCombat; const l = c?.lastPushAt?.get(id); return l === undefined ? null : Math.round(c.sceneNow() - l); })(),
    parried: window.npcCombat?.outcomesFor?.(id)?.parried ?? 0, strain: Math.round(window.playerCombat?.strainValue?.() ?? 0), strainLit: window.playerHUD?._strainLit ?? 0, stunned: !!window.playerCombat?.isStunned?.(), pn: performance.now(),
    cueSeen: (window.__cueSeen && window.__cueSeen.id === (rec?.id ?? null)) ? window.__cueSeen.t : null,
    staggered: !!window.npcCombat?.isStaggered?.(id), moving: window.npcBehaviorManager?.getBehavior?.(id)?.isMoving === true,
    bounds: (() => { const r = window.rooms?.[window.currentPlayerRoom || window.currentRoom]; const w = r?.map?.widthInPixels, h = r?.map?.heightInPixels; if (!r?.position || !w || !h) return null; const T = 32; return { x0: r.position.x + T, y0: r.position.y + 2 * T, x1: r.position.x + w - T, y1: r.position.y + h - T }; })(),
    sprite: window.breakEscapeConfig?.playerSprite || window.gameScenario?.player?.pinnedSprite || window.gameScenario?.player?.spriteSheet || null
  };
}, npcId);

// Real keys. Arrows are held and swapped as the target moves; F and Q go down and up as a player's would.
const held = new Set();
async function setHeld(want) {
  for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
}
const steer = (s, stopPx) => {
  const dx = s.nx - s.px, dy = s.ny - s.py, d = Math.hypot(dx, dy);
  if (d <= stopPx) return new Set();
  const want = new Set();
  if (Math.abs(dx) > 14) want.add(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
  if (Math.abs(dy) > 14 || want.size === 0) want.add(dy > 0 ? 'ArrowDown' : 'ArrowUp');
  return want;
};
let qDown = false;
// Block button centre, for touch taps
const blockPoint = () => page.evaluate(() => { const r = document.getElementById('hud-block-button')?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; });
async function blockDown() { if (touch) { const p = await blockPoint(); if (p) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); } else await page.keyboard.down('q'); }
async function blockUp() { if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {}); else await page.keyboard.up('q').catch(() => {}); }
async function tapQ(ms = 80) { if (qDown) return; qDown = true; await blockDown(); setTimeout(async () => { await blockUp(); qDown = false; }, ms); }
let fDown = false;
let engagedAtMs = null; // first engagement of the current fight (Date.now()): first punch, first landed hit or first hit taken; reset per fight
const punchPoint = () => page.evaluate(() => { const r = document.getElementById('hud-punch-button')?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; });
async function pressF() {
  if (fDown) return; fDown = true;
  engagedAtMs = markEngaged(engagedAtMs, Date.now(), true);
  if (touch && punchTouch) {
    // A real touch on the Punch button. Its own touch id (1), so a held Block touch (id 0) is not lifted by it.
    const p = await punchPoint();
    if (p) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p, id: 1 }] });
    setTimeout(async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {}); fDown = false; }, 60);
    return;
  }
  await page.keyboard.down('f'); setTimeout(async () => { await page.keyboard.up('f').catch(() => {}); fDown = false; }, 60);
}

// Seeded reaction time for one swing: mean 250 ms, spread 50 ms (sum of three uniforms), clipped to 250 +/- 100. Seeded by run and swing id, so runs differ.
function humanLatency(run, recId) {
  let a = (run * 7919 + recId * 104729 + 12345) >>> 0;
  const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const z = (rnd() + rnd() + rnd() - 1.5) * 2; // about N(0, 1)
  return Math.max(150, Math.min(350, 250 + z * 50));
}

// --reveal: through the game's own reveal_hostiles action; run on the first load and again after each Respawn reload
async function revealHidden(ids) {
  if (!ids.length) return;
  console.error('reveal', JSON.stringify(await page.evaluate((list) => { window.applyActions([{ type: 'reveal_hostiles', npcs: list }]); return list; }, ids)));
  await page.waitForTimeout(1500);
}

async function fight(npcId, policy, run = 0, reuseGame = null) {
  const gid = reuseGame || await openGame();
  await revealHidden(revealPlan({ ids: revealIds, reuseGame, afterRespawn: false }));
  // Group fights (--chain): the counters, KO times and damage are tracked per NPC for the whole group from the first frame, in the page, so an NPC that
  // is cleaved down by the first target's punches keeps its real KO time and the swings it made meanwhile, and a hit is charged to whoever struck it.
  // (Resetting a chain member's counters when its own fight starts, and charging the HP lost to whichever fight was running, were slice 6's m2.)
  const grpIds = chainIds.length ? [npcId, ...chainIds] : null;
  const grpFollow = !!(grpIds && reuseGame);
  if (grpIds && !reuseGame) await page.evaluate((ids) => {
    for (const id of ids) window.npcCombat?.resetOutcomes?.(id);
    const g = (window.__grp = { t0: performance.now(), ids, ko: {}, dmg: {}, hits: {}, hp: {}, other: 0 });
    const hp = window.playerHealth; const orig = hp.damage.bind(hp);
    hp.damage = (amount, source, ...rest) => { const before = hp.getHP(); const r = orig(amount, source, ...rest); const lost = Math.max(0, before - hp.getHP()); if (source && ids.includes(source.npcId)) g.dmg[source.npcId] = (g.dmg[source.npcId] || 0) + lost; else g.other += lost; return r; };
    const tick = () => {
      for (const id of ids) {
        const st = window.npcHostileSystem?.getState?.(id); if (!st) continue;
        if (g.hp[id] !== undefined && st.currentHP < g.hp[id]) g.hits[id] = (g.hits[id] || 0) + 1;
        g.hp[id] = st.currentHP;
        if (st.isKO && g.ko[id] === undefined) g.ko[id] = Math.round(performance.now() - g.t0);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, grpIds);
  if (!grpFollow && !grpIds) await page.evaluate((id) => { window.npcCombat?.resetOutcomes?.(id); }, npcId);
  if (!grpFollow) await page.evaluate((ids) => { for (const id of ids) { window.npcCombat?.resetGlancingCounts?.(id); window.npcCombat?.resetGlancing?.(id); } const pw = window.__pw; if (pw) { pw.ids = {}; pw.throws.length = 0; pw.presses.length = 0; } }, grpIds || [npcId]);
  await page.evaluate((id) => { window.__test.combat.observe?.(id); }, npcId);
  if (enterRoom) console.error('enterRoom', JSON.stringify(await page.evaluate(async (r) => { const x = await window.__test.enterRoom(r, { timeoutMs: 60000 }); return { ok: x?.ok ?? null, reason: x?.reason ?? null, room: window.currentPlayerRoom }; }, enterRoom).catch((e) => String(e))));
  if (walkFirst) await page.evaluate((id) => window.__test.moveToNear(id, { timeoutMs: 40000 }).catch(() => null), npcId);
  if (makeHostile) await page.evaluate((id) => window.npcBehaviorManager.getBehavior(id).setHostile(true), npcId);
  if (makeHostileAll && !grpFollow) console.error('make-hostile-all', JSON.stringify(await page.evaluate((ids) => ids.map((id) => { try { window.npcBehaviorManager.getBehavior(id).setHostile(true); return [id, true]; } catch (e) { return [id, String(e).slice(0, 80)]; } }), grpIds || [npcId])));
  // A hidden member (m10's vector_so is initiallyHidden until a trigger shows it) is hostile but never in the room; reveal the whole group through the game's own action
  if (makeHostileAll && !grpFollow) { console.error('make-hostile-all reveal', JSON.stringify(await page.evaluate((ids) => { try { const shown = (id) => Object.values(window.rooms || {}).some((r) => (r?.npcSprites || []).some((sp) => sp?.npcId === id && sp.visible)); const hidden = ids.filter((id) => !shown(id)); if (hidden.length) window.applyActions([{ type: 'reveal_hostiles', npcs: hidden }]); return hidden; } catch (e) { return String(e).slice(0, 80); } }, grpIds || [npcId]))); await page.waitForTimeout(1000); }
  if (traceFile) await page.evaluate(() => {
    const pc = window.playerCombat; const ev = (window.__traceEv = []); const T = () => Math.round(performance.now());
    for (const name of ['attack', 'punch', 'checkForHits', 'applyDamage', 'startBlock', 'endBlock', 'finishPunch']) {
      const orig = pc?.[name]; if (typeof orig !== 'function') continue;
      pc[name] = function (...a) { const r = orig.apply(this, a); ev.push({ t: T(), fn: name, blocking: this.isBlocking, punching: this.isPunching, r: typeof r === 'boolean' ? r : undefined }); return r; };
    }
  });
  if (cueTraceFile) await page.evaluate((id) => {
    const nc = window.npcCombat, pc = window.playerCombat; const ev = (window.__cueEv = []); const sn = () => Math.round(nc.sceneNow() * 10) / 10;
    const spriteOf = () => { for (const r of Object.values(window.rooms || {})) { const x = (r.npcSprites || []).find((q) => q && q.npcId === id && !q.destroyed); if (x) return x; } return null; };
    const origConsume = pc.consumeParry.bind(pc);
    pc.consumeParry = (landAt, ...rest) => { const bp = pc.blockPress ? { at: pc.blockPress.at, source: pc.blockPress.source } : null; const r = origConsume(landAt, ...rest); ev.push({ k: 'consume', now: sn(), landAt: Math.round(landAt * 10) / 10, press: bp, lead: bp ? Math.round((landAt - bp.at) * 10) / 10 : null, ok: r, win: pc.parryWindow(bp?.source || 'key') }); return r; };
    const origStart = pc.startBlock.bind(pc);
    pc.startBlock = (...a) => { const ttl = nc.timeToLanding(id); const r = origStart(...a); ev.push({ k: 'press', now: sn(), ttl: ttl == null ? null : Math.round(ttl * 10) / 10, cue: !!window.attackTelegraph?.isCue?.(id) }); return r; };
    let last = null;
    const frame = () => { const sp = spriteOf(); const ttl = nc.timeToLanding(id); const cue = !!window.attackTelegraph?.isCue?.(id);
      const ts = sp?.anims?.timeScale ?? null; const row = { k: 'f', now: sn(), ttl: ttl == null ? null : Math.round(ttl * 10) / 10, cue, ts, phase: nc.attackRecord(id)?.phase ?? null };
      if (ttl != null && sp && window.player) { row.blk = pc.isBlocking === true; row.dir = window.player.lastDirection; row.dx = Math.round(sp.x - window.player.x); row.dy = Math.round(sp.y - window.player.y); }
      const key = `${row.cue}|${row.ts}|${row.phase}`; if (ttl != null || last !== null) { if (ev.length < 20000) ev.push(row); } last = ttl == null ? null : key; requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }, npcId);
  await page.evaluate((id) => {
    // The page records when the white step is first seen for each swing, so a policy reacts to the cue and not to the probe's own loop delay
    window.__cueSeen = null;
    const tick = () => { const rec = window.npcCombat?.attackRecord?.(id); if (rec && window.attackTelegraph?.isCue?.(id) && window.__cueSeen?.id !== rec.id) window.__cueSeen = { id: rec.id, t: performance.now() }; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, npcId);
  loopSeen = { frame: null, at: Date.now() };
  const first = await look(npcId);
  const t0 = Date.now(); let startHp = first.pHp; engagedAtMs = null;
  const res = { npcId, policy, game: gid, sprite: first.sprite, stoppedBecause: 'duration', playerDamage: 0, punchesLanded: 0, swingsSeen: 0, timeToKoMs: null };
  // Dagon slice state: the current target (--retarget nearest), per-target time and damage, restarts (--restart-on-ko), the ring step-out in hand
  let lastDiagRec = null;
  let target = npcId, lastPHp = first.pHp, lastSliceAt = t0, restarts = 0, bankedDamage = 0, ringSeen = 0, ringAct = null;
  const perTarget = {}, attemptLog = [], switches = [], ringBank = { windups: [], waves: [] }, eventBank = { phaseEvents: [], barkLog: [] };
  if (playerHpSet !== null) res.playerHpSet = playerHpSet;
  let kite = null, lastLandedAt = Date.now(), nextFace = 0; let adjacentMs = 0, lastTick = t0, lastNpcHp = first.nHp, adjacentSeen = false;
  const shots = {}; let shotParried = 0; let tapped = null, tapDueAt = 0, guessed = null; const lats = []; let wasSeen = false, blocking = false, qUpAt = 0, comboLeft = 0, nextF = 0, wasAttacking = false, recoveryAt = 0;
  const ADJ = 28;
  let cueRec = null, cueSwingN = 0, wantBlock = false, blockPresses = 0; // careful and mixed: one block decision per telegraphed swing
  seedJitter(`${run}|${policy}|${npcId}|${usedGames.length}`);
  // --jitter-ms also starts the run at a seeded phase: no press before 0 to 2000 ms after the loop starts (the walk in counts towards it)
  // Only policies that gate their presses on nextF are shifted by this; stand and block-hold do not use it, so their runs do not vary.
  if (jitterMs) nextF = Date.now() + Math.round(((jit() / jitterMs + 1) / 2) * 2000);
  for (;;) {
    const now = Date.now();
    if (pageError) { res.stoppedBecause = 'page-error'; res.pageError = pageError; break; }
    if (await loopDead()) { res.stoppedBecause = 'game-loop-dead'; break; }
    let s = await look(target);
    // Per-target time and the player damage taken since the last loop, charged to the target of that slice
    if (s.pHp != null && lastPHp != null && s.pHp < lastPHp) engagedAtMs = markEngaged(engagedAtMs, now, true);
    if (s.pHp != null) { addTargetSlice(perTarget, target, now - lastSliceAt, Math.max(0, (lastPHp ?? s.pHp) - s.pHp)); lastPHp = s.pHp; }
    lastSliceAt = now;
    if (retarget === 'nearest') {
      const cands = await page.evaluate(() => {
        const out = [];
        for (const r of Object.values(window.rooms || {})) for (const sp of r.npcSprites || []) {
          if (!sp || sp.destroyed || !sp.npcId) continue;
          const st = window.npcHostileSystem?.getState?.(sp.npcId); if (!st) continue;
          if (window.npcManager?.isHiddenByMapping?.(sp.npcId)) continue;
          out.push({ id: sp.npcId, x: sp.x, y: sp.y, hostile: !!st.isHostile, ko: !!st.isKO, visible: sp.visible !== false && sp.active !== false });
        }
        return out;
      });
      const pick = nearestTarget(cands, { x: s.px, y: s.py });
      if (pick && pick !== target) { switches.push({ atMs: now - t0, from: target, to: pick }); target = pick; s = await look(target); }
    }
    if (s.nx == null) { res.stoppedBecause = 'lost-sprite'; break; }
    if (s.nKo) { res.stoppedBecause = 'npc-ko'; res.timeToKoMs = now - t0; break; } // (a group fight's real KO times come from the page tracker below)
    if (s.pKo) {
      if (shouldRestart({ playerKo: true, restarts, max: restartOnKo })) {
        // Respawn through the KO card's own button (a real click), wait for the reload and the bridge, then go back to the target's room
        restarts++;
        { const ev = await page.evaluate(() => ({ phaseEvents: window.__test.combat.phaseEvents?.() ?? null, barkLog: window.__test.combat.barkLog?.() ?? null })).catch(() => null); if (ev) { eventBank.phaseEvents.push(...(ev.phaseEvents || [])); eventBank.barkLog.push(...(ev.barkLog || [])); } }
        { const lg = await page.evaluate(() => window.__ring ? { windups: window.__ring.windups, waves: window.__ring.waves } : null).catch(() => null); if (lg) { ringBank.windups.push(...lg.windups); ringBank.waves.push(...lg.waves); } }
        bankedDamage += Math.max(0, (startHp ?? 0) - (s.pHp ?? 0));
        attemptLog.push({ attempt: restarts, endedBecause: 'player-ko', atMs: now - t0, targetHp: s.nHp, target });
        await setHeld(new Set()); if (qDown) await blockUp(); blocking = false; qDown = false; fDown = false; tapped = null; tapDueAt = 0; comboLeft = 0; wasAttacking = false; ringAct = null;
        const btn = page.locator('#game-over-respawn-btn');
        try { await btn.waitFor({ state: 'visible', timeout: 20000 }); } catch (e) { res.stoppedBecause = 'no-respawn-button'; break; }
        await page.waitForTimeout(500);   // the panel ignores presses begun in its first 400 ms (PRESS_GUARD_MS)
        await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }), btn.click()]);
        await afterLoad();
        await revealHidden(revealPlan({ ids: revealIds, reuseGame, afterRespawn: true }));
        if (enterRoom) console.error('enterRoom', JSON.stringify(await page.evaluate(async (r) => { const x = await window.__test.enterRoom(r, { timeoutMs: 60000 }); return { ok: x?.ok ?? null, reason: x?.reason ?? null, room: window.currentPlayerRoom }; }, enterRoom).catch((e) => String(e))));
        if (walkFirst) await page.evaluate((id) => window.__test.moveToNear(id, { timeoutMs: 40000 }).catch(() => null), npcId);
        await page.evaluate((id) => { window.__test.combat.observe?.(id); window.__cueSeen = null; const tick = () => { const rec = window.npcCombat?.attackRecord?.(id); if (rec && window.attackTelegraph?.isCue?.(id) && window.__cueSeen?.id !== rec.id) window.__cueSeen = { id: rec.id, t: performance.now() }; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }, npcId);
        target = npcId; ringSeen = 0;
        const again = await look(target); startHp = again.pHp; lastPHp = again.pHp; lastSliceAt = Date.now(); lastNpcHp = again.nHp;
        continue;
      }
      res.stoppedBecause = 'player-ko'; break;
    }
    if (now - t0 >= maxMs) break;
    const dist = Math.hypot(s.nx - s.px, s.ny - s.py);
    const adj = dist <= ADJ + 12;
    if (adj) { adjacentSeen = true; adjacentMs += now - lastTick; }
    lastTick = now;
    if (lastNpcHp != null && s.nHp != null && s.nHp < lastNpcHp) { res.punchesLanded++; lastLandedAt = now; engagedAtMs = markEngaged(engagedAtMs, now, true); }
    lastNpcHp = s.nHp;
    const attacking = s.phase !== null;
    // Block diagnosis (Dagon round 2): once per swing record, the facing, the vector the engine's cover test reads (sprite x/y minus player x/y) and whether the guard was up
    if (attacking && s.recId !== null && s.recId !== lastDiagRec) { lastDiagRec = s.recId; (res.swingDiag ||= []).push({ rec: s.recId, phase: s.phase, t: now - t0, dir: s.pdir, dx: Math.round(s.nx - s.px), dy: Math.round(s.ny - s.py), guardUp: s.pBlk, q: qDown, dist: Math.round(Math.hypot(s.nx - s.px, s.ny - s.py)) }); }
    // Facing: a player arriving by the bridge's walk may face away. When adjacent with no hit landed for 1.5 s (and no swing to dodge), tap the arrow toward the NPC (a real key press) so the punches face it
    if (adj && !attacking && !held.size && now - lastLandedAt > 1500 && now >= nextFace && policy !== 'stand') {
      nextFace = now + 1500;
      const dx = s.nx - s.px, dy = s.ny - s.py;
      const k = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
      await page.keyboard.down(k); await sleep(90); await page.keyboard.up(k);
    }

    // Ring step-out (read-style policies): on a new hostile_area_windup plan the walk out; keep the policy's own punching until the step-out time, then hold the
    // arrow keys away from the ring's centre until the wave lands, then carry on (the normal steering walks back in)
    if (ringAvoiding(policy)) {
      const rg = await page.evaluate(() => window.__ring ? { n: window.__ring.windups.length, last: window.__ring.windups[window.__ring.windups.length - 1] || null, pn: performance.now() } : null);
      if (rg && rg.n > ringSeen && rg.last) {
        ringSeen = rg.n;
        const plan = ringPlan({ windUpMs: rg.last.windUpMs, radiusTiles: rg.last.radius, player: { x: s.pcx ?? s.px, y: s.pcy ?? s.py }, centre: { x: rg.last.cx ?? s.ncx ?? s.nx, y: rg.last.cy ?? s.ncy ?? s.ny }, bounds: s.bounds });
        ringAct = { idx: rg.n - 1, plan, at: rg.last.at };
      }
      if (ringAct && rg) {
        const ph = ringPhase(ringAct.plan, rg.pn - ringAct.at);
        if (ph === 'step') {
          await page.evaluate((i) => { if (window.__ring?.windups[i]) window.__ring.windups[i].stepped = true; if (window.__fl) window.__fl.on = true; }, ringAct.idx);
          // reactive fallback: the keys are walking into something (under 8 px in 250 ms), so sidestep
          const cur = { x: s.pcx ?? s.px, y: s.pcy ?? s.py };
          if (!ringAct.first) ringAct.first = { x: Math.round(cur.x), y: Math.round(cur.y) };
          ringAct.lastPos = { x: Math.round(cur.x), y: Math.round(cur.y) };
          if (!ringAct.s0) ringAct.s0 = { ...cur, at: rg.pn };
          else if (!ringAct.reactive && stepBlocked(ringAct.s0, cur, rg.pn - ringAct.s0.at)) {
            ringAct.reactive = true;
            const centre = { x: rg.last?.cx ?? s.ncx ?? s.nx, y: rg.last?.cy ?? s.ncy ?? s.ny };
            ringAct.plan = { ...ringAct.plan, keys: sidestepKeys(cur, centre, s.bounds, ringAct.plan.radiusPx + RING_PAD_PX).keys };
            ringAct.s0 = { ...cur, at: rg.pn };
          }
          else if (ringAct.reactive && !ringAct.flipped && stepBlocked(ringAct.s0, cur, rg.pn - ringAct.s0.at)) {
            // R7d: the sidestep is blocked too (a prop or wall to that side, 5 dim rings held ArrowLeft without moving): try the opposite way once
            ringAct.flipped = true;
            const opp = { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft', ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp' };
            ringAct.plan = { ...ringAct.plan, keys: ringAct.plan.keys.map((k) => opp[k] || k) };
            ringAct.s0 = { ...cur, at: rg.pn };
          }
          // R7d: a raised guard roots the player (player.js "stand in guard, no walking"), so drop Q before walking out. R7e: careful holds Q through blocking (not qDown, which is only the tap), so test both or the guard stays up
          if (qDown || blocking) { await blockUp(); blocking = false; qDown = false; }
          await setHeld(new Set(ringAct.plan.keys));
          await sleep(35);
          continue;
        }
        if (ph === 'hold') {
          // not in the ring: no punching and no walking in until the wave has landed
          await setHeld(new Set());
          if (qDown) { await blockUp(); blocking = false; qDown = false; }
          await sleep(35);
          continue;
        }
        if (ph === 'done') {
          // diagnostic (R7d): where each ring step-out began and ended, with the keys and whether the reactive sidestep fired
          console.error('ringstep', JSON.stringify({ idx: ringAct.idx, needed: ringAct.plan.needed, sidestep: ringAct.plan.sidestep, keys: ringAct.plan.keys, reactive: !!ringAct.reactive, flipped: !!ringAct.flipped, first: ringAct.first || null, last: ringAct.lastPos || null, dist: Math.round(ringAct.plan.dist), radiusPx: ringAct.plan.radiusPx }));
          if (frameLogFile) {
            const fl = await page.evaluate(() => { if (!window.__fl) return null; window.__fl.on = false; const r = window.__fl.rows.splice(0); window.__fl.keys.length = 0; return r; }).catch(() => null);
            if (fl?.length) appendFileSync(frameLogFile, JSON.stringify({ ring: ringAct.idx, keys: ringAct.plan.keys, reactive: !!ringAct.reactive, rows: fl }) + '\n');
          }
          ringAct = null;
        }
      }
    }

    // walking: toward the NPC whenever out of reach (every policy walks in; stand then stands)
    // block-hold and read close to punch range (32 px) before they jab: an idle NPC at 35 to 40 px is inside 'adj' but outside the punch reach
    const approaching = (policy === 'block-hold' || policy === 'block-combo' || policy === 'read' || policy === 'read-human' || policy === 'guess-early' || policy === 'read-punch' || policy === 'q-hold' || policy === 'careful' || policy === 'mixed') ? dist > 32 : !adj;
    if (policy === 'kite') {
      // Plan kite: step in, punch once, step out. After each punch (or whenever the NPC is winding up or swinging inside 70 px) retreat to
      // 70 px and wait out its swing and rest; step back in only once the NPC is idle and its rest is over, then punch once more.
      if (!kite) kite = { mode: 'in', outUntil: 0 };
      const dx = s.px - s.nx, dy = s.py - s.ny;
      const away = () => { const w = new Set(); if (Math.abs(dx) > 8) w.add(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); if (Math.abs(dy) > 8 || w.size === 0) w.add(dy > 0 ? 'ArrowDown' : 'ArrowUp'); return w; };
      // A punch lands at the end of its animation (about 500 ms after the press): stay put until it has, or the step out beats it
      const settling = kite.punchedAt && now - kite.punchedAt < 650;
      if (attacking && dist < 70 && !settling) kite.mode = 'out';
      if (kite.mode === 'out' && settling) {
        await setHeld(new Set());
      } else if (kite.mode === 'out') {
        await setHeld(dist < 70 ? away() : new Set());
        if (now >= kite.outUntil && !attacking && (dist >= 70 || adj)) kite.mode = 'in'; // a chasing brawler stays on top of the player, so a finished swing is also the cue to punch
      } else {
        await setHeld(adj ? new Set() : steer(s, ADJ));
        if (adj && !attacking && now >= nextF) { nextF = now + jit() + 140; await pressF(); kite.mode = 'out'; kite.punchedAt = now; kite.outUntil = now + 1200; kite.punches = (kite.punches || 0) + 1; }
      }
    } else if (policy === 'retreat') {
      // No punches: back away from the NPC while it is within 110 px, otherwise wait (records what a retreating player takes)
      const dx = s.px - s.nx, dy = s.py - s.ny;
      const want = new Set();
      if (dist < 110) { if (Math.abs(dx) > 8) want.add(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); if (Math.abs(dy) > 8 || want.size === 0) want.add(dy > 0 ? 'ArrowDown' : 'ArrowUp'); }
      await setHeld(want);
    } else await setHeld(approaching ? steer(s, ADJ) : new Set());

    if (policy === 'mash') { if (adjacentSeen) { if (now >= nextF) { nextF = now + jit() + mashMs; await pressF(); } } }
    else if (policy === 'mash-approach') { if (now >= nextF) { nextF = now + jit() + mashMs; await pressF(); } }
    else if (policy === 'early-reply') {
      // The early tap of a touch player (plan G4 note): jab, jab, cross at the combo's own pace (450 ms), then a reply tap 250 ms after the cross press,
      // while the cross cooldown (1100 ms) still runs, so the press only queues and the timer throws it (never fresh). Then wait out 1700 ms and repeat.
      // press log: window.__pw.presses / throws (queued or fresh, and when the swing really started)
      if (adj && now >= nextF) {
        comboLeft = comboLeft > 0 ? comboLeft - 1 : 3;
        if (comboLeft === 3) { nextF = now + jit() + 450; }
        else if (comboLeft === 2) { nextF = now + jit() + 450; }
        else if (comboLeft === 1) { nextF = now + jit() + 250; }
        else { nextF = now + jit() + 1700; }
        await pressF();
      }
    }
    else if (policy === 'combo') {
      // jab, jab, cross at the combo's own pace (450 ms apart), then a pause, whenever adjacent: the cross that breaks a guard
      if (adj && now >= nextF) { comboLeft = comboLeft > 0 ? comboLeft - 1 : 2; nextF = now + jit() + (comboLeft === 0 ? 1100 : 450); await pressF(); }
    }
    else if (policy === 'read' || policy === 'read-human' || policy === 'guess-early' || policy === 'read-punch') {
      // Slice 4: tap Q on the white step (read: at once, the ceiling; read-human and guess-early: a human latency after it), then throw
      // jab, jab, cross in the stagger a parry opens (or in the ordinary recovery). The latency is drawn per swing (seeded by run and swing,
      // centred on 250 ms, clipped to 250 +/- 100) and counted from the frame the page first showed the cue, minus the loop's own delay.
      // guess-early also taps once during the wind-up (an isolated early guess, which must not lock the parry).
      if (policy === 'guess-early' && s.phase === 'windup' && s.recId !== null && guessed !== s.recId && !qDown) { guessed = s.recId; await tapQ(60); }
      if (s.cue && s.recId !== null && tapped !== s.recId) {
        if (tapDueAt === 0) {
          const lat = (policy === 'read' || policy === 'read-punch') ? 0 : humanLatency(run, s.recId);
          lats.push(Math.round(lat));
          tapDueAt = (s.cueSeen ?? s.pn) + lat; // page clock
        }
        if (s.pn >= tapDueAt - 20) { tapped = s.recId; tapDueAt = 0; await tapQ(80); if (policy === 'read-punch') setTimeout(() => pressF().catch(() => {}), 150); } // read-punch: a punch into the swing 150 ms after the tap, a hit-stop between the cue and the landing // 20 ms: the key goes down about one round trip after the check
      }
      if (attacking && !wasAttacking) comboLeft = 0;
      if (!attacking && wasAttacking) { comboLeft = 3; nextF = now + jit() + 100; }
      if (!attacking && !qDown && adj && comboLeft > 0 && now >= nextF) { comboLeft--; nextF = now + jit() + 300; await pressF(); }
      // A foe that never swings (a stalled or still-closed member): jab every 700 ms once 6 s have passed with no swing seen, as block-hold does, so a stall is never a policy artefact
      if (policy === 'read' && !attacking && !qDown && adj && comboLeft === 0 && res.swingsSeen === 0 && now - t0 > 6000 && now >= nextF) { nextF = now + jit() + 700; await pressF(); }
    }
    else if (policy === 'q-mash' || policy === 'q-mash-slow' || policy === 'q-mash-steady') {
      // q-mash: Q down 100 ms, up 50 ms, with F in each gap, every 150 ms; q-mash-slow every 700 ms; q-mash-steady every --tap-ms (just over the top lock step)
      const period = policy === 'q-mash' ? 150 : policy === 'q-mash-slow' ? 700 : tapMs;
      if (adj && now >= nextF) { nextF = now + jit() + period; await tapQ(100); setTimeout(() => pressF().catch(() => {}), 120); }
    }
    else if (policy === 'q-hold') {
      // Hold block from the moment of arrival and never lower it: the guard breaks on the fourth 30-damage swing
      if (adj && !blocking && !s.stunned) { await blockDown(); blocking = true; }
      if (s.stunned && !res.guardBrokeAt) { res.guardBrokeAt = { swingsStarted: (await page.evaluate((id) => window.npcCombat.outcomesFor(id), npcId)).started, strain: s.strain }; res.stoppedBecause = 'guard-break'; break; }
    }
    else if (policy === 'careful' || policy === 'mixed') {
      // Round 3 human timing: Q goes down about 250 ms (humanLatency, 250 +/- 100) after the attackTelegraph cue, not on rec.phase, and is held
      // through the landing (650 ms past the end of the phase). careful blocks every telegraphed swing; mixed blocks every other one (the 1st, 3rd, ...).
      // Between swings it throws jab, jab, cross; steps out of rings through the ringAvoiding branch above. res.blockPresses counts Q presses.
      // Round 3b: --react-on windup reacts to the "!" telegraph that shows for the whole windup (about 1.1 s before the landing); the white cue is only
      // the last 350 ms (the parry window), too short for a person to see and press a plain block. Latency is the same 250 +/- 100 ms either way.
      if ((reactOnWindup ? s.phase === 'windup' : s.cue) && s.recId !== null && s.recId !== cueRec) {
        cueRec = s.recId; cueSwingN++;
        wantBlock = policy === 'careful' || cueSwingN % 2 === 1;
        if (wantBlock) { const lat = humanLatency(run, s.recId); lats.push(Math.round(lat)); tapDueAt = (reactOnWindup ? s.pn : (s.cueSeen ?? s.pn)) + lat; }
      }
      if (wantBlock && tapDueAt && !blocking && s.pn >= tapDueAt - 20) {
        tapDueAt = 0;
        // Round 3: Dagon often stands 9 to 18 px away above or beside the player, who faces the way they last walked, and a block only covers the facing side.
        // A human turns to the boss first: a real arrow tap toward it (70 ms) when the facing does not already include that side.
        const fdx = s.nx - s.px, fdy = s.ny - s.py;
        const side = Math.abs(fdx) >= Math.abs(fdy) ? (fdx > 0 ? 'right' : 'left') : (fdy > 0 ? 'down' : 'up');
        if (!String(s.pdir || '').includes(side)) { const ak = { right: 'ArrowRight', left: 'ArrowLeft', down: 'ArrowDown', up: 'ArrowUp' }[side]; await page.keyboard.down(ak); await sleep(70); await page.keyboard.up(ak); }
        await blockDown(); blocking = true; blockPresses++;
      }
      if (blocking && !attacking && wasAttacking) qUpAt = now + 650;
      if (blocking && !attacking && qUpAt && now >= qUpAt) { await blockUp(); blocking = false; qUpAt = 0; comboLeft = 3; nextF = now + jit() + 100; }
      if (!blocking && !attacking && adj && comboLeft > 0 && now >= nextF) { comboLeft--; nextF = now + jit() + 260; await pressF(); }
      const stallOk2 = res.swingsSeen > 0 || now - t0 > 6000;
      if (!blocking && !attacking && adj && comboLeft === 0 && now >= nextF && stallOk2) { nextF = now + jit() + 700; await pressF(); }
    }
    else if (policy === 'block-hold' || policy === 'block-combo') {
      // block-combo: the same, but a whole fresh jab, jab, cross after each block (the plan's block-then-combo; the combo credit makes the whole combo open)
      if (attacking && !blocking) { await blockDown(); blocking = true; }
      // Round 2 fix: rec.phase goes null at the swing frame, before the landing (Dagon's swing ~500 ms), so a 100 ms hold dropped the guard
      // before the hit and blocked 1 of 6. Keep the guard up 650 ms past the end of the windup phase.
      if (blocking && !attacking && wasAttacking) { qUpAt = now + 650; }
      if (blocking && !attacking && qUpAt && now >= qUpAt) {
        await blockUp(); blocking = false; qUpAt = 0;
        comboLeft = policy === 'block-combo' ? 3 : 2; nextF = now + jit() + 100;
      }
      if (!blocking && !attacking && adj && comboLeft > 0 && now >= nextF) {
        comboLeft--; nextF = now + jit() + 260; await pressF();
      }
      // Adjacent and idle with no combo left (a NPC that has stopped swinging): jab every 700 ms, so a stall is never a policy artefact
      // block-combo waits for the foe's first swing (or 6 s) before the stall jab: a jab thrown at a closed foe before any block is a probe artefact
      // (the live proof showed exactly one glancing punch per run, the opening jab), not a post-block punch
      const stallOk = policy !== 'block-combo' || res.swingsSeen > 0 || now - t0 > 6000;
      if (!blocking && !attacking && adj && comboLeft === 0 && now >= nextF && stallOk) { nextF = now + jit() + 700; await pressF(); }
    }
    if (shotPrefix) {
      if (s.parried > shotParried && !shots.parry) { shots.parry = true; await page.screenshot({ path: `${shotPrefix}-parry-${policy}.png` }); }
      shotParried = s.parried;
      if (!shots.bark && (await page.evaluate(() => (window.__test.combat.barkLog?.() ?? []).length).catch(() => 0)) > 0) { shots.bark = true; await page.screenshot({ path: `${shotPrefix}-bark-${policy}.png` }); }   // round 3c: the windup bark on screen
      if (s.strainLit >= 2 && !shots.pips) { shots.pips = true; await page.screenshot({ path: `${shotPrefix}-pips-${policy}.png` }); }
    }
    if (s.attacking && !wasSeen) res.swingsSeen++;
    wasSeen = s.attacking;
    wasAttacking = attacking;
    if (traceFile) traceRows.push({ t: now - t0, dist: Math.round(dist), phase: s.phase, rest: s.rest, sincePush: s.sincePush, stag: s.staggered, moving: s.moving, blocking, f: fDown, nHp: s.nHp, pHp: s.pHp });
    await sleep(35);
  }
  await setHeld(new Set());
  if (blocking || qDown) await blockUp();
  if (lats.length) res.latenciesMs = lats;
  if (policy === 'careful' || policy === 'mixed') { res.blockPresses = blockPresses; res.telegraphedSwings = cueSwingN; }
  const obs = await page.evaluate((id) => { const o = window.__test.combat.observeStop?.() || {}; return { fps: o.fps ?? null, frames: o.frames ?? null, rows: o.rows ?? null, counters: window.__test.combat.outcomes?.(id) ?? null }; }, npcId);
  const end = await look(target);
  res.playerDamage = bankedDamage + Math.max(0, (startHp ?? 0) - (end.pHp ?? 0));
  res.attempts = restarts + 1;
  if (restartOnKo) res.restartsDone = restarts;
  if (attemptLog.length) res.attemptLog = attemptLog;
  if (retarget) { res.retarget = retarget; res.perTarget = perTarget; res.targetSwitches = switches; }
  { // ring tally and the bridge's phase and bark logs (null on a build without them)
    const lg = await page.evaluate(() => window.__ring ? { windups: window.__ring.windups, waves: window.__ring.waves } : null);
    if (lg) { lg.windups = ringBank.windups.concat(lg.windups); lg.waves = ringBank.waves.concat(lg.waves); Object.assign(res, tallyRings(lg.windups, lg.waves)); res.ringLog = lg.windups.map((w) => ({ npcId: w.npcId, ring: w.ring, stepped: w.stepped })); res.waveLog = lg.waves.map((w) => ({ npcId: w.npcId, ring: w.ring, outcome: w.outcome, px: w.px ?? null, py: w.py ?? null, cx: w.cx ?? null, cy: w.cy ?? null })); }
    res.phaseEvents = bankEvents(eventBank.phaseEvents, await page.evaluate(() => window.__test.combat.phaseEvents?.() ?? null).catch(() => null));
    res.ttsRequests = ttsRequests.slice();
    res.barkLog = bankEvents(eventBank.barkLog, await page.evaluate(() => window.__test.combat.barkLog?.() ?? null).catch(() => null));
  }
  if (grpIds) {
    const g = await page.evaluate(() => window.__grp);
    res.groupT0Ms = Math.round(g.t0);
    res.timeToKoMs = g.ko[npcId] ?? res.timeToKoMs;               // from the start of the group, not of this NPC's own fight
    res.playerDamage = g.dmg[npcId] || 0;                         // HP this NPC took off the player, whoever's fight was running
    res.punchesLanded = g.hits[npcId] || 0;                       // punches that hit this NPC, including the cleave
    res.fromGroupTracker = true;
    res.damageFromOthers = Math.round(g.other);
  }
  res.counters = obs.counters;
  res.playerKo = end.pKo || res.stoppedBecause === 'player-ko';
  res.playerKoAtMs = res.playerKo ? Date.now() - t0 : null;
  res.playerHpEnd = end.pHp ?? null;
  res.glancing = await page.evaluate((id) => window.__test.combat.glancing?.(id) ?? null, npcId);
  res.punish = await page.evaluate(() => { const pw = window.__pw; return pw ? { ids: pw.ids, throws: pw.throws.length, freshThrows: pw.throws.filter((x) => x.fresh).length, presses: pw.presses.length, queuedPresses: pw.presses.filter((x) => x.busy || x.hadQueued || (!x.r) ).length, hits: pw.hits.slice(0, 80), dmg: (pw.dmg || []).slice(0, 80) } : null; });
  if (policy === 'early-reply') res.earlyReply = await page.evaluate(() => ({ presses: window.__pw.presses.slice(0, 60), throws: window.__pw.throws.slice(0, 60) }));
  res.events = await page.evaluate((id) => window.__test.combat.events?.(id) ?? null, npcId);
  if (kite) res.kitePunches = kite.punches || 0;
  if (keepFrames) { const rows = []; let prev = ''; for (const r of obs.rows || []) { const k = JSON.stringify([r.phase, r.npcHp, r.guard]); if (k !== prev) { rows.push({ t: r.t, phase: r.phase, npcHp: r.npcHp, playerHp: r.playerHp, guard: r.guard }); prev = k; } } res.frames = rows.slice(0, 400); }
  res.fps = lastThrottle?.after ?? null; // game steps per second under the throttle (the rAF rate stays near 60)
  res.rafFps = obs.fps;
  res.elapsedMs = Date.now() - t0;
  res.engagedAtMs = engagedAtMs == null ? null : engagedAtMs - t0;   // when the fight began, from the start of the run (the walk in)
  res.fightMs = fightTimeMs(engagedAtMs, Date.now());             // elapsedMs less the walk in: the fight time the gates read
  res.fightToKoMs = !res.fromGroupTracker && res.timeToKoMs != null && engagedAtMs != null ? Math.max(0, res.timeToKoMs - (engagedAtMs - t0)) : null;
  res.adjacentMs = adjacentMs;
  res.swingsPerMinAdjacent = adjacentMs > 2000 ? Math.round(((obs.counters?.started ?? res.swingsSeen) / (adjacentMs / 60000)) * 10) / 10 : null;
  console.log(JSON.stringify({ ...res, counters: undefined }), JSON.stringify(res.counters));
  if (cueTraceFile) { const ev = await page.evaluate(() => window.__cueEv || []); writeFileSync(cueTraceFile, JSON.stringify({ npcId, policy, events: ev })); }
  if (traceFile) { const ev = await page.evaluate(() => window.__traceEv || []); writeFileSync(traceFile, JSON.stringify({ npcId, policy, rows: traceRows.splice(0), events: ev })); }
  return res;
}

const result = { source: 'combat-live-probe', commit: hash, port: Number(port), sprite: spriteKey, runs, fpsThrottle: 20, ruleOff, jitterMs, maxMs, playerHp, restartOnKo, retarget, measured: {} };
try {
  for (const npc of npcs) {
    result.measured[npc] = {};
    for (const policy of policies) {
      const rows = [];
      for (let i = 0; i < runs; i++) {
        const row = await fight(npc, policy, i);
        if (chainIds.length) {
          row.chain = [];
          for (const c of chainIds) { if (row.chain.length ? row.chain[row.chain.length - 1].stoppedBecause !== 'npc-ko' : row.stoppedBecause !== 'npc-ko') break; row.chain.push(await fight(c, policy, i, row.game)); }
          const all = [row, ...row.chain];
          row.memberStops = all.map((x) => ({ npc: x.npcId, stoppedBecause: x.stoppedBecause, timeToKoMs: x.timeToKoMs ?? null }));
          row.groupDamage = all.reduce((a, x) => a + x.playerDamage, 0);                    // the sum of what each NPC did, now charged to the right NPC
          row.groupTimeMs = all.every((x) => x.timeToKoMs != null) ? Math.max(...all.map((x) => x.timeToKoMs)) : null; // time to clear the whole group from its start
          row.groupPlayerKo = all.some((x) => x.playerKo);
          row.groupSwingsLanded = all.reduce((a, x) => a + (x.counters?.landed ?? 0), 0);   // swings that hit the player, every member
          row.groupSwingsStarted = all.reduce((a, x) => a + (x.counters?.started ?? 0), 0);
          const sum = (k) => all.reduce((a, x) => a + (x.glancing?.[k] ?? 0), 0);
          row.groupGlancing = { openHits: sum('openHits'), glanceHits: sum('glanceHits'), cleaveGlances: sum('cleaveGlances'), chainResets: sum('chainResets'), maxChain: Math.max(...all.map((x) => x.glancing?.maxChain ?? 0)) };
          const pu = { landed: 0, staggered: 0, inWindow: 0, closed: 0, open: 0, glanced: 0 };
          for (const v of Object.values(all[all.length - 1].punish?.ids || {})) for (const k of Object.keys(pu)) pu[k] += v[k] || 0; // the page tracker covers every member, so read it once, from the last snapshot
          row.groupPunish = pu;
          row.cleavedWithFirst = all.slice(1).filter((x) => x.timeToKoMs != null && row.timeToKoMs != null && x.timeToKoMs <= row.timeToKoMs + 100).map((x) => x.npcId); // KO'd in the same punch (within one frame step)
        }
        rows.push(row);
      }
      result.measured[npc][policy] = rows;
    }
  }
} finally {
  await setHeld(new Set()).catch(() => {});
  await browser.close();
  for (const id of usedGames) { if (!existsSync(join(root, `tools/playtest/sprite-restore-${id}.txt`))) continue; try { execFileSync(join(root, 'tools/playtest/restore-sprite.sh'), [id], { stdio: 'ignore' }); } catch (e) { /* no restore file: nothing to do */ } }
  if (out) { writeFileSync(out, JSON.stringify(result, null, 1) + '\n'); console.log('wrote', out); }
}
