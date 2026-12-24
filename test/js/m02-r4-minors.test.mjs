// m02 R4 slice B1 (minors m2 to m9). Run with: node test/js/m02-r4-minors.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';
import { playDebrief } from './m02-debrief-helper.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const maps = id => findAll(SC.rooms, n => n.id === id && n.eventMappings)[0].eventMappings;
const holds = (c, value, G) => new Function('value', 'globalVars', 'data', `return (${c ?? 'true'});`)(value, G, {});
const inkSrc = f => readFileSync(join(DIR, 'ink', f), 'utf8');
const HAX = maps('agent_0x99');

test('m2: the scenario has catchHint false; Gary\'s cabinet permission completes investigate_gary_office, last, once', () => {
    assert.equal(SC.catchHint, false);
    const m = HAX.find(x => x.eventPattern === 'global_variable_changed:gary_cabinet_permission');
    assert.ok(m);
    assert.equal(m.completeTask, 'investigate_gary_office');
    assert.equal(m.onceOnly, true);
    assert.ok(holds(m.condition, true, {}) && !holds(m.condition, false, {}));
    assert.equal(HAX.indexOf(m), HAX.length - 24, 'then the five late naming-nudge rows, the three offline-keys twins, the three left_lobby setters, the B2 cabinet-opened flag, the vestibule setter and the ten PX lift rows');
});

test('m3: Reeves voices the grievance once in the ambush', () => {
    const src = inkSrc('m02_npc_asset.ink');
    assert.equal(src.split("On nights since July. Overtime nobody paid").length, 2);
});

test('m4: Ghost texts after the send on the refused-then-paid route, and the debrief says so', () => {
    const m = maps('ghost').find(x => x.eventPattern === 'global_variable_changed:exposed_hospital');
    assert.equal(m.eventPattern, 'global_variable_changed:exposed_hospital');
    assert.equal(m.onceOnly, true);
    assert.equal(m.sendTimedMessage.message, 'You paid me, and you sent it out as well. I only needed one of those.');
    assert.ok(holds(m.condition, true, { paid_ransom: true, ghost_deal_refused: true }));
    assert.ok(!holds(m.condition, true, { paid_ransom: false, ghost_deal_refused: true }));
    assert.ok(!holds(m.condition, true, { paid_ransom: true, ghost_deal_refused: false }));
    const paid = playDebrief({ ghost_deal_refused: true, paid_ransom: true }, { knot: 'hospital_exposed_path' }).text;
    assert.ok(paid.includes('Ghost got both. The trusts got the warning. That was worth more.'));
    const free = playDebrief({ ghost_deal_refused: true, paid_ransom: false }, { knot: 'hospital_exposed_path' }).text;
    assert.ok(!free.includes('Ghost got both'));
});

test('m5: Doyle names Bay B in the tour; the curtain line opens on the next ward visit after Bed 4 dies, with no pointer', () => {
    assert.ok(inkSrc('m02_npc_ward_nurse.ink').includes('Sister Doyle: Two in Bay B were critical before any of this.'));
    const m = maps('patient_bed4').at(-1);
    assert.equal(m.eventPattern, 'room_entered:hospital_ward');
    assert.equal(m.targetKnot, 'curtain_drawn');
    assert.equal(m.onceOnly, true);
    assert.ok(holds(m.condition, undefined, { patient_bed4_deceased: true }));
    assert.ok(!holds(m.condition, undefined, { patient_bed4_deceased: false }));
    assert.ok(!m.sendTimedMessage);
});

