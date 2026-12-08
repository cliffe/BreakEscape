// Live proof (m01): has_lockpick is a scenario global (the player holds the lockpick); HaX never does.
// Reopening HaX's thread, in the same page and after a reload, must leave it true and keep [Lockpicking guidance].
//   node tools/playtest/m01-has-lockpick-proof.mjs <gameId> <port> <outdir>
// The global is set in the page on a fresh game id (the real pickup mapping sets the same global).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [gid, port, outdir] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const url = `http://127.0.0.1:${port}/break_escape/games/${gid}`;
const HAX = 'agent_0x99';
let bad = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) bad++; };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.on('pageerror', e => console.log('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
const posts = [];
page.on('request', q => { if (/sync_state/.test(q.url()) && q.method() !== 'GET') { try { posts.push(Object.keys(JSON.parse(q.postData() || '{}'))); } catch (e) {} } });
const tag = 'proof';
async function openPhone(page, tag) {
  let last = null;
  const trail = [];
  for (let i = 0; i < 40; i++) {
    last = await page.evaluate(() => window.__test.openInventoryItem('phone'));
    // On a fresh load the Mission Brief opens over the phone click: it counts as a miss.
    if (last?.ok && last?.opened?.id === 'notes') last = { ok: false, reason: 'minigame-active', activeMinigame: { id: 'notes' } };
    // ok:false with a minigame up (or the Mission Brief) is a blocker to clear, whatever the reason
    const blocker = last && !last.ok && (last.activeMinigame || last.opened?.id === 'notes');
    if (last?.ok) {
      try {
        await page.waitForSelector('.phone-messages-container', { timeout: 20000 });
      } catch (e) {
        const seen = await page.evaluate(() => ({ mg: window.MinigameFramework?.currentMinigame?.constructor?.name || null, dm: document.querySelector('[data-minigame]')?.getAttribute('data-minigame') || null }));
        throw new Error(`${tag}: openInventoryItem said ok but no phone UI: ${JSON.stringify(last).slice(0, 500)} seen ${JSON.stringify(seen)} trail ${trail.slice(-8).join(' | ')}`);
      }
      return;
    }
    const blocked = last?.reason === 'blocking-ui' || last?.reason === 'minigame-active' || last?.reason === 'item-obscured' || last?.reason === 'no-inventory-item-matching' || last?.reason === 'wrong-target-opened' || last?.reason === 'unrelated-overlay';
    if (!blocked && !blocker) break;
    // Pick the intro choice that ends HaX's chat; otherwise the plain dismiss; the session overlay wants "Resume".
    if (last?.activeMinigame?.id === 'notes' || last?.opened?.id === 'notes') { // the Mission Brief closes through the minigame handle
      const c = await page.evaluate(() => window.__test.minigame.close());
      trail.push(`notes>close:${c?.ok ?? c?.reason ?? '?'}`);
      await page.waitForTimeout(1500);
      continue;
    }
    if (last?.activeMinigame?.id === 'person-chat') { // m01's opening HaX chat: pick the last choice until it ends
      const n = await page.evaluate(() => window.__test.minigame.state?.()?.choices?.length ?? 2).catch(() => 2);
      const c = await page.evaluate((n) => window.__test.minigame.chooseIndex(n), n || 2);
      trail.push(`pc>choose${n}:${c?.ok ?? c?.reason}`);
      await page.waitForTimeout(1500);
      continue;
    }
    const miss = (d) => !d || String(d.reason || '').startsWith('no-button-matching');
    let d = await page.evaluate(() => window.__test.dismissBlockingUi('Resume'));
    if (miss(d)) d = await page.evaluate(() => window.__test.dismissBlockingUi('figure it out')); // tutorial offer
    if (miss(d)) d = await page.evaluate(() => window.__test.dismissBlockingUi('ready'));
    if (miss(d)) d = (await page.evaluate(() => window.__test.getState?.()?.activeMinigame?.id) === 'person-chat') ? await page.evaluate(() => window.__test.minigame.chooseIndex(2)) : await page.evaluate(() => window.__test.dismissBlockingUi()); // an open intro chat: pick, never the X
    // The session overlay can come up without a Resume button (X and Start over): X closes it, Start over would reset the game
    if (d?.blocker?.id === 'session-resume-overlay') d = await page.evaluate(() => window.__test.dismissBlockingUi('X'));
    // An intro chat whose choices name neither Resume nor ready: take the last choice (1-based).
    if (d?.reason === 'ambiguous-blocking-ui' && last?.activeMinigame?.id === 'person-chat') d = await page.evaluate(() => window.__test.minigame.chooseIndex(2));
    // The title screen minigame can show up as an ambiguous blocker: Space continues it too
    if (last?.activeMinigame?.id === 'title-screen') await page.keyboard.press('Space');
    // The title screen has no buttons: it continues on Space.
    if (d?.reason === 'blocking-ui-has-no-buttons') await page.keyboard.press('Space');
    trail.push(`${last?.activeMinigame?.id || last?.reason}>${d?.clicked || d?.reason || (d?.ok ? 'ok' : '?')}[${d?.blocker?.id || d?.blocker?.classes || ''}:${(d?.blocker?.buttons || []).map(b => b.label).join('/')}]`);
    await page.waitForTimeout(1500);
  }
  throw new Error(`${tag}: could not open the phone: ${JSON.stringify(last).slice(0, 600)} trail ${trail.slice(-12).join(' | ')}`);
}


async function ready() {
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate(() => !!window.game?.sys?.game?.loop && !!window.__test).catch(() => false)) break;
    const dr = await page.evaluate(() => window.__test?.dismissBlockingUi?.('Resume')).catch(() => null);
    if (dr?.reason === 'blocking-ui-has-no-buttons' || dr?.stillBlocked) await page.keyboard.press('Space');
    const pick = await page.$('[data-character="female_office_worker_v2"], [data-key="female_office_worker_v2"], [data-sprite="female_office_worker_v2"]');
    if (pick) { await pick.click().catch(() => {}); const go = await page.$('button:has-text("Start"), button:has-text("Confirm"), button:has-text("Play")'); if (go) await go.click().catch(() => {}); }
    await page.waitForTimeout(1000);
  }
  await page.waitForFunction(() => !!window.game?.sys?.game?.loop && !!window.__test, null, { timeout: 240000 });
  await page.evaluate(() => window.__test.throttleFps(20));
  await page.waitForTimeout(1500);
}
const openHax = async () => {
  await openPhone(page, tag);
  await page.waitForTimeout(800);
  if ((await page.evaluate(() => window.MinigameFramework.currentMinigame?.ui?.getCurrentView?.())) !== 'contact-list') {
    await page.click('.back-button, #back-button, .phone-back-button').catch(() => {});
    await page.waitForTimeout(800);
  }
  await page.click(`.contact-item[data-npc-id="${HAX}"]`);
  await page.waitForTimeout(3000);
};
const snap = () => page.evaluate((id) => {
  const mg = window.MinigameFramework.currentMinigame;
  const vs = mg?.conversation?.engine?.story?.variablesState;
  const lock = (mg?.conversation?.engine?.story?.currentChoices || []).map(c => c.text);
  return { gs: window.gameState.globalVariables.has_lockpick, story: vs?.has_lockpick,
    ui: Array.from(document.querySelectorAll('.choice-button, .phone-choice, [class*=choice] button')).map(b => b.textContent.trim()), choices: lock };
}, HAX);
await page.goto(url, { waitUntil: 'domcontentloaded' });
await ready();
await page.evaluate(() => { window.gameState.globalVariables.has_lockpick = true; });
await openHax();
let a = await snap();
console.log('A first open', JSON.stringify(a));
check(a.gs === true && a.story === true, 'first open: has_lockpick true in gameState and the story');
check(/Lockpicking guidance/.test(JSON.stringify(a.choices) + JSON.stringify(a.ui)), 'first open offers Lockpicking guidance');
await page.evaluate(() => window.MinigameFramework.endMinigame?.(true));
await page.waitForTimeout(2000);
await openHax();
const b = await snap();
console.log('B same-page reopen', JSON.stringify(b));
check(b.gs === true && b.story === true, 'reopen: has_lockpick still true');
check(/Lockpicking guidance/.test(JSON.stringify(b.choices) + JSON.stringify(b.ui)), 'reopen still offers Lockpicking guidance');
await page.screenshot({ path: `${outdir}/m01-b-reopen.png` });
await page.evaluate(() => window.MinigameFramework.endMinigame?.(true));
await page.evaluate(() => window.stateSync?.sync?.());
await page.waitForTimeout(3000);
posts.length = 0;
await page.reload({ waitUntil: 'domcontentloaded' });
await ready();
await openHax();
const c = await snap();
console.log('C after reload', JSON.stringify(c));
check(c.gs === true && c.story === true, 'after reload: has_lockpick still true');
check(/Lockpicking guidance/.test(JSON.stringify(c.choices) + JSON.stringify(c.ui)), 'after reload still offers Lockpicking guidance');
await page.screenshot({ path: `${outdir}/m01-c-reload.png` });
await page.evaluate(() => window.stateSync?.sync?.());
await page.waitForTimeout(3000);
console.log('sync posts', JSON.stringify(posts.slice(-6)));
const gv = await page.evaluate(() => window.gameState.globalVariables.has_lockpick);
check(gv === true, 'gameState has_lockpick true at the end');
await browser.close();
process.exit(bad ? 1 : 0);
