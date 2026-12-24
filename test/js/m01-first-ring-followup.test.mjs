// m01 touch item 3: HaX's opening text ("Texting from here, then...", or the missed-call version) follows
// HaX's first call only, and only once. Run with: node test/js/m01-first-ring-followup.test.mjs
//
// A small simulator drives HaX's real rendered eventMappings with the real client safeEvaluateCondition:
// pattern match, onceOnly, condition, setGlobal (which fires global_variable_changed). A resume carries the
// globals and the spent once-only rows into a fresh simulator, as the engine does (server merge keeps max).
// Ringer events carry { npcId, knot } (phone-ringer.js eventData). The opening-text rows are found by what
// they set (m01_tour_sent), not by their wording.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf, root } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m01_first_contact');
assert.ok(scenario, error);
const HAX = npcsOf(scenario).find((n) => n.id === 'agent_0x99');
assert.ok(HAX, 'agent_0x99 found');
const MAPS = HAX.eventMappings;

globalThis.window = { gameState: { globalVariables: {} } };
const saved = [console.log, console.warn, console.debug, console.error];
console.log = console.warn = console.debug = console.error = () => {};
const { safeEvaluateCondition } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/npc-manager.js')).href);
[console.log, console.warn, console.debug, console.error] = saved;

const TOUR_ROWS = MAPS.map((m, i) => (m.setGlobal?.m01_tour_sent === true ? i : -1)).filter((i) => i >= 0);
const RING_ROW = MAPS.findIndex((m) => m.eventPattern === 'room_entered:main_office_area' && m.targetKnot === 'first_ring');
const DECLINED_ROW = MAPS.findIndex((m) => m.eventPattern === 'phone_call_declined:agent_0x99');
const MISSED_ROW = MAPS.findIndex((m) => m.eventPattern === 'phone_call_missed:agent_0x99');

function makeSim(from) {
    const globals = from ? { ...from.globals } : JSON.parse(JSON.stringify(scenario.globalVariables || {}));
    const used = new Set(from ? from.used : []);
    const sim = {
        globals, used, fired: [],
        async fire(pattern, data = {}) {
            window.gameState.globalVariables = globals;
            for (const [i, m] of MAPS.entries()) {
                if (m.eventPattern !== pattern) continue;
                if ((m.onceOnly || m.once) && used.has(i)) continue;
                if (m.condition && !safeEvaluateCondition(m.condition, data)) continue;
                if (m.onceOnly || m.once) used.add(i);
                sim.fired.push(i);
                for (const [k, v] of Object.entries(m.setGlobal || {})) await sim.set(k, v);
            }
        },
        async set(key, value) {
            const prev = globals[key];
            globals[key] = value;
            if (prev !== value) await sim.fire(`global_variable_changed:${key}`, { value, name: key, oldValue: prev });
        },
        tours: () => sim.fired.filter((i) => TOUR_ROWS.includes(i)).length,
        resume: () => makeSim(sim),
    };
    return sim;
}

const call = (knot) => ({ npcId: 'agent_0x99', knot });
const declined = (s, knot) => s.fire('phone_call_declined:agent_0x99', call(knot));
const missed = (s, knot) => s.fire('phone_call_missed:agent_0x99', call(knot));
// Answered and heard: first_ring's ink sets m01_first_ring_done, then the chat closes.
async function answered(s, knot) {
    await s.fire('phone_call_answered:agent_0x99', call(knot));
    if (knot === 'first_ring') await s.set('m01_first_ring_done', true);
    await s.fire('conversation_closed:agent_0x99', { npcId: 'agent_0x99' });
}
async function firstRing(s) {
    await s.fire('room_entered:main_office_area', { roomId: 'main_office_area' });
    assert.ok(s.fired.includes(RING_ROW), 'the first call rings on the first office entry');
}

test('the rows this test relies on are in HaX\'s list', () => {
    assert.ok(RING_ROW >= 0 && DECLINED_ROW >= 0 && MISSED_ROW >= 0, 'ring, declined and missed rows found');
    assert.equal(TOUR_ROWS.length, 3, 'declined, missed and after-the-answered-call rows carry the opening text');
    assert.ok(TOUR_ROWS.includes(DECLINED_ROW) && TOUR_ROWS.includes(MISSED_ROW));
});

