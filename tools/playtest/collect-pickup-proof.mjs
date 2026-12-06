// Live proof of the note pickup order fix (branch fix/collect-pickup-order): a note's pickup sound and
// item_picked_up:<type> come only after the server accepted POST /inventory, once per note.
//   node tools/playtest/collect-pickup-proof.mjs --port <port> --game <id> --mode <mode> [--out <file>] [--shots <dir>]
// Modes (each needs its own FRESH game from tools/playtest/new-game.sh, with BE_SPRITE and PLAYTEST_PORT set):
//   collect-add-fails        m01 (--start-room derek_office): the FIRST POST /inventory is aborted; three cabinet notes
//   collect-add-fails-both   as above but the first TWO POSTs are aborted (the add and the retry on close): the note stays takeable
//   collect-race             m01 (--start-room derek_office): nothing injected; the three notes taken quickly
//   container-setvariable    m01 (--start-room derek_office): a cabinet note with onPickup.setVariable announces once
//   note-opens-conversation  test_npc_walk_in_out (--start-room walk_ward): the notice maps item_picked_up:notes to the inspector
// Headless, one browser. Failures are injected only on the exact pathname and method of POST .../inventory, once,
// by Playwright's route (never a glob). No globals are set, no manager methods are called: state is only read.
// The sound and event logs come from an init script that wraps window.playUISound and the event dispatcher's emit.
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

// ---- init script: sound and event logs (installed before any page script runs) ----
const INIT = () => {
  window.__soundLog = [];
  window.__eventLog = [];
  const wrapSound = (fn) => {
    if (typeof fn !== 'function' || fn.__wrapped) return fn;
    const w = function (type, ...rest) { window.__soundLog.push({ t: Date.now(), type }); return fn.call(this, type, ...rest); };
    w.__wrapped = true; return w;
  };
  let sound;
  Object.defineProperty(window, 'playUISound', { configurable: true, get: () => sound, set: (v) => { sound = wrapSound(v); } });
  const wrapDispatcher = (d) => {
    if (!d || typeof d.emit !== 'function' || d.emit.__wrapped) return d;
    const orig = d.emit;
    const w = function (name, data, ...rest) {
      if (/^(item_picked_up|conversation_)/.test(String(name))) window.__eventLog.push({ t: Date.now(), name: String(name), item: data?.itemName || data?.npcId || null });
      return orig.call(this, name, data, ...rest);
    };
    w.__wrapped = true; d.emit = w; return d;
  };
  let disp;
  Object.defineProperty(window, 'eventDispatcher', { configurable: true, get: () => disp, set: (v) => { disp = wrapDispatcher(v); } });
};

// ---- request log: POST /inventory, and the complete-task POSTs ----
const invPath = `/break_escape/games/${game}/inventory`;
const taskPathRe = new RegExp(`^/break_escape/games/${game}/objectives/tasks/([^/]+)$`);
const invLog = []; // { t, status|'FAILED', ok, keys }
const taskLog = []; // { t, taskId, status }
const inject = { abortLeft: 0, aborted: 0 };
async function installRoutes(page) {
  // Exact pathname and method only; every other request (tts-manager.js included) passes straight through.
  await page.route((url) => url.pathname === invPath, async (route) => {
    if (route.request().method() === 'POST' && inject.abortLeft > 0) {
      inject.abortLeft--; inject.aborted++;
      log(`  ${ts()} ABORT POST /inventory (injected #${inject.aborted})`);
      return route.abort();
    }
    return route.continue();
  });
  page.on('response', async (r) => {
    const req = r.request(); const p = new URL(r.url()).pathname;
    if (req.method() === 'POST' && p === invPath) {
      let ok = null; let keys = null;
      try { const j = await r.json(); ok = j.success === true; keys = Object.keys(j).join(','); } catch { /* no JSON */ }
      invLog.push({ t: Date.now(), status: r.status(), ok, keys });
      log(`  REQ ${ts()} POST /inventory -> ${r.status()} success=${ok} keys=[${keys}]`);
    }
    const m = req.method() === 'POST' && taskPathRe.exec(p);
    if (m) { taskLog.push({ t: Date.now(), taskId: m[1], status: r.status() }); log(`  REQ ${ts()} POST task ${m[1]} -> ${r.status()}`); }
  });
  page.on('requestfailed', (req) => {
    if (req.method() === 'POST' && new URL(req.url()).pathname === invPath) {
      invLog.push({ t: Date.now(), status: 'FAILED', ok: false, keys: null });
      log(`  REQ ${ts()} POST /inventory -> FAILED ${req.failure()?.errorText}`);
    }
  });
}

