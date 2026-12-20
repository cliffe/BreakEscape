// caepfix ca17: the validator checks for the shared-desk scene's config (awareness.rb shared_desk_look_checks and
// shared_desk_week_checks): look-round prizes and `relies`, and the week's schema and design invariants.
// Run with: node test/js/validator-social-shared-desk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fx = (n) => JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness', n), 'utf8'));
const week = () => JSON.parse(readFileSync(join(root, 'test/js/fixtures/shared_desk_week_params.json'), 'utf8'));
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
const hits = (arr, re) => arr.filter((s) => re.test(s)).length;
const expectIn = (arr, re, n = 1) => assert.equal(hits(arr, re), n, `${re}: ${hits(arr, re)} hit(s)\n${arr.join('\n')}`);
const ep = (j) => j.social.awarenessEpisode;

const look = () => ({
  layers: [{ id: 'converter', label: 'The converter' }, { id: 'file', label: 'The file' }],
  items: [{ id: 'invoice', kind: 'file', label: 'invoice', look: 'Money.', send: true }, { id: 'photo', kind: 'file', label: 'photo', look: 'A photo.', send: true }],
  prizes: [{ item: 'invoice', lands: true, relies: ['file', 'converter'], summary: 'It got out.' }, { item: 'photo', lands: false, summary: 'Nothing.' }]
});
/** play (look-round) after the flip, defend.practice (week). */
function fixture() {
  const j = fx('clean_mistake.json');
  const e = ep(j);
  e.stages = ['brief', 'mistake', 'flip', 'play', 'defend', 'debrief'];
  e.play = { scene: 'shared-desk', params: look() };
  e.defend = { ...(e.defend || {}), practice: { scene: 'shared-desk', params: week() } };
  j.scenario_id = 'ca99_shared_desk';
  return j;
}
const mutWeek = (fn) => { const j = fixture(); fn(ep(j).defend.practice.params, j); return lint(j); };
const mutLook = (fn) => { const j = fixture(); fn(ep(j).play.params, j); return lint(j); };
const shd = (arr) => arr.filter((s) => /shared-desk|defend\.practice\.params|play\.params\.prizes/.test(s));

test('a clean look-round plus week lints clean for the shared-desk checks', { skip }, () => {
  assert.deepEqual(shd(lint(fixture())), []);
});

test('look-round: prizes name real items, one lands and one does not, relies are layers the week has', { skip }, () => {
  expectIn(mutLook((p) => { p.prizes[0].item = 'ghost'; }), /prizes\[0\]\.item "ghost" is not an item id/);
  expectIn(mutLook((p) => { p.prizes[1].lands = true; }), /at least one prize must not land/);
  expectIn(mutLook((p) => { p.prizes[0].lands = false; }), /at least one prize must land/);
  expectIn(mutLook((p) => { p.prizes = []; }), /prizes must be a non-empty array/);
  expectIn(mutLook((p) => { p.prizes[0].relies = ['file', 'moon']; }), /relies names 'moon', which is not a layer the week has/);
  expectIn(mutLook((p) => { p.prizes[0].relies = 'file'; }), /relies must be an array of layer ids/);
});
test('look-round relies fall back to the look layers when the episode has no week', { skip }, () => {
  const j = fixture();
  delete ep(j).defend.practice;
  assert.deepEqual(shd(lint(j)), []);
  ep(j).play.params.prizes[0].relies = ['moon'];
  expectIn(lint(j), /relies names 'moon', which is not a layer the week has \(converter, file\)/);
});

test('week: keys, mode and text strings', { skip }, () => {
  expectIn(mutWeek((p) => { p.stray = 1; }), /params\.stray is not a known key/);
  expectIn(mutWeek((p) => { p.mode = 'look'; }), /params\.mode must be 'week'/);
  expectIn(mutWeek((p) => { p.runLabel = ''; }), /params\.runLabel is empty or not a string/);
  expectIn(mutWeek((p) => { p.minRuns = 0; }), /minRuns must be a whole number of 1 or more/);
  expectIn(mutWeek((p) => { p.points = ['ok', '']; }), /points must be an array of non-empty strings/);
});

