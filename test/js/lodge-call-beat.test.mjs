// eh_lodge call feedback (LODGE_PERSONA_CAREFUL_2 issue 1): every ink path that makes a verdict (the five suspects'
// vouch / accuse / act / report knots and the handler's reports and sigil calls) must give a named beat on each
// outcome, in the line(s) after the #verdict tag. The REAL compiled stories run under inkjs; the server's answer
// is written into deduction_outcome_<s> after the tagged line, as the runtime does once the verdict is awaited.
// Also pins that the beat needs that wait: with the outcome still "" the branch is silent (the else), which is
// why the phone chat holds the story on a #verdict line.
// Run with: bin/test-js test/js/lodge-call-beat.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const dir = join(root, 'scenarios/eh_lodge/ink');
const NPCS = ['handler', 'quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
const SUSPECTS = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'].map((n) => `ded_l_${n}`);

const load = (n) => readFileSync(join(dir, `ded_l_${n}.json`), 'utf8').replace(/^﻿/, '');
const knotsWithVerdict = (n) => {
    const src = readFileSync(join(dir, `ded_l_${n}.ink`), 'utf8');
    return src.split(/^=== /m).slice(1).map((b) => ({ name: b.split(/[ (]/)[0], body: b }))
        .filter((k) => /#verdict:/.test(k.body) && !k.body.split('\n')[0].includes('('));
};
const OUTCOMES = (kind) => (kind === 'trust' ? ['right_clear', 'missed_guilty'] : ['right_guilty', 'wrong_guilty']);

// Walk every choice path from a knot (depth limited), and at each #verdict line try each outcome.
function walk(n, knot) {
    const found = [];
    const base = new Story(load(n));
    base.allowExternalFunctionFallbacks = true; // MCI F1: se_influence has an ink fallback
    base.ChoosePathString(knot);
    const visit = (json, depth, trail) => {
        const story = new Story(load(n));
        story.allowExternalFunctionFallbacks = true; // MCI F1: se_influence has an ink fallback
        story.state.LoadJson(json);
        const lines = [];
        while (true) {
            while (story.canContinue) {
                const text = story.Continue().trim();
                const tags = story.currentTags || [];
                const v = tags.map((t) => String(t).trim().match(/^verdict:(\w+)(?::(\w+))?$/)).find(Boolean);
                if (v) {
                    const kind = v[1];
                    const suspect = v[2] || `ded_l_${n}`;
                    const here = story.state.toJson();
                    for (const outcome of OUTCOMES(kind)) {
                        const s2 = new Story(load(n));
                        s2.allowExternalFunctionFallbacks = true; // MCI F1: se_influence has an ink fallback
                        s2.state.LoadJson(here);
                        s2.variablesState[`deduction_outcome_${suspect}`] = outcome;
                        const after = [];
                        while (s2.canContinue) after.push(s2.Continue().trim());
                        found.push({ trail, kind, suspect, outcome, text, after: after.filter(Boolean) });
                    }
                    // and the race: outcome still unknown
                    const s3 = new Story(load(n));
                    s3.allowExternalFunctionFallbacks = true; // MCI F1: se_influence has an ink fallback
                    s3.state.LoadJson(here);
                    const blank = [];
                    while (s3.canContinue) blank.push(s3.Continue().trim());
                    found.push({ trail, kind, suspect, outcome: '', text, after: blank.filter(Boolean) });
                    return;
                }
                lines.push(text);
            }
            break;
        }
        if (depth >= 4) return;
        const choices = story.currentChoices;
        const saved = story.state.toJson();
        choices.forEach((c, i) => {
            if (/^(not yet|never mind|back|leave)/i.test(c.text.trim()) && /not yet/i.test(c.text)) return;
            const s = new Story(load(n));
            s.allowExternalFunctionFallbacks = true; // MCI F1: se_influence has an ink fallback
            s.state.LoadJson(saved);
            s.ChooseChoiceIndex(i);
            visit(s.state.toJson(), depth + 1, [...trail, c.text]);
        });
    };
    visit(base.state.toJson(), 0, []);
    return found;
}

for (const n of NPCS) {
    for (const { name } of knotsWithVerdict(n)) {
        test(`${n}.${name}: a named beat follows the #verdict for each outcome`, () => {
            const runs = walk(n, name);
            assert.ok(runs.some((r) => r.outcome), `${n}.${name}: a #verdict line was reached`);
            for (const r of runs.filter((x) => x.outcome)) {
                assert.ok(r.after.length > 0, `${n}.${name} (${r.trail.join(' > ')}) ${r.kind} -> ${r.outcome}: no beat after the verdict`);
                assert.ok(SUSPECTS.includes(r.suspect), r.suspect);
            }
        });
    }
}

test('handler: all five reports and both sigil calls are walked, and each beat names the suspect', () => {
    const reports = knotsWithVerdict('handler').filter((k) => /^report_|^sigil_/.test(k.name));
    assert.deepEqual(reports.map((k) => k.name).sort(),
        ['report_hargreaves', 'report_menon', 'report_oduya', 'report_quayle', 'report_wrona', 'sigil_confront', 'sigil_take']);
    const surnames = { ded_l_quayle: 'Quayle', ded_l_menon: 'Menon', ded_l_oduya: 'Oduya', ded_l_wrona: 'Wrona', ded_l_hargreaves: 'Hargreaves' };
    for (const k of reports) {
        const runs = walk('handler', k.name).filter((x) => x.outcome);
        assert.equal(runs.length, 2, `${k.name}: two outcomes walked`);
        for (const r of runs) assert.ok(r.after.join(' ').includes(surnames[r.suspect]), `${k.name} ${r.outcome}: ${r.after.join(' | ')}`);
    }
});

test('with the outcome not yet written the ink beat is silent: the runtime must hold the story on #verdict', () => {
    const runs = walk('handler', 'report_quayle').filter((x) => x.outcome === '');
    assert.ok(runs.length > 0);
    for (const r of runs) assert.equal(r.after.join(' ').includes('Quayle'), false);
});

test('C8: the look text (sent after a wrong name or a vouch) names no member and is a plain text, no knot', () => {
    const sc = JSON.parse(execFileSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(new URL('../../scenarios/eh_lodge/scenario.json.erb', import.meta.url), 'utf8'), encoding: 'utf8', env: plainRubyEnv() }));
    const h = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const m = h.eventMappings.find((x) => x.eventPattern === 'global_variable_changed:lodge_hint_offered').sendTimedMessage;
    assert.ok(!m.targetKnot);
    assert.ok(!/Quayle|Menon|Oduya|Wrona|Hargreaves/.test(m.message), m.message);
});