// ---- page helpers ----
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
const shot = async (page, name) => { if (shotDir) await page.screenshot({ path: `${shotDir}/${mode}-${name}.png` }).catch(() => {}); };
const activeId = (page) => page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
const taskStatus = (page, id) => page.evaluate((i) => window.objectivesManager?.taskIndex?.[i]?.status ?? null, id);
const taskCount = (page, id) => page.evaluate((i) => window.objectivesManager?.taskIndex?.[i]?.currentCount ?? null, id);
const panelText = (page, id) => page.evaluate((i) => document.querySelector(`#objectives-panel .objective-task[data-task-id="${CSS.escape(i)}"]`)?.innerText?.replace(/\s+/g, ' ').trim() ?? null, id);
const sounds = (page, type = 'item') => page.evaluate((t) => window.__soundLog.filter((s) => s.type === t).length, type);
const events = (page, re) => page.evaluate((src) => window.__eventLog.filter((e) => new RegExp(src).test(e.name)).map((e) => `${e.name}:${e.item}`), re.source);
const toastText = (page) => page.evaluate(() => [...document.querySelectorAll('#notification-container .notification')].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' | '));
const seenToasts = new Set();
function startToastSampler(page) {
  return setInterval(() => { void toastText(page).then((t) => { if (t) t.split(' | ').forEach((x) => seenToasts.add(x)); }).catch(() => {}); }, 150);
}
const toastSeen = (re) => [...seenToasts].some((t) => re.test(t));

async function pressPin(page, digits) {
  for (const d of digits) await page.locator('.pin-minigame-key', { hasText: new RegExp(`^${d}$`) }).first().click();
  await page.locator('.pin-minigame-enter').first().click();
}
// Open the cabinet with real clicks on its keypad (the code is read from the scenario's own notes by the tester, never printed).
async function openCabinet(page, pin) {
  const w = await page.evaluate(() => window.__test.moveToNear('derek_cabinet').catch((e) => ({ err: String(e) })));
  log('  moveToNear derek_cabinet', JSON.stringify(w).slice(0, 100));
  await page.evaluate(() => window.__test.interact('derek_cabinet').catch((e) => ({ err: String(e) })));
  await page.evaluate(() => window.__test.waitForMinigame(undefined, { timeoutMs: 8000 }).catch(() => null));
  await pressPin(page, pin);
  await until(async () => (await activeId(page)) === 'container', 8000);
  await sleep(500);
}
const itemLoc = (page, name) => page.locator(`.container-content-item[alt="${name}"]`);
const listed = async (page, name) => (await activeId(page)) === 'container' && (await itemLoc(page, name).count()) > 0;
async function waitContainer(page, ms = 6000) { return until(async () => (await activeId(page)) === 'container' && (await page.locator('.container-content-item').count()) > 0, ms); }
async function closeReader(page) { await page.locator('#minigame-close').first().click(); }

const TARGETS = ['Operation Shatter Casualty Projections', 'Social Fabric Manifesto', 'Campaign Materials'];
const PIN = '0419';

// m01 derek_office check shared by the three m01 modes: a game of another scenario skips.
async function m01Ready(page) {
  if (await taskStatus(page, 'open_derek_cabinet') === null) { skipped = 'not an m01_first_contact game'; return false; }
  const here = await page.evaluate(() => window.currentPlayerRoom || null);
  if (here !== 'derek_office') { skipped = `not in derek_office (in ${here}); create the game with --start-room derek_office`; return false; }
  return true;
}

