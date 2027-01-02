// eh02 office life, slice 1 (plan PLAN_eh02.md section C, test 2): the count test.
// A pure clock simulation of the needs data (no browser, no engine world): each guest's needs decay each second;
// the most urgent need (level / urgentAt, ties by name) sends the guest to a source, home room first, else the
// first room by id that holds one; the stop lasts the source's useSeconds and restores its restores. Over the
// window from the last guest's first trip to that plus 2 x P (P the longest guest-set interval), every guest
// must make the same number of trips to each room that could look guilty (guest bedrooms, back office,
// laundry, staff room, landings). Walking time is left out; the real engine picks the nearest source, this
// picks by room, which is the same thing for eh02's sources (one room per need outside the home room).
// Rhys is held to the lounge for the rogue AP (needsRooms) and on purpose has no hunger: he makes no trips at all,
// so the guilty-looking rooms see him as often as anyone else (never). The window's P uses the guest set of
// GUESTS[0] (Samira), who has both rest and hunger.
// The check also runs once on a broken copy of the data and must fail there.
// Run: node test/js/eh02-office-life-trips.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';
import { needTiming } from '../../public/break_escape/js/systems/npc-needs.js';

const GUESTS = ['v_samira', 'v_rhys', 'v_grace', 'v_colin'];
const GUEST_SET = ['rest', 'hunger'];
const GUILTY = (room) => /^room_\d+$/.test(room) || /^landing_/.test(room) || ['back_office', 'laundry', 'staff_room'].includes(room);

const clone = (x) => JSON.parse(JSON.stringify(x));
const person = (sc, id) => npcsOf(sc).find((n) => n.id === id);
const satisfies = (o, need) => {
    const s = o.affordance && o.affordance.satisfies;
    return Array.isArray(s) ? s.includes(need) : s === need;
};
const objectsOf = (sc) => Object.entries(sc.rooms || {}).flatMap(([room, r]) => (r.objects || []).map((o) => ({ room, o })));
const homeRoomOf = (sc, n) => {
    if (n.needsHome && typeof n.needsHome === 'object') return n.needsHome.room;
    const hit = objectsOf(sc).find(({ o }) => o.id === n.needsHome);
    return hit && hit.room;
};

function simulate(sc, id, minutes) {
    const n = person(sc, id);
    const home = homeRoomOf(sc, n);
    const objs = objectsOf(sc);
    const levels = Object.fromEntries(Object.entries(n.needs).map(([k, c]) => [k, c.initial ?? 100]));
    const trips = [];
    let busyUntil = 0, using = null;
    for (let t = 0; t < minutes * 60; t += 1) {
        for (const [k, c] of Object.entries(n.needs)) {
            if (k !== using) levels[k] = Math.max(0, levels[k] - c.decayPerMin / 60);
        }
        if (t < busyUntil) continue;
        using = null;
        const urgent = Object.keys(n.needs).filter((k) => levels[k] <= n.needs[k].urgentAt)
            .sort((a, b) => levels[a] / n.needs[a].urgentAt - levels[b] / n.needs[b].urgentAt || a.localeCompare(b));
        if (!urgent.length) continue;
        const need = urgent[0];
        const sources = objs.filter(({ o }) => satisfies(o, need));
        const src = sources.find(({ o }) => o.id === n.needsHome) || sources.find(({ room }) => room === home)
            || sources.sort((a, b) => a.room.localeCompare(b.room))[0];
        const a = src.o.affordance;
        levels[need] = Math.min(100, levels[need] + a.restores);
        using = need;
        busyUntil = t + (a.useSeconds ?? 20);
        if (src.o.id !== n.needsHome) trips.push({ t, room: src.room, need });
    }
    return trips;
}

function checkCounts(sc) {
    const objs = objectsOf(sc);
    const p = Math.max(...GUEST_SET.map((need) => {
        const restores = objs.find(({ o }) => satisfies(o, need)).o.affordance.restores;
        return needTiming(person(sc, GUESTS[0]).needs[need], restores).p;
    }));
    const runs = Object.fromEntries(GUESTS.map((g) => [g, simulate(sc, g, 240)]));
    const start = Math.max(...GUESTS.map((g) => (runs[g][0] ? runs[g][0].t : 0)));
    const end = start + 2 * p * 60;
    const rooms = [...new Set(Object.keys(sc.rooms).filter(GUILTY))];
    const counts = {};
    for (const g of GUESTS) {
        counts[g] = Object.fromEntries(rooms.map((r) => [r, runs[g].filter((x) => x.room === r && x.t >= start && x.t < end).length]));
    }
    for (const g of GUESTS.slice(1)) {
        assert.deepEqual(counts[g], counts[GUESTS[0]], `${g} visits the guilty-looking rooms as often as ${GUESTS[0]}`);
    }
    return { runs, start, end };
}

const r = renderScenario('eh02_low_season');
if (r.error) throw new Error(r.error);
const sc = r.scenario;

test('eh02 office life: every guest makes the same trips to rooms that could look guilty', () => {
    const { runs, start, end } = checkCounts(sc);
    assert.deepEqual(person(sc, 'v_rhys').needsRooms, ['lounge'], 'Rhys is held to the lounge');
    assert.ok(runs.v_rhys.every((x) => x.room === 'lounge'), 'held in the lounge, Rhys never leaves it');
    for (const g of GUESTS) {
        const away = runs[g].filter((x) => x.t >= start && x.t < end).length;
        console.log(`${g}: ${(away * 600 / (end - start)).toFixed(2)} trips away per 10 min (no walking)`);
    }
    const broken = clone(sc);
    person(broken, 'v_rhys').needs.laundry = { decayPerMin: 5, urgentAt: 35, initial: 80 };
    assert.throws(() => checkCounts(broken), 'one guest with a trip to the laundry fails');
});
