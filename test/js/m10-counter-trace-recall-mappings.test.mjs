// m10 row 11: ENTROPY acts when the second share dies. Killing Zero Day's share at the console sets
// zd_counter_trace (a mapping on agent_0x99); closing that chat (or re-entering the hall after a
// reload) recalls the hall guards: the stand-down is cleared, both resume their patrols, one of them
// barks, and a recalled guard who sees the player opens at its _recalled knot. The conditions are
// run under the engine's own safeEvaluateCondition (npc-manager.js).
// Run with: node test/js/m10-counter-trace-recall-mappings.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');

const script = `require 'json'; require 'erb'
require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
b = BreakEscape::ScenarioBinding.new({}).get_binding
puts ERB.new(File.read(${JSON.stringify(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'))})).result(b)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 28 });
assert.equal(r.status, 0, r.stderr);
const scenario = JSON.parse(r.stdout);

const tmp = mkdtempSync(join(tmpdir(), 'm10-recall-'));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(tmp, 'npc-los.mjs'), readFileSync(join(js, 'systems/npc-los.js'), 'utf8'));
writeFileSync(join(tmp, 'talk-busy.mjs'), readFileSync(join(js, 'systems/talk-busy.js'), 'utf8'));
writeFileSync(join(tmp, 'timed-text-hold.js'), readFileSync(join(js, 'systems/timed-text-hold.js'), 'utf8'));
writeFileSync(join(tmp, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(tmp, 'npc-manager.mjs'),
    readFileSync(join(js, 'systems/npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
globalThis.window = { gameState: { globalVariables: {} } };
const quiet = { ...console };
console.log = console.warn = console.info = () => {};
const { safeEvaluateCondition } = await import(pathToFileURL(join(tmp, 'npc-manager.mjs')).href);
Object.assign(console, quiet);
const holds = (cond, globalVars, data = {}) => {
    globalThis.window = { gameState: { globalVariables: globalVars } };
    console.error = () => {};
    try { return safeEvaluateCondition(cond, data); } finally { console.error = quiet.error; }
};

const npcs = [];
(function walk(node) {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') { if (node.npcType) npcs.push(node); Object.values(node).forEach(walk); }
})(scenario);
const npc = (id) => { const n = npcs.find((x) => x.id === id); assert.ok(n, id); return n; };
const a = npc('hall_guard_a');
const b = npc('hall_guard_b');

test('R11.1 setter: the last mapping on agent_0x99 sets zd_counter_trace on the Zero Day console kill only', () => {
    const m = npc('agent_0x99').eventMappings.at(-1);
    assert.equal(m.eventPattern, 'global_variable_changed:head_start_killed');
    assert.deepEqual(m.setGlobal, { zd_counter_trace: true });
    assert.equal(m.onceOnly, true);
    assert.equal(holds(m.condition, {}, { value: 'zero_day' }), true);
    for (const value of ['ghost', 'trace', '']) assert.equal(holds(m.condition, {}, { value }), false, value);
});

test('R11.2: the schedule terminal shows the banner first once the trace is set', () => {
    const found = [];
    (function walk(node) {
        if (Array.isArray(node)) node.forEach(walk);
        else if (node && typeof node === 'object') { if (node.id === 'schedule_terminal') found.push(node); Object.values(node).forEach(walk); }
    })(scenario);
    const [first] = found[0].observationVariants;
    assert.match(first.value, /COUNTER-TRACE/);
    assert.equal(holds(first.condition, { zd_counter_trace: true }), true);
    assert.equal(holds(first.condition, { zd_counter_trace: false }), false);
});

test('globals are declared false and both guards record their KO', () => {
    for (const g of ['zd_counter_trace', 'zd_guards_recalled', 'zd_recall_heard', 'hall_a_ko', 'hall_b_ko']) assert.equal(scenario.globalVariables[g], false, g);
    assert.equal(a.globalVarOnKO, 'hall_a_ko');
    assert.equal(b.globalVarOnKO, 'hall_b_ko');
});

test('R11.3 state row and twin: on guard A only, once, clear the stand-down and resume both patrols', () => {
    for (const eventPattern of ['conversation_closed:agent_0x99', 'room_entered:server_hall']) {
        const rows = a.eventMappings.filter((m) => m.eventPattern === eventPattern && m.setGlobal?.zd_guards_recalled);
        assert.equal(rows.length, 1, eventPattern);
        const [m] = rows;
        assert.equal(m.onceOnly, true);
        assert.deepEqual(m.setGlobal, { hall_guards_stood_down: false, zd_guards_recalled: true });
        assert.deepEqual(m.actions, ['hall_guard_a', 'hall_guard_b'].map((n) => ({ type: 'resume_patrol', npc: n })));
        assert.equal(holds(m.condition, { zd_counter_trace: true }), true);
        assert.equal(holds(m.condition, { zd_counter_trace: false }), false, 'no counter-trace');
        assert.equal(holds(m.condition, { zd_counter_trace: true, zd_guards_recalled: true }), false, 'already recalled');
        assert.equal(holds(m.condition, { zd_counter_trace: true, closing_done: true }), false, 'after the end');
        assert.equal(b.eventMappings.some((x) => x.setGlobal?.zd_guards_recalled), false, 'not on guard B');
    }
});

const barks = [a, b].flatMap((n) => n.eventMappings
    .filter((m) => m.eventPattern === 'global_variable_changed:zd_guards_recalled')
    .map((m) => ({ ...m, speaker: n.id })));
const speakers = (vars) => barks.filter((m) => holds(m.condition, vars, { value: true })).map((m) => m.speaker);

test('R11.3 bark rows: explicit fields', () => {
    assert.equal(barks.length, 3);
    for (const m of barks) {
        assert.equal(m.onceOnly, true);
        assert.equal(m.cooldown, 0);
        assert.equal(m.barkDelay, 2500);
        assert.equal(m.bark, "Desk says someone's been at the console. Eyes open.");
        assert.equal(holds(m.condition, {}, { value: false }), false);
    }
});

test('R11.3 bark rows: exactly one live, free guard speaks, or nobody', () => {
    assert.deepEqual(speakers({}), ['hall_guard_a'], 'A speaks');
    assert.deepEqual(speakers({ hall_a_ko: true }), ['hall_guard_b'], 'A KO\'d');
    assert.deepEqual(speakers({ hall_a_ko: true, hall_a_engaged: true }), ['hall_guard_b'], 'A KO\'d after turning');
    assert.deepEqual(speakers({ hall_a_engaged: true }), ['hall_guard_b'], 'A engaged');
    assert.deepEqual(speakers({ hall_a_ko: true, hall_b_ko: true }), [], 'both KO\'d');
    assert.deepEqual(speakers({ hall_a_ko: true, hall_b_engaged: true }), [], 'A KO\'d, B engaged');
    assert.deepEqual(speakers({ hall_a_engaged: true, hall_b_ko: true }), [], 'A engaged, B KO\'d');
    assert.deepEqual(speakers({ hall_b_ko: true }), ['hall_guard_a'], 'B KO\'d does not silence A');
    assert.deepEqual(speakers({ closing_done: true }), [], 'after the end');
});

test('R11.3 bark rows: nobody barks the lead-in once a guard has said the desk line', () => {
    for (const vars of [{}, { hall_a_ko: true }, { hall_a_engaged: true }]) {
        assert.deepEqual(speakers({ ...vars, zd_recall_heard: true }), [], JSON.stringify(vars));
    }
});

for (const [n, wv] of [[a, 'hall_a'], [b, 'hall_b']]) {
    test(`R11.4 ${wv}: the recalled sight row is last, once only, and takes over from the first-sight row`, () => {
        // Guard A has one later row, which clears the gallery scene's room flag
        const m = n.eventMappings.filter((x) => !x.setGlobal || !('player_in_gallery' in x.setGlobal)).at(-1);
        assert.equal(m.eventPattern, `player_spotted:${n.id}`);
        assert.equal(m.targetKnot, `${wv}_recalled`);
        assert.equal(m.onceOnly, true);
        assert.equal(m.cooldown, 30000);
        assert.equal(m.delayMs, wv === 'hall_b' ? 4000 : undefined);
        const recalled = { zd_guards_recalled: true, hall_guards_stood_down: false, [`${wv}_warnings`]: 0, [`${wv}_engaged`]: false, [`${wv}_backed_off`]: false };
        assert.equal(holds(m.condition, recalled), true);
        assert.equal(holds(m.condition, { ...recalled, zd_guards_recalled: false }), false);
        for (const [k, v] of [['hall_guards_stood_down', true], [`${wv}_warnings`, 1], [`${wv}_engaged`, true], [`${wv}_backed_off`, true], ['closing_done', true]]) {
            assert.equal(holds(m.condition, { ...recalled, [k]: v }), false, k);
        }
        const first = n.eventMappings.find((x) => x.targetKnot === wv && x.eventPattern.startsWith('player_spotted'));
        assert.equal(holds(first.condition, { hall_guards_stood_down: false, [`${wv}_warnings`]: 0, zd_guards_recalled: false }), true);
        assert.equal(holds(first.condition, { hall_guards_stood_down: false, [`${wv}_warnings`]: 0, zd_guards_recalled: true }), false, 'no two chats');
    });
}
