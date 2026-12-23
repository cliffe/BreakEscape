// m05 ending continuity: the debrief must not say HaX has an envelope the player sold, or that the list
// was never found while the player carried it out, or that Patricia reported a guess only HaX heard.
// Run with: node test/js/m05-ending-continuity.test.mjs

import { readFileSync } from 'node:fs';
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
const json = readFileSync(join(root, 'scenarios/m05_insider_trading/ink/m05_closing_debrief.json'), 'utf8').replace(/^﻿/, '');

function play(knot, vars) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    let out = '';
    for (let i = 0; i < 12; i++) {
        while (s.canContinue) out += s.Continue();
        if (!s.currentChoices.length) break;
        s.ChooseChoiceIndex(0);
    }
    return out;
}

const kept = /You kept the TalentStack envelope\. The names stay with us/;
const inReport = /The TalentStack list went into your report/;
const neverFound = /We never found the list/;

for (const knot of ['torres_arrested_no_treatment_path', 'torres_arrested_with_treatment_path']) {
    test(`${knot}: a sold envelope is not "kept"`, () => {
        const sold = { envelope_taken: true, recruiter_deal_offered: true, recruiter_deal_decided: true, recruiter_deal_accepted: true };
        assert.doesNotMatch(play(knot, sold), kept);
        assert.match(play(knot, { envelope_taken: true }), kept);
        assert.doesNotMatch(play(knot, { envelope_taken: true, envelope_posted: true }), kept);
    });
}

for (const [name, decided] of [['refused', true], ['unanswered', false]]) {
    const vars = { recruiter_deal_offered: true, recruiter_deal_decided: decided, found_pipeline_list: false };
    test(`offer ${name}: an envelope carried out unread counts as the list found`, () => {
        const out = play('recruiter_reckoning', { ...vars, envelope_taken: true });
        assert.match(out, inReport);
        assert.doesNotMatch(out, neverFound);
        for (const knot of ['torres_arrested_no_treatment_path', 'torres_arrested_with_treatment_path']) {
            // said once: the list line, not "you kept the envelope" as well
            assert.doesNotMatch(play(knot, { ...vars, envelope_taken: true }), kept);
        }
    });
    test(`offer ${name}: no envelope, or one Torres posted, is still not found`, () => {
        for (const v of [{}, { envelope_taken: true, envelope_posted: true }]) {
            const out = play('recruiter_reckoning', { ...vars, ...v });
            assert.match(out, neverFound);
            assert.doesNotMatch(out, inReport);
        }
    });
}

test('a wrong guess is "in the report", not in one Patricia wrote', () => {
    for (const patricia_ko of [false, true]) {
        const out = play('the_night', { torres_reason_guessed: true, patricia_ko });
        assert.match(out, /before the right one\. That's in the report\./);
        assert.doesNotMatch(out, /Patricia's report/);
    }
});

// Credits against the debrief, one row per envelope outcome.
const render = () => {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      d, _ = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m05_insider_trading/scenario.json.erb'))}, {}, include_rendered: true)
      puts JSON.generate(d)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
};
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
const scenario = skip ? null : render();
const walk = (node, out = []) => {
    if (node && typeof node === 'object') { out.push(node); Object.values(node).forEach(v => walk(v, out)); }
    return out;
};
const recruiterCredits = () => walk(scenario).filter(n => typeof n.text === 'string' && /^OFFER (REFUSED|TAKEN)/.test(n.text));
const credited = globalVars => recruiterCredits()
    .filter(c => new Function('globalVars', `return (${c.condition});`)(globalVars))
    .map(c => c.text).join('\n');

const refused = { recruiter_deal_offered: true, recruiter_deal_decided: true, recruiter_deal_accepted: false,
    found_pipeline_list: false, envelope_taken: false, envelope_posted: false, final_choice: 'arrest' };
const recovered = /^OFFER REFUSED: the TalentStack list went to SAFETYNET$/;
const lost = /^OFFER REFUSED, but the TalentStack list was never recovered$/;

for (const [name, vars, debrief, credit] of [
    ['held and refused', { envelope_taken: true }, inReport, recovered],
    ['never taken', {}, neverFound, lost],
    ['taken on the turn, not yet posted', { envelope_taken: true, final_choice: 'turn_double_agent' }, neverFound, lost],
    ['posted', { envelope_taken: true, envelope_posted: true, final_choice: 'turn_double_agent' }, neverFound, lost],
]) {
    test(`envelope ${name}: debrief and credits agree`, { skip }, () => {
        const v = { ...refused, ...vars };
        assert.match(play('recruiter_reckoning', v), debrief);
        assert.match(credited(v), credit);
    });
}

test('envelope sold: neither debrief nor credits say SAFETYNET has the list', { skip }, () => {
    const v = { ...refused, envelope_taken: true, recruiter_deal_accepted: true };
    assert.doesNotMatch(play('recruiter_reckoning', v), inReport);
    assert.match(credited(v), /^OFFER TAKEN: /);
    assert.doesNotMatch(credited(v), /OFFER REFUSED/);
});

test('only the turn and the deal ever take the envelope off the player', { skip }, () => {
    const removals = walk(scenario).filter(n => n.eventPattern
        && (n.actions || []).some(a => a.type === 'remove_item' && a.item === 'talentstack_envelope'));
    assert.ok(removals.length > 0);
    for (const m of removals) {
        const why = `a ${m.eventPattern} mapping removes the envelope on some other route`;
        if (m.eventPattern === 'global_variable_changed:recruiter_deal_accepted') {
            // The deal flag being set: a refusal sets it false, which must not remove anything.
            const g = { recruiter_deal_accepted: false, in_vault: false };
            assert.ok(!new Function('globalVars', 'value', `return (${m.condition || true});`)(g, false), why);
        } else {
            assert.ok(/(^|&& )globalVars\.recruiter_deal_accepted|final_choice === 'turn_double_agent'/.test(m.condition || ''), why);
        }
    }
});
