// m04 story slice S9: closing debrief rows, the crew_hurt counts, the exported globals.
// Run with: node --test test/js/m04-closing.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/m04_critical_failure');
const require = createRequire(import.meta.url);
const { Story } = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiledText = readFileSync(join(dir, 'ink/m04_closing_debrief.json'), 'utf8');
const src = readFileSync(join(dir, 'ink/m04_closing_debrief.ink'), 'utf8').replace(/\/\/.*$/gm, '');
const erb = readFileSync(join(dir, 'scenario.json.erb'), 'utf8');

const BASE = { vance_spoken: true, vance_trust_level: 60 };
// Plays a debrief from an opener, always taking the first choice, and returns all lines and choice texts.
const play = (vars, opener, maxChoices = 40) => {
    const s = new Story(compiledText);
    for (const [k, v] of Object.entries({ ...BASE, ...vars })) s.variablesState[k] = v;
    s.ChoosePathString(opener);
    const lines = [], choices = [];
    for (let i = 0; i < maxChoices; i++) {
        while (s.canContinue) lines.push(s.Continue().trim());
        if (!s.currentChoices.length) break;
        s.currentChoices.forEach(c => choices.push(c.text));
        s.ChooseChoiceIndex(0);
    }
    return { lines, choices, all: [...lines, ...choices].join('\n') };
};
const hurt = { racks_vented: true, crew_lost: true, crew_hurt: true };
const unhurt = { racks_vented: true, crew_lost: true };
const count = (arr, t) => arr.filter(l => l.includes(t)).length;

test('crew_hurt turns every count word to Eight, otherwise Nine', () => {
    for (const opener of ['debrief_attack_stopped', 'debrief_voltage_status']) {
        const h = play(hurt, opener).all, u = play(unhurt, opener).all;
        assert.match(h, /Eight of them\./);
        assert.match(h, /And people on the feed died in the six minutes/);
        assert.match(u, /Nine of them\./);
        assert.match(u, /And people on the feed died in the six minutes/);
        assert.ok(!/\bnine\b/i.test(h), `${opener}: a Nine survives with crew_hurt`);
        assert.ok(!/\beight\b/i.test(u), `${opener}: an Eight shows without crew_hurt`);
    }
    const choiceOnly = play(hurt, 'debrief_attack_stopped').choices.join('\n');
    assert.match(choiceOnly, /Eight\. Tell me we came out with something\./);
});

test('the crew and thirteen text plays once under either opener', () => {
    for (const opener of ['debrief_attack_stopped', 'debrief_voltage_status']) {
        assert.equal(count(play(hurt, opener).lines, 'in the six minutes before the grid caught up'), 1);
        const clean = play({}, opener).lines;
        assert.equal(count(clean, 'Thirteen people walked out of there tonight'), 1);
    }
    const warned = play({ racks_vented: true, crew_warned: true }, 'debrief_attack_stopped').lines;
    assert.equal(count(warned, 'Hall 2 was empty when it went'), 1);
    assert.equal(count(warned, 'in the six minutes before the grid caught up'), 1);
    assert.ok(!warned.some(l => l.includes('fifty')), 'it could have been forty');
    assert.equal(count(warned, 'It could have been forty.'), 1);
});

test('Bank B is news before the crew text on the Voltage-first opener', () => {
    const lines = play(unhurt, 'debrief_voltage_status').lines;
    const bank = lines.findIndex(l => l.includes('Bank B went before you got to the button'));
    const crew = lines.findIndex(l => l.includes('And people on the feed died in the six minutes'));
    assert.ok(bank >= 0 && crew > bank);
});

test('alarm-clock vent says Eight when Dee was taken', () => {
    const l = play({ racks_vented: true, crew_warned: true, vented_by_alarm_clock: true, crew_hurt: true }, 'debrief_attack_stopped').all;
    assert.match(l, /Eight people in Hall 2 are what it bought\./);
    assert.ok(!/\bnine\b/i.test(l));
});

test('Dee lines show only under their conditions', () => {
    const free = play({ ...hurt, dee_freed: true }, 'debrief_attack_stopped').all;
    assert.match(free, /Dee Okafor shouted for Gareth when you cut her loose, and Relay heard it\. She's got rope burns and a statement for the police\. She'll be all right\./);
    assert.ok(!free.includes('tied to a rack'));
    const tied = play(hurt, 'debrief_attack_stopped').all;
    assert.match(tied, /Dee Okafor sat it out tied to a rack, which kept Relay's attention on you\. She'll be all right\./);
    assert.ok(!tied.includes('rope burns'));
    assert.ok(!/Dee Okafor/.test(play(unhurt, 'debrief_attack_stopped').all));
});