test('m6: Val\'s bark is last on her list; the report task no longer counts at the ending warning', () => {
    const m = maps('security_guard_patrol').at(-6);
    assert.equal(m.bark, "You said you'd tell me. Go on.");
    assert.equal(m.onceOnly, true);
    const done = { bed2_pump_reset: true, cover_restored: true, backdoor_fully_exploited: true, val_report_promised: true };
    assert.ok(holds(m.condition, undefined, done));
    // R1 M1: cover restored by Kim, Bernie or earn-it, with no "Deal.", gets no bark
    const { val_report_promised, ...unpromised } = done;
    assert.ok(!holds(m.condition, undefined, unpromised), 'no promise, no bark');
    assert.ok(!holds(m.condition, undefined, { ...done, val_report_promised: false }));
    assert.ok(!holds(m.condition, undefined, { ...done, val_reported_back: true }));
    assert.ok(!holds(m.condition, undefined, { ...done, guard_knocked_out: true }));
    const task = findAll(SC.objectives, n => n.taskId === 'tell_val_findings')[0];
    assert.ok(task, 'task found');
    assert.equal(task.endingCheck, false);
});

test('m7: left_lobby drops the ransom-note text; Val\'s-safe and drill texts wait for idle; the drill text and the 30 s nudges hold while Bed 4 is in crisis', () => {
    const note = HAX.find(x => /Ransom note read/.test(x.sendTimedMessage?.message || ''));
    assert.equal(note.sendTimedMessage.skipIfGlobal, 'left_lobby');
    for (const room of ['office_corridor', 'hospital_ward', 'staff_room']) {
        const s = HAX.find(x => x.eventPattern === `room_entered:${room}` && x.setGlobal?.left_lobby === true);
        assert.ok(s, room);
        assert.equal(s.onceOnly, true);
    }
    for (const t of [/^Keypad safe on Val/, /^Tonight's 'drill'/]) {
        const m = HAX.find(x => t.test(x.sendTimedMessage?.message || ''));
        assert.equal(m.sendTimedMessage.waitUntilIdle, true);
        assert.ok(m.sendTimedMessage.delay >= 12000, String(m.sendTimedMessage.delay));
    }
    const nudges = HAX.filter(x => x.holdWhileGlobal === 'bed4_crisis_live');
    assert.equal(nudges.length, 7, 'the drill text, both naming nudges, the three late no-strike nudges and the offline-keys text (phone B7)');
    assert.ok(nudges.some(x => /^Tonight's 'drill'/.test(x.sendTimedMessage?.message || '')));
    assert.ok(HAX.some(x => x.setGlobal?.bed4_crisis_live === true && x.setGlobal?.slow_path_window_open === true));
    const closers = HAX.filter(x => x.setGlobal && 'bed4_window_closed' in x.setGlobal);
    assert.equal(closers.length, 2);
    for (const c of closers) assert.ok(!('bed4_crisis_live' in c.setGlobal), 'the timer clears it, after the news');
    const news = SC.timers.find(t => t.id === 'bed4_news_settled');
    assert.deepEqual([news.startOnGlobal, news.delayMs, news.setGlobal], ['bed4_window_closed', 15000, { bed4_crisis_live: false, bed4_news_settled: true }]);
    assert.equal(SC.globalVariables.bed4_crisis_live, false);
    assert.equal(SC.globalVariables.left_lobby, false);
});

test('m8: one ghost_keys text; the PIN-safe hub choice goes once the ladder is given; cover_burned_who is one answer', () => {
    const keys = HAX.filter(x => x.eventPattern === 'global_variable_changed:backup_recovery_source' && x.condition === "value === 'ghost_keys'");
    assert.equal(keys.length, 1);
    assert.match(keys[0].sendTimedMessage.message, /^Ghost's keys are in\./);
    const retired = HAX.filter(x => /^Ghost's keys are running the restore/.test(x.sendTimedMessage?.message || ''));
    for (const m of retired) assert.equal(m.condition, 'false', 'the old 24 s text is retired in place');
    const ink = inkSrc('m02_phone_agent0x99.ink');
    assert.match(ink, /not pin_hint_plaque_given\} \[I need the offline backup keys\]/);
    assert.ok(!ink.includes('If Ghost wanted you stopped'));
    assert.ok(!ink.includes('Which means somebody on the staff is helping them'));
});

test('m9: the press confirm screen shows two lines', () => {
    const src = inkSrc('m02_object_press_terminal.ink');
    const body = src.split('=== confirm_upload ===')[1].split('->->')[0];
    const spoken = body.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//') && !l.startsWith('#') && l !== 'CONFIRM SEND?' && !/^[{}]/.test(l));
    // R4 B2 UB8: one extra line, only when the inside man has been exposed
    assert.deepEqual(spoken, ["Gary Whitlock's warnings become public.", "The inside man's name goes out with them.", 'It goes out in your name.']);
    assert.match(body, /\{insider_asset_exposed:\s+The inside man's name goes out with them\.\s+\}/);
});

// m02 R4 slice B2 (minors m10, m11, m14, m15, m16 and trivials)
test('B2 m11: opening the filing cabinet sets gary_cabinet_opened, last on HaX, no onceOnly; Gary skips the quiz until then', () => {
    const m = HAX.at(-20); // then the five late naming-nudge rows, the offline-keys twin, the vestibule left_lobby setter and the ten PX lift rows
    assert.equal(m.eventPattern, 'item_unlocked');
    assert.match(m.condition, /it_filing_cabinet/);
    assert.deepEqual(m.setGlobal, { gary_cabinet_opened: true });
    assert.ok(!m.onceOnly);
    assert.equal(SC.globalVariables.gary_cabinet_opened, false);
    assert.equal(SC.globalVariables.val_named_reeves, false);
    assert.match(inkSrc('m02_npc_gary_whitlock.ink'), /gary_influence >= 8 and not cost_checked and gary_cabinet_opened/);
});

test('R4b R1 m11: the cost question is asked from influence 8 once the cabinet is open, never before, and a wrong answer cannot raise influence', () => {
    const q = (vars) => ink('m02_npc_gary_whitlock', { gary_influence: 10, ...vars }, 'keycard_request');
    assert.ok(q({ gary_cabinet_opened: true }).text.includes('have you read my emails'));
    assert.ok(!q({ gary_cabinet_opened: false }).text.includes('have you read my emails'));
    const wrong = ink('m02_npc_gary_whitlock', { gary_influence: 10, gary_cabinet_opened: true }, 'cost_wrong');
    assert.equal(wrong.st.variablesState.gary_influence, 10);
    assert.ok(!wrong.tags.includes('influence_decreased'));
    const high = ink('m02_npc_gary_whitlock', { gary_influence: 30, gary_cabinet_opened: true }, 'cost_wrong');
    assert.equal(high.st.variablesState.gary_influence, 20);
    assert.equal(high.tags.filter(t => t === 'influence_decreased').length, 1);
});

test('B2 t6: both "Backups found" texts are skipped once the restore manifest is held', () => {
    const texts = HAX.filter(x => /There's more on that server|restore manifest's in your kit/.test(x.sendTimedMessage?.message || ''));
    assert.equal(texts.length, 2);
    for (const t of texts) assert.equal(t.sendTimedMessage.skipIfGlobal, 'restore_manifest_obtained');
});

test('B2 m14: the go-public option needs the relay decision not to have been sent', () => {
    assert.match(inkSrc('m02_npc_asset.ink'), /\+ \{not exposed_hospital and not relay_decision_sent\} \[You go public\./);
});

// R4 B1 Opus R1 fixes
const ink = (name, vars = {}, path = 'start') => {
    const st = new Story(readFileSync(join(DIR, 'ink', `${name}.json`), 'utf8').replace(/^\uFEFF/, ''));
    if (name === 'm02_phone_agent0x99') st.BindExternalFunction('player_name', () => 'Agent');
    for (const [k, v] of Object.entries(vars)) { assert.ok(st.variablesState.GlobalVariableExistsWithName(k), `${name} declares ${k}`); st.variablesState[k] = v; }
    st.ChoosePathString(path);
    const lines = [], tags = [];
    while (st.canContinue) { const t = st.Continue().trim(); if (t) lines.push(t); tags.push(...(st.currentTags || [])); }
    return { lines, text: lines.join('\n'), tags, st, choices: st.currentChoices.map(c => c.text) };
};
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

test('R1 M1: "Deal." sets val_report_promised in ink, and the global is declared in both places', () => {
    assert.equal(SC.globalVariables.val_report_promised, false);
    const g = ink('m02_npc_security_guard', { lanyard_issued: true }, 'show_lanyard_cleared');
    const i = g.choices.findIndex(c => c.includes('Deal.'));
    assert.notEqual(i, -1, JSON.stringify(g.choices));
    g.st.ChooseChoiceIndex(i);
    const tags = [];
    while (g.st.canContinue) { g.st.Continue(); tags.push(...(g.st.currentTags || [])); }
    assert.ok(tags.includes('set_global:val_report_promised:true'), JSON.stringify(tags));
    assert.equal(g.st.variablesState.val_report_promised, true);
    const other = g.choices.findIndex(c => c.includes('Six weeks'));
    assert.notEqual(other, -1);
});

test('R4b R1 M1/S1: Val\'s report bark rows carry her report_back gate (backdoor_fully_exploited or insider_identified), one row per route and gate, and never double up', () => {
    const L = maps('security_guard_patrol').slice(-6);
    const [strikeB, paidB, keysB, strikeI, paidI, keysI] = L;
    const base = { cover_restored: true, val_report_promised: true };
    for (const t of L) {
        assert.equal(t.bark, "You said you'd tell me. Go on.");
        assert.equal(t.onceOnly, true);
        assert.ok(!t.condition.includes('||'));
        assert.deepEqual(t.setGlobal, { val_report_bark_heard: true });
        assert.ok(!holds(t.condition, undefined, { ...base, paid_ransom: true, ghost_keys_used: true, bed2_pump_reset: true }), 'no gate, no bark');
        assert.ok(!holds(t.condition, undefined, { paid_ransom: true, ghost_keys_used: true, bed2_pump_reset: true, backdoor_fully_exploited: true, insider_identified: true, cover_restored: true }), 'no promise, no bark');
        assert.ok(!holds(t.condition, undefined, { ...base, paid_ransom: true, ghost_keys_used: true, bed2_pump_reset: true, backdoor_fully_exploited: true, insider_identified: true, val_report_bark_heard: true }), 'one bark only');
    }
    assert.equal(SC.globalVariables.val_report_bark_heard, false);
    const flag4 = { backdoor_fully_exploited: true }, insider = { insider_identified: true };
    // the paid and Ghost-keys routes, before flag 4: no report choice, so no bark (fails on 13b884270a)
    assert.ok(!holds(paidB.condition, undefined, { ...base, paid_ransom: true }));
    assert.ok(!holds(keysB.condition, undefined, { ...base, ghost_keys_used: true }));
    // with a gate they fire, on the right row only
    assert.ok(holds(paidB.condition, undefined, { ...base, ...flag4, paid_ransom: true }));
    assert.ok(holds(paidI.condition, undefined, { ...base, ...insider, paid_ransom: true }));
    assert.ok(!holds(paidB.condition, undefined, { ...base, ...insider, paid_ransom: true }));
    assert.ok(!holds(paidI.condition, undefined, { ...base, ...flag4, ...insider, paid_ransom: true }), 'insider row yields when flag 4 is set');
    assert.ok(holds(keysB.condition, undefined, { ...base, ...flag4, ghost_keys_used: true }));
    assert.ok(holds(keysI.condition, undefined, { ...base, ...insider, ghost_keys_used: true }));
    assert.ok(!holds(paidB.condition, undefined, { ...base, ...flag4, ghost_keys_used: true }));
    // the strike route: insider-only gate has its own row
    const strike = { ...base, bed2_pump_reset: true, bed2_pump_hijacked: true };
    assert.ok(holds(strikeB.condition, undefined, { ...strike, ...flag4 }));
    assert.ok(!holds(strikeB.condition, undefined, { ...strike, ...insider }));
    assert.ok(holds(strikeI.condition, undefined, { ...strike, ...insider }));
    assert.ok(!holds(strikeI.condition, undefined, { ...strike, ...insider, ...flag4 }));
    // S1: paid during a live strike hears one bark: the twins stay out while the pump is hijacked
    const midStrike = { ...strike, ...flag4, paid_ransom: true };
    assert.ok(!holds(paidB.condition, undefined, midStrike), 'twin out during the strike');
    assert.ok(holds(strikeB.condition, undefined, midStrike), 'main row takes it after the reset');
    assert.ok(!holds(paidB.condition, undefined, { ...midStrike, bed2_pump_reset: true }));
    assert.ok(!holds(paidI.condition, undefined, { ...strike, ...insider, paid_ransom: true }));
});

test('R1 M2: Doyle says the Bay B line once, on both first-choice routes, and timeline does not repeat it', () => {
    const FACT = 'Two in Bay B were critical before any of this.';
    const tour = ink('m02_npc_ward_nurse', {}, 'ward_tour');
    assert.equal(tour.text.split(FACT).length, 2, 'tour says it once');
    const stakes = ink('m02_npc_ward_nurse', {}, 'stakes');
    assert.equal(stakes.text.split(FACT).length, 2, 'stakes says it once');
    for (const heard of [tour, stakes]) {
        const tl = ink('m02_npc_ward_nurse', { spoke_about_patients: true, heard_bay_b: heard.st.variablesState.heard_bay_b }, 'timeline');
        assert.equal(heard.st.variablesState.heard_bay_b, true);
        const all = heard.text + '\n' + tl.text;
        assert.equal(all.split('critical before any of this').length, 2, all);
        assert.ok(tl.text.includes('those two in Bay B'));
    }
    const late = ink('m02_npc_ward_nurse', { spoke_about_patients: false }, 'timeline');
    assert.ok(late.text.includes('Bay B has two who were critical before any of this started'), 'a player who skipped both still gets the fact');
});

test('R4b R1 S2: a late meeter (start_main sets spoke_about_patients, no Bay B line heard) gets the long Bay B form once from timeline', () => {
    const late = ink('m02_npc_ward_nurse', { patient_bed2_deceased: true }, 'start_main');
    assert.equal(late.st.variablesState.spoke_about_patients, true);
    assert.equal(late.st.variablesState.heard_bay_b, false);
    assert.ok(!late.text.includes('Bay B'));
    const tl = ink('m02_npc_ward_nurse', { spoke_about_patients: true, doyle_late_first: true }, 'timeline');
    assert.ok(tl.text.includes('Bay B has two who were critical before any of this started'), tl.text);
    assert.ok(!tl.text.includes('those two in Bay B'));
    assert.equal(tl.text.split('Bay B').length, 2);
    const heard = ink('m02_npc_ward_nurse', { spoke_about_patients: true, heard_bay_b: true }, 'timeline');
    assert.ok(heard.text.includes('those two in Bay B') && !heard.text.includes('critical before any of this'));
});

test('R1 S3: the curtain beat is a portrait-less narrator line that ends the chat, and both lines say "drawn"', () => {
    const c = ink('m02_npc_patient_bed4', {}, 'curtain_drawn');
    assert.equal(c.lines.length, 1);
    assert.match(c.lines[0], /Someone has drawn the curtain round Mr Pryce's bed\./);
    assert.equal(c.choices.length, 0);
    assert.ok(c.tags.includes('exit_conversation'));
    const src = inkSrc('m02_npc_patient_bed4.ink');
    assert.ok(!src.includes('half-drawn'));
    assert.match(src, /Narrator\[none\]: Someone has drawn the curtain round Mr Pryce's bed\./);
    assert.match(src, /Narrator\[none\]: The bed is still\..*Someone has drawn the curtain\./);
    const dead = ink('m02_npc_patient_bed4', { patient_bed4_deceased: true, patient_bed4_state: 'deceased' }, 'deceased_state');
    assert.ok(dead.text.includes('Someone has drawn the curtain.'));
});

test('R1 S2: the vestibule, the lobby\'s only exit, sets left_lobby; the offline row sets bed4_crisis_live before the decision', () => {
    const v = HAX.at(-19); // the five late naming-nudge rows, the offline-keys twin and the ten PX lift rows follow it
    assert.equal(v.eventPattern, 'room_entered:ward_vestibule');
    assert.equal(v.onceOnly, true);
    assert.deepEqual(v.setGlobal, { left_lobby: true });
    const off = HAX.find(x => x.setGlobal?.bed4_crisis_live === true);
    const keys = Object.keys(off.setGlobal);
    assert.ok(keys.indexOf('bed4_crisis_live') < keys.indexOf('ransom_decision_made'), keys.join());
});

test('R1 nits: Val\'s-safe text skips once the player is in the server room; Ghost\'s exposed_hospital text waits for idle; Reeves says "On nights since July"', () => {
    const safe = HAX.find(x => /^Keypad safe on Val/.test(x.sendTimedMessage?.message || ''));
    // The PIN cracker is in the server room, so by the time the safe is open this has dropped the text too (run 5)
    assert.equal(safe.sendTimedMessage.skipIfGlobal, 'server_room_reached');
    const g = maps('ghost').at(-1);
    assert.equal(g.sendTimedMessage.waitUntilIdle, true);
    assert.ok(inkSrc('m02_npc_asset.ink').includes('Graham Reeves: On nights since July. Overtime nobody paid, on a post the rota doesn\'t even give a name.'));
    assert.ok(inkSrc('m02_phone_agent0x99.ink').includes('That call needed someone who knew you were here, knew your booking was informal, and knew the procedures.'));
});

test('Val\'s challenge: once Reeves is known "Who benefits?" goes, and a player with no pass or vouch can still walk away', () => {
    const open = (v) => ink('m02_npc_security_guard', v, 'cover_challenge_options');
    const has = (r, t) => r.choices.findIndex(c => c.includes(t));
    const before = open({ insider_identified: false });
    assert.notEqual(has(before, 'Who benefits?'), -1);
    assert.equal(has(before, "I'll get you something."), -1, 'behind the argument, as before');
    const after = open({ insider_identified: true });
    assert.equal(has(after, 'Who benefits?'), -1);
    const i = has(after, "I'll get you something.");
    assert.notEqual(i, -1, JSON.stringify(after.choices));
    after.st.ChooseChoiceIndex(i);
    const lines = [], tags = [];
    while (after.st.canContinue) { lines.push(after.st.Continue()); tags.push(...(after.st.currentTags || [])); }
    assert.match(lines.join(''), /guarding a door\. Where am I going\?/);
    assert.ok(tags.includes('exit_conversation') && !tags.some(t => t.startsWith('hostile')));
});

test('Boardroom keypad: the hub offers the question the "Ask me if you\'re stuck" text invites, until it is answered', () => {
    const open = (v) => ink('m02_phone_agent0x99', v, 'support_hub');
    const at = (r) => r.choices.findIndex(c => c.includes("Who'd have the boardroom code?"));
    assert.equal(at(open({ keypad_nudge_sent: false })), -1);
    for (const done of ['found_boardroom_code', 'inspected_asset_post', 'relay_decision_sent']) {
        assert.equal(at(open({ keypad_nudge_sent: true, [done]: true })), -1, done);
    }
    for (const cracker of [false, true]) {
        const r = open({ keypad_nudge_sent: true, pin_cracker_found: cracker });
        assert.notEqual(at(r), -1, JSON.stringify(r.choices));
        r.st.ChooseChoiceIndex(at(r));
        let said = '';
        while (r.st.canContinue) said += r.st.Continue();
        assert.match(said, /Kim's desk diary has the keypad code\./);
        assert.equal(/clamp the cracker/.test(said), cracker);
    }
});
