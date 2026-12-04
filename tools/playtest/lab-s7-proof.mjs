// Live proof for server trust S7 on lab_physical_pentest (store_picked and use_creds gates).
//   node tools/playtest/lab-s7-proof.mjs --port 3069 --mode store|blocked|creds|hostile --game <id> [--out file]
// store:   honest lockpick of store_room; store_picked must complete on its FIRST POST.
// blocked: abort the first store_picked POST, reload, the reconcile must complete it.
// creds:   hot desk sign-in as Chris (capture seeded); use_creds must complete on its FIRST POST.
// hostile: forged store_picked POST in a fresh game; refused, retryable, the game still plays.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const port = Number(arg('--port', 3069)), mode = arg('--mode'), game = Number(arg('--game'));
const out = arg('--out', null);
const lines = [];
const log = (...x) => { const s = x.join(' '); lines.push(s); console.log(s); };
let failed = 0;
const check = (ok, msg) => { log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) failed++; };

async function settle(page) {
  for (let i = 0; i < 30; i++) {
    const s = await page.evaluate(() => { const st = window.__test.getState(); return { mg: st.activeMinigame?.id || null, blk: st.player?.blocking || false }; });
    if (s.mg === 'title-screen') { await page.keyboard.press('Enter'); await page.waitForTimeout(400); continue; }
    if (s.mg) { await page.evaluate(() => window.__test.minigame.close().catch(() => {})); await page.waitForTimeout(400); continue; }
    let d = await page.evaluate(() => window.__test.dismissBlockingUi('Resume').catch(() => ({ ok: false })));
    if (!d.ok && !d.nothingToDismiss) d = await page.evaluate(() => window.__test.dismissBlockingUi('No').catch(() => ({ ok: false })));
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
const posts = [];
const watch = (page) => page.on('response', async r => {
  const u = r.url();
  if (r.request().method() === 'POST' && /\/(objectives\/tasks\/|unlock|login|complete_task)/.test(u)) {
    let body = null; try { body = await r.json(); } catch {}
    let req = null; try { req = r.request().postData(); } catch {}
    posts.push({ t: Date.now(), url: u.replace(/^.*\/games\/\d+/, ''), status: r.status(), req: req && req.slice(0, 160), body });
  }
});
const taskPosts = (id) => posts.filter(p => p.url.includes(`/tasks/${id}`));
const dump = () => posts.forEach(p => log('  POST', p.url, p.status, 'req=' + (p.req || '').replace(/"password":"[^"]*"/, '"password":"<redacted>"'), 'ans=' + JSON.stringify(p.body).slice(0, 220)));
const taskStatus = (page, id) => page.evaluate((i) => window.objectivesManager.taskIndex[i]?.status, id);

const exe = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM;
const browser = await chromium.launch({ headless: true, executablePath: exe || undefined });
const url = `http://127.0.0.1:${port}/break_escape/games/${game}`;
async function walkToHall(page) {
  for (const r of ['reception', 'open_plan', 'hall']) {
    const x = await page.evaluate((id) => window.__test.enterRoom(id), r);
    log('  enterRoom', r, JSON.stringify(x).slice(0, 100));
    await page.waitForTimeout(800); await settle(page);
  }
}
async function pickStore(page) {
  const w = await page.evaluate(() => window.__test.moveToNear('door:hall->store_room').catch(e => ({ err: String(e) })));
  log('  moveToNear store door', JSON.stringify(w).slice(0, 140));
  const x = await page.evaluate(() => window.__test.interact('door:hall->store_room').catch(e => ({ err: String(e) })));
  log('  interact store door', JSON.stringify(x).slice(0, 200));
  const mg = await page.evaluate(() => window.__test.waitForMinigame(undefined, { timeoutMs: 8000 }).catch(e => ({ err: String(e) })));
  log('  minigame', JSON.stringify(mg).slice(0, 140));
  const c = await page.evaluate(() => window.__test.minigame.completeLockpick().catch(e => ({ err: String(e) })));
  log('  completeLockpick', JSON.stringify(c).slice(0, 140));
}
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  watch(page);
  if (mode === 'blocked') {
    let blocked = 0;
    await page.route(/\/objectives\/tasks\/store_picked/, route => { blocked++; log('  ROUTE BLOCKED store_picked POST #' + blocked + ' (the client retries a network failure, so every one is aborted until the reload)'); return route.abort(); });
  }
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await ready(page);
  log(mode, 'game', game, 'initial store_picked/use_creds:', await taskStatus(page, 'store_picked'), await taskStatus(page, 'use_creds'));
  if (mode === 'store' || mode === 'blocked') {
    await walkToHall(page);
    await pickStore(page);
    await page.waitForTimeout(5000);
    log('server unlock + task posts:'); dump();
    const st = await taskStatus(page, 'store_picked');
    log('client store_picked =', st, ' globals kp_store_picked=', await page.evaluate(() => window.gameState.globalVariables.kp_store_picked));
    if (mode === 'store') {
      const tp = taskPosts('store_picked');
      const un = posts.findIndex(p => p.url.includes('/unlock') && /store_room/.test(p.req || ''));
      check(un >= 0 && posts[un].body?.success === true, 'the real /unlock (lockpick) answered success');
      check(tp.length >= 1 && tp[0].status === 200 && tp[0].body?.success === true, 'store_picked completed on its FIRST POST (200)');
      check(tp.every(p => p.status === 200), 'no refused store_picked POST at all on the honest route');
      check(un >= 0 && posts[un].t <= tp[0]?.t, 'the unlock answered before the store_picked POST');
      check(st === 'completed', 'client task completed');
      await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page);
      check(await taskStatus(page, 'store_picked') === 'completed', 'still completed after reload');
    } else {
      const tp = taskPosts('store_picked');
      check(tp.length === 0, 'first store_picked POST never reached the server (aborted in the page)');
      check(st !== 'completed', 'client task not completed after the blocked POST');
      const serverSide = await page.evaluate(async (g) => (await (await fetch(`/break_escape/games/${g}/bootstrap`)).json()), game).then(j => JSON.stringify(j).includes('"store_picked":{"status":"completed"') || 'n/a').catch(() => 'n/a');
      log('  (bootstrap says completed:', serverSide, ')');
      await page.waitForTimeout(3000); // let state sync write the fired global
      const n = posts.length;
      await page.unroute(/\/objectives\/tasks\/store_picked/);
      const logs = []; page.on('console', m => { if (/Reconciled|reconcile/i.test(m.text())) logs.push(m.text()); });
      await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page);
      await page.waitForTimeout(4000);
      log('after reload: posts since:'); posts.slice(n).forEach(p => log('  POST', p.url, p.status, JSON.stringify(p.body).slice(0, 200))); log('  console', JSON.stringify(logs));
      let st2 = await taskStatus(page, 'store_picked');
      log('  kp_store_picked after reload =', await page.evaluate(() => window.gameState.globalVariables.kp_store_picked), ' task =', st2);
      if (st2 !== 'completed') {
        // the mapping NPC (ruth) loads with the briefing room, which is the start room here
        await page.waitForTimeout(4000); st2 = await taskStatus(page, 'store_picked'); log('  after a further wait task =', st2);
        posts.slice(n).forEach(p => log('  POST', p.url, p.status, JSON.stringify(p.body).slice(0, 200)));
      }
      const re = posts.slice(n).filter(p => p.url.includes('/tasks/store_picked'));
      check(re.length >= 1 && re.some(p => p.status === 200 && p.body?.success), 'the reload reconcile re-posted store_picked and the server accepted it');
      check(st2 === 'completed', 'task completed after reload');
    }
  } else if (mode === 'creds') {
    const x = await page.evaluate(() => window.__test.enterRoom('reception').then(() => window.__test.enterRoom('hall')).then(() => window.__test.enterRoom('open_plan')).catch(e => ({ err: String(e) })));
    log('  enter open_plan', JSON.stringify(x).slice(0, 100)); await settle(page);
    log('  moveToNear', JSON.stringify(await page.evaluate(() => window.__test.moveToNear('hot_desk_pc'))).slice(0, 100));
    const s = await page.evaluate(() => window.__test.interact('hot_desk_pc'));
    log('  interact hot_desk_pc', JSON.stringify(s).slice(0, 140));
    await page.waitForTimeout(2500);
    log('  minigame', JSON.stringify(await page.evaluate(() => window.__test.minigame.getState())).slice(0, 600));
    const sec = await page.evaluate(async (g) => (await fetch(`/break_escape/games/${g}/capture_secrets`)).json(), game);
    const flat = JSON.stringify(sec); log('  secrets shape', flat.replace(/"[^"]{6,}"/g, (m) => (/password|secret|username|account/i.test(m) ? m : '"<v>"')).slice(0, 200));
    const pw = (Object.values(sec.secrets || {})[0] || {}).password || Object.values(sec.secrets || {})[0];
    log('  capture_secrets keys', JSON.stringify(Object.keys(sec)).slice(0, 120), 'password found:', !!pw);
    log('  click tile', JSON.stringify(await page.evaluate(() => window.__test.minigame.clickText('c.hampshire').catch(e => ({ err: String(e) })))).slice(0, 120));
    await page.waitForTimeout(800);
    log('  controls', JSON.stringify((await page.evaluate(() => window.__test.minigame.getState())).controls || []).slice(0, 400));
    const idx = 0; // the password field is field 0 (controls lists buttons only)
    log('  type into control', idx, JSON.stringify(await page.evaluate(([i, p]) => window.__test.minigame.type(i, p, { submit: true }).catch(e => ({ err: String(e) })), [idx, pw])).replace(/"typed":"[^"]*"/, '"typed":"<redacted>"').slice(0, 120));
    await page.waitForTimeout(5000);
    dump();
    const tp = taskPosts('use_creds'), lg = posts.find(p => p.url.includes('/login'));
    check(lg && lg.body?.success === true, 'the real /login (password) answered success');
    check(tp.length >= 1 && tp[0].status === 200 && tp[0].body?.success === true, 'use_creds completed on its FIRST POST (200)');
    check(tp.every(p => p.status === 200), 'no refused use_creds POST on the honest route');
    check(await taskStatus(page, 'use_creds') === 'completed', 'client task completed');
    await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page);
    check(await taskStatus(page, 'use_creds') === 'completed', 'still completed after reload');
  } else if (mode === 'hostile') {
    const r = await page.evaluate(async (g) => {
      const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
      const f = async (path, body) => { const r = await fetch(`/break_escape/games/${g}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; };
      return { store: await f('/objectives/tasks/store_picked'), creds: await f('/objectives/tasks/use_creds') };
    }, game);
    log('hostile store_picked ->', JSON.stringify(r.store)); log('hostile use_creds ->', JSON.stringify(r.creds));
    check(r.store.status === 422 && r.store.body?.retryable === true && r.store.body?.reason === 'evidence', 'forged store_picked refused 422 retryable evidence');
    check(r.creds.status === 422 && r.creds.body?.retryable === true && r.creds.body?.reason === 'evidence', 'forged use_creds refused 422 retryable evidence');
    await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page);
    log('after reload tasks:', await taskStatus(page, 'store_picked'), await taskStatus(page, 'use_creds'));
    check(await taskStatus(page, 'store_picked') !== 'completed', 'store_picked not completed by the forge');
    await settle(page);
    for (let i = 0; i < 1; i++) { const d = await page.evaluate(() => window.__test.dismissBlockingUi().catch(() => ({}))); log('  dismiss', JSON.stringify(d).slice(0, 120)); await page.waitForTimeout(500); if (d.nothingToDismiss) break; }
    const mv = await page.evaluate(() => window.__test.enterRoom('reception').catch(e => ({ err: String(e) })));
    log('game still plays: enterRoom reception ->', JSON.stringify(mv).slice(0, 120));
    check(mv && mv.ok !== false && !mv.err, 'the game still plays (player walks on)');
  }
} catch (e) { log('ERROR', e && e.stack || e); failed++; }
await browser.close();
log(failed ? `FAILED ${failed}` : 'ALL PASS');
if (out) writeFileSync(out + '.txt', lines.join('\n'));
process.exit(failed ? 1 : 0);
