// Live proof for the S8 client follow-ups (R1 fixes) on test_npc_give_gates:
//   A. a gated give refused while its NPC is knocked out settles to the floor (the NPC no longer holds it), the
//      failure alert says it fell nearby, and the floor copy is on the server (it survives a reload, and the reloaded NPC no longer lists it).
//   B. an accepted give still shows its line (person chat: Bea hands over the briefcase).
//   node tools/playtest/s8-client-fu-proof.mjs --port 3431 --games <gameA>,<gameB>
// Game A and game B are fresh games of test_npc_give_gates; game B is a fresh game too (the script picks up the visitor slip itself).
// The refusal in A is simulated at addToInventory (the one call that would reach the server) for
// the one item, so the rest of the path (bridge retry, KO sync, redrop, room add) is the real client.
import { chromium } from 'playwright';
const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const port = Number(arg('--port', 3431));
const [gameA, gameB] = arg('--games', '').split(',').map(Number);
const shots = arg('--shots', '/tmp');
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) failed++; };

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
const exe = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM;
const browser = await chromium.launch({ headless: true, executablePath: exe || undefined });
try {
  // ---- A ----
  let page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gameA}`);
  await ready(page);
  await page.evaluate(() => {
    window.__alerts = [];
    const orig = window.gameAlert;
    window.gameAlert = (...x) => { window.__alerts.push(x.slice(0, 3)); return orig ? orig(...x) : undefined; };
    const realAdd = window.addToInventory;
    window.addToInventory = async (sprite) => {
      if (sprite?.scenarioData?.id === 'gus_note') { await new Promise(r => setTimeout(r, 600)); return { ok: false, reason: 'rejected' }; }
      return realAdd(sprite);
    };
  });
  const out = await page.evaluate(async () => {
    const give = window.NPCGameBridge.giveItem('gus', 'notes', 'gus_note'); // in flight, then refused
    await new Promise(r => setTimeout(r, 100));
    window.npcHostileSystem.setNPCHostile('gus', true);
    window.npcHostileSystem.damageNPC('gus', 10000);
    const res = await give;
    await new Promise(r => setTimeout(r, 1500));
    const gus = window.npcManager.getNPC('gus');
    return {
      res: { success: res.success, notDelivered: res.notDelivered },
      held: (gus.itemsHeld || []).map(i => i.id),
      floor: Object.keys(window.rooms.office.objects || {}).filter(k => /gus_note/.test(k)),
      alerts: window.__alerts
    };
  });
  console.log('A:', JSON.stringify(out));
  check(out.res.success === false && out.res.notDelivered === true, 'A: the refused give reports notDelivered');
  check(!out.held.includes('gus_note'), 'A: the note is no longer held by the KO\'d NPC');
  check(out.floor.length > 0, 'A: the note is on the floor');
  check(out.alerts.some(x => /fell to the floor/.test(x[0])) && !out.alerts.some(x => /asking again/.test(x[0])), 'A: the alert says it fell to the floor, no "try asking again"');
  await page.screenshot({ path: `${shots}/s8fu-A-floor.png` });
  await page.reload();
  await ready(page);
  const reloaded = await page.evaluate(() => ({
    floor: Object.keys(window.rooms.office?.objects || {}).filter(k => /gus_note/.test(k)),
    held: (window.npcManager.getNPC('gus')?.itemsHeld || []).map(i => i.id)
  }));
  console.log('A reload:', JSON.stringify(reloaded));
  check(reloaded.floor.length > 0, 'A: after a reload the floor copy survives (the server has the drop)');
  check(!reloaded.held.includes('gus_note'), 'A: after a reload the KO\'d NPC no longer lists the note in itemsHeld (S8 tail strip)');
  await page.close();

  // ---- B ----
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gameB}`);
  await ready(page);
  page.on('console', m => { const t = m.text(); if (/give|NPCGameBridge|Item Not|not added|inventory/i.test(t)) console.log('  [console]', t.slice(0, 220)); });
  const slip = await page.evaluate(() => window.__test.interact('visitor_slip'));
  await page.waitForTimeout(1500);
  await settle(page);
  console.log('B slip pickup:', slip.ok, JSON.stringify(await page.evaluate(() => window.__test.getState().inventory)).slice(0, 200));
  const i1 = await page.evaluate(() => window.__test.interact('bea'));
  await page.waitForTimeout(1500);
  const d1 = await page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 20000 }).then(() => window.__test.getState().dialogue));
  console.log('B dialogue open:', i1.ok, JSON.stringify(d1).slice(0, 200));
  let n = 0;
  while (n++ < 12) {
    const st = await page.evaluate(() => window.__test.getState().dialogue);
    if (!st) break;
    if (st.choices?.some(c => /briefcase/i.test(c.text))) break;
    await page.evaluate(() => window.__test.minigame.continue());
    await page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 20000 }));
  }
  await page.evaluate(() => window.__test.minigame.choose(/briefcase/i));
  let sawLine = false;
  for (let k = 0; k < 40 && !sawLine; k++) { sawLine = await page.evaluate(() => document.body.innerText.includes('Here it is')); if (!sawLine) await page.waitForTimeout(250); }
  await page.screenshot({ path: `${shots}/s8fu-B-line.png` });
  await page.waitForTimeout(4000);
  const b = await page.evaluate(() => ({
    inv: JSON.stringify([...(window.inventory?.items || [])].map(i => [i.scenarioData?.id, i.scenarioData?.type, i.name])) + JSON.stringify(window.__test.getState().inventory || []),
  }));
  b.text = sawLine;
  console.log('B:', JSON.stringify(b));
  await page.screenshot({ path: `${shots}/s8fu-B-accepted.png` });
  check(b.text, 'B: the accepted give\'s line "Here it is." still shows');
  check(/courier_case|briefcase/i.test(b.inv), 'B: the briefcase is in the inventory');
  await page.close();
} finally {
  await browser.close();
}
console.log(failed ? `FAILED ${failed}` : 'ALL PASS');
process.exit(failed ? 1 : 0);
