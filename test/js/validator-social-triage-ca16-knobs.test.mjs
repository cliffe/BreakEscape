// ca16 knobs: truth.rightCall, truth.tellsLabel, resultCopy.stoppedNotReported:
// scripts/validate_social/triage.rb. Called in-process. Fixtures inline.
// Run with: node --test test/js/validator-social-triage-ca16-knobs.test.mjs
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

const email = (id, truth) => ({
  id, from: { name: 'A', address: 'a@x.example' }, to: 'guest@x.example', subject: 's', time: '09:00', body: 'Body',
  links: [], attachments: [], auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' }, truth
});
const phishTruth = (extra = {}) => ({ isPhish: true, flags: ['senderTrust'], perFlagNote: { senderTrust: 'n' }, ...extra });
const realTruth = (extra = {}) => ({ isPhish: false, flags: [], whyFine: { default: 'fine' }, ...extra });

const base = (messages, setExtra = {}) => ({
  globalVariables: { triage_percent: 0, triage_reportRate: 0, triage_done: false, triage_pass: false },
  rooms: { r: { objects: [{ type: 'triage-workstation', id: 'ws', minigameData: { triageSetId: 's' } }] } },
  social: {
    mailClient: { accounts: [{ id: 'guest' }] },
    triageSets: [{ id: 's', stage: 'mission', scoringProfile: 'analyst', outcome: { setGlobalPrefix: 'triage_', passPercent: 60 }, messages, ...setExtra }]
  }
});
const errors = (out) => out.filter((s) => s.startsWith('❌'));
const warns = (out) => out.filter((s) => s.startsWith('⚠'));

test('rightCall, tellsLabel and stoppedNotReported are accepted, on real and phish items', { skip }, () => {
  const out = lintJson(base([email('a', realTruth({ rightCall: 'Replying was right.', tellsLabel: 'What to notice:' })),
    email('b', phishTruth({ rightCall: 'Report it.', tellsLabel: 'What gave them away:' }))], { resultCopy: { stoppedNotReported: '{n} stopped, not reported.' } }));
  assert.deepEqual(errors(out).filter((e) => /rightCall|tellsLabel|stoppedNotReported/.test(e)), []);
  assert.deepEqual(warns(out).filter((e) => /rightCall|tellsLabel|stoppedNotReported/.test(e)), []);
});

test('an empty rightCall or tellsLabel is an error', { skip }, () => {
  const out = lintJson(base([email('a', realTruth({ rightCall: ' ', tellsLabel: '' })), email('b', phishTruth())]));
  assert.equal(errors(out).filter((e) => /rightCall is empty/.test(e)).length, 1);
  assert.equal(errors(out).filter((e) => /tellsLabel is empty/.test(e)).length, 1);
});

test('stoppedNotReported: empty is an error, no {n} is a warning', { skip }, () => {
  const msgs = [email('a', realTruth()), email('b', phishTruth())];
  assert.equal(errors(lintJson(base(msgs, { resultCopy: { stoppedNotReported: ' ' } }))).filter((e) => /stoppedNotReported is empty/.test(e)).length, 1);
  assert.equal(warns(lintJson(base(msgs, { resultCopy: { stoppedNotReported: 'Some were deleted.' } }))).filter((e) => /stoppedNotReported has no \{n\}/.test(e)).length, 1);
});
