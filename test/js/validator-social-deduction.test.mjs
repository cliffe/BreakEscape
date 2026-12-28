// scripts/validate_social/deduction.rb: the deduction board lints (deduction plan §8, §11.5). The clean fixture is
// test/js/fixtures/social_deduction/good/ (fixture B's data, §4.9 and §9.1, with stub ink); final_call/ and layout/
// are DL17's and DL21's small fixtures. Each bad case is a one-change mutation of B (or of its small fixture). A case
// passes when the output holds the expected message and no message from any other DL rule but the listed co-fires.
// Staged co-fires (§8): P10-C2b has turned on every co-fire from its rules (DL6, DL9); AFTER_C2B is empty.
// after_wrong/, opening/ and favour/ are the small fixtures of the end of this file (P10-C2b part d).
// The fixture is copied into a temp repo_root at the same relative path (as validator-social-pretext.test.mjs does)
// and ValidateSocial.check runs in-process with valid_item_types: nil and scenario_dir: the temp copy.
// Run with: bin/test-js test/js/validator-social-deduction.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = 'test/js/fixtures/social_deduction';
const load = (name) => JSON.parse(readFileSync(join(root, FIX, name, 'scenario.json'), 'utf8'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
  test('ruby is available (required under CI)', () => {
    assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
  });
}

// The rules P10-C2b builds: their co-fires are not asserted yet, and they are ignored by the "no other rule" check.
const AFTER_C2B = new Set([]);

// A temp repo_root holding a copy of the named fixture folder at its own relative path; inkEdit(dir) may change
// the copy's ink. Returns [repoRoot, scenarioDir].
function tempCopy(name, inkEdit) {
  const tmp = mkdtempSync(join(tmpdir(), 'ded-lint-'));
  const dir = join(tmp, FIX, name);
  mkdirSync(dirname(dir), { recursive: true });
  cpSync(join(root, FIX, name), dir, { recursive: true });
  if (inkEdit) inkEdit(join(dir, 'ink'));
  return [tmp, dir];
}

// cases: [{ name, json, inkEdit }] -> issue lists, in one Ruby process
function lintAll(cases) {
  const temps = cases.map((c) => tempCopy(c.fixture || 'good', c.inkEdit));
  try {
    const input = cases.map((c, i) => ({ json: c.json, root: temps[i][0], dir: temps[i][1] }));
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      out = JSON.parse($stdin.read).map { |c| ValidateSocial.check(c['json'], repo_root: c['root'], valid_item_types: nil, scenario_dir: c['dir']) }
      puts JSON.generate(out)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(input), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  } finally {
    temps.forEach(([tmp]) => rmSync(tmp, { recursive: true, force: true }));
  }
}

const rule = (s) => Number((s.match(/: DL(\d+): /) || [])[1]);
const appendInk = (story, text) => (dir) => {
  const f = join(dir, `${story}.ink`);
  writeFileSync(f, readFileSync(f, 'utf8').replace(text.after, `${text.after}${text.add}`));
};

// The expected message (rule n, a fixed substring) is there; every other issue belongs to a listed co-fire (a
// [rule, substring] pair, asserted) or to a C2b rule; nothing else, and no non-DL issue but the listed `others`
// (substrings of an existing social lint's message, asserted).
function expectOnly(issues, n, substr, cofires = [], others = []) {
  assert.ok(issues.some((s) => rule(s) === n && s.includes(substr)), `DL${n} '${substr}' missing in:\n${issues.join('\n')}`);
  for (const [r, sub] of cofires) {
    assert.ok(issues.some((s) => rule(s) === r && s.includes(sub)), `co-fire DL${r} '${sub}' missing in:\n${issues.join('\n')}`);
  }
  for (const sub of others) assert.ok(issues.some((s) => s.includes(sub)), `co-fire '${sub}' missing`);
  const allowed = new Set([n, ...cofires.map(([r]) => r)]);
  const stray = issues.filter((s) => !(allowed.has(rule(s)) || AFTER_C2B.has(rule(s)) || others.some((o) => s.includes(o))));
  assert.deepEqual(stray, [], `unexpected issues for DL${n}`);
}

const dl8Guilty = (issues) => issues.filter((x) => rule(x) === 8 && x.includes('guilty'));
const B = () => load('good');
const ded = (j) => j.social.deduction;
const mut = (f, base = B) => { const j = base(); f(j); return j; };

test('the clean fixture raises no issue of any kind', { skip }, () => {
  const [issues] = lintAll([{ json: B() }]);
  assert.deepEqual(issues, []);
});

// ---- DL20, DL24: the launch routes --------------------------------------------------------------------------

test('DL20: a deduction board needs social.deduction, whatever the route; the hook runs with no social block', { skip }, () => {
  const mapping = (j) => {
    const nair = j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_okoro');
    nair.eventMappings = [{ eventPattern: 'global_variable_changed:b_briefed', openMinigame: { type: 'case-file', minigameData: { mode: 'deduction' } } }];
  };
  const r = lintAll([
    { json: mut((j) => { delete j.social.deduction; }) },
    { json: mut((j) => { delete j.social; }) },
    { json: mut((j) => { delete j.social.deduction; j.rooms.b_office.objects = j.rooms.b_office.objects.filter((o) => o.id !== 'b_board'); mapping(j); }) },
    { json: mut((j) => { delete j.social.deduction; j.rooms.b_office.objects = j.rooms.b_office.objects.filter((o) => o.id !== 'b_board'); }),
      inkEdit: appendInk('ded_b_security_manager', { after: 'Priya Nair: Sent.', add: ' #trigger_minigame:case-file mode=deduction' }) },
    { json: mut((j) => { j.rooms.b_office.objects[0].allowSubmit = true; }) },
  ]);
  expectOnly(r[0], 20, "case-file 'b_board' is a deduction board but the scenario has no social.deduction");
  expectOnly(r[1], 20, "case-file 'b_board' is a deduction board but the scenario has no social.deduction");
  expectOnly(r[2], 20, "openMinigame on 'ded_b_okoro' opens a deduction board but the scenario has no social.deduction");
  expectOnly(r[3], 20, '#trigger_minigame:case-file mode=deduction in \'test/js/fixtures/social_deduction/good/ink/ded_b_security_manager.json\' but the scenario has no social.deduction');
  expectOnly(r[4], 20, "case-file 'b_board' sets allowSubmit but 'final' is not in verdicts.allowed");
});

test('X10 (DL20b): mode at the board object\'s top level is an error; in minigameData it is clean; without social.deduction DL20 only', { skip }, () => {
  const top = (j) => { const b = j.rooms.b_office.objects.find((o) => o.id === 'b_board'); b.mode = 'deduction'; delete b.minigameData.mode; };
  const r = lintAll([
    { json: mut(() => {}) },
    { json: mut(top) },
    { json: mut((j) => { top(j); delete j.social.deduction; }) },
  ]);
  assert.deepEqual(r[0].filter((s) => s.includes('DL20b')), [], r[0].join('\n'));
  const hits = r[1].filter((s) => s.startsWith('❌') && s.includes('DL20b') && s.includes("'b_board'") && s.includes('minigameData.mode'));
  assert.equal(hits.length, 1, r[1].join('\n'));
  assert.deepEqual(r[2].filter((s) => s.includes('DL20b')), [], 'no social.deduction: only DL20 speaks');
});

test('DL24: allowSubmit on a launch route, in every tag form and on a mapping', { skip }, () => {
  const tag = (t) => appendInk('ded_b_security_manager', { after: 'Priya Nair: Sent.', add: ` ${t}` });
  const r = lintAll([
    { json: B(), inkEdit: tag('#trigger_minigame:case-file|mode=deduction|allowSubmit=true') },
    { json: B(), inkEdit: tag('#trigger_minigame:case-file mode=deduction allowSubmit=true') },
    { json: B(), inkEdit: tag('#trigger_minigame:case-file \\{"mode":"deduction","allowSubmit":true\\}') },
    { json: mut((j) => {
      j.rooms.b_office.npcs[0].eventMappings = [{ eventPattern: 'global_variable_changed:b_briefed',
        openMinigame: { type: 'case-file', minigameData: { mode: 'deduction', allowSubmit: true } } }];
    }) },
    { json: B(), inkEdit: tag('#trigger_minigame:case-file|mode=deduction') },
  ]);
  for (const i of [0, 1, 2]) expectOnly(r[i], 24, "allowSubmit on #trigger_minigame:case-file in 'test/js/fixtures/social_deduction/good/ink/ded_b_security_manager.json' is ignored");
  expectOnly(r[3], 24, "openMinigame on 'ded_b_okoro' sets allowSubmit: put the final call on a case-file object");
  assert.deepEqual(r[4], [], 'a launch tag with no allowSubmit is clean');
});

test('DL20/DL24: a carried casebook (start item) is a board; allowSubmit true on it is DL24, false is silent', { skip }, () => {
  const carry = (md) => (j) => {
    j.rooms.b_office.objects = j.rooms.b_office.objects.filter((o) => o.id !== 'b_board');
    j.startItemsInInventory = [...(j.startItemsInInventory || []), { type: 'case-file', id: 'b_casebook', name: 'Casebook', takeable: true, minigameData: { mode: 'deduction', ...md } }];
  };
  const r = lintAll([
    { json: mut(carry({})) },
    { json: mut(carry({ allowSubmit: true })) },
    { json: mut(carry({ allowSubmit: false })) },
    { json: mut((j) => { carry({})(j); delete j.social.deduction; }) },
  ]);
  assert.deepEqual(r[0], [], 'a carried casebook with no allowSubmit is clean');
  expectOnly(r[1], 24, "allowSubmit on a carried case-file 'b_casebook' is ignored");
  assert.deepEqual(r[2].filter((s) => s.includes('DL24')), [], 'allowSubmit false is silent');
  expectOnly(r[3], 20, "case-file item 'b_casebook' is a deduction board but the scenario has no social.deduction");
});

test('DL20/DL24: a board an NPC holds (itemsHeld) counts as a carried board too', { skip }, () => {
  const held = (md) => (j) => {
    j.rooms.b_office.objects = j.rooms.b_office.objects.filter((o) => o.id !== 'b_board');
    j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_okoro').itemsHeld = [{ type: 'case-file', id: 'b_held_casebook', name: 'Casebook', takeable: true, minigameData: { mode: 'deduction', ...md } }];
  };
  const r = lintAll([
    { json: mut(held({})) },
    { json: mut(held({ allowSubmit: true })) },
    { json: mut((j) => { held({})(j); delete j.social.deduction; }) },
  ]);
  assert.deepEqual(r[0].filter((s) => /DL20|DL24/.test(s)), [], 'a held casebook with no allowSubmit is clean');
  assert.ok(r[1].some((s) => s.includes('DL24') && s.includes("'b_held_casebook'")), 'allowSubmit on a held board is DL24');
  assert.ok(r[2].some((s) => s.includes('DL20') && s.includes("'b_held_casebook'")), 'a held board with no social.deduction is DL20');
});

test('DL24: a takeable placed case-file gets the carried checks too (allowSubmit true is flagged; a fixed board is not)', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { j.rooms.b_office.objects.find((o) => o.id === 'b_board').takeable = true; }) },
    { json: mut((j) => { const o = j.rooms.b_office.objects.find((o) => o.id === 'b_board'); o.takeable = true; o.minigameData.allowSubmit = true; ded(j).verdicts.allowed = [...new Set([...ded(j).verdicts.allowed, 'final'])]; }) },
    { json: mut((j) => { const o = j.rooms.b_office.objects.find((o) => o.id === 'b_board'); o.minigameData.allowSubmit = true; ded(j).verdicts.allowed = [...new Set([...ded(j).verdicts.allowed, 'final'])]; }) },
  ]);
  assert.deepEqual(r[0].filter((s) => s.includes('DL24')), [], 'a takeable board with no allowSubmit is clean');
  expectOnly(r[1], 24, "allowSubmit on a carried case-file 'b_board' is ignored");
  assert.deepEqual(r[2].filter((s) => s.includes('DL24')), [], 'a fixed board may submit');
});

test('DL20b: a carried casebook with `mode` at its top level is warned, naming the item and minigameData', { skip }, () => {
  const carry = (extra) => (j) => {
    j.rooms.b_office.objects = j.rooms.b_office.objects.filter((o) => o.id !== 'b_board');
    j.startItemsInInventory = [...(j.startItemsInInventory || []), { type: 'case-file', id: 'b_casebook', name: 'Casebook', takeable: true, ...extra }];
  };
  const r = lintAll([
    { json: mut(carry({ mode: 'deduction' })) },
    { json: mut(carry({ minigameData: { mode: 'deduction' } })) },
    { json: mut(carry({ mode: 'deduction', minigameData: { mode: 'deduction' } })) },
  ]);
  assert.ok(r[0].some((s) => s.includes('DL20b') && s.includes("'b_casebook'") && s.includes('minigameData')), r[0].join('\n'));
  assert.deepEqual(r[1].filter((s) => s.includes('DL20b')), [], 'mode inside minigameData is clean');
  assert.deepEqual(r[2].filter((s) => s.includes('DL20b')), [], 'both set: the engine reads minigameData, so clean');
});

test('DL24: an item both held by an NPC and granted by give_item is reported once', { skip }, () => {
  const casebook = { type: 'case-file', id: 'b_casebook', name: 'Casebook', takeable: true, minigameData: { mode: 'deduction', allowSubmit: true } };
  const r = lintAll([{ json: mut((j) => {
    j.rooms.b_office.objects = j.rooms.b_office.objects.filter((o) => o.id !== 'b_board');
    const npc = j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_okoro');
    npc.itemsHeld = [...(npc.itemsHeld || []), { ...casebook }];
    j.rooms.b_office.objects.push({ type: 'phone', id: 'b_desk_phone', name: 'Desk phone', takeable: false, triggerOnInteract: [{ type: 'give_item', item: { ...casebook } }] });
  }) }]);
  assert.equal(r[0].filter((s) => s.includes('DL24') && s.includes("'b_casebook'")).length, 1, r[0].join('\n'));
});

// ---- DL1 to DL4 ---------------------------------------------------------------------------------------------

test('DL1: shape, suspects and names', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { ded(j).suspects[3] = 'ded_b_morgen'; }) },
    { json: mut((j) => { delete ded(j).nudge; }) },
    { json: mut((j) => { ded(j).guiltyCount = 5; }) },
    { json: mut((j) => { ded(j).verdictNoun.clear = ''; }) },
    { json: mut((j) => { ded(j).nudge = 'summary'; delete j.globalVariables.deduction_decidable_ded_b_morgan; }) },
    { json: mut((j) => { ded(j).nudge = 'sometimes'; }) },
  ]);
  expectOnly(r[0], 1, "suspect 'ded_b_morgen' is not an NPC in any room", [
    [1, "suspect 'ded_b_morgen' has no social.people name"],
    [3, "fact 'b_morgan_access' names suspect 'ded_b_morgan', which is not a suspect"],
    [13, "global 'deduction_outcome_ded_b_morgen' is not declared"],
    [13, "global 'deduction_verdict_ded_b_morgen' is not declared"],
    [12, "#verdict:report:ded_b_morgan in 'test/js/fixtures/social_deduction/good/ink/ded_b_security_manager.json' names 'ded_b_morgan', which is not a suspect"],
  ]);
  // nudge is optional: an absent nudge is "summary" (9391c4d52), so no DL1 error
  assert.deepEqual(r[1].filter((x) => rule(x) === 1), [], `absent nudge: ${r[1].join('\n')}`);
  expectOnly(r[2], 1, 'guiltyCount must be a whole number from 0 to 4', [[10, 'guiltyCount is 5 but neither the brief nor briefText says so']]);
  expectOnly(r[3], 1, 'verdictNoun.clear must be a non-empty string');
  // R3-E1: "summary" is accepted, and DL13 asks for no decidable globals under it (the runtime writes none)
  assert.deepEqual(r[4].filter((x) => rule(x) === 1 || rule(x) === 13), [], `summary: ${r[4].join('\n')}`);
  expectOnly(r[5], 1, 'must be true, false, "summary", "afterTip" or "afterFull"');
});

test('DL12: a story reading deduction_decidable_* warns unless nudge is true (R3-E1)', { skip }, () => {
  const readsDecidable = (dir) => {
    const f = join(dir, 'ded_b_security_manager.ink');
    writeFileSync(f, `${readFileSync(f, 'utf8')}\nVAR reads_it = deduction_decidable_ded_b_okoro\n`);
  };
  const r = lintAll([
    { json: mut((j) => { ded(j).nudge = 'summary'; }), inkEdit: readsDecidable },
    { json: mut((j) => { ded(j).nudge = false; }), inkEdit: readsDecidable },
    { json: B(), inkEdit: readsDecidable },
  ]);
  const hit = (issues) => issues.filter((x) => rule(x) === 12 && x.includes("reads 'deduction_decidable_ded_b_okoro'"));
  assert.equal(hit(r[0]).length, 1, r[0].join('\n'));
  assert.equal(hit(r[1]).length, 1, r[1].join('\n'));
  assert.equal(hit(r[2]).length, 0, 'nudge: true writes them, so no warning');
});

test('DL2: a clue names an undeclared slot', { skip }, () => {
  const [issues] = lintAll([{ json: mut((j) => { ded(j).clues.no_grievance.slot = 'carry'; }) }]);
  expectOnly(issues, 2, "clue 'no_grievance' names slot 'carry', which is not declared", [
    [3, "suspect 'ded_b_haddad' has 0 cells in slot 'grievance'"],
  ]);
});

test('DL2: a slot emptyHint is a string of 90 characters at most', { skip }, () => {
  const withHint = (v) => ({ json: mut((j) => { ded(j).slots[0].emptyHint = v; }) });
  const [ok, long, notText] = lintAll([withHint('x'.repeat(90)), withHint('x'.repeat(91)), withHint(['Ask at the desk.'])]);
  assert.deepEqual(ok, []);
  for (const issues of [long, notText]) expectOnly(issues, 2, 'emptyHint must be a string of 90 characters or fewer');
});

test('DL3: a third grievance fact breaks the count and exactlyOne', { skip }, () => {
  const [issues] = lintAll([{ json: mut((j) => {
    j.social.intelFacts.b_okoro_grievance_2 = { text: 'Okoro also complained about the rota.', label: 'Okoro: rota complaint',
      subject: 'ded_b_okoro', source: 'hr_cabinet',
      deduction: { suspect: 'ded_b_okoro', clue: 'grievance', routes: [{ via: 'trigger', id: 't_b_hr_summary', place: 'the HR summary in the cabinet' }] } };
    j.globalVariables.se_intel_b_okoro_grievance_2 = false;
    j.triggers.find((t) => t.id === 't_b_hr_summary').actions[0].facts.push('b_okoro_grievance_2');
  }) }]);
  expectOnly(issues, 3, "clue 'grievance' has count 2 but 3 facts hold it");
  assert.ok(issues.some((s) => s.includes("suspect 'ded_b_okoro' holds clue 'grievance' twice")));
});

test('DL4: a malformed rule is an error; an unsatisfiable profile is a warning', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { ded(j).profiles[0].rule = { hasnt: 'grievance' }; }) },
    { json: mut((j) => { ded(j).profiles[0].rule.all.push({ markedAtLeast: 4 }); }) },
  ]);
  expectOnly(r[0], 4, "profile 'insider' rule: unknown key 'hasnt'");
  expectOnly(r[1], 4, "⚠️ SOCIAL: deduction: DL4: profile 'insider' can be true for nobody",
    [[10, 'the brief never says what makes a clue marked'],
      // the profile matches nobody, so the solution's 'insider' and the zero-guilty truth disagree
      [5, "solution says 'ded_b_okoro' is 'insider' but the clues make them 'clear'"], [5, 'the clues make nobody guilty'],
      // with nobody guilty the opening facts clear everyone (DL8)
      [8, 'the opening rooms decide 4 of 4 suspects']]);
});

// ---- DL11, DL13, DL17, DL21, DL23 -----------------------------------------------------------------------------

test('DL11: ko against disableAttacks, and a koImmune suspect', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { ded(j).verdicts.allowed.push('ko'); }) },
    { json: mut((j) => { delete j.disableAttacks; }) },
    { json: mut((j) => { j.rooms.b_office.npcs[0].koImmune = true; }) },
  ]);
  expectOnly(r[0], 11, "verdict kind 'ko' is allowed but disableAttacks is true: nobody can be knocked out",
    [[12, "verdict kind 'ko' is allowed but nothing delivers it"]]);
  expectOnly(r[1], 11, "attacks are on, so a knockout counts as a verdict: add 'ko' to verdicts.allowed");
  expectOnly(r[2], 11, "suspect 'ded_b_okoro' is koImmune");
});

test('DL12: verdict and close wiring', { skip }, () => {
  const nairInk = (from, to) => (dir) => {
    const f = join(dir, 'ded_b_security_manager.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace(from, to));
  };
  const r = lintAll([
    { json: B(), inkEdit: nairInk('+ [Not yet] -> END\n', '') },
    { json: mut((j) => { ded(j).stakes.onClose = []; }) },
    { json: B(), inkEdit: nairInk('Sent. #verdict_close', 'Sent. #verdict_close #set_global:b_heard_alarm:true') },
    { json: mut((j) => {
      j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_security_manager').eventMappings = [
        { eventPattern: 'global_variable_changed:deduction_closed', conversationMode: 'phone-chat', targetKnot: 'report_hub', delayMs: 600 }];
    }) },
    { json: mut((j) => { j.social.characters.ded_b_tomas.thresholds = j.social.characters.ded_b_tomas.thresholds.filter((t) => t.id !== 'reports'); }) },
    { json: mut((j) => { ded(j).verdicts.allowed.push('final'); }) },
  ]);
  // §8's case (co-fires: none) and §11.5's three
  expectOnly(r[0], 12, "#verdict_close in knot 'send' has no 'Not yet' choice beside it");
  expectOnly(r[1], 12, "close route in knot 'send' leaves no way to the ending");
  expectOnly(r[2], 12, "tag '#set_global:b_heard_alarm:true' follows #verdict_close in knot 'send': put it first");
  expectOnly(r[3], 12, "conversation on 'deduction_closed' for 'ded_b_security_manager' can end the debrief");
  expectOnly(r[4], 12, "witness 'ded_b_tomas' has no social.characters entry with a reports threshold");
  expectOnly(r[5], 12, "verdict kind 'final' is allowed but nothing delivers it");
});

test('DL12: verdictBeat "ink" warns about a #verdict line with no deduction_outcome branch; silent without the key; solvedTaskLost needs solvedTask', { skip }, () => {
  const r = lintAll([
    { json: B() },
    { json: mut((j) => { ded(j).verdictBeat = 'ink'; }) },
    { json: mut((j) => { ded(j).stakes.solvedTaskLost = 'verdict'; delete ded(j).stakes.solvedTask; }) },
  ]);
  assert.ok(!r[0].some((s) => s.includes('verdictBeat')), r[0].join('\n'));
  assert.ok(r[1].some((s) => rule(s) === 12 && s.includes('verdictBeat "ink" silences the outcome toast') && s.includes('has no branch on deduction_outcome_')), r[1].join('\n'));
  assert.ok(r[2].some((s) => s.includes('stakes.solvedTaskLost needs stakes.solvedTask')), r[2].join('\n'));
});

test('DL14: stakes.wrongNameClosesTalk must be a boolean, and warns when no cell has a via npc route naming a suspect', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => {
      ded(j).stakes.wrongNameClosesTalk = true;
      j.social.intelFacts.b_okoro_device.deduction.routes.push({ via: 'npc', id: ded(j).suspects[0] });
    }) },
    { json: mut((j) => { ded(j).stakes.wrongNameClosesTalk = 'yes'; }) },
    { json: mut((j) => {
      ded(j).stakes.wrongNameClosesTalk = true;
      for (const c of Object.values(j.social.intelFacts)) {
        if (c.deduction && Array.isArray(c.deduction.routes)) c.deduction.routes = c.deduction.routes.filter((x) => x.via !== 'npc');
      }
    }) },
    { json: mut((j) => {
      ded(j).stakes.wrongNameClosesTalk = true;
      for (const c of Object.values(j.social.intelFacts)) {
        if (c.deduction && Array.isArray(c.deduction.routes)) c.deduction.routes.forEach((x) => { if (x.via === 'npc') x.id = 'not_a_suspect'; });
      }
    }) },
  ]);
  assert.ok(!r[0].some((s) => s.includes('wrongNameClosesTalk')), r[0].join('\n'));
  assert.ok(r[1].some((s) => s.includes('stakes.wrongNameClosesTalk must be true or false')), r[1].join('\n'));
  assert.ok(r[2].some((s) => s.includes('wrongNameClosesTalk is set but no cell has a via npc route naming a suspect')), r[2].join('\n'));
  assert.ok(r[3].some((s) => s.includes('wrongNameClosesTalk is set but no cell has a via npc route naming a suspect')), r[3].join('\n'));
});

test('DL7: closedText must be a non-empty string, and warns on a route that can never close', { skip }, () => {
  const npc = (j) => j.social.intelFacts.b_okoro_device.deduction.routes.find((x) => x.via === 'npc');
  const suspectRoute = (talk) => (j) => {
    if (talk) ded(j).stakes.wrongNameClosesTalk = true;
    j.social.intelFacts.b_okoro_device.deduction.routes.push({ via: 'npc', id: ded(j).suspects[0], closedText: 'They will not talk now.' });
  };
  const r = lintAll([
    { json: mut((j) => { npc(j).closedText = 'They will not talk now.'; }) },
    { json: mut((j) => { npc(j).closedText = '  '; }) },
    { json: mut((j) => { npc(j).closedText = 7; }) },
    { json: mut((j) => { j.globalVariables.b_okoro_cold = false; npc(j).closedBy = 'b_okoro_cold'; npc(j).closedText = 'They will not talk now.'; }) },
    { json: mut(suspectRoute(true)) },
    { json: mut(suspectRoute(false)) },
  ]);
  const about = (i) => r[i].filter((s) => s.includes('closedText'));
  assert.equal(about(0).length, 1, r[0].join('\n'));
  assert.ok(about(0)[0].startsWith('⚠') && about(0)[0].includes('can never close'), about(0)[0]);
  for (const i of [1, 2]) assert.ok(about(i).length === 1 && about(i)[0].startsWith('❌') && about(i)[0].includes('not a non-empty string'), r[i].join('\n'));
  assert.deepEqual(about(3), [], r[3].join('\n'));
  assert.deepEqual(about(4), [], r[4].join('\n'));
  assert.equal(about(5).length, 1, r[5].join('\n'));
});

