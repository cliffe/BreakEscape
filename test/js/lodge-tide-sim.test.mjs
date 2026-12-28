// Lodge tide simulator for the PQ model (plans/PQ_S7_PLAN.md section 4). The old table (right/wrong calls, onClose
// manifestation rows, staged finale, per-stage Dreamer fights) went with the fixed solution; this file reads the lodge's
// own `doom` block and runs the real doom model (doom-model.js) over the pq sources:
//   revealed_<s> +20 (you helped a cultist), helped_<s> -8 (you helped an innocent), beat_<s> -12 (you beat a cultist),
//   wronged_<s> +25 (a wrong knock-out), lost_fight +5 up to three times (+15), caught -4 up to twice (a member proved
//   before the fight), seen_fight +3 up to three times (a fight or shot a bystander saw).
// Marks: stirs 50, robes 70, rite 100 (the rite offer). Run with: node test/js/lodge-tide-sim.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { freshState, levelOf, applySource, tick } from '../../public/break_escape/js/systems/doom-model.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const doom = sc.doom;
const SUSPECTS = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];

const config = {
    start: doom.start, max: doom.max,
    drift: { perMinute: doom.drift.perMinute, until: doom.drift.until, from: doom.drift.from, fromDefault: sc.globalVariables[doom.drift.from] },
    sources: Object.fromEntries(Object.entries(doom.sources).map(([id, s]) => [id, { amount: s.amount, repeat: s.repeat || 1, reason: s.reason, quiet: s.toast === false }])),
    thresholds: doom.thresholds.map((t) => [t.id, t.at]),
    serverOnly: [],
};
const MARKS = Object.fromEntries(doom.thresholds.map((t) => [t.id, t.at]));
const START = doom.start;

function newRun() { return { state: freshState(), globals: { ...sc.globalVariables }, crossed: [] }; }
const level = (run) => levelOf(config, run.state);
function apply(run, source, n) {
    const res = applySource(config, run.state, source, n);
    run.crossed.push(...(res.newlyCrossed || []));
    return res;
}
function minutes(run, n) {
    run.globals.lodge_evening_started = true;
    let t = 1000;
    run.crossed.push(...tick(config, run.state, t, { globals: run.globals }).newlyCrossed);
    for (let i = 0; i < n; i++) { t += 60000; run.crossed.push(...tick(config, run.state, t, { globals: run.globals }).newlyCrossed); }
}
// Play helped cultists, helped innocents, beaten cultists, wrong knock-outs, lost fights, early catches and seen fights.
function play({ revealed = 0, helped = 0, beaten = 0, wrong = 0, lost = 0, caught = 0, seen = 0, min = 0, order = ['revealed', 'wrong', 'lost', 'seen', 'helped', 'beaten', 'caught'] }) {
    const run = newRun();
    if (min) minutes(run, min);
    const counts = { revealed, helped, beaten, wrong, lost, caught, seen };
    const name = { revealed: 'revealed_ded_l_', helped: 'helped_ded_l_', beaten: 'beat_ded_l_', wrong: 'wronged_ded_l_' };
    let i = 0, lostSends = 0, seenSends = 0;
    for (const kind of order) for (let k = 0; k < counts[kind]; k++) {
        if (kind === 'lost') apply(run, 'lost_fight', ++lostSends);
        else if (kind === 'seen') apply(run, 'seen_fight', ++seenSends);
        else if (kind === 'caught') apply(run, 'caught'); // server-run: no send count
        else apply(run, name[kind] + SUSPECTS[i++ % SUSPECTS.length], 1);
    }
    return run;
}

