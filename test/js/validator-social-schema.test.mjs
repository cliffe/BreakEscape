// scripts/scenario-schema.json: the closed `social` schema (MECHANICS_AUDIT packet M3).
// Every social block names the keys the engine or the validator reads, so a mistyped key or a
// wrong shape fails. The base fixture (test/js/fixtures/social_schema/base.json) is valid; each
// case mutates a copy of it. Schema errors under #/social are reported as "❌ ERROR: SOCIAL: schema:"
// issues, fatal under --strict-social like the other social errors.
// Run with: bundle exec node --test test/js/validator-social-schema.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const base = JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_schema/base.json'), 'utf8'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
  test('ruby is available (required under CI)', () => {
    assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
  });
}

const clone = () => structuredClone(base);
const first = (map) => map[Object.keys(map).find((k) => !k.startsWith('_'))];

// One case per block (at least one typo each), plus wrong shapes. Each mutates a clone of base;
// `path` must appear in the resulting schema error.
const CASES = [
  // typos: an unknown key in each block
  ['social: a mistyped block name', (s) => { s.mailClinet = {}; }, "'#/social'", 'mailClinet'],
  // lints_extra X29: no flagRewards under social, so DL39's walk of social.deduction never meets one; if the schema ever
  // allows it, this case fails and DL39 needs a second look
  ['social: flagRewards (X29)', (s) => { s.flagRewards = [{ type: 'grant_fact', fact: 'x' }]; }, "'#/social'", 'flagRewards'],
  ['characters: mirrorToBehaviour', (s) => { first(s.characters).mirrorToBehaviour = true; }, '#/social/characters/', 'mirrorToBehaviour'],
  ['characters.influence: a typo', (s) => { first(s.characters).influence.strat = 0; }, '/influence', 'strat'],
  ['characters.thresholds[].effects[]: a typo', (s) => { first(s.characters).thresholds[0].effects.push({ type: 'toast', txt: 'x' }); }, '/effects/', 'txt'],
  ['influenceDisplay: bars', (s) => { s.influenceDisplay = { bars: true }; }, '#/social/influenceDisplay', 'bars'],
  ['people[]: froms', (s) => { s.people[0].froms = {}; }, '#/social/people/0', 'froms'],
  ['intelFacts: txt', (s) => { first(s.intelFacts).txt = 'x'; }, '#/social/intelFacts/', 'txt'],
  ['intelFacts.provides[]: a typo', (s) => { first(s.intelFacts).provides.push({ type: 'name', valeu: 'x' }); }, '/provides/', 'valeu'],
  ['conceptCards[]: titel', (s) => { s.conceptCards[0].titel = 'x'; }, '#/social/conceptCards/0', 'titel'],
  ['intelBoard: readinesSlots', (s) => { s.intelBoard.readinesSlots = {}; }, '#/social/intelBoard', 'readinesSlots'],
  ['intelBoard.readinessSlots: needIntel', (s) => { first(s.intelBoard.readinessSlots)[0].needIntel = []; }, '#/social/intelBoard/readinessSlots/', 'needIntel'],
  ['templates: slot', (s) => { first(s.templates).slot = []; }, '#/social/templates/', 'slot'],
  ['mailClient: checklistTimeing', (s) => { s.mailClient.checklistTimeing = 'onSend'; }, '#/social/mailClient', 'checklistTimeing'],
  ['mailClient.accounts[]: a typo', (s) => { s.mailClient.accounts[0].spoofFrom = true; }, '#/social/mailClient/accounts/0', 'spoofFrom'],
  ['mailClient.contacts[]: a typo', (s) => { s.mailClient.contacts[0].revealBy = 'x'; }, '#/social/mailClient/contacts/0', 'revealBy'],
  ['mailClient.seededMessages[]: a typo', (s) => { s.mailClient.seededMessages[0].subjet = 'x'; }, '#/social/mailClient/seededMessages/0', 'subjet'],
  ['phishTargets[]: hintsByFactr', (s) => { s.phishTargets[0].hintsByFactr = {}; }, '#/social/phishTargets/0', 'hintsByFactr'],
  ['phishTargets[].hintsByFactor: a factor typo', (s) => { s.phishTargets[0].hintsByFactor = { senderTrsut: 'x' }; }, '/hintsByFactor', 'senderTrsut'],
  ['phishTargets[].primedFor: a typo', (s) => { s.phishTargets[0].primedFor.trust = []; }, '/primedFor', 'trust'],
  ['triageSets[]: a typo', (s) => { s.triageSets[0].feedbackMod = 'end'; }, '#/social/triageSets/0', 'feedbackMod'],
  ['triageSets[].messages[]: truht', (s) => { s.triageSets[0].messages[0].truht = {}; }, '#/social/triageSets/0/messages/0', 'truht'],
  ['pretextNpcs[]: a typo', (s) => { s.pretextNpcs[0].charcter = 'x'; }, '#/social/pretextNpcs/0', 'charcter'],
  ['pretextNpcs[].knows: grde', (s) => { first(s.pretextNpcs[0].knows).grde = 'identity'; }, '#/social/pretextNpcs/0/knows/', 'grde'],
  ['pretextNpcs[].asks: a typo', (s) => { first(s.pretextNpcs[0].asks).grant = {}; }, '#/social/pretextNpcs/0/asks/', 'grant'],
  ['osint: a typo', (s) => { s.osint.site = []; }, '#/social/osint', 'site'],
  ['osint.sites[].pages[]: blcks', (s) => { s.osint.sites[0].pages[0].blcks = []; }, '#/social/osint/sites/0/pages/0', 'blcks'],
  ['osint.tools[].unlockedBy: a typo', (s) => { s.osint.tools[0].unlockedBy = { visted: 'x' }; }, '/unlockedBy', 'visted'],
  ['landingPages[]: a typo', (s) => { s.landingPages[0].linktext = 'x'; }, '#/social/landingPages/0', 'linktext'],
  ['landingPages[].brands[].domains[]: teir', (s) => { s.landingPages[0].brands[0].domains[0].teir = 1; }, '#/social/landingPages/0/brands/0/domains/0', 'teir'],
  ['engagement: a typo', (s) => { s.engagement.reprot = {}; }, '#/social/engagement', 'reprot'],
  ['engagement.report: labelby', (s) => { s.engagement.report.labelby = 'role'; }, '#/social/engagement/report', 'labelby'],
  ['engagement.defender.factMitigations[]: a typo', (s) => { s.engagement.defender.factMitigations[0].intell = 'x'; }, '/factMitigations/0', 'intell'],
  // wrong shapes and values
  ['mailClient.checklistTiming: an unknown value', (s) => { s.mailClient.checklistTiming = 'never'; }, '#/social/mailClient/checklistTiming', 'onSend, withReply'],
  ['engagement.report.labelBy: an unknown value', (s) => { s.engagement.report.labelBy = 'roles'; }, '#/social/engagement/report/labelBy', 'name, role'],
  ['characters.mirrorToBehavior: a string', (s) => { first(s.characters).mirrorToBehavior = 'yes'; }, '/mirrorToBehavior', 'boolean'],
  ['phishTargets[].hintsByFactor: not an object', (s) => { s.phishTargets[0].hintsByFactor = 'x'; }, '/hintsByFactor', 'object'],
  ['phishTargets[].hintsByFactor: an unknown variant', (s) => { s.phishTargets[0].hintsByFactor = { senderTrust: { spoof: 'a', owned: 'b' } }; }, '/hintsByFactor/senderTrust', 'owned'],
  ['phishTargets[].requiredFactors: an unknown factor', (s) => { s.phishTargets[0].requiredFactors = ['senderTrsut']; }, '/requiredFactors/0', 'senderTrust'],
  ['characters.influence.display: a non-boolean', (s) => { first(s.characters).influence.display = { bar: 'no' }; }, '/display/bar', 'boolean'],
  ['triageSets[].messages[].auth.spf: an unknown value', (s) => { s.triageSets[0].messages[0].auth = { spf: 'maybe', dkim: 'pass', dmarc: 'pass' }; }, '/auth/spf', 'pass, fail, none'],
  ['pretextNpcs[].lines.technique: an unknown technique', (s) => { first(s.pretextNpcs[0].lines).technique = 'flattery'; }, '/technique', 'urgency'],
  ['landingPages[].brands[].domains[].tier: out of range', (s) => { s.landingPages[0].brands[0].domains[0].tier = 7; }, '/tier', 'maximum'],
  ['intelFacts: a list instead of a map', (s) => { s.intelFacts = []; }, '#/social/intelFacts', 'object'],
  ['templates[].slots: three slots', (s) => { const t = first(s.templates); t.slots = [{ id: 'a', type: 'name' }, { id: 'b', type: 'name' }, { id: 'c', type: 'name' }]; }, '/slots', 'more items'],
];

