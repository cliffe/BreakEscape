// L6 "Tide" lodge simulator (EH_LODGE_PLAN 10.1, checklist row 18, DOOM_BAR_DESIGN DB-I).
// Reads the lodge's own `doom` block and outcome lists, runs the real doom model (doom-model.js) through each
// row of 10.1's tide table, including the two close rows, with R2-m8's fall (a right vouch: -3).
// Calls are applied rises first, then falls, after the run's counted minutes of drift (the highest peak, so the
// marks a run can cross are the most it can). An outcome-list doom_add runs only if its condition holds when it
// runs; at the close the case is closed, so every guarded list is skipped.
// Run with: bin/test-js test/js/lodge-tide-sim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { freshState, levelOf, driftOf, applySource, tick, readout } from '../../public/break_escape/js/systems/doom-model.js';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const raw = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8').replace(/^<%#[\s\S]*?%>/, '');
const sc = JSON.parse(raw);
const doom = sc.doom;
const stakes = sc.social.deduction.stakes;
const LISTS = ['onRightGuilty', 'onWrongGuilty', 'onMissedGuilty', 'onRightClear'];
const GUARD = 'globalVars.deduction_closed !== true';

// ---- config, built as app/models/break_escape/doom.rb builds the memo ----------------------------------
function walk(v, fn) {
    if (Array.isArray(v)) v.forEach((x) => walk(x, fn));
    else if (v && typeof v === 'object') { fn(v); Object.values(v).forEach((x) => walk(x, fn)); }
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
function close(run) { run.globals.deduction_closed = true; }
// Run: counted minutes, named calls (rises first, then falls), word_out, then the close grades the unnamed.
function play({ min = 0, calls = [], word = false, unnamed = [], gapAfter = 0 }) {
    const run = newRun();
    if (min) minutes(run, min);
    [...calls].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).forEach((k) => outcome(run, k));
    if (word) wordOut(run);
    close(run);
    const atClose = levelOf(config, run.state);
    unnamed.forEach((k) => outcome(run, k)); // the close's disclosure grades them: guarded, so nothing runs
    run.atClose = atClose;
    run.level = levelOf(config, run.state);
    run.crossed = [...run.state.crossed];
    return run;
}
// The 10.2 manifestation rows as the plan writes them (L7 will read the scenario's onClose; the guard on the
// third row is this sim's finding: see the overlap test).
const tier = (level, solved, rite) => (rite ? 'stands' : solved ? 'solved' : level < 70 ? 'waking' : 'risen');

