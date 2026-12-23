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
// As the engine does before the first line: stances known (inks with no dealt claim do not declare the VAR).
function dealt(story) {
    if (story.variablesState.GlobalVariableExistsWithName('hearsay_dealt')) story.variablesState.hearsay_dealt = true;
    return story;
}
const NAMES = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
const FIRST = { quayle: 'Harriet', menon: 'Ravi', oduya: 'Delphine', wrona: 'Tomasz', hargreaves: 'Mei Lin' };
const LEADS = { quayle: ['ring', 'reader'], menon: ['keys', 'laptop', 'notice'], oduya: ['sleeve', 'phone'], wrona: ['duffel', 'bench'], hargreaves: ['copies', 'phone'] };
const TARGETS = {
    quayle_ring: ['quayle_have_2'], quayle_reader: ['quayle_where'], menon_keys: ['menon_have_1'], menon_laptop: ['menon_where', 'menon_have_1'], menon_notice: ['menon_m'],
    oduya_sleeve: ['oduya_have_1'], oduya_phone: ['oduya_where', 'oduya_have_1'], wrona_duffel: ['wrona_m'], wrona_bench: ['wrona_have_2'],
    hargreaves_copies: ['hargreaves_have_1'], hargreaves_phone: ['hargreaves_where', 'hargreaves_have_1'],
};
// The topics a shut asker loses: the forum gossip and the other-members ask (exact choice text). The favour offers went with PQ 7e.
const GONE_WHEN_SHUT = {
    quayle: ['Did anyone open that "rite moved" link?', 'What do you make of the other members?'],
    menon: ['Who here likes a drink on the quiet?', 'What do you make of the other members?'],
    oduya: ['Anyone here dealing in rare books?', 'What do you make of the other members?'],
    wrona: ['Did you get the "rite moved" email?', 'What do you make of the other members?'],
    hargreaves: ['Seen anyone with the Codex?', 'What do you make of the other members?'],
};
const others = (s) => NAMES.filter((x) => x !== s);
const inkSrc = (s) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.ink`), 'utf8');
const inkJson = (s) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8');
// Value for a given roll (1..100) and pick index j (0..59).
const val = (roll, j = 0) => (roll - 1) + 100 * j;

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
        const L = LEADS[t];
        const win = (extra, j) => play(s, vars(s, { [`lodge_ask_${s}_${t}`]: val(1, j), ...extra }), `${s}_ask_${t}`);
        // The leads on offer, in order, given what is held: a lead is open unless it is held or all its targets are held.
        const openLeads = (held) => L.filter((x) => !held[`se_intel_lodge_lead_${t}_${x}`] && !TARGETS[`${t}_${x}`].every((c) => held[`se_intel_lodge_${c}`]));
        const want = (held, j) => { const o = openLeads(held); return [`lodge_lead_${t}_${o[j % o.length]}`]; };
        for (let j = 0; j < 2 * L.length + 1; j++) assert.deepEqual(grantTags(win({}, j)), want({}, j), `${s}->${t}: pick ${j} is open lead ${j % L.length}`);
        // a held lead is never granted
        for (const x of L) {
            const held = { [`se_intel_lodge_lead_${t}_${x}`]: true };
            for (let j = 0; j < 2 * L.length; j++) assert.deepEqual(grantTags(win(held, j)), want(held, j), `${s}->${t}: ${x} held`);
        }
        // a lead whose targets are all held is not on offer
        for (const x of L) {
            const held = Object.fromEntries(TARGETS[`${t}_${x}`].map((c) => [`se_intel_lodge_${c}`, true]));
            if (openLeads(held).length === 0) continue; // every lead closed: covered below
            for (let j = 0; j < 2 * L.length; j++) assert.deepEqual(grantTags(win(held, j)), want(held, j), `${s}->${t}: ${x} targets held`);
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
        assert.equal(first.lines.length, again.lines.length + 2, s); // the warning is two spoken lines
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
        assert.ok(r.lines.some((l) => l.startsWith(`Narrator: ${FIRST[s]} has decided`) && l.includes(`${FIRST[t]} will hear that you were asking.`)), `${s}/${t}: the narrator names who will hear`);
        assert.equal(leadFlags(r.story, t).length, 0);
    }
});

test('after a failure the ask and gossip topics are gone and the others stay; open when wary (the named and case-closed gates went with the old verdict)', () => {
    const topics = (s, o) => play(s, vars(s, o), 'hub.topics').choices;
    for (const s of NAMES) {
        const open = topics(s, {});
        const shut = topics(s, { [`${s}_ask_shut`]: true });
        assert.ok(open.includes('What do you make of the other members?'));
        assert.ok(!shut.includes('What do you make of the other members?'));
        const gone = open.filter((c) => !shut.includes(c));
        assert.deepEqual(gone, GONE_WHEN_SHUT[s], `${s}: exactly the gossip and ask topics leave`);
        assert.deepEqual(shut, open.filter((c) => !GONE_WHEN_SHUT[s].includes(c)), `${s}: every other topic stays, in order`);
        assert.equal(shut.length, open.length - 2, `${s}: only the two topics leave`);
        assert.ok(topics(s, { [`ded_l_${s}_wary`]: true }).includes('What do you make of the other members?'), `${s}: wary does not close it`);
        assert.ok(!topics(s, { [`ded_l_${s}_questions`]: 0 }).includes('What do you make of the other members?'), `${s}: after one small-talk topic`);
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
        // Oduya's and Menon's first meetings stop at the reply to their favour before the heard greeting
        const a = play(s, { [`ded_l_${s}_heard`]: true }, 'start', s === 'oduya' ? ["Yes, I'll trace"] : s === 'menon' ? ["Yes, I'll get it"] : []);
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
        const says = s === 'menon' ? 8 : 9; // the other four speak of the subject with the third lead (menon's notice)
        assert.equal(grants.length, says, `${s}: ${says} says knots`);
        for (const g of grants) assert.match(g, /^lodge_lead_(quayle|menon|oduya|wrona|hargreaves)_[a-z]+$/);
        assert.ok(!/doom_add/.test(ask));
        assert.equal((ask.match(new RegExp(`^=== ${s}_ask_fail_`, 'gm')) || []).length, 4);
        assert.equal((ask.match(new RegExp(`^=== ${s}_says_`, 'gm')) || []).length, says);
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
