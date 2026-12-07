// m02 bedside states: Nurse Raval, Mr Pryce (Bed 4) and Ms Chen (Bed 5) say what is true during the
// strike on Bed 2, after it, during Mr Pryce's hand-bagging window, after a death, and after the restore
// choice on each route. Runs the compiled ink; every case is pinned by the text spoken.
// Run with: node --test test/js/m02-bedside-states.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = process.env.BE_ROOT || join(here, '../..');
const INK = process.env.M02_INK_DIR || join(root, 'scenarios/m02_ransomed_trust/ink');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = n => readFileSync(join(INK, `${n}.json`), 'utf8').replace(/^﻿/, '');

const RAVAL = 'm02_npc_roaming_nurse', B4 = 'm02_npc_patient_bed4', B5 = 'm02_npc_patient_bed5';
const open = (name, vars = {}, path = 'start') => {
    const s = new Story(load(name));
    for (const [k, v] of Object.entries(vars)) {
        assert.ok(s.variablesState.GlobalVariableExistsWithName(k), `${name} declares ${k}`);
        s.variablesState[k] = v;
    }
    s.ChoosePathString(path);
    return s;
};
const run = s => {
    const lines = [], tags = [];
    while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); tags.push(...(s.currentTags || [])); }
    return { lines, text: lines.join('\n'), tags, choices: s.currentChoices.map(c => c.text) };
};
const pick = (s, label) => {
    const i = s.currentChoices.findIndex(c => c.text.includes(label));
    assert.notEqual(i, -1, `"${label}" offered in ${JSON.stringify(s.currentChoices.map(c => c.text))}`);
    s.ChooseChoiceIndex(i);
    return run(s);
};
const play = (name, vars, path) => run(open(name, vars, path));
// Every line reachable from a state, taking each choice in turn to the given depth.
const everything = (name, vars, path = 'start', depth = 4) => {
    const out = new Set();
    const go = route => {
        const s = open(name, vars, path);
        let r = run(s); r.lines.forEach(l => out.add(l));
        for (const i of route) { if (i >= s.currentChoices.length) return; s.ChooseChoiceIndex(i); r = run(s); r.lines.forEach(l => out.add(l)); }
        r.choices.forEach(c => out.add(`[${c}]`));
        if (route.length < depth) r.choices.forEach((_, i) => go([...route, i]));
    };
    go([]);
    return [...out].join('\n');
};
const words = l => l.replace(/^[^:]+:\s*/, '').split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length;

const PAID = { ransom_decision_made: true, ward_recovering: true, paid_ransom: true };
const GKEYS = { ransom_decision_made: true, ward_recovering: true, ghost_keys_used: true };
const COMBINED = { ransom_decision_made: true, ward_recovering: true };
const OFFLINE = { ransom_decision_made: true };
const ARREST_BACK = { bed2_arrested: true, bed2_back: true, bed2_crisis_over: true };
const BAGGED = { ...OFFLINE, patient_bed4_state: 'attended', bed4_manually_stabilised: true };
const PRYCE_DEAD = { ...OFFLINE, patient_bed4_state: 'critical', patient_bed4_deceased: true };
const only = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => keys.includes(k)));
const B4_VARS = ['patient_bed4_state', 'bed4_manually_stabilised', 'patient_bed4_deceased', 'bed2_crisis_live', 'bed2_arrested', 'bed2_back', 'ransom_decision_made', 'ward_recovering', 'paid_ransom', 'ghost_keys_used', 'spoke_to_player'];
const b4 = o => only(o, B4_VARS);

