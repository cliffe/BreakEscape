// Live proof of collect slice 3 (branch feat/collect-3a): a collect task found complete on load is
// completed once, after the brief closes and, when an NPC listens for it, once that NPC is present.
//   node tools/playtest/collect-wait-proof.mjs --port <port> --game <id> --mode <mode> [--out <file>] [--shots <dir>]
// Modes (each needs its own FRESH game from tools/playtest/new-game.sh, with BE_SPRITE and PLAYTEST_PORT set):
//   reload-debounce  m01 (--start-room derek_office): progress PUTs for collect_operational_evidence are aborted
//                    while two notes are taken; reload; the panel reads 2 of 3; the PUT lifted, the third note
//                    completes the task with one completion POST answered 200
//   lost-post        m01 (--start-room derek_office): the completion POST is aborted after three notes (the task
//                    stays open); reload with the abort still in place; no completion POST while the brief is open;
//                    the abort lifted while the brief is open; after the brief closes exactly one completion POST
//                    answered 200 and exactly one completion toast
//   wait             test_collect_wait (default start room): both notes taken with the completion POST aborted, so
//                    the locksmith never hears; reload (back in the archive); the panel shows the task ticked-pending
//                    with its waitingLine; nothing is posted while the brief is open or after it closes; the abort
//                    lifted; walking into the workshop completes the task once, one toast, one conversation
// Headless, one browser, window.__test.throttleFps(20). Failure injection only by aborting an exact pathname and method.
// No globals are set and no manager method is called: state is only read. Doors, notes and the cabinet keypad are
// driven by the test bridge's real movement and click paths; briefs are closed with a real click.
// A mode that cannot run its checks prints RESULT <mode>: SKIPPED and exits 3.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const port = Number(arg('--port', NaN));
const game = Number(arg('--game', NaN));
const mode = arg('--mode');
const out = arg('--out', null);
const shotDir = arg('--shots', null);

const lines = [];
const log = (...x) => { const s = x.join(' '); lines.push(s); console.log(s); };
let failed = 0;
let skipped = null;
const t0 = Date.now();
const ts = () => `+${((Date.now() - t0) / 1000).toFixed(1)}s`;
const check = (ok, msg) => { log(`${ok ? 'PASS' : 'FAIL'} ${ts()} ${msg}`); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, timeoutMs, stepMs = 100) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) { if (await fn()) return true; await sleep(stepMs); }
  return !!(await fn());
}
const consoleErrs = [];

