// m02 story slice 4 (staff and HaX): what the rework changed, run against the compiled ink and the
// rendered scenario. Doyle's Bed 2 lines and her trust for a late player, Raval and Mrs Hargreaves
// during the strike and after it, the offline-keys choice, the staff and ink term sweeps, Kim's
// once-only decision line and Reeves choice, the four retired HaX mappings, and one phrase per group.
// Run with: node --test test/js/m02-playtest2-staff.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = n => readFileSync(join(DIR, 'ink', `${n}.json`), 'utf8').replace(/^﻿/, '');
const src = n => readFileSync(join(DIR, 'ink', `${n}.ink`), 'utf8');
const ERB = readFileSync(join(DIR, 'scenario.json.erb'), 'utf8');

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };

// ---- ink helpers
const open = (name, vars = {}, path = 'start') => {
    const s = new Story(load(name));
    try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) { /* not declared */ }
    for (const [k, v] of Object.entries(vars)) {
        // a global the file does not declare is not synced to it (Doyle's ink never reads bed2_found_by_doyle)
        if (!s.variablesState.GlobalVariableExistsWithName(k)) { assert.equal(k, 'bed2_found_by_doyle', `${name} declares ${k}`); continue; }
        s.variablesState[k] = v;
    }
    s.ChoosePathString(path);
    return s;
};
// Runs to the next choices (or the end). steps keeps each line with the tags it carried.
const run = s => {
    const steps = [];
    while (s.canContinue) { const text = s.Continue().trim(); steps.push({ text, tags: [...(s.currentTags || [])] }); }
    const text = steps.map(x => x.text).filter(Boolean).join('\n');
    return { steps, text, tags: steps.flatMap(x => x.tags), choices: s.currentChoices.map(c => c.text) };
};
const pick = (s, label) => {
    const i = s.currentChoices.findIndex(c => c.text.includes(label));
    assert.notEqual(i, -1, `"${label}" offered in ${JSON.stringify(s.currentChoices.map(c => c.text))}`);
    s.ChooseChoiceIndex(i);
    return run(s);
};
const play = (name, vars, path) => run(open(name, vars, path));
// A page reload: a fresh story with the ink locals the first one saved, the globals given.
const reload = (old, name, vars = {}, path = 'start') => {
    const s = open(name, {}, path);
    for (const k of old.variablesState._globalVariables.keys()) s.variablesState[k] = old.variablesState[k];
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(path);
    return s;
};
const words = l => l.replace(/^[^:]+:\s*/, '').split(/\s+/).filter(Boolean).length;

const DOYLE = 'm02_npc_ward_nurse';
const GREETINGS = ["Tell me you've something.", 'Still here, then.', 'What is it?', 'Quick, then.'];
const S39 = [
    ['patient_bed2_deceased', 'Mrs Hargreaves is gone.'],
    ['bed2_saved_at_bed', 'You caught that pump before I did.'],
    ['bed2_back', "Her new pump's off the network. I'm not leaving her side tonight."],
];
const ALL_S39 = S39.map(x => x[1]);
const others = line => ALL_S39.filter(l => l !== line);

// ---------------------------------------------------------------- 1. Doyle

test('1a: each S39 line is said in its state only, first, from hub and from start', () => {
    for (const [flag, line] of S39) {
        for (const path of ['hub', 'start']) {
            const r = play(DOYLE, { spoke_about_patients: true, [flag]: true }, path);
            assert.ok(r.text.includes(line), `${flag} ${path}`);
            assert.ok(r.steps[0].text.startsWith(`Sister Doyle: ${line}`), `${flag} ${path}: first line`);
            for (const o of others(line)) assert.ok(!r.text.includes(o), `${flag} ${path} not ${o}`);
            for (const g of GREETINGS) assert.ok(!r.text.includes(g), `${flag} ${path} no greeting ${g}`);
        }
    }
    for (const path of ['hub', 'start']) {
        const r = play(DOYLE, { spoke_about_patients: true, bed2_found_by_doyle: true }, path);
        for (const l of ALL_S39) assert.ok(!r.text.includes(l), `bed2_found_by_doyle alone, ${path}`);
    }
});