// ---------------------------------------------------------------- Nurse Raval
const R_BAG = "Nurse Raval: I've got Mr Pryce. I'm breathing for him, so I'm going nowhere. You get on.";
const R_BAG_B2 = "Nurse Raval: Mrs Hargreaves has died. I'm breathing for Mr Pryce and I'm not letting go of him.";
const R_FAST = "Nurse Raval: Screens are coming back a bed at a time. I'm checking each one by hand till they all are.";
const R_FOUR = "Nurse Raval: Four more hours on paper, they're saying. Obs by hand every fifteen minutes till then.";
const R_PRYCE = "Nurse Raval: Mr Pryce has died. I couldn't hold him on my own. I've the rest still to check.";
const R_BOTH = "Nurse Raval: Mr Pryce has died, and Mrs Hargreaves after him. I can't talk about it and do my round.";
const R_ARREST = "Nurse Raval: We got Mrs Hargreaves back. Her pump cut its own dose, so I'm checking pumps by hand as well now.";
const R_OPEN = "Nurse Raval: Can't stop. Manual obs on all six, every fifteen minutes, no monitors.";
const oneLineOut = (r, line) => { assert.deepEqual(r.lines, [line]); assert.ok(r.tags.includes('exit_conversation')); assert.deepEqual(r.choices, []); };

test('Raval 1: holding Mr Pryce\'s bag she says so, from start and from bed4_assist', () => {
    oneLineOut(play(RAVAL, BAGGED), R_BAG);
    oneLineOut(play(RAVAL, BAGGED, 'bed4_assist'), R_BAG);
});
test('Raval 2: holding the bag after Mrs Hargreaves has died', () => {
    oneLineOut(play(RAVAL, { ...BAGGED, ...ARREST_BACK, patient_bed2_deceased: true }), R_BAG_B2);
});
test('Raval 3: holding the bag during the strike she does not run to Bed 2', () => {
    oneLineOut(play(RAVAL, { ...BAGGED, bed2_crisis_live: true }), R_BAG);
    oneLineOut(play(RAVAL, { ...BAGGED, bed2_arrested: true }), R_BAG);
});
test('Raval 4: after Mr Pryce has died, and after both have', () => {
    oneLineOut(play(RAVAL, PRYCE_DEAD), R_PRYCE);
    oneLineOut(play(RAVAL, { ...PRYCE_DEAD, ...ARREST_BACK, patient_bed2_deceased: true }), R_BOTH);
});
test('Raval 5: paid and free keys: the screens are coming back', () => {
    for (const route of [PAID, GKEYS]) oneLineOut(play(RAVAL, route), R_FAST);
    // R3 m2: after the arrest the Bed 2 line comes first, once; the route line follows on the next talk
    const s = open(RAVAL, { ...PAID, ...ARREST_BACK });
    oneLineOut(run(s), R_ARREST);
    s.ChoosePathString('start');
    oneLineOut(run(s), R_FAST);
});
test('Raval 6: combined: four more hours on paper', () => {
    oneLineOut(play(RAVAL, COMBINED), R_FOUR);
    const s = open(RAVAL, { ...COMBINED, ...ARREST_BACK });
    oneLineOut(run(s), R_ARREST);
    s.ChoosePathString('start');
    oneLineOut(run(s), R_FOUR);
});
test('Raval 7: after the strike, before the decision, she speaks of Mrs Hargreaves and keeps her three choices', () => {
    const saved = play(RAVAL, { bed2_crisis_over: true });
    assert.deepEqual(saved.lines, [R_OPEN, "Nurse Raval: Mrs Hargreaves is steady again. Her pump cut its own dose, so I'm checking pumps by hand as well now."]);
    const back = play(RAVAL, ARREST_BACK);
    assert.deepEqual(back.lines, [R_OPEN, "Nurse Raval: We got Mrs Hargreaves back. Her pump cut its own dose, so I'm checking pumps by hand as well now."]);
    for (const r of [saved, back]) assert.equal(r.choices.length, 3);
});
test('Raval 8: no opening-night line after the decision or a death, in any state', () => {
    const states = [PAID, GKEYS, COMBINED, BAGGED, PRYCE_DEAD, { ...BAGGED, ...ARREST_BACK, patient_bed2_deceased: true }, { ...PRYCE_DEAD, ...ARREST_BACK, patient_bed2_deceased: true }];
    for (const vars of states) for (const path of ['start', 'bed4_assist']) {
        const all = everything(RAVAL, vars, path);
        for (const gone of ['no monitors', 'all six', 'Go and do it', "hasn't left Bed 2", 'get on with it', "Can't stop"]) assert.ok(!all.includes(gone), `${gone} in ${JSON.stringify(vars)} @${path}`);
    }
});
test('Raval 9: before the strike nothing changed; the strike line and the Bed 4 save still come first', () => {
    const pre = play(RAVAL, {});
    assert.deepEqual(pre.lines, [R_OPEN, "Nurse Raval: If it's the computers you're here for, get on with it."]);
    assert.deepEqual(pre.choices, ['Sorry. Carry on.', 'Anything you need?', 'Fifteen minutes is a long gap on an ECMO bed.']);
    oneLineOut(play(RAVAL, { ...PAID, bed2_crisis_live: true }), "Nurse Raval: Bed 2's going. Out the way.");
    assert.ok(play(RAVAL, { ...OFFLINE, patient_bed4_state: 'distressed' }).text.includes("He's fighting the vent."));
});

