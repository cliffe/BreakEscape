// L6 "Tide" lodge simulator (EH_LODGE_PLAN 10.1, checklist row 18, DOOM_BAR_DESIGN DB-I).
// Reads the lodge's own `doom` block and outcome lists, runs the real doom model (doom-model.js) through each
// row of 10.1's tide table, including the two close rows, with R2-m8's fall (a right vouch: -3).
// Calls are applied rises first by default (the highest peak, so the marks a run can cross are the most it can),
// and a row can say `fallsFirst` to run the other order (the lowest peak: a mark a run might never reach). Drift is
// counted first. An outcome-list doom_add runs only if its condition holds when it runs; at the close the case is
// closed, so every guarded list is skipped. The tide's opening level is the owner-provisional START below (L6 R1 M5):
// change it in the scenario's one `doom_start` value, then here, and re-read the plan's 10.1 table (a test checks it).
// Run with: bin/test-js test/js/lodge-tide-sim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { freshState, levelOf, driftOf, applySource, tick, readout } from '../../public/break_escape/js/systems/doom-model.js';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';
import { resolveObjectField } from '../../public/break_escape/js/utils/conditional-text.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
// The ERB is read as the game builds it: comments dropped, the one `doom_start` local filled in (L6 R1 M5).
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8').replace(/<%#[\s\S]*?%>/g, '');
const startLocal = erb.match(/<%\s*doom_start\s*=\s*(\d+)\s*%>/);
const raw = erb.replace(/<%\s*doom_start\s*=\s*\d+\s*%>/, '').replace(/<%=\s*doom_start\s*%>/g, startLocal[1]);
assert.ok(!/<%/.test(raw), 'no other ERB in the lodge scenario: the sim reads it as JSON');
const sc = JSON.parse(raw);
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
const TIER_ROWS = [
    ['solved', 'globalVars.deduction_solved === true'],
    ['waking', 'globalVars.deduction_solved !== true && globalVars.doom_threshold_robes !== true'],
    ['risen', 'globalVars.deduction_solved !== true && globalVars.doom_threshold_robes === true && globalVars.doom_threshold_rite !== true'],
    ['stands', 'globalVars.doom_threshold_rite === true'],
];
const tiersOf = (globals, rows = TIER_ROWS) => rows.filter(([, c]) => evaluateActionCondition(c, globals)).map(([name]) => name);

