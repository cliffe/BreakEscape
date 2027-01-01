// scripts/validate_social/doom.rb: the doom bar lints DB1 to DB23 (DOOM_BAR_DESIGN.md section 6). Each rule has a
// good scenario (the clean fixture below raises nothing) and one change that trips it. ValidateSocial.check runs
// in-process in one Ruby process per call.
// Run with: bin/test-js test/js/validator-doom.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function lintAll(list, scenarioDir = null) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    out = JSON.parse($stdin.read).map { |j| ValidateSocial.check(j, repo_root: ${JSON.stringify(root)}, valid_item_types: nil, scenario_dir: ${scenarioDir ? JSON.stringify(scenarioDir) : "nil"}) }
    puts JSON.generate(out)`;
  const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env, input: JSON.stringify(list), maxBuffer: 64 << 20 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const lint = (j, dir = null) => lintAll([j], dir)[0];
const rule = (s) => Number((s.match(/: DB(\d+): /) || [])[1]);
const only = (issues, n) => issues.filter((s) => rule(s) === n);
const errs = (issues, n) => only(issues, n).filter((s) => s.startsWith('❌'));
const warns = (issues, n) => only(issues, n).filter((s) => s.startsWith('⚠️'));

const good = {
  scenario_brief: 'Doom fixture',
  startRoom: 'hall',
  globalVariables: { doom_level: 10, doom_threshold_steps: false, doom_threshold_flood: false, briefed: true, vault_open: false },
  doom: {
    label: 'Tide', max: 100, start: 10, style: 'tide', showWhen: 'briefed', hideLabelsUntilNear: false,
    display: { format: 'percent' },
    drift: { perMinute: 0.5, from: 'briefed', until: 15, pauseIn: ['vm'] },
    sources: {
      wrong_call: { amount: 10, reason: 'Wrong call', repeat: 1 },
      surge: { amount: 50, reason: 'The surge', repeat: 1 },
      right_call: { amount: 5, reason: 'Right call', repeat: 1 },
      bell_rung: { amount: 8, reason: 'You rang the bell' },
    },
    thresholds: [
      { id: 'steps', at: 40, label: 'The steps flood', actions: [{ type: 'unlock_door', room_id: 'culvert' }] },
      { id: 'flood', at: 80, label: 'The undercroft floods', actions: [{ type: 'set_global', key: 'vault_open', value: true }] },
    ],
  },
  social: { deduction: { suspects: ['a'], stakes: { onWrongGuilty: [{ type: 'doom_add', source: 'surge', at: 'verdict' }] } } },
  rooms: {
    hall: {
      type: 'room_office', connections: { north: 'culvert' },
      objects: [{ type: 'bell', name: 'Bell', takeable: false, observations: 'a bell',
        triggerOnInteract: [{ type: 'doom_add', source: 'bell_rung' }, { type: 'doom_add', source: 'wrong_call' }, { type: 'doom_add', source: 'right_call' }] }],
    },
    culvert: { type: 'room_office', locked: true, lockType: 'pin', connections: { south: 'hall' }, objects: [] },
  },
};
const clone = () => structuredClone(good);

test('the clean fixture raises no doom issue', { skip }, () => {
  assert.deepEqual(lint(good).filter((s) => /DOOM:/.test(s)), []);
});

test('a scenario with no doom block, doom_add or statsWhen gives no doom issue', { skip }, () => {
  const j = clone();
  delete j.doom;
  delete j.social;
  delete j.globalVariables.doom_level;
  delete j.globalVariables.doom_threshold_steps;
  delete j.globalVariables.doom_threshold_flood;
  j.rooms.hall.objects = [];
  j.rooms.culvert.locked = false;
  assert.deepEqual(lint(j).filter((s) => /DOOM:/.test(s)), []);
});

test('a top-level trigger on doom_threshold:<id> raises no doom issue and no trigger error', { skip }, () => {
  const j = clone();
  j.triggers = [{ id: 'on_steps', on: 'doom_threshold:steps', once: true, actions: [{ type: 'hint', message: 'The steps flood.' }] }];
  const issues = lint(j);
  assert.deepEqual(issues.filter((s) => /DOOM:/.test(s)), []);
  assert.deepEqual(issues.filter((s) => s.startsWith('❌') && /doom_threshold:steps|on_steps/.test(s)), []);
});

test('a declared hideWhen raises no doom issue', { skip }, () => {
  const j = clone();
  j.doom.hideWhen = 'vault_open';
  assert.deepEqual(lint(j).filter((s) => /DOOM:/.test(s)), []);
});

// Lint every case of a list in one Ruby process, once. Returns a getter so a Ruby crash (or a mutate that throws)
// fails each case with the reason, instead of failing the whole file at load.
function batchCases(cases) {
  if (skip) return () => [];
  let out;
  try {
    out = lintAll(cases.map(([, , mutate]) => { const j = clone(); mutate(j); return j; }));
  } catch (e) {
    out = { error: e.message };
  }
  return () => out;
}

// [rule, name, mutate, expected message fragment]
const errCases = [
  [1, 'doom not an object', (j) => { j.doom = 5; }, 'must be an object'],
  [1, 'max zero', (j) => { j.doom.max = 0; }, 'max must be a positive integer'],
  [1, 'max over 1000', (j) => { j.doom.max = 1001; }, 'max must be a positive integer'],
  [1, 'start not below max', (j) => { j.doom.start = 100; j.globalVariables.doom_level = 100; }, 'start must be an integer'],
  [1, 'label too long', (j) => { j.doom.label = 'x'.repeat(25); }, 'label must be 1 to 24'],
  [1, 'hideWhen undeclared', (j) => { j.doom.hideWhen = 'nope'; }, "hideWhen 'nope' is not a declared global"],
  [1, 'hideWhen not a string', (j) => { j.doom.hideWhen = { global: 'vault_open' }; }, 'doom.hideWhen'],
  [1, 'hideWhen empty', (j) => { j.doom.hideWhen = ''; }, 'doom.hideWhen'],
  [1, 'hideWhen is the showWhen global', (j) => { j.doom.hideWhen = 'briefed'; }, 'could never show'],
  [1, 'bad style', (j) => { j.doom.style = 'fire'; }, "style 'fire'"],
  [1, 'bad display format', (j) => { j.doom.display.format = 'bar'; }, "display.format 'bar'"],
  [1, 'showWhen undeclared', (j) => { j.doom.showWhen = 'nope'; }, 'showWhen'],
  [1, 'hideLabelsUntilNear not boolean', (j) => { j.doom.hideLabelsUntilNear = 'yes'; }, 'hideLabelsUntilNear'],
  [1, 'atMaxEnds key', (j) => { j.doom.atMaxEnds = true; }, "unknown key 'atMaxEnds'"],
  [2, 'at not above start', (j) => { j.doom.thresholds[0].at = 10; }, 'is outside'],
  [2, 'at above max', (j) => { j.doom.thresholds[1].at = 101; }, 'is outside'],
  [2, 'duplicate id', (j) => { j.doom.thresholds[1].id = 'steps'; }, 'used twice'],
  [2, 'bad id pattern', (j) => { j.doom.thresholds[0].id = 'Steps'; }, 'must match'],
  [2, 'descending', (j) => { j.doom.thresholds[0].at = 90; }, 'ascending'],
  [2, 'equal levels', (j) => { j.doom.thresholds[1].at = 40; }, 'shares level'],
  [3, 'unknown source', (j) => { j.rooms.hall.objects[0].triggerOnInteract[0].source = 'ghost'; }, "'ghost'"],
  [3, 'doom_add with no doom block', (j) => { delete j.doom; }, 'no `doom` block'],
  [4, 'zero amount', (j) => { j.doom.sources.bell_rung.amount = 0; }, 'non-zero integer'],
  [4, 'amount over max', (j) => { j.doom.sources.bell_rung.amount = 101; }, 'non-zero integer'],
  [4, 'repeat 21', (j) => { j.doom.sources.wrong_call.repeat = 21; }, 'repeat must be'],
  [4, 'toast not boolean', (j) => { j.doom.sources.bell_rung.toast = 'no'; }, 'toast must be a boolean'],
  [7, 'doom_level undeclared', (j) => { delete j.globalVariables.doom_level; }, 'doom_level'],
  [7, 'doom_level not at start', (j) => { j.globalVariables.doom_level = 0; }, 'not doom.start'],
  [7, 'threshold global not false', (j) => { j.globalVariables.doom_threshold_steps = true; }, 'declared false'],
  [7, 'read of a global naming no threshold', (j) => { j.rooms.hall.objects[0].observations = 'globalVars.doom_threshold_ghost'; }, 'names no threshold'],
  [8, 'set_global of doom_level', (j) => { j.rooms.hall.objects[0].triggerOnInteract.push({ type: 'set_global', key: 'doom_level', value: 99 }); }, 'only the server writes'],
  [8, "set_global of a threshold's own key elsewhere", (j) => { j.rooms.hall.objects[0].triggerOnInteract.push({ type: 'set_global', key: 'vault_open', value: true }); }, 'only the server writes'],
  [8, 'authored doom_ran', (j) => { j.rooms.hall.objects[0].observations = 'doom_ran:doom:steps'; }, 'bookkeeping'],
  [9, 'give_item in a threshold', (j) => { j.doom.thresholds[1].actions.push({ type: 'give_item', item: { type: 'key' } }); }, "'give_item'"],
  [9, 'doom_add in a threshold', (j) => { j.doom.thresholds[1].actions.push({ type: 'doom_add', source: 'bell_rung' }); }, "'doom_add'"],
  [9, 'unknown key on an action', (j) => { j.doom.thresholds[1].actions[0].bogus = 1; }, "unknown key 'bogus'"],
  [11, 'threshold with no label', (j) => { delete j.doom.thresholds[0].label; }, 'has no label'],
  [11, 'band display with no bands', (j) => { j.doom.display = { format: 'band' }; }, 'needs display.bands'],
  [11, 'first band not at 0', (j) => { j.doom.display = { format: 'band', bands: [{ from: 5, label: 'Low' }] }; }, 'first band'],
  [14, 'perMinute zero', (j) => { j.doom.drift.perMinute = 0; }, 'perMinute must be a positive'],
  [14, 'until above max', (j) => { j.doom.drift.until = 200; }, 'drift.until'],
  [14, 'from undeclared', (j) => { j.doom.drift.from = 'nope'; }, 'drift.from'],
  [14, 'bad pauseIn', (j) => { j.doom.drift.pauseIn = ['sleep']; }, 'pauseIn'],
  [16, 'bare show_end_screen', (j) => { j.doom.thresholds[1].actions.push({ type: 'show_end_screen' }); }, 'without a confirm_action'],
  [16, 'bare fail_mission', (j) => { j.doom.thresholds[1].actions.push({ type: 'fail_mission', reason: 'x' }); }, 'without a confirm_action'],
  [16, 'confirm with no cancel label', (j) => { j.doom.thresholds[1].actions.push({ type: 'confirm_action', text: 'End?', onConfirm: [{ type: 'show_end_screen' }] }); j.objectives = [{ aimId: 'a', missionConclusion: true }]; }, 'no cancelLabel'],
  [16, 'confirm offering show_end_screen with no second route', (j) => { j.doom.thresholds[1].actions.push({ type: 'confirm_action', text: 'End?', cancelLabel: 'Wait', onConfirm: [{ type: 'show_end_screen' }] }); }, 'no other end screen'],
  [16, 'confirm offering verdict_close with no second route', (j) => { j.doom.thresholds[1].actions.push({ type: 'confirm_action', text: 'Close?', cancelLabel: 'Wait', onConfirm: [{ type: 'verdict_close' }] }); }, 'no other close route'],
  [18, 'a source in a deduction list and a trigger', (j) => {
    j.social = { deduction: { suspects: ['a'], stakes: { onWrongGuilty: [{ type: 'doom_add', source: 'bell_rung', at: 'verdict' }] } } };
  }, 'two sources'],
  [20, 'unknown room', (j) => { j.doom.thresholds[0].actions[0].room_id = 'ghost'; }, 'does not exist'],
  [20, 'unlock_door inside onConfirm', (j) => { j.doom.thresholds[1].actions.push({ type: 'confirm_action', text: 'Open?', cancelLabel: 'No', onConfirm: [{ type: 'unlock_door', room_id: 'culvert' }] }); }, "onConfirm"],
  [12, 'only opener unreachable', (j) => { j.doom.thresholds[0].at = 100; j.doom.sources = { bell_rung: { amount: 1, reason: 'x' } }; j.doom.drift.perMinute = 0.1; j.doom.drift.until = 20; }, 'can never open'],
  [20, 'split-gated target', (j) => { j.rooms.hall.doors = [{ connectedRoom: 'culvert', gate: { openFor: ['guard'], playerMayPassIf: 'briefed' } }]; j.rooms.hall.objects.push({ type: 'rfid_cloner', name: 'Cloner' }); }, 'split gated'],
];
const errCasesIssues = batchCases(errCases);
errCases.forEach(([n, name, , frag], i) => {
  test(`DB${n} error: ${name}`, { skip }, () => {
    const issues = errCasesIssues();
    assert.ok(Array.isArray(issues[i]), `case '${name}' was not linted: ${issues.error}`);
    const hit = errs(issues[i], n);
    assert.ok(hit.some((s) => s.includes(frag)), `${frag}\n${JSON.stringify(issues[i].filter((s) => /DOOM:/.test(s)), null, 1)}`);
  });
});

const warnCases = [
  [4, 'a fall in a client-run list', (j) => { j.doom.sources.ward = { amount: -5, reason: 'Lamp' }; j.rooms.hall.objects[0].triggerOnInteract[0].source = 'ward'; }, 'client-run'],
  [5, 'drift reaches an ending quickly', (j) => { j.doom.drift = { perMinute: 5, until: 80 }; j.doom.thresholds[1].actions = [{ type: 'confirm_action', text: 'End?', cancelLabel: 'No', onConfirm: [{ type: 'fail_mission', reason: 'x' }] }]; }, 'drift alone reaches'],
  [6, 'fast drift', (j) => { j.doom.drift.perMinute = 4; }, 'not very slow'],
  [11, 'a long unit readout', (j) => { j.doom.display = { format: 'unit', unit: ' metres deep', scale: 1 }; }, 'cuts the rest'],
  [12, 'unused source', (j) => { j.doom.sources.spare = { amount: 1, reason: 'x' }; }, 'nothing uses it'],
  [12, 'unreachable threshold', (j) => { j.doom.thresholds[1].at = 100; j.doom.sources.wrong_call.repeat = 1; j.doom.sources.right_call.repeat = 1; j.doom.drift.until = 20; }, 'cannot be reached'],
  [13, 'seven thresholds', (j) => { j.doom.thresholds = [11, 20, 30, 40, 50, 60, 70].map((at) => ({ id: `t${at}`, at, label: 'm' })); for (const t of j.doom.thresholds) j.globalVariables[`doom_threshold_t${t.at}`] = false; delete j.globalVariables.doom_threshold_steps; delete j.globalVariables.doom_threshold_flood; j.rooms.culvert.locked = false; }, 'more than six'],
  [13, 'close thresholds', (j) => { j.doom.thresholds[1].at = 42; }, 'closer than 4%'],
  [17, 'driftBelowMarks with drift reaching a mark', (j) => { j.doom.driftBelowMarks = true; j.doom.drift.until = 50; }, 'patience alone'],
  [19, 'statsWhen that is not a list', (j) => { j.rooms.hall.npcs = [{ id: 'foe', behavior: { hostile: { statsWhen: 'briefed' } } }]; }, 'must be a list'],
  [19, 'a statsWhen row with no condition', (j) => { j.rooms.hall.npcs = [{ id: 'foe', behavior: { hostile: { statsWhen: [{ maxHP: 90 }] } } }]; }, 'no condition'],
  [19, 'a statsWhen row that sets nothing', (j) => { j.rooms.hall.npcs = [{ id: 'foe', behavior: { hostile: { statsWhen: [{ condition: 'globalVars.briefed' }] } } }]; }, 'changes nothing'],
  [19, 'a condition without globalVars.', (j) => { j.rooms.hall.npcs = [{ id: 'foe', behavior: { hostile: { statsWhen: [{ condition: 'doom_level >= 60', maxHP: 90 }] } } }]; }, 'does not read'],
  [19, 'a condition with ==', (j) => { j.rooms.hall.npcs = [{ id: 'foe', behavior: { hostile: { statsWhen: [{ condition: 'globalVars.a == 1', maxHP: 90 }] } } }]; }, 'does not read'],
  [19, 'a stray && term', (j) => { j.rooms.hall.npcs = [{ id: 'foe', behavior: { hostile: { statsWhen: [{ condition: 'globalVars.a && ', maxHP: 90 }] } } }]; }, 'does not read'],
  [19, 'a typo row key', (j) => { j.rooms.hall.npcs = [{ id: 'foe', behavior: { hostile: { statsWhen: [{ condition: 'globalVars.briefed', maxHP: 90, maxHp: 5 }] } } }]; }, 'unknown key'],
  [19, 'statsWhen anywhere but npc.behavior.hostile', (j) => { j.rooms.hall.objects[0].statsWhen = [{ condition: 'globalVars.briefed', maxHP: 90 }]; }, 'outside npc.behavior.hostile'],
  [19, 'statsWhen on behavior rather than behavior.hostile', (j) => { j.rooms.hall.npcs = [{ id: 'foe', behavior: { statsWhen: [{ condition: 'globalVars.briefed', maxHP: 90 }] } }]; }, 'outside npc.behavior.hostile'],
  [20, 'room not locked', (j) => { j.rooms.culvert.locked = false; }, 'not locked'],
  [20, 'unlock_door with a condition', (j) => { j.doom.thresholds[0].actions[0].condition = 'globalVars.briefed'; }, 'condition'],
  [20, 'sole opener of a biometric room', (j) => { j.rooms.culvert.lockType = 'biometric'; }, 'client opens'],
  [20, 'an rfid room with an access list (rev 5.1, independent of only-opener)', (j) => { j.rooms.culvert.lockType = 'rfid'; j.rooms.culvert.access = ['card_a']; j.rooms.culvert.requires = 'card_a'; }, 'admitted card'],
  [11, 'a band label over 8 characters', (j) => { j.doom.display = { format: 'band', bands: [{ from: 0, label: 'Ankle deep' }] }; }, 'shows 8'],
  [20, 'sole opener of a key room when a lockpick exists', (j) => { j.rooms.culvert.lockType = 'key'; j.rooms.hall.objects.push({ type: 'lockpick', name: 'Pick', takeable: true }); }, 'lockpick'],
];
const warnCasesIssues = batchCases(warnCases);
warnCases.forEach(([n, name, , frag], i) => {
  test(`DB${n} warning: ${name}`, { skip }, () => {
    const issues = warnCasesIssues();
    assert.ok(Array.isArray(issues[i]), `case '${name}' was not linted: ${issues.error}`);
    const hit = warns(issues[i], n);
    assert.ok(hit.some((s) => s.includes(frag)), `${frag}\n${JSON.stringify(issues[i].filter((s) => /DOOM:/.test(s)), null, 1)}`);
  });
});

test('DB19: a well-formed statsWhen raises nothing', { skip }, () => {
  const j = clone();
  j.rooms.hall.npcs = [{ id: 'foe', behavior: { hostile: { statsWhen: [{ condition: 'globalVars.doom_level >= 60', maxHP: 90, attackDamage: 14 }, { condition: "globalVars.a === 'x' && !globalVars.b || globalVars.c", attackRange: 50 }] } } }];
  assert.deepEqual(warns(lint(j), 19), []);
});

test('DB11: readouts of exactly 8 characters do not warn (rev 5.1)', { skip }, () => {
  const j = clone();
  j.doom.display = { format: 'band', bands: [{ from: 0, label: 'Ankles!!' }] };
  assert.deepEqual(warns(lint(j), 11), []);
});

test('DB20 credit: an rfid lock with no access list and no requires is safe, and a lock with a PIN is not a sole opener', { skip }, () => {
  const j = clone();
  j.rooms.culvert.lockType = 'rfid';
  assert.deepEqual(warns(lint(j), 20), []);
  const k = clone();
  k.rooms.culvert.requires = '1234';
  assert.deepEqual(warns(lint(k), 20), []);
});

test("DB20 credit: check_pin_locks' no-PIN warning is skipped for a threshold's room only", { skip }, () => {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    j = JSON.parse($stdin.read)
    a = check_pin_locks(j).grep(/no 'requires' PIN/).size
    j['doom']['thresholds'][0]['actions'] = []
    b = check_pin_locks(j).grep(/no 'requires' PIN/).size
    puts JSON.generate([a, b])`;
  const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env, input: JSON.stringify(good) });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), [0, 1]);
});

