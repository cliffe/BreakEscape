// Live proof for restart-after-conclusion (plan slice 3), success-screen leg on a fresh test_conclude_race game.
//   node tools/playtest/restart-after-conclusion-proof.mjs <port> <game_id> <out_dir>
// Needs a keyless server (see tools/playtest/new-game.sh) and playwright. Hidden browser, one session.
// Driver rule: blocking UI is dismissed only when its id is on an allow-list; anything else fails the run.
// No label matching anywhere. #scenario-success-screen is closed only by a real click on #success-screen-close.
import { createRequire } from 'node:module';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const require = createRequire(join(dirname(fileURLToPath(import.meta.url)), '../../package.json'));
const { chromium } = require('playwright');
const [port, game, OUT] = process.argv.slice(2);
const ALLOWED_MINIGAMES = new Set(['title-screen', 'notes']); // title: Enter; notes (the Mission Brief): real click on #minigame-close
const ALLOWED_BLOCKING = new Set([]);                       // ids read from the bridge, written in as found
const t0 = Date.now(); const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = (...x) => { const l = `+${((Date.now() - t0) / 1000).toFixed(1)}s ${x.join(' ')}`; console.log(l); appendFileSync(join(OUT, 'log.txt'), l + '\n'); };
const results = [];
const check = (name, ok, detail = '') => { results.push([name, ok]); log(ok ? 'PASS' : 'FAIL', name, detail); };
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
let replayLogs = 0;
page.on('console', m => { const t = m.text(); if (/Replaying mission conclusion screen on reload/.test(t)) replayLogs++; if (m.type() === 'error') log('CONSOLE-ERROR', t.slice(0, 200)); });
page.on('pageerror', e => log('PAGEERROR', String(e).slice(0, 200)));
page.on('response', r => { const u = new URL(r.url()); if (r.status() >= 400 && !/\.(png|mp3|ogg|wav|json)$/.test(u.pathname)) log('HTTP', r.status(), r.request().method(), u.pathname); if (/\/(reset|new_session|conclude)$/.test(u.pathname)) log('REQ', r.request().method(), u.pathname, r.status()); });
await page.addInitScript(() => {
  window.__mc = 0;
  const iv = setInterval(() => { if (window.eventDispatcher?.on) { clearInterval(iv); window.eventDispatcher.on('mission_concluded', () => { window.__mc++; }); } }, 5);
});
const shot = (n) => page.screenshot({ path: join(OUT, `${n}.png`) });
const screens = () => page.evaluate(() => document.querySelectorAll('#scenario-success-screen').length);
const ready = async () => { await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 }); await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 })); await page.evaluate(() => window.__test.throttleFps(20)); };
const cfg = () => page.evaluate(() => ({ missionConcludedAt: window.breakEscapeConfig?.missionConcludedAt ?? null, replaysCredits: window.breakEscapeConfig?.replaysCredits, hasProgress: window.breakEscapeConfig?.hasProgress, missionScore: window.breakEscapeConfig?.missionScore ?? null, mc: window.__mc }));
const tasks = () => page.evaluate(async (g) => { const r = await fetch(`/break_escape/games/${g}/objectives`, { headers: { Accept: 'application/json' } }); const j = await r.json(); return JSON.stringify(j).match(/"status":"[a-z]+"/g) || []; }, game);
const visible = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!(e && e.offsetParent !== null); }, sel);
const overlayUp = () => page.evaluate(() => { const o = document.getElementById('session-resume-overlay'); return !!o && getComputedStyle(o).display !== 'none'; });

