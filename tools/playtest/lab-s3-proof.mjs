// Live proof for server trust S3 on lab_physical_pentest (the debrief conclusion needs server evidence).
//   node tools/playtest/lab-s3-proof.mjs --port 3068 --mode hostile|honest --game <id> [--out file]
// hostile: in a fresh game, POST every required task then /conclude; refused, score capped, the game still plays.
// honest:  a game seeded with the non-evidence tasks, a hampshire capture and the hi-vis vest. The three
//          records come from real server paths (lockpick minigame -> /unlock, /login, wear + Len's route +
//          currentRoom sync -> creditOnPass), then closing_debrief and /conclude; the mission concludes.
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
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await ready(page);
  const api = (method, path, body) => page.evaluate(async ([g, m, p, b]) => {
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
    const r = await fetch(`/break_escape/games/${g}${p}`, { method: m, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, Accept: 'application/json' }, body: b ? JSON.stringify(b) : undefined });
    return { status: r.status, body: await r.json().catch(() => null) };
  }, [game, method, path, body || null]);
  const requiredIds = await page.evaluate(() => Object.values(window.objectivesManager.taskIndex).filter(t => !t.optional).map(t => t.taskId));
  log('required tasks', requiredIds.length);
  if (mode === 'hostile') {
    const refused = [], accepted = [];
    for (const id of requiredIds) {
      const r = await api('POST', `/objectives/tasks/${id}`);
      if (r.status !== 200) refused.push(`${id}:${r.status}`); else accepted.push(id);
    }
    log('server-only task POSTs refused (evidence):', refused.join(' ') || 'none');
    log('manual task POSTs accepted (client-ticked, not evidence):', accepted.join(' ') || 'none');
    const c = await api('POST', '/conclude');
    log('forged /conclude ->', c.status, JSON.stringify(c.body));
    check(c.body?.success === false && c.body?.status === 'in_progress' && !c.body?.missionConcludedAt, 'forged /conclude refused, status in_progress, no missionConcludedAt');
    check(Array.isArray(c.body?.missing) && c.body.missing.length === 3, 'all three evidence records named as missing: ' + JSON.stringify(c.body?.missing));
    check(typeof c.body?.score === 'number' ? c.body.score <= 99 : true, 'score at most 99: ' + JSON.stringify(c.body?.score));
    await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page);
    const mv = await page.evaluate(() => window.__test.enterRoom('reception').catch(e => ({ err: String(e) })));
    log('game still plays: enterRoom reception ->', JSON.stringify(mv).slice(0, 120));
    check(mv && mv.ok !== false && !mv.err, 'the game still plays (player walks on)');
    const c2 = await api('POST', '/conclude');
    check(c2.body?.success === false, 'a second forged /conclude is also refused');
  } else {
    const c0 = await api('POST', '/conclude');
    check(c0.body?.success === false && c0.body.missing?.length === 3, 'before any record: /conclude refused with 3 missing');
    for (const r of ['reception', 'open_plan', 'hall']) { await page.evaluate((id) => window.__test.enterRoom(id), r); await page.waitForTimeout(800); await settle(page); }
    await pickStore(page);
    await page.waitForTimeout(4000);
    check(await taskStatus(page, 'store_picked') === 'completed', 'store_picked completed after the real lockpick unlock');
    const c1 = await api('POST', '/conclude');
    check(c1.body?.success === false && c1.body.missing?.length === 2, 'store_room on record: still refused, 2 missing ' + JSON.stringify(c1.body?.missing));
    // real sign-in at the hot desk with the captured password
    const sec = await api('GET', '/capture_secrets');
    const secret = Object.values(sec.body?.secrets || {})[0];
    const lg = await api('POST', '/login', { pc_id: 'hot_desk_pc', username: 'c.hampshire', password: typeof secret === 'string' ? secret : secret?.password });
    log('  /login ->', lg.status, JSON.stringify(lg.body).slice(0, 120));
    check(lg.status === 200 && lg.body?.success === true, 'the real /login answered success');
    await page.waitForTimeout(1500);
    let uc = await api('POST', '/objectives/tasks/use_creds');
    check(uc.status === 200 && uc.body?.success === true, 'use_creds accepted after the sign-in');
    const c2 = await api('POST', '/conclude');
    check(c2.body?.success === false && c2.body.missing?.length === 1 && /tailgate_in/.test(c2.body.missing[0]), 'sign-in on record: still refused, only tailgate_in missing ' + JSON.stringify(c2.body?.missing));
    // hi-vis tailgate: wear, Len's route, currentRoom sync (the server credits tailgate_in itself)
    const w = await api('POST', '/wear', { item_id: 'kit_hivis_vest', worn: true });
    log('  /wear ->', w.status, JSON.stringify(w.body).slice(0, 120));
    // meet Len for real: walk to him in open_plan and start his conversation, then close it
    await page.evaluate(() => window.__test.enterRoom('open_plan')); await page.waitForTimeout(1200); await settle(page);
    log('  moveToNear len', JSON.stringify(await page.evaluate(() => window.__test.moveToNear('npc:len').catch(e => ({ err: String(e) })))).slice(0, 140));
    log('  interact len', JSON.stringify(await page.evaluate(() => window.__test.interact('npc:len').catch(e => ({ err: String(e) })))).slice(0, 200));
    await page.waitForTimeout(2500); await settle(page);
    const u = await api('POST', '/unlock', { targetType: 'door', targetId: 'secure_area', attempt: 'len', method: 'npc' });
    log('  /unlock npc len ->', u.status, JSON.stringify(u.body).slice(0, 120));
    const s = await api('PUT', '/sync_state', { currentRoom: 'secure_area' });
    log('  sync_state secure_area ->', s.status);
    await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page);
    check(await taskStatus(page, 'tailgate_in') === 'completed', 'tailgate_in was credited by the server and survives a reload');
    for (const id of ['closing_debrief']) await api('POST', `/objectives/tasks/${id}`);
    const c3 = await api('POST', '/conclude');
    log('/conclude with all three records ->', c3.status, JSON.stringify(c3.body));
    check(c3.body?.success === true && c3.body?.status === 'completed' && !!c3.body?.missionConcludedAt, 'with all three records, /conclude succeeds and the game is completed');
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(6000);
    const fin = await page.evaluate(() => ({ title: document.title, text: (document.body.innerText || '').slice(0, 300), concluded: window.gameState?.missionConcludedAt || null }));
    log('  after reload page:', JSON.stringify(fin).slice(0, 400));
  }
} catch (e) { log('ERROR', e && e.stack || e); failed++; }
await browser.close();
log(failed ? `FAILED ${failed}` : 'ALL PASS');
if (out) writeFileSync(out + '.txt', lines.join('\n'));
process.exit(failed ? 1 : 0);
