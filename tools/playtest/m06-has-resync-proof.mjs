// Live proof (m06 resync): a HaX save whose has_keycard / has_text_file are false while HaX still holds
// the items (the pre-S9 state) gets them back, with the relay asks, after a reload.
//   node tools/playtest/m06-has-resync-proof.mjs <gameId> <port> <outdir>
// Drive only a game id new-game.sh printed in this run. The "old save" is made in the page through the
// chat's own save path (story VARs set false, then saveStoryState), never by editing a game row.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [gid, port, outdir] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const url = `http://127.0.0.1:${port}/break_escape/games/${gid}`;
const HAX = 'agent_0x99_handler';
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
  const npc = window.npcManager.getNPC(id);
  return { has_keycard: vs?.has_keycard, has_text_file: vs?.has_text_file,
    held: (npc?.itemsHeld || []).map(i => i.type),
    choices: (mg?.conversation?.engine?.story?.currentChoices || []).map(c => c.text),
    ui: Array.from(document.querySelectorAll('.choice-button, .phone-choice, [class*=choice] button')).map(b => b.textContent.trim()),
    hasStory: !!npc?.storyState };
}, HAX);

// Phase A
await page.goto(url, { waitUntil: 'domcontentloaded' });
await ready();
// Scenario guard: refuse to mutate a game that is not a m06_follow_the_money game (the brief text is the marker).
const scenarioBrief = await page.evaluate(() => window.gameScenario?.scenario_brief || '');
if (!scenarioBrief.includes('Track cryptocurrency payments')) {
  console.log('REFUSED: game ' + gid + ' is not a m06_follow_the_money game (scenario_brief does not match); make one with new-game.sh');
  await browser.close();
  process.exit(2);
}
await page.evaluate(() => { const g = window.gameState.globalVariables; g.guard_resolved = true; g.irina_ko = true; g.briefing_played = true; g.first_contact = false; });
await openHax();
let a = await snap();
console.log('A (fresh open)', JSON.stringify(a));
check(a.held.includes('keycard') && a.held.includes('text_file'), 'HaX holds keycard and text_file in the room payload');
// the old save: the VARs false, then HaX's own save path
await page.evaluate(() => { const mg = window.MinigameFramework.currentMinigame; const e = mg.conversation.engine; e.setVariable('has_keycard', false); e.setVariable('has_text_file', false); const st = e.story; st.ChoosePathString('hub'); while (st.canContinue) st.Continue(); mg.saveStoryState(); });
a = await snap();
console.log('A (old save made)', JSON.stringify(a));
check(a.has_keycard === false && a.has_text_file === false, 'the saved story has has_* false while HaX holds the items');
await page.screenshot({ path: `${outdir}/a-old-save.png` });
await page.evaluate(() => window.MinigameFramework.endMinigame?.(true));
await page.waitForTimeout(3000); // let the flush go
await page.reload({ waitUntil: 'domcontentloaded' });
await ready();
posts.length = 0;   // only the posts after the reload count for the global-write check (cleared before openHax, where the resync runs)
await openHax();
await page.waitForTimeout(0);
const b = await snap();
console.log('B (after reload)', JSON.stringify(b));
check(b.hasStory, 'the reload restored the saved story state (the path under test ran)');
check(b.has_keycard === true && b.has_text_file === true, 'after the reload has_keycard and has_text_file are true again');
const all = JSON.stringify(b.choices) + JSON.stringify(b.ui);
check(/office badge/.test(all) && /Volkova's wordlist/.test(all), 'the relay asks are offered');
await page.screenshot({ path: `${outdir}/b-after-reload.png` });
await page.waitForTimeout(4000);   // let a sync go
await page.evaluate(() => window.stateSync?.sync?.());   // force the next delta sync now
await page.waitForTimeout(3000);
console.log('sync posts', JSON.stringify(posts.slice(-6)));
check(posts.length > 0, 'a sync_state went out after the reload (so the next check looks at real posts)');
check(!posts.some(keys => keys.includes('globalVariables')), 'no globalVariables key in any sync_state post after the reload (the resync writes no global)');
await browser.close();
process.exit(bad ? 1 : 0);
