// Live proof for the objective completion retry (OBJECTIVE_RETRY_PLAN, slices 2 and 3).
//   node tools/playtest/objective-retry-proof.mjs --port <port> --game <id> --mode <mode> [--out <file>]
// Modes: abort | 5xx | 429 | 429two | unlock-object | reload | reload-door | reload-safe | reload-start | lost-answer | lost-conclusion | enter-room | late-collect
// reload-safe (the unlock_object reload heal) needs the room payload's locked:false reconcile; reload-door the unlock_room one.
// An unlock_object task heals when the object's ROOM payload loads, not on page load: reload-safe reloads into the start room,
// records that the task is still unticked, walks into the safe's room and expects completion within 15 s of that, with the
// completion POST after the room request. reload-start proves the boot room: run it on a FRESH game of scenario
// test-tesseract-probes (start room probe_room holds pin_safe, PIN in the scenario, task unlock_pin_safe); it heals on load with no input.
// Slice 4 (the unlock hook): enter-room (a fresh test_objectives game, like abort) walks into the office while unlock_office is
// blocked; after unblocking, unlock_office then enter_office complete with no further input. late-collect needs a FRESH m01_first_contact game:
//   BE_SPRITE=<key> PLAYTEST_PORT=<port> tools/playtest/new-game.sh m01_first_contact --unlock main_office_area --unlock hallway_east \
//     --unlock derek_office --complete-task access_it_room --complete-task meet_kevin --complete-task talk_to_maya \
//     --complete-task collect_investigation_docs --complete-task find_derek_access
// (the five tasks are aim build_the_case; --unlock leaves the game's scenario copy alone; --start-room derek_office is the fallback).
// It walks reception_area -> main_office_area -> hallway_east -> derek_office, blocks open_derek_cabinet, opens the cabinet (PIN 0419),
// takes the three documents, unblocks and expects open_derek_cabinet and collect_operational_evidence complete with no input.
// Options: --retry-after N (429 mode answers with that header; the engine adds 0 to 20 per cent plus 0 to 2 s), --shots <dir>.
// A mode that cannot run its checks prints RESULT <mode>: SKIPPED and exits 3, never "all checks passed".
// Each mode needs a FRESH game of scenarios/test_objectives (tools/playtest/new-game.sh test_objectives), except reload-start (a fresh test-tesseract-probes game)
// and lost-conclusion (a fresh test_conclude_race game).
// lost-second (the first final_task POST let through, a later one lost, to exercise the conclude-race re-post branch) is NOT built:
// that branch needs the server to answer `warning` to the first POST, which only happens when the global sync has not landed first,
// and the engine orders that sync before the POST (scenarioGatesOnGlobals). Producing it would mean blocking the state-sync route,
// which is forcing the race, not real input. That branch stays unit-tested (objectives-retry-lost-answer.test.mjs, R1 m1, R2 m2).
// Setup (not done by this script): a keyless server from the worktree, never on 3000/3001/3002/3085/3086:
//   tools/playtest/start-keyless-server.sh <port>
//   BE_SPRITE=<key> PLAYTEST_PORT=<port> tools/playtest/new-game.sh test_objectives   (restore the owner's sprite after)
// Headless, one browser, closed at the end. Failures are injected only on the exact pathname and method of
// the complete-task POST for one task id, by aborting or fulfilling it in Playwright. No globals are set and
// no manager methods are called; state is only read. Slices 3 and 4 add a function and a table entry.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const port = Number(arg('--port', NaN));
const game = Number(arg('--game', NaN));
const mode = arg('--mode');
const out = arg('--out', null);
const RETRY_AFTER = Number(arg('--retry-after', 0));
const shotDir = arg('--shots', null);
const consoleErrs = [];
let conclLogs = 0; // console lines "Mission concluded via aim:" (the manager, once per conclusion that passes its guard)
let replayLogs = 0; // console lines "Replaying mission conclusion screen on reload" (main.js)
const DELAYS_S = [5, 10, 20, 40, 60]; // the plan's backoff schedule (3.7), in seconds

const lines = [];
const log = (...x) => { const s = x.join(' '); lines.push(s); console.log(s); };
let failed = 0;
let skipped = null; // a reason when the mode could not run its checks
const check = (ok, msg) => { log(`${ok ? 'PASS' : 'FAIL'} ${ts()} ${msg}`); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
const ts = () => `+${((Date.now() - t0) / 1000).toFixed(1)}s`;

async function until(fn, timeoutMs, stepMs = 150) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) { if (await fn()) return true; await sleep(stepMs); }
  return !!(await fn());
}

// ---- page setup (modelled on lab-s7-proof.mjs) ----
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

