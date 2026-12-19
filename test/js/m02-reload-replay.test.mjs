// m02 person-chat saves only declared scalar VARs; a page reload restarts at start with those
// VARs, and visit counts plus spent * choices are lost. These cases re-seed the saved locals
// and globals, restart at start, and check each grant or first-time line happens once.
// Run with: node --test test/js/m02-reload-replay.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkDir = join(root, 'scenarios/m02_ransomed_trust/ink');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = (n) => readFileSync(join(inkDir, `${n}.json`), 'utf8').replace(/^\uFEFF/, '');

function open(name, vars = {}, path = 'start') {
    const s = new Story(load(name));
    s.BindExternalFunction('player_name', () => 'Agent');
    for (const [k, val] of Object.entries(vars)) {
        if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = val;
    }
    s.ChoosePathString(path);
    return s;
}
function run(s) {
    const text = [], tags = [];
    while (s.canContinue) {
        const t = s.Continue().trim();
        if (t) text.push(t);
        tags.push(...(s.currentTags || []));
    }
    return { text, tags, choices: s.currentChoices.map((c) => c.text) };
}
function pick(s, label) {
    const i = s.currentChoices.findIndex((c) => c.text.includes(label));
    assert.notEqual(i, -1, `"${label}" offered in ${JSON.stringify(s.currentChoices.map((c) => c.text))}`);
    s.ChooseChoiceIndex(i);
    return run(s);
}
function saved(s, names) {
    const out = {};
    for (const n of names) out[n] = s.variablesState[n];
    return out;
}
function reload(name, s, names, path = 'start') {
    return open(name, saved(s, names), path);
}

const VAL = 'm02_npc_security_guard';
const GARY = 'm02_npc_gary_whitlock';
const BERNIE = 'm02_npc_receptionist';
const KIM = 'm02_npc_sarah_kim';
const DOYLE = 'm02_npc_ward_nurse';

test('Val reeves_vindicated: first pass pays +15, a reload does not pay again', () => {
    const start = { val_met: true, warned_player: true, talked_about_reeves: true, insider_identified: true };
    let s = open(VAL, start, 'hub');
    let r = run(s);
    assert.ok(r.choices.some((c) => c.includes('You were right')), JSON.stringify(r.choices));
    pick(s, 'You were right');
    r = pick(s, "It'll be in the record");
    assert.equal(s.variablesState.influence, 15);
    assert.equal(s.variablesState.val_reeves_vindicated_heard, true);
    s = reload(VAL, s, [...Object.keys(start), 'influence', 'val_reeves_vindicated_heard', 'val_notebook_given', 'val_reported_back', 'hub_quiet']);
    r = run(s);
    assert.ok(!r.choices.some((c) => c.includes('You were right')), JSON.stringify(r.choices));
    assert.equal(s.variablesState.influence, 15);
});

test('Val reeves_vindicated: the sticky +8 pays once in-session', () => {
    const start = { val_met: true, warned_player: true, talked_about_reeves: true, insider_identified: true };
    const s = open(VAL, start, 'hub');
    run(s);
    pick(s, 'You were right');
    pick(s, 'Stay out of the boardroom');
    assert.equal(s.variablesState.influence, 8);
    s.ChoosePathString('hub');
    const r = run(s);
    assert.ok(!r.choices.some((c) => c.includes('You were right')), JSON.stringify(r.choices));
    assert.equal(s.variablesState.influence, 8);
});

test('Gary accuse_gary soft: +5 once, including after a reload', () => {
    const start = { met_gary: true, insider_evidence_partial: true, gave_keycard: true, cover_restored: true };
    let s = open(GARY, start, 'hub');
    run(s);
    pick(s, 'Someone inside helped them in');
    pick(s, "You're right. It doesn't add up");
    assert.equal(s.variablesState.gary_influence, 5);
    s = reload(GARY, s, [...Object.keys(start), 'gary_influence', 'gary_accuse_soft_heard', 'hub_quiet']);
    const r = run(s);
    assert.ok(!r.choices.some((c) => c.includes('Someone inside helped them in')), JSON.stringify(r.choices));
    assert.equal(s.variablesState.gary_influence, 5);
});

test('Gary tell_him_about_board: a reload before the choice keeps the beat', () => {
    const start = { met_gary: true, board_coverup_email_found: true, gave_keycard: true, cover_restored: true };
    let s = open(GARY, start, 'hub');
    run(s);
    let r = pick(s, 'something in the boardroom');
    assert.equal(s.variablesState.gary_protected_locally, false);
    assert.ok(r.choices.some((c) => c.includes('The record will say otherwise')));
    s = reload(GARY, s, [...Object.keys(start), 'gary_protected_locally', 'gary_influence', 'hub_quiet']);
    r = run(s);
    assert.ok(r.choices.some((c) => c.includes('something in the boardroom')), JSON.stringify(r.choices));
    pick(s, 'something in the boardroom');
    pick(s, 'The record will say otherwise');
    assert.equal(s.variablesState.gary_protected_locally, true);
    assert.equal(s.variablesState.gary_influence, 20);
});