// ---- mode 1: the first add fails ----
async function modeAddFails(page, aborts = 1) {
  if (!await m01Ready(page)) return;
  const child = 'collect_operational_evidence';
  const sampler = startToastSampler(page);
  try {
    await openCabinet(page, PIN);
    check(await taskStatus(page, child) === 'active', `${child} is active after the cabinet opens (${await taskStatus(page, child)})`);
    const targetsShown = [];
    for (const n of TARGETS) targetsShown.push(await itemLoc(page, n).count());
    check(targetsShown.every((c) => c === 1), `the three target notes are listed in the cabinet (${targetsShown})`);
    await shot(page, 'cabinet');

    const first = 'Social Fabric Manifesto';
    const base = invLog.length; // earlier POSTs (notepad, phone) are not part of this proof
    const notesEv = () => events(page, /^item_picked_up:notes/);
    inject.abortLeft = aborts;
    await itemLoc(page, first).click();
    check(await until(async () => (await activeId(page)) !== 'container' && (await activeId(page)) !== null, 5000), `the reader opens at once for "${first}" (active=${await activeId(page)})`);
    const tOpen = Date.now();
    await sleep(1500);
    await shot(page, 'reader-while-failed');
    check(inject.aborted === 1, `the first POST /inventory of the take was aborted (aborted=${inject.aborted})`);
    check(await taskCount(page, child) === 0, `panel count has not moved while the reader is open (${await taskCount(page, child)}; "${await panelText(page, child)}")`);
    check(await sounds(page) === 0, `no pickup sound while the add is failed (item sounds=${await sounds(page)})`);
    check((await notesEv()).length === 0, `no item_picked_up:notes4 event while the add is failed (${JSON.stringify(await notesEv())})`);
    log(`  reader was open for ${((Date.now() - tOpen) / 1000).toFixed(1)}s so far; error toast seen so far: ${toastSeen(/Network error/i)}`);

    await closeReader(page);
    check(await waitContainer(page), `the cabinet reopens after the reader closes (active=${await activeId(page)})`);
    await sleep(1500);
    check(toastSeen(/Network error/i), `the error toast ("Network error - please try again") was shown by the time the reader closed (seen: ${JSON.stringify([...seenToasts])})`);
    await shot(page, 'after-close');
    // The return on close makes its own add. Two honest outcomes, both checked for consistency.
    const stillListed = await listed(page, first);
    const c1 = await taskCount(page, child);
    const s1 = await sounds(page);
    const ev1 = await notesEv();
    log(`  after close: "${first}" listed=${stillListed} count=${c1} item sounds=${s1} events=${JSON.stringify(ev1)} POST /inventory so far=${invLog.length}`);
    if (aborts >= 2) {
      check(inject.aborted === 2 && stillListed && c1 === 0 && s1 === 0 && ev1.length === 0, `both adds refused: the note is still takeable in the cabinet, count 0, no sound, no event (aborted=${inject.aborted} listed=${stillListed} count=${c1} sounds=${s1} events=${ev1.length})`);
      check(toastSeen(/Network error/i), 'the error toast was shown');
    } else if (stillListed) {
      check(c1 === 0 && s1 === 0 && ev1.length === 0, 'outcome A: the note is still takeable in the cabinet, and nothing was counted or played');
    } else {
      check(c1 === 1 && s1 === 1 && ev1.length === 1 && invLog.slice(base).filter((r) => r.ok).length === 1,
        `outcome B: the return on close retried the add and it succeeded: count 1, one sound, one event (${c1}, ${s1}, ${ev1.length}) and the retry's POST answered success`);
      log('  NOTE outcome B: the failed first add is retried by the return on close, so the note is taken at close; the brief expected it to stay in the cabinet');
    }

    // Take the rest (the failed one again if it is still listed).
    for (const n of TARGETS.filter((t) => t !== first || stillListed)) {
      if (!(await listed(page, n))) { log(`  ${n} not listed, skipping`); continue; }
      await itemLoc(page, n).click();
      check(await until(async () => (await activeId(page)) !== 'container' && (await activeId(page)) !== null, 5000), `reader opens for "${n}"`);
      await sleep(600);
      await closeReader(page);
      await until(async () => (await activeId(page)) === null || (await activeId(page)) === 'container', 6000);
      await sleep(900);
      if ((await activeId(page)) === 'container') await waitContainer(page, 3000);
    }
    check(await until(async () => (await taskCount(page, child)) === 3, 8000), `panel count reaches 3 (${await taskCount(page, child)}; "${await panelText(page, child)}")`);
    check(await until(async () => (await taskStatus(page, child)) === 'completed', 8000), `${child} completed (${await taskStatus(page, child)})`);
    const post = taskLog.filter((r) => r.taskId === child);
    check(post.length === 1 && post[0].status === 200, `the completion POST for ${child} answered 200, once (${JSON.stringify(post.map((p) => p.status))})`);
    const sFinal = await sounds(page); const evFinal = await notesEv();
    check(sFinal === 3, `exactly three pickup sounds in all (${sFinal})`);
    check(evFinal.length === 3 && new Set(evFinal).size === 3, `exactly three item_picked_up events, one per note (${JSON.stringify(evFinal)})`);
    const mine = invLog.slice(base);
    check(mine.filter((r) => r.ok && !/already/.test(r.keys || '')).length === 3 && mine.filter((r) => !r.ok).length === aborts, `three first-time adds accepted and ${aborts} refused (${JSON.stringify(mine.map((r) => `${r.status}${r.ok ? '' : '!'}${/already/.test(r.keys || '') ? 'a' : ''}`))}; "a" = already held, answered success)`);
    await shot(page, 'done');
  } finally { clearInterval(sampler); }
}

