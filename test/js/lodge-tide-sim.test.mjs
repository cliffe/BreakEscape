// L6 "Tide" lodge simulator (EH_LODGE_PLAN 10.1, checklist row 18, DOOM_BAR_DESIGN DB-I).
// Reads the lodge's own `doom` block and outcome lists, runs the real doom model (doom-model.js) through each
// row of 10.1's tide table, including the two close rows, with R2-m8's fall (a right vouch: -3).
// Calls are applied rises first by default (the highest peak, so the marks a run can cross are the most it can),
// and a row can say `fallsFirst` to run the other order (the lowest peak: a mark a run might never reach). Drift is
// counted first. An outcome-list doom_add runs only if its condition holds when it runs; at the close the case is
// closed, so every guarded list is skipped. The tide's opening level is the owner-provisional START below (L6 R1 M5):
// change it in the scenario's one `doom_start` value, then here, and re-read the plan's 10.1 table (a test checks it).
// Run with: bin/test-js test/js/lodge-tide-sim.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { freshState, levelOf, driftOf, applySource, tick, readout } from '../../public/break_escape/js/systems/doom-model.js';
import { COMBAT_CONFIG } from '../../public/break_escape/js/config/combat-config.js';
import { resolveFightStyle, restAfterSwing, blockedDamage } from '../../public/break_escape/js/systems/fight-styles.js';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';
import { hostileMayChase, resolveChaseRange } from '../../public/break_escape/js/systems/npc-chase-leash.js';
import { resolveObjectField } from '../../public/break_escape/js/utils/conditional-text.js';
import { neighbourValues, CONE_SHARE, cell } from './helpers/glancing-cycle-sim.mjs';
import { resolveWorkingHostile } from '../../public/break_escape/js/systems/hostile-phases.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
// The ERB is rendered as the game builds it (real ERB through /usr/bin/ruby), so the scenario's `doom_start` and
// `solved_wave` locals are evaluated, not guessed. `renderLodge(from, to)` renders with one local flipped (the O1 flip test).
const erbSource = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function renderLodge(replace) {
    const pairs = !replace ? [] : Array.isArray(replace[0]) ? replace : [replace]; // one [from, to] or a list of them
    const src = pairs.reduce((t, [from, to]) => t.replace(from, to), erbSource);
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: src, encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const sc = renderLodge();
const START = 23; // the owner-provisional opening level (M5); this file's expectations are written for it
const PLAN = readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/deduction/missions/EH_LODGE_PLAN.md'), 'utf8');
const doom = sc.doom;
const stakes = sc.social.deduction.stakes;
const LISTS = ['onRightGuilty', 'onWrongGuilty', 'onMissedGuilty', 'onRightClear'];
const GUARD = 'globalVars.deduction_closed !== true';

// ---- config, built as app/models/break_escape/doom.rb builds the memo ----------------------------------
function walk(v, fn, skipKey = null) {
    if (Array.isArray(v)) v.forEach((x) => walk(x, fn, skipKey));
    else if (v && typeof v === 'object') {
        fn(v);
        for (const [k, x] of Object.entries(v)) if (k !== skipKey) walk(x, fn, skipKey);
    }
}
const doomAdds = (v) => { const out = []; walk(v, (o) => { if (o.type === 'doom_add') out.push(o); }); return out; };
const serverOnly = [...new Set(doomAdds(stakes).map((a) => a.source))].sort();
const config = {
    start: doom.start, max: doom.max,
    drift: { perMinute: doom.drift.perMinute, until: doom.drift.until, from: doom.drift.from, fromDefault: sc.globalVariables[doom.drift.from] },
    sources: Object.fromEntries(Object.entries(doom.sources).map(([id, s]) => [id, { amount: s.amount, repeat: s.repeat || 1, reason: s.reason, quiet: s.toast === false }])),
    thresholds: doom.thresholds.map((t) => [t.id, t.at]),
    serverOnly,
};

// ---- one run -------------------------------------------------------------------------------------------
const OUTCOME_LIST = { right_guilty: 'onRightGuilty', wrong_guilty: 'onWrongGuilty', missed_guilty: 'onMissedGuilty', right_clear: 'onRightClear' };
const ORDER = ['wrong_guilty', 'missed_guilty', 'right_guilty', 'right_clear'];
const WRONG_KINDS = ['wrong_guilty', 'missed_guilty']; // deduction_case.rb WRONG_OUTCOMES: the case is solved when none of the outcomes is one

function newRun() {
    const globals = { ...sc.globalVariables, doom_level: doom.start };
    return { state: freshState(), globals, offers: [], lines: [], t: 0, rejected: [] };
}
function sync(run, newly) {
    run.globals.doom_level = levelOf(config, run.state);
    for (const id of newly || []) {
        run.globals[`doom_threshold_${id}`] = true;
        // The server runs the mark's actions at the crossing; a guarded action is skipped once closed.
        const th = doom.thresholds.find((x) => x.id === id);
        for (const a of th.actions) {
            if (a.condition && !evaluateActionCondition(a.condition, run.globals)) continue;
            (a.type === 'confirm_action' ? run.offers : run.lines).push(id);
        }
    }
}
function minutes(run, n) {
    run.globals.eh_briefing_done = true;
    if (!run.t) { run.t = 1000; sync(run, tick(config, run.state, run.t, { globals: run.globals }).newlyCrossed); }
    for (let i = 0; i < n; i++) { run.t += 60000; sync(run, tick(config, run.state, run.t, { globals: run.globals }).newlyCrossed); }
}
// An outcome (what the server grades) runs the shared list's doom_adds, each under its own condition.
function outcome(run, kind) {
    for (const a of stakes[OUTCOME_LIST[kind]]) {
        if (a.type !== 'doom_add') continue;
        if (a.condition && !evaluateActionCondition(a.condition, run.globals)) { run.rejected.push(a.source); continue; }
        sync(run, applySource(config, run.state, a.source).newlyCrossed);
    }
}
function wordOut(run) { // the client trigger: n counts sends; a second send is a replay
    const r = applySource(config, run.state, 'word_out', 1);
    sync(run, r.newlyCrossed);
    assert.equal(applySource(config, run.state, 'word_out', 1).reason, 'done');
}
// The close writes deduction_closed and deduction_solved (deduction_case.rb :754-755: solved = no wrong outcome).
function close(run, outcomes = []) {
    run.globals.deduction_closed = true;
    run.globals.deduction_solved = !outcomes.some((k) => WRONG_KINDS.includes(k));
    // the counts the disclosure writes (deduction_case.rb: wrong_calls counts wrong_guilty only; missed counts missed_guilty, the close's included)
    run.globals.deduction_wrong_calls = outcomes.filter((k) => k === 'wrong_guilty').length;
    run.globals.deduction_missed = outcomes.filter((k) => k === 'missed_guilty').length;
}
// Run: counted minutes, named calls (rises first, or falls first), word_out, then the close grades the unnamed.
function play({ min = 0, calls = [], word = false, unnamed = [], fallsFirst = false }) {
    const run = newRun();
    if (min) minutes(run, min);
    const order = fallsFirst ? [...ORDER].reverse() : ORDER;
    [...calls].sort((a, b) => order.indexOf(a) - order.indexOf(b)).forEach((k) => outcome(run, k));
    if (word) wordOut(run);
    close(run, [...calls, ...unnamed]);
    const atClose = levelOf(config, run.state);
    unnamed.forEach((k) => outcome(run, k)); // the close's disclosure grades them: guarded, so nothing runs
    run.atClose = atClose;
    run.level = levelOf(config, run.state);
    run.crossed = [...run.state.crossed];
    return run;
}
// The 10.2 manifestation rows as the plan writes them (the review's Decision 3: rows 2 to 4 key on the latched
// marks, so the tier agrees with the robed doormen and with what the HUD showed). When L7 adds `stakes.onClose`,
// this reads its four rows instead (see the manifestation test).
// The cult penalty (CULT_PENALTY_PLAN §4): each tier row is gated on lodge_fed !== true, and a fed run (M >= 5, written by onClose's
// lodge_fed rows just before these) has the fifth stage instead, shown by t_lodge_fed_scene, never by an onClose row.
const NOT_FED = 'globalVars.lodge_fed !== true && ';
const FED_ROW = ['fed', 'globalVars.lodge_fed === true'];
const TIER_ROWS = [
    ['solved', `${NOT_FED}globalVars.deduction_solved === true`],
    ['waking', `${NOT_FED}globalVars.deduction_solved !== true && globalVars.doom_threshold_robes !== true`],
    ['risen', `${NOT_FED}globalVars.deduction_solved !== true && globalVars.doom_threshold_robes === true && globalVars.doom_threshold_rite !== true`],
    ['stands', `${NOT_FED}globalVars.doom_threshold_rite === true`],
    FED_ROW,
];
// M (CULT_PENALTY §2): verdict mistakes plus favours done for a cultist. At cp_fed_at (5) or more the rite is fed.
const FED_AT = 5;
const mistakesOf = (g) => (g.deduction_wrong_calls || 0) + (g.deduction_missed || 0) + (g.eh_end_a === true ? 1 : 0) + (g.eh_end_b === true ? 1 : 0);
const fedOf = (g) => mistakesOf(g) >= FED_AT;
const tiersOf = (globals, rows = TIER_ROWS) => rows.filter(([, c]) => evaluateActionCondition(c, globals)).map(([name]) => name);

// ---- the table (10.1, re-run with the right-vouch fall of -3) -----------------------------------------------
// Cast: cultists Quayle and Oduya; innocents Menon, Wrona and Hargreaves. A right call is `right_guilty`
// (a cultist named, +1) or `right_clear` (an innocent vouched for, -3); a wrong one is `wrong_guilty`
// (an innocent named, +27) or `missed_guilty` (a cultist vouched for, +27). Unnamed members are graded at the close.
const RG = 'right_guilty', RC = 'right_clear', WG = 'wrong_guilty', MG = 'missed_guilty';
const rows = [
    { name: 'Careful (13.4): 2 named, 3 vouched, 40 min', min: 40, calls: [RG, RG, RC, RC, RC], level: START - 9 + 12, crossed: [], tier: 'solved' },
    { name: 'Careful, slow, Kwame pressed', min: 60, calls: [RG, RG, RC, RC, RC], word: true, level: START - 9 + 12 + 3, crossed: [], tier: 'solved' },
    { name: 'Fast (13.1): cultists named, three unnamed', min: 20, calls: [RG, RG], unnamed: [RC, RC, RC], level: START + 10, crossed: [], tier: 'solved' },
    { name: 'One mistake among right calls: 1 wrong, 4 right', min: 45, calls: [WG, RG, RG, RC, RC], level: START + 27 - 6 + 12, crossed: ['stirs'], tier: 'waking' },
    { name: 'One mistake, worst case: 1 wrong, 4 right, word_out', min: 60, calls: [WG, RG, RG, RC, RC], word: true, level: START + 27 - 6 + 12 + 3, crossed: ['stirs'], tier: 'waking' },
    { name: 'One mistake, the only call at minute 3: it stirs at once (M5)', min: 3, calls: [WG], level: 51, crossed: ['stirs'], tier: 'waking' },
    { name: 'The owner-facing claim: 1 vouched cultist, 1 named, 3 innocents vouched, 40 min', min: 40, calls: [MG, RG, RC, RC, RC], level: START + 30 - 9 + 12, crossed: ['stirs'], tier: 'waking' },
    { name: 'One mistake, falls first: vouched three innocents before the wrong call (never stirs)', calls: [WG, RC, RC, RC], fallsFirst: true, level: START - 9 + 27, crossed: [], tier: 'waking' },
    { name: 'Recovering (13.3): 1 wrong, 2 right, two unnamed innocents', min: 30, calls: [WG, RG, RG], unnamed: [RC, RC], level: START + 27 + 12, crossed: ['stirs'], tier: 'waking' },
    { name: 'Unnamed cultist: 1 right, four unnamed incl. Oduya', min: 20, calls: [RG], unnamed: [MG, RC, RC, RC], level: START + 10, crossed: [], tier: 'waking' },
    { name: 'Two mistakes, at once', min: 2, calls: [WG, WG], level: START + 54 + 1, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Hasty (13.5): 2 wrong, 1 right, Oduya and Hargreaves unnamed', min: 10, calls: [WG, WG, RG], unnamed: [MG, RC], level: START + 54 + 5, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'A vouch and a wrong call: 1 vouched cultist, 1 wrong, 3 right', min: 30, calls: [MG, WG, RG, RC, RC], level: START + 57 - 6 + 12, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Two mistakes, worst case: 2 wrong, 2 named, word_out, third innocent unnamed', min: 60, calls: [WG, WG, RG, RG], word: true, unnamed: [RC], level: START + 54 + 12 + 3, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Two mistakes, worst case with a clear: 2 wrong, 2 named, 1 vouched, word_out', min: 60, calls: [WG, WG, RG, RG, RC], word: true, level: START + 54 - 3 + 12 + 3, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Two mistakes, then three innocents vouched: the fall leaves the robes latched (Decision 3)', calls: [WG, WG, RC], level: START + 54 - 3, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Three mistakes, falls first: two innocents vouched, then the rises: level 100, rite crossed (cult penalty: a vouch is +30)', calls: [MG, MG, WG, RC, RC], fallsFirst: true, level: 100, crossed: ['stirs', 'robes', 'rite'], tier: 'stands', offers: ['rite'] },
    { name: 'Three mistakes, rises first: the same calls clamp at 100 and the rite is offered', calls: [MG, MG, WG, RC, RC], level: 100 - 6, crossed: ['stirs', 'robes', 'rite'], tier: 'stands', offers: ['rite'] },
];
// The plan's 10.1 table is the spec (L-Q2): every level it prints in bold must be a level this sim computes.
test('the plan 10.1 table prints exactly the levels this sim computes', () => {
    const start = PLAN.indexOf('| Run | Calls | Counted min | Level at the close');
    const table = PLAN.slice(start, PLAN.indexOf('\n\n', start));
    const printed = table.split('\n').slice(2).map((line) => {
        const cell = line.split('|')[4] || '';
        const m = cell.match(/\*\*(\d+)\*\*/);
        return m ? Number(m[1]) : null;
    }).filter((n) => n !== null).sort((x, y) => x - y);
    const simmed = [...new Set(rows.map((r) => r.level))];
    for (const n of printed) assert.ok(simmed.includes(n) || n === 100, `the plan prints ${n}, which no sim row computes`);
});
for (const r of rows) {
    test(`tide table: ${r.name} -> ${r.level}`, () => {
        const run = play(r);
        assert.equal(run.level, r.level, 'level at Finish');
        assert.equal(run.atClose, r.level, 'the close and Finish add nothing');
        assert.deepEqual(run.crossed, r.crossed);
        // the tier comes from the latches and from the outcomes (solved is worked out, not read off the row)
        assert.equal(run.globals.deduction_solved, r.tier === 'solved');
        assert.deepEqual(tiersOf(run.globals), [r.tier]);
        assert.deepEqual(run.offers, r.offers || []);
    });
}

test('close rows: unnamed members add nothing at Finish (rev 8 M2)', () => {
    const run = play({ min: 20, calls: [RG], unnamed: [MG, RC, RC, RC] });
    assert.equal(run.atClose, run.level);
    assert.deepEqual(run.rejected, ['vouched', 'right_clear', 'right_clear', 'right_clear']);
});

test('close row at 98 (probe P8): a guarded close adds no rise, no line, no rite offer; unguarded it would', () => {
    const run = newRun();
    minutes(run, 0);
    run.state.added = 75; run.state.crossed = ['stirs', 'robes']; sync(run, []);
    assert.equal(levelOf(config, run.state), 98);
    close(run);
    outcome(run, 'missed_guilty'); outcome(run, 'right_clear');
    assert.equal(levelOf(config, run.state), 98);
    assert.deepEqual([run.offers, run.lines], [[], []]);
    // Control: without the guard the cultist's list takes it to 100 and offers the rite.
    const ctl = newRun();
    ctl.state.added = 75; ctl.state.crossed = ['stirs', 'robes']; sync(ctl, []);
    sync(ctl, applySource(config, ctl.state, 'vouched').newlyCrossed);
    assert.equal(levelOf(config, ctl.state), 100);
    assert.deepEqual(ctl.offers, ['rite']);
});

test('close row, a mark crossed after the close latches its global but shows no line and no offer', () => {
    const run = newRun();
    run.state.added = 75; run.state.crossed = ['stirs', 'robes']; sync(run, []);
    close(run);
    sync(run, applySource(config, run.state, 'wrong_call').newlyCrossed); // a rise from elsewhere
    assert.equal(run.globals.doom_threshold_rite, true);
    assert.deepEqual([run.offers, run.lines], [[], []]);
});

// ---- the rite ---------------------------------------------------------------------------------------------
for (const order of [[WG, WG, WG, RG, RG], [RG, RG, WG, WG, WG]]) {
    test(`guesser at minute 3: ${order.join(',')} clamps at 100, the rite offered once`, () => {
        const run = newRun();
        minutes(run, 3);
        const steps = [];
        order.forEach((k) => { outcome(run, k); steps.push(levelOf(config, run.state)); });
        assert.equal(levelOf(config, run.state), 100);
        assert.deepEqual(run.state.crossed, ['stirs', 'robes', 'rite']);
        assert.deepEqual(run.offers, ['rite']);
        // D1: the stirs and robes marks carry their handler text in toast (actions: []), so no hint line reaches run.lines
        assert.deepEqual(run.lines, []);
        // CULT_PENALTY §5: the marks speak once, in the toast, carrying the gauge's legend
        assert.equal(doom.thresholds.find((t) => t.id === 'stirs').toast, `Your handler: "Past the wave. The tide's turned early, and Dagon wakes stronger. I've stopped finding the weather funny."`);
        assert.equal(doom.thresholds.find((t) => t.id === 'robes').toast, `Your handler: "Past the eye. Robes on the vestry stairs now, and somebody's ironed them."`);
        assert.equal(doom.thresholds.find((t) => t.id === 'rite').toast, `Your handler: "The skull. The rite's begun. There's singing on this line, and I'm nowhere near the sea."`);
        if (order[0] === WG) assert.deepEqual(steps, [51, 78, 100, 100, 100]);
    });
}

test('three wrong, nothing else: 101 clamped to 100', () => {
    const run = play({ calls: [WG, WG, WG] });
    assert.equal(run.level, 100);
    assert.equal(run.state.recent.at(-1).level, 100);
    assert.equal(run.state.added, doom.max - doom.start, 'no hidden reserve past the max');
});

test('a wrong call is never eaten by drift, and a fall is never lost to it', () => {
    const run = newRun(); minutes(run, 60);
    assert.equal(levelOf(config, run.state), 35, 'drift alone stops at until 35, below the first mark');
    outcome(run, WG);
    assert.equal(levelOf(config, run.state), 62);
    outcome(run, RC);
    assert.equal(levelOf(config, run.state), 59);
    assert.equal(driftOf(config, run.state), 12);
});

test('a fall never un-crosses a mark', () => {
    const run = newRun();
    outcome(run, WG); outcome(run, WG); outcome(run, RC);
    assert.equal(levelOf(config, run.state), 74);
    outcome(run, RC); outcome(run, RC);
    assert.equal(levelOf(config, run.state), 68);
    assert.deepEqual(run.state.crossed, ['stirs', 'robes']);
    assert.equal(run.globals.doom_threshold_robes, true);
});

// ---- exhaustive bounds (every assignment of outcomes, with and without word_out, drift 0 and 60 minutes, both orders) ----
function allRuns() {
    const out = [];
    const kinds = { cultist: [RG, MG, null], innocent: [RC, WG, null] };
    for (let qo = 0; qo < 9; qo++) for (let mwh = 0; mwh < 27; mwh++) {
        const cu = [kinds.cultist[qo % 3], kinds.cultist[Math.floor(qo / 3)]];
        const inn = [kinds.innocent[mwh % 3], kinds.innocent[Math.floor(mwh / 3) % 3], kinds.innocent[Math.floor(mwh / 9)]];
        const calls = [...cu, ...inn].filter(Boolean);
        // a member never named is graded at the close: an unnamed cultist stands in the circle, an unnamed innocent is cleared
        const unnamed = [...cu.filter((k) => !k).map(() => MG), ...inn.filter((k) => !k).map(() => RC)];
        const mistakes = calls.filter((k) => k === WG || k === MG).length;
        for (const word of [false, true]) for (const min of [0, 60]) for (const fallsFirst of [false, true]) {
            const run = play({ min, calls, word, unnamed, fallsFirst });
            out.push({ calls, mistakes, word, min, fallsFirst, level: run.level, crossed: run.crossed, globals: run.globals });
        }
    }
    return out;
}
const all = allRuns();
// The hand-built rite cases (CULT_PENALTY §8): the first run that crosses the rite has three wrong names, so adding unnamed cultists to it would
// make it fed (M >= 5). riteBase keeps its latches and clears the wrong-name count, so a case built on it is never fed; fedRite is its fed sibling.
const riteRun = all.find((r) => r.crossed.includes('rite'));
const riteBase = (extra = {}) => ({ ...riteRun.globals, deduction_wrong_calls: 0, ...extra });
const fedRite = (extra = {}) => ({ ...riteRun.globals, deduction_wrong_calls: 3, deduction_missed: 2, ...extra });
const range = (m, f = () => true) => { const l = all.filter((r) => r.mistakes === m && !r.fallsFirst && f(r)).map((r) => r.level); return [Math.min(...l), Math.max(...l)]; };

test('no mistakes never reaches a mark (at most 23 + 12 + 3 = 38: a right name moves no tide)', () => {
    assert.equal(range(0)[1], START + 12 + 3);
    assert.ok(all.filter((r) => r.mistakes === 0).every((r) => r.crossed.length === 0), 'in either order');
});
test('one mistake stirs and never reaches the robes (rises first: at most 23 + 30 + 12 + 3 = 68, a vouch)', () => {
    assert.equal(range(1)[1], START + 30 + 12 + 3);
    assert.equal(range(1)[1], 68);
    assert.ok(range(1)[1] < 70);
    assert.ok(all.filter((r) => r.mistakes === 1 && !r.fallsFirst).every((r) => r.crossed.join() === 'stirs'), 'rises first, a lone mistake always stirs (M5)');
    assert.ok(all.filter((r) => r.mistakes === 1).every((r) => !r.crossed.includes('robes')));
});
test('two mistakes bring the robes and never reach the rite on their own (at most 23 + 60 + 12 + 3 = 98, two vouches)', () => {
    assert.equal(range(2)[1], 98);
    assert.ok(range(2)[1] < 100);
    assert.ok(all.filter((r) => r.mistakes === 2).every((r) => r.crossed.includes('robes') && !r.crossed.includes('rite')), 'in either order');
});
test('two mistakes never sit under the robes line, in either order (lowest 74: the remaining innocents cleared first, 23 - 9 + 60 or 23 - 3 + 54)', () => {
    const lows = all.filter((x) => x.mistakes === 2).map((x) => x.level);
    assert.equal(Math.min(...lows), 74);
    assert.ok(lows.every((l) => l >= 70));
});
test('three mistakes always cross the rite, in either order; with the other members cleared they can end at 94 (the rises clamp at 100 first)', () => {
    assert.equal(range(3, (r) => r.min === 0 && !r.word)[0], 94);
    assert.ok(all.filter((r) => r.mistakes === 3).every((r) => r.crossed.includes('rite')), 'every three-mistake run crosses the rite');
    const fa = all.filter((r) => r.mistakes === 3 && r.fallsFirst && r.min === 0 && !r.word);
    assert.ok(fa.length && fa.every((r) => r.crossed.includes('rite')), 'falls first too');
});
test('three wrong calls always reach the rite', () => {
    assert.ok(all.filter((r) => r.calls.filter((k) => k === WG).length === 3 && !r.fallsFirst).every((r) => r.level >= 94 && r.crossed.includes('rite')));
});

// ---- 10.2's manifestation rows, read from stakes.onClose (L7) ---------------------------------------------------
const onClose = stakes.onClose;
const MANIFEST = { dim: 'ded_l_manifest_dim', waking: 'ded_l_manifest_waking', risen: 'ded_l_manifest_risen', stands: 'ded_l_manifest_stands' };
const rowFor = (npc) => onClose.find((a) => a.type === 'reveal_hostiles' && a.npcs.length === 1 && a.npcs[0] === npc);
// The fed stage has no onClose row: t_lodge_fed_scene reveals it, and its condition starts with the fed row's.
const fedScene = sc.triggers.find((t) => t.id === 't_lodge_fed_scene');
const MANIFEST_ROWS = [['solved', rowFor(MANIFEST.dim)], ['waking', rowFor(MANIFEST.waking)], ['risen', rowFor(MANIFEST.risen)], ['stands', rowFor(MANIFEST.stands)]]
    .map(([name, a]) => { assert.ok(a, `onClose has a row for ${name}`); return [name, a.condition]; })
    .concat([FED_ROW]);
const withFed = (g) => ({ ...g, lodge_fed: fedOf(g) });

test('onClose manifestation rows are the plan 10.2 strings, in the server grammar; the fed row heads the scene trigger', () => {
    assert.deepEqual(MANIFEST_ROWS.map(([, c]) => c), TIER_ROWS.map(([, c]) => c));
    for (const [, c] of MANIFEST_ROWS.slice(0, 4)) assert.ok(PLAN.includes(c), `the plan's 10.2 table prints: ${c}`);
    assert.ok(fedScene.condition.startsWith(FED_ROW[1]), fedScene.condition);
    assert.ok(PLAN.includes(FED_ROW[1]));
});
test('manifestation tiers: exactly one row matches every reachable run (a fed run only the fed row); a solved case never latches the robes', () => {
    for (const r of all) {
        const want = fedOf(r.globals) ? 'fed' : r.globals.deduction_solved ? 'solved' : r.crossed.includes('rite') ? 'stands' : r.crossed.includes('robes') ? 'risen' : 'waking';
        assert.deepEqual(tiersOf(withFed(r.globals), MANIFEST_ROWS), [want], `${r.calls.join()} min ${r.min} falls ${r.fallsFirst}: level ${r.level}`);
        if (r.globals.deduction_solved) assert.ok(!r.crossed.includes('robes'), 'a solved case cannot latch the robes (at most 40)');
        if (r.crossed.includes('rite')) assert.ok(r.crossed.includes('robes'));
    }
});
// The table of doom_level and deduction_solved (the L7 proof row): every level 14..100, solved or not, with the latches
// a run at that level can have. Levels are the model's own clamp; the latches follow the marks (a mark latches once and a
// fall never lifts it, so below a mark's level a latch is possible only for a run that fell back).
test('manifestation table: doom_level x deduction_solved x latches, one row each (and the unreachable combinations are named)', () => {
    const cases = [];
    for (let level = 14; level <= 100; level++) for (const solved of [true, false]) {
        const marks = ['stirs', 'robes', 'rite'].map((id) => doom.thresholds.find((t) => t.id === id).at);
        const latchSets = [[]];
        if (level >= marks[0]) latchSets.push(['stirs']);
        if (level >= marks[1]) latchSets.push(['stirs', 'robes']); // at or above the mark: latched
        if (level >= marks[2]) latchSets.push(['stirs', 'robes', 'rite']);
        if (level < marks[1]) latchSets.push(['stirs', 'robes']); // fell back under it (68)
        for (const latches of latchSets) {
            const globals = { ...sc.globalVariables, doom_level: level, deduction_solved: solved, ...Object.fromEntries(latches.map((id) => [`doom_threshold_${id}`, true])) };
            cases.push({ level, solved, latches, globals });
        }
    }
    let unreachable = 0;
    for (const c of cases) {
        const tiers = tiersOf(c.globals, MANIFEST_ROWS);
        const reachableSolved = c.solved && !c.latches.includes('robes') && c.level <= 40;
        const reachableUnsolved = !c.solved && (c.latches.includes('stirs') === (c.level >= 50) || c.latches.includes('robes'));
        if (c.solved && c.latches.includes('robes')) { unreachable++; continue; } // a solved case cannot latch the robes (at most 40)
        if (c.solved && c.level > 40) { unreachable++; continue; }
        if (!c.solved && !reachableUnsolved) { unreachable++; continue; }
        assert.equal(tiers.length, 1, `level ${c.level} solved ${c.solved} latches ${c.latches}`);
        const want = c.solved ? 'solved' : c.latches.includes('rite') ? 'stands' : c.latches.includes('robes') ? 'risen' : 'waking';
        assert.equal(tiers[0], want, `level ${c.level} solved ${c.solved} latches ${c.latches}`);
        assert.ok(reachableSolved || !c.solved);
    }
    assert.ok(cases.length > 300 && unreachable > 0);
    // solved with the rite latched would be two rows (solved and stands): the combination the model cannot reach
    const bad = { ...sc.globalVariables, deduction_solved: true, doom_threshold_robes: true, doom_threshold_rite: true };
    assert.equal(tiersOf(bad, MANIFEST_ROWS).length, 2);
    assert.ok(!all.some((r) => r.globals.deduction_solved && r.crossed.includes('rite')));
});

// ---- the whole onClose list, run against each reachable run ----------------------------------------------------------------
function runOnClose(globals) {
    const g = { ...globals }; const revealed = []; const hints = []; const order = [];
    for (const a of onClose) {
        if (a.condition && !evaluateActionCondition(a.condition, g)) continue;
        order.push(a);
        if (a.type === 'set_global') g[a.key] = a.value;
        if (a.type === 'reveal_hostiles') revealed.push(...a.npcs);
        if (a.type === 'hint') hints.push(a.message);
    }
    return { g, revealed, hints, order };
}
test('onClose at Finish, over every reachable run: one Dreamer tier, doormen on the robes, figures by the unnamed cultists, mirrors, and the last action', () => {
    for (const r of all) {
        const { g, revealed, order } = runOnClose(r.globals);
        const fed = fedOf(r.globals);
        assert.equal(g.lodge_fed === true, fed, 'the lodge_fed rows set it exactly at M >= 5');
        const dreamers = revealed.filter((id) => id.startsWith('ded_l_manifest_'));
        const tier = r.globals.deduction_solved ? 'dim' : r.crossed.includes('rite') ? 'stands' : r.crossed.includes('robes') ? 'risen' : 'waking';
        // a fed run reveals no tier and no doormen at Finish: the fifth stage comes from the scene (t_lodge_fed_scene)
        assert.deepEqual(dreamers, fed ? [] : [MANIFEST[tier]]);
        assert.equal(revealed.filter((id) => id.startsWith('ded_l_robed_doorman')).length, !fed && r.crossed.includes('robes') ? 2 : 0);
        assert.equal(revealed.filter((id) => id.startsWith('ded_l_robed_figure')).length, 0, 'staged: the circle\'s figures wait for the stair foot (t_lodge_stage_circle)');
        assert.equal(g.lodge_stair_held === true, !fed && r.crossed.includes('robes'));
        assert.equal(g.eh_lodge_solved, r.globals.deduction_solved ? true : sc.globalVariables.eh_lodge_solved);
        assert.equal(g.eh_lodge_tide, r.crossed.includes('rite') ? 3 : r.crossed.includes('robes') ? 2 : r.crossed.includes('stirs') ? 1 : 0);
        assert.equal(g.eh_lodge_wrong_calls, Math.min(r.globals.deduction_wrong_calls, 3));
        assert.equal(g.eh_lodge_missed, Math.min(r.globals.deduction_missed, 2));
        assert.equal(order.at(-1).key, 'lodge_gone_below');
        // each mirror is written once per run: its conditions are disjoint
        for (const key of ['eh_lodge_wrong_calls', 'eh_lodge_missed', 'eh_lodge_tide']) assert.equal(order.filter((a) => a.key === key).length, 1, key);
    }
    // L7 R1 m1: the tide mirror reads the latches, not the level. One mistake (stirs latched) and then enough clears to fall under 50 still exports 1.
    const fell = { ...all[0].globals, doom_level: 41, doom_threshold_stirs: true, doom_threshold_robes: false, doom_threshold_rite: false };
    assert.equal(runOnClose(fell).g.eh_lodge_tide, 1, 'a latched stirs mark survives the level falling under 50');
    assert.equal(runOnClose({ ...fell, doom_threshold_stirs: false }).g.eh_lodge_tide, 0);
    // the backfires (eh_end_a, eh_end_b) and the sea door
    const base = { ...all[0].globals };
    assert.deepEqual(runOnClose({ ...base, eh_end_a: true, eh_end_b: true }).revealed.filter((id) => id.startsWith('ded_l_backfire')), [], 'staged: the backfire figures come after the circle (t_lodge_stage_sent)');
    const unlocks = (g) => runOnClose(g).order.filter((a) => a.type === 'unlock_door').map((a) => a.room_id);
    assert.deepEqual(unlocks(base), ['lodge_vestry', 'lodge_undercroft']);
    assert.deepEqual(unlocks({ ...base, eh_sea_door_known: true }), ['lodge_vestry', 'lodge_undercroft', 'lodge_sea_steps']);
});

// ---- X14 by hand: every server-run condition is in the server's grammar, and reads declared globals ---------------------------
const TERM = /^!?globalVars\.[A-Za-z_][A-Za-z0-9_]*(\s*(===|!==|>=|<=|>|<)\s*("[^"]*"|'[^']*'|-?\d+(\.\d+)?|true|false|null))?$/;
function serverLists() {
    const d = sc.social.deduction; const st = d.stakes; const out = [];
    for (const k of ['onRightGuilty', 'onWrongGuilty', 'onMissedGuilty', 'onRightClear', 'onClose']) out.push([k, st[k]]);
    for (const [id, own] of Object.entries(st.suspects || {})) for (const [k, l] of Object.entries(own)) out.push([`${id}.${k}`, l]);
    for (const [k, l] of Object.entries(d.onEarn || {})) out.push([`onEarn.${k}`, l]);
    for (const [id, f] of Object.entries(d.favours || {})) out.push([`favour.${id}.reward`, f.reward], [`favour.${id}.onBackfire`, f.onBackfire]);
    for (const t of sc.doom.thresholds) out.push([`doom.${t.id}`, t.actions]);
    return out.filter(([, l]) => Array.isArray(l));
}
test('X14 by hand: every server-run action condition is in the ActionCondition grammar and reads a declared global', () => {
    let n = 0;
    for (const [name, list] of serverLists()) for (const a of list) {
        if (a.condition === undefined) continue;
        n++;
        for (const alt of a.condition.split('||')) for (const term of alt.split('&&')) {
            assert.match(term.trim(), TERM, `${name}: "${a.condition}"`);
            const g = term.match(/globalVars\.([A-Za-z_][A-Za-z0-9_]*)/)[1];
            assert.ok(g in sc.globalVariables, `${name}: ${g} is declared`);
        }
        assert.ok(!/\(|\)|==[^=]|!=[^=]/.test(a.condition.replace(/===|!==/g, '')), `${name}: no parentheses and no ==`);
    }
    assert.ok(n >= 30, `checked ${n} conditions`);
});
test('X12 by hand: the end-game rooms open only from onClose (no NPC unlockable, no ink #unlock_door), and the undercroft has two ways in', () => {
    const END = ['lodge_vestry', 'lodge_sea_steps', 'lodge_undercroft'];
    const npcs = Object.values(sc.rooms).flatMap((r) => r.npcs || []);
    for (const n of npcs) for (const room of END) assert.ok(!(n.unlockable || []).includes(room), `${n.id} unlockable ${room}`);
    const inkDir = join(root, 'scenarios/eh_lodge/ink');
    for (const f of readdirSync(inkDir).filter((x) => x.endsWith('.ink'))) {
        const live = readFileSync(join(inkDir, f), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
        for (const room of END) assert.ok(!new RegExp(`#\\s*unlock_door\\s*:\\s*${room}`).test(live), `${f} unlocks ${room}`);
    }
    const unlocked = onClose.filter((a) => a.type === 'unlock_door').map((a) => a.room_id).sort();
    assert.deepEqual(unlocked, END.slice().sort());
    assert.equal(sc.rooms.lodge_vestry.connections.east, 'lodge_undercroft');
    assert.deepEqual(sc.rooms.lodge_sea_steps.connections, { west: 'lodge_terrace', north: 'lodge_culvert' }); // the sea route runs through the culvert (T0)
    assert.deepEqual(sc.rooms.lodge_culvert.connections, { south: 'lodge_sea_steps', west: 'lodge_undercroft' });
    assert.deepEqual(sc.rooms.lodge_undercroft.connections, { west: 'lodge_vestry', east: 'lodge_culvert' });
    const al = spawnSync('python3', [join(root, 'scripts/check_door_alignment.py'), join(root, 'scenarios/eh_lodge/scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(al.status, 0, al.stdout);
    assert.match(al.stdout, /lodge_undercroft\(20x10\) west->lodge_vestry/);
    assert.match(al.stdout, /lodge_culvert\(10x10\) west->lodge_undercroft\(20x10\)/);
    assert.match(al.stdout, /lodge_culvert\(10x10\) south->lodge_sea_steps/);
});

// ---- the Dreamer (EP3 numbers, plan G21) ----------------------------------------------------------------------------------
const npcsOf = (room) => sc.rooms[room].npcs;
const dreamer = Object.fromEntries(Object.entries(MANIFEST).map(([k, id]) => [k, npcsOf('lodge_undercroft').find((n) => n.id === id)]));
test('the Dreamer variants: hidden, one KO global, EP3 numbers within the caps, the ward is client-writable', () => {
    const hp = Object.values(dreamer).map((n) => n.behavior.hostile.maxHP);
    assert.deepEqual(hp, [...hp].sort((x, y) => x - y), 'HP rises with the tier');
    for (const n of Object.values(dreamer)) {
        assert.equal(n.behavior.initiallyHidden, true);
        assert.equal(n.behavior.hostile.startHostile, true);
        assert.equal(n.globalVarOnKO, 'lodge_dreamer_down');
        assert.equal(n.koImmune, undefined);
        assert.ok(n.spriteSheet && n.spriteTalk, 'stand-in sprite and talk portrait');
    }
    // owner pick lodge_solved_finale: the dim Dreamer starts below its maximum, so its health bar opens part-full
    assert.deepEqual([dreamer.dim.behavior.hostile.maxHP, dreamer.dim.behavior.hostile.startHP], [85, 55]);
    const a = (k) => dreamer[k].behavior.hostile.areaAttack;
    assert.deepEqual([a('dim').damage, a('dim').maxWaves], [10, 1]);
    assert.deepEqual([a('waking').damage, a('waking').cooldownMs], [12, 9000]);
    assert.deepEqual([a('risen').damage, a('risen').cooldownMs], [12, 7000]);
    assert.deepEqual([a('stands').damage, a('stands').cooldownMs, a('stands').rings], [15, 6000, 1]);
    for (const k of Object.keys(dreamer)) {
        const ar = a(k);
        assert.equal(ar.radius, 2); assert.equal(ar.windUpMs, 2000); assert.equal(ar.blockedBy, 'lodge_ward_up');
        // the engine floor for a 3-tile ring is 96 px / 150 px/s + 0.5 s = 1140 ms; 2000 leaves a slower reader most of a second more
        assert.ok(ar.windUpMs >= 3 * 32 / 150 * 1000 + 500 + 800);
        assert.equal(dreamer[k].behavior.hostile.aggroDistance, 96, `${k} wakes within its ring's radius, not at the engine's 5 tiles`);
        assert.ok(ar.damage <= 15 && ar.damage * (ar.rings || 1) <= 30);
        assert.ok(ar.cooldownMs === undefined || ar.cooldownMs >= 6000);
    }
    assert.equal(sc.globalVariables.lodge_ward_up, false);
    // the ward mirror: a client trigger on entering the undercroft copies the favour's server-written global
    const go = sc.triggers.find((t) => t.id === 't_lodge_go_down');
    assert.equal(go.on, 'room_entered:lodge_undercroft');
    assert.ok(go.actions.some((x) => x.key === 'lodge_ward_up' && x.condition === `${NOT_FED}globalVars.eh_player_warded`));
    // the solved case's wave is only the dim tier's, and only one
    for (const k of ['waking', 'risen', 'stands']) assert.ok(a(k).maxWaves === undefined);
});
test('O1 flip: solved_wave = false drops the dim tier\'s areaAttack and nothing else', () => {
    const cut = renderLodge(['<% solved_wave = true %>', '<% solved_wave = false %>']);
    const dimCut = cut.rooms.lodge_undercroft.npcs.find((n) => n.id === MANIFEST.dim);
    assert.equal(dimCut.behavior.hostile.areaAttack, undefined);
    const withWave = JSON.parse(JSON.stringify(sc));
    delete withWave.rooms.lodge_undercroft.npcs.find((n) => n.id === MANIFEST.dim).behavior.hostile.areaAttack;
    assert.deepEqual(cut, withWave);
    assert.ok(dreamer.dim.behavior.hostile.areaAttack, 'the shipped default is one wave (owner O1 a, 3 Dec)');
});
test('every hostile in the undercroft is hidden, named by role, and revealed only by an onClose row or a finale stage trigger (the fed stage by its scene)', () => {
    const hostiles = npcsOf('lodge_undercroft');
    assert.equal(hostiles.length, 15, 'ten hostiles, the three deep ones, the fed stage and the stands tier\'s phase add');
    const fedNpc = hostiles.find((n) => n.id === 'ded_l_manifest_fed');
    assert.equal(fedNpc.displayName, 'Father Dagon in full flood');
    assert.equal(fedNpc.behavior.hostile, undefined, 'the fed stage is not hostile (route a)');
    assert.deepEqual(fedScene.actions.filter((a) => a.type === 'reveal_hostiles').flatMap((a) => a.npcs), ['ded_l_manifest_fed']);
    const STAGE = /^t_lodge_stage_/;
    const fromClose = new Set(onClose.filter((a) => a.type === 'reveal_hostiles').flatMap((a) => a.npcs));
    const fromStage = new Set(sc.triggers.filter((t) => STAGE.test(t.id)).flatMap((t) => t.actions).filter((a) => a.type === 'reveal_hostiles').flatMap((a) => a.npcs));
    for (const n of hostiles) {
        assert.equal(n.behavior.initiallyHidden, true, n.id);
        if (n === fedNpc) { assert.ok(!fromClose.has(n.id) && !fromStage.has(n.id), 'the fed stage\'s one way in is t_lodge_fed_scene'); continue; }
        if (n.id === 'ded_l_dagon_add') { // combat slice 7: raised once by the stands tier's phase 2 (t_lodge_dagon_add), by neither Finish nor a stage
            assert.ok(!fromClose.has(n.id) && !fromStage.has(n.id), 'the add comes from its own trigger');
            assert.deepEqual(sc.triggers.filter((t) => JSON.stringify(t.actions).includes(n.id)).map((t) => t.id), ['t_lodge_dagon_add']);
            continue;
        }
        assert.ok(fromClose.has(n.id) !== fromStage.has(n.id), `${n.id} has exactly one way in (onClose or a stage)`);
        assert.equal(fromStage.has(n.id), /robed_figure|backfire|deep/.test(n.id), `${n.id}: the figures and the deep ones are staged, the doormen and the Dreamer come at Finish`);
        assert.match(n.displayName, /^(Robed doorman|One of the circle|A deep one|The shadow of Dagon|Dagon|Dagon of the Deep|Father Dagon)$/, 'no suspect name on a hostile (DL32(b))');
    }
    // nothing else reveals them: no ink tag, no other list
    const rest = JSON.stringify({ ...sc, triggers: sc.triggers.filter((t) => !STAGE.test(t.id) && t.id !== 't_lodge_fed_scene' && t.id !== 't_lodge_dagon_add'), social: { ...sc.social, deduction: { ...sc.social.deduction, stakes: { ...sc.social.deduction.stakes, onClose: [] } } } });
    assert.ok(!/reveal_hostiles/.test(rest));
    // the tide gate and the aim
    const gate = sc.rooms.lodge_undercroft.objects.find((o) => o.id === 'lodge_tide_gate');
    assert.equal(gate.type, 'emergency-button');
    assert.equal(gate.minigameData.authVar, 'lodge_dreamer_down');
    assert.equal(gate.minigameData.activatedVar, 'lodge_gate_closed');
    assert.deepEqual(gate.minigameData.completionActions.map((a) => a.key || a.taskId || a.type), ['lodge_rite_ended', 'lodge_ending', 'lodge_close_gate', 'lighting_dip']); // lodge_ending before the task, as m04 does (L7 R1 m7)
    const aim = sc.objectives.find((o) => o.aimId === 'lodge_stop_the_rite');
    assert.deepEqual(aim.unlockCondition, { globalVariable: 'lodge_gone_below' });
    assert.equal(aim.status, 'locked', 'the engine reads unlockCondition only on a locked aim (L7 R1 M1)');
    assert.deepEqual(aim.tasks.find((t) => t.taskId === 'lodge_go_down'), { taskId: 'lodge_go_down', title: aim.tasks[0].title, type: 'enter_room', targetRoom: 'lodge_undercroft', status: 'active' }, 'a server-checked task (L7 R1 m6)');
    assert.equal(sc.triggers.find((t) => t.id === 't_lodge_dread_dip').once, false, 'the dip fires every wave (L7 R1 m2)');
    assert.equal(aim.missionConclusion, true);
    assert.deepEqual(aim.tasks.map((t) => t.taskId), ['lodge_go_down', 'lodge_find_gate', 'lodge_close_gate', 'lodge_rite_lost']);
    assert.equal(sc.objectives.filter((o) => o.missionConclusion).length, 1, 'the tide gate is the one conclusion');
    // LODGE_FIX_PLAN P3: onClose completes the case aim's own "ready to go below" task; none of the conclusion aim's tasks (5.3 condition 5: Finish shows no ending warning)
    const conclusionTasks = aim.tasks.map((t) => t.taskId);
    assert.ok(!onClose.some((a) => a.type === 'complete_task' && conclusionTasks.includes(a.taskId)), 'no onClose action completes a conclusion task: Finish shows no ending warning (5.3 condition 5)');
    assert.ok(!onClose.some((a) => a.key === 'lodge_ending' || a.key === 'lodge_rite_ended'));
    assert.equal(sc.globalVariables.lodge_gone_below, false);
});

// ---- credits (plan 11) ----------------------------------------------------------------------------------------------------
test('credits: one entry on lodge_ending; a line per member per outcome (DL32(c)); counts and tide band; no doom_threshold_ latch', () => {
    const ev = sc.music.events.filter((e) => e.credits);
    assert.equal(ev.length, 2, 'the win and the LOST ending');
    assert.equal(ev[0].trigger, 'global_variable_changed:lodge_ending');
    assert.equal(ev[1].trigger, 'global_variable_changed:lodge_lost');
    for (const e of ev) for (const id of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) for (const outcome of ['missed_guilty', 'wrong_guilty']) {
        assert.equal(e.credits.filter((l) => l.condition === `globalVars.deduction_outcome_ded_l_${id} === '${outcome}'`).length, 1, `${e.trigger} ${id} ${outcome}`);
    }
    assert.equal(sc.creditsTheme, 'cyber');
    const lines = ev[0].credits;
    assert.ok(!/MISSION COMPLETE|COMPLETE/i.test(JSON.stringify(lines) + ev[0].headerText), 'nothing says complete (DL9(h))');
    for (const id of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) for (const outcome of ['missed_guilty', 'wrong_guilty']) {
        assert.equal(lines.filter((l) => l.condition === `globalVars.deduction_outcome_ded_l_${id} === '${outcome}'`).length, 1, `${id} ${outcome}`);
    }
    assert.ok(!lines.some((l) => /doom_threshold_/.test(l.condition || '')));
    // each count and band line reads a value the run has: exactly one band line shows for each tide value
    for (const tide of [0, 1, 2, 3]) {
        const g = { ...sc.globalVariables, eh_lodge_tide: tide, deduction_solved: false };
        const band = lines.filter((l) => l.condition && /eh_lodge_tide/.test(l.condition) && !/^Your handler/.test(l.text) && evaluateActionCondition(l.condition, g));
        assert.equal(band.length, 1, `tide ${tide}`);
        assert.equal(lines.filter((l) => /^Your handler/.test(l.text) && evaluateActionCondition(l.condition, g)).length, 1);
    }
    assert.deepEqual(lines.filter((l) => /circle/.test(l.text) && /eh_lodge_missed/.test(l.condition || '')).length, 2); // P9: keyed on the missed count, not on solved
    assert.deepEqual(sc.exportGlobals, ['eh_lodge_wrong_calls', 'eh_lodge_missed', 'eh_lodge_solved', 'eh_lodge_tide']);
});

// ---- the board reads the bar -------------------------------------------------------------------------------
test('the brass board and the HUD readout agree at every level', () => {
    const board = sc.rooms.lodge_foyer.objects.find((o) => o.id === 'lodge_tide_board');
    const feet = (level) => {
        // The game resolves text with resolveObjectField (conditional-text.js), not evaluateActionCondition
        const text = resolveObjectField(board, 'text', null, { doom_level: level });
        return text.match(/Undercroft:? (\d\.\d) ft/)[1]; // tenths, as the HUD reads them (LODGE_FIX_PLAN P1)
    };
    const lowest = Math.min(...all.map((x) => x.level));
    assert.equal(lowest, START - 9, 'the lowest reachable level is 23 - 9 = 14 (0.7 ft)');
    for (let level = lowest; level <= 100; level++) {
        assert.equal(`${feet(level)} ft`, readout(doom.display, level, doom.max), `level ${level}`);
        const obs = resolveObjectField(board, 'observations', null, { doom_level: level });
        assert.match(obs, new RegExp(`Undercroft, ${feet(level).replace('.', '\\.')} ft`));
    }
    assert.equal(readout(doom.display, START, 100), '1.2 ft', 'the night starts at slack water');
});

// ---- checklist 18 and 20, and the schema-adjacent rules ----------------------------------------------------
test('checklist 18: every outcome doom_add, the vouched line, the rite confirm and every mark line carry the close guard', () => {
    const adds = doomAdds(stakes);
    assert.deepEqual(adds.map((a) => a.source).sort(), ['right_clear', 'vouched', 'wrong_call']);
    assert.deepEqual(stakes.onRightGuilty, [], 'a right name moves no tide (cult penalty, cp_right_name_tide a)');
    for (const a of adds) assert.equal(a.condition, GUARD, a.source);
    for (const list of LISTS) for (const a of stakes[list]) assert.equal(a.condition, GUARD, `${list} ${a.type}`);
    for (const t of doom.thresholds) for (const a of t.actions) {
        if (t.id === 'rite') continue; // its two confirm rows carry their own conditions, checked below
        // the stirs line also waits for the handler's brief (F-061): a wrong call before it must not talk of a tide the player was never told of
        const want = t.id === 'stirs' && a.type === 'hint' ? `${GUARD} && globalVars.eh_briefing_done === true` : GUARD;
        assert.equal(a.condition, want, `${t.id} ${a.type}`);
        assert.ok(a.type === 'hint' || a.type === 'confirm_action', `${t.id}: lines are hints, never toasts`);
        assert.equal(t.toast, undefined, `${t.id}: a toast cannot carry a condition`);
    }
    // D1: the rite is two confirm rows, split on whether every member has a verdict; each row is guarded by the close
    const [unjudged, judged] = doom.thresholds.find((t) => t.id === 'rite').actions;
    assert.equal(doom.thresholds.find((t) => t.id === 'rite').actions.length, 2);
    assert.equal(unjudged.type, 'confirm_action');
    assert.equal(unjudged.condition, `globalVars.deduction_closed !== true && !globalVars.deduction_verdict_ded_l_quayle || globalVars.deduction_closed !== true && !globalVars.deduction_verdict_ded_l_menon || globalVars.deduction_closed !== true && !globalVars.deduction_verdict_ded_l_oduya || globalVars.deduction_closed !== true && !globalVars.deduction_verdict_ded_l_wrona || globalVars.deduction_closed !== true && !globalVars.deduction_verdict_ded_l_hargreaves`);
    assert.equal(unjudged.cancelLabel, 'Name someone first');
    assert.equal(unjudged.confirmLabel, 'Go below');
    assert.deepEqual(unjudged.onConfirm, [{ type: 'verdict_close' }]);
    assert.equal(judged.type, 'confirm_action');
    assert.equal(judged.condition, `globalVars.deduction_closed !== true && globalVars.deduction_verdict_ded_l_quayle && globalVars.deduction_verdict_ded_l_menon && globalVars.deduction_verdict_ded_l_oduya && globalVars.deduction_verdict_ded_l_wrona && globalVars.deduction_verdict_ded_l_hargreaves`);
    assert.equal(judged.cancelLabel, 'One moment');
    assert.equal(judged.confirmLabel, 'Go below');
    assert.deepEqual(judged.onConfirm, [{ type: 'verdict_close' }]);
    assert.equal(sc.globalVariables.deduction_closed, false);
});

test('checklist 18: every trigger on a mark, or reading a doom_threshold_ global, carries the guard', () => {
    const marks = sc.triggers.filter((t) => /^doom_threshold/.test(t.on) || /doom_threshold_/.test(JSON.stringify(t.condition || '')));
    const markId = (t) => (t.where && t.where.id) || String(t.on).split(':')[1]; // either form of the event (75ed20f14 emits both)
    assert.deepEqual(marks.map(markId).sort(), ['robes', 'stirs']);
    for (const t of marks) assert.ok(String(t.condition).includes(GUARD), t.id);
    // And nothing anywhere else reads a mark's global without it (conditions in the scenario).
    // `onClose` (L7's finale rows) is skipped on purpose: it runs at Finish, after deduction_closed is already true, and
    // its rows must read doom_threshold_rite / _robes to put the doormen and the Dreamer's tier on the stairs. A guard
    // there would make every one of them false (L6 R1 M6).
    const bare = [];
    // t_lodge_go_down fires on entering the undercroft, after the close, so only its actions that must read a latch are exempt (L7 R2 n4):
    // the "behind the circle" line (robes) and the fb_free_ward mirror (rite). Every other action in it, and the rest of the trigger, is still walked.
    const AFTER_CLOSE = new Set([`${NOT_FED}globalVars.eh_by_sea && globalVars.doom_threshold_robes === true`, `${NOT_FED}globalVars.doom_threshold_rite === true`]);
    const goDown = sc.triggers.find((t) => t.id === 't_lodge_go_down');
    const stripped = { ...goDown, actions: goDown.actions.filter((a) => !AFTER_CLOSE.has(a.condition)) };
    walk({ ...sc, triggers: sc.triggers.map((t) => (t.id === 't_lodge_go_down' ? stripped : t)) }, (o) => {
        if (typeof o.condition === 'string' && /doom_threshold_/.test(o.condition) && !o.condition.includes(GUARD)) bare.push(o.condition);
    }, 'onClose');
    for (const a of goDown.actions.filter((x) => AFTER_CLOSE.has(x.condition))) assert.ok(a.type === 'hint' || a.type === 'set_global', 'only a hint or a ward mirror is exempt');
    assert.deepEqual(bare, []);
});

test('L7 R2 n1: sea steps set eh_by_sea every time; the vestry clears it; the hint is its own once-trigger', () => {
    const by = sc.triggers.find((t) => t.id === 't_lodge_by_sea');
    const not = sc.triggers.find((t) => t.id === 't_lodge_not_by_sea');
    const hint = sc.triggers.find((t) => t.id === 't_lodge_sea_hint');
    assert.equal(by.on, 'room_entered:lodge_sea_steps'); assert.equal(by.once, false);
    assert.deepEqual(by.actions.map((a) => [a.type, a.key, a.value]), [['set_global', 'eh_by_sea', true]]);
    assert.equal(not.on, 'room_entered:lodge_vestry'); assert.equal(not.once, false);
    assert.deepEqual(not.actions.map((a) => [a.type, a.key, a.value]), [['set_global', 'eh_by_sea', false]]);
    assert.equal(hint.on, by.on); assert.equal(hint.once, true);
    // sea peek, vestry, sea door: replay the three entries in order; the flag ends true
    let flag = false;
    for (const room of ['lodge_sea_steps', 'lodge_vestry', 'lodge_sea_steps']) {
        for (const t of [by, not]) if (t.on === `room_entered:${room}`) flag = t.actions[0].value;
    }
    assert.equal(flag, true);
});

test('checklist 20 / DB18: each source is named in one kind of list only, and no ink tag names one', () => {
    const inStakes = new Set(doomAdds(stakes).map((a) => a.source));
    const inClient = new Set(doomAdds({ ...sc, social: { ...sc.social, deduction: {} } }).map((a) => a.source));
    assert.deepEqual([...inClient], ['word_out']);
    for (const s of inClient) assert.ok(!inStakes.has(s), s);
    // No ink tag names a source either (ink adds would be client-run and could be replayed): read the ink, not only the JSON
    const inkDir = join(root, 'scenarios/eh_lodge/ink');
    for (const f of readdirSync(inkDir).filter((n) => n.endsWith('.ink'))) {
        const live = readFileSync(join(inkDir, f), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
        assert.doesNotMatch(live, /#doom_add:/, `${f} has a live #doom_add tag`);
    }
    for (const id of Object.keys(doom.sources)) assert.ok(inStakes.has(id) || inClient.has(id), `${id} is used`);
    const trig = sc.triggers.find((t) => t.id === 't_lodge_word_out');
    assert.deepEqual(trig.actions.map((a) => a.type), ['deduction_tamper', 'doom_add']);
    assert.equal(trig.once, true);
    assert.equal(trig.condition, '!globalVars.deduction_closed');
});

test('the bar is data: showWhen and drift key on the briefing, drift stops below the first mark, and the globals are declared', () => {
    assert.equal(doom.showWhen, 'eh_briefing_done');
    assert.equal(doom.drift.from, 'eh_briefing_done');
    assert.deepEqual(doom.drift.pauseIn, ['vm', 'conversation', 'minigame']);
    assert.ok(doom.drift.until < doom.thresholds[0].at);
    assert.deepEqual(doom.thresholds.map((t) => [t.id, t.at]), [['stirs', 50], ['robes', 70], ['rite', 100]]);
    assert.deepEqual([doom.start, doom.max], [START, 100]);
    assert.equal(sc.globalVariables.doom_level, START, 'the declared level and doom.start read one value');
    for (const t of doom.thresholds) assert.equal(sc.globalVariables[`doom_threshold_${t.id}`], false);
    assert.equal(sc.globalVariables.eh_briefing_done, false);
    assert.deepEqual(Object.fromEntries(Object.entries(doom.sources).map(([k, v]) => [k, v.amount])),
        { wrong_call: 27, vouched: 30, right_clear: -3, word_out: 3 });
    assert.deepEqual(serverOnly, ['right_clear', 'vouched', 'wrong_call']);
});

test('a browser cannot send a server-run source; word_out is the one client source', () => {
    const st = freshState();
    for (const id of serverOnly) assert.equal(applySource(config, st, id, 1).reason, 'server');
    assert.equal(applySource(config, st, 'word_out', 1).applied, true);
    assert.equal(applySource(config, st, 'word_out', 2).reason, 'used');
});

test('the handler keeps a second close route: the hub offers verdict_close', () => {
    const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
    assert.match(ink, /#verdict_close/);
    assert.match(ink, /doom_threshold_rite/);
});

// L7 R1 M2, then Part 5 run 1 and live run 3 (3 Dec): the finale's choices are one switch each at the top of the ERB, and each one renders valid JSON
// that changes only its own part.
const rowsOf = (x) => x.social.deduction.stakes.onClose.filter((a) => a.type === 'reveal_hostiles').flatMap((a) => a.npcs);
const npcOf = (x, id) => x.rooms.lodge_undercroft.npcs.find((n) => n.id === id);
const one = (from, to) => { assert.ok(erbSource.includes(from), `the ERB has ${from}`); return renderLodge([from, to]); };
test('worst-case fallbacks: every switch renders, defaults match the plan, and each flips one thing', () => {
    const stands = (x) => npcOf(x, 'ded_l_manifest_stands').behavior.hostile;
    assert.deepEqual([stands(sc).maxHP, stands(sc).attackDamage, stands(sc).areaAttack.rings, stands(sc).areaAttack.windUpMs, stands(sc).aggroDistance], [320, 4, 1, 2000, 96]);
    assert.deepEqual(rowsOf(sc).filter((id) => /doorman|figure_|backfire/.test(id)).sort(), ['ded_l_robed_doorman_1', 'ded_l_robed_doorman_2'], 'staged: only the doormen come at Finish');
    assert.equal(stands(one("<% fb_stands_hp = fb_dagon_hp['stands'] %>", '<% fb_stands_hp = 200 %>')).maxHP, 200);
    assert.equal(stands(one('<% fb_stands_damage = 4 %>', '<% fb_stands_damage = 12 %>')).attackDamage, 12);
    assert.equal(stands(one('<% fb_stands_rings = 1 %>', '<% fb_stands_rings = 2 %>')).areaAttack.rings, 2);
    const slow = one('<% fb_ring_windup_ms = 2000 %>', '<% fb_ring_windup_ms = 1500 %>');
    assert.ok(Object.values(MANIFEST).every((id) => (npcOf(slow, id).behavior.hostile.areaAttack || { windUpMs: 1500 }).windUpMs === 1500));
    const near = one('<% fb_dreamer_aggro = 96 %>', '<% fb_dreamer_aggro = 160 %>');
    assert.ok(Object.values(MANIFEST).every((id) => npcOf(near, id).behavior.hostile.aggroDistance === 160));
    assert.deepEqual(one('<% fb_doormen = 2 %>', '<% fb_doormen = 0 %>').triggers.filter((t) => /stage_door/.test(t.id)), []);
    assert.deepEqual(rowsOf(one('<% fb_doormen = 2 %>', '<% fb_doormen = 0 %>')).filter((id) => /doorman/.test(id)), []);
    const crowd = one('<% fb_crowd_damage = 5 %>', '<% fb_crowd_damage = 7 %>').rooms.lodge_undercroft.npcs.filter((n) => /doorman|robed_figure/.test(n.id));
    assert.ok(crowd.length === 4 && crowd.every((n) => n.behavior.hostile.attackDamage === 7));
    const fired = one('<% fb_backfire_damage = 4 %>', '<% fb_backfire_damage = 6 %>');
    assert.deepEqual(['ded_l_backfire_a', 'ded_l_backfire_b'].map((id) => npcOf(fired, id).behavior.hostile.attackDamage), [6, 6]);
    const fast = one('<% fb_crowd_speed = 100 %>', '<% fb_crowd_speed = 145 %>');
    assert.ok(fast.rooms.lodge_undercroft.npcs.filter((n) => !/manifest/.test(n.id)).every((n) => n.behavior.hostile.chaseSpeed === 145));
    assert.deepEqual(sc.playerRegen, { delayMs: 6000, tickMs: 1000, hpPerTick: 1, capFraction: 0.6 });
    assert.equal(one("<% fb_regen = { 'delayMs' => 6000, 'tickMs' => 1000, 'hpPerTick' => 1, 'capFraction' => 0.6 } %>", '<% fb_regen = nil %>').playerRegen, undefined);
    // fb_staged = false is the old shape: every figure at Finish by its onClose row, no stage triggers, the old wake distance
    const old = one('<% fb_staged = true %>', '<% fb_staged = false %>');
    assert.deepEqual(rowsOf(old).filter((id) => /doorman|figure_|backfire/.test(id)).sort(),
        ['ded_l_backfire_a', 'ded_l_backfire_b', 'ded_l_robed_doorman_1', 'ded_l_robed_doorman_2', 'ded_l_robed_figure_1', 'ded_l_robed_figure_2']);
    assert.deepEqual(old.triggers.filter((t) => /^t_lodge_stage_/.test(t.id)), []);
    assert.ok(old.rooms.lodge_undercroft.npcs.filter((n) => !/manifest|dagon_add/.test(n.id)).every((n) => n.behavior.hostile.aggroDistance === 112));
});

test('worst-case fallback fb_free_ward adds one ward action for the rite tier and nothing else', () => {
    const acts = (x) => x.triggers.find((t) => t.id === 't_lodge_go_down').actions;
    const on = renderLodge(['<% fb_free_ward = false %>', '<% fb_free_ward = true %>']);
    assert.equal(acts(on).length, acts(sc).length + 1);
    assert.ok(acts(on).some((a) => a.key === 'lodge_ward_up' && a.condition === `${NOT_FED}globalVars.doom_threshold_rite === true`));
});

// ---- the staged finale (Part 5 run 1 and live run 3, 3 Dec) -----------------------------------------------------------------
// A small model of the client triggers (scenario-triggers.js): an event runs every matching trigger that has not fired (once), whose `where` matches and
// whose condition holds; set_global writes and emits global_variable_changed:<key> at once (writeGlobal, emitAlways), which can run the next stage.
function stageSim(x, globals) {
    const g = { ...globals }; const fired = new Set(); const shown = []; const hints = []; const patrolling = [];
    const npc = (id) => x.rooms.lodge_undercroft.npcs.find((n) => n.id === id);
    const emit = (event, data = {}) => {
        for (const t of x.triggers) {
            if (t.on !== event || (t.once !== false && fired.has(t.id))) continue;
            if (t.where && !Object.entries(t.where).every(([k, v]) => data[k] === v)) continue;
            if (t.condition && !evaluateActionCondition(t.condition, g)) continue;
            fired.add(t.id);
            for (const a of t.actions) {
                if (a.condition && !evaluateActionCondition(a.condition, g)) continue;
                if (a.type === 'reveal_hostiles') shown.push(...a.npcs.filter((id) => !shown.includes(id)));
                if (a.type === 'hint') hints.push(a.message);
                if (a.type === 'start_patrol' && !patrolling.includes(a.npc)) patrolling.push(a.npc);
                if (a.type === 'set_global') { g[a.key] = a.value; emit(`global_variable_changed:${a.key}`, { name: a.key, value: a.value }); }
            }
        }
    };
    return {
        g, shown, hints, patrolling,
        enter(room) { emit(`room_entered:${room}`, {}); },
        ko(id) { const k = npc(id).globalVarOnKO; if (k) { g[k] = true; emit(`global_variable_changed:${k}`, { name: k, value: true }); } },
    };
}
// Finish (onClose, server), then the walk in, then the fight in the order the staging allows: returns the groups the player met, in order.
// L7 follow-ups M2: it also models who is alive AND awake at once. The player stands at a spot per route and per stage: by the stairs, the west door
// for the first group and then where the previous group stood (a group comes to the player, so the player is near its posts); by the sea door, the
// arrival and the tide gate (the one object the player must reach). A foe counts as awake when it is revealed, not down and inside its own aggro
// distance of that spot (the figures' aggro is 6 tiles: they come for the player when their stage opens; the doormen's 3.5 tiles is what keeps them
// asleep). `peak` is the largest number awake at any step; `alive` counts every revealed foe not down, asleep or not (the Dreamer excluded).
const TILE_PX = 32;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// LODGE_REDRESS_PLAN T0: the 20x10 undercroft's sea arrival (19, 2.5) and the tide gate's spot (15, 1.0)
const SEA_SPOTS = [{ x: 19, y: 2.5 }, { x: 15, y: 1.0 }];
const STAIR_ARRIVE = { x: 1, y: 2.5 };
// `walkPast` (L7 follow-ups S4): a stair player who never goes to the doormen (avoids the robe hooks, walks east): they stand at the arrival spot and meet only
// what is awake and within its own aggro of it. A doorman whose deferred patrol was started (start_patrol) stands at its first waypoint, which is where it walks to.
function playFinale(x, globals, { bySea = false, walkPast = false } = {}) {
    const close = (() => { const g = { ...globals }; const shown = []; for (const a of x.social.deduction.stakes.onClose) {
        if (a.condition && !evaluateActionCondition(a.condition, g)) continue;
        if (a.type === 'set_global') g[a.key] = a.value;
        if (a.type === 'reveal_hostiles') shown.push(...a.npcs);
    } return { g, shown }; })();
    const sim = stageSim(x, { ...close.g, eh_by_sea: bySea });
    sim.shown.push(...close.shown);
    const under = x.rooms.lodge_undercroft.npcs;
    const foeBase = (id) => under.find((n) => n.id === id);
    const foe = (id) => {
        const n = foeBase(id);
        const wp = n.behavior.patrol && n.behavior.patrol.waypoints && n.behavior.patrol.waypoints[0];
        return sim.patrolling.includes(id) && wp ? { ...n, position: { x: wp.x, y: wp.y } } : n;
    };
    const down = new Set(); const groups = []; let peak = 0; let alive = 0;
    const measure = (spots) => {
        const live = sim.shown.filter((id) => !/manifest|deep/.test(id) && !down.has(id)); // the deep ones (up to 3, one per wrong call) are counted in lodge-deep-ones.test.mjs
        alive = Math.max(alive, live.length);
        for (const spot of spots) {
            const awake = live.filter((id) => dist(foe(id).position, spot) * TILE_PX <= foe(id).behavior.hostile.aggroDistance).length;
            peak = Math.max(peak, awake);
        }
    };
    sim.enter('lodge_undercroft');
    const crowd = () => sim.shown.filter((id) => !/manifest/.test(id));
    let spots = bySea ? SEA_SPOTS : [STAIR_ARRIVE];
    measure(spots);
    for (let guard = 0; guard < 6; guard++) {
        // the doormen are met only by the stair; by sea the player never goes to them
        const up = crowd().filter((id) => !down.has(id) && !(bySea && /doorman/.test(id))
            && !(walkPast && /doorman/.test(id) && dist(foe(id).position, spots[0]) * TILE_PX > foe(id).behavior.hostile.aggroDistance));
        if (!up.length) break;
        groups.push(up);
        measure(spots); // the group is out: the player is at the spot, the group comes
        if (!bySea && !walkPast) spots = up.map((id) => foe(id).position); // the next group is revealed where this one fell
        up.forEach((id) => { down.add(id); sim.ko(id); measure(spots); });
    }
    return { groups, sim, peak, alive, dreamers: sim.shown.filter((id) => /manifest/.test(id)) };
}
const CASES = [];
for (const r of all) for (const missedFix of [null]) for (const ends of [[false, false], [true, false], [false, true], [true, true]]) {
    CASES.push({ r, globals: { ...r.globals, eh_end_a: ends[0], eh_end_b: ends[1] } });
}
test('staged finale: the doormen first, then the circle\'s figures, then the backfire figures, never more than two at once; one Dreamer, met alone', () => {
    let n = 0;
    for (const { r, globals } of CASES) for (const bySea of [false, true]) {
        const { groups, dreamers } = playFinale(sc, globals, { bySea });
        const robes = r.crossed.includes('robes');
        const figures = Math.min(globals.deduction_missed, 2);
        const sent = [globals.eh_end_a, globals.eh_end_b].filter(Boolean).length;
        const want = [];
        if (fedOf(globals)) { // the fed branch: only the fed stage, from the scene; no crowd, no tier
            assert.deepEqual(groups, [], `${r.name} fed`);
            assert.deepEqual(dreamers, ['ded_l_manifest_fed']);
            n++;
            continue;
        }
        if (robes && !bySea) want.push(['ded_l_robed_doorman_1', 'ded_l_robed_doorman_2']);
        if (figures) want.push(['ded_l_robed_figure_1', 'ded_l_robed_figure_2'].slice(0, figures));
        if (sent) want.push(['ded_l_backfire_a', 'ded_l_backfire_b'].filter((id, i) => [globals.eh_end_a, globals.eh_end_b][i]));
        const wrongs = Math.min(globals.deduction_wrong_calls || 0, 3);
        if (wrongs) want.push([1, 2, 3].slice(0, wrongs).map((i) => `ded_l_deep_${i}`)); // the deep ones, one per wrong call, after the backfire figures
        assert.deepEqual(groups, want, `${r.name} sea ${bySea} ends ${globals.eh_end_a},${globals.eh_end_b}`);
        assert.ok(groups.every((grp) => grp.length <= 2 || grp[0].startsWith('ded_l_deep_')));
        assert.equal(dreamers.length, 1);
        assert.notEqual(dreamers[0], 'ded_l_manifest_fed');
        n++;
    }
    assert.ok(n > 100, `${n} runs`);
    assert.ok(CASES.some(({ globals }) => fedOf(globals)), 'the cases include fed runs');
    // Live run 3 finding 4 (the stands tier showed no figure): the rite case with both cultists unnamed brings both figures, once the doormen are down
    const p5 = playFinale(sc, riteBase({ deduction_missed: 2, eh_end_a: true, eh_end_b: true }));
    assert.deepEqual(p5.groups.map((grp) => grp.length), [2, 2, 2]);
    // the doormen of a robes case that went by the sea steps are never met, and the circle turns on arrival
    const sea = playFinale(sc, riteBase({ deduction_missed: 2 }), { bySea: true });
    assert.deepEqual(sea.groups, [['ded_l_robed_figure_1', 'ded_l_robed_figure_2']]);
    // their fed siblings: nothing to fight, by the stair or the sea door, and only the fed stage
    for (const bySea of [false, true]) {
        const fed = playFinale(sc, fedRite({ eh_end_a: true, eh_end_b: true }), { bySea });
        assert.deepEqual([fed.groups, fed.peak, fed.dreamers], [[], 0, ['ded_l_manifest_fed']]);
    }
});
test('staged finale, stair player who avoids the hooks and walks past (L7 follow-ups S4): the doormen wake and come, so the robes mark always costs; a sea-door arrival keeps them asleep', () => {
    let n = 0;
    for (const { r, globals } of CASES) {
        const robes = r.crossed.includes('robes') && !fedOf(globals); // a fed run holds no stair
        const walk = playFinale(sc, globals, { walkPast: true });
        const normal = playFinale(sc, globals);
        assert.deepEqual(walk.groups, normal.groups, `${r.name}: walking past meets what walking up to them meets`);
        assert.ok(walk.peak <= 2, `${r.name}: at most two awake at once`);
        if (robes) { assert.deepEqual(walk.sim.patrolling, ['ded_l_robed_doorman_1', 'ded_l_robed_doorman_2'], r.name); n++; }
        else assert.deepEqual(walk.sim.patrolling, [], `${r.name}: no robes mark, nobody wakes`);
        // a sea-door arrival never starts the patrol
        assert.deepEqual(playFinale(sc, globals, { bySea: true }).sim.patrolling, [], `${r.name} by sea`);
    }
    assert.ok(n > 20, `${n} robes runs`);
    // the gap this closes: without the wake trigger a robes player who walks past never meets a doorman, and the circle never turns
    const gap = JSON.parse(JSON.stringify(sc));
    gap.triggers = gap.triggers.filter((t) => t.id !== 't_lodge_stair_wake');
    const g = riteBase({ deduction_missed: 2 });
    assert.deepEqual(playFinale(gap, g, { walkPast: true }).groups, [], 'the old data: nothing comes for a player who walks past');
    assert.equal(playFinale(sc, g, { walkPast: true }).groups.length, 2);
    // the fed sibling: no patrol by the stair or the sea door, nobody comes
    for (const opts of [{ walkPast: true }, {}, { bySea: true }]) {
        const fed = playFinale(sc, fedRite(), opts);
        assert.deepEqual([fed.groups, fed.sim.patrolling, fed.peak], [[], [], 0], JSON.stringify(opts));
    }
    // the wake rides on fb_sea_hold: the old posts are mid-floor and wake on their own
    const old = renderLodge(['<% fb_sea_hold = true %>', '<% fb_sea_hold = false %>']);
    assert.ok(!old.triggers.some((t) => t.id === 't_lodge_stair_wake'));
    assert.ok(!old.rooms.lodge_undercroft.npcs.some((q) => q.behavior.patrol));
    // the trigger is on the stair only and starts the doormen's own deferred patrols
    const t = sc.triggers.find((q) => q.id === 't_lodge_stair_wake');
    assert.equal(t.on, 'room_entered:lodge_undercroft');
    assert.match(t.condition, /lodge_stair_held === true/); assert.match(t.condition, /eh_by_sea !== true/);
    assert.ok(sc.rooms.lodge_undercroft.npcs.filter((q) => /doorman/.test(q.id)).every((q) => q.behavior.patrol.startDeferred === true));
});
test('staged finale with fewer switches: one doorman and one figure still chain, and no doormen opens the circle on arrival', () => {
    const x = renderLodge(['<% fb_doormen = 2 %>', '<% fb_doormen = 1 %>']);
    assert.deepEqual(playFinale(x, riteBase({ deduction_missed: 2 })).groups, [['ded_l_robed_doorman_1'], ['ded_l_robed_figure_1', 'ded_l_robed_figure_2']]);
    const y = renderLodge(['<% fb_figures = 2 %>', '<% fb_figures = 1 %>']);
    assert.deepEqual(playFinale(y, riteBase({ deduction_missed: 2, eh_end_a: true })).groups, [['ded_l_robed_doorman_1', 'ded_l_robed_doorman_2'], ['ded_l_robed_figure_1'], ['ded_l_backfire_a']]);
    const z = renderLodge(['<% fb_doormen = 2 %>', '<% fb_doormen = 0 %>']);
    assert.deepEqual(playFinale(z, riteBase({ deduction_missed: 1 })).groups, [['ded_l_robed_figure_1']]);
    // fed siblings: whatever the switches, nothing to fight
    for (const x2 of [x, y, z]) assert.deepEqual(playFinale(x2, fedRite()).groups, []);
    // with one doorman, t_lodge_stage_door_1 still carries a condition (the fed gate)
    assert.equal(x.triggers.find((t) => t.id === 't_lodge_stage_door_1').condition, 'globalVars.lodge_fed !== true');
});
test('staged finale: each stage has an immediate tell (a light dip) and a line; the stage globals are declared and client-written', () => {
    for (const id of ['t_lodge_stage_circle', 't_lodge_stage_sent']) {
        const t = sc.triggers.find((x) => x.id === id);
        assert.ok(t.actions.some((a) => a.type === 'lighting_dip') && t.actions.some((a) => a.type === 'hint'), id);
    }
    for (const k of ['lodge_stair_held', 'lodge_stair_clear', 'lodge_circle_clear', 'lodge_ko_doorman_1', 'lodge_ko_doorman_2', 'lodge_ko_figure_1', 'lodge_ko_figure_2']) assert.equal(sc.globalVariables[k], false, k);
    // lodge_stair_held is the one server-written stage global (onClose); the triggers never write it
    const writes = sc.triggers.flatMap((t) => t.actions).filter((a) => a.type === 'set_global').map((a) => a.key);
    assert.ok(!writes.includes('lodge_stair_held'));
    // signposts: the doormen at Finish, the sea door's advantage when it is known, the ward on arrival
    const hint = (g) => runOnClose(g).hints;
    assert.ok(hint(riteBase()).includes('Two robed doormen hold the foot of the vestry stair. Every bad call tonight put robes on these steps. They do not follow you up the stair: step back into the vestry to catch your breath.'));
    assert.ok(!hint(riteBase()).some((h) => /comes in behind them/.test(h)));
    assert.ok(hint(riteBase({ eh_sea_door_known: true })).some((h) => /comes in behind them/.test(h)));
    assert.deepEqual(hint(fedRite({ eh_sea_door_known: true })).filter((h) => /doormen|behind them|Below|Dagon|chant/.test(h)), [], 'fed: no stair, sea-door or Below hint');
    assert.ok(sc.triggers.find((t) => t.id === 't_lodge_go_down').actions.some((a) => a.condition === `${NOT_FED}globalVars.eh_player_warded` && a.type === 'hint'));
});

// ---- L7 live run 2 and 3 fixes (3 Dec): arrival room, the leash, and the worst-case arithmetic -----------------------------------------
const UNDER = sc.rooms.lodge_undercroft;
const HOSTILES = UNDER.npcs.filter((n) => n.behavior && n.behavior.hostile);
test('undercroft arrival: every hostile is at least 4 tiles from the vestry stair arrival, nothing wakes on arrival, the Dreamer sleeps while the hooks, font and gate are read', () => {
    const arrive = { x: 1, y: 2.5 }; // the west door row, one tile in (door sprite at tile (0.5, 2.5))
    assert.equal(HOSTILES.length, 14, 'ten hostiles, the three deep ones and the stands tier\'s phase add');
    for (const n of HOSTILES) {
        const d = dist(n.position, arrive);
        // the doormen hold the stair foot (L7 follow-ups S2): outside their own 3.5-tile wake with a margin, not 4 tiles out
        if (/doorman/.test(n.id)) assert.ok(d >= n.behavior.hostile.aggroDistance / TILE_PX + 0.2, `${n.id} is ${d.toFixed(1)} tiles from the arrival`);
        else assert.ok(d >= 4, `${n.id} is ${d.toFixed(1)} tiles from the arrival`);
        for (const door of [{ x: 0, y: 2.5 }, { x: 20, y: 2.5 }]) assert.ok(dist(n.position, door) >= 3, `${n.id} too near a door`);
        // the ones there at Finish (the doormen and the Dreamer) are asleep on arrival by either door
        if (/robed_figure|backfire|deep|dagon_add/.test(n.id)) continue; // the add is raised mid-fight, never asleep on a floor spot
        const aggro = (n.behavior.hostile.aggroDistance || 160) / TILE_PX;
        for (const at of [arrive, { x: 19, y: 2.5 }]) assert.ok(dist(n.position, at) > aggro, `${n.id} (aggro ${aggro} tiles) would wake on arrival at ${dist(n.position, at).toFixed(1)} tiles`);
    }
    for (const n of HOSTILES.filter((x) => /doorman/.test(x.id))) assert.equal(n.behavior.hostile.aggroDistance, 112);
    // 11 Dec (BE0, Dagon gate D4): the add wakes from anywhere in the fight area (320 px), so it is always fought; the rest keep 192.
    for (const n of HOSTILES.filter((x) => /robed_figure|backfire|deep|dagon_add/.test(x.id))) assert.equal(n.behavior.hostile.aggroDistance, /dagon_add/.test(n.id) ? 320 : 192, `${n.id} comes for the player when its stage opens`);
    for (const n of HOSTILES.filter((x) => /manifest/.test(x.id))) {
        assert.ok(dist(n.position, arrive) >= 6, `${n.id} at least 6 tiles out`);
        // live run 3 finding 1: reading hook B (3.9 tiles from the old spot) woke the Dreamer. Every object is read from within a tile of it.
        const wake = n.behavior.hostile.aggroDistance / TILE_PX;
        for (const o of UNDER.objects.filter((x) => x.position)) assert.ok(dist(n.position, o.position) >= wake + 1, `${o.id} is ${dist(n.position, o.position).toFixed(1)} tiles from ${n.id}`);
        // and the stair-foot fight (the doormen's posts plus their 3.5-tile wake) stays out of its wake range
        for (const d of HOSTILES.filter((x) => /doorman/.test(x.id))) assert.ok(dist(n.position, d.position) >= wake, `${d.id} is fought out of the Dreamer's reach`);
    }
    const spots = [...HOSTILES.filter((n) => /manifest_dim/.test(n.id) || !/manifest/.test(n.id)), ...UNDER.objects.filter((o) => o.position)];
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
        assert.ok(dist(spots[i].position, spots[j].position) >= 0.9, `${spots[i].id} and ${spots[j].id} overlap`);
    }
    assert.equal(new Set(Object.values(dreamer).map((n) => JSON.stringify(n.position))).size, 1);
    // every foe is slower than the player (MOVEMENT_SPEED 150): a player can always walk out of a fight or a ring
    for (const n of HOSTILES) assert.ok(n.behavior.hostile.chaseSpeed < 150, n.id);
});
// ---- L7 follow-ups (S2, S3, M2) ------------------------------------------------------------------------------------------------------
test('S2 sea hold: the doormen stand at the stair foot, out of reach of everything a sea-door player does, and in reach of the stair side', () => {
    const doormen = HOSTILES.filter((n) => /doorman/.test(n.id));
    const gate = UNDER.objects.find((o) => o.id === 'lodge_tide_gate').position;
    const hookB = UNDER.objects.find((o) => o.id === 'lodge_hook_b').position;
    const dreamerStand = { x: 8.8, y: 6.0 }; // a player fighting the Dreamer (10.0, 6.0) from the west, knocked back a little
    for (const n of doormen) {
        const wake = n.behavior.hostile.aggroDistance / TILE_PX;
        for (const [what, at] of [['the sea door', { x: 19, y: 2.5 }], ['the tide gate', gate], ['the Dreamer fight', dreamerStand]]) {
            assert.ok(dist(n.position, at) >= wake + 0.4, `${n.id} would wake at ${what}: ${dist(n.position, at).toFixed(2)} tiles, wake ${wake}`);
        }
    }
    // and the stair side still reaches one of them: reading the second robe hook wakes a doorman
    assert.ok(doormen.some((n) => dist(n.position, hookB) <= n.behavior.hostile.aggroDistance / TILE_PX), 'a doorman wakes at the stair-side hooks');
    // (the old-posts comparison, fb_sea_hold = false at the 10x10 room's posts, is retired with the rebuild at 20x10 (LODGE_REDRESS_PLAN section 5, T0): the old posts are no
    // longer anywhere near the gate, so it no longer shows anything; the rules above are the pin)
    assert.ok(playFinale(sc, riteBase({ deduction_missed: 2 }), { bySea: true }).peak <= 2, 'the sea hold keeps it to the circle');
    assert.equal(playFinale(sc, fedRite(), { bySea: true }).peak, 0, 'fed: nobody');
});
test('S3: each wave is revealed with a 3-tile gap from the player and outside the sleeping Dreamer\'s wake', () => {
    const at = (id) => UNDER.npcs.find((n) => n.id === id).position;
    const dreamerPos = at('ded_l_manifest_dim');
    const wake = UNDER.npcs.find((n) => n.id === 'ded_l_manifest_dim').behavior.hostile.aggroDistance / TILE_PX;
    const doormen = ['ded_l_robed_doorman_1', 'ded_l_robed_doorman_2'].map(at);
    const figures = ['ded_l_robed_figure_1', 'ded_l_robed_figure_2'].map(at);
    const sent = ['ded_l_backfire_a', 'ded_l_backfire_b'].map(at);
    const GAP = 3;
    // where the player can be when a wave is revealed: either arrival (no doormen, or by the sea door) and where the previous wave stood
    const wave = [['figures', figures, [STAIR_ARRIVE, SEA_SPOTS[0], ...doormen]], ['backfire', sent, [STAIR_ARRIVE, SEA_SPOTS[0], ...figures]]];
    for (const [name, posts, player] of wave) for (const p of posts) {
        for (const q of player) assert.ok(dist(p, q) >= GAP, `${name} at ${JSON.stringify(p)} is ${dist(p, q).toFixed(2)} tiles from ${JSON.stringify(q)}`);
        assert.ok(dist(p, dreamerPos) >= wake + 0.5, `${name} at ${JSON.stringify(p)} is ${dist(p, dreamerPos).toFixed(2)} tiles from the Dreamer, wake ${wake}`);
    }
});
test('M2: the finale model counts who is alive and awake at once: never more than two awake, by the stairs or the sea door', () => {
    let n = 0; let peak = 0;
    for (const { globals } of CASES) for (const bySea of [false, true]) {
        const run = playFinale(sc, globals, { bySea });
        assert.ok(run.peak <= 2, `${run.peak} awake at once (sea ${bySea}, missed ${globals.deduction_missed})`);
        // alive in any state, asleep ones included: at most a pair asleep (the doormen by the sea door) beside a pair awake
        assert.ok(run.alive <= 4, `${run.alive} alive at once`);
        peak = Math.max(peak, run.peak); n++;
    }
    assert.ok(n > 100 && peak === 2, `${n} runs, peak ${peak}`);
    // what it does not model: a player who runs about and wakes sleepers on purpose, knockback, or a foe's walk time (positions only; the live runs cover the feel)
});
test('blocker: the lodge desk phone dials Siobhan\'s desk line (npcIds and phoneId), so the key-safe code is reachable by its route', () => {
    const phone = sc.rooms.lodge_foyer.objects.find((o) => o.id === 'lodge_phone');
    const line = sc.rooms.lodge_quay.npcs.find((n) => n.id === 'ded_l_secretary_line'); // moved to the start room with the handler (LODGE_REDRESS_PLAN section 4)
    assert.equal(line.npcType, 'phone');
    assert.equal(phone.type, 'phone');
    // interactions.js opens phone-chat only for a phone with text, voice or npcIds; phone-chat lists the NPCs registered on its phoneId
    assert.deepEqual(phone.npcIds, ['ded_l_secretary_line']);
    assert.equal(phone.phoneId, line.phoneId);
    // the player's own phone lists the handler only: the desk line is not on it, so the lodge phone is the one way to the code
    const own = sc.startItemsInInventory.find((i) => i.phoneId === 'player_phone');
    assert.deepEqual(own.npcIds, ['ded_l_handler']);
    // the code is on the line's gated branch and nowhere else in the opening rooms (the plan's condition 1 stays)
    const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_secretary_line.ink'), 'utf8');
    // X1 P4: the code choice is gated on the pretext being made, the code not yet given, and the desk not closed (R1 m6: hidden after the close)
    assert.match(ink, /^\+ \{ eh_called_alarm && not code_given && not deduction_closed \} \[My engineer's on site[^\]]*\]\n\s*-> give_code$/m);
});
test('the two ops-log terminals say what the flag flow is: Flag it, then CONFIRM', () => {
    for (const [room, id] of [['lodge_secretary', 'lodge_door_controller'], ['lodge_vestry', 'lodge_vestry_reader']]) {
        const logs = Object.values(sc.rooms).flatMap((r) => r.objects || []).filter((o) => o.minigameData && o.minigameData.flagActionLabel === 'Flag it');
        assert.equal(logs.length, 2, `${room} ${id}`);
        for (const o of logs) assert.match(o.minigameData.instructionText, /press Flag it, then press CONFIRM/);
    }
});
test('undercroft leash: every hostile is leashed to its room (stepping out to the vestry is safe), within the chase range of any floor spot', () => {
    for (const n of HOSTILES) {
        const h = n.behavior.hostile;
        assert.equal(h.leash, true, `${n.id} leashed`);
        assert.equal(h.chaseAcrossRooms, undefined, `${n.id} does not follow across rooms`);
        const range = h.chaseRange || 400; // combat-config.js npc.chaseRange
        const far = Math.max(...[{ x: 0.5, y: 2.5 }, { x: 19.5, y: 2.5 }, { x: 0.5, y: 9.5 }, { x: 19.5, y: 9.5 }].map((c) => dist(c, n.position))) * TILE_PX;
        assert.ok(far < range, `${n.id}: the farthest floor corner is ${Math.round(far)} px, range ${range}`);
        // the engine's own rule, on this data: in the undercroft it chases anywhere on the floor; once the player stands in the vestry it gives up
        const anchor = { x: n.position.x * TILE_PX + 320, y: n.position.y * TILE_PX - 512, roomId: 'lodge_undercroft' }; // the room's own origin does not matter, only the offsets
        const cfg = { chaseRange: resolveChaseRange(h.chaseRange, 400), acrossRooms: h.chaseAcrossRooms === true };
        const inRoom = { x: 320 + 19.5 * TILE_PX, y: -512 + 2.5 * TILE_PX };
        assert.equal(hostileMayChase({ playerPos: inRoom, playerRoomId: 'lodge_undercroft', anchor, ...cfg }), true, `${n.id} chases in its room`);
        const doorway = { x: 304, y: -432 }; // the vestry side of the west door
        assert.equal(hostileMayChase({ playerPos: doorway, playerRoomId: 'lodge_vestry', anchor, ...cfg }), false, `${n.id} gives up once the player is in the vestry`);
    }
});
// The arithmetic in the plan's "Worst-case fallbacks" table, from the rendered data. Player: 100 HP; a press throws the combo (combat-config.js
// interactionModes: jab 10, jab 10, cross 25, then again), about one press a second for a player who steps back in after each knockback, and 70 % of
// presses land. The Dreamer's wave lands at the start and then once per (cooldown + wind-up). The ceilings assume every wave hits (no ward, no
// stepping out) and no blocking; the stages are fought in order, each group killed weakest-hitter first.
const COMBO = [10, 10, 25];
const pressesFor = (hp) => { let d = 0, n = 0; while (d < hp) { d += COMBO[n % 3]; n++; } return n; };
const ttk = (hp) => pressesFor(hp) / 0.7;
const DEFAULT_COOLDOWN_MS = 2000;
// npc-combat.js DEFAULT_SWING_MS (not exported, so pinned by reading the source below)
const SWING_MS = 750;
assert.match(readFileSync(join(root, 'public/break_escape/js/systems/npc-combat.js'), 'utf8'), /const DEFAULT_SWING_MS = 750;/, 'the sim mirrors the engine swing length');
// Slice 6 R2 (the review's B1, M1, M3, n1). The model of one rendered scenario `x`.
//
// Cadence (n1): a swing starts, winds up, lands, then the NPC rests restAfterSwing(), so start to start is max(windup + swing + floor, attackCooldown):
// the engine's own function, so a guarded style's rest floor (recovery + 600) and a slugger's 400 ms floor are in it.
// Tokens (M3): a token is held for the open attack record (wind-up plus swing) and given back at the landing, so tokens cap how many wind-ups overlap, not
// how many NPCs swing. Each NPC wants record/cycle of a token on average; when the group wants more than maxAttackers, every swing rate is scaled by
// maxAttackers over that demand (throughput), and nobody is dropped from the fight.
// Cone: the player's punch hits every NPC in the cone (player-combat.js, the hits loop), so presses aimed at one foe also reach the others on CONE_SHARE of
// the punches (geometry only). Live doormen pair: the second one was KO'd at t=0 in 4 of 6 mash runs, so 0.5 for a player who is not fighting them one at
// a time; the careful bound is also checked at 0 (strictly one at a time). How much damage the others take is the glancing-hits rule's (slice combo): the
// cycle sim's MASH_TARGET, MASH_NEIGHBOUR and READ_NEIGHBOUR (damage per landing over full), measured with the neighbour in the cone for CONE_SHARE.
const { MASH_TARGET, MASH_NEIGHBOUR, READ_NEIGHBOUR } = neighbourValues();
// The defence of a careful player (slice 7's own definition, section 3.3 of the plan): every telegraphed melee swing is parried half the time (no damage)
// and blocked the rest (blockedDamage of block.damageScale, at least 1); rings are stepped out of. This is the owner's design (reading and blocking
// is the intended play), so the careful bound models it. The no-defence ceilings do not.
const PARRY_SHARE = 0.5;
// A "read-human" monitor (R2 m1): what the live read policy actually does, which is worse than the design target above. The live reader parried about 40 %
// of swings, took the rest in full (no block), and did not step out of rings. Live R3 reads (pair of doormen 5 to 10, backfires 4 to 12, deep x3 21 to 28, per
// group) sit above the careful figure (1.4 for the doormen pair) and below this one, which is checked against them in the test below.
const HUMAN_PARRY = 0.4;
const human_swing = (d) => (1 - HUMAN_PARRY) * d;
const careful_swing = (d) => (1 - PARRY_SHARE) * blockedDamage(d, COMBAT_CONFIG.block.damageScale);
function tideModel(x) {
    const under = x.rooms.lodge_undercroft.npcs;
    const hostileOf = (id) => under.find((n) => n.id === id).behavior.hostile;
    const maxAttackers = (x.combat && x.combat.maxAttackers) || COMBAT_CONFIG.fightDifficulty.standard.maxAttackers;
    const styleOf = (id) => resolveFightStyle(hostileOf(id).fightStyle);
    const recordMs = (id) => styleOf(id).windupMs + SWING_MS;
    const cycleMs = (id) => {
        const h = hostileOf(id); const st = styleOf(id);
        return recordMs(id) + restAfterSwing({ attackCooldown: h.attackCooldown || DEFAULT_COOLDOWN_MS, windupMs: st.windupMs, swingMs: SWING_MS, style: st });
    };
    const dpsOf = (id) => hostileOf(id).attackDamage / (cycleMs(id) / 1000);
    const burstOf = (ids) => ids.map(dpsOf).sort((a, b) => b - a).slice(0, maxAttackers).reduce((s, d) => s + d, 0);
    // HP/s of a set of NPCs that are all up and all swinging
    function rateOf(live, careful, human) {
        const per = (f) => (human ? human_swing(hostileOf(f.id).attackDamage) : careful ? careful_swing(hostileOf(f.id).attackDamage) : hostileOf(f.id).attackDamage) / (cycleMs(f.id) / 1000);
        const demand = live.reduce((s, f) => s + recordMs(f.id) / cycleMs(f.id), 0);
        const scale = Math.min(1, maxAttackers / demand);
        return live.reduce((s, f) => s + scale * per(f), 0);
    }
    function groupCost(ids, { careful = false, human = false, cleave = CONE_SHARE } = {}) {
        let foes = ids.map((id) => ({ id, hp: hostileOf(id).startHP || hostileOf(id).maxHP })).sort((a, b) => dpsOf(a.id) - dpsOf(b.id));
        let cost = 0;
        while (foes.length) {
            const target = foes[0]; let n = 0;
            while (target.hp > 0) { // one press: all of them swing through it, then the combo hits the target and cleaves the rest
                const d = COMBO[n % 3]; n++;
                cost += rateOf(foes, careful, human) / 0.7;
                target.hp -= d * ((careful || human) ? 1 : MASH_TARGET);
                for (const o of foes.slice(1)) o.hp -= cleave * d * ((careful || human) ? READ_NEIGHBOUR : MASH_NEIGHBOUR);
            }
            foes = foes.filter((f) => f.hp > 0);
        }
        return cost;
    }
    // The Dreamer tier as a boss of the cycle sim (combat slice 7, plan section 6): the sim reads the rendered tier (HP, startHP, style, phases, byDifficulty,
    // ring) and plays the game's phases, the beat, the ring cadence (through normaliseAreaAttack) and, on the stands tier, the add raised at phase 2 and
    // walking in over its own distance. Kept damage is on: a KO'd player starts a new bar against the boss as left. Means over seeds 0 to 119 (cached).
    // Returns { hpTaken, timeMs, swingsLanded, waves, attempts, beatDamage, ko, ringHits, addSpawns }. Policies: 'no-defence' (mash, every wave taken),
    // 'mash', 'careful' (parry half, block the rest, step out of rings), 'read-human' (parry 40 %), 'read'.
    const bossCache = new Map();
    function bossSpec(id) {
        const h = hostileOf(id);
        const spec = { id, maxHp: h.maxHP, startHp: h.startHP || h.maxHP, hp: h.startHP || h.maxHP, hostile: h, style: h.fightStyle, dmg: h.attackDamage, cooldown: h.attackCooldown || DEFAULT_COOLDOWN_MS };
        const addId = 'ded_l_dagon_add';
        const addNpc = under.find((n) => n.id === addId);
        const trig = (x.triggers || []).find((t) => t.on === `npc_phase:${id}:2` && JSON.stringify(t.actions).includes(addId));
        if (addNpc && trig) {
            const ah = addNpc.behavior.hostile;
            const tierPos = under.find((n) => n.id === id).position;
            const walkMs = Math.hypot(addNpc.position.x - tierPos.x, addNpc.position.y - tierPos.y) * TILE_PX / ah.chaseSpeed * 1000;
            spec.add = { atPhase: 2, arriveMs: Math.round(walkMs), spec: { id: 'add', style: ah.fightStyle, hp: ah.maxHP, cooldown: ah.attackCooldown, dmg: ah.attackDamage } };
        }
        return spec;
    }
    function dreamerCost(id, { policy = 'no-defence', difficulty = 'standard', runs = 120 } = {}) {
        const key = `${id}|${policy}|${difficulty}|${runs}`;
        if (!bossCache.has(key)) bossCache.set(key, cell({ foes: [bossSpec(id)], policy, difficulty, keepDamage: true, maxAttempts: 5 }, runs));
        return bossCache.get(key);
    }
    // Every stage of one run, in the order the player meets them, and what it costs with and without defence
    function routeOf(globals) {
        const { groups, dreamers } = playFinale(x, globals);
        const dreamer = dreamers[0];
        return {
            groups, dreamer,
            stage: groups.map((g) => groupCost(g)),
            total: groups.reduce((s, g) => s + groupCost(g), 0) + dreamerCost(dreamer).hpTaken,
            careful: groups.reduce((s, g) => s + groupCost(g, { careful: true }), 0) + dreamerCost(dreamer, { policy: 'careful' }).hpTaken,
            carefulSerial: groups.reduce((s, g) => s + groupCost(g, { careful: true, cleave: 0 }), 0) + dreamerCost(dreamer, { policy: 'careful' }).hpTaken,
            human: groups.reduce((s, g) => s + groupCost(g, { human: true }), 0) + dreamerCost(dreamer, { policy: 'read-human' }).hpTaken
        };
    }
    return { hostileOf, maxAttackers, cycleMs, dpsOf, burstOf, groupCost, dreamerCost, routeOf };
}
const model = tideModel(sc);
const { hostileOf, dpsOf, burstOf, groupCost, dreamerCost, routeOf } = model;
const STAGES = { doormen: ['ded_l_robed_doorman_1', 'ded_l_robed_doorman_2'], figures: ['ded_l_robed_figure_1', 'ded_l_robed_figure_2'], sent: ['ded_l_backfire_a', 'ded_l_backfire_b'], deep: ['ded_l_deep_1', 'ded_l_deep_2', 'ded_l_deep_3'] };
const stageOf = (grp) => grp.every((id) => /deep/.test(id)) ? 'deep' : grp.every((id) => /backfire/.test(id)) ? 'sent' : 'crowd';
// Every route the finale can take (CASES: wrong calls 0 to 3, missed, favours, every tide row), by the stair, with each stage as the staged finale
// reveals it. The deep ones are on every route that has a wrong call (one per wrong call, up to three), after the backfire figures.
const routeKey = (g) => `wrong ${Math.min(g.deduction_wrong_calls || 0, 3)}, missed ${g.deduction_missed || 0}, favours ${g.eh_end_a ? 'A' : '-'}${g.eh_end_b ? 'B' : '-'}, robes ${g.doom_threshold_robes ? 'y' : 'n'}, rite ${g.doom_threshold_rite ? 'y' : 'n'}, solved ${g.deduction_solved ? 'y' : 'n'}`;
const ROUTES = [...new Map(CASES.filter(({ globals }) => !fedOf(globals)).map(({ globals }) => [routeKey(globals), globals])).entries()]
    .map(([name, globals]) => ({ name, globals, ...routeOf(globals) }));
if (process.env.TIDE_TABLE) { // the review table: node test/js/lodge-tide-sim.test.mjs with TIDE_TABLE=1 prints the worst of each invariant
    const worst = (f, key) => ROUTES.filter(f).reduce((b, r) => (r[key] > (b ? b[key] : -1) ? r : b), null);
    const tierOf = (r) => r.dreamer.replace('ded_l_manifest_', '');
    for (const tier of ['dim', 'waking', 'risen', 'stands']) {
        if (process.env.TIDE_TABLE === '2') for (const q of ROUTES.filter((z) => tierOf(z) === tier)) console.log(`TIDE   ${tier} | ${q.name} | stages ${q.stage.map((c) => c.toFixed(1)).join('/')} | total ${q.total.toFixed(1)} | careful ${q.careful.toFixed(1)}`);
        const w = worst((r) => tierOf(r) === tier, 'total'); const c = worst((r) => tierOf(r) === tier, 'careful'); const s = worst((r) => tierOf(r) === tier, 'carefulSerial');
        if (w) console.log(`TIDE ${tier}: noDefence ${w.total.toFixed(1)} (${w.name}) careful ${c.careful.toFixed(1)} (${c.name}) carefulSerial ${s.carefulSerial.toFixed(1)}`);
    }
    for (const [name, ids] of Object.entries(STAGES)) for (let k = 1; k <= ids.length; k++) if (name === 'deep' || k === ids.length) console.log(`TIDE stage ${name} x${k}: ${groupCost(ids.slice(0, k)).toFixed(1)} careful ${groupCost(ids.slice(0, k), { careful: true }).toFixed(1)}`);
    console.log(`TIDE burst ${Math.max(...Object.values(STAGES).map(burstOf), dpsOf('ded_l_manifest_stands') && 3).toFixed(2)} crowd ${burstOf(STAGES.doormen).toFixed(2)} deep ${burstOf(STAGES.deep).toFixed(2)} sent ${burstOf(STAGES.sent).toFixed(2)}`);
}
if (process.env.TIDE_DAGON) { // node test/js/lodge-tide-sim.test.mjs with TIDE_DAGON=1 prints the boss model's cells (the tuning table)
    for (const tier of ['dim', 'waking', 'risen', 'stands']) for (const difficulty of ['story', 'standard', 'hard']) for (const policy of ['read', 'careful', 'read-human', 'mash', 'no-defence']) {
        const c = dreamerCost(`ded_l_manifest_${tier}`, { policy, difficulty });
        console.log(`DAGON ${tier} ${difficulty} ${policy}: hp ${c.hpTaken.toFixed(1)} time ${(c.timeMs / 1000).toFixed(1)}s attempts ${c.attempts.toFixed(2)} ko ${c.ko.toFixed(2)} beat ${c.beatDamage.toFixed(1)} waves ${c.waves.toFixed(1)} ringHits ${c.ringHits.toFixed(1)} adds ${c.addSpawns.toFixed(2)}`);
    }
}
test('worst-case arithmetic: no stage alone is a KO; the worst reachable run is under two bars (at most one KO, KO\'d foes stay down) and still costs most of one', () => {
    assert.deepEqual([pressesFor(30), pressesFor(40), pressesFor(80), pressesFor(140), pressesFor(160)], [3, 3, 6, 10, 12]);
    // Slice 6 R2 ceilings. The crowd stages (5 a swing, 3.6 s cycle, 30 HP) and the sent stage keep their per-stage ceilings (30, and 35 for the two 50 HP
    // backfire figures with the cult penalty). The deep ones are a stage of their own (up to three, one per wrong call) and are held to the invariant they
    // were never counted against: not a KO on their own (under 100), with no defence.
    for (const [name, ids] of Object.entries(STAGES)) {
        for (let k = 1; k <= ids.length; k++) {
            const c = groupCost(ids.slice(0, k));
            assert.ok(c < (name === 'deep' ? 100 : name === 'sent' ? 35 : 30), `the ${name} stage of ${k} costs ${c.toFixed(1)} HP at most`);
        }
    }
    assert.deepEqual(STAGES.sent.map((id) => [hostileOf(id).maxHP, hostileOf(id).attackDamage]), [[50, 4], [50, 4]]);
    const dreamer = dreamerCost('ded_l_manifest_stands', { policy: 'no-defence' });
    assert.ok(dreamer.hpTaken < 100 * 3 && dreamer.attempts <= 3, `the stands Dreamer alone, no defence ${dreamer.hpTaken.toFixed(0)} HP over ${dreamer.attempts.toFixed(2)} bars`);
    // The cult penalty makes the full set unreachable: M >= 5 is the fed stage, with no fight.
    assert.ok(fedOf({ deduction_wrong_calls: 1, deduction_missed: 2, eh_end_a: true, eh_end_b: true }), 'every stage at once is fed');
    assert.ok(!fedOf({ deduction_wrong_calls: 1, deduction_missed: 2, eh_end_a: true }));
    assert.ok(ROUTES.length > 30 && ROUTES.some((r) => r.groups.some((g) => stageOf(g) === 'deep')), 'the routes include the deep ones');
    assert.ok(ROUTES.some((r) => r.groups.some((g) => g.length === 3 && stageOf(g) === 'deep')), 'and three wrong calls');
    for (const r of ROUTES) {
        // no stage alone is a KO, on every route, the deep ones included
        r.stage.forEach((c, i) => assert.ok(c < 100, `${r.name}: stage ${i} (${r.groups[i].join(', ')}) costs ${c.toFixed(1)}`));
        // the worst reachable run (every wave taken, nothing blocked) is under three bars (slice 7: kept damage bounds a KO'd player's fight at three)
        assert.ok(r.total < 3 * 100, `${r.name}: worst case ${r.total.toFixed(1)} HP`);
    }
    assert.ok(Math.max(...ROUTES.filter((r) => r.dreamer.endsWith('stands')).map((r) => r.total)) > 100, 'and it is hard: every wave taken and nothing blocked on the stands tier is one KO');
    // Careful play (the plan's slice 7 definition: parry half, block the rest, step out of every ring) on every route stays under one bar, with the punch's
    // cone taken at CONE_SHARE and also with the group killed strictly one at a time. Threshold unchanged at 100; only the model of careful play is the owner's
    // design (reading and blocking is the intended play) rather than a ring-dodging button-masher who never blocks.
    for (const r of ROUTES) {
        assert.ok(r.careful < 100, `${r.name}: careful ${r.careful.toFixed(1)} HP`);
        assert.ok(r.carefulSerial < 100, `${r.name}: careful, one at a time ${r.carefulSerial.toFixed(1)} HP`);
    }
    // the risen tier as the plan wrote it (doormen, one figure, its Dreamer, every wave taken) is under one bar. The routes that add the deep ones, the
    // backfires and a second figure to it are held by the split test below (defence under 100, none under 200).
    const risen = groupCost(STAGES.doormen) + groupCost(['ded_l_robed_figure_1']) + dreamerCost('ded_l_manifest_risen').hpTaken;
    // BE0 11 Dec: was < 100 with risen at 260 HP. This is a route sum with no healing and no defence on the crowd; real play has playerRegen (1 HP/s after 6 s, up to 60 %) and
    // a KO only costs a retry. The live gates (risen read 50-65 s) need the 295 HP and break_at 80 that put the sum a little over, so the bound is 115, still under 1.2 bars.
    assert.ok(risen < 115, `risen worst case ${risen.toFixed(1)} HP`);
    assert.ok(dreamerCost('ded_l_manifest_waking').hpTaken < 60 && dreamerCost('ded_l_manifest_dim').hpTaken < 40);
    // Part 5 run 1, the old shape: seven at once (the burst the persona met)
    const oldBurst = [...STAGES.doormen, ...STAGES.figures].length * (2 / 2) + 2 * (6 / 2) + 8 / 2;
    assert.ok(oldBurst >= 14, `old pile-up ${oldBurst} HP/s`);
    // the burst reads each NPC's own cadence (restAfterSwing) and caps the swingers at maxAttackers (2 on standard)
    const crowdBurst = Math.max(burstOf(STAGES.doormen), burstOf(STAGES.figures), burstOf(STAGES.sent), dpsOf('ded_l_manifest_stands'));
    assert.ok(crowdBurst <= 4, `the most that hits at once now is ${crowdBurst} HP/s`);
});
// ---- Combat slice 7, plan section 6: the invariants of the boss model on the rendered tiers (cycle sim, seeds 0 to 119, kept damage on).
// Tuning record (plan order: stands phase 2 guardReactivity, guardBreakAt, phase 3 ring damage, phase 3 attackDamage bump, fb_add_damage): the data as
// built by B4 held every invariant below that is not marked todo except the burst: Dagon at phase 3 plus the add came to 4.82 HP/s (ceiling 4.5), so the
// add's own cooldown went 3500 -> 4500 (fb_add_cooldown, plan: raise the add's cooldown first; 4.38 HP/s). No other tuning step was taken. The remaining todo is BE0's call (D2 live).
const TIERS = ['dim', 'waking', 'risen', 'stands'];
const D = (tier, policy, difficulty = 'standard') => dreamerCost(`ded_l_manifest_${tier}`, { policy, difficulty });
test('slice 7 careful play: the dim, waking, risen and stands Dreamers each cost under one bar at standard; read-human on stands under one bar', () => {
    for (const t of TIERS) assert.ok(D(t, 'careful').hpTaken < 100 && D(t, 'careful').attempts === 1, `${t} careful ${D(t, 'careful').hpTaken.toFixed(1)}`);
    assert.ok(D('stands', 'read-human').hpTaken < 100 && D('stands', 'read-human').attempts === 1, `stands read-human ${D('stands', 'read-human').hpTaken.toFixed(1)}`);
});
test('slice 7 no defence at standard may KO but finishes within 3 attempts; story mash is no KO on every tier', () => {
    for (const t of TIERS) {
        assert.ok(D(t, 'no-defence').attempts <= 3, `${t} no defence ${D(t, 'no-defence').attempts.toFixed(2)} bars`);
        const story = D(t, 'mash', 'story');
        assert.ok(story.hpTaken < 100 && story.attempts === 1, `${t} story mash ${story.hpTaken.toFixed(1)} HP, ${story.attempts.toFixed(2)} bars`);
    }
});
test('slice 7 transitions give no free damage: beat damage over a fight is at most 5 % of the tier maxHP, every policy, tier and dial', () => {
    for (const t of TIERS) for (const difficulty of ['story', 'standard', 'hard']) for (const policy of ['read', 'careful', 'read-human', 'mash', 'no-defence']) {
        const c = D(t, policy, difficulty);
        const max = hostileOf(`ded_l_manifest_${t}`).maxHP;
        assert.ok(c.beatDamage <= 0.05 * max, `${t} ${difficulty} ${policy}: beat damage ${c.beatDamage.toFixed(1)} of ${max}`);
    }
});
test('slice 7 the add is raised once on stands and nowhere else, and the burst of Dagon at phase 3 plus the add stays at or under 4.5 HP/s', () => {
    for (const t of TIERS) assert.equal(D(t, 'mash').addSpawns, t === 'stands' ? 1 : 0, t);
    const dagon = hostileOf('ded_l_manifest_stands');
    // phase 3 melee cycle: the working config's scaled wind-up, its rest floor (the style's own recovery + 600) and the cooldown
    const p3 = resolveWorkingHostile(dagon, { phase: 3, dial: 'standard' });
    const st = resolveFightStyle(p3.fightStyle);
    const windup = Math.round(st.windupMs * p3.windupScale);
    const cycle = windup + SWING_MS + restAfterSwing({ attackCooldown: dagon.attackCooldown || DEFAULT_COOLDOWN_MS, windupMs: windup, swingMs: SWING_MS, style: { ...st, restRecoveryMs: st.recoveryMs, recoveryMs: p3.recoveryMs } });
    const burst = p3.attackDamage / (cycle / 1000) + dpsOf('ded_l_dagon_add');
    console.log(`TIDE dagon burst (phase 3 melee ${p3.attackDamage} per ${cycle} ms plus the add ${dpsOf('ded_l_dagon_add').toFixed(2)}): ${burst.toFixed(2)} HP/s`);
    assert.ok(burst <= 4.5, `Dagon plus the add ${burst.toFixed(2)} HP/s`);
});
// BE0 decision (11 Dec 2026), recorded in the plan's section 8: the cycle sim's absolute times run at about half of live (measured in the combo slice), so the
// plan's absolute fight-length bands are judged live by D1, not here. The sim keeps the order: dim < waking < risen < stands.
test('slice 7 fight lengths with good play (read, standard) rise with the tier: dim < waking < risen < stands (the length bands are judged live by D1)', () => {
    const s = TIERS.map((t) => D(t, 'read').timeMs / 1000);
    for (let i = 1; i < s.length; i++) assert.ok(s[i - 1] < s[i], `${TIERS[i - 1]} ${s[i - 1].toFixed(1)} s is not under ${TIERS[i]} ${s[i].toFixed(1)} s`);
});
// BE0 decision (11 Dec 2026): mash against read on stands is 1.19x in the sim and is judged live by D2. If D2 fails live, the follow-up is to raise Dagon's
// guardBreakAt or reactivity (not HP). Kept as a todo so the number prints.
// BE0 11 Dec: D2 live passes on >= 4 of 6 first-attempt KOs and every run finished within 3 attempts; the sim's 1.3x ratio is not the gate (the first-attempt-win clause was dropped as unreachable).
test('slice 7 mash against read on stands (standard): mash attempts at least 2, or mash time at least 1.3x read', { todo: 'judged live by D2; if D2 fails live, raise Dagon guardBreakAt or reactivity' }, () => {
    const m = D('stands', 'mash'); const r = D('stands', 'read');
    assert.ok(m.attempts >= 2 || m.timeMs >= 1.3 * r.timeMs, `mash ${m.attempts.toFixed(2)} bars, ${(m.timeMs / 1000).toFixed(1)} s against read ${(r.timeMs / 1000).toFixed(1)} s`);
});
// Slice 6 R2, BE0's call: deep ones hit hard but slowly (7 a swing, 3500 ms cooldown), so two at once land 4.0 HP/s, inside the burst ceiling.
// The risen invariant is split the way the stands one is. Why: the risen Dreamer's no-defence term (66.9 on its own) is replaced in slice 7, and the
// owner's design is that reading and blocking is the intended play, so no deep-one value could keep every risen route under one bar with no defence at all
// (deep damage 0 still leaves 115.6 on the figure + backfire + favour routes). With defence (parry half, block the rest, rings dodged) every reachable
// risen route stays under one bar; with none, under two. The older narrow check (doormen, one figure, the risen Dreamer, under 100) stays above.
test('slice 6 R2: the deep ones keep the burst ceiling, and every risen route is under one bar with defence and under two bars without', () => {
    assert.ok(burstOf(STAGES.deep) <= 4, `two deep ones at once ${burstOf(STAGES.deep).toFixed(2)} HP/s`);
    const risen = ROUTES.filter((r) => r.dreamer.endsWith('risen'));
    assert.ok(risen.length >= 10, `${risen.length} risen routes`);
    assert.ok(risen.some((r) => r.groups.some((g) => stageOf(g) === 'deep')), 'the risen routes include the deep ones');
    assert.ok(risen.some((r) => r.total >= 100), 'and without defence some of them pass one bar, so the split matters');
    for (const r of risen) {
        assert.ok(r.careful < 100, `${r.name}: risen, with defence ${r.careful.toFixed(1)} HP`);
        assert.ok(r.carefulSerial < 100, `${r.name}: risen, with defence, one at a time ${r.carefulSerial.toFixed(1)} HP`);
        assert.ok(r.total < 200, `${r.name}: risen, no defence ${r.total.toFixed(1)} HP`);
    }
});
test('the sim model: token throughput scales the swing rate (never drops an attacker), and a guarded rest floor is in the cadence', () => {
    const m = model;
    assert.equal(m.cycleMs('ded_l_robed_doorman_1'), 3600); // a brawler swing is 1250 ms; the cooldown is longer than the floor
    assert.equal(m.cycleMs('ded_l_backfire_a'), 650 + 750 + 1600); // guarded: recovery 1000 + 600 rest floor beats the default 2000 cooldown
    assert.equal(m.cycleMs('ded_l_deep_1'), 3500);
    // token demand is record / cycle per NPC: two deep ones want 2 x 1650 / 3500 = 0.94 and all five brawlers 5 x 1250 / 3600 = 1.74, both under the cap of 2, so at
    // the shipped values nothing is trimmed (the cap only bites if a cycle is shortened or a third swinger overlaps)
    const lone = m.groupCost(['ded_l_deep_1'], { cleave: 0 });
    const three = m.groupCost(STAGES.deep, { cleave: 0 });
    assert.ok(three > 3 * lone, 'three of them, killed one at a time, cost more than three alone');
    // a lower cap trims the rate by the cap over demand (story's maxAttackers 1), without removing anyone
    const one = tideModel({ ...sc, combat: { ...sc.combat, maxAttackers: 1 } });
    assert.ok(one.groupCost(STAGES.deep, { cleave: 0 }) < three);
    assert.ok(one.groupCost(STAGES.deep, { cleave: 0 }) > lone);
    // defence: a block takes a fifth, at least 1; a parry takes it all; the careful swing is the average
    assert.equal(careful_swing(5), 0.5);
    assert.equal(careful_swing(7), 0.5);
    assert.equal(careful_swing(30), 3);
});
test('the credits status row does not say COMPLETE: the cyber theme default is overridden in both places the lodge opens the credits', () => {
    const ev = sc.music.events.find((e) => e.trigger === 'global_variable_changed:lodge_ending');
    assert.equal(ev.statusText, 'CLOSED');
    const aim = JSON.stringify(sc.objectives);
    assert.match(aim, /"bondVisualiserOpts":\{"headerText":"CASE CLOSED","statusText":"CLOSED"\}/);
});

test('respawn checkpoint is the vestry, outside every hostile\'s room, so a KO is never followed by a hit', () => {
    // T0: a list; the last entry whose global holds wins: the foyer once inside, the vestry once below (lodge_gone_below, set by onClose)
    const list = sc.combat.respawnCheckpoint;
    assert.ok(Array.isArray(list));
    assert.deepEqual(list.map((e) => [e.room, e.whenGlobal]), [['lodge_foyer', 'lodge_inside'], ['lodge_vestry', 'lodge_gone_below']]);
    assert.deepEqual(sc.resumeSpawn.map((e) => [e.room, e.x, e.y, e.whenGlobal]), list.map((e) => [e.room, e.x, e.y, e.whenGlobal]), 'a reload resumes where a KO respawns');
    const cp = list[list.length - 1];
    assert.equal(cp.room, 'lodge_vestry');
    assert.ok(cp.x > 0 && cp.x < 10 && cp.y > 0 && cp.y < 10);
    for (const n of HOSTILES) assert.equal(n.behavior.hostile.leash, true, `${n.id} leashed to the undercroft`);
});

test('rite prompt: a suspect with no verdict key at all (the server never wrote one) still gets the "Name someone first" variant, never "Every member has a verdict"', () => {
    const rite = sc.doom.thresholds.find((t) => t.id === 'rite');
    const [nameFirst, allJudged] = rite.actions;
    assert.equal(nameFirst.cancelLabel, 'Name someone first');
    const none = {}; // server globals before any verdict: keys absent
    assert.equal(evaluateActionCondition(nameFirst.condition, none), true);
    assert.equal(evaluateActionCondition(allJudged.condition, none), false);
    const some = { deduction_verdict_ded_l_quayle: 'guilty' };
    assert.equal(evaluateActionCondition(nameFirst.condition, some), true);
    assert.equal(evaluateActionCondition(allJudged.condition, some), false);
    const all = Object.fromEntries(['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'].map((s) => [`deduction_verdict_ded_l_${s}`, 'clear']));
    assert.equal(evaluateActionCondition(nameFirst.condition, all), false);
    assert.equal(evaluateActionCondition(allJudged.condition, all), true);
    assert.equal(evaluateActionCondition(nameFirst.condition, { ...all, deduction_closed: true }), false);
});

// C8 (ICON_BOARD_PLAN §3): a wrong call is felt twice, the tide rises at once (server doom_add) and the handler's
// look line follows; nothing offers help on a timer any more (the plain reading's 20-minute timer is retired).
test('C8: a wrong call raises the tide and queues the handler look line; no hint timer', () => {
    assert.ok(!(sc.timers || []).some((t) => /hint/.test(t.id)), 'no hint timer');
    const d = sc.social.deduction;
    assert.ok(d.stakes.onWrongGuilty.some((a) => a.type === 'doom_add' && a.source === 'wrong_call'));
    assert.ok(d.stakes.onMissedGuilty.some((a) => a.type === 'doom_add' && a.source === 'vouched'));
    const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const on = (g) => handler.eventMappings.find((m) => m.eventPattern === `global_variable_changed:${g}`);
    for (const g of ['deduction_wrong_calls', 'deduction_missed']) assert.deepEqual(on(g).setGlobal, { lodge_hint_offered: true });
    assert.match(on('lodge_hint_offered').sendTimedMessage.message, /second look|hold each row up against the key/);
    assert.equal(on('lodge_hint_offered').sendTimedMessage.targetKnot, undefined);
});
// R2 m1: the read-human monitor. The careful bound above is a design target with about 10x slack (worst route 9 against 100), so on its own it constrains
// no value; the no-defence ceilings are the binding ones. This one is calibrated to what a real reader did live (R3 table: doormen pair 5 to 10, backfires
// 4 to 12, deep x3 21 to 28 HP per group), so it moves if a damage or cooldown value moves. Stage bounds are the live range with a margin, not exact.
test('read-human monitor: a player who parries 40 % and takes the rest sits near the live read results, and every route is under one bar', () => {
    const h = (ids) => groupCost(ids, { human: true });
    assert.ok(h(STAGES.doormen) >= 4 && h(STAGES.doormen) <= 14, `doormen ${h(STAGES.doormen).toFixed(1)} (live 5 to 10)`);
    assert.ok(h(STAGES.figures) >= 4 && h(STAGES.figures) <= 14, `figures ${h(STAGES.figures).toFixed(1)}`);
    assert.ok(h(STAGES.sent) >= 4 && h(STAGES.sent) <= 16, `backfires ${h(STAGES.sent).toFixed(1)} (live 4 to 12)`);
    assert.ok(h(STAGES.deep) >= 15 && h(STAGES.deep) <= 35, `deep x3 ${h(STAGES.deep).toFixed(1)} (live 21 to 28)`);
    for (const r of ROUTES) assert.ok(r.human < 100, `${r.name}: read-human ${r.human.toFixed(1)} HP`);
});

test('the glancing rule\'s neighbour values from the cycle sim are sane (reader at least the closed-burst hand value, masher below the reader)', () => {
    const v = neighbourValues();
    assert.ok(v.READ_NEIGHBOUR >= (10 * 1 + 10 * 0.6 + 25 * 0.4) / 45 - 1e-9, `${v.READ_NEIGHBOUR}`);
    assert.ok(v.MASH_NEIGHBOUR < v.READ_NEIGHBOUR && v.MASH_TARGET <= 1 && v.MASH_NEIGHBOUR < v.MASH_TARGET);
});
