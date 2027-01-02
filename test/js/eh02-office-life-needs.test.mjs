// eh02 office life, slice 1 (plan PLAN_eh02.md section C, tests 1 and 4, plus the known-rooms gate check).
// Renders the scenario through the validator (no Postgres) and checks the people's needs data:
//  1. every need's trip interval P (needTiming, with the restores of the objects that satisfy it) matches the
//     plan's table to 0.1 min, every source stops 30 s or more, and the guests' shared set (rest, hunger) is
//     identical apart from `initial`;
//  4. movement is never a tell: the needs fields are the same in every render (each render deals afresh), and no
//     routine field names a pq_, tc_ or deduction_ global or a role;
//  plus: every locked room in anyone's needsKnownRooms has gate.ownRoom true, and no guest bedroom or staff
//  room is in anyone's needsKnownRooms.
// Lorna and Rhys are held to one room for the rogue AP (needsRooms: the lobby, the lounge), with its fast `online`
// need on their own device. On purpose they keep only the needs they can meet in that room: no bookings or rest for
// Lorna (her caffeine and hunger come from the lobby tea tray alone), no hunger or thirst for Rhys, and no
// needsKnownRooms for either. Every source of a held person's need is checked to sit inside the held room.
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
// Held people (needsRooms) are timed against the sources inside the held room only (Lorna: the tray).
const PLAN_P = {
    v_lorna: { caffeine: 6.67, hunger: 13.33 },
    v_samira: { thirst: 7.5, social: 10, warmth: 9.3, rest: 15, hunger: 21.7 },
    v_rhys: { fresh_air: 8.6, rest: 15 },
    v_grace: { samples: 15, thirst: 10, fresh_air: 15, rest: 15, hunger: 21.7 },
    v_colin: { warmth: 13, social: 15, thirst: 15, fresh_air: 20, rest: 15, hunger: 21.7 },
    v_housekeeper: { rooms: 5, laundry: 12, caffeine: 12, rest: 15, hunger: 21.7 },
    v_zadok: { warmth: 13, thirst: 15, hunger: 21.7 },
};
const POST_NEEDS = ['kit', 'catch_book'];
// No PC the player signs in to, reads or fits a keylogger to is anybody's post or need source, so none is ever
// "in use" (an owner present, or an NPC on a `use` job, closes the sign-in screen and the keylogger fitting).
// Samira, Grace and Lorna keep a fixed post where they stand in the base; their post needs and `web` are gone.
const PLAYER_PCS = ['samira_mail', 'grace_laptop', 'guest_pc', 'reception_pc', 'booking_pc', 'rhys_camera', 'colin_finder'];
const FIXED_POSTS = { v_lorna: { room: 'lobby', x: 7, y: 4 }, v_samira: { room: 'lounge', x: 4, y: 4 },
                      v_grace: { room: 'lounge', x: 12, y: 4 } };
