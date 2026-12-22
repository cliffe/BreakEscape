// scripts/validate_social/triggers.rb: the scenario `triggers` lints (DL16) and the triggerOnInteract grant lints
// DL25 and DL26 (deduction plan 5.10, 5.13, 8). The fixture test/js/fixtures/social_triggers/good/ has a top-level
// triggers array, a locked container holding the evidence, a forensic_data_platform object and a takeable notes item,
// and no `social` block. The lints are called in-process through ValidateSocial.check; the exit-status cases run the
// CLI (--no-graph --skip-ink --no-lint) on a temp copy.
// Run with: bundle exec node --test test/js/validator-social-triggers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const good = JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_triggers/good/scenario.json.erb'), 'utf8'));
const goodMission = readFileSync(join(root, 'test/js/fixtures/social_triggers/good/mission.json'), 'utf8');
const table = JSON.parse(readFileSync(join(root, 'scripts/action_key_table.json'), 'utf8')).actions;
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
  test('ruby is available (required under CI)', () => {
    assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
  });
}

const clone = () => structuredClone(good);

// ValidateSocial.check on several scenario objects in one Ruby process; repoRoot is where ink is looked up.
function lintAll(list, repoRoot = root) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    out = JSON.parse($stdin.read).map { |j| ValidateSocial.check(j, repo_root: ${JSON.stringify(repoRoot)}, valid_item_types: nil) }
    puts JSON.generate(out)`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(list), maxBuffer: 64 << 20 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const lint = (j, repoRoot) => lintAll([j], repoRoot)[0];
const rule = (s) => Number((s.match(/: DL(\d+): /) || [])[1]);
const only = (issues, n) => issues.filter((s) => rule(s) === n);

test('the clean fixture raises no issue of any kind', { skip }, () => {
  assert.deepEqual(lint(good), []);
});

test('a scenario with no triggers key and no clue grants gives no issue (nothing changes for the corpus)', { skip }, () => {
  const j = clone();
  delete j.triggers;
  j.rooms.office.objects = j.rooms.office.objects.filter((o) => !o.triggerOnInteract);
  assert.deepEqual(lint(j), []);
});

// ---- DL16 -------------------------------------------------------------------------------------------------------

const withTrigger = (mutate) => { const j = clone(); mutate(j.triggers); return j; };

test('DL16: shape errors, each one change from the clean fixture', { skip }, () => {
  const cases = [
    ['a misspelled action type', (t) => { t[0].actions[0].type = 'grant_fact_all'; }, "trigger 't_badge_log' action type 'grant_fact_all' is unknown"],
    ['a duplicate id', (t) => { t[1].id = 't_badge_log'; }, "trigger id 't_badge_log' is used more than once"],
    ['an empty id', (t) => { t[0].id = ''; }, 'has no id'],
    ['no on', (t) => { delete t[0].on; }, 'has no `on` event name'],
    ['an empty on', (t) => { t[0].on = ' '; }, 'has no `on` event name'],
    ['no actions', (t) => { t[0].actions = []; }, 'needs `actions`, a non-empty array'],
    ['where holding an object', (t) => { t[0].where = { value: { a: 1 } }; }, '`where.value` must be a string, number'],
    ['where not an object', (t) => { t[0].where = 'x'; }, '`where` must be an object'],
    ['a condition outside the grammar', (t) => { t[0].condition = 'globalVars.a && (globalVars.b)'; }, 'condition has a term the engine cannot read'],
    ['an empty condition term', (t) => { t[0].condition = 'globalVars.a &&'; }, 'condition has an empty term'],
    ['at on a trigger action (not allowed here)', (t) => { t[0].actions[0].at = 'verdict'; }, "unknown key(s): at"],
    ['cost on a trigger action (not allowed here)', (t) => { t[0].actions[1].cost = true; }, "unknown key(s): cost"],
    ['a missing required key', (t) => { delete t[0].actions[0].fact; }, "missing required key 'fact'"],
    ['an unknown key on an action', (t) => { t[0].actions[0].room = 'lab'; }, "unknown key(s): room"],
    ['an unknown key on the trigger', (t) => { t[0].repeat = 2; }, "unknown key 'repeat'"],
    ['once not a boolean', (t) => { t[0].once = 'no'; }, '`once` must be true or false'],
    ['an unknown type inside onConfirm', (t) => { t[3].actions[0].onConfirm[0].type = 'grant_fact_all'; }, "action type 'grant_fact_all' is unknown"],
    ['a bad key inside onConfirm', (t) => { t[3].actions[0].onConfirm[0].room = 'x'; }, 'unknown key(s): room'],
  ];
  const results = lintAll(cases.map(([, m]) => withTrigger(m)));
  cases.forEach(([name, , needle], i) => {
    const hits = only(results[i], 16).filter((s) => s.startsWith('❌ ERROR: TRIGGERS: DL16: '));
    assert.ok(hits.some((s) => s.includes(needle)), `${name}: no DL16 error naming "${needle}"\n${results[i].join('\n')}`);
    assert.deepEqual(results[i].filter((s) => rule(s) !== 16), [], `${name}: a non-DL16 issue fired`);
  });
});

test('DL16: known types come from scripts/action_key_table.json, with no list of its own', { skip }, () => {
  const types = Object.keys(table);
  const acts = types.map((type) => {
    const a = { type };
    for (const k of table[type].required) a[k] = type === 'confirm_action' ? 'x' : (k === 'facts' || k === 'npcs' ? ['x'] : 'x');
    return a;
  });
  const j = clone();
  j.triggers = acts.map((a, i) => ({ id: `t${i}`, on: 'x', actions: [a] }));
  const unknown = lint(j).filter((s) => /is unknown|missing required key/.test(s));
  assert.deepEqual(unknown, [], 'every type in the table is accepted with its required keys');
  // a table type the plan never names, and a type the table lacks
  const j2 = clone();
  j2.triggers = [
    { id: 'a', on: 'x', actions: [{ type: 'add_capture', capture: { id: 'c' } }, { type: 'remove_item', item: 'k' }] },
    { id: 'b', on: 'x', actions: [{ type: 'not_in_the_table' }] },
  ];
  const issues = lint(j2);
  assert.ok(types.includes('add_capture') && types.includes('remove_item'));
  assert.equal(issues.filter((s) => /action type '/.test(s)).length, 1, issues.join('\n'));
  assert.match(issues.join('\n'), /trigger 'b' action type 'not_in_the_table' is unknown/);
  // the lint keeps no copy of the vocabulary: no table type appears as a quoted literal in triggers.rb
  const src = readFileSync(join(root, 'scripts/validate_social/triggers.rb'), 'utf8');
  for (const t of ['lighting_dip', 'revoke_card', 'tint_objects', 'show_end_screen', 'start_patrol', 'lose_ally']) {
    assert.ok(!src.includes(`'${t}'`) && !src.includes(`"${t}"`), `${t} is listed in triggers.rb`);
  }
});

test('DL16: warnings for a loop, a pickup event, and a double grant', { skip }, () => {
  const loopSet = withTrigger((t) => {
    t[0].once = false;
    t[0].actions.push({ type: 'set_global', key: 'badge_log_done', value: true });
  });
  const loopWild = withTrigger((t) => {
    t[0].on = 'global_variable_changed:*';
    t[0].once = false;
    t[0].actions = [{ type: 'set_global', key: 'anything', value: true }];
  });
  const pickup = withTrigger((t) => { t[1].once = false; });
  const quietRepeat = withTrigger((t) => { t[0].once = false; }); // sets case_note, not badge_log_done: no loop
  const mapped = clone();
  mapped.rooms.office.npcs = [{ id: 'npc_a', displayName: 'A', npcType: 'phone', phoneId: 'p', eventMappings: [
    { eventPattern: 'global_variable_changed:badge_log_done', actions: [{ type: 'grant_fact', fact: 'f_badge' }] }] }];
  const r = lintAll([loopSet, loopWild, pickup, quietRepeat, mapped]);
  assert.ok(r[0].some((s) => s.startsWith('⚠️ TRIGGERS: DL16: ') && /sets 'badge_log_done'.*can loop/.test(s)), r[0].join('\n'));
  assert.ok(r[1].some((s) => /can loop/.test(s)), r[1].join('\n'));
  assert.ok(r[2].some((s) => s.startsWith('⚠️ TRIGGERS: DL16: ') && /item_picked_up/.test(s)), r[2].join('\n'));
  assert.deepEqual(r[3], []);
  assert.ok(r[4].some((s) => s.startsWith('⚠️ TRIGGERS: DL16: ') && /both grant 'f_badge'/.test(s)), r[4].join('\n'));
  [r[0], r[1], r[2], r[4]].forEach((issues) => assert.ok(issues.every((s) => s.startsWith('⚠️')), issues.join('\n')));
});

test('DL16: a door_unlocked trigger on a room an NPC opens with #unlock_door warns; also listening for door_unlocked_by_npc is quiet', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'trig-door-'));
  try {
    mkdirSync(join(dir, 'ink'));
    writeFileSync(join(dir, 'ink', 'opener.ink'), 'VAR x = 0\n=== start ===\nHere you go. # unlock_door:lab\n-> END\n');
    const j = clone();
    j.rooms.office.npcs = [{ id: 'opener', displayName: 'Opener', npcType: 'phone', phoneId: 'p', storyPath: 'ink/opener.json' }];
    const r = lint(j, dir);
    const hits = r.filter((s) => s.startsWith('⚠️ TRIGGERS: DL16: ') && /listens for door_unlocked on 'lab', which NPC 'opener' opens: also listen for door_unlocked_by_npc/.test(s));
    assert.equal(hits.length, 1, r.join('\n'));
    assert.equal(r.length, 1, r.join('\n'));
    const quiet = clone();
    quiet.rooms.office.npcs = j.rooms.office.npcs;
    quiet.triggers[2].on = 'door_unlocked_by_npc';
    assert.deepEqual(lint(quiet, dir), []);
    assert.deepEqual(lint(clone(), dir), [], 'no NPC opens the room: quiet');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('N1: DL16 door_unlocked warning is quiet when the opener ink line sets the trigger\'s global; still warns when it does not', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'trig-door-n1-'));
  try {
    mkdirSync(join(dir, 'ink'));
    writeFileSync(join(dir, 'ink', 'opener.ink'), 'VAR x = 0\n=== start ===\nHere you go. # unlock_door:lab # set_global:lab_opened:true\n-> END\n');
    const make = (key) => {
      const j = clone();
      j.rooms.office.npcs = [{ id: 'opener', displayName: 'Opener', npcType: 'phone', phoneId: 'p', storyPath: 'ink/opener.json' }];
      j.triggers[2].actions = [{ type: 'set_global', key, value: true }];
      return j;
    };
    assert.deepEqual(lint(make('lab_opened'), dir), [], 'the ink sets the same global: quiet');
    const r = lint(make('other_global'), dir);
    assert.equal(r.filter((s) => /DL16: .*which NPC 'opener' opens/.test(s)).length, 1, r.join('\n'));
    const mixed = make('lab_opened');
    mixed.triggers[2].actions.push({ type: 'hint', title: 'x', message: 'y' });
    assert.equal(lint(mixed, dir).filter((s) => /which NPC 'opener' opens/.test(s)).length, 1, 'another effect would be lost: warns');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- DL25, DL26 -------------------------------------------------------------------------------------------------

const grant = [{ type: 'grant_fact', fact: 'f_hr' }];
const objects = (j) => j.rooms.office.objects;
const byId = (j, id) => objects(j).find((o) => o.id === id);

test('DL25: a grant on triggerOnInteract of a locked object warns; the pickup route in the container is clean', { skip }, () => {
  const bad = clone();
  byId(bad, 'hr_cabinet').triggerOnInteract = grant;
  const badMany = clone();
  byId(badMany, 'hr_cabinet').triggerOnInteract = [{ type: 'grant_facts', facts: ['f_a', 'f_b'] }];
  const [r, r2] = lintAll([bad, badMany]);
  assert.deepEqual(r, ["⚠️ TRIGGERS: DL25: triggerOnInteract on locked 'hr_cabinet' grants 'f_hr' before the lock: put the evidence in contents"]);
  assert.equal(r2.length, 1);
  assert.match(r2[0], /DL25: .*grants 'f_a'/);
  // the clean fixture already holds the evidence in the locked container, granted by the notes item's pickup trigger
  assert.deepEqual(lint(clone()), []);
});

test('DL26: a grant on triggerOnInteract that returns before contents, a minigame or a pickup warns', { skip }, () => {
  const mk = (id) => { const j = clone(); byId(j, id).triggerOnInteract = grant; return j; };
  const unlockedBox = clone();
  const box = byId(unlockedBox, 'hr_cabinet');
  box.locked = false; box.triggerOnInteract = grant;
  const [platform, takeable, box_, plainOk] = lintAll([mk('device_list'), mk('loose_notes'), unlockedBox, clone()]);
  for (const [name, r] of [['forensic_data_platform', platform], ['takeable item', takeable], ['unlocked container', box_]]) {
    assert.equal(r.length, 1, `${name}: ${r.join('\n')}`);
    assert.match(r[0], /^⚠️ TRIGGERS: DL26: triggerOnInteract on '.+' grants 'f_hr' and returns before its contents, minigame or pickup: grant from a trigger on the scene's event$/);
  }
  assert.deepEqual(plainOk, []);
  // the plain object with a grant (wall_chart) is the documented good case: unlocked, not takeable, no contents
  assert.ok(byId(clone(), 'wall_chart').triggerOnInteract);
});

test('DL25 and DL26 also read a nested container item', { skip }, () => {
  const j = clone();
  byId(j, 'hr_cabinet').contents[0].locked = true;
  byId(j, 'hr_cabinet').contents[0].triggerOnInteract = grant;
  const r = lint(j);
  assert.equal(r.length, 1, r.join('\n'));
  assert.match(r[0], /DL25: .*locked 'hr_notes'/);
});

// ---- the CLI ------------------------------------------------------------------------------------------------------

function cli(mutate, ...flags) {
  const dir = mkdtempSync(join(tmpdir(), 'trig-cli-'));
  try {
    const j = clone();
    mutate(j);
    writeFileSync(join(dir, 'scenario.json.erb'), JSON.stringify(j));
    writeFileSync(join(dir, 'mission.json'), goodMission);
    return rubySync([join(root, 'scripts/validate_scenario.rb'), join(dir, 'scenario.json.erb'),
      '--no-graph', '--skip-ink', '--no-lint', ...flags], { encoding: 'utf8', env, cwd: root });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('CLI: a TRIGGERS error exits 1 with and without --strict-social, and the Result line counts it', { skip }, () => {
  const bad = (j) => { j.triggers[0].actions[0].type = 'grant_fact_all'; };
  for (const flags of [[], ['--strict-social']]) {
    const r = cli(bad, ...flags);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /❌ ERROR: TRIGGERS: DL16: trigger 't_badge_log' action type 'grant_fact_all' is unknown/);
    const n = r.stdout.match(/❌ ERROR: TRIGGERS:/g).length;
    assert.match(r.stdout, new RegExp(`Result: ${n} errors`));
  }
});

test('CLI: a clean triggers-only scenario exits 0 with Result: 0 errors and no "not recognized" warning', { skip }, () => {
  for (const flags of [[], ['--strict-social']]) {
    const r = cli(() => {}, ...flags);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /Result: 0 errors/);
    assert.doesNotMatch(r.stdout, /not recognized|TRIGGERS/);
  }
});

test('CLI: a shape error in a trigger is a schema error outside #/social and fails the run', { skip }, () => {
  const r = cli((j) => { j.triggers[0].once = 'yes'; });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /#\/triggers\/0\/once/);
  assert.doesNotMatch(r.stdout, /SOCIAL: schema/);
});

test('CLI: DL25 and DL26 are warnings and never change the exit code', { skip }, () => {
  const r = cli((j) => { byId(j, 'hr_cabinet').triggerOnInteract = grant; }, '--strict-social');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /⚠️ TRIGGERS: DL25: /);
});

// ---- lints review R1 (P10-C2b fixes) ------------------------------------------------------------------------
test('R1 F8: door_unlocked keyed on roomId (the room the door stands in) warns; connectedRoom is quiet', { skip }, () => {
  const byRoom = clone();
  const door = byRoom.triggers.find((t) => t.id === 't_door');
  door.where = { roomId: 'lab' };
  const r = lintAll([byRoom, clone()]);
  assert.ok(r[0].some((s) => s.startsWith('⚠️ TRIGGERS: DL16: ') && /matches door_unlocked on roomId 'lab'.*match connectedRoom/.test(s)), r[0].join('\n'));
  assert.deepEqual(r[1], [], 'the fixture keys t_door on connectedRoom');
});

test('R1 F12: a once: false trigger whose confirm_action sets its own global warns about the loop', { skip }, () => {
  const j = clone();
  const t = j.triggers[0];
  t.once = false;
  t.actions.push({ type: 'confirm_action', text: 'Again?', onConfirm: [{ type: 'set_global', key: t.on.replace('global_variable_changed:', ''), value: true }] });
  const issues = lint(j);
  assert.ok(t.on.startsWith('global_variable_changed:'), t.on);
  assert.ok(issues.some((s) => /can loop/.test(s)), issues.join('\n'));
});

// ---- lints_extra X13 (P10-C2b) ----------------------------------------------------------------------------------
test('X13 DL25: a PIN or password object whose triggerOnInteract grants a deduction cell is an error; else a warning', { skip }, () => {
  // a deduction case marks f_hr as a cell; f_note stays a plain intel fact
  const withCase = (mutate) => {
    const j = clone();
    j.social = { deduction: {}, intelFacts: { f_hr: { deduction: { suspect: 's1', clue: 'c1' } }, f_note: {} } };
    mutate(j);
    return j;
  };
  const cabinet = (fact, lock) => (j) => {
    const o = byId(j, 'hr_cabinet');
    o.triggerOnInteract = [{ type: 'grant_fact', fact }];
    Object.assign(o, lock);
  };
  const cases = [
    withCase(cabinet('f_hr', {})), // pin
    withCase(cabinet('f_hr', { lockType: 'password', requires: 'pw' })),
    withCase(cabinet('f_note', {})), // not a cell
    withCase(cabinet('f_hr', { lockType: 'key', requires: 'k1' })), // not a code lock
    (() => { const j = clone(); cabinet('f_hr', {})(j); return j; })(), // no case: f_hr is no cell
  ];
  const [pin, pw, plain, key, noCase] = lintAll(cases).map((r) => only(r, 25));
  for (const r of [pin, pw]) {
    assert.equal(r.length, 1, r.join('\n'));
    assert.match(r[0], /^❌ ERROR: TRIGGERS: DL25: triggerOnInteract on (pin|password)-locked 'hr_cabinet' grants deduction cell 'f_hr' on the first click/);
  }
  for (const r of [plain, key, noCase]) {
    assert.equal(r.length, 1, r.join('\n'));
    assert.match(r[0], /^⚠️ TRIGGERS: DL25: /);
  }
});

// scenario-triggers.js reads a trigger's condition with evaluateActionCondition, which splits on '||'
// (utils/global-condition.js parseActionCondition), so the generic '||' warning must not fire for it.
test("a top-level trigger's condition may use '||' (no generic '||' warning); a broken one still fails DL16", { skip }, () => {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    j = JSON.parse($stdin.read)
    puts JSON.generate({ 'or' => check_or_in_global_conditions(j), 'limits' => check_engine_limits(j) })`;
  const j = clone();
  j.triggers[0].condition = 'globalVars.a && globalVars.b || !globalVars.c';
  const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(j), maxBuffer: 64 << 20 });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.deepEqual(out.or.filter((s) => s.includes('triggers[')), []);
  assert.deepEqual(out.limits.filter((s) => s.includes('triggers[')), []);
  assert.deepEqual(only(lint(j), 16).filter((s) => s.includes('condition')), []);
  const bad = clone();
  bad.triggers[0].condition = 'globalVars.a ||';
  assert.ok(only(lint(bad), 16).some((s) => /condition has an empty term/.test(s)));
});

