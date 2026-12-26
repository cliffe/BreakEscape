// truth.fairToNotice checks in scripts/validate_social/triage.rb. Called in-process, fixtures inline.
// Run with: node test/js/validator-social-triage-fair-to-notice.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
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
const phish = (fair) => email('b', { isPhish: true, flags: ['senderTrust'], flagAlternatives: [['senderTrust', 'senderAuth']],
  perFlagNote: { senderTrust: 'n', senderAuth: 'n' }, fairToNotice: fair });
const real = (fair) => email('a', { isPhish: false, flags: [], whyFine: { default: 'fine' }, fairToNotice: fair });
const base = (messages, scoring = { choiceBands: true, falseClaimsCost: true }) => ({
  globalVariables: { triage_percent: 0, triage_reportRate: 0, triage_done: false, triage_pass: false },
  rooms: { r: { objects: [{ type: 'triage-workstation', id: 'ws', minigameData: { triageSetId: 's' } }] } },
  social: {
    mailClient: { accounts: [{ id: 'guest' }] },
    triageSets: [{ id: 's', stage: 'mission', scoringProfile: 'awareness', scoring, outcome: { setGlobalPrefix: 'triage_', passPercent: 60 }, messages }]
  }
});
const fairIssues = (messages, ...scoring) => lintJson(base(messages, ...scoring)).filter((s) => s.includes('fairToNotice'));
const oneError = (messages, re) => {
  const out = fairIssues(messages);
  assert.equal(out.length, 1, out.join('\n'));
  assert.ok(out[0].startsWith('❌'), out[0]);
  assert.match(out[0], re);
};

test('a line for an offered, unscored reason passes, on a genuine item and on a phish', { skip }, () => {
  assert.deepEqual(fairIssues([real({ senderAuth: 'True, and harmless.' }), phish({ urgencyCalibrated: 'True, but mild.' })]), []);
});

test('fairToNotice that is not an object is an error', { skip }, () => {
  for (const bad of ['A line.', ['senderAuth'], null]) oneError([real(bad), phish({})], /must be an object/);
});

test('a blank line, or one that is not a string, is an error', { skip }, () => {
  for (const bad of ['', '   ', 7]) oneError([real({ senderAuth: bad }), phish({})], /non-blank string/);
});

test('a scored id is an error: truth.flags and a flagAlternatives member', { skip }, () => {
  oneError([real({}), phish({ senderTrust: 'x' })], /scored signs/);
  oneError([real({}), phish({ senderAuth: 'x' })], /scored signs/);
});

test('an id the message does not offer is an error', { skip }, () => {
  oneError([real({ reply_to_differs: 'x' }), phish({})], /not a tick this item offers/);
  oneError([real({ no_such_reason: 'x' }), phish({})], /not a tick this item offers/);
});

test('fairToNotice on a set without the choice bands is an error: the tick would still cost marks', { skip }, () => {
  for (const scoring of [{ falseClaimsCost: true }, { choiceBands: false, falseClaimsCost: true }]) {
    const out = fairIssues([real({ senderAuth: 'True, and harmless.' }), phish()], scoring);
    assert.equal(out.length, 1, out.join('\n'));
    assert.ok(out[0].startsWith('❌') && /needs scoring\.choiceBands/.test(out[0]), out[0]);
  }
});

const noteIssues = (patch) => lintJson(base([real(), { ...phish(), truth: { ...phish().truth, ...patch } }])).filter((s) => s.includes('perFlagNote'));

test('perFlagNote of a grouped sign: unused in an ordinary group, needed when the signs are separate', { skip }, () => {
  const only = { senderTrust: 'n' };
  assert.match(noteIssues({}).join('\n'), /perFlagNote\.senderAuth has no matching truth\.flags entry/);
  assert.deepEqual(noteIssues({ alternativesAreSeparateSigns: true }), []);
  assert.deepEqual(noteIssues({ perFlagNote: only }), []);
  const out = noteIssues({ alternativesAreSeparateSigns: true, perFlagNote: only });
  assert.equal(out.length, 1, out.join('\n'));
  assert.ok(out[0].startsWith('❌') && /senderAuth is missing or empty/.test(out[0]), out[0]);
});

test('fairToNotice on an analyst set is an error: the game ignores the bands there', { skip }, () => {
  const json = base([real({ senderAuth: 'True, and harmless.' }), phish()]);
  json.social.triageSets[0].scoringProfile = 'analyst';
  const out = lintJson(json).filter((s) => s.includes('fairToNotice'));
  assert.equal(out.length, 1, out.join('\n'));
  assert.match(out[0], /on an awareness set/);
});

test('a group with no scored sign asks for no notes: only its own error shows', { skip }, () => {
  const patch = { alternativesAreSeparateSigns: true, flagAlternatives: [['senderTrust', 'senderAuth'], ['urgencyCalibrated', 'linkBelievable']] };
  assert.deepEqual(noteIssues(patch).filter((s) => /urgencyCalibrated|linkBelievable/.test(s)), []);
});