test('DB10: under reveal end a verdict-time rise that differs between twin lists is an error, or a warning with revealsOutcome', { skip }, () => {
  const mk = (flag) => {
    const j = clone();
    j.social = { deduction: { suspects: ['a'], verdicts: { reveal: 'end' }, stakes: {
      onRightGuilty: [{ type: 'doom_add', source: 'right_call', at: 'verdict' }],
      onWrongGuilty: [{ type: 'doom_add', source: 'wrong_call', at: 'verdict', ...(flag ? { revealsOutcome: true } : {}) }],
    } } };
    return j;
  };
  assert.ok(errs(lint(mk(false)), 10).length >= 1);
  assert.equal(errs(lint(mk(true)), 10).length, 0);
  assert.ok(warns(lint(mk(true)), 10).length >= 1);
});

test('DB15: a wrong outcome that does not cost more than the right one warns', { skip }, () => {
  const mk = (wrongSource) => {
    const j = clone();
    j.doom.sources.small = { amount: 2, reason: 'Small' };
    j.social = { deduction: { suspects: ['a'], stakes: {
      onRightGuilty: [{ type: 'doom_add', source: 'right_call' }],
      onWrongGuilty: [{ type: 'doom_add', source: wrongSource }],
    } } };
    return j;
  };
  assert.deepEqual(warns(lint(mk('wrong_call')), 15), []);
  assert.ok(warns(lint(mk('small')), 15).length >= 1);
});