// ---- DL48: the meaning of `influence`, `cascade` and `friend` (mistakes-cost plan, slice E) ----------------------

const char = (s, friend, extra = []) => ({
  channels: { person: `${s}_npc` },
  influence: { global: `${s}_influence`, min: -100, max: 100, start: 0, rearmMargin: 10 },
  ...(friend ? { friend } : {}),
  thresholds: [
    { id: 'wary', at: -20, effects: [{ type: 'setGlobal', global: `${s}_wary`, value: true }] },
    { id: 'burned', at: -60, effects: [{ type: 'setGlobal', global: `${s}_burned`, value: true }, ...extra] },
  ],
});
// A clean pair (ada and ben, each the other's friend; Ada's Burned cascades) and one influence trigger that uses
// delta, window, cap and a string once.
function influenceBase() {
  const j = clone();
  for (const s of ['ada', 'ben']) {
    Object.assign(j.globalVariables, { [`${s}_influence`]: 0, [`${s}_wary`]: false, [`${s}_burned`]: false,
      [`${s}_cascade_heard`]: false, [`${s}_caught_n`]: 0, [`${s}_caught_at`]: 0, [`${s}_recovered`]: false });
  }
  j.social = { characters: { ada: char('ada', 'ben', [{ type: 'cascade' }]), ben: char('ben', 'ada') } };
  j.rooms.office.npcs = [...(j.rooms.office.npcs || []), { id: 'ada_npc', needs: {} }, { id: 'ben_npc', needs: {} }];
  j.triggers.push({ id: 't_inf', on: 'global_variable_changed:ada_press', where: { value: true }, once: false,
    actions: [{ type: 'influence', npc: 'ada', delta: -25, reason: 'press', window: 60, cap: 2, once: 'ada_recovered' }] });
  return j;
}
const inf = (mutate) => { const j = influenceBase(); mutate(j); return j; };
const act = (j) => j.triggers.find((t) => t.id === 't_inf').actions[0];
const dl48 = (issues) => only(issues, 48);

