// The heard greetings in the five lodge suspect inks, played from the compiled JSON, and the rendered ask values.
// The rolled ask-about knots went with topicClues (the engine builds the Ask about menu: see ask-menu and topic-clues-*).
// Run with: bin/test-js test/js/lodge-ask-about.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
// As the engine does before the first line: stances known (inks with no dealt claim do not declare the VAR).
function dealt(story) {
    if (story.variablesState.GlobalVariableExistsWithName('hearsay_dealt')) story.variablesState.hearsay_dealt = true;
    return story;
}
const NAMES = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
const inkJson = (s) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8');

/** Starts a fresh story with the given variables, runs from `path`; `picks` are choice texts (substring) chosen in order. */
function play(s, vars, path, picks = []) {
    const story = dealt(new inkjs.Story(inkJson(s)));
    story.allowExternalFunctionFallbacks = true; // MCI F1: se_influence has an ink fallback
    for (const [k, v] of Object.entries(vars)) { assert.ok(story.variablesState.GlobalVariableExistsWithName(k), `${s}: VAR ${k}`); story.variablesState[k] = v; }
    story.ChoosePathString(path);
    const out = { text: '', tags: [], lines: [], choices: [], story };
    const run = () => {
        while (story.canContinue) { const t = story.Continue(); out.text += t; out.lines.push(t.trim()); out.tags.push(...(story.currentTags || [])); }
        out.choices = story.currentChoices.map((c) => c.text);
    };
    run();
    for (const p of picks) {
        const i = story.currentChoices.findIndex((c) => c.text.includes(p));
        assert.ok(i >= 0, `${s}: choice "${p}" among ${JSON.stringify(out.choices)}`);
        story.ChooseChoiceIndex(i);
        run();
    }
    return out;
}
test('the heard greeting plays once, in the subject\'s own ink, and decides nothing', () => {
    for (const s of NAMES) {
        const a = play(s, { [`ded_l_${s}_heard`]: true, [`${s}_met`]: true }, 'hub');
        assert.equal(a.story.variablesState[`${s}_heard_noted`], true);
        assert.ok(/I hear/.test(a.lines[0]), `${s}: ${a.lines[0]}`);
        const b = play(s, { [`ded_l_${s}_heard`]: true, [`${s}_heard_noted`]: true }, 'hub');
        assert.ok(!/I hear/.test(b.lines[0]));
        assert.equal(b.story.variablesState[`ded_l_${s}_wary`], false, 'heard never sets wary');
    }
});

test('a first meeting: the heard greeting plays after the intro, from start, and only once', () => {
    for (const s of NAMES) {
            const a = play(s, { [`ded_l_${s}_heard`]: true }, 'start');
        assert.equal(a.story.variablesState[`${s}_met`], true);
        assert.equal(a.story.variablesState[`${s}_heard_noted`], true);
        assert.equal(a.lines.filter((l) => /I hear/.test(l)).length, 1, `${s}: greeting once on start`);
        assert.ok(a.lines.findIndex((l) => /I hear/.test(l)) > 0, `${s}: the intro plays first, then the greeting`);
        // a second open of the hub, same story and variables: no repeat
        a.story.ChoosePathString('hub');
        const again = [];
        while (a.story.canContinue) again.push(a.story.Continue().trim());
        assert.equal(again.filter((l) => /I hear/.test(l)).length, 0, `${s}: no repeat from hub`);
        // and a reload-style restart at start, now met: straight to the hub, no repeat
        const b = play(s, { [`ded_l_${s}_heard`]: true, [`${s}_met`]: true, [`${s}_heard_noted`]: true }, 'start');
        assert.equal(b.lines.filter((l) => /I hear/.test(l)).length, 0, `${s}: no repeat after reload`);
    }
});

