// eh03: the four crew contacts in the player's phone (PHONE_SHIP). Asserts on the rendered scenario,
// through the same BreakEscape::ScenarioBinding the validator and server use. Failure messages name ids only.
// Run with: node test/js/eh-ship-phone-calls.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const mission = join(root, 'scenarios/eh03_dead_reckoning');
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

if (ruby.status !== 0 && process.env.CI) {
    test('ruby is available (required under CI)', () => assert.fail('ruby not found'));
}

const WHO = ['kit', 'luis', 'joan', 'captain'];
const GLOBALS = ['luis_beatrix', 'luis_soup', 'kit_stern_light', 'kit_picks', 'joan_years', 'joan_dials',
    'captain_cabinet', 'captain_sayso'].map(k => `s_phone_${k}`);

let cached;
function scenario() {
    if (cached) return cached;
    const script = `Encoding.default_external = Encoding::UTF_8
      require 'json'
      require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      print BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(mission, 'scenario.json.erb'))}), {})`;
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, LANG: 'C.UTF-8' } });
    // stderr may quote the scenario: report the status only
    assert.equal(r.status, 0, 'the scenario did not render');
    try {
        cached = JSON.parse(r.stdout);
    } catch {
        assert.fail('the rendered scenario is not JSON');
    }
    return cached;
}

const npcs = () => Object.entries(scenario().rooms).flatMap(([room, r]) => (r.npcs || []).map(npc => ({ room, npc })));
const phoneInk = who => readFileSync(join(mission, `ink/s_${who}_phone.ink`), 'utf8');

// Every string stored under `key`, anywhere in the rendered scenario.
function valuesOf(node, key, out = []) {
    if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) {
            if (k === key && typeof v === 'string') out.push(v);
            valuesOf(v, key, out);
        }
    }
    return out;
}

test('the four contacts sit in the start room and match their room records', { skip }, () => {
    const all = npcs();
    for (const who of WHO) {
        const id = `${who}_phone`;
        const found = all.filter(e => e.npc.id === id);
        assert.equal(found.length, 1, `${id}: expected one record`);
        const { room, npc } = found[0];
        assert.ok(room === scenario().startRoom, `${id}: not in the start room`);
        assert.ok(npc.npcType === 'phone' && npc.phoneId === 'player_phone', `${id}: not on the player's phone`);
        assert.ok(npc.inRoom === who, `${id}: inRoom`);
        assert.ok(npc.call && npc.call.knot === `call_${who}`, `${id}: call knot`);
        assert.ok(typeof npc.avatar === 'string' && npc.avatar.length > 0, `${id}: no avatar`);
        const person = all.find(e => e.npc.id === who);
        assert.ok(person, `${who}: no room record`);
        assert.ok(npc.displayName === person.npc.displayName, `${id}: displayName differs from ${who}`);
        assert.ok(npc.voice && person.npc.voice, `${id}: no voice`);
        assert.deepStrictEqual(JSON.stringify(npc.voice) === JSON.stringify(person.npc.voice), true, `${id}: voice differs from ${who}`);
    }
});

test('the player\'s phone lists the four contacts', { skip }, () => {
    const phone = (scenario().startItemsInInventory || []).find(i => i.type === 'phone' && i.phoneId === 'player_phone');
    assert.ok(phone, 'no player_phone');
    for (const who of WHO) assert.ok((phone.npcIds || []).includes(`${who}_phone`), `${who}_phone not listed`);
});

test('the eight phone globals are declared false', { skip }, () => {
    for (const g of GLOBALS) assert.ok(scenario().globalVariables[g] === false, `${g} is not declared false`);
});

test('every #needs_reason in the phone inks has a short string', { skip }, () => {
    for (const who of WHO) {
        const keys = [...phoneInk(who).matchAll(/#needs_reason:([A-Za-z0-9_]+)/g)].map(m => m[1]);
        for (const key of keys) {
            const values = valuesOf(scenario(), key);
            assert.ok(values.length > 0, `s_${who}_phone: ${key} has no string`);
            assert.ok(values.every(v => v.length <= 120), `s_${who}_phone: ${key} is over 120 characters`);
        }
    }
});

test('Joan\'s and the captain\'s phone inks write no note and set no global', () => {
    for (const who of ['joan', 'captain']) {
        const text = phoneInk(who);
        assert.ok(!/#\s*add_note/.test(text), `s_${who}_phone: add_note`);
        assert.ok(!/#\s*set_global/.test(text), `s_${who}_phone: set_global`);
    }
});

test('one text tells the player who is in their phone, fired by s_water_told', { skip }, () => {
    const names = ['Kit', 'Luis', 'Joan', 'captain'];
    const namesAll = text => typeof text === 'string' && names.every(n => new RegExp(`\\b${n}\\b`).test(text));
    const rows = npcs().flatMap(({ npc }) => [
        ...(npc.eventMappings || []).filter(m => namesAll(m.sendTimedMessage && m.sendTimedMessage.message)).map(m => ({ id: npc.id, m })),
        ...(npc.timedMessages || []).filter(m => namesAll(m.message)).map(m => ({ id: npc.id, m }))
    ]);
    assert.equal(rows.length, 1, `expected one row, found ${rows.length} on: ${rows.map(r => r.id).join(', ')}`);
    assert.ok(rows[0].m.eventPattern === 'global_variable_changed:s_water_told', `${rows[0].id}: wrong trigger`);
    assert.ok(rows[0].m.onceOnly === true, `${rows[0].id}: not onceOnly`);
});