test('DL12: onClose opens a room whose object starts the call that writes the ending', { skip }, () => {
  const lantern = (name) => mut((j) => {
    ded(j).stakes.onClose = [{ type: 'unlock_door', room_id: 'b_server' }];
    j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_security_manager').eventMappings = [
      { eventPattern: 'object_interacted', condition: `data.objectName === '${name}' && globalVars.deduction_closed`,
        conversationMode: 'phone-chat', targetKnot: 'after_close' }];
  });
  const ends = (dir) => {
    const f = join(dir, 'ded_b_security_manager.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace('Thanks for tonight.', 'Thanks for tonight. #complete_task:b_case_closed'));
  };
  const r = lintAll([{ json: lantern('Badge log'), inkEdit: ends }, { json: lantern('Case board'), inkEdit: ends }]);
  const dl12 = (issues) => issues.filter((s) => s.includes('leaves no way to the ending'));
  assert.deepEqual(dl12(r[0]), [], "the Badge log's call in the opened b_server completes the ending task");
  expectOnly(r[1], 12, "close route in knot 'send' leaves no way to the ending");
});

test('DL13: every case global is declared, not imported', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { delete j.globalVariables.deduction_outcome_ded_b_morgan; }) },
    { json: mut((j) => { delete j.globalVariables.deduction_decidable_ded_b_morgan; }) },
    { json: mut((j) => { delete j.globalVariables.se_intel_b_haddad_device; }) },
    { json: mut((j) => { j.globalVariables.deduction_closed = ''; }) },
  ]);
  expectOnly(r[0], 13, "global 'deduction_outcome_ded_b_morgan' is not declared");
  expectOnly(r[1], 13, "global 'deduction_decidable_ded_b_morgan' is not declared");
  expectOnly(r[2], 13, "global 'se_intel_b_haddad_device' is not declared", [],
    ["global 'se_intel_b_haddad_device' (fact 'b_haddad_device' of social.intelFacts) is not declared"]);
  expectOnly(r[3], 13, "global 'deduction_closed' must start as false");
});

test('DL17: final_call/ leaves finalCall.requireGlobal undeclared', { skip }, () => {
  const fc = () => load('final_call');
  const r = lintAll([
    { fixture: 'final_call', json: fc() },
    { fixture: 'final_call', json: mut((j) => { j.globalVariables.b_ready = false; }, fc) },
  ]);
  expectOnly(r[0], 17, "finalCall.requireGlobal 'b_ready' is not declared");
  assert.deepEqual(r[1], [], 'final_call/ with b_ready declared is clean');
  const [onB] = lintAll([{ json: mut((j) => { ded(j).verdicts.finalCall = { requiresAll: false }; }) }]);
  expectOnly(onB, 17, "verdicts.finalCall is set but 'final' is not in verdicts.allowed");
});

test('DL18: every cell has a route that exists, grants it and has a place', { skip }, () => {
  const fact = (j, f) => j.social.intelFacts[f].deduction;
  const r = lintAll([
    { json: mut((j) => { fact(j, 'b_haddad_grievance').routes = [{ via: 'trigger', id: 't_b_badge_log', place: 'the badge log in the server room' }]; }) },
    { json: mut((j) => { delete fact(j, 'b_okoro_access').routes[0].place; }) },
    { json: mut((j) => { fact(j, 'b_morgan_device').routes.push({ via: 'timer', id: 't_b_nowhere', place: 'a timer' }); }) },
    { json: mut((j) => { j.social.people.find((p) => p.id === 'ded_b_tomas').name = ''; }) },
    { json: mut((j) => {
      j.rooms.b_server.objects.push({ type: 'notes', id: 'b_mug', name: 'Mug', hasFingerprint: true, fingerprintOwner: 'ded_b_haddad' },
        { type: 'notes', id: 'b_cup', name: 'Cup', hasFingerprint: true, fingerprintOwner: 'ded_b_haddad' });
      j.triggers.push({ id: 't_b_prints', on: 'fingerprint_identified:ded_b_haddad', where: { objectId: 'b_mug' }, actions: [{ type: 'emit_event', event_name: 'b_prints' }] });
    }) },
  ]);
  // §8's case: Haddad's cell leaves the opening facts, but both grievance copies are still seen there, so DL8 stays
  // quiet; the HR summary's grant is now unlisted (DL18's warning, DL30's error).
  expectOnly(r[0], 18, "fact 'b_haddad_grievance' lists route trigger 't_b_badge_log', which grants nothing of the kind", [
    [18, "fact 'b_haddad_grievance' is granted by trigger 't_b_hr_summary', which its routes do not list"],
    [30, "cell 'b_haddad_grievance' is granted by trigger 't_b_hr_summary', which its routes do not declare"],
  ]);
  expectOnly(r[1], 18, "route trigger 't_b_badge_log' of fact 'b_okoro_access' has no place");
  expectOnly(r[2], 18, "fact 'b_morgan_device' lists route timer 't_b_nowhere', which does not exist");
  expectOnly(r[3], 18, "route npc 'ded_b_tomas' of fact 'b_okoro_device' has no place, and 'ded_b_tomas' has no social.people name");
  expectOnly(r[4], 18, "trigger 't_b_prints' fires on fingerprint_identified:ded_b_haddad, whose prints are on 2 objects");
});

test('DL21: layout/ gives the only guilty suspect more device cells than every innocent', { skip }, () => {
  const [issues] = lintAll([{ fixture: 'layout', json: load('layout') }]);
  expectOnly(issues, 21, "every guilty suspect has more 'device' cells than every innocent; the board shows it before any clue");
});

test('DL23: a profile whose words do not name a clue it reads', { skip }, () => {
  const [issues] = lintAll([{ json: mut((j) => { ded(j).clues.personal_device.label = 'unregistered phone'; }) }]);
  expectOnly(issues, 23, "profile 'insider' text does not name clue 'personal_device' ('unregistered phone')");
});

// ---- DL25, DL26 on fixture B (triggers.rb, P10-C1's rules) ----------------------------------------------------

test('DL25 and DL26: B mutations', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { j.rooms.b_office.objects.find((o) => o.id === 'hr_cabinet').triggerOnInteract = [{ type: 'grant_fact', fact: 'b_okoro_grievance' }]; }) },
    { json: mut((j) => { j.rooms.b_server.objects.find((o) => o.id === 'b_device_list').triggerOnInteract = [{ type: 'grant_fact', fact: 'b_okoro_device' }]; }) },
  ]);
  // DL30 co-fires on both: a triggerOnInteract grant the cell's routes do not declare.
  // hr_cabinet is PIN-locked and the fact is a cell: an error since lints_extra X13
  expectOnly(r[0], 25, "❌ ERROR: TRIGGERS: DL25: triggerOnInteract on pin-locked 'hr_cabinet' grants deduction cell 'b_okoro_grievance' on the first click",
    [[30, "cell 'b_okoro_grievance' is granted by object 'hr_cabinet', which its routes do not declare"],
      [18, "fact 'b_okoro_grievance' is granted by object 'hr_cabinet', which its routes do not list"],
      [42, "'hr_cabinet' grants case facts with no text to read"]]);
  expectOnly(r[1], 26, "triggerOnInteract on 'b_device_list' grants 'b_okoro_device' and returns before its contents",
    [[30, "cell 'b_okoro_device' is granted by object 'b_device_list', which its routes do not declare"],
      [18, "fact 'b_okoro_device' is granted by object 'b_device_list', which its routes do not list"],
      [42, "'b_device_list' grants case facts with no text to read"]]);
});

// ---- DL28, DL29 ----------------------------------------------------------------------------------------------

test('DL28: a cell that comes only from dusting', { skip }, () => {
  const mug = (j) => {
    j.rooms.b_server.objects.push({ type: 'notes', id: 'b_mug', name: 'Mug', hasFingerprint: true, fingerprintOwner: 'ded_b_haddad' });
    j.triggers.push({ id: 't_b_mug', on: 'fingerprint_identified:ded_b_haddad', where: { objectId: 'b_mug' },
      actions: [{ type: 'grant_fact', fact: 'b_haddad_device' }] });
    const list = j.triggers.find((t) => t.id === 't_b_device_list').actions[0];
    list.facts = list.facts.filter((f) => f !== 'b_haddad_device');
    j.social.intelFacts.b_haddad_device.deduction.routes = [{ via: 'trigger', id: 't_b_mug', place: 'the mug in the server room' }];
  };
  const r = lintAll([
    { json: mut(mug) },
    { json: mut((j) => { mug(j); j.social.intelFacts.b_haddad_device.deduction.routes.push({ via: 'npc', id: 'ded_b_tomas' }); }),
      inkEdit: appendInk('ded_b_tomas', { after: 'staff network. #grant_fact:b_okoro_device', add: '\nTomás Rivera: Haddad has a phone too. #grant_fact:b_haddad_device' }) },
  ]);
  expectOnly(r[0], 28, "fact 'b_haddad_device' comes only from dusting: add a fallback route");
  assert.deepEqual(r[1], [], 'a second route that is not dusting is quiet');
});

test('DL29: a verdict armed by the nudge', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => {
      j.triggers.push({ id: 't_b_auto', on: 'global_variable_changed:deduction_decidable_ded_b_okoro',
        actions: [{ type: 'verdict', kind: 'report', suspect: 'ded_b_okoro', value: 'guilty' }] });
    }) },
    { json: mut((j) => { j.rooms.b_office.objects.push({ type: 'notes', id: 'b_seal', name: 'Seal', minigameData: { authVar: 'deduction_decidable_ded_b_okoro' } }); }) },
  ]);
  expectOnly(r[0], 29, "trigger 't_b_auto' runs a verdict on 'deduction_decidable_ded_b_okoro': arm a verdict from a call or an earned global, never the nudge",
    [[12, 'a verdict action under when: "final"']]);
  expectOnly(r[1], 29, "object 'b_seal' arms on 'deduction_decidable_ded_b_okoro'");
});

// ---- DL27, DL33 ------------------------------------------------------------------------------------------------

const shiftLog = (cb) => (j) => {
  j.rooms.b_office.objects.push({ type: 'command_board', id: 'b_shift_log', name: 'Shift log', takeable: false, observations: 'The shift log.', commandBoard: cb });
};

test('DL27: a command board shows no grade, and a cell text ships only in the fact form', { skip }, () => {
  const r = lintAll([
    { json: mut(shiftLog({ timeline: [{ id: 'e1', text: 'Okoro named.', condition: "globalVars.deduction_outcome_ded_b_okoro === 'right_guilty'" }] })) },
    { json: mut(shiftLog({ timeline: [{ id: 'e2', text: 'Badge log read.', condition: 'globalVars.se_intel_b_okoro_access' }] })) },
    { json: mut(shiftLog({ timeline: [{ id: 'e3', fact: 'b_okoro_badge' }] })) },
    { json: mut(shiftLog({ statusRows: [{ id: 'r1', states: [{ condition: 'globalVars.se_intel_b_okoro_access', label: 'Seen' }] }] })) },
    { json: mut(shiftLog({ timeline: [{ id: 'e4', fact: 'b_okoro_access' }, { id: 'e5', text: 'Shift started.', watch: 'b_briefed' }] })) },
  ]);
  expectOnly(r[0], 27, "command board 'b_shift_log' reads 'deduction_outcome_ded_b_okoro': a case display must not show the grade",
    ['ded_b_lindqvist', 'ded_b_haddad', 'ded_b_morgan'].map((s) => [32, `nothing tests that value for '${s}'`]));
  expectOnly(r[1], 27, "timeline entry 'e2' reads 'se_intel_b_okoro_access' in the text form");
  expectOnly(r[2], 27, "names fact 'b_okoro_badge', which is not a social.intelFacts id");
  expectOnly(r[3], 27, "status row reads 'se_intel_b_okoro_access'");
  assert.deepEqual(r[4], [], 'the fact form and a plain watch are clean');
});

test('DL33: a client route writes a server-written global', { skip }, () => {
  const r = lintAll([
    { json: B(), inkEdit: appendInk('ded_b_security_manager', { after: 'Priya Nair: Sent.', add: ' #set_global:deduction_closed:true' }) },
    { json: mut((j) => { j.triggers[0].actions.push({ type: 'set_global', key: 'b_insider_named', value: true }); }) },
    { json: mut((j) => { j.rooms.b_office.npcs[0].globalVarOnKO = 'deduction_outcome_ded_b_okoro'; }) },
    { json: mut((j) => { j.rooms.b_office.npcs[0].eventMappings = [{ eventPattern: 'global_variable_changed:b_briefed', setGlobal: { deduction_solved: true } }]; }) },
  ]);
  expectOnly(r[0], 33, "global 'deduction_closed' is written by the server; ink 'test/js/fixtures/social_deduction/good/ink/ded_b_security_manager.ink' sets it too");
  expectOnly(r[1], 33, "global 'b_insider_named' is written by the server; a set_global action sets it too");
  expectOnly(r[2], 33, "global 'deduction_outcome_ded_b_okoro' is written by the server; NPC 'ded_b_okoro' globalVarOnKO sets it too");
  expectOnly(r[3], 33, "global 'deduction_solved' is written by the server; an eventMappings setGlobal sets it too",
    [[13, "global 'deduction_solved' is not declared"]]);
});

// ---- DL10, DL14, DL15, DL22, DL30, DL31, DL32 --------------------------------------------------------------------

test('DL5: the solution equals the truth', { skip }, () => {
  const sol = (j) => ded(j).solution;
  const r = lintAll([
    { json: mut((j) => {
      const f = j.social.intelFacts;
      [f.b_okoro_grievance.deduction.clue, f.b_haddad_grievance.deduction.clue] = [f.b_haddad_grievance.deduction.clue, f.b_okoro_grievance.deduction.clue];
    }) },
    { json: mut((j) => { sol(j).ded_b_haddad = 'insider'; delete sol(j).ded_b_morgan; sol(j).ded_b_nobody = null; }) },
    { json: mut((j) => { ded(j).guiltyCount = 2; }) },
  ]);
  // §8's case: the truth then has zero guilty; DL21 stays quiet (equal cells in every slot)
  expectOnly(r[0], 5, "solution says 'ded_b_okoro' is 'insider' but the clues make them 'clear'", [[5, 'the clues make nobody guilty']]);
  expectOnly(r[1], 5, "solution says 'ded_b_haddad' is 'insider' but the clues make them 'clear'", [
    [5, "solution has no entry for 'ded_b_morgan'"],
    [5, "solution names 'ded_b_nobody', which is not a suspect"],
  ]);
  // with guiltyCount 2 the pigeonhole step convicts two from the opening facts (DL8)
  expectOnly(r[2], 5, 'guiltyCount is 2 but the clues make 1 guilty', [[10, 'guiltyCount is 2 but neither the brief nor briefText says so'],
    [8, 'the opening rooms make 2 of 4 suspects guilty'], [8, 'the opening rooms decide 4 of 4 suspects']]);
});

test('DL7: a fadable fact keeps a route the fade cannot close', { skip }, () => {
  const tamper = (j) => { j.timers = [{ id: 'b_t_wipe', delayMs: 60000, actions: [{ type: 'deduction_tamper', facts: ['b_okoro_access'] }] }]; };
  const TAMPER32 = [32, "the tampering before disclosure fades only guilty suspects' cells (b_okoro_access)"];
  // A fadable b_okoro_access with its fade declared and a second, gated copy of the badge log that the fade closes
  const faded = (cond = '!globalVars.deduction_faded_b_okoro_access') => (j) => {
    tamper(j);
    j.globalVariables.deduction_faded_b_okoro_access = false;
    j.triggers.push({ id: 't_b_badge_copy', on: 'global_variable_changed:b_badge_log_done', ...(cond ? { condition: cond } : {}),
      actions: [{ type: 'grant_fact', fact: 'b_okoro_access' }] });
    j.social.intelFacts.b_okoro_access.deduction.routes.push({ via: 'trigger', id: 't_b_badge_copy', place: 'a copy of the badge log', closedBy: 'deduction_faded_b_okoro_access' });
  };
  const r = lintAll([
    { json: mut(tamper) },
    { json: mut(faded()) },
    { json: mut(faded(null)) },
    { json: mut((j) => { faded()(j); j.social.intelFacts.b_okoro_access.deduction.routes[0].closedBy = 'deduction_faded_b_okoro_access'; }) },
    { json: mut((j) => { faded()(j); j.social.intelFacts.b_okoro_access.deduction.routes.at(-1).id = 't_b_badge_log'; }) },
    { json: mut((j) => { j.social.intelFacts.b_okoro_device.deduction.routes[0].closedBy = 'b_list_wiped'; }) },
  ]);
  // §8's case: DL13 co-fires for the undeclared fade global; not DL6 (the badge log has no closedBy)
  expectOnly(r[0], 7, "fact 'b_okoro_access' can be destroyed but 'deduction_faded_b_okoro_access' is not declared as false", [
    [7, "fact 'b_okoro_access' can be destroyed but no route is closedBy 'deduction_faded_b_okoro_access'"],
    [13, "global 'deduction_faded_b_okoro_access' is not declared"], TAMPER32]);
  expectOnly(r[1], 32, TAMPER32[1]);
  assert.ok(!r[1].some((s) => rule(s) === 7), 'a declared, gated fade with an open route beside it is quiet');
  expectOnly(r[2], 7, "route trigger 't_b_badge_copy' of fact 'b_okoro_access' is closedBy 'deduction_faded_b_okoro_access' but its condition does not name it", [TAMPER32]);
  expectOnly(r[3], 7, "fact 'b_okoro_access' can be destroyed but has no other route", [
    [7, "route trigger 't_b_badge_log' of fact 'b_okoro_access' is closedBy 'deduction_faded_b_okoro_access' but its condition does not name it"], TAMPER32]);
  expectOnly(r[4], 7, "route trigger 't_b_badge_log' of fact 'b_okoro_access' is both closedBy 'deduction_faded_b_okoro_access' and open", [
    [7, "route trigger 't_b_badge_log' of fact 'b_okoro_access' is closedBy 'deduction_faded_b_okoro_access' but its condition does not name it"],
    [18, "fact 'b_okoro_access' is granted by trigger 't_b_badge_copy', which its routes do not list"],
    [30, "cell 'b_okoro_access' is granted by trigger 't_b_badge_copy', which its routes do not declare"], TAMPER32]);
  expectOnly(r[5], 7, "route trigger 't_b_device_list' of fact 'b_okoro_device' is closedBy 'b_list_wiped', which is not declared as a bool", [
    [7, "route trigger 't_b_device_list' of fact 'b_okoro_device' is closedBy 'b_list_wiped' but its condition does not name it"]]);
});

test('DL10: the brief holds each profile, implies no count, and says guiltyCount', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { ded(j).verdictNoun.clear = 'Not the ENTROPY agent'; }) },
    { json: mut((j) => { j.scenario_brief = j.scenario_brief.replace(' and raised a grievance in the last month', ''); }) },
    { json: mut((j) => { ded(j).guiltyCount = 1; }) },
    { json: mut((j) => { ded(j).guiltyCount = 1; ded(j).stakes.briefText += ' One of them is the insider.'; j.scenario_brief += ' One of them is the insider.'; }) },
    { json: B(), inkEdit: appendInk('ded_b_security_manager', { after: 'Priya Nair: Sent.', add: ' The one who did this will be found.' }) },
  ]);
  expectOnly(r[0], 10, "'Not the ENTROPY agent' implies there is one ENTROPY agent");
  expectOnly(r[1], 10, "profile 'insider' text \"");
  assert.ok(r[1].some((s) => s.includes('is not in the brief (scenario_brief): copy it there verbatim')), r[1].join('\n'));
  expectOnly(r[2], 10, 'guiltyCount is 1 but neither the brief nor briefText says so');
  assert.deepEqual(r[3].filter((s) => rule(s) === 10), [], 'a count that matches guiltyCount, said in the brief, is quiet');
  expectOnly(r[4], 10, "'The one who' implies there is one ENTROPY agent (ink of 'ded_b_security_manager')");
});

test('DL14: showMarked is a boolean, "key" or a readable condition over declared globals', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { ded(j).showMarked = false; }) },
    { json: mut((j) => { ded(j).showMarked = 'globalVars.c_released_x === true'; }) },
    { json: mut((j) => { ded(j).showMarked = 'sometimes'; }) },
    { json: mut((j) => { ded(j).showMarked = 3; }) },
  ]);
  assert.deepEqual(r[0].filter((m) => /showMarked/.test(m)), [], 'false is fine');
  expectOnly(r[1], 14, "deduction 'showMarked' reads 'c_released_x', which is not declared");
  expectOnly(r[2], 14, "deduction 'showMarked' must be true, false, \"key\" or a condition the engine can read");
  expectOnly(r[3], 14, "deduction 'showMarked' must be true, false, \"key\" or a condition the engine can read");
});

test('DL14: references, keys and the solved task', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => {
      ded(j).stakes.onWrongGuilty.push({ type: 'remove_item', item: 'b_cabinet_key' });
      j.rooms.b_office.objects.push({ type: 'key', id: 'b_cabinet_key', name: 'Cabinet key', takeable: true, observations: 'A small key.' });
    }) },
    { json: mut((j) => { ded(j).debrief.notes[0].condition = "globalVars.c_released_x === true"; }) },
    { json: mut((j) => { ded(j).stakes.onWrongGuilty.push({ type: 'reveal_hostile', npcs: ['ded_b_okoro'] }); }) },
    { json: mut((j) => { ded(j).stakes.onRightGuilty.push({ type: 'give_item', item: { id: 'medal', type: 'notes', name: 'Medal' } }); }) },
    { json: mut((j) => { ded(j).stakes.onClose.push({ type: 'complete_task', taskId: 'b_case_solved' }); }) },
    { json: mut((j) => { ded(j).stakes.onRightGuilty.push({ type: 'set_global', key: 'b_insider_named', value: true, colour: 'red' }); }) },
    { json: mut((j) => { j.triggers[0].actions.push({ type: 'verdict', suspect: 'ded_b_okoro', value: 'clear', kind: 'report' }); }) },
    { json: B(), inkEdit: appendInk('ded_b_lindqvist', { after: '4417', add: ' #unlock_door:b_server' }) },
    { json: mut((j) => { ded(j).onEarn = { b_okoro_access: [{ type: 'emit_event', event_name: 'x' }] }; }) },
  ]);
  expectOnly(r[0], 14, "remove_item names 'b_cabinet_key', a key: keys cannot be removed",
    [[9, "stakes.rigidity is 'light' but onWrongGuilty holds remove_item, which is 'costly'"]]);
  expectOnly(r[1], 14, "debrief note for 'ded_b_lindqvist' reads 'c_released_x', which is not declared");
  expectOnly(r[2], 14, "stakes list 'onWrongGuilty' action type 'reveal_hostile' is unknown");
  expectOnly(r[3], 14, "stakes list 'onRightGuilty' holds give_item; give the item from ink or a triggerOnInteract");
  expectOnly(r[4], 14, "something completes solved task 'b_case_solved'");
  expectOnly(r[5], 14, "stakes list 'onRightGuilty' action 'set_global' has unknown key 'colour'");
  expectOnly(r[6], 14, "verdict action on 'ded_b_okoro' is clear but kind 'report'", [[12, 'a verdict action under when: "final"']]);
  expectOnly(r[7], 14, "NPC 'ded_b_lindqvist' unlocks 'b_server' in its ink but its unlockable does not list it");
  expectOnly(r[8], 14, "onEarn.b_okoro_access holds 'emit_event'");
});

test('DL15: banned terms in data and ink; _allowTerms exempts', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { ded(j).clues.no_personal_device.label = 'the brass token'; }) },
    { json: B(), inkEdit: appendInk('ded_b_okoro', { after: 'on the console all night.', add: ' My session token expired.' }) },
    { json: B(), inkEdit: appendInk('ded_b_okoro', { after: 'on the console all night.', add: ' I sat with the mystic.' }) },
    { json: mut((j) => { ded(j).clues.no_personal_device.label = 'the brass token'; ded(j)._allowTerms = ['token']; ded(j)._why = 'test'; }) },
  ]);
  expectOnly(r[0], 15, "player-facing text uses 'token' (clue 'no_personal_device' label)");
  expectOnly(r[1], 15, "⚠️ SOCIAL: deduction: DL15: player-facing text uses 'token' (ink of 'ded_b_okoro')");
  expectOnly(r[2], 15, "❌ ERROR: SOCIAL: deduction: DL15: player-facing text uses 'mystic' (ink of 'ded_b_okoro')");
  assert.deepEqual(r[3].filter((s) => rule(s) === 15), [], '_allowTerms exempts the word');
});

test('DL22: a lost case can still reach its ending', { skip }, () => {
  const aim = (j) => j.objectives[0];
  const r = lintAll([
    { json: mut((j) => { aim(j).concludeRequires = { tasksCompleted: ['b_case_solved'] }; }) },
    { json: mut((j) => {
      ded(j).stakes.onClose.push({ type: 'emit_event', event_name: 'b_filed_evt' });
      j.triggers.push({ id: 't_b_filed', on: 'b_filed_evt', actions: [{ type: 'set_global', key: 'b_filed', value: true }] });
      j.globalVariables.b_filed = false;
      aim(j).concludeRequires = { globals: ['b_filed'] };
    }) },
    { json: mut((j) => { aim(j).concludeRequires = { tasksCompleted: ['b_case_closed'] }; }) },
    { json: mut((j) => { aim(j).concludeRequires = { globals: ['b_insider_named'] }; }) },
  ]);
  expectOnly(r[0], 22, "aim 'b_night_shift' waits on solved task 'b_case_solved', which a lost case skips: the mission could never conclude");
  expectOnly(r[1], 22, "aim 'b_night_shift' waits on 'b_filed', which onClose sets only after the conclusion call");
  expectOnly(r[2], 22, "⚠️ SOCIAL: deduction: DL22: aim 'b_night_shift' waits on 'b_case_closed', which the case completes at Finish");
  expectOnly(r[3], 22, "aim 'b_night_shift' waits on 'b_insider_named', which only an outcome list sets");
});