test('DB3: an ink #doom_add tag is checked even without a doom block', { skip }, () => {
  // the ink half reads the NPC's story file; one fixture ink file under the repo is enough
  const j = clone();
  delete j.doom;
  j.rooms.hall.objects = [];
  j.rooms.hall.npcs = [{ id: 'n', displayName: 'N', storyPath: 'test/js/fixtures/doom/story.json', npcType: 'person', position: { x: 1, y: 1 } }];
  const issues = lint(j);
  assert.ok(errs(issues, 3).some((s) => s.includes('no `doom` block')), JSON.stringify(issues));
});

// ---- DB-E R1 fixes ---------------------------------------------------------------------------------------------

const withNpc = (j, story) => {
  j.rooms.hall.npcs = [{ id: 'n', displayName: 'N', storyPath: `test/js/fixtures/doom/${story}.json`, npcType: 'person', position: { x: 1, y: 1 } }];
  return j;
};
const verdictAdd = (source, extra = {}) => ({ type: 'doom_add', source, at: 'verdict', ...extra });

test('M1 DB10: the shared and the suspect lists both run, so equal totals are not a false error', { skip }, () => {
  const j = clone();
  j.social = { deduction: { suspects: ['a'], verdicts: { reveal: 'end' }, stakes: {
    onRightGuilty: [verdictAdd('right_call')],
    onWrongGuilty: [verdictAdd('right_call')],
    suspects: { a: { onWrongGuilty: [{ type: 'set_global', key: 'vault_open', value: true }] } },
  } } };
  assert.deepEqual(errs(lint(j), 10), []);
});

