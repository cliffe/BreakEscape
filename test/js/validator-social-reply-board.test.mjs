// caepfix ca16: the validator checks for the reply-board play scene params (awareness.rb reply_board_checks).
// Run with: node test/js/validator-social-reply-board.test.mjs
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
const clone = (o) => JSON.parse(JSON.stringify(o));
const ep = (j) => j.social.awarenessEpisode;

const board = () => ({
  offer: 'Free parking for staff. Reply YES.',
  rows: [
    { slot: 1, state: 'none' }, { slot: 2, state: 'read' },
    { slot: 3, state: 'reply', kind: 'refused', text: 'No thanks.' },
    { slot: 4, state: 'reply', kind: 'curious', text: 'Who is this?' },
    { slot: 5, state: 'none' }, { slot: 6, state: 'read' }, { slot: 7, state: 'none' }, { slot: 8, state: 'none' }
  ],
  asks: [{ id: 'name', label: 'Ask their name', purpose: 'A name picks the next target.' }, { id: 'role', label: 'Ask their team', purpose: 'A team shows what they can open.' }],
  messages: 2,
  outcomes: { silent: 'Nothing comes back.', refused: { reply: 'Reporting this.', note: 'A refusal still counts.', again: 'No second answer.' }, curious: { replies: ['Who is this?', 'Go on.'] } },
  quiet: 'The board goes quiet.',
  report: { slot: 5, heading: "The firm's side", lines: ['Number 5 reported you.'] },
  last: { text: 'Two wrote back.', safe: 'You reported it.', unsafe: 'You answered it.' },
  youWere: { beat: 'overtime_sheet' },
  asksHeading: 'Never explained'
});
/** play after the flip: brief mistake flip play defend debrief, scene reply-board. */
function fixture() {
  const j = fx('clean_mistake.json');
  const e = ep(j);
  e.stages = ['brief', 'mistake', 'flip', 'play', 'defend', 'debrief'];
  e.play = { scene: 'reply-board', params: { board: board() } };
  j.scenario_id = 'ca99_reply_board';
  return j;
}
const mut = (fn) => { const j = fixture(); fn(ep(j).play.params.board, j); return lint(j); };

test('a clean reply-board episode lints clean (the fixture beat id matches)', { skip }, () => {
  const j = fixture();
  const beats = ep(j).mistake.beats.map((b) => b.id);
  assert.ok(beats.includes('overtime_sheet'), `fixture beat ids: ${beats}`);
  assert.deepEqual(lint(j), []);
});

test('board and its keys', { skip }, () => {
  let j = fixture();
  delete ep(j).play.params;
  expectIn(lint(j), /params\.board is missing or not an object/);
  expectIn(mut((b) => { b.stray = 1; }), /board\.stray is not a known key/);
  expectIn(mut((b) => { delete b.offer; }), /board\.offer is empty or missing/);
  expectIn(mut((b) => { delete b.quiet; }), /board\.quiet is empty or missing/);
});

test('rows: eight slots, states, exactly one refused and one curious', { skip }, () => {
  expectIn(mut((b) => { b.rows.pop(); }), /rows must have slots 1\.\.8/);
  expectIn(mut((b) => { b.rows[7].slot = 1; }), /rows must have slots 1\.\.8/);
  expectIn(mut((b) => { b.rows[0].state = 'maybe'; }), /rows\[0\]\.state is "maybe"/);
  expectIn(mut((b) => { b.rows[2].kind = 'rude'; }), /rows\[2\]\.kind is "rude"/);
  expectIn(mut((b) => { delete b.rows[3].text; }), /rows\[3\]\.text is empty/);
  expectIn(mut((b) => { b.rows[0] = { slot: 1, state: 'reply', kind: 'refused', text: 'No.' }; }), /exactly one 'refused'/);
  expectIn(mut((b) => { b.rows[3].state = 'none'; }), /exactly one 'curious' reply row \(got 0\)/);
});

test('asks: unique ids, a purpose each', { skip }, () => {
  expectIn(mut((b) => { b.asks = []; }), /asks must be a non-empty array/);
  expectIn(mut((b) => { b.asks[1].id = 'name'; }), /asks ids must be unique/);
  expectIn(mut((b) => { delete b.asks[0].purpose; }), /asks\[0\]\.purpose is empty/);
  expectIn(mut((b) => { delete b.asks[1].label; }), /asks\[1\]\.label is empty/);
});

test('messages, outcomes', { skip }, () => {
  expectIn(mut((b) => { b.messages = 9; }), /messages must be a whole number from 1 to 5/);
  assert.deepEqual(mut((b) => { delete b.messages; }), []);
  expectIn(mut((b) => { delete b.outcomes.silent; }), /outcomes\.silent is empty/);
  expectIn(mut((b) => { delete b.outcomes.refused.again; }), /outcomes\.refused\.again is empty/);
  expectIn(mut((b) => { b.outcomes.curious.replies = []; }), /outcomes\.curious\.replies must be a non-empty array/);
});

test('report row must be a silent row', { skip }, () => {
  expectIn(mut((b) => { b.report.slot = 3; }), /report\.slot 3 must be a row that stayed silent/);
  expectIn(mut((b) => { b.report.slot = 12; }), /report\.slot 12 must be a row/);
  assert.deepEqual(mut((b) => { b.report.slot = 2; }), []);
  expectIn(mut((b) => { b.report.lines = []; }), /report\.lines must be a non-empty array/);
  expectIn(mut((b) => { delete b.report.heading; }), /report\.heading is empty/);
});

test('last card and the ending beat', { skip }, () => {
  expectIn(mut((b) => { delete b.last.unsafe; }), /last\.unsafe is empty/);
  expectIn(mut((b) => { delete b.youWere; }), /youWere\.beat is missing/);
  expectIn(mut((b) => { b.youWere.beat = 'nope'; }), /youWere\.beat 'nope' is not a mistake beat id/);
  expectIn(mut((b) => { delete b.asksHeading; }), /asksHeading is empty/);
});

test('params.strings: known keys only, no blanks', { skip }, () => {
  let j = fixture();
  ep(j).play.params.strings = { title: 'Their seat', finishButton: 'Done' };
  assert.deepEqual(lint(j), []);
  j = fixture();
  ep(j).play.params.strings = { title: 'x', bogus: 'y' };
  expectIn(lint(j), /strings\.bogus is not a known line/);
  j = fixture();
  ep(j).play.params.strings = { title: '' };
  expectIn(lint(j), /strings\.title is empty or not a string/);
  j = fixture();
  ep(j).play.params.strings = 'no';
  expectIn(lint(j), /params\.strings must be an object/);
});

test('another scene is not linted as a reply board', { skip }, () => {
  const j = fixture();
  ep(j).play = { scene: 'play-stage-test' };
  j.scenario_id = 'test_x';
  assert.deepEqual(lint(j), []);
});
