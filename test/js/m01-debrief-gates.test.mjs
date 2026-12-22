// m01 phone: the debrief waits for the Operation Shatter report (F5), and the closing
// call has a way to carry on after "Keep going" on the ending check (F6).
// Run with: node test/js/m01-debrief-gates.test.mjs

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
const json = readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_phone_agent0x99.json'), 'utf8').replace(/^﻿/, '');
const DEBRIEF = /ready for debrief/;
const LAUNCHED_REPORT = /It went through\. I'm ready to report/;

function story(vars) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    return s;
}
const REPORT = /Shatter is fake emergency alerts/;

function hub(vars) {
    const s = story(vars);
    s.ChoosePathString('support_hub');
    while (s.canContinue) s.Continue();
    return s;
}
const labels = (s) => s.currentChoices.map((c) => c.text.trim());

test('F5: no debrief choice until the player has reported what ENTROPY plans', () => {
    const resolved = { entropy_reveal_read: true, player_aborted_attack: true };
    const before = labels(hub({ ...resolved, operation_shatter_reported: false }));
    assert.ok(!before.some((l) => DEBRIEF.test(l)), 'debrief offered before the report');
    assert.ok(before.some((l) => REPORT.test(l)), 'report offered');
    const after = labels(hub({ ...resolved, operation_shatter_reported: true }));
    assert.ok(after.some((l) => DEBRIEF.test(l)), 'debrief offered after the report');
    assert.ok(!after.some((l) => REPORT.test(l)));
});

test('F5: a launched attack is gated the same way', () => {
    const v = { entropy_reveal_read: true, player_launched_attack: true, ready_for_debrief: true };
    const before = labels(hub({ ...v, operation_shatter_reported: false }));
    assert.ok(!before.some((l) => DEBRIEF.test(l) || LAUNCHED_REPORT.test(l)));
    const after = labels(hub({ ...v, operation_shatter_reported: true }));
    assert.ok(after.some((l) => LAUNCHED_REPORT.test(l)), 'launched hub offers the report-ready label');
    assert.ok(!after.some((l) => DEBRIEF.test(l)), 'abort debrief label stays hidden after a launch');
});

test('F5: the report option still completes the task', () => {
    const s = hub({ entropy_reveal_read: true, operation_shatter_reported: false });
    s.ChooseChoiceIndex(labels(s).findIndex((l) => REPORT.test(l)));
    let tags = [];
    for (let i = 0; i < 20; i++) {
        while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
        if (!s.currentChoices.length) break;
        s.ChooseChoiceIndex(0);
    }
    assert.ok(tags.includes('complete_task:inform_safetynet_operation_shatter'));
});

test('F6: the closing call has one choice, the ending check, which offers Keep going itself', () => {
    const s = story({});
    s.ChoosePathString('closing_debrief');
    const out = [];
    while (s.canContinue) out.push(s.Continue().trim());
    assert.ok(out.includes("Good work in there. Let's go through it."));
    const c = s.currentChoices;
    assert.equal(c.length, 1);
    assert.ok(c[0].tags.includes('ending_check'));
});

test('F6: after hanging up on the closing call, the hub still offers to ring it again', () => {
    const v = { entropy_reveal_read: true, player_aborted_attack: true, operation_shatter_reported: true };
    const s = hub(v);
    s.ChoosePathString('closing_debrief');
    while (s.canContinue) s.Continue();
    s.ChoosePathString('support_hub'); // hanging up resets the phone to its home knot
    while (s.canContinue) s.Continue();
    assert.ok(labels(s).some((l) => DEBRIEF.test(l)), 'debrief not offered after a hang-up');
});

