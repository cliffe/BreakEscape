// Room preload S4: scripts/validate_room_preload.rb. One positive, one negative and one flag-off case per rule,
// plus a pin that the key lists the validator parses are the ones NPCManager.DORMANCY_KEYS holds.
// Run with: node --test test/js/validator-room-preload.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const PLAIN_RUBY_ENV = { ...process.env, LANG: 'C.UTF-8', RUBYOPT: (process.env.RUBYOPT || '').replace(/-r\S*bundler\/setup\S*/g, '').trim() };
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';

function rubyJson(expr, input) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_room_preload.rb'))}
      data = JSON.parse(STDIN.read)
      puts JSON.generate(${expr})`;
    const r = spawnSync('ruby', ['-e', script], { input: JSON.stringify(input ?? {}), encoding: 'utf8', env: PLAIN_RUBY_ENV });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const issues = scenario => rubyJson('check_room_preload(data)', scenario);
const has = (list, frag) => list.some(s => s.includes(frag));

function scenario(mapping, npcExtra = {}, top = {}) {
    return {
        startRoom: 'lobby',
        roomPreload: true,
        rooms: {
            lobby: { npcs: [{ id: 'greeter', npcType: 'person', eventMappings: [mapping] }] },
            annex: { npcs: [{ id: 'clerk', npcType: 'person', eventMappings: [mapping], ...npcExtra }] }
        },
        ...top
    };
}
const MIXED = { eventPattern: 'door_opened', bark: 'x', emitEvent: { name: 'done' } };

test('DORMANCY_KEYS pin: the validator parses the constant the engine holds', { skip }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dormancy-keys-'));
    const sys = join(root, 'public/break_escape/js/systems');
    writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
    writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
    writeFileSync(join(dir, 'npc-manager.mjs'),
        readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'")
            .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
    for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
    globalThis.window = { gameState: { globalVariables: {} } };
    const anything = () => new Proxy(function () {}, {
        get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
        apply: () => anything(), construct: () => anything()
    });
    globalThis.AudioContext = function () { return anything(); };
    globalThis.Audio = function () { return anything(); };
    const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
    const parsed = rubyJson('ValidateRoomPreload.dormancy_keys');
    assert.deepEqual(parsed, JSON.parse(JSON.stringify(NPCManager.DORMANCY_KEYS)));
});

test('mixed mapping: ERROR for a previewable NPC, with the NPC and mapping named', { skip }, () => {
    const out = issues(scenario(MIXED));
    assert.ok(has(out, '❌ ERROR: [room_preload_mixed_mapping] NPC \'clerk\''), out.join('\n'));
    assert.ok(has(out, 'eventMappings[0]'));
    assert.ok(!has(out, "NPC 'greeter'"), 'the start room is not previewed');
});

test('mixed mapping: silent for state-only, idempotent partner, phone NPC, runWhilePreviewed', { skip }, () => {
    assert.ok(!has(issues(scenario({ eventPattern: 'e', emitEvent: { name: 'x' } })), 'room_preload_mixed_mapping'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e', bark: 'x', setGlobal: { a: true } })), 'room_preload_mixed_mapping'));
    assert.ok(!has(issues(scenario(MIXED, { npcType: 'phone' })), 'room_preload_mixed_mapping'));
    assert.ok(!has(issues(scenario(MIXED, { runWhilePreviewed: true })), 'room_preload_mixed_mapping'));
    assert.ok(!has(issues(scenario(MIXED, {}, { runWhilePreviewed: true })), 'room_preload_mixed_mapping'));
});

test('mixed mapping: targetKnot counts as agency', { skip }, () => {
    const out = issues(scenario({ eventPattern: 'e', targetKnot: 'k', needs: { set: {} } }));
    assert.ok(has(out, 'room_preload_mixed_mapping'));
});

test('self condition: WARNING when the condition reads a global the mapping sets', { skip }, () => {
    const out = issues(scenario({ eventPattern: 'e', bark: 'x', condition: '!globalVars.seen', setGlobal: { seen: true } }));
    assert.ok(has(out, '⚠️ WARNING: [room_preload_self_condition] NPC \'clerk\''), out.join('\n'));
    assert.ok(!has(out, 'room_preload_mixed_mapping'));
});

test('self condition: silent for a different global or no agency half', { skip }, () => {
    assert.ok(!has(issues(scenario({ eventPattern: 'e', bark: 'x', condition: 'globalVars.a', setGlobal: { b: true } })), 'room_preload_self_condition'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e', condition: '!globalVars.seen', setGlobal: { seen: true } })), 'room_preload_self_condition'));
});

test('delay gate state: WARNING for delayMs + whenPerceivable + a state key', { skip }, () => {
    const out = issues(scenario({ eventPattern: 'e', delayMs: 3000, whenPerceivable: true, setGlobal: { a: true } }));
    assert.ok(has(out, '⚠️ WARNING: [room_preload_delay_gate_state] NPC \'clerk\''), out.join('\n'));
    assert.ok(has(issues(scenario({ eventPattern: 'e', delayMs: 3000, whenInView: true, unlockDoor: 'annex' })), 'room_preload_delay_gate_state'));
});

test('delay gate state: silent without the gate, without a delay, or with agency only', { skip }, () => {
    assert.ok(!has(issues(scenario({ eventPattern: 'e', delayMs: 3000, setGlobal: { a: true } })), 'room_preload_delay_gate_state'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e', whenPerceivable: true, setGlobal: { a: true } })), 'room_preload_delay_gate_state'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e', delayMs: 3000, whenPerceivable: true, bark: 'x' })), 'room_preload_delay_gate_state'));
});

test('flag shape: ERROR for a non-boolean runWhilePreviewed, silent for a boolean', { skip }, () => {
    const out = issues(scenario({ eventPattern: 'e' }, { runWhilePreviewed: 'yes' }));
    assert.ok(has(out, '❌ ERROR: [room_preload_flag_shape] NPC \'clerk\''), out.join('\n'));
    assert.ok(has(issues(scenario({ eventPattern: 'e' }, {}, { runWhilePreviewed: 1 })), 'room_preload_flag_shape'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e' }, { runWhilePreviewed: false })), 'room_preload_flag_shape'));
});

test('flag off or absent: every rule is silent', { skip }, () => {
    const bad = scenario({ eventPattern: 'e', bark: 'x', emitEvent: {}, condition: 'globalVars.s', setGlobal: { s: 1 }, delayMs: 5, whenInView: true }, { runWhilePreviewed: 'yes' });
    delete bad.roomPreload;
    assert.deepEqual(issues(bad), []);
    bad.roomPreload = false;
    assert.deepEqual(issues(bad), []);
});

test('schema: roomPreload and runWhilePreviewed are booleans', () => {
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    assert.equal(schema.properties.roomPreload.type, 'boolean');
    assert.equal(schema.properties.runWhilePreviewed.type, 'boolean');
    assert.equal(schema.definitions?.npc?.properties?.runWhilePreviewed?.type
        ?? schema.$defs?.npc?.properties?.runWhilePreviewed?.type, 'boolean');
});
