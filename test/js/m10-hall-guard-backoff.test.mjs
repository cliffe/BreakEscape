// m10 server hall guards: "(Back off.)" returns him to patrol; the warning counts after a new sighting.
// PX R6 m3 (m10I): after Back off the guard stayed in sight beside the door, and the sight mapping
// opened hall_*_final ("Floor, now.", fight only) about 30 s later with the player still where they
// stood. Now Back off latches hall_<x>_backed_off, the _final mapping needs it clear, and leaving
// the server hall clears it, so the next sighting after a return is the one that counts.
// The fight route, the first challenge and a reset after a KO (which never set the latch) are unchanged.
// Run with: node test/js/m10-hall-guard-backoff.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const json = readFileSync(join(here, '../../scenarios/m10_full_disclosure/ink/m10_guards.json'), 'utf8');
const scenario = readFileSync(join(here, '../../scenarios/m10_full_disclosure/scenario.json.erb'), 'utf8');

const open = (knot, vars = {}) => {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    return s;
};
const run = (s) => {
    let text = '', tags = [];
    while (s.canContinue) { text += s.Continue(); tags = tags.concat(s.currentTags || []); }
    return { text, tags, choices: s.currentChoices.map((c) => c.text) };
};
const pick = (s, label) => { s.ChooseChoiceIndex(s.currentChoices.findIndex((c) => c.text === label)); return run(s); };
const hostile = (r) => r.tags.some((t) => t.startsWith('hostile'));

// The guard loop in the ERB writes both guards' mappings once, with <%= gid %> / <%= wv %> placeholders.
const mappingLine = (eventPattern, targetKnot) => {
    const line = scenario.split('\n').find((l) => l.includes(eventPattern) && l.includes(targetKnot));
    assert.ok(line, `mapping for ${eventPattern} -> ${targetKnot}`);
    return line;
};
const conditionOf = (line) => line.match(/"condition": "([^"]*)"/)[1];
const finalCondition = (wv) => conditionOf(mappingLine('player_spotted:<%= gid %>', "_final"))
    .replaceAll('<%= wv %>', wv);