test('the doom block is the pq one: start, marks, drift, and one set of four sources per suspect with the same amounts', () => {
    assert.equal(START, 23);
    assert.deepEqual(MARKS, { stirs: 50, robes: 70, rite: 100 });
    assert.equal(doom.max, 100);
    assert.equal(doom.drift.until, 35, 'drift stops below the first mark');
    for (const s of SUSPECTS) {
        const a = (p) => doom.sources[`${p}_ded_l_${s}`]?.amount;
        assert.deepEqual([a('revealed'), a('helped'), a('beat'), a('wronged')], [20, -8, -12, 25], s);
    }
    assert.deepEqual({ amount: doom.sources.lost_fight.amount, repeat: doom.sources.lost_fight.repeat }, { amount: 5, repeat: 3 });
    const tuple = (id) => [doom.sources[id]?.amount, doom.sources[id]?.repeat];
    assert.deepEqual(tuple('caught'), [-4, 2]);
    assert.deepEqual(tuple('seen_fight'), [3, 3]);
    assert.equal(doom.witness.source, 'seen_fight');
    assert.equal(sc.social.deduction.topicClues.earlyCatch.doomSource, 'caught');
});

test('the old doom sources are gone: no wrong_call, vouched, right_call, right_clear or word_out', () => {
    for (const old of ['wrong_call', 'vouched', 'right_call', 'right_clear', 'word_out']) assert.equal(doom.sources[old], undefined, old);
});

test('no cultist helped, nothing wrong: the tide stays under the first mark however long the player takes (drift stops at 35)', () => {
    for (const min of [0, 45, 120, 600]) {
        const run = play({ helped: 3, beaten: 2, min });
        assert.ok(level(run) < MARKS.stirs, `${min} min: ${level(run)}`);
        assert.deepEqual(run.crossed, []);
    }
    const idle = play({ min: 600 });
    assert.equal(level(idle), 35, 'drift alone ends at 35');
});

test('one helped cultist: +20 puts a careful run at 43 and never stirs it; the circle is still beaten for -12', () => {
    const run = play({ revealed: 1 });
    assert.equal(level(run), START + 20);
    assert.deepEqual(run.crossed, []);
    const beaten = play({ revealed: 1, beaten: 1 });
    assert.equal(level(beaten), START + 20 - 12);
});

test('two helped cultists land on 63: past stirs (50), under the robes (70)', () => {
    const run = play({ revealed: 2 });
    assert.equal(level(run), 63);
    assert.ok(run.crossed.includes('stirs'));
    assert.ok(!run.crossed.includes('robes'));
});

test('wrong knock-outs: one sits at 48 (under stirs), two reach 73 (robes), three reach 98, four clamp at 100 and cross the rite', () => {
    assert.equal(level(play({ wrong: 1 })), START + 25);
    assert.deepEqual(play({ wrong: 1 }).crossed, []);
    const two = play({ wrong: 2 });
    assert.equal(level(two), START + 50);
    assert.ok(two.crossed.includes('robes'));
    const three = play({ wrong: 3 });
    assert.equal(level(three), START + 75);
    assert.ok(!three.crossed.includes('rite'));
    const four = play({ wrong: 4 });
    assert.equal(level(four), 100);
    assert.ok(four.crossed.includes('rite'));
});

test('0, 1 and 2 helped cultists against 0, 1 and 2 wrong knock-outs: the tier each run lands in', () => {
    const tierOf = (run) => (run.crossed.includes('rite') ? 'rite' : run.crossed.includes('robes') ? 'robes' : run.crossed.includes('stirs') ? 'stirs' : 'calm');
    const expected = {
        '0,0': 'calm', '0,1': 'calm', '0,2': 'robes',   // 23, 48, 73
        '1,0': 'calm', '1,1': 'stirs', '1,2': 'robes',   // 43, 68, 93
        '2,0': 'stirs', '2,1': 'robes', '2,2': 'rite',   // 63, 88, 100 (113 clamped)
    };
    for (let h = 0; h <= 2; h++) for (let w = 0; w <= 2; w++) {
        assert.equal(tierOf(play({ revealed: h, wrong: w })), expected[`${h},${w}`], `${h} helped, ${w} wrong`);
    }
});

test('lost fights are capped at three: +15 in all, however often the player loses', () => {
    const one = play({ lost: 1 });
    assert.equal(level(one), START + 5);
    const three = play({ lost: 3 });
    assert.equal(level(three), START + 15);
    const many = play({ lost: 10 });
    assert.equal(level(many), START + 15, 'a fourth loss adds nothing');
    assert.deepEqual(many.crossed, []);
});