test('M1 DB10: a leak from a suspect list added to the shared one is caught', { skip }, () => {
  const j = clone();
  j.social = { deduction: { suspects: ['a'], verdicts: { reveal: 'end' }, stakes: {
    onRightGuilty: [verdictAdd('right_call')],
    onWrongGuilty: [verdictAdd('right_call')],
    suspects: { a: { onRightGuilty: [verdictAdd('right_call')] } },
  } } };
  const issues = lint(j);
  assert.ok(errs(issues, 10).some((s) => s.includes('for a')), JSON.stringify(issues));
});

test('M1 DB15: the shared and the suspect lists add up before the right and wrong costs compare', { skip }, () => {
  const j = clone();
  j.social = { deduction: { suspects: ['a'], stakes: {
    onRightGuilty: [{ type: 'doom_add', source: 'wrong_call' }],
    onWrongGuilty: [{ type: 'doom_add', source: 'wrong_call' }],
    suspects: { a: { onWrongGuilty: [{ type: 'doom_add', source: 'right_call' }] } },
  } } };
  const issues = lint(j);
  assert.ok(!warns(issues, 15).some((s) => s.includes('for a')), JSON.stringify(issues));
});

const closeConfirm = () => ({ type: 'confirm_action', text: 'Close?', cancelLabel: 'Wait', onConfirm: [{ type: 'verdict_close' }] });

test('M2 DB16: the final call counts as another close route', { skip }, () => {
  const j = clone();
  j.doom.thresholds[1].actions.push(closeConfirm());
  assert.ok(errs(lint(j), 16).some((s) => s.includes('no other close route')));
  j.social = { deduction: { suspects: ['a'], verdicts: { allowed: ['final'] }, stakes: {} } };
  assert.deepEqual(errs(lint(j), 16), []);
});

test('M2 DB16: a verdict_close outside the thresholds counts, one inside does not', { skip }, () => {
  const j = clone();
  j.doom.thresholds[1].actions.push(closeConfirm());
  j.rooms.hall.objects[0].triggerOnInteract.push({ type: 'verdict_close' });
  assert.deepEqual(errs(lint(j), 16), []);
});

for (const [name, pass, mutate] of [
  ['doom_threshold_<id>', 'doom_threshold_steps', () => {}],
  ['doom_level', 'doom_level', () => {}],
  ["a threshold's set_global key", 'vault_open', () => {}],
]) {
  test(`M3 DB20: a split gate on ${name} is an error`, { skip }, () => {
    const j = clone();
    mutate(j);
    j.rooms.hall.doors = [{ connectedRoom: 'culvert', gate: { openFor: ['guard'], playerMayPassIf: pass } }];
    const issues = lint(j);
    assert.ok(errs(issues, 20).some((s) => s.includes('split gated')), JSON.stringify(issues));
  });
}

// r2-m2: the other parts of server_owned (Game#server_owned_global_name?), one gate case each.
for (const [name, pass, mutate] of [
  ['a creditOnPass setGlobal name', 'staff_entered', (j) => {
    j.rooms.hall.doors[0].gate.creditOnPass = { viaPass: { setGlobal: { staff_entered: true } } };
  }],
  ['a worn-costume global', 'visitor_pass', (j) => {
    j.rooms.hall.objects.push({ type: 'badge', name: 'Lanyard', takeable: true, observations: 'a lanyard',
      wearable: { costume: 'visitor', global: 'visitor_pass' } });
  }],
  ['se_captures', 'se_captures', () => {}],
]) {
  test(`r2-m2 DB20: a split gate on ${name} is an error`, { skip }, () => {
    const j = clone();
    j.rooms.hall.doors = [{ connectedRoom: 'culvert', gate: { openFor: ['guard'], playerMayPassIf: pass } }];
    mutate(j);
    const issues = lint(j);
    assert.ok(errs(issues, 20).some((s) => s.includes('split gated')), JSON.stringify(issues));
  });
}

test('M3 DB20: a gate on a client-writable global is not a split gate', { skip }, () => {
  const j = clone();
  j.rooms.hall.doors = [{ connectedRoom: 'culvert', gate: { openFor: ['guard'], playerMayPassIf: 'briefed' } }];
  assert.ok(!errs(lint(j), 20).some((s) => s.includes('split gated')));
});

test('M4 DB11: the unit readout counts the space before the unit', { skip }, () => {
  const mk = (unit) => {
    const j = clone();
    j.doom.display = { format: 'unit', unit, scale: 0.1 }; // max 100 reads "10 <unit>"
    return j;
  };
  assert.ok(warns(lint(mk('fathom')), 11).some((s) => s.includes("'10 fathom'") && s.includes('9 characters')));
  assert.deepEqual(warns(lint(mk('fthms')), 11), []); // "10 fthms" is exactly 8
  assert.deepEqual(warns(lint(mk('')), 11), []);
});

test('M4: the game renders the same readout string, value, space, unit (model JS and Ruby)', { skip }, () => {
  const display = { format: 'unit', unit: 'fathom', scale: 0.1, decimals: 0 };
  const js = spawnSync('node', ['--input-type=module', '-e',
    `import { readout } from ${JSON.stringify(join(root, 'public/break_escape/js/systems/doom-model.js'))}; console.log(readout(${JSON.stringify(display)}, 100, 100));`], { encoding: 'utf8' });
  const rb = spawnSync('ruby', ['-e', `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/doom_model.rb'))}
    puts(BreakEscape::DoomModel.readout(JSON.parse(%q(${JSON.stringify(display)})), 100, 100))`], { encoding: 'utf8', env });
  assert.equal(js.stdout.trim(), '10 fathom', js.stderr);
  assert.equal(rb.stdout.trim(), '10 fathom', rb.stderr);
});

test('m1 DB20: a flag reward with target_room is an opener; requires [] is not an answer', { skip }, () => {
  const j = clone();
  j.rooms.culvert.lockType = 'key';
  j.rooms.hall.objects.push({ type: 'lockpick', name: 'Pick', takeable: true });
  assert.ok(warns(lint(j), 20).some((s) => s.includes('lockpick')));
  const k = structuredClone(j);
  k.rooms.culvert.requires = [];
  assert.ok(warns(lint(k), 20).some((s) => s.includes('lockpick')));
  j.rooms.hall.objects[0].triggerOnInteract.push({ type: 'unlock_door', target_room: 'culvert' });
  assert.deepEqual(warns(lint(j), 20).filter((s) => s.includes('lockpick')), []);
});

test("m2 DB12: another threshold's unlock_door counts only when that threshold is reachable", { skip }, () => {
  const j = clone();
  j.doom.thresholds[0].at = 100;
  j.doom.sources = { bell_rung: { amount: 1, reason: 'x' } };
  j.doom.drift.perMinute = 0.1;
  j.doom.drift.until = 20;
  j.doom.thresholds[1] = { id: 'flood', at: 90, label: 'Flood', actions: [{ type: 'unlock_door', room_id: 'culvert' }] };
  const issues = lint(j);
  assert.ok(errs(issues, 12).some((s) => s.includes('can never open')), JSON.stringify(issues));
});

test('m3 DB8: a confirm set_global read by concludeRequires.globals warns', { skip }, () => {
  const j = clone();
  j.globalVariables.chose = false;
  j.doom.thresholds[1].actions.push({ type: 'confirm_action', text: 'Sure?', cancelLabel: 'No', onConfirm: [{ type: 'set_global', key: 'chose', value: true }] });
  assert.deepEqual(warns(lint(j), 8), []);
  j.objectives = [{ aimId: 'a', concludeRequires: { globals: ['chose'] } }];
  const issues = lint(j);
  assert.ok(warns(issues, 8).some((s) => s.includes('`chose`')), JSON.stringify(issues));
});