// ---- request log for the complete-task route ----
const reqLog = []; // { t, taskId, status|'FAILED', body }
const taskPathRe = new RegExp(`^/break_escape/games/${game}/objectives/tasks/([^/]+)$`);
const roomLog = []; // { t, room } GET .../room/<id> responses' requests
const roomPathRe = new RegExp(`^/break_escape/games/${game}/room/([^/]+)$`);
// A room's data does not always come from GET .../room/<id>: walking into a door after a reload POSTs .../unlock, whose answer
// carries the room payload (core/rooms.js roomDataCache, read by loadRoomOnce). Run 5's server.log shows exactly that for office1:
// no GET /room/office1 at all, a POST /unlock about 0.1 s before the completion POST. unlockLog records those requests.
const unlockLog = []; // { t } POST .../unlock
const unlockPathRe = new RegExp(`^/break_escape/games/${game}/unlock$`);
function watch(page) {
  page.on('request', (req) => {
    const m = req.method() === 'GET' && roomPathRe.exec(new URL(req.url()).pathname);
    if (m) roomLog.push({ t: Date.now(), room: m[1] });
    if (req.method() === 'POST' && unlockPathRe.test(new URL(req.url()).pathname)) unlockLog.push({ t: Date.now() });
  });
  page.on('response', async (r) => {
    const req = r.request();
    const m = req.method() === 'POST' && taskPathRe.exec(new URL(r.url()).pathname);
    if (!m) return;
    let body = null; try { body = (await r.text()).slice(0, 160); } catch { /* body gone */ }
    let sent = null; try { sent = JSON.parse(req.postData() || 'null'); } catch { /* not JSON */ }
    reqLog.push({ t: Date.now(), taskId: m[1], status: r.status(), body, sent });
    log(`  REQ ${ts()} POST ${m[1]} -> ${r.status()} ${JSON.stringify(body)}`);
  });
  page.on('requestfailed', (req) => {
    const m = req.method() === 'POST' && taskPathRe.exec(new URL(req.url()).pathname);
    if (!m) return;
    reqLog.push({ t: Date.now(), taskId: m[1], status: 'FAILED', body: req.failure()?.errorText });
    log(`  REQ ${ts()} POST ${m[1]} -> FAILED ${req.failure()?.errorText}`);
  });
}
const shot = async (page, name) => { if (shotDir) await page.screenshot({ path: `${shotDir}/${mode}-${name}.png` }).catch(() => {}); };
const hitsFor = (id) => reqLog.filter((r) => r.taskId === id);

// ---- blocking route on one task id ----
const state = { blocking: false, hits: 0, kind: 'abort', taskId: null, taskIds: null };
const fwdLog = []; // { t, taskId, status|'ERR', body } what the server really answered to each forwarded POST
const routePred = (url) => taskPathRe.test(url.pathname);
const routeHandler = async (route) => {
  const tid = taskPathRe.exec(new URL(route.request().url()).pathname)?.[1];
  const ids = state.taskIds || [state.taskId];
  if (route.request().method() !== 'POST' || !state.blocking || !ids.includes(tid)) return route.continue();
  state.hits++;
  if (state.kind === '5xx') return route.fulfill({ status: 500, body: '' });
  if (state.kind === '429') return route.fulfill({ status: 429, contentType: 'text/plain', body: 'Retry later\n', headers: RETRY_AFTER ? { 'Retry-After': String(RETRY_AFTER) } : {} }); // no Retry-After unless --retry-after N
  if (state.kind === 'lost-answer') { // the server commits, the page never hears
    try {
      const fwd = await route.fetch();
      const txt = (await fwd.text()).slice(0, 120);
      fwdLog.push({ t: Date.now(), taskId: tid, status: fwd.status(), body: txt });
      log(`  FWD ${ts()} ${tid} -> ${fwd.status()} ${JSON.stringify(txt)} (forwarded; the page is given 503)`);
    } catch (e) { fwdLog.push({ t: Date.now(), taskId: tid, status: 'ERR', body: String(e).slice(0, 120) }); log(`  FWD ${ts()} ${tid} forward failed: ${String(e).slice(0, 120)}`); }
    return route.fulfill({ status: 503, body: '' });
  }
  return route.abort();
};

// ---- game helpers ----
const taskStatus = (page, id) => page.evaluate((i) => window.objectivesManager?.taskIndex?.[i]?.status ?? null, id);
// What the player sees: the objectives panel row for a task (its class says ticked or not, its title the words).
const panelRow = (page, id) => page.evaluate((i) => {
  const row = document.querySelector(`#objectives-panel .objective-task[data-task-id="${CSS.escape(i)}"]`);
  return row ? { done: row.classList.contains('task-completed'), title: row.querySelector('.task-title')?.textContent || '' } : null;
}, id);
const shownComplete = async (page, id) => (await panelRow(page, id))?.done === true;
// Watch the toasts while waiting: they fade, so poll and remember what was seen.
const seen = { pending: false, error: false, blocked: false, reload: false };
async function sampleToasts(page) {
  const t = await page.evaluate(() => [...document.querySelectorAll('#notification-container .notification')].map((e) => e.innerText).join(' | '));
  if (/Sync Pending/i.test(t)) seen.pending = true;
  if (/Sync Error/i.test(t)) seen.error = true;
  if (/Objective Blocked/i.test(t)) seen.blocked = true;
  if (/Reload the page/i.test(t)) seen.reload = true;
}
async function pressPin(page, digits) {
  for (const d of digits) await page.locator('.pin-minigame-key', { hasText: new RegExp(`^${d}$`) }).first().click();
  await page.locator('.pin-minigame-enter').first().click();
}
async function openWithPin(page, targetId, doorTarget, pin) {
  if (doorTarget) {
    const w = await page.evaluate((id) => window.__test.moveToNear(id).catch((e) => ({ err: String(e) })), targetId);
    log('  moveToNear', targetId, JSON.stringify(w).slice(0, 120));
  }
  const x = await page.evaluate((id) => window.__test.interact(id).catch((e) => ({ err: String(e) })), targetId);
  log('  interact', targetId, JSON.stringify(x).slice(0, 200));
  const mg = await page.evaluate(() => window.__test.waitForMinigame(undefined, { timeoutMs: 8000 }).catch((e) => ({ err: String(e) })));
  log('  minigame', JSON.stringify(mg).slice(0, 120));
  await pressPin(page, pin);
  await sleep(1200);
  await settle(page);
}
async function walkIn(page, room) {
  const x = await page.evaluate((r) => window.__test.enterRoom(r).catch((e) => ({ err: String(e) })), room);
  log('  enterRoom', room, JSON.stringify(x).slice(0, 120));
  await sleep(800);
  await settle(page);
}
async function doorState(page, toRoom) {
  const d = await page.evaluate(async () => { try { return await window.__test.doorways('reception'); } catch { return null; } });
  const mine = (d?.doorways || d || []).filter?.((x) => JSON.stringify(x).includes(toRoom)) || [];
  return mine.map((x) => x.sprite || x);
}