// Pass the title screen, tutorial prompt and brief the way a player would. Unknown blocking UI fails the run.
async function settle(tag, { keepOverlay = false, stopAtSuccess = false } = {}) {
  let quiet = 0;
  for (let i = 0; i < 60 && quiet < 4; i++) {
    const st = await page.evaluate(() => ({ s: window.__test.getState(), tut: !!document.querySelector('#tutorial-no')?.offsetParent }));
    const mg = st.s.activeMinigame?.id || null; const bl = st.s.blockingUi || null;
    if (mg === 'title-screen') {
      const ok = await page.evaluate(() => { const p = document.querySelector('.title-screen-prompt'); return !!p && p.style.visibility !== 'hidden'; });
      if (ok) { log(tag, 'dismiss minigame: id title-screen (Enter)'); await page.keyboard.press('Enter'); quiet = 0; }
      await sleep(700); continue;
    }
    if (mg === 'notes') { log(tag, 'dismiss minigame: id notes (Mission Brief), real click on #minigame-close'); await page.locator('#minigame-close').first().click({ timeout: 4000 }).catch(() => log(tag, 'close click blocked, retry')); quiet = 0; await sleep(700); continue; }
    if (st.tut) { log(tag, 'dismiss tutorial prompt: id tutorial-no'); await page.locator('#tutorial-no').click({ timeout: 4000 }).catch(() => log(tag, 'tutorial-no click blocked, retry')); quiet = 0; await sleep(600); continue; }
    if (mg) {
      if (!ALLOWED_MINIGAMES.has(mg)) { check(`${tag}: no unexpected minigame`, false, `id=${mg}`); await shot(`fail-${tag}`); throw new Error('unexpected minigame ' + mg); }
    }
    if (bl) {
      const id = bl.id || null;
      if (id === 'scenario-success-screen' && stopAtSuccess) { log(tag, 'success screen is up (expected): settle stops, it is never dismissed here'); return; }
      if (!ALLOWED_BLOCKING.has(id)) { check(`${tag}: no unexpected blocking UI`, false, `id=${id} labels=${(bl.buttons || []).map(b => b.label).join('|')}`); await shot(`fail-${tag}`); throw new Error('unexpected blockingUi ' + id); }
    }
    if (!keepOverlay && await overlayUp()) { quiet = 0; await sleep(500); log(tag, 'resume overlay up (not dismissed by settle)'); break; }
    quiet++; await sleep(600);
  }
}
async function throwSwitch(tag) {
  const r = await page.evaluate(() => window.__test.interact('gate_switch').catch(e => ({ err: String(e) })));
  log(tag, 'interact gate_switch', JSON.stringify(r).slice(0, 160));
  for (let i = 0; i < 80 && !(await screens()); i++) await sleep(300);
}

