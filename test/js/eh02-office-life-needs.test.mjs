// eh02 office life, slice 1 (plan PLAN_eh02.md section C, tests 1 and 4, plus the known-rooms gate check).
// Renders the scenario through the validator (no Postgres) and checks the people's needs data:
//  1. every need's trip interval P (needTiming, with the restores of the objects that satisfy it) matches the
//     plan's table to 0.1 min, every source stops 30 s or more, and the guests' shared set (rest, hunger) is
//     identical apart from `initial`;
//  4. movement is never a tell: the needs fields are the same in every render (each render deals afresh), and no
//     routine field names a pq_, tc_ or deduction_ global or a role;
//  plus: every locked room in anyone's needsKnownRooms has gate.ownRoom true, and no guest bedroom or staff
//  room is in anyone's needsKnownRooms.
// Each check also runs once on a broken copy of the data and must fail there.
// Run: node test/js/eh02-office-life-needs.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';
import { needTiming } from '../../public/break_escape/js/systems/npc-needs.js';

const PEOPLE = ['v_lorna', 'v_samira', 'v_rhys', 'v_grace', 'v_colin', 'v_housekeeper', 'v_zadok'];
const GUESTS = ['v_samira', 'v_rhys', 'v_grace', 'v_colin'];
const GUEST_SET = ['rest', 'hunger'];
const LIFE_FIELDS = ['needs', 'needsHome', 'needsKnownRooms', 'needsMinHomeS', 'needsSpeed', 'interests'];

// Plan C table: P in minutes (before walking) per person and need. Post needs are met at the post, not listed.
const PLAN_P = {
    v_lorna: { bookings: 7.5, caffeine: 10, rest: 15, hunger: 21.7 },
    v_samira: { thirst: 7.5, social: 10, warmth: 9.3, online: 15, rest: 15, hunger: 21.7 },
    v_rhys: { fresh_air: 8.6, thirst: 10, online: 7.5, rest: 15, hunger: 21.7 },
    v_grace: { samples: 15, thirst: 10, fresh_air: 15, rest: 15, hunger: 21.7 },
    v_colin: { warmth: 13, social: 15, thirst: 15, fresh_air: 20, online: 10, rest: 15, hunger: 21.7 },
    v_housekeeper: { rooms: 5, laundry: 12, caffeine: 12, rest: 15, hunger: 21.7 },
    v_zadok: { warmth: 13, thirst: 15, hunger: 21.7 },
};
const POST_NEEDS = ['desk', 'letters', 'kit', 'analysis', 'catch_book'];
const TRAY = 'lobby_tea_tray';
const TRAY_RESTORES = 40;
const START_NEEDS = ['thirst', 'hunger', 'caffeine'];

const clone = (x) => JSON.parse(JSON.stringify(x));
const satisfies = (o, need) => {
    const s = o.affordance && o.affordance.satisfies;
    return Array.isArray(s) ? s.includes(need) : s === need;
};
const objectsOf = (sc) => Object.entries(sc.rooms || {}).flatMap(([room, r]) => (r.objects || []).map((o) => ({ room, o })));
const person = (sc, id) => npcsOf(sc).find((n) => n.id === id);

function checkTimings(sc) {
    const objs = objectsOf(sc);
    for (const id of PEOPLE) {
        const n = person(sc, id);
        assert.ok(n && n.needs, `${id} has needs`);
        assert.ok(!(n.behavior && n.behavior.patrol), `${id} does not patrol`);
        assert.ok(n.needsHome, `${id} has a needsHome`);
        for (const [need, cfg] of Object.entries(n.needs)) {
            assert.equal(cfg.urgentAt, 35, `${id} ${need} urgentAt 35`);
            const sources = objs.filter(({ o }) => satisfies(o, need));
            assert.ok(sources.length > 0, `${id} ${need} has a source`);
            for (const { o } of sources) {
                assert.ok(o.affordance.useSeconds >= 30, `${o.id} stops 30 s or more (${o.affordance.useSeconds})`);
            }
            if (POST_NEEDS.includes(need)) {
                assert.equal(n.needsHome, sources[0].o.id, `${id} ${need} is met at the post`);
                continue;
            }
            // The lobby tea tray is a snack: it gives less than the kitchen for every need it meets, so people
            // come back sooner and still use the kitchen. The plan figure is checked against the other sources.
            const tray = sources.find(({ o }) => o.id === TRAY);
            const rest = sources.filter(({ o }) => o.id !== TRAY);
            assert.ok(rest.length > 0, `${id} ${need} has a source besides the tray`);
            if (tray) {
                assert.equal(tray.o.affordance.restores, TRAY_RESTORES, `${id} ${need}: the tray restores ${TRAY_RESTORES}`);
                assert.ok(rest.every(({ o }) => o.affordance.restores > TRAY_RESTORES), `${id} ${need}: the tray gives least`);
                const viaTray = needTiming(cfg, TRAY_RESTORES).p;
                assert.ok(viaTray >= 5 - 0.1, `${id} ${need} via the tray: P ${viaTray} min`);
            }
            const restores = [...new Set(rest.map(({ o }) => o.affordance.restores))];
            assert.equal(restores.length, 1, `${id} ${need}: every source restores the same (${restores})`);
            const want = PLAN_P[id][need];
            assert.ok(want !== undefined, `${id} ${need} is in the plan table`);
            const { p } = needTiming(cfg, restores[0]);
            assert.ok(Math.abs(p - want) < 0.1, `${id} ${need}: P ${p} min, plan ${want}`);
        }
        for (const need of Object.keys(PLAN_P[id])) assert.ok(n.needs[need], `${id} has the plan's ${need}`);
    }
    const strip = (cfg) => { const c = { ...cfg }; delete c.initial; return c; };
    const ref = person(sc, GUESTS[0]).needs;
    for (const g of GUESTS) {
        for (const need of GUEST_SET) {
            assert.deepEqual(strip(person(sc, g).needs[need]), strip(ref[need]), `${g} ${need} matches the guest set`);
        }
    }
}

