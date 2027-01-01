// eh_lodge office life, slice 1: the walkers' evening on the real needs engine (systems/npc-needs.js) over the
// rendered lodge, 20 minutes from room wake, under three needs seeds (test/js/fixtures/lodge-sim-world.mjs).
// Checks PLAN section 1 and 6 timing: first trip, trips and time at home, stays at home between trips, chains of
// trips, how many set off together and how many suspects are out for food at once. Prints the table it measured.
// Run with: node test/js/lodge-routine-sim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderLodge, simulate } from './fixtures/lodge-sim-world.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sc = renderLodge(root);
const SEEDS = ['scenario', 'eh_lodge', '7'];
const SUSPECTS = ['ded_l_wrona', 'ded_l_menon', 'ded_l_oduya', 'ded_l_hargreaves', 'ded_l_quayle'];
const WALKERS = [...SUSPECTS, 'ded_l_steward', 'ded_l_secretary', 'ded_l_barman', 'ded_l_eddie'];

const FIRST_TRIP_MAX_S = 120;
// Five setting off within 20 s may happen at most twice in the 20 minutes (each different set of five counts once,
// however many sliding windows hold it); six never (BE0, 31 Dec).
const MAX_STARTS_IN_20S = 5;
const MAX_FIVES_PER_RUN = 2;
const fivesIn20 = (r) => {
    const t = Object.values(r.per).flatMap((p) => p.leaves).sort((a, b) => a - b);
    let n = 0;
    for (let k = 0; k + 4 < t.length; k++) if (t[k + 4] - t[k] < 20000) n++;
    return n;
};
const MAX_SUSPECTS_OUT_FOR_FOOD = 2;
const MEDIAN_STAY_MIN_S = 40;
const LONGEST_CHAIN_MAX = 2;
const SUSPECT_TRIPS_MIN = 4;
const SUSPECT_AT_HOME_MIN_PCT = 45; // about half: the shorter online waits took one seed to 49%
const MENON_AT_HOME_PER_10_MIN_PCT = 45;
const NETMENDER_MEAN_GAP_MAX_S = 240;
// Shortest stay at home between two trips. The engine's needsMinHomeS holds it: the scenario sets 30 on the
// suspects, Gwen and Siobhan.
const SHORTEST_STAY_FLOOR_S = 30;

const runs = SEEDS.map((seed) => ({ seed, r: simulate(sc, { seed, suspects: SUSPECTS }) }));

test('prints the measured table', () => {
    // shared PC sign-ins (who, at what second), and each suspect's social media uses anywhere
    for (const { seed, r } of runs) {
        const social = r.log.filter((e) => e.ev === 'job_start' && e.need === 'social_media' && SUSPECTS.includes(e.npc));
        for (const pc of ['lodge_portal_pc', 'lodge_bar_pc', 'lodge_catalogue_pc']) {
            const uses = social.filter((e) => e.target === pc);
            const at = [0, ...uses.map((e) => e.t / 4), 1200];
            const longest = Math.round(Math.max(...at.slice(1).map((t, i) => t - at[i])));
            console.log(`#P ${seed} ${pc}: longest wait ${longest} s, users ${new Set(uses.map((e) => e.npc)).size}: ${uses.map((e) => `${e.npc.slice(6)}@${Math.round(e.t / 4)}`).join(' ')}`);
        }
        console.log(`#P ${seed} social uses: ${SUSPECTS.map((id) => `${id.slice(6)} ${social.filter((e) => e.npc === id).length}`).join(', ')}`);
    }
    for (const { seed, r } of runs) {
        console.log(`# seed ${seed}: most setting off in 20 s ${r.maxIn20}, most suspects out for food ${r.maxHungerOut}`);
        for (const [id, p] of Object.entries(r.per)) {
            console.log(`#   ${id.padEnd(17)} trips ${String(p.trips).padStart(2)}  first ${p.firstS}s  home ${p.atPostPct}%  `
                + `stay min ${p.minStayS}s median ${p.medianStayS}s  chain ${p.longestChain}  home room ${p.inHomeRoomPct}%`);
        }
    }
});