// ---- mode 2: quick takes, nothing injected ----
async function modeRace(page) {
  if (!await m01Ready(page)) return;
  const child = 'collect_operational_evidence';
  await openCabinet(page, PIN);
  for (const n of TARGETS) {
    if (!(await listed(page, n))) { await waitContainer(page, 4000); }
    await itemLoc(page, n).click();
    await until(async () => { const id = await activeId(page); return id !== 'container' && id !== null; }, 4000, 40);
    await sleep(120);
    await closeReader(page);
    await until(async () => { const id = await activeId(page); return id === null || id === 'container'; }, 4000, 40);
    await sleep(60);
  }
  check(await until(async () => (await taskStatus(page, child)) === 'completed', 10000), `${child} completed (${await taskStatus(page, child)}, count ${await taskCount(page, child)})`);
  await sleep(1500);
  log('REQUEST LOG POST /inventory:');
  invLog.forEach((r, i) => log(`  #${i + 1} ${new Date(r.t).toISOString()} status=${r.status} success=${r.ok}`));
  log('REQUEST LOG task POSTs:');
  taskLog.forEach((r) => log(`  ${new Date(r.t).toISOString()} ${r.taskId} ${r.status}`));
  check(invLog.length > 0 && invLog.every((r) => r.status === 200 && r.ok === true), `every POST /inventory answered success (${invLog.length} request(s))`);
  const post = taskLog.filter((r) => r.taskId === child);
  check(post.length === 1 && post[0].status === 200, `the task completed once, completion POST 200 (${JSON.stringify(post.map((p) => p.status))})`);
  const ev = await events(page, /^item_picked_up:notes/);
  check(ev.length === 3 && new Set(ev).size === 3, `three item_picked_up events, one per note (${JSON.stringify(ev)})`);
  check(await sounds(page) === 3, `three pickup sounds (${await sounds(page)})`);
}

// ---- mode 3: container note with onPickup.setVariable ----
async function modeSetVariable(page) {
  if (!await m01Ready(page)) return;
  const name = TARGETS[0]; // notes4 with onPickup.setVariable found_casualty_projections (scenarios/m01_first_contact, derek_cabinet contents)
  await openCabinet(page, PIN);
  const before = await page.evaluate(() => window.gameState?.globalVariables?.found_casualty_projections ?? null);
  await itemLoc(page, name).click();
  check(await until(async () => (await activeId(page)) !== 'container' && (await activeId(page)) !== null, 5000), 'the reader opens at once');
  await sleep(1200);
  await closeReader(page);
  await waitContainer(page, 5000);
  await sleep(2000);
  const ev = await events(page, /^item_picked_up:notes/);
  log(`  setVariable found_casualty_projections: before=${before} after=${await page.evaluate(() => window.gameState?.globalVariables?.found_casualty_projections ?? null)}`);
  check(ev.filter((e) => e.endsWith(`:${name}`)).length === 1, `exactly one item_picked_up event for "${name}" (${JSON.stringify(ev)})`);
  check(await sounds(page) === 1, `one pickup sound (${await sounds(page)})`);
  check(await page.evaluate(() => window.gameState?.globalVariables?.found_casualty_projections) === true, 'the onPickup setVariable was applied');
  check(invLog.length >= 1 && invLog.every((r) => r.ok), `the add was accepted (${JSON.stringify(invLog.map((r) => r.status))})`);
}