test('DL30: every cell can be earned or checked by the server', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { j.social.intelFacts.b_okoro_access.deduction.routes = []; }) },
    { json: mut((j) => {
      j.rooms.b_office.npcs[0].eventMappings = [{ eventPattern: 'global_variable_changed:b_briefed', actions: [{ type: 'grant_fact', fact: 'b_morgan_device' }] }];
    }) },
  ]);
  expectOnly(r[0], 30, "cell 'b_okoro_access' is granted by trigger 't_b_badge_log', which its routes do not declare: the server would refuse the claim", [
    [30, "cell 'b_okoro_access' has no route the server can earn or check"],
    [18, "fact 'b_okoro_access' has no route"],
    [18, "fact 'b_okoro_access' is granted by trigger 't_b_badge_log', which its routes do not list"],
  ]); // DL8 stays quiet: the badge log was never an opening route, so the opening facts do not move
  expectOnly(r[1], 30, "cell 'b_morgan_device' is granted by eventMappings of 'ded_b_okoro', which cannot claim a cell");
});

test('DL30: a trigger route on an item its NPC never hands over is a KO drop (a bare #give_item gives nothing)', { skip }, () => {
  const bare = (dir) => {
    const f = join(dir, 'ded_b_lindqvist.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace('#give_item:notes', '#give_item'));
  };
  const r = lintAll([{ json: B(), inkEdit: bare }]);
  expectOnly(r[0], 30, "cell 'b_lindqvist_grievance': trigger route 't_b_complaint_copy' has no room (a KO drop)");
});

test('DL30: a start item never earns a cell; a room item\'s revealsFacts does', { skip }, () => {
  // b_okoro_access leaves the badge log and its routes; the only award is an item's revealsFacts
  const award = (place) => (j) => {
    j.social.intelFacts.b_okoro_access.deduction.routes = [];
    const log = j.triggers.find((t) => t.id === 't_b_badge_log').actions[0];
    log.facts = log.facts.filter((f) => f !== 'b_okoro_access');
    const item = { type: 'notes', id: 'b_old_log', name: 'Old badge log', takeable: true, revealsFacts: ['b_okoro_access'] };
    if (place === 'start') j.startItemsInInventory = [item]; else j.rooms.b_office.objects.push(item);
  };
  const r = lintAll([{ json: mut(award('start')) }, { json: mut(award('room')) }]);
  // earned_facts.rb drops cell ids from start items in a case (25051d12a), so nothing earns the cell
  expectOnly(r[0], 30, "cell 'b_okoro_access' has no route the server can earn or check", [[18, "fact 'b_okoro_access' has no route"]]);
  assert.deepEqual(r[1], [], 'a room item\'s revealsFacts earns the cell');
});

test('DL31: a suspect\'s own word is not a clue', { skip }, () => {
  const own = (j) => { j.social.intelFacts.b_okoro_device.deduction.routes.push({ via: 'npc', id: 'ded_b_okoro' }); };
  const ink = appendInk('ded_b_okoro', { after: 'on the console all night.', add: '\nNgozi Okoro: I keep my phone on me. #grant_fact:b_okoro_device' });
  const r = lintAll([
    { json: mut(own), inkEdit: ink },
    { json: mut((j) => { own(j); j.social.intelFacts.b_okoro_device.deduction.routes.at(-1)._why = 'She shows you the phone.'; }), inkEdit: ink },
  ]);
  expectOnly(r[0], 31, "cell 'b_okoro_device' is granted by its own suspect 'ded_b_okoro'");
  assert.deepEqual(r[1], [], 'a _why on the route is quiet');
});

test('DL32: nothing the browser receives names the answer', { skip }, () => {
  const rename = () => JSON.parse(JSON.stringify(B()).replaceAll('b_okoro_access', 'b_okoro_access_out_of_role'));
  const r = lintAll([
    { json: rename() },
    { json: mut((j) => { j.rooms.b_kitchen.npcs.push({ id: 'okoro_double', displayName: 'Ngozi Okoro', npcType: 'person', behavior: { initiallyHidden: true } }); }) },
    { json: B(), inkEdit: appendInk('ded_b_security_manager', { after: 'Thanks for tonight.', add: '\n{ deduction_outcome_ded_b_lindqvist == "wrong_guilty": Priya Nair: Sorry, Erik. }' }) },
    { json: mut((j) => {
      ded(j).stakes.suspects = { ded_b_lindqvist: { onWrongGuilty: [{ type: 'set_global', key: 'b_erik_upset', value: true }] } };
      j.globalVariables.b_erik_upset = false;
      j.objectives[0].tasks[1].title = 'Send the shift report';
      j.triggers.push({ id: 't_b_upset', on: 'global_variable_changed:b_erik_upset', actions: [{ type: 'emit_event', event_name: 'b_upset' }] });
    }) },
    { json: mut((j) => {
      j.triggers.push({ id: 't_b_tamper', on: 'global_variable_changed:b_briefed', actions: [{ type: 'deduction_tamper', facts: ['b_okoro_access'] }] });
      j.globalVariables.deduction_faded_b_okoro_access = false;
    }) },
    { json: mut((j) => { j.triggers.push({ id: 't_b_hook', on: 'global_variable_changed:se_intel_b_okoro_device', actions: [{ type: 'emit_event', event_name: 'b_hook' }] }); }) },
    { json: mut((j) => { j.rooms.b_office.objects.push({ type: 'notes', id: 'b_memo', name: 'Memo', takeable: true, readable: true, observations: 'Okoro badged in out of role again.' }); }) },
    // opening facts name nobody: Okoro's device (Tomás, in the kitchen) and grievance (the cabinet's free code)
    { json: mut((j) => { j.rooms.b_office.objects.push({ type: 'notes', id: 'b_memo', name: 'Memo', takeable: true, readable: true, observations: 'Okoro brought a personal device in again.' }); }) },
    { json: mut((j) => {
      j.triggers.push({ id: 't_b_tamper', on: 'global_variable_changed:b_briefed', actions: [{ type: 'deduction_tamper', facts: ['b_okoro_grievance'] }] });
      j.globalVariables.deduction_faded_b_okoro_grievance = false;
    }) },
  ]);
  expectOnly(r[0], 32, "⚠️ SOCIAL: deduction: DL32: cell id 'b_okoro_access_out_of_role' names clue 'access_out_of_role'");
  expectOnly(r[1], 32, "hidden foe 'okoro_double' names suspect Ngozi Okoro: name it by role");
  expectOnly(r[2], 32, "tests deduction_outcome_ded_b_lindqvist === 'wrong_guilty' but nothing tests that value for 'ded_b_okoro'");
  expectOnly(r[3], 32, "global 'b_erik_upset' is written by ded_b_lindqvist's onWrongGuilty and read, but not by their onRightGuilty");
  expectOnly(r[4], 32, "the tampering before disclosure fades only guilty suspects' cells (b_okoro_access)",
    [[7, "fact 'b_okoro_access' can be destroyed but no route is closedBy 'deduction_faded_b_okoro_access'"]]);
  expectOnly(r[5], 32, "trigger 't_b_hook' reads 'se_intel_b_okoro_device', which names who holds the cell: author it as onEarn.b_okoro_device");
  expectOnly(r[6], 32, "object 'b_memo'.observations names Okoro with 'out', a word of their clue 'access_out_of_role'");
  assert.deepEqual(r[7], [], 'a tie to an opening fact\'s clue names nobody');
  assert.deepEqual(r[8].filter((x) => rule(x) === 32), [], 'a tamper of an opening fact never fades, so it names nobody');
});

// ---- the gate_splits? mirrors (§5.14 "Mirrors"): a gate on a case global splits only for a case ----------------

const caseGate = (withCase) => ({
  globalVariables: { deduction_solved: false, staff_entered: false },
  objectives: [{ aimId: 'a', tasks: [{ taskId: 'enter_staff', type: 'enter_room', targetRoom: 'staff' }] }],
  rooms: {
    office: {
      connections: { north: 'staff' },
      doors: [{ connectedRoom: 'staff', direction: 'north',
        gate: { openFor: ['sam'], playerMayPassIf: 'deduction_solved', creditOnPass: { viaPass: { setGlobal: { staff_entered: true } } } } }],
      npcs: [{ id: 'sam', eventMappings: [{ eventPattern: 'sam_never', unlockDoor: 'staff' }] }],
      objects: []
    },
    staff: { connections: { south: 'office' }, locked: true, lockType: 'key', requires: 'staff_key', objects: [] }
  },
  ...(withCase ? { social: { deduction: { suspects: ['sam'], stakes: { solvedTask: 'enter_staff' } } } } : {})
});

test('mirror: check_gated_door_credit counts a case global as server-owned only with social.deduction', { skip }, () => {
  const run = (scenario) => {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_gated_door_credit(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const plain = run(caseGate(false));
  assert.ok(plain.some((s) => s.includes('names a creditOnPass but the gate does not split')), plain.join('\n'));
  assert.deepEqual(run(caseGate(true)), [], 'with a case, deduction_solved is server-owned and the gate splits');
  const completer = caseGate(true);
  completer.rooms.office.npcs[0].eventMappings.push({ eventPattern: 'sam_done', completeTask: 'enter_staff' });
  assert.ok(run(completer).some((s) => s.includes("task 'enter_staff' is completed by the deduction case (server-completed only)")));
});

test('mirror: the dungeon graph labels a gate on deduction_solved a server pass only with social.deduction', { skip }, () => {
  const label = (scenario) => {
    const dir = mkdtempSync(join(tmpdir(), 'ded-graph-'));
    try {
      writeFileSync(join(dir, 'scenario.json.erb'), JSON.stringify(scenario));
      const r = rubySync([join(root, 'scripts/generate_dungeon_graph.rb'), join(dir, 'scenario.json.erb')], { encoding: 'utf8', env });
      assert.equal(r.status, 0, r.stderr);
      const g = JSON.parse(readFileSync(join(dir, 'dungeon_graph.json'), 'utf8'));
      return (g.nodes.find((n) => n.id === 'door_staff') || {}).label || '';
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  assert.ok(!label(caseGate(false)).includes('gated:'), 'no case: the gate does not split');
  assert.match(label(caseGate(true)), /gated: server pass/);
});

// ---- DL8: no early collapse (§8 *opening rooms*, *a code given freely*, *opening facts*) ----------------------

const server = (j) => j.rooms.b_server;
const lockServer = (lock) => (j) => { Object.assign(server(j), { locked: true }, lock); };
const sayInk = (story, after, add) => appendInk(story, { after, add });
const COLLAPSE = 'the opening rooms decide';

test('DL8: the opening rooms may not decide the case (B\'s mutation: the device list in the office)', { skip }, () => {
  const move = (j) => {
    const list = server(j).objects.find((o) => o.id === 'b_device_list');
    server(j).objects = server(j).objects.filter((o) => o !== list);
    j.rooms.b_office.objects.push(list);
  };
  const r = lintAll([
    { json: mut(move) },
    { json: mut((j) => { ded(j).allowEarly = ['ded_b_morgan']; }) },
    { json: mut((j) => { ded(j).allowEarly = ['ded_b_morgan']; ded(j)._why = 'Morgan is cleared by the first room on purpose.'; }) },
  ]);
  expectOnly(r[0], 8, `${COLLAPSE} 3 of 4 suspects; the case collapses early`);
  expectOnly(r[1], 8, 'allowEarly needs a _why note');
  assert.deepEqual(r[2], [], 'allowEarly with _why is quiet');
});

test('DL8: a door the start keycard opens, a loose key, a key in a locked container', { skip }, () => {
  const card = { type: 'keycard', id: 'b_server_card', name: 'Server room card', card_id: 'b_server_card' };
  const keyLock = lockServer({ lockType: 'key', requires: 'b_server_key' });
  const key = { type: 'key', id: 'b_server_key', key_id: 'b_server_key', name: 'Server room key', takeable: true };
  const safe = (j) => ({ type: 'safe', id: 'b_safe', name: 'Safe', takeable: false, locked: true, lockType: 'pin', requires: '9182', contents: [key] });
  const r = lintAll([
    { json: mut((j) => { lockServer({ lockType: 'rfid', requires: ['b_server_card'] })(j); j.startItemsInInventory = [card]; }) },
    { json: mut((j) => { lockServer({ lockType: 'rfid', requires: ['b_server_card'] })(j); }) },
    { json: mut((j) => { keyLock(j); j.rooms.b_office.objects.push(key); }) },
    { json: mut((j) => { keyLock(j); j.rooms.b_office.objects.push(safe(j)); }) },
  ]);
  expectOnly(r[0], 8, COLLAPSE);
  assert.deepEqual(r[1].filter((s) => rule(s) === 8), [], 'no card: the server room stays closed');
  expectOnly(r[2], 8, COLLAPSE);
  assert.deepEqual(r[3].filter((s) => rule(s) === 8), [], 'a key in a locked safe opens nothing from the start');
});

test('DL8: a code given freely against a gated one, a VAR, a tag and a longer number', { skip }, () => {
  const nair = (add) => sayInk('ded_b_security_manager', 'HR\'s cabinet code is 7310 if you need the files.', add);
  const r = lintAll([
    { json: B(), inkEdit: nair('\nPriya Nair: The server room is 4417.') },
    { json: B(), inkEdit: nair('\n+ {b_heard_alarm} [The alarm?]\n    Priya Nair: The server room is 4417.\n    -> END') },
    { json: B(), inkEdit: nair('\nPriya Nair: Good luck. #note:4417') },
    { json: B(), inkEdit: nair('\nPriya Nair: Extension 44170 if you need me.') },
    { json: B(), inkEdit: nair('\n{ b_heard_alarm:\n    Priya Nair: The server room is 4417.\n}') },
  ]);
  expectOnly(r[0], 8, COLLAPSE);
  for (const i of [1, 2, 3, 4]) assert.deepEqual(r[i].filter((s) => rule(s) === 8), [], `case ${i}: the code is not given freely`);
});

test('DL8: a container whose code is free opens its contents; one that needs work does not, even a code inside it', { skip }, () => {
  const note = { type: 'notes', id: 'b_code_note', name: 'Sticky note', takeable: true, readable: true, text: 'Server room: 4417' };
  const inCabinet = (j) => { j.rooms.b_office.objects.find((o) => o.id === 'hr_cabinet').contents.push(note); };
  const r = lintAll([
    { json: mut(inCabinet) },
    { json: mut((j) => { inCabinet(j); j.rooms.b_office.objects.find((o) => o.id === 'hr_cabinet').requires = '5521'; }) },
  ]);
  expectOnly(r[0], 8, COLLAPSE);
  assert.deepEqual(r[1].filter((s) => rule(s) === 8 && s.includes(COLLAPSE)), [], 'the cabinet needs work: the note opens nothing');
});

// X11: a clue on a locked phone itself (an object route on the device, not its contents) is closed by the
// device's own lock unless its code is given freely; an unlocked device is open
test('DL8: a locked phone closes its own object route unless its code is given freely (X11)', { skip }, () => {
  const DEVICE = ['b_okoro_device', 'b_lindqvist_device', 'b_haddad_device', 'b_morgan_device'];
  const phone = (lock) => (j) => {
    j.rooms.b_office.objects.push({ type: 'phone', id: 'b_desk_phone', name: 'Desk phone', takeable: false, ...lock,
      triggerOnInteract: DEVICE.map((fact) => ({ type: 'grant_fact', fact })) });
    for (const f of DEVICE) j.social.intelFacts[f].deduction.routes.push({ via: 'object', id: 'b_desk_phone', place: 'the desk phone' });
  };
  const pin = { locked: true, lockType: 'pin', requires: '2468' };
  const note = { type: 'notes', id: 'b_pin_note', name: 'Sticky note', takeable: true, readable: true, text: 'Phone PIN: 2468' };
  const r = lintAll([
    { json: mut(phone(pin)) },
    { json: mut((j) => { phone(pin)(j); j.rooms.b_office.objects.push(note); }) },
    { json: mut(phone({})) },
  ]);
  const dl8 = (i) => r[i].filter((s) => rule(s) === 8 && s.includes(COLLAPSE));
  assert.deepEqual(dl8(0), [], 'the phone\'s PIN is nowhere: its clue is closed, no collapse');
  assert.ok(dl8(1).length, `the PIN is on a loose note: the phone is open and the case collapses:\n${r[1].join('\n')}`);
  assert.ok(dl8(2).length, `an unlocked phone is open and the case collapses:\n${r[2].join('\n')}`);
});

// Fixture C's badge reader: a card_emulated trigger route keyed on a cardId sits where the card is, not only in the
// reader's room (the route's `room`): closed while the card is in a closed room, open once the card is loose in an
// open room or cloneable (#clone_keycard, a cloner held) from an NPC in an open room
test('DL8: a card-gated trigger route is closed until the card is reachable', { skip }, () => {
  const DEVICE = ['b_okoro_device', 'b_lindqvist_device', 'b_haddad_device', 'b_morgan_device'];
  const card = { type: 'keycard', id: 'b_test_badge_card', name: 'Test badge', takeable: true, card_id: 'b_test_badge' };
  const reader = (place) => (j) => {
    j.triggers.push({ id: 't_b_test_badge', on: 'card_emulated', where: { cardId: 'b_test_badge', targetId: 'b_server', success: true },
      actions: DEVICE.map((fact) => ({ type: 'grant_fact', fact })) });
    for (const f of DEVICE) j.social.intelFacts[f].deduction.routes.push({ via: 'trigger', id: 't_b_test_badge', room: 'b_office', place: 'the server door reader' });
    place(j);
  };
  const nair = (j) => j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_security_manager');
  const clone = (j) => {
    nair(j).rfidCard = { card_id: 'b_test_badge', rfid_protocol: 'EM4100', name: 'Test badge' };
    j.startItemsInInventory.push({ type: 'rfid_cloner', id: 'b_cloner', name: 'RFID cloner', takeable: true });
  };
  const cloneLine = sayInk('ded_b_security_manager', 'HR\'s cabinet code is 7310 if you need the files.',
    '\nPriya Nair: Here, read my badge. #clone_keycard:b_test_badge');
  const r = lintAll([
    { json: mut(reader((j) => { j.rooms.b_server.objects.push(card); })) },
    { json: mut(reader((j) => { j.rooms.b_office.objects.push(card); })) },
    { json: mut(reader(clone)), inkEdit: cloneLine },
  ]);
  const dl8 = (i) => r[i].filter((s) => rule(s) === 8 && s.includes(COLLAPSE));
  assert.deepEqual(dl8(0), [], `the card is in the closed server room: the route is closed, no collapse:\n${r[0].join('\n')}`);
  assert.ok(dl8(1).length, `the card is loose in the open office: the route is open and the case collapses:\n${r[1].join('\n')}`);
  assert.ok(dl8(2).length, `the card clones from an NPC in the open office: open, the case collapses:\n${r[2].join('\n')}`);
});

// ---- DL6: every suspect can be decided in the worst case (P10-C2b) ----------------------------------------------

const CONFORMANCE = JSON.parse(readFileSync(join(root, FIX, 'conformance.json'), 'utf8'));
const npcOf = (j, id) => Object.values(j.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === id);
const attacksOn = (j) => { j.disableAttacks = false; ded(j).verdicts.allowed.push('ko'); };

// §8 DL6's mutation: Lindqvist's and Haddad's device facts reachable only as KO drops (Haddad's held phone and laptop)
const koDrops = (j) => {
  npcOf(j, 'ded_b_haddad').itemsHeld = [
    { type: 'phone', id: 'b_haddad_phone', name: 'Phone', takeable: true, revealsFacts: ['b_lindqvist_device'] },
    { type: 'laptop', id: 'b_haddad_laptop', name: 'Laptop', takeable: true, revealsFacts: ['b_haddad_device'] },
  ];
  for (const f of ['b_lindqvist_device', 'b_haddad_device']) j.social.intelFacts[f].deduction.routes = [];
  const list = j.triggers.find((t) => t.id === 't_b_device_list').actions[0];
  list.facts = list.facts.filter((f) => !['b_lindqvist_device', 'b_haddad_device'].includes(f));
};

test('DL6: the KO-drop mutation is an error with attacks off and a warning with attacks on (conformance statuses)', { skip }, () => {
  const r = lintAll([{ json: mut(koDrops) }, { json: mut((j) => { koDrops(j); attacksOn(j); }) }]);
  const off = CONFORMANCE.find((c) => c.name.startsWith('B DL6 mutation: '));
  const on = CONFORMANCE.find((c) => c.name.startsWith('B DL6 mutation, attacks on'));
  assert.equal(off.expect.ded_b_lindqvist.status, 'undetermined');
  assert.ok(Object.values(on.expect).every((e) => e.status !== 'undetermined'), 'the KO drops decide everyone');
  const needs = off.expect.ded_b_lindqvist.deciders.join(', ');
  // co-fire not in the plan's list (DL32 postdates it): each held item is the only one of its type
  const only = [[32, "item 'b_haddad_phone' (phone) reveals 'b_lindqvist_device'"], [32, "item 'b_haddad_laptop' (laptop) reveals"]];
  expectOnly(r[0], 6, `'ded_b_lindqvist' cannot be decided once every tampering has happened: needs one of ${needs}`, only);
  assert.equal(r[0].filter((s) => rule(s) === 6).length, 1, r[0].join('\n'));
  const ko = r[1].filter((s) => rule(s) === 6);
  assert.deepEqual(ko, ["⚠️ SOCIAL: deduction: DL6: 'ded_b_lindqvist' can only be decided by knocking someone out"]);
});

test('DL6: a progress topic that is once-only or tests wary before its global write', { skip }, () => {
  const edit = (from, to) => (dir) => {
    const f = join(dir, 'ded_b_tomas.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace(from, to));
  };
  const r = lintAll([
    { json: B(), inkEdit: edit('+ {not b_heard_alarm}', '* {not b_heard_alarm}') },
    { json: B(), inkEdit: edit('=== ask_alarm ===\n', '=== ask_alarm ===\n{ ded_b_tomas_wary:\n    -> wary\n}\n') },
    { json: B(), inkEdit: edit('two. Lindqvist has the code for that door; ask him. #set_global:b_heard_alarm:true', 'two. #set_global:b_heard_alarm:true\n{ ded_b_tomas_wary:\n    -> wary\n}') },
  ]);
  const msg = "progress topic 'Anything odd last night?' in 'ded_b_tomas' is a once-only choice or has a wary branch; wariness can close 'b_heard_alarm' for good";
  expectOnly(r[0], 6, msg);
  expectOnly(r[1], 6, msg);
  assert.deepEqual(r[2].filter((s) => rule(s) === 6), [], 'a wary test after the global write is quiet');
});

// ---- DL9: rigidity, wrong-call costs, retry and endings (P10-C2b) -----------------------------------------------

test('DL9: B mutations (rigidity, cost global, retry, reveal, disclosure, strings, scoring)', { skip }, () => {
  const wrong = (j) => ded(j).stakes.onWrongGuilty[0];
  const r = lintAll([
    { json: mut((j) => { ded(j).stakes.rigidity = 'costly'; }) },
    { json: mut((j) => { wrong(j).cost = true; }) },
    { json: mut((j) => { ded(j).stakes.retry = 1; }) },
    { json: mut((j) => { ded(j).verdicts.reveal = 'now'; }) },
    { json: mut((j) => { ded(j).stakes.briefText = 'Anyone you name will be questioned.'; }) },
    { json: mut((j) => { ded(j).strings = { stakesCostly: 'A wrong call changes things.' }; }) },
    { json: mut((j) => { ded(j).stakes.scoreLine = true; }) },
    { json: mut((j) => { ded(j).stakes.onWrongGuilty.push({ type: 'reveal_hostiles', npcs: ['ded_b_okoro'] }); }) },
    { json: mut((j) => { ded(j).stakes.disclosure = 'hidden'; }) },
    { json: mut((j) => { wrong(j).at = 'verdict'; }) },
    { json: mut((j) => { wrong(j).at = 'verdict'; wrong(j)._why = 'The wrong name shows at once on purpose.'; }) },
  ]);
  expectOnly(r[0], 9, "stakes.rigidity is 'costly' but no list holds a play-changing effect, which is 'light'");
  expectOnly(r[1], 9, "cost global 'b_wrong_name' is read by no gate",
    [[9, "cost global 'b_wrong_name' has no \"at\": \"verdict\" under reveal 'end'"]]);
  expectOnly(r[2], 9, "stakes.retry 1 needs verdicts.when \"final\" and 'final' in verdicts.allowed");
  expectOnly(r[3], 9, "reveal 'now' with when 'final': nothing is graded before the close");
  expectOnly(r[4], 9, "disclosure 'brief' needs a briefText that appears verbatim in the brief");
  expectOnly(r[5], 9, 'strings.stakesCostly must begin with "Stakes: a wrong call will change what you can do next."');
  expectOnly(r[6], 9, "stakes.scoreLine needs stakes.solvedTask and mission.json scoring 'tasks' (it is 'completion')");
  // §11.5: Okoro is neither initiallyHidden nor startHostile; the derived rigidity becomes costly, (h) stays quiet
  expectOnly(r[7], 14, 'initiallyHidden', [[14, 'startHostile'], [9, "stakes.rigidity is 'light' but onWrongGuilty holds reveal_hostiles, which is 'costly'"]]);
  expectOnly(r[8], 9, "disclosure 'hidden' needs a twistNote and no briefText");
  expectOnly(r[9], 9, "onWrongGuilty action 'set_global' runs at the verdict under reveal 'end'");
  assert.deepEqual(r[10], [], 'an at-verdict action with a _why is quiet');
});

test('DL14: reveal_hostiles accepts a hidden NPC with no hostile block (the cult penalty fed stage); a hostile block still needs startHostile', { skip }, () => {
  const reveal = (j) => { ded(j).stakes.onWrongGuilty.push({ type: 'reveal_hostiles', npcs: ['ded_b_okoro'] }); };
  const okoro = (j) => j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_okoro');
  const r = lintAll([
    { json: mut((j) => { reveal(j); okoro(j).behavior = { initiallyHidden: true }; }) },
    { json: mut((j) => { reveal(j); okoro(j).behavior = { initiallyHidden: true, hostile: { startHostile: false } }; }) },
    { json: mut((j) => { reveal(j); okoro(j).behavior = { initiallyHidden: true, hostile: { maxHP: 40 } }; }) },
    { json: mut((j) => { reveal(j); okoro(j).behavior = { initiallyHidden: true, hostile: { startHostile: true } }; }) },
    { json: mut((j) => { reveal(j); okoro(j).behavior = { hostile: { startHostile: true } }; }) },
    { json: mut((j) => { ded(j).stakes.onWrongGuilty.push({ type: 'reveal_hostiles', npcs: ['nobody_here'] }); }) },
  ]);
  const dl14 = (i) => r[i].filter((s) => s.includes('DL14: reveal_hostiles'));
  assert.deepEqual(dl14(0), [], 'a hidden NPC with no hostile block is quiet');
  assert.equal(dl14(1).length, 1, 'a hostile block with startHostile false is still an error');
  assert.equal(dl14(2).length, 1, 'a hostile block with no startHostile is still an error');
  assert.deepEqual(dl14(3), [], 'hidden and startHostile is quiet as before');
  assert.equal(dl14(4).length, 1, 'visible from the start is still an error');
  assert.equal(dl14(5).length, 1, 'an unknown NPC is still an error');
});

test('DL9: verdicts before the close need a wrong call that changes play; a gate on deduction_wrong_calls is costly', { skip }, () => {
  const accuse = (j) => { Object.assign(ded(j).verdicts, { when: 'anytime', reveal: 'now' }); ded(j).closeHint = 'Report to Nair.'; ded(j).verdicts.allowed.push('accuse'); };
  const r = lintAll([
    { json: mut(accuse) },
    { json: mut((j) => { accuse(j); ded(j).stakes.rigidity = 'costly'; ded(j).stakes.onWrongGuilty.push({ type: 'lose_ally', npc: 'ded_b_tomas' }); }) },
    { json: mut((j) => { j.triggers[0].condition = 'globalVars.deduction_wrong_calls >= 1'; }) },
    { json: mut((j) => { ded(j).guiltyCount = 1; ded(j).verdicts = { allowed: ['report'], when: 'anytime', reveal: 'now' }; ded(j).closeHint = 'x'; }) },
  ]);
  for (const s of ['ded_b_lindqvist', 'ded_b_haddad', 'ded_b_morgan']) {
    assert.ok(r[0].some((x) => x.includes(`DL9: a wrong call on '${s}' changes nothing in play`)), r[0].join('\n'));
  }
  assert.deepEqual(r[1].filter((s) => rule(s) === 9), [], 'lose_ally changes play, and costly is declared');
  assert.ok(r[2].some((s) => s.includes("stakes.rigidity is 'light' but a gate reads deduction_wrong_calls, which is 'costly'")), r[2].join('\n'));
  assert.ok(r[3].some((s) => s.includes("guiltyCount with reveal 'now' and when 'anytime'")), r[3].join('\n'));
});

test('DL9: a doom_add rise from a wrong call is play-changing only with a doom threshold that has effects', { skip }, () => {
  const doomCost = (j, doom) => {
    if (doom) j.doom = doom;
    ded(j).stakes.onWrongGuilty = [{ type: 'doom_add', source: 'wrong_call' }];
  };
  const withThreshold = (actions) => ({ sources: { wrong_call: { amount: 10 } }, thresholds: [{ id: 'rite', at: 50, actions }] });
  const r = lintAll([
    { json: mut((j) => doomCost(j, withThreshold([{ type: 'hint', text: 'x' }]))) },
    { json: mut((j) => doomCost(j, null)) },
    { json: mut((j) => doomCost(j, withThreshold([]))) },
    { json: mut((j) => doomCost(j, { sources: { wrong_call: { amount: 0 } }, thresholds: [{ id: 'rite', at: 50, actions: [{ type: 'hint', text: 'x' }] }] })) },
    { json: mut((j) => { doomCost(j, withThreshold([{ type: 'hint', text: 'x' }])); ded(j).stakes.rigidity = 'costly'; }) },
  ]);
  assert.ok(r[0].some((s) => s.includes("stakes.rigidity is 'light' but onWrongGuilty holds doom_add, which is 'costly'")), r[0].join('\n'));
  for (const i of [1, 2, 3]) assert.ok(!r[i].some((s) => s.includes('onWrongGuilty holds doom_add')), `case ${i}`);
  assert.ok(!r[4].some((s) => s.includes('onWrongGuilty holds doom_add')), 'declared costly agrees');
});

test('DL9: strict/ is clean; each strict-ending piece removed fires only its message (e, h, i, j, scoreLine)', { skip }, () => {
  const S = () => load('strict');
  const on = (f) => ({ json: mut(f, S), fixture: 'strict' });
  const events = (j) => j.music.events;
  const missionScoring = (mode) => (dir) => {
    const f = join(dir, '..', 'mission.json');
    writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), scoring: mode }));
  };
  const cases = [
    { json: S(), fixture: 'strict' },
    on((j) => { delete ded(j).stakes.solvedTask; }),
    on((j) => { j.objectives[0].conclusionScreen = { type: 'success', title: 'Case closed', body: 'Done.' }; }),
    on((j) => { events(j).pop(); }),
    on((j) => { events(j)[1].playlist = 'shift_end'; }),
    on((j) => { events(j)[0].headerText = 'MISSION COMPLETE'; }),
    on((j) => { j.creditsOverlay.ticker = ['WELL PLAYED, AGENT']; }),
    on((j) => { j.creditsOverlay.ticker = ['WELL PLAYED, AGENT']; j.creditsTheme = 'cyber'; }),
    on((j) => { j.objectives[0].conclusionScreen = { type: 'bond_visualiser', bondVisualiserOpts: { headerText: 'CASE COMPLETE' } }; }),
    on((j) => { ded(j).verdicts.reveal = 'now'; }),
    on((j) => {
      ded(j).stakes.onWrongGuilty[0].cost = true;
      j.triggers.push({ id: 't_b_wrong', on: 'global_variable_changed:b_wrong_name', condition: 'globalVars.b_wrong_name === true', actions: [{ type: 'set_global', key: 'b_shift_over', value: false }] });
    }),
    on((j) => { ded(j).stakes.scoreLine = true; }),
    { json: mut((j) => { ded(j).stakes.scoreLine = true; }, S), fixture: 'strict', inkEdit: missionScoring('completion') },
    on((j) => { j.creditsOverlay.ticker = ['WELL PLAYED, AGENT']; j.creditsTheme = 'eldritch'; }),
    on((j) => { j.creditsOverlay.ticker = ['WELL PLAYED, AGENT']; j.creditsTheme = 'bogus'; }),
  ];
  const r = lintAll(cases);
  const nine = (i) => r[i].filter((s) => rule(s) === 9).map((s) => s.replace(/^.*DL9: /, ''));
  assert.deepEqual(r[0], [], 'strict/ is clean');
  assert.deepEqual(nine(1), ['strict case needs stakes.solvedTask']);
  assert.deepEqual(nine(2), ['strict case ends on a success conclusion screen; end it in credits']);
  assert.deepEqual(nine(3), ['strict case: no music entry for a loss (condition on mission_failed)']);
  assert.deepEqual(nine(4), ['strict case: the loss music entry needs its own playlist and a headerText or credits title']);
  assert.deepEqual(nine(5), ["music entry on 'global_variable_changed:b_shift_over' needs a headerText without COMPLETE or SUCCESS"]);
  assert.deepEqual(nine(6), ["the credits need a creditsOverlay.ticker without COMPLETE, SUCCESS or WELL PLAYED (or creditsTheme 'cyber' or 'eldritch')"]);
  assert.deepEqual(nine(7), [], "creditsTheme 'cyber' is accepted");
  assert.deepEqual(nine(8), ['the bond_visualiser conclusion needs a headerText without COMPLETE or SUCCESS']);
  assert.deepEqual(nine(9), ["reveal 'now' with when 'final': nothing is graded before the close"]);
  assert.deepEqual(nine(10), ["cost global 'b_wrong_name' has no \"at\": \"verdict\" under reveal 'end': it runs only at Finish and gates nothing"]);
  assert.deepEqual(nine(11), [], 'scoreLine with a solved task under tasks scoring');
  assert.deepEqual(nine(12), ["stakes.scoreLine needs stakes.solvedTask and mission.json scoring 'tasks' (it is 'completion')"]);
  assert.deepEqual(nine(13), [], "creditsTheme 'eldritch' shows no ticker, so it is accepted");
  assert.equal(nine(14).length, 1, 'any other theme still needs the ticker');
});

test('DL9: briefText that mentions the score under completion scoring', { skip }, () => {
  const text = 'A wrong call costs part of your score.';
  const r = lintAll([{ json: mut((j) => { ded(j).stakes.briefText = text; j.scenario_brief += ` ${text}`; }) }]);
  expectOnly(r[0], 9, "briefText mentions the score but mission.json scoring is 'completion'");
});

test('trust/ is clean; DL12 trust cases, DL14 verdict kind, DL9(c) and DL10 on it', { skip }, () => {
  const T = () => load('trust');
  const on = (f, inkEdit) => ({ json: mut(f, T), fixture: 'trust', inkEdit });
  const nair = (from, to) => (dir) => {
    const f = join(dir, 'ded_b_security_manager.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace(from, to));
  };
  const r = lintAll([
    { json: T(), fixture: 'trust' },
    on(() => {}, nair(' #verdict:trust:ded_b_morgan', '')),
    on((j) => { Object.assign(ded(j).verdicts, { when: 'final', reveal: 'end' }); }),
    on((j) => {
      j.triggers.push({ id: 't_trust_bad', on: 'global_variable_changed:b_badge_log_done', where: { value: true },
        actions: [{ type: 'verdict', suspect: 'ded_b_haddad', value: 'clear', kind: 'act' }] });
    }),
    on((j) => { ded(j).verdicts.allowed.push('accuse'); }, (dir) => {
      nair('+ [That\'s everyone]', '+ [Accuse Gwen Morgan] -> accuse_morgan\n+ [That\'s everyone]')(dir);
      nair('=== go_on ===', '=== accuse_morgan ===\n+ [Not yet] -> report_hub\n+ [Accuse her] #verdict:accuse:ded_b_morgan\n    -> go_on\n\n=== go_on ===')(dir);
    }),
    on((j) => { ded(j).debrief.notes[0].text = 'One of them was lying.'; }),
    on((j) => { ded(j).closeRoute = 'Name the one who did it.'; }),
  ]);
  assert.deepEqual(r[0], [], 'trust/ is clean');
  expectOnly(r[1], 12, "verdict kind 'trust' is allowed but nothing delivers it");
  expectOnly(r[2], 12, '#verdict:trust in', [[12, "verdict kind 'trust' is allowed under when: \"final\""]]);
  expectOnly(r[3], 14, "verdict action on 'ded_b_haddad' is clear but kind 'act'");
  for (const s of ['ded_b_lindqvist', 'ded_b_haddad', 'ded_b_morgan']) {
    assert.ok(r[4].some((x) => x.includes(`DL9: a wrong call on '${s}' changes nothing in play`)), r[4].join('\n'));
  }
  assert.deepEqual(r[4].filter((s) => rule(s) !== 9), [], 'DL9(c) only');
  expectOnly(r[5], 10, "'One of them was' implies there is one ENTROPY agent (debrief note)");
  expectOnly(r[6], 10, "'the one who' implies there is one ENTROPY agent (closeRoute)");
});

// ---- lints review R1 and lints_extra (P10-C2b fixes) -------------------------------------------------------------
// Each case failed before its fix (reviews/lints_R1.md F1 to F15, lints_extra.md X1 to X8) and passes after it.

const T = () => load('trust');
const rubyEval = (script) => {
  const r = rubySync(['-e', `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}\n${script}`],
    { encoding: 'utf8', env, maxBuffer: 64 << 20 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};

test('R1 F1: a verdict action in the short form (value and kind defaulted) is quiet; a bad value names it', { skip }, () => {
  const lever = (onConfirm) => (j) => {
    j.rooms.b_office.objects.push({ type: 'notes', id: 'b_lever', name: 'Lever', takeable: false,
      triggerOnInteract: [{ type: 'confirm_action', text: `Decide on Ngozi Okoro now?`, onConfirm }] });
  };
  const r = lintAll([
    { json: mut((j) => { ded(j).verdicts.allowed.push('act'); lever([{ type: 'verdict', suspect: 'ded_b_okoro' }])(j); }, T), fixture: 'trust' },
    { json: mut(lever([{ type: 'verdict', suspect: 'ded_b_okoro', value: 'clear' }]), T), fixture: 'trust' },
    { json: mut((j) => { ded(j).verdicts.allowed.push('act'); lever([{ type: 'verdict', suspect: 'ded_b_okoro', value: 'maybe' }])(j); }, T), fixture: 'trust' },
  ]);
  assert.deepEqual(r[0].filter((s) => rule(s) === 14), [], r[0].join('\n'));
  assert.deepEqual(r[1].filter((s) => rule(s) === 14), [], r[1].join('\n'));
  assert.ok(r[2].some((s) => rule(s) === 14 && s.includes(`verdict action on 'ded_b_okoro' has value "maybe": it must be guilty or clear`)), r[2].join('\n'));
});

test('R1 F2: a code in a knot only a gated event mapping opens is not given freely; an ungated load mapping is', { skip }, () => {
  const drop = (dir) => {
    const f = join(dir, 'ded_b_lindqvist.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace('+ {b_heard_alarm} [Tomás heard the server room alarm last night. What happened?] -> alarm\n', ''));
  };
  const map = (pattern) => (j) => {
    npcOf(j, 'ded_b_lindqvist').eventMappings = [{ eventPattern: pattern, knot: 'alarm', conversationMode: 'person-chat' }];
  };
  const r = lintAll([
    { json: mut(map('global_variable_changed:b_heard_alarm')), inkEdit: drop },
    { json: mut(map('game_loaded')), inkEdit: drop },
  ]);
  assert.deepEqual(r[0].filter((s) => rule(s) === 8), [], r[0].join('\n'));
  assert.ok(r[1].some((s) => rule(s) === 8 && s.includes('the case collapses early')), r[1].join('\n'));
});

test('R1 F3: a device close names its object and records the room its unlock_door room_id opens', { skip }, () => {
  const fix = join(root, FIX, 'trust');
  const out = rubyEval(`
    j = JSON.parse(File.read(${JSON.stringify(join(fix, 'scenario.json'))}))
    j['rooms']['b_office']['objects'] << { 'type' => 'notes', 'id' => 'b_file_box', 'name' => 'Filing box', 'triggerOnInteract' => [
      { 'type' => 'confirm_action', 'text' => 'File the report now?', 'onConfirm' => [{ 'type' => 'verdict_close' }, { 'type' => 'unlock_door', 'room_id' => 'b_server' }] }] }
    ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(root)}, social: j['social'], imports: [], scenario_dir: ${JSON.stringify(fix)})
    d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
    puts JSON.generate(ValidateSocial::Deduction.close_routes(d).map { |r| [r[:where], r[:unlocks]] })`);
  assert.deepEqual(out.find(([w]) => w.includes('b_file_box')), ["'b_file_box'", ['b_server']]);
});

test('R1 F4 / X4: DL32 ties a name to a clue by content words only, and prints the name', { skip }, () => {
  const note = (text) => (j) => { j.rooms.b_office.objects.push({ type: 'notes', id: 'b_desk_note', name: "Okoro's desk", takeable: false, observations: text }); };
  const r = lintAll([
    { json: mut(note('Okoro left her coat on the chair and went for a coffee.')) },
    { json: mut(note('Okoro said the kettle has left the building again.')) },
    { json: mut(note('Okoro badged in outside her role again.')) },
  ]);
  assert.deepEqual(r[0], [], r[0].join('\n'));
  assert.deepEqual(r[1], [], r[1].join('\n'));
  expectOnly(r[2], 32, "object 'b_desk_note'.observations names Okoro with 'role'");
});

test('R1 F5 / X3: closeHint sits on social.deduction; one under verdicts does not count', { skip }, () => {
  const r = lintAll([
    { json: T(), fixture: 'trust' },
    { json: mut((j) => { ded(j).verdicts.closeHint = ded(j).closeHint; delete ded(j).closeHint; }, T), fixture: 'trust' },
  ]);
  assert.deepEqual(r[0], [], 'trust/ with a top-level closeHint is clean');
  expectOnly(r[1], 12, 'when: "anytime" needs a closeHint on social.deduction');
});

test('R1 F6: DL10 accepts a brief line whose first letter changes case, and names the missing text', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => {
      const p = ded(j).profiles[0];
      j.scenario_brief = j.scenario_brief.replace(p.text, `${p.label}: ${p.text[0].toLowerCase()}${p.text.slice(1)}`);
    }) },
  ]);
  assert.deepEqual(r[0].filter((s) => rule(s) === 10), [], r[0].join('\n'));
});

test('R1 F7: a one-line ink gate and an aim unlockCondition read a cost global', { skip }, () => {
  const cost = (j) => {
    j.globalVariables.b_nair_cold = false;
    ded(j).stakes.onWrongGuilty.push({ type: 'set_global', key: 'b_nair_cold', value: true, cost: true, at: 'verdict' });
    ded(j).stakes.rigidity = 'costly';
  };
  const tomas = (add) => (dir) => {
    const f = join(dir, 'ded_b_tomas.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace('=== topics ===\n', `=== topics ===\n${add}`));
  };
  const r = lintAll([
    { json: mut(cost), inkEdit: tomas('{ b_nair_cold: -> leave }\n') },
    { json: mut((j) => {
      cost(j);
      j.objectives.push({ aimId: 'b_side', title: 'Win Nair back', status: 'locked', unlockCondition: { globalVariable: 'b_nair_cold' },
        tasks: [{ taskId: 'b_side_t', title: 'Talk to Nair', type: 'manual' }] });
    }) },
    { json: mut(cost) },
  ]);
  const unread = (i) => r[i].filter((s) => s.includes("cost global 'b_nair_cold' is read by no gate") || s.includes('no list holds a play-changing effect'));
  for (const i of [0, 1]) assert.deepEqual(unread(i), [], r[i].join('\n'));
  assert.ok(r[2].some((s) => s.includes("DL9: cost global 'b_nair_cold' is read by no gate")), 'unread: still an error');
});

test('R1 F9: a malformed stakes block does not crash the lints', { skip }, () => {
  for (const v of ['oops', 3, ['x']]) {
    const [issues] = lintAll([{ json: mut((j) => { ded(j).stakes = v; }) }]);
    assert.ok(issues.every((s) => !s.includes('could not run')), issues.join('\n'));
  }
});

test('R1 F10: a wrong call that resets a flag to false does not shut a {not x} gate', { skip }, () => {
  const out = rubyEval(`
    D = ValidateSocial::Deduction
    w = { set: Set.new }
    puts JSON.generate([D.gate_fails?('not b_x', Set['b_x']), D.gate_fails?('not b_x', Set.new)])`);
  assert.deepEqual(out, [true, false]);
  const j = load('good');
  ded(j).stakes.onWrongGuilty = [{ type: 'set_global', key: 'b_x', value: false }];
  const ctx = rubyEval(`
    j = JSON.parse(${JSON.stringify(JSON.stringify(j))})
    ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(root)}, social: j['social'], imports: [], scenario_dir: nil)
    d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
    puts JSON.generate(ValidateSocial::Deduction.after_wrong(d, 'ded_b_morgan')[:set].to_a)`);
  assert.deepEqual(ctx, []);
});

test('R1 F11: a DL7 closedBy gate must close on the global, not merely name it', { skip }, () => {
  const faded = (cond) => (j) => {
    j.timers = [{ id: 'b_t_wipe', delayMs: 60000, actions: [{ type: 'deduction_tamper', facts: ['b_okoro_access'] }] }];
    j.globalVariables.deduction_faded_b_okoro_access = false;
    j.triggers.push({ id: 't_b_badge_copy', on: 'global_variable_changed:b_badge_log_done', condition: cond,
      actions: [{ type: 'grant_fact', fact: 'b_okoro_access' }] });
    j.social.intelFacts.b_okoro_access.deduction.routes.push({ via: 'trigger', id: 't_b_badge_copy', place: 'a copy of the badge log', closedBy: 'deduction_faded_b_okoro_access' });
  };
  const r = lintAll([
    { json: mut(faded('globalVars.deduction_faded_b_okoro_access')) },
    { json: mut(faded('globalVars.deduction_faded_b_okoro_access === false')) },
  ]);
  assert.ok(r[0].some((s) => rule(s) === 7 && s.includes('is closedBy \'deduction_faded_b_okoro_access\' but its condition does not name it as a closing term')), r[0].join('\n'));
  assert.deepEqual(r[1].filter((s) => rule(s) === 7 && s.includes('closing term')), []);
});

test('DL7: a list closedBy closes on either global; each listed global needs its own closing condition', { skip }, () => {
  const faded = (cond, closedBy) => (j) => {
    j.timers = [{ id: 'b_t_wipe', delayMs: 60000, actions: [{ type: 'deduction_tamper', facts: ['b_okoro_access'] }] }];
    j.globalVariables.deduction_faded_b_okoro_access = false;
    j.globalVariables.b_okoro_cold = false;
    j.triggers.push({ id: 't_b_badge_copy', on: 'global_variable_changed:b_badge_log_done', condition: cond,
      actions: [{ type: 'grant_fact', fact: 'b_okoro_access' }] });
    j.social.intelFacts.b_okoro_access.deduction.routes.push({ via: 'trigger', id: 't_b_badge_copy', place: 'a copy of the badge log', closedBy });
  };
  const both = '!globalVars.deduction_faded_b_okoro_access && !globalVars.b_okoro_cold';
  const onlyFade = '!globalVars.deduction_faded_b_okoro_access';
  const r = lintAll([
    { json: mut(faded(both, ['deduction_faded_b_okoro_access', 'b_okoro_cold'])) },
    { json: mut(faded(onlyFade, ['deduction_faded_b_okoro_access', 'b_okoro_cold'])) },
    { json: mut(faded(onlyFade, 'deduction_faded_b_okoro_access')) },
  ]);
  assert.deepEqual(r[0].filter((s) => rule(s) === 7), [], r[0].join('\n'));
  assert.ok(r[1].some((s) => rule(s) === 7 && s.includes("closedBy 'b_okoro_cold' but its condition does not name it")), r[1].join('\n'));
  assert.deepEqual(r[2].filter((s) => rule(s) === 7), [], 'a string closedBy still works');
});

test('DL7: an npc route with a list closedBy needs each listed global tested in the ink', { skip }, () => {
  const line = 'Tomás Rivera: Okoro keeps her own phone on the staff network. #grant_fact:b_okoro_device';
  const closer = (...globals) => appendInk('ded_b_tomas', { after: line, add: globals.map((g) => `\n{ not ${g}:\n    Tomás Rivera: Go on.\n}`).join('') });
  const listed = (j) => {
    j.globalVariables.b_okoro_cold = false;
    j.globalVariables.b_okoro_x = false;
    j.social.intelFacts.b_okoro_device.deduction.routes.find((r) => r.via === 'npc').closedBy = ['b_okoro_cold', 'b_okoro_x'];
  };
  const r = lintAll([
    { json: mut(listed), inkEdit: closer('b_okoro_cold', 'b_okoro_x') },
    { json: mut(listed), inkEdit: closer('b_okoro_cold') },
    { json: mut(listed) },
  ]);
  assert.deepEqual(r[0].filter((s) => rule(s) === 7), [], r[0].join('\n'));
  const dl7 = (i) => r[i].filter((s) => rule(s) === 7);
  assert.equal(dl7(1).length, 1, r[1].join('\n'));
  assert.ok(dl7(1)[0].includes("route npc 'ded_b_tomas' of fact 'b_okoro_device' is closedBy 'b_okoro_x' but its ink tests it in no condition"), dl7(1)[0]);
  assert.equal(dl7(2).length, 2, 'neither global is tested: one error each');
});

test('reach_room: a route with a list closedBy is closed when any listed global is a fade or set after a wrong call', { skip }, () => {
  const j = mut((x) => {
    x.timers = [{ id: 'b_t_wipe', delayMs: 60000, actions: [{ type: 'deduction_tamper', facts: ['b_okoro_access'] }] }];
    x.globalVariables.deduction_faded_b_okoro_access = false;
    x.globalVariables.b_okoro_cold = false;
  });
  const out = rubyEval(`
    j = JSON.parse(${JSON.stringify(JSON.stringify(j))})
    ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(root)}, social: j['social'], imports: [], scenario_dir: nil)
    d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
    route = ->(cb) { { 'via' => 'trigger', 'id' => 't_b_device_list', 'closedBy' => cb } }
    w = { set: Set['b_okoro_cold'], removed: [], gone: [], accused: nil }
    wnone = { set: Set.new, removed: [], gone: [], accused: nil }
    reach = ->(cb, wr) { ValidateSocial::Deduction.reach_room(d, 'b_okoro_device', route.(cb), wr, nil) }
    puts JSON.generate([
      reach.(['b_other', 'deduction_faded_b_okoro_access'], nil),
      reach.('deduction_faded_b_okoro_access', nil),
      reach.(['b_okoro_cold', 'b_other'], w),
      reach.(['b_okoro_cold', 'b_other'], wnone),
      reach.(['b_okoro_cold', 'b_other'], nil),
      reach.(nil, nil)
    ].map { |v| v.nil? ? nil : v.to_s })`);
  assert.equal(out[0], null, 'a fade global anywhere in the list closes the route');
  assert.equal(out[1], null, 'a string fade global still closes it');
  assert.equal(out[2], null, 'a listed global set after a wrong call closes it');
  assert.notEqual(out[3], null, 'no listed global set: open');
  assert.notEqual(out[4], null, 'no wrong call: open');
  assert.notEqual(out[5], null, 'no closedBy: open');
});

test('R1 F13: victory words in a header are caught in any case', { skip }, () => {
  const out = rubyEval(`
    V = ValidateSocial::Deduction::VICTORY_WORDS
    puts JSON.generate(['Mission complete', 'SUCCESS', 'Mission incomplete', 'Case closed'].map { |t| t.match?(V) })`);
  assert.deepEqual(out, [true, true, false, false]);
});

test('R1 F14: a locked box inside an open cupboard opens when its key is loose', { skip }, () => {
  const j = load('good');
  j.rooms.b_office.objects.push({ type: 'cabinet', id: 'b_cupboard', name: 'Cupboard', locked: false, contents: [
    { type: 'safe', id: 'b_inner_box', name: 'Box', locked: true, lockType: 'key', requires: 'b_box_key', contents: [] }] });
  j.rooms.b_office.objects.push({ type: 'key', id: 'b_box_key', name: 'Small key', takeable: true, key_id: 'b_box_key' });
  const out = rubyEval(`
    j = JSON.parse(${JSON.stringify(JSON.stringify(j))})
    ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(root)}, social: j['social'], imports: [], scenario_dir: nil)
    d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
    puts JSON.generate(ValidateSocial::Deduction.opening(d)[:open_ids].to_a)`);
  assert.ok(out.includes('b_cupboard'), out.join(','));
  assert.ok(out.includes('b_inner_box'), out.join(','));
});

test('X1: verdicts.when is required (DL1 and the schema)', { skip }, () => {
  const [issues] = lintAll([{ json: mut((j) => { delete ded(j).verdicts.when; }) }]);
  assert.ok(issues.some((s) => rule(s) === 1 && s.includes("verdicts has no 'when'")), issues.join('\n'));
});

// F15 (1), F5, X1, X2, X5, X7: every small fixture is valid under the schema at social.deduction, and the action
// keys a deduction list carries (at, cost, remove_item's id, lose_ally, reveal_hostiles, fail_mission) are known.
test('F15: the small fixtures pass the schema under social; deduction action keys are known', { skip }, () => {
  const names = ['good', 'trust', 'final_call', 'layout', 'strict', 'after_wrong', 'opening', 'favour'];
  const out = rubyEval(`
    schema = ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}
    res = ${JSON.stringify(names)}.map do |n|
      j = JSON.parse(File.read(File.join(${JSON.stringify(join(root, FIX))}, n, 'scenario.json')))
      validate_json(j, schema).grep(%r{#/social})
    end
    j = JSON.parse(File.read(File.join(${JSON.stringify(join(root, FIX))}, 'good', 'scenario.json')))
    j.delete('_comment')
    st = j['social']['deduction']['stakes']
    st['onWrongGuilty'] = [{ 'type' => 'remove_item', 'item' => 'b_badge', 'at' => 'verdict' },
                           { 'type' => 'set_global', 'key' => 'b_x', 'value' => true, 'cost' => true, 'at' => 'verdict' },
                           { 'type' => 'lose_ally', 'npc' => 'ded_b_morgan', 'global' => 'b_x', 'leave' => false },
                           { 'type' => 'reveal_hostiles', 'npcs' => ['ded_b_morgan'] }]
    st['onMissedGuilty'] = [{ 'type' => 'fail_mission', 'reason' => 'missed' }]
    st['escalation'] = [{ 'wrongCount' => 2, 'actions' => [{ 'type' => 'set_global', 'key' => 'b_x', 'value' => true, 'cost' => true, 'at' => 'verdict' }] }]
    j['rooms']['b_office']['objects'] << { 'type' => 'command_board', 'id' => 'b_log', 'name' => 'Log', 'takeable' => false, 'commandBoard' => { 'title' => 'Log' } }
    schema_errs = validate_json(j, schema).grep(%r{#/social})
    unknown = (check_unknown_fields(j) + check_action_keys(j)).grep(/social|b_log/).grep(/unknown/)
    puts JSON.generate(res + [schema_errs, unknown])`);
  names.forEach((n, i) => assert.deepEqual(out[i], [], `${n}: ${out[i].join('\n')}`));
  assert.deepEqual(out[names.length], [], 'deduction action shapes are schema-valid');
  assert.deepEqual(out[names.length + 1], [], 'no unknown-key warning on deduction action keys or commandBoard');
});

// BF-E2 R1 M1: every key the engine lets a mission override is a key the schema accepts
test('F15: every OVERRIDABLE_KEYS row of deduction.strings passes the schema', { skip }, async () => {
  const { OVERRIDABLE_KEYS } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/deduction-strings.js')).href);
  const out = rubyEval(`
    schema = ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}
    j = JSON.parse(File.read(File.join(${JSON.stringify(join(root, FIX))}, 'good', 'scenario.json')))
    j.delete('_comment')
    j['social']['deduction']['strings'] = ${JSON.stringify(Object.fromEntries(OVERRIDABLE_KEYS.map((k) => [k, 'Text for ' + k])))}
    puts JSON.generate(validate_json(j, schema).grep(%r{#/social}))`);
  assert.ok(OVERRIDABLE_KEYS.includes('makeCall') && OVERRIDABLE_KEYS.includes('clueAlreadyHeld'));
  assert.deepEqual(out, [], out.join('\n'));
});

test('F15 invariant 8: top-level triggers [] with no social, and social {} with no deduction', { skip }, () => {
  const rooms = { b_office: { type: 'room_office', connections: {}, objects: [{ type: 'notes', id: 'b_note', name: 'Note', takeable: true }] } };
  const r = lintAll([
    { json: { scenario_brief: 'x', startRoom: 'b_office', rooms, triggers: [] } },
    { json: { scenario_brief: 'x', startRoom: 'b_office', rooms, social: {} } },
    { json: { scenario_brief: 'x', startRoom: 'b_office', rooms } },
  ]);
  assert.deepEqual(r[0], [], r[0].join('\n'));
  assert.deepEqual(r[1].filter((s) => /DL\d+|TRIGGERS/.test(s)), [], r[1].join('\n'));
  assert.deepEqual(r[1], r[2], 'social: {} adds nothing to the pre-Phase-10 output');
});

test('F15: favours, escalation and per-suspect stakes run without error on the trust fixture', { skip }, () => {
  const r = lintAll([{ json: mut((j) => {
    ded(j).stakes.escalation = [{ wrongCount: 2, actions: [{ type: 'hint', title: 'Nair', message: 'Two wrong names now.' }] }];
    ded(j).stakes.suspects = { ded_b_morgan: { onWrongGuilty: [{ type: 'hint', title: 'Morgan', message: 'Gwen looks hurt.' }] } };
  }, T), fixture: 'trust' }, { json: mut((j) => {
    j.globalVariables.deduction_favour_ded_b_morgan = false;
    j.rooms.b_kitchen.objects = [...(j.rooms.b_kitchen.objects || []), { type: 'phone', id: 'b_mug', name: 'Spare phone', takeable: true }];
    ded(j).favours = { ded_b_morgan: { unlockFact: 'b_morgan_grievance', room: 'b_kitchen', item: 'b_mug', debriefLine: 'You fetched her mug.',
      reward: [{ type: 'hint', title: 'Morgan', message: 'Thanks.' }], onBackfire: [{ type: 'hint', title: 'Morgan', message: 'Oh.' }] } };
  }, T), fixture: 'trust' }]);
  assert.deepEqual(r[1].filter((s) => s.startsWith('❌') || s.includes('could not run')), [], r[1].join('\n'));
  assert.ok(r[0].every((s) => !s.includes('could not run')), r[0].join('\n'));
  assert.deepEqual(r[0].filter((s) => s.startsWith('❌')), [], r[0].join('\n'));
});

test('X8: a deduction cell routed by the case is not "granted by nothing"; without social.deduction it still is', { skip }, () => {
  const j = load('good');
  j.social.osint = { sites: [] };
  j.social.intelFacts.b_okoro_access.deduction.routes = [{ via: 'favour', id: 'ded_b_okoro' }];
  const lone = load('good');
  lone.social.osint = { sites: [] };
  lone.social.intelFacts.b_orphan = { text: 'An orphan fact.', label: 'Orphan', subject: 'ded_b_okoro', source: 'nowhere' };
  const noCase = JSON.parse(JSON.stringify(lone));
  delete noCase.social.deduction;
  const r = lintAll([{ json: j }, { json: lone }, { json: noCase }]);
  assert.deepEqual(r[0].filter((s) => s.includes('granted by nothing')), [], r[0].join('\n'));
  assert.ok(r[1].some((s) => s.includes("fact 'b_orphan' is granted by nothing")), 'a non-cell fact is still checked');
  assert.ok(r[2].some((s) => s.includes("fact 'b_orphan' is granted by nothing")), 'invariant 6');
});

// F15 (1): the four shipped deduction fixtures through the whole validator (schema on): no deduction lint error,
// no schema error under social.deduction and no unknown-key warning on a deduction list.
test('F15: scenarios/test_social_deduction_{a,b,c,d} raise no deduction error under --strict-social', { skip }, () => {
  for (const x of ['a', 'b', 'c', 'd']) {
    const r = rubySync([join(root, 'scripts/validate_scenario.rb'), join(root, `scenarios/test_social_deduction_${x}/scenario.json.erb`), '--no-graph', '--strict-social'],
      { encoding: 'utf8', env, maxBuffer: 64 << 20 });
    const lines = `${r.stdout}\n${r.stderr}`.split('\n');
    const bad = lines.filter((l) => (l.includes('❌') && /DL\d+:|social\/deduction|#\/social\/deduction/.test(l)) ||
      (l.includes('social/deduction') && /unknown (field|key)/.test(l)));
    assert.deepEqual(bad, [], `fixture ${x}`);
  }
});

// ---- P10-C2b part d: the small fixtures after_wrong/, opening/ and favour/ (plan §8, §11.5) -----------------------
// Each is B's data with one change that makes its cases a one-key flip; each is clean unmutated. The cases that ran as
// inline B mutations (DL6's after-a-wrong-call, witness-KO and #remove_npc warnings and its budget; DL8's NPC unlock and
// the one-closed-place warning; DL14's favour cases and `unlockable`; DL16's door_unlocked cases) run on them now.

const AW = () => load('after_wrong');
const OP = () => load('opening');
const FV = () => load('favour');
const onFix = (fixture, base, f, inkEdit) => ({ json: mut(f || (() => {}), base), fixture, inkEdit });
const inkReplace = (story, from, to) => (dir) => {
  const f = join(dir, `${story}.ink`);
  const text = readFileSync(f, 'utf8');
  assert.ok(text.includes(from), `${story}: '${from}' not in the ink`);
  writeFileSync(f, text.replace(from, to));
};
const only32 = [[32, "item 'b_haddad_phone' (phone) reveals 'b_lindqvist_device'"], [32, "item 'b_haddad_laptop' (laptop) reveals"]];

test('part d: after_wrong/, opening/ and favour/ are clean unmutated', { skip }, () => {
  const r = lintAll([onFix('after_wrong', AW), onFix('opening', OP), onFix('favour', FV)]);
  r.forEach((issues, i) => assert.deepEqual(issues, [], `fixture ${i}`));
});

test('after_wrong/ DL6: after one wrong call; a lose_ally that leaves; a code a wrong call frees is not re-read', { skip }, () => {
  const gate = (cond) => (j) => { j.triggers.find((t) => t.id === 't_b_device_list').condition = cond; };
  const tomasOnly = (j) => {
    for (const f of ['b_okoro_device', 'b_lindqvist_device']) j.social.intelFacts[f].deduction.routes = [{ via: 'npc', id: 'ded_b_tomas' }];
    const list = j.triggers.find((t) => t.id === 't_b_device_list').actions[0];
    list.facts = list.facts.filter((f) => !['b_okoro_device', 'b_lindqvist_device'].includes(f));
  };
  const tomasInk = sayInk('ded_b_tomas', '#grant_fact:b_okoro_device', ' #grant_fact:b_lindqvist_device');
  // attacks off, so the KO-witness warning stays out; the cost makes rigidity costly (DL9)
  const lose = (leave) => (j) => {
    tomasOnly(j);
    j.disableAttacks = true;
    ded(j).verdicts.allowed = ['report'];
    ded(j).stakes.rigidity = 'costly';
    ded(j).stakes.onWrongGuilty.push({ type: 'lose_ally', npc: 'ded_b_tomas', global: 'b_lost', leave });
    j.globalVariables.b_lost = false;
  };
  // Lindqvist says the server code only after a wrong call: the gate holds then, and nothing re-reads it as given freely
  const freed = (dir) => {
    inkReplace('ded_b_lindqvist', 'VAR b_heard_alarm = false', 'VAR b_heard_alarm = false\nVAR b_wrong_name = false')(dir);
    inkReplace('ded_b_lindqvist', '=== alarm ===\n', "=== alarm ===\n{ b_wrong_name:\n    Erik Lindqvist: Fine. It's 4417.\n}\n")(dir);
  };
  const r = lintAll([
    onFix('after_wrong', AW, gate('!globalVars.b_wrong_name')),
    onFix('after_wrong', AW, gate('globalVars.b_device_list_reviewed === true')),
    onFix('after_wrong', AW, lose(true), tomasInk),
    onFix('after_wrong', AW, lose(false), tomasInk),
    onFix('after_wrong', AW, null, freed),
  ]);
  expectOnly(r[0], 6, "after one wrong call, 'ded_b_lindqvist' can only be decided by b_lindqvist_device, b_haddad_device");
  assert.deepEqual(r[1].filter((s) => rule(s) === 6), [], 'a gate the wrong call does not touch');
  expectOnly(r[2], 6, "after one wrong call, 'ded_b_lindqvist' can only be decided by b_lindqvist_device, b_okoro_device");
  assert.deepEqual(r[3], [], 'a lose_ally that stays leaves Tomás\'s routes');
  assert.deepEqual(r[4], [], 'a gate the wrong call sets holds; it does not free the code for DL8 or DL6');
});

test('after_wrong/ DL6: KO drops (error with attacks off, warning on), the witness budget, a KO witness, a removed key holder', { skip }, () => {
  const noKind = inkReplace('ded_b_tomas', '~ se_influence(20, "kind_word")', '~ se_influence(5, "kind_word")');
  const tomasOnly = (j) => {
    for (const f of ['b_okoro_device', 'b_lindqvist_device']) j.social.intelFacts[f].deduction.routes = [{ via: 'npc', id: 'ded_b_tomas' }];
    const list = j.triggers.find((t) => t.id === 't_b_device_list').actions[0];
    list.facts = list.facts.filter((f) => !['b_okoro_device', 'b_lindqvist_device'].includes(f));
  };
  const tomasInk = sayInk('ded_b_tomas', '#grant_fact:b_okoro_device', ' #grant_fact:b_lindqvist_device');
  const key = { type: 'key', id: 'b_server_key', key_id: 'b_server_key', name: 'Server room key', takeable: true };
  const hold = (j) => { lockServer({ lockType: 'key', requires: 'b_server_key' })(j); npcOf(j, 'ded_b_lindqvist').itemsHeld = [key]; };
  const remove = sayInk('ded_b_security_manager', 'HR\'s cabinet code is 7310 if you need the files.', ' #remove_npc:ded_b_lindqvist');
  const give = sayInk('ded_b_lindqvist', 'Here, have a copy. #give_item:notes', ' #give_item:key');
  const r = lintAll([
    onFix('after_wrong', AW, koDrops),
    onFix('after_wrong', AW, (j) => { koDrops(j); j.disableAttacks = true; ded(j).verdicts.allowed = ['report']; }),
    onFix('after_wrong', AW, null, noKind),
    onFix('after_wrong', AW, tomasOnly, tomasInk),
    onFix('after_wrong', AW, (j) => { tomasOnly(j); npcOf(j, 'ded_b_tomas').koImmune = true; }, tomasInk),
    onFix('after_wrong', AW, hold, remove),
    onFix('after_wrong', AW, hold, (dir) => { remove(dir); give(dir); }),
  ]);
  const six = (i) => r[i].filter((s) => rule(s) === 6);
  expectOnly(r[0], 6, "'ded_b_lindqvist' can only be decided by knocking someone out", only32);
  assert.equal(six(0).length, 1, 'a warning, not the error');
  expectOnly(r[1], 6, "'ded_b_lindqvist' cannot be decided once every tampering has happened", only32);
  expectOnly(r[2], 6, "witness 'ded_b_tomas' holds 4 clue topics but answers 3 before turning wary, with no way to win them back");
  assert.deepEqual(six(3), ['ded_b_okoro', 'ded_b_lindqvist'].map((s) => `⚠️ SOCIAL: deduction: DL6: knocking out 'ded_b_tomas' would leave '${s}' undecidable`));
  assert.deepEqual(six(4), [], 'a koImmune witness');
  assert.deepEqual(six(5), ["⚠️ SOCIAL: deduction: DL6: 'ded_b_lindqvist' can be removed while holding the only way into 'b_server', which holds routes; give it first"]);
  assert.deepEqual(six(6), [], 'the key is handed over first');
});

test('opening/ DL8, DL14 unlockable: an NPC unlock counts only with unlockable; one closed place warns only beside another', { skip }, () => {
  const unlockServer = inkReplace('ded_b_lindqvist', '#unlock_door:b_store', '#unlock_door:b_store #unlock_door:b_server');
  const noUnlock = (dir) => inkReplace('ded_b_lindqvist', "\nErik Lindqvist: The store cupboard is stuck; I'll open it. #unlock_door:b_store", '')(dir);
  const toStore = (j) => {
    const list = j.rooms.b_server.objects.find((o) => o.id === 'b_device_list');
    j.rooms.b_server.objects = j.rooms.b_server.objects.filter((o) => o !== list);
    j.rooms.b_store.objects.push(list);
  };
  const r = lintAll([
    onFix('opening', OP, (j) => { delete npcOf(j, 'ded_b_lindqvist').unlockable; }),
    onFix('opening', OP, (j) => { npcOf(j, 'ded_b_lindqvist').unlockable.push('b_server'); }, unlockServer),
    onFix('opening', OP, null, unlockServer),
    onFix('opening', OP, toStore),
    onFix('opening', OP, (j) => { toStore(j); delete npcOf(j, 'ded_b_lindqvist').unlockable; }, noUnlock),
    onFix('opening', OP, (j) => { j.rooms.b_office.objects.find((o) => o.id === 'hr_cabinet').requires = '5521'; }),
  ]);
  expectOnly(r[0], 14, "NPC 'ded_b_lindqvist' unlocks 'b_store' in its ink but its unlockable does not list it",
    [[8, "NPC 'ded_b_lindqvist' unlocks 'b_store' but its unlockable does not list it"]]);
  expectOnly(r[1], 8, `${COLLAPSE} 4 of 4 suspects; the case collapses early`, [[8, 'the opening rooms make 1 of 4 suspects guilty']]);
  expectOnly(r[2], 14, "NPC 'ded_b_lindqvist' unlocks 'b_server' in its ink but its unlockable does not list it",
    [[8, "NPC 'ded_b_lindqvist' unlocks 'b_server' but its unlockable does not list it"]]);
  expectOnly(r[3], 8, `${COLLAPSE} 3 of 4 suspects; the case collapses early`);
  // the store stays shut with no NPC to open it: the device list there decides nothing from the start
  assert.deepEqual(r[4].filter((s) => s.includes(COLLAPSE)), [], 'a closed store holds nothing the opening rooms use');
  expectOnly(r[5], 8, "⚠️ SOCIAL: deduction: DL8: the opening rooms and 'b_server' decide every suspect");
});

test('opening/ DL16: a door_unlocked trigger for a room an NPC opens with #unlock_door', { skip }, () => {
  const trig = (on, where) => (j) => {
    j.triggers.push({ id: 't_store', on, where, actions: [{ type: 'hint', title: 'Store', message: 'The store is open.' }] });
  };
  const r = lintAll([
    onFix('opening', OP, trig('door_unlocked', { connectedRoom: 'b_store' })),
    onFix('opening', OP, trig('door_unlocked_by_npc', { roomId: 'b_store' })),
    onFix('opening', OP, trig('door_unlocked', { roomId: 'b_store' })),
  ]);
  expectOnly(r[0], 16, "trigger 't_store' listens for door_unlocked on 'b_store', which NPC 'ded_b_lindqvist' opens: also listen for door_unlocked_by_npc");
  assert.deepEqual(r[1], [], 'the by-NPC event is the one the ink path emits');
  // roomId is the room the door stands in: that is its own warning
  expectOnly(r[2], 16, "matches door_unlocked on roomId 'b_store', the room the door stands in", [[16, "which NPC 'ded_b_lindqvist' opens"]]);
});

test('favour/ DL14: room, item, unlockFact, the notes and key bans, the favour-room warning, DL8 stays B\'s', { skip }, () => {
  const fav = (f) => (j) => f(ded(j).favours.ded_b_haddad);
  const rota = (j) => j.rooms.b_kitchen.objects.find((o) => o.id === 'b_rota');
  const moveTo = (room) => (j) => {
    const item = j.rooms.b_kitchen.objects.pop();
    j.rooms[room].objects.push(item);
    ded(j).favours.ded_b_haddad.room = room;
  };
  const r = lintAll([
    onFix('favour', FV, moveTo('b_office')),
    onFix('favour', FV, moveTo('b_server')),
    onFix('favour', FV, fav((x) => { x.unlockFact = 'b_haddad_grievance'; })),
    onFix('favour', FV, fav((x) => { delete x.item; })),
    onFix('favour', FV, fav((x) => { delete x.room; })),
    onFix('favour', FV, fav((x) => { x.unlockFact = 'b_okoro_access'; })),
    onFix('favour', FV, fav((x) => { x.item = 'b_nothing'; })),
    onFix('favour', FV, fav((x) => { x.room = 'b_nowhere'; })),
    onFix('favour', FV, (j) => { rota(j).type = 'key'; rota(j).key_id = 'b_rota_key'; }),
    onFix('favour', FV, (j) => { rota(j).type = 'notes'; }),
    onFix('favour', FV, (j) => { ded(j).favours.ded_b_tomas = { ...ded(j).favours.ded_b_haddad }; j.globalVariables.deduction_favour_ded_b_tomas = false; }),
  ]);
  expectOnly(r[0], 14, "favour of 'ded_b_haddad' sends the player to 'b_office', which already holds a route to their cells (b_haddad_grievance)");
  expectOnly(r[1], 14, "favour of 'ded_b_haddad' sends the player to 'b_server', which already holds a route to their cells (b_haddad_access, b_haddad_device)");
  // an opening unlockFact makes the favour route open from the start: DL8's collapse error (three of four)
  expectOnly(r[2], 8, `${COLLAPSE} 3 of 4 suspects; the case collapses early`);
  assert.deepEqual(r[3], [], 'the item is optional');
  expectOnly(r[4], 14, "favour of 'ded_b_haddad' names room '', which is not a room");
  expectOnly(r[5], 14, "favour of 'ded_b_haddad' unlocks 'b_okoro_access', which is not a cell of that suspect");
  expectOnly(r[6], 14, "favour of 'ded_b_haddad' names item 'b_nothing', which is no item in the scenario",
    [[14, "names item 'b_nothing', which is not in room 'b_kitchen'"]]);
  expectOnly(r[7], 14, "favour of 'ded_b_haddad' names room 'b_nowhere', which is not a room");
  expectOnly(r[8], 14, "favour of 'ded_b_haddad' names item 'b_rota', a key: keys cannot be removed");
  expectOnly(r[9], 14, "favour of 'ded_b_haddad' names item 'b_rota', a notes item: notes go to the notepad and cannot be removed");
  expectOnly(r[10], 14, "favours key 'ded_b_tomas' is not a suspect", [[14, "favour of 'ded_b_tomas' unlocks 'b_haddad_access', which is not a cell of that suspect"]]);
});

test('P8 favourGrants: "reward" drops the favour route, relaxes DL14 for no unlockFact, and bans a via favour route; absent is unchanged', { skip }, () => {
  const reward = (f = () => {}) => (j) => { ded(j).favourGrants = 'reward'; f(ded(j).favours.ded_b_haddad); };
  const r = lintAll([
    onFix('favour', FV, reward((x) => { delete x.unlockFact; })),
    onFix('favour', FV, reward()),
    onFix('favour', FV, (j) => { delete ded(j).favours.ded_b_haddad.unlockFact; }),
    onFix('favour', FV, reward((x) => { x.unlockFact = 'b_okoro_access'; })),
    onFix('favour', FV, (j) => { ded(j).favourGrants = 'cells'; }),
    onFix('favour', FV, (j) => { ded(j).favourGrants = 'reward'; ded(j).favours.ded_b_haddad.unlockFact = 'b_haddad_access'; j.social.intelFacts.b_haddad_grievance.deduction.routes = [{ via: 'favour', id: 'ded_b_haddad' }]; }),
  ]);
  assert.deepEqual(r[0], [], 'reward with no unlockFact is clean');
  // the favour room check is moot under reward and an opening unlockFact makes no collapse route
  assert.deepEqual(r[1], [], 'reward keeps the unlockFact harmlessly');
  expectOnly(r[2], 14, "favour of 'ded_b_haddad' unlocks '', which is not a cell of that suspect");
  expectOnly(r[3], 14, "favour of 'ded_b_haddad' unlocks 'b_okoro_access', which is not a cell of that suspect");
  assert.deepEqual(r[4], [], '"cells" is the default');
  assert.ok(r[5].some((x) => rule(x) === 30 && x.includes('has a favour route for')), r[5].join('\n'));
});

test('DL8 walk (F-002): an opening fact whose onEarn opens a mailbox reaches that mailbox\'s grants; without the onEarn it does not', { skip }, () => {
  const mail = (withOnEarn) => (j) => {
    j.globalVariables.acct_b_okoro = false;
    j.social.mailClient = { accounts: [{ id: 'b_okoro_mail', address: 'o@x.example', displayName: 'Okoro', kind: 'found', person: null, unlockedBy: 'acct_b_okoro', mailbox: 'b_okoro_box', spoofsFrom: false }],
      mailboxes: [{ id: 'b_okoro_box' }],
      seededMessages: [{ id: 'm1', mailbox: 'b_okoro_box', from: { name: 'A', address: 'a@x.example' }, to: 'o@x.example', subject: 's', body: 'one two', time: '09:00', unread: true, folder: 'inbox',
        highlights: [{ id: 'h1', text: 'one', grants: 'b_okoro_access' }, { id: 'h2', text: 'two', grants: 'b_okoro_device' }] }] };
    if (withOnEarn) ded(j).onEarn = { b_okoro_grievance: [{ type: 'set_global', key: 'acct_b_okoro', value: true }] };
  };
  const r = lintAll([{ json: mut(mail(true), B) }, { json: mut(mail(false), B) }]);
  assert.ok(r[0].some((x) => rule(x) === 8 && x.includes('make') && x.includes('guilty')), r[0].filter((x) => rule(x) === 8).join('\n'));
  assert.ok(!r[1].some((x) => rule(x) === 8 && x.includes('guilty')), r[1].filter((x) => rule(x) === 8).join('\n'));
});

test('DL8 walk (MCI H m1): a via mail route in an opening room is not open on its room alone; the mailbox walks decide', { skip }, () => {
  // Okoro's two cells have a mail route placed in the opening room b_office. The mailbox is gated by acct_b_okoro,
  // which nothing opens, so DL8 must not count the cells as held. `open` ungates it with an onEarn off an opening
  // cell, the way the lodge's Oduya mailbox opens, and the walk then does reach them.
  const mailRoutes = (open) => (j) => {
    j.globalVariables.acct_b_okoro = false;
    j.social.mailClient = { accounts: [{ id: 'b_okoro_mail', address: 'o@x.example', displayName: 'Okoro', kind: 'found', person: null, unlockedBy: 'acct_b_okoro', mailbox: 'b_okoro_box', spoofsFrom: false }],
      mailboxes: [{ id: 'b_okoro_box' }],
      seededMessages: [{ id: 'm1', mailbox: 'b_okoro_box', from: { name: 'A', address: 'a@x.example' }, to: 'o@x.example', subject: 's', body: 'one two', time: '09:00', unread: true, folder: 'inbox',
        highlights: [{ id: 'h1', text: 'one', grants: 'b_okoro_access' }, { id: 'h2', text: 'two', grants: 'b_okoro_device' }] }] };
    for (const k of ['b_okoro_access', 'b_okoro_device']) j.social.intelFacts[k].deduction.routes = [{ via: 'mail', room: 'b_office', place: 'Okoro\'s mailbox on the office PC' }];
    if (open) ded(j).onEarn = { b_okoro_grievance: [{ type: 'set_global', key: 'acct_b_okoro', value: true }] };
  };
  const [shut, opened] = lintAll([{ json: mut(mailRoutes(false), B) }, { json: mut(mailRoutes(true), B) }]);
  assert.deepEqual(dl8Guilty(shut), [], dl8Guilty(shut).join('\n'));
  assert.ok(dl8Guilty(opened).length >= 1, opened.filter((x) => rule(x) === 8).join('\n'));
});

test('DL8 walk (MCI H R2 m3): a via mail route on an ungated given mailbox in an opening room still counts as open', { skip }, () => {
  // Same cells and routes as the gated case above, but the account is `given` (no unlockedBy) and its terminal sits in
  // the opening room b_office, so nobody has to open it: the walk must count the cells.
  const mailRoutes = (j) => {
    j.social.mailClient = { accounts: [{ id: 'b_okoro_mail', address: 'o@x.example', displayName: 'Okoro', kind: 'given', person: null, mailbox: 'b_okoro_box', spoofsFrom: false }],
      mailboxes: [{ id: 'b_okoro_box' }],
      seededMessages: [{ id: 'm1', mailbox: 'b_okoro_box', from: { name: 'A', address: 'a@x.example' }, to: 'o@x.example', subject: 's', body: 'one two', time: '09:00', unread: true, folder: 'inbox',
        highlights: [{ id: 'h1', text: 'one', grants: 'b_okoro_access' }, { id: 'h2', text: 'two', grants: 'b_okoro_device' }] }] };
    j.rooms.b_office.objects.push({ type: 'mail_terminal', id: 'b_okoro_pc', name: 'Office PC', takeable: false, observations: 'A terminal.', minigameData: { accountIds: ['b_okoro_mail'] } });
    for (const k of ['b_okoro_access', 'b_okoro_device']) j.social.intelFacts[k].deduction.routes = [{ via: 'mail', room: 'b_office', place: 'Okoro\'s mailbox on the office PC' }];
  };
  const [r] = lintAll([{ json: mut(mailRoutes, B) }]);
  assert.ok(dl8Guilty(r).length >= 1, r.filter((x) => rule(x) === 8).join('\n'));
});

test('DL8 walk (MCI H R3 m4): an ungated given mailbox whose terminal sits behind a lock does not count as open', { skip }, () => {
  // Negative control for the test above: the same given account, but its terminal is in b_server (PIN-locked, not an
  // opening room), so the mail routes stay shut and DL8 stays quiet.
  const mailRoutes = (j) => {
    j.social.mailClient = { accounts: [{ id: 'b_okoro_mail', address: 'o@x.example', displayName: 'Okoro', kind: 'given', person: null, mailbox: 'b_okoro_box', spoofsFrom: false }],
      mailboxes: [{ id: 'b_okoro_box' }],
      seededMessages: [{ id: 'm1', mailbox: 'b_okoro_box', from: { name: 'A', address: 'a@x.example' }, to: 'o@x.example', subject: 's', body: 'one two', time: '09:00', unread: true, folder: 'inbox',
        highlights: [{ id: 'h1', text: 'one', grants: 'b_okoro_access' }, { id: 'h2', text: 'two', grants: 'b_okoro_device' }] }] };
    j.rooms.b_server.objects.push({ type: 'mail_terminal', id: 'b_okoro_pc', name: 'Server PC', takeable: false, observations: 'A terminal.', minigameData: { accountIds: ['b_okoro_mail'] } });
    for (const k of ['b_okoro_access', 'b_okoro_device']) j.social.intelFacts[k].deduction.routes = [{ via: 'mail', room: 'b_server', place: 'Okoro\'s mailbox on the server PC' }];
  };
  const [r] = lintAll([{ json: mut(mailRoutes, B) }]);
  assert.deepEqual(dl8Guilty(r), [], dl8Guilty(r).join('\n'));
});

test('trust/ DL10: a markedAtLeast profile whose text the brief never explains', { skip }, () => {
  // personal_device marked, and a second profile that reads the mark. The variant changes the truth: Haddad (a personal
  // device, no other match) now matches 'carrier', so the solution says so (DL5 stays quiet), and the opening rooms make
  // him guilty (DL8's collapse error, a co-fire). The brief carries the profile text, so the missing-text error is quiet.
  const carrier = (j) => {
    ded(j).clues.personal_device.marked = true;
    ded(j).profiles.push({ id: 'carrier', label: 'Carrier', text: 'Carries at least one flagged item.', rule: { markedAtLeast: 1 } });
    j.scenario_brief += ' Carrier: Carries at least one flagged item.';
    ded(j).solution.ded_b_haddad = 'carrier';
  };
  const [r] = lintAll([onFix('trust', T, carrier)]);
  expectOnly(r, 10, 'the brief never says what makes a clue marked', [[8, 'the opening rooms make 1 of 4 suspects guilty']]);
});

// ---- lints_extra X14 (P10-C2b): DL34, a server-run action's condition is in the server grammar -------------------
test('X14 DL34: a stakes action condition outside the server grammar is an error that says what to write', { skip }, () => {
  const st = (j) => ded(j).stakes;
  const r = lintAll([
    { json: mut((j) => { st(j).onClose[0].condition = 'b_insider_named'; }) },
    { json: mut((j) => { st(j).onRightGuilty[0].condition = 'globalVars.b_briefed == true'; }) },
    { json: mut((j) => { st(j).onWrongGuilty[0].condition = '(globalVars.b_briefed)'; }) },
    { json: mut((j) => { st(j).onClose[0].condition = 'globalVars.b_insider_named && !globalVars.b_wrong_name'; }) },
  ]);
  expectOnly(r[0], 34, `stakes list 'onClose'[0] (complete_task) has condition "b_insider_named", which the server cannot read, so the action never runs: write "globalVars.b_insider_named"`);
  expectOnly(r[1], 34, `stakes list 'onRightGuilty'[0] (set_global) has condition "globalVars.b_briefed == true", which the server cannot read, so the action never runs: write "globalVars.b_briefed === true"`);
  expectOnly(r[2], 34, 'drop the parentheses');
  assert.deepEqual(r[3], [], 'a condition in the grammar is quiet');
});

// ---- lints_extra X12 (P10-C2b): DL35, an end-game room opens only from stakes.onClose; G15 -------------------------
// b_vault: a room no item or code opens, unlocked by stakes.onClose (an end-game room)
const withVault = (j) => {
  j.rooms.b_vault = { type: 'room_office', locked: true, lockType: 'key', requires: 'b_no_such_key', connections: {}, objects: [] };
  ded(j).stakes.onClose.push({ type: 'unlock_door', room_id: 'b_vault' });
};

test('X12 DL35: an NPC unlockable or #unlock_door for a room stakes.onClose unlocks is an error', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { withVault(j); j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_okoro').unlockable = ['b_vault']; }) },
    { json: mut(withVault), inkEdit: appendInk('ded_b_security_manager', { after: 'Priya Nair: Sent.', add: ' #unlock_door:b_vault' }) },
    { json: mut(withVault) },
    { json: mut((j) => { j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_okoro').unlockable = ['b_server']; }) },
  ]);
  expectOnly(r[0], 35, "NPC 'ded_b_okoro' unlockable lists 'b_vault', an end-game room stakes.onClose unlocks");
  expectOnly(r[1], 35, "NPC 'ded_b_security_manager' ink has #unlock_door for 'b_vault', an end-game room stakes.onClose unlocks",
    [[14, "NPC 'ded_b_security_manager' unlocks 'b_vault' in its ink but its unlockable does not list it"]]);
  assert.deepEqual(r[2], [], 'onClose alone opens the end-game room');
  assert.ok(!r[3].some((s) => rule(s) === 35), 'a room onClose does not unlock is not DL35\'s');
});

test('X12 G15: beyond_close counts a room stakes.onClose unlocks', { skip }, () => {
  const j = mut(withVault);
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    j = JSON.parse($stdin.read)
    ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(root)})
    d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
    puts JSON.generate(ValidateSocial::Deduction.beyond_close(d).to_a)`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(j) });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), ['b_vault']);
});

test('G15 on the lodge (PQ 7e): the lodge has no stakes.onClose now (go-below replaced it), so nothing is beyond the close', { skip }, () => {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    require 'erb'
    j = JSON.parse(ERB.new(File.read(${JSON.stringify(join(root, 'scenarios/eh_lodge/scenario.json.erb'))})).result(binding))
    run = lambda do |json|
      ctx = ValidateSocial::Context.new(json: json, repo_root: ${JSON.stringify(root)})
      d = ValidateSocial::Deduction::Data.new(ctx, json['social']['deduction'])
      ValidateSocial::Deduction.beyond_close(d).to_a.sort
    end
    with = run.call(j)
    puts JSON.generate([with, j['social']['deduction']['stakes'].key?('onClose')])`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), [[], false]);
});

