// m01 touch item 3 (24 Dec): HaX's opening "Texting from here, then. Now get a feel for the place..."
// came again late in the mission, after a second resume, when a later HaX call was declined.
// Made-up scenario with the shape the phone-call plan gives m01's first ring: a once-only
// follow-up text on phone_call_declined and a sibling on phone_call_missed.
//   1. The engine keeps a fired once-only follow-up through two reloads (fire, save, reload, fire
//      again, save, reload, fire again): it is never sent twice by the same mapping.
//   2. Unguarded, the follow-up is not tied to the call it was written for: a later, different
//      call that is missed (or declined, when the first ring was answered) sends it again, with no
//      reload needed. A condition on the call's knot and the tour latch keeps it to the first ring.
// Run with: node test/js/ring-followup-once-resume.test.mjs

import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'ring-followup-test-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", JSON.stringify(new URL('../../public/break_escape/js/utils/parse-literal.js', import.meta.url).href)));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

const TOUR = 'Texting from here, then. Now look around.';
function followUps(guard) {
    const extra = guard ? { condition: "data.knot === 'first_ring' && !globalVars.tour_sent" } : {};
    return [
        { eventPattern: 'phone_call_declined:hax', onceOnly: true, cooldown: 0, setGlobal: { tour_sent: true },
          sendTimedMessage: { message: TOUR, delay: 1500 }, ...extra },
        { eventPattern: 'phone_call_missed:hax', onceOnly: true, cooldown: 0, setGlobal: { tour_sent: true },
          sendTimedMessage: { message: TOUR, delay: 1500 }, ...extra }
    ];
}

function makeManager(mappings) {
    window.gameState = { globalVariables: {} };
    const m = new NPCManager(makeDispatcher(), null);
    m.npcs.set('hax', { id: 'hax', npcType: 'phone', phoneId: 'player_phone', eventMappings: mappings });
    return m;
}

/** Fire one event at every mapping on it, as the listeners would. */
function fire(m, pattern, data) {
    const mappings = m.npcs.get('hax').eventMappings;
    mappings.forEach((mp, i) => {
        if (mp.eventPattern === pattern) m._handleEventMapping('hax', pattern, m._buildMappingConfig(mp, i), data);
    });
}
const tourTexts = (m) => m.timedMessages.filter(t => t.text === TOUR).length;

/** A page reload: the save goes through JSON, as it does to the server and back. */
function reload(before, mappings) {
    const triggered = JSON.parse(JSON.stringify(before.exportTriggeredEvents()));
    const timed = JSON.parse(JSON.stringify(before.exportTimedMessages()));
    const globals = { ...window.gameState.globalVariables };
    const after = makeManager(mappings);
    window.gameState.globalVariables = globals;
    after.restoreTriggeredEvents(triggered);
    after.restoreTimedMessages(timed);
    return after;
}

test('a fired once-only follow-up text stays fired through two reloads', () => {
    const maps = followUps(false);
    let m = makeManager(maps);
    fire(m, 'phone_call_declined:hax', { npcId: 'hax', knot: 'first_ring' });
    assert.equal(tourTexts(m), 1, 'the decline sends the follow-up once');

    m = reload(m, maps);
    const pendingAfterFirst = tourTexts(m);   // still counting down at the save: restored once, not re-fired
    fire(m, 'phone_call_declined:hax', { npcId: 'hax', knot: 'first_ring' });
    assert.equal(tourTexts(m), pendingAfterFirst, 'first reload: the same mapping does not send it again');

    m.timedMessages.forEach(t => { t.delivered = true; });
    m = reload(m, maps);
    fire(m, 'phone_call_declined:hax', { npcId: 'hax', knot: 'first_ring' });
    assert.equal(tourTexts(m), 0, 'second reload: delivered, and the mapping does not send it again');
});

test('unguarded, a later call missed or declined sends the opening follow-up again', () => {
    const maps = followUps(false);
    let m = makeManager(maps);
    // First ring answered (the call itself gives the directions): no follow-up
    m = reload(m, maps);
    m = reload(m, maps);
    // Late in the mission, another HaX call is declined: the decline follow-up has never fired
    fire(m, 'phone_call_declined:hax', { npcId: 'hax', knot: 'late_call' });
    assert.equal(tourTexts(m), 1, 'reproduces the report: the opening text arrives for a different call');

    // Declined at the first ring, then a later call missed: the sibling mapping fires
    let n = makeManager(maps);
    fire(n, 'phone_call_declined:hax', { npcId: 'hax', knot: 'first_ring' });
    n.timedMessages.forEach(t => { t.delivered = true; });
    n = reload(n, maps);
    fire(n, 'phone_call_missed:hax', { npcId: 'hax', knot: 'late_call', reload: true });
    assert.equal(tourTexts(n), 1, 'the missed sibling sends it a second time');
});

test("guarded by the call's knot and the tour latch, it follows the first ring only", () => {
    const maps = followUps(true);
    let m = makeManager(maps);
    m = reload(m, maps);
    fire(m, 'phone_call_declined:hax', { npcId: 'hax', knot: 'late_call' });
    assert.equal(tourTexts(m), 0, 'a later call declined: nothing');

    let n = makeManager(maps);
    fire(n, 'phone_call_declined:hax', { npcId: 'hax', knot: 'first_ring' });
    assert.equal(tourTexts(n), 1, 'the first ring declined: the follow-up');
    n.timedMessages.forEach(t => { t.delivered = true; });
    n = reload(n, maps);
    fire(n, 'phone_call_missed:hax', { npcId: 'hax', knot: 'first_ring', reload: true });
    fire(n, 'phone_call_missed:hax', { npcId: 'hax', knot: 'late_call' });
    assert.equal(tourTexts(n), 0, 'the missed sibling stays quiet once the tour is sent');
});