// Runs the schema on several scenario objects in one Ruby process; returns the social issue
// strings (ValidateSocial.split_schema_errors) and the other schema errors per scenario.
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

test('the base fixture has every social block and passes the schema', { skip }, () => {
  assert.deepEqual(Object.keys(base.social).sort(), ['characters', 'conceptCards', 'deduction', 'engagement', 'influenceDisplay',
    'intelBoard', 'intelFacts', 'landingPages', 'mailClient', 'osint', 'people', 'phishTargets', 'pretextNpcs',
    'templates', 'triageSets']);
  const [r] = schemaRun([base]);
  assert.deepEqual(r, { social: [], other: [] });
});

test('a note key (leading underscore) is allowed in a closed block', { skip }, () => {
  const j = clone();
  j.social._comment = 'note';
  j.social.mailClient._comment = 'note';
  j.social.phishTargets[0]._note = 'note';
  first(j.social.characters)._comment = 'note';
  const [r] = schemaRun([j]);
  assert.deepEqual(r, { social: [], other: [] });
});

test('every block rejects a typo, and the late options reject a wrong shape', { skip }, () => {
  const scenarios = CASES.map(([, mutate]) => { const j = clone(); mutate(j.social); return j; });
  const results = schemaRun(scenarios);
  CASES.forEach(([name, , path, detail], i) => {
    const { social, other } = results[i];
    assert.deepEqual(other, [], `${name}: an error outside #/social\n${other.join('\n')}`);
    assert.ok(social.length >= 1, `${name}: no schema error`);
    assert.ok(social.every((e) => e.startsWith('❌ ERROR: SOCIAL: schema: ')), `${name}: ${social.join('\n')}`);
    assert.ok(social.some((e) => e.includes(path) && e.includes(detail)),
      `${name}: no error naming ${path} and ${detail}\n${social.join('\n')}`);
    assert.ok(social.every((e) => !/ in schema [0-9a-f-]{36}/.test(e)), `${name}: the schema uuid tail was not stripped`);
  });
});