test('m4: author notes (_ keys) and ink comments are not scanned', { skip }, () => {
  const j = clone();
  j.rooms.hall._note = 'doom_threshold_ghost and doom_ran:doom:steps';
  j.rooms.hall.objects[0]._note = 'doom_ran:doom:steps';
  withNpc(j, 'story_comment');
  const issues = lint(j).filter((s) => /DB(3|7|8|16):/.test(s));
  assert.deepEqual(issues, []);
});

test('n1 DB14: pauseIn given as a string names the value', { skip }, () => {
  const j = clone();
  j.doom.drift.pauseIn = 'vm';
  assert.ok(errs(lint(j), 14).some((s) => s.includes('got "vm"')), JSON.stringify(errs(lint(j), 14)));
});

test('m5 DB4: the source-id pattern and a fall below -max', { skip }, () => {
  const j = clone();
  j.doom.sources['Bad-Key'] = { amount: 1, reason: 'x' };
  assert.ok(errs(lint(j), 4).some((s) => s.includes("source id 'Bad-Key'")));
  const k = clone();
  k.doom.sources.bell_rung.amount = -101;
  assert.ok(errs(lint(k), 4).some((s) => s.includes('non-zero integer')));
  const m = clone();
  m.doom.sources.bell_rung.amount = -100;
  assert.deepEqual(errs(lint(m), 4), []);
});

test('m5 DB11: a 9-character band label warns', { skip }, () => {
  const j = clone();
  j.doom.display = { format: 'band', bands: [{ from: 0, label: 'Ankle dee' }] };
  assert.equal(warns(lint(j), 11).length, 1);
});

test('m5 DB18: a source in a deduction list and in an ink tag is an error', { skip }, () => {
  const j = withNpc(clone(), 'story');
  j.rooms.hall.objects = [];
  j.social = { deduction: { suspects: ['a'], stakes: { onWrongGuilty: [{ type: 'doom_add', source: 'bell_rung', at: 'verdict' }] } } };
  const issues = lint(j);
  assert.ok(errs(issues, 18).length >= 1, JSON.stringify(issues));
});

test('DB18: a topic-clue cost or early-catch source in an ink tag or client action is an error', { skip }, () => {
  for (const key of ['askCost', 'breakInCost', 'earlyCatch']) {
    const j = withNpc(clone(), 'story'); // the fixture ink carries #doom_add:bell_rung
    j.rooms.hall.objects = [];
    j.social = { deduction: { suspects: ['a'], topicClues: { [key]: { doomSource: 'bell_rung' } } } };
    const found = errs(lint(j), 18);
    assert.ok(found.some((s) => s.includes("'bell_rung'") && s.includes('two sources')), `${key}: ${JSON.stringify(found)}`);
  }
});

test('m5 DB8: ink that assigns doom_level, importGlobals and a deduction doom_add check', { skip }, () => {
  const j = withNpc(clone(), 'story_assign');
  const issues = lint(j);
  assert.ok(errs(issues, 8).some((s) => s.includes('ink in story_assign.ink')), JSON.stringify(issues));
  const k = clone();
  k.importGlobals = [{ from: 'm01_x', as: 'doom_level' }];
  assert.ok(errs(lint(k), 8).some((s) => s.includes('importGlobals')));
  const m = clone();
  m.social = { deduction: { suspects: ['a'], stakes: { onWrongGuilty: [{ type: 'doom_add', source: 'ghost', at: 'verdict' }] } } };
  assert.ok(errs(lint(m), 3).some((s) => s.includes("'ghost'")));
});

// r2-m1: a malformed social.deduction never crashes the lint (it raised a TypeError at the verdicts lookups).
for (const [name, ded] of [['a string', 'oops'], ['a number', 7], ['an array', [1]], ['verdicts a string', { verdicts: 'x', stakes: {} }],
  ['stakes a string', { verdicts: { reveal: 'end', allowed: ['final'] }, stakes: 'x' }]]) {
  test(`r2-m1: ${name} for social.deduction gives a result, not a crash`, { skip }, () => {
    const j = clone();
    j.social = { deduction: ded };
    j.doom.thresholds[1].actions.push(closeConfirm());
    assert.ok(Array.isArray(lint(j)));
  });
}

test('r2-m1: a social that is not an object does not crash the lint', { skip }, () => {
  const j = clone();
  j.social = 'x';
  assert.ok(Array.isArray(lint(j)));
});

// r2-m3: a leak in the shared list is one error naming the shared list, not one per suspect with its own list.
test('r2-m3 DB10: a shared-list leak is reported once, naming the shared list', { skip }, () => {
  const j = clone();
  j.social = { deduction: { suspects: ['a', 'b'], verdicts: { reveal: 'end' }, stakes: {
    onRightGuilty: [verdictAdd('right_call')],
    onWrongGuilty: [],
    suspects: { a: { onWrongGuilty: [] }, b: { onWrongGuilty: [] } },
  } } };
  const e = errs(lint(j), 10).filter((s) => s.includes('differs between onRightGuilty'));
  assert.equal(e.length, 1, JSON.stringify(e));
  assert.ok(e[0].includes('the shared outcome list'), e[0]);
});

// DB-H R1 H-m4: a doom_add inside a deduction confirm_action's onConfirm runs in the browser (client-run), as the server treats it.
test('H-m4 DB18: a source at the top of a deduction list and in its onConfirm is an error', { skip }, () => {
  const j = clone();
  j.rooms.hall.objects = [];
  j.social = { deduction: { suspects: ['a'], stakes: { onWrongGuilty: [
    { type: 'doom_add', source: 'bell_rung', at: 'verdict' },
    { type: 'confirm_action', text: 'Sure?', cancelLabel: 'No', onConfirm: [{ type: 'doom_add', source: 'bell_rung' }] }] } } };
  const issues = lint(j);
  assert.ok(errs(issues, 18).length >= 1, JSON.stringify(issues));
});
test('H-m4 DB18: a source only in an onConfirm is client-run, so no overlap error', { skip }, () => {
  const j = clone();
  j.rooms.hall.objects = [];
  j.social = { deduction: { suspects: ['a'], stakes: { onWrongGuilty: [
    { type: 'confirm_action', text: 'Sure?', cancelLabel: 'No', onConfirm: [{ type: 'doom_add', source: 'bell_rung', at: 'verdict' }] }] } } };
  assert.deepEqual(errs(lint(j), 18), []);
});
test('H-m4 DB10: a nested onConfirm add is not a server-timed verdict rise', { skip }, () => {
  const j = clone();
  j.rooms.hall.objects = [];
  j.social = { deduction: { suspects: ['a'], verdicts: { reveal: 'end', allowed: ['final'] }, stakes: { onWrongGuilty: [
    { type: 'confirm_action', text: 'Sure?', cancelLabel: 'No', onConfirm: [{ type: 'doom_add', source: 'wrong_call', at: 'verdict' }] }] } } };
  assert.deepEqual(errs(lint(j), 10), []);
});