// needsDepartLimit (npc-needs-depart-limit.js) is read from window.gameScenario; the sim world hands the render over.
// Proof that it acts here: someone waits at their post in at least one seed (BE0, 31 Dec: count 4 in 20 s).
test('the lodge sets needsDepartLimit and the sim honours it (depart_wait in the log)', () => {
    assert.deepEqual(sc.needsDepartLimit, { count: 4, windowS: 20 });
    const waits = runs.reduce((n, { r }) => n + r.log.filter((e) => e.ev === 'depart_wait').length, 0);
    assert.ok(waits > 0, `depart_wait events ${waits}`);
});

test('first trip within two minutes of room wake, for every walker', () => {
    for (const { seed, r } of runs) for (const [id, p] of Object.entries(r.per)) {
        assert.ok(p.firstS !== null && p.firstS <= FIRST_TRIP_MAX_S, `${seed} ${id} first trip ${p.firstS}`);
    }
});

test(`no more than ${MAX_STARTS_IN_20S} set off in any 20 s (five at most ${MAX_FIVES_PER_RUN} times), and no more than ${MAX_SUSPECTS_OUT_FOR_FOOD} suspects out for food at once`, () => {
    for (const { seed, r } of runs) {
        assert.ok(r.maxIn20 <= MAX_STARTS_IN_20S, `${seed} starts in 20 s ${r.maxIn20}`);
        assert.ok(fivesIn20(r) <= MAX_FIVES_PER_RUN, `${seed} five setting off in 20 s ${fivesIn20(r)} times`);
        assert.ok(r.maxHungerOut <= MAX_SUSPECTS_OUT_FOR_FOOD, `${seed} out for food ${r.maxHungerOut}`);
    }
});

test('suspects: away at least four times, home about half the time, chains of two at most', () => {
    for (const { seed, r } of runs) for (const id of SUSPECTS) {
        const p = r.per[id];
        assert.ok(p, `${seed} ${id} walks`);
        assert.ok(p.trips >= SUSPECT_TRIPS_MIN, `${seed} ${id} trips ${p.trips}`);
        assert.ok(p.atPostPct >= SUSPECT_AT_HOME_MIN_PCT, `${seed} ${id} at home ${p.atPostPct}%`);
        assert.ok(p.longestChain <= LONGEST_CHAIN_MAX, `${seed} ${id} chain ${p.longestChain}`);
    }
});

test('stays at home between trips: median over 40 s, shortest above the floor', () => {
    for (const { seed, r } of runs) for (const id of WALKERS) {
        const p = r.per[id];
        if (p.minStayS === null) continue;
        assert.ok(p.minStayS >= SHORTEST_STAY_FLOOR_S, `${seed} ${id} shortest stay ${p.minStayS}`);
        if (SUSPECTS.includes(id)) assert.ok(p.medianStayS > MEDIAN_STAY_MIN_S, `${seed} ${id} median stay ${p.medianStayS}`);
    }
});

test('Menon is at his post at least 45% of each 10 minutes', () => {
    // whole 10-minute windows only: the sample at exactly 20:00 opens a third window of one sample
    for (const { seed, r } of runs) for (const pct of r.per.ded_l_menon.atPostPctBy10Min.slice(0, 2)) {
        assert.ok(pct >= MENON_AT_HOME_PER_10_MIN_PCT, `${seed} Menon at post ${pct}%`);
    }
});

test('the Net-mender goes back to his nets about every three minutes', () => {
    for (const { seed, r } of runs) {
        const p = r.per.ded_l_netmender;
        assert.ok(p.trips >= 5 && p.meanGapS <= NETMENDER_MEAN_GAP_MAX_S, `${seed} Net-mender trips ${p.trips} gap ${p.meanGapS}`);
    }
});

