// Live proof for the phone state delta sync (PHONE_STATE_DELTA_SYNC_PLAN, slice 3).
//   node tools/playtest/phone-delta-proof.mjs --mode <mode> [--port 3776] [--pre-port 3777] [--out <dir>]
// The script makes its own fresh game for each mode with tools/playtest/new-game.sh (BE_SPRITE is set for it), so no --game is needed.
// Pass --game <id> to use an existing fresh game of the mode's mission instead (the script says which mission).
//
// Servers (house rules: never 3000, 3001, 3085, 3086, 3098):
//   :3776  keyless server from the branch worktree (both halves of the delta sync)
//   :3777  keyless server from a worktree at the pre-change commit (69bd024b84), for rollback, old save and the baseline run
//   tools/playtest/start-keyless-server.sh <port>   (run it from each worktree). Both share the dev database: this script
//   runs no database task, edits no game row, and never calls stateSync.writeGlobal or setGlobal.
//
// Modes (each prints PASS / FAIL lines and a RESULT line; a mode that cannot run prints RESULT <mode>: SKIPPED and exits 3):
//   reload-first-put   first PUT after a reload carries no phoneState; the next text is a delta under the overhead mark (test_phone_calls)
//   two-tabs           the same game in two pages: one phoneResync, no interleaved rows, then the equal-cursor refusal
//   clear              a history-only thread cleared: the marker is sent, the stored entry goes
//   clear-held         the same, with the clear made while a whole-form PUT is held (review m1)
//   resync-forced      a made-up { success: true, phoneResync: [id] } answer: the whole form within about a second, then a delta again
//   no-phoneseq        a { success: true } answer with no phoneSeq: whole forms, and they stay whole
//   abort              an aborted delta PUT: the next PUT carries the lost rows, no duplicate stored
//   lost-answer        a PUT that reaches the server whose answer is replaced by a network error: no duplicate stored
//   not-saved          an answer that lists phoneState in notSaved: the delta is resent, not flagged
//   rollback           two deltas (storyState, pendingCall: null) re-pointed at the pre-change server: thread wiped, then restored
//   hidden-pagehide    hidden flush with its answer held, then pagehide: one PUT only
//   old-save           a game played on the pre-change server loaded on the branch server, then back on the pre-change one
//   undated-row        a stored row with no timestamp (an old save): the next delta is accepted
//   calls              reload while a call rings and while a voicemail is held; a call-slot change goes as a pendingCall field delta
//   sizes              m02 measurement: bytes per PUT, storyState bytes over an ink reply, total phone bytes (run on both ports, compare)
// Failures are injected only by exact pathname and method (PUT .../sync_state), never a glob, so tts-manager.js is never blocked.
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const mode = arg('--mode');
const port = Number(arg('--port', 3776));
const prePort = Number(arg('--pre-port', 3777));
const outDir = arg('--out', null);
const givenGame = arg('--game', null);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPRITE = 'female_office_worker_v2';
const OVERHEAD_MAX = 120; // bytes of phoneState beyond the new row itself (plan, slice 3)
const FORBIDDEN = new Set([3000, 3001, 3085, 3086, 3098]);
for (const p of [port, prePort]) if (FORBIDDEN.has(p)) { console.log(`FAIL port ${p} is not allowed`); process.exit(2); }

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
const bytes = (v) => Buffer.byteLength(typeof v === 'string' ? v : JSON.stringify(v ?? null), 'utf8');

// ---- games ----
function newGame(mission, extra = [], srvPort = port) {
  if (givenGame && !newGame.used) { newGame.used = true; return { id: Number(givenGame), port: srvPort }; }
  const out = execFileSync('tools/playtest/new-game.sh', [mission, ...extra], {
    cwd: ROOT, env: { ...process.env, BE_SPRITE: SPRITE, PLAYTEST_PORT: String(srvPort) }, encoding: 'utf8', timeout: 240000
  });
  const m = /GAME_ID=(\d+)/.exec(out);
  if (!m) throw new Error(`new-game.sh gave no GAME_ID: ${out.slice(-300)}`);
  log(`  GAME ${mission} id ${m[1]} (port ${srvPort})`);
  return { id: Number(m[1]), port: srvPort };
}

// ---- one browser; each Session has its own context (its own cookies would be a different player, so
// two-tabs shares one context, see Session.openIn) ----
let browser = null;
async function launch() { browser = await chromium.launch({ headless: true }); }