/**
 * The shared "block, open, watch the backoff, unblock, heal" run for abort, 5xx and 429 (and the safe).
 * opts: { kind, taskId, open: async () => void, nextTaskId?, nextRoom? }
 */
async function blockedRun(page, o) {
  const inline = o.kind === '429' ? 1 : 4;
  state.kind = o.kind; state.taskId = o.taskId; state.blocking = true; state.hits = 0;
  await page.evaluate(() => { window.__noReloadMarker = true; });
  const sampler = setInterval(() => { void sampleToasts(page).catch(() => {}); }, 300);
  try {
    await o.open();
    // 1. the first attempt's POSTs (4 in line, or 1 for a throttle answer): allow 5 s
    check(await until(() => state.hits >= inline, 5000), `first attempt reached ${inline} POST(s) for ${o.taskId} (hits=${state.hits})`);
    await sleep(1500);
    if (o.kind === '429') check(state.hits === 1, `429: exactly 1 hit on the first attempt (hits=${state.hits})`);
    await shot(page, 'blocked');
    check(await taskStatus(page, o.taskId) !== 'completed', `${o.taskId} is still open while blocked (${await taskStatus(page, o.taskId)})`);
    // The unlock itself worked (the PIN was right); only the objective's POST is failing.
    if (o.doorTo) {
      const door = await doorState(page, o.doorTo);
      check(door.length > 0 && door.some((d) => d?.open === true), `the door to ${o.doorTo} is open while the objective is blocked (${JSON.stringify(door).slice(0, 160)})`);
    }
    check(seen.pending || seen.error, `a "Sync Pending" or "Sync Error" toast was shown (pending=${seen.pending} error=${seen.error})`);
    if (o.kind === '429') check(seen.pending && !seen.blocked && !seen.reload, '429: toast is "Sync Pending", not "Objective Blocked", not the reload message');
    else check(!seen.blocked && !seen.reload, 'no "Objective Blocked" and no reload message');
    // 2. the first timed re-post is due 5 s after queueing: wait for exactly one more hit, 20 s allowed
    const got = await until(() => state.hits >= inline + 1, 20000);
    check(got, `a re-post came with no input (hits=${state.hits}, expected ${inline + 1})`);
    await sleep(2000);
    check(state.hits === inline + 1, `a timed attempt is a single POST: no further hit in 2 s (hits=${state.hits})`);
    // 3. unblock at once; the next timed attempt is due delays[min(k,4)] after the previous one
    if (o.kind === '429' && RETRY_AFTER) {
      const rs = hitsFor(o.taskId); const gap = (rs[1].t - rs[0].t) / 1000;
      log(`  RETRY-AFTER gap between first 429 and next POST: ${gap.toFixed(2)} s`);
      check(gap >= RETRY_AFTER && gap <= RETRY_AFTER * 1.2 + 2 + 2.5, `Retry-After ${RETRY_AFTER}: gap ${gap.toFixed(2)} s is >= ${RETRY_AFTER} and <= ${(RETRY_AFTER * 1.2 + 2).toFixed(1)} + slack`);
    }
    const k = state.hits - inline;
    state.blocking = false;
    const waitMs = (DELAYS_S[Math.min(k, 4)] + 15) * 1000;
    log(`  unblocked ${ts()} (k=${k}); waiting up to ${waitMs / 1000}s for the timer, no input`);
    const healed = await until(async () => (await shownComplete(page, o.taskId)) && (await taskStatus(page, o.taskId)) === 'completed', waitMs, 500);
    check(healed, `${o.taskId} is ticked in the objectives panel after unblocking, with no further input (state ${await taskStatus(page, o.taskId)}, panel ${JSON.stringify(await panelRow(page, o.taskId))})`);
    await shot(page, 'healed');
    const ok200 = hitsFor(o.taskId).filter((r) => r.status === 200);
    check(ok200.length === 1, `exactly one POST for ${o.taskId} answered 200 (${ok200.length})`);
    check(await page.evaluate(() => window.__noReloadMarker === true), 'the page was not reloaded');
    if (o.nextTaskId) {
      check(await until(async () => (await taskStatus(page, o.nextTaskId)) === 'active', 5000), `"${o.nextTaskId}" is listed and active`);
      const nextRow = await panelRow(page, o.nextTaskId);
      check(!!nextRow && !nextRow.done && /Enter the office/i.test(nextRow.title), `the objectives panel lists "Enter the office" as open (${JSON.stringify(nextRow)})`);
      await walkIn(page, o.nextRoom);
      check(await until(async () => (await taskStatus(page, o.nextTaskId)) === 'completed', 10000), `${o.nextTaskId} completes on walking in`);
    }
  } finally {
    clearInterval(sampler);
    state.blocking = false;
  }
}

const openOfficeDoor = (page) => () => openWithPin(page, 'door:reception->office1', true, '1234');