// ---- lints_extra X16 (P10-C2b): DL36, an onEarn global read without a deduction_closed guard -------------------
test('X16 DL36: a trigger, mapping or ink choice reading an onEarn global without a deduction_closed guard warns', { skip }, () => {
  const earn = (j) => {
    j.globalVariables.b_okoro_flagged = false;
    ded(j).onEarn = { b_okoro_access: [{ type: 'set_global', key: 'b_okoro_flagged', value: true }] };
  };
  const trig = (condition) => (j) => {
    earn(j);
    j.triggers.push({ id: 't_flagged', on: 'global_variable_changed:b_okoro_flagged', ...(condition ? { condition } : {}),
      actions: [{ type: 'set_global', key: 'b_briefed', value: true }] });
  };
  const mapping = (j) => {
    earn(j);
    j.rooms.b_office.npcs.find((n) => n.id === 'ded_b_okoro').eventMappings = [
      { eventPattern: 'global_variable_changed:b_okoro_flagged', condition: 'globalVars.b_okoro_flagged', setGlobal: { b_briefed: true } }];
  };
  const inkChoice = (guard) => appendInk('ded_b_lindqvist', { after: '-> alarm\n',
    add: `+ {${guard}b_okoro_flagged} [What about Okoro?] -> alarm\n` });
  const r = lintAll([
    { json: mut(trig()) },
    { json: mut(trig('!globalVars.deduction_closed')) },
    { json: mut(mapping) },
    { json: mut(earn), inkEdit: inkChoice('') },
    { json: mut(earn), inkEdit: inkChoice('not deduction_closed && ') },
    { json: mut(earn) },
  ]);
  const msg = "which trigger 't_flagged' reads without a deduction_closed guard";
  expectOnly(r[0], 36, `⚠️ SOCIAL: deduction: DL36: onEarn.b_okoro_access sets 'b_okoro_flagged', ${msg}`);
  assert.deepEqual(r[1], [], 'a guarded trigger is quiet');
  expectOnly(r[2], 36, "which an eventMappings entry of 'ded_b_okoro' reads without a deduction_closed guard");
  expectOnly(r[3], 36, "which NPC 'ded_b_lindqvist' ink (a choice in");
  assert.deepEqual(r[4], [], 'a guarded ink choice is quiet');
  assert.deepEqual(r[5], [], 'an onEarn global nothing reads is quiet');
});

