// m02 implementation review R2 fixes: Gary's radio announces the burned booking before his option offers it,
// the arrest line names no nurse, HaX's sign-in text skips a knocked-out receptionist, and HaX does not
// predict Ghost's words.
// Run with: node --test test/js/m02-impl-r2-fixes.test.mjs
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

// ---- finding 1: Gary's radio first, then the option
const BURN_OPT = /pulled my booking/;
for (const knot of ['hub', 'defensive_hub']) {
    test(`Gary (${knot}): after the keycard the radio announces the burn before the option appears, once`, () => {
        const g = { gave_keycard: true, cover_burned: true };
        const first = play('m02_npc_gary_whitlock', knot, g);
        assert.match(first.text, /radio crackles/);
        assert.match(first.text, /no booking on record/);
        assert.match(first.text, /That'll be you, then\./);
        assert.ok(first.choices.some(c => BURN_OPT.test(c)), 'the option is still offered, after the beat');
        for (const l of first.lines) assert.ok(words(l) <= 30, l);
        assert.ok(!first.lines.some(l => /^Gary Whitlock: (Go on|What now|Yeah|You've got)/.test(l)), 'no greeting stacked on the beat');
        const again = play('m02_npc_gary_whitlock', knot, { ...g, radio_burn_heard: true, hub_quiet: true });
        assert.ok(!/radio crackles/.test(again.text), 'heard once');
    });
}
test('Gary: no radio before the keycard changes hands', () => {
    assert.ok(!/radio crackles/.test(play('m02_npc_gary_whitlock', 'hub', {}).text));
});

// ---- finding 5, 7: plain lines
test('Mrs Hargreaves in the arrest names the crash team, not the nurses', () => {
    const p = play('m02_npc_patient_bed2', 'start', { bed2_arrested: true, bed2_back: false });
    assert.deepEqual(p.lines, ['Narrator: The crash team are working on her.']);
});
test('HaX does not predict what Ghost will say', () => {
    const src = readFileSync(join(DIR, 'ink/m02_phone_agent0x99.ink'), 'utf8');
    assert.ok(!/when Ghost tells you|had help inside/.test(src));
    // R4 m8: the recap line is cut; the answer is one line about someone who knew the procedures.
    assert.ok(!/somebody on the staff is helping them/.test(src));
    assert.match(src, /Someone who knew nobody could check it, and knew the procedures\./);
});

// ---- finding 3, 6: HaX's texts
test('flag 4 text names the badge, with no key drive pointer (R4 M1), inside 30 words', () => {
    const m = npc('agent_0x99').eventMappings.find(x => x.eventPattern === 'objective_task_completed:submit_ghost_log_flag' && x.sendTimedMessage);
    assert.match(m.sendTimedMessage.message, /SC-4471/);
    assert.doesNotMatch(m.sendTimedMessage.message, /Take the key drive/);
    assert.ok(words(m.sendTimedMessage.message) <= 30);
});
test('sign-in text: skipped after a knock-out, IT errand first, keys as a side note, no setGlobal to lose', () => {
    const m = npc('agent_0x99').eventMappings.find(x => x.eventPattern === 'objective_task_completed:sign_in_at_reception');
    assert.equal(m.condition, '!globalVars.receptionist_ko && globalVars.receptionist_ko === true'); // PX fix m4: retired, never true
    assert.ok(!m.setGlobal);
    assert.match(m.sendTimedMessage.message, /^Signed in\. IT is off the handover room/);
    assert.match(m.sendTimedMessage.message, /Bernie says the offline keys/);
});