// ---- a session of its own on the other server (cookies and CSRF tokens differ between the two servers) ----
const preAuthCache = new Map();
async function preAuthFor(gameId, p) {
  const key = `${gameId}:${p}`;
  if (preAuthCache.has(key)) return preAuthCache.get(key);
  const r = await fetch(`http://127.0.0.1:${p}/break_escape/games/${gameId}`, { redirect: 'follow' });
  const html = await r.text();
  const csrf = /name="csrf-token"\s+content="([^"]+)"/.exec(html)?.[1] || /content="([^"]+)"\s+name="csrf-token"/.exec(html)?.[1] || '';
  const cookie = (r.headers.getSetCookie ? r.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ');
  log(`  session on :${p}: status ${r.status}, csrf ${csrf ? 'found' : 'MISSING'}, cookie ${cookie ? 'set' : 'none'}`);
  const v = { csrf, cookie };
  preAuthCache.set(key, v);
  return v;
}
// ---- the request log and the route that can force an answer ----
// A Session wraps one page. `rules` is a list of one-shot rules matched against each PUT /sync_state in order.
// rule: { name, when(put) -> bool, act: 'abort' | 'lost-answer' | 'fulfil' | 'repoint' | 'hold' | 'hold-before' | 'pass',
//         json?, hold?: Promise, port?, mutate?(body) -> body }
class Session {
  constructor(tag, gameId, srvPort) {
    this.tag = tag; this.gameId = gameId; this.port = srvPort;
    this.puts = []; // every PUT seen: { n, t, body, bytes, phoneBytes, phone, answer, status, action }
    this.rules = [];
    this.page = null; this.ctx = null; this.seen = 0; this.ownCtx = true;
    this.pathname = `/break_escape/games/${gameId}/sync_state`;
    this.errors = [];
  }
  get url() { return `http://127.0.0.1:${this.port}/break_escape/games/${this.gameId}`; }
  async open(ctx = null) {
    if (ctx) { this.ctx = ctx; this.ownCtx = false; } else {
      this.ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      await this.ctx.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) { /* none */ } });
    }
    this.page = await this.ctx.newPage();
    this.page.on('pageerror', (e) => { this.errors.push(String(e).slice(0, 200)); });
    // Exact pathname and method only. Everything else is continued untouched.
    await this.page.route((u) => u.pathname === this.pathname, (route) => this._handle(route));
    await this.page.goto(this.url);
    await this._ready();
    return this;
  }
  // Reload on the same page object, so route and log survive.
  async reload() { await this.page.reload(); await this._ready(); }
  // Load the game from another server (old save proof): same page, new origin.
  async goto(srvPort) { this.port = srvPort; await this.page.goto(this.url); await this._ready(); }
  async close() { try { if (this.ownCtx) await this.ctx?.close(); else await this.page?.close(); } catch (e) { /* closed */ } this.page = null; }
  async _ready() {
    const page = this.page;
    await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
    await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
    await page.evaluate(() => window.__test.throttleFps?.(20));
    await this.settle();
  }
  async settle() {
    const page = this.page;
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
  addRule(rule) { const r = { used: false, ...rule }; this.rules.push(r); return r; }
  async _handle(route) {
    const req = route.request();
    if (req.method() !== 'PUT') return route.continue();
    let body = null; const raw = req.postData() || '';
    try { body = JSON.parse(raw); } catch (e) { /* not json */ }
    const phone = body?.phoneState && typeof body.phoneState === 'object' ? body.phoneState : null;
    const put = { n: ++this.seen, tag: this.tag, t: Date.now(), body, bytes: bytes(raw), phone,
      phoneBytes: phone ? bytes(phone) : 0, storyBytes: 0, status: null, answer: null, action: 'pass' };
    if (phone) for (const e of Object.values(phone)) if (e && typeof e.storyState === 'string') put.storyBytes += bytes(JSON.stringify(e.storyState)); // as it sits in the body: quoted and escaped
    const rule = this.rules.find((r) => !r.used && r.when(put));
    if (rule) { rule.used = true; put.action = rule.act; put.rule = rule.name; }
    this.puts.push(put);
    const sum = () => `${this.tag} PUT#${put.n} ${put.action}${put.rule ? '(' + put.rule + ')' : ''} phone=${put.phone ? Object.entries(put.phone).map(([k, v]) => `${k}:${kindOf(v)}`).join(',') : '-'} phoneBytes=${put.phoneBytes} total=${put.bytes}`;
    try {
      if (rule?.mutate) { const nb = rule.mutate(JSON.parse(raw)); const mraw = JSON.stringify(nb); put.mutated = true; put.body = nb; put.phone = nb.phoneState || null; put.bytes = bytes(mraw); return await this._forward(route, put, sum, { postData: mraw }); }
      if (!rule || rule.act === 'pass') return await this._forward(route, put, sum, {});
      if (rule.act === 'abort') { log(`  ${sum()} -> ABORTED`); return await route.abort('failed'); }
      if (rule.act === 'fulfil') { put.answer = rule.json; put.status = 200; put.tDone = Date.now(); log(`  ${sum()} -> FAKE ${JSON.stringify(rule.json)}`); return await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rule.json) }); }
      if (rule.act === 'lost-answer') {
        const r = await route.fetch();
        const txt = await r.text();
        put.answer = safeJson(txt); put.status = r.status(); put.forwarded = true;
        log(`  ${sum()} -> reached the server (${r.status()} ${txt.slice(0, 160)}), answer replaced by a network error`);
        return await route.abort('failed');
      }
      if (rule.act === 'repoint') {
        const u = new URL(req.url()); u.port = String(rule.port);
        // The two servers have their own session secrets, so the page's cookie and CSRF token mean nothing to the other one: the
        // request takes a session of the target's own (the body, method and path are untouched).
        const auth = await preAuthFor(this.gameId, rule.port);
        const savedCookies = await this.ctx.cookies(); // route.fetch stores the other server's Set-Cookie in the browser's jar: put the page's own back
        const r = await route.fetch({ url: u.toString(), headers: { ...req.headers(), cookie: auth.cookie, 'x-csrf-token': auth.csrf, origin: `http://127.0.0.1:${rule.port}`, referer: `http://127.0.0.1:${rule.port}/break_escape/games/${this.gameId}` } }); // Rails also checks Origin against its own host
        const txt = await r.text();
        put.answer = safeJson(txt); put.status = r.status(); put.repointed = rule.port;
        log(`  ${sum()} -> re-pointed to :${rule.port} (${r.status()} ${txt.slice(0, 160)})`);
        await this.ctx.clearCookies(); await this.ctx.addCookies(savedCookies);
        const hdrs = { ...r.headers() }; delete hdrs['set-cookie']; // the other server's cookie must not replace the page's own
        return await route.fulfill({ status: r.status(), headers: hdrs, body: txt });
      }
      if (rule.act === 'hold') { // the request goes to the server now; the answer waits for rule.hold
        const r = await route.fetch();
        const txt = await r.text();
        put.answer = safeJson(txt); put.status = r.status(); put.held = true;
        log(`  ${sum()} -> reached the server, answer HELD`);
        await rule.hold;
        log(`  ${this.tag} PUT#${put.n} answer released`);
        return await route.fulfill({ response: r, body: txt });
      }
      if (rule.act === 'hold-before') { // the request waits (the server has not seen it) until rule.hold resolves
        log(`  ${sum()} -> HELD before the server`);
        await rule.hold;
        log(`  ${this.tag} PUT#${put.n} released to the server`);
        return await this._forward(route, put, sum, {});
      }
    } catch (e) {
      log(`  ${this.tag} PUT#${put.n} route error ${String(e).slice(0, 160)}`);
      try { await route.abort('failed'); } catch (e2) { /* gone */ }
    }
  }
  async _forward(route, put, sum, opts) {
    if (this.crossAuth) { // the browser's cookie came from the other server (own secret): use a session of this server's own
      const auth = await preAuthFor(this.gameId, this.port);
      opts = { ...opts, headers: { ...route.request().headers(), cookie: auth.cookie, 'x-csrf-token': auth.csrf } };
    }
    const r = await route.fetch(opts);
    let txt = await r.text();
    put.answer = safeJson(txt); put.status = r.status();
    if (this.strip && put.answer && typeof put.answer === 'object') { // what a server without this change answers
      delete put.answer.phoneSeq; delete put.answer.phoneResync; txt = JSON.stringify(put.answer); put.stripped = true;
    }
    log(`  ${sum()} -> ${r.status()} ${answerLine(put.answer)}${put.stripped ? ' (phoneSeq stripped)' : ''}`);
    return route.fulfill({ response: r, body: txt });
  }
  phonePuts() { return this.puts.filter((p) => p.phone && Object.keys(p.phone).length); }
  mark() { return this.puts.length; }
  since(m) { return this.puts.slice(m); }
}
const safeJson = (t) => { try { return JSON.parse(t); } catch (e) { return String(t).slice(0, 120); } };
const isWhole = (v) => !!v && typeof v === 'object' && 'history' in v;
const isDelta = (v) => !!v && typeof v === 'object' && !('history' in v) && Number.isInteger(v.seq);
const kindOf = (v) => (isWhole(v) ? (Array.isArray(v.history) && v.history.length === 0 && v.pendingCall === null ? 'marker' : `whole(${(v.history || []).length})`)
  : isDelta(v) ? `delta(seq=${v.seq},add=${v.add?.length || 0},read=${v.read?.length || 0}${Object.keys(v).filter((k) => !['seq', 'after', 'add', 'read'].includes(k)).map((k) => ',' + k).join('')})` : '?');
const answerLine = (j) => (j && typeof j === 'object' ? JSON.stringify({ success: j.success, stale: j.stale, phoneSeq: j.phoneSeq, phoneResync: j.phoneResync, notSaved: j.notSaved }) : String(j));
const kindsFor = (puts, id) => puts.filter((p) => p.phone && id in p.phone).map((p) => kindOf(p.phone[id]));

