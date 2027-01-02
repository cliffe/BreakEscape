// eh02 office life: the last bell and the finale end everyone's office life (brief questions 2 and 6).
// Renders the scenario through the validator (no Postgres) and checks, on the real data:
//  1. each of the seven people has the three stop rows (v_online_stop): on global_variable_changed:v_ap_nobody_left
//     (value === true, fireOnlyWhenLoaded), on room_entered:<their post room> and on game_loaded (both gated on
//     v_ap_nobody_left === true), each with needs "suspend_at_post". For the five who got them with office life
//     (Samira, Grace, Colin, the housekeeper, Zadok) they are the last three rows (saved games index once-only rows by
//     position). Lorna and Rhys keep the base's rows where the base has them;
//  2. the rows that set v_ap_nobody_left fire on the globals the finale really sets: pq_last_bell (written by a row or
//     the ink of this mission) and pq_finale (written by the server, deduction_accusation.rb), with a game_loaded
//     twin for each;
//  3. nothing releases them again: no row on any of the seven sends needs "resume" (or a walk) without first
//     requiring v_ap_nobody_left !== true, nothing sets v_ap_nobody_left back to false, and nobody has an own room
//     (an own-room call-out ends a hold for the session).
// Each check also runs once on a broken copy of the data and must fail there.
// Run: node test/js/eh02-office-life-stop.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PEOPLE = ['v_lorna', 'v_samira', 'v_rhys', 'v_grace', 'v_colin', 'v_housekeeper', 'v_zadok'];
const LAST = ['v_samira', 'v_grace', 'v_colin', 'v_housekeeper', 'v_zadok'];
const FLAG = 'v_ap_nobody_left';
const SETTERS = ['pq_last_bell', 'pq_finale'];
const WALKS = ['patrolOverride', 'walkIn', 'walkOut', 'moveTo', 'walkTo'];

const clone = (x) => JSON.parse(JSON.stringify(x));
const roomOfNpc = (sc, id) => Object.entries(sc.rooms || {}).find(([, r]) => (r.npcs || []).some((n) => n.id === id))?.[0];
const person = (sc, id) => npcsOf(sc).find((n) => n.id === id);
function postRoom(sc, n) {
    const h = n.needsHome;
    if (h && typeof h === 'object' && h.room) return h.room;
    if (typeof h === 'string') {
        const hit = Object.entries(sc.rooms || {}).find(([, r]) => (r.objects || []).some((o) => o.id === h));
        if (hit) return hit[0];
    }
    return roomOfNpc(sc, n.id);
}

function stopRowsOk(rows, room) {
    const flag = rows.findIndex((r) => r.eventPattern === `global_variable_changed:${FLAG}` && r.condition === 'value === true'
        && r.onceOnly === true && r.fireOnlyWhenLoaded === true && r.needs === 'suspend_at_post');
    const entered = rows.findIndex((r) => r.eventPattern === `room_entered:${room}` && r.condition === `globalVars.${FLAG} === true`
        && r.needs === 'suspend_at_post');
    const loaded = rows.findIndex((r) => r.eventPattern === 'game_loaded' && r.condition === `globalVars.${FLAG} === true`
        && r.needs === 'suspend_at_post');
    return [flag, entered, loaded];
}

function checkStopRows(sc) {
    for (const id of PEOPLE) {
        const n = person(sc, id);
        assert.ok(n, `${id} exists`);
        const room = postRoom(sc, n);
        assert.equal(room, roomOfNpc(sc, id), `${id}: post room ${room} is the room they start in`);
        const rows = n.eventMappings || [];
        const at = stopRowsOk(rows, room);
        assert.ok(at.every((i) => i >= 0), `${id}: all three stop rows on ${room} (found at ${at.join(', ')})`);
        if (LAST.includes(id)) {
            // Quest reveal rows were added later and sit after the stop rows, so saved mapping indexes stay put.
            let L = rows.length;
            while (L > 0 && String(rows[L - 1].eventPattern).startsWith('quest_reveal:')) L -= 1;
            assert.deepEqual(at, [L - 3, L - 2, L - 1], `${id}: the stop rows are the last three`);
        }
    }
}

function walk(x, fn) {
    if (Array.isArray(x)) { x.forEach((y) => walk(y, fn)); return; }
    if (x && typeof x === 'object') { fn(x); Object.values(x).forEach((y) => walk(y, fn)); }
}
const setsTrue = (o, name) => ['setGlobal', 'setGlobals'].some((k) => o[k] && typeof o[k] === 'object' && o[k][name] === true);

// Compiled ink of this mission that assigns name (ink JSON: {"VAR=": name} after the value).
function inkWrites(name) {
    const dir = join(root, 'scenarios', 'eh02_low_season', 'ink');
    return readdirSync(dir).filter((f) => f.endsWith('.json')).some((f) => {
        let hit = false;
        walk(JSON.parse(readFileSync(join(dir, f), 'utf8').replace(/^\uFEFF/, '')), (o) => { if (o['VAR='] === name) hit = true; });
        return hit;
    });
}
const serverWrites = (name) => readFileSync(join(root, 'app/models/break_escape/deduction_accusation.rb'), 'utf8')
    .includes(`write_server_globals!('${name}' => true)`);

