// scripts/validate_social/deduction.rb: the deduction board lints (deduction plan §8, §11.5). The clean fixture is
// test/js/fixtures/social_deduction/good/ (fixture B's data, §4.9 and §9.1, with stub ink); final_call/ and layout/
// are DL17's and DL21's small fixtures. Each bad case is a one-change mutation of B (or of its small fixture). A case
// passes when the output holds the expected message and no message from any other DL rule but the listed co-fires.
// Staged co-fires (§8): a co-fire from a P10-C2b rule (DL5 to DL9, DL12, DL18) is written as `afterC2b` and not
// asserted yet, and those rules are ignored by the "no other DL rule" check until C2b turns them on.
// The fixture is copied into a temp repo_root at the same relative path (as validator-social-pretext.test.mjs does)
// and ValidateSocial.check runs in-process with valid_item_types: nil and scenario_dir: the temp copy.
// Run with: bin/test-js test/js/validator-social-deduction.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = 'test/js/fixtures/social_deduction';
const load = (name) => JSON.parse(readFileSync(join(root, FIX, name, 'scenario.json'), 'utf8'));
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
  test('ruby is available (required under CI)', () => {
    assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
  });
}

// The rules P10-C2b builds: their co-fires are not asserted yet, and they are ignored by the "no other rule" check.
const AFTER_C2B = new Set([5, 6, 7, 8, 9, 12, 18]);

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
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env, input: JSON.stringify(input), maxBuffer: 64 << 20 });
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

// ---- DL1 to DL4 ---------------------------------------------------------------------------------------------

test('DL1: shape, suspects and names', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { ded(j).suspects[3] = 'ded_b_morgen'; }) },
    { json: mut((j) => { delete ded(j).nudge; }) },
    { json: mut((j) => { ded(j).guiltyCount = 5; }) },
    { json: mut((j) => { ded(j).verdictNoun.clear = ''; }) },
  ]);
  expectOnly(r[0], 1, "suspect 'ded_b_morgen' is not an NPC in any room", [
    [1, "suspect 'ded_b_morgen' has no social.people name"],
    [3, "fact 'b_morgan_access' names suspect 'ded_b_morgan', which is not a suspect"],
    [13, "global 'deduction_outcome_ded_b_morgen' is not declared"],
    [13, "global 'deduction_verdict_ded_b_morgen' is not declared"],
  ]); // afterC2b: DL12 for Nair's #verdict:report: tag naming ded_b_morgan
  expectOnly(r[1], 1, "deduction has no 'nudge': each case says true or false");
  expectOnly(r[2], 1, 'guiltyCount must be a whole number from 0 to 4');
  expectOnly(r[3], 1, 'verdictNoun.clear must be a non-empty string');
});

test('DL2: a clue names an undeclared slot', { skip }, () => {
  const [issues] = lintAll([{ json: mut((j) => { ded(j).clues.no_grievance.slot = 'carry'; }) }]);
  expectOnly(issues, 2, "clue 'no_grievance' names slot 'carry', which is not declared", [
    [3, "suspect 'ded_b_haddad' has 0 cells in slot 'grievance'"],
  ]);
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
  expectOnly(r[1], 4, "⚠️ SOCIAL: deduction: DL4: profile 'insider' can be true for nobody");
});

// ---- DL11, DL13, DL17, DL21, DL23 -----------------------------------------------------------------------------

test('DL11: ko against disableAttacks, and a koImmune suspect', { skip }, () => {
  const r = lintAll([
    { json: mut((j) => { ded(j).verdicts.allowed.push('ko'); }) },
    { json: mut((j) => { delete j.disableAttacks; }) },
    { json: mut((j) => { j.rooms.b_office.npcs[0].koImmune = true; }) },
  ]);
  expectOnly(r[0], 11, "verdict kind 'ko' is allowed but disableAttacks is true: nobody can be knocked out"); // afterC2b: DL12, no delivery route for ko
  expectOnly(r[1], 11, "attacks are on, so a knockout counts as a verdict: add 'ko' to verdicts.allowed");
  expectOnly(r[2], 11, "suspect 'ded_b_okoro' is koImmune");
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
  expectOnly(r[0], 25, "triggerOnInteract on locked 'hr_cabinet' grants 'b_okoro_grievance' before the lock");
  expectOnly(r[1], 26, "triggerOnInteract on 'b_device_list' grants 'b_okoro_device' and returns before its contents"); // (may) DL18, after C2b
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
  expectOnly(r[0], 27, "command board 'b_shift_log' reads 'deduction_outcome_ded_b_okoro': a case display must not show the grade");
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
    const r = spawnSync('ruby', ['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env });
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
      const r = spawnSync('ruby', [join(root, 'scripts/generate_dungeon_graph.rb'), join(dir, 'scenario.json.erb')], { encoding: 'utf8', env });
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
