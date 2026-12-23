// m02 implementation review R1 (findings 1, 3, 4, 8, 9, 10, 11): the press terminal holds while Ward 3
// is in its strike, Ghost and Mrs Hargreaves speak true lines, the timed texts are spaced, the ops board
// agrees with the press terminal, and the two edited voiced lines read as intended.
// Run with: node --test test/js/m02-impl-r1-fixes.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const inkjs = (await import(join(root, 'public/break_escape/assets/vendor/ink.js'))).default;

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const npc = id => findAll(SC.rooms, n => n.id === id && n.eventMappings)[0];
const words = s => s.trim().split(/\s+/).length;

function play(file, knot, globals = {}, { pick = null } = {}) {
    const s = new inkjs.Story(readFileSync(join(DIR, 'ink', file + '.json'), 'utf8').replace(/^﻿/, ''));
    s.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(globals)) if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [], tags = [];
    while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); tags.push(...s.currentTags); }
    return { lines, text: lines.join('\n'), tags, choices: s.currentChoices.map(c => c.text), s };
}

// ---- finding 1: the press terminal holds while Ward 3 is busy
const GATES = { backdoor_fully_exploited: true, flag_proftpd_submitted: true, ransom_decision_made: true, restore_aftermath_shown: true };
for (const knot of ['start', 'decision_menu']) {
    test(`press terminal (${knot}): held while bed2_ward_busy, with a short plain reason that points to Ward 3`, () => {
        const p = play('m02_object_press_terminal', knot, { ...GATES, bed2_ward_busy: true });
        assert.match(p.text, /STATEMENT ON HOLD/);
        assert.match(p.text, /Ward 3/);
        assert.deepEqual(p.choices, ['Step away from the relay.'], 'no way to transmit or stay quiet');
        assert.ok(!/Send it|Send nothing|Confirmed/.test(p.choices.join()), 'no decision choice offered');
        for (const l of p.lines) assert.ok(words(l) <= 30, l);
    });
    test(`press terminal (${knot}): the decision is offered again once Ward 3 is clear`, () => {
        const p = play('m02_object_press_terminal', knot, { ...GATES, bed2_ward_busy: false });
        assert.ok(p.choices.some(c => /Send it\. The trusts/.test(c)));
    });
}
test('press terminal: a confirm screen already pending is held too when Ward 3 goes busy (reopen path)', () => {
    const p = play('m02_object_press_terminal', 'decision_menu', { ...GATES, bed2_ward_busy: true, pending: 'upload' });
    assert.match(p.text, /STATEMENT ON HOLD/);
    assert.ok(!p.tags.some(t => /mission_complete/.test(t)));
    assert.deepEqual(p.choices, ['Step away from the relay.']);
});
test('press terminal: the hold lifts on a reopen once the ward is clear, and the other gates still come first', () => {
    const held = play('m02_object_press_terminal', 'relay_locked_ward_choices', { ...GATES, bed2_ward_busy: false });
    assert.ok(held.choices.some(c => /Send it\. The trusts/.test(c)), 'the check sends a clear ward back to start');
    const early = play('m02_object_press_terminal', 'start', { backdoor_fully_exploited: false, ransom_decision_made: true, bed2_ward_busy: true });
    assert.match(early.text, /LOCKED|FAILED AUTHENTICATION/);
    const undecided = play('m02_object_press_terminal', 'start', { backdoor_fully_exploited: true, flag_proftpd_submitted: true, ransom_decision_made: false, bed2_ward_busy: true });
    assert.match(undecided.text, /Ward 3/, 'busy ward holds before the incident gate');
});
test('press terminal: mission_complete is only set below the gates (no other path sets it in this file)', () => {
    const src = readFileSync(join(DIR, 'ink/m02_object_press_terminal.ink'), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    const setters = src.split('\n').filter(l => /#set_global:mission_complete:true/.test(l));
    assert.equal(setters.length, 2, 'close_decision and the ambush backstop only');
});

// ---- finding 3: Ghost does not report her death before it happens
const SETTLED = { bed2_arrest_known_at_decision: true, bed2_warning_seen: true, ward_recovering: false };
test('Ghost: "It cost Mrs Hargreaves her life" only once she has died; before, a true future line', () => {
    const alive = play('m02_phone_ghost', 'ransom_refused_response', { ...SETTLED, patient_bed2_deceased: false });
    assert.doesNotMatch(alive.text, /It cost Mrs Hargreaves her life/);
    assert.match(alive.text, /It will cost Mrs Hargreaves her life\./);
    const dead = play('m02_phone_ghost', 'ransom_refused_response', { ...SETTLED, patient_bed2_deceased: true });
    assert.match(dead.text, /It cost Mrs Hargreaves her life\./);
    const none = play('m02_phone_ghost', 'ransom_refused_response', { ...SETTLED, bed2_warning_seen: false });
    assert.doesNotMatch(none.text, /Hargreaves/);
});

// ---- finding 4: Mrs Hargreaves in the crisis and the arrest
test('Mrs Hargreaves: nothing ordinary during the crisis or the arrest; her usual chat otherwise', () => {
    const crisis = play('m02_npc_patient_bed2', 'start', { bed2_crisis_live: true });
    assert.deepEqual(crisis.lines, ['Mrs Hargreaves: Dizzy, love. Something\'s wrong.']);
    assert.ok(crisis.tags.includes('exit_conversation'));
    const arrest = play('m02_npc_patient_bed2', 'start', { bed2_arrested: true, bed2_back: false });
    assert.deepEqual(arrest.lines, ['Narrator: The crash team are working on her.']);
    assert.ok(arrest.tags.includes('exit_conversation'));
    const back = play('m02_npc_patient_bed2', 'start', { bed2_arrested: true, bed2_back: true, spoke_to_player: true, patient_bed2_state: 'critical' });
    assert.match(back.text, /Mrs Hargreaves is asleep/);
    assert.ok(back.tags.includes('exit_conversation'));
    const calm = play('m02_npc_patient_bed2', 'start', {});
    assert.match(calm.text, /that you, love/);
    for (const l of [...crisis.lines, ...arrest.lines]) assert.ok(words(l) <= 30);
});

// ---- finding 8: timed-text clusters
test('flag 4: one badge text per route, never both; the key drive pointer is gone (R4 M1/t2)', () => {
    const hax = npc('agent_0x99');
    const msgs = hax.eventMappings.filter(m => m.eventPattern === 'objective_task_completed:submit_ghost_log_flag' && /names the badge/.test(m.sendTimedMessage?.message || ''));
    // no-strike routes get it on the flag; a strike route gets it after the pump reset (mapping on bed2_pump_reset)
    assert.deepEqual(msgs.map(m => m.condition), [
        'globalVars.paid_ransom === true', 'globalVars.ghost_keys_used === true && !globalVars.paid_ransom',
        'globalVars.ward_nurse_ko === true && !globalVars.paid_ransom && !globalVars.ghost_keys_used',
        'globalVars.patient_bed2_ko === true && !globalVars.ward_nurse_ko && !globalVars.paid_ransom && !globalVars.ghost_keys_used']);
    for (const m of msgs) {
        assert.match(m.sendTimedMessage.message, /SC-4471/);
        assert.doesNotMatch(m.sendTimedMessage.message, /key drive/);
        assert.ok(words(m.sendTimedMessage.message) <= 30);
        assert.equal(m.sendTimedMessage.delay, 1500);
        assert.equal(m.onceOnly, true);
        assert.ok(!m.setGlobal, 'a text mapping that sets nothing');
    }
    // the original flag-4 mapping keeps its setGlobals and no longer carries text
    const orig = hax.eventMappings.find(m => m.eventPattern === 'objective_task_completed:submit_ghost_log_flag' && m.setGlobal && m.setGlobal.ghost_strike_go);
    assert.ok(orig && !orig.sendTimedMessage);
    // the first two keep their indexes (the server keys mappings by index)
    assert.equal(hax.eventMappings.indexOf(msgs[0]), 118);
    assert.equal(hax.eventMappings.indexOf(msgs[1]), 119);
});
test('key drive: the pairing text is sent only before the restore decision (round 2 F1)', () => {
    const hax = npc('agent_0x99');
    const pickup = hax.eventMappings.find(m => m.eventPattern === 'item_picked_up:text_file' && /entropy_key_material/.test(m.condition || ''));
    assert.ok(pickup.setGlobal.ghost_key_material_obtained && !pickup.sendTimedMessage);
    const text = hax.eventMappings.find(m => m.eventPattern === 'global_variable_changed:ghost_key_material_obtained');
    assert.equal(text.condition, 'value === true && !globalVars.ransom_decision_made');
    assert.match(text.sendTimedMessage.message, /Pair it with the offline keys/);
    assert.ok(!text.setGlobal && text.onceOnly === true);
    assert.equal(text.holdWhileGlobal, 'bed2_ward_busy', 'waits out the Ward 3 strike (live proof run 3)');
    assert.equal(hax.eventMappings.indexOf(text), 120, 'appended right after the two flag-4 texts; part B mappings follow it');
});
test('strike: HaX\'s Ward 3 text lands 1 to 2 s after Ghost\'s (R4 M1)', () => {
    const hijack = 'global_variable_changed:bed2_pump_hijacked';
    const ghost = npc('ghost').eventMappings.find(m => m.eventPattern === hijack && m.sendTimedMessage);
    const hax = npc('agent_0x99').eventMappings.find(m => m.eventPattern === hijack && m.sendTimedMessage);
    const gap = hax.sendTimedMessage.delay - ghost.sendTimedMessage.delay;
    assert.ok(gap >= 1000 && gap <= 2000);
    assert.equal(hax.sendTimedMessage.skipIfGlobal, 'ghost_clinical_cut');
});

// ---- finding 9 and 10: edited voiced lines
test('debrief: arrested Reeves is in custody, not walking out', () => {
    const p = play('m02_closing_debrief', 'insider_rolled_up', { insider_asset_exposed: true, exposed_hospital: false });
    assert.match(p.text, /He's in custody, and he stays a name in our files and nowhere else\./);
    assert.doesNotMatch(p.text, /walks out/);
});
test('briefing: the two narrator lines are each 30 words or fewer', () => {
    const p = play('m02_opening_briefing', 'start');
    const narr = p.lines.filter(l => /^Narrator:/.test(l));
    assert.ok(narr.length >= 2);
    for (const l of narr.slice(0, 2)) assert.ok(words(l.replace(/^Narrator:\s*/, '')) <= 30, l);
});

// ---- finding 11: the ops board agrees with the press terminal after an arrest
const board = findAll(SC.rooms, n => n.name === 'Emergency Ops Board')[0];
const holdsCond = (c, G) => new Function('globalVars', `return (${c});`)(G);
const boardText = G => (board.textVariants.find(v => holdsCond(v.condition, G)) || { value: board.text }).value;
const FAST = {
    ransom: { paid_ransom: true, ward_recovering: true },
    ghost: { ghost_keys_used: true, ward_recovering: true },
    combined: { ward_recovering: true }
};
for (const [route, g] of Object.entries(FAST)) {
    test(`ops board and press terminal agree on Bed 2 after an arrest on the ${route} route`, () => {
        const G = { restore_aftermath_shown: true, ...g, bed2_arrested: true };
        const t = play('m02_object_press_terminal', 'start', { ...GATES, ...g, bed2_arrested: true });
        assert.match(t.text, /Ward 3 Bed 2: post-arrest, holding/);
        assert.match(boardText(G), /Ward 3 Bed 2: post-arrest, holding/);
        const calm = { restore_aftermath_shown: true, ...g };
        assert.doesNotMatch(boardText(calm), /Bed 2/, 'no arrest, no Bed 2 line on either screen');
    });
}
