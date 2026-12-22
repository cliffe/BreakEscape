// m02 story slice 3: the Emergency Comms Relay (knots in the press-terminal ink), the recovery
// console's death figures, the Bay B ward beat (Doyle's barks and HaX's twins) and the credits.
// Every expectation is read from the compiled ink or the rendered scenario; the strings written
// here are the plan's wording that the build must match, never a second copy of a scenario value.
// Run with: node test/js/m02-relay-console.test.mjs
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
const ERB = join(DIR, 'scenario.json.erb');
const INKDIR = join(DIR, 'ink');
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
const npc = id => { const f = findAll(SC, n => n.id === id && Array.isArray(n.eventMappings)); assert.equal(f.length, 1, `one NPC ${id}`); return f[0]; };
const HAX = npc('agent_0x99'), DOYLE = npc('ward_nurse');
const words = s => s.trim().split(/\s+/).length;

// ---------------------------------------------------------------- ink helpers

const inkPath = key => join(INKDIR, key);
const load = key => new inkjs.Story(readFileSync(inkPath(key) + '.json', 'utf8').replace(/^﻿/, ''));
// Plays a knot, collecting printed lines, tags and choices. Tunnel knots (->->) and any error
// are tolerated: the text printed before them is what is checked.
function play(key, knot, globals = {}) {
    const s = load(key);
    s.allowExternalFunctionFallbacks = true;
    s.onError = () => {};
    for (const [k, v] of Object.entries(globals)) if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [], tags = [];
    while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); tags.push(...(s.currentTags || [])); }
    return { lines, text: lines.join('\n'), tags, choices: s.currentChoices.map(c => c.text.trim()), s };
}
const T = 'm02_object_press_terminal';
const relay = (g, knot = 'start') => play(T, knot, { backdoor_fully_exploited: true, flag_proftpd_submitted: true, ransom_decision_made: true, restore_aftermath_shown: true, ...g });
const ROUTE = {
    ransom: { paid_ransom: true, ward_recovering: true },
    ghost: { ghost_keys_used: true, ward_recovering: true },
    combined: { ward_recovering: true },
    escrow: { slow_path_window_open: true },
};
const ARRESTED = { bed2_arrest_known_at_decision: true, bed2_warning_seen: true, patient_bed2_deceased: true };
const KEEP_WORD = 'Confirmed. Keep it internal, and break my word to Ghost.';
const knotNames = key => [...readFileSync(inkPath(key) + '.ink', 'utf8').matchAll(/^===\s*(?!function)(\w+)\s*===/gm)].map(m => m[1]);

// The eight end states of item 8, as globals.
const END_STATES = [
    [{ paid_ransom: true, ward_recovering: true }, 1],
    [{ ghost_keys_used: true, ward_recovering: true }, 1],
    [{ ward_recovering: true }, 2],
    [{ slow_path_window_open: true }, 4],
    [{ slow_path_window_open: true, bed4_manually_stabilised: true }, 3],
    [{ slow_path_window_open: true, bed2_arrest_known_at_decision: true, bed2_warning_seen: true, patient_bed2_deceased: true }, 5],
    [{ slow_path_window_open: true, bed4_manually_stabilised: true, bed2_arrest_known_at_decision: true, bed2_warning_seen: true, patient_bed2_deceased: true }, 4],
    [{ ward_recovering: true, bed2_arrest_known_at_decision: true, bed2_warning_seen: true }, 2],
];

// 1
test('1. no relay knot prints ENTROPY, SAFETYNET or Ghost at any end state (bar the one choice that keeps the word to Ghost, and its one signed interruption)', () => {
    const names = knotNames(T);
    assert.ok(names.includes('do_upload') && names.includes('decision_menu'), 'knots were found');
    for (const [g] of END_STATES) for (const deal of [false, true]) for (const knot of names) for (const pending of ['', 'upload', 'quiet']) {
        const p = relay({ ...g, ghost_deal_accepted: deal, pending }, knot);
        // PX fix M8: Ghost signs the one interruption the relay shows a player who took the deal and kept the bundle in.
        const seen = [...p.lines.filter(l => !/^> A DEAL IS A DEAL\. -- GHOST$/.test(l)), ...p.choices.filter(c => c !== KEEP_WORD)];
        for (const l of seen) assert.doesNotMatch(l, /ENTROPY|SAFETYNET|Ghost/i, `${knot} at ${JSON.stringify(g)} prints: ${l}`);
    }
    // onError is swallowed, so a knot that throws would print nothing and pass the loop above: the four main knots must print
    for (const knot of ['start', 'do_upload', 'do_stay_quiet', 'decision_recorded']) for (const [g] of END_STATES) {
        const p = relay({ ...g, mission_complete: knot === 'decision_recorded', exposed_hospital: true }, knot);
        assert.ok(p.lines.length > 0, `${knot} at ${JSON.stringify(g)} printed nothing`);
    }
});