// ---- modes ----
async function modeFailure(page, kind) {
  await blockedRun(page, {
    kind, taskId: 'unlock_office', open: openOfficeDoor(page), doorTo: 'office1', nextTaskId: 'enter_office', nextRoom: 'office1',
  });
  log('  door state after:', JSON.stringify(await doorState(page, 'office1')).slice(0, 200));
}

async function modeUnlockObject(page) {
  // Clean the pill first, with nothing blocked.
  state.blocking = false; state.taskId = 'unlock_office';
  await openOfficeDoor(page)();
  check(await until(async () => (await taskStatus(page, 'unlock_office')) === 'completed', 10000), 'prelude: unlock_office completed');
  await walkIn(page, 'office1');
  check(await until(async () => (await taskStatus(page, 'enter_office')) === 'completed', 10000), 'prelude: enter_office completed');
  const rcRaw = await page.evaluate(() => JSON.stringify(window.__test.roomContents('office1')));
  log('  roomContents office1:', rcRaw.slice(0, 700));
  const safeMatch = /"(?:id|entityId)":"([^"]*safe[^"]*)"/i.exec(rcRaw);
  const SAFE_ID = safeMatch ? safeMatch[1] : 'office_safe';
  log('  safe id used:', SAFE_ID);
  const reachable = await page.evaluate((sid) => window.__test.interact(sid).then((r) => ({ ok: r?.ok !== false, r })).catch((e) => ({ ok: false, err: String(e) })), SAFE_ID);
  log('  safe addressable by name?', JSON.stringify(reachable).slice(0, 200));
  if (!reachable.ok) {
    log('SKIP the safe has a name and no id and the bridge could not address it; leave this path to the unit cases (hand-over note)');
    skipped = 'the safe could not be addressed through the bridge';
    return;
  }
  await page.evaluate(() => window.__test.minigame.close().catch(() => {}));
  await sleep(500);
  await blockedRun(page, {
    kind: 'abort', taskId: 'unlock_safe',
    open: async () => { await openWithPin(page, SAFE_ID, false, '0000'); },
  });
}

async function modeReload(page) {
  state.kind = 'abort'; state.taskId = 'unlock_office'; state.blocking = true; state.hits = 0;
  await openOfficeDoor(page)();
  check(await until(() => state.hits >= 4, 5000), `blocked: the first attempt made 4 POSTs (hits=${state.hits})`);
  check(await taskStatus(page, 'unlock_office') !== 'completed', 'unlock_office still open while blocked');
  // Remove the route, then reload. The load-time reconcile must complete unlock_office; nothing more is asserted yet.
  state.blocking = false;
  await page.unroute(routePred, routeHandler);
  log(`  reloading ${ts()}`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page);
  log(`  reload ready ${ts()}; unlock_office=${await taskStatus(page, 'unlock_office')}`);
  await shot(page, 'after-reload');
  log('  gameState.unlockedRooms after reload:', JSON.stringify(await page.evaluate(() => window.gameState?.unlockedRooms ?? null)), 'discoveredRooms:', JSON.stringify(await page.evaluate(() => [...(window.discoveredRooms || [])])));
  check(await until(async () => (await taskStatus(page, 'unlock_office')) === 'completed' && (await shownComplete(page, 'unlock_office')), 15000, 300), 'after the reload unlock_office completes and is ticked in the panel (load-time reconcile)');
  check(await until(async () => (await taskStatus(page, 'enter_office')) === 'active', 8000, 300), '"enter_office" is then listed and open (a reload does not complete a chain child)');
  await walkIn(page, 'office1');
  check(await until(async () => (await taskStatus(page, 'enter_office')) === 'completed', 10000), 'enter_office completes on walking in');
}

async function modeTwo(page) {
  // explore_reception (completes at load) and unlock_office (door PIN) are both answered 429 with no header.
  // The route was armed before load (see main), so explore_reception is already refused when the mode starts.
  const sampler = setInterval(() => { void sampleToasts(page).catch(() => {}); }, 300);
  try {
    log(`  at mode start: explore_reception=${await taskStatus(page, 'explore_reception')} hits=${state.hits}`);
    await openOfficeDoor(page)();
    await sleep(30000);
    log(`  statuses before unblock: explore_reception=${await taskStatus(page, 'explore_reception')} unlock_office=${await taskStatus(page, 'unlock_office')}`);
    state.blocking = false;
    log(`  unblocked ${ts()}`);
    await until(async () => (await taskStatus(page, 'unlock_office')) === 'completed' && (await taskStatus(page, 'explore_reception')) === 'completed', 40000, 500);
    log(`  final: explore_reception=${await taskStatus(page, 'explore_reception')} unlock_office=${await taskStatus(page, 'unlock_office')}`);
    check((await taskStatus(page, 'unlock_office')) === 'completed' && (await taskStatus(page, 'explore_reception')) === 'completed', 'both queued tasks completed after unblocking');
    // after every 429, the next request of ANY task must be >= 5.0 s later
    const all = reqLog.filter((r) => r.status !== 'FAILED').sort((x, y) => x.t - y.t);
    // Every 429 is judged, event-triggered phase included. The one exemption: the next request is the first of its
    // task (a new task's first attempt is sent at once by design, not a re-post).
    // "First" counts every earlier attempt of the task, aborted (FAILED) ones included, so a task whose first
    // attempts failed is not exempted when its later request follows a 429.
    const everSeen = new Set();
    const isFirst = reqLog.slice().sort((x, y) => x.t - y.t).map((r) => { const f = !everSeen.has(r.taskId); everSeen.add(r.taskId); return { r, f }; });
    const firstSet = new Set(isFirst.filter((x) => x.f).map((x) => x.r));
    const isFirstReq = (r) => firstSet.has(r);
    for (let i = 0; i < all.length - 1; i++) if (all[i].status === 429) {
      const d = (all[i + 1].t - all[i].t) / 1000;
      if (isFirstReq(all[i + 1])) { log(`  (exempt: first request of its task) 429 #${i} ${all[i].taskId} -> ${all[i + 1].taskId} ${d.toFixed(2)} s later`); continue; }
      log(`  after 429 #${i} (${all[i].taskId}) the next request is ${all[i + 1].taskId} ${all[i + 1].status} ${d.toFixed(2)} s later`);
      check(d >= 5.0 - 0.05, `request after a 429 waited at least 5.0 s (50 ms tolerance) (${d.toFixed(2)} s)`);
    }
  } finally { clearInterval(sampler); state.blocking = false; }
}

