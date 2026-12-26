// m08 blind friction fixes, round 1 (18 Dec): accusation gating, personnel-print toast, the two new
// HaX mappings, the Director's suite-code note, the choice re-entry line, the debrief HaX option.
// Run with: node test/js/m08-blind-fixes-r1.test.mjs
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m08_the_mole');
const readInk = (n) => readFileSync(join(dir, 'ink', `${n}.json`), 'utf8').replace(/^﻿/, '');
const readSrc = (n) => readFileSync(join(dir, 'ink', `${n}.ink`), 'utf8');

const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(dir, 'scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const scenario = skip ? null : render();
const found = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') { found.push(o); Object.values(o).forEach(walk); }
};
if (scenario) walk(scenario);
const npcs = found.filter((o) => o.npcType && Array.isArray(o.eventMappings));
const hax = () => npcs.find((n) => n.id === 'agent_0x99');

// Run a knot with preset variables; returns { text, choices, tags, story }.
function run(file, knot, vars = {}, picks = []) {
    const s = new Story(readInk(file));
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const text = [];
    const tags = [];
    const step = () => { while (s.canContinue) { text.push(s.Continue().trim()); (s.currentTags || []).forEach((t) => tags.push(t)); } };
    step();
    for (const p of picks) {
        const i = s.currentChoices.findIndex((c) => c.text.includes(p));
        assert.ok(i >= 0, `pick not found: ${p} in [${s.currentChoices.map((c) => c.text).join(' | ')}]`);
        s.ChooseChoiceIndex(i);
        step();
    }
    return { text: text.join('\n'), choices: s.currentChoices.map((c) => c.text), tags, story: s };
}

// ---- finding 4: accusation options need the door audit ----
const SUSPECTS = [['m08_suspect_vector', 'Vector'], ['m08_suspect_phantom', 'Phantom'], ['m08_suspect_nightshade', 'Nightshade']];
const accuseOpt = (name) => (c) => c.startsWith(`I think it's you, ${name}.`);

for (const [file, name] of SUSPECTS) {
    test(`${name}: no accusation option until the door audit is found, then it appears`, () => {
        const before = run(file, 'hub', { found_badge_audit: false });
        assert.ok(!before.choices.some(accuseOpt(name)), before.choices.join(' | '));
        const after = run(file, 'hub', { found_badge_audit: true });
        assert.ok(after.choices.some(accuseOpt(name)), after.choices.join(' | '));
    });
}

test('Vector: a wrong accusation still recovers (apology offered, then the audit beat opens)', () => {
    const r = run('m08_suspect_vector', 'hub', { found_badge_audit: true }, ["I think it's you, Vector"]);
    assert.equal(r.story.variablesState.accused_vector, true);
    assert.ok(r.choices.length > 0, 'accusation does not dead-end');
    assert.ok(r.choices.some((c) => c.startsWith('I was wrong to say that')), r.choices.join(' | '));
    assert.ok(!r.choices.some(accuseOpt('Vector')), 'the accusation is not offered twice');
    const apology = run('m08_suspect_vector', 'hub', { found_badge_audit: true }, ["I think it's you, Vector", 'I was wrong to say that']);
    assert.equal(apology.story.variablesState.apologised, true);
    assert.ok(apology.choices.some((c) => c.includes('door audit has you')), 'audit beat reachable after the apology');
});

test('Phantom and Nightshade: an accusation leaves a way out, not a dead end', () => {
    for (const [file, name] of SUSPECTS.slice(1)) {
        const r = run(file, 'hub', { found_badge_audit: true }, [`I think it's you, ${name}`]);
        assert.equal(r.story.variablesState[`accused_${name.toLowerCase()}`], true, name);
        assert.ok(r.choices.length > 0, `${name} accusation continues`);
    }
});

// ---- finding 2: personnel print ----
test('picking up the personnel printout sets found_personnel_print, once, and a toast says where it went', { skip }, () => {
    assert.equal(scenario.globalVariables.found_personnel_print, false);
    const item = found.find((o) => o.id === 'nightshade_personnel_record');
    assert.deepEqual(item.onPickup, { setVariable: { found_personnel_print: true } });
    const t = scenario.triggers.find((x) => x.id === 't_m08_personnel_print_taken');
    assert.equal(t.on, 'global_variable_changed:found_personnel_print');
    assert.equal(t.once, true);
    assert.deepEqual(t.where, { value: true });
    assert.equal(t.actions.length, 1);
    assert.equal(t.actions[0].type, 'hint');
    assert.match(t.actions[0].message, /personnel printout is in your Notepad/);
});

