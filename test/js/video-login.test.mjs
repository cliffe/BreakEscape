// login.mjs: argument parsing, and a full sign-in / session-timeout / re-sign-in cycle against a local
// static form (not Hacktivity). The password must never appear in the output or the state file name.
// Run with: bin/test-js test/js/video-login.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileP = promisify(execFile);
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../../tools/video/capture/login.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, '../../tools/video/capture/login.mjs');
const PW = 'S3cretPw-xyz';
const TOKEN = 'Tok3nAbC123';
const LOGIN_TIMEOUT_MS = 180000;
// Four login.mjs runs, each allowed LOGIN_TIMEOUT_MS, plus the stub server and mail delay.
const TEST_TIMEOUT_MS = 800000;

test('parseArgs defaults and values', () => {
  const a = parseArgs(['--email', 'a@b.c']);
  assert.equal(a.baseUrl, 'https://localhost:3000');
  assert.match(a.out, /storage-a_b\.c\.json$/);
  const b = parseArgs(['--email', 'a@b.c', '--out', '/x/y.json', '--base-url', 'http://h:1/']);
  assert.equal(b.out, '/x/y.json'); assert.equal(b.baseUrl, 'http://h:1');
});

test('parseArgs rejects missing email, unknown flags and a password argument', () => {
  assert.throws(() => parseArgs([]), /--email/);
  assert.throws(() => parseArgs(['--email', 'agent']), /expects the full email/);
  assert.throws(() => parseArgs(['--email']), /needs a value/);
  assert.throws(() => parseArgs(['--email', 'a', '--bogus']), /unknown/);
  assert.throws(() => parseArgs(['--email', 'a', '--password', PW]), /PLAYTEST_PASSWORD/);
});

test('sign in, reuse, and sign in again after the session expires; password never printed', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const sessions = new Set();
  const mail = fs.mkdtempSync(path.join(os.tmpdir(), 'vl-mail-'));
  let issued = null;
  fs.mkdirSync(path.join(mail, '1_old')); fs.writeFileSync(path.join(mail, '1_old/plain.html'), '<dd>u@x.test</dd>Your one time token is: OLDTOKEN9');
  const srv = http.createServer((req, res) => {
    const cookie = /sid=(\w+)/.exec(req.headers.cookie || '')?.[1];
    if (req.method === 'POST' && req.url === '/users/sign_in') {
      let body = ''; req.on('data', d => body += d); req.on('end', () => {
        const p = new URLSearchParams(body);
        if (p.has('email_token') && p.get('user[password]') === PW) {
          issued = TOKEN;
          setTimeout(() => { const d = path.join(mail, `${Date.now()}_new`); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'plain.html'), `<dd>u@x.test</dd><pre>Your one time token is: ${TOKEN}</pre>`); }, 1500);
          res.writeHead(302, { Location: '/users/sign_in' }); res.end();
        } else if (p.get('user[email]') === 'u@x.test' && p.get('user[password]') === PW && p.get('user[otp_code_token]') === issued && issued && p.has('sign_in')) {
          const id = Math.random().toString(36).slice(2); sessions.add(id);
          res.writeHead(302, { 'Set-Cookie': `sid=${id}; Path=/`, Location: '/' }); res.end();
        } else { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(form()); }
      });
    } else if (req.url === '/users/sign_in') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(form()); }
    else if (sessions.has(cookie)) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<h1>home</h1>'); }
    else { res.writeHead(302, { Location: '/users/sign_in' }); res.end(); }
  });
  const form = () => `<form id="new_user" method="post" action="/users/sign_in">
    <input id="user_email" name="user[email]"><input id="user_password" type="password" name="user[password]">
    <input id="user_otp_code_token" name="user[otp_code_token]"><input type="submit" name="email_token" value="Email me a token"><input type="submit" name="sign_in" value="Sign in with token"></form>`;
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vl-')), 'state.json');
  const run = async (pw) => {   // async: the stub server shares this event loop
    try {
      return JSON.parse((await execFileP('node', [script, '--email', 'u@x.test', '--base-url', base, '--out', out, '--mail-dir', mail],
        { env: { ...process.env, PLAYTEST_PASSWORD: pw }, encoding: 'utf8', timeout: LOGIN_TIMEOUT_MS, killSignal: 'SIGKILL' })).stdout);
    } catch (e) {
      const err = String(e.stderr || '');
      const stdout = String(e.stdout || '');
      return { failed: true, timedOut: e.killed === true || e.signal === 'SIGKILL', out: stdout, err, message: String(e.message || e) };
    }
  };
  const explain = (r) => `login.mjs failed: ${r.message || ''} stdout=${r.out || ''} stderr=${r.err || ''}`;
  const r1 = await run(PW);
  assert.equal(r1.ok, true, explain(r1)); assert.equal(r1.signed_in_again, false);
  assert.equal(fs.statSync(out).mode & 0o777, 0o600);
  assert.ok(!JSON.stringify(r1).includes(PW) && !JSON.stringify(r1).includes(TOKEN));
  assert.ok(!fs.readFileSync(out, 'utf8').includes(TOKEN));
  const r2 = await run(PW);
  assert.equal(r2.ok, true, explain(r2)); assert.equal(r2.signed_in_again, false);
  sessions.clear();                       // session timed out
  const r3 = await run(PW);
  assert.equal(r3.ok, true, explain(r3)); assert.equal(r3.signed_in_again, true);
  sessions.clear();
  const bad = await run('wrong');
  assert.ok(bad.failed || bad.ok === false);
  assert.ok(!JSON.stringify(bad).includes(PW));
  assert.ok(fs.existsSync(path.join(mail, '1_old/plain.html')));
});