// ---- reading the page and the stored state ----
const readPhone = (s) => s.page.evaluate(() => {
  const nm = window.npcManager;
  const out = {};
  for (const npc of nm.npcs.values()) {
    if (npc.npcType !== 'phone') continue;
    const h = nm.getConversationHistory(npc.id) || [];
    out[npc.id] = { rows: h.length, unread: h.filter((r) => r.type === 'npc' && !r.read).length, texts: h.map((r) => `${r.type}|${r.text}`),
      currentKnot: npc.currentKnot || null, pendingCall: npc.pendingCall ? JSON.stringify(npc.pendingCall) : null, hasStory: !!npc.storyState };
  }
  return out;
});
// The stored phone state, read through the scenario endpoint (the bootstrap).
const readStored = (s) => s.page.evaluate(async (gid) => {
  const r = await fetch(`/break_escape/games/${gid}/scenario`, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
  const j = await r.json();
  return { state: j.savedPhoneState || {}, seq: j.savedPhoneSeq || null };
}, s.gameId);
const storedRows = (st, id) => (st.state?.[id]?.history || []);

// ---- driving the phone through the page ----
async function openPhone(s) {
  let last = null;
  for (let i = 0; i < 12; i++) {
    last = await s.page.evaluate(() => window.__test.openInventoryItem('phone'));
    if (await s.page.$('.phone-messages-container')) return true;
    await s.settle();
    await s.page.waitForTimeout(500);
  }
  throw new Error(`could not open the phone: ${JSON.stringify(last).slice(0, 300)}`);
}
async function closePhone(s) {
  await s.page.evaluate(() => window.__test.minigame.close().catch(() => {}));
  await s.page.waitForFunction(() => !document.querySelector('.phone-messages-container'), null, { timeout: 8000 }).catch(() => {});
}
async function openThread(s, id) {
  await s.page.evaluate((i) => { const row = Array.from(document.querySelectorAll('.contact-item')).find((r) => r.dataset.npcId === i); if (!row) throw new Error('no contact row ' + i); row.click(); }, id);
  await s.page.waitForSelector('#conversation-view', { state: 'visible', timeout: 8000 });
  await s.page.waitForTimeout(900);
}
async function backToList(s) { await s.page.click('#back-button'); await s.page.waitForSelector('#contact-list-view', { state: 'visible', timeout: 8000 }); }
// Click the first choice whose text contains `label` (a real click on the button).
async function choose(s, label) {
  const sel = await until(async () => s.page.evaluate((l) => Array.from(document.querySelectorAll('#choices-container .choice-button')).some((b) => b.textContent.includes(l)), label), 10000);
  if (!sel) throw new Error(`no choice "${label}"`);
  await s.page.waitForTimeout(300);   // a click within 250 ms of the replies appearing is taken as a stray tap
  await s.page.locator('#choices-container .choice-button', { hasText: label }).first().click();
  await s.page.waitForTimeout(700);
}
async function lever(s, id) {
  for (let i = 0; i < 6; i++) {
    const r = await s.page.evaluate((x) => window.__test.interact(x), id);
    if (r?.ok !== false) return r;
    await s.settle();
  }
  throw new Error(`lever ${id} would not fire`);
}
// What a player does by waiting: the page's own sync runs. sync() is the same call the timer makes.
const syncNow = (s) => s.page.evaluate(() => window.stateSync.sync()).catch(() => false);
async function waitPut(s, m, pred, ms = 8000) { await until(() => s.since(m).some(pred), ms); return s.since(m).filter(pred); }
async function growThread(s, id, n) {
  await openPhone(s); await openThread(s, id);
  for (let i = 0; i < n; i++) await choose(s, 'Hello.');
  await closePhone(s);
}
const rowBytes = (rows) => rows.reduce((t, r) => t + bytes(r), 0);

// ---- modes ----
const MODES = {};
// ---- shared steps for test_phone_calls ----
const TX = 'texter';
// One reply in the texter thread, by real clicks: adds the player's row and the contact's reply rows and moves the story.
async function helloOnce(s) { await openPhone(s); await openThread(s, TX); await choose(s, 'Hello.'); await closePhone(s); }
// Wait for the sync traffic a change causes to go quiet (no PUT for `quietMs`).
async function quiet(s, quietMs = 2500, maxMs = 20000) {
  const end = Date.now() + maxMs; let n = s.puts.length; let at = Date.now();
  while (Date.now() < end) { await sleep(250); if (s.puts.length !== n) { n = s.puts.length; at = Date.now(); } else if (Date.now() - at >= quietMs) return; }
}
const hasDelta = (id) => (p) => !!p.phone && isDelta(p.phone[id]);
const hasWhole = (id) => (p) => !!p.phone && isWhole(p.phone[id]) && !(p.phone[id].history.length === 0);
const hasMarker = (id) => (p) => !!p.phone && isWhole(p.phone[id]) && p.phone[id].history.length === 0 && p.phone[id].pendingCall === null;
const rowKey = (r) => `${r.type}|${r.timestamp}|${r.text}`;
const dupCount = (rows) => rows.length - new Set(rows.map(rowKey)).size;
async function baseGame(grow = 2, mission = 'test_phone_calls') {
  // briefing_played=true (a creation-time option) leaves out the opening briefing, so no call rings in the background
  const g = newGame(mission, ['--set', 'briefing_played=true']);
  const s = await new Session('A', g.id, g.port).open();
  await growThread(s, TX, grow);
  await syncNow(s); await quiet(s);
  return s;
}
const storedTexts = (st, id) => storedRows(st, id).map((r) => `${r.type}|${r.text}`);
const sameList = (x, y) => JSON.stringify(x) === JSON.stringify(y);
// Where a stored thread and the page's differ (first differing index, both rows), for the failure line.
const diffInfo = (st, pg, id) => {
  const a = storedTexts(st, id), b = pg[id].texts; let i = 0; while (i < Math.max(a.length, b.length) && a[i] === b[i]) i++;
  return `stored ${a.length} rows, page ${b.length}, duplicates ${dupCount(storedRows(st, id))}, first difference at ${i < Math.max(a.length, b.length) ? i + ': stored ' + JSON.stringify(a[i]) + ' vs page ' + JSON.stringify(b[i]) : 'none'}`;
};

MODES['reload-first-put'] = async () => {
  const s = await baseGame(6);
  const before = await readPhone(s);
  const stored0 = await readStored(s);
  check(sameList(storedTexts(stored0, TX), before[TX].texts), `before the reload the stored texter thread equals the page's (${before[TX].rows} rows)`);
  log(`  before reload: texter rows ${before[TX].rows}, unread ${before[TX].unread}; stored seq ${JSON.stringify(stored0.seq?.[TX])}`);
  for (let r = 1; r <= 2; r++) {
    const m = s.mark();
    await s.reload();
    await s.page.waitForTimeout(5000);
    let first = s.since(m).find((p) => true);
    if (!first) { await syncNow(s); await quiet(s, 1500, 8000); first = s.since(m)[0]; log(`  reload ${r}: no PUT of its own within 5 s, took the first one a sync call made`); }
    if (!first) log(`  reload ${r}: no PUT at all (nothing changed, so the sync had nothing to send)`);
    check(!first || !first.phone, `reload ${r}: the first PUT after the reload carries no phoneState (${first ? Object.keys(first.phone || {}).join(',') || 'none' : 'no PUT'})`);
    const after = await readPhone(s);
    const ids = Object.keys(before);
    const diff = ids.filter((id) => !sameList({ ...before[id], pendingCall: null }, { ...after[id], pendingCall: null }));
    check(diff.length === 0, `reload ${r}: every contact's thread, unread count and current knot equal the pre-reload page (${diff.length ? 'differs: ' + diff.join(',') : ids.length + ' contacts'})`);
    const stored = await readStored(s);
    check(sameList(storedTexts(stored, TX), after[TX].texts), `reload ${r}: the stored texter thread equals the reloaded page's`);
    const phoneDuring = s.since(m).filter((p) => p.phone);
    log(`  reload ${r}: ${s.since(m).length} PUT(s), ${phoneDuring.length} with phoneState`);
    if (r === 1) {
      const m2 = s.mark();
      await lever(s, 'lever_text');
      await until(async () => (await readPhone(s))[TX].rows > before[TX].rows, 8000);
      await syncNow(s); await quiet(s);
      const put = s.since(m2).find(hasDelta(TX));
      check(!!put, 'one new text: the texter goes as a delta');
      if (put) {
        const d = put.phone[TX]; const rb = rowBytes(d.add || []);
        const over = put.phoneBytes - rb;
        log(`  one-text post: phoneState ${put.phoneBytes} B, new row ${rb} B, overhead ${over} B (mark ${OVERHEAD_MAX}); add=${d.add?.length}, read=${d.read?.length || 0}`);
        check(d.add?.length === 1 && over < OVERHEAD_MAX, `one-text post overhead ${over} B is under ${OVERHEAD_MAX} B on a ${before[TX].rows}-row thread`);
        check(Object.keys(put.phone).length === 1, 'only the texter is in that phoneState');
      }
      before[TX] = (await readPhone(s))[TX]; Object.assign(before, await readPhone(s));
    }
  }
  await s.close();
};

MODES['resync-forced'] = async () => {
  const s = await baseGame(2);
  s.addRule({ name: 'made-up-resync', when: hasDelta(TX), act: 'fulfil', json: { success: true, phoneResync: [TX] } });
  const m = s.mark();
  await helloOnce(s); await syncNow(s);
  const fake = s.since(m).find((p) => p.rule);
  check(!!fake, 'a delta PUT was answered with the made-up phoneResync');
  const whole = await waitPut(s, m, (p) => hasWhole(TX)(p) && p.n > (fake?.n || 0), 4000);
  check(whole.length > 0, 'the next PUT carries the whole texter thread');
  if (whole[0] && fake) { const dt = whole[0].t - fake.tDone; log(`  whole form went ${dt} ms after the made-up answer`); check(dt < 1500, `the whole form follows within about a second (${dt} ms)`); }
  await quiet(s);
  const m2 = s.mark();
  await helloOnce(s); await syncNow(s); await quiet(s);
  const next = s.since(m2).find((p) => p.phone && TX in p.phone);
  check(!!next && isDelta(next.phone[TX]), `the change after that goes as a delta again (${next ? kindOf(next.phone[TX]) : 'none'})`);
  const st = await readStored(s); const pg = await readPhone(s);
  check(sameList(storedTexts(st, TX), pg[TX].texts) && dupCount(storedRows(st, TX)) === 0, `stored texter thread equals the page's (${pg[TX].rows} rows), no duplicate rows`);
  check(s.since(m).filter((p) => p.answer?.phoneResync).length === 1, 'exactly one phoneResync answer in the run (the made-up one)');
  await s.close();
};

MODES['no-phoneseq'] = async () => {
  const s = await baseGame(2);
  s.addRule({ name: 'answer-without-phoneSeq', when: hasDelta(TX), act: 'fulfil', json: { success: true } });
  const m = s.mark();
  await helloOnce(s); await syncNow(s);
  const fake = s.since(m).find((p) => p.rule);
  check(!!fake, 'a delta PUT was answered { success: true } with no phoneSeq');
  s.strip = true; // from here the server answers like one without this change: no phoneSeq, no phoneResync
  await syncNow(s); await quiet(s, 2000);
  const second = s.since(m).filter((p) => p.n > (fake?.n || 0) && p.phone && TX in p.phone);
  check(second.length > 0 && isWhole(second[0].phone[TX]), `the next PUT is a whole form (${second[0] ? kindOf(second[0].phone[TX]) : 'none'})`);
  const m2 = s.mark();
  await helloOnce(s); await syncNow(s); await quiet(s, 2000);
  const third = s.since(m2).find((p) => p.phone && TX in p.phone);
  check(!!third && isWhole(third.phone[TX]), `the one after it is a whole form too (${third ? kindOf(third.phone[TX]) : 'none'})`);
  const m3 = s.mark();
  await helloOnce(s); await syncNow(s); await quiet(s, 2000);
  const fourth = s.since(m3).find((p) => p.phone && TX in p.phone);
  check(!!fourth && isWhole(fourth.phone[TX]), `and so do later ones while the server states no cursor (${fourth ? kindOf(fourth.phone[TX]) : 'none'})`);
  s.strip = false;
  const m4 = s.mark();
  await helloOnce(s); await syncNow(s); await quiet(s, 2000);
  await helloOnce(s); await syncNow(s); await quiet(s, 2000);
  const kinds = kindsFor(s.since(m4), TX);
  log(`  after the server states cursors again: ${kinds.join(' then ')}`);
  check(kinds.length >= 2 && isDeltaKind(kinds[kinds.length - 1]), 'with cursors stated again the thread returns to deltas');
  const st = await readStored(s); const pg = await readPhone(s);
  check(sameList(storedTexts(st, TX), pg[TX].texts) && dupCount(storedRows(st, TX)) === 0, 'stored thread equals the page, no duplicates');
  await s.close();
};
const isDeltaKind = (k) => /^delta/.test(k);

MODES.abort = async () => {
  const s = await baseGame(2);
  s.addRule({ name: 'abort', when: hasDelta(TX), act: 'abort' });
  const m = s.mark();
  await helloOnce(s); await syncNow(s);
  const lost = s.since(m).find((p) => p.rule);
  check(!!lost, 'one delta PUT was aborted');
  await sleep(1000); await syncNow(s); await quiet(s, 2000);
  const nxt = s.since(m).find((p) => p.n > (lost?.n || 0) && p.phone && TX in p.phone);
  check(!!nxt, `the next PUT carries the texter (${nxt ? kindOf(nxt.phone[TX]) : 'none'})`);
  if (nxt && lost) {
    const lostRows = lost.phone[TX].add || []; const nextRows = nxt.phone[TX].add || nxt.phone[TX].history || [];
    const keys = new Set(nextRows.map((r) => r.timestamp + '|' + r.text));
    check(lostRows.every((r) => keys.has(r.timestamp + '|' + r.text)), `the next PUT carries every row the aborted one held (${lostRows.length} rows)`);
  }
  const st = await readStored(s); const pg = await readPhone(s);
  check(sameList(storedTexts(st, TX), pg[TX].texts), `stored texter thread equals the page's (${pg[TX].rows} rows)`);
  check(dupCount(storedRows(st, TX)) === 0, 'no duplicate row stored');
  await s.close();
};

MODES['lost-answer'] = async () => {
  const s = await baseGame(2);
  s.addRule({ name: 'lost-answer', when: hasDelta(TX), act: 'lost-answer' });
  const m = s.mark();
  await helloOnce(s); await syncNow(s);
  const lost = s.since(m).find((p) => p.rule);
  check(!!lost && lost.status === 200, `a delta PUT reached the server (${lost?.status}) and its answer was replaced by a network error`);
  const stored1 = await readStored(s);
  await sleep(1000); await syncNow(s); await quiet(s, 2000);
  const nxt = s.since(m).find((p) => p.n > (lost?.n || 0) && p.phone && TX in p.phone);
  check(!!nxt && isDelta(nxt.phone[TX]), `the next PUT is a delta (${nxt ? kindOf(nxt.phone[TX]) : 'none'})`);
  if (nxt && lost) check(nxt.phone[TX].seq === lost.phone[TX].seq, `it is sent from the same seq (${nxt.phone[TX].seq} and ${lost.phone[TX].seq})`);
  if (nxt) check(nxt.answer?.phoneSeq?.[TX] === lost.answer?.phoneSeq?.[TX] && !nxt.answer?.phoneResync, `the answer lists the same cursor (${nxt.answer?.phoneSeq?.[TX]} and ${lost.answer?.phoneSeq?.[TX]}) with no phoneResync`);
  const st = await readStored(s); const pg = await readPhone(s);
  check(storedRows(stored1, TX).length === storedRows(st, TX).length, `no row added by the resend (${storedRows(stored1, TX).length} rows stored before it, ${storedRows(st, TX).length} after)`);
  check(sameList(storedTexts(st, TX), pg[TX].texts) && dupCount(storedRows(st, TX)) === 0, 'stored thread equals the page, no duplicate row');
  await s.close();
};

MODES['not-saved'] = async () => {
  const s = await baseGame(2);
  s.addRule({ name: 'notSaved', when: hasDelta(TX), act: 'fulfil', json: { success: true, notSaved: ['phoneState'] } });
  const m = s.mark();
  await helloOnce(s); await syncNow(s);
  const fake = s.since(m).find((p) => p.rule);
  check(!!fake, 'a delta PUT was answered with notSaved: ["phoneState"]');
  await sleep(800); await syncNow(s); await quiet(s, 2000);
  const nxt = s.since(m).find((p) => p.n > (fake?.n || 0) && p.phone && TX in p.phone);
  check(!!nxt && isDelta(nxt.phone[TX]), `the delta is resent as a delta, not flagged whole (${nxt ? kindOf(nxt.phone[TX]) : 'none'})`);
  if (nxt && fake) check(nxt.phone[TX].seq === fake.phone[TX].seq && (nxt.phone[TX].add || []).length === (fake.phone[TX].add || []).length, 'same seq and same rows as the refused one');
  const st = await readStored(s); const pg = await readPhone(s);
  check(sameList(storedTexts(st, TX), pg[TX].texts) && dupCount(storedRows(st, TX)) === 0, 'stored thread equals the page, no duplicate row');
  await s.close();
};
// ---- calls helpers ----
const banner = (s) => s.page.evaluate(() => Array.from(document.querySelectorAll('.incoming-call')).map((e) => e.innerText.replace(/\n/g, ' / ')));
const bannerUp = async (s, ms = 15000) => until(async () => (await banner(s)).length > 0, ms, 250);
// What the page holds about rings when a banner check fails (evidence for script fault versus product fault).
const ringDiag = (s) => s.page.evaluate(() => {
  const l = document.querySelector('#phone-ring-layer');
  const r = window.phoneRinger;
  const nm = window.npcManager;
  return { layer: l ? l.innerHTML.slice(0, 300) : 'no #phone-ring-layer', layerDisplay: l ? getComputedStyle(l).display : null,
    ringerState: r ? { forced: r.stateOf?.('caller_forced'), voicemail: r.stateOf?.('caller_voicemail'), blocked: r.ringBlocked?.(), closed: r.isClosed?.(), suspended: r.isSuspended?.(), active: r.callActive?.() } : null,
    blocking: (() => { try { const st = window.__test.getState(); return { mg: st.activeMinigame ? JSON.stringify(st.activeMinigame).slice(0, 200) : null, blk: st.player?.blocking || false }; } catch (e) { return String(e); } })(),
    pending: Array.from(nm.npcs.values()).filter((n) => n.npcType === 'phone' && n.pendingCall).map((n) => `${n.id}:${JSON.stringify(n.pendingCall).slice(0, 120)}`),
    bodyBanners: document.querySelectorAll('.incoming-call').length, phoneOpen: !!document.querySelector('.phone-messages-container') };
});
// A reload can leave a conversation window open over the world (a ring waits for it by design); a player closes it, so the proof does too, and says so.
const checkBanner = async (s, ms, msg) => {
  let ok = await bannerUp(s, 6000);
  if (!ok) {
    const d = await ringDiag(s); log('  DIAG ' + JSON.stringify(d));
    if (d.blocking?.mg) { log('  a conversation window is open over the world, so the ringer is holding the ring; closing it as a player would'); await s.settle(); ok = await bannerUp(s, ms); }
  }
  check(ok, msg); return ok;
};
async function answerAndGoodbye(s) {
  await s.page.click('.incoming-call-answer');
  await s.page.waitForSelector('.phone-messages-container', { timeout: 10000 }).catch(async (e) => { log('  DIAG after Answer ' + JSON.stringify(await ringDiag(s)).slice(0, 700)); throw e; });
  await choose(s, 'Goodbye');
  await sleep(1500);
  await closePhone(s);
}
const defer = () => { let res; const p = new Promise((r) => { res = r; }); return { p, res }; };
const puts4 = (s, m, id) => s.since(m).filter((p) => p.phone && id in p.phone);

MODES.calls = async () => {
  const s = await baseGame(0);
  const FC = 'caller_forced'; const VM = 'caller_voicemail';
  // 1. a change to the call slot only goes as a pendingCall field delta
  let m = s.mark();
  await lever(s, 'lever_forced');
  check(await bannerUp(s), 'the forced call rings (banner up)');
  await syncNow(s); await quiet(s);
  const p1 = puts4(s, m, FC)[0];
  check(!!p1 && isDelta(p1.phone[FC]), `the ring's slot goes as a delta (${p1 ? kindOf(p1.phone[FC]) : 'none'})`);
  if (p1) {
    const d = p1.phone[FC]; const extra = Object.keys(d).filter((k) => !['seq', 'after', 'pendingCall'].includes(k));
    check(extra.length === 0 && d.pendingCall && !('add' in d), `only seq, after and pendingCall are in it (extra keys: ${extra.join(',') || 'none'}); ${p1.phoneBytes} B`);
  }
  // 2. reload while the forced call rings: the ring resumes
  const beforeRows = (await readPhone(s))[FC].rows;
  m = s.mark();
  await s.reload();
  await checkBanner(s, 20000, 'after the reload the forced call rings again');
  await syncNow(s); await quiet(s);
  const afterPuts = puts4(s, m, FC);
  log(`  after the reload: ${afterPuts.map((p) => kindOf(p.phone[FC]) + ' ' + p.phoneBytes + ' B').join(' | ') || 'no PUT carried the contact'}`);
  check(afterPuts.every((p) => isDelta(p.phone[FC]) && !(p.phone[FC].add || []).length), 'any phoneState the reload sends for it is a slot-only delta (the resume rewrites the slot), never a thread');
  check((await readPhone(s))[FC].rows === beforeRows, `its thread is unchanged by the reload (${beforeRows} rows)`);
  let stored = await readStored(s);
  check(!!stored.state[FC]?.pendingCall?.forced?.length, 'the stored slot still holds the forced call');
  // a second reload with the call still ringing
  await s.reload();
  await checkBanner(s, 20000, 'a second reload: it rings again');
  // 3. voicemail: ring the withheld caller, let it go unanswered, reload while it is held
  await answerAndGoodbye(s).catch((e) => log('  note: ' + String(e).slice(0, 120)));
  await syncNow(s); await quiet(s);
  m = s.mark();
  await s.page.evaluate(() => window.eventDispatcher.emit('ring_voicemail', {})); // no lever exists for it; a game event, as a lever's emit_event is
  await checkBanner(s, 8000, 'the withheld caller rings');
  await sleep(1500);
  await syncNow(s); await quiet(s);
  const slotPut = puts4(s, m, VM).find((p) => isDelta(p.phone[VM]) && p.phone[VM].pendingCall);
  check(!!slotPut && !(slotPut.phone[VM].add || []).length, `the withheld caller's slot goes as a field delta (${slotPut ? slotPut.phoneBytes + ' B' : 'none'})`);
  stored = await readStored(s);
  log(`  held slot: ${JSON.stringify(stored.state[VM]?.pendingCall)?.slice(0, 200)}`);
  m = s.mark();
  await s.reload(); await sleep(4000); await syncNow(s); await quiet(s);
  let pg = await readPhone(s); stored = await readStored(s);
  const vmTexts = pg[VM].texts;
  log(`  after reload: ${VM} rows ${JSON.stringify(vmTexts)}`);
  check(vmTexts.some((t) => /^call\|Voicemail/.test(t)), 'the voicemail is listed in the thread after the reload');
  check(sameList(storedTexts(stored, VM), vmTexts), 'the stored thread equals the page after the reload');
  const m2 = s.mark();
  await s.reload(); await sleep(3000); await syncNow(s); await quiet(s);
  pg = await readPhone(s); stored = await readStored(s);
  check(sameList(pg[VM].texts, vmTexts) && sameList(storedTexts(stored, VM), vmTexts), 'a second reload lists the same voicemail rows, none repeated');
  check(puts4(s, m2, VM).every((p) => !isWhole(p.phone[VM])), 'nothing was resent whole for it on that reload');
  await s.close();
};

MODES['two-tabs'] = async () => {
  const g = newGame('test_phone_calls', ['--set', 'briefing_played=true']);
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) { /* none */ } });
  const A = new Session('A', g.id, g.port); const B = new Session('B', g.id, g.port);
  await A.open(ctx); await helloOnce(A); await syncNow(A); await quiet(A);
  await B.open(ctx); // loads after A saved: both start from the same stored thread
  const st0 = await readStored(B); const seq0 = st0.seq?.[TX];
  log(`  both tabs hold the thread at cursor ${seq0}`);
  const mA = A.mark(); const mB = B.mark();
  await helloOnce(A); await syncNow(A); await quiet(A);
  const a1 = A.since(mA).find((p) => p.phone && TX in p.phone);
  check(!!a1 && isDelta(a1.phone[TX]) && !a1.answer?.phoneResync, `tab A's text goes as an accepted delta (${a1 ? kindOf(a1.phone[TX]) : 'none'})`);
  const rowsA = (await readPhone(A))[TX].texts;
  await helloOnce(B); await syncNow(B); await quiet(B, 3000);
  const bp = B.since(mB).filter((p) => p.phone && TX in p.phone);
  log(`  tab B's PUTs: ${bp.map((p) => kindOf(p.phone[TX]) + (p.answer?.phoneResync ? ' ->resync' : '')).join(' | ')}`);
  const refused = bp.filter((p) => p.answer?.phoneResync?.includes(TX));
  check(refused.length === 1 && isDelta(refused[0].phone[TX]), 'tab B: exactly one phoneResync, on its delta');
  check(bp.some((p) => isWhole(p.phone[TX]) && p.answer?.phoneSeq?.[TX]), 'tab B then sent the whole form and it was stored');
  const stored1 = await readStored(B); const pgB = (await readPhone(B))[TX].texts;
  check(sameList(storedTexts(stored1, TX), pgB), `stored thread equals tab B's thread exactly (${pgB.length} rows), no rows of tab A interleaved`);
  check(dupCount(storedRows(stored1, TX)) === 0, 'no duplicate rows stored');
  // equal-cursor step: A's cursor equals the server's now, only the fingerprint differs
  const cursorA = await A.page.evaluate((id) => window.npcManager._phoneAck?.get(id)?.seq ?? null, TX).catch(() => null);
  log(`  tab A's cursor ${cursorA}, the server's ${stored1.seq?.[TX]}`);
  const mA2 = A.mark();
  await helloOnce(A); await syncNow(A); await quiet(A, 3000);
  const ap = A.since(mA2).filter((p) => p.phone && TX in p.phone);
  log(`  tab A's PUTs: ${ap.map((p) => kindOf(p.phone[TX]) + (p.answer?.phoneResync ? ' ->resync' : '')).join(' | ')}`);
  check(ap.length >= 2 && isDelta(ap[0].phone[TX]) && ap[0].answer?.phoneResync?.includes(TX), 'tab A: its next text is refused by its `after`');
  check(ap.some((p) => isWhole(p.phone[TX]) && p.answer?.phoneSeq?.[TX]), 'tab A then goes whole and it is stored');
  const stored2 = await readStored(A); const pgA = (await readPhone(A))[TX].texts;
  check(sameList(storedTexts(stored2, TX), pgA) && dupCount(storedRows(stored2, TX)) === 0, 'stored thread equals tab A, no duplicates');
  // both stay usable
  const mB2 = B.mark(); await helloOnce(B); await syncNow(B); await quiet(B, 3000);
  const bq = puts4(B, mB2, TX);
  check(bq.length > 0 && bq.every((p) => p.status === 200), `tab B can still save (${bq.map((p) => kindOf(p.phone[TX])).join(' | ')})`);
  const mA3 = A.mark(); await helloOnce(A); await syncNow(A); await quiet(A, 3000);
  const aq = puts4(A, mA3, TX);
  check(aq.length > 0 && aq.every((p) => p.status === 200), `tab A can still save (${aq.map((p) => kindOf(p.phone[TX])).join(' | ')})`);
  check(A.errors.length + B.errors.length === 0, `no page errors (${[...A.errors, ...B.errors].join(' ; ')})`);
  await A.close(); await B.close(); await ctx.close();
};

