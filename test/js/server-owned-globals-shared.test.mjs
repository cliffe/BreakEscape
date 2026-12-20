// scripts/server_owned_globals.rb is the one validator-side list of globals a client cannot write
// (the mirror of Game#client_unwritable_global_names). validate_area_attack.rb, validate_network_ops.rb
// and generate_dungeon_graph.rb read it, so pp_disguise (a worn-costume scenario's read-only global),
// doom and lure globals count as server-owned in all of them.
// Run with: bin/test-js test/js/server-owned-globals-shared.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function ruby(body, scenario) {
    const r = rubySync(['-e', `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}\ndata = JSON.parse(STDIN.read)\n${body}`],
        { input: JSON.stringify(scenario), encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const worn = (extra = {}) => ({
    scenario_brief: 'shared server-owned globals fixture',
    startRoom: 'crypt',
    globalVariables: { vest_on: false, plain_flag: false, ward: false },
    rooms: {
        crypt: {
            type: 'room_office', connections: {},
            objects: [{ type: 'notes', name: 'Vest', wearable: { costume: 'vest', global: 'vest_on' } }],
            npcs: [{ id: 'dreamer', npcType: 'person', behavior: { hostile: { startHostile: true, areaAttack: { radius: 2, damage: 10, windUpMs: 1500, cooldownMs: 9000, blockedBy: 'pp_disguise' } } } }]
        }
    },
    ...extra
});

test('the shared list holds pp_disguise only when the scenario has a worn global', { skip }, () => {
    const names = (s) => ruby('puts JSON.generate(scenario_server_owned_globals(data).to_a)', s);
    assert.ok(names(worn()).includes('pp_disguise'));
    assert.ok(names(worn()).includes('vest_on'));
    assert.ok(!names(worn()).includes('plain_flag'));
    const plain = worn();
    delete plain.rooms.crypt.objects;
    assert.ok(!names(plain).includes('pp_disguise'));
});

test('area attack: a ward on pp_disguise is refused as a worn global', { skip }, () => {
    const s = worn();
    s.globalVariables.pp_disguise = false;
    const list = ruby('puts JSON.generate(ValidateAreaAttack.check(data, nil))', s);
    const aa2 = list.filter(m => m.includes('[AA2]'));
    assert.equal(aa2.length, 1, list.join('\n'));
    assert.match(aa2[0], /pp_disguise/);
    assert.match(aa2[0], /worn/);
});

test('area attack: a doom global is read-only too', { skip }, () => {
    const s = worn();
    s.rooms.crypt.objects = [];
    s.globalVariables.doom_level = 0;
    s.doom = { max: 10, thresholds: [] };
    s.rooms.crypt.npcs[0].behavior.hostile.areaAttack.blockedBy = 'doom_level';
    const list = ruby('puts JSON.generate(ValidateAreaAttack.check(data, nil))', s);
    assert.equal(list.filter(m => m.includes('[AA2]')).length, 1, list.join('\n'));
});

test('dungeon graph: a gate passed on pp_disguise is drawn as a server pass, a plain global is not', { skip }, () => {
    const graph = (passGlobal) => {
        const dir = mkdtempSync(join(tmpdir(), 'graph-owned-'));
        try {
            const s = worn();
            s.rooms.crypt.npcs = [{ id: 'guard', npcType: 'person' }];
            s.rooms.crypt.connections = { north: 'vault' };
            s.rooms.crypt.doors = [{ connectedRoom: 'vault', direction: 'north', gate: { openFor: ['guard'], playerMayPassIf: passGlobal } }];
            s.rooms.vault = { type: 'room_office', connections: { south: 'crypt' }, locked: true, lockType: 'key', requires: 'vault_key' };
            s.globalVariables.pp_disguise = false;
            s.rooms.crypt.doors.push({ connectedRoom: 'annex', direction: 'east', gate: { openFor: ['guard'], creditOnPass: { guard: { setGlobal: { door_credit: true } } } } });
            s.globalVariables.door_credit = false;
            s.rooms.annex = { type: 'room_office', connections: { west: 'crypt' } };
            writeFileSync(join(dir, 'scenario.json.erb'), JSON.stringify(s));
            const r = rubySync([join(root, 'scripts/generate_dungeon_graph.rb'), join(dir, 'scenario.json.erb')], { encoding: 'utf8', env });
            assert.equal(r.status, 0, r.stderr);
            const g = JSON.parse(readFileSync(join(dir, 'dungeon_graph.json'), 'utf8'));
            return g.nodes.find(n => n.id === 'door_vault')?.label || '';
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    };
    assert.match(graph('pp_disguise'), /server pass/);
    assert.match(graph('vest_on'), /server pass/);
    assert.doesNotMatch(graph('plain_flag'), /server pass/);
    assert.match(graph('door_credit'), /server pass/, 'a creditOnPass global is server-owned');
});

test('the three consumers keep no server-owned list of their own', { skip }, () => {
    const read = (f) => readFileSync(join(root, 'scripts', f), 'utf8');
    for (const f of ['validate_network_ops.rb', 'validate_area_attack.rb', 'generate_dungeon_graph.rb']) {
        assert.match(read(f), /require_relative 'server_owned_globals'/, f);
        assert.doesNotMatch(read(f), /%w\[se_captures\]/, `${f} must not keep its own literal`);
    }
});
