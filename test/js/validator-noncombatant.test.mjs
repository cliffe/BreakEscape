// scripts/validate_scenario.rb check_common_issues: the "nonCombatant" NPC flag. A non-combatant that
// also starts hostile is an ERROR; a non-Boolean value is an ERROR; koImmune beside it is a WARNING
// (redundant). The giveRequires npcKo and koDrop errors are in validator-npc-give-requires.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function check(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_common_issues(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const scenarioWith = (npc) => ({
    scenario_brief: 'x', startRoom: 'ward',
    rooms: { ward: { type: 'room_office', connections: {}, objects: [], npcs: [{ id: 'patient', displayName: 'Patient', npcType: 'person', ...npc }] } }
});
const has = (list, mark, frag) => list.some(s => s.startsWith(mark) && s.includes(frag));

test('a plain nonCombatant NPC raises no nonCombatant issue', { skip }, () => {
    assert.ok(!check(scenarioWith({ nonCombatant: true })).some(s => s.includes('nonCombatant')));
});

test('nonCombatant with behavior.hostile is an ERROR', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: true, behavior: { hostile: true } }));
    assert.ok(has(out, '❌', 'nonCombatant: true and behavior.hostile'), out.join('\n'));
});

test('nonCombatant with a hostile config object is an ERROR', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: true, behavior: { hostile: { maxHP: 20 } } }));
    assert.ok(has(out, '❌', 'nonCombatant: true and behavior.hostile'), out.join('\n'));
});

test('nonCombatant beside koImmune is a WARNING (redundant)', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: true, koImmune: true }));
    assert.ok(has(out, '⚠️', 'koImmune is redundant'), out.join('\n'));
    assert.ok(!has(out, '❌', 'nonCombatant'));
});

test('a non-Boolean nonCombatant is an ERROR', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: 'true' }));
    assert.ok(has(out, '❌', 'nonCombatant must be true or false'), out.join('\n'));
});

test('nonCombatant with globalVarOnKO is an ERROR (it can never fire)', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: true, globalVarOnKO: 'patient_ko' }));
    assert.ok(has(out, '❌', 'globalVarOnKO can never fire'), out.join('\n'));
});

test('taskOnKO and globalVarOnKO on a nonCombatant NPC are ERRORs (R1 M1)', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: true, globalVarOnKO: 'patient_ko', taskOnKO: 't' }));
    assert.ok(has(out, '❌', 'taskOnKO and globalVarOnKO can never fire') || has(out, '❌', 'globalVarOnKO and taskOnKO can never fire'), out.join('\n'));
    assert.ok(!has(out, '⚠️', 'never fires'));
});

function withMapping(pattern, where = 'npc') {
    const s = scenarioWith({ nonCombatant: true });
    const m = [{ eventPattern: pattern, conversationState: 'x' }];
    s.rooms.ward.npcs.push({ id: 'nurse', displayName: 'Nurse', npcType: 'person', ...(where === 'npc' ? { eventMappings: m } : {}) });
    if (where === 'object') s.rooms.ward.objects.push({ type: 'notes', name: 'n', takeable: false, eventMappings: m });
    return s;
}

for (const ev of ['npc_ko', 'npc_attacked', 'npc_shrugged_off']) {
    test(`an eventMapping on ${ev}:<nonCombatant id> is an ERROR (R1 M1)`, { skip }, () => {
        const out = check(withMapping(`${ev}:patient`));
        assert.ok(has(out, '❌', `listens for '${ev}:patient'`), out.join('\n'));
    });
}

for (const pat of ['npc_phase:patient', 'npc_phase:patient:2', 'npc_calmed:patient']) {
    test(`an eventMapping on ${pat} is an ERROR (delta m1)`, { skip }, () => {
        const out = check(withMapping(pat));
        assert.ok(has(out, '❌', `listens for '${pat}'`), out.join('\n'));
        assert.ok(has(out, '❌', 'never in a fight'), out.join('\n'));
    });
}