// ---- the table (10.1, re-run with the right-vouch fall of -3) -----------------------------------------------
// Cast: cultists Quayle and Oduya; innocents Menon, Wrona and Hargreaves. A right call is `right_guilty`
// (a cultist named, +1) or `right_clear` (an innocent vouched for, -3); a wrong one is `wrong_guilty`
// (an innocent named, +27) or `missed_guilty` (a cultist vouched for, +27). Unnamed members are graded at the close.
const RG = 'right_guilty', RC = 'right_clear', WG = 'wrong_guilty', MG = 'missed_guilty';
const rows = [
    { name: 'Careful (13.4): 2 named, 3 vouched, 40 min', min: 40, calls: [RG, RG, RC, RC, RC], level: START + 2 - 9 + 10, crossed: [], tier: 'solved' },
    { name: 'Careful, slow, Kwame pressed', min: 60, calls: [RG, RG, RC, RC, RC], word: true, level: START + 2 - 9 + 12 + 3, crossed: [], tier: 'solved' },
    { name: 'Fast (13.1): cultists named, three unnamed', min: 20, calls: [RG, RG], unnamed: [RC, RC, RC], level: START + 2 + 5, crossed: [], tier: 'solved' },
    { name: 'One mistake among right calls: 1 wrong, 4 right', min: 45, calls: [WG, RG, RG, RC, RC], level: START + 27 + 2 - 6 + 11, crossed: ['stirs'], tier: 'waking' },
    { name: 'One mistake, worst case: 1 wrong, 4 right, word_out', min: 60, calls: [WG, RG, RG, RC, RC], word: true, level: START + 27 + 2 - 6 + 12 + 3, crossed: ['stirs'], tier: 'waking' },
    { name: 'One mistake, the only call at minute 3: it stirs at once (M5)', min: 3, calls: [WG], level: 50, crossed: ['stirs'], tier: 'waking' },
    { name: 'The owner-facing claim: 1 vouched cultist, 1 named, 3 innocents vouched, 40 min', min: 40, calls: [MG, RG, RC, RC, RC], level: START + 27 + 1 - 9 + 10, crossed: ['stirs'], tier: 'waking' },
    { name: 'One mistake, falls first: vouched three innocents before the wrong call (never stirs)', calls: [WG, RC, RC, RC], fallsFirst: true, level: START - 9 + 27, crossed: [], tier: 'waking' },
    { name: 'Recovering (13.3): 1 wrong, 2 right, two unnamed innocents', min: 30, calls: [WG, RG, RG], unnamed: [RC, RC], level: START + 27 + 2 + 7, crossed: ['stirs'], tier: 'waking' },
    { name: 'Unnamed cultist: 1 right, four unnamed incl. Oduya', min: 20, calls: [RG], unnamed: [MG, RC, RC, RC], level: START + 1 + 5, crossed: [], tier: 'waking' },
    { name: 'Two mistakes, at once', min: 2, calls: [WG, WG], level: START + 54, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Hasty (13.5): 2 wrong, 1 right, Oduya and Hargreaves unnamed', min: 10, calls: [WG, WG, RG], unnamed: [MG, RC], level: START + 54 + 1 + 2, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'A vouch and a wrong call: 1 vouched cultist, 1 wrong, 3 right', min: 30, calls: [MG, WG, RG, RC, RC], level: START + 54 + 1 - 6 + 7, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Two mistakes, worst case: 2 wrong, 2 named, word_out, third innocent unnamed', min: 60, calls: [WG, WG, RG, RG], word: true, unnamed: [RC], level: START + 54 + 2 + 12 + 3, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Two mistakes, worst case with a clear: 2 wrong, 2 named, 1 vouched, word_out', min: 60, calls: [WG, WG, RG, RG, RC], word: true, level: START + 54 + 2 - 3 + 12 + 3, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Two mistakes, then three innocents vouched: the fall leaves the robes latched (Decision 3)', calls: [WG, WG, RC], level: START + 54 - 3, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Three mistakes, falls first: two innocents vouched, then the rises: 98, the rite never offered', calls: [MG, MG, WG, RC, RC], fallsFirst: true, level: START - 6 + 81, crossed: ['stirs', 'robes'], tier: 'risen' },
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
        assert.deepEqual(run.lines, ['stirs', 'robes']);
        if (order[0] === WG) assert.deepEqual(steps, [50, 77, 100, 100, 100]);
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
const range = (m, f = () => true) => { const l = all.filter((r) => r.mistakes === m && !r.fallsFirst && f(r)).map((r) => r.level); return [Math.min(...l), Math.max(...l)]; };

test('no mistakes never reaches a mark (at most 23 + 2 + 12 + 3 = 40)', () => {
    assert.equal(range(0)[1], 40);
    assert.ok(all.filter((r) => r.mistakes === 0).every((r) => r.crossed.length === 0), 'in either order');
});
test('one mistake stirs and never reaches the robes (rises first: at most 23 + 27 + 2 + 12 + 3 = 67)', () => {
    assert.equal(range(1)[1], START + 27 + 2 + 12 + 3);
    assert.ok(range(1)[1] < 70);
    assert.ok(all.filter((r) => r.mistakes === 1 && !r.fallsFirst).every((r) => r.crossed.join() === 'stirs'), 'rises first, a lone mistake always stirs (M5)');
    assert.ok(all.filter((r) => r.mistakes === 1).every((r) => !r.crossed.includes('robes')));
});
test('two mistakes bring the robes and never reach the rite on their own', () => {
    assert.equal(range(2)[1], 94);
    assert.ok(range(2)[1] < 100);
    assert.ok(all.filter((r) => r.mistakes === 2 && !r.fallsFirst).every((r) => r.crossed.includes('robes') && !r.crossed.includes('rite')));
});
test('two mistakes at zero drift can sit under the robes line after the falls (both cultists vouched, all three innocents cleared: 68), the robes still latched', () => {
    const r = all.filter((x) => x.mistakes === 2 && x.min === 0 && !x.word && !x.fallsFirst).sort((a, b) => a.level - b.level)[0];
    assert.equal(r.level, 68);
    assert.ok(r.crossed.includes('robes'));
});
test('three mistakes with the other members cleared can end at 94 (the rises clamp at 100 first) or, falls first, never offer the rite (98)', () => {
    assert.equal(range(3, (r) => r.min === 0 && !r.word)[0], 94);
    const fa = all.filter((r) => r.mistakes === 3 && r.fallsFirst && r.min === 0 && !r.word);
    assert.ok(fa.some((r) => !r.crossed.includes('rite')), 'three mistakes on a falls-first order never reach the rite');
});
test('three wrong calls always reach the rite', () => {
    assert.ok(all.filter((r) => r.calls.filter((k) => k === WG).length === 3 && !r.fallsFirst).every((r) => r.level >= 94 && r.crossed.includes('rite')));
});

// ---- 10.2's manifestation rows (the review's Decision 3: rows 2 to 4 key on the latches) ---------------------------
test('manifestation tiers: exactly one row matches every reachable run; a solved case never latches the robes', () => {
    // L7's own rows when they exist, else the plan's, so this test follows the data once the finale lands
    const onClose = (stakes.onClose || []).filter((a) => typeof a.condition === 'string' && /deduction_solved|doom_threshold_rite/.test(a.condition) && !/deduction_missed/.test(a.condition));
    const rowsUnderTest = onClose.length >= 4 ? onClose.map((a) => [a.id || a.condition, a.condition]) : TIER_ROWS;
    for (const r of all) {
        assert.equal(tiersOf(r.globals, rowsUnderTest).length, 1, `${r.calls.join()} min ${r.min} falls ${r.fallsFirst}: level ${r.level}`);
        if (r.globals.deduction_solved) assert.ok(!r.crossed.includes('robes'), 'a solved case cannot latch the robes (at most 40)');
        if (r.crossed.includes('rite')) assert.ok(r.crossed.includes('robes'));
    }
});

// ---- the board reads the bar -------------------------------------------------------------------------------
test('the brass board and the HUD readout agree at every level', () => {
    const board = sc.rooms.lodge_foyer.objects.find((o) => o.id === 'lodge_tide_board');
    const feet = (level) => {
        // The game resolves text with resolveObjectField (conditional-text.js), not evaluateActionCondition
        const text = resolveObjectField(board, 'text', null, { doom_level: level });
        return Number(text.match(/Undercroft:? (\d) ft|Undercroft, (\d) ft/)[1]);
    };
    const lowest = Math.min(...all.map((x) => x.level));
    assert.equal(lowest, START - 9, 'the lowest reachable level is 23 - 9 = 14 (1 ft)');
    for (let level = lowest; level <= 100; level++) {
        assert.equal(`${feet(level)} ft`, readout(doom.display, level, doom.max), `level ${level}`);
        const obs = resolveObjectField(board, 'observations', null, { doom_level: level });
        assert.match(obs, new RegExp(`Undercroft, ${feet(level)} ft`));
    }
    assert.equal(readout(doom.display, START, 100), '1 ft', 'the night starts at slack water');
});

// ---- checklist 18 and 20, and the schema-adjacent rules ----------------------------------------------------
test('checklist 18: every outcome doom_add, the vouched line, the rite confirm and every mark line carry the close guard', () => {
    const adds = doomAdds(stakes);
    assert.deepEqual(adds.map((a) => a.source).sort(), ['right_call', 'right_clear', 'vouched', 'wrong_call']);
    for (const a of adds) assert.equal(a.condition, GUARD, a.source);
    for (const list of LISTS) for (const a of stakes[list]) assert.equal(a.condition, GUARD, `${list} ${a.type}`);
    for (const t of doom.thresholds) for (const a of t.actions) {
        assert.equal(a.condition, GUARD, `${t.id} ${a.type}`);
        assert.ok(a.type === 'hint' || a.type === 'confirm_action', `${t.id}: lines are hints, never toasts`);
        assert.equal(t.toast, undefined, `${t.id}: a toast cannot carry a condition`);
    }
    const rite = doom.thresholds.find((t) => t.id === 'rite').actions[0];
    assert.equal(rite.cancelLabel, 'Not yet');
    assert.deepEqual(rite.onConfirm, [{ type: 'verdict_close' }]);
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
    walk(sc, (o) => {
        if (typeof o.condition === 'string' && /doom_threshold_/.test(o.condition) && !o.condition.includes(GUARD)) bare.push(o.condition);
    }, 'onClose');
    assert.deepEqual(bare, []);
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
        { wrong_call: 27, vouched: 27, right_call: 1, right_clear: -3, word_out: 3 });
    assert.deepEqual(serverOnly, ['right_call', 'right_clear', 'vouched', 'wrong_call']);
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