async function modeReloadGeneric(page, taskId, open, label, enter = null) {
  state.kind = 'abort'; state.taskId = taskId; state.blocking = true; state.hits = 0;
  await open();
  check(await until(() => state.hits >= 4, 6000), `blocked: the first attempt made ${state.hits} POSTs for ${taskId}`);
  check(await taskStatus(page, taskId) !== 'completed', `${taskId} still open while blocked`);
  const THROUGH = process.argv.includes('--block-through');
  if (!THROUGH) { state.blocking = false; await page.unroute(routePred, routeHandler); }
  log(`  reloading ${ts()} (${THROUGH ? 'still blocking through the reload' : 'unblocked before the reload'})`);
  const tReload = Date.now();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page);
  const tr = ts();
  log(`  reload ready ${tr}; ${taskId}=${await taskStatus(page, taskId)}; POST hits for it while blocked since start: ${state.hits}`);
  if (THROUGH) { await sleep(3000); log(`  3 s after load, still blocked: ${taskId}=${await taskStatus(page, taskId)} hits=${state.hits}`); state.blocking = false; log(`  stopped blocking ${ts()}`); }
  await shot(page, 'after-reload');
  if (enter) {
    // An unlock_object task heals when the object's room payload loads; the player boots into the start room.
    // That the task is unticked now is the documented limit, recorded, not a failure.
    await sleep(2500);
    log(`  documented limit: before entering ${enter} ${taskId}=${await taskStatus(page, taskId)} (heals when the object's room loads)`);
    const unticked = (await taskStatus(page, taskId)) !== 'completed';
    const tEnter = Date.now();
    await walkIn(page, enter);
    const done = await until(async () => (await taskStatus(page, taskId)) === 'completed', 15000, 250);
    log(`  ${label}: ${taskId} ${done ? 'completed' : 'NOT completed'} ${((Date.now() - tEnter) / 1000).toFixed(1)} s after entering ${enter}`);
    log(`  panel: ${JSON.stringify(await panelRow(page, taskId))}`);
    await shot(page, 'after-enter');
    check(done, `${label}: ${taskId} completes within 15 s of entering ${enter} after a real reload`);
    // Ordering anchor. Run 5: the room's data does not come from a GET .../room/<enter> (roomLog stayed empty for it) but from the
    // POST .../unlock the walk-in sends, whose answer fills roomDataCache. So the anchor is the walk-in itself: the task was
    // unticked just before it (checked above) and the 200 completion POST is later than tEnter. If a room GET or an unlock POST
    // was seen after tEnter, the completion must also follow the first of them (the data arrival). The completion check above is unchanged.
    const roomReq = roomLog.filter((x) => x.room === enter && x.t >= tEnter).map((x) => x.t)[0];
    const unlockReq = unlockLog.filter((x) => x.t >= tEnter).map((x) => x.t)[0];
    const dataReq = [roomReq, unlockReq].filter((x) => x !== undefined).sort((a, b) => a - b)[0];
    const post = reqLog.filter((x) => x.taskId === taskId && x.status === 200 && x.t >= tReload).map((x) => x.t)[0];
    log(`  anchor: unticked before walk-in=${unticked}; walk-in at +${((tEnter - tReload) / 1000).toFixed(1)} s after reload; room GET=${roomReq !== undefined}; unlock POST=${unlockReq !== undefined}; data request ${dataReq !== undefined ? `${((dataReq - tEnter) / 1000).toFixed(2)} s after walk-in` : 'none seen'}`);
    check(unticked && post !== undefined && post >= tEnter && (dataReq === undefined || post >= dataReq), `${label}: the completion POST comes after the walk-in into ${enter} (and its room-data request, if one was seen), with the task unticked before it`);
    return;
  }
  // Ends as soon as the task completes (about 15 s at most on success); a failure waits the full bound.
  const first = await until(async () => (await taskStatus(page, taskId)) === 'completed', 15000, 250) ? ts() : null;
  log(`  ${label}: ${taskId} first seen completed with no input: ${first || 'NOT within 15 s'}`);
  log(`  panel: ${JSON.stringify(await panelRow(page, taskId))}`);
  await shot(page, 'after-reload-wait');
  check(!!first, `${label}: ${taskId} completes by itself after a real reload`);
}
const modeReloadDoor = (page) => { state.taskIds = null; return modeReloadGeneric(page, 'unlock_office', openOfficeDoor(page), 'reload-door'); };
async function modeReloadSafe(page) {
  state.blocking = false; state.taskId = 'unlock_office';
  await openOfficeDoor(page)();
  check(await until(async () => (await taskStatus(page, 'unlock_office')) === 'completed', 10000), 'prelude: unlock_office completed');
  await walkIn(page, 'office1');
  check(await until(async () => (await taskStatus(page, 'enter_office')) === 'completed', 10000), 'prelude: enter_office completed');
  const rcRaw = await page.evaluate(() => JSON.stringify(window.__test.roomContents('office1')));
  const SAFE_ID = (/"(?:id|entityId)":"([^"]*safe[^"]*)"/i.exec(rcRaw) || [])[1] || 'office_safe';
  log('  safe id used (name only; code not logged):', SAFE_ID);
  await modeReloadGeneric(page, 'unlock_safe', async () => { await openWithPin(page, SAFE_ID, false, '0000'); }, 'reload-safe', 'office1');
}
async function modeReloadStart(page) {
  if (!/probe_room|pin_safe/.test(await page.evaluate(() => JSON.stringify(Object.keys(window.gameScenario?.rooms || {}))))) { skipped = 'not a test-tesseract-probes game'; return; }
  state.blocking = false; state.taskId = 'unlock_pin_safe';
  await modeReloadGeneric(page, 'unlock_pin_safe', async () => { await openWithPin(page, 'pin_safe', true, '4821'); }, 'reload-start');
}