test('after-device report: flags it, and "Give me a minute." gets a reply before the exit', () => {
    const s = hub({ entropy_reveal_read: true, player_aborted_attack: true, ready_for_debrief: true, operation_shatter_reported: false });
    s.ChooseChoiceIndex(labels(s).findIndex((l) => REPORT.test(l)));
    const tags = [];
    const out = [];
    const drain = () => { while (s.canContinue) { out.push(s.Continue().trim()); tags.push(...(s.currentTags || [])); } };
    for (let i = 0; i < 20; i++) {
        drain();
        if (!s.currentChoices.length || labels(s).includes('Give me a minute.')) break;
        s.ChooseChoiceIndex(0);
    }
    assert.ok(tags.includes('set_global:m01_reported_after_device:true'));
    assert.ok(out.includes('They worked out how many people it would kill, and signed it off anyway.'));
    const before = out.length;
    s.ChooseChoiceIndex(labels(s).indexOf('Give me a minute.'));
    drain();
    assert.ok(out.slice(before).includes("Take your time. Text me when you're ready."));
    assert.ok(tags.includes('exit_conversation'));
});

test('debrief opening: one line after an after-device report, three otherwise', () => {
    const debrief = readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_closing_debrief.json'), 'utf8').replace(/^﻿/, '');
    const open = (vars) => {
        const s = new Story(debrief);
        for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
        s.ChoosePathString('start');
        const out = [];
        while (s.canContinue) { const l = s.Continue().trim(); if (l) out.push(l); }
        return out;
    };
    assert.deepEqual(open({ player_aborted_attack: true, m01_reported_after_device: true }),
        ['Agent HaX: Agent. Forty-two to eighty-five people go home tonight because of you.']);
    assert.equal(open({ player_aborted_attack: true }).length, 3);
    const erb = readFileSync(join(root, 'scenarios/m01_first_contact/scenario.json.erb'), 'utf8');
    assert.match(erb, /"m01_reported_after_device": false/);
});

test('F6: the ending-check choice still starts the debrief', () => {
    const s = story({});
    s.ChoosePathString('closing_debrief');
    while (s.canContinue) s.Continue();
    s.ChooseChoiceIndex(0);
    const tags = [];
    while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
    assert.ok(tags.includes('set_global:start_debrief_cutscene:true'));
});

test('F5: the report is one beat, so it cannot be left half-way', () => {
    for (const device of [{}, { player_aborted_attack: true, ready_for_debrief: true }]) {
        const s = hub({ entropy_reveal_read: true, operation_shatter_reported: false, ...device });
        s.ChooseChoiceIndex(labels(s).findIndex((l) => REPORT.test(l)));
        const tags = [];
        while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
        assert.equal(s.variablesState['operation_shatter_reported'], true, 'reported before the next choice');
        assert.ok(tags.includes('complete_task:inform_safetynet_operation_shatter'));
        assert.ok(!labels(s).some((l) => REPORT.test(l)), 'report offered again');
    }
});

test('the report ends on the goal for where the player is', () => {
    const said = (vars) => {
        const s = hub({ entropy_reveal_read: true, operation_shatter_reported: false, ...vars });
        s.ChooseChoiceIndex(labels(s).findIndex((l) => REPORT.test(l)));
        const out = [];
        while (s.canContinue) out.push(s.Continue().trim());
        return out;
    };
    const STOP = 'Stop Derek before those messages go out.';
    const ABORT = 'Abort it from the launch device before those messages go out.';
    const loose = said({});
    assert.ok(loose.includes(STOP) && !loose.includes(ABORT));
    const caught = said({ derek_confronted: true });
    assert.ok(caught.includes(ABORT) && !caught.includes(STOP));
    const after = said({ derek_confronted: true, player_aborted_attack: true, ready_for_debrief: true });
    assert.ok(!after.includes(ABORT) && !after.includes(STOP));
});

