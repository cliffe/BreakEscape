// m02 round 3 review fixes (BUILD_REVIEW_R3.md, BUILD_REVIEW_R3_DELTA.md): Raval's position, Mrs Hargreaves's
// screen lines per route, Ms Chen's once-only lines and gates, Ghost's strike call, Mr Pryce's mask line.
// Reads the compiled ink and the rendered scenario; mapping conditions go through the real evaluator
// (NPCManager._mappingWouldFire). Run with: node --test test/js/m02-r3-fixes.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = process.env.BE_ROOT || join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const INK = join(DIR, 'ink');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = n => readFileSync(join(INK, `${n}.json`), 'utf8').replace(/^﻿/, '');
const open = (name, vars = {}, path = 'start') => {
    const s = new Story(load(name));
    s.allowExternalFunctionFallbacks = true;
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
    return { lines, text: lines.join('\n'), tags, choices: s.currentChoices.map(c => c.text.trim()) };
};
const play = (n, v, p) => run(open(n, v, p));
const again = (s, path) => { s.ChoosePathString(path); return run(s); };

// ---- rendered scenario and the real condition evaluator
const sc = rubySync(['-e', `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(sc.status, 0, sc.stderr);
const SC = JSON.parse(sc.stdout.trim().split('\n').pop());
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const RAVAL_NPC = findAll(SC, n => n.id === 'roaming_ward_nurse' || (n.storyPath || '').endsWith('m02_npc_roaming_nurse.json')).find(n => Array.isArray(n.eventMappings));
assert.ok(RAVAL_NPC, 'Raval found');

const sys = join(root, 'public/break_escape/js/systems');
const tmp = mkdtempSync(join(tmpdir(), 'm02-r3-'));
writeFileSync(join(tmp, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(tmp, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(tmp, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(tmp, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(tmp, 'npc-manager.mjs'), readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'").replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(tmp, 'npc-manager.mjs')).href);
const mgr = new NPCManager(null, null);
mgr.npcs.set('raval', { id: 'raval', npcType: 'person' });
let hi = 1000;
const would = (mapping, G, data) => {
    window.gameState.globalVariables = { ...SC.globalVariables, ...G };
    return mgr._mappingWouldFire('raval', mapping.eventPattern, { handlerIndex: hi++, condition: mapping.condition, cooldown: 0 }, data).fire;
};

// ================================================================ R3-M1: Raval is at Bed 4
const maps = RAVAL_NPC.eventMappings;
const RUN = maps.find(m => m.eventPattern === 'global_variable_changed:patient_bed4_state');
// index-pinned (the server keys mappings by index): the catch-ups were appended last in R3; PX part B appended four more after them
const BAG = maps[7], ENTER = maps[8];
const MOVE = { targetTile: { x: 4, y: 8 }, speed: 150, stopOnArrival: true };

test('R3-M1: two catch-ups are appended (indexes 7 and 8), repeatable, write nothing, and re-issue the alarm run', () => {
    assert.equal(BAG.eventPattern, 'global_variable_changed:bed4_manually_stabilised');
    assert.equal(ENTER.eventPattern, 'room_entered:hospital_ward');
    for (const m of [BAG, ENTER]) {
        assert.deepEqual(m.patrolOverride, MOVE);
        assert.deepEqual(RUN.patrolOverride, MOVE);
        assert.ok(!m.onceOnly && !m.once, 'repeatable, so it survives a reload');
        assert.equal(m.setGlobal, undefined, 'sets nothing, so it cannot test a flag it sets');
        assert.ok(!/\|\||[()]/.test(m.condition), 'grammar: && ! === only');
    }
    assert.equal(BAG.fireOnlyWhenLoaded, true);
    assert.equal(RUN.onceOnly, true);
});
test('R3-M1: ward loaded at the decision: she runs on the alarm, then the bagging keeps her there', () => {
    const G = { patient_bed4_state: 'distressed' };
    assert.equal(would(RUN, G, { value: 'distressed' }), false, 'S5-39: the alarm run is retired (Raval index 0), only the bagging keeps her there');
    const bagged = { patient_bed4_state: 'attended', bed4_manually_stabilised: true };
    assert.equal(would(BAG, bagged, { value: true }), true);
});
test('R3-M1: ward not loaded at the decision: the alarm run is missed, the bagging sends her', () => {
    // fireOnlyWhenLoaded: with the ward unloaded the run never registers. Entering the ward before the bag
    // must not send her (nobody is breathing for him yet); the bag then does.
    assert.equal(would(ENTER, { patient_bed4_state: 'distressed' }, { roomId: 'hospital_ward' }), false);
    assert.equal(would(BAG, { patient_bed4_state: 'attended', bed4_manually_stabilised: true }, { value: true }), true);
});
test('R3-M1: after a reload the next ward entry puts her back at the bed, every time', () => {
    const G = { patient_bed4_state: 'attended', bed4_manually_stabilised: true };
    assert.equal(would(ENTER, G, { roomId: 'hospital_ward' }), true);
    assert.equal(would(ENTER, G, { roomId: 'hospital_ward' }), true, 'a second entry too');
});
test('R3-M1: never when Mr Pryce has died, she is knocked out, or he is not bagged', () => {
    const G = { patient_bed4_state: 'attended', bed4_manually_stabilised: true };
    for (const [m, d] of [[ENTER, { roomId: 'hospital_ward' }], [BAG, { value: true }]]) {
        assert.equal(would(m, { ...G, patient_bed4_deceased: true }, d), false);
        assert.equal(would(m, { ...G, raval_ko: true }, d), false);
    }
    assert.equal(would(BAG, G, { value: false }), false);
    assert.equal(would(ENTER, { bed4_manually_stabilised: false }, { roomId: 'hospital_ward' }), false);
});
test('R3-M1: the mapping holds exactly when her ink says she is breathing for him', () => {
    for (const stab of [false, true]) for (const dead of [false, true]) {
        const G = { bed4_manually_stabilised: stab, patient_bed4_deceased: dead, patient_bed4_state: stab ? 'attended' : 'stable' };
        const says = /going nowhere|not letting go/.test(play('m02_npc_roaming_nurse', G).text);
        assert.equal(would(ENTER, G, {}), says, JSON.stringify(G));
    }
});

// ================================================================ Delta-M1: Mrs Hargreaves
const HARG = 'm02_npc_patient_bed2';
const PAID = { paid_ransom: true }, GKEYS = { ghost_keys_used: true };
const SCREEN_BACK = 'Mrs Hargreaves: ...there\'s me screen. There it is.';
const SCREEN_DOWN = "Mrs Hargreaves: ...can't see me screen. Sister says it's down.";
test('Delta-M1 Hargreaves: first talk on paid and free keys: her screen is back, no dark-screen line or stale choice', () => {
    for (const route of [PAID, GKEYS]) {
        const r = play(HARG, route);
        assert.deepEqual(r.lines, ['Mrs Hargreaves: ...that you, love?', SCREEN_BACK, 'Mrs Hargreaves: That screen tells them. If me heart\'s doing what it should.', 'Mrs Hargreaves: Three weeks I\'ve watched it.']);
        assert.deepEqual(r.choices, ['How are you feeling?']);
        assert.ok(!r.text.includes('down') && !r.text.includes("can't see"));
    }
});
test('Delta-M1 Hargreaves: re-talk and a call parked on first_words before the decision', () => {
    for (const route of [PAID, GKEYS]) {
        assert.deepEqual(play(HARG, { ...route, spoke_to_player: true }, 'hub').lines, [SCREEN_BACK]);
        const s = open(HARG, {});
        assert.ok(run(s).lines.includes(SCREEN_DOWN));
        s.variablesState.paid_ransom = route.paid_ransom ?? false; s.variablesState.ghost_keys_used = route.ghost_keys_used ?? false;
        const re = again(s, 'first_words');
        assert.ok(!re.lines.includes(SCREEN_DOWN) && re.lines.includes(SCREEN_BACK));
    }
});
test('Delta-M1 Hargreaves: screens still dark (before the decision, combined, offline): unchanged', () => {
    for (const vars of [{}]) {
        const r = play(HARG, vars);
        assert.equal(r.lines[1], SCREEN_DOWN);
        assert.equal(r.choices.length, 2);
        assert.deepEqual(play(HARG, { ...vars, spoke_to_player: true }, 'hub').lines, ['Mrs Hargreaves: ...any news on the screen, love?']);
    }
});
test('Delta-M1 Hargreaves: saved at the bed keeps her own line on a paid route; the strike gates still win', () => {
    assert.deepEqual(play(HARG, { ...PAID, bed2_saved_at_bed: true, spoke_to_player: true }, 'hub').lines, ['Mrs Hargreaves: Better now, love. Whatever you did.']);
    assert.deepEqual(play(HARG, { ...PAID, bed2_crisis_live: true }).lines, ['Mrs Hargreaves: Dizzy, love. Something\'s wrong.']);
    assert.deepEqual(play(HARG, { ...PAID, patient_bed2_deceased: true }).lines, ['Narrator: The curtain is drawn round Bed 2.']);
});

// ================================================================ Ms Chen
const B5 = 'm02_npc_patient_bed5';
const C = l => `Ms Chen: ${l}`;
const DECIDED = { ransom_decision_made: true };
const ARREST_BACK = { bed2_arrested: true, bed2_back: true, bed2_crisis_over: true };
const met = { spoke_to_player: true };
const L_DEAD2 = C('She was talking to me at midnight. Mr Pryce is still breathing because of you.');
const L_DEAD4 = C("They have drawn Mr Pryce's curtain. I heard his alarm from start to finish.");
const L_DEADBOTH = C('Mr Pryce, and now Mrs Hargreaves. Both curtains are drawn. I watched it happen from here.');
const L_FAST = C('The screens are back. I can stop watching the others for the nurses now.');
const L_ARREST = C('They brought Mrs Hargreaves back. I watched them do it. Please finish this quickly.');
const L_FOUR = C("Four more hours on paper, I'm told. I shall keep watching for them.");
const L_EIGHT = C("The nurse is still breathing for Mr Pryce by hand. I'm told it is eight more hours.");
const EMPTY_CHOICES = ['Thank you for watching the others.', "I'll let you rest."];
const talkAgain = s => { s.ChoosePathString('hub'); return run(s); };

test('R3 m5: every death and route line is said once; later talks open on the two choices', () => {
    const cases = [
        [{ ...DECIDED, patient_bed2_deceased: true, patient_bed4_deceased: true }, L_DEADBOTH],
        [{ ...DECIDED, bed4_manually_stabilised: true, patient_bed2_deceased: true }, L_DEAD2],
        [{ ...DECIDED, patient_bed4_deceased: true }, L_DEAD4],
        [{ ...DECIDED, ward_recovering: true, paid_ransom: true }, L_FAST],
        [{ ...DECIDED, ward_recovering: true, ghost_keys_used: true }, L_FAST],
        [{ ...DECIDED, ward_recovering: true }, L_FOUR],
        [{ ...DECIDED, bed4_manually_stabilised: true }, L_EIGHT]
    ];
    for (const [vars, line] of cases) {
        const s = open(B5, { ...met, ...vars }, 'hub');
        assert.deepEqual(run(s).lines, [line]);
        for (let i = 0; i < 2; i++) { const r = talkAgain(s); assert.deepEqual(r.lines, [], `${line} not repeated`); assert.deepEqual(r.choices, EMPTY_CHOICES); }
    }
});
test('R3 m5: a death after a route line is still said once, then the route line does not return', () => {
    const s = open(B5, { ...met, ...DECIDED, bed4_manually_stabilised: true }, 'hub');
    assert.deepEqual(run(s).lines, [L_EIGHT]);
    s.variablesState.patient_bed2_deceased = true;
    assert.deepEqual(talkAgain(s).lines, [L_DEAD2]);
    assert.deepEqual(talkAgain(s).lines, []);
});
test('R3 m2: the arrest she watched is reachable after the decision, once, then the route line follows', () => {
    for (const [route, routeLine] of [[{ ward_recovering: true, paid_ransom: true }, L_FAST], [{ ward_recovering: true }, L_FOUR], [{ bed4_manually_stabilised: true }, L_EIGHT]]) {
        const s = open(B5, { ...met, ...DECIDED, ...route, ...ARREST_BACK }, 'hub');
        assert.deepEqual(run(s).lines, [L_ARREST]);
        assert.deepEqual(talkAgain(s).lines, [routeLine]);
        assert.deepEqual(talkAgain(s).lines, []);
    }
    // the saved-in-time variant, and Sister Doyle knocked out
    const saved = open(B5, { ...met, ...DECIDED, ward_recovering: true, bed2_crisis_over: true }, 'hub');
    assert.deepEqual(run(saved).lines, [C('They caught Mrs Hargreaves in time. I have never seen Sister move that fast.')]);
    const ko = open(B5, { ...met, ...DECIDED, ward_recovering: true, bed2_crisis_over: true, ward_nurse_ko: true }, 'hub');
    assert.deepEqual(run(ko).lines, [C('They caught Mrs Hargreaves in time. Thank goodness somebody got there.')]);
});
test('R3 m2: before the decision the strike line is still said once, then the old hub line', () => {
    const s = open(B5, { ...met, ...ARREST_BACK }, 'hub');
    assert.deepEqual(run(s).lines, [L_ARREST]);
    assert.deepEqual(talkAgain(s).lines, [C('Any progress, or are we still guessing?')]);
    assert.deepEqual(play(B5, met, 'hub').lines, [C('Any progress, or are we still guessing?')]);
});
test('R3 m6: sent on by her first gate, the next talk is not a first meeting', () => {
    for (const gate of [{ patient_bed4_state: 'distressed' }, { bed2_crisis_live: true }]) {
        const s = open(B5, gate);
        const r = run(s);
        assert.ok(r.tags.includes('exit_conversation'));
        assert.ok(!r.text.includes("You'll be the one"));
        s.variablesState.patient_bed4_state = 'stable'; s.variablesState.bed2_crisis_live = false;
        const next = again(s, 'start');
        assert.ok(!next.text.includes("You'll be the one"), 'no introduction after the gate');
        assert.ok(!next.text.includes('computers'));
    }
    // control: with no gate she still introduces herself
    assert.ok(play(B5, {}).text.includes("You'll be the one they've brought in about the computers."));
});

// ================================================================ Ghost strike call
const GH = 'm02_phone_ghost';
const STRIKE = 'You\'ve less than three minutes and you rang me. Ward 3.';
const OFF = 'Off you go.';
test('R3 m1 / delta m1+m2: during the strike every call is that one line, then off', () => {
    const live = { bed2_crisis_live: true };
    const cases = [
        ['first call', live, 'start'],
        ['return call', { ...live, ghost_contacted_player: true }, 'start'],
        ['post-decision call', { ...live, ghost_contacted_player: true, ransom_decision_made: true, paid_ransom: true }, 'start'],
        ['decision first, never spoke', { ...live, ransom_decision_made: true, paid_ransom: true }, 'start'],
        ['reopened on the return knot', { ...live, ghost_contacted_player: true }, 'mid_mission_contact']
    ];
    for (const [label, vars, path] of cases) {
        const r = play(GH, vars, path);
        assert.ok(r.text.includes(STRIKE), label);
        assert.ok(r.lines.includes(OFF), label);
        assert.deepEqual(r.choices, [], label);
        assert.ok(r.tags.includes('exit_conversation'), label);
        assert.ok(!/estates|decommissioned|Paid\.|You found it|You took them/.test(r.text), `${label}: nothing else plays`);
    }
});
test('R3 m1: a return call parked on the menu when the strike lands reopens to the strike line, not the estates line again', () => {
    const s = open(GH, { ghost_contacted_player: true });
    const first = run(s);
    assert.ok(first.text.includes('estates paperwork') && first.choices.length > 0);
    s.variablesState.bed2_crisis_live = true;
    const re = again(s, 'mid_mission_contact');
    assert.ok(!re.text.includes('estates paperwork'));
    assert.ok(re.text.includes(STRIKE));
});
test('R3 m1: without a strike the first call, return call and decision calls are unchanged', () => {
    assert.ok(play(GH, {}).text.includes('You found it'));
    const back = play(GH, { ghost_contacted_player: true });
    assert.ok(back.text.includes('estates paperwork') && !back.text.includes(STRIKE) && back.choices.length >= 3);
    assert.ok(play(GH, { ghost_contacted_player: true, ransom_decision_made: true, paid_ransom: true }).text.includes('Paid.'));
});

// ================================================================ Mr Pryce
test('R3 m7: bagged, he does not speak and the narration does not say why; the one "...ta." stays at the save', () => {
    const r = play('m02_npc_patient_bed4', { bed4_manually_stabilised: true, patient_bed4_state: 'attended' });
    assert.deepEqual(r.lines, ['Narrator: The bag is breathing for Mr Pryce now, one squeeze at a time. He lifts two fingers off the blanket.']);
    assert.ok(readFileSync(join(INK, 'm02_npc_patient_bed4.ink'), 'utf8').includes('Mr Pryce: ...ta.'));
});

// ---- Round 4 guards (DIALOG_REVIEW_NEW_LINES_2 M1/m1/m3, BUILD_REVIEW_R4_DELTA m2)
test('R4 M1: Ms Chen never says Mrs Hargreaves was brought back after she has died', () => {
    const r = play('m02_npc_patient_bed5', { spoke_to_player: true, bed2_crisis_over: true, bed2_arrested: true, bed2_back: true, patient_bed2_deceased: true }, 'hub');
    assert.match(r.text, /She was talking to me at midnight/); // PX part B M11: the death line no longer names the death outright
    assert.doesNotMatch(r.text, /brought Mrs Hargreaves back/);
    const r2 = play('m02_npc_patient_bed5', { spoke_to_player: true, said_death_bed2: true, bed2_crisis_over: true, bed2_arrested: true, bed2_back: true, patient_bed2_deceased: true }, 'hub');
    assert.doesNotMatch(r2.text, /brought Mrs Hargreaves back|caught Mrs Hargreaves in time/);
});

test('R4 m1: the post-decision first_words choices set said_route, so the route is not repeated as hearsay', () => {
    const cases = [
        [{ ransom_decision_made: true, paid_ransom: true }, /screens are back/i],
        [{ ransom_decision_made: true, ward_recovering: true }, /Four more hours/],
        [{ ransom_decision_made: true }, /Eight more hours/],
    ];
    for (const [vars, re] of cases) {
        const s = open('m02_npc_patient_bed5', vars, 'first_words');
        const r = run(s);
        const i = r.choices.findIndex(c => re.test(c));
        assert.ok(i >= 0, `choice ${re} offered`);
        s.ChooseChoiceIndex(i);
        run(s);
        assert.equal(s.variablesState.said_route, true, `said_route after ${re}`);
        const next = again(s, 'hub');
        assert.doesNotMatch(next.text, /I'm told|I shall keep watching for them|screens are (back|coming back) all down the row/);
    }
});

test('R4 m2: Raval says "We got Mrs Hargreaves back" once before a decision, and still opens with a line after', () => {
    const s = open('m02_npc_roaming_nurse', { bed2_crisis_over: true, bed2_arrested: true, bed2_back: true });
    const first = run(s);
    assert.match(first.text, /We got Mrs Hargreaves back/);
    const second = again(s, 'start');
    assert.doesNotMatch(second.text, /We got Mrs Hargreaves back/);
    assert.ok(second.lines.length >= 2 && second.choices.length > 0, 'later talk still has lines and a choice');
});