// ---- lints_extra X17 (P10-C2b): DL37, a server-written deduction global compared to '' ---------------------------
test("X17 DL37: a condition comparing a deduction global to '' is an error and says what to write; a truthiness test is quiet", { skip }, () => {
  const trig = (condition) => (j) => {
    j.triggers.push({ id: 't_verdict_watch', on: 'global_variable_changed:b_briefed', condition,
      actions: [{ type: 'set_global', key: 'b_heard_alarm', value: true }] });
  };
  const r = lintAll([
    { json: mut(trig("globalVars.deduction_verdict_ded_b_okoro === '' && globalVars.b_briefed")) },
    { json: mut(trig('globalVars.deduction_outcome_ded_b_haddad !== ""')) },
    { json: mut(trig('!globalVars.deduction_verdict_ded_b_okoro && globalVars.b_briefed')) },
    { json: mut(trig("globalVars.b_wrong_name === ''")) },
  ]);
  expectOnly(r[0], 37, "❌ ERROR: SOCIAL: deduction: DL37: 't_verdict_watch' condition compares 'deduction_verdict_ded_b_okoro' to '': " +
    "the server writes it only with a value, so before that it is absent, not ''; write !globalVars.deduction_verdict_ded_b_okoro");
  expectOnly(r[1], 37, "compares 'deduction_outcome_ded_b_haddad' to '': the server writes it only with a value, so before that it is absent, not ''; write globalVars.deduction_outcome_ded_b_haddad");
  assert.deepEqual(r[2], [], 'a truthiness test is quiet');
  assert.ok(!r[3].some((s) => rule(s) === 37), 'a non-deduction global is not DL37\'s');
});