// ---------------------------------------------------------------- Mr Pryce
const P_BAG = "Narrator: The bag is breathing for Mr Pryce now, one squeeze at a time. He lifts two fingers off the blanket.";
const P_STRIKE = 'Mr Pryce: ...not me. Bed 2. Go.';
test('Pryce 1: bagged by hand he does not speak: first meeting, re-talk, hub and emergency', () => {
    for (const [vars, path] of [[b4(BAGGED), 'start'], [{ ...b4(BAGGED), spoke_to_player: true }, 'start'], [{ ...b4(BAGGED), spoke_to_player: true }, 'hub'], [b4(BAGGED), 'emergency']]) {
        oneLineOut(play(B4, vars, path), P_BAG);
    }
});
test('Pryce 2: during the strike he sends the player to Bed 2, from start and hub', () => {
    for (const vars of [{ bed2_crisis_live: true }, { bed2_arrested: true }, { ...b4(PAID), bed2_crisis_live: true }]) {
        oneLineOut(play(B4, vars), P_STRIKE);
        oneLineOut(play(B4, { ...vars, spoke_to_player: true }, 'hub'), P_STRIKE);
    }
    assert.ok(!play(B4, { bed2_arrested: true, bed2_back: true }).text.includes('Bed 2. Go.'));
});
test('Pryce 3: first met after paid or free keys: the screen is lit, no promise, no paper chart', () => {
    for (const route of [PAID, GKEYS]) {
        const s = open(B4, b4(route));
        const r = run(s);
        assert.equal(r.lines[0], 'Narrator: Mr Pryce is awake. The ventilator runs on its own battery. The monitor above him is lit again, and his numbers are crossing it.');
        assert.equal(r.lines[1], 'Narrator: His eyes go to you, then to the screen.');
        assert.deepEqual(r.choices, ["I am. Your screen's back, and the desk can see you again.", 'I am. How are you doing, Mr Pryce?', 'Rest, Mr Pryce.']);
        const a = pick(s, "Your screen's back");
        assert.deepEqual(a.lines, ['Mr Pryce: Good.', 'Mr Pryce: That nurse... can sit down now.']);
        assert.deepEqual(a.choices, ["I'll let you rest."]);
        const all = everything(B4, b4(route));
        for (const gone of ['is dark', 'dead screen', 'back tonight', 'Fourteen minutes', 'paper chart', "when it's done"]) assert.ok(!all.includes(gone), gone);
    }
});
test('Pryce 4: re-talk after paid or free keys', () => {
    const r = play(B4, { ...b4(PAID), spoke_to_player: true }, 'hub');
    assert.deepEqual(r.lines, ["Mr Pryce: ...screen's back. Good."]);
    assert.deepEqual(r.choices, ["I'll let you rest."]);
});
test('Pryce 5: first met on the combined route: the screen is still dark and he is told four hours', () => {
    const s = open(B4, b4(COMBINED));
    const r = run(s);
    assert.ok(r.lines[0].endsWith('is dark.'));
    assert.deepEqual(r.choices, ["I am. The restore's running. Four more hours on paper.", 'I am. How are you doing, Mr Pryce?', 'Rest, Mr Pryce.']);
    assert.deepEqual(pick(s, 'Four more hours').lines, ['Mr Pryce: Four hours... right.', "Mr Pryce: Nurse's been. Every fifteen minutes... all night.", "Mr Pryce: She's tired. Tell someone."]);
});
test('Pryce 6: before the decision nothing changed; the alarm and his death still come first', () => {
    const r = play(B4, {});
    assert.ok(r.lines[0].endsWith('is dark.'));
    assert.deepEqual(r.choices, ["I am. We'll have the systems back tonight.", 'I am. How are you doing, Mr Pryce?', "Rest. I'll come back when it's done."]);
    assert.deepEqual(play(B4, { spoke_to_player: true }, 'hub').lines, ['Mr Pryce: ...still here.']);
    assert.ok(play(B4, { ...b4(OFFLINE), patient_bed4_state: 'distressed', bed2_crisis_live: true }).text.includes('ventilator alarm is going'));
    assert.ok(play(B4, { ...b4(PRYCE_DEAD), bed2_crisis_live: true }).text.includes('The bed is still.'));
});

