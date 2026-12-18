// m10 office-life delta: struck levers, pool gates, credits clauses, room tone, dawn cues.
// Plan: scenarios/m10_full_disclosure/office_life/DELTA_PLAN.md (4.1, 4.2, 6.1 to 6.3, 3.1).
// Renders the real scenario through Ruby (no rails runner), from the repo root so the credits
// copy check in the ERB can reach credits_sections.json.
// Run with: node --test test/js/m10-office-delta.test.mjs

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PLAIN_RUBY_ENV = { ...process.env, RUBYOPT: (process.env.RUBYOPT || '').replace(/-r\S*bundler\/setup\S*/g, '').trim() };
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function render() {
    const r = spawnSync('ruby', ['-I', join(root, 'lib'), '-rjson', '-e',
        `require "break_escape/scenario_binding"; puts BreakEscape::ScenarioBinding.render(File.read(ARGV[0]), {})`,
        join(root, 'scenarios/m10_full_disclosure/scenario.json.erb')], { env: PLAIN_RUBY_ENV, cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return { text: r.stdout, json: JSON.parse(r.stdout) };
}

function findNpc(node, id) {
    if (Array.isArray(node)) { for (const n of node) { const f = findNpc(n, id); if (f) return f; } return null; }
    if (node && typeof node === 'object') {
        if (node.id === id && Array.isArray(node.eventMappings)) return node;
        for (const v of Object.values(node)) { const f = findNpc(v, id); if (f) return f; }
    }
    return null;
}

const { text: RENDERED, json: S } = skip ? { text: '', json: {} } : render();
const CREDITS = JSON.parse(readFileSync(join(root, 'scenarios/m10_full_disclosure/credits_sections.json'), 'utf8'));
const haxFull = skip ? null : findNpc(S, 'agent_0x99');
// m10 call friction appended two conversation_closed:ghost_phone rows after the office-delta rows; these tests look at the list without them.
const hax = skip ? null : { ...haxFull, eventMappings: haxFull.eventMappings.filter((m, i, a) => !(i >= a.length - 4 && (m.eventPattern === 'conversation_closed:ghost_phone' || m.eventPattern === 'conversation_closed:tesseract' || (m.eventPattern === 'global_variable_changed:wren_at_core' && m.skipTask === 'check_the_alibis')))) };
// Blind 1218 appended two more rows after the ghost_phone pair (the Kowalczyk pointer and the alibi-check skip); filtered the same way.
const darren = skip ? null : findNpc(S, 'darren_price');
const sofia = skip ? null : findNpc(S, 'sofia_marchetti');

test('HaX: the last six mappings are the office-delta rows, in order, after ko_power_passed', { skip }, () => {
    const maps = hax.eventMappings;
    const ko = maps.findIndex((m) => m.setGlobal && m.setGlobal.ko_power_passed === true);
    assert.ok(ko >= 0);
    const tail = maps.slice(-6);
    assert.equal(maps.length - 6, ko + 1, 'the six rows follow ko_power_passed directly');
    assert.equal(tail[0].eventPattern, 'npc_attacked:darren_price');
    assert.equal(tail[1].eventPattern, 'npc_attacked:sofia_marchetti');
    assert.equal(tail[2].eventPattern, 'global_variable_changed:fp_darren_struck');
    assert.equal(tail[3].eventPattern, 'global_variable_changed:fp_sofia_struck');
    assert.equal(tail[4].eventPattern, 'npc_hostile_state_changed');
    assert.equal(tail[5].eventPattern, 'npc_hostile_state_changed');
});

test('struck setters are not onceOnly, cooldown 0, guarded by !== true', { skip }, () => {
    const [d, s] = hax.eventMappings.slice(-6, -4);
    assert.deepEqual(d.setGlobal, { fp_darren_struck: true });
    assert.deepEqual(s.setGlobal, { fp_sofia_struck: true });
    for (const m of [d, s]) {
        assert.ok(!m.onceOnly && !m.once, 'no onceOnly');
        assert.equal(m.cooldown, 0);
    }
    assert.equal(d.condition, 'globalVars.fp_darren_struck !== true');
    assert.equal(s.condition, 'globalVars.fp_sofia_struck !== true');
});

test('HaX text rows stay onceOnly, share fp_struck_said, and skip while jammed', { skip }, () => {
    for (const m of hax.eventMappings.slice(-4, -2)) {
        assert.equal(m.onceOnly, true);
        assert.deepEqual(m.setGlobal, { fp_struck_said: true });
        assert.match(m.condition, /value === true/);
        assert.match(m.condition, /!globalVars\.fp_struck_said/);
        assert.match(m.condition, /!globalVars\.hax_jammed/);
        assert.equal(m.sendTimedMessage.skipIfGlobal, 'hax_jammed');
        assert.equal(m.sendTimedMessage.message, 'Darren and Sofia are on our side. Leave them be.');
    }
});

test('clearers match only their own npcId, isHostile false and reset true, and clear only their own global', { skip }, () => {
    const [cd, cs] = hax.eventMappings.slice(-2);
    for (const [m, id, g] of [[cd, 'darren_price', 'fp_darren_struck'], [cs, 'sofia_marchetti', 'fp_sofia_struck']]) {
        assert.ok(m.condition.includes(`data.npcId === '${id}'`));
        assert.ok(m.condition.includes('data.isHostile === false'));
        assert.ok(m.condition.includes('data.reset === true'));
        assert.deepEqual(m.setGlobal, { [g]: false });
        assert.equal(m.cooldown, 0);
        assert.ok(!m.onceOnly);
    }
});

test('struck globals are declared false', { skip }, () => {
    const g = S.globalVariables;
    for (const k of ['fp_darren_struck', 'fp_sofia_struck', 'fp_struck_said']) assert.strictEqual(g[k], false, k);
});

test('both pools are gated on fp_staff_upset and release_fired, same four lines', { skip }, () => {
    for (const npc of [darren, sofia]) {
        const pool = npc.chatter.kettle_fp;
        assert.ok(!Array.isArray(pool), 'object form');
        assert.equal(pool.lines.length, 4);
        assert.deepEqual(pool.requireGlobal, { fp_staff_upset: false, release_fired: false });
    }
    assert.equal(darren.chatter.kettle_fp.lines[0], "Fuel's good for the night. Probably.");
});

test('ex_fp_door_open also waits for release_fired to be false; the other two exchanges are unchanged', { skip }, () => {
    const ex = Object.fromEntries(darren.exchanges.map((e) => [e.knot, e.requireGlobal]));
    assert.deepEqual(ex.ex_fp_door_open, { fp_staff_upset: false, breach_open: true, closing_done: false, release_fired: false });
    assert.ok(!('release_fired' in ex.ex_fp_kettle_on));
    assert.ok(!('release_fired' in ex.ex_fp_radios));
});

test('credits: JSON file and ERB copy agree for all three keys; struck clauses sit in the planned order', { skip }, () => {
    // The ERB raises on a mismatch while rendering from the repo root; assert the content too.
    // The extras sit in the people lists of 'safetynet' and 'safetynet_join'; 'in_memory' (lines) holds neither.
    assert.ok(!JSON.stringify(CREDITS.in_memory).includes('DARREN PRICE'));
    for (const key of ['safetynet', 'safetynet_join']) {
        const find = (name) => CREDITS[key].people.find((s) => s.name === name);
        const d = find('DARREN PRICE');
        const s = find('SOFIA MARCHETTI');
        assert.ok(d && s, `${key}: both extras present`);
        assert.deepEqual(d.clauses.map((c) => c.condition || null), ['globalVars.fp_darren_ko === true', 'globalVars.fp_darren_struck === true', null]);
        assert.equal(d.clauses[1].text, 'Field support. Kept the lights on for the agent who went for him.');
        assert.equal(d.clauses[2].text, 'Field support. Kept the generator running all night.');
        assert.deepEqual(s.clauses.map((c) => c.condition || null), ['globalVars.fp_sofia_ko === true', 'globalVars.fp_sofia_struck === true', 'globalVars.fp_staff_upset === true', null]);
        assert.equal(s.clauses[1].text, 'Welfare. Put the kettle away after the agent went for her.');
        assert.ok(!d.clauses[1].style && !s.clauses[1].style, 'no style on struck clauses');
    }
    assert.ok(RENDERED.includes('Kept the lights on for the agent who went for him.'));
    assert.ok(RENDERED.includes('Put the kettle away after the agent went for her.'));
});

test('no dawn cue left in m10 credits or yard chatter', { skip }, () => {
    assert.ok(!/dawn/i.test(JSON.stringify(CREDITS)));
    assert.ok(!/dawn/i.test(JSON.stringify(darren.chatter)));
    assert.ok(!/dawn/i.test(JSON.stringify(sofia.chatter)));
    assert.ok(!RENDERED.includes('till dawn'));
});

test('room tone maps exactly the server hall and power room to the server profile', { skip }, () => {
    assert.strictEqual(S.roomTone, true);
    assert.deepEqual(S.roomToneTypes, { room_m10_hall: 'server', room_m10_power: 'server' });
});

test('both extras keep the hostile leash', { skip }, () => {
    for (const npc of [darren, sofia]) {
        assert.strictEqual(npc.behavior.hostile.leash, true);
        assert.equal(npc.behavior.hostile.chaseRange, 32);
    }
});

test('ink: upset knots exist, set the quiet flag and exit, and the file declares the global', () => {
    const ink = readFileSync(join(root, 'scenarios/m10_full_disclosure/ink/m10_fp_support.ink'), 'utf8');
    assert.match(ink, /^VAR fp_staff_upset = false$/m);
    assert.match(ink, /=== talk_darren ===\n\{fp_staff_upset and not darren_quiet: -> darren_upset\}/);
    assert.match(ink, /=== talk_sofia ===\n\{fp_staff_upset and not sofia_quiet: -> sofia_upset\}/);
    assert.match(ink, /=== darren_upset ===\nDarren Price: Not now\. I'm keeping my head down till this is over\.\n~ darren_quiet = true\n#exit_conversation\n-> talk_darren/);
    assert.match(ink, /=== sofia_upset ===\nSofia Marchetti: The kettle's away\. Best leave us to it\.\n~ sofia_quiet = true\n#exit_conversation\n-> talk_sofia/);
});