test('worst reachable run: two cultists helped, two wrong knock-outs, three lost fights and three seen fights reaches the rite offer once, and the level clamps at 100', () => {
    const run = play({ revealed: 2, wrong: 2, lost: 3, seen: 3, min: 60 });
    assert.equal(level(run), 100);
    assert.equal(run.crossed.filter((c) => c === 'rite').length, 1, 'the rite is offered once');
    // the rite mark opens the rite (open_rite), and that is the only action on any mark
    assert.deepEqual(doom.thresholds.flatMap((t) => (t.actions || []).map((a) => `${t.id}:${a.type}`)), ['rite:open_rite']);
});

test('helping the honest and beating the circle push the tide back, and a fall never un-crosses a mark', () => {
    const run = play({ wrong: 2 });
    const before = level(run);
    assert.ok(run.crossed.includes('stirs'));
    apply(run, 'helped_ded_l_menon', 1);
    apply(run, 'beat_ded_l_quayle', 1);
    assert.equal(level(run), before - 8 - 12);
    assert.ok(run.state.crossed.includes('stirs'), 'the mark stays latched');
});

test('a source is applied once per (source, repeat): the same suspect cannot be revealed twice', () => {
    const run = newRun();
    apply(run, 'revealed_ded_l_quayle', 1);
    const second = apply(run, 'revealed_ded_l_quayle', 1);
    assert.equal(second.reason, 'done');
    assert.equal(level(run), START + 20);
});

test('server-only sources: the browser may send seen_fight and nothing else a list or route applies', () => {
    const clientWritable = (sc.triggers || []).flatMap((t) => (t.actions || []).filter((a) => a.type === 'doom_add').map((a) => a.source));
    assert.deepEqual(clientWritable, [], 'no client trigger adds to the tide');
    assert.equal(doom.witness.source, 'seen_fight');
});

test('early catch: -4 once per member proved, twice at most', () => {
    assert.equal(level(play({ caught: 1 })), START - 4);
    assert.equal(level(play({ caught: 3 })), START - 8, 'a third adds nothing');
});

test('seen fights are capped at three: +9 in all', () => {
    assert.equal(level(play({ seen: 1 })), START + 3);
    assert.equal(level(play({ seen: 10 })), START + 9);
});

// Whole nights, each with 45 minutes of drift first. "In the open" adds one seen_fight per fight.
const NIGHTS = [
    ['clean: two innocents helped, two cultists beaten', { helped: 2, beaten: 2 }, 0],
    ['one early catch: one beaten on proof, one innocent helped', { beaten: 1, caught: 1, helped: 1 }, 11],
    ['two mistakes: two wrong knock-outs', { wrong: 2 }, 85],
    ['two mistakes: two cultists helped', { revealed: 2 }, 75],
    ['two mistakes: one wrong knock-out, one cultist helped', { wrong: 1, revealed: 1 }, 80],
    ['two members fought in the open, both innocent', { wrong: 2, seen: 2 }, 91],
    ['two members fought in the open, both cultists', { beaten: 2, seen: 2 }, 17],
    ['two innocents fought in the open, two fights lost', { wrong: 2, seen: 2, lost: 2 }, 100],
    ['early catch, then two wrong knock-outs', { beaten: 1, caught: 1, wrong: 2, order: ['beaten', 'caught', 'wrong'] }, 69],
];

test('whole nights: where the tide ends', () => {
    const rows = NIGHTS.map(([night, events]) => {
        const run = play({ ...events, min: 45 });
        const mark = ['rite', 'robes', 'stirs'].find((m) => run.crossed.includes(m)) || 'none';
        return { night, tide: level(run), feet: (level(run) * doom.display.scale).toFixed(1), 'highest mark': mark };
    });
    console.table(rows);
    assert.deepEqual(rows.map((r) => r.tide), NIGHTS.map((n) => n[2]));
});
