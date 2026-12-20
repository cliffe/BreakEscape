// P7-Z2: scripts/validate_social/triage.rb voicemail audio.voiceId rule. The id must name a room object
// web-page states (none, fakeCheck, fakeUpdate, downloadBar, browserWarning) and optional for the
// chrome/overlay states (relaunchBar, fullScreenAlarm, extensionPermission); an unknown state is
// rejected. Called in-process. Fixtures inline.
// Run with: node --test test/js/validator-social-triage-page-states.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
  test('ruby is available (required under CI)', () => {
    assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
  });
}

function lintJson(json, repoRoot = '.') {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    ctx = ValidateSocial::Context.new(json: json, repo_root: ${JSON.stringify(repoRoot)}, social: json['social'], imports: nil)
    puts JSON.generate(ValidateSocial::Triage.check(ctx))`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

const email = (id, phish, flags = []) => ({
  id, from: { name: 'A', address: 'a@x.example' }, to: 'guest@x.example', subject: 's', time: '09:00', body: 'Body',
  links: [], attachments: [], auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
  truth: phish
    ? { isPhish: true, flags, perFlagNote: Object.fromEntries(flags.map((f) => [f, 'n'])) }
    : { isPhish: false, flags: [], whyFine: { default: 'fine' } }
});


const vm = (voiceId) => ({
  id: 'vm', kind: 'voicemail', from: { name: 'Caller' }, time: '09:00', duration: '0:10',
  audio: voiceId === undefined ? { clipId: 'C' } : { clipId: 'C', voiceId },
  transcript: [{ who: 'Caller', text: 'Hello there.' }, { who: 'Caller', text: ' Call me back. ' }],
  truth: { isPhish: false, flags: [], whyFine: { default: 'fine' } }
});

const base = (voiceId, objects = []) => ({
  globalVariables: { triage_percent: 0, triage_reportRate: 0, triage_complete: false, triage_pass: false },
  rooms: { r: { objects: [{ type: 'triage-workstation', id: 'ws', minigameData: { triageSetId: 's' } }, ...objects] } },
  social: {
    mailClient: { accounts: [{ id: 'guest' }] },
    triageSets: [{
      id: 's', stage: 'mission', scoringProfile: 'analyst', outcome: { setGlobalPrefix: 'triage_', passPercent: 60 },
      messages: [email('a', false), email('b', true, ['senderTrust']), vm(voiceId)]
    }]
  }
});

const errors = (out) => out.filter((s) => s.startsWith('\u274c'));
const good = { type: 'notes', id: 'vo', takeable: false, interactable: false, revealOnGlobal: 'vm_never', voice: 'Hello there. Call me back.', ttsVoice: { name: 'Charon', style: 's', language: 'en-GB' } };
const warnings = (out) => out.filter((s) => s.startsWith('\u26a0') && /voice object/.test(s));

test('voiceId naming a hidden object with the joined transcript and a ttsVoice is accepted', { skip }, () => {
  assert.deepEqual(errors(lintJson(base('vo', [good]))), []);
});

test('no voiceId stays valid (a transcript-only card)', { skip }, () => {
  assert.deepEqual(errors(lintJson(base(undefined))), []);
});

test('voiceId naming no object is an error', { skip }, () => {
  assert.match(errors(lintJson(base('vo', [])))[0] || '', /not the id of any room object/);
});

test('voiceId naming an object without voice or ttsVoice is an error', { skip }, () => {
  assert.match(errors(lintJson(base('vo', [{ type: 'notes', id: 'vo', voice: 'Hello there. Call me back.' }])))[0] || '', /string `voice` and a `ttsVoice`/);
  assert.match(errors(lintJson(base('vo', [{ ...good, voice: undefined }])))[0] || '', /string `voice` and a `ttsVoice`/);
});

test('R5 m1: a ttsVoice without a non-empty name or style (or a blank language) is an error', { skip }, () => {
  for (const tv of [{}, { style: 's', language: 'en-GB' }, { name: ' ', style: 's' }, { name: 'Charon' }, { name: 'Charon', style: 's', language: '' }]) {
    assert.match(errors(lintJson(base('vo', [{ ...good, ttsVoice: tv }])))[0] || '', /string `voice` and a `ttsVoice`/, JSON.stringify(tv));
  }
  assert.deepEqual(errors(lintJson(base('vo', [{ ...good, ttsVoice: { name: 'Charon', style: 's' } }]))), []);
});

test('voiceId whose object voice differs from the joined transcript is an error', { skip }, () => {
  assert.match(errors(lintJson(base('vo', [{ ...good, voice: 'Hello there.  Call me back.' }])))[0] || '', /must equal the transcript lines joined by one space/);
});

test('an empty or non-string voiceId is an error', { skip }, () => {
  assert.match(errors(lintJson(base('', [good])))[0] || '', /non-empty string/);
  assert.match(errors(lintJson(base(7, [good])))[0] || '', /non-empty string/);
});

test('a voice object that is not hidden draws warnings; a long voice is an error', { skip }, () => {
  assert.deepEqual(warnings(lintJson(base('vo', [good]))), []);
  const bare = { ...good, interactable: undefined, takeable: undefined, revealOnGlobal: undefined };
  const w = warnings(lintJson(base('vo', [bare]))).join('\n');
  assert.match(w, /interactable: false/);
  assert.match(w, /takeable: false/);
  assert.match(w, /no `revealOnGlobal`/);
  const settable = base('vo', [good]);
  settable.rooms.r.objects.push({ type: 'phone', id: 'p', setGlobal: { vm_never: true } });
  assert.match(warnings(lintJson(settable)).join('\n'), /is set somewhere/);
  const long = 'Word. '.repeat(200).trim();
  const out = lintJson((() => { const j = base('vo', [{ ...good, voice: long }]); j.social.triageSets[0].messages[2].transcript = [{ who: 'C', text: long }]; return j; })());
  assert.match(errors(out)[0] || '', /refuses more than 1000/);
});

test('an empty transcript row is skipped on both sides (no double space)', { skip }, () => {
  const j = base('vo', [good]);
  j.social.triageSets[0].messages[2].transcript = [{ who: 'C', text: 'Hello there.' }, { who: 'C', text: '  ' }, { who: 'C', text: 'Call me back.' }];
  // The empty row has its own error (a transcript row needs text); the voice rule adds no mismatch on top.
  const out = errors(lintJson(j));
  assert.ok(out.every((e) => !/must equal the transcript lines/.test(e)), out.join('\n'));
});

test('R2 m4: an ink #set_global tag that sets the gate draws the warning', { skip }, () => {
  const repo = mkdtempSync(join(tmpdir(), 'vm-gate-'));
  mkdirSync(join(repo, 'ink'));
  writeFileSync(join(repo, 'ink/story.ink'), '=== start ===\nHello.\n# set_global:vm_never\n#set_global:vm_never:true\n-> END\n');
  const j = base('vo', [good]);
  j.social.characters = { x: { stories: { main: { storyPath: 'ink/story' } } } };
  j.social.someHost = { storyPath: 'ink/story' };
  assert.match(warnings(lintJson(j, repo)).join('\n'), /is set somewhere/);
  const quiet = base('vo', [good]);
  quiet.social.someHost = { storyPath: 'ink/story' };
  writeFileSync(join(repo, 'ink/story.ink'), '=== start ===\nHello.\n-> END\n');
  assert.deepEqual(warnings(lintJson(quiet, repo)), []);
});

test('R3 m-2: the spaced ink tag form sets the gate; a longer name with the same start does not', { skip }, () => {
  const repo = mkdtempSync(join(tmpdir(), 'vm-gate-sp-'));
  mkdirSync(join(repo, 'ink'));
  const j = base('vo', [good]);
  j.social.someHost = { storyPath: 'ink/story' };
  writeFileSync(join(repo, 'ink/story.ink'), '=== start ===\nHello. # set_global:vm_never\n-> END\n');
  assert.match(warnings(lintJson(j, repo)).join('\n'), /is set somewhere/);
  writeFileSync(join(repo, 'ink/story.ink'), '=== start ===\nHello. #set_global:vm_never_other:true\n-> END\n');
  assert.deepEqual(warnings(lintJson(j, repo)), []);
});

test('R2 m4: a gate that starts true warns; an unrelated string equal to the name does not', { skip }, () => {
  const on = base('vo', [good]);
  on.globalVariables.vm_never = true;
  assert.match(warnings(lintJson(on)).join('\n'), /starts true/);
  const off = base('vo', [good]);
  off.globalVariables.vm_never = false;
  assert.deepEqual(warnings(lintJson(off)), []);
  const lookalike = base('vo', [good, { type: 'notes', id: 'vm_never', name: 'vm_never', description: 'vm_never' }]);
  lookalike.globalVariables.vm_never = false;
  assert.deepEqual(warnings(lintJson(lookalike)), [], 'ids, names and text equal to the global are not setters');
});

test('R2 nit: the validator trims transcript lines like JavaScript (NBSP and BOM)', { skip }, () => {
  const j = base('vo', [good]);
  j.social.triageSets[0].messages[2].transcript = [{ who: 'C', text: '\u00a0Hello there.\ufeff' }, { who: 'C', text: '\u00a0Call me back.\u00a0' }];
  assert.deepEqual(errors(lintJson(j)), []);
});