// Slice 3. Every POST for unlock_office is forwarded to the server and its answer replaced with 503, so the server
// commits on the first and the page never hears of it. After unblocking, the next timed POST gets "Already completed".
// The conclusion half of this slice is proved by lost-conclusion below, on test_conclude_race.
async function modeLostAnswer(page) {
  await blockedRun(page, {
    kind: 'lost-answer', taskId: 'unlock_office', open: openOfficeDoor(page), doorTo: 'office1', nextTaskId: 'enter_office', nextRoom: 'office1',
  });
  const first = fwdLog.find((r) => r.taskId === 'unlock_office');
  check(!!first && first.status === 200 && !/Already completed/.test(first.body), `the first forwarded answer was a 200 that committed, not "Already completed" (${first?.status} ${JSON.stringify(first?.body)})`);
  const final = hitsFor('unlock_office').filter((r) => r.status === 200).pop();
  log('  Already completed body:', JSON.stringify(final?.body));
  check(!!final && /Already completed/.test(final.body || ''), 'the re-post after the lost answer was answered "Already completed"');
}

// Slice 3, the conclusion. Scenario test_conclude_race (a fresh game): the switch sets gate_global, the NPC's mapping completes
// final_task, and the mission concludes. Every POST for final_task is forwarded (the server commits and concludes) and answered
// with 503 to the page. After unblocking, the timed re-post is answered "Already completed" with missionConcludedAt, and the
// page must show the success screen once, once only, and not again after it is closed.
const successScreens = (page) => page.evaluate(() => document.querySelectorAll('#scenario-success-screen').length);
const concludedCount = (page) => page.evaluate(() => window.__mc);
const countConclusions = (page) => page.evaluate(() => { window.__mc = 0; window.eventDispatcher.on('mission_concluded', () => { window.__mc++; }); });
async function modeLostConclusion(page) {
  if (!/gate_switch|race_room/.test(await page.evaluate(() => JSON.stringify(Object.keys(window.gameScenario?.rooms || {}))))) { skipped = 'not a test_conclude_race game'; return; }
  await countConclusions(page);
  state.kind = 'lost-answer'; state.taskId = 'final_task'; state.blocking = true; state.hits = 0;
  await page.evaluate(() => { window.__noReloadMarker = true; });
  const sampler = setInterval(() => { void sampleToasts(page).catch(() => {}); }, 300);
  try {
    // Throw the switch as a player would: interact, then answer whatever blocking prompt it raises.
    const x = await page.evaluate(() => window.__test.interact('gate_switch').catch((e) => ({ err: String(e) })));
    log('  interact gate_switch', JSON.stringify(x).slice(0, 200));
    for (let i = 0; i < 4; i++) {
      await sleep(900);
      const bl = await page.evaluate(() => window.__test.getState().blockingUi);
      if (!bl) break;
      const label = bl.buttons.map((b) => b.label).find((l) => /continue|ok|close|got it/i.test(l)) || bl.buttons[0].label;
      log('  blockingUi', JSON.stringify(bl).slice(0, 160), '->', label);
      await page.evaluate((l) => window.__test.dismissBlockingUi(l), label);
    }
    check(await until(() => state.hits >= 1, 8000), `final_task was posted and blocked (hits=${state.hits})`);
    await sleep(3000);
    const first = fwdLog.find((r) => r.taskId === 'final_task');
    check(!!first && first.status === 200 && !/Already completed/.test(first.body), `the first forwarded answer was a 200 that committed (${first?.status} ${JSON.stringify(first?.body)})`);
    await shot(page, 'blocked');
    check(await successScreens(page) === 0, 'while blocked: no success screen on the page');
    check(await concludedCount(page) === 0, `while blocked: mission_concluded count is 0 (${await concludedCount(page)})`);
    check(await taskStatus(page, 'final_task') !== 'completed', `while blocked: final_task is not completed (${await taskStatus(page, 'final_task')})`);
    // Unblock. The timed re-post is due within one backoff step; the screen opens after about 1 s of idle.
    state.blocking = false;
    log(`  unblocked ${ts()} (hits so far ${state.hits})`);
    const shown = await until(async () => (await successScreens(page)) >= 1, (DELAYS_S[Math.min(Math.max(state.hits - 4, 0), 4)] + 25) * 1000, 300);
    check(shown, 'after unblocking, with no input: the success screen is on the page');
    await shot(page, 'screen');
    const fin = hitsFor('final_task').filter((r) => r.status === 200).pop();
    log('  final body:', JSON.stringify(fin?.body));
    check(!!fin && /Already completed/.test(fin.body || '') && /missionConcludedAt/.test(fin.body || ''), 'the final 200 body carries "Already completed" and missionConcludedAt');
    check(await taskStatus(page, 'final_task') === 'completed', 'final_task is completed');
    check(await concludedCount(page) === 1, `mission_concluded count is exactly 1 (${await concludedCount(page)})`);
    await sleep(10000);
    check(await concludedCount(page) === 1 && await successScreens(page) === 1, `10 s later: count still 1 (${await concludedCount(page)}) and one screen element (${await successScreens(page)})`);
    check(await page.evaluate(() => window.__noReloadMarker === true), 'the page was not reloaded');
    // Close it as the player would, then wait past a retry delay: it must not come back.
    await page.locator('#success-screen-close').click();
    await sleep(500);
    check(await successScreens(page) === 0, 'the success screen closed');
    await sleep((DELAYS_S[0] + 6) * 1000);
    check(await successScreens(page) === 0 && await concludedCount(page) === 1, `after one retry delay (${DELAYS_S[0] + 6} s): the screen did not return (screens ${await successScreens(page)}, count ${await concludedCount(page)})`);
    // A reload replays the conclusion once.
    // The reload replay runs during page load, before any event counter can be installed, so it is counted by its console line.
    const replaysBefore = replayLogs;
    const conclsBefore = conclLogs;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await ready(page);
    const back = await until(async () => (await successScreens(page)) >= 1, 25000, 300);
    check(back, 'after a reload the success screen is replayed');
    await sleep(5000);
    check(await successScreens(page) === 1 && replayLogs - replaysBefore === 1, `after the reload: one screen (${await successScreens(page)}) and one replay (${replayLogs - replaysBefore})`);
    check(conclLogs - conclsBefore === 1, `across the reload the manager concluded exactly once (${conclLogs - conclsBefore} "Mission concluded via aim:" lines)`);
  } finally {
    clearInterval(sampler);
    state.blocking = false;
  }
}

