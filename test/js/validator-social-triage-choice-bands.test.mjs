// Cyber Aware marks rules: scoring.choiceBands must be a boolean, and switching it on without
// scoring.falseClaimsCost: true is a warning (scripts/validate_social/triage.rb, scenario-schema.json).
// Run with: node test/js/validator-social-triage-choice-bands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
const withScoring = (scoring) => ({
  globalVariables: { triage_percent: 0, triage_reportRate: 0, triage_done: false, triage_pass: false },
  rooms: { r: { objects: [{ type: 'triage-workstation', id: 'ws', minigameData: { triageSetId: 's' } }] } },
  social: {
    mailClient: { accounts: [{ id: 'guest' }] },
    triageSets: [{
      id: 's', stage: 'mission', scoringProfile: 'awareness', outcome: { setGlobalPrefix: 'triage_', passPercent: 60 }, scoring,
      messages: [email('a', { isPhish: true, flags: ['senderTrust'], perFlagNote: { senderTrust: 'n' } }), email('b', { isPhish: false, flags: [], whyFine: { default: 'fine' } })]
    }]
  }
});
const errs = (out) => out.filter((s) => s.startsWith('❌') && /choiceBands/.test(s));
const warns = (out) => out.filter((s) => !s.startsWith('❌') && /choiceBands/.test(s));

test('choiceBands with falseClaimsCost is clean', { skip }, () => {
  const out = lintJson(withScoring({ choiceBands: true, falseClaimsCost: true }));
  assert.deepEqual([...errs(out), ...warns(out)], []);
});

test('choiceBands false, or absent, says nothing', { skip }, () => {
  for (const sc of [{ choiceBands: false }, { falseClaimsCost: true }]) {
    const out = lintJson(withScoring(sc));
    assert.deepEqual([...errs(out), ...warns(out)], [], JSON.stringify(sc));
  }
});

test('choiceBands on without falseClaimsCost warns once', { skip }, () => {
  for (const sc of [{ choiceBands: true }, { choiceBands: true, falseClaimsCost: false }]) {
    const out = lintJson(withScoring(sc));
    assert.deepEqual(errs(out), [], JSON.stringify(sc));
    assert.equal(warns(out).length, 1, JSON.stringify(sc));
    assert.match(warns(out)[0], /falseClaimsCost/);
  }
});

test('a non-boolean choiceBands is an error', { skip }, () => {
  for (const bad of ['yes', 1, {}, []]) assert.equal(errs(lintJson(withScoring({ choiceBands: bad, falseClaimsCost: true }))).length, 1, JSON.stringify(bad));
});

test('the JSON schema types choiceBands as a boolean', () => {
  const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
  const find = (o) => {
    if (!o || typeof o !== 'object') return null;
    if (o.choiceBands) return o.choiceBands;
    for (const v of Object.values(o)) { const r = find(v); if (r) return r; }
    return null;
  };
  assert.equal(find(schema)?.type, 'boolean');
});