// ---- init script: event log and toast log (installed before any page script runs, so it runs again after a reload) ----
const INIT = () => {
  window.__eventLog = [];
  window.__toastLog = [];
  const wrapDispatcher = (d) => {
    if (!d || typeof d.emit !== 'function' || d.emit.__wrapped) return d;
    const orig = d.emit;
    const w = function (name, data, ...rest) {
      if (/^(item_picked_up|conversation_|objective_task_completed|room_entered)/.test(String(name))) {
        window.__eventLog.push({ t: Date.now(), name: String(name), item: data?.itemName || data?.npcId || data?.taskId || null });
      }
      return orig.call(this, name, data, ...rest);
    };
    w.__wrapped = true; d.emit = w; return d;
  };
  let disp;
  Object.defineProperty(window, 'eventDispatcher', { configurable: true, get: () => disp, set: (v) => { disp = wrapDispatcher(v); } });
  const watch = () => {
    new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        const els = n.matches?.('#notification-container .notification, .notification') ? [n] : [...(n.querySelectorAll?.('.notification') || [])];
        for (const e of els) window.__toastLog.push({ t: Date.now(), text: (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim() });
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.documentElement) watch(); else document.addEventListener('DOMContentLoaded', watch);
};

// ---- request log: every task POST/PUT attempt (even an aborted one) and its answer ----
const taskPathRe = new RegExp(`^/break_escape/games/${game}/objectives/tasks/([^/]+)$`);
const invPath = `/break_escape/games/${game}/inventory`;
const attempts = []; // { t, method, taskId } (sent, before any answer)
const answers = [];  // { t, method, taskId, status }
const invAnswers = [];
const abortRule = { method: null, taskId: null, hits: 0 }; // exact pathname + method
async function installRoutes(page) {
  await page.route((url) => taskPathRe.test(url.pathname), async (route) => {
    const req = route.request(); const m = taskPathRe.exec(new URL(req.url()).pathname);
    if (abortRule.method && req.method() === abortRule.method && m[1] === abortRule.taskId) {
      abortRule.hits++;
      log(`  ${ts()} ABORT ${req.method()} task ${m[1]} (injected #${abortRule.hits})`);
      return route.abort();
    }
    return route.continue();
  });
  page.on('request', (req) => {
    const u = new URL(req.url()); const m = taskPathRe.exec(u.pathname);
    if (m && (req.method() === 'POST' || req.method() === 'PUT')) {
      attempts.push({ t: Date.now(), method: req.method(), taskId: m[1] });
      log(`  REQ ${ts()} ${req.method()} task ${m[1]} sent`);
    }
  });
  page.on('response', async (r) => {
    const req = r.request(); const u = new URL(r.url()); const m = taskPathRe.exec(u.pathname);
    if (m && (req.method() === 'POST' || req.method() === 'PUT')) {
      answers.push({ t: Date.now(), method: req.method(), taskId: m[1], status: r.status() });
      log(`  RES ${ts()} ${req.method()} task ${m[1]} -> ${r.status()}`);
    }
    if (req.method() === 'POST' && u.pathname === invPath) {
      let ok = null; try { ok = (await r.json()).success === true; } catch { /* no JSON */ }
      invAnswers.push({ t: Date.now(), status: r.status(), ok });
      log(`  RES ${ts()} POST /inventory -> ${r.status()} success=${ok}`);
    }
  });
}
const postsFor = (taskId, since = 0) => attempts.filter((x) => x.method === 'POST' && x.taskId === taskId && x.t >= since);
const putsFor = (taskId, since = 0) => attempts.filter((x) => x.method === 'PUT' && x.taskId === taskId && x.t >= since);
const answered = (taskId, method) => answers.filter((x) => x.method === method && x.taskId === taskId);

// ---- page helpers ----
const activeId = (page) => page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
const taskStatus = (page, id) => page.evaluate((i) => window.objectivesManager?.taskIndex?.[i]?.status ?? null, id);
const taskCount = (page, id) => page.evaluate((i) => window.objectivesManager?.taskIndex?.[i]?.currentCount ?? null, id);
const panelRow = (page, id) => page.evaluate((i) => {
  const el = document.querySelector(`#objectives-panel .objective-task[data-task-id="${CSS.escape(i)}"]`);
  return el ? { text: el.textContent.replace(/\s+/g, ' ').trim(), cls: el.className } : null;
}, id);
const events = (page, re) => page.evaluate((src) => window.__eventLog.filter((e) => new RegExp(src).test(e.name)).map((e) => `${e.name}:${e.item}`), re.source);
const toasts = (page) => page.evaluate(() => window.__toastLog.map((x) => x.text));
const shot = async (page, name) => { if (shotDir) await page.screenshot({ path: `${shotDir}/${mode}-${name}.png` }).catch(() => {}); };

async function ready(page) {
  await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
  await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
  await page.evaluate(() => window.__test.throttleFps?.(20));
}
// The title screen is passed with Enter; the brief is left to appear and closed by a real click (never forced shut).
async function passTitle(page) {
  for (let i = 0; i < 12; i++) {
    if ((await activeId(page)) === 'title-screen') { await page.keyboard.press('Enter'); await sleep(500); } else break;
  }
}
async function waitBrief(page, ms = 12000) {
  await passTitle(page);
  return until(async () => { const id = await activeId(page); return id !== null && id !== 'title-screen'; }, ms, 150);
}
async function closeMinigame(page) { await page.locator('#minigame-close').first().click(); await sleep(500); }
// The first-run tutorial prompt can follow the brief; it is answered with a real click on "NO".
async function clearPrompts(page) {
  for (let i = 0; i < 4; i++) {
    const no = page.locator('#tutorial-no');
    if (await no.count() === 0 || !(await no.first().isVisible().catch(() => false))) break;
    await no.first().click();
    log(`  ${ts()} tutorial prompt answered NO`);
    await sleep(600);
  }
}
async function closeBrief(page) {
  await closeMinigame(page);
  await until(async () => (await activeId(page)) === null, 4000);
  await sleep(300);
  await clearPrompts(page);
}
// Returns the time the new page was committed: requests before it belong to the old page (its retry timer).
async function reload(page) {
  await page.reload({ waitUntil: 'commit' });
  const at = Date.now();
  await page.waitForLoadState('domcontentloaded');
  await ready(page);
  return at;
}
async function pressPin(page, digits) {
  for (const d of digits) await page.locator('.pin-minigame-key', { hasText: new RegExp(`^${d}$`) }).first().click();
  await page.locator('.pin-minigame-enter').first().click();
}

// ---- m01 ----
const CHILD = 'collect_operational_evidence';
const TARGETS = ['Operation Shatter Casualty Projections', 'Social Fabric Manifesto', 'Campaign Materials'];
const PIN = '0419';
const itemLoc = (page, name) => page.locator(`.container-content-item[alt="${name}"]`);
async function m01Ready(page) {
  if (await taskStatus(page, 'open_derek_cabinet') === null) { skipped = 'not an m01_first_contact game'; return false; }
  const here = await page.evaluate(() => window.currentPlayerRoom || null);
  if (here !== 'derek_office') { skipped = `not in derek_office (in ${here}); create the game with --start-room derek_office`; return false; }
  return true;
}
async function openCabinet(page) {
  await page.evaluate(() => window.__test.moveToNear('derek_cabinet').catch(() => null));
  await page.evaluate(() => window.__test.interact('derek_cabinet').catch(() => null));
  await until(async () => (await activeId(page)) !== null || (await page.locator('.pin-minigame-key').count()) > 0, 8000);
  if ((await page.locator('.pin-minigame-key').count()) > 0) await pressPin(page, PIN);
  await until(async () => (await activeId(page)) === 'container' && (await page.locator('.container-content-item').count()) > 0, 8000);
  await sleep(400);
}
// Take one note from the open cabinet: a real click on it, read it, close the reader, back to the cabinet.
async function takeFromCabinet(page, name) {
  const before = invAnswers.length;
  await itemLoc(page, name).click();
  await until(async () => { const id = await activeId(page); return id !== 'container' && id !== null; }, 5000);
  await until(async () => invAnswers.length > before, 6000);
  await sleep(400);
  await closeMinigame(page);
  await until(async () => { const id = await activeId(page); return id === 'container' || id === null; }, 5000);
  await sleep(700);
}
// Task ticks only ('Objective Complete!' is the aim's own toast and is counted apart). Ticks raised in
// one run share one toast (objectives batch: "Task Complete" or "N updates"), so each "✓ " line counts.
const completionToasts = async (page) => (await toasts(page)).flatMap((t) => {
  if (/^(Task Complete|\d+ updates)\b/i.test(t)) return t.split('✓ ').slice(1).map((line) => `✓ ${line.split(/\s(?:🏆|New Objective:|New Task:|Objective Closed:|\+\d+ more)/)[0].trim()}`);
  return [];
});

async function modeReloadDebounce(page) {
  if (!await m01Ready(page)) return;
  await passTitle(page);
  if ((await activeId(page)) !== null) await closeBrief(page);
  await openCabinet(page);
  check(await taskStatus(page, CHILD) === 'active', `${CHILD} is active after the cabinet opens`);
  abortRule.method = 'PUT'; abortRule.taskId = CHILD; abortRule.hits = 0;
  await takeFromCabinet(page, TARGETS[0]);
  await takeFromCabinet(page, TARGETS[1]);
  check(await taskCount(page, CHILD) === 2, `two notes counted on the client (${await taskCount(page, CHILD)})`);
  await sleep(3500); // the progress PUT is debounced: let it try
  log(`  progress PUT attempts for ${CHILD}: ${putsFor(CHILD).length}, aborted ${abortRule.hits}`);
  check(abortRule.hits >= 1, `a progress PUT for ${CHILD} was attempted and aborted (hits ${abortRule.hits}); none reached the server`);
  check(answered(CHILD, 'PUT').length === 0, `no PUT answer for ${CHILD} before the reload`);
  check(invAnswers.filter((r) => r.ok).length >= 2, `both adds were accepted by the server (${invAnswers.filter((r) => r.ok).length})`);
  await shot(page, 'before-reload');

  const reloadAt = await reload(page);
  const brief = await waitBrief(page);
  log(`  after reload: brief shown=${brief} (active=${await activeId(page)})`);
  check(postsFor(CHILD, reloadAt).length === 0, 'no completion POST while the brief is open after the reload');
  if (brief) await closeBrief(page);
  await sleep(1500);
  const row = await panelRow(page, CHILD);
  log(`  panel row: ${JSON.stringify(row)}`);
  check(await taskCount(page, CHILD) === 2 && /2\/3/.test(row?.text || ''), `the panel reads 2 of 3 after the reload (count ${await taskCount(page, CHILD)}; "${row?.text}")`);
  check(await taskStatus(page, CHILD) === 'active' && postsFor(CHILD, reloadAt).length === 0, 'the task is still open and nothing was posted');
  await shot(page, 'after-reload');

  abortRule.method = null; // lift the abort
  const sinceLift = Date.now();
  await openCabinet(page);
  await takeFromCabinet(page, TARGETS[2]);
  check(await until(async () => (await taskStatus(page, CHILD)) === 'completed', 10000), `${CHILD} completed after the third note (${await taskStatus(page, CHILD)})`);
  await sleep(1200);
  const posts = answered(CHILD, 'POST').filter((r) => r.t >= sinceLift);
  check(postsFor(CHILD, sinceLift).length === 1 && posts.length === 1 && posts[0].status === 200, `exactly one completion POST, answered 200 (${JSON.stringify(posts.map((p) => p.status))}, sent ${postsFor(CHILD, sinceLift).length})`);
  const toastList = await toasts(page);
  log(`  toasts after reload: ${JSON.stringify(toastList)}`);
  check((await completionToasts(page)).length === 1, `one completion toast (${JSON.stringify(await completionToasts(page))})`);
  await shot(page, 'done');
}

async function modeLostPost(page) {
  if (!await m01Ready(page)) return;
  await passTitle(page);
  if ((await activeId(page)) !== null) await closeBrief(page);
  await openCabinet(page);
  abortRule.method = 'POST'; abortRule.taskId = CHILD; abortRule.hits = 0;
  for (const n of TARGETS) await takeFromCabinet(page, n);
  await sleep(2500);
  check(await taskCount(page, CHILD) === 3, `three notes counted on the client (${await taskCount(page, CHILD)})`);
  check(abortRule.hits >= 1, `the completion POST was attempted and aborted (hits ${abortRule.hits})`);
  check(await taskStatus(page, CHILD) !== 'completed', `the task stays open while the POST is lost (${await taskStatus(page, CHILD)})`);
  check(invAnswers.filter((r) => r.ok).length >= 3, 'the server accepted all three adds');
  await shot(page, 'lost');

  // Reload with the abort still in place, so a stray retry cannot complete the task before the brief.
  const reloadAt = await reload(page);
  const brief = await waitBrief(page);
  log(`  after reload: brief shown=${brief} (active=${await activeId(page)})`);
  check(brief, 'the brief shows after the reload');
  await sleep(2500);
  const duringBrief = postsFor(CHILD, reloadAt).length;
  check(duringBrief === 0, `no completion POST while the brief is open (${duringBrief} sent)`);
  check(await taskStatus(page, CHILD) === 'active', `the task is still open while the brief is open (${await taskStatus(page, CHILD)})`);
  await shot(page, 'brief-open');
  abortRule.method = null; // lift the abort while the brief is still open
  await sleep(500);
  const closeAt = Date.now();
  if (brief) await closeBrief(page);
  check(await until(async () => (await taskStatus(page, CHILD)) === 'completed', 12000), `the task completes after the brief closes (${await taskStatus(page, CHILD)})`);
  await sleep(1500);
  const sent = postsFor(CHILD, reloadAt);
  const got = answered(CHILD, 'POST').filter((r) => r.t >= closeAt - 50);
  check(sent.length === 1 && sent[0].t >= closeAt - 50, `exactly one completion POST since the reload, sent after the brief closed (${sent.length}, ${sent[0] ? sent[0].t - closeAt : 'n/a'} ms after close)`);
  check(got.length === 1 && got[0].status === 200, `it was answered 200 (${JSON.stringify(got.map((g) => g.status))})`);
  const ev = (await events(page, /^objective_task_completed:/)).filter((e) => e.startsWith(`objective_task_completed:${CHILD}`));
  check(ev.length === 1, `the completion event fired once (${JSON.stringify(ev)})`);
  log(`  toasts after reload: ${JSON.stringify(await toasts(page))}`);
  check((await completionToasts(page)).length === 1, `exactly one completion toast (${JSON.stringify(await completionToasts(page))})`);
  await shot(page, 'done');
}

// ---- test_collect_wait ----
const WAIT_TASK = 'collect_two';
const WAIT_LINE = 'Go and tell the locksmith.';
async function takeNote(page, id) {
  const before = invAnswers.length;
  const w = await page.evaluate((i) => window.__test.moveToNear(i).catch((e) => ({ err: String(e) })), id);
  log(`  moveToNear ${id}: ${JSON.stringify(w).slice(0, 90)}`);
  await page.evaluate((i) => window.__test.interact(i).catch((e) => ({ err: String(e) })), id);
  check(await until(async () => (await activeId(page)) !== null, 6000), `the reader opens for ${id}`);
  await until(async () => invAnswers.length > before, 6000);
  await sleep(400);
  await closeMinigame(page);
  await until(async () => (await activeId(page)) === null, 4000);
  await sleep(500);
}
async function enterRoom(page, room) {
  const r = await page.evaluate((x) => window.__test.enterRoom(x).catch((e) => ({ err: String(e) })), room);
  log(`  enterRoom ${room}: ${JSON.stringify(r).slice(0, 100)}`);
  await until(async () => (await page.evaluate(() => window.currentPlayerRoom)) === room, 8000);
  await sleep(600);
}
const trail = []; let lastId = '<unset>';
async function modeWait(page) {
  if (await taskStatus(page, WAIT_TASK) === null) { skipped = 'not a test_collect_wait game'; return; }
  const poller = setInterval(() => { void activeId(page).then((id) => { if (id !== lastId) { trail.push({ t: Date.now(), id }); lastId = id; } }).catch(() => {}); }, 60);
  try { await modeWaitBody(page); } finally { clearInterval(poller); }
}
const chatOpenings = () => trail.filter((x) => x.id === 'person-chat').length;
async function modeWaitBody(page) {
  await passTitle(page);
  const brief0 = await waitBrief(page, 6000);
  log(`  first load: brief shown=${brief0}`);
  if (brief0) await closeBrief(page);
  check(await page.evaluate(() => window.currentPlayerRoom) === 'wait_archive', 'the game starts in the archive');

  abortRule.method = 'POST'; abortRule.taskId = WAIT_TASK; abortRule.hits = 0;
  await takeNote(page, 'wait_note_archive');
  await enterRoom(page, 'wait_workshop');
  await takeNote(page, 'wait_note_workshop');
  await sleep(2500);
  check(await taskCount(page, WAIT_TASK) === 2, `both notes counted on the client (${await taskCount(page, WAIT_TASK)})`);
  check(abortRule.hits >= 1, `the completion POST was attempted and aborted (hits ${abortRule.hits})`);
  check(await taskStatus(page, WAIT_TASK) !== 'completed', 'the task is not completed: the locksmith has not heard');
  check(chatOpenings() === 0, 'no conversation opened while the POST was lost');
  check(invAnswers.filter((r) => r.ok).length >= 2, 'the server accepted both adds');
  await shot(page, 'lost');

  const reloadAt = await reload(page);
  const here = await page.evaluate(() => window.currentPlayerRoom);
  log(`  after reload the player is in ${here}`);
  check(here === 'wait_archive', 'after the reload the player is back in the archive, not the locksmith\'s room');
  const brief = await waitBrief(page);
  log(`  after reload: brief shown=${brief}`);
  check(brief, 'the brief shows after the reload');
  await sleep(2500);
  check(postsFor(WAIT_TASK, reloadAt).length === 0, `no completion POST while the brief is open (${postsFor(WAIT_TASK, reloadAt).length} sent)`);
  check(await taskStatus(page, WAIT_TASK) === 'active', `the task is open while the brief is open (${await taskStatus(page, WAIT_TASK)})`);
  await shot(page, 'brief-open');
  abortRule.method = null; // lift the abort; the wait is now only for the listener
  if (brief) await closeBrief(page);
  await sleep(4000);
  const row = await panelRow(page, WAIT_TASK);
  log(`  panel row while waiting: ${JSON.stringify(row)}`);
  check(postsFor(WAIT_TASK, reloadAt).length === 0, `after the brief closes nothing is posted while the locksmith is not here (${postsFor(WAIT_TASK, reloadAt).length} sent)`);
  check(await taskStatus(page, WAIT_TASK) === 'active', 'the task is still open in the archive');
  check(!!row && /task-waiting/.test(row.cls) && row.text.includes(WAIT_LINE), `the panel shows the task ticked-pending with the line "${WAIT_LINE}" (class "${row?.cls}")`);
  check(/2\/2/.test(row?.text || ''), `the panel reads 2 of 2 (${row?.text})`);
  check(chatOpenings() === 0, 'no conversation opened in the archive');
  await shot(page, 'waiting');

  await enterRoom(page, 'wait_workshop');
  check(await until(async () => (await taskStatus(page, WAIT_TASK)) === 'completed', 12000), `the task completes on walking into the workshop (${await taskStatus(page, WAIT_TASK)})`);
  await until(async () => (await activeId(page)) === 'person-chat', 12000);
  await sleep(1500);
  await shot(page, 'conversation');
  const sent = postsFor(WAIT_TASK, reloadAt);
  const got = answered(WAIT_TASK, 'POST').filter((r) => r.t >= reloadAt);
  check(sent.length === 1 && got.length === 1 && got[0].status === 200, `exactly one completion POST, answered 200 (sent ${sent.length}, ${JSON.stringify(got.map((g) => g.status))})`);
  const ev = (await events(page, /^objective_task_completed:/)).filter((e) => e.startsWith(`objective_task_completed:${WAIT_TASK}`));
  check(ev.length === 1, `the completion event fired once (${JSON.stringify(ev)})`);
  check((await activeId(page)) === 'person-chat' && chatOpenings() === 1, `the locksmith's conversation is open, opened once (${await activeId(page)}, openings ${chatOpenings()})`);
  log('  minigame trail: ' + trail.map((x) => `${new Date(x.t).toISOString().slice(11, 23)} ${x.id}`).join(' > '));
  log(`  toasts after reload: ${JSON.stringify(await toasts(page))}`);
  check((await completionToasts(page)).length === 1, `exactly one completion toast (${JSON.stringify(await completionToasts(page))})`);
  const rowDone = await panelRow(page, WAIT_TASK);
  check(!rowDone || !rowDone.text.includes(WAIT_LINE), `the waiting line is gone (${rowDone?.text})`);
  // Leave the chat, step out and back in: no second delivery.
  await closeMinigame(page);
  await until(async () => (await activeId(page)) === null, 5000);
  await enterRoom(page, 'wait_archive');
  await enterRoom(page, 'wait_workshop');
  await sleep(2500);
  check(postsFor(WAIT_TASK, reloadAt).length === 1, 'leaving and re-entering sends no second completion POST');
  check(chatOpenings() === 1 && (await activeId(page)) === null, `leaving and re-entering opens no second conversation (openings ${chatOpenings()})`);
}

const MODES = { 'reload-debounce': modeReloadDebounce, 'lost-post': modeLostPost, wait: modeWait };
if (!MODES[mode] || !Number.isFinite(port) || !Number.isFinite(game)) {
  console.error(`usage: node tools/playtest/collect-wait-proof.mjs --port <port> --game <id> --mode ${Object.keys(MODES).join('|')} [--out file] [--shots dir]`);
  process.exit(2);
}
const exe = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM;
const browser = await chromium.launch({ headless: true, executablePath: exe || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(INIT);
  await installRoutes(page);
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consoleErrs.push(`${ts()} ${m.type()} ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => consoleErrs.push(`${ts()} pageerror ${String(e).slice(0, 200)}`));
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${game}`, { waitUntil: 'domcontentloaded' });
  await ready(page);
  log(`mode ${mode} game ${game} port ${port}`);
  await MODES[mode](page);
} catch (e) {
  check(false, `script error: ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`);
} finally {
  log('CONSOLE errors/warnings:'); consoleErrs.slice(0, 40).forEach((c) => log('  ' + c));
  log(failed > 0 ? `RESULT ${mode}: ${failed} check(s) FAILED`
    : skipped ? `RESULT ${mode}: SKIPPED (${skipped}); the checks of this mode did not run`
    : `RESULT ${mode}: all checks passed`);
  if (out) writeFileSync(out, lines.join('\n') + '\n');
  await browser.close();
}
if (failed) process.exitCode = 1;
else if (skipped) process.exitCode = 3;