test('a phase mapping for a combatant NPC raises nothing', { skip }, () => {
    assert.ok(!check(withMapping('npc_phase:nurse:1')).some(s => s.includes('listens for')));
});

test('a Hash-form eventMappings on an NPC is covered (delta t1)', { skip }, () => {
    const s = scenarioWith({ nonCombatant: true });
    s.phoneNPCs = [{ id: 'handler', displayName: 'Handler', npcType: 'phone', eventMappings: { 'npc_ko:patient': { conversationState: 'x' } } }];
    const out = check(s);
    assert.ok(has(out, '❌', "listens for 'npc_ko:patient'"), out.join('\n'));
});

// The engine (npc-manager.js) reads a String config as targetKnot, and copies the singular
// eventMapping key to eventMappings, as an Array or a pattern-to-config Hash.
for (const [name, extra] of [
    ['a String config in a Hash-form eventMappings', { eventMappings: { 'npc_ko:patient': 'some_knot' } }],
    ['a singular eventMapping Hash', { eventMapping: { 'npc_ko:patient': 'some_knot' } }],
    ['a singular eventMapping Array', { eventMapping: [{ eventPattern: 'npc_ko:patient' }] }]
]) {
    for (const npcType of ['person', 'phone']) {
        test(`${name} on a ${npcType} NPC is read, and check_common_issues does not raise`, { skip }, () => {
            const s = scenarioWith({ nonCombatant: true });
            s.rooms.ward.npcs.push({ id: 'nurse', displayName: 'Nurse', npcType, storyPath: 'scenarios/x/p.ink', ...extra });
            const out = check(s);
            assert.equal(out.filter(x => x.includes("listens for 'npc_ko:patient'")).length, 1, out.join('\n'));
        });
    }
}

test('the shape errors still report what the author wrote', { skip }, () => {
    const s = scenarioWith({});
    s.rooms.ward.npcs.push({ id: 'a', npcType: 'person', eventMappings: { 'npc_ko:patient': 'k' } });
    s.rooms.ward.npcs.push({ id: 'b', npcType: 'person', eventMapping: [{ eventPattern: 'npc_ko:patient' }] });
    const out = check(s);
    assert.ok(has(out, '❌', 'eventMappings is not an array'), out.join('\n'));
    assert.ok(has(out, '❌', "uses 'eventMapping' (singular)"), out.join('\n'));
});

test('check_ink_files reports the #hostile tag on a nonCombatant', { skip }, () => {
    const s = scenarioWith({ nonCombatant: true, storyPath: 'scenarios/x/ink/p.ink.json' });
    const bare = '{"inkVersion":21,"root":[["^Go.","\\n",["#","^hostile","/#"],null],"done",null],"listDefs":{}}';
    assert.ok(has(inkIssues(s, bare, 'check_ink_files'), '⚠️', "targets 'patient'"));
});