test('DL48: the clean pair and its influence trigger raise nothing', { skip }, () => {
  assert.deepEqual(dl48(lint(influenceBase())), []);
});

test('DL48: npc must resolve to a character key or a channel npc id', { skip }, () => {
  const [bad, byKey, byChannel] = lintAll([inf((j) => { act(j).npc = 'adda'; }), influenceBase(), inf((j) => { act(j).npc = 'ada_npc'; })]);
  assert.ok(dl48(bad).some((s) => s.includes("npc 'adda' is not a social.characters entry")), bad.join('\n'));
  assert.deepEqual(dl48(byKey), []);
  assert.deepEqual(dl48(byChannel), []);
});

test('DL48: exactly one of delta and set', { skip }, () => {
  const [both, neither, setOnly] = lintAll([
    inf((j) => { act(j).set = 0; }),
    inf((j) => { delete act(j).delta; }),
    inf((j) => { delete act(j).delta; act(j).set = 0; }),
  ]);
  assert.ok(dl48(both).some((s) => s.includes('exactly one of `delta` and `set` (it has both)')), both.join('\n'));
  assert.ok(dl48(neither).some((s) => s.includes('exactly one of `delta` and `set` (it has neither)')), neither.join('\n'));
  assert.deepEqual(dl48(setOnly), []);
});

