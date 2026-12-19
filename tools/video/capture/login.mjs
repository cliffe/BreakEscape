#!/usr/bin/env node
/**
 * login.mjs - sign in to Hacktivity through the Devise form and save a Playwright storageState.
 *
 *   PLAYTEST_PASSWORD=... node login.mjs --email EMAIL [--base-url URL] [--out FILE]
 *
 * The password comes only from env PLAYTEST_PASSWORD; it is never an argument and never printed.
 * If --out (default $VIDEO_STATE_DIR/storage-<email>.json, else ./tmp/...) already exists, it is loaded and
 * the session checked; a timed-out session is replaced by a fresh sign-in. State files are mode 0600.
 * Prints one JSON line {ok, email, state, signed_in_again}; exit 0 on success, 1 otherwise.
 *
 * Form (app/views/devise/sessions/new.html.erb): #user_email (user[email]), #user_password (user[password]),
 * "Email me a token" (input[name=email_token]) then user[otp_code_token] and "Sign in with token" (sign_in).
 * The token is read from the dev mail folder (--mail-dir, default Hacktivity tmp/letter_opener) and never printed or saved.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const loadPlaywright = () => require(process.env.NODE_PATH ? path.join(process.env.NODE_PATH.split(':')[0], 'playwright') : 'playwright');

// Idle login finishes in a few seconds; 90 s is well above 3x that and above Playwright's 30 s default.
const NAV_TIMEOUT_MS = 90000;
const ACTION_TIMEOUT_MS = 90000;
const LAUNCH_TIMEOUT_MS = 120000;
const CLOSE_TIMEOUT_MS = 5000;
const WATCHDOG_MS = 170000;

export function parseArgs(argv) {
  const a = { baseUrl: 'https://localhost:3000', mailDir: '/home/deploy/Hacktivity/tmp/letter_opener' };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--email' || k === '--out' || k === '--base-url' || k === '--mail-dir') {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${k} needs a value`);
      if (k === '--email') a.email = v; else if (k === '--out') a.out = v; else if (k === '--mail-dir') a.mailDir = v; else a.baseUrl = v;
    } else if (k === '--password' || k.startsWith('--password=')) {
      throw new Error('the password is read from PLAYTEST_PASSWORD, not from arguments');
    } else throw new Error(`unknown argument ${k}`);
  }
  if (!a.email) throw new Error('--email is required');
  // Devise signs in by email only; a bare account name otherwise waits ~30 s for a token form that never shows.
  if (!/^[^@\s]+@[^@\s]+$/.test(a.email)) throw new Error(`--email expects the full email address (name@domain), got "${a.email}"`);
  a.baseUrl = a.baseUrl.replace(/\/+$/, '');
  if (!a.out) {
    const dir = process.env.VIDEO_STATE_DIR || path.resolve('tmp');
    a.out = path.join(dir, `storage-${a.email.replace(/[^A-Za-z0-9._-]/g, '_')}.json`);
  }
  return a;
}

const onSignInPage = (page) => /\/users\/sign_in(\?|$)/.test(new URL(page.url()).pathname + new URL(page.url()).search);

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms} ms`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

// Playwright 1.64 Browser has no process(); find this Node process's descendants (killPids keeps only Chromium).
function descendantPids(rootPid = process.pid) {
  const byParent = new Map();
  let names = [];
  try { names = fs.readdirSync('/proc'); } catch (_) { return []; }
  for (const name of names) {
    if (!/^\d+$/.test(name)) continue;
    let stat;
    try { stat = fs.readFileSync(`/proc/${name}/stat`, 'utf8'); } catch (_) { continue; }
    const rparen = stat.lastIndexOf(')');
    if (rparen < 0) continue;
    const ppid = Number(stat.slice(rparen + 2).split(' ')[1]);
    const pid = Number(name);
    if (!byParent.has(ppid)) byParent.set(ppid, []);
    byParent.get(ppid).push(pid);
  }
  const out = [];
  const stack = [...(byParent.get(rootPid) || [])];
  while (stack.length) {
    const pid = stack.pop();
    out.push(pid);
    for (const c of byParent.get(pid) || []) stack.push(c);
  }
  return out;
}

// Only Chromium processes, so an importer's other children (a recorder, say) are left alone.
const isChromium = (pid) => { try { return /chrom|headless/i.test(fs.readFileSync(`/proc/${pid}/comm`, 'utf8')); } catch (_) { return false; } };

function killPids(pids) {
  for (const pid of pids.filter(isChromium)) {
    try { process.kill(pid, 'SIGKILL'); } catch (_) {}
  }
}

async function closeBrowser(browser) {
  if (!browser) return;
  const kids = descendantPids();
  try {
    await withTimeout(browser.close(), CLOSE_TIMEOUT_MS, 'browser.close');
  } catch (_) {}
  const proc = typeof browser.process === 'function' ? browser.process() : null;
  if (proc && proc.pid) {
    try { proc.kill('SIGKILL'); } catch (_) {}
  }
  killPids(kids);
  killPids(descendantPids());
}

async function isSignedIn(page, baseUrl) {
  // '/' renders the public landing page for a signed-out visitor, so an expired session looked
  // signed in. /users/edit needs a session and redirects to the sign-in page without one.
  await page.goto(baseUrl + '/users/edit', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT_MS });
  const forms = await withTimeout(page.locator('form#new_user').count(), ACTION_TIMEOUT_MS, 'count sign-in form');
  return !onSignInPage(page) && forms === 0;
}

const submitWith = (page, name) => Promise.all([
  page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT_MS }),
  withTimeout(page.locator('form#new_user').evaluate((f, n) => {
    const b = f.querySelector(`input[name="${n}"]`);
    if (f.requestSubmit) f.requestSubmit(b || undefined); else f.submit();
  }, name), ACTION_TIMEOUT_MS, 'submit sign-in form'),
]);

// Newest letter_opener message not in `seen`, addressed to `email`, holding "Your one time token is: TOKEN".
// The token is returned to the caller only; it is never logged, printed or saved.
export function findToken(mailDir, seen, email) {
  let names = [];
  try { names = fs.readdirSync(mailDir); } catch (_) { return null; }
  for (const n of names.filter(x => !seen.has(x)).sort().reverse()) {
    let t;
    try { t = fs.readFileSync(path.join(mailDir, n, 'plain.html'), 'utf8'); } catch (_) { continue; }
    if (!t.includes(`<dd>${email}</dd>`)) continue;
    const m = /Your one time token is:\s*([A-Za-z0-9]+)/.exec(t);
    if (m) return m[1];
  }
  return null;
}

export async function signIn(page, baseUrl, email, password, { mailDir, timeoutMs = 60000 } = {}) {
  const seen = new Set(); try { for (const n of fs.readdirSync(mailDir)) seen.add(n); } catch (_) {}
  await page.goto(baseUrl + '/users/sign_in', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT_MS });
  await page.fill('#user_email', email, { timeout: ACTION_TIMEOUT_MS });
  await page.fill('#user_password', password, { timeout: ACTION_TIMEOUT_MS });
  const waitForToken = async () => {
    let token = null;
    for (const end = Date.now() + timeoutMs; Date.now() < end && !(token = findToken(mailDir, seen, email));) await new Promise(r => setTimeout(r, 1000));
    if (!token) throw new Error('no token email arrived');
    return token;
  };
  const signedIn = async () => {
    const forms = await withTimeout(page.locator('form#new_user').count(), ACTION_TIMEOUT_MS, 'count sign-in form');
    return !onSignInPage(page) && forms === 0;
  };
  // Hacktivity's page script hides the token field and asks for the token by fetch, then shows the
  // field in place (email and password stay in the form). Do what a person does there.
  if (!(await page.locator('#user_otp_code_token').isVisible())) {
    await page.click('input[name="email_token"]', { timeout: ACTION_TIMEOUT_MS });
    await page.locator('#user_otp_code_token').waitFor({ state: 'visible', timeout: ACTION_TIMEOUT_MS });
    const token = await waitForToken();
    await page.fill('#user_otp_code_token', token, { timeout: ACTION_TIMEOUT_MS });
    await Promise.all([
      page.waitForURL(u => !/\/users\/sign_in/.test(u.pathname), { timeout: NAV_TIMEOUT_MS }).catch(() => {}),
      page.click('input[name="sign_in"]', { timeout: ACTION_TIMEOUT_MS }),
    ]);
    await page.waitForLoadState('networkidle', { timeout: NAV_TIMEOUT_MS }).catch(() => {});
    return signedIn();
  }
  // A plain form (no page script): submit the form directly for the token, then sign in.
  await submitWith(page, 'email_token');
  const token = await waitForToken();
  await page.goto(baseUrl + '/users/sign_in', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT_MS });
  await page.fill('#user_email', email, { timeout: ACTION_TIMEOUT_MS });
  await page.fill('#user_password', password, { timeout: ACTION_TIMEOUT_MS });
  await page.fill('#user_otp_code_token', token, { timeout: ACTION_TIMEOUT_MS });
  await submitWith(page, 'sign_in');
  await page.waitForLoadState('networkidle', { timeout: NAV_TIMEOUT_MS }).catch(() => {});
  return signedIn();
}

export async function ensureLogin(opts, password, { executablePath } = {}) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({
    headless: true,
    timeout: LAUNCH_TIMEOUT_MS,
    ...(executablePath ? { executablePath } : {}),
  });
  try {
    const have = fs.existsSync(opts.out);
    const context = await browser.newContext({ ignoreHTTPSErrors: true, ...(have ? { storageState: opts.out } : {}) });
    context.setDefaultTimeout(ACTION_TIMEOUT_MS);
    context.setDefaultNavigationTimeout(NAV_TIMEOUT_MS);
    const page = await context.newPage();
    page.setDefaultTimeout(ACTION_TIMEOUT_MS);
    page.setDefaultNavigationTimeout(NAV_TIMEOUT_MS);
    let again = false;
    if (!(have && await isSignedIn(page, opts.baseUrl))) {
      again = have;
      if (have) await context.clearCookies();
      if (!password) throw new Error('PLAYTEST_PASSWORD is not set');
      if (!await signIn(page, opts.baseUrl, opts.email, password, { mailDir: opts.mailDir, timeoutMs: opts.mailTimeoutMs })) throw new Error('sign-in failed');
    }
    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    await context.storageState({ path: opts.out });
    fs.chmodSync(opts.out, 0o600);
    return { ok: true, email: opts.email, state: opts.out, signed_in_again: again };
  } finally { await closeBrowser(browser); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { console.log(JSON.stringify({ ok: false, error: e.message })); process.exit(1); }
  const watchdog = setTimeout(() => {
    console.log(JSON.stringify({ ok: false, email: opts.email, state: opts.out, signed_in_again: false, error: `login.mjs watchdog: still running after ${WATCHDOG_MS} ms` }));
    killPids(descendantPids());
    process.exit(1);
  }, WATCHDOG_MS);
  watchdog.unref();
  let code = 1;
  try {
    const r = await ensureLogin(opts, process.env.PLAYTEST_PASSWORD, { executablePath: process.env.BE_CHROMIUM_LOGIN });
    console.log(JSON.stringify(r));
    code = 0;
  } catch (e) {
    console.log(JSON.stringify({ ok: false, email: opts.email, state: opts.out, signed_in_again: false, error: String(e.message).split('\n')[0] }));
    code = 1;
  } finally {
    clearTimeout(watchdog);
    killPids(descendantPids());
    process.exit(code);
  }
}
