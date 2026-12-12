// ASK_ABOUT_PLAN slice 4: the ask-about knots in the five lodge suspect inks, played from the compiled JSON.
// Each pair (asker, subject) reads its own rendered value lodge_ask_<a>_<s> (0..5999): roll = v mod 100 + 1, pick = (v / 100) mod n + 1.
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
const NAMES = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
const LEADS = { quayle: ['ring', 'reader'], menon: ['keys', 'laptop'], oduya: ['sleeve', 'phone'], wrona: ['duffel', 'bench'], hargreaves: ['copies', 'phone'] };
const TARGETS = {
    quayle_ring: ['quayle_have_2'], quayle_reader: ['quayle_where'], menon_keys: ['menon_have_1'], menon_laptop: ['menon_where', 'menon_have_1'],
    oduya_sleeve: ['oduya_have_1'], oduya_phone: ['oduya_where', 'oduya_have_1'], wrona_duffel: ['wrona_have_2'], wrona_bench: ['wrona_have_2'],
    hargreaves_copies: ['hargreaves_have_1'], hargreaves_phone: ['hargreaves_where', 'hargreaves_have_1'],
};
// The topics a shut asker loses: the forum gossip, the other-members ask and the favour offer (exact choice text).
const GONE_WHEN_SHUT = {
    quayle: ['Who here posts on the forum?', 'What do you make of the other members?', 'Is there anything I can fetch for you?'],
    menon: ['Who here likes a drink on the quiet?', 'What do you make of the other members?', 'Need a hand with anything?'],
    oduya: ['Who here handles rare books, or posts on the forum?', 'What do you make of the other members?', 'Can I do anything for you tonight?'],
    wrona: ['Do you follow the Society\'s forum?', 'What do you make of the other members?', 'Anything I can do for you?'],
    hargreaves: ['Who runs the forum?', 'What do you make of the other members?', 'Do you need help with anything?'],
};
const others = (s) => NAMES.filter((x) => x !== s);
const inkSrc = (s) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.ink`), 'utf8');
const inkJson = (s) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8');
// Value for a given roll (1..100) and pick index j (0..59).
const val = (roll, j = 0) => (roll - 1) + 100 * j;

/** Starts a fresh story with the given variables, runs from `path`; `picks` are choice texts (substring) chosen in order. */
function play(s, vars, path, picks = []) {
    const story = new inkjs.Story(inkJson(s));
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
const vars = (s, o = {}) => ({ [`ded_l_${s}_questions`]: 1, ...o });
const failAll = (s) => Object.fromEntries(others(s).map((t) => [`lodge_ask_${s}_${t}`, val(100)]));
const grantTags = (r) => r.tags.filter((t) => /^grant_fact:/.test(t.replace(/\s/g, ''))).map((t) => t.split(':')[1].trim());
const leadFlags = (story, t) => LEADS[t].filter((x) => story.variablesState[`se_intel_lodge_lead_${t}_${x}`]);

test('all 20 pairs: a winning value grants one lead tip of the subject, never a cell, no doom_add', () => {
    for (const s of NAMES) for (const t of others(s)) {
        const r = play(s, vars(s, { [`lodge_ask_${s}_${t}`]: val(1) }), `${s}_ask_${t}`);
        const g = grantTags(r);
        assert.equal(g.length, 1, `${s}->${t}: one grant`);
        assert.ok(LEADS[t].map((x) => `lodge_lead_${t}_${x}`).includes(g[0]), `${s}->${t}: ${g[0]} is a lead of ${t}`);
        assert.ok(!r.tags.some((x) => /doom_add/.test(x)), 'no tide');
        assert.equal(r.story.variablesState[`${s}_ask_shut`], false);
        assert.equal(r.story.variablesState[`${s}_asked_${t}`], true);
    }
});

test('reload: the same values give the same result on a fresh story, for all 20 pairs and both outcomes', () => {
    for (const s of NAMES) for (const t of others(s)) for (const roll of [1, 100]) for (const j of [0, 1]) {
        const v = vars(s, { [`lodge_ask_${s}_${t}`]: val(roll, j) });
        const a = play(s, v, `${s}_ask_${t}`), b = play(s, v, `${s}_ask_${t}`);
        assert.deepEqual([a.lines, a.tags], [b.lines, b.tags], `${s}->${t} roll ${roll} pick ${j}`);
    }
});

test('wiring: a pair reads only its own value (the other three of the asker cannot change its outcome)', () => {
    for (const s of NAMES) for (const t of others(s)) {
        const own = play(s, vars(s, { ...failAll(s), [`lodge_ask_${s}_${t}`]: val(1) }), `${s}_ask_${t}`);
        assert.equal(grantTags(own).length, 1, `${s}->${t} wins on its own value while the others are set to lose`);
        const lost = play(s, vars(s, { ...Object.fromEntries(others(s).map((x) => [`lodge_ask_${s}_${x}`, val(1)])), [`lodge_ask_${s}_${t}`]: val(100) }), `${s}_ask_${t}`);
        assert.equal(grantTags(lost).length, 0, `${s}->${t} loses on its own value while the others are set to win`);
    }
});

test('odds by rung: 75 / 50 / 25 / 25, edges exact', () => {
    const rungs = [[0, 75], [1, 50], [2, 25], [3, 25]];
    for (const s of NAMES) { const t = others(s)[0];
        for (const [done, odds] of rungs) {
            const at = (roll) => play(s, vars(s, { [`${s}_ask_count`]: done, [`lodge_ask_${s}_${t}`]: val(roll) }), `${s}_ask_${t}`);
            assert.equal(grantTags(at(odds)).length, 1, `${s} rung ${done + 1}: roll ${odds} wins`);
            assert.equal(grantTags(at(odds + 1)).length, 0, `${s} rung ${done + 1}: roll ${odds + 1} loses`);
        }
    }
});

test('the tell plays exactly once: after a first-ask success, not after the second', () => {
    for (const s of NAMES) { const [a, b] = others(s);
        const first = play(s, vars(s, { [`lodge_ask_${s}_${a}`]: val(1) }), `${s}_ask_${a}`);
        const tell = first.lines[first.lines.length - 1];
        assert.match(tell, /^[^#]+:/, `${s}: a spoken tell`);
        const second = play(s, vars(s, { [`${s}_ask_count`]: 1, [`lodge_ask_${s}_${b}`]: val(1) }), `${s}_ask_${b}`);
        assert.ok(!second.text.includes(tell.split(': ').slice(1).join(': ').split(' #')[0]), `${s}: no tell on the second ask`);
        assert.equal(first.lines.filter((l) => l === tell).length, 1);
    }
});

test('the pick: uniform over what is open, never a held lead, never a lead whose targets are all held', () => {
    for (const s of NAMES) for (const t of others(s)) {
        const [a, b] = LEADS[t];
        const win = (extra, j) => play(s, vars(s, { [`lodge_ask_${s}_${t}`]: val(1, j), ...extra }), `${s}_ask_${t}`);
        assert.deepEqual(grantTags(win({}, 0)), [`lodge_lead_${t}_${a}`], `${s}->${t}: pick 0 is the first lead`);
        assert.deepEqual(grantTags(win({}, 1)), [`lodge_lead_${t}_${b}`], `${s}->${t}: pick 1 is the second`);
        assert.deepEqual(grantTags(win({}, 2)), [`lodge_lead_${t}_${a}`], `${s}->${t}: pick wraps`);
        // a held lead is never granted
        for (let j = 0; j < 4; j++) {
            assert.deepEqual(grantTags(win({ [`se_intel_lodge_lead_${t}_${a}`]: true }, j)), [`lodge_lead_${t}_${b}`]);
            assert.deepEqual(grantTags(win({ [`se_intel_lodge_lead_${t}_${b}`]: true }, j)), [`lodge_lead_${t}_${a}`]);
        }
        // a lead whose targets are all held is not on offer
        for (const [x, y] of [[a, b], [b, a]]) {
            const held = Object.fromEntries(TARGETS[`${t}_${x}`].map((c) => [`se_intel_lodge_${c}`, true]));
            if (TARGETS[`${t}_${y}`].every((c) => held[`se_intel_lodge_${c}`])) continue; // both closed: covered below
            for (let j = 0; j < 4; j++) assert.deepEqual(grantTags(win(held, j)), [`lodge_lead_${t}_${y}`], `${s}->${t}: ${x} targets held, only ${y}`);
        }
    }
});

test('the menu: names the unasked members with leads left; a member with nothing left, or already asked, is off it', () => {
    for (const s of NAMES) {
        const full = play(s, vars(s), `${s}_ask_about`);
        assert.ok(full.choices.includes('Never mind.'));
        assert.equal(full.choices.length, 5, `${s}: never mind + four`);
        const asked = play(s, vars(s, { [`${s}_asked_${others(s)[0]}`]: true }), `${s}_ask_about`);
        assert.equal(asked.choices.length, 4);
        const t = others(s)[1];
        const closed = Object.fromEntries(LEADS[t].map((x) => [`se_intel_lodge_lead_${t}_${x}`, true]));
        assert.equal(play(s, vars(s, closed), `${s}_ask_about`).choices.length, 4, `${s}: ${t} has no lead left`);
        const cellsHeld = Object.fromEntries(LEADS[t].flatMap((x) => TARGETS[`${t}_${x}`]).map((c) => [`se_intel_lodge_${c}`, true]));
        assert.equal(play(s, vars(s, cellsHeld), `${s}_ask_about`).choices.length, 4, `${s}: ${t} evidence all held`);
    }
});

test('the price line plays on the first visit to the sub-menu only', () => {
    for (const s of NAMES) {
        const first = play(s, vars(s), `${s}_ask_about`);
        const again = play(s, vars(s, { [`${s}_ask_priced`]: true }), `${s}_ask_about`);
        assert.equal(first.lines.length, again.lines.length + 1, s);
        assert.equal(first.story.variablesState[`${s}_ask_priced`], true);
    }
});

test('once per pair: asked subjects stay hidden from a fresh story with saved variables', () => {
    for (const s of NAMES) for (const t of others(s)) {
        const r = play(s, vars(s, { [`lodge_ask_${s}_${t}`]: val(1) }), `${s}_ask_${t}`);
        const saved = Object.fromEntries(['ask_priced', 'ask_count', 'ask_shut', ...others(s).map((x) => `asked_${x}`)].map((k) => [`${s}_${k}`, r.story.variablesState[`${s}_${k}`]]));
        assert.equal(play(s, vars(s, saved), `${s}_ask_about`).choices.length, 4, `${s} after ${t}`);
    }
});

test('a failure shuts the asker, sets the subject heard, plays refusal and narrator, closes the chat, spends no tide', () => {
    for (const s of NAMES) for (const t of others(s)) {
        const r = play(s, vars(s, { [`lodge_ask_${s}_${t}`]: val(100) }), `${s}_ask_${t}`);
        assert.equal(r.story.variablesState[`${s}_ask_shut`], true);
        assert.equal(r.story.variablesState[`ded_l_${t}_heard`], true);
        assert.ok(r.tags.some((x) => x.replace(/\s/g, '') === `set_global:ded_l_${t}_heard:true`), 'tells the engine');
        assert.ok(r.tags.includes('exit_conversation'));
        assert.ok(!r.tags.some((x) => /doom_add|grant_fact/.test(x)));
        assert.ok(r.lines.some((l) => l.startsWith('Narrator: No more gossip or favours from this one tonight.')));
        assert.equal(leadFlags(r.story, t).length, 0);
    }
});

test('after a failure the ask, gossip and favour topics are gone and the others stay; open when named or wary, closed with the case', () => {
    const topics = (s, o) => play(s, vars(s, o), 'hub.topics').choices;
    for (const s of NAMES) {
        const open = topics(s, {});
        const shut = topics(s, { [`${s}_ask_shut`]: true });
        assert.ok(open.includes('What do you make of the other members?'));
        assert.ok(!shut.includes('What do you make of the other members?'));
        const gone = open.filter((c) => !shut.includes(c));
        assert.deepEqual(gone, GONE_WHEN_SHUT[s], `${s}: exactly the gossip, ask and favour topics leave`);
        assert.deepEqual(shut, open.filter((c) => !GONE_WHEN_SHUT[s].includes(c)), `${s}: every other topic stays, in order`);
        assert.equal(shut.length, 8, `${s}: eight topics remain`);
        assert.ok(topics(s, { [`ded_l_${s}_named`]: true }).includes('What do you make of the other members?'), `${s}: open once named`);
        assert.ok(topics(s, { [`ded_l_${s}_wary`]: true }).includes('What do you make of the other members?'), `${s}: wary does not close it`);
        assert.ok(!topics(s, { deduction_closed: true }).includes('What do you make of the other members?'), `${s}: closed with the case`);
        assert.ok(!topics(s, { [`ded_l_${s}_questions`]: 0 }).includes('What do you make of the other members?'), `${s}: after one small-talk topic`);
    }
});

test('the favour hand-over also closes once shut', () => {
    const give = { quayle: 'lodge_got_cane', menon: 'lodge_got_cable', oduya: 'lodge_got_umbrella', wrona: 'lodge_got_tin', hargreaves: 'lodge_got_notebook' };
    for (const s of NAMES) {
        const o = { [`${s}_asked`]: true, [give[s]]: true };
        assert.equal(play(s, vars(s, o), 'hub.topics').choices.filter((c) => /^I've brought/.test(c)).length, 1, s);
        assert.equal(play(s, vars(s, { ...o, [`${s}_ask_shut`]: true }), 'hub.topics').choices.filter((c) => /^I've brought/.test(c)).length, 0, s);
    }
});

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

test('every ask knot grants a lead tip only; no ask line carries doom_add; parity of structure across the five', () => {
    for (const s of NAMES) {
        const src = inkSrc(s);
        const ask = src.slice(src.indexOf('// ---- Ask-about'));
        const grants = [...ask.matchAll(/#\s*grant_fact\s*:\s*(\w+)/g)].map((m) => m[1]);
        assert.equal(grants.length, 8, `${s}: eight says knots`);
        for (const g of grants) assert.match(g, /^lodge_lead_(quayle|menon|oduya|wrona|hargreaves)_[a-z]+$/);
        assert.ok(!/doom_add/.test(ask));
        assert.equal((ask.match(new RegExp(`^=== ${s}_ask_fail_`, 'gm')) || []).length, 4);
        assert.equal((ask.match(new RegExp(`^=== ${s}_says_`, 'gm')) || []).length, 8);
        assert.equal((ask.match(/#exit_conversation/g) || []).length, 4);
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
    assert.ok(!/ask_rng|Random\.new/.test(readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8')), 'no fixed fallback stream');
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