// ---------------------------------------------------------------- Ms Chen
const C = l => `Ms Chen: ${l}`;
const C_OLD = 'Ms Chen: Any progress, or are we still guessing?';
const met = { spoke_to_player: true };
const chenHub = vars => play(B5, { ...met, ...vars }, 'hub');
test('Chen 1: during the strike and during Mr Pryce\'s alarm she sends the player on', () => {
    for (const path of ['start', 'hub']) {
        oneLineOut(play(B5, { bed2_crisis_live: true }, path), C('Not now. Mrs Hargreaves is in trouble. Go and help them.'));
        oneLineOut(play(B5, { bed2_arrested: true }, path), C('Not now. Mrs Hargreaves is in trouble. Go and help them.'));
        for (const st of ['distressed', 'critical']) oneLineOut(play(B5, { ...OFFLINE, patient_bed4_state: st }, path), C('Never mind me. Mr Pryce is fighting his machine. Go to him.'));
    }
});
test('Chen 2: after a death she says what she saw, on a re-talk and at a first meeting', () => {
    const cases = [
        [PRYCE_DEAD, "They have drawn Mr Pryce's curtain. I heard his alarm from start to finish."],
        [{ ...BAGGED, ...ARREST_BACK, patient_bed2_deceased: true }, 'Mrs Hargreaves has died. They have drawn her curtain. Mr Pryce is still breathing because of you.'],
        [{ ...PRYCE_DEAD, ...ARREST_BACK, patient_bed2_deceased: true }, 'Mr Pryce, and now Mrs Hargreaves. Both curtains are drawn. I watched it happen from here.']
    ];
    for (const [vars, line] of cases) {
        assert.deepEqual(chenHub(vars).lines, [C(line)]);
        const first = play(B5, vars);
        assert.deepEqual(first.lines, [C(line)]);
        assert.deepEqual(first.choices, ['Thank you for watching the others.', "I'll let you rest."]);
        const all = everything(B5, { ...vars, cover_burned: true });
        for (const gone of ['Any progress', 'is on that machine', 'watching it for her', 'Go and fix it', "isn't affected"]) assert.ok(!all.includes(gone), gone);
        assert.ok(all.includes("[You've been awake all night?]"));
    }
});
test('Chen 3: re-talk after the decision, each route', () => {
    for (const route of [PAID, GKEYS]) assert.deepEqual(chenHub(route).lines, [C('The screens are coming back all down the row. I can stop watching them for the nurses.')]);
    assert.deepEqual(chenHub(COMBINED).lines, [C("Four more hours on paper, I'm told. I shall keep watching for them.")]);
    assert.deepEqual(chenHub(BAGGED).lines, [C("The nurse is still breathing for Mr Pryce by hand. I'm told it is eight more hours.")]);
});
test('Chen 4: first met after the decision: the answer fits the route', () => {
    const cases = [
        [PAID, 'The screens are back.', "I watched Mrs Hargreaves's screen come back. It had been dark since quarter to three, and I had been watching it for her."],
        [GKEYS, 'The screens are back.', "I watched Mrs Hargreaves's screen come back. It had been dark since quarter to three, and I had been watching it for her."],
        [COMBINED, 'Four more hours on paper.', "Four hours. Then I shall keep watching Mrs Hargreaves's screen for her. Sister cannot be in six places."],
        [BAGGED, 'Eight more hours on paper.', "Eight hours. Then I shall keep watching Mrs Hargreaves's screen for her. Sister cannot be in six places."]
    ];
    for (const [vars, label, line] of cases) {
        const s = open(B5, vars);
        const r = run(s);
        assert.equal(r.choices.length, 2, JSON.stringify(r.choices));
        assert.ok(!r.choices.some(c => c.includes("We're working on it")));
        assert.deepEqual(pick(s, label).lines, [C(line)]);
        const all = everything(B5, vars);
        for (const gone of ['Any progress', 'has been off since', 'Go and fix it']) assert.ok(!all.includes(gone), `${gone} ${label}`);
        assert.ok(all.includes(C('Go on, then.')));
    }
});
test('Chen 5: after the strike, before the decision, one line about Bed 2, said once', () => {
    for (const [vars, line] of [[{ bed2_crisis_over: true }, 'They caught Mrs Hargreaves in time. I have never seen Sister move that fast.'], [ARREST_BACK, 'They brought Mrs Hargreaves back. I watched them do it. Please finish this quickly.']]) {
        const s = open(B5, { ...met, ...vars }, 'hub');
        assert.deepEqual(run(s).lines, [C(line)]);
        assert.deepEqual(pick(s, "I'll let you rest.").lines, [C('Go and fix it, then.')]);
        s.ChoosePathString('hub');
        assert.deepEqual(run(s).lines, [C_OLD]);
    }
});
test('Chen 5b: with Sister Doyle knocked out she is not credited with moving fast', () => {
    const s = open(B5, { ...met, bed2_crisis_over: true, ward_nurse_ko: true }, 'hub');
    assert.deepEqual(run(s).lines, [C('They caught Mrs Hargreaves in time. Thank goodness somebody got there.')]);
});
test('Chen 6: before the strike nothing changed', () => {
    assert.deepEqual(chenHub({}).lines, [C_OLD]);
    const r = play(B5, {});
    assert.deepEqual(r.choices, ["We're working on it. Your own care isn't affected.", 'How are you holding up?']);
});

// ---------------------------------------------------------------- length
test('no spoken or narrated line in the three files is over 30 words, except the narration already there', () => {
    const old = ['Narrator: You seal the bag', 'Narrator: The circuit has fallen', 'Narrator: The monitor would have logged', 'Narrator: A nurse is coming down the row'];
    for (const name of [RAVAL, B4, B5]) {
        const src = readFileSync(join(INK, `${name}.ink`), 'utf8');
        for (const l of src.split('\n').map(x => x.trim().replace(/\s*#.*$/, '')).filter(x => /^(Nurse Raval|Mr Pryce|Ms Chen|Narrator):/.test(x))) {
            if (old.some(o => l.startsWith(o))) continue;
            assert.ok(words(l) <= 30, `${words(l)} words: ${l}`);
        }
    }
});