// ---- thread clear ----
async function historyOnlyGame() {
  const g = newGame('test_phone_calls', ['--set', 'briefing_played=true']);
  const s = await new Session('A', g.id, g.port).open();
  return s;
}
// A history-only thread has rows but no story position (the marker and the deleted entry are only for those). Every contact in
// test_phone_calls has an ink story, and a thread cleared with its story keeps an entry with an empty history, so this emulates the
// story-less record contact of a pretext call: the story fields are dropped in the page (npc fields only, no global, no game row) in the
// same tick as the clear. Said plainly in RESULTS.md: it exercises the sync path, not how such a thread arises.
const clearStoryless = (s, id) => s.page.evaluate((i) => {
  const npc = window.npcManager.getNPC(i);
  for (const k of ['storyState', 'currentKnot', 'lastEnteredKnot', 'preloadedKnot', 'deferredTags', 'deferredGlobals', 'deferredGlobalsBase', 'pendingCall']) npc[k] = null;
  window.npcManager.clearConversationHistory(i);
}, id);
MODES.clear = async () => {
  const s = await historyOnlyGame();
  await lever(s, 'lever_text');
  await until(async () => (await readPhone(s))[TX].rows >= 2, 8000);
  await syncNow(s); await quiet(s);
  let st = await readStored(s);
  log(`  stored ${TX}: keys ${Object.keys(st.state[TX] || {}).join(',')}, ${(st.state[TX]?.history || []).length} rows`);
  check(!!st.state[TX] && st.state[TX].history.length >= 2, 'the contact has a stored thread');
  let m = s.mark();
  await s.page.evaluate((id) => window.npcManager.clearConversationHistory(id), TX); // the plain clear: the story position stays with the contact
  await syncNow(s); await quiet(s);
  let mk = puts4(s, m, TX);
  st = await readStored(s);
  check(mk.length >= 1 && isWhole(mk[0].phone[TX]) && st.state[TX] && st.state[TX].history.length === 0, `a cleared thread that still has a story is sent whole with an empty history and keeps its entry (${mk.map((p) => kindOf(p.phone[TX])).join(' | ')})`);
  await lever(s, 'lever_text');
  await until(async () => (await readPhone(s))[TX].rows >= 2, 8000);
  await syncNow(s); await quiet(s);
  m = s.mark();
  await clearStoryless(s, TX);
  await syncNow(s); await quiet(s);
  mk = puts4(s, m, TX);
  check(mk.some((p) => hasMarker(TX)(p)), `the marker is sent for a history-only thread (${mk.map((p) => kindOf(p.phone[TX])).join(' | ') || 'none'})`);
  st = await readStored(s);
  check(!st.state[TX], 'the stored entry is gone');
  check((await readPhone(s))[TX].rows === 0, 'the page thread is empty');
  await s.reload(); await sleep(3000);
  { const pg = (await readPhone(s))[TX]; const stx = await readStored(s); log(`  after the reload: page ${pg.rows} rows ${JSON.stringify(pg.texts).slice(0, 200)}; stored ${JSON.stringify(stx.state[TX] ? 'present (' + (stx.state[TX].history || []).length + ' rows)' : 'none')}`); check(pg.rows <= 1 && !(pg.texts || []).some((t) => /player\|/.test(t) || /lever|Hello/i.test(t)) && !stx.state[TX], 'after a reload the cleared thread stays cleared (only the scenario opening line, which a fresh game also has, comes back; nothing played, nothing stored)'); }
  await s.close();
};

