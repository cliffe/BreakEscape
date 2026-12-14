// aw4 (FUN_DECISIONS): one rule of thumb, identical in every awareness shell's debrief
// (social.awareness.ruleOfThumb, shown above the Monday card by debrief-view.js). The four shell
// generators read it from awareness_deploy.py; the seven full episodes carry the same literal by
// hand. This test is the single guard that every registered shell still agrees, so a change to the
// text must be made in both places or this fails.
//
// ENG-09d: the shells are registered below, not just counted. A new full episode adds ONE line to
// FULL_EPISODES (its defend-only twin is derived: <dir>_defend), and a new check role adds one to
// CHECK_ROLES (four shells: pre/post x ab/ba). A shell on disk that is not registered, or a
// registered one that is missing, fails with its name, so a new shell cannot drop out of this guard.
// Run with: node --test test/js/social-awareness-rule-of-thumb.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const scenarios = join(root, 'scenarios');

const shells = readdirSync(scenarios, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^ca(\d{2}|_pre|_post|_annual)_/.test(d.name))
  .map((d) => d.name)
  .sort();

// The registry. One line per full episode; the defend-only twin is derived.
const FULL_EPISODES = [
  'ca01_invoice_fraud',
  'ca02_cv_lures',
  'ca03_helpdesk_reset',
  'ca04_exec_whaling',
  'ca05_signin_pages',
  'ca06_texts_and_qr',
  'ca07_voice_ceo',
  'ca08_after_the_click',
  'ca09_passwords',
  'ca10_downloads_and_fake_checks',
  'ca11_misdirected_data',
  'ca13_ai_assistant',
  'ca12_visitor_tailgater',
  'ca14_social_media',
  'ca15_shadow_it',
  'ca16_insider_risk',
  'ca19_malware_and_updates',
  'ca20_remote_and_mobile_working',
  'ca18_credential_attacks_at_scale',
];
// One line per check role; each is four shells (pre and post, each in ab and ba order).
const CHECK_ROLES = [
  'data_conduct',
  'executive',
  'finance',
  'general_v2',
  'helpdesk',
  'hr',
  'mobile',
];
// Single shells that are neither a full episode nor a check role (no defend twin, no pre/post pair),
// such as the core_17 annual edition. One line per shell, the folder name as it is.
const STANDALONE_SHELLS = [
  'ca00_first_play',
  'ca_annual_2027_defend',
  // E17 ships one shell and no full twin: a full-variant episode (play stage before the flip) that keeps its _defend id by a named validator exception, listed in both courses.
  'ca17_acceptable_use_defend',
];
// Named exceptions to the shared rule: the lesson is not an incoming message, so the habit box says
// the episode's own habit (awareness_deploy.py AWARENESS_RULE_OF_THUMB_OVERRIDES). Both ids carry the
// same text, which must name the episode's topic.
const RULE_OVERRIDES = {
  ca10_downloads_and_fake_checks: /paste a command, run a file you did not ask for, or ring a number, treat it as an attack, even on a site you use every week/,
  ca10_downloads_and_fake_checks_defend: /paste a command, run a file you did not ask for, or ring a number, treat it as an attack, even on a site you use every week/,
  ca15_shadow_it: /IT hasn't approved/,
  ca15_shadow_it_defend: /IT hasn't approved/,
  ca19_malware_and_updates: /restart the same day/,
  ca19_malware_and_updates_defend: /restart the same day/,
  ca17_acceptable_use_defend: /ask the service desk first/,
  ca12_visitor_tailgater: /waits at the desk while you call their host/,
  ca12_visitor_tailgater_defend: /waits at the desk while you call their host/,
};
const registered = [
  ...FULL_EPISODES,
  ...FULL_EPISODES.map((d) => `${d}_defend`),
  ...CHECK_ROLES.flatMap((r) => ['pre', 'post'].flatMap((st) => ['ab', 'ba'].map((o) => `ca_${st}_${r}_${o}`))),
  ...STANDALONE_SHELLS,
].sort();

test('the registered awareness shells are exactly the shells on disk (ENG-09d)', () => {
  assert.equal(registered.length, new Set(registered).size, 'a shell is registered twice');
  assert.equal(registered.length, 2 * FULL_EPISODES.length + 4 * CHECK_ROLES.length + STANDALONE_SHELLS.length);
  const extra = shells.filter((d) => !registered.includes(d));
  const missing = registered.filter((d) => !shells.includes(d));
  assert.deepEqual(extra, [], `awareness shell(s) on disk that this guard does not register (add to FULL_EPISODES, CHECK_ROLES or STANDALONE_SHELLS): ${extra.join(', ')}`);
  assert.deepEqual(missing, [], `registered shell(s) with no folder under scenarios/: ${missing.join(', ')}`);
});

test(`every awareness shell (${registered.length}) carries social.awareness.ruleOfThumb`, () => {
  assert.equal(shells.length, registered.length, `expected ${registered.length} awareness shells, found ${shells.length}`);
  const seen = new Set();
  const overridesByTopic = new Map();
  for (const name of registered) {
    const j = JSON.parse(readFileSync(join(scenarios, name, 'scenario.json.erb'), 'utf8'));
    const rule = j?.social?.awareness?.ruleOfThumb;
    assert.ok(rule && typeof rule.text === 'string' && rule.text.trim().length > 0,
      `${name}: social.awareness.ruleOfThumb.text is missing or empty`);
    if (RULE_OVERRIDES[name]) {
      assert.match(rule.text, RULE_OVERRIDES[name], `${name}: its own rule of thumb is not about its topic`);
      const topic = RULE_OVERRIDES[name].source;
      if (!overridesByTopic.has(topic)) overridesByTopic.set(topic, new Set());
      overridesByTopic.get(topic).add(JSON.stringify(rule));
      continue;
    }
    seen.add(JSON.stringify(rule));
  }
  for (const [topic, texts] of overridesByTopic) {
    assert.equal(texts.size, 1, `the override shells for /${topic}/ must carry one identical text`);
  }
  assert.equal(seen.size, 1, `the rule of thumb is not identical across shells: ${[...seen].map((t) => t.slice(0, 50)).join(' | ')}`);
});
