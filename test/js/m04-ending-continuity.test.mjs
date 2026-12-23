// m04 ending continuity: each changed condition, the state it was wrong in and the state it keeps.
// Run with: node test/js/m04-ending-continuity.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/m04_critical_failure/ink');
const require = createRequire(import.meta.url);
const { Story } = require(join(root, 'public/break_escape/assets/vendor/ink.js'));

// Enters a knot and reads up to its first choice; `pick` takes one choice and reads on.
const at = (file, knot, vars = {}, pick = null) => {
    const s = new Story(readFileSync(join(dir, `${file}.json`), 'utf8').replace(/^\uFEFF/, ''));
    s.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    const read = () => { while (s.canContinue) lines.push(s.Continue().trim()); };
    read();
    if (pick) {
        const i = s.currentChoices.findIndex(c => c.text.includes(pick));
        assert.ok(i >= 0, `no choice "${pick}" in: ${s.currentChoices.map(c => c.text).join(' | ')}`);
        s.ChooseChoiceIndex(i);
        read();
    }
    return { said: lines.join('\n'), choices: s.currentChoices.map(c => c.text).join('\n') };
};
const debrief = (knot, vars, pick) => at('m04_closing_debrief', knot, { vance_spoken: true, ...vars }, pick);
const vented = { racks_vented: true, casualties_occurred: true, crew_warned: true };

test('disclosure after a vent with the crew out never calls it a near miss', () => {
    const full = v => debrief('disclosure_full_public', { vance_trust_level: 90, ...v }).said;
    assert.match(full(vented), /People should still know why they lost power\./);
    assert.doesNotMatch(full(vented), /how close it came/);
    assert.match(full({}), /how close it came/);
    const quiet = v => debrief('disclosure_quiet', v).said;
    assert.match(quiet(vented), /the deaths are put down to the blackout\./);
    assert.match(quiet(vented), /Nobody hears why those people died\./);
    assert.doesNotMatch(quiet(vented), /A maintenance fault, resolved|how close this came/);
    assert.match(quiet({}), /A maintenance fault, resolved[\s\S]*Nobody hears how close this came\./);
    assert.match(quiet({ ...vented, crew_lost: true }), /industrial accident[\s\S]*families get a report/);
});

