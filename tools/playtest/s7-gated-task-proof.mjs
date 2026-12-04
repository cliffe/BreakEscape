// Live proof for server trust S7 (client half): a completeRequires task is refused when forged,
// queued silently (no toast), completed once the evidence lands (/unlock drain), and completed by
// the reload reconcile. The mapping NPC lives in the Annex (not the start room), so the reload
// case runs through the NPC-registration hook when the Annex loads again.
//   node tools/playtest/s7-gated-task-proof.mjs --port 3052 --games <gameA>,<gameB>
// Game A and game B must both be fresh games of a scenario copy of scenarios/test_s7_gated_task
// (the switch object claim_switch, the task claim_vault, the vault door s7_vault, PIN 1234).
import { chromium } from 'playwright';

const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const port = Number(arg('--port', 3052));
const [gameA, gameB] = arg('--games', '').split(',').map(Number);
const log = (...x) => console.log(...x);
let failed = 0;
const check = (ok, msg) => { log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) failed++; };

async function settle(page) {
  for (let i = 0; i < 30; i++) {
    const s = await page.evaluate(() => { const st = window.__test.getState(); return { mg: st.activeMinigame?.id || null, blk: st.player?.blocking || false }; });
    if (s.mg === 'title-screen') { await page.keyboard.press('Enter'); await page.waitForTimeout(400); continue; }
    if (s.mg) { await page.evaluate(() => window.__test.minigame.close().catch(() => {})); await page.waitForTimeout(400); continue; }
    const d = await page.evaluate(() => window.__test.dismissBlockingUi('No').catch(() => ({ ok: false })));
    if (d.nothingToDismiss && !s.blk) return true;
    await page.waitForTimeout(400);
  }
  return false;
}
async function ready(page) {
  await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
  await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
  await page.evaluate(() => window.__test.throttleFps?.(20));
  await settle(page);
}
const alertsOf = (page) => page.evaluate(() => window.__alerts || []);
const hookAlerts = (page) => page.evaluate(() => {
  window.__alerts = [];
  const orig = window.gameAlert;
  window.gameAlert = (...a) => { window.__alerts.push(a.slice(0, 3)); return orig ? orig(...a) : undefined; };
});
// The mapping NPC is registered only once the Annex has loaded: visit it, then come back.
const visitAnnex = async (page) => {
  const r1 = await page.evaluate(() => window.__test.enterRoom('s7_annex'));
  await page.waitForTimeout(1500);
  const reg = await page.evaluate(() => window.npcManager.npcs.has('s7_npc'));
  log('  enterRoom s7_annex ->', JSON.stringify(r1).slice(0, 100), 'NPC registered:', reg);
  await settle(page);
  const r2 = await page.evaluate(() => window.__test.enterRoom('s7_room'));
  await page.waitForTimeout(1000);
  log('  enterRoom s7_room ->', JSON.stringify(r2).slice(0, 100));
  await settle(page);
  return reg;
};
const exe = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM;
const browser = await chromium.launch({ headless: true, executablePath: exe || undefined });
const objState = (page) => page.evaluate(() => {
  const m = window.objectivesManager;
  return { status: m.taskIndex.claim_vault.status, queue: [...m.retryQueue] };
});