// 2
test('2. start prints the one-send line and no line beginning Press or To the press', () => {
    for (const g of Object.values(ROUTE)) {
        const p = relay(g);
        assert.match(p.text, /One send, to the whole incident list/);
        for (const l of p.lines) assert.doesNotMatch(l, /^(Press|To the press)/, l);
    }
});

// 3
test('3. the send screen shows delivery and no replies; the record states only what was sent', () => {
    const p = relay(ROUTE.ransom, 'do_upload');
    assert.match(p.text, /Replies: none yet\./);
    assert.doesNotMatch(p.text, /acknowledged/);
    assert.match(p.lines.at(-1), /Press list: delivered to 14\.$/);
    const rec = relay({ ...ROUTE.ransom, exposed_hospital: true, mission_complete: true }, 'decision_recorded');
    assert.match(rec.text, /Status: SENT\./);
    assert.doesNotMatch(rec.text, /repl|acknowledg/i);
});

// 4
test('4. send nothing prints no closed, CLOSED or stand-down', () => {
    for (const knot of ['confirm_stay_quiet', 'do_stay_quiet']) for (const deal of [false, true]) {
        const p = relay({ ...ROUTE.ghost, ghost_deal_accepted: deal }, knot);
        assert.ok(p.lines.length > 0, knot);
        assert.doesNotMatch(p.text, /closed|stand-down/i, knot);
    }
});

// 5
test('5. the confirm choice names the word to Ghost only when Ghost\'s keys ran the restore (S2-1); both reach do_stay_quiet', () => {
    for (const [deal, want, other] of [[false, 'Confirmed. Keep it internal.', KEEP_WORD], [true, KEEP_WORD, 'Confirmed. Keep it internal.']]) {
        const p = relay({ ...ROUTE.ghost, ghost_deal_accepted: deal, ghost_keys_used: deal, pending: 'quiet' }, 'decision_menu');
        const mine = p.choices.filter(c => c.startsWith('Confirmed.'));
        assert.deepEqual(mine, [want], `deal=${deal}`);
        assert.ok(!p.choices.includes(other));
        p.s.ChooseChoiceIndex(p.choices.indexOf(want));
        const t = []; while (p.s.canContinue) t.push(p.s.Continue().trim());
        assert.ok(t.some(l => /^Nothing sent\./.test(l)), 'reaches do_stay_quiet');
        assert.equal(p.s.variablesState.exposed_hospital, false);
    }
    const both = relay({ ...ROUTE.ghost, ghost_deal_accepted: true, ghost_keys_used: true }, 'do_stay_quiet');
    assert.doesNotMatch(both.text, /INCOMING/);
});

