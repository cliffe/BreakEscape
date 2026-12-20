// m02 S10b: the press terminal's ward-status block, the reconsider way-out and the credits
// death counts and WARD 3 PUMP lines (PLAN_R5 2.4.4, 5.11, 6.5, 2.4.5). The ink route files
// (scripts/ink_runtime_check/m02_routes/r*_press*.json) play the terminal; this test pins the
// same block per route through inkjs and the credits through the engine's condition grammar.
// Run with: node --test test/js/m02-press-terminal.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const ERB = join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb');
const INK = join(root, 'scenarios/m02_ransomed_trust/ink/m02_object_press_terminal');
const inkjs = (await import(join(root, 'public/break_escape/assets/vendor/ink.js'))).default;

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(ERB)})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const CREDITS = findAll(SC, n => Array.isArray(n.credits))[0].credits;

// The terminal's text at these globals (start knot, then the first choices).
function press(globals, knot = 'start') {
    const s = new inkjs.Story(readFileSync(INK + '.json', 'utf8').replace(/^﻿/, ''));
    const base = { backdoor_fully_exploited: true, flag_proftpd_submitted: true, ransom_decision_made: true, restore_aftermath_shown: true };
    for (const [k, v] of Object.entries({ ...base, ...globals })) if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = []; while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); }
    return { lines, text: lines.join('\n'), choices: s.currentChoices.map(c => c.text), s };
}
const ROUTE = {
    ransom: { paid_ransom: true, ward_recovering: true },
    ghost: { ghost_keys_used: true, ward_recovering: true },
    combined: { ward_recovering: true },
    escrow: { slow_path_window_open: true },
};
const ARRESTED_KNOWN = { bed2_arrested: true, bed2_arrest_known_at_decision: true, bed2_warning_seen: true };