test('week: calls, options, replies', { skip }, () => {
  expectIn(mutWeek((p) => { p.week = []; }), /week must be an array of the week's calls/);
  expectIn(mutWeek((p) => { delete p.week[0].day; }), /week\[0\]\.day is empty or missing/);
  expectIn(mutWeek((p) => { p.week[0].options = p.week[0].options.filter((o) => o.holds); }), /week\[0\] needs at least one option that holds and one that slips|options must/);
  expectIn(mutWeek((p) => { p.week[0].options.forEach((o) => { o.holds = false; delete o.reply; }); }), /week\[0\] needs at least one option that holds and one that slips/);
  expectIn(mutWeek((p) => { p.week[0].options[1].holds = 'yes'; }), /options\[1\]\.holds must be true or false/);
  expectIn(mutWeek((p) => { p.week[0].options[1].reply = ''; }), /options\[1\]\.reply is empty or not a plain string/);
  expectIn(mutWeek((p) => { p.week[0].options[0].reply = 'Desk: no.'; }), /options\[0\]\.reply is on an option that slips/);
  expectIn(mutWeek((p) => { p.week[1].options[2].id = 'install'; }), /week\[1\]\.options ids must be unique/);
  expectIn(mutWeek((p) => { p.week[1].layer = 'protection'; }), /week layers must be unique/);
});

test('week: visits, needs and lines', { skip }, () => {
  expectIn(mutWeek((p) => { p.visits = []; }), /visits must be a non-empty array/);
  expectIn(mutWeek((p) => { p.visits[0].needs = ['converter', ['signin'], ['file', 'screen']]; }), /needs must be a list of layer ids with at most one either-or group/);
  expectIn(mutWeek((p) => { p.visits[0].needs = ['converter', 'moon']; }), /needs names 'moon'/);
  expectIn(mutWeek((p) => { p.visits[1].lines[0].layer = 'moon'; }), /lines\[0\]\.layer "moon" is not a layer the week has/);
  expectIn(mutWeek((p) => { delete p.visits[0].lines[2].passed; }), /lines\[2\]\.passed is empty or missing/);
  expectIn(mutWeek((p) => { p.visits[0].lines.pop(); }), /no line for needed layer 'file'/);
  expectIn(mutWeek((p) => { p.visits[0].lines[0].still = [{ layer: 'moon', text: 'x' }]; }), /lines\[0\]\.still must be an array/);
  expectIn(mutWeek((p) => { p.visits[1].id = 'converter'; }), /visits ids must be unique/);
});

test('week: every layer is needed by a visit', { skip }, () => {
  expectIn(mutWeek((p) => { p.visits[1].needs = [['signin', 'file']]; p.visits[1].lines.shift(); }), /layer 'screen' is needed by no visit/);
});

test('week invariants: no single held call stops everything, no single slip lets anyone in, a safe strip exists', { skip }, () => {
  // The screen becomes a need of the converter visit too: holding the lock alone now stops both.
  expectIn(mutWeek((p) => {
    p.visits[0].needs.push('screen');
    p.visits[0].lines.unshift({ layer: 'screen', open: 'Open.', stopped: 'Locked.' });
  }), /holding only 'screen' stops every visit/);
  // Needs a single layer: one slip completes the visit.
  expectIn(mutWeek((p) => { p.visits[1].needs = ['screen']; p.visits[1].lines = [p.visits[1].lines[0]]; p.visits[1].lines[0].layer = 'screen'; }), /slipping only 'screen' completes visit 'caller'/);
});

test('week finds: kinds, visit ids and at least two fitting sets, counted by held calls', { skip }, () => {
  expectIn(mutWeek((p) => { p.finds[0].test = { kind: 'bothSlipped' }; }), /finds\[0\]\.test must be one of/);
  expectIn(mutWeek((p) => { p.finds[2].test.visit = 'moon'; }), /finds\[2\]\.test\.visit "moon" is not a visit id/);
  expectIn(mutWeek((p) => { p.finds[1].test.held = 'two'; }), /finds\[1\]\.test needs a whole number held/);
  expectIn(mutWeek((p) => { p.finds[1].test.held = 1; }), /finds\[1\] is satisfied by 0 set\(s\) of held calls/);
  expectIn(mutWeek((p) => { p.finds[2].test.slips = 1; }), /finds\[2\] is satisfied by 0 set\(s\)/);
  expectIn(mutWeek((p) => { p.finds[0].near = ''; }), /finds\[0\]\.near is empty or not a string/);
  expectIn(mutWeek((p) => { delete p.finds[0].shown; }), /finds\[0\]\.shown is empty or missing/);
  // Find two with held:3 fits only the sets of three held calls that stop both: many more than two. Fine.
  assert.deepEqual(shd(mutWeek((p) => { p.finds[1].test.held = 3; })), []);
});

test('R1209 keys: option result and short, find near and none (string or zero/one/many), text labels', { skip }, () => {
  assert.deepEqual(shd(lint(fixture())), [], 'the fixture uses short, result and a none object, and lints clean');
  expectIn(mutWeek((p) => { p.week[0].options[0].result = ''; }), /week\[0\]\.options\[0\]\.result is empty or not a plain string/);
  expectIn(mutWeek((p) => { p.week[0].options[0].result = 7; }), /options\[0\]\.result is empty or not a plain string/);
  expectIn(mutWeek((p) => { p.week[0].options[0].short = ''; }), /options\[0\]\.short is empty, not a plain string or longer than 6/);
  expectIn(mutWeek((p) => { p.week[0].options[0].short = 'Far too long a chip'; }), /options\[0\]\.short is empty, not a plain string or longer than 6/);
  expectIn(mutWeek((p) => { p.finds[0].none = 7; }), /finds\[0\]\.none is empty or not a string/);
  expectIn(mutWeek((p) => { p.finds[0].none = ''; }), /finds\[0\]\.none is empty or not a string/);
  expectIn(mutWeek((p) => { p.finds[0].none = { zero: 'Nothing slipped.' }; }), /finds\[0\]\.none\.many is empty or missing/);
  expectIn(mutWeek((p) => { p.finds[0].none = { many: 'Several.', few: 'x' }; }), /finds\[0\]\.none has unknown keys \["few"\]/);
  expectIn(mutWeek((p) => { p.finds[0].none = { many: 'Several.', one: '' }; }), /finds\[0\]\.none\.one is empty or not a string/);
  expectIn(mutWeek((p) => { p.finds[1].near = 7; }), /finds\[1\]\.near is empty or not a string/);
  expectIn(mutWeek((p) => { p.finds[1].near = { many: 'You held {held} calls.' }; }), /finds\[1\]\.near/, 0);
  for (const k of ['rerunLabel', 'findShownLabel', 'findNotShownLabel', 'chipSetLabel', 'chipUnsetLabel', 'replyHeldTag', 'replySlipTag']) {
    expectIn(mutWeek((p) => { p[k] = 7; }), new RegExp(`params\\.${k} is empty or not a string`));
    expectIn(mutWeek((p) => { p[k] = ''; }), new RegExp(`params\\.${k} is empty or not a string`));
    assert.deepEqual(shd(mutWeek((p) => { p[k] = 'Plain words'; })), [], `${k} accepts a plain string`);
  }
});
test('R1209 placeholders: only {held} and {slips} in near / none; none at all in result and shown', { skip }, () => {
  expectIn(mutWeek((p) => { p.finds[0].none = 'This run had {slipz} slips.'; }), /finds\[0\]\.none has '\{slipz\}'/);
  expectIn(mutWeek((p) => { p.finds[1].near = 'You held {held} calls, {slipz} slipped.'; }), /finds\[1\]\.near has '\{slipz\}'/);
  expectIn(mutWeek((p) => { p.finds[0].none = { zero: 'Nothing.', many: '{slips} and {oops}.' }; }), /finds\[0\]\.none\.many has '\{oops\}'/);
  expectIn(mutWeek((p) => { p.finds[0].none = 'Broken {slips'; }), /finds\[0\]\.none has '\{'/);
  expectIn(mutWeek((p) => { p.finds[0].shown = 'Found {slips}.'; }), /finds\[0\]\.shown has '\{slips\}'/);
  expectIn(mutWeek((p) => { p.week[0].options[0].result = 'You paused it, {held}.'; }), /options\[0\]\.result has '\{held\}'/);
  assert.deepEqual(shd(mutWeek((p) => { p.finds[0].none = '{held} held, {slips} slipped.'; })), [], 'both known placeholders pass');
});

// ---- B3: pickGlobals and conceptPanel lines -----------------------------------------------------
const PICKG = { protection: 'e99_pick_protection', converter: 'e99_pick_converter', signin: 'e99_pick_signin', file: 'e99_pick_file', screen: 'e99_pick_screen' };
const withPicks = (fn) => {
  const j = fixture();
  j.globalVariables = { ...(j.globalVariables || {}), ...Object.fromEntries(Object.values(PICKG).map((g) => [g, ''])) };
  ep(j).defend.practice.params.pickGlobals = { ...PICKG };
  ep(j).strings = { ...(ep(j).strings || {}), conceptPanel: [{ heading: 'Your week', text: 'You ran it.', lines: [
    { condition: "globalVars.e99_pick_protection === 'pause'", text: 'You paused it.' }, { text: 'Always.' }] }] };
  fn(j);
  return lint(j);
};
const pk = (arr) => arr.filter((s) => /pickGlobals|conceptPanel entry \d+ lines/.test(s));

test('pickGlobals: a clean map and a clean lines entry lint clean', { skip }, () => {
  assert.deepEqual(pk(withPicks(() => {})), []);
});

test('sd_pick_globals_checks: call ids, name type, kit_ prefix, declared and string default', { skip }, () => {
  expectIn(withPicks((j) => { ep(j).defend.practice.params.pickGlobals.ghost = 'e99_pick_protection'; }), /pickGlobals\.ghost is not a call id/);
  expectIn(withPicks((j) => { ep(j).defend.practice.params.pickGlobals.screen = 7; }), /pickGlobals\.screen must be a global name/);
  expectIn(withPicks((j) => { ep(j).defend.practice.params.pickGlobals = ['screen']; }), /pickGlobals must be an object/);
  expectIn(withPicks((j) => { j.globalVariables.kit_pick = ''; ep(j).defend.practice.params.pickGlobals.screen = 'kit_pick'; }), /pickGlobals\.screen names 'kit_pick', which starts with kit_/);
  expectIn(withPicks((j) => { ep(j).defend.practice.params.pickGlobals.screen = 'e99_undeclared'; }), /pickGlobals\.screen names 'e99_undeclared', which is not declared/);
  expectIn(withPicks((j) => { j.globalVariables.e99_pick_screen = false; }), /pickGlobals\.screen names 'e99_pick_screen', whose default must be a string/);
  expectIn(withPicks((j) => { ep(j).defend.practice.params.pickGlobals.screen = 'e99_pick_file'; }), /pickGlobals maps 2 calls to 'e99_pick_file'/);
});

test('concept_lines_checks: shape, text, condition grammar, undeclared and unwritten pick globals, impossible values', { skip }, () => {
  const lines = (fn) => withPicks((j) => fn(ep(j).strings.conceptPanel[0], j));
  expectIn(lines((e) => { e.lines = []; }), /lines must be a non-empty array/);
  expectIn(lines((e) => { e.lines = 'no'; }), /lines must be a non-empty array/);
  expectIn(lines((e) => { e.lines = ['x']; }), /lines\[0\] must be an object/);
  expectIn(lines((e) => { e.lines[1].text = '  '; }), /lines\[1\] has no text/);
  expectIn(lines((e) => { e.lines[0].condition = '(globalVars.x)'; }), /lines\[0\] condition/);
  expectIn(lines((e) => { e.lines[0].condition = "globalVars.e99_nowhere === 'a'"; }), /lines\[0\] condition reads globalVars\.e99_nowhere, which is not declared/);
  expectIn(lines((e, j) => { j.globalVariables.e99_pick_extra = ''; e.lines[0].condition = "globalVars.e99_pick_extra === 'a'"; }), /looks like a pick global but is not a value of the week's pickGlobals/);
  expectIn(lines((e) => { e.lines[0].condition = "globalVars.e99_pick_protection === 'ignore'"; }), /which is not an option id of that call \(pause, keep\).*it can never hold/);
  expectIn(lines((e) => { e.lines[0].condition = 'globalVars.e99_pick_protection === "ignore"'; }), /which is not an option id of that call \(pause, keep\).*it can never hold/);
  expectIn(lines((e) => { e.lines[0].condition = "globalVars.e99_pick_protection !== 'ignore'"; }), /!== 'ignore', which is not an option id of that call \(pause, keep\); it always holds/);
});
