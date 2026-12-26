// m08 office-life delta (office_life/DELTA_PLAN.md): leashes on the story and witness fighters,
// the five bystander hostile latches, HaX's last fourteen mappings, the struck credits lines and
// the analyst's upset knot. Renders the real scenario ERB.
// Run with: node --test test/js/m08-office-delta.test.mjs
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

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const scenario = skip ? null : render();
const walk = (o, fn, path = '') => {
    if (Array.isArray(o)) o.forEach((v, i) => walk(v, fn, `${path}[${i}]`));
    else if (o && typeof o === 'object') { fn(o, path); for (const [k, v] of Object.entries(o)) walk(v, fn, `${path}.${k}`); }
};
const all = (pred) => { const out = []; walk(scenario, (o, p) => { if (pred(o)) out.push({ o, p }); }); return out; };
const npc = (id) => all((o) => o.id === id && o.npcType)[0].o;

const LEASHED = ['director_netherton', 'agent_vector', 'background_analyst', 'agent_phantom', 'agent_nightshade',
    'background_agent', 'receptionist_ai', 'agent_0x99_person'];
const LATCHES = [['julian_sallow', 'julian_hostile'], ['agnieszka_duda', 'agnieszka_hostile'],
    ['background_analyst', 'analyst_hostile'], ['receptionist_ai', 'athena_hostile'], ['agent_0x99_person', 'hax_hostile']];

test('eight story and witness fighters are leashed; the confrontation is not', { skip }, () => {
    for (const id of LEASHED) assert.equal(npc(id).behavior?.hostile?.leash, true, id);
    assert.notEqual(npc('nightshade_confrontation').behavior?.hostile?.leash, true);
});

test('Vector and the analyst chase 96 px at most; ATHENA and HaX keep aggroDistance 1', { skip }, () => {
    assert.equal(npc('agent_vector').behavior.hostile.chaseRange, 96);
    assert.equal(npc('background_analyst').behavior.hostile.chaseRange, 96);
    assert.equal(npc('receptionist_ai').behavior.hostile.aggroDistance, 1);
    assert.equal(npc('agent_0x99_person').behavior.hostile.aggroDistance, 1);
});

test('the five bystander latches are declared false', { skip }, () => {
    for (const [, latch] of LATCHES) assert.equal(scenario.globalVariables[latch], false, latch);
});

const hax = () => npc('agent_0x99').eventMappings;
// The USB-decode texts (m08-friction), the two blind-fix texts, the five PX fix 1 texts, the two PX R1 n4 next-step texts and the three PX R2 mappings sit after the delta block, and the twelve PX lift texts sit after those.
// The five m08 fixes v2 mappings (m08-locker-cost pins them) and the seven v3 texts are last of all.
const tail = () => hax().slice(-61, -47);

test('HaX last fourteen mappings: ten latches, two watch texts, two setters, in order', { skip }, () => {
    const t = tail();
    assert.equal(t.length, 14);
    LATCHES.forEach(([id, latch], i) => {
        const set = t[i * 2];
        const clear = t[i * 2 + 1];
        assert.equal(set.eventPattern, 'npc_hostile_state_changed');
        assert.equal(set.condition, `data.npcId === '${id}' && data.isHostile === true`);
        assert.deepEqual(set.setGlobal, { [latch]: true });
        assert.equal(set.cooldown, 0);
        assert.equal(set.onceOnly, undefined, `${latch} setter is not onceOnly`);
        assert.equal(clear.eventPattern, 'npc_hostile_state_changed');
        assert.equal(clear.condition, `data.npcId === '${id}' && data.isHostile === false && data.reset === true`);
        assert.deepEqual(clear.setGlobal, { [latch]: false });
        assert.equal(clear.cooldown, 0);
    });
    for (const [i, id, other] of [[10, 'julian_sallow', 'agnieszka_hostile'], [11, 'agnieszka_duda', 'julian_hostile']]) {
        const m = t[i];
        assert.equal(m.eventPattern, 'npc_hostile_state_changed');
        assert.equal(m.onceOnly, true);
        assert.ok(m.condition.includes(`data.npcId === '${id}'`));
        assert.ok(m.condition.includes(`globalVars.${other} !== true`));
        assert.ok(!m.condition.includes('||') && !m.condition.includes('('), 'only &&-joined terms');
        assert.match(m.sendTimedMessage.message, /night watch/);
    }
    assert.equal(t[10].sendTimedMessage.message, t[11].sendTimedMessage.message);
    assert.equal(t[12].eventPattern, 'global_variable_changed:vector_hostile');
    assert.equal(t[13].eventPattern, 'global_variable_changed:analyst_hostile');
    for (const m of [t[12], t[13]]) {
        assert.equal(m.condition, 'value === true');
        assert.equal(m.onceOnly, true);
        assert.deepEqual(m.setGlobal, { ops_watch_upset: true });
    }
});

