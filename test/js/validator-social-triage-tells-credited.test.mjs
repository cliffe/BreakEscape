// CA0 R2 n2: scoring.tellsCreditedByVerdict must be an array of non-empty kind names
// (scripts/validate_social/triage.rb, and scripts/scenario-schema.json). A boolean, string or
// array holding a non-string is an error; a list of kinds is clean.
// Run with: node --test test/js/validator-social-triage-tells-credited.test.mjs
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
      id: 's', stage: 'mission', scoringProfile: 'analyst', outcome: { setGlobalPrefix: 'triage_', passPercent: 60 }, scoring,
      messages: [email('a', { isPhish: true, flags: ['senderTrust'], perFlagNote: { senderTrust: 'n' } }), email('b', { isPhish: false, flags: [], whyFine: { default: 'fine' } })]
    }]
  }
});
const hits = (out) => out.filter((s) => s.startsWith('❌') && /tellsCreditedByVerdict/.test(s));

test('a list of kind names is accepted', { skip }, () => {
  assert.deepEqual(hits(lintJson(withScoring({ tellsCreditedByVerdict: ['push'] }))), []);
});

test('a non-array or non-string-list value is rejected: true, "push", {}, [1], [""]', { skip }, () => {
  for (const bad of [true, false, 'push', {}, [1], ['']]) {
    assert.equal(hits(lintJson(withScoring({ tellsCreditedByVerdict: bad }))).length, 1, JSON.stringify(bad));
  }
});

test('the JSON schema types it as an array of non-empty strings', () => {
  const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
  const find = (o) => {
    if (!o || typeof o !== 'object') return null;
    if (o.tellsCreditedByVerdict) return o.tellsCreditedByVerdict;
    for (const v of Object.values(o)) { const r = find(v); if (r) return r; }
    return null;
  };
  const def = find(schema);
  assert.ok(def, 'schema declares tellsCreditedByVerdict');
  assert.equal(def.type, 'array');
  assert.equal(def.items.type, 'string');
});