// ---- slice 4: the unlock hook ----
async function modeEnterRoom(page) {
  const id = 'unlock_office';
  state.kind = 'abort'; state.taskId = id; state.blocking = true; state.hits = 0;
  await page.evaluate(() => { window.__noReloadMarker = true; });
  const sampler = setInterval(() => { void sampleToasts(page).catch(() => {}); }, 300);
  try {
    await openOfficeDoor(page)();
    check(await until(() => state.hits >= 4, 5000), `blocked: the first attempt made 4 POSTs (hits=${state.hits})`);
    check(await taskStatus(page, id) !== 'completed', `${id} is open while blocked`);
    await walkIn(page, 'office1');   // the player is in the office before the door objective lands
    check(await taskStatus(page, 'enter_office') !== 'completed', `enter_office is not complete while ${id} is blocked (${await taskStatus(page, 'enter_office')})`);
    check(hitsFor('enter_office').length === 0, 'no enter_office POST while its parent is blocked');
    const got = await until(() => state.hits >= 5, 20000);
    check(got, `${id} was re-posted with no input, by the timer or an event-driven drain (hits=${state.hits})`);
    const k = Math.max(1, state.hits - 4);
    state.blocking = false;
    const waitMs = (DELAYS_S[Math.min(k, 4)] + 15) * 1000;
    log(`  unblocked ${ts()} (k=${k}); waiting up to ${waitMs / 1000}s, no further movement`);
    check(await until(async () => (await taskStatus(page, id)) === 'completed' && (await taskStatus(page, 'enter_office')) === 'completed', waitMs, 500),
      `unlock_office and enter_office both completed with no further input (${await taskStatus(page, id)}, ${await taskStatus(page, 'enter_office')})`);
    check((await shownComplete(page, id)) && (await shownComplete(page, 'enter_office')), 'both are ticked in the objectives panel');
    check(hitsFor(id).filter((r) => r.status === 200).length === 1, `exactly one POST for ${id} answered 200`);
    check(hitsFor('enter_office').filter((r) => r.status === 200).length === 1, 'exactly one POST for enter_office answered 200');
    check(!seen.blocked && !seen.reload, 'no "Objective Blocked" toast and no reload message');
    check(await page.evaluate(() => window.__noReloadMarker === true), 'the page was not reloaded');
  } finally { clearInterval(sampler); state.blocking = false; }
}