test('1b: a reply does not bring a second S39 line, and a second open does not repeat it', () => {
    for (const [flag, line] of S39) {
        const s = open(DOYLE, { spoke_about_patients: true, [flag]: true });
        let r = run(s);
        assert.ok(r.text.includes(line));
        // R2-m1: once Mrs Hargreaves has died the manual-work topic is gone; the timeline topic stands in
        r = pick(s, flag === 'patient_bed2_deceased' ? 'How long can you keep this up' : 'How are you managing');
        for (const l of ALL_S39) assert.ok(!r.text.includes(l), `${flag}: reply`);
        r = pick(s, flag === 'patient_bed2_deceased' ? "I'll be as fast as I can" : 'You shouldn\'t have to be doing this');
        for (const l of ALL_S39) assert.ok(!r.text.includes(l), `${flag}: back at hub`);
        // a page reload keeps the ink locals, so the line is not said again
        const again = run(reload(s, DOYLE, { spoke_about_patients: true, [flag]: true }));
        for (const l of ALL_S39) assert.ok(!again.text.includes(l), `${flag}: after reload`);
        // same session, goodbye then talk again
        const t = open(DOYLE, { spoke_about_patients: true, [flag]: true });
        run(t);
        const bye = pick(t, "I'll let you work");
        assert.ok(bye.tags.includes('exit_conversation'));
        t.ChoosePathString('hub');
        const second = run(t);
        for (const l of ALL_S39) assert.ok(!second.text.includes(l), `${flag}: second open`);
    }
});

test('1c: burned cover: the S39 line comes first and the lanyard worry waits', () => {
    for (const [flag, line] of S39) {
        const r = play(DOYLE, { spoke_about_patients: true, cover_burned: true, gave_lanyard: false, [flag]: true });
        assert.ok(r.steps[0].text.startsWith(`Sister Doyle: ${line}`));
        assert.ok(!r.text.includes("A man's been round"), flag);
    }
});

test('1d: first met after the strike: her S39 line opens, no intro or tour, the task ticks once', () => {
    for (const entry of ['start', 'first_meeting']) {
        for (const [flag, line] of S39) {
            const s = open(DOYLE, { spoke_about_patients: false, [flag]: true }, entry);
            const r = run(s);
            assert.ok(r.steps[0].text.startsWith(`Sister Doyle: ${line}`), `${entry} ${flag}`);
            assert.ok(r.steps[0].text.length > 0);
            assert.ok(r.steps[0].tags.includes('complete_task:talk_to_ward_nurse'), `${entry} ${flag}: task tag on the line`);
            for (const st of r.steps) assert.ok(!(st.tags.length && !st.text), `${entry} ${flag}: no tag on an empty step`);
            assert.ok(!r.text.includes('Are you meant to be on my ward?'));
            assert.ok(!r.text.includes('Six beds.'));
            for (const o of others(line)) assert.ok(!r.text.includes(o));
            assert.equal(r.choices.some(c => c.includes('How are you managing without the systems?')), flag !== 'patient_bed2_deceased', `${entry} ${flag}: manual-work topic`);
            assert.ok(r.choices.some(c => c.includes('What worries you most now?')));
            assert.equal(s.variablesState.spoke_about_patients, true);
            assert.equal(s.variablesState.doyle_met_late, true);
            assert.equal(s.variablesState.doyle_late_first, false);
        }
    }
    // already met: no S39 step carries the task tag
    for (const [flag] of S39) {
        const r = play(DOYLE, { spoke_about_patients: true, [flag]: true });
        assert.ok(!r.tags.includes('complete_task:talk_to_ward_nurse'), flag);
    }
    // no S39 state: the ordinary first meeting
    const plain = play(DOYLE, { spoke_about_patients: false });
    assert.ok(plain.text.includes('Are you meant to be on my ward?'));
});