// ---- the table (10.1, re-run with the right-vouch fall of -3) -----------------------------------------------
// Cast: cultists Quayle and Oduya; innocents Menon, Wrona and Hargreaves. A right call is `right_guilty`
// (a cultist named, +1) or `right_clear` (an innocent vouched for, -3); a wrong one is `wrong_guilty`
// (an innocent named, +27) or `missed_guilty` (a cultist vouched for, +27). Unnamed members are graded at the close.
const RG = 'right_guilty', RC = 'right_clear', WG = 'wrong_guilty', MG = 'missed_guilty';
const rows = [
    { name: 'Careful (13.4): 2 named, 3 vouched, 40 min', min: 40, calls: [RG, RG, RC, RC, RC], level: 20 + 2 - 9 + 10, crossed: [], tier: 'solved' },
    { name: 'Careful, slow, Kwame pressed', min: 60, calls: [RG, RG, RC, RC, RC], word: true, level: 20 + 2 - 9 + 15 + 3, crossed: [], tier: 'solved' },
    { name: 'Fast (13.1): cultists named, three unnamed', min: 20, calls: [RG, RG], unnamed: [RC, RC, RC], level: 20 + 2 + 5, crossed: [], tier: 'solved' },
    { name: 'One mistake among right calls: 1 wrong, 4 right', min: 45, calls: [WG, RG, RG, RC, RC], level: 20 + 27 + 2 - 6 + 11, crossed: ['stirs'], tier: 'waking' },
    { name: 'One mistake, worst case: 1 wrong, 4 right, word_out', min: 60, calls: [WG, RG, RG, RC, RC], word: true, level: 20 + 27 + 2 - 6 + 15 + 3, crossed: ['stirs'], tier: 'waking' },
    { name: 'One mistake, the only call at minute 3', min: 3, calls: [WG], level: 47, crossed: [], tier: 'waking' },
    { name: 'Recovering (13.3): 1 wrong, 2 right, two unnamed innocents', min: 30, calls: [WG, RG, RG], unnamed: [RC, RC], level: 20 + 27 + 2 + 7, crossed: ['stirs'], tier: 'waking' },
    { name: 'Unnamed cultist: 1 right, four unnamed incl. Oduya', min: 20, calls: [RG], unnamed: [MG, RC, RC, RC], level: 20 + 1 + 5, crossed: [], tier: 'waking' },
    { name: 'Two mistakes, at once', min: 2, calls: [WG, WG], level: 20 + 54, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Hasty (13.5): 2 wrong, 1 right, Oduya and Hargreaves unnamed', min: 10, calls: [WG, WG, RG], unnamed: [MG, RC], level: 20 + 54 + 1 + 2, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'A vouch and a wrong call: 1 vouched cultist, 1 wrong, 3 right', min: 30, calls: [MG, WG, RG, RC, RC], level: 20 + 54 + 1 - 6 + 7, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Two mistakes, worst case: 2 wrong, 2 named, word_out, third innocent unnamed', min: 60, calls: [WG, WG, RG, RG], word: true, unnamed: [RC], level: 20 + 54 + 2 + 15 + 3, crossed: ['stirs', 'robes'], tier: 'risen' },
    { name: 'Two mistakes, worst case with a clear: 2 wrong, 2 named, 1 vouched, word_out', min: 60, calls: [WG, WG, RG, RG, RC], word: true, level: 20 + 54 + 2 - 3 + 15 + 3, crossed: ['stirs', 'robes'], tier: 'risen' },
];
for (const r of rows) {
    test(`tide table: ${r.name} -> ${r.level}`, () => {
        const run = play(r);
        assert.equal(run.level, r.level, 'level at Finish');
        assert.equal(run.atClose, r.level, 'the close and Finish add nothing');
        assert.deepEqual(run.crossed, r.crossed);
        assert.equal(tier(run.level, r.tier === 'solved', run.crossed.includes('rite')), r.tier);
        assert.equal(run.offers.length, 0);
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
    run.state.added = 78; run.state.crossed = ['stirs', 'robes']; sync(run, []);
    assert.equal(levelOf(config, run.state), 98);
    close(run);
    outcome(run, 'missed_guilty'); outcome(run, 'right_clear');
    assert.equal(levelOf(config, run.state), 98);
    assert.deepEqual([run.offers, run.lines], [[], []]);
    // Control: without the guard the cultist's list takes it to 100 and offers the rite.
    const ctl = newRun();
    ctl.state.added = 78; ctl.state.crossed = ['stirs', 'robes']; sync(ctl, []);
    sync(ctl, applySource(config, ctl.state, 'vouched').newlyCrossed);
    assert.equal(levelOf(config, ctl.state), 100);
    assert.deepEqual(ctl.offers, ['rite']);
});

test('close row, a mark crossed after the close latches its global but shows no line and no offer', () => {
    const run = newRun();
    run.state.added = 78; run.state.crossed = ['stirs', 'robes']; sync(run, []);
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
        if (order[0] === WG) assert.deepEqual(steps, [47, 74, 100, 100, 100]);
    });
}

test('three wrong, nothing else: 101 clamped to 100', () => {
    const run = play({ calls: [WG, WG, WG] });
    assert.equal(run.level, 100);
    assert.equal(run.state.recent.at(-1).level, 100);
    assert.equal(run.state.added, 80, 'no hidden reserve past the max');
});

test('a wrong call is never eaten by drift, and a fall is never lost to it', () => {
    const run = newRun(); minutes(run, 60);
    assert.equal(levelOf(config, run.state), 35, 'drift alone stops at until 35, below the first mark');
    outcome(run, WG);
    assert.equal(levelOf(config, run.state), 62);
    outcome(run, RC);
    assert.equal(levelOf(config, run.state), 59);
    assert.equal(driftOf(config, run.state), 15);
});

test('a fall never un-crosses a mark', () => {
    const run = newRun();
    outcome(run, WG); outcome(run, WG); outcome(run, RC);
    assert.equal(levelOf(config, run.state), 71);
    outcome(run, RC); outcome(run, RC);
    assert.equal(levelOf(config, run.state), 65);
    assert.deepEqual(run.state.crossed, ['stirs', 'robes']);
    assert.equal(run.globals.doom_threshold_robes, true);
});

// ---- exhaustive bounds (every assignment of outcomes, with and without word_out, drift 0 and 15) -----------
function allRuns() {
    const out = [];
    const kinds = { cultist: [RG, MG, null], innocent: [RC, WG, null] };
    for (let qo = 0; qo < 9; qo++) for (let mwh = 0; mwh < 27; mwh++) {
        const cu = [kinds.cultist[qo % 3], kinds.cultist[Math.floor(qo / 3)]];
        const inn = [kinds.innocent[mwh % 3], kinds.innocent[Math.floor(mwh / 3) % 3], kinds.innocent[Math.floor(mwh / 9)]];
        const calls = [...cu, ...inn].filter(Boolean);
        const mistakes = calls.filter((k) => k === WG || k === MG).length;
        for (const word of [false, true]) for (const min of [0, 60]) {
            out.push({ calls, mistakes, word, min, level: play({ min, calls, word }).level });
        }
    }
    return out;
}
const all = allRuns();
const range = (m, f = () => true) => { const l = all.filter((r) => r.mistakes === m && f(r)).map((r) => r.level); return [Math.min(...l), Math.max(...l)]; };