test('Bernie opening: first pass scores, a reload after the first pick does not score twice', () => {
    let s = open(BERNIE);
    run(s);
    pick(s, "I'm the security consultant");
    assert.equal(s.variablesState.bernie_influence, 1);
    assert.equal(s.variablesState.bernie_opening_stage, 1);
    s = reload(BERNIE, s, ['bernie_influence', 'bernie_opening_stage', 'was_honest', 'gave_key']);
    const again = run(s);
    assert.ok(!/dying biro/.test(again.text), 'R3 n5: the introduction does not replay after a reload');
    assert.ok(again.text.includes('Bernie Nwosu: Right. Go on, then. What is it you want?'), JSON.stringify(again.text));
    pick(s, "I'm the security consultant");
    pick(s, 'Check your log');
    pick(s, "Who's been behind this desk tonight");
    assert.equal(s.variablesState.bernie_influence, 5);
    assert.equal(s.variablesState.was_honest, true);
    assert.equal(s.variablesState.bernie_trusts_player, true);
});

test('Bernie opening: a reload cannot swap a dishonest route answer for an honest one', () => {
    let s = open(BERNIE);
    run(s);
    pick(s, "I'm the security consultant");
    pick(s, 'Just point me at IT');
    assert.equal(s.variablesState.bernie_opening_stage, 2);
    assert.equal(s.variablesState.was_honest, false);
    const before = s.variablesState.bernie_influence;
    s = reload(BERNIE, s, ['bernie_influence', 'bernie_opening_stage', 'was_honest', 'gave_key']);
    const resumed = run(s);
    // R3 n5: a reload after the route pick resumes at the log, not at the introduction
    assert.ok(!/dying biro/.test(resumed.text), 'no replay of the introduction');
    assert.ok(resumed.choices.some((c) => c.includes("Who's been behind this desk tonight")), JSON.stringify(resumed.choices));
    assert.equal(s.variablesState.was_honest, false);
    assert.equal(s.variablesState.bernie_influence, before);
});

test('Bernie opening: a reload after the log pick resumes at the key (defensive worst case, gave_key lost)', () => {
    const SAVED = ['bernie_influence', 'bernie_opening_stage', 'was_honest', 'gave_key'];
    let s = open(BERNIE);
    run(s);
    pick(s, "I'm the security consultant");
    pick(s, 'Check your log');
    // Defensive worst case: offer_key sets gave_key on its first line, so a save holding stage 3
    // without gave_key is near-unreachable. The resume run must still give the key exactly once.
    let first = pick(s, "Who's been behind this desk tonight");
    assert.equal(s.variablesState.bernie_opening_stage, 3);
    assert.equal(first.tags.filter(t => t === 'give_item:key:it_override_key').length, 1);
    s = reload(BERNIE, s, SAVED.filter(n => n !== 'gave_key'));   // gave_key lost: the worst case
    const r = run(s);
    const all = r.text.join('\n');
    assert.ok(all.includes('She writes you into the log'), all);
    assert.ok(!/dying biro/.test(all), 'no replay of the introduction');
    assert.equal(r.tags.filter(t => t === 'give_item:key:it_override_key').length, 1, 'the resume run gives the key once');
    assert.equal(s.variablesState.gave_key, true);
    // a later reload with gave_key saved does not give it again
    s = reload(BERNIE, s, SAVED);
    const after = run(s);
    assert.ok(!after.tags.some(t => /give_item/.test(t)), JSON.stringify(after.tags));
    assert.ok(!after.text.join('\n').includes('She writes you into the log'));
});

test('Bernie opening: first pass influence matches the honest consultant route', () => {
    const s = open(BERNIE);
    run(s);
    pick(s, "I'm the security consultant");
    pick(s, 'Check your log');
    pick(s, 'Leave it exactly as it is');
    assert.equal(s.variablesState.bernie_influence, 7);
    assert.equal(s.variablesState.was_honest, true);
    assert.equal(s.variablesState.gave_key, true);
});

test('Kim cover_reaction and soft accuse retire after a reload', () => {
    const start = { kim_intro_done: true, cover_burned: true, insider_evidence_partial: true };
    let s = open(KIM, start, 'hub');
    let r = run(s);
    assert.ok(r.choices.some((c) => c.includes("Someone's rung security")));
    assert.ok(r.choices.some((c) => c.includes('Someone in here helped')));
    pick(s, "Someone's rung security");
    pick(s, "Then they know what's on that backup server");
    s = open(KIM, { ...start, kim_cover_heard: true }, 'hub');
    r = run(s);
    pick(s, 'Someone in here helped');
    pick(s, "You're right. That doesn't add up");
    s = reload(KIM, s, [...Object.keys(start), 'kim_cover_heard', 'kim_accuse_soft_heard', 'hub_quiet']);
    r = run(s);
    assert.ok(!r.choices.some((c) => c.includes("Someone's rung security")), JSON.stringify(r.choices));
    assert.ok(!r.choices.some((c) => c.includes('Someone in here helped')), JSON.stringify(r.choices));
});

test('Doyle good_news retires after it is heard, including the greeting', () => {
    const start = { spoke_about_patients: true, offline_keys_recovered: true };
    let s = open(DOYLE, start, 'hub');
    let r = run(s);
    assert.ok(r.text.some((l) => l.includes("Tell me you've something")));
    assert.ok(r.choices.some((c) => c.includes("I've got the offline keys")));
    pick(s, "I've got the offline keys");
    pick(s, 'The offline keys. I can bring your monitoring back');
    assert.equal(s.variablesState.influence, 3);
    s = reload(DOYLE, s, [...Object.keys(start), 'influence', 'doyle_good_news_heard', 'hub_quiet']);
    r = run(s);
    assert.ok(!r.text.some((l) => l.includes("Tell me you've something")), JSON.stringify(r.text));
    assert.ok(!r.choices.some((c) => c.includes("I've got the offline keys")), JSON.stringify(r.choices));
    assert.equal(s.variablesState.influence, 3);
});
