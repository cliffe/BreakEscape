// Live proof: after the mission-over screen opens, no queued, held or new bark plays.
//   node tools/playtest/bark-silence-ending-proof.mjs --port 3002 --game <id>
import { chromium } from 'playwright';
const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const port = Number(arg('--port', 3002)), game = arg('--game'), control = a.includes('--control');   // --control: silence() disabled, to show the bug
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
page.on('pageerror', e => console.log('PAGEERROR', String(e)));
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${game}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
await page.evaluate(() => window.__test.throttleFps?.(20));
await page.waitForTimeout(3000);
let clear = 0;
for (let i = 0; i < 40 && clear < 3; i++) {   // close title screen / intro chat / popups until quiet
  const s = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
  if (s === 'title-screen') { await page.keyboard.press('Enter'); await page.waitForTimeout(400); clear = 0; continue; }
  if (s) { await page.evaluate(() => window.__test.minigame.close().catch(() => {})); await page.waitForTimeout(600); clear = 0; continue; }
  const d = await page.evaluate(() => window.__test.dismissBlockingUi('No').catch(() => ({})));
  if (d.nothingToDismiss) clear++; else clear = 0;
  await page.waitForTimeout(500);
}
const out = await page.evaluate(async (control) => {
  if (control) window.barkSystem.silence = () => {};
  const bs = window.barkSystem, log = [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const rb = bs._renderBark.bind(bs);
  bs._renderBark = async (p) => { log.push({ t: Math.round(performance.now()), ev: 'render', text: p.text || p.message, silenced: bs.silenced }); return rb(p); };
  const m = window.npcManager.npcs; const npcId = (m instanceof Map ? [...m.keys()] : Object.keys(m || {}))[0];
  const mk = (t) => ({ npcId, npcName: 'Proof', text: t, message: t, playSound: false, useTTS: false });
  const res = {};
  res.preState = { conv: window.currentConversationMinigameType, holds: window.MinigameFramework?.holdsBarks?.(), mg: window.__test.getState().activeMinigame?.id || null, npcId };
  // A: before the ending, barks play normally
  const dbg = []; const od = console.debug; console.debug = (...x) => dbg.push(x.join(' ')); const ol = console.log; console.log = (...x) => dbg.push(x.join(' '));
  bs.showBark(mk('A1 before ending')); await wait(500); console.debug = od; console.log = ol; res.dbg = dbg; res.qlen = bs.barkQueue.length; res.proc = bs.isProcessingQueue;
  res.beforeRendered = log.filter(l => l.text === 'A1 before ending').length;
  // B: held behind a conversation, then queued ones, then the ending
  window.currentConversationMinigameType = 'person-chat';
  for (const t of ['H1', 'H2', 'H3', 'H4']) bs.showBark(mk(t));
  res.heldBeforeEnding = bs.deferredBarkQueue.length;
  res.visualiserOpenedAt = Math.round(performance.now());
  window.BondVisualiser.open({ credits: ['PROOF CREDITS'], missionOver: true, headerText: 'MISSION COMPLETE' });
  res.silencedFlag = bs.silenced;
  res.heldAfterEnding = bs.deferredBarkQueue.length;
  // C: the last conversation closes (would drain), more barks arrive
  window.currentConversationMinigameType = null;
  await bs.drainDeferredBarks();
  for (const t of ['L1', 'L2', 'L3']) bs.showBark(mk(t));
  await wait(7000);
  res.log = log;
  res.afterEndingRendered = log.filter(l => /^(H|L)\d/.test(l.text)).length;
  res.barkEls = document.querySelectorAll('.npc-bark').length;
  return res;
}, control);
console.log(JSON.stringify(out, null, 1));
const ok = out.beforeRendered === 1 && out.heldBeforeEnding === 4 && out.silencedFlag && out.heldAfterEnding === 0 && out.afterEndingRendered === 0 && out.barkEls === 0;
console.log(ok ? 'PROOF PASS' : 'PROOF FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