test('DL48: `doing` is a short non-empty string, shown only for the "caught" reason', { skip }, () => {
  const [ok, long, empty, notCaught] = lintAll([
    inf((j) => { act(j).reason = 'caught'; act(j).doing = 'picking a lock'; }),
    inf((j) => { act(j).reason = 'caught'; act(j).doing = 'x'.repeat(61); }),
    inf((j) => { act(j).reason = 'caught'; act(j).doing = '  '; }),
    inf((j) => { act(j).doing = 'picking a lock'; }),
  ]);
  assert.deepEqual(dl48(ok), []);
  assert.ok(dl48(long).some((s) => s.includes('over 60 characters')), long.join('\n'));
  assert.ok(dl48(empty).some((s) => s.includes('not a non-empty string')), empty.join('\n'));
  assert.ok(dl48(notCaught).some((s) => s.includes('reason is not "caught"')), notCaught.join('\n'));
});

test('DL48: friend names another character, not itself, not a stranger', { skip }, () => {
  const [stranger, self, ok] = lintAll([
    inf((j) => { j.social.characters.ben.friend = 'nobody'; }),
    inf((j) => { j.social.characters.ben.friend = 'ben'; }),
    inf((j) => { delete j.social.characters.ben.friend; j.social.characters.ada.thresholds[1].effects.pop(); }),
  ]);
  assert.ok(dl48(stranger).some((s) => s.includes("characters.ben.friend 'nobody' is not a social.characters entry")), stranger.join('\n'));
  assert.ok(dl48(self).some((s) => s.includes('characters.ben.friend names the character itself')), self.join('\n'));
  assert.deepEqual(dl48(ok), [], 'no friend at all is fine (Kwame)');
});