MODES['clear-held'] = async () => {
  const g = newGame('test_phone_calls', ['--set', 'briefing_played=true']);
  const s = new Session('A', g.id, g.port);
  const rel = defer();
  // The first save of every thread is a whole form; hold the answer to the one that carries the texter.
  const rule = s.addRule({ name: 'hold-whole', when: (p) => !!p.phone && !!p.phone[TX] && isWhole(p.phone[TX]), act: 'hold', hold: rel.p });
  await s.open();
  await lever(s, 'lever_text');
  await until(async () => (await readPhone(s))[TX].rows >= 2, 8000);
  await s.page.evaluate(() => { window.__syncP = window.stateSync.sync(); }); // not awaited: the PUT is held
  const held = await until(() => rule.used, 8000);
  check(held, 'a whole-form PUT carrying the texter is held (the server has it, the page has no answer)');
  if (!held) { await s.close(); return; }
  const m = s.mark();
  await clearStoryless(s, TX);
  log('  thread cleared (history-only) while the whole form is in flight');
  rel.res(); await sleep(500);
  await s.page.evaluate(() => window.__syncP).catch(() => {});
  await syncNow(s); await quiet(s, 3000);
  const mk = puts4(s, m, TX);
  log(`  PUTs after the clear: ${mk.map((p) => kindOf(p.phone[TX])).join(' | ') || 'none'}`);
  const st = await readStored(s);
  check(mk.some((p) => hasMarker(TX)(p)), 'a marker for the texter is sent after the held form is answered');
  check(!st.state[TX], `the stored thread is gone (review m1); stored rows ${(st.state[TX]?.history || []).length}`);
  await s.reload(); await sleep(2500);
  { const pg = (await readPhone(s))[TX]; const stx = await readStored(s); log(`  after the reload: page ${pg.rows} rows ${JSON.stringify(pg.texts).slice(0, 200)}; stored ${stx.state[TX] ? 'present' : 'none'}`); check(pg.rows <= 1 && !(pg.texts || []).some((t) => /player\|/.test(t) || /lever|Hello/i.test(t)) && !stx.state[TX], 'after a reload the cleared thread has not come back (only the scenario opening line, which a fresh game also has, appears; nothing played, nothing stored)'); }
  await s.close();
};