test('F5: finishing the report sets the flag, completes the task and opens the debrief', () => {
    const s = hub({ entropy_reveal_read: true, player_aborted_attack: true, operation_shatter_reported: false });
    s.ChooseChoiceIndex(labels(s).findIndex((l) => REPORT.test(l)));
    const tags = [];
    for (let i = 0; i < 20; i++) {
        while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
        if (!s.currentChoices.length || DEBRIEF.test(labels(s).join('|'))) break;
        s.ChooseChoiceIndex(0);
    }
    assert.ok(tags.includes('complete_task:inform_safetynet_operation_shatter'));
    assert.equal(s.variablesState['operation_shatter_reported'], true);
    s.ChoosePathString('support_hub');
    while (s.canContinue) s.Continue();
    assert.ok(labels(s).some((l) => DEBRIEF.test(l)), 'debrief offered after the report');
});

test('abort-call guard: m01_debrief_offered is declared, set on entering closing_debrief, and gates all abort rings', () => {
    const s = story({});
    assert.equal(s.variablesState['m01_debrief_offered'], false);
    s.ChoosePathString('closing_debrief');
    const tags = [];
    while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
    assert.ok(tags.includes('set_global:m01_debrief_offered:true'), 'knot does not set the flag');
    const erb = readFileSync(join(root, 'scenarios/m01_first_contact/scenario.json.erb'), 'utf8');
    assert.match(erb, /"m01_debrief_offered": false/);
    const a = erb.indexOf('"eventPattern": "attack_aborted"');
    const seg = erb.slice(a, erb.indexOf('"id": "closing_debrief_person"'));
    // 6 abort rings plus the debrief-prompt text after the abort call (conversation_closed:agent_0x99), all guarded
    assert.equal(seg.match(/start_debrief_cutscene !== true/g).length, 7);
    assert.equal(seg.match(/start_debrief_cutscene !== true && globalVars\.m01_debrief_offered !== true/g).length, 7);
});

test('PX leg 9: Maya naming Shatter does not offer the report before the archive is read', () => {
    const tipOnly = labels(hub({ talked_to_maya: true, discussed_operation: true, entropy_reveal_read: false }));
    assert.ok(!tipOnly.some((l) => REPORT.test(l)), 'report offered on the tip alone');
    const read = labels(hub({ talked_to_maya: true, discussed_operation: true, entropy_reveal_read: true }));
    assert.ok(read.some((l) => REPORT.test(l)), 'report not offered after the archive');
});

// ---- the launch countdown ran out (launch_timed_out) ----
const lines = (s) => { const out = []; while (s.canContinue) out.push(s.Continue().trim()); return out.filter(Boolean); };
const LOOSE = "Derek's still loose. Deal with him.";
const WHO_LOOSE = "It was Derek. He's still loose: deal with him.";
const TIMED_OUT = { entropy_reveal_read: true, player_launched_attack: true, launch_timed_out: true };

test('timed out: no debrief choice until ready_for_debrief, even once reported', () => {
    const v = { ...TIMED_OUT, operation_shatter_reported: true };
    assert.ok(!labels(hub(v)).some((l) => LAUNCHED_REPORT.test(l)));
    assert.ok(labels(hub({ ...v, ready_for_debrief: true })).some((l) => LAUNCHED_REPORT.test(l)));
});

test('timed out: what_now and Who is ENTROPY send the player to Derek, then to the device', () => {
    const ask = (vars) => { const s = story({ ...TIMED_OUT, operation_shatter_reported: true, ...vars }); s.ChoosePathString('what_now'); return lines(s).join(' '); };
    assert.ok(ask({}).includes(LOOSE));
    assert.ok(ask({ derek_confronted: true }).includes('Enter the authorisation code from the shatter account on the device.'));
    assert.ok(ask({ derek_confronted: true, ready_for_debrief: true }).includes("It's done."));
    const s = story(TIMED_OUT);
    s.ChoosePathString('general_advice');
    lines(s);
    s.ChooseChoiceIndex(labels(s).findIndex((l) => l === "Who's ENTROPY?"));
    assert.ok(lines(s).join(' ').includes(WHO_LOOSE));
});