function checkKnownRooms(sc) {
    const rooms = sc.rooms || {};
    for (const id of PEOPLE) {
        const known = person(sc, id).needsKnownRooms || {};
        for (const room of Object.keys(known)) {
            assert.ok(rooms[room], `${id} knows room ${room}, which exists`);
            assert.ok(!/^room_\d+$/.test(room) && room !== 'staff_room', `${id}: no guest bedroom or staff room (${room})`);
            if (rooms[room].locked) {
                assert.equal(rooms[room].gate && rooms[room].gate.ownRoom, true, `${id}: locked known room ${room} is an own room`);
            }
        }
    }
}

// Rooms load only as the player gets near, so the room the player starts in must cover these three.
function checkStartRoom(sc) {
    const objs = sc.rooms[sc.startRoom].objects || [];
    for (const need of START_NEEDS) {
        assert.ok(objs.some((o) => satisfies(o, need)), `the start room has a source of ${need}`);
    }
}

const BANNED = /\b(pq_|tc_|deduction_)|role/i;
function lifeOf(sc) {
    const out = {};
    for (const id of PEOPLE) {
        const n = person(sc, id);
        out[id] = Object.fromEntries(LIFE_FIELDS.filter((f) => n[f] !== undefined).map((f) => [f, n[f]]));
    }
    return out;
}
function checkNoTell(renders) {
    const lives = renders.map(lifeOf);
    for (const l of lives.slice(1)) assert.deepEqual(l, lives[0], 'needs fields are the same in every deal');
    const text = JSON.stringify(lives[0]);
    assert.ok(!BANNED.test(text), `no routine field names a pq_, tc_ or deduction_ global or a role: ${text.match(BANNED)}`);
    for (const { o } of objectsOf(renders[0])) {
        if (!o.affordance) continue;
        const a = JSON.stringify(o.affordance);
        assert.ok(!BANNED.test(a), `${o.id} affordance names no pq_, tc_ or deduction_ global or role`);
    }
}

const renders = [];
for (let i = 0; i < 3; i += 1) {
    const r = renderScenario('eh02_low_season');
    if (r.error) throw new Error(r.error);
    renders.push(r.scenario);
}
const sc = renders[0];

test('eh02 office life: trip intervals match plan C, stops 30 s or more, guest set identical', () => {
    checkTimings(sc);
    const broken = clone(sc);
    person(broken, 'v_rhys').needs.rest.decayPerMin = 5;
    assert.throws(() => checkTimings(broken), 'a guest with a different rest rate fails');
    const broken2 = clone(sc);
    person(broken2, 'v_samira').needs.thirst.decayPerMin = 4;
    assert.throws(() => checkTimings(broken2), 'a rate off the plan table fails');
    const broken3 = clone(sc);
    objectsOf(broken3).find(({ o }) => o.id === 'kitchen_kettle').o.affordance.useSeconds = 20;
    assert.throws(() => checkTimings(broken3), 'a stop under 30 s fails');
});

test('eh02 office life: thirst, hunger and caffeine each have a source in the start room', () => {
    checkStartRoom(sc);
    for (const need of START_NEEDS) {
        const broken = clone(sc);
        for (const o of broken.rooms[broken.startRoom].objects) {
            if (satisfies(o, need)) o.affordance.satisfies = [o.affordance.satisfies].flat().filter((s) => s !== need);
        }
        assert.throws(() => checkStartRoom(broken), `a start room with no ${need} source fails`);
    }
});

test('eh02 office life: known rooms are open shared rooms, or own rooms when locked', () => {
    checkKnownRooms(sc);
    const broken = clone(sc);
    person(broken, 'v_lorna').needsKnownRooms = { staff_room: ['rest'] };
    assert.throws(() => checkKnownRooms(broken), 'the staff room fails');
    const broken2 = clone(sc);
    broken2.rooms.back_office.locked = true;
    assert.throws(() => checkKnownRooms(broken2), 'a locked known room without gate.ownRoom fails');
});

test('eh02 office life: movement is never a tell (same in every deal, no story globals or roles)', () => {
    checkNoTell(renders);
    const broken = renders.map(clone);
    person(broken[2], 'v_grace').needs.hunger.initial = 10;
    assert.throws(() => checkNoTell(broken), 'needs that change with the deal fail');
    const broken2 = renders.map(clone);
    for (const b of broken2) person(b, 'v_colin').needs.online.offWhen = 'pq_last_bell';
    assert.throws(() => checkNoTell(broken2), 'a routine reading a pq_ global fails');
});