MODES['hidden-pagehide'] = async () => {
  const s = await baseGame(2);
  const rel = defer();
  const rule = s.addRule({ name: 'hidden-answer-held', when: (p) => !!p.phone && !!p.phone[TX], act: 'hold', hold: rel.p });
  await lever(s, 'lever_text');
  await until(async () => (await readPhone(s))[TX].rows >= 8, 8000);
  const m = s.mark();
  await s.page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const up = await until(() => rule.used, 6000);
  check(up, 'the tab going hidden sends the phone change (answer held)');
  await s.page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await sleep(2500);
  const during = s.since(m);
  check(during.length === 1, `pagehide with the hidden answer still held sends nothing more (${during.length} PUT since the hide)`);
  rel.res(); await sleep(2500);
  check(s.since(m).length === 1, `and none once the answer lands (${s.since(m).length} PUT in total)`);
  const put = s.since(m)[0];
  check(!!put && isDelta(put.phone?.[TX]), `that one PUT carried the texter as a delta (${put ? kindOf(put.phone?.[TX]) : 'none'})`);
  const st = await readStored(s); const pg = await readPhone(s);
  check(sameList(storedTexts(st, TX), pg[TX].texts) && dupCount(storedRows(st, TX)) === 0, 'stored thread equals the page, no duplicate row');
  await s.close();
};

MODES['undated-row'] = async () => {
  const g = newGame('test_phone_calls', ['--set', 'briefing_played=true']);
  const s = new Session('A', g.id, g.port);
  // No client writes an undated row today, so this is the one place the proof edits a request body: the first whole form's
  // last texter row loses its timestamp, as a save from before rows were stamped would hold it.
  s.addRule({ name: 'drop-timestamp', when: (p) => !!p.phone && !!p.phone[TX] && isWhole(p.phone[TX]), act: 'pass',
    mutate: (b) => { const h = b.phoneState[TX].history; delete h[h.length - 1].timestamp; return b; } });
  await s.open();
  await lever(s, 'lever_text');
  await until(async () => (await readPhone(s))[TX].rows >= 2, 8000);
  await syncNow(s); await quiet(s);
  let st = await readStored(s);
  const last = storedRows(st, TX).slice(-1)[0];
  check(!!last && last.timestamp === undefined, `the stored last row has no timestamp (stored seq ${st.seq?.[TX]})`);
  await s.reload(); await sleep(3000);
  const m = s.mark();
  await helloOnce(s); await syncNow(s); await quiet(s, 2500);
  const ps = puts4(s, m, TX);
  log(`  after the reload: ${ps.map((p) => kindOf(p.phone[TX]) + (p.answer?.phoneResync ? ' ->resync' : ' ->ok')).join(' | ')}`);
  // The page dates an undated row when it restores the thread (npc-manager restore, "typeof copy.timestamp !== number"), so the first change
  // after the reload differs from the stored seed and goes whole: the plan's literal "next delta" cannot be reached through the page.
  // What is checked: that change is accepted (no resync, cursor advanced, no duplicate) and the text after it is a delta.
  check(ps.length >= 1 && !ps.some((p) => p.answer?.phoneResync) && ps[0].answer?.phoneSeq?.[TX] > 0, `the first change after the reload is accepted whatever its form (${ps.map((p) => kindOf(p.phone[TX])).join(' | ')}; no phoneResync, cursor advanced)`);
  const m3 = s.mark(); await helloOnce(s); await syncNow(s); await quiet(s, 2500);
  const ps3 = puts4(s, m3, TX);
  check(ps3.length >= 1 && isDelta(ps3[0].phone[TX]) && !ps3[0].answer?.phoneResync, `and the next text goes as a delta, accepted (${ps3.map((p) => kindOf(p.phone[TX])).join(' | ') || 'none'})`);
  st = await readStored(s); const pg = await readPhone(s);
  check(storedRows(st, TX).length === pg[TX].rows && dupCount(storedRows(st, TX)) === 0, `stored rows ${storedRows(st, TX).length} equal the page's ${pg[TX].rows}, no duplicate`);
  await s.close();
};
// ---- rollback, old save, sizes (slice 3, written after the first modes) ----
const FCALL = 'caller_forced';
const storedEntryJson = (st, id) => JSON.stringify(st.state?.[id] ?? null);