test('timed out: a late report does not offer the debrief', () => {
    const s = story(TIMED_OUT);
    s.ChoosePathString('shatter_reported_after_device');
    const out = lines(s).join(' ');
    assert.ok(out.includes(LOOSE) && !out.includes("Debrief's ready"), out);
    assert.equal(out.match(/went out/g)?.length, 1, `"went out" said once only: ${out}`);
    assert.ok(!labels(s).some((l) => /ready now/.test(l)));
});

test('timed out: the debrief opens on the clock, not on a launch the player pressed', () => {
    const src = readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_closing_debrief.json'), 'utf8').replace(/^\uFEFF/, '');
    const s = new Story(src);
    s.variablesState.player_launched_attack = true;
    s.variablesState.launch_timed_out = true;
    s.ChoosePathString('start');
    const out = lines(s);
    assert.ok(out.some((l) => l.includes('the clock ran out before anyone stopped it')), out.join(' | '));
    assert.ok(out.some((l) => l.includes('Forty-seven hospitals')), 'shares the toll');
    assert.ok(!out.some((l) => l.includes('Tell me why')), out.join(' | '));
    s.ChooseChoiceIndex(0);
    const after = lines(s).join(' ');
    assert.ok(after.includes('It went out on your watch') && !after.includes('You made that call'), after);
});

// ---- review R1 (M1, m3, m6): lines that must know the clock and the bar ----
const debriefAt = (knot, vars = {}) => {
    const src = readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_closing_debrief.json'), 'utf8').replace(/^\uFEFF/, '');
    const s = new Story(src);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    return s;
};

test('clock running, Derek up: what_now sends the player after the device', () => {
    const ask = (vars) => { const s = story({ entropy_reveal_read: true, ...vars }); s.ChoosePathString('what_now'); return lines(s).join(' '); };
    const running = "The clock's running. Get that device off Derek.";
    assert.ok(ask({ m01_derek_code_in: true }).includes(running));
    assert.ok(!ask({ m01_derek_code_in: true }).includes('Report what the archive showed'), 'no report-first advice on the clock');
    assert.ok(!ask({}).includes(running), 'no code in, no clock');
    assert.ok(!ask({ m01_derek_code_in: true, derek_confronted: true }).includes(running), 'Derek dealt with');
});

test('Derek still typing: what_now says stop him, until the code is in or he is dealt with', () => {
    const ask = (vars) => { const s = story({ entropy_reveal_read: true, m01_derek_sending: true, ...vars }); s.ChoosePathString('what_now'); return lines(s).join(' '); };
    const typing = 'Stop Derek before he finishes typing.';
    assert.ok(ask({}).includes(typing));
    assert.ok(!ask({}).includes('Report what the archive showed'), 'no report-first advice while he types');
    assert.ok(!ask({ m01_derek_code_in: true }).includes(typing), 'code in: the clock line instead');
    assert.ok(!ask({ derek_confronted: true }).includes(typing), 'Derek dealt with');
});

test('debrief close_call: minutes if the code was in, 72 hours if not', () => {
    const say = (vars) => lines(debriefAt('close_call', vars))[0];
    assert.equal(say({ m01_derek_code_in: true }), "Agent HaX: Minutes. Derek's code was already in, and you stopped it with the clock running.");
    assert.equal(say({}), "Agent HaX: 72 hours. That's how close we cut it.");
});

test('debrief consequence_fight: "He reached for something" agrees with whether Derek was sending', () => {
    const reply = (vars) => {
        const s = debriefAt('consequence_fight', vars);
        lines(s);
        const i = labels(s).indexOf('He reached for something. Threat assessment.');
        assert.ok(i >= 0, labels(s).join(' | '));
        s.ChooseChoiceIndex(i);
        return lines(s).join(' ');
    };
    const sending = reply({ m01_derek_sending: true });
    assert.ok(sending.includes('He reached for the device after you went for him'), sending);
    assert.ok(!sending.includes('standing still'), sending);
    const still = reply({});
    assert.ok(still.includes('The footage shows him standing still'), still);
    assert.ok(!still.includes('reached for the device'), still);
});