// DB21: the server hard-enforces unlocks, so a threshold that unlocks or completes a task must not be crossable by
// client-run rises (POST doom/add checks counts, never that the ink or event was reached) and drift alone.
test('DB21 credit: the clean fixture (client reach 38 < the unlocking mark at 40) raises no DB21', { skip }, () => {
  assert.deepEqual(errs(lint(clone()), 21), []);
});
const db21 = [
  ['unlock_door crossed by a client-run source', (j) => { j.doom.sources.alarm = { amount: 20, reason: 'Alarm', repeat: 3 }; j.rooms.hall.objects[0].triggerOnInteract.push({ type: 'doom_add', source: 'alarm' }); }, 'unlock_door'],
  ['unlock_object crossed by a client-run source', (j) => { j.doom.thresholds[1].actions = [{ type: 'unlock_object', object_id: 'x' }]; j.doom.thresholds[1].at = 60; j.doom.sources.alarm = { amount: 50, reason: 'Alarm' }; }, 'unlock_object'],
  ['complete_task crossed by a client-run source', (j) => { j.doom.thresholds[1].actions = [{ type: 'complete_task', taskId: 't' }]; j.doom.sources.alarm = { amount: 50, reason: 'Alarm' }; }, 'complete_task'],
];
const db21Issues = batchCases(db21.map(([name, mutate, frag]) => [21, name, mutate, frag]));
db21.forEach(([name, , frag], i) => {
  test(`DB21 error: ${name}`, { skip }, () => {
    const issues = db21Issues();
    assert.ok(Array.isArray(issues[i]), `case '${name}' was not linted: ${issues.error}`);
    const hit = errs(issues[i], 21);
    assert.ok(hit.some((s) => s.includes(frag)), JSON.stringify(issues[i].filter((s) => /DOOM:/.test(s)), null, 1));
  });
});
test('DB21 credit: the same source named in a deduction list is serverOnly, so it is not counted', { skip }, () => {
  const j = clone();
  j.doom.sources.alarm = { amount: 60, reason: 'Alarm' };
  j.social.deduction.stakes.onWrongGuilty.push({ type: 'doom_add', source: 'alarm', at: 'verdict' });
  assert.deepEqual(errs(lint(j), 21), []);
});
test('DB21 credit: a non-unlocking threshold (set_global, hint) may be crossed by client-run rises', { skip }, () => {
  const j = clone();
  j.doom.sources.alarm = { amount: 60, reason: 'Alarm' };
  assert.deepEqual(errs(lint(j), 21).filter((s) => /'flood'/.test(s)), []);
});
test('DB21 credit: a mark that drift alone reaches is a time unlock, not flagged', { skip }, () => {
  const j = clone();
  j.doom.drift.until = 60;
  j.doom.sources.alarm = { amount: 50, reason: 'Alarm' };
  assert.deepEqual(errs(lint(j), 21), []);
});
test('DB21: _clientCrossable on the threshold downgrades the error to a warning (showcase and test scenarios only)', { skip }, () => {
  for (const dir of ['scenarios/showcase_x', 'scenarios/test_x']) {
    const j = clone();
    j.doom.sources.alarm = { amount: 50, reason: 'Alarm' };
    j.doom.thresholds[0]._clientCrossable = 'a wrong valve opens the culvert, on purpose';
    const issues = lint(j, dir);
    assert.deepEqual(errs(issues, 21), [], dir);
    assert.ok(warns(issues, 21).length >= 1, dir);
  }
});
for (const dir of ['scenarios/m01_x', 'scenarios/eh_x', 'scenarios/lab_x', 'scenarios/ca01_x', null]) {
  test(`DB21 gap 2: _clientCrossable is an error outside showcase and test scenarios (${dir})`, { skip }, () => {
    const j = clone();
    j.doom.sources.alarm = { amount: 50, reason: 'Alarm' };
    j.doom.thresholds[0]._clientCrossable = 'a wrong valve opens the culvert, on purpose';
    const hit = errs(lint(j, dir), 21);
    assert.ok(hit.some((s) => s.includes('only allowed in showcase and test scenarios')), JSON.stringify(hit));
  });
}
const withTask = (optional, concludes) => {
  const j = clone();
  j.doom.sources.alarm = { amount: 50, reason: 'Alarm' };
  j.doom.thresholds[1].actions = [{ type: 'complete_task', taskId: 't1' }];
  j.doom.thresholds[1].at = 30;
  j.doom.thresholds[1]._clientCrossable = 'on purpose';
  j.objectives = [{ aimId: 'a1', tasks: [{ taskId: 't1', ...(optional ? { optional: true } : {}) }],
    ...(concludes ? { missionConclusion: true, concludeRequires: { tasksCompleted: ['t1'] } } : {}) }];
  return j;
};
test('DB21 gap 2: _clientCrossable never covers a complete_task on a scoring task', { skip }, () => {
  const hit = errs(lint(withTask(false, false), 'scenarios/showcase_x'), 21).filter((e) => /'flood'/.test(e));
  assert.ok(hit.some((s) => s.includes('never covers complete_task')), JSON.stringify(hit));
});
test('DB21 gap 2: _clientCrossable never covers a complete_task on a concluding task', { skip }, () => {
  const hit = errs(lint(withTask(true, true), 'scenarios/test_x'), 21).filter((e) => /'flood'/.test(e));
  assert.ok(hit.some((s) => s.includes('never covers complete_task')), JSON.stringify(hit));
});
test('DB21 gap 2: _clientCrossable never covers a complete_task on an optional task either (it still scores)', { skip }, () => {
  const hit = errs(lint(withTask(true, false), 'scenarios/showcase_x'), 21).filter((e) => /'flood'/.test(e));
  assert.ok(hit.some((s) => s.includes('never covers complete_task') && s.includes('set_global that nothing reads')), JSON.stringify(hit));
});

// DB21 gap 1: a threshold's set_global (and doom_threshold_<id>) is a reward when a server-evaluated condition reads it.
const readers = [
  ['an aim concludeRequires.globals', (j, g) => { j.objectives = [{ aimId: 'a', missionConclusion: true, tasks: [], concludeRequires: { globals: [g] } }]; }],
  ['a door gate playerMayPassIf', (j, g) => { j.rooms.hall.doors = [{ connectedRoom: 'culvert', gate: { openFor: ['n'], playerMayPassIf: g } }]; }],
  ['a deduction list action condition', (j, g) => { j.social.deduction.stakes.onWrongGuilty.push({ type: 'set_global', key: 'z', value: true, condition: `globalVars.${g}` }); }],
  ['a deduction onClose condition', (j, g) => { j.social.deduction.stakes.onClose = [{ type: 'set_global', key: 'z', value: true, condition: `globalVars.${g} === true` }]; }],
  ['a debrief note condition', (j, g) => { j.social.deduction.debrief = { notes: [{ text: 'x', condition: `!globalVars.${g}` }] }; }],
];
for (const [name, plant] of readers) {
  for (const global of ['vault_open', 'doom_threshold_flood']) {
    test(`DB21 gap 1 error: ${global} read by ${name}`, { skip }, () => {
      const j = clone();
      j.doom.sources.alarm = { amount: 70, reason: 'Alarm' };
      plant(j, global);
      const hit = errs(lint(j), 21).filter((s) => /'flood'/.test(s));
      assert.ok(hit.some((s) => s.includes('read by a server-evaluated condition')), JSON.stringify(hit));
    });
  }
}
test('DB21 gap 1: a doom_threshold_<id> read of a crossable mark with no set_global is still an error', { skip }, () => {
  const j = clone();
  j.doom.thresholds[1].actions = [{ type: 'hint', text: 'x' }];
  j.doom.sources.alarm = { amount: 70, reason: 'Alarm' };
  j.objectives = [{ aimId: 'a', missionConclusion: true, tasks: [], concludeRequires: { globals: ['doom_threshold_flood'] } }];
  assert.ok(errs(lint(j), 21).some((s) => /'flood'/.test(s)));
});
test('DB21 gap 1 credit: a server-read global on a mark client-run sources cannot reach is clean', { skip }, () => {
  const j = clone();
  j.objectives = [{ aimId: 'a', missionConclusion: true, tasks: [], concludeRequires: { globals: ['vault_open'] } }];
  assert.deepEqual(errs(lint(j), 21), []);
});
test('DB21 gap 1 warning: a set_global on a client-crossable mark that no server condition reads', { skip }, () => {
  const j = clone();
  j.doom.sources.alarm = { amount: 70, reason: 'Alarm' };
  const w = warns(lint(j), 21).filter((s) => /'flood'/.test(s));
  assert.equal(w.length, 1, JSON.stringify(w));
  assert.ok(w[0].includes('vault_open'));
});

