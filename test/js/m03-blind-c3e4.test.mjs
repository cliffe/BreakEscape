// m03 blind-playtest fixes (c3e4): the guard line of the debrief tells fight from run, HaX's
// revelation call knows Sterling has gone, and the extract call no longer promises a side door.
// Run with: node test/js/m03-blind-c3e4.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const load = (p) => readFileSync(join(root, p), 'utf8').replace(/^﻿/, '');
const DEBRIEF = load('scenarios/m03_ghost_in_the_machine/ink/m03_closing_debrief.json');
const PHONE = load('scenarios/m03_ghost_in_the_machine/ink/m03_phone_agent0x99.json');

function run(json, knot, vars = {}, choose = null) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    if (knot) s.ChoosePathString(knot);
    try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) { /* not declared */ }
    const lines = [], tags = [];
    const pump = () => { while (s.canContinue) { lines.push(s.Continue().trim()); tags.push(...(s.currentTags || [])); } };
    pump();
    for (const re of [].concat(choose || [])) {
        const i = s.currentChoices.findIndex((c) => re.test(c.text));
        assert.ok(i >= 0, `choice ${re} offered`);
        s.ChooseChoiceIndex(i); pump();
    }
    return { lines, tags };
}
const ALERTED = { sterling_alerted: true, terry_to_sterling: false, guard_told_safetynet: false, guard_bribed: false };

test('debrief: the run variant stays for a player who did not knock the guard out', () => {
    const { lines } = run(DEBRIEF, 'start', { ...ALERTED, guard_knocked_out: false });
    assert.ok(lines.some((l) => /When you ran from the guard, he radioed Sterling\./.test(l)));
    assert.ok(!lines.some((l) => /When you fought the guard/.test(l)));
});

test('debrief: a player who fought and won hears the fight variant, never the run line', () => {
    const { lines } = run(DEBRIEF, 'start', { ...ALERTED, guard_knocked_out: true });
    assert.ok(lines.some((l) => /When you fought the guard, he got a call out to Sterling before he went down\./.test(l)));
    assert.ok(!lines.some((l) => /ran from the guard/.test(l)));
    assert.ok(lines.some((l) => /That's what put her car out front\./.test(l)));
});

test('HaX revelation call: after Sterling has gone it does not tell the player to go and face her', () => {
    const gone = run(PHONE, 'm2_revelation_end', { sterling_gone: true }).lines.join(' | ');
    assert.match(gone, /Sterling's gone/);
    assert.doesNotMatch(gone, /she signed that invoice/);
    const dannyOpen = run(PHONE, 'm2_revelation_end', { sterling_gone: false, danny_fate: '' }).lines.join(' | ');
    assert.match(dannyOpen, /I'll send you the next name\./);
    assert.doesNotMatch(dannyOpen, /Her office is next/);
    const officeNext = run(PHONE, 'm2_revelation_end', { sterling_gone: false, danny_fate: 'protected', exec_wing_night: true }).lines.join(' | ');
    assert.match(officeNext, /Her office is next\. The paper trail's in there\./);
    const clock = run(PHONE, 'm2_revelation_end', { sterling_gone: false, sterling_clock_armed: true }).lines.join(' | ');
    assert.match(clock, /She's leaving\. Move now\./);
    assert.doesNotMatch(clock, /Get to the conference room/);
});

test('extract call: no side door, and "On my way" ends the call after the escaped line without completing the faced task', () => {
    const r = run(PHONE, 'extract_call', { sterling_gone: true, night_confrontation_ready: true }, [/On my way/]);
    const text = r.lines.join(' | ');
    assert.doesNotMatch(text, /[Ss]ide door|lobby/);
    assert.match(text, /Walk out when you're ready\. The team's outside\./);
    assert.match(text, /She's gone\. We've got enough to charge her\./);
    assert.ok(r.tags.includes('complete_task:call_in_after_sweep'));
    assert.ok(r.tags.includes('set_global:victoria_choice_made:true'));
    assert.ok(r.tags.includes('set_global:victoria_fate:escaped'));
    assert.ok(!r.tags.includes('complete_task:victoria_choice_made'), 'the skipped task is not completed behind the skip');
    assert.ok(r.tags.includes('exit_conversation'));
});

test('extract call (escaped route): also tags the skip of the Face Sterling task, the backstop for a failed or lost skip POST', () => {
    const r = run(PHONE, 'extract_call', { sterling_gone: true, night_confrontation_ready: true }, [/On my way/]);
    assert.ok(r.tags.includes('skip_task:victoria_choice_made'));
    const calm = run(PHONE, 'extract_call', { sterling_gone: false, night_confrontation_ready: true }, [/On my way/]);
    assert.ok(!calm.tags.includes('skip_task:victoria_choice_made'), 'a player who faces her never has the task skipped');
});

test('scenario: the skip has a game_loaded catch-up mapping, appended last in closing_debrief', () => {
    const text = load('scenarios/m03_ghost_in_the_machine/scenario.json.erb');
    const i = text.lastIndexOf('"eventPattern": "game_loaded",\n              "condition": "globalVars.sterling_gone === true",');
    assert.ok(i > 0, 'catch-up mapping present');
    const tail = text.slice(i, i + 200);
    assert.match(tail, /"skipTask": "victoria_choice_made"/);
    assert.ok(!/onceOnly/.test(tail.split('}')[0]), 'not onceOnly: it must run on every load');
    // it follows the sterling_gone skip mapping (mapping 21), so it is index 22 and nothing moved
    assert.ok(text.indexOf('"skipTask": "victoria_choice_made"') < i);
});