function checkSetters(sc, { ink = inkWrites, server = serverWrites } = {}) {
    const rows = [];
    walk(sc, (o) => { if (typeof o.eventPattern === 'string' && setsTrue(o, FLAG)) rows.push(o); });
    for (const g of SETTERS) {
        assert.ok(rows.some((r) => r.eventPattern === `global_variable_changed:${g}` && /value === true/.test(r.condition || '')),
            `a row sets ${FLAG} when ${g} turns true`);
        assert.ok(rows.some((r) => r.eventPattern === 'game_loaded' && (r.condition || '').includes(`globalVars.${g} === true`)),
            `a game_loaded row sets ${FLAG} when ${g} is already true`);
    }
    let bellRow = false;
    walk(sc, (o) => { if (setsTrue(o, 'pq_last_bell')) bellRow = true; });
    assert.ok(bellRow || ink('pq_last_bell'), 'something in the mission really sets pq_last_bell');
    assert.ok(server('pq_finale'), 'the server really writes pq_finale');
}

function checkNoRelease(sc) {
    walk(sc, (o) => {
        for (const k of ['setGlobal', 'setGlobals']) {
            if (o[k] && typeof o[k] === 'object' && FLAG in o[k]) assert.equal(o[k][FLAG], true, `nothing sets ${FLAG} back`);
        }
    });
    for (const id of PEOPLE) {
        const n = person(sc, id);
        assert.notEqual(n.ownRoom, true, `${id} has no own room (a call-out would end the hold)`);
        for (const r of n.eventMappings || []) {
            const releases = (r.needs && r.needs !== 'suspend_at_post' && r.needs !== 'suspend') || WALKS.some((k) => r[k] != null);
            if (!releases) continue;
            assert.ok((r.condition || '').includes(`globalVars.${FLAG} !== true`),
                `${id}: row on ${r.eventPattern} (needs ${JSON.stringify(r.needs)}) would release the hold`);
        }
    }
}

const rendered = renderScenario('eh02_low_season');
if (rendered.error) throw new Error(rendered.error);
const sc = rendered.scenario;

test('eh02 office life: all seven have the last-bell/finale stop rows on their post room, new ones last', () => {
    checkStopRows(sc);
    const broken = clone(sc);
    person(broken, 'v_housekeeper').eventMappings.pop();
    assert.throws(() => checkStopRows(broken), 'the housekeeper without her game_loaded row fails');
    const broken2 = clone(sc);
    person(broken2, 'v_zadok').eventMappings.push({ eventPattern: 'room_entered:kitchen', onceOnly: true });
    assert.throws(() => checkStopRows(broken2), 'a row after Zadok\'s stop rows fails');
    const broken3 = clone(sc);
    const g = person(broken3, 'v_grace').eventMappings;
    g[g.length - 2].eventPattern = 'room_entered:lobby';
    assert.throws(() => checkStopRows(broken3), 'Grace\'s room row on the wrong room fails');
    const broken4 = clone(sc);
    person(broken4, 'v_lorna').eventMappings = person(broken4, 'v_lorna').eventMappings.filter((r) => r.needs !== 'suspend_at_post');
    assert.throws(() => checkStopRows(broken4), 'Lorna without her base stop rows fails');
    const broken5 = clone(sc);
    person(broken5, 'v_samira').eventMappings.at(-3).needs = 'suspend';
    assert.throws(() => checkStopRows(broken5), 'a plain suspend (no walk home) fails');
});

test('eh02 office life: the stop flag is set on the last bell and the finale, both really set', () => {
    checkSetters(sc);
    const broken = clone(sc);
    walk(broken, (o) => { if (o.eventPattern === 'global_variable_changed:pq_finale' && setsTrue(o, FLAG)) o.eventPattern = 'global_variable_changed:pq_finale_x'; });
    assert.throws(() => checkSetters(broken), 'no row on pq_finale fails');
    const broken2 = clone(sc);
    walk(broken2, (o) => { if (o.eventPattern === 'game_loaded' && setsTrue(o, FLAG)) delete o.setGlobal[FLAG]; });
    assert.throws(() => checkSetters(broken2), 'no game_loaded twins fails');
    const broken3 = clone(sc);
    walk(broken3, (o) => { for (const k of ['setGlobal', 'setGlobals']) if (o[k] && typeof o[k] === 'object') delete o[k].pq_last_bell; });
    assert.throws(() => checkSetters(broken3, { ink: () => false, server: serverWrites }), 'a pq_last_bell nobody writes fails');
    assert.throws(() => checkSetters(sc, { ink: inkWrites, server: () => false }), 'a pq_finale nobody writes fails');
});

test('eh02 office life: nothing releases the hold again', () => {
    checkNoRelease(sc);
    const broken = clone(sc);
    person(broken, 'v_colin').eventMappings.push({ eventPattern: 'conversation_closed:v_colin', needs: 'resume' });
    assert.throws(() => checkNoRelease(broken), 'a resume on Colin fails');
    const broken2 = clone(sc);
    person(broken2, 'v_lorna').eventMappings.push({ eventPattern: 'npc_used:lorna_phone', setGlobal: { [FLAG]: false } });
    assert.throws(() => checkNoRelease(broken2), 'a row clearing the flag fails');
    const broken3 = clone(sc);
    person(broken3, 'v_housekeeper').eventMappings.push({ eventPattern: 'room_entered:landing_3', patrolOverride: { x: 1, y: 1 } });
    assert.throws(() => checkNoRelease(broken3), 'a walk on the housekeeper with no flag gate fails');
});