test('lockedHint: the room and item schemas take a non-empty string only', { skip }, () => {
  const ok = clone();
  ok.rooms.office.lockedHint = 'Ask Ruth.';
  ok.rooms.office.objects.push({ type: 'safe', name: 'Safe', lockedHint: 'The caretaker has it.' });
  const bad = clone();
  bad.rooms.office.lockedHint = 42;
  const blank = clone();
  blank.rooms.office.lockedHint = '';
  const [a, b, c] = schemaRun([ok, bad, blank]);
  assert.deepEqual(a.other.filter((e) => e.includes('lockedHint')), []);
  assert.ok(b.other.some((e) => e.includes("'#/rooms/office/lockedHint'") && e.includes('string')), b.other.join('\n'));
  assert.ok(c.other.some((e) => e.includes("'#/rooms/office/lockedHint'")), c.other.join('\n'));
});

test('the CLI: a social typo prints as a social error, and fails the run with or without --strict-social', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'social-schema-'));
  try {
    const j = clone();
    j.social.mailClient.checklistTimeing = 'onSend';
    const file = join(dir, 'scenario.json.erb');
    writeFileSync(file, JSON.stringify(j));
    writeFileSync(join(dir, 'mission.json'), JSON.stringify({ display_name: 'Schema fixture', description: 'Test only', difficulty_level: 1 }));
    const run = (...flags) => rubySync([join(root, 'scripts/validate_scenario.rb'), file,
      '--no-graph', '--skip-ink', '--no-lint', ...flags], { encoding: 'utf8', env, cwd: root });
    const strict = run('--strict-social');
    assert.equal(strict.status, 1, strict.stdout + strict.stderr);
    assert.match(strict.stdout, /❌ ERROR: SOCIAL: schema: The property '#\/social\/mailClient' contains additional properties \["checklistTimeing"\]/);
    assert.match(strict.stdout, /--strict-social: \d+ social lint error/);
    assert.match(strict.stdout, /✓ Schema validation passed!/); // nothing outside #/social failed
    const plain = run();
    assert.equal(plain.status, 1, plain.stdout + plain.stderr); // every ❌ fails the run (hardening step 1)
    assert.match(plain.stdout, /❌ ERROR: SOCIAL: schema: .*checklistTimeing/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('social.awareness (aw1, aw4, aw6): the schema takes the three settings and rejects a typo', { skip }, () => {
  const ok = clone();
  ok.social.awareness = { reportRoute: { heading: 'How to report here', text: 'Use Report.' }, ruleOfThumb: 'Stop. Check. Report.', teamSize: 8, _note: 'n' };
  const bad = clone();
  bad.social.awareness = { reportRoot: 'typo', teamSize: 1 };
  const [r1, r2] = schemaRun([ok, bad]);
  assert.deepEqual(r1, { social: [], other: [] });
  assert.ok(r2.social.some((e) => e.includes('#/social/awareness') && e.includes('reportRoot')), r2.social.join('\n'));
  assert.ok(r2.social.some((e) => e.includes('/teamSize')), r2.social.join('\n'));
});

// ---- social.deduction, the fact's deduction field, the root triggers array (P10-C1, DL19) ------------------

const DED_CASES = [
  ['verdicts.allowed: trust is allowed', (s) => { s.deduction.verdicts.allowed = ['accuse', 'report', 'ko', 'act', 'trust', 'final']; }, null],
  ['N2: verdicts without when', (s) => { delete s.deduction.verdicts.when; }, "'when'"],
  ['verdicts.reveal: an unknown value', (s) => { s.deduction.verdicts.reveal = 'later'; }, '/verdicts/reveal'],
  ['verdicts.allowed: an unknown kind', (s) => { s.deduction.verdicts.allowed = ['vote']; }, '/verdicts/allowed/0'],
  ['strings: an unknown key', (s) => { s.deduction.strings = { stakesLight: 'x' }; }, 'stakesLight'],
  ['strings: an empty value', (s) => { s.deduction.strings = { stakesStrict: '' }; }, '/strings/stakesStrict'],
  ['strings: all eleven keys', (s) => {
    s.deduction.strings = Object.fromEntries(['stakesStrict', 'stakesCostly', 'stakesHidden', 'verdictRecorded', 'finalConfirm',
      'favourNoLine', 'retryBody', 'noBlameMissedClue', 'noBlameRuleMisread', 'noBlameAllRight', 'noBlameWorkedOut']
      .map((k) => [k, 'Text.']));
  }, null],
  ['strings: notesHow (the notes-mode line, blind playtests)', (s) => { s.deduction.strings = { notesHow: 'To name a cultist, accuse them to their face.' }; }, null],
  ['strings: notesHow empty', (s) => { s.deduction.strings = { notesHow: '' }; }, '/strings/notesHow'],
  ['shot.calmTargets: a list of ids passes', (s) => { s.deduction.shot = { roundsGlobal: 'gun_rounds', calmTargets: ['decoy_one'] }; }, null],
  ['shot.calmTargets: not an id', (s) => { s.deduction.shot = { roundsGlobal: 'gun_rounds', calmTargets: ['Decoy One'] }; }, '/shot/calmTargets/0'],
  ['shot.calmTargets: not a list', (s) => { s.deduction.shot = { roundsGlobal: 'gun_rounds', calmTargets: 'decoy_one' }; }, '/shot/calmTargets'],
  ['shot.accuses: "target" passes', (s) => { s.deduction.shot = { roundsGlobal: 'gun_rounds', accuses: 'target' }; }, null],
  ['shot.accuses: "members" is not a value', (s) => { s.deduction.shot = { roundsGlobal: 'gun_rounds', accuses: 'members' }; }, '/shot/accuses'],
  ['shot.accuses: "all" is not a value', (s) => { s.deduction.shot = { roundsGlobal: 'gun_rounds', accuses: 'all' }; }, '/shot/accuses'],
  ['shot.accuses: not a string', (s) => { s.deduction.shot = { roundsGlobal: 'gun_rounds', accuses: true }; }, '/shot/accuses'],
  ['shot: still closed to a typo', (s) => { s.deduction.shot = { roundsGlobal: 'gun_rounds', accusses: 'target' }; }, '/shot', 'accusses'],
  ['guiltyCount: negative', (s) => { s.deduction.guiltyCount = -1; }, '/guiltyCount'],
  ['guiltyCount: null is allowed', (s) => { s.deduction.guiltyCount = null; }, null],
  ['guiltyCount: not a whole number', (s) => { s.deduction.guiltyCount = 1.5; }, '/guiltyCount'],
  ['profiles[].parts: any and all pass', (s) => { s.deduction.profiles.push({ id: 'p2', label: 'Other', text: 't', rule: { any: [] }, parts: { join: 'any', items: ['a', 'b'] } }); }, null],
  ['profiles[].parts: join either', (s) => { s.deduction.profiles[0].parts.join = 'either'; }, '/parts/join'],
  ['profiles[].parts: no items', (s) => { s.deduction.profiles[0].parts.items = []; }, '/parts/items'],
  ['debrief.notes: a note missing text', (s) => { delete s.deduction.debrief.notes[0].text; }, '/debrief/notes/0'],
  ['debrief.notes: thirteen notes', (s) => { s.deduction.debrief.notes = Array.from({ length: 13 }, () => ({ suspect: 'pierce', condition: 'globalVars.done', text: 'n' })); }, '/debrief/notes'],
  ['debrief: an unknown key', (s) => { s.deduction.debrief.footer = 'x'; }, '/debrief'],
  ['markedLabel and closeRoute: not strings', (s) => { s.deduction.markedLabel = 3; }, '/markedLabel'],
  ['favours.<s>.reward: not an action list', (s) => { s.deduction.favours.baker.reward = 'x'; }, '/favours/baker/reward'],
  ['stakes.rigidity: an unknown value', (s) => { s.deduction.stakes.rigidity = 'harsh'; }, '/stakes/rigidity'],
  ['deduction: a mistyped key', (s) => { s.deduction.verdictNouns = {}; }, 'verdictNouns'],
  ['deduction: a note key is allowed', (s) => { s.deduction._why2 = 'note'; }, null],
  ['clues: a note key is a clue, not a note', (s) => { s.deduction.clues._note = 'x'; }, '/clues/_note'],
  ['intelFacts[].deduction: an unknown route kind', (s) => { s.intelFacts.pierce_role.deduction.routes[0].via = 'dream'; }, '/routes/0/via'],
  ['intelFacts[].deduction: a typo', (s) => { s.intelFacts.pierce_role.deduction.sospect = 'x'; }, 'sospect'],
];

test('social.deduction and the fact deduction field: closed shapes and enums (DL19)', { skip }, () => {
  const scenarios = DED_CASES.map(([, mutate]) => { const j = clone(); mutate(j.social); return j; });
  const results = schemaRun(scenarios);
  DED_CASES.forEach(([name, , path], i) => {
    const { social, other } = results[i];
    assert.deepEqual(other, [], `${name}: an error outside #/social`);
    if (path === null) assert.deepEqual(social, [], name);
    else assert.ok(social.some((e) => e.includes(path)), `${name}: no error naming ${path}\n${social.join('\n')}`);
  });
});

const TRIG_OK = { id: 't_a', on: 'global_variable_changed:x', where: { value: true }, condition: 'globalVars.x', once: true, actions: [{ type: 'grant_fact', fact: 'f' }] };

test('triggers: the root array takes the §4.6 shape, and a shape error is not under #/social', { skip }, () => {
  const bad = (mutate) => { const j = clone(); j.triggers = [structuredClone(TRIG_OK)]; mutate(j.triggers[0]); return j; };
  const ok = clone(); ok.triggers = [TRIG_OK, { ...TRIG_OK, id: 't_b', where: { objectId: 'x', n: 3, deep: { a: 1 } }, _note: 'n' }];
  const cases = [
    ['a typo', bad((t) => { t.onn = 'x'; }), 'onn'],
    ['no id', bad((t) => { delete t.id; }), 'id'],
    ['once a string', bad((t) => { t.once = 'yes'; }), '/once'],
    ['actions not an array', bad((t) => { t.actions = {}; }), '/actions'],
    ['an action with no type', bad((t) => { t.actions = [{ fact: 'f' }]; }), '/actions/0'],
  ];
  const res = schemaRun([ok, ...cases.map((c) => c[1])]);
  assert.deepEqual(res[0], { social: [], other: [] });
  cases.forEach(([name, , needle], i) => {
    const { social, other } = res[i + 1];
    assert.deepEqual(social, [], `${name}: a shape error must not be a social issue`);
    assert.ok(other.some((e) => e.includes('#/triggers') && e.includes(needle)), `${name}: ${other.join('\n')}`);
  });
});

test('triggerOnInteract: the seven section 5.4 types are in the action enum; the others keep passing', { skip }, () => {
  const j = (type, extra = {}) => {
    const c = clone();
    c.rooms.office.objects = [{ type: 'notes', name: 'n', takeable: false, triggerOnInteract: [{ type, ...extra }] }];
    return c;
  };
  const types = ['grant_facts', 'verdict', 'verdict_close', 'deduction_tamper', 'fail_mission', 'reveal_hostiles', 'lose_ally', 'hint', 'remove_item', 'grant_fact'];
  const res = schemaRun([...types.map((t) => j(t)), j('grant_fact_all')]);
  types.forEach((t, i) => assert.deepEqual(res[i].other.filter((e) => e.includes('/type')), [], `${t}: ${res[i].other.join('\n')}`));
  assert.ok(res[types.length].other.some((e) => e.includes('/type')), 'an unknown type still fails the enum');
});

test('confirm_action.onConfirm holding verdict_close passes (regression)', { skip }, () => {
  const c = clone();
  c.rooms.office.objects = [{ type: 'notes', name: 'n', triggerOnInteract: [{ type: 'confirm_action', text: 'Sure?', onConfirm: [{ type: 'verdict_close' }] }] }];
  const [r] = schemaRun([c]);
  assert.deepEqual(r.other, []);
});

test('a shredder or shredded_document object: minigameData has a schema (no "no schema is defined" warning)', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'ded-shred-'));
  try {
    const run = (obj) => {
      const j = clone();
      j.rooms.office.objects = [{ name: 'Shredded pages', ...obj }];
      const file = join(dir, 'scenario.json.erb');
      writeFileSync(file, JSON.stringify(j));
      writeFileSync(join(dir, 'mission.json'), JSON.stringify({ display_name: 'Schema fixture', description: 'Test only', difficulty_level: 1 }));
      return rubySync([join(root, 'scripts/validate_scenario.rb'), file, '--no-graph', '--skip-ink', '--no-lint'],
        { encoding: 'utf8', env, cwd: root }).stdout;
    };
    const md = { documentTitle: 'Memo', content: 'One two three four five six', stripCount: 4, allowRotation: false, successMessage: 'Done', stateWrites: { onComplete: 'shredded_done' } };
    for (const obj of [{ type: 'shredder', minigameData: md }, { type: 'notes', interactionType: 'shredded_document', minigameData: md }]) {
      const out = run(obj);
      assert.doesNotMatch(out, /no schema is defined/, out);
      assert.doesNotMatch(out, /undeclared field/, out);
    }
    assert.match(run({ type: 'shredder', minigameData: { ...md, stripcount: 3 } }), /undeclared field 'stripcount'/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('genuineCopy.reportCostOnlyWhenMarkedDown takes a boolean only', { skip }, () => {
  const ok = clone();
  ok.social.triageSets[0].genuineCopy = { reportCostOnlyWhenMarkedDown: true, costReport: 'x' };
  const bad = clone();
  bad.social.triageSets[0].genuineCopy = { reportCostOnlyWhenMarkedDown: 'yes' };
  const typo = clone();
  typo.social.triageSets[0].genuineCopy = { reportCostOnlyWhenMarkedDow: true };
  const [a, b, c] = schemaRun([ok, bad, typo]);
  assert.deepEqual(a, { social: [], other: [] });
  assert.ok(b.social.some((e) => e.includes('reportCostOnlyWhenMarkedDown') && e.includes('boolean')), b.social.join('\n'));
  assert.ok(c.social.some((e) => e.includes('reportCostOnlyWhenMarkedDow')), c.social.join('\n'));
});

test('verdictHints.afterMs is 0 or 3000 to 120000, as the validator and hintPolicy have it', { skip }, () => {
  const mk = (v) => { const j = clone(); j.social.triageSets[0].verdictHints = { mode: 'layer', afterMs: v }; return j; };
  const cases = [[0, true], [1, false], [1500, false], [2999, false], [3000, true], [20000, true], [120000, true], [120001, false]];
  const out = schemaRun(cases.map(([v]) => mk(v)));
  cases.forEach(([v, valid], i) => {
    if (valid) assert.deepEqual(out[i], { social: [], other: [] }, `afterMs ${v} should be accepted`);
    else assert.ok(out[i].social.length >= 1, `afterMs ${v} should be rejected`);
  });
});