test('the bundle names neither SAFETYNET nor ENTROPY', () => {
    const p = press(ROUTE.escrow);
    assert.ok(!/SAFETYNET/i.test(p.text), 'no SAFETYNET in the opening screen');
    assert.match(p.text, /Incident record: how the attackers got in and how the wards are being recovered/);
    const src = readFileSync(INK + '.ink', 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    assert.ok(!/SAFETYNET/i.test(src), 'no SAFETYNET in any player-visible line');
});

test('ward-status block per route', () => {
    assert.match(press(ROUTE.ransom).text, /WARD STATUS · Bay B: 1 died before monitoring returned, family present · 1 stable on returned monitoring/);
    assert.match(press(ROUTE.combined).text, /WARD STATUS · Bay B: 2 deteriorating, families called$/m);
    assert.match(press(ROUTE.ghost).text, /WARD STATUS · Bay B: 1 died before monitoring returned, family present · 1 stable on returned monitoring/);
    assert.match(press(ROUTE.escrow).text, /WARD STATUS · Bay B: 2 deteriorating, families called · Renal: one dialysis line failing, renal team called/);
    for (const k of ['ransom', 'ghost', 'combined']) assert.ok(!/Renal|Bed 4/.test(press(ROUTE[k]).text), `${k}: no Renal or Bed 4 line`);
});

test('Bed 4 line follows what happened to Pryce (escrow alone only)', () => {
    assert.match(press(ROUTE.escrow).text, /Ward 3 Bed 4: ventilator out of sync, nurse needed/);
    assert.match(press({ ...ROUTE.escrow, bed4_manually_stabilised: true }).text, /Ward 3 Bed 4: on manual ventilation/);
    assert.match(press({ ...ROUTE.escrow, patient_bed4_deceased: true }).text, /Ward 3 Bed 4: died/);
    assert.ok(!/Bed 4/.test(press({ ...ROUTE.combined, patient_bed4_deceased: true }).text));
});

test('settled-fate rule: Bed 2 died once arrested before the choice, warning seen, and not a fast restore', () => {
    // S10c: settled but not dead yet reads as failing, as the ops board does; "died" only once the world has her dead
    assert.match(press({ ...ROUTE.escrow, ...ARRESTED_KNOWN }).text, /Ward 3 Bed 2: failing on paper obs, not expected to recover/, 'settled, timer global not set yet');
    assert.doesNotMatch(press({ ...ROUTE.escrow, ...ARRESTED_KNOWN }).text, /Bed 2: died/);
    assert.match(press({ ...ROUTE.escrow, ...ARRESTED_KNOWN, patient_bed2_deceased: true }).text, /Ward 3 Bed 2: died/);
    assert.match(press({ ...ROUTE.escrow, patient_bed2_deceased: true }).text, /Ward 3 Bed 2: died/);
    // a player who read the escrow tile and then chose a faster route is not counted
    for (const k of ['ransom', 'ghost', 'combined']) {
        const t = press({ ...ROUTE[k], ...ARRESTED_KNOWN }).text;
        assert.ok(!/Bed 2: died/.test(t), k);
    }
    // arrest after an early choice, or the warning never shown: survived, holding
    assert.match(press({ ...ROUTE.escrow, bed2_arrested: true }).text, /Ward 3 Bed 2: post-arrest, holding/);
    assert.match(press({ ...ROUTE.escrow, bed2_arrested: true, bed2_arrest_known_at_decision: true }).text, /post-arrest, holding/);
    assert.ok(!/Bed 2/.test(press(ROUTE.escrow).text), 'no arrest: no Bed 2 line');
});

test('no gate on Reeves: the terminal opens with the decision menu once the two gates clear', () => {
    const p = press({ ...ROUTE.escrow, insider_identified: false, insider_confronted: false });
    assert.ok(p.choices.some(c => /Send it\. The trusts/.test(c)));
    assert.ok(press({ ...ROUTE.escrow, ransom_decision_made: false }).choices.every(c => !/Send it/.test(c)));
    assert.ok(!/WARD STATUS/.test(press({ ...ROUTE.escrow, ransom_decision_made: false }).text));
});

test('both confirms offer "Not yet. I\'ve people to see first." and no "reconsider"; it closes and returns to the menu', () => {
    for (const choice of [/Send it\. The trusts/, /Send nothing\. It stays/]) {
        const p = press(ROUTE.escrow);
        p.s.ChooseChoiceIndex(p.choices.findIndex(c => choice.test(c)));
        const tags = []; const lines = [];
        while (p.s.canContinue) { lines.push(p.s.Continue()); tags.push(...(p.s.currentTags || [])); }
        const ch = p.s.currentChoices.map(c => c.text);
        assert.ok(ch.includes("Not yet. I've people to see first."), ch.join('|'));
        assert.ok(!ch.some(c => /reconsider/i.test(c)));
        p.s.ChooseChoiceIndex(ch.indexOf("Not yet. I've people to see first."));
        const t2 = []; while (p.s.canContinue) { p.s.Continue(); t2.push(...(p.s.currentTags || [])); }
        assert.ok(t2.includes('exit_conversation'), 'closes the chat');
        assert.ok(p.s.currentChoices.some(c => /Send it\. The trusts/.test(c.text)), 'the decision menu is waiting');
        assert.equal(p.s.variablesState['awaiting_ambush'], false, 'does not start Reeves\'s ambush');
        assert.equal(p.s.variablesState['mission_complete'], false);
    }
});

// ------------------------------------------------------------------ credits

// The credits evaluate each condition as a JS expression over globalVars (scenario-music-events.js
// evaluateCondition), so parentheses are fine here.
const evalCond = (c, globalVars) => { try { return !!new Function('globalVars', `return (${c});`)(globalVars); } catch { return false; } };
const shown = globals => {
    const G = { ...SC.globalVariables, ...globals };
    return CREDITS.filter(e => !e.condition || evalCond(e.condition, G)).map(e => e.text);
};
const deaths = g => { const d = shown(g).filter(t => t.startsWith('PATIENT DEATHS')); assert.equal(d.length, 1, `exactly one death line at ${JSON.stringify(g)}: ${d}`); return +d[0].match(/DEATHS: (\d)/)[1]; };

test('credits death counts per route', () => {
    assert.equal(deaths({ paid_ransom: true, ward_recovering: true }), 1);
    assert.equal(deaths({ ward_recovering: true }), 2, 'combined');
    assert.equal(deaths({ ghost_keys_used: true, ward_recovering: true }), 1);
    assert.equal(deaths({ slow_path_window_open: true }), 4, 'escrow, Pryce not bagged');
    assert.equal(deaths({ slow_path_window_open: true, bed4_manually_stabilised: true }), 3, 'escrow, Pryce bagged');
    assert.equal(deaths({ slow_path_window_open: true, ...ARRESTED_KNOWN }), 5, 'escrow, Bed 2 settled');
    assert.equal(deaths({ slow_path_window_open: true, bed4_manually_stabilised: true, ...ARRESTED_KNOWN }), 4);
    assert.equal(deaths({ slow_path_window_open: true, bed4_manually_stabilised: true, bed2_arrested: true, bed2_arrest_known_at_decision: false }), 3, 'early escrow choice: she survives');
    // keyed on the settled fate, not the timer's global: the same count whether or not the timer ran
    assert.equal(deaths({ slow_path_window_open: true, bed2_arrest_known_at_decision: true, bed2_warning_seen: true, patient_bed2_deceased: true }), 5);
    // reading the escrow tile and then choosing a faster route does not add a death
    assert.equal(deaths({ ward_recovering: true, ...ARRESTED_KNOWN }), 2);
    assert.equal(deaths({ paid_ransom: true, ward_recovering: true, ...ARRESTED_KNOWN }), 1);
});

test('credits WARD 3 PUMP lines per strike outcome', () => {
    const pump = g => shown(g).filter(t => t.startsWith('WARD 3 PUMP'));
    assert.deepEqual(pump({ bed2_pump_hijacked: true, bed2_saved_at_bed: true }), ['WARD 3 PUMP: found and isolated']);
    assert.deepEqual(pump({ bed2_pump_hijacked: true, bed2_found_by_doyle: true, ghost_clinical_cut: true }), ['WARD 3 PUMP: cut at the source']);
    // C7: revived says so; an arrest that ended in her death, or one with no revive yet, does not
    assert.deepEqual(pump({ bed2_pump_hijacked: true, bed2_arrested: true, bed2_back: true }), ['WARD 3 PUMP: patient arrested, revived']);
    assert.deepEqual(pump({ bed2_pump_hijacked: true, bed2_arrested: true, bed2_back: true, patient_bed2_deceased: true }), ['WARD 3 PUMP: patient arrested']);
    assert.deepEqual(pump({ bed2_pump_hijacked: true, bed2_arrested: true }), ['WARD 3 PUMP: patient arrested']);
    // the two arrest entries sit together, in the old place,
    const idx = CREDITS.map(c => c.text);
    assert.equal(idx.indexOf('WARD 3 PUMP: patient arrested, revived'), idx.indexOf('WARD 3 PUMP: patient arrested') + 1);
    assert.equal(idx.indexOf('WARD 3 PUMP: patient arrested') - idx.indexOf('WARD 3 PUMP: cut at the source'), 1);
    // slice 5: the lead cannot be pulled before the strike, so there is no "cut before they used it" line
    assert.deepEqual(pump({ ghost_clinical_cut: true }), []);
    assert.ok(!CREDITS.some(c => /before they used it/.test(c.text || '')), 'no credits entry says cut before they used it');
    assert.ok(!shown({ bed2_pump_hijacked: true, bed2_saved_at_bed: true, ghost_clinical_cut: true }).some(t => /before they used it/.test(t)));
    assert.deepEqual(pump({}), [], 'no strike, no line');
    // r8a: saved at the bed, then port 17 pulled: "found and isolated" only (the cut is the debrief's line)
    assert.deepEqual(pump({ bed2_pump_hijacked: true, bed2_saved_at_bed: true, ghost_clinical_cut: true }), ['WARD 3 PUMP: found and isolated']);
});

test('S10c: a reopen at decision_menu reprints the ward status as it is now; leaving does not type it into the thread', () => {
    const p = press({ ...ROUTE.escrow, ...ARRESTED_KNOWN });
    p.s.ChooseChoiceIndex(p.choices.findIndex(c => /step away/.test(c)));
    const after = []; while (p.s.canContinue) after.push(p.s.Continue().trim());
    assert.ok(!after.some(l => /WARD STATUS/.test(l)), 'no status after the exit');
    p.s.variablesState['patient_bed2_deceased'] = true;
    p.s.ChoosePathString('decision_menu');
    const re = []; while (p.s.canContinue) re.push(p.s.Continue().trim());
    assert.ok(re.some(l => /Ward 3 Bed 2: died/.test(l)), re.join('|'));
    assert.ok(re.filter(Boolean).length <= 9);
});

test('reopen: the confirm warning is part of decision_menu, owns no choices of its own, and a rerun keeps the short header', () => {
    const p = press({ ...ROUTE.escrow });
    p.s.ChooseChoiceIndex(p.choices.findIndex(c => /Send it\. The trusts/.test(c)));
    const first = []; while (p.s.canContinue) first.push(p.s.Continue().trim());
    assert.ok(first.includes('CONFIRM SEND?'));
    assert.ok(!first.some(l => /WARD STATUS/.test(l)), 'no status typed again on the way to the confirm');
    // every choice on screen is owned by decision_menu, so a reopen re-runs it and keeps the confirm
    const owners = p.s.currentChoices.map(c => String(c.sourcePath).split('.')[0]);
    assert.deepEqual([...new Set(owners)], ['decision_menu']);
    p.s.variablesState['patient_bed2_deceased'] = true;
    p.s.ChoosePathString('decision_menu');
    const re = []; while (p.s.canContinue) re.push(p.s.Continue().trim());
    // R3 m28: the full warning prints once; a rerun shows only the header with the irreversible fact
    assert.ok(re.includes('CONFIRM SEND? A send cannot be recalled.'), re.join('|'));
    assert.ok(!re.some(l => /43 other trusts/.test(l)), 'the full warning is not repeated');
    assert.ok(p.s.currentChoices.some(c => /Confirmed\. Send it all/.test(c.text)));
});

test('reopen: decision_menu applies the same gates as start', () => {
    const p = press({ ...ROUTE.escrow, mission_complete: true }, 'decision_menu');
    assert.match(p.text, /Incident statement: DECIDED/);
    const q = press({ ...ROUTE.escrow, ransom_decision_made: false }, 'decision_menu');
    assert.match(q.text, /INCIDENT STATEMENT ON HOLD/);
    assert.match(q.text, /incident desk has logged no restore/);
    assert.ok(!/ST\. CATHERINE'S EMERGENCY COMMS RELAY/.test(q.text));
});

test('3A-T1 / 3A-T2: the bundle and the send screen name the backup appliance deferral', () => {
    const start = press(ROUTE.escrow).text;
    const sent = press(ROUTE.escrow, 'do_upload').text;
    for (const t of [start, sent]) assert.doesNotMatch(t, /security upgrade deferred|IT security deferral/);
    assert.match(start, /backup appliance replacement deferred/);
    assert.match(sent, /backup appliance deferral vs MRI approval/);
});