// ---- lints_extra X18 (P10-C2b): DL38, a trigger route whose room cannot be traced -----------------------------------
test('X18 DL38: a trigger route with no traceable room and no explicit room is an error; an explicit room is quiet', { skip }, () => {
  const late = (room) => (j) => {
    j.triggers.push({ id: 't_b_late', on: 'global_variable_changed:b_briefed', where: { value: true },
      actions: [{ type: 'grant_fact', fact: 'b_haddad_grievance' }] });
    j.social.intelFacts.b_haddad_grievance.deduction.routes.push({ via: 'trigger', id: 't_b_late', place: 'a late note', ...(room ? { room } : {}) });
  };
  const r = lintAll([
    { json: mut(late()) },
    { json: mut(late('b_office')) },
  ]);
  expectOnly(r[0], 38, "❌ ERROR: SOCIAL: deduction: DL38: 'b_haddad_grievance' trigger route 't_b_late' has no room the routes can infer, " +
    'so the server never grants its claim: add "room" to the route');
  assert.ok(!r[1].some((s) => rule(s) === 38), r[1].join('\n'));
  // review R2 DL38: a typo'd room on a trigger route is caught by the general x-ref check (the route room has an x-ref)
  const refs = (j) => {
    const script = `$PROGRAM_NAME = 'x'
require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
puts JSON.generate(check_references(JSON.parse(STDIN.read)).map(&:to_s))`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(j) });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  assert.ok(refs(mut(late('b_nowhere'))).some((s) => /b_nowhere/.test(s)), 'a typo room is caught');
  assert.ok(!refs(mut(late('b_office'))).some((s) => /b_office/.test(s)), 'a real room is quiet');
  // no double report: a KO drop (a bare #give_item) is DL30's alone
  const bare = (dir) => {
    const f = join(dir, 'ded_b_lindqvist.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace('#give_item:notes', '#give_item'));
  };
  const ko = lintAll([{ json: B(), inkEdit: bare }])[0];
  assert.ok(ko.some((s) => rule(s) === 30), ko.join('\n'));
  assert.ok(!ko.some((s) => rule(s) === 38), ko.join('\n'));
});

// ---- lints_extra X19 (P10-C2b): DL39, a plain fact both a flag reward and a client grant ------------------------------
test('X19 DL39: a plain fact in a flag reward grant_facts that a trigger or ink also grants warns; a reward alone is quiet', { skip }, () => {
  const reward = (j) => {
    j.social.intelFacts.b_vpn_note = { text: 'The VPN log shows a late login.', label: 'VPN log', source: 'vpn_station' };
    j.globalVariables.se_intel_b_vpn_note = false;
    j.rooms.b_server.objects.push({ id: 'b_vpn_station', type: 'flag-station', name: 'VPN station',
      flagRewards: [{ type: 'grant_facts', facts: ['b_vpn_note'], place: 'the VPN station' }] });
  };
  const rewardHash = (j) => {
    reward(j);
    const o = j.rooms.b_server.objects.find((x) => x.id === 'b_vpn_station');
    o.flagRewards = { vpn_flag: o.flagRewards[0] };
    j.triggers.push({ id: 't_b_vpn', on: 'global_variable_changed:b_briefed', where: { value: true },
      actions: [{ type: 'grant_fact', fact: 'b_vpn_note' }] });
  };
  const trig = (j) => {
    reward(j);
    j.triggers.push({ id: 't_b_vpn', on: 'global_variable_changed:b_briefed', where: { value: true },
      actions: [{ type: 'grant_fact', fact: 'b_vpn_note' }] });
  };
  const r = lintAll([
    { json: mut(trig) },
    { json: mut(reward), inkEdit: appendInk('ded_b_security_manager', { after: 'Priya Nair: Sent.', add: ' #grant_fact:b_vpn_note' }) },
    { json: mut(reward) },
    { json: mut(rewardHash) },
  ]);
  expectOnly(r[3], 39, "fact 'b_vpn_note' is a flag reward (flagRewards) and 't_b_vpn' grants it too");
  expectOnly(r[0], 39, "⚠️ SOCIAL: deduction: DL39: fact 'b_vpn_note' is a flag reward (flagRewards) and 't_b_vpn' grants it too");
  expectOnly(r[1], 39, "fact 'b_vpn_note' is a flag reward (flagRewards) and NPC 'ded_b_security_manager' ink grants it too");
  assert.ok(!r[2].some((s) => rule(s) === 39), r[2].join('\n'));
});

// ---- lints_extra X21 (P10-C2b): DL40, an ink call with no "Not yet" confirm --------------------------------------
test('X21 DL40: a #verdict tag or a verdict-trigger global set straight from a choice warns; a "Not yet"-first confirm is quiet', { skip }, () => {
  const hubTag = (dir) => {
    const f = join(dir, 'ded_b_security_manager.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace('+ [Report Ngozi Okoro] -> confirm_report_ded_b_okoro',
      '+ [Report Ngozi Okoro] #verdict:report:ded_b_okoro\n    -> go_on'));
  };
  const lateYet = (dir) => {
    const f = join(dir, 'ded_b_security_manager.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace("+ [Not yet] -> report_hub\n+ [Report Ngozi Okoro. It can't be undone.] #verdict:report:ded_b_okoro",
      "+ [Report Ngozi Okoro. It can't be undone.] #verdict:report:ded_b_okoro\n+ [Not yet] -> report_hub"));
  };
  // a trigger runs the verdict on b_wrong_name; Nair's ink sets it from a plain choice, or behind a confirm knot
  const viaGlobal = (j) => {
    j.globalVariables.b_flag_morgan = false;
    j.triggers.push({ id: 't_b_name_global', on: 'global_variable_changed:b_flag_morgan', where: { value: true },
      actions: [{ type: 'verdict', suspect: 'ded_b_morgan', value: 'clear', kind: 'trust' }] });
  };
  const setFrom = (confirm) => appendInk('ded_b_security_manager', { after: '+ [I\'m still looking.] -> END\n',
    add: confirm
      ? '+ [Flag Morgan] -> flag_ask\n\n=== flag_ask ===\n+ [Not yet] -> report_hub\n+ [Flag her] -> flag_go\n\n=== flag_go ===\n#set_global:b_flag_morgan:true\n-> go_on\n'
      : '+ [Flag Morgan]\n    #set_global:b_flag_morgan:true\n    -> go_on\n' });
  // the verdict trigger's event global makes the call; a condition global on a global event only guards it
  const guard = (event, eventKey = 'on') => (j) => {
    j.globalVariables.b_flag_morgan = false;
    j.globalVariables.b_ready = false;
    j.triggers.push({ id: 't_b_name_guard', [eventKey]: event, where: { value: true }, condition: 'globalVars.b_ready',
      actions: [{ type: 'verdict', suspect: 'ded_b_morgan', value: 'clear', kind: 'trust' }] });
  };
  const setReady = appendInk('ded_b_security_manager', { after: '+ [I\'m still looking.] -> END\n',
    add: '+ [Get ready]\n    #set_global:b_ready:true\n    -> go_on\n' });
  const r = lintAll([
    { json: B(), inkEdit: hubTag },
    { json: B(), inkEdit: lateYet },
    { json: mut(viaGlobal, T), fixture: 'trust', inkEdit: setFrom(false) },
    { json: mut(viaGlobal, T), fixture: 'trust', inkEdit: setFrom(true) },
    { json: B() },
    { json: mut(guard('global_variable_changed:b_flag_morgan'), T), fixture: 'trust', inkEdit: setReady },
    { json: mut(guard('global_variable_changed:b_flag_morgan', 'eventPattern'), T), fixture: 'trust', inkEdit: setReady },
    { json: mut(guard('room_entered:b_office'), T), fixture: 'trust', inkEdit: setReady },
  ]);
  assert.ok(!r[5].some((s) => rule(s) === 40), 'a condition-only read of a global event trigger is no call: ' + r[5].join('\n'));
  assert.ok(!r[6].some((s) => rule(s) === 40), 'the eventPattern form too: ' + r[6].join('\n'));
  assert.ok(r[7].some((s) => rule(s) === 40 && s.includes("sets 'b_ready'")), 'a non-global event is armed by its condition: ' + r[7].join('\n'));
  expectOnly(r[0], 40, "⚠️ SOCIAL: deduction: DL40: NPC 'ded_b_security_manager' ink (knot 'report_hub') has #verdict:report:ded_b_okoro with no confirm");
  expectOnly(r[1], 40, "NPC 'ded_b_security_manager' ink (knot 'confirm_report_ded_b_okoro') has #verdict:report:ded_b_okoro with no confirm");
  expectOnly(r[2], 40, "NPC 'ded_b_security_manager' ink (knot 'report_hub') sets 'b_flag_morgan', which a verdict reads with no confirm");
  assert.ok(!r[3].some((s) => rule(s) === 40), r[3].join('\n'));
  assert.deepEqual(r[4], [], 'the confirmed stub is clean');
});

// ---- lints_extra X23 (P10-C2b): DL32 reads no honorific as a name word -------------------------------------------
test('X23 DL32: an honorific ("Dr") in a suspect\'s name ties nothing; the surname still does', { skip }, () => {
  const dr = (j) => { j.social.people.find((p) => p.id === 'ded_b_okoro').name = 'Dr Ngozi Okoro'; };
  const note = (text) => (j) => { dr(j); j.rooms.b_office.objects.push({ type: 'notes', id: 'b_desk_note', name: 'Memo', takeable: false, observations: text }); };
  const r = lintAll([
    { json: mut(note('Dr Smith from facilities checked every role on the rota.')) },
    { json: mut(note('Okoro badged in outside her role again.')) },
  ]);
  assert.deepEqual(r[0], [], r[0].join('\n'));
  expectOnly(r[1], 32, "object 'b_desk_note'.observations names Okoro with 'role'");
  // an honorific stays a clue word: only a name prefix is stripped
  const src = readFileSync(join(root, 'scripts/validate_social/deduction.rb'), 'utf8');
  assert.match(src, /HONORIFICS = %w\[[^\]]*\bsister\b/);
  assert.doesNotMatch(src.match(/TIE_STOPWORDS = %w\[([^\]]*)\]/)[1], /\b(sister|doctor|brother|father|lady|lord)\b/);
});

// ---- lints_extra X22 (P10-C2b): an NPC in a player starter avatar (engine-wide check_recurring_bugs) -----------------
test('X22: an NPC in a player starter sprite is an error in every scenario, deduction or not; the list matches PlayerPreference', { skip }, () => {
  const sc = (sheet, deduction) => ({ startRoom: 'r', ...(deduction ? { social: { deduction: {} } } : {}),
    rooms: { r: { type: 'room_office', connections: {}, npcs: [{ id: 'lookout', npcType: 'person', spriteSheet: sheet, spriteTalk: 'assets/characters/female_office_worker_v2_talk.png' }] } } });
  const script = `$PROGRAM_NAME = 'x'
require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
cases = JSON.parse($stdin.read)
puts JSON.generate({ out: cases.map { |c| check_recurring_bugs(c, ${JSON.stringify(root)}).select { |i| i.include?('player starter avatar') } }, list: PLAYER_STARTER_SPRITES })`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env,
    input: JSON.stringify([sc('male_hacker_hood_v2', true), sc('female_hacker_hood', false), sc('female_office_worker_v2', true)]) });
  assert.equal(r.status, 0, r.stderr);
  const { out, list } = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.match(out[0].join('\n'), /^❌ ERROR: 'rooms\/r\/npcs\[0\]' \(lookout\) uses spriteSheet 'male_hacker_hood_v2', a player starter avatar/);
  assert.match(out[1].join('\n'), /uses spriteSheet 'female_hacker_hood', a player starter avatar/, 'an error outside a deduction case too');
  assert.deepEqual(out[2], []);
  const pref = readFileSync(join(root, 'app/models/break_escape/player_preference.rb'), 'utf8');
  const starters = [pref.match(/DEFAULT_SPRITE = '(\w+)'/)[1], ...pref.match(/HOOD_STARTERS = %w\[([^\]]+)\]/)[1].trim().split(/\s+/)];
  for (const s of starters) assert.ok(list.includes(s) && list.includes(s.replace(/_v2$/, '')), `${s} missing from PLAYER_STARTER_SPRITES`);
});

// ---- lints_extra X24 to X29 (Lints X24-X29) ----------------------------------------------------------------------
test('X24 DL41: an ink clue_count() list of se_intel_* VARs must equal the scenario clue facts', { skip }, () => {
  const clues = Object.entries(B().social.intelFacts).filter(([, f]) => f.deduction && f.deduction.clue).map(([id]) => id);
  assert.ok(clues.length >= 3, 'the fixture has clue facts');
  const withVars = (ids) => (dir) => {
    const f = join(dir, 'ded_b_security_manager.ink');
    writeFileSync(f, ids.map((id) => `VAR se_intel_${id} = false\n`).join('') + '=== function clue_count ===\n~ return 0\n\n=== probe ===\n{clue_count()}\n-> END\n\n' + readFileSync(f, 'utf8'));
  };
  const r = lintAll([
    { json: B(), inkEdit: withVars(clues) },
    { json: B(), inkEdit: withVars(clues.slice(1)) },
    { json: B(), inkEdit: withVars([...clues, 'b_stale_fact']) },
    { json: B() },
  ]);
  assert.ok(!r[0].some((s) => s.includes('DL41')), 'a list that matches is quiet: ' + r[0].join('\n'));
  expectOnly(r[1], 41, `DL41: NPC 'ded_b_security_manager' ink calls clue_count() but its se_intel_* VARs differ from the scenario's clue facts: no VAR for clue fact ${clues[0]}`, [], []);
  expectOnly(r[2], 41, 'VAR se_intel_b_stale_fact for no clue fact');
  assert.ok(!r[3].some((s) => s.includes('DL41')), 'an ink that never calls clue_count has no list to keep');
});