MODES.rollback = async () => {
  const s = await baseGame(2);
  const rounds = [
    { name: 'a delta carrying storyState', id: TX, when: (p) => !!p.phone && isDelta(p.phone[TX]) && 'storyState' in p.phone[TX],
      whole: (p) => !!p.phone && isWhole(p.phone[TX]) && p.phone[TX].history.length > 0,
      prep: async () => {}, act: async () => { await helloOnce(s); } },
    { name: 'a delta carrying pendingCall: null', id: FCALL, when: (p) => !!p.phone && isDelta(p.phone[FCALL]) && 'pendingCall' in p.phone[FCALL] && p.phone[FCALL].pendingCall === null,
      whole: (p) => !!p.phone && isWhole(p.phone[FCALL]) && p.phone[FCALL].history.length > 0,
      prep: async () => { await closePhone(s).catch(() => {}); await lever(s, 'lever_forced'); await checkBanner(s, 15000, 'the forced call rings'); await syncNow(s); }, // no quiet(): the ring only lasts a few seconds and the Answer click comes next
      act: async () => { await answerAndGoodbye(s); } }
  ];
  for (const r of rounds) {
    log(`-- round: ${r.name} re-pointed at the pre-change server :${prePort}`);
    await r.prep();
    const rel = defer();
    const a = s.addRule({ name: 'repoint-delta', when: r.when, act: 'repoint', port: prePort });
    const b = s.addRule({ name: 'hold-whole', when: r.whole, act: 'hold-before', hold: rel.p });
    await r.act(); s.page.evaluate(() => { window.__syncP0 = window.stateSync.sync(); }).catch(() => {}); // not awaited: the whole form after the delta is held
    check(await until(() => a.used, 10000), 'the delta went to the pre-change server');
    s.page.evaluate(() => { window.__syncP = window.stateSync.sync(); }).catch(() => {}); // not awaited: the whole form is held before the server
    const held = await until(() => b.used, 12000);
    check(held, 'the whole form that follows is held before it reaches the branch server');
    const page = await readPhone(s); const st1 = await readStored(s);
    const rowsStored = storedRows(st1, r.id).length;
    log(`  while held: stored ${r.id} rows ${rowsStored} (page ${page[r.id].rows}); stored seq ${JSON.stringify(st1.seq?.[r.id])}`);
    check(!sameList(storedTexts(st1, r.id), page[r.id].texts), `the pre-change server left the stored thread wiped or damaged (${rowsStored} stored, ${page[r.id].rows} on the page)`);
    rel.res(); await sleep(1500); await syncNow(s); await quiet(s, 2500);
    const st2 = await readStored(s); const pg2 = await readPhone(s);
    check(sameList(storedTexts(st2, r.id), pg2[r.id].texts) && dupCount(storedRows(st2, r.id)) === 0, `the whole form restored the stored thread (${storedRows(st2, r.id).length} rows, page ${pg2[r.id].rows}, no duplicate)`);
  }
  // after the second restore the next text is a delta again
  const m = s.mark(); await helloOnce(s); await syncNow(s); await quiet(s);
  const nxt = s.since(m).find(hasDelta(TX));
  check(!!nxt, `the next text after the rollback goes as a delta (${nxt ? kindOf(nxt.phone[TX]) : kindsFor(s.since(m), TX).join(' | ') || 'none'})`);
  await s.close();
};

MODES['old-save'] = async () => {
  const g = newGame('test_phone_calls', ['--set', 'briefing_played=true'], prePort);
  const s = new Session('A', g.id, prePort);
  s.crossAuth = true; // the page moves between two servers with different session secrets: a PUT would get 422 on the CSRF check
  await s.open();
  await growThread(s, TX, 3); await syncNow(s); await quiet(s);
  let page = await readPhone(s);
  const st0 = await readStored(s);
  check(storedTexts(st0, TX).length > 0 && sameList(storedTexts(st0, TX), page[TX].texts), `played on the pre-change server: stored thread equals the page (${page[TX].rows} rows)`);
  check(!st0.seq || !st0.seq[TX], `the old save has no cursor for the texter (savedPhoneSeq ${JSON.stringify(st0.seq?.[TX] ?? null)})`);
  const shape0 = Object.keys(st0.state[TX] || {}).sort().join(',');
  // forward: the same game on the branch server
  let m = s.mark();
  await s.goto(port); await s.page.waitForTimeout(4000);
  const first = s.since(m)[0];
  check(!first || !first.phone, `loaded on the branch server: the first PUT carries no phoneState (${first ? Object.keys(first.phone || {}).join(',') || 'none' : 'no PUT'})`);
  const st1 = await readStored(s); page = await readPhone(s);
  check(storedEntryJson(st1, TX) === storedEntryJson(st0, TX) && sameList(storedTexts(st1, TX), page[TX].texts), `the stored entry is unchanged by the load (keys: ${shape0})`);
  m = s.mark(); await helloOnce(s); await syncNow(s); await quiet(s);
  const ps = puts4(s, m, TX);
  log(`  on the branch server: ${ps.map((p) => kindOf(p.phone[TX]) + (p.answer?.phoneResync ? ' ->resync' : ' ->ok')).join(' | ') || 'none'}`);
  check(ps.length >= 1 && isDelta(ps[0].phone[TX]), 'the next text goes as a delta');
  const st2 = await readStored(s); page = await readPhone(s);
  log('  '+diffInfo(st2, page, TX));
  check(sameList(storedTexts(st2, TX), page[TX].texts) && dupCount(storedRows(st2, TX)) === 0, `stored thread equals the page, no duplicate (${page[TX].rows} rows)`);
  check(Number.isInteger(st2.seq?.[TX]) && st2.seq[TX] > 0, `savedPhoneSeq gained the contact (${JSON.stringify(st2.seq?.[TX] ?? null)})`);
  // back: the pre-change server again
  m = s.mark();
  await s.goto(prePort); await s.page.waitForTimeout(4000);
  const back = s.since(m)[0];
  check(!back || !back.phone, `back on the pre-change server: nothing is resent on the load (${back ? Object.keys(back.phone || {}).join(',') || 'no phoneState' : 'no PUT'})`);
  m = s.mark(); await helloOnce(s); await syncNow(s); await quiet(s);
  const ps2 = puts4(s, m, TX);
  log(`  on the pre-change server: ${ps2.map((p) => kindOf(p.phone[TX])).join(' | ') || 'none'}`);
  check(ps2.length >= 1 && ps2.every((p) => isWhole(p.phone[TX])), 'the old page sends a whole form');
  const st3 = await readStored(s); page = await readPhone(s);
  log('  '+diffInfo(st3, page, TX));
  check(sameList(storedTexts(st3, TX), page[TX].texts) && dupCount(storedRows(st3, TX)) === 0, `the thread is intact (${page[TX].rows} rows, no duplicate)`);
  // and forward once more: a cursor the old server left behind must not corrupt the thread
  m = s.mark();
  await s.goto(port); await s.page.waitForTimeout(3000);
  await helloOnce(s); await syncNow(s); await quiet(s, 3000);
  const ps3 = puts4(s, m, TX);
  log(`  branch again after the old server wrote: ${ps3.map((p) => kindOf(p.phone[TX]) + (p.answer?.phoneResync ? ' ->resync' : ' ->ok')).join(' | ') || 'none'}`);
  const st4 = await readStored(s); page = await readPhone(s);
  log('  '+diffInfo(st4, page, TX));
  check(sameList(storedTexts(st4, TX), page[TX].texts) && dupCount(storedRows(st4, TX)) === 0, `after the round trip the stored thread equals the page, no duplicate (${page[TX].rows} rows)`);
  await s.close();
};

