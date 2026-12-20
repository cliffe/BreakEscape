// m08 blind fixes, round 2 (18 Dec): the decision's re-entry line on every way back, no one-option pick
// after Nightshade's speech, the debrief trigger, and the two trimmed HaX texts.
// Run with: node test/js/m08-blind-fixes-r2.test.mjs
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m08_the_mole');
const readInk = (n) => readFileSync(join(dir, 'ink', `${n}.json`), 'utf8').replace(/^﻿/, '');
const CONF = 'm08_nightshade_confrontation';

const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(dir, 'scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const scenario = skip ? null : render();
const found = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') { found.push(o); Object.values(o).forEach(walk); }
};
if (scenario) walk(scenario);
const npcs = found.filter((o) => o.npcType && Array.isArray(o.eventMappings));

function drain(s) {
    const text = [];
    while (s.canContinue) text.push(s.Continue().trim());
    return text.join('\n');
}
const choose = (s, frag) => {
    const i = s.currentChoices.findIndex((c) => c.text.includes(frag));
    assert.ok(i >= 0, `pick not found: ${frag} in [${s.currentChoices.map((c) => c.text).join(' | ')}]`);
    s.ChooseChoiceIndex(i);
};

// ---- item 1: every way back to the decision gives the short line ----
test('engine re-entry at the knot after "Not yet" gives the short line, not the full warning', () => {
    const s = new Story(readInk(CONF));
    s.ChoosePathString('choice_entry');
    const first = drain(s);
    assert.match(first, /If you have anything left to do in the building, finish it first/);
    choose(s, 'Not yet');
    drain(s);
    // The engine, on a reopen, re-navigates to the knot of the first choice's sourcePath.
    const src = s.currentChoices[0].sourcePath;
    const knot = src.split('.')[0];
    s.ChoosePathString(knot);
    const back = drain(s);
    assert.match(back, /The disposition screen is waiting/);
    assert.doesNotMatch(back, /finish it first/);
    assert.ok(s.currentChoices.some((c) => c.text.includes('#ending_check') || c.text.includes('No deals')), 'decision options still offered');
});

test('the decision options keep the warned ending tag', () => {
    const s = new Story(readInk(CONF));
    s.ChoosePathString('choice_entry');
    drain(s);
    const tagged = s.currentChoices.filter((c) => (c.tags || []).includes('ending_check') || /#ending_check/.test(c.text));
    assert.equal(tagged.length, 2);
});

// ---- item 2: no single-option pick after the speech ----
test('after his opening speech the player is at the topic hub, not a one-option pick', () => {
    const s = new Story(readInk(CONF));
    s.ChoosePathString('opening');
    drain(s);
    assert.ok(s.currentChoices.length > 1, `got ${s.currentChoices.map((c) => c.text).join(' | ')}`);
    assert.ok(!s.currentChoices.some((c) => c.text.includes('Tell me why')));
});

// ---- item 3: the debrief trigger ----
test('the debrief opens on the confrontation closing and on any room entry, once the fate and four flags are in', { skip }, () => {
    const nether = npcs.find((n) => n.id === 'closing_debrief');
    const maps = nether.eventMappings.filter((m) => m.targetKnot === 'start' && m.setGlobal && m.setGlobal.start_debrief_cutscene);
    const pats = maps.map((m) => m.eventPattern);
    assert.ok(pats.includes('conversation_closed:nightshade_confrontation'));
    for (const r of ['main_lobby', 'director_office', 'operations_floor', 'interrogation_room', 'break_room']) {
        assert.ok(pats.includes(`room_entered:${r}`), r);
    }
    for (const m of maps) {
        assert.match(m.condition, /fate_decided === true/);
        for (const f of [1, 2, 3, 4]) assert.match(m.condition, new RegExp(`flag${f}_submitted === true`));
        assert.doesNotMatch(m.condition, /all_flags_submitted/, 'the aggregate latch is not what the debrief reads');
    }
});

// ---- item 5: trimmed HaX texts ----
test('the flag-4 and go-bag HaX texts are trimmed', { skip }, () => {
    const msgs = found.map((o) => o.sendTimedMessage && o.sendTimedMessage.message).filter(Boolean);
    assert.ok(msgs.some((m) => /^The Relay Printout beside the terminal sums up what the four flags uncovered\.$/.test(m)));
    assert.ok(!msgs.some((m) => /Read it before you go back to the Director/.test(m)));
    assert.ok(msgs.some((m) => /^An emptied bag only proves someone tidied up after you tipped them off\. The door audit still decides who\.$/.test(m)));
    assert.ok(!msgs.some((m) => /It doesn't say who/.test(m)));
});