// Slice 2A: the three shared PCs. Each sees at least one suspect on social media in every seed's 20 minutes and two
// or more different ones across the seeds, and every suspect bar the phone-only one signs in at one within 6 minutes
// of room wake (a phone use does not count). It does not check how long a PC then goes quiet, or that a PC has two
// users within one seed: the portal PC can have one user and long gaps, and the game tells the player it is slow.
const SHARED_PCS = ['lodge_portal_pc', 'lodge_bar_pc', 'lodge_catalogue_pc'];
const SIGN_IN_MAX_S = 360;
const PHONE_ONLY = 'ded_l_oduya';   // socialPhoneOnly: never signs in at a shared PC
const TICKS_PER_S = 4;   // the sim log's t counts quarter seconds

test('each shared PC has a suspect user in every seed and two across seeds; every suspect bar the phone-only one signs in within 6 minutes', () => {
    const allUsers = new Map(SHARED_PCS.map((pc) => [pc, new Set()]));
    for (const { seed, r } of runs) {
        const uses = r.log.filter((e) => e.ev === 'job_start' && e.need === 'social_media' && SUSPECTS.includes(e.npc) && SHARED_PCS.includes(e.target));
        for (const pc of SHARED_PCS) {
            const users = new Set(uses.filter((e) => e.target === pc).map((e) => e.npc));
            assert.ok(users.size >= 1, `${seed} ${pc}: no users`);
            users.forEach((u) => allUsers.get(pc).add(u));
        }
        assert.ok(!uses.some((e) => e.npc === PHONE_ONLY), `${seed} ${PHONE_ONLY} signed in at a shared PC`);
        for (const id of SUSPECTS.filter((s) => s !== PHONE_ONLY)) {
            const first = uses.find((e) => e.npc === id);
            assert.ok(first && first.t / TICKS_PER_S <= SIGN_IN_MAX_S, `${seed} ${id} first PC use ${first ? first.t / TICKS_PER_S : 'none'} s`);
        }
    }
    for (const [pc, users] of allUsers) assert.ok(users.size >= 2, `${pc}: ${users.size} user(s) over all seeds`);
});

// The deal never touches anyone's routine: the needs data and the PCs' affordances are the same in renders under
// other seeds (eh_lodge_routine_neutral_test.rb checks the server's own deal). No dealt value is printed.
test('the suspects\' routine data and the shared PCs are the same in every render', async () => {
    const { spawnSync } = await import('node:child_process');
    const { readFileSync } = await import('node:fs');
    const { plainRubyEnv } = await import('./helpers/plain-ruby-env.mjs');
    const FIELDS = ['needs', 'needsRooms', 'needsKnownRooms', 'needsHome', 'needsMinHomeS', 'phone', 'socialUse', 'awayTiming', 'position', 'onUse'];
    const pick = (data) => {
        const out = {};
        for (const room of Object.values(data.rooms)) {
            for (const n of room.npcs || []) if (SUSPECTS.includes(n.id)) out[n.id] = JSON.stringify(FIELDS.map((f) => n[f]));
            for (const o of room.objects || []) if (SHARED_PCS.includes(o.id)) out[o.id] = JSON.stringify([o.affordance, o.position]);
        }
        return out;
    };
    const base = pick(sc);
    for (const seed of [2, 3, 5, 8]) {
        const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', `srand(${seed}); puts ERB.new(STDIN.read).result(binding)`],
            { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
        assert.equal(r.status, 0, 'renders');
        const other = pick(JSON.parse(r.stdout));
        for (const id of Object.keys(base)) assert.ok(base[id] === other[id], `render ${seed}: ${id}'s routine data differs`);
    }
});

test('Kwame is in the bar at least 60% of the time; Eddie only ever in the bar; the Net-mender only on the quay', () => {
    for (const { seed, r } of runs) {
        const k = r.per.ded_l_barman, e = r.per.ded_l_eddie, n = r.per.ded_l_netmender;
        assert.ok(k && e && n, `${seed} Kwame, Eddie and the Net-mender walk`);
        assert.ok(k.inHomeRoomPct >= 60, `${seed} Kwame in the bar ${k.inHomeRoomPct}%`);
        assert.deepEqual(e.rooms, ['lodge_bar'], `${seed} Eddie rooms ${e.rooms}`);
        assert.deepEqual(n.rooms, ['lodge_quay'], `${seed} Net-mender rooms ${n.rooms}`);
    }
});
