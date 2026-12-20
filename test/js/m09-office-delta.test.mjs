// m09 office-life delta (office_life/DELTA_PLAN.md 4.1, 2.2): a hit on Noor or Old Coyote is recorded, HaX
// sends one text, a Restart clears the record, the credits clause order is KO, told, (Noor) warned, struck,
// default; Noor, Old Coyote and Sorensen are leashed; Tran and Dillard are not.
// Credits run through the repo's own closing-sequence.js with the music-events evaluator (cut out of
// scenario-music-events.js by source text). The scenario is rendered by the validator's ERB renderer.
// Run with: node --test test/js/m09-office-delta.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const s = [console.log, console.warn, console.error]; console.log = console.warn = console.error = () => {}; try { return fn(); } finally { [console.log, console.warn, console.error] = s; } };

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m09_digital_archaeology/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = rubySync(['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));
const G = sc.globalVariables;

globalThis.window = { gameState: { globalVariables: {} } };
const ev = readFileSync(join(js, 'music/scenario-music-events.js'), 'utf8');
const from = ev.indexOf('function evaluateCondition(');
assert.ok(from >= 0, 'evaluateCondition not found in scenario-music-events.js: update the extraction');
const open = ev.indexOf('{', ev.indexOf(')', from));
let depth = 0, to = -1;
for (let i = open; i < ev.length; i++) {
    if (ev[i] === '{') depth++;
    else if (ev[i] === '}' && --depth === 0) { to = i + 1; break; }
}
assert.ok(open > from && to > open, 'could not find the closing brace of evaluateCondition: update the extraction');
const fnSrc = ev.slice(from, to);
const { evaluateCondition } = await import(dataUrl("const TAG = '[test]';\n" + fnSrc + '\nexport { evaluateCondition };'));
const { replayEndingEntry } = await import(dataUrl(readFileSync(join(js, 'music/closing-sequence.js'), 'utf8')));

const END = { debrief_closed: true };
const lines = (g) => {
    const globals = { ...G, ...END, ...g };
    window.gameState.globalVariables = globals;
    const found = quiet(() => replayEndingEntry(sc.music.events, globals, (c, d) => evaluateCondition(c, d)));
    assert.ok(found, 'an ending entry holds');
    return found.sequence.map((l) => l.text);
};
const noorLine = (g) => lines(g).filter((t) => t.startsWith('NOOR HADDAD:'));
const coyoteLine = (g) => lines(g).filter((t) => t.startsWith('CODY OLD COYOTE:'));

const npcs = Object.values(sc.rooms).flatMap((r) => r.npcs || []);
const npc = (id) => npcs.find((n) => n.id === id);
const hax = npc('agent_0x99').eventMappings;
// Evaluate a mapping condition the way the engine does: bare names from the event data plus globalVars.
const holds = (cond, ctx) => !cond || new Function('value', 'data', 'globalVars', `return (${cond});`)(ctx.value, ctx.data || {}, ctx.globalVars || {});

test('leashes: Noor, Old Coyote and Sorensen true; Tran and Dillard have none', () => {
    for (const id of ['noor_haddad', 'old_coyote', 'sorensen']) assert.equal(npc(id).behavior.hostile.leash, true, id);
    for (const id of ['jesse_tran', 'archive_guard']) {
        assert.ok(npc(id), `${id} exists`);
        assert.ok(npc(id).behavior?.hostile, `${id} is a fighter`);
        assert.equal(npc(id).behavior.hostile.leash, undefined, `${id} has no leash`);
    }
});

test('the two globals are declared false', () => {
    assert.equal(G.noor_struck, false);
    assert.equal(G.old_coyote_struck, false);
});

test('HaX: the last six mappings are the 4.1 entries, in order', () => {
    const i = hax.findIndex((m) => m.eventPattern === 'npc_attacked:noor_haddad');
    const six = hax.slice(i, i + 6);
    assert.deepEqual(six.map((m) => m.eventPattern), [
        'npc_attacked:noor_haddad', 'npc_attacked:old_coyote',
        'global_variable_changed:noor_struck', 'global_variable_changed:old_coyote_struck',
        'npc_hostile_state_changed', 'npc_hostile_state_changed']);
    assert.deepEqual(six[0].setGlobal, { noor_struck: true });
    assert.deepEqual(six[1].setGlobal, { old_coyote_struck: true });
    assert.deepEqual(six[4].setGlobal, { noor_struck: false });
    assert.deepEqual(six[5].setGlobal, { old_coyote_struck: false });
    for (const i of [0, 1, 4, 5]) { assert.equal(six[i].cooldown, 0, `row ${i}`); assert.ok(!('onceOnly' in six[i]), `row ${i} has no onceOnly`); }
    for (const i of [2, 3]) {
        assert.equal(six[i].onceOnly, true, `row ${i}`);
        assert.equal(six[i].sendTimedMessage.message, 'Leave the staff alone, 0x00. They only work here.');
        assert.equal(six[i].sendTimedMessage.delay, 2500);
    }
});

test('setters fire only while their global is not already true', () => {
    const i = hax.findIndex((m) => m.eventPattern === 'npc_attacked:noor_haddad');
    const [n, c] = hax.slice(i, i + 2);
    assert.equal(holds(n.condition, { globalVars: { noor_struck: false } }), true);
    assert.equal(holds(n.condition, { globalVars: { noor_struck: true } }), false);
    assert.equal(holds(c.condition, { globalVars: { old_coyote_struck: false } }), true);
    assert.equal(holds(c.condition, { globalVars: { old_coyote_struck: true } }), false);
});

test('one text whoever is hit first; a false write sends none', () => {
    const i = hax.findIndex((m) => m.eventPattern === 'npc_attacked:noor_haddad');
    const [, , tn, tc] = hax.slice(i, i + 6);
    assert.equal(holds(tn.condition, { value: true, globalVars: { noor_struck: true, old_coyote_struck: false } }), true);
    assert.equal(holds(tn.condition, { value: true, globalVars: { noor_struck: true, old_coyote_struck: true } }), false);
    assert.equal(holds(tn.condition, { value: false, globalVars: { noor_struck: false, old_coyote_struck: false } }), false);
    assert.equal(holds(tc.condition, { value: true, globalVars: { old_coyote_struck: true, noor_struck: false } }), true);
    assert.equal(holds(tc.condition, { value: true, globalVars: { old_coyote_struck: true, noor_struck: true } }), false);
    assert.equal(holds(tc.condition, { value: false, globalVars: { old_coyote_struck: false, noor_struck: false } }), false);
});

test('reset rows clear their own global only, for a calm reset of that NPC', () => {
    const i = hax.findIndex((m) => m.eventPattern === 'npc_attacked:noor_haddad');
    const [, , , , rn, rc] = hax.slice(i, i + 6);
    const d = (npcId, isHostile, reset) => ({ data: { npcId, isHostile, reset } });
    assert.equal(holds(rn.condition, d('noor_haddad', false, true)), true);
    assert.equal(holds(rn.condition, d('old_coyote', false, true)), false);
    assert.equal(holds(rn.condition, d('noor_haddad', false, false)), false);
    assert.equal(holds(rn.condition, d('noor_haddad', true, true)), false);
    assert.equal(holds(rc.condition, d('old_coyote', false, true)), true);
    assert.equal(holds(rc.condition, d('noor_haddad', false, true)), false);
    assert.equal(holds(rc.condition, d('old_coyote', false, false)), false);
    assert.equal(holds(rc.condition, d('old_coyote', true, true)), false);
});

test('credits clause order: Noor KO, told, warned, struck, default; Coyote KO, told, struck, default', () => {
    const person = (name) => {
        const found = [];
        const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { if (n.name === name && n.clauses) found.push(n); Object.values(n).forEach(walk); } };
        walk(sc.music.events);
        assert.equal(found.length, 1, `one ${name} person block`);
        return found[0].clauses.map((c) => c.text);
    };
    assert.deepEqual(person('NOOR HADDAD'), [
        'Knocked down at her own desk.', 'A witness in Great Falls.',
        'Warned in October. Held the last box back.', 'Hit at her own desk. Went home anyway.',
        'Went home. Still on a list.']);
    assert.deepEqual(person('CODY OLD COYOTE'), [
        'Knocked down on his round.', 'Sat out the night in his truck.',
        'Hit on his shift. Finished it anyway.', 'Walked his round. Saw nothing.']);
});

test('credits first-match: exactly one Noor line and one Coyote line in every state', () => {
    const WARNED = { m05_found_pipeline_list: true, m05_recruiter_deal_accepted: false };
    const NOOR = {
        ko: 'NOOR HADDAD: Knocked down at her own desk.',
        told: 'NOOR HADDAD: A witness in Great Falls.',
        warned: 'NOOR HADDAD: Warned in October. Held the last box back.',
        struck: 'NOOR HADDAD: Hit at her own desk. Went home anyway.',
        dflt: 'NOOR HADDAD: Went home. Still on a list.',
    };
    const cases = [
        [{}, 'dflt'], [{ noor_struck: true }, 'struck'], [{ noor_struck: true, noor_told: true }, 'told'],
        [{ noor_struck: true, noor_ko: true }, 'ko'], [WARNED, 'warned'], [{ ...WARNED, noor_struck: true }, 'warned'],
        [{ noor_told: true }, 'told'], [{ noor_ko: true }, 'ko'],
    ];
    for (const [g, want] of cases) {
        const r = noorLine(g);
        assert.deepEqual(r, [NOOR[want]], JSON.stringify(g));
    }
    const COY = {
        ko: 'CODY OLD COYOTE: Knocked down on his round.',
        told: 'CODY OLD COYOTE: Sat out the night in his truck.',
        struck: 'CODY OLD COYOTE: Hit on his shift. Finished it anyway.',
        dflt: 'CODY OLD COYOTE: Walked his round. Saw nothing.',
    };
    const ccases = [
        [{}, 'dflt'], [{ old_coyote_struck: true }, 'struck'], [{ old_coyote_struck: true, old_coyote_told: true }, 'told'],
        [{ old_coyote_struck: true, old_coyote_ko: true }, 'ko'], [{ old_coyote_told: true }, 'told'], [{ old_coyote_ko: true }, 'ko'],
    ];
    for (const [g, want] of ccases) assert.deepEqual(coyoteLine(g), [COY[want]], JSON.stringify(g));
});