test('DL48: once, caught_n, caught_at, cascade_heard and burned must be declared where the engine writes them', { skip }, () => {
  const cases = [
    ['a string once', (j) => { delete j.globalVariables.ada_recovered; }, "'ada_recovered'"],
    ['once true (derived key)', (j) => { act(j).once = true; }, "'ada_once_press'"],
    ['cap', (j) => { delete j.globalVariables.ada_caught_n; }, "'ada_caught_n'"],
    ['window', (j) => { delete j.globalVariables.ada_caught_at; }, "'ada_caught_at'"],
    ['a cascade target', (j) => { delete j.globalVariables.ben_cascade_heard; }, "'ben_cascade_heard'"],
    ['a burned threshold', (j) => { delete j.globalVariables.ben_burned; }, "'ben_burned'"],
  ];
  const results = lintAll([...cases.map(([, m]) => inf(m)), inf((j) => { act(j).once = true; j.globalVariables.ada_once_press = false; })]);
  cases.forEach(([name, , sub], i) => {
    assert.ok(dl48(results[i]).some((s) => s.includes(sub) && s.includes('not declared')), `${name}: ${results[i].join('\n')}`);
  });
  assert.deepEqual(dl48(results[cases.length]), [], 'once true with its derived key declared passes');
});

test('DL48: a cascade needs a friend that is another character', { skip }, () => {
  const [noFriend, ok, kwame] = lintAll([inf((j) => { delete j.social.characters.ada.friend; }), influenceBase(),
    inf((j) => { delete j.social.characters.ben.friend; })]);
  assert.ok(dl48(noFriend).some((s) => s.includes('has a cascade effect but no friend')), noFriend.join('\n'));
  assert.ok(dl48(kwame).some((s) => s.includes("reaches 'ben', which has no `friend` of its own")), 'a friendless target is warned');
  assert.deepEqual(dl48(ok), []);
});