test('Dee lines drop the Relay clause once Relay is down or calmed (R5 n3)', () => {
    for (const relay of [{ operative_relay_defeated: true }, { relay_calmed: true }]) {
        const free = play({ ...hurt, ...relay, dee_freed: true }, 'debrief_attack_stopped').all;
        assert.match(free, /Dee Okafor's got rope burns and a statement for the police\. She'll be all right\./);
        assert.ok(!free.includes('Relay heard it'));
        const tied = play({ ...hurt, ...relay }, 'debrief_attack_stopped').all;
        assert.match(tied, /Dee Okafor sat it out tied to a rack\. She'll be all right\./);
        assert.ok(!tied.includes("Relay's attention"));
    }
});

test('Mercer line needs mercer_signature_found', () => {
    const line = "Mercer's initials are on the module sheet. That's a lead, not a case.";
    assert.ok(play({ mercer_signature_found: true, briefing_named_blackout: true }, 'debrief_attack_stopped').all.includes(line));
    assert.ok(!play({}, 'debrief_attack_stopped').all.includes(line));
    // R4 M3: a player who skipped the briefing branch hears who Mercer is.
    const intro = 'James Mercer, the man they call Blackout. His initials are on the module sheet.';
    assert.ok(play({ mercer_signature_found: true }, 'debrief_attack_stopped').all.includes(intro));
    assert.ok(!play({ mercer_signature_found: true, briefing_named_blackout: true }, 'debrief_attack_stopped').all.includes(intro));
});

test('Relay line needs her not to be defeated', () => {
    const line = 'Relay was gone when the police reached Hall 2.';
    assert.ok(play({}, 'debrief_attack_stopped').all.includes(line));
    assert.ok(!play({ operative_relay_defeated: true }, 'debrief_attack_stopped').all.includes(line));
});

test('cuffs versus stretcher', () => {
    const cuffs = play({ voltage_captured: true }, 'debrief_voltage_status').lines;
    // PX X7 (C-c): the cuffs / stretcher lines repeated the opener the player chose, so they are cut.
    assert.ok(!cuffs.includes('He walked out in cuffs.'));
    assert.ok(cuffs.includes('He\'ll talk. He wants someone to check his sums.'));
    const ko = play({ voltage_captured: true, voltage_ko: true }, 'debrief_voltage_status').lines;
    assert.ok(!ko.some(l => l.includes('stretcher') || l.includes('cuffs') || l.includes('check his sums')));
});

test('the mission_complete close, and the reworded lines', () => {
    assert.ok(play({ voltage_captured: true }, 'mission_complete').lines.includes('Voltage will keep.'));
    assert.ok(play({}, 'mission_complete').lines.includes('Voltage is out there, and so is whoever paid him.'));
    const all = play({ voltage_captured: true, lore_cross_cell_coordination_found: true, voltage_print_on_bypass: true, vented_by_trigger: true, racks_vented: true }, 'debrief_voltage_status').all;
    assert.match(all, /with the panic already written\./);
    assert.match(all, /That'll hold when the police charge him\./);
    assert.match(all, /he reached the laptop before you stopped him, and Bank B went with it/);
    assert.match(all, /Not today\./);
});

test('deleted lines do not survive', () => {
    for (const t of ['hope and gaffer tape', 'The documents name several cities', 'ready to turn a fire into a panic',
        'This site was a rehearsal', "That's the proof we've chased", 'stand up in court', 'put him down', 'Not tonight',
        'Police picked him up on the access road', 'So is The Architect'])
        assert.ok(!src.includes(t) && !compiledText.includes(t), `still has "${t}"`);
});

test('exportGlobals carries disclosure_choice, crew_hurt, mercer_signature_found and keeps the m05 imports', () => {
    const m = erb.match(/"exportGlobals":\s*\[([^\]]*)\]/);
    assert.ok(m);
    for (const n of ['disclosure_choice', 'crew_hurt', 'mercer_signature_found', 'voltage_captured', 'voltage_escaped'])
        assert.ok(m[1].includes(`"${n}"`), n);
});

test('credits: eight it cost when crew_hurt, nine when not', () => {
    assert.match(erb, /the nine it cost[^\n]*crew_lost && !globalVars\.crew_hurt/);
    assert.match(erb, /the eight it cost[^\n]*crew_lost && globalVars\.crew_hurt/);
});