// DB21 review: an objective's unlockCondition.globalVariable is read by the server on reload.
test('DB21 gap 3: an aim unlockCondition.globalVariable reads a threshold set_global (server-evaluated)', { skip }, () => {
  const j = clone();
  j.doom.sources.alarm = { amount: 70, reason: 'Alarm' };
  j.objectives = [{ aimId: 'a', status: 'locked', tasks: [], unlockCondition: { globalVariable: 'vault_open' } }];
  const hit = errs(lint(j), 21).filter((s) => /'flood'/.test(s));
  assert.ok(hit.some((s) => s.includes('read by a server-evaluated condition')), JSON.stringify(hit));
});

// DB21 review: a server-evaluated condition on doom_level itself.
const levelCond = (cond, extra = {}) => {
  const j = clone();
  j.doom.start = 50;
  j.globalVariables.doom_level = 50;
  j.doom.drift = { perMinute: 0.5, from: 'briefed', until: 50 };
  Object.assign(j.doom.sources, extra);
  j.social.deduction.stakes.onWrongGuilty.push({ type: 'unlock_door', room_id: 'culvert', condition: cond });
  return j;
};
test('DB21 level: a fall passes `doom_level < 40` (client-run fall), error', { skip }, () => {
  const hit = errs(lint(levelCond('globalVars.doom_level < 40', { calm: { amount: -20, reason: 'Calm' } })), 21);
  assert.ok(hit.some((s) => s.includes('reads doom_level') && s.includes('falls')), JSON.stringify(hit));
});
test('DB21 level: a rise passes `doom_level >= 60`, error', { skip }, () => {
  const hit = errs(lint(levelCond('globalVars.doom_level >= 60', { surge2: { amount: 20, reason: 'Up' } })), 21);
  assert.ok(hit.some((s) => s.includes('reads doom_level') && s.includes('rises')), JSON.stringify(hit));
});
test('DB21 level: `doom_level != 50` is passed by any movement, error', { skip }, () => {
  const hit = errs(lint(levelCond('globalVars.doom_level != 50', { surge2: { amount: 5, reason: 'Up' } })), 21);
  assert.ok(hit.some((s) => s.includes('reads doom_level')), JSON.stringify(hit));
});
test('DB21 level credit: a fall comparison with only client-run rises is clean', { skip }, () => {
  const hit = errs(lint(levelCond('globalVars.doom_level < 40', { surge2: { amount: 20, reason: 'Up' } })), 21);
  assert.ok(!hit.some((s) => s.includes('reads doom_level')), JSON.stringify(hit));
});
test('DB21 level credit: the fall is serverOnly (named in a deduction list), clean', { skip }, () => {
  const j = levelCond('globalVars.doom_level < 40', { calm: { amount: -20, reason: 'Calm' } });
  j.social.deduction.stakes.onWrongGuilty.push({ type: 'doom_add', source: 'calm', at: 'verdict' });
  assert.ok(!errs(lint(j), 21).some((s) => s.includes('reads doom_level')));
});
test('DB21 level credit: a condition the start already passes is not a client move', { skip }, () => {
  const hit = errs(lint(levelCond('globalVars.doom_level < 60', { calm: { amount: -20, reason: 'Calm' } })), 21);
  assert.ok(!hit.some((s) => s.includes('reads doom_level')), JSON.stringify(hit));
});
test('DB21 level: a deduction unlock_door condition on doom_level is caught too', { skip }, () => {
  const j = levelCond('globalVars.doom_level < 40', { calm: { amount: -20, reason: 'Calm' } });
  assert.ok(errs(lint(j), 21).some((s) => s.includes('reads doom_level')));
});
test('DB21 level: a threshold action condition on doom_level is caught too', { skip }, () => {
  const j = levelCond('globalVars.doom_level < 40', { calm: { amount: -20, reason: 'Calm' } });
  j.social.deduction.stakes.onWrongGuilty = [];
  j.doom.thresholds[0].actions.push({ type: 'hint', text: 'x', condition: 'globalVars.doom_level < 40' });
  assert.ok(errs(lint(j), 21).some((s) => s.includes('reads doom_level')));
});
test('DB21 level: a door gate `condition` string is not scanned (nothing evaluates it)', { skip }, () => {
  const j = levelCond('globalVars.doom_level < 0', { calm: { amount: -20, reason: 'Calm' } });
  j.social.deduction.stakes.onWrongGuilty = [];
  j.rooms.hall.doors = [{ connectedRoom: 'culvert', gate: { openFor: ['n'], condition: 'globalVars.doom_level < 40' } }];
  assert.ok(!errs(lint(j), 21).some((s) => s.includes('reads doom_level')));
});
// M1: drift alone reaching the level is a time gate, not a console move.
const driftLevel = (cond, extra = {}) => {
  const j = levelCond(cond);
  j.doom.sources = { ...extra };
  j.doom.drift.until = 80;
  return j;
};
test('DB21 level credit: drift alone passes `doom_level >= 60`, no client rise, clean', { skip }, () => {
  const hit = errs(lint(driftLevel('globalVars.doom_level >= 60')), 21);
  assert.ok(!hit.some((s) => s.includes('reads doom_level')), JSON.stringify(hit));
});
test('DB21 level: a +10 client source takes `doom_level >= 85` past what drift (to 80) reaches, error', { skip }, () => {
  const hit = errs(lint(driftLevel('globalVars.doom_level >= 85', { surge2: { amount: 10, reason: 'Up' } })), 21);
  assert.ok(hit.some((s) => s.includes('reads doom_level') && s.includes('rises')), JSON.stringify(hit));
});
test('DB21 level credit: drift to 80 and no client rise leaves `doom_level >= 85` clean', { skip }, () => {
  const hit = errs(lint(driftLevel('globalVars.doom_level >= 85')), 21);
  assert.ok(!hit.some((s) => s.includes('reads doom_level')), JSON.stringify(hit));
});
// L5: bare truthiness.
test('DB21 level: bare `globalVars.doom_level` (!== 0) is already passed at start 50, clean', { skip }, () => {
  const hit = errs(lint(levelCond('globalVars.doom_level', { calm: { amount: -20, reason: 'Calm' } })), 21);
  assert.ok(!hit.some((s) => s.includes('reads doom_level')), JSON.stringify(hit));
});
test('DB21 level: `!globalVars.doom_level` (== 0) is passed by a client fall to 0, error', { skip }, () => {
  const hit = errs(lint(levelCond('!globalVars.doom_level', { calm: { amount: -50, reason: 'Calm' } })), 21);
  assert.ok(hit.some((s) => s.includes('reads doom_level') && s.includes('falls')), JSON.stringify(hit));
});
test('DB21 level credit: `!globalVars.doom_level` with a fall that cannot reach 0 is clean', { skip }, () => {
  const hit = errs(lint(levelCond('!globalVars.doom_level', { calm: { amount: -20, reason: 'Calm' } })), 21);
  assert.ok(!hit.some((s) => s.includes('reads doom_level')), JSON.stringify(hit));
});
test('DB21 level: bare `globalVars.doom_level` from start 0 is passed by a client rise, error', { skip }, () => {
  const j = levelCond('globalVars.doom_level', { surge2: { amount: 20, reason: 'Up' } });
  j.doom.start = 0;
  j.globalVariables.doom_level = 0;
  j.doom.drift.until = 0;
  assert.ok(errs(lint(j), 21).some((s) => s.includes('reads doom_level') && s.includes('rises')));
});
// M2: a found-mail account's unlockedBy is read by the server.
test('DB21 gap: a found-mail account unlockedBy reads a threshold set_global (server-evaluated)', { skip }, () => {
  const j = clone();
  j.doom.sources.alarm = { amount: 70, reason: 'Alarm' };
  j.social.mailClient = { accounts: [{ id: 'boss', kind: 'found', unlockedBy: 'vault_open' }] };
  const hit = errs(lint(j), 21).filter((s) => /'flood'/.test(s));
  assert.ok(hit.some((s) => s.includes('read by a server-evaluated condition')), JSON.stringify(hit));
});
test('DB21 gap credit: an empty unlockedBy adds no server-read global', { skip }, () => {
  const j = clone();
  j.social.mailClient = { accounts: [{ id: 'boss', kind: 'found', unlockedBy: '' }] };
  assert.deepEqual(errs(lint(j), 21), []);
});