test('no mistakes never reaches a mark (at most 20 + 2 + 15 + 3 = 40)', () => {
    assert.deepEqual(range(0).map((x) => x), [range(0)[0], 40]);
    assert.ok(range(0)[1] < 50);
});
test('one mistake never reaches the robes (the worst case is 69 with falls ignored: 20 + 27 + 2 + 15 + 3 + 2 unnamed)', () => {
    assert.equal(range(1)[1], 20 + 27 + 2 + 15 + 3 + 0);
    assert.ok(range(1)[1] < 70);
});
test('two mistakes never reach the rite on their own', () => {
    assert.equal(range(2)[1], 94);
    assert.ok(range(2)[1] < 100);
});
test('two mistakes at zero drift can sit short of the robes (both cultists vouched, all three innocents cleared: 65; the -3 effect, reported)', () => {
    assert.equal(range(2, (r) => r.min === 0 && !r.word)[0], 65);
});
test('three mistakes with the other innocents cleared can sit below the rite until drift lands (94: the rises clamp at 100 first; 95 the other way round; reported)', () => {
    assert.equal(range(3, (r) => r.min === 0 && !r.word)[0], 94);
});
test('three wrong calls always reach the rite', () => {
    assert.ok(all.filter((r) => r.calls.filter((k) => k === WG).length === 3).every((r) => r.level === 100));
});

// ---- 10.2's manifestation rows, over a table of level and solved --------------------------------------------
test('manifestation tiers: exactly one row matches, bar the latched rite after a fall (a finding for L7)', () => {
    const rowsText = [
        (g) => g.deduction_solved === true,
        (g) => g.deduction_solved !== true && g.doom_level < 70,
        (g) => g.deduction_solved !== true && g.doom_level >= 70 && g.doom_level < 100,
        (g) => g.doom_threshold_rite === true,
    ];
    const overlaps = [];
    for (let level = 0; level <= 100; level++) for (const solved of [true, false]) for (const rite of [false, true]) {
        if (rite && level < 91) continue; // the rite is latched at 100 and a fall is at most 3 x 3 = 9
        if (solved && (level >= 100 || rite)) continue; // a solved case cannot reach 100 (at most 43)
        if (!rite && level >= 100) continue; // 100 latches the rite
        const g = { deduction_solved: solved, doom_level: level, doom_threshold_rite: rite };
        const hits = rowsText.filter((f) => f(g)).length;
        if (hits !== 1) overlaps.push([level, solved, rite, hits]);
    }
    assert.ok(overlaps.every(([, , rite, hits]) => rite && hits === 2), 'only the latched rite overlaps');
    assert.ok(overlaps.length > 0, 'the plan row 3 needs `&& globalVars.doom_threshold_rite !== true` (L7)');
    assert.ok(overlaps.every(([level]) => level >= 91 && level < 100));
});

// ---- the board reads the bar -------------------------------------------------------------------------------
test('the brass board and the HUD readout agree at every level', () => {
    const board = sc.rooms.lodge_foyer.objects.find((o) => o.id === 'lodge_tide_board');
    const feet = (level) => {
        const g = { doom_level: level };
        const hit = board.textVariants.find((v) => evaluateActionCondition(v.condition, g));
        return Number((hit ? hit.value : board.text).match(/Undercroft:? (\d) ft|Undercroft, (\d) ft/)[1]);
    };
    assert.ok(Math.min(...all.map((x) => x.level)) >= 11, 'the lowest reachable level is 20 - 9 = 11 (1 ft)');
    for (let level = 11; level <= 100; level++) {
        assert.equal(`${feet(level)} ft`, readout(doom.display, level, doom.max), `level ${level}`);
        const obs = board.observationVariants.find((v) => evaluateActionCondition(v.condition, { doom_level: level }));
        assert.match(obs ? obs.value : board.observations, new RegExp(`Undercroft, ${feet(level)} ft`));
    }
    assert.equal(readout(doom.display, 20, 100), '1 ft', 'the night starts at slack water');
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
    assert.deepEqual(marks.map((t) => t.where.id).sort(), ['robes', 'stirs']);
    for (const t of marks) assert.ok(String(t.condition).includes(GUARD), t.id);
    // And nothing anywhere else reads a mark's global without it (conditions in the scenario).
    const bare = [];
    walk(sc, (o) => {
        if (typeof o.condition === 'string' && /doom_threshold_/.test(o.condition) && !o.condition.includes(GUARD)) bare.push(o.condition);
    });
    assert.deepEqual(bare, []);
});

test('checklist 20 / DB18: each source is named in one kind of list only, and no ink tag names one', () => {
    const inStakes = new Set(doomAdds(stakes).map((a) => a.source));
    const inClient = new Set(doomAdds({ ...sc, social: { ...sc.social, deduction: {} } }).map((a) => a.source));
    assert.deepEqual([...inClient], ['word_out']);
    for (const s of inClient) assert.ok(!inStakes.has(s), s);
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
    assert.deepEqual([doom.start, doom.max], [20, 100]);
    assert.equal(sc.globalVariables.doom_level, 20);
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