test('the whole validator reports the nonCombatant ERROR (delta t2)', { skip }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'ncfull-'));
    try {
        const sdir = join(dir, 'test_nc_full');
        mkdirSync(sdir);
        const file = join(sdir, 'scenario.json.erb');
        writeFileSync(file, JSON.stringify({
            scenario_id: 'test_nc_full', scenario_name: 'NC fixture', scenario_brief: 'Fixture.', startRoom: 'ward',
            player: { id: 'player', displayName: 'P', spriteSheet: 'female_office_worker_v2' },
            objectives: [], globalVariables: {},
            rooms: { ward: { type: 'room_office', connections: {}, objects: [], npcs: [
                { id: 'patient', displayName: 'Patient', npcType: 'person', nonCombatant: true },
                { id: 'nurse', displayName: 'Nurse', npcType: 'person', eventMappings: [{ eventPattern: 'npc_calmed:patient', conversationState: 'x' }] }
            ] } }
        }));
        writeFileSync(join(sdir, 'mission.json'), JSON.stringify({ display_name: 'Fixture', description: 'Fixture.', difficulty_level: 1, secgen_scenario: null }));
        const r = rubySync([join(root, 'scripts/validate_scenario.rb'), file, '--no-graph', '--no-lint', '--skip-ink', '--no-known-failures'],
            { env: { ...process.env, LANG: 'C.UTF-8' }, cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 });
        assert.ok(r.stdout.split('\n').some(l => l.includes('❌') && l.includes("listens for 'npc_calmed:patient'")), r.stdout.slice(-2000));
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('an object eventMapping on npc_ko:<nonCombatant id> is an ERROR too', { skip }, () => {
    const out = check(withMapping('npc_ko:patient', 'object'));
    assert.ok(has(out, '❌', "listens for 'npc_ko:patient'"), out.join('\n'));
});

test('a mapping on a combat event for a combatant NPC raises nothing', { skip }, () => {
    const out = check(withMapping('npc_ko:nurse'));
    assert.ok(!out.some(s => s.includes('listens for')), out.join('\n'));
});

test('a social combatHostile effect on a nonCombatant person channel is a WARNING (R1 M1)', { skip }, () => {
    const s = scenarioWith({ nonCombatant: true });
    s.social = { characters: { pat: { channels: { person: 'patient' }, thresholds: [{ id: 'a', at: 10, effects: [{ type: 'combatHostile' }] }] } } };
    const out = check(s);
    assert.ok(has(out, '⚠️', 'combatHostile effect'), out.join('\n'));
    s.social.characters.pat.channels.person = 'nobody';
    assert.ok(!check(s).some(x => x.includes('combatHostile effect')));
});

function inkIssues(scenario, inkJson, fn = 'noncombatant_hostile_tag_issues') {
    const dir = mkdtempSync(join(tmpdir(), 'ncink-'));
    mkdirSync(join(dir, 'scenarios/x/ink'), { recursive: true });
    writeFileSync(join(dir, 'scenarios/x/ink/p.ink.json'), inkJson);
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(${fn}(JSON.parse(STDIN.read), ${JSON.stringify(dir)}))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('a #hostile tag in a nonCombatant NPC\'s own ink is a WARNING', { skip }, () => {
    const s = scenarioWith({ nonCombatant: true, storyPath: 'scenarios/x/ink/p.ink.json' });
    const bare = '{"inkVersion":21,"root":[["^Go.","\\n",["#","^hostile","/#"],null],"done",null],"listDefs":{}}';
    assert.ok(has(inkIssues(s, bare), '⚠️', "targets 'patient'"));
    assert.deepEqual(inkIssues(s, '{"root":[["^Hello","\\n"]]}'), []);
});

test('a #hostile:<id> tag in another NPC\'s ink naming a nonCombatant is a WARNING; a combatant is not', { skip }, () => {
    const s = scenarioWith({ nonCombatant: true });
    s.rooms.ward.npcs.push({ id: 'nurse', npcType: 'person', storyPath: 'scenarios/x/ink/p.ink.json' });
    assert.ok(has(inkIssues(s, '{"root":[[{"#":"hostile:patient"}]]}'), '⚠️', "targets 'patient'"));
    assert.deepEqual(inkIssues(s, '{"root":[[{"#":"hostile:nurse"}]]}'), []);
    assert.deepEqual(inkIssues(s, '{"root":[[{"#":"hostile"}]]}'), []);
});

// keepsTap (tap-pick.js keepsTapNpc): only true is read; anything but a Boolean is a WARNING
test('keepsTap: true or false pass; another value is a WARNING, never an ERROR', { skip }, () => {
    for (const v of [true, false]) {
        const out = check(scenarioWith({ keepsTap: v }));
        assert.ok(!out.some(l => l.includes('keepsTap')), out.join('\n'));
    }
    const out = check(scenarioWith({ keepsTap: 'yes' }));
    assert.ok(has(out, '⚠️', 'keepsTap must be true or false'), out.join('\n'));
    assert.ok(!has(out, '❌', 'keepsTap'), out.join('\n'));
});
