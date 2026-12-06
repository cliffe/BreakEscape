// m02 story slice 6 review M1: Sister Doyle's "First monitors are coming back" bark (the ward_recovering
// mapping) must not fire on the combined route, where HaX and the console say four more hours on paper.
// Uses the real NPCManager condition evaluator (NPCManager._mappingWouldFire), not a re-implementation.
// Run with: node --test test/js/m02-ward-recovering-bark.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const sys = join(root, 'public/break_escape/js/systems');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());

const dir = mkdtempSync(join(tmpdir(), 'm02-ward-bark-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const doyle = Object.values(SC.rooms).flatMap(rm => rm.npcs || []).find(n => n.id === 'ward_nurse');
const mapping = doyle.eventMappings.find(m => m.bark === 'First monitors are coming back. Thank God.');

const fires = (source, extra = {}) => {
    window.gameState.globalVariables = { ward_nurse_ko: false, backup_recovery_source: source, ...extra };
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