// m01: open Derek's cabinet while its completion is blocked, take the documents, then unblock.
// This mode asserts the outcome and prints the hit log; other completions in m01 can start ordinary drains, so no exact hit counts.
async function modeLateCollect(page) {
  const id = 'open_derek_cabinet';
  const child = 'collect_operational_evidence';
  if (await taskStatus(page, id) === null) { skipped = 'not an m01_first_contact game'; return; }
  const sampler = setInterval(() => { void sampleToasts(page).catch(() => {}); }, 300);
  try {
    for (const room of ['main_office_area', 'hallway_east', 'derek_office']) await walkIn(page, room);
    const here = await page.evaluate(() => window.currentPlayerRoom || null);
    if (here !== 'derek_office') { skipped = `could not walk to derek_office (in ${here}); seed with --start-room derek_office instead`; return; }
    check(await taskStatus(page, child) === 'locked', `${child} starts locked (${await taskStatus(page, child)})`);
    state.kind = 'abort'; state.taskId = id; state.blocking = true; state.hits = 0;
    await openWithPin(page, 'derek_cabinet', true, '0419');
    check(await until(() => state.hits >= 4, 5000), `blocked: ${id} made 4 POSTs (hits=${state.hits})`);
    for (const name of ["Operation Shatter Casualty Projections", 'Social Fabric Manifesto', 'Campaign Materials']) {
      const r = await page.evaluate((n) => window.__test.minigame.take(n).catch((e) => ({ err: String(e) })), name);
      log('  take', name, JSON.stringify(r).slice(0, 160));
      if (r?.openedViewer) { await page.evaluate(() => window.__test.minigame.close().catch(() => {})); await sleep(400); }
    }
    await page.evaluate(() => window.__test.minigame.close().catch(() => {}));
    await sleep(500);
    check(await taskStatus(page, id) !== 'completed' && await taskStatus(page, child) === 'locked', 'while blocked: the cabinet task is open and the evidence task still locked');
    const got = await until(() => state.hits >= 5, 20000);
    check(got, `${id} was re-posted with no input, by the timer or an event-driven drain (hits=${state.hits})`);
    const k = Math.max(1, state.hits - 4);
    state.blocking = false;
    const waitMs = (DELAYS_S[Math.min(k, 4)] + 15) * 1000;
    log(`  unblocked ${ts()} (k=${k}); waiting up to ${waitMs / 1000}s, no input`);
    check(await until(async () => (await taskStatus(page, id)) === 'completed' && (await taskStatus(page, child)) === 'completed', waitMs, 500),
      `${id} and ${child} both completed with no input (${await taskStatus(page, id)}, ${await taskStatus(page, child)})`);
    check((await shownComplete(page, id)) && (await shownComplete(page, child)), 'both are ticked in the objectives panel');
    const ok200 = hitsFor(child).filter((r) => r.status === 200);
    check(ok200.length === 1, `${child} was posted once and answered 200 (${ok200.length} x 200, ${hitsFor(child).length} hit(s))`);
    check(ok200[0]?.sent?.currentCount === 3, `${child}'s POST body carried currentCount 3 (${ok200[0]?.sent?.currentCount})`);
    check(!seen.blocked && !seen.reload, 'no "Objective Blocked" toast and no reload message');
  } finally { clearInterval(sampler); state.blocking = false; }
}

const MODES = {
  '429two': modeTwo,
  'reload-door': modeReloadDoor,
  'reload-safe': modeReloadSafe,
  'reload-start': modeReloadStart,
  abort: (p) => modeFailure(p, 'abort'),
  '5xx': (p) => modeFailure(p, '5xx'),
  '429': (p) => modeFailure(p, '429'),
  'unlock-object': modeUnlockObject,
  reload: modeReload,
  'lost-answer': modeLostAnswer,
  'lost-conclusion': modeLostConclusion,
  'enter-room': modeEnterRoom,
  'late-collect': modeLateCollect,
};

// ---- main ----
if (!MODES[mode] || !Number.isFinite(port) || !Number.isFinite(game)) {
  console.error(`usage: node tools/playtest/objective-retry-proof.mjs --port <port> --game <id> --mode ${Object.keys(MODES).join('|')} [--out file]`);
  process.exit(2);
}
const exe = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM;
const browser = await chromium.launch({ headless: true, executablePath: exe || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  watch(page);
  page.on('console', (m) => { if (/Replaying mission conclusion screen on reload/.test(m.text())) replayLogs++; if (/Mission concluded via aim:/.test(m.text())) conclLogs++; if (['error', 'warning'].includes(m.type()) || /Reconcil/i.test(m.text())) { consoleErrs.push(`${ts()} ${m.type()} ${m.text().slice(0, 200)}`); } });
  page.on('pageerror', (e) => consoleErrs.push(`${ts()} pageerror ${String(e).slice(0, 200)}`));
  await page.route(routePred, routeHandler);
  if (mode === '429two') { state.kind = '429'; state.taskIds = ['explore_reception', 'unlock_office']; state.blocking = true; state.hits = 0; }
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${game}`, { waitUntil: 'domcontentloaded' });
  await ready(page);
  log(`mode ${mode} game ${game} port ${port}; initial unlock_office=${await taskStatus(page, 'unlock_office')} final_task=${await taskStatus(page, 'final_task')}`);
  await MODES[mode](page);
} catch (e) {
  check(false, `script error: ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`);
} finally {
  log('CONSOLE errors/warnings:'); consoleErrs.forEach((c) => log('  ' + c));
  { const ts2 = reqLog.map((r) => r.t); if (ts2.length) { let best = 0; for (let i = 0; i < ts2.length; i++) best = Math.max(best, ts2.filter((t) => t >= ts2[i] && t < ts2[i] + 60000).length); log(`worst 60 s window: ${best} complete-task requests (all tasks)`); } }
  log('REQUEST LOG (complete-task route):');
  reqLog.forEach((r) => log(`  ${new Date(r.t).toISOString()} ${r.taskId} ${r.status} ${JSON.stringify(r.body)}`));
  log(failed > 0 ? `RESULT ${mode}: ${failed} check(s) FAILED`
    : skipped ? `RESULT ${mode}: SKIPPED (${skipped}); the checks of this mode did not run`
    : `RESULT ${mode}: all checks passed`);
  if (out) writeFileSync(out, lines.join('\n') + '\n');
  await browser.close();
}
if (failed) process.exitCode = 1;
else if (skipped) process.exitCode = 3; // a skipped mode never exits 0