test('1e: a topic open does not play the pending line; the next hub does', () => {
    const s = open(DOYLE, { spoke_about_patients: true, bed2_saved_at_bed: true }, 'timeline');
    run(s);
    const r = pick(s, "I'll be as fast as I can.");
    assert.ok(!r.text.includes('You caught that pump before I did.'));
    s.ChoosePathString('hub');
    const hub = run(s);
    assert.ok(hub.text.includes('You caught that pump before I did.'));
});

test('1f: with the offline keys and the decision made she does not ask for them', () => {
    for (const path of ['hub', 'start']) {
        const r = play(DOYLE, { spoke_about_patients: true, offline_keys_recovered: true, ransom_decision_made: true }, path);
        assert.ok(!r.text.includes("Tell me you've something."), path);
    }
});

test('1g: trust for a player first met after the strike', () => {
    const s = open(DOYLE, { spoke_about_patients: false, bed2_saved_at_bed: true });
    run(s);
    let r = pick(s, 'What worries you most now?');
    assert.ok(r.text.includes('The small thing. Always the small one.'));
    assert.equal(s.variablesState.showed_empathy, true);
    r = pick(s, "Nobody could be");
    assert.ok(!r.choices.some(c => c.includes('What worries you most now?')), 'spent after one use');
    r = pick(s, 'How long can you keep this up?');
    assert.ok(r.text.includes("The code's the year this place was founded"));
    assert.ok(r.tags.includes('complete_task:gather_pin_clues'));
    // without the pick, the cold branch points at the snag list
    const c = open(DOYLE, { spoke_about_patients: false, bed2_saved_at_bed: true });
    run(c);
    const t = pick(c, 'How long can you keep this up?');
    assert.ok(t.text.includes("The code's on Estates' snag list"));
    assert.ok(!t.text.includes("The override's the year"));
});

test('1h: the late-player choice is absent unless she was met late', () => {
    for (const vars of [{}, { patient_bed2_deceased: true }, { bed2_saved_at_bed: true }, { bed2_back: true }, { bed2_found_by_doyle: true }]) {
        for (const path of ['hub', 'start']) {
            const r = play(DOYLE, { spoke_about_patients: true, doyle_met_late: false, ...vars }, path);
            assert.ok(!r.choices.some(c => c.includes('What worries you most now?')), `${JSON.stringify(vars)} ${path}`);
        }
    }
});

test('1i: the_fear runs once for a late player and the choice disappears', () => {
    const s = open(DOYLE, { spoke_about_patients: false, patient_bed2_deceased: true });
    const first = run(s);
    assert.ok(first.choices.some(c => c.includes('What worries you most now?')));
    const fear = pick(s, 'What worries you most now?');
    assert.equal(fear.text.split('The small thing. Always the small one.').length - 1, 1);
    assert.ok(!fear.choices.some(c => c.includes('What worries you most now?')));
    const after = open(DOYLE, { spoke_about_patients: true, doyle_met_late: true, showed_empathy: true }, 'hub');
    assert.ok(!run(after).choices.some(c => c.includes('What worries you most now?')));
});

// ---------------------------------------------------------------- 2-4. Raval, Mrs Hargreaves, W5

test('2: Raval: one line and out while Bed 2 is in crisis or being revived', () => {
    for (const vars of [{ bed2_crisis_live: true }, { bed2_arrested: true, bed2_back: false }]) {
        const s = open('m02_npc_roaming_nurse', vars);
        const r = run(s);
        assert.equal(r.steps.map(x => x.text).filter(Boolean).join('|'), "Nurse Raval: Bed 2's going. Out the way.");
        assert.ok(r.tags.includes('exit_conversation'));
        const again = run(open('m02_npc_roaming_nurse', vars));
        assert.ok(again.text.includes("Bed 2's going."));
        assert.ok(words("Nurse Raval: Bed 2's going. Out the way.") <= 30);
    }
    for (const vars of [{}, { bed2_arrested: true, bed2_back: true }]) {
        const r = play('m02_npc_roaming_nurse', vars);
        assert.ok(!r.text.includes("Bed 2's going."), JSON.stringify(vars));
    }
});