await page.goto(`http://127.0.0.1:${port}/break_escape/games/${game}`, { waitUntil: 'domcontentloaded' });
await ready(); log('fresh load ready');
let c = await cfg(); check('fresh game: page key null, no replay', c.missionConcludedAt === null && c.replaysCredits === false, JSON.stringify(c));
await sleep(3000); await settle('first');
await shot('01-fresh-settled');
// ---- run 1: conclude ----
await throwSwitch('run1');
check('run 1: success screen opens live', (await screens()) === 1);
c = await cfg(); check('run 1: mission_concluded fired once', c.mc === 1, `mc=${c.mc}`);
await shot('02-success-run1');
await page.locator('#success-screen-close').click({ timeout: 5000 }); await sleep(800);
check('run 1: success screen closed by real click', (await screens()) === 0);
replayLogs = 0; await page.reload({ waitUntil: 'domcontentloaded' }); await ready();
c = await cfg(); log('reload after conclusion', JSON.stringify(c));
check('concluded reload: page key set', !!c.missionConcludedAt);
await sleep(3000);
check('concluded reload: resume overlay offers Resume and Start over', (await overlayUp()) && await visible('#session-restart-btn') && await visible('#session-resume-btn'));
await shot('03-overlay-concluded-load');
await page.locator('#session-resume-btn').click(); await sleep(1000);
await settle('concluded-reload', { keepOverlay: true, stopAtSuccess: true });
for (let i = 0; i < 60 && !(await screens()); i++) await sleep(300);
check('concluded reload: ending replays', (await screens()) === 1 && replayLogs === 1, `screens=${await screens()} replayLogs=${replayLogs}`);
await shot('04-replay-before-restart');
if (await screens()) { await page.locator('#success-screen-close').click({ timeout: 5000 }); await sleep(800); }
replayLogs = 0; await page.reload({ waitUntil: 'domcontentloaded' }); await ready(); await sleep(3000);
check('second concluded reload: Start over reachable on the overlay', (await overlayUp()) && await visible('#session-restart-btn'));
// ---- restart (real clicks) ----
await page.locator('#session-restart-btn').click(); await sleep(600); await shot('05-confirm-step');
const nav = page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 90000 });
replayLogs = 0; await page.locator('#session-restart-confirm-btn').click(); await nav; log('navigated after reset');
await ready();
c = await cfg(); log('after restart', JSON.stringify(c));
check('restart: page key null', c.missionConcludedAt === null);
check('restart: replaysCredits false, hasProgress false', c.replaysCredits === false && c.hasProgress === false);
check('restart: no "Replaying mission conclusion" console line', replayLogs === 0, `lines=${replayLogs}`);
check('restart: mission_concluded count 0', c.mc === 0, `mc=${c.mc}`);
const ts0 = await tasks(); check('restart: tasks unticked', ts0.length > 0 && !ts0.includes('"status":"completed"'), ts0.join(','));
await settle('restart');
await sleep(10000);
check('restart: 10 s idle after title and brief, no success screen', (await screens()) === 0);
c = await cfg(); check('restart: still mission_concluded 0 after idle', c.mc === 0, `mc=${c.mc}`);
await shot('06-restarted-idle');
// ---- mid-run reload: some progress, then reload with the overlay up ----
const talk = await page.evaluate(() => window.__test.interact('gate_npc').catch(e => ({ err: String(e) }))); log('talk to gate_npc', JSON.stringify(talk).slice(0, 160));
await sleep(2500);
const mgNow = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null); log('minigame after talk', mgNow);
if (mgNow) { await page.evaluate(() => window.__test.minigame.close().catch(() => {})); await sleep(800); }
replayLogs = 0; await page.reload({ waitUntil: 'domcontentloaded' }); await ready();
c = await cfg(); log('mid-run reload', JSON.stringify(c));
check('mid-run reload: page key null, no replay', c.missionConcludedAt === null && c.replaysCredits === false && replayLogs === 0 && c.mc === 0, `replayLogs=${replayLogs}`);
check('mid-run reload: hasProgress true and resume overlay up', c.hasProgress === true && await overlayUp(), `hasProgress=${c.hasProgress}`);
await shot('07-midrun-overlay');
check('mid-run reload: no success screen', (await screens()) === 0);
const ts1 = await tasks(); check('mid-run reload: tasks still unticked', !ts1.includes('"status":"completed"'), ts1.join(','));
// Resume (a real click), then conclude again
await page.locator('#session-resume-btn').click(); await sleep(1200);
await settle('resume');
const concludeResp = page.waitForResponse(r => /\/objectives\/tasks\/final_task$/.test(new URL(r.url()).pathname) && r.request().method() === 'POST', { timeout: 60000 }).catch(() => null);
await throwSwitch('run2');
const cr = await concludeResp; const crBody = cr ? await cr.json().catch(() => ({})) : {};
log('final_task answer', JSON.stringify({ status: cr?.status(), missionConcluded: crBody.missionConcluded, warning: !!crBody.warning, message: crBody.message }));
check('run 2: success screen opens live, once', (await screens()) === 1);
check('run 2: final answer carried missionConcluded true', crBody.missionConcluded === true);
c = await cfg(); check('run 2: mission_concluded fired once', c.mc === 1, `mc=${c.mc}`);
await shot('08-success-run2');
await page.locator('#success-screen-close').click({ timeout: 5000 }); await sleep(800);
replayLogs = 0; await page.reload({ waitUntil: 'domcontentloaded' }); await ready();
c = await cfg(); log('reload after second conclusion', JSON.stringify(c));
check('second concluded reload: page key set', !!c.missionConcludedAt);
await sleep(3000); await page.locator('#session-resume-btn').click(); await sleep(1000); await settle('concluded-reload-2', { keepOverlay: true, stopAtSuccess: true });
for (let i = 0; i < 60 && !(await screens()); i++) await sleep(300);
check('second concluded reload: ending replays', (await screens()) === 1 && replayLogs === 1, `screens=${await screens()} replayLogs=${replayLogs}`);
await shot('09-replay-run2');
await browser.close(); log('browser closed');
const failed = results.filter(r => !r[1]);
log(`SUMMARY ${results.length - failed.length} PASS, ${failed.length} FAIL`);
process.exit(failed.length ? 1 : 0);