// 5b (R3 m28)
test('5b. each confirm prints its full warning once; a re-run on the same confirm shows only the header', () => {
    for (const [choice, head, body] of [
        ['Send nothing. It stays inside the hospital.', 'CONFIRM: SEND NOTHING?', /stay inside the hospital/],
        ['Send it. The trusts and the press get everything.', 'CONFIRM SEND?', /Gary Whitlock's warnings become public/], // R4 m9: the confirm is two lines; the send warning is printed by the menu
    ]) {
        const p = relay(ROUTE.combined, 'decision_menu');
        p.s.ChooseChoiceIndex(p.choices.indexOf(choice));
        const first = []; while (p.s.canContinue) first.push(p.s.Continue().trim());
        assert.ok(first.some(l => l.startsWith(head)), head);
        assert.ok(first.some(l => body.test(l)), `${head}: full warning on the first pass`);
        // A reopen, or the phone re-running decision_menu after a global changed.
        p.s.ChoosePathString('decision_menu');
        const again = []; while (p.s.canContinue) { const t = p.s.Continue().trim(); if (t) again.push(t); }
        assert.ok(again.some(l => l.startsWith(head)), `${head}: header kept on a re-run`);
        assert.ok(!again.some(l => body.test(l)), `${head}: warning not reprinted`);
        assert.ok(again.some(l => l.startsWith(head) && /cannot be (recalled|reloaded)/.test(l)), `${head}: header keeps what cannot be undone`);
        assert.ok(p.s.currentChoices.some(c => c.text.startsWith('Confirmed.')), 'confirm still offered');
        // Not yet, then the same choice again: a fresh confirm prints the warning again.
        p.s.ChooseChoiceIndex(p.s.currentChoices.findIndex(c => c.text.startsWith('Not yet.')));
        while (p.s.canContinue) p.s.Continue();
        p.s.ChoosePathString('decision_menu');
        while (p.s.canContinue) p.s.Continue();
        p.s.ChooseChoiceIndex(p.s.currentChoices.findIndex(c => c.text === choice));
        const fresh = []; while (p.s.canContinue) fresh.push(p.s.Continue().trim());
        assert.ok(fresh.some(l => body.test(l)), `${head}: warning again on a fresh confirm`);
    }
});

// 6
test('6. the HaX texts that say the relay is the last thing are 25 words or fewer, on the right triggers', () => {
    const ms = HAX.eventMappings.filter(m => /last thing you do here/.test(m.sendTimedMessage?.message || ''));
    assert.equal(ms.length, 12);
    for (const m of ms) assert.ok(words(m.sendTimedMessage.message) <= 25, m.sendTimedMessage.message);
    const by = p => ms.filter(m => m.eventPattern === p);
    assert.equal(by('objective_task_completed:make_ransom_decision').length, 2);
    assert.ok(by('objective_task_completed:make_ransom_decision')[0].condition.includes('!globalVars.slow_path_window_open'));
    assert.equal(by('global_variable_changed:bed4_manually_stabilised').length, 2);
    assert.equal(by('global_variable_changed:patient_bed4_deceased').length, 2);
    assert.equal(by('global_variable_changed:ransom_decision_made').length, 2, 'both naming nudges carry the clause');
    assert.equal(by('objective_task_completed:submit_ghost_log_flag').length, 3, 'the late nudge, one per no-strike case');
    assert.equal(by('global_variable_changed:bed2_pump_reset').length, 1, 'the late nudge after the strike');
});

// 7
test('7. every route states its expected deaths in the at-risk bullet and the confirm note; the offline variant shows one figure', () => {
    const find = n => (n && typeof n === 'object') ? (n.backupRecoverySources ? n : Object.values(n).map(find).find(Boolean)) : null;
    const srcs = find(SC.rooms).backupRecoverySources;
    const src = id => { const s = srcs.find(x => x.id === id); assert.ok(s, id); return s; };
    const figure = { ransom_payment: '1', ghost_keys: '1', combined_recovery: '2', offline_keys_only: '3 to 5' };
    for (const [id, n] of Object.entries(figure)) {
        const s = src(id);
        const lists = [s.bullets, ...(s.whenAvailable?.bullets ? [s.whenAvailable.bullets] : [])];
        for (const b of lists) {
            const hits = b.filter(x => /Expected deaths/.test(x));
            assert.equal(hits.length, 1, `${id}: one figure`);
            assert.ok(hits[0].endsWith(`Expected deaths: ${n}.`), hits[0]);
            assert.ok(hits[0].startsWith('At risk'), 'the figure sits in the at-risk bullet');
        }
        // R4 B2 t3: the pay and Ghost-keys panels state the figure once, in the bullet; their confirm notes no longer repeat it
        if (id === 'ransom_payment' || id === 'ghost_keys') assert.doesNotMatch(s.confirmNote, /Expected deaths/, `${id} confirm note`);
        else assert.ok(s.confirmNote.endsWith(`Expected deaths: ${n}.`), `${id} confirm note`);
    }
    assert.match(src('combined_recovery').bullets[0], /checked against the offline keys/);
    assert.doesNotMatch(src('combined_recovery').bullets[0], /cannot be checked/);
    for (const b of [src('ghost_keys').bullets[0], src('ghost_keys').whenAvailable.bullets[0]]) assert.match(b, /cannot be checked against the offline keys/);
    const v = src('offline_keys_only').variants.find(x => /bed2_arrested/.test(x.condition));
    assert.ok(v.confirmNote.endsWith('Expected deaths: 4 to 5.'));
    const shown = [...v.bullets, ...(v.addBullets || [])];
    assert.equal(shown.filter(x => /Expected deaths/.test(x)).length, 1);
    assert.ok(v.bullets[0].endsWith('Expected deaths: 4 to 5.'));
});

// 8
const evalCond = (c, globalVars) => { try { return !!new Function('globalVars', `return (${c});`)(globalVars); } catch { return false; } };
const shownCredits = g => { const G = { ...SC.globalVariables, ...g }; return CREDITS.filter(e => !e.condition || evalCond(e.condition, G)).map(e => e.text); };
test('8. exactly one PATIENT DEATHS credit line shows in each end state, with the count', () => {
    for (const [g, n] of END_STATES) {
        const d = shownCredits(g).filter(t => t.startsWith('PATIENT DEATHS'));
        assert.equal(d.length, 1, `${JSON.stringify(g)}: ${d}`);
        assert.equal(+d[0].match(/DEATHS: (\d)/)[1], n, JSON.stringify(g));
    }
});

// 9 and 10
const timerBarks = DOYLE.eventMappings.filter(m => m.eventPattern === 'global_variable_changed:restore_aftermath_shown' && m.setGlobal?.bay_b_death_told === true);
// the restore-timer catch-ups only: PX part B added a third (bay_b_cr_death) that is tested elsewhere
const catchUps = DOYLE.eventMappings.filter(m => m.eventPattern === 'room_entered:hospital_ward' && /bay_b_death_told/.test(m.condition || '') && /restore_aftermath_shown/.test(m.condition || ''));
const twins = HAX.eventMappings.filter(m => m.eventPattern === 'global_variable_changed:restore_aftermath_shown' && /ward_nurse_ko === true/.test(m.condition || ''));
const isPaid = m => /paid_ransom === true/.test(m.condition), isFree = m => /ghost_keys_used === true/.test(m.condition);

test('9. Doyle\'s two timer barks, her two catch-ups and HaX\'s two twins: text, flags, once-only and position', () => {
    assert.equal(timerBarks.length, 2); assert.equal(catchUps.length, 2); assert.equal(twins.length, 2);
    const bark = timerBarks[0].bark;
    assert.match(bark, /She died/);
    assert.ok(words(bark) <= 30);
    for (const m of timerBarks) assert.equal(m.bark, bark, 'one string, one clip');
    // PX part B 5: the catch-ups now say what she sees on the ward, one string for both routes
    for (const m of catchUps) assert.equal(m.bark, "We lost one in Bay B. I couldn't get there. Her family's in there with her.");
    for (const m of twins) { assert.ok(words(m.sendTimedMessage.message) <= 25, m.sendTimedMessage.message); assert.doesNotMatch(m.sendTimedMessage.message, /rang/); }
    for (const m of [...timerBarks, ...catchUps, ...twins]) assert.equal(m.onceOnly, true);
    for (const m of twins) assert.equal(m.setGlobal.bay_b_death_told, true);
    for (const m of catchUps) assert.equal(m.setGlobal, undefined, 'a catch-up writes nothing');
    assert.ok(isPaid(timerBarks[0]) !== isFree(timerBarks[0]) && isPaid(timerBarks[0]) !== isPaid(timerBarks[1]));
    const hi = HAX.eventMappings.indexOf(twins[0]);
    assert.equal(HAX.eventMappings.indexOf(twins[1]), hi + 1, 'the twins are adjacent');
    assert.ok(isPaid(twins[0]) && isFree(twins[1]), 'paid then free keys');
    assert.ok(hi >= 114, 'after every earlier HaX mapping');
    const lastBackup = HAX.eventMappings.map((m, i) => m.eventPattern === 'global_variable_changed:backup_recovery_source' ? i : -1).reduce((a, b) => Math.max(a, b));
    assert.ok(hi > lastBackup, 'after the four backup_recovery_source mappings');
    const ci = DOYLE.eventMappings.indexOf(catchUps[0]);
    assert.equal(DOYLE.eventMappings.indexOf(catchUps[1]), ci + 1, 'the catch-ups are adjacent');
    assert.ok(isPaid(catchUps[0]) && isFree(catchUps[1]), 'paid then free keys');
    assert.ok(ci >= 15);
});

// Fires a list of mappings at an event with the engine's rules: a false condition leaves the
// once-only count alone, onceOnly blocks a second firing, setGlobal runs on a firing.
function world(globals) {
    const G = { ...SC.globalVariables, ...globals };
    const used = new Set(), spoke = [];
    const fire = (mappings, event, value, listening = true) => {
        if (!listening) return;
        for (const m of mappings) {
            if (m.eventPattern !== event || (m.onceOnly && used.has(m))) continue;
            if (m.condition && !new Function('value', 'globalVars', `return (${m.condition});`)(value, G)) continue;
            used.add(m);
            if (m.setGlobal) Object.assign(G, m.setGlobal);
            // a delayed bark is re-checked after its barkDelay, once its own setGlobal has run
            if (m.bark && m.barkDelay) assert.ok(new Function('value', 'globalVars', `return (${m.condition});`)(value, G), 'bark still valid after its own setGlobal');
            spoke.push(m);
        }
    };
    return { G, spoke, fire };
}
const SIX = [...timerBarks, ...catchUps, ...twins];
const spokenSix = w => w.spoke.filter(m => SIX.includes(m));
const TIMER = 'global_variable_changed:restore_aftermath_shown';

test('10. exactly one of the six speaks on each one-death route, in each case; none on the combined or offline routes', () => {
    for (const route of [ROUTE.ransom, ROUTE.ghost]) {
        // timer fires with Doyle listening
        let w = world({ ...route, restore_aftermath_shown: true, in_hospital_ward: true });
        w.fire(DOYLE.eventMappings, TIMER, true); w.fire(HAX.eventMappings, TIMER, true);
        assert.deepEqual(spokenSix(w).map(m => m.bark ? 'doyle' : 'hax'), ['doyle']);
        assert.equal(w.G.bay_b_death_told, true);
        w.fire(DOYLE.eventMappings, 'room_entered:hospital_ward', 'hospital_ward');
        assert.equal(spokenSix(w).length, 1, 'no catch-up after the timer bark');
        // timer fires while Doyle is not listening (a reload), then the player walks in twice
        w = world({ ...route, restore_aftermath_shown: true, in_hospital_ward: true });
        w.fire(DOYLE.eventMappings, TIMER, true, false); w.fire(HAX.eventMappings, TIMER, true);
        assert.equal(spokenSix(w).length, 0, 'nothing at the timer');
        assert.notEqual(w.G.bay_b_death_told, true);
        w.fire(DOYLE.eventMappings, 'room_entered:hospital_ward', 'hospital_ward');
        assert.equal(spokenSix(w).length, 1, 'the catch-up on entry');
        assert.ok(spokenSix(w)[0].bark);
        assert.notEqual(w.G.bay_b_death_told, true, 'the catch-up leaves the flag alone');
        w.fire(DOYLE.eventMappings, 'room_entered:hospital_ward', 'hospital_ward');
        assert.equal(spokenSix(w).length, 1, 'nothing on a second entry');
        // Doyle knocked out: the twin only
        w = world({ ...route, restore_aftermath_shown: true, ward_nurse_ko: true, in_hospital_ward: true });
        w.fire(DOYLE.eventMappings, TIMER, true); w.fire(HAX.eventMappings, TIMER, true);
        w.fire(DOYLE.eventMappings, 'room_entered:hospital_ward', 'hospital_ward');
        assert.deepEqual(spokenSix(w).map(m => m.bark ? 'doyle' : 'hax'), ['hax']);
        assert.equal(w.G.bay_b_death_told, true);
        // PX part B: the player is off the ward when the timer fires, so Doyle's bark is gated out; HaX texts the news instead
        w = world({ ...route, restore_aftermath_shown: true, in_hospital_ward: false });
        w.fire(DOYLE.eventMappings, TIMER, true); w.fire(HAX.eventMappings, TIMER, true);
        assert.equal(spokenSix(w).length, 0, 'no Doyle bark off the ward');
        const offWard = HAX.eventMappings.filter(m => w.spoke.includes(m) && m.sendTimedMessage);
        assert.equal(offWard.length, 1, 'one HaX text instead');
        assert.match(offWard[0].sendTimedMessage.message, /Ward 3 just rang/);
        assert.notEqual(w.G.bay_b_death_told, true, 'the text writes nothing; the catch-up is the visible change on the next entry');
        w.fire(DOYLE.eventMappings, 'room_entered:hospital_ward', 'hospital_ward');
        assert.equal(spokenSix(w).length, 1, 'her catch-up plays on the next walk onto the ward');
    }
    for (const route of [ROUTE.combined, ROUTE.escrow]) for (const ko of [false, true]) {
        const w = world({ ...route, restore_aftermath_shown: true, ward_nurse_ko: ko, in_hospital_ward: true });
        w.fire(DOYLE.eventMappings, TIMER, true); w.fire(HAX.eventMappings, TIMER, true);
        w.fire(DOYLE.eventMappings, 'room_entered:hospital_ward', 'hospital_ward');
        assert.equal(spokenSix(w).length, 0, JSON.stringify(route));
    }
});

// 11
test('11. the hold: nothing goes out until the ward report is in, on every route', () => {
    for (const g of Object.values(ROUTE)) for (const knot of ['start', 'decision_menu']) {
        const p = relay({ ...g, restore_aftermath_shown: false }, knot);
        assert.match(p.text, /INCIDENT STATEMENT ON HOLD/);
        assert.match(p.text, /taking a report from every ward/);
        assert.deepEqual(p.choices, ['Step away from the relay.']);
        assert.doesNotMatch(p.text, /WARD STATUS/);
        const q = relay({ ...g, restore_aftermath_shown: false, pending: 'upload' }, knot);
        assert.equal(q.s.variablesState.mission_complete, false);
        assert.ok(!q.tags.some(t => /mission_complete|complete_task/.test(t)));
        assert.deepEqual(q.choices, ['Step away from the relay.']);
    }
    for (const g of Object.values(ROUTE)) {
        const back = relay(g, 'relay_locked_aftermath_choices');
        assert.ok(back.choices.some(c => /^Send it\./.test(c)) && back.choices.some(c => /^Send nothing\./.test(c)), 'the reopen returns to the decision menu');
    }
    const early = relay({ ransom_decision_made: false, restore_aftermath_shown: false });
    assert.match(early.text, /INCIDENT STATEMENT ON HOLD/); assert.match(early.text, /logged no restore/);
    const busy = relay({ ...ROUTE.ransom, bed2_ward_busy: true, restore_aftermath_shown: false });
    assert.match(busy.text, /INCIDENT STATEMENT ON HOLD/); assert.match(busy.text, /Ward 3 has an emergency in progress/);
});

// 12
test('12. ward_status prints the Bay B death on the paid and free-keys routes', () => {
    for (const g of [ROUTE.ransom, ROUTE.ghost]) assert.match(relay(g, 'ward_status').text, /Bay B: 1 died before monitoring returned, family present/);
    for (const g of [ROUTE.combined, ROUTE.escrow]) assert.doesNotMatch(relay(g, 'ward_status').text, /died before monitoring returned/);
});

// 13
test('13. the relay object says the incident desk keys ward and recovery status in by hand', () => {
    const o = findAll(SC, n => n.id === 'press_terminal' && n.observations);
    assert.equal(o.length, 1);
    assert.match(o[0].observations, /incident desk keys ward and recovery status into it by hand/);
});

// 14
const isComment = l => /^\s*\/\//.test(l);
const inkLines = key => readFileSync(inkPath(key) + '.ink', 'utf8').split('\n').map(l => l.replace(/\s\/\/.*$/, '')).filter(l => !isComment(l));
const scenarioStrings = (node, skip = new Set(), out = []) => {
    if (typeof node === 'string') out.push(node);
    else if (Array.isArray(node)) node.forEach(x => scenarioStrings(x, skip, out));
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) if (!skip.has(k)) scenarioStrings(v, skip, out);
    return out;
};
const SKIP_KEYS = new Set(['_comment', 'puzzle_graph_note', 'id', 'needs', 'requiresGlobal', 'condition', 'sprite', 'setsGlobal', 'variantSetsGlobal', 'setGlobal', 'eventPattern', 'phoneId', 'type', 'src', 'path']);
test('14a. the rename: no press or comms terminal wording is left outside comments', () => {
    const re = /press terminal|comms terminal|communications terminal|that terminal|boardroom terminal|from the terminal|close the terminal|press relay/i;
    for (const key of ['m02_object_press_terminal', 'm02_phone_agent0x99', 'm02_npc_asset', 'm02_npc_security_guard'])
        for (const l of inkLines(key)) assert.doesNotMatch(l, re, `${key}: ${l}`);
    for (const s of scenarioStrings(SC, SKIP_KEYS)) assert.doesNotMatch(s, re, s.slice(0, 120));
    for (const s of scenarioStrings(SC, SKIP_KEYS).filter(x => /\s/.test(x))) assert.doesNotMatch(s, /conference/i, s.slice(0, 120));
    for (const l of inkLines('m02_object_press_terminal')) assert.doesNotMatch(l, /transmi|ENTROPY|SAFETYNET/i, l);
});
test('14b. the console: no attacker names, escrow wording or the old terminal wording in the route text or the ops board', () => {
    const re = /ENTROPY|Ghost|escrow|key material|Ransomware Incorporated|SAFETYNET|press terminal|Air-gapped|unwrap/i;
    const find = n => (n && typeof n === 'object') ? (n.backupRecoverySources ? n : Object.values(n).map(find).find(Boolean)) : null;
    const sources = find(SC.rooms).backupRecoverySources;
    const skip = new Set([...SKIP_KEYS, 'name']); // route names are slice 1's
    for (const s of scenarioStrings(sources, skip)) assert.doesNotMatch(s, re, s.slice(0, 120));
    const board = findAll(SC, n => n.name === 'Emergency Ops Board' && Array.isArray(n.textVariants))[0];
    assert.ok(board);
    for (const s of [board.text, ...board.textVariants.map(v => v.value)]) assert.doesNotMatch(s, re, s);
});
test('14c. the debrief: none of the retired words outside VAR lines, comments and the manifesto condition', () => {
    const re = /lesson|manifesto|press terminal|that terminal|closed the terminal|conference|escrow|key material|staging cache|forty-five|forty-plus|true believer|unwrap/i;
    for (const l of inkLines('m02_closing_debrief')) {
        if (/^\s*VAR\s/.test(l)) continue;
        assert.doesNotMatch(l.split('lore_ghosts_manifesto_found').join(''), re, l);
    }
});

