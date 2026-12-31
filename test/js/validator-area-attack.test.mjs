// EP3 review R1 M3: scripts/validate_area_attack.rb (AA1-AA5) on behavior.hostile.areaAttack,
// and the schema's caps (15 per ring, cooldown at least 6000).
// Run with: bin/test-js test/js/validator-area-attack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function check(scenario, withRoot = false) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      data = JSON.parse(STDIN.read)
      puts JSON.generate(ValidateAreaAttack.check(data, ${withRoot ? JSON.stringify(root) : 'nil'}))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const codes = list => list.map(s => (s.match(/\[(AA\d)\]/) || [])[1]).filter(Boolean).sort();

function base(area, extra = {}) {
    return {
        startRoom: 'crypt',
        globalVariables: { ward: false },
        rooms: {
            crypt: {
                type: 'room_office', connections: {},
                npcs: [{ id: 'dreamer', npcType: 'person', ...extra, behavior: { hostile: { startHostile: true, areaAttack: area } } }]
            }
        }
    };
}
const OK = { radius: 2, damage: 10, windUpMs: 1500, cooldownMs: 9000, blockedBy: 'ward' };

test('a clean areaAttack gets no line; no areaAttack gets no line', { skip }, () => {
    assert.deepEqual(check(base(OK)), []);
    const none = base(OK);
    delete none.rooms.crypt.npcs[0].behavior.hostile.areaAttack;
    assert.deepEqual(check(none), []);
});

test('AA1: blockedBy must be a declared global', { skip }, () => {
    const list = check(base({ ...OK, blockedBy: 'no_such_global' }));
    assert.deepEqual(codes(list), ['AA1']);
    assert.ok(list[0].startsWith('❌'));
});

test('AA2: blockedBy must be writable by the client (imported, deduction-owned)', { skip }, () => {
    const imported = base({ ...OK, blockedBy: 'm01_ward' });
    imported.importGlobals = [{ from: 'm01_first_contact', var: 'ward' }];
    const a = check(imported);
    assert.deepEqual(codes(a), ['AA2'], a.join('\n'));
    assert.match(a[0], /imported/);

    const ded = base({ ...OK, blockedBy: 'deduction_solved' });
    ded.globalVariables.deduction_solved = false;
    ded.social = { deduction: { suspects: ['a'] } };
    const b = check(ded);
    assert.deepEqual(codes(b), ['AA2'], b.join('\n'));
    assert.match(b[0], /deduction/);
});

test('AA2: worn, credit and server-owned globals are read-only too', { skip }, () => {
    const worn = base({ ...OK, blockedBy: 'vest_on' });
    worn.globalVariables.vest_on = false;
    worn.rooms.crypt.objects = [{ type: 'notes', name: 'Vest', wearable: { costume: 'vest', global: 'vest_on' } }];
    const a = check(worn);
    assert.deepEqual(codes(a), ['AA2'], a.join('\n'));
    assert.match(a[0], /worn/);

    const credit = base({ ...OK, blockedBy: 'door_passed' });
    credit.globalVariables.door_passed = false;
    credit.rooms.crypt.doors = [{ gate: { creditOnPass: { x: { setGlobal: { door_passed: true } } } } }];
    const b = check(credit);
    assert.deepEqual(codes(b), ['AA2'], b.join('\n'));
    assert.match(b[0], /credit/);

    const server = base({ ...OK, blockedBy: 'se_captures' });
    server.globalVariables.se_captures = false;
    const c = check(server);
    assert.deepEqual(codes(c), ['AA2'], c.join('\n'));
    assert.match(c[0], /server/);
});

test('AA3: on a koImmune NPC', { skip }, () => {
    assert.deepEqual(codes(check(base(OK, { koImmune: true }))), ['AA3']);
});

test('AA4: a wind-up shorter than the walk out of the ring', { skip }, () => {
    const list = check(base({ ...OK, radius: 3, windUpMs: 1000 }));
    assert.deepEqual(codes(list), ['AA4']);
    assert.match(list[0], /1140/);
    const other = { ...OK, radius: 3, windupMs: 1000 };
    delete other.windUpMs;
    assert.deepEqual(codes(check(base(other))), ['AA4'], 'the other spelling too');
});

test('AA5: a ring as wide as the room (needs the tilemaps)', { skip }, () => {
    assert.deepEqual(codes(check(base({ ...OK, radius: 6, windUpMs: 2000 }), true)), ['AA5']);
    assert.deepEqual(codes(check(base({ ...OK, radius: 3 }), true)), [], 'three tiles fits an office');
});

test('schema: damage at most 15, cooldownMs at least 6000, unknown keys refused', () => {
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    const find = (o) => {
        if (!o || typeof o !== 'object') return null;
        if (o.areaAttack?.properties && o.areaAttack.required) return o.areaAttack; // the base areaAttack (the phase patch schema has the same key, with no required list)
        for (const v of Object.values(o)) { const f = find(v); if (f) return f; }
        return null;
    };
    const aa = find(schema);
    assert.equal(aa.properties.damage.maximum, 15);
    assert.equal(aa.properties.cooldownMs.minimum, 6000);
    assert.equal(aa.additionalProperties, false);
    assert.deepEqual(aa.required, ['radius', 'damage']);
});

test('the validator runs the rule', () => {
    const src = readFileSync(join(root, 'scripts/validate_scenario.rb'), 'utf8');
    assert.match(src, /require_relative 'validate_area_attack'/);
    assert.match(src, /run\.call\('ValidateAreaAttack'\) \{ ValidateAreaAttack\.check\(json_data, repo_root\) \}/);
});

test('AA6/AA7 (point 32): cracks only means something on a stomp, and should name an image that exists', { skip }, () => {
    assert.deepEqual(check(base({ ...OK, tell: 'stomp' })), [], 'a stomp without cracks is clean');
    assert.deepEqual(codes(check(base({ ...OK, cracks: 'vfx/stomp_cracks.png' }))), ['AA6']);
    assert.deepEqual(check(base({ ...OK, tell: 'stomp', cracks: 'vfx/stomp_cracks.png' })), [], 'no repo root: no file check');
    const missing = check(base({ ...OK, tell: 'stomp', cracks: 'vfx/no_such_cracks.png' }), true);
    assert.ok(codes(missing).includes('AA7'), missing.join('\n'));
    assert.ok(missing.every(l => l.startsWith('⚠️')), 'a warning, not an error');
});

test('schema (point 32): tell is ring or stomp; cracks is a png path with no ..', () => {
    const schema = readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8');
    assert.match(schema, /"tell": \{"type": "string", "enum": \["ring", "stomp"\]/);
    assert.match(schema, /"cracks": \{"type": "string", "pattern"/);
});

test('AA8: restMs is a number from 0 to 3000', { skip }, () => {
    for (const restMs of [0, 1000, 3000]) assert.deepEqual(check(base({ ...OK, restMs })), [], String(restMs));
    for (const restMs of [-1, 3001, '1000', null]) {
        const list = check(base({ ...OK, restMs }));
        assert.deepEqual(codes(list), ['AA8'], String(restMs));
        assert.ok(list[0].startsWith('❌'));
    }
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    assert.match(JSON.stringify(schema), /"restMs":\{"type":"number","minimum":0,"maximum":3000,/);
});