const GONE = { v_lorna: ['desk'], v_samira: ['letters', 'web'], v_grace: ['analysis'], v_colin: ['web'] };
// The one-room holds, and the needs each held person must NOT have (their source is outside the room).
const HELD = { v_lorna: { room: 'lobby', device: 'lorna_phone', dropped: ['bookings', 'rest', 'thirst', 'desk'] },
               v_rhys: { room: 'lounge', device: 'rhys_tablet', dropped: ['hunger', 'thirst'] } };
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
        const held = HELD[id];
        if (held) {
            assert.deepEqual(n.needsRooms, [held.room], `${id} is held to the ${held.room}`);
            assert.equal(n.needsKnownRooms, undefined, `${id} knows no other rooms`);
            for (const need of held.dropped) assert.equal(n.needs[need], undefined, `${id} has no ${need} need`);
        } else {
            assert.equal(n.needsRooms, undefined, `${id} is not held to one room`);
        }
        for (const [need, cfg] of Object.entries(n.needs)) {
            let sources = objs.filter(({ o }) => satisfies(o, need));
            if (held) {
                if (need === 'online') {
                    // The rogue AP's need, met only on the person's own device, as in the base.
                    assert.deepEqual(sources.filter(({ room }) => room === held.room).map(({ o }) => o.id), [held.device],
                                     `${id} goes online only on ${held.device}`);
                    assert.equal(cfg.urgentAt, 40, `${id} online keeps the rogue AP's urgentAt`);
                    // Nobody else's routine goes online anywhere (the guests' PC meets 'web'), so no one else shares it.
                    for (const other of PEOPLE) {
                        if (!HELD[other]) assert.equal(person(sc, other).needs.online, undefined, `${other} has no online need`);
                    }
                    continue;
                }
                sources = sources.filter(({ room }) => room === held.room);
                assert.ok(sources.length > 0, `${id} ${need} has a source inside the ${held.room}`);
            }
            assert.equal(cfg.urgentAt, 35, `${id} ${need} urgentAt 35`);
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
            const rest = held && sources.every(({ o }) => o.id === TRAY) ? sources : sources.filter(({ o }) => o.id !== TRAY);
            assert.ok(rest.length > 0, `${id} ${need} has a source besides the tray`);
            if (tray && rest !== sources) {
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
            // A held guest leaves out a guest-set need met outside the room (Rhys: hunger); the rest must match.
            if (HELD[g] && HELD[g].dropped.includes(need)) continue;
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

function checkPcs(sc) {
    const objs = objectsOf(sc);
    const pcIds = objs.filter(({ o }) => o.type === 'pc').map(({ o }) => o.id);
    for (const id of PLAYER_PCS) assert.ok(pcIds.includes(id), `${id} is a PC in the scenario`);
    for (const { o } of objs) {
        if (o.type !== 'pc' && !PLAYER_PCS.includes(o.id)) continue;
        assert.equal(o.affordance, undefined, `${o.id}: a PC has no affordance`);
        assert.equal(o.owner, undefined, `${o.id}: a PC has no owner`);
        assert.ok(!o.workstation, `${o.id}: a PC is no workstation`);
    }
    for (const n of npcsOf(sc)) {
        if (typeof n.needsHome === 'string') assert.ok(!pcIds.includes(n.needsHome), `${n.id}: post ${n.needsHome} is not a PC`);
    }
    for (const [id, post] of Object.entries(FIXED_POSTS)) {
        const n = person(sc, id);
        assert.deepEqual(n.needsHome, post, `${id} keeps a fixed post where the base puts them`);
        assert.equal(n.position.x, post.x, `${id}: the post is the spawn (x)`);
        assert.equal(n.position.y, post.y, `${id}: the post is the spawn (y)`);
    }
    for (const [id, needs] of Object.entries(GONE)) {
        for (const need of needs) assert.equal(person(sc, id).needs[need], undefined, `${id} has no ${need} need`);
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
    const broken4 = clone(sc);
    person(broken4, 'v_rhys').needs.hunger = clone(person(broken4, 'v_samira').needs.hunger);
    assert.throws(() => checkTimings(broken4), 'Rhys held in the lounge with a need met in the kitchen fails');
    const broken5 = clone(sc);
    person(broken5, 'v_lorna').needs.thirst = clone(person(broken5, 'v_samira').needs.thirst);
    assert.throws(() => checkTimings(broken5), 'Lorna with a dropped need fails');
    const broken6 = clone(sc);
    delete person(broken6, 'v_lorna').needsRooms;
    assert.throws(() => checkTimings(broken6), 'Lorna no longer held to the lobby fails');
    const broken7 = clone(sc);
    objectsOf(broken7).find(({ o }) => o.id === 'guest_pc').o.affordance = { satisfies: ['online'], restores: 60, useSeconds: 45 };
    assert.throws(() => checkTimings(broken7), 'the guests\' PC meeting online (so Lorna could skip her phone) fails');
});

test('eh02 office life: no PC the player uses is anyone\'s post or need source; fixed posts at the base spawn', () => {
    checkPcs(sc);
    const broken = clone(sc);
    objectsOf(broken).find(({ o }) => o.id === 'samira_mail').o.owner = 'v_samira';
    assert.throws(() => checkPcs(broken), 'an owned guest PC fails');
    const broken2 = clone(sc);
    objectsOf(broken2).find(({ o }) => o.id === 'guest_pc').o.affordance = { satisfies: ['web'], restores: 60, useSeconds: 45 };
    assert.throws(() => checkPcs(broken2), 'the guests\' PC as a need source fails');
    const broken3 = clone(sc);
    person(broken3, 'v_grace').needsHome = 'grace_laptop';
    assert.throws(() => checkPcs(broken3), 'Grace posted at her laptop fails');
    const broken4 = clone(sc);
    person(broken4, 'v_samira').needs.letters = { decayPerMin: 8, urgentAt: 35, initial: 100 };
    assert.throws(() => checkPcs(broken4), 'Samira with her letters need back fails');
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
    broken2.rooms.landing_1.locked = true;
    assert.throws(() => checkKnownRooms(broken2), 'a locked known room without gate.ownRoom fails');
});

test('eh02 office life: movement is never a tell (same in every deal, no story globals or roles)', () => {
    checkNoTell(renders);
    const broken = renders.map(clone);
    person(broken[2], 'v_grace').needs.hunger.initial = 10;
    assert.throws(() => checkNoTell(broken), 'needs that change with the deal fail');
    const broken2 = renders.map(clone);
    for (const b of broken2) person(b, 'v_colin').needs.thirst.offWhen = 'pq_last_bell';
    assert.throws(() => checkNoTell(broken2), 'a routine reading a pq_ global fails');
});