// ---- findings 3 and 6: the two HaX mappings, on the right events (PX fix 1 appended five, then two PX R1 n4 texts, then three PX R2 mappings, then one PX R3; then twelve PX lift texts, then three audit-read texts; then the five m08 fixes v2 mappings, then the seven v3 texts) ----
test('the two blind-fix HaX mappings sit just before the PX fix 1 tail, on flag4_submitted and found_go_bag', { skip }, () => {
    const [a, b] = hax().eventMappings.slice(-45, -43);
    assert.equal(a.eventPattern, 'global_variable_changed:flag4_submitted');
    assert.equal(a.onceOnly, true);
    assert.equal(a.sendTimedMessage.delay, 7000, 'clear of the 2000 ms flag-4 text');
    assert.match(a.sendTimedMessage.message, /Relay Printout/);
    assert.equal(b.eventPattern, 'global_variable_changed:found_go_bag');
    assert.equal(b.onceOnly, true);
    assert.match(b.condition, /globalVars\.nightshade_tidied === true/);
    assert.match(b.sendTimedMessage.message, /tidied up after you tipped them off/);
    assert.match(b.sendTimedMessage.message, /door audit still decides who/);
});

// ---- finding 5: the lockpick catch toast ----
test('the scenario carries a catchHint naming the way round the watcher', { skip }, () => {
    assert.equal(scenario.catchHint, "He's watching the lockers. He'll report you if you pick one. Use a key instead.");
});

// ---- finding 8: the suite code goes into the Notepad on all three code lines ----
test('the suite code note exists, is held by Netherton, and is given on all three code lines', { skip }, () => {
    const net = found.find((n) => n.npcType && /m08_director_netherton\.json$/.test(n.storyPath || ''));
    const items = (net.itemsHeld || []).filter((i) => i.id === 'interrogation_suite_code_note');
    assert.equal(items.length, 1, 'held by the Director');
    assert.equal(items[0].type, 'notes');
    assert.deepEqual(items[0].onRead, { setVariable: { suite_code_found: true } });
    const src = readSrc('m08_director_netherton');
    const tagged = src.split('\n').filter((l) => l.includes('#give_item:notes:interrogation_suite_code_note'));
    assert.equal(tagged.length, 3);
    assert.equal(tagged.filter((l) => l.includes('{suite_code}')).length, 3, 'every tag sits on a line that speaks the code');
});

test('the repeat-code line gives the note, and asking again is gone once the code is found', () => {
    const r = run('m08_director_netherton', 'repeat_code', { suite_code: 'TEST' });
    assert.match(r.text, /It is in your notes now, Agent\./);
    assert.ok(r.tags.includes('give_item:notes:interrogation_suite_code_note'), r.tags.join(','));
    assert.ok(!r.choices.some((c) => c.includes('suite code again')), 'no repeat option after');
});

// ---- finding 9: choice_entry ----
test('choice_entry: the full warning the first time, the short re-entry line on return', () => {
    const first = run('m08_nightshade_confrontation', 'choice_entry', { choice_seen: false });
    assert.match(first.text, /Once it is entered, the case closes/);
    assert.equal(first.story.variablesState.choice_seen, true);
    const again = run('m08_nightshade_confrontation', 'choice_entry', { choice_seen: true });
    assert.match(again.text, /The disposition screen is waiting, and so is Nightshade/);
    assert.ok(again.text.length < first.text.length, 'short line is shorter than the full warning');
    assert.ok(!/finish it first/.test(again.text), 'the long warning is not repeated');
    assert.ok(again.choices.length >= 2, 'the decision options are still offered');
});

test('both hub "decide" options route through choice_entry', () => {
    const src = readSrc('m08_nightshade_confrontation');
    assert.equal((src.match(/\] -> choice_entry/g) || []).length, 2);
    assert.doesNotMatch(src, /\] -> the_choice\s*$/m);
});

// ---- finding 10: debrief option needs the teacher's line ----
test('the debrief "sounded like HaX" option needs nightshade_line_heard, and the line sets it', { skip }, () => {
    assert.equal(scenario.globalVariables.nightshade_line_heard, false);
    const opt = (h) => run('m08_closing_debrief', 'hub', { nightshade_line_heard: h, nightshade_ko_before_fate: false, asked_line: false })
        .choices.some((c) => c.includes('It sounded like HaX'));
    assert.equal(opt(false), false);
    assert.equal(opt(true), true);
    assert.match(readSrc('m08_nightshade_confrontation'), /Let it hurt afterwards, not during\. #set_global:nightshade_line_heard:true/);
});