// DB22 (personal quests S6c): `open_rite` only on the `rite` threshold of a case with quests.
const riteCase = () => {
  const j = clone();
  j.social.deduction.quests = { a: { ask: 'x' } };
  j.doom.thresholds.push({ id: 'rite', at: 100, label: 'The rite begins', actions: [{ type: 'open_rite' }] });
  j.globalVariables.doom_threshold_rite = false;
  return j;
};
test('DB22 accepts open_rite as a top-level action of the rite threshold in a quests case', { skip }, () => {
  const issues = lint(riteCase());
  assert.deepEqual(errs(issues, 22), []);
  assert.deepEqual(errs(issues, 9), []);
});
test('DB22 refuses open_rite on a threshold that is not named rite', { skip }, () => {
  const j = riteCase();
  j.doom.thresholds[2].id = 'stands';
  j.globalVariables.doom_threshold_stands = false;
  delete j.globalVariables.doom_threshold_rite;
  assert.ok(errs(lint(j), 22).some((s) => s.includes('top-level action of the `rite` threshold')));
});
test('DB22 refuses open_rite when the case has no quests', { skip }, () => {
  const j = riteCase();
  delete j.social.deduction.quests;
  assert.ok(errs(lint(j), 22).some((s) => s.includes('no `social.deduction.quests`')));
});
test('DB22 refuses open_rite on an object, a trigger, or nested inside a confirm_action of the rite threshold', { skip }, () => {
  const onObject = riteCase();
  onObject.rooms.hall.objects[0].triggerOnInteract.push({ type: 'open_rite' });
  assert.equal(errs(lint(onObject), 22).length, 1);
  const nested = riteCase();
  nested.doom.thresholds[2].actions = [{ type: 'confirm_action', message: 'Go?', confirmLabel: 'Go', cancelLabel: 'No', onConfirm: [{ type: 'open_rite' }] }];
  assert.ok(errs(lint(nested), 22).length >= 1);
});
test('DB22 refuses a rite threshold with open_rite that is below the doom max (the no-X screen would soft-lock)', { skip }, () => {
  const j = riteCase();
  j.doom.max = 100;
  j.doom.thresholds[2].at = 95;
  assert.ok(errs(lint(j), 22).some((s) => s.includes('soft-lock') && s.includes('doom max')));
  j.doom.thresholds[2].at = 100;
  assert.deepEqual(errs(lint(j), 22), []);
});
test('a scenario with no open_rite raises no DB22', { skip }, () => {
  assert.deepEqual(only(lint(good), 22), []);
});

test('DB1: doom.riteStrings takes the six keys as strings within their limits, and nothing else', { skip }, () => {
  const own = { title: 'THE STORM', tide: 'Storm <readout>', why: 'Why it broke', noCauses: 'It came anyway.', go: 'PUT TO SEA', below: 'They are still out there.', _note: 1 };
  const withStrings = (riteStrings) => { const j = clone(); j.doom.riteStrings = riteStrings; return j; };
  const results = lintAll([own, ['x'], { sentence: 'No' }, { title: 5 }, { why: ' ' }, { go: 'x'.repeat(25) }, { go: 'x'.repeat(24) }].map(withStrings));
  const counts = results.map((r) => errs(r, 1).length);
  assert.deepEqual(counts, [0, 1, 1, 1, 1, 1, 0], JSON.stringify(results.map((r) => only(r, 1))));
  assert.match(errs(results[2], 1)[0], /unknown key 'sentence'/);
});

test('DB1: doom.riteStrings takes start, at most 80 characters', { skip }, () => {
  const withStrings = (riteStrings) => { const j = clone(); j.doom.riteStrings = riteStrings; return j; };
  const results = lintAll([{ start: 'x'.repeat(80) }, { start: 'x'.repeat(81) }].map(withStrings));
  assert.deepEqual(results.map((r) => errs(r, 1).length), [0, 1], JSON.stringify(results.map((r) => only(r, 1))));
});

test('DB1: doom.riteStrings takes early, at most 120 characters', { skip }, () => {
  const withStrings = (riteStrings) => { const j = clone(); j.doom.riteStrings = riteStrings; return j; };
  const results = lintAll([{ early: 'x'.repeat(120) }, { early: 'x'.repeat(121) }].map(withStrings));
  assert.deepEqual(results.map((r) => errs(r, 1).length), [0, 1], JSON.stringify(results.map((r) => only(r, 1))));
});

test('DB1: doom.riteStrings refuses outer spaces and unknown <placeholders> in the tide line', { skip }, () => {
  const withStrings = (riteStrings) => { const j = clone(); j.doom.riteStrings = riteStrings; return j; };
  const results = lintAll([
    { tide: '<level> <max> <readout> <reading>', go: `${'x'.repeat(23)}\u{1F30A}` },
    { go: ' PUT TO SEA' }, { title: 'THE STORM ' }, { why: 'Why it broke\u00a0' },
    { tide: 'Storm <levle>' }, { why: 'A <b>bold</b> word' },
  ].map(withStrings));
  assert.deepEqual(results.map((r) => errs(r, 1).length), [0, 1, 1, 1, 1, 0], JSON.stringify(results.map((r) => only(r, 1))));
  assert.match(errs(results[1], 1)[0], /must not start or end with spaces/);
  assert.match(errs(results[4], 1)[0], /<levle>/);
});

// ---- DB23: doom.witness (a fight or shot a bystander saw) ----
const witnessCase = () => {
  const j = clone();
  j.doom.sources.seen_fight = { amount: 1, repeat: 1, reason: 'Seen fighting', toast: false }; // DB21: stays under 40
  j.doom.witness = { source: 'seen_fight', line: 'Someone saw that. Word will get around.' };
  return j;
};
test('DB23: a well-formed witness raises no doom issue (no DB12 for its source), and DB21 counts it as client-run', { skip }, () => {
  assert.deepEqual(lint(witnessCase()).filter((s) => /DOOM:/.test(s)), []);
  const big = witnessCase();
  big.doom.sources.seen_fight.amount = 3;
  big.doom.sources.seen_fight.repeat = 3;
  assert.ok(errs(lint(big), 21).length >= 1, 'a seen fight is reported by the browser, so it can cross a mark');
});
test('DB23 refuses a bad witness block', { skip }, () => {
  const cases = [
    ['not an object', (j) => { j.doom.witness = 'seen_fight'; }, 'must be an object'],
    ['undeclared source', (j) => { j.doom.witness.source = 'ghost'; }, 'is not a source'],
    ['no repeat', (j) => { delete j.doom.sources.seen_fight.repeat; }, 'integer `repeat`'],
    ['empty line', (j) => { j.doom.witness.line = ' '; }, 'non-empty string'],
    ['long line', (j) => { j.doom.witness.line = 'x'.repeat(81); }, '80 or fewer'],
    ['unknown key', (j) => { j.doom.witness.who = 'x'; }, 'unknown key'],
    ['fired elsewhere', (j) => { j.rooms.hall.objects[0].triggerOnInteract.push({ type: 'doom_add', source: 'seen_fight' }); }, 'also fired by'],
  ];
  const out = lintAll(cases.map(([, m]) => { const j = witnessCase(); m(j); return j; }));
  cases.forEach(([name, , frag], i) => {
    assert.ok(errs(out[i], 23).some((s) => s.includes(frag)), `${name}: ${JSON.stringify(out[i])}`);
  });
});
