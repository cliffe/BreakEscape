// ca19 train A: the awareness validator rules for the per-beat reveal sandbox
// (awarenessEpisode.mistake.reveal "perBeat": marks, reasons, several safe options, one approvedRoute).
// Built by mutating test/js/fixtures/social_awareness/clean_mistake.json.
// Run with: node --test test/js/validator-social-sandbox-reveal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fx = (n) => JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness', n), 'utf8'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function lint(json) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'], imports: json['importGlobals'])
    puts JSON.generate(ValidateSocial::Awareness.check(ctx))`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
function schemaRun(list) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    JSON::Validator.use_multi_json = false
    out = JSON.parse($stdin.read).map do |j|
      social, other = ValidateSocial.split_schema_errors(validate_json(j, ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
      { social: social, other: other }
    end
    puts JSON.generate(out)`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(list), maxBuffer: 64 << 20 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const hits = (arr, re) => arr.filter((s) => re.test(s)).length;
const expectIn = (arr, re, n = 1) => assert.equal(hits(arr, re), n, `${re}: ${hits(arr, re)} hit(s)\n${arr.join('\n')}`);
const ep = (j) => j.social.awarenessEpisode;
const beatsOf = (j) => ep(j).mistake.beats;

// clean_mistake.json turned into a reveal episode: beat 1 has an open pick, a shut approved route and a
// second shut option (not approved); beat 2 has an open pick, a half-shut pick and a shut approved route.
// Labels are given distinct lengths so the "approved is longest" warning stays quiet.
function mk() {
  const j = fx('clean_mistake.json');
  const m = ep(j).mistake;
  m.reveal = 'perBeat';
  const [b1, b2] = m.beats;
  b1.options = [
    { id: 'send_wrong_sam', label: 'Send it to the first Sam at once', safe: false, mark: 'open', why: 'The first Sam may not be the one in Payroll, and the sheet has gone.' },
    { id: 'check_then_send', label: 'Check, then send', safe: true, mark: 'shut', approvedRoute: true, why: 'You check the address before it leaves.' },
    { id: 'ask_shauna', label: 'Ask Shauna which Sam she means', safe: true, mark: 'shut', why: 'The sender confirms who it is for.' }
  ];
  b2.options = [
    { id: 'use_app', label: 'Use the free app for everyone', safe: false, mark: 'open', why: 'The rota sits on a service nobody vetted.' },
    { id: 'try_app', label: 'Try the app on your own rota only', safe: false, mark: 'partly', why: 'Less is exposed, but it is still an unvetted service.' },
    { id: 'ask_it', label: 'Ask IT', safe: true, mark: 'shut', approvedRoute: true, why: 'IT can give the team a space that is looked after.' }
  ];
  return j;
}

test('a clean reveal episode gives no issues', { skip }, () => {
  assert.deepEqual(lint(mk()), []);
});

test('reveal: an option without why is an error', { skip }, () => {
  const j = mk();
  delete beatsOf(j)[0].options[0].why;
  expectIn(lint(j), /options\[0\]\.why is empty or missing/);
});

test('reveal: an option without a valid mark is an error', { skip }, () => {
  const j = mk();
  beatsOf(j)[0].options[0].mark = 'ajar';
  expectIn(lint(j), /options\[0\]\.mark is "ajar"/);
});

test('reveal: safe true with a mark other than shut is an error', { skip }, () => {
  const j = mk();
  beatsOf(j)[0].options[2].mark = 'partly';
  expectIn(lint(j), /safe is true if and only if the mark is shut/);
});

test('reveal: safe false with mark shut is an error', { skip }, () => {
  const j = mk();
  beatsOf(j)[0].options[0].mark = 'shut';
  expectIn(lint(j), /safe is true if and only if the mark is shut/);
});

test('reveal: two safe options and no approvedRoute is an error', { skip }, () => {
  const j = mk();
  delete beatsOf(j)[0].options[1].approvedRoute;
  expectIn(lint(j), /0 options marked approvedRoute; with reveal exactly one/);
});

test('reveal: two approvedRoute options is an error', { skip }, () => {
  const j = mk();
  beatsOf(j)[0].options[2].approvedRoute = true;
  expectIn(lint(j), /2 options marked approvedRoute; with reveal exactly one/);
});

test('reveal: a beat with no safe option is an error', { skip }, () => {
  const j = mk();
  for (const o of beatsOf(j)[0].options) { o.safe = false; o.mark = 'open'; delete o.approvedRoute; }
  const out = lint(j);
  expectIn(out, /no option with safe: true; with reveal at least one/);
});

test('reveal: an episode with no partly mark is an error', { skip }, () => {
  const j = mk();
  beatsOf(j)[1].options[1].mark = 'open';
  expectIn(lint(j), /no option has mark: partly/);
});

test('reveal: a duplicate option label within a beat is an error', { skip }, () => {
  const j = mk();
  beatsOf(j)[0].options[2].label = beatsOf(j)[0].options[1].label;
  expectIn(lint(j), /repeats an option label/);
});

test('reveal: a reveal value other than perBeat is an error', { skip }, () => {
  const j = mk();
  ep(j).mistake.reveal = 'always';
  expectIn(lint(j), /mistake\.reveal is "always"; the only value is "perBeat"/);
});

test('reveal: the approved option being the longest label in most beats is a warning', { skip }, () => {
  const j = mk();
  beatsOf(j)[0].options[1].label = 'Check the address carefully, then send it on';
  beatsOf(j)[1].options[2].label = 'Ask IT for a team space that someone looks after';
  const out = lint(j);
  expectIn(out, /approved option has the longest label in 2 of 2 beats/);
  // the same labels, reordered by length, give no warning
  const k = mk();
  assert.equal(hits(lint(k), /longest label/), 0);
});

test('reveal off still needs exactly one safe option per beat', { skip }, () => {
  const j = fx('clean_mistake.json');
  assert.deepEqual(lint(j), []);
  beatsOf(j)[0].options.push({ id: 'second_safe', label: 'Another safe option', safe: true });
  expectIn(lint(j), /has 2 options with safe: true; it must have exactly one/);
});

test('schema: reveal, mark and why are accepted; an unknown mark is rejected', { skip }, () => {
  const good = mk();
  const bad = mk();
  beatsOf(bad)[0].options[0].mark = 'ajar';
  const [g, b] = schemaRun([good, bad]);
  assert.equal(g.social.filter((s) => /mistake/.test(s)).length, 0, g.social.join('\n'));
  assert.ok(b.social.some((s) => /mark/.test(s)) || b.other.some((s) => /mark/.test(s)), 'unknown mark rejected');
});