test('3: Mrs Hargreaves critical: the narrator line and out, from start and from hub', () => {
    for (const path of ['start', 'hub']) {
        const r = play('m02_npc_patient_bed2', { patient_bed2_state: 'critical', spoke_to_player: true }, path);
        assert.match(r.text, /Mrs Hargreaves is asleep/, path);
        assert.ok(r.tags.includes('exit_conversation'), path);
        assert.ok(!/Can't get me breath/.test(r.text));
    }
    const fresh = play('m02_npc_patient_bed2', { patient_bed2_state: 'critical' });
    assert.match(fresh.text, /Mrs Hargreaves is asleep/);
    assert.ok(fresh.tags.includes('exit_conversation'));
});

test('4: the offline-keys choice is absent once the decision is made or Bed 2 has died', () => {
    const base = { spoke_about_patients: true, offline_keys_recovered: true };
    const offered = play(DOYLE, base, 'hub');
    assert.ok(offered.choices.some(c => c.includes("I've got the offline keys")));
    for (const extra of [{ ransom_decision_made: true }, { patient_bed2_deceased: true }]) {
        const r = play(DOYLE, { ...base, ...extra }, 'hub');
        assert.ok(!r.choices.some(c => c.includes("I've got the offline keys")), JSON.stringify(extra));
    }
});

// ---------------------------------------------------------------- 5. staff terms

const STAFF = ['m02_npc_sarah_kim', 'm02_npc_ward_nurse', 'm02_npc_roaming_nurse', 'm02_npc_security_guard', 'm02_npc_gary_whitlock',
    'm02_npc_patient_bed2', 'm02_npc_patient_bed4', 'm02_npc_patient_bed5', 'm02_npc_receptionist', 'm02_npc_hodan_warsame', 'm02_npc_ernesto_bautista'];
const inkLines = text => text.split('\n').map(l => l.trim()).filter(l => l && !/^(VAR|~|#|\/\/|===|->|INCLUDE|EXTERNAL)/.test(l));
// Strips choice markers, a leading { condition } and a trailing #tag.
const bare = l => l.replace(/^(?:[*+-]\s*)+/, '').replace(/^(?:\{[^{}]*\}\s*)+/, '').replace(/\s#.*$/, '').trim();
test('5: staff speech and choices use no ENTROPY, SAFETYNET, Agent or Ghost', () => {
    for (const f of STAFF) {
        for (const raw of inkLines(src(f))) {
            const l = bare(raw);
            const m = l.match(/^([A-Z][A-Za-z.' ]*):\s(.*)$/);
            if (m && m[1] !== 'Narrator') {
                assert.doesNotMatch(m[2], /ENTROPY|SAFETYNET|\bAgent\b|Ghost/, `${f}: ${l}`);
            }
            for (const c of raw.matchAll(/\[([^\]]*)\]/g)) {
                assert.doesNotMatch(c[1], /ENTROPY|Ghost/, `${f}: ${raw}`);
                if (f !== 'm02_npc_security_guard') assert.doesNotMatch(c[1], /SAFETYNET/, `${f}: ${raw}`);
            }
        }
    }
});

// ---------------------------------------------------------------- 6. banned terms in ink

test('6: no banned term in any ink file the player reads', () => {
    const files = readdirSyncInk();
    const re = /escrow|key material|staging cache|press terminal|conference room|unwrap/i;
    for (const f of files) {
        for (const raw of inkLines(src(f))) {
            // drop {conditions:} and {a|b} variable names: only the words a player reads are checked
            const l = bare(raw).replace(/\{[A-Za-z_][A-Za-z0-9_ ]*(?:\s(?:and|or|not)\s[A-Za-z_][A-Za-z0-9_ ]*)*:/g, '');
            assert.doesNotMatch(l, re, `${f}: ${raw}`);
        }
    }
});
function readdirSyncInk() { return readdirSync(join(DIR, 'ink')).filter(f => f.endsWith('.ink')).map(f => f.replace(/\.ink$/, '')); }

// ---------------------------------------------------------------- 7. Kim after the decision

const KIM = 'm02_npc_sarah_kim';
const KIM_STATES = [
    ['paid', { ransom_decision_made: true, paid_ransom: true }, "It's paid. I'll tell the board it was my decision."],
    ['free keys', { ransom_decision_made: true, ghost_keys_used: true }, 'Free keys, from the people who locked us out.'],
    ['offline only', { ransom_decision_made: true }, 'The wards are coming back and nobody was paid.'],
];
const KIM_ALL = KIM_STATES.map(x => x[2]);
const KIM_GREET = ['Progress?', 'Yes?', 'What do you need?', "I've heard. Security control rang", 'Tell me you have something I can take'];

test('7a: Kim says the outcome once, first, with no greeting, and not again', () => {
    for (const [name, vars, line] of KIM_STATES) {
        // state reached before the first talk
        const s = open(KIM, { access_explained: true, ...vars });
        const r = run(s);
        assert.ok(r.steps[0].text.startsWith('Dr. Sarah Kim: ') && r.steps[0].text.includes(line), `${name}: first line`);
        assert.ok(r.text.includes(line), name);
        for (const g of KIM_GREET.slice(0, 3)) assert.ok(!r.text.includes(g), `${name}: no ${g}`);
        for (const o of KIM_ALL.filter(x => x !== line)) assert.ok(!r.text.includes(o), `${name}: only its own line`);
        // a second open in the same session
        s.ChoosePathString('hub');
        assert.ok(!run(s).text.includes(line), `${name}: second open`);
        // a reload: ordinary greeting, no line
        const re = run(reload(s, KIM, { access_explained: true, ...vars }));
        assert.ok(!re.text.includes(line), `${name}: after reload`);
        assert.ok(KIM_GREET.some(g => re.text.includes(g)), `${name}: ordinary greeting after reload`);
        // state reached between two talks
        const b = open(KIM, { access_explained: true });
        const first = run(b);
        assert.ok(KIM_GREET.slice(0, 3).some(g => first.text.includes(g)), `${name}: greeting before the decision`);
        for (const l of KIM_ALL) assert.ok(!first.text.includes(l));
        for (const [k, v] of Object.entries(vars)) b.variablesState[k] = v;
        b.ChoosePathString('start');
        const second = run(b);
        assert.ok(second.text.includes(line), `${name}: said on the next open`);
        for (const g of KIM_GREET.slice(0, 3)) assert.ok(!second.text.includes(g));
    }
});


// Review S4 M1: after her once-only decision line Kim has no pre-decision line or choice, on every route.
const KIM_ROUTES = [
    ['paid', { paid_ransom: true }],
    ['free keys', { ghost_keys_used: true }],
    ['offline keys, not shown', { offline_keys_recovered: true }],
    ['offline keys, shown', { offline_keys_recovered: true, kim_has_escrow_keys: true }],
];
const KIM_PRE_LINES = ['Tell me you have something I can take', 'before they dial in', "Then I've something to put in front of them", "The board call's at eight"];
const KIM_PRE_CHOICES = ['(Show her the offline keys.)', "offline keys in the emergency store. What's on that safe?", 'Is anything in this building still offline', 'Talk me through this board vote', "I'll answer properly now"];
const kimClean = (r, tag, leave = true) => {
    for (const l of KIM_PRE_LINES) assert.ok(!r.text.includes(l), `${tag}: no "${l}"`);
    for (const c of KIM_PRE_CHOICES) assert.ok(!r.choices.some(x => x.includes(c)), `${tag}: no choice "${c}"`);
    if (leave) assert.ok(r.choices.some(x => x.includes('I need to get on')), `${tag}: a way to leave`);
};

test('7f: Kim after the decision: no pre-decision line or choice, first open, re-talk and reload, every route', () => {
    for (const [name, extra] of KIM_ROUTES) {
        const vars = { access_explained: true, ransom_decision_made: true, ...extra };
        const s = open(KIM, vars);
        const first = run(s);
        kimClean(first, `${name}: first`);
        assert.ok(/Dr\. Sarah Kim: /.test(first.steps[0].text), `${name}: opens with a decision line`);
        for (let i = 0; i < 2; i++) {
            s.ChoosePathString('start');
            const again = run(s);
            kimClean(again, `${name}: re-talk ${i}`);
            assert.ok(/Dr\. Sarah Kim: /.test(again.text), `${name}: a greeting`);
        }
        const re = reload(s, KIM, vars);
        const reRun = run(re);
        kimClean(reRun, `${name}: reload`);
        assert.ok(/Dr\. Sarah Kim: /.test(reRun.text), `${name}: greeting after reload`);
        const byeS = open(KIM, { ...vars, kim_said_decision: true });
        run(byeS);
        const bye = pick(byeS, 'I need to get on');
        assert.match(bye.text, /Yes\. Go\./, `${name}: goodbye`);
        assert.ok(bye.tags.includes('exit_conversation'));
    }
});

test('7g: Kim first met only after the decision: her outcome line leads, the false opener and choices are gone', () => {
    for (const [name, extra] of KIM_ROUTES) {
        const vars = { ransom_decision_made: true, ...extra };
        const s = open(KIM, vars);
        const r = run(s);
        const lead = r.steps.find(x => x.text.startsWith('Dr. Sarah Kim:')).text;
        assert.ok(KIM_ALL.some(l => lead.includes(l)), `${name}: decision line first`);
        assert.ok(r.tags.includes('complete_task:meet_dr_kim'), name);
        assert.ok(!r.text.includes("The board call's at eight"), name);
        assert.ok(!r.choices.some(c => /vote's going to cost|What do you need from me/.test(c)), name);
        assert.ok(r.choices.length > 0, `${name}: S5-34 the hub opens straight after the decision line`);
        const next = pick(s, "Tell me about Gary Whitlock");
        assert.ok(next.choices.length > 0, name);
        for (const l of KIM_ALL) assert.ok(!next.text.includes(l), `${name}: not said twice`);
        kimClean(next, `${name}: late hub`, false);
        // the access knot with the card in hand does not strand her without a choice
        const acc = play(KIM, { ...vars, keycard_held: true }, 'access_problem');
        assert.ok(!acc.text.includes('four hours'), name);
        assert.ok(acc.choices.some(c => c.includes('I need to get on')), `${name}: hub reached`);
    }
    // a reload after the line was said (visit counts are not saved) replays the meeting without the line
    const vars = { ransom_decision_made: true, paid_ransom: true };
    const s = open(KIM, vars);
    run(s);
    const re = run(reload(s, KIM, vars));
    assert.ok(!re.text.includes("It's paid."), 'not repeated');
    assert.ok(!re.text.includes("The board call's at eight"));
});

test('7h: Kim before the decision keeps her opener and the three first-meeting choices', () => {
    const r = play(KIM, {});
    assert.match(r.text, /The board call's at eight, and they want to pay\./);
    assert.equal(r.choices.length, 3);
    const b = play(KIM, { access_explained: true, offline_keys_recovered: true });
    assert.ok(b.choices.some(c => c.includes('(Show her the offline keys.)')));
});

test('7b (R2-M2): an open inside the vote menu after the decision goes to the hub: route line once, no late advice', () => {
    const s = open(KIM, { access_explained: true, ransom_decision_made: true, paid_ransom: true }, 'ransom_decision_input');
    const r = run(s);
    assert.ok(r.text.includes("It's paid."));
    assert.ok(!r.text.includes("Careful. I'll say it on that call"));
    assert.ok(!r.choices.some(c => c.includes("Don't pay. Give me the time")));
    s.ChoosePathString('hub');
    assert.ok(!run(s).text.includes("It's paid."));
    // combined route (no payment, no Ghost keys): the same guard
    const c = run(open(KIM, { access_explained: true, ransom_decision_made: true }, 'ransom_decision_input'));
    assert.ok(c.text.includes('The wards are coming back and nobody was paid.'));
    assert.ok(!c.text.includes('Do not make me a liar'));
});

test('7c: the Reeves choice appears once he is named and goes after one use', () => {
    const CH = 'Graham Reeves let the attackers in.';
    assert.ok(!play(KIM, { access_explained: true, insider_identified: false }).choices.some(c => c.includes(CH)));
    assert.ok(!play(KIM, { access_explained: true, insider_identified: true, kim_said_reeves: true }).choices.some(c => c.includes(CH)));
    const s = open(KIM, { access_explained: true, insider_identified: true });
    const m = run(s);
    assert.ok(m.choices[0].includes(CH), 'first on her menu');
    assert.ok(!m.choices.some(c => c.includes('You deferred the servers. Was it you?')));
    const reply = pick(s, CH);
    assert.ok(reply.text.includes('He has stood outside my boardroom every night since the summer.'));
    assert.ok(!reply.choices.some(c => c.includes(CH)));
    const again = run(reload(s, KIM, { access_explained: true, insider_identified: true }));
    assert.ok(!again.choices.some(c => c.includes(CH)));
    assert.ok(!again.text.includes('He has stood outside'));
});

test('7d: Reeves named and the ransom paid: both lines once, no greeting', () => {
    const s = open(KIM, { access_explained: true, insider_identified: true, ransom_decision_made: true, paid_ransom: true });
    const first = run(s);
    assert.ok(first.text.includes("It's paid."));
    const reply = pick(s, 'Graham Reeves let the attackers in.');
    assert.ok(reply.text.includes('He has stood outside my boardroom'));
    assert.ok(!reply.text.includes('Progress?'));
    s.ChoosePathString('hub');
    const second = run(s);
    assert.ok(!second.text.includes("It's paid."));
    assert.ok(!second.choices.some(c => c.includes('Graham Reeves let the attackers in.')));
});

test('7e: the four HaX "Dr Kim" mappings never fire and keep their text', () => {
    const hax = findAll(SC, n => n.id === 'agent_0x99' || n.npcId === 'agent_0x99').find(n => Array.isArray(n.eventMappings));
    assert.ok(hax, 'HaX found');
    const starts = ['Dr Kim messaged the team.', 'Word from Dr Kim.', "Dr Kim's noted it.", 'Dr Kim clocked it.'];
    for (const st of starts) {
        const ms = hax.eventMappings.filter(m => m.sendTimedMessage && m.sendTimedMessage.message.startsWith(st));
        assert.equal(ms.length, 1, st);
        assert.equal(ms[0].eventPattern, 'objective_task_completed:make_ransom_decision');
        assert.match(ms[0].condition, /globalVars\.debrief_played && !globalVars\.debrief_played$/);
        assert.ok(ms[0].onceOnly);
        assert.equal(ms[0].sendTimedMessage.delay, 18000);
        assert.ok(ms[0].sendTimedMessage.message.length > st.length);
    }
});

// ---------------------------------------------------------------- 8. final text present

test('8: one final phrase per group is present', () => {
    const has = (text, p) => assert.ok(text.includes(p), p);
    has(src('m02_npc_asset'), 'while they noted it.');
    has(src('m02_npc_security_guard'), "nobody in IT's picking up tonight");
    has(src('m02_phone_agent0x99'), 'We take the money out of it.');
    has(ERB, 'Backups found.');
    has(ERB, 'The Recovery Console next, in the server room.');
    has(src('m02_closing_debrief'), 'Ghost reports to them too.');
    has(src('m02_npc_gary_whitlock'), 'a backup box nobody can patch');
    has(src('m02_npc_sarah_kim'), 'a safe in the emergency store on Ward 3');
    has(src('m02_npc_ward_nurse'), 'a safe in the emergency store, far end of this ward, east');
    has(ERB, 'asked by the Architect');
    assert.doesNotMatch(src('m02_phone_agent0x99'), /true believers/i);
});

// ---------------------------------------------------------------- C4: the debrief names Bay B

test('C4: the debrief says which patient died, in 30 words or fewer', () => {
    const lines = src('m02_closing_debrief').split('\n').filter(l => /died in the night/.test(l));
    assert.equal(lines.length, 2);
    for (const l of lines) {
        assert.match(l, /One patient in Bay B died in the night/);
        assert.match(l, /critical before any of this started/);
        assert.ok(words(l) <= 30, `${words(l)} words: ${l}`);
    }
    assert.ok(!src('m02_closing_debrief').includes('One patient died in the night'));
    // the compiled ink carries the same text
    assert.equal(load('m02_closing_debrief').split('One patient in Bay B died in the night').length - 1, 2);
});

// ---------------------------------------------------------------- Review S4 M2, m1, m5: Mrs Hargreaves hub, Doyle

test('3b: Mrs Hargreaves: hub entry checks the strike states (arrest, asleep, deceased)', () => {
    const base = { spoke_to_player: true };
    const cases = [
        [{ patient_bed2_deceased: true, patient_bed2_state: 'critical' }, /The curtain is drawn round Bed 2\./],
        [{ bed2_arrested: true, bed2_back: false, patient_bed2_state: 'critical' }, /The crash team are working on her\./],
        [{ patient_bed2_state: 'critical' }, /Mrs Hargreaves is asleep/],
        [{ bed2_crisis_live: true }, /Dizzy, love/],
    ];
    for (const [vars, re] of cases) {
        for (const quiet of vars.patient_bed2_state === 'critical' && !vars.patient_bed2_deceased && !vars.bed2_arrested ? [false] : [false, true]) {
            const r = play('m02_npc_patient_bed2', { ...base, hub_quiet: quiet, ...vars }, 'hub');
            assert.match(r.text, re, JSON.stringify(vars));
            assert.ok(r.tags.includes('exit_conversation'));
            assert.ok(!/any news on the screen/.test(r.text));
        }
    }
    const a = play('m02_npc_patient_bed2', { ...base, bed2_arrested: true, patient_bed2_state: 'critical' }, 'hub');
    assert.ok(!/asleep/.test(a.text));
    const d = play('m02_npc_patient_bed2', { ...base, patient_bed2_deceased: true }, 'hub');
    assert.ok(!/Mrs Hargreaves:/.test(d.text));
    const s = open('m02_npc_patient_bed2', { ...base });
    run(s);
    pick(s, "I'll let you rest");
    s.variablesState.patient_bed2_deceased = true;
    s.ChoosePathString('hub');
    assert.match(run(s).text, /The curtain is drawn/);
    const ok = play('m02_npc_patient_bed2', { ...base }, 'hub');
    assert.match(ok.text, /any news on the screen/);
    assert.ok(ok.choices.some(c => c.includes("I'll let you rest")));
});

test('1j: Doyle first meeting left open does not resume during the live strike', () => {
    const s = open(DOYLE, {});
    const r = run(s);
    assert.match(r.text, /Are you meant to be on my ward/);
    s.variablesState.bed2_crisis_live = true;
    s.ChoosePathString('first_meeting');
    const live = run(s);
    assert.ok(!/Are you meant to be on my ward/.test(live.text));
    assert.match(live.text, /Mrs Hargreaves is dropping/);
    assert.ok(live.tags.includes('exit_conversation'));
    s.variablesState.bed2_crisis_live = false;
    s.variablesState.bed2_arrested = true;
    s.ChoosePathString('first_meeting');
    assert.match(run(s).text, /We're working on her/);
});

test('1k: Doyle: the "without the systems" choice is hidden once the wards are recovering', () => {
    const has = vars => play(DOYLE, { spoke_about_patients: true, ...vars }, 'hub').choices.some(c => c.includes('without the systems'));
    assert.ok(has({}));
    assert.ok(!has({ ward_recovering: true }));
});

// PX part B M11: when Bed 2 is failing after the arrest, the back line says so instead of the pump warning
test('1e: bed2_back with bed2_failing: her line says she is not holding her pressure, once, first', () => {
    for (const path of ['hub', 'start']) {
        const r = play(DOYLE, { spoke_about_patients: true, bed2_back: true, bed2_failing: true }, path);
        assert.ok(r.steps[0].text.startsWith("Sister Doyle: We got her back. She's not holding her pressure."), path);
        assert.ok(!r.text.includes("Her new pump's off the network"), path);
    }
});