test('the new mappings are HaX last entries, after the locker-breach mapping', { skip }, () => {
    const m = hax();
    const lockerIdx = m.findIndex((x) => x.eventPattern === 'global_variable_changed:locker_breach_logged');
    assert.equal(lockerIdx, m.length - 62);
});

const credits = () => all((o) => typeof o.text === 'string' && typeof o.condition === 'string' && /_hostile/.test(o.condition)).map(({ o }) => o);

test('the five struck credits lines are present with their conditions', { skip }, () => {
    const watch = credits().filter((c) => c.text === 'THE NIGHT WATCH: Struck on duty, and left standing.');
    // The credits array is reachable from more than one place in the rendered scenario: compare the distinct set.
    assert.deepEqual([...new Set(watch.map((c) => c.condition))], [
        'globalVars.julian_hostile && !globalVars.julian_ko && !globalVars.agnieszka_ko',
        'globalVars.agnieszka_hostile && !globalVars.julian_hostile && !globalVars.julian_ko && !globalVars.agnieszka_ko']);
    for (const c of credits()) assert.ok(!/\|\||[()]/.test(c.condition), `route harness is &&-only: ${c.condition}`);
    const byText = Object.fromEntries(credits().map((c) => [c.text, c.condition]));
    assert.equal(byText['A JUNIOR ANALYST: Struck at her desk, and left standing.'], 'globalVars.analyst_hostile && !globalVars.analyst_ko');
    assert.equal(byText['AN OFF-DUTY AGENT: Struck in the break room, and left standing. A witness, not a suspect.'],
        'globalVars.offduty_agent_hostile && !globalVars.offduty_agent_ko');
    assert.equal(byText['ATHENA: Her reception avatar, struck. She logged it.'], 'globalVars.athena_hostile && !globalVars.athena_ko');
    assert.equal(byText['AGENT HAX: Struck by her own agent in the break room.'], 'globalVars.hax_hostile && !globalVars.hax_ko');
});

test('the analyst ink compiles with the upset knot and the guard at the top of start', { skip }, () => {
    const json = JSON.parse(readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_background_analyst.json'), 'utf8'));
    const knots = json.root[2];
    assert.ok(knots.upset, 'upset knot');
    assert.ok(knots.hub && knots.start);
    assert.ok(JSON.stringify(json.root[2].start).includes('ops_watch_upset'), 'start reads ops_watch_upset');
    assert.ok(JSON.stringify(knots.hub).includes('ops_watch_upset'), 'hub guard');
    assert.ok(JSON.stringify(knots.upset).includes('exit_conversation'));
    assert.ok(JSON.stringify(json).includes('"VAR=","ops_watch_upset"') || JSON.stringify(json.root[2].global_decl || json.root).includes('ops_watch_upset'));
    const src = readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_background_analyst.ink'), 'utf8');
    assert.match(src, /VAR ops_watch_upset = false/);
    assert.ok(src.indexOf('ops_watch_upset:') < src.indexOf('{ met: -> hub }'), 'guard before the met check');
});
