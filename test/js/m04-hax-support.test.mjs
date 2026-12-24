// m04 Agent HaX support line: each changed condition, the state it was wrong in and the state it keeps.
// Run with: node test/js/m04-hax-support.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const { Story } = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const json = readFileSync(join(root, 'scenarios/m04_critical_failure/ink/m04_phone_agent0x99.json'), 'utf8').replace(/^\uFEFF/, '');

// Enters a knot and reads up to its first choice.
const at = (knot, vars = {}) => {
    const s = new Story(json);
    s.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    while (s.canContinue) lines.push(s.Continue().trim());
    return { said: lines.join('\n'), choices: s.currentChoices.map(c => c.text).join('\n'), s };
};
const inside = { guard_admitted: true, vance_met: true };
const toWorkshop = { ...inside, vance_provided_keycard: true, anomaly_detected: true };
const progress = v => at('report_progress', v).said;

test('the hunting Relay is placed in Hall 1, not Hall 2', () => {
    const hunting = progress({ ...toWorkshop, relay_hunting: true });
    assert.match(hunting, /She's left Hall 2 and she's hunting you in Hall 1\./);
    assert.doesNotMatch(hunting, /She walks Hall 2/);
    assert.match(progress(toWorkshop), /She walks Hall 2/);
});

test('after the hunter is knocked out, pick up her card; no offer to ask for a copy', () => {
    const ko = { ...toWorkshop, relay_hunting: true, relay_hunter_ko: true, operative_relay_defeated: true };
    for (const relay_card_sent of [false, true]) {
        const said = progress({ ...ko, relay_card_sent });
        assert.match(said, /Relay's card fell where she did\. Pick it up\./);
        assert.doesNotMatch(said, /ask me/);
    }
    for (const held of [{ relay_card_received: true }, { relay_card_cloned: true }]) {
        assert.match(progress({ ...ko, ...held }), /You've got Relay's/);
        assert.doesNotMatch(progress({ ...ko, ...held }), /Pick it up/);
    }
    assert.match(progress({ ...toWorkshop, operative_relay_defeated: true }), /ask me for the copy/);
});

test('with Vance knocked out, both places say pick up his card, unless it is already held', () => {
    const ko = { ...inside, robert_vance_ko: true };
    for (const knot of ['report_progress', 'hint_clone']) {
        const said = at(knot, ko).said;
        assert.match(said, /Vance will have dropped his door card\. Pick it up\./);
        assert.doesNotMatch(said, /while he talks/);
        assert.match(at(knot, inside).said, /while he talks/);
    }
    assert.match(at('hint_clone', { ...ko, vance_is_ally: true }).said, /dropped his door card/);
    for (const held of [{ vance_provided_keycard: true }, { vance_card_cloned: true, vance_provided_keycard: true }, { level1_card_held: true }]) {
        assert.doesNotMatch(progress({ ...ko, ...held }), /dropped his door card/);
        assert.doesNotMatch(at('support_hub', { ...ko, ...held }).choices, /card readers/);
    }
});

test('one man down: no pointer to a workshop card already got', () => {
    const one = v => at('operative_down_advice', { operatives_defeated: 1, ...v }).said;
    for (const got of [{ relay_card_cloned: true }, { server_room_reached: true }]) {
        assert.match(one(got), /One down\. You've already got the workshop card\./);
        assert.doesNotMatch(one(got), /Check what he dropped|carrying a workshop card/);
    }
    assert.match(one({}), /One down\. Check what he dropped\.[\s\S]*Relay's the one carrying a workshop card\./);
});

test('the reader hint is kept until the player has the kit or the print', () => {
    const without = at('hint_reader', { plant_reader_seen: true });
    assert.match(without.said, /The crew will have brought something to lift one\./);
    assert.equal(without.s.variablesState.hint_reader_given, false);
    assert.match(without.choices, /plant-room reader/);
    for (const v of [{ fingerprint_kit_found: true }, { vance_print_lifted: true }]) {
        const had = at('hint_reader', { plant_reader_seen: true, ...v });
        assert.equal(had.s.variablesState.hint_reader_given, true);
        assert.doesNotMatch(had.said, /something to lift one/);
    }
});

test('a stale race hint after the vent does not promise to save Bank B', () => {
    const after = at('hint_race', { racks_vented: true }).said;
    assert.match(after, /He's done his damage\. Drop him fast\./);
    assert.doesNotMatch(after, /If he gets there/);
    assert.match(at('hint_race').said, /If he gets there it's Bank B/);
});

test('no "Met Robert Vance" answer once he is knocked out', () => {
    assert.match(at('first_call_choices', inside).choices, /Met Robert Vance/);
    const ko = at('first_call_choices', { ...inside, robert_vance_ko: true }).choices;
    assert.doesNotMatch(ko, /Met Robert Vance/);
    assert.match(ko, /Beginning investigation/);
});

test('the last-stretch line follows Static standing aside', () => {
    const brief = v => at('final_phase_briefing', v).said;
    const aside = { static_stood_aside: true };
    assert.match(brief(aside), /Static's out of it\. Watch Voltage\./);
    assert.doesNotMatch(brief(aside), /Anyone still standing/);
    assert.match(brief({ ...aside, static_engaged: true, operative_static_defeated: true }), /Static's out of it/);
    assert.match(brief({ ...aside, static_engaged: true }), /Anyone still standing with him goes down first\./);
    assert.match(brief({}), /Anyone still standing with him goes down first\./);
});