// ---- sizes: the m02 measurement, one run per server ----
const HX = 'agent_0x99';
async function pickAny(s, avoid = /goodbye|bye|hang up|end call|close/i) {
  const label = await s.page.evaluate((src) => {
    const re = new RegExp(src, 'i');
    const b = Array.from(document.querySelectorAll('#choices-container .choice-button')).find((x) => !re.test(x.textContent));
    if (!b) return null; const t = b.textContent.trim().slice(0, 50); b.click(); return t;
  }, avoid.source);
  if (label) await s.page.waitForTimeout(900);
  return label;
}
const sumPhone = (ps) => ps.reduce((t, p) => t + p.phoneBytes, 0);
const sumAll = (ps) => ps.reduce((t, p) => t + p.bytes, 0);
const sumStory = (ps) => ps.reduce((t, p) => t + p.storyBytes, 0);
async function m02Run(srvPort, label) {
  const g = newGame('m02_ransomed_trust', [], srvPort);
  const s = await new Session(label, g.id, srvPort).open();
  const steps = []; const stepAt = (name, from) => { const ps = s.puts.slice(from); steps.push({ step: name, puts: ps.length, phoneBytes: sumPhone(ps), storyBytes: sumStory(ps), totalBytes: sumAll(ps) }); };
  const clicked = [];
  // 1. briefing to the first HaX text (the settle at load closes the briefing window as a player skipping it would)
  let from = 0;
  const gotText = await until(async () => ((await readPhone(s))[HX]?.rows || 0) > 0, 45000, 500);
  check(gotText, `HaX's first timed text arrived (${(await readPhone(s))[HX]?.rows ?? 'no contact'} rows)`);
  await syncNow(s); await quiet(s); stepAt('1 briefing, first texts', from);
  // 2. open the HaX thread, three ink choices
  from = s.puts.length;
  await openPhone(s); await openThread(s, HX);
  for (let i = 0; i < 3; i++) { const c = await pickAny(s); clicked.push(c); if (!c) break; }
  await syncNow(s); await quiet(s);
  stepAt('2 open HaX, three choices', from);
  const s2 = steps[steps.length - 1];
  // more ink replies so the thread has some length before the reloads (up to 5 more, same real clicks)
  from = s.puts.length;
  for (let i = 0; i < 5; i++) { const c = await pickAny(s); clicked.push(c); if (!c) break; }
  await closePhone(s); await syncNow(s); await quiet(s);
  stepAt('2b more ink replies', from);
  log(`  choices clicked (${clicked.filter(Boolean).length}): ${clicked.filter(Boolean).join(' | ')}`);
  log('  step 3 (flag 3, Ghost and the Press Terminal contact): not played here, see RESULTS.md');
  // 4. reload, open the phone
  const afterReload = [];
  let m = s.mark(); await s.reload(); await s.page.waitForTimeout(5000);
  afterReload.push(s.since(m)[0] ? { phone: !!s.since(m)[0].phone, bytes: s.since(m)[0].bytes } : { phone: false, bytes: 0, none: true });
  await openPhone(s); await sleep(1500);
  await syncNow(s); await quiet(s, 2000); stepAt('4 reload, open phone', m);
  // 5. two more replies, reload again
  from = s.puts.length;
  await openThread(s, HX);
  for (let i = 0; i < 2; i++) { const c = await pickAny(s); clicked.push(c); if (!c) break; }
  await closePhone(s); await syncNow(s); await quiet(s); stepAt('5 two more replies', from);
  m = s.mark(); await s.reload(); await s.page.waitForTimeout(5000);
  afterReload.push(s.since(m)[0] ? { phone: !!s.since(m)[0].phone, bytes: s.since(m)[0].bytes } : { phone: false, bytes: 0, none: true });
  await syncNow(s); await quiet(s, 2000);
  // the overhead of every post that adds rows: phone bytes for the contact minus its new rows and its storyState
  const overheads = [];
  for (const p of s.puts) if (p.phone) for (const [id, e] of Object.entries(p.phone)) {
    if (isDelta(e) && (e.add || []).length >= 1) overheads.push({ id, put: p.n, rows: e.add.length, over: bytes(e) - rowBytes(e.add) - (typeof e.storyState === 'string' ? bytes(JSON.stringify(e.storyState)) : 0), withStory: bytes(e) - rowBytes(e.add) });
  }
  const resyncs = s.puts.filter((p) => p.answer && p.answer.phoneResync && p.answer.phoneResync.length).length;
  const perPut = s.puts.map((p) => ({ n: p.n, bytes: p.bytes, phoneBytes: p.phoneBytes, storyBytes: p.storyBytes, phone: p.phone ? Object.entries(p.phone).map(([k, v]) => `${k}:${kindOf(v)}`).join(',') : '-' }));
  const out = { port: srvPort, game: g.id, totalPuts: s.puts.length, totalBytes: sumAll(s.puts), phoneBytes: sumPhone(s.puts), storyBytes: sumStory(s.puts),
    step2StoryBytes: s2.storyBytes, step2PhoneBytes: s2.phoneBytes, resyncs, afterReload, overheads, steps, perPut };
  if (s.errors.length) log(`  page errors: ${s.errors.slice(0, 3).join(' | ')}`);
  await s.close();
  return out;
}
MODES.sizes = async () => {
  const pre = await m02Run(prePort, 'pre');
  const br = await m02Run(port, 'branch');
  for (const [n, r] of [['pre-change :' + prePort, pre], ['branch :' + port, br]]) {
    log(`== ${n}: ${r.totalPuts} PUTs, ${r.totalBytes} B total, ${r.phoneBytes} B phoneState, ${r.storyBytes} B storyState, ${r.resyncs} phoneResync answers; step 2 (open HaX, three choices) phoneState ${r.step2PhoneBytes} B of which storyState ${r.step2StoryBytes} B`);
    for (const st of r.steps) log(`   step ${st.step}: ${st.puts} PUTs, phoneState ${st.phoneBytes} B (story ${st.storyBytes} B), total ${st.totalBytes} B`);
    log(`   first PUT after each reload: ${r.afterReload.map((a) => (a.none ? 'none' : a.phone ? 'with phoneState' : 'no phoneState') + ' ' + a.bytes + ' B').join(' | ')}`);
  }
  if (outDir) { mkdirSync(outDir, { recursive: true }); writeFileSync(join(outDir, 'sizes.json'), JSON.stringify({ pre, branch: br }, null, 1)); }
  const noStory = (r) => r.phoneBytes - r.storyBytes;
  log(`  phoneState without storyState: pre-change ${noStory(pre)} B, branch ${noStory(br)} B (${pre.phoneBytes ? ((1 - noStory(br) / noStory(pre)) * 100).toFixed(1) : '?'} per cent down)`);
  const cut = pre.phoneBytes ? 1 - br.phoneBytes / pre.phoneBytes : 0;
  check(pre.phoneBytes > 0 && cut >= 0.8, `total phoneState bytes down by ${(cut * 100).toFixed(1)} per cent against the pre-change run (${pre.phoneBytes} B to ${br.phoneBytes} B; mark 80)`);
  const worst = br.overheads.reduce((m, o) => Math.max(m, o.over), 0);
  const worstStory = br.overheads.reduce((m, o) => Math.max(m, o.withStory), 0);
  check(br.overheads.length > 0 && worst < OVERHEAD_MAX, `every post that adds rows carries under ${OVERHEAD_MAX} B beyond its new rows and storyState (worst ${worst} B over ${br.overheads.length} posts; counting storyState worst ${worstStory} B)`);
  check(br.resyncs === 0, `phoneResync count ${br.resyncs} (expected 0)`);
  check(br.afterReload.every((a) => !a.phone), `the first PUT after each reload carries no phoneState (${br.afterReload.map((a) => (a.none ? 'none' : a.phone ? 'with' : 'without')).join(', ')})`);
  log(`  storyState bytes over the ink replies (step 2): pre-change ${pre.step2StoryBytes} B, branch ${br.step2StoryBytes} B`);
};
// MODES_MARK



// ---- main ----
async function main() {
  if (!MODES[mode]) { console.log(`usage: --mode one of ${Object.keys(MODES).join(' | ')}`); process.exit(2); }
  await launch();
  let code = 0;
  try { await MODES[mode](); } catch (e) { failed++; log(`FAIL ${ts()} mode threw: ${String(e?.stack || e).slice(0, 600)}`); }
  finally { try { await browser.close(); } catch (e) { /* closed */ } }
  if (skipped) { log(`RESULT ${mode}: SKIPPED (${skipped})`); code = 3; } else { log(`RESULT ${mode}: ${failed ? failed + ' check(s) FAILED' : 'all checks passed'}`); code = failed ? 1 : 0; }
  if (outDir) { mkdirSync(outDir, { recursive: true }); writeFileSync(join(outDir, `${mode}.log`), lines.join('\n') + '\n'); }
  process.exit(code);
}
main();