test('rendered through the real ScenarioBinding, two seeds give different ask values (the template always draws from Kernel.rand)', () => {
    const script = `require 'json'\nrequire '${join(root, 'lib/break_escape/scenario_binding.rb')}'\nt = File.read('${join(root, 'scenarios/eh_lodge/scenario.json.erb')}')\n`
        + `out = [11, 22].map { |sd| srand(sd); JSON.parse(BreakEscape::ScenarioBinding.render(t))['globalVariables'] }\n`
        + `puts JSON.generate(out.map { |g| g.select { |k, _| k.start_with?('lodge_ask_') } })`;
    const r = spawnSync('/usr/bin/ruby', ['-e', script], { encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    const [a, b] = JSON.parse(r.stdout);
    assert.equal(Object.keys(a).length, 20);
    const differ = Object.keys(a).filter((k) => a[k] !== b[k]).length;
    assert.ok(differ >= 18, `seed 11 and seed 22 differ in ${differ} of 20 values`);
    const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    assert.ok(!/ask_rng/.test(erb), 'no fixed fallback stream');
    // The dealt lock codes have their own stream; the ask values must not use one
    assert.ok(!/Random\.new/.test(erb.match(/<% (ask_values = .*?) %>/)[1]), 'the ask values draw from Kernel.rand');
    assert.ok(!/Random\.new\(\d+\)/.test(erb), 'no stream is seeded with a fixed number');
});

test('independence on random seeds: per-pair values from the ERB behave as 20 independent draws', () => {
    const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    const line = erb.match(/<% (ask_values = .*?) %>/)[1];
    const namesLine = erb.match(/<% (ask_names = .*?) %>/)[1];
    // A fixed list of 4,000 non-consecutive 32-bit seeds (splitmix-style walk from a constant; the list never changes).
    const seeds = []; let x = 0x9e3779b9;
    for (let i = 0; i < 4000; i++) { x = (Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + 0x297a2d39) >>> 0; x ^= x >>> 12; x >>>= 0; seeds.push(x); }
    const script = `require 'json'\nseeds = JSON.parse(STDIN.read)\n${namesLine}\nout = seeds.map { |sd| srand(sd); ${line}; ask_values.values }\nputs JSON.generate(out)`;
    const r = spawnSync('/usr/bin/ruby', ['-e', script], { input: JSON.stringify(seeds), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    const games = JSON.parse(r.stdout);
    assert.equal(games.length, 4000); assert.equal(games[0].length, 20);
    const N = games.length;
    const roll = (v) => (v % 100) + 1, pick = (v, n) => (Math.floor(v / 100) % n) + 1;
    for (const [odds, label] of [[75, '1st'], [50, '2nd'], [25, '3rd']]) {
        for (let c = 0; c < 20; c++) { const rate = games.filter((g) => roll(g[c]) <= odds).length / N * 100; assert.ok(Math.abs(rate - odds) < 2.5, `${label} column ${c}: ${rate}`); }
    }
    for (let a = 0; a < 20; a++) for (let b = a + 1; b < 20; b++) {
        const pa = games.filter((g) => roll(g[a]) <= 75).length / N, pb = games.filter((g) => roll(g[b]) <= 75).length / N;
        const both = games.filter((g) => roll(g[a]) <= 75 && roll(g[b]) <= 75).length / N;
        assert.ok(Math.abs(both - pa * pb) < 0.035, `columns ${a},${b}: ${both} vs ${pa * pb}`);
    }
    for (const n of [1, 2, 3]) {
        for (let c = 0; c < 20; c++) {
            const win = games.filter((g) => roll(g[c]) <= 75), lose = games.filter((g) => roll(g[c]) > 75);
            for (let k = 1; k <= n; k++) assert.ok(Math.abs(win.filter((g) => pick(g[c], n) === k).length / win.length - 1 / n) < 0.05, `n=${n} pick ${k} uniform`);
            if (n === 2) { // chi-square, 1 df, p > 0.001 (critical 10.83): the pick does not depend on the outcome
                const t = [[0, 0], [0, 0]];
                for (const g of games) t[roll(g[c]) <= 75 ? 0 : 1][pick(g[c], 2) - 1]++;
                const rows = t.map((r2) => r2[0] + r2[1]), cols = [t[0][0] + t[1][0], t[0][1] + t[1][1]];
                let chi = 0; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const e = rows[i] * cols[j] / N; chi += (t[i][j] - e) ** 2 / e; }
                assert.ok(chi < 10.83, `column ${c}: chi ${chi}`);
            }
        }
    }
});
