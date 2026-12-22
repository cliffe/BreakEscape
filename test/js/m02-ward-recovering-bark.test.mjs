// m02 story slice 6 review M1: Sister Doyle's "First monitors are coming back" bark (the ward_recovering
// mapping) must not fire on the combined route, where HaX and the console say four more hours on paper.
// Uses the real NPCManager condition evaluator (NPCManager._mappingWouldFire), not a re-implementation.
// Run with: node --test test/js/m02-ward-recovering-bark.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const sys = join(root, 'public/break_escape/js/systems');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());

const dir = mkdtempSync(join(tmpdir(), 'm02-ward-bark-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(sys, '../utils/parse-literal.js')).href}'`));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const doyle = Object.values(SC.rooms).flatMap(rm => rm.npcs || []).find(n => n.id === 'ward_nurse');
const mapping = doyle.eventMappings.find(m => m.bark === 'First monitors are coming back. Thank God.');

const fires = (source, extra = {}) => {
    window.gameState.globalVariables = { ward_nurse_ko: false, in_hospital_ward: true, backup_recovery_source: source, ...extra };
    const m = new NPCManager(null, null);
    m.npcs.set(doyle.id, { id: doyle.id, npcType: 'person' });
    return m._mappingWouldFire(doyle.id, 'global_variable_changed:ward_recovering', { ...mapping, handlerIndex: 0, cooldown: 0 }, { value: true, name: 'ward_recovering' }).fire;
};

test('the bark is on Doyle and its condition uses no || or parentheses', () => {
    assert.ok(mapping);
    assert.doesNotMatch(mapping.condition, /\|\||[()]/);
});
test('silent on the combined route', () => assert.equal(fires('combined_recovery'), false));
test('speaks where it spoke before: ransom, free keys, Ghost keys', () => {
    for (const src of ['ransom_payment', 'ghost_keys', 'free_keys', '']) assert.equal(fires(src), true, src);
});
test('still silent when the nurse is down', () => assert.equal(fires('ransom_payment', { ward_nurse_ko: true }), false));
// PX part B: a ward bark plays only while the ward is loaded, so a player in another room never hears it from nowhere
test('silent when the player is off the ward', () => {
    assert.match(mapping.condition, /in_hospital_ward === true/);
    for (const src of ['ransom_payment', 'ghost_keys', 'free_keys', '']) assert.equal(fires(src, { in_hospital_ward: false }), false, src);
});

// R2-M1: Bed 5 (Ms Chen) and Bed 2 (Mrs Hargreaves) had the same ward_recovering bark; both must stay silent on the combined route.
const wardBarks = [
    ['patient_bed5', "Mr Pryce's numbers are back on the screen. Thank God.", 'patient_bed5_ko'],
    ['patient_bed2', '...there\'s me screen. There it is.', 'patient_bed2_ko'],
];
for (const [id, bark, ko] of wardBarks) {
    const npc = Object.values(SC.rooms).flatMap(rm => rm.npcs || []).find(n => n.id === id);
    const mp = npc && npc.eventMappings.find(m => m.bark === bark);
    const firesFor = (source, extra = {}) => {
        window.gameState.globalVariables = { [ko]: false, in_hospital_ward: true, backup_recovery_source: source, ...extra };
        const m = new NPCManager(null, null);
        m.npcs.set(npc.id, { id: npc.id, npcType: 'person' });
        return m._mappingWouldFire(npc.id, 'global_variable_changed:ward_recovering', { ...mp, handlerIndex: 0, cooldown: 0 }, { value: true, name: 'ward_recovering' }).fire;
    };
    test(`${id} ward_recovering bark: rule-clean, silent on combined, speaks elsewhere`, () => {
        assert.ok(mp, `${id} mapping found`);
        assert.doesNotMatch(mp.condition, /\|\||[()]/);
        assert.equal(firesFor('combined_recovery'), false);
        for (const src of ['ransom_payment', 'ghost_keys', 'free_keys', '']) assert.equal(firesFor(src), true, src);
        assert.equal(firesFor('ransom_payment', { [ko]: true }), false);
        assert.equal(firesFor('ransom_payment', { in_hospital_ward: false }), false, 'silent off the ward');
    });
}

// R2 S3-m1: Doyle's Bay B death bark (paid and free-keys routes, 60 s after the restore choice) waits while Ward 3
// is busy with Bed 2's strike; the room_entered catch-up (same bark, already gated) speaks it afterwards.
for (const [flag, label] of [['paid_ransom', 'paid'], ['ghost_keys_used', 'free keys']]) {
    test(`Bay B death bark, ${label}: silent while the strike holds the ward, speaks after`, () => {
        const mp = doyle.eventMappings.find(m => m.eventPattern === 'global_variable_changed:restore_aftermath_shown'
            && m.condition.includes(flag));
        assert.ok(mp);
        const run = (extra) => {
            window.gameState.globalVariables = { ward_nurse_ko: false, in_hospital_ward: true, [flag]: true, ...extra };
            const m = new NPCManager(null, null);
            m.npcs.set(doyle.id, { id: doyle.id, npcType: 'person' });
            return m._mappingWouldFire(doyle.id, 'global_variable_changed:restore_aftermath_shown', { ...mp, handlerIndex: 0, cooldown: 0 }, { value: true, name: 'restore_aftermath_shown' }).fire;
        };
        assert.equal(run({ bed2_ward_busy: true }), false);
        assert.equal(run({ bed2_ward_busy: false }), true);
        assert.equal(run({ bed2_ward_busy: false, in_hospital_ward: false }), false, 'silent off the ward; HaX texts it and the catch-up covers the next entry');
    });
}