// 15
test('15. the ambush narration says what the player just did (close the relay) and the send lines come before it, not here', () => {
    // PX fix M3: the send or the no-send prints on its own screen, so the ambush no longer repeats it.
    for (const exposed of [true, false]) {
        const p = play('m02_npc_asset', 'press_terminal_ambush', { exposed_hospital: exposed });
        assert.match(p.text, /You close the relay\. Behind you, unhurried, /);
        assert.doesNotMatch(p.text, /The relay confirms the send|without sending anything/);
        assert.doesNotMatch(p.text, /transmission|terminal/i);
    }
    // PX fix m2: a player who never met him is not told his name.
    assert.match(play('m02_npc_asset', 'press_terminal_ambush', {}).text, /a man in a plain suit, who was by the relay when you came in/);
});

// the guard from the plan for 3A-T1 / 3A-T2 lives in m02-press-terminal.test.mjs

test('11. the ward-nurse catch-ups wait while the strike is live and speak on the first later entry', () => {
    for (const route of [ROUTE.ransom, ROUTE.ghost]) {
        // restore chosen before flag 4, timer fired with Doyle unregistered, then flag 4 armed the strike
        const w = world({ ...route, restore_aftermath_shown: true, bed2_crisis_live: true, bed2_ward_busy: true, bed2_pump_hijacked: true });
        w.fire(DOYLE.eventMappings, 'room_entered:hospital_ward', 'hospital_ward');
        assert.equal(spokenSix(w).length, 0, 'no catch-up on entry while the strike is live');
        // the strike ends (the real mappings clear both flags), the player walks in again
        Object.assign(w.G, { bed2_crisis_live: false, bed2_ward_busy: false });
        w.fire(DOYLE.eventMappings, 'room_entered:hospital_ward', 'hospital_ward');
        assert.equal(spokenSix(w).length, 1, 'the catch-up on the first entry after the strike');
        assert.ok(spokenSix(w)[0].bark);
    }
    assert.ok(catchUps.every(m => /!globalVars\.bed2_ward_busy/.test(m.condition)), 'both catch-ups carry the clause');
});