// ---- mode 4: a note pickup that opens an NPC conversation ----
async function modeConversation(page) {
  if (await page.evaluate(() => !!window.currentPlayerRoom) === false) { skipped = 'no current room'; return; }
  const here = await page.evaluate(() => window.currentPlayerRoom);
  if (here !== 'walk_ward') { skipped = `not a test_npc_walk_in_out game started in walk_ward (in ${here})`; return; }
  const trail = []; let lastId = '<unset>';
  const poller = setInterval(() => { void activeId(page).then((id) => { if (id !== lastId) { trail.push({ t: Date.now(), id }); lastId = id; } }).catch(() => {}); }, 60);
  try {
    const w = await page.evaluate(() => window.__test.moveToNear('walk_notice').catch((e) => ({ err: String(e) })));
    log('  moveToNear walk_notice', JSON.stringify(w).slice(0, 100));
    await page.evaluate(() => window.__test.interact('walk_notice').catch((e) => ({ err: String(e) })));
    check(await until(async () => (await activeId(page)) !== null, 5000), `the reader opens at once (active=${await activeId(page)})`);
    await shot(page, 'reader');
    check(await until(async () => (await page.evaluate(() => window.__eventLog.some((e) => /^conversation_/.test(e.name)))) || trail.some((x) => x.id === 'person-chat'), 25000, 200), 'the inspector conversation started (conversation event or person-chat minigame seen)');
    await sleep(2500);
    await shot(page, 'conversation');
    const t = (x) => new Date(x).toISOString().slice(11, 23);
    log('  minigame trail: ' + trail.map((x) => `${t(x.t)} ${x.id}`).join(' > '));
    log('  events: ' + JSON.stringify(await page.evaluate(() => window.__eventLog.map((e) => `${new Date(e.t).toISOString().slice(11, 23)} ${e.name}:${e.item}`))));
    const pick = await page.evaluate(() => window.__eventLog.filter((e) => e.name === 'item_picked_up:notes'));
    check(pick.length === 1, `exactly one item_picked_up:notes event (${pick.length})`);
    check(invLog.length >= 1 && invLog.every((r) => r.ok), `the add answered success (${JSON.stringify(invLog.map((r) => r.status))})`);
    const convStarts = trail.filter((x) => x.id === 'person-chat').length;
    check(convStarts === 1, `the conversation opened once (person-chat openings: ${convStarts})`);
    const firstConv = trail.find((x) => x.id === 'person-chat');
    const addT = invLog.length ? invLog[invLog.length - 1].t : null; // the note's add is the last POST /inventory (earlier ones are the notepad and phone)
    const pickT = pick[0]?.t;
    log(`  note add answered ${addT && new Date(addT).toISOString().slice(11, 23)}, item_picked_up ${pickT && new Date(pickT).toISOString().slice(11, 23)}, conversation ${firstConv && new Date(firstConv.t).toISOString().slice(11, 23)}`);
    // The node-side response event can arrive a few ms after the page used the answer: 150 ms of slack.
    check(!!pickT && !!addT && pickT >= addT - 150, `item_picked_up came after the add answered (${pickT && addT ? pickT - addT : 'n/a'} ms after)`);
    check(!!firstConv && !!pickT && firstConv.t >= pickT, `the conversation started after item_picked_up (${firstConv && pickT ? firstConv.t - pickT : 'n/a'} ms after)`);
  } finally { clearInterval(poller); }
}

const MODES = {
  'collect-add-fails': (p) => modeAddFails(p, 1),
  'collect-add-fails-both': (p) => modeAddFails(p, 2),
  'collect-race': modeRace,
  'container-setvariable': modeSetVariable,
  'note-opens-conversation': modeConversation,
};

if (!MODES[mode] || !Number.isFinite(port) || !Number.isFinite(game)) {
  console.error(`usage: node tools/playtest/collect-pickup-proof.mjs --port <port> --game <id> --mode ${Object.keys(MODES).join('|')} [--out file] [--shots dir]`);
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