test('X25 DL40: a prefix-wildcard verdict event makes every global under the prefix a call; a guard global is none', { skip }, () => {
  const wild = (j) => {
    j.globalVariables.b_flag_morgan = false;
    j.globalVariables.b_ready = false;
    j.triggers.push({ id: 't_b_wild', on: 'global_variable_changed:b_flag_*', where: { value: true }, condition: 'globalVars.b_ready',
      actions: [{ type: 'verdict', suspect: 'ded_b_morgan', value: 'clear', kind: 'trust' }] });
  };
  const set = (g) => appendInk('ded_b_security_manager', { after: '+ [I\'m still looking.] -> END\n', add: `+ [Go]\n    #set_global:${g}:true\n    -> go_on\n` });
  const r = lintAll([
    { json: mut(wild, T), fixture: 'trust', inkEdit: set('b_flag_morgan') },
    { json: mut(wild, T), fixture: 'trust', inkEdit: set('b_ready') },
  ]);
  assert.ok(r[0].some((s) => rule(s) === 40 && s.includes("sets 'b_flag_morgan', which a verdict reads")), 'a write under the prefix fires it: ' + r[0].join('\n'));
  assert.ok(!r[1].some((s) => rule(s) === 40), 'the guard global does not: ' + r[1].join('\n'));
});

test('X26 DL32: a surname that is a stop word is a name word; only a leading honorific is dropped', { skip }, () => {
  const named = (name, text) => (j) => {
    j.social.people.find((p) => p.id === 'ded_b_okoro').name = name;
    j.rooms.b_office.objects.push({ type: 'notes', id: 'b_desk_note', name: 'Memo', takeable: false, observations: text });
  };
  const r = lintAll([
    { json: mut(named('Ngozi Still', 'Ask Still about her role on the rota.')) },
    { json: mut(named('Insp Ngozi Okoro', 'Insp Hale checked every role on the rota.')) },
    { json: mut(named('Det Sgt Ngozi Okoro', 'Okoro badged in outside her role again.')) },
  ]);
  expectOnly(r[0], 32, "object 'b_desk_note'.observations names Still with 'role'");
  assert.deepEqual(r[1], [], 'a leading "Insp" ties nothing: ' + r[1].join('\n'));
  expectOnly(r[2], 32, "names Okoro with 'role'");
});

test('X27 DL14: deduction_tamper with a non-array facts is an error; an array is quiet', { skip }, () => {
  const cell = Object.keys(B().social.intelFacts).find((id) => B().social.intelFacts[id].deduction);
  const tamper = (facts) => (j) => j.triggers.push({ id: 't_b_tamper', on: 'global_variable_changed:b_briefed', where: { value: true },
    actions: [{ type: 'deduction_tamper', facts }] });
  const r = lintAll([{ json: mut(tamper(cell)) }, { json: mut(tamper({ [cell]: true })) }, { json: mut(tamper([cell])) }]);
  for (const i of [0, 1]) assert.ok(r[i].some((s) => s.startsWith('❌') && s.includes("DL14: deduction_tamper 'facts' must be an array")), r[i].join('\n'));
  assert.ok(!r[2].some((s) => s.includes("deduction_tamper 'facts' must be")), r[2].join('\n'));
});

test('X28: social.deduction null is "no case": silent without a board, DL20 with one', { skip }, () => {
  const r = lintAll([
    { json: { rooms: {}, social: { deduction: null } } },
    { json: mut((j) => { j.social.deduction = null; }) },
  ]);
  assert.deepEqual(r[0], []);
  assert.ok(r[1].some((s) => s.includes("DL20: case-file 'b_board' is a deduction board but the scenario has no social.deduction")), r[1].join('\n'));
  assert.ok(!r[1].some((s) => s.includes('DL1:')), 'null is not the DL1 shape error: ' + r[1].join('\n'));
});

test('X29 DL39: a flagRewards list under social is walked too (the schema flags the key itself)', { skip }, () => {
  const j = mut((x) => {
    x.social.intelFacts.b_vpn_note = { text: 'The VPN log shows a late login.', label: 'VPN log', source: 'vpn_station' };
    x.globalVariables.se_intel_b_vpn_note = false;
    x.social.flagRewards = [{ type: 'grant_facts', facts: ['b_vpn_note'], place: 'the VPN station' }];
    x.triggers.push({ id: 't_b_vpn', on: 'global_variable_changed:b_briefed', where: { value: true }, actions: [{ type: 'grant_fact', fact: 'b_vpn_note' }] });
  });
  const [r] = lintAll([{ json: j }]);
  assert.ok(r.some((s) => rule(s) === 39 && s.includes("fact 'b_vpn_note' is a flag reward")), r.join('\n'));
});

// ---- Showcase fixes BF-L: DL42 to DL44 ---------------------------------------------------------------------------
const hasRule = (issues, n, sub = '') => issues.some((s) => rule(s) === n && s.includes(sub));

test('BF-L DL42: a clue object needs a hint with display "panel"; none at all is told apart; a panel hint or a takeable object is quiet', { skip }, () => {
  const fact = () => Object.keys(B().social.intelFacts)[0];
  const obj = (id, trig, extra = {}) => ({ type: 'notes', id, name: id, takeable: false, readable: true, text: 'Some text.', position: { x: 1, y: 1 }, triggerOnInteract: trig, ...extra });
  const withObj = (o) => mut((j) => { j.rooms.b_office.objects.push(o); });
  const grant = () => ({ type: 'grant_fact', fact: fact() });
  const r = lintAll([
    { json: withObj(obj('bfl_toast', [{ type: 'hint', title: 'T', message: 'M' }, grant()])) },
    { json: withObj(obj('bfl_none', [grant()])) },
    { json: withObj(obj('bfl_panel', [{ type: 'hint', title: 'T', message: 'M', display: 'panel' }, grant()])) },
    { json: withObj(obj('bfl_take', [grant()], { takeable: true })) },
    { json: withObj(obj('bfl_nogrant', [{ type: 'hint', title: 'T', message: 'M' }])) },
  ]);
  assert.ok(hasRule(r[0], 42, "'bfl_toast' grants case facts but shows its text only as a toast"), r[0].join('\n'));
  assert.ok(hasRule(r[1], 42, "'bfl_none' grants case facts with no text to read"), r[1].join('\n'));
  for (const i of [2, 3, 4]) assert.ok(!r[i].some((s) => rule(s) === 42), `case ${i} is quiet: ${r[i].join('\n')}`);
  assert.ok(!lintAll([{ json: B() }])[0].some((s) => rule(s) === 42), 'the clean fixture is quiet');
});

test('BF-L DL43: a final call that waits on a global needs strings.notesHow', { skip }, () => {
  const call = (notesHow) => mut((j) => {
    j.globalVariables = { ...(j.globalVariables || {}), bfl_wait: false };
    ded(j).verdicts.allowed = [...ded(j).verdicts.allowed, 'final'];
    ded(j).verdicts.finalCall = { requireGlobal: 'bfl_wait' };
    if (notesHow) ded(j).strings = { ...(ded(j).strings || {}), notesHow };
  });
  const r = lintAll([{ json: call(null) }, { json: call('The call is made once the inspector arrives.') }, { json: B() }]);
  assert.ok(hasRule(r[0], 43, "waits for 'bfl_wait'"), r[0].join('\n'));
  assert.ok(!r[1].some((s) => rule(s) === 43), 'notesHow set is quiet');
  assert.ok(!r[2].some((s) => rule(s) === 43), 'no finalCall is quiet');
});

test('BF-L DL44: a verdict-conditioned name menu warns only when JSON triggers write verdicts for two or more of its suspects', { skip }, () => {
  const names = ['okoro', 'lindqvist', 'haddad', 'morgan'];
  const menu = (cond) => (dir) => {
    const f = join(dir, 'ded_b_security_manager.ink');
    let src = readFileSync(f, 'utf8');
    for (const n of names) src = src.replace(`+ [Report `, `+ ${cond(n)}[Report `).replace(`+ ${cond(n)}[Report `, `+ ${cond(n)}[Rep0rt `);
    writeFileSync(f, src.replace(/Rep0rt/g, 'Report'));
  };
  const hide = (n) => `{deduction_verdict_ded_b_${n} == ""} `;
  const trusts = (list) => (j) => {
    j.triggers = [...(j.triggers || []), ...list.map((n) => ({ id: `t_bfl_${n}`, on: 'global_variable_changed:b_briefed', where: { value: true },
      actions: [{ type: 'verdict', suspect: `ded_b_${n}`, kind: 'trust', value: 'clear' }] }))];
  };
  const r = lintAll([
    { json: mut(trusts(['okoro', 'haddad'])), inkEdit: menu(hide) },
    { json: mut(trusts(['okoro'])), inkEdit: menu(hide) },
    { json: B(), inkEdit: menu(hide) },
    { json: mut(trusts(['okoro', 'haddad'])), inkEdit: menu(() => '') },
  ]);
  assert.ok(hasRule(r[0], 44, 'menu hides ded_b_okoro, ded_b_haddad once a call lands from t_bfl_okoro, t_bfl_haddad'), r[0].join('\n'));
  assert.ok(!r[1].some((s) => rule(s) === 44), 'one JSON writer is not a bulk channel');
  assert.ok(!r[2].some((s) => rule(s) === 44), 'no JSON verdict is quiet');
  assert.ok(!r[3].some((s) => rule(s) === 44), 'a menu with every name visible is quiet');
});

test('DL8 walk (m7): a mailbox grant that is a favour\'s unlockFact opens the favour route, repeated to a fixed point', { skip }, () => {
  // The HR summary (opening room) sets `acct_b_okoro` through onEarn, which opens a mailbox whose highlight grants
  // b_haddad_access: the unlockFact of Haddad's favour. Held, it makes the favour route (kitchen, an opening room)
  // open Haddad's other cells, which the route walk had already finished with before the mailbox walk ran.
  const mail = (j) => {
    j.globalVariables.acct_b_okoro = false;
    j.social.mailClient = { accounts: [{ id: 'b_okoro_mail', address: 'o@x.example', displayName: 'Okoro', kind: 'found', person: null, unlockedBy: 'acct_b_okoro', mailbox: 'b_okoro_box', spoofsFrom: false }],
      mailboxes: [{ id: 'b_okoro_box' }],
      seededMessages: [{ id: 'm1', mailbox: 'b_okoro_box', from: { name: 'A', address: 'a@x.example' }, to: 'o@x.example', subject: 's', body: 'one two', time: '09:00', unread: true, folder: 'inbox',
        highlights: [{ id: 'h1', text: 'one', grants: 'b_haddad_access' }] }] };
    ded(j).onEarn = { b_okoro_grievance: [{ type: 'set_global', key: 'acct_b_okoro', value: true }] };
  };
  const r = lintAll([onFix('favour', FV, mail), onFix('favour', FV, (j) => { mail(j); delete j.social.mailClient.seededMessages[0].highlights; })]);
  expectOnly(r[0], 8, `${COLLAPSE} 3 of 4 suspects; the case collapses early`);
  assert.ok(!r[1].some((x) => rule(x) === 8), r[1].filter((x) => rule(x) === 8).join('\n'));
});

// ---- LJ-D (lure judge port, LJ-03): DL8's cautious opening-intel pass for serverJudge lures -----------------------
// A serverJudge lure that is landable from the opening rooms (its intel and pretext facts held there) opens its
// outcome.serverGrant mailbox, and that mailbox's cells join the opening facts. The Oduya case: the collector's intel
// (a membership roll) sits in a closed place today; if it became reachable from the opening rooms the lure would
// open a mailbox that decides a suspect, and DL8 must say so. `where` says how the roll fact is reached.
const lureCase = (where) => (j) => {
  j.globalVariables.acct_b_okoro = false;
  j.globalVariables.b_lure_landed = false;
  j.social.intelFacts.b_roll = { text: 'The roll lists her address.', label: 'The roll', subject: 'ded_b_okoro', source: 'b_roll_item' };
  j.social.intelFacts.b_trade = { text: 'She takes enquiries about a stock.', label: 'Her stock', subject: 'ded_b_okoro', source: 'b_guest_msg',
    provides: [{ type: 'project', value: 'b_stock', label: 'her stock', kind: 'distinctive' }] };
  const guestHighlights = [{ id: 'hg1', text: 'one', grants: 'b_trade' }];
  if (where === 'guest_mail') guestHighlights.push({ id: 'hg2', text: 'two', grants: 'b_roll' });
  const lockedHighlights = where === 'locked_mail' ? [{ id: 'hl1', text: 'one', grants: 'b_roll' }] : [];
  j.globalVariables.acct_b_never = false;
  // acct_b_okoro is server-owned through a closed cell's onEarn (the server-room badge log), as the lodge's are
  ded(j).onEarn = { b_morgan_access: [{ type: 'set_global', key: 'acct_b_okoro', value: true }] };
  j.social.mailClient = {
    accounts: [
      { id: 'b_guest', address: 'g@x.example', displayName: 'Guest', kind: 'given', person: null, mailbox: 'b_guest_box', spoofsFrom: false },
      { id: 'b_okoro_mail', address: 'o@x.example', displayName: 'Okoro', kind: 'found', person: null, unlockedBy: 'acct_b_okoro', mailbox: 'b_okoro_box', spoofsFrom: false },
      { id: 'b_locked_mail', address: 'l@x.example', displayName: 'Locked', kind: 'found', person: null, unlockedBy: 'acct_b_never', mailbox: 'b_locked_box', spoofsFrom: false }
    ],
    mailboxes: [{ id: 'b_guest_box' }, { id: 'b_okoro_box' }, { id: 'b_locked_box' }],
    seededMessages: [
      { id: 'mg', mailbox: 'b_guest_box', from: { name: 'A', address: 'a@x.example' }, to: 'g@x.example', subject: 's', body: 'one two', time: '09:00', unread: true, folder: 'inbox', highlights: guestHighlights },
      { id: 'ml', mailbox: 'b_locked_box', from: { name: 'A', address: 'a@x.example' }, to: 'l@x.example', subject: 's', body: 'one', time: '09:00', unread: true, folder: 'inbox', highlights: lockedHighlights },
      { id: 'mo', mailbox: 'b_okoro_box', from: { name: 'A', address: 'a@x.example' }, to: 'o@x.example', subject: 's', body: 'one two', time: '09:00', unread: true, folder: 'inbox',
        highlights: [{ id: 'ho1', text: 'one', grants: 'b_okoro_access' }, { id: 'ho2', text: 'two', grants: 'b_okoro_device' }] }
    ]
  };
  j.rooms.b_office.objects.push({ type: 'mail_terminal', id: 'b_guest_pc', name: 'Guest PC', takeable: false, observations: 'A guest terminal.', minigameData: { accountIds: ['b_guest'] } });
  if (where === 'pickup') {
    j.rooms.b_office.objects.push({ type: 'notes', id: 'b_roll_item', name: 'Roll', takeable: true, readable: true, text: 'The roll.', observations: 'A roll.' });
    j.triggers.push({ id: 't_b_roll', on: 'item_picked_up:notes', where: { itemId: 'b_roll_item' }, once: true, actions: [{ type: 'grant_fact', fact: 'b_roll' }] });
  }
  j.social.templates = { b_pre: { part: 'pretext', text: 'About {stock}.', slots: [{ id: 'stock', type: 'project', label: 'which' }], urgency: 'low' } };
  j.social.phishTargets = [{
    id: 'b_lure', address: 'd@x.example', displayName: 'D', role: 'Dealer', serverJudge: true, requiresIntelToAttempt: ['b_roll'],
    subjects: [{ id: 's1', text: 'Hello', topic: 'general' }], interests: { topics: ['books'] },
    templateSets: { from: [], greeting: [], pretext: ['b_pre'], ask: [] },
    primedFor: { distinctiveValues: ['b_stock'], minDistinct: 1, trusts: ['*'] }, requiredFactors: ['pretextRelevant'], advisoryFactors: [],
    replies: { landed: 'ok', missed: 'no' },
    outcome: { setGlobal: { b_lure_landed: true }, serverGrant: [{ type: 'set_global', key: 'acct_b_okoro', value: true }] }
  }];
};

test('LJ-D DL8 opening-intel pass: a lure whose intel is reachable from the opening rooms opens its mailbox and DL8 flags it (the Oduya case)', { skip }, () => {
  const r = lintAll([{ json: mut(lureCase('guest_mail')) }, { json: mut(lureCase('pickup')) }, { json: mut(lureCase('locked_mail')) }, { json: mut(lureCase('none')) }]);
  for (const i of [0, 1]) {
    const hit = dl8Guilty(r[i]);
    assert.ok(hit.length >= 1 && hit.some((x) => x.includes('landable lure route: b_lure')), `case ${i}: ${r[i].filter((x) => rule(x) === 8).join('\n')}`);
  }
  // the roll only in a mailbox nothing opens, or nowhere: the lure is not landable, the walk adds nothing
  for (const i of [2, 3]) assert.deepEqual(dl8Guilty(r[i]), [], `case ${i}: ${dl8Guilty(r[i]).join('\n')}`);
});

test('LJ-D DL8 opening-intel pass: without serverJudge the lure is not a route', { skip }, () => {
  const [r] = lintAll([{ json: mut((j) => { lureCase('guest_mail')(j); delete j.social.phishTargets[0].serverJudge; }) }]);
  assert.deepEqual(dl8Guilty(r), []);
});

test('LJ-D DL8 opening-intel pass: a lure needs its pretext fact too (intel alone does not land it)', { skip }, () => {
  const [r] = lintAll([{ json: mut((j) => { lureCase('guest_mail')(j); j.social.phishTargets[0].primedFor.distinctiveValues = ['b_unreachable_value']; }) }]);
  assert.deepEqual(dl8Guilty(r), []);
});

// ---- LJ-D mail.rb: the serverJudge shape rule, server-verifiable intel and serverGrant rows --------------------------
const mailRule = (issues, text) => issues.filter((x) => x.includes(text));

test('LJ-D mail: a clean serverJudge target raises no serverJudge issue', { skip }, () => {
  const [r] = lintAll([{ json: mut(lureCase('guest_mail')) }]);
  assert.deepEqual(mailRule(r, 'serverJudge').concat(mailRule(r, 'serverGrant'), mailRule(r, 'server-verifiable')), []);
});

test('LJ-D mail: any other target shape on a serverJudge target is an error', { skip }, () => {
  const bad = (f) => ({ json: mut((j) => { lureCase('guest_mail')(j); f(j.social.phishTargets[0], j); }) });
  const r = lintAll([
    bad((t) => { t.primedFor.trusts = ['b_someone']; }),
    bad((t) => { t.requiredFactors = ['pretextRelevant', 'linkCredible']; }),
    bad((t) => { t.factors = [{ id: 'pretextRelevant', mode: 'required' }]; }),
    bad((t) => { t.outcome.byChoice = {}; }),
    bad((t) => { t.expectedLink = { realDomain: 'a.example' }; }),
    bad((t) => { t.runsExecutable = {}; }),
    bad((t) => { t.serverJudge = 'yes'; }),
  ]);
  const want = ['primedFor.trusts must be exactly', 'requiredFactors must be exactly', '`factors` array', 'outcome.byChoice', 'expectedLink', 'runsExecutable', 'serverJudge must be true'];
  want.forEach((w, i) => assert.ok(r[i].some((x) => x.includes(w) && x.includes('serverJudge')), `${w}: ${r[i].join('\n')}`));
});

test('L5 mail: a serverGrant key no deduction.onEarn cell sets is a warning (no member to guard); one an onEarn cell sets is quiet', { skip }, () => {
  const [quiet, noOnEarn, otherKey] = lintAll([
    { json: mut(lureCase('guest_mail')) },
    { json: mut((j) => { lureCase('guest_mail')(j); delete ded(j).onEarn; }) },
    { json: mut((j) => { lureCase('guest_mail')(j); ded(j).onEarn = { b_morgan_access: [{ type: 'set_global', key: 'b_other_global', value: true }] }; }) }
  ]);
  const warn = (r) => r.filter((x) => x.startsWith('⚠️') && x.includes('serverGrant[0].key') && x.includes('set by no deduction.onEarn cell'));
  assert.deepEqual(warn(quiet), []);
  assert.equal(warn(noOnEarn).length, 1, noOnEarn.join('\n'));
  assert.equal(warn(otherKey).length, 1, otherKey.join('\n'));
  assert.ok(warn(noOnEarn)[0].includes("'acct_b_okoro'"));
});

test('LJ-D mail: intel the server cannot verify, a landed global that is not one value, and bad serverGrant rows are errors', { skip }, () => {
  const bad = (f) => ({ json: mut((j) => { lureCase('guest_mail')(j); f(j.social.phishTargets[0], j); }) });
  const r = lintAll([
    bad((t, j) => { j.social.intelFacts.b_ink_only = { text: 'x', label: 'x', subject: 'ded_b_okoro', source: 'x' }; t.requiresIntelToAttempt = ['b_ink_only']; }),
    bad((t) => { t.primedFor.distinctiveValues = ['b_nowhere_value']; }),
    bad((t) => { t.outcome.setGlobal = { b_lure_landed: true, acct_b_okoro: true }; }),
    bad((t) => { t.outcome.serverGrant = [{ type: 'set_global', key: 'b_client_global', value: true }]; }),
    bad((t) => { t.outcome.serverGrant = [{ type: 'grant_fact', fact: 'b_roll' }]; }),
    bad((t) => { t.character = 'ded_b_okoro'; }),
  ]);
  assert.ok(r[0].some((x) => x.includes('not server-verifiable')), r[0].join('\n'));
  assert.ok(r[1].some((x) => x.includes("'b_nowhere_value'") && x.includes('server-judged')), r[1].join('\n'));
  assert.ok(r[2].some((x) => x.includes('exactly one landed global')), r[2].join('\n'));
  assert.ok(r[3].some((x) => x.includes('neither server-owned nor this target')), r[3].join('\n'));
  assert.ok(r[4].some((x) => x.includes('must be a set_global row')), r[4].join('\n'));
  assert.ok(r[5].some((x) => x.includes('has a character')), r[5].join('\n'));
});

// ---- DL46: a lockpick opens no more of the case than the pick-mode baseline ---------------------------------------

test('DL46: a pickable room holding the deciding facts fails; the same room behind a non-pickable lock passes', { skip }, () => {
  const pick = { type: 'lockpick', id: 'b_lockpick', name: 'Lock pick set', takeable: true };
  const withPick = (lock) => mut((j) => { lockServer(lock)(j); j.startItemsInInventory = [...(j.startItemsInInventory || []), pick]; });
  const r = lintAll([
    { json: withPick({ lockType: 'key', requires: 'b_server_key' }) },
    { json: withPick({ lockType: '', requires: 'b_server_key' }) },
    { json: withPick({ lockType: 'key', requires: 'b_server_key', pickable: false }) },
    { json: withPick({ lockType: 'pin', requires: '9182' }) },
    { json: withPick({ lockType: 'rfid', requires: ['b_server_card'] }) },
    { json: mut((j) => { lockServer({ lockType: 'key', requires: 'b_server_key' })(j); }) },
  ]);
  const DL46 = 'beyond the pick-mode baseline';
  expectOnly(r[0], 46, DL46);
  expectOnly(r[1], 46, DL46);
  for (const [i, why] of [[2, 'pickable: false'], [3, 'a pin lock'], [4, 'an rfid lock'], [5, 'no lockpick held']]) {
    assert.deepEqual(r[i].filter((s) => rule(s) === 46), [], `${why} is not opened by the pick`);
  }
});

test('DL46: a lockpick is a start item whose scenarioData.type is lockpick; a key lock on a container holding the server key counts too', { skip }, () => {
  const wrapped = { type: 'notes', id: 'b_kit', name: 'Kit', takeable: true, scenarioData: { type: 'lockpick' } };
  const key = { type: 'key', id: 'b_server_key', key_id: 'b_server_key', name: 'Server room key', takeable: true };
  const boxed = (extra) => mut((j) => {
    lockServer({ lockType: 'key', requires: 'b_server_key', pickable: false })(j); // only the key opens the server
    j.rooms.b_office.objects.push({ type: 'safe', id: 'b_box', name: 'Box', takeable: false, locked: true, lockType: 'key', requires: 'b_box_key', ...extra, contents: [key] });
    j.startItemsInInventory = [...(j.startItemsInInventory || []), wrapped];
  });
  const r = lintAll([{ json: boxed({}) }, { json: boxed({ pickable: false }) }, { json: boxed({ lockType: 'pin', requires: '1234' }) }]);
  expectOnly(r[0], 46, 'beyond the pick-mode baseline');
  assert.deepEqual(r[1].filter((s) => rule(s) === 46), [], 'a pickable: false container stays closed');
  assert.deepEqual(r[2].filter((s) => rule(s) === 46), [], 'a pin container stays closed');
});

// ---- DL46 review round 1 fixes: baseline table (H1/M3), pick-mode cloner (M2), allowEarly (L) ------------------

const pickCase = (extra) => mut((j) => {
  lockServer({ lockType: 'key', requires: 'b_server_key' })(j);
  j.startItemsInInventory = [...(j.startItemsInInventory || []), { type: 'lockpick', id: 'b_lockpick', name: 'Lock pick set', takeable: true }];
  if (extra) extra(j);
});