try {
  // ---- A: forged refusal, queue, drain after a real /unlock
  let page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const posts = [];
  page.on('response', async r => {
    if (r.request().method() === 'POST' && /objectives\/tasks\/claim_vault/.test(r.url())) {
      let body = null; try { body = await r.json(); } catch {}
      posts.push({ status: r.status(), body });
    }
  });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gameA}`, { waitUntil: 'domcontentloaded' });
  await ready(page);
  log('A0', JSON.stringify(await objState(page)));
  await hookAlerts(page);
  check(await visitAnnex(page), 'A the Annex NPC registered (its mapping is live)');
  const r1 = await page.evaluate(() => window.__test.interact('claim_switch'));
  log('A interact claim_switch ->', JSON.stringify(r1).slice(0, 160));
  await page.waitForTimeout(4000);
  const afterForge = await objState(page);
  log('A after forged claim', JSON.stringify(afterForge), 'POSTs', JSON.stringify(posts));
  check(posts.length >= 1 && posts.every(p => p.status === 422 && p.body?.retryable === true && p.body?.reason === 'evidence'),
    'A forged complete refused (422, retryable, reason evidence)');
  check(afterForge.status === 'active' && afterForge.queue.includes('claim_vault'), 'A task stays active and is queued');
  check((await alertsOf(page)).length === 0, `A no toast for the evidence refusal (alerts: ${JSON.stringify(await alertsOf(page))})`);
  const postsBefore = posts.length;
  await page.waitForTimeout(3000);
  check(posts.length === postsBefore, 'A no POSTs while queued (no spin)');
  const un = await page.evaluate(() => window.ApiClient.unlock('door', 's7_vault', '1234', 'pin').then(r => r, e => ({ err: String(e) })));
  log('A real unlock ->', JSON.stringify(un).slice(0, 160));
  await page.waitForTimeout(4000);
  const afterEvidence = await objState(page);
  log('A after real unlock', JSON.stringify(afterEvidence), 'POSTs', JSON.stringify(posts.slice(postsBefore)));
  const retryToasts = (await alertsOf(page)).filter(a => /Sync Pending|Objective Blocked/.test(String(a[2])));
  log('A alerts after the drain', JSON.stringify(await alertsOf(page)));
  check(retryToasts.length === 0, 'A no Sync Pending / Objective Blocked toast after the drain (a completion toast is fine)');
  check(posts.at(-1)?.status === 200 && posts.at(-1)?.body?.success === true, 'A queued completion succeeded (200) after the unlock');
  check(afterEvidence.status === 'completed' && afterEvidence.queue.length === 0, 'A task completed and queue empty');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page);
  const reloadedA = await objState(page);
  check(reloadedA.status === 'completed', 'A stays completed after reload (server holds it)');
  await page.close();

  // ---- B: refusal lost with the queue (reload), evidence by a plain request, reconcile completes it
  page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const postsB = [];
  page.on('response', async r => {
    if (r.request().method() === 'POST' && /objectives\/tasks\/claim_vault/.test(r.url())) {
      let body = null; try { body = await r.json(); } catch {}
      postsB.push({ status: r.status(), body, t: Date.now() });
    }
  });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gameB}`, { waitUntil: 'domcontentloaded' });
  await ready(page);
  await hookAlerts(page);
  check(await visitAnnex(page), 'B the Annex NPC registered (its mapping is live)');
  await page.evaluate(() => window.__test.interact('claim_switch'));
  await page.waitForTimeout(4000);
  const bForge = await objState(page);
  check(bForge.status === 'active' && postsB.length >= 1 && postsB.every(p => p.status === 422), 'B forged claim refused and task active');
  // Evidence by a raw request: no drain runs, so only the reload reconcile can complete it.
  const raw = await page.evaluate(async (gid) => {
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
    const r = await fetch(`/break_escape/games/${gid}/unlock`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      body: JSON.stringify({ targetType: 'door', targetId: 's7_vault', attempt: '1234', method: 'pin' }) });
    return { status: r.status, body: await r.json() };
  }, gameB);
  log('B raw unlock ->', JSON.stringify(raw).slice(0, 120));
  await page.waitForTimeout(2500);
  const bMid = await objState(page);
  check(bMid.status === 'active', 'B still active after the raw unlock (no drain on a raw request)');
  check((await alertsOf(page)).length === 0, 'B no toast for the evidence refusal');
  // The fired mapping reaches the server by state sync; wait for it, then reload.
  await page.waitForTimeout(4000);
  const fired = await page.evaluate(() => window.npcManager.exportTriggeredEvents());
  log('B persisted triggeredEvents', JSON.stringify(fired));
  check(Object.keys(fired).some(k => k.startsWith('s7_npc:global_variable_changed:s7_claimed')), 'B the mapping fire is recorded (persisted)');
  const n = postsB.length;
  const logs = [];
  page.on('console', m => { if (/Reconciled claim_vault/.test(m.text())) logs.push(m.text()); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page);
  await page.waitForTimeout(3000);
  const bInit = await objState(page);
  log('B after reload, start room only', JSON.stringify(bInit), 'POSTs', JSON.stringify(postsB.slice(n)));
  const g = await page.evaluate(() => window.gameState.globalVariables.s7_claimed);
  check(g === true, 'B trigger global s7_claimed restored true after reload');
  check(await page.evaluate(() => !window.npcManager.npcs.has('s7_npc')), 'B the Annex NPC is not registered after reload (the bootstrap strips room NPCs)');
  check(bInit.status === 'active' && postsB.length === n, 'B the init reconcile cannot know the mapping: no POST, still active');
  const reg = await page.evaluate(() => window.__test.enterRoom('s7_annex'));
  log('B enterRoom s7_annex ->', JSON.stringify(reg).slice(0, 100));
  await page.waitForTimeout(4000);
  const bAfter = await objState(page);
  log('B after the Annex loads', JSON.stringify(bAfter), 'POSTs', JSON.stringify(postsB.slice(n)), 'logs', JSON.stringify(logs));
  check(logs.length >= 1, 'B the registration hook ran the reconcile ("Reconciled claim_vault")');
  check(postsB.slice(n).filter(p => p.status === 200 && p.body?.success).length === 1 && postsB.length === n + 1, 'B exactly one re-post, accepted by the server');
  check(bAfter.status === 'completed', 'B task completed by the NPC-registration path');
  await page.close();
} catch (e) { log('ERROR', e); failed++; }
await browser.close();
log(failed ? `FAILED ${failed}` : 'ALL PASS');
process.exit(failed ? 1 : 0);
