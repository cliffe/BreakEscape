// Combat slice 7 (Dagon B4): the stands tier's phase add, ded_l_dagon_add, on the rendered eh_lodge ERB. It is hidden until the
// stands tier's phase 2, falls with Dagon through the existing setVisible mapping, and takes no part in deduction.
// Run with: bin/test-js test/js/eh-lodge-dagon-add.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const npcs = Object.values(sc.rooms).flatMap((room) => room.npcs || []);
const ADD = 'ded_l_dagon_add';
const add = npcs.find((n) => n.id === ADD);
const stands = npcs.find((n) => n.id === 'ded_l_manifest_stands');
const triggers = sc.triggers || [];
const namesAdd = (o) => JSON.stringify(o).includes(ADD);

test('the add is hidden, hostile from the start, a slugger, and 4 or more tiles from the tier post', () => {
    assert.ok(add, 'ded_l_dagon_add exists');
    assert.equal(add.behavior.initiallyHidden, true);
    assert.equal(add.behavior.hostile.startHostile, true);
    assert.equal(add.behavior.hostile.fightStyle, 'slugger');
    const d = Math.hypot(add.position.x - stands.position.x, add.position.y - stands.position.y);
    assert.ok(d >= 4, `distance ${d}`);
    assert.ok(Object.values(sc.rooms).some((room) => (room.npcs || []).includes(add) && (room.npcs || []).includes(stands)), 'same room as the stands tier');
});

test('only t_lodge_dagon_add reveals it: once, on the stands tier phase 2, no fed gate', () => {
    const naming = triggers.filter(namesAdd);
    assert.deepEqual(naming.map((t) => t.id), ['t_lodge_dagon_add']);
    const t = naming[0];
    assert.equal(t.on, 'npc_phase:ded_l_manifest_stands:2');
    assert.equal(t.once, true);
    assert.ok(!('condition' in t) && !('where' in t), 'no gate keys: the event needs the stands tier revealed and fought');
    assert.ok(t.actions.every((a) => !('condition' in a)), 'no per-action gate either');
    assert.deepEqual(t.actions.map((a) => [a.type, a.npcs]), [['reveal_hostiles', [ADD]]]);
});

test('the add is named by no other trigger, deduction rule, outcome list or other NPC', () => {
    assert.ok(!triggers.some((t) => /^t_lodge_stage_deep/.test(t.id) && namesAdd(t)));
    assert.ok(!namesAdd(sc.social), 'deduction block does not name it');
    const others = JSON.stringify(Object.values(sc.rooms).flatMap((room) => (room.npcs || []).filter((n) => n.id !== ADD)));
    assert.ok(!others.includes(ADD), 'no other NPC names it');
    assert.ok(!JSON.stringify(sc.doom || {}).includes(ADD));
});

test('its only mapping is the setVisible collapse on lodge_dreamer_down with data.value === true, and no onceOnly key', () => {
    assert.equal(add.eventMappings.length, 1);
    const m = add.eventMappings[0];
    assert.equal(m.eventPattern, 'global_variable_changed:lodge_dreamer_down');
    assert.equal(m.condition, 'data.value === true');
    assert.equal(m.setVisible, false);
    assert.ok(!('onceOnly' in m) && !('once' in m));
    assert.equal(add.behavior.eventMappings, undefined);
});

test('lodge_ko_dagon_add is declared, is its KO global, and nothing reads it', () => {
    assert.equal(add.globalVarOnKO, 'lodge_ko_dagon_add');
    assert.equal(sc.globalVariables.lodge_ko_dagon_add, false);
    const text = r.stdout;
    const uses = text.split('lodge_ko_dagon_add').length - 1;
    assert.equal(uses, 2, 'only the declaration and the add\'s own globalVarOnKO (read by nothing)');
});

test('stands tier: the phase 2 entry exists, so the trigger can fire', () => {
    assert.equal(stands.behavior.hostile.phases[0].atHPFraction, 0.66);
});

// ---- the real mapping handler: the collapse hides a revealed add ------------------------------------------------------
const sys = join(root, 'public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'eh-lodge-dagon-add-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(sys, '../utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'), readFileSync(join(sys, 'npc-manager.js'), 'utf8')
    .replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'").replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

function fireCollapse(value) {
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set(ADD, { id: ADD, npcType: 'person', currentKnot: 'start', displayName: 'A deep one', roomId: 'lodge_undercroft' });
    const calls = [];
    window.npcBehaviorManager = { setNPCVisible: (id, v) => calls.push([id, v]) };
    const mapping = add.eventMappings[0];
    const config = m._buildMappingConfig(mapping, 0);
    m._handleEventMapping(ADD, mapping.eventPattern, config, { name: 'lodge_dreamer_down', value });
    delete window.npcBehaviorManager;
    return calls;
}

test('real handler: lodge_dreamer_down true hides the add every time it fires; false does nothing', () => {
    assert.deepEqual(fireCollapse(true), [[ADD, false]]);
    assert.deepEqual(fireCollapse(true), [[ADD, false]], 'not once-only: a second fire (after a Restart) hides it again');
    assert.deepEqual(fireCollapse(false), []);
});