test('1. first call declined: the opening text comes once', async () => {
    const s = makeSim();
    await firstRing(s);
    await declined(s, 'first_ring');
    assert.equal(s.tours(), 1, 'one opening text after the decline');
    assert.ok(s.fired.includes(DECLINED_ROW));
    // the callback it leaves, answered and closed, and a stray missed on the same knot: no second copy
    await answered(s, 'first_ring');
    await missed(s, 'first_ring');
    assert.equal(s.tours(), 1, 'still one');
});

test('2. first call missed: the opening text comes once', async () => {
    const s = makeSim();
    await firstRing(s);
    await missed(s, 'first_ring');
    assert.equal(s.tours(), 1, 'one opening text after the missed call');
    assert.ok(s.fired.includes(MISSED_ROW));
    await answered(s, 'first_ring');
    await declined(s, 'first_ring');
    assert.equal(s.tours(), 1, 'still one');
});

test('3. first call answered: no repeat of the opening text', async () => {
    const s = makeSim();
    await firstRing(s);
    await answered(s, 'first_ring');
    assert.equal(s.tours(), 1, 'the tour follows the answered call once');
    await declined(s, 'first_ring');
    await missed(s, 'first_ring');
    assert.equal(s.tours(), 1, 'no repeat, even on the first call\'s own knot');
});

for (const first of ['answered', 'declined', 'missed']) {
    test(`4. first call ${first}, then a later call declined or missed, before and after a resume: no opening text`, async () => {
        let s = makeSim();
        await firstRing(s);
        if (first === 'answered') await answered(s, 'first_ring');
        else if (first === 'declined') await declined(s, 'first_ring');
        else await missed(s, 'first_ring');
        assert.equal(s.tours(), 1);
        await declined(s, 'after_abort');
        await missed(s, 'after_abort');
        assert.equal(s.tours(), 1, 'a later call, before a resume: no opening text');
        for (let n = 1; n <= 2; n++) {
            s = s.resume();
            await s.fire('room_entered:main_office_area', { roomId: 'main_office_area' });
            await declined(s, 'after_abort');
            await missed(s, 'after_abort');
            await missed(s, 'some_later_call');
            assert.equal(s.tours(), 0, `after resume ${n}: no opening text`);
            assert.ok(!s.fired.includes(RING_ROW), `after resume ${n}: the first call does not ring again`);
        }
    });
}

for (const first of ['answered', 'declined', 'missed']) {
    test(`5. tester's case (first call ${first}): launch aborted, a call declined, then into the main office: nothing out of date`, async () => {
        let s = makeSim();
        await firstRing(s);
        if (first === 'answered') await answered(s, 'first_ring');
        else if (first === 'declined') await declined(s, 'first_ring');
        else await missed(s, 'first_ring');
        s = s.resume();
        const before = s.fired.length;
        await s.set('player_aborted_attack', true);
        await declined(s, 'after_abort');
        await s.fire('room_entered:main_office_area', { roomId: 'main_office_area' });
        const after = s.fired.slice(before);
        assert.equal(after.filter((i) => TOUR_ROWS.includes(i)).length, 0, 'no opening text');
        assert.ok(!after.includes(RING_ROW), 'the first call does not ring again');
    });
}

// The opening text belongs to the first call by its knot, not only by m01_tour_sent: here the first
// call was picked up but cut before its ink set m01_first_ring_done, so no opening text has gone out.
test('6. a later call declined or missed while the opening text is still unsent: no opening text', async () => {
    const s = makeSim();
    await firstRing(s);
    await s.fire('phone_call_answered:agent_0x99', call('first_ring'));
    await s.fire('conversation_closed:agent_0x99', { npcId: 'agent_0x99' });
    assert.equal(s.tours(), 0, 'nothing sent yet');
    await declined(s, 'after_abort');
    await missed(s, 'after_abort');
    assert.equal(s.tours(), 0, 'a later call never brings the opening text');
});