test('Vance, punched but standing, neither thanks the player nor says Likewise', () => {
    const v = { vance_trust_level: 90, robert_vance_attacked: true };
    assert.doesNotMatch(debrief('disclosure_outcome', v).said, /Thank you\./);
    assert.match(debrief('disclosure_outcome', { vance_trust_level: 90 }).said, /Thank you\./);
    assert.match(debrief('debrief_end_respectful', v).said, /You hit me\. I'll leave it at that\./);
    assert.doesNotMatch(debrief('debrief_end_respectful', v).said, /Likewise/);
    assert.match(debrief('debrief_end_respectful', {}).said, /Aye\. Likewise\./);
    assert.match(debrief('debrief_end_respectful', { ...v, crew_lost: true }).said, /Aye\. So am I\./);
});

test('debrief wording holds on every route that reaches it', () => {
    const top = debrief('disclosure_outcome', { ...vented, vance_trust_level: 90 }).said;
    assert.match(top, /Two banks still standing\. Without you there'd be none\./);
    assert.doesNotMatch(top, /one bank/);
    const tied = debrief('debrief_attack_stopped', { crew_hurt: true }).said;
    assert.match(tied, /Twelve people walked out of there tonight\./);
    assert.equal(tied.match(/Dee/g).length, 1);
    const down = debrief('debrief_attack_stopped', { crew_lost: true, racks_vented: true, robert_vance_ko: true }).said;
    assert.match(down, /on Vance's desk, and it never sounded\./);
    assert.match(debrief('debrief_intelligence_gathered', { cipher_walked: true }).said, /Cipher listened to you and kept walking\./);
    assert.match(debrief('disclosure_outcome', { robert_vance_ko: true }).choices, /Make sure Vance is looked after\./);
});

test('after the shutdown, neither Vance conversation offers the attack again', () => {
    const reveals = [{ anomaly_detected: true }, { evidence_maintenance_logs_found: true }, { attack_mechanism_known: true }];
    for (const r of reveals) {
        assert.match(at('m04_npc_robert_vance', 'vance_hub', r).choices, /I'm not the regulator/);
        assert.doesNotMatch(at('m04_npc_robert_vance', 'vance_hub', { ...r, attack_prevented: true }).choices, /I'm not the regulator/);
    }
    const phone = { server_room_reached: true, plant_reader_seen: true };
    const advice = /charge controls|I'm in the workshop|shut this down|fingerprint reader/;
    assert.match(at('m04_phone_robert_vance', 'support_hub', phone).choices, advice);
    assert.doesNotMatch(at('m04_phone_robert_vance', 'support_hub', { ...phone, attack_prevented: true }).choices, advice);
});

test('an apology to Vance after a vent and the shutdown no longer sends the player in', () => {
    const sorry = v => at('m04_npc_robert_vance', 'vance_hub', { vance_vent_spoken: true, racks_vented: true, ...v }, "I'm sorry").said;
    assert.match(sorry({ attack_prevented: true }), /Sorry won't bring Bank B back\./);
    assert.match(sorry({}), /Sorry won't cool the other two banks\. Go\./);
});

test('HaX does not offer the head-count once Voltage is gone', () => {
    const v = { operatives_defeated: 2, operative_static_defeated: true };
    assert.match(at('m04_phone_agent0x99', 'support_hub', v).choices, /Their people are going down/);
    assert.doesNotMatch(at('m04_phone_agent0x99', 'support_hub', { ...v, voltage_neutralised: true, voltage_escaped: true }).choices, /Their people are going down/);
});

test('Voltage leaves the eleven out once the crew are out or lost', () => {
    const run = v => at('m04_npc_voltage', 'choice_button', v).said;
    for (const v of [{ crew_warned: true }, { crew_lost: true }]) {
        assert.match(run(v), /You save your forty\./);
        assert.doesNotMatch(run(v), /eleven/);
    }
    assert.match(run({}), /You save your eleven and your forty\./);
});

test("Dee's choices drop Relay once she is down or talked round", () => {
    const dee = (v, pick) => at('m04_npc_dee_okafor', 'dee_tied', v, pick);
    for (const v of [{ operative_relay_defeated: true }, { relay_calmed: true }]) {
        assert.doesNotMatch(dee(v).choices, /Relay/);
        assert.doesNotMatch(dee(v, 'Leave her tied').said, /still out there/);
    }
    assert.match(dee({}).choices, /Relay will hear[\s\S]*Relay stays on you/);
    assert.match(dee({}, 'Leave her tied').said, /She's still out there\./);
});

test('first meeting Vance after the shutdown or a vent skips the audit, reveal and countdown', () => {
    const file = 'm04_npc_robert_vance';
    const cases = [
        [{ attack_prevented: true }, /every bank's isolated/, 'That was me'],
        [{ attack_prevented: true, racks_vented: true }, /too late for the nine of mine/, 'That was me'],
        [{ racks_vented: true }, /Bank B's gone, and nine of mine/, 'shut down the other banks'],
        [{ racks_vented: true, crew_hurt: true }, /eight of mine/, 'shut down the other banks'],
    ];
    for (const [vars, opener, pick] of cases) {
        const first = at(file, 'initial_meeting', vars);
        assert.match(first.said, opener);
        assert.doesNotMatch(first.said, /four in the morning/);
        assert.equal(first.choices.split('\n').length, 1);
        const after = at(file, 'initial_meeting', { ...vars, anomaly_detected: true }, pick);
        assert.doesNotMatch(after.choices, /I'm not the regulator|ring me/);
        assert.ok(after.choices.includes("That's all for now."), 'a way to leave');
    }
    const normal = at(file, 'initial_meeting');
    assert.match(normal.said, /four in the morning/);
    assert.equal(normal.choices.split('\n').length, 4);
});

test('the 0800 answer is gone once a bank has vented or the shutdown is in', () => {
    const c = v => at('m04_npc_robert_vance', 'vance_processes_threat', v).choices;
    assert.match(c({}), /0800/);
    for (const v of [{ racks_vented: true }, { attack_prevented: true }]) {
        assert.doesNotMatch(c(v), /0800/);
        assert.match(c(v), /I can stop it/);
    }
});

test('each knocked-out Vance choice gets its own reply', () => {
    const run = pick => debrief('disclosure_outcome', { robert_vance_ko: true }, pick).said;
    assert.match(run('looked after'), /He will be\.[\s\S]*The methods/);
    assert.doesNotMatch(run('looked after'), /Noted/);
    assert.match(run('Just doing my job'), /Noted\. It'll all be in the report\.[\s\S]*The methods/);
});