// The engine's own condition evaluator (npm-manager.js safeEvaluateCondition): plain === / !== terms joined
// by &&, no ||, no brackets and no method calls (a `.includes(...)` condition is silently false in the game).
const js = join(here, '../../public/break_escape/js');
const tmp = mkdtempSync(join(tmpdir(), 'm10-backoff-'));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(tmp, 'npc-los.mjs'), readFileSync(join(js, 'systems/npc-los.js'), 'utf8'));
writeFileSync(join(tmp, 'talk-busy.mjs'), readFileSync(join(js, 'systems/talk-busy.js'), 'utf8'));
writeFileSync(join(tmp, 'timed-text-hold.mjs'), readFileSync(join(js, 'systems/timed-text-hold.js'), 'utf8'));
writeFileSync(join(tmp, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(tmp, 'npc-manager.mjs'),
    readFileSync(join(js, 'systems/npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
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

const guards = [
    ['hall_a', 'hall_a_warn', '(Back off.)', 'hall_a_warnings'],
    ['hall_b', 'hall_b_warn', '(Back off.)', 'hall_b_warnings'],
];

for (const [wv, warnKnot, label, warnVar] of guards) {
    test(`${wv}: Back off sets the latch and ends the chat without hostility`, () => {
        const s = open(warnKnot);
        run(s);
        const r = pick(s, label);
        assert.ok(r.tags.includes('exit_conversation'));
        assert.ok(!hostile(r));
        assert.equal(s.variablesState[warnVar], 1);
        assert.equal(s.variablesState[`${wv}_backed_off`], true);
    });

    test(`${wv}: with the latch set the _final sighting does not fire`, () => {
        const cond = finalCondition(wv);
        const base = { hall_guards_stood_down: false, [`${wv}_warnings`]: 1, [`${wv}_engaged`]: false };
        assert.equal(holds(cond, { ...base, [`${wv}_backed_off`]: true }), false, 'still in view after Back off');
        assert.equal(holds(cond, { ...base, [`${wv}_backed_off`]: false }), true, 'seen again after leaving the hall');
    });

    test(`${wv}: a reset after a KO (warnings raised, no latch) still reopens at _final`, () => {
        const cond = finalCondition(wv);
        assert.equal(holds(cond, { hall_guards_stood_down: false, [`${wv}_warnings`]: 2, [`${wv}_engaged`]: false, [`${wv}_backed_off`]: false }), true);
    });

    test(`${wv}: the latch is declared in the scenario globals and the ink`, () => {
        assert.match(scenario, new RegExp(`"${wv}_backed_off": false`));
        assert.equal(new Story(json).variablesState[`${wv}_backed_off`], false);
    });

    test(`${wv}: the fight route and the first challenge do not touch the latch`, () => {
        const s = open(warnKnot);
        run(s);
        const r = pick(s, wv === 'hall_a' ? '(Go through him anyway.) (Fight him.)' : '(Go through her anyway.) (Fight her.)');
        assert.ok(hostile(r));
        assert.equal(s.variablesState[`${wv}_backed_off`], false);
        const first = conditionOf(mappingLine('player_spotted:<%= gid %>', 'onceOnly'));
        assert.match(first, new RegExp(`<%= wv %>_warnings === 0`));
        assert.doesNotMatch(first, /backed_off/);
    });
}

test("leaving server_hall clears each guard's latch, as the last mapping in the guard loop", () => {
    const line = mappingLine('"room_exited"', '<%= wv %>_backed_off');
    assert.match(line, /data\.roomId === 'server_hall'/);
    assert.match(line, /"setGlobal": \{ "<%= wv %>_backed_off": false \}/);
    const lines = scenario.split('\n');
    const at = lines.indexOf(line);
    const sight = lines.findIndex((l) => l.includes('player_spotted:<%= gid %>') && l.includes('_final'));
    assert.ok(at > sight, 'appended after the sight mappings (index drift)');
});

// MI1 (PX M on #427): the latch was immunity. A player who backed off and stayed in the hall could walk
// the console row in plain view and neither guard reacted. Two more ways to clear it: a grace period
// (a delayMs mapping on the latch being set, which the engine re-checks and runs in
// npc-manager.js _scheduleDelayedMapping) and touching a console in the hall.
const ROW = ['release_console_controls', 'release_console', 'schedule_terminal', 'hall_console'];
const graceLine = () => mappingLine('global_variable_changed:<%= wv %>_backed_off', '<%= wv %>_backed_off');
// One mapping per console object: the engine's evaluator has no ||, brackets or .includes
const touchLines = () => scenario.split('\n').filter((l) => l.includes('"object_interacted"') && l.includes('<%= wv %>_backed_off'));
const touchLine = () => touchLines().at(-1);
const touchHolds = (data) => touchLines().some((l) => holds(conditionOf(l), {}, data));
const clears = (line) => /"setGlobal": \{ "<%= wv %>_backed_off": false \}/.test(line);
const payload = (objectId, roomId) => ({ objectType: 'x', objectName: 'x', objectId, roomId });

test('grace: the latch clears itself about 15 s after it is set (delayMs mapping on the latch)', () => {
    const line = graceLine();
    assert.ok(clears(line), 'writes the latch back to false');
    assert.equal(Number(line.match(/"delayMs": (\d+)/)[1]), 15000);
    // keyed to the latch being set, not to it clearing
    assert.equal(holds(conditionOf(line), {}, { name: 'x_backed_off', value: true }), true);
    assert.equal(holds(conditionOf(line), {}, { name: 'x_backed_off', value: false }), false);
});

test('grace: appended after the room_exited clear, so existing mapping indexes do not drift', () => {
    const lines = scenario.split('\n');
    assert.ok(lines.indexOf(graceLine()) > lines.indexOf(mappingLine('"room_exited"', '<%= wv %>_backed_off')));
});

test('console touch: a console-row object in server_hall clears the latch; one in another room does not', () => {
    assert.equal(touchLines().length, ROW.length, 'one mapping per console object');
    assert.ok(touchLines().every(clears));
    for (const id of ROW) {
        assert.equal(touchHolds(payload(id, 'server_hall')), true, `${id} in server_hall`);
        assert.equal(touchHolds(payload(id, 'core')), false, `${id} elsewhere`);
    }
    assert.equal(touchHolds(payload('plotting_board', 'server_hall')), false, 'not a console');
    assert.equal(touchHolds(payload('uplink_printer', 'server_hall')), false, 'not a console');
});

test('console touch: appended after the grace row and before the row-11 recall rows', () => {
    const lines = scenario.split('\n');
    const at = lines.indexOf(touchLine());
    assert.ok(at > lines.indexOf(graceLine()));
    const recall = lines.findIndex((l) => l.includes('"conversation_closed:agent_0x99"') && l.includes('zd_guards_recalled'));
    assert.ok(recall > at, 'the recall rows come after it');
});

test('the engine emits object_interacted with the objectId and roomId the console condition reads', () => {
    const src = readFileSync(join(here, '../../public/break_escape/js/systems/interactions.js'), 'utf8');
    const emit = src.slice(src.indexOf("emit('object_interacted'"));
    assert.match(emit.slice(0, 400), /objectId: sprite\.scenarioData\.id/);
    assert.match(emit.slice(0, 400), /roomId: window\.currentPlayerRoom/);
});

for (const wv of ['hall_a', 'hall_b']) {
    test(`${wv}: a sighting after a grace or console clear passes the _final condition`, () => {
        const cond = finalCondition(wv);
        for (const line of [graceLine(), ...touchLines()]) {
            const globalVars = { hall_guards_stood_down: false, [`${wv}_warnings`]: 1, [`${wv}_engaged`]: false, [`${wv}_backed_off`]: true };
            assert.equal(holds(cond, globalVars), false, 'latched');
            assert.ok(clears(line));
            globalVars[`${wv}_backed_off`] = false; // what the mapping's setGlobal writes
            assert.equal(holds(cond, globalVars), true, 'reopens at _final');
        }
    });
}

// MI1 live proof 1: X (or Esc) on a challenge must count as the warning it gave. The first-sight row is
// onceOnly and _final needs warnings above 0, so an uncounted X on the opener ended the challenges for good,
// and an uncounted X on the last warning brought the same line back for ever.
for (const wv of ['hall_a', 'hall_b']) {
    const w = `${wv}_warnings`;
    test(`${wv}: X on the first opener counts one warning; talking on and backing off is still one`, () => {
        const s = open(wv);
        const r = run(s);
        assert.equal(s.variablesState[w], 1, 'counted when the line is shown');
        s.ChooseChoiceIndex(r.choices.length - 1);
        assert.ok(run(s).choices.includes('(Back off.)'), 'Back off still offered');
        assert.ok(!hostile(pick(s, '(Back off.)')));
        assert.equal(s.variablesState[w], 1, 'not counted twice');
    });

    test(`${wv}: X on the last warning counts, so the next sighting is the fight`, () => {
        for (const recalled of [false, true]) {
            const s = open(`${wv}_final`, { [w]: 1, zd_guards_recalled: recalled });
            const r = run(s);
            assert.ok(!hostile(r));
            assert.ok(r.choices.includes('(Hands up. Back off.)'));
            assert.equal(s.variablesState[w], 2, 'counted when the line is shown');
            const next = open(`${wv}_final`, { [w]: 2, zd_guards_recalled: recalled });
            const f = run(next);
            assert.ok(hostile(f));
            assert.deepEqual(f.choices, ['(Stand your ground.) (Fight him.)'.replace('him', wv === 'hall_a' ? 'him' : 'her')]);
        }
    });

    test(`${wv}: backing off the last warning counts it once`, () => {
        const s = open(`${wv}_final`, { [w]: 1 });
        run(s);
        assert.ok(!hostile(pick(s, '(Hands up. Back off.)')));
        assert.equal(s.variablesState[w], 2);
        assert.equal(s.variablesState[`${wv}_backed_off`], true);
    });

    test(`${wv}: with the raid team in the hall no opener counts`, () => {
        for (const [knot, start] of [[wv, 0], [`${wv}_final`, 1]]) {
            const s = open(knot, { [w]: start, hall_team_present: true });
            run(s);
            assert.equal(s.variablesState[w], start);
        }
    });

    test(`${wv}: Back off is still there on a re-tap after one Back off`, () => {
        const s = open(wv, { [w]: 1 });
        const r = run(s);
        s.ChooseChoiceIndex(r.choices.length - 1);
        assert.ok(run(s).choices.includes('(Back off.)'));
    });
}