test('DL48: a trigger on an NPC pickup warns when the NPC has no needs or needsHome; "needs": {} clears it', { skip }, () => {
  const pick = (j) => j.triggers.push({ id: 't_pick', on: 'npc_picked_up:*', where: { npcId: 'ada_npc' }, once: false,
    actions: [{ type: 'influence', npc: 'ada', set: 0, reason: 'thaw', once: 'ada_recovered' }] });
  const [bare, withNeeds, home] = lintAll([
    inf((j) => { pick(j); const n = j.rooms.office.npcs.find((x) => x.id === 'ada_npc'); n.interests = { coffee: 1 }; delete n.needs; }),
    inf(pick),
    inf((j) => { pick(j); const n = j.rooms.office.npcs.find((x) => x.id === 'ada_npc'); delete n.needs; n.needsHome = {}; }),
  ]);
  assert.ok(dl48(bare).some((s) => s.includes("relies on 'ada_npc' picking an item up") && s.includes('"needs": {}')), bare.join('\n'));
  assert.deepEqual(dl48(withNeeds), []);
  assert.deepEqual(dl48(home), []);
});

test('DL16: where_matcher? accepts exactly { prefix: non-empty string } and { present: bool }', { skip }, () => {
  const probe = [{ prefix: 'lodge_' }, { prefix: '' }, { prefix: 3 }, { present: true }, { present: false }, { present: 'yes' },
    { prefix: 'a', present: true }, {}, 'text', null, ['prefix']];
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    out = JSON.parse($stdin.read).map { |v| ValidateSocial::Triggers.where_matcher?(v) }
    puts JSON.generate(out)`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(probe) });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), [true, false, false, true, true, false, false, false, false, false, false]);
});

test('DL48: `once: null` and `delta: ""` are absent, as the engine reads them', { skip }, () => {
  const [nullOnce, emptyOnce, emptyDelta, emptySet, emptyBoth] = lintAll([
    inf((j) => { act(j).once = null; }),
    inf((j) => { act(j).once = ''; }),
    inf((j) => { act(j).delta = ''; act(j).set = 0; }),
    inf((j) => { act(j).set = ''; }),
    inf((j) => { act(j).delta = ''; act(j).set = ''; }),
  ]);
  assert.deepEqual(dl48(nullOnce), []);
  assert.deepEqual(dl48(emptyOnce), []);
  assert.deepEqual(dl48(emptyDelta), [], 'delta "" with a set is exactly one of the two');
  assert.deepEqual(dl48(emptySet), [], 'set "" beside a delta is exactly one of the two');
  assert.ok(dl48(emptyBoth).some((s) => s.includes('exactly one of `delta` and `set` (it has neither)')), emptyBoth.join('\n'));
});

test('DL48: the needs warning reads every pickup shape the engine does', { skip }, () => {
  const bare = (j) => { const n = j.rooms.office.npcs.find((x) => x.id === 'ada_npc'); delete n.needs; n.interests = { coffee: 1 }; };
  const trig = (extra) => (j) => { bare(j); j.triggers.push({ id: 't_pick', once: false, actions: [{ type: 'influence', npc: 'ada', set: 0, reason: 'thaw', once: 'ada_recovered' }], ...extra }); };
  const mapping = (cond) => (j) => {
    bare(j);
    j.rooms.office.npcs.find((x) => x.id === 'ben_npc').eventMappings = [{ eventPattern: 'npc_picked_up:*', condition: cond, onceOnly: true, bark: 'Ah.' }];
  };
  const results = lintAll([
    inf(trig({ on: 'npc_picked_up:paper', where: { npcId: 'ada_npc' } })),                       // item suffix, plain id
    inf(trig({ on: 'npc_picked_up:*', where: { npcId: { prefix: 'ada_' } } })),                  // prefix matcher
    inf(trig({ on: 'npc_picked_up:*', where: { npc: 'ada_npc' } })),                             // another key naming the NPC
    inf(trig({ on: 'npc_picked_up:*', where: { itemId: 'paper', npcId: 'ada_npc' } })),          // beside other keys
    inf((j) => { bare(j); j.rooms.office.objects.push({ type: 'notes', id: 'nest', name: 'Nest', triggers: [{ id: 't_nest', on: 'npc_picked_up:*', where: { npcId: 'ada_npc' }, actions: [] }] }); }),
    inf(mapping("data.npcId === 'ada_npc'")),                                                       // an NPC's own eventMapping
    inf(mapping("data.itemId.includes('x')")),                                                      // names no NPC
    inf(trig({ on: 'npc_picked_up:*', where: { npcId: 'ben_npc' } })),                           // a needs NPC
    inf(trig({ on: 'item_picked_up:*', where: { npcId: 'ada_npc' } })),                          // not a pickup by an NPC
    inf(trig({ on: 'npc_picked_up:*', where: { npcId: { prefix: 'zed_' } } })),                  // matches nobody
  ]);
  const warned = (i) => dl48(results[i]).filter((s) => s.includes("relies on 'ada_npc' picking an item up"));
  for (const i of [0, 1, 2, 3, 4, 5]) assert.equal(warned(i).length, 1, `case ${i}: ${results[i].join('\n')}`);
  assert.ok(warned(0)[0].includes("trigger 't_pick'"));
  assert.ok(warned(4)[0].includes("trigger 't_nest'"), 'a trigger nested in an object is read');
  assert.ok(warned(5)[0].includes("eventMapping 'npc_picked_up:*'"));
  for (const i of [6, 7, 8, 9]) assert.deepEqual(warned(i), [], `case ${i}`);
});