// Runs DL46 on a mutated good fixture with an injected baseline table built by `table`
// (a Ruby lambda body over `now`, the pick-mode verdicts, returning { suspect => verdict }; nil for no row)
function dl46Table(json, tableRuby) {
  const [tmp] = tempCopy('good');
  try {
    return rubyEval(`
      j = JSON.parse(${JSON.stringify(JSON.stringify(json))})
      ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(tmp)}, social: j['social'], imports: [], scenario_dir: nil)
      d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
      now = ValidateSocial::Deduction.pick_verdicts(d)
      row = (${tableRuby})
      table = row.nil? ? {} : { d.suspects.sort => row }
      puts JSON.generate(now: now, issues: ValidateSocial::Deduction.dl46(d, table))`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

test('DL46: an injected baseline row: matching row warns, anything beyond it errors', { skip }, () => {
  const j = pickCase();
  const exact = dl46Table(j, 'now');
  assert.ok(Object.keys(exact.now).length > 0, 'the pick decides something in the fixture');
  assert.equal(exact.issues.filter((s) => s.includes('DL46') && s.includes('beyond')).length, 0, exact.issues.join('\n'));
  assert.equal(exact.issues.filter((s) => s.startsWith('⚠️') && s.includes('DL46: known gap')).length, 1, exact.issues.join('\n'));
  const first = Object.keys(exact.now)[0];
  const err = (r) => r.issues.filter((s) => s.startsWith('❌') && s.includes('beyond the pick-mode baseline'));
  // a suspect missing from the row
  const missing = dl46Table(j, `now.reject { |k, _| k == ${JSON.stringify(first)} }`);
  assert.equal(err(missing).length, 1, missing.issues.join('\n'));
  assert.ok(err(missing)[0].includes(first));
  // a flipped verdict
  const flipped = dl46Table(j, `now.merge(${JSON.stringify(first)} => (now[${JSON.stringify(first)}] == 'guilty' ? 'clear' : 'guilty'))`);
  assert.equal(err(flipped).length, 1, flipped.issues.join('\n'));
  // no row: the plain opening walk is the baseline, and there is no known-gap warning
  const none = dl46Table(j, 'nil');
  assert.equal(none.issues.filter((s) => s.includes('known gap')).length, 0);
});

test('DL46 M2: a cloner inside a pick-opened container counts in the pick walk only', { skip }, () => {
  const [tmp, dir] = tempCopy('good');
  try {
    const j = pickCase((x) => {
      x.rooms[x.startRoom].objects.push({ type: 'safe', id: 'b_cloner_box', name: 'Box', takeable: false, locked: true, lockType: 'key', requires: 'b_nobody_has_this',
        contents: [{ type: 'rfid_cloner', id: 'b_cloner', name: 'Cloner', takeable: true }] });
    });
    const out = rubyEval(`
      j = JSON.parse(${JSON.stringify(JSON.stringify(j))})
      ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(tmp)}, social: j['social'], imports: [], scenario_dir: ${JSON.stringify(dir)})
      d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
      D = ValidateSocial::Deduction
      puts JSON.generate(plain: D.opening_cloner?(d), pick: D.opening_cloner?(d, pick: true))`);
    assert.deepEqual(out, { plain: false, pick: true });
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('DL46: allowEarly suspects are not counted; a cascade (picked box yields the server key) still fires', { skip }, () => {
  const boxed = (j) => {
    lockServer({ lockType: 'key', requires: 'b_server_key', pickable: false })(j);
    j.rooms.b_office.objects.push({ type: 'safe', id: 'b_box', name: 'Box', takeable: false, locked: true, lockType: 'key', requires: 'b_box_key',
      contents: [{ type: 'key', id: 'b_server_key', key_id: 'b_server_key', name: 'Server room key', takeable: true }] });
    j.startItemsInInventory = [...(j.startItemsInInventory || []), { type: 'lockpick', id: 'b_lockpick', name: 'Lock pick set', takeable: true }];
  };
  const r = lintAll([
    { json: mut(boxed) },
    { json: mut((j) => { boxed(j); ded(j).allowEarly = [...ded(j).suspects]; ded(j)._why = 'every suspect may be decided early in this test'; }) },
  ]);
  expectOnly(r[0], 46, 'beyond the pick-mode baseline');
  assert.deepEqual(r[1].filter((s) => rule(s) === 46), [], 'allowEarly suspects are not counted by DL46');
});

// M-2: the default PICK_BASELINE rows are found and read on the real scenarios (full checkout only)
test('DL46: the default PICK_BASELINE has a row for test_social_deduction_a and _c, each read as a known gap, and a dealt eh_lodge is skipped', { skip }, (t) => {
  const paths = ['test_social_deduction_a', 'test_social_deduction_c'].map((n) => join(root, 'scenarios', n, 'scenario.json.erb'));
  if (!paths.every((p) => existsSync(p))) return t.skip('sparse checkout: the lodge is not here');
  const out = rubyEval(`
    D = ValidateSocial::Deduction
    res = ${JSON.stringify(paths)}.map do |p|
      j = render_erb_to_json(p)
      ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(root)}, imports: j['importGlobals'], social: j['social'], scenario_dir: File.dirname(p))
      d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
      iss = D.dl46(d)
      { row: D::PICK_BASELINE.key?(d.suspects.sort), same: D::PICK_BASELINE[d.suspects.sort] == D.pick_verdicts(d),
        errors: iss.count { |i| i.start_with?('❌') }, gaps: iss.count { |i| i.include?('known gap') } }
    end
    puts JSON.generate(res)`);
  for (const r of out) assert.deepEqual(r, { row: true, same: true, errors: 0, gaps: 1 });
  const lodge = join(root, 'scenarios', 'eh_lodge', 'scenario.json.erb');
  if (!existsSync(lodge)) return;
  const dealt = rubyEval(`
    j = render_erb_to_json(${JSON.stringify(lodge)})
    ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(root)}, imports: j['importGlobals'], social: j['social'], scenario_dir: File.dirname(${JSON.stringify(lodge)}))
    puts JSON.generate(ValidateSocial::Deduction.dl46(ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])))`);
  assert.deepEqual(dealt, []);
});

// m-6: the walking_pick flag is restored by facts_at (and a pick walk leaves DL8's lures_landable alone)
test('DL46: facts_at restores d.memo[:walking_pick], nested or not', { skip }, () => {
  const [tmp] = tempCopy('good');
  try {
    const out = rubyEval(`
      j = JSON.parse(${JSON.stringify(JSON.stringify(pickCase()))})
      ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(tmp)}, social: j['social'], imports: [], scenario_dir: nil)
      d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
      D = ValidateSocial::Deduction
      D.opening_facts(d, pick: true)
      after_pick = d.memo[:walking_pick]
      d.memo[:walking_pick] = true
      D.facts_at(d, D.opening(d)[:rooms], [], pick: false)
      puts JSON.generate(after_pick: after_pick, nested: d.memo[:walking_pick])`);
    assert.deepEqual(out, { after_pick: null, nested: true });
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

// m-C: a pick walk leaves DL8's d.memo[:lures_landable] alone
test('DL46: the pick walk does not write d.memo[:lures_landable]', { skip }, () => {
  const [tmp] = tempCopy('good');
  try {
    const j = pickCase(lureCase('guest_mail'));
    const out = rubyEval(`
      j = JSON.parse(${JSON.stringify(JSON.stringify(j))})
      ctx = ValidateSocial::Context.new(json: j, repo_root: ${JSON.stringify(tmp)}, social: j['social'], imports: [], scenario_dir: nil)
      d = ValidateSocial::Deduction::Data.new(ctx, j['social']['deduction'])
      D = ValidateSocial::Deduction
      D.opening_facts(d)
      plain = Marshal.load(Marshal.dump(d.memo[:lures_landable] || {})).transform_values(&:to_a)
      D.opening_facts(d, pick: true)
      after = (d.memo[:lures_landable] || {}).transform_values(&:to_a)
      puts JSON.generate(plain: plain, after: after, landed: plain.values.flatten.size)`);
    assert.deepEqual(out.after, out.plain);
    assert.ok(out.landed > 0, 'the plain walk lands a lure, so the check is not vacuous');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('DL51: a quests case member whose NPC block reads a role global or word is an error; the ink path is not read', { skip }, () => {
  const clean = mut((j) => { ded(j).quests = {}; });
  assert.equal(lintAll([{ json: clean }])[0].some((s) => rule(s) === 51), false);
  const j = mut((x) => {
    ded(x).quests = {};
    const holder = [];
    const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { if (n.id === 'ded_b_okoro' && n.storyPath) holder.push(n); Object.values(n).forEach(walk); } };
    walk(x.rooms);
    assert.ok(holder.length, 'the fixture has the NPC in a room');
    holder[0].fightBark = 'He is a cultist, then pq_ded_b_okoro_revealed.';
  });
  const [issues] = lintAll([{ json: j }]);
  assert.ok(issues.some((s) => rule(s) === 51 && s.includes('ded_b_okoro')), issues.join('\n'));
});

// ---- verdicts.knockouts and verdicts.closeBeat (m08 case-board slice 1) --------------------------------------

test('DL11: verdicts.knockouts "fight" skips the attacks-on error, errors with ko in allowed, rejects an unknown value; unchanged without the key', { skip }, () => {
  const attacksOn = (j) => { delete j.disableAttacks; };
  const r = lintAll([
    { json: mut((j) => { attacksOn(j); }) },
    { json: mut((j) => { attacksOn(j); ded(j).verdicts.knockouts = 'fight'; }) },
    { json: mut((j) => { attacksOn(j); ded(j).verdicts.knockouts = 'verdict'; }) },
    { json: mut((j) => { attacksOn(j); ded(j).verdicts.knockouts = 'fight'; ded(j).verdicts.allowed.push('ko'); }) },
    { json: mut((j) => { attacksOn(j); ded(j).verdicts.knockouts = 'sideways'; }) },
    { json: mut((j) => { ded(j).verdicts.knockouts = 'fight'; ded(j).quests = { x: {} }; }) },
    { json: mut((j) => { ded(j).verdicts.knockouts = 'fight'; ded(j).verdicts.allowed.push('ko'); }) },
  ]);
  const dl11 = (iss) => iss.filter((s) => rule(s) === 11);
  assert.ok(dl11(r[0]).some((s) => s.includes('attacks are on, so a knockout counts as a verdict')), 'absent key: unchanged');
  assert.deepEqual(dl11(r[1]), [], 'fight: DL11 skipped');
  assert.ok(dl11(r[2]).some((s) => s.includes('attacks are on, so a knockout counts as a verdict')), '"verdict" is the same as absent');
  assert.ok(dl11(r[3]).some((s) => s.includes('verdicts.knockouts is "fight", so a knockout is never a verdict')), 'fight with ko in allowed');
  assert.ok(!dl11(r[3]).some((s) => s.includes('attacks are on')));
  assert.ok(dl11(r[4]).some((s) => s.includes('verdicts.knockouts is "sideways"')), 'unknown value');
  assert.ok(dl11(r[5]).some((s) => s.includes('no effect on a quests case')), 'the quests note');
  assert.ok(dl11(r[6]).some((s) => s.includes("allowed but disableAttacks is true")), 'attacks off keeps its own error');
});

test('DL11: accusation.searchBody needs a quests case and attacks on; no message when it is off or valid', { skip }, () => {
  const attacksOn = (j) => { delete j.disableAttacks; };
  const r = lintAll([
    { json: mut((j) => { attacksOn(j); ded(j).accusation = { searchBody: true }; }) },
    { json: mut((j) => { ded(j).quests = { x: {} }; ded(j).accusation = { searchBody: true }; }) },
    { json: mut((j) => { attacksOn(j); ded(j).quests = { x: {} }; ded(j).accusation = { searchBody: true }; }) },
    { json: mut((j) => { attacksOn(j); ded(j).accusation = { searchBody: false }; }) },
  ]);
  const search = (iss) => iss.filter((s) => rule(s) === 11 && s.includes('searchBody'));
  assert.ok(search(r[0]).some((s) => s.includes('needs a quests case')), 'no quests');
  assert.ok(search(r[1]).some((s) => s.includes('disableAttacks is true')), 'attacks off');
  assert.deepEqual(search(r[2]), [], 'valid');
  assert.deepEqual(search(r[3]), [], 'off');
});

test('DL12: verdicts.closeBeat "story" exempts a global_variable_changed trigger close and a guarded #verdict_close line, and nothing else', { skip }, () => {
  const nair = (from, to) => (dir) => {
    const f = join(dir, 'ded_b_security_manager.ink');
    writeFileSync(f, readFileSync(f, 'utf8').replace(from, to));
  };
  const noNotYet = (dir) => nair('+ [Not yet] -> END\n', '')(dir);
  const guarded = (cond) => (dir) => { noNotYet(dir); nair('Priya Nair: Sent. #verdict_close', `{ ${cond}: Priya Nair: Sent. #verdict_close }`)(dir); };
  const trig = (on) => (j) => { j.triggers.push({ id: 't_story_close', on, actions: [{ type: 'verdict_close' }] }); };
  const story = (j) => { ded(j).verdicts.closeBeat = 'story'; };
  const closeErr = (iss) => iss.filter((s) => rule(s) === 12 && s.includes("a verdict_close action must sit in a confirm_action's onConfirm"));
  const notYetErr = (iss) => iss.filter((s) => rule(s) === 12 && s.includes("has no 'Not yet' choice beside it"));
  const r = lintAll([
    { json: mut(trig('global_variable_changed:b_x')) },                                     // 0 absent: trigger close errors
    { json: mut((j) => { story(j); trig('global_variable_changed:b_x')(j); }) },             // 1 story: exempt
    { json: mut((j) => { story(j); trig('item_picked_up:notes')(j); }) },                    // 2 story, other event: errors
    { json: mut((j) => { ded(j).verdicts.closeBeat = 'player'; trig('global_variable_changed:b_x')(j); }) }, // 3 "player" = absent
    { json: B(), inkEdit: guarded('not deduction_closed') },                                 // 4 absent: guarded line errors
    { json: mut(story), inkEdit: guarded('not deduction_closed') },                          // 5 story: guarded passes
    { json: mut(story), inkEdit: noNotYet },                                                 // 6 story: unguarded still errors
    { json: mut(story), inkEdit: guarded('deduction_closed') },                              // 7 story: wrong guard errors
    { json: mut((j) => { ded(j).verdicts.closeBeat = 'sometimes'; }) },                      // 8 unknown value
    { json: mut(story) },                                                                    // 9 story with no story close: warning
    { json: mut((j) => { story(j); trig('global_variable_changed:b_x')(j); }), inkEdit: guarded('deduction_closed == false') }, // 10
    { json: mut((j) => { story(j); j.rooms.b_office.objects = [...(j.rooms.b_office.objects || []), { id: 'b_auto', type: 'notes', name: 'Auto', triggerOnInteract: [{ type: 'verdict_close' }] }]; }) }, // 11 ordinary auto-close
    { json: mut(story), inkEdit: (dir) => { noNotYet(dir); nair('Priya Nair: Sent. #verdict_close', '{ not deduction_closed: Priya Nair: Sent. | #verdict_close }')(dir); } }, // 12 tag in the else branch
    { json: mut(story), inkEdit: (dir) => { noNotYet(dir); nair('Priya Nair: Sent. #verdict_close', 'Priya Nair: Sent.')(dir); nair('+ [Yes, send it] -> send', '+ [Yes, send it]\n    { not deduction_closed: Priya Nair: Sent. #verdict_close }\n    -> END')(dir); } }, // 13 inside a choice
    { json: mut(story), inkEdit: (dir) => { noNotYet(dir); nair('Priya Nair: Sent. #verdict_close', '{ not deduction_closed: Priya Nair: Sent. #verdict:report:ded_b_morgan #verdict_close }')(dir); } }, // 14 carries a player verdict tag
    { json: mut(story), inkEdit: (dir) => { noNotYet(dir); nair('Priya Nair: Sent. #verdict_close', 'Priya Nair: Sent.\n{ not deduction_closed: #verdict_close }')(dir); } }, // 15 own-line guard after the spoken line (the m08 shape)
  ]);
  assert.equal(closeErr(r[0]).length, 1, r[0].join('\n'));
  assert.equal(closeErr(r[1]).length, 0, r[1].join('\n'));
  assert.equal(closeErr(r[2]).length, 1, 'a trigger on any other event still errors');
  assert.equal(closeErr(r[3]).length, 1, '"player" is the same as absent');
  assert.equal(notYetErr(r[4]).length, 1, 'absent: a guarded line is still an error');
  assert.equal(notYetErr(r[5]).length, 0, r[5].join('\n'));
  assert.equal(notYetErr(r[6]).length, 1);
  assert.equal(notYetErr(r[7]).length, 1, 'a guard on deduction_closed being true is no exemption');
  assert.ok(r[8].some((s) => rule(s) === 12 && s.includes('verdicts.closeBeat is "sometimes"')));
  assert.ok(r[9].some((s) => rule(s) === 12 && s.includes('verdicts.closeBeat is "story" but no close is a story close')));
  assert.ok(!r[1].some((s) => s.includes('no close is a story close')));
  assert.ok(!r[5].some((s) => s.includes('no close is a story close')));
  assert.equal(notYetErr(r[10]).length, 0);
  assert.equal(notYetErr(r[12]).length, 1, 'a tag in the else branch is no story close: ' + r[12].join('\n'));
  assert.equal(notYetErr(r[13]).length, 1, 'a guarded line inside a choice is no story close: ' + r[13].join('\n'));
  assert.equal(notYetErr(r[14]).length, 1, 'a line with a #verdict: tag is no story close: ' + r[14].join('\n'));
  assert.equal(notYetErr(r[15]).length, 0, 'the guard on its own line after the spoken line is a story close: ' + r[15].join('\n'));
  assert.ok(!r[15].some((s) => s.includes('no close is a story close')), r[15].join('\n'));
  // known limit: the check reads the shape, not who reaches it. A confirm choice that diverts to a knot whose first line
  // is the guarded close passes as a story close (authors must not do that); the fixture's own `send` knot is that shape.
  assert.equal(closeErr(r[11]).length, 1, 'an ordinary auto-close still fails DL12 under "story"');
  // every other DL12 check is unchanged by the key: the clean fixture with "story" differs only by the warning
  assert.deepEqual(r[9].filter((s) => !s.includes('no close is a story close')), lintAll([{ json: B() }])[0]);
});

test('DL54: holdDebriefUntil names must be declared globals (or global_*); a name nothing sets warns; the shape is checked', { skip }, () => {
  const hold = (v) => mut((j) => { ded(j).holdDebriefUntil = v; });
  const r = lintAll([
    { json: hold(['b_fate_undeclared']) },                                                    // 0 undeclared: error
    { json: hold('deduction_closed') },                                                       // 1 declared and set: quiet
    { json: mut((j) => { j.globalVariables.b_hold_unused = false; ded(j).holdDebriefUntil = ['b_hold_unused']; }) }, // 2 never set: warning
    { json: hold(['global_b_fate']) },                                                        // 3 global_*: no error
    { json: hold([]) },                                                                       // 4 empty list
    { json: hold(5) },                                                                        // 5 not a name
    { json: B() },                                                                            // 6 absent
  ]);
  const dl54 = (iss) => iss.filter((s) => rule(s) === 54);
  assert.ok(dl54(r[0]).some((s) => s.includes("'b_fate_undeclared' is not declared") && s.includes('ERROR')), r[0].join('\n'));
  assert.deepEqual(dl54(r[1]), [], 'a declared global the case sets');
  assert.ok(dl54(r[2]).some((s) => s.includes("'b_hold_unused' is never set") && !s.includes('ERROR')), r[2].join('\n'));
  assert.ok(!dl54(r[3]).some((s) => s.includes('not declared')), 'global_* names sync without a declaration');
  assert.ok(dl54(r[4]).some((s) => s.includes('non-empty list')));
  assert.ok(dl54(r[5]).some((s) => s.includes('non-empty list')));
  assert.deepEqual(dl54(r[6]), []);
  // the key changes nothing else
  assert.deepEqual(r[1], lintAll([{ json: B() }])[0]);
});

test('DL55: a quest closedBy needs closedText and a declared boolean global (initial false); closedText is plain panel text', { skip }, () => {
  const q = (quest, globals = { b_pq_closed: false }) => mut((j) => {
    Object.assign(j.globalVariables, globals);
    ded(j).quests = { b_quest: { title: 'A favour', want: 'Bring the ledger', ...quest } };
  });
  const r = lintAll([
    { json: q({ closedBy: 'b_pq_closed', closedText: 'She left with the ledger. That chance is gone.' }) }, // 0 good
    { json: q({ closedBy: 'b_pq_closed' }) },                                                   // 1 no closedText
    { json: q({ closedText: 'Gone.' }) },                                                       // 2 closedText alone
    { json: q({ closedBy: 'b_pq_missing', closedText: 'Gone.' }) },                             // 3 undeclared
    { json: q({ closedBy: 'b_pq_closed', closedText: 'Gone.' }, { b_pq_closed: true }) },        // 4 initial true
    { json: q({ closedBy: 'b_pq_closed', closedText: 'Gone <b>now</b>.' }) },                   // 5 markup
    { json: q({ closedBy: 'b_pq_closed', closedText: 'Gone {name}.' }) },                       // 6 braces
    { json: q({ closedBy: 'b_pq_closed', closedText: 'x'.repeat(201) }) },                      // 7 too long
    { json: q({ closedBy: 7, closedText: 'Gone.' }) },                                          // 8 not a name
    { json: q({}) },                                                                            // 9 neither key: quiet
  ]);
  const dl55 = (iss) => iss.filter((s) => rule(s) === 55);
  const hasErr = (i, frag) => assert.ok(dl55(r[i]).some((s) => s.includes(frag) && s.includes('ERROR')), `${i}: ${frag}\n${dl55(r[i]).join('\n')}`);
  assert.deepEqual(dl55(r[0]), [], r[0].filter((s) => rule(s) === 55).join('\n'));
  hasErr(1, 'closedBy needs a closedText');
  hasErr(2, 'closedText needs a closedBy global');
  hasErr(3, "closedBy 'b_pq_missing' is not declared");
  hasErr(4, 'must be a boolean global with initial value false');
  hasErr(5, 'closedText must be plain text');
  hasErr(6, 'closedText must be plain text');
  hasErr(7, 'closedText is 201 characters; keep it to 200');
  hasErr(8, 'closedBy must be the name of a declared global');
  assert.deepEqual(dl55(r[9]), []);
});

test('DL55: closedBy on countsToGate quests warns when fewer than gate countsToGate quests cannot close', { skip }, () => {
  const g = { b_a_gone: false, b_b_gone: false };
  const q = (gate, quests) => mut((j) => {
    Object.assign(j.globalVariables, g);
    ded(j).gate = gate;
    ded(j).quests = {};
    for (const [id, extra] of Object.entries(quests)) ded(j).quests[id] = { title: 'A favour', want: 'Bring the ledger', ...extra };
  });
  const shut = (name) => ({ countsToGate: true, closedBy: name, closedText: 'Gone.' });
  const plain = { countsToGate: true };
  const r = lintAll([
    { json: q(2, { qa: shut('b_a_gone'), qb: plain }) },                     // 0 one sure quest, gate 2: warn
    { json: q(2, { qa: shut('b_a_gone'), qb: plain, qc: plain }) },          // 1 two sure quests: quiet
    { json: q(1, { qa: shut('b_a_gone'), qb: shut('b_b_gone') }) },          // 2 every counting quest can close: warn
    { json: q(2, { qa: { closedBy: 'b_a_gone', closedText: 'Gone.' }, qb: plain }) }, // 3 closedBy quest does not count: quiet
    { json: q(2, { qa: plain, qb: plain }) },                                // 4 no closedBy: quiet
  ]);
  const dl55 = (iss) => iss.filter((s) => rule(s) === 55);
  const warned = (i) => dl55(r[i]).filter((s) => s.includes('count to the gate'));
  assert.equal(warned(0).length, 1, dl55(r[0]).join('\n'));
  assert.ok(!warned(0)[0].includes('ERROR'), 'a warning, not an error');
  assert.ok(warned(0)[0].includes("'qa'") && warned(0)[0].includes('leaving 1') && warned(0)[0].includes('gate 2'), warned(0)[0]);
  assert.deepEqual(warned(1), []);
  assert.equal(warned(2).length, 1);
  assert.ok(warned(2)[0].includes('leaving 0'), warned(2)[0]);
  assert.deepEqual(warned(3), []);
  assert.deepEqual(warned(4), []);
  for (const i of [0, 1, 2, 3, 4]) assert.ok(!dl55(r[i]).some((s) => s.includes('ERROR')), `${i}\n${dl55(r[i]).join('\n')}`);
});

test('DL55: the TTS extractor does not read quest closedText (panel text, never spoken)', { skip }, () => {
  const src = readFileSync(join(root, 'app/services/break_escape/tts_line_extractor.rb'), 'utf8');
  assert.ok(!/closedText|\['quests'\]/.test(src), 'tts_line_extractor reads quests');
  const barks = readFileSync(join(root, 'app/services/break_escape/scenario_bark_validator.rb'), 'utf8');
  assert.ok(!/closedText|\['quests'\]/.test(barks), 'scenario_bark_validator reads quests');
});

test('DL56: a quest key that is not in social.people, or has no name there, is an error', { skip }, () => {
  const q = (id) => mut((j) => {
    ded(j).quests = { [id]: { title: 'A favour', want: 'Bring the ledger' } };
  });
  const r = lintAll([
    { json: q('ded_b_okoro') },                                          // 0 named person: quiet
    { json: q('b_quest') },                                              // 1 key not in people
    { json: mut((j) => {                                                 // 2 in people, blank name
      j.social.people.push({ id: 'b_clerk', name: '  ', role: 'staff' });
      ded(j).quests = { b_clerk: { title: 'A favour', want: 'Bring the ledger' } };
    }) },
    { json: mut((j) => {                                                 // 3 in people, no name key
      j.social.people.push({ id: 'b_clerk', role: 'staff' });
      ded(j).quests = { b_clerk: { title: 'A favour', want: 'Bring the ledger' } };
    }) },
    { json: B() },                                                       // 4 no quests: quiet
  ]);
  const dl56 = (iss) => iss.filter((s) => rule(s) === 56);
  assert.deepEqual(dl56(r[0]), [], r[0].join('\n'));
  assert.ok(dl56(r[1]).some((s) => s.includes("quest 'b_quest' is not in social.people") && s.includes('ERROR')), dl56(r[1]).join('\n'));
  assert.ok(dl56(r[2]).some((s) => s.includes("quest 'b_clerk' has no social.people name") && s.includes('ERROR')), dl56(r[2]).join('\n'));
  assert.ok(dl56(r[3]).some((s) => s.includes("quest 'b_clerk' has no social.people name") && s.includes('ERROR')), dl56(r[3]).join('\n'));
  assert.deepEqual(dl56(r[4]), []);
});
