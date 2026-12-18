// m10 friction 2: the workshop guard challenges only near the power-room door, the briefing's
// costing detail is opt-in, and the breach callback is two lines.
// Run with: node --test test/js/m10-friction-2.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m10_full_disclosure');
const read = (p) => readFileSync(join(dir, p), 'utf8').replace(/^﻿/, '');
const ERB = read('scenario.json.erb');

function run(json, knot, vars = {}, pick = []) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    let picks = [...pick];
    for (;;) {
        while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); }
        if (!s.currentChoices.length || !picks.length) break;
        const want = picks.shift();
        const c = s.currentChoices.find((x) => x.text === want);
        assert.ok(c, `choice "${want}" offered; got ${s.currentChoices.map((x) => x.text)}`);
        s.ChooseChoiceIndex(c.index);
    }
    return { lines, choices: s.currentChoices.map((c) => c.text) };
}

test('1: the workshop guard challenges only near the power-room door', () => {
    const at = ERB.indexOf('"id": "workshop_guard"');
    assert.ok(at >= 0);
    const block = ERB.slice(at, ERB.indexOf('"observations"', at));
    const m = /"challengeOnSight": (\{[^}]*\{[^}]*\}[^}]*\})/.exec(block) || /"challengeOnSight": (\{[^}]*\})/.exec(block);
    assert.ok(m, 'guard keeps a challengeOnSight entry');
    // the door-near idea left the guard inert (door 200 px from his patrol, range 150), so the gate is the sheet
    assert.match(m[1], /"requireGlobal": "casualty_sheet_read"/);
    assert.doesNotMatch(m[1], /"near"/);
    assert.match(m[1], /"rooms": \["workshop_floor"\]/);
});

test('2: the briefing costing is an opt-in pick, and skipping it is shorter', () => {
    const DIR = read('ink/m10_director_netherton.json');
    const stakes = run(DIR, 'briefing_stakes');
    assert.deepEqual(stakes.choices, ['Has he costed it?', 'Understood.']);
    const costed = run(DIR, 'briefing_stakes', {}, ['Has he costed it?']);
    const skipped = run(DIR, 'briefing_stakes', {}, ['Understood.']);
    assert.ok(costed.lines.some((l) => /Eleven hundred to twenty-six hundred/.test(l)));
    assert.ok(!skipped.lines.some((l) => /Eleven hundred to twenty-six hundred/.test(l)));
    assert.ok(skipped.lines.some((l) => /Full disclosure is one researcher/.test(l)), 'the definition stays on both paths');
    assert.ok(skipped.lines.length < costed.lines.length);
    const invite = run(DIR, 'briefing_invite', {}, ["It's a trap."]);
    assert.ok(!invite.lines.some((l) => /chapter on raids by invitation/.test(l)));
});

test('4: the breach callback is at most two NPC lines on every branch', () => {
    const json = read('ink/m10_phone_agent0x99.json');
    const states = [
        {}, { nightshade_tethered: true }, { override_held: true },
        { m09_deck_pulled: 'alpha_tapes' }, { m09_deck_pulled: 'alpha_tapes', nightshade_tethered: true },
    ];
    for (const st of states) {
        const { lines } = run(json, 'breach_call', st);
        assert.ok(lines.length <= 3, `${JSON.stringify(st)}: ${lines.length} lines`);
        assert.ok(!lines.some((l) => /best lock opens/.test(l)), 'the tape line is gone from the call');
    }
    assert.equal(run(json, 'breach_call', {}).lines.length, 2);
});
