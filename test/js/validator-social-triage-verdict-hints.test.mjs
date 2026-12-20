// verdictHints (ca02_hint): scripts/validate_social/triage.rb. Called in-process.
// Run with: node --test test/js/validator-social-triage-verdict-hints.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function lintJson(json) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'], imports: nil)
    puts JSON.generate(ValidateSocial::Triage.check(ctx))`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const email = (id) => ({
  id, from: { name: 'A', address: 'a@x.example' }, to: 'guest@x.example', subject: 's', time: '09:00', body: 'Body',
  links: [], attachments: [], auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
  truth: { isPhish: true, flags: ['senderTrust'], perFlagNote: { senderTrust: 'n' } }
});
const voicemail = (id) => ({ id, kind: 'voicemail', from: { name: 'A', address: '+44 20 7946 0000' }, time: '09:00', duration: '0:20',
  transcript: 'Call me back.', truth: { isPhish: true, flags: [] } });
const base = (setExtra = {}, messages = [email('a')]) => ({
  globalVariables: { triage_percent: 0, triage_reportRate: 0, triage_done: false, triage_pass: false },
  rooms: { r: { objects: [{ type: 'triage-workstation', id: 'ws', minigameData: { triageSetId: 's' } }] } },
  social: {
    mailClient: { accounts: [{ id: 'guest' }] },
    triageSets: [{ id: 's', stage: 'mission', scoringProfile: 'analyst', outcome: { setGlobalPrefix: 'triage_', passPercent: 60 }, messages, ...setExtra }]
  }
});
const mine = (out, re) => out.filter((s) => /verdictHints/.test(s) && re.test(s));
const errors = (out) => mine(out, /^❌/);
const warns = (out) => mine(out, /^⚠/);

test('a valid verdictHints passes', { skip }, () => {
  for (const vh of [{}, { mode: 'layer' }, { mode: 'always', afterMs: 0 }, { afterMs: 3000 }, { mode: 'off' }, { afterMs: 5000, afterWrong: false }, { mode: 'layer', afterMs: 120000 }]) {
    const out = lintJson(base({ verdictHints: vh }));
    assert.deepEqual(errors(out), [], JSON.stringify(vh));
    assert.deepEqual(warns(out), [], JSON.stringify(vh));
  }
});

test('a bad mode is an error', { skip }, () => {
  assert.equal(errors(lintJson(base({ verdictHints: { mode: 'sometimes' } }))).filter((e) => /mode 'sometimes'/.test(e)).length, 1);
});

test('afterMs that is not 0 or an integer from 3000 to 120000 is an error', { skip }, () => {
  for (const ms of [-1, 1, 2999, 120001, 5000.5, '5000', null, true]) {
    assert.equal(errors(lintJson(base({ verdictHints: { afterMs: ms } }))).filter((e) => /afterMs/.test(e)).length, 1, String(ms));
  }
});

test('afterWrong must be a boolean, unknown keys and non-objects are errors', { skip }, () => {
  assert.equal(errors(lintJson(base({ verdictHints: { afterWrong: 'yes' } }))).filter((e) => /afterWrong/.test(e)).length, 1);
  assert.equal(errors(lintJson(base({ verdictHints: { afterwrong: true } }))).filter((e) => /unknown key 'afterwrong'/.test(e)).length, 1);
  for (const v of ['layer', 5, [], null]) {
    assert.equal(errors(lintJson(base({ verdictHints: v }))).filter((e) => /must be an object/.test(e)).length, 1, JSON.stringify(v));
  }
});

test('a voicemail-only set with mode layer or off warns; always and mixed sets do not', { skip }, () => {
  const vms = [voicemail('v1'), voicemail('v2')];
  assert.equal(warns(lintJson(base({ verdictHints: { mode: 'layer' } }, vms))).length, 1);
  assert.equal(warns(lintJson(base({ verdictHints: { mode: 'off' } }, vms))).length, 1);
  assert.equal(warns(lintJson(base({ verdictHints: { mode: 'always' } }, vms))).length, 0);
  assert.equal(warns(lintJson(base({ verdictHints: { mode: 'layer' } }, [voicemail('v1'), email('a')]))).length, 0);
});
