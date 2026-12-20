// m06 blind-playtest fixes (18 Dec): password and badge pointers, wallet figures said once, one name for the
// vault item, the safe-code plaque, the Satoshi detain loop, distinct Irina appeals, credits on a real flag.
// Run with: node --test test/js/m06-blind-1218.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  sc = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m06_follow_the_money/scenario.json.erb'))})
  puts JSON.generate(sc)`;
const r = rubySync(['-e', script], { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout.trim().split('\n').pop());

const objects = [];
(function walk(o) {
  if (Array.isArray(o)) return o.forEach(walk);
  if (o && typeof o === 'object') { if (o.id && o.type && o.name) objects.push(o); Object.values(o).forEach(walk); }
})(sc.rooms);
const obj = (id) => objects.find((o) => o.id === id) || assert.fail(`no object ${id}`);
const allTasks = [];
for (const aim of sc.objectives || []) for (const t of aim.tasks || []) allTasks.push(t);

const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m06_follow_the_money/ink');
const story = (n) => new Story(readFileSync(join(dir, n), 'utf8').replace(/^﻿/, ''));
function runTo(s) { let text = ''; while (s.canContinue) text += s.Continue(); return text; }
const texts = (s) => s.currentChoices.map((c) => c.text);

test('server room password screen shows a hint that points at the checklist and gives no answer', () => {
  const room = sc.rooms.server_room;
  assert.equal(room.showHint, true);
  assert.match(room.passwordHint, /Checklist/);
  assert.ok(!room.passwordHint.includes(room.requires), 'hint does not leak the passphrase');
  assert.ok(!/\d{4}/.test(room.passwordHint), 'no year in the hint');
});

test('wordlist copies keep the most-picked clue and no longer point back at the checklist', () => {
  for (const id of ['m06_password_dictionary', 'relayed_password_dictionary']) {
    assert.match(obj(id).text, /Most-picked first/);
    assert.doesNotMatch(obj(id).text, /Checklist on the checkpoint noticeboard/);
  }
});

test('executive wing reader names the badge and who holds the spare; task names Irina', () => {
  const room = sc.rooms.executive_wing;
  assert.match(room.lockedHint, /executive badge/);
  assert.match(room.lockedHint, /Volkova/);
  const t = allTasks.find((x) => x.taskId === 'take_executive_badge');
  assert.match(t.title, /Irina/);
});

test('daily report keeps the wallet names but not the dollar figures', () => {
  const t = obj('daily_trading_report').text;
  assert.match(t, /1ENTROPY2RansomInc/);
  assert.ok(!/\$\d/.test(t), 'no dollar amounts');
});

test('the flag-4 reward label uses the exact item name', () => {
  const j = JSON.stringify(sc);
  assert.ok(j.includes('"label":"Full estate: Cold Storage Release Authorisations"'));
  assert.ok(obj('executive_safe') && objects.some((o) => o.name === 'Cold Storage Release Authorisations'));
});

test('the safe code has a findable source on the desk, not named in the safe hint', () => {
  const safe = obj('executive_safe');
  assert.ok(obj('supply_clock_plaque').text.includes(safe.requires), 'plaque holds the safe year');
  assert.ok(!safe.observations.includes(safe.requires));
  assert.ok(!safe.observations.includes('desk'), 'safe hint no longer points at the desk');
});

test('credits: Satoshi detained line needs satoshi_detained; a fallback covers the rest', () => {
  const lines = JSON.stringify(sc).match(/\{[^{}]*SATOSHI NAKAMOTO II[^{}]*\}/g).map((s) => JSON.parse(s));
  assert.ok(sc.globalVariables.satoshi_detained === false);
  const det = lines.find((l) => /Detained/.test(l.text));
  assert.match(det.condition, /satoshi_detained/);
  assert.ok(lines.some((l) => /not taken in/.test(l.text) && /!globalVars\.satoshi_detained/.test(l.condition)));
});

test('Satoshi: the detain option disappears once announced and the loop line gives a reason', () => {
  const s = story('m06_satoshi_confrontation.json');
  s.ChoosePathString('arrest_attempt');
  s.variablesState.shown_evidence = true;
  const out = runTo(s);
  assert.match(out, /pre-signed/);
  assert.match(out, /Decide about the money first/);
  assert.ok(s.variablesState.detain_announced === true);
  const detain = texts(s).filter((t) => /I'm detaining you/.test(t));
  assert.equal(detain.length, 0, 'no detain option once announced: ' + texts(s).join(' | '));
});

test('Satoshi: arrest_finale sets satoshi_detained', () => {
  const s = story('m06_satoshi_confrontation.json');
  s.ChoosePathString('arrest_finale');
  const tags = [];
  while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
  assert.ok(tags.includes('set_variable:satoshi_detained=true'), tags.join(','));
});

test('Irina: the three appeals read differently and each gets its own reply', () => {
  const s = story('m06_npc_irina_volkova.json');
  s.variablesState.satoshi_confronted = true;
  s.variablesState.assets_decided = true;
  s.ChoosePathString('reveal_identity');
  runTo(s);
  const labels = texts(s);
  assert.ok(labels.some((t) => /answer for it later/.test(t)));
  assert.ok(labels.some((t) => /in custody/.test(t)));
  const replies = [];
  for (const re of [/built it believing/, /answer for it later/, /in custody/]) {
    const t = story('m06_npc_irina_volkova.json');
    t.variablesState.satoshi_confronted = true;
    t.variablesState.assets_decided = true;
    t.ChoosePathString('reveal_identity');
    runTo(t);
    t.ChooseChoiceIndex(t.currentChoices.findIndex((c) => re.test(c.text)));
    replies.push(runTo(t).split('\n')[0]);
  }
  assert.equal(new Set(replies).size, 3, replies.join(' / '));
});

test('Irina: KO route says Satoshi is down, not in custody', () => {
  const s = story('m06_npc_irina_volkova.json');
  s.variablesState.satoshi_confronted = true;
  s.variablesState.satoshi_ko = true;
  s.variablesState.assets_decided = true;
  s.ChoosePathString('reveal_identity');
  runTo(s);
  const labels = texts(s);
  assert.ok(labels.some((t) => /out cold in his office/.test(t)), labels.join(' | '));
  assert.ok(!labels.some((t) => /in custody/.test(t)), labels.join(' | '));
  s.ChooseChoiceIndex(s.currentChoices.findIndex((c) => /out cold in his office/.test(c.text)));
  const reply = runTo(s);
  assert.match(reply, /He's out cold/);
  assert.doesNotMatch(reply, /They've taken him|The police have him|in custody/);
});

test('Irina: the mixer refusal prints once when recruitment_decision is re-entered', () => {
  const s = story('m06_npc_irina_volkova.json');
  s.variablesState.satoshi_confronted = true;
  s.variablesState.assets_decided = true;
  s.variablesState.shown_architects_fund = true;
  s.ChoosePathString('recruitment_decision');
  const first = runTo(s);
  assert.match(first, /They've taken him, and I'm left holding his mixer/);
  s.ChooseChoiceIndex(s.currentChoices.findIndex((c) => /Think about it/.test(c.text)));
  runTo(s);
  s.ChoosePathString('recruitment_decision');
  const second = runTo(s);
  assert.doesNotMatch(second, /They've taken him, and I'm left holding his mixer/);
});

test('Dani: the suspicions chat adds the summer holds and keeps the task tag', () => {
  const s = story('m06_npc_trader.json');
  s.ChoosePathString('trader_suspicions');
  const tags = [];
  let out = '';
  while (s.canContinue) { out += s.Continue(); tags.push(...(s.currentTags || [])); }
  assert.match(out, /holds on the big ones/);
  assert.ok(tags.some((t) => /complete_task:question_the_trader/.test(t)));
});

test('debrief: left-Satoshi route hears the Architect has other exchanges', () => {
  const s = story('m06_closing_debrief.json');
  s.variablesState.satoshi_detained = false;
  s.variablesState.satoshi_ko = false;
  s.ChoosePathString('satoshi_left_aftermath');
  runTo(s);
  s.ChooseChoiceIndex(0);
  const out = runTo(s);
  assert.match(out, /The Architect has other exchanges/);
  assert.doesNotMatch(out, /Architect keeps spares/);
});

test('debrief: arrest route does not repeat the left-route Architect line', () => {
  const s = story('m06_closing_debrief.json');
  s.variablesState.satoshi_detained = true;
  s.variablesState.satoshi_ko = false;
  s.ChoosePathString('satoshi_aftermath');
  const out = runTo(s);
  assert.doesNotMatch(out, /The Architect has other exchanges/);
});

test('HaX no longer repeats the dollar figures after reading the note', () => {
  const s = story('m06_phone_agent_0x99.json');
  s.ChoosePathString('on_blockchain_discovered');
  const out = runTo(s);
  assert.ok(!/\$\d/.test(out), out);
});
