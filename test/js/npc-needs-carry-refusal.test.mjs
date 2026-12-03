// A server refusal of carry_object (a lock reference, a reveal global) is final for that NPC and
// item for the session: the NPC picks it up once, then goes on with its day. Before, the world put
// the object back and the NPC picked it up again, for ever. Run: node --test test/js/npc-needs-carry-refusal.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

function setup({ refuse = true, extra = {} } = {}) {
    const w = makeWorld({
        npcs: { lena: { pos: { x: 100, y: 100 }, rec: { id: 'lena', needsHome: 'lena_pc', interests: { dev_usb: { weight: 2 } } } } },
        objects: [{ id: 'lena_pc', x: 100, y: 68, affordance: { accepts: ['dev_usb'], useSeconds: 5 } }]
    });
    const sys = new NPCNeedsSystem(w.world, { seed: 'refuse', manualClock: true });
    w.attach(sys);
    const requests = [];
    const realPick = w.world.pickUp;
    // The live world sends carry_object and hears the answer a tick later; a refusal undoes the pick-up
    w.world.pickUp = (npcId, itemId) => {
        const took = realPick(npcId, itemId);
        if (took) {
            requests.push(itemId);
            if (refuse) Promise.resolve().then(() => {
                const o = w.objs.find(x => x.id === itemId);
                if (o) o.pickable = true;
                sys.onCarryRefused(npcId, itemId);
            });
        }
        return took;
    };
    w.world.dropHeld = (npcId, itemId) => { w.calls.dropped.push({ npcId, itemId }); };
    sys.registerAll();
    sys.step(2000);
    w.objs.push({ id: 'kit_usb', x: 150, y: 150, roomId: 'office', pickable: true, needsTag: 'dev_usb', ...extra });
    return { sys, w, requests };
}

async function run(sys, seconds) {
    for (let i = 0; i < seconds * 4; i++) { sys.step(250); await Promise.resolve(); await Promise.resolve(); }
}

test('control: an accepted carry is delivered and picked up once', async () => {
    const { sys, requests } = setup({ refuse: false });
    await run(sys, 60);
    assert.equal(requests.length, 1);
});

test('a refused carry is tried once in 60 game-seconds, then the NPC moves on', async () => {
    const { sys, requests, w } = setup();
    await run(sys, 60);
    assert.equal(requests.length, 1, 'one carry request, not a loop');
    const log = sys.getLog().filter(e => e.npc === 'lena').map(e => e.ev);
    assert.ok(log.includes('carry_refused'));
    assert.equal(sys.getState('lena').job, null, 'no job left holding the item');
    assert.equal(w.calls.consumed.length, 0);
});

test('a refused carry is not retried even after the cooldown and a long wait', async () => {
    const { sys, requests } = setup();
    await run(sys, 600);
    assert.equal(requests.length, 1);
});

test('onCarryRefused for an unknown NPC is harmless', () => {
    const { sys } = setup();
    assert.equal(sys.onCarryRefused('nobody', 'kit_usb'), false);
});

test('an object the server would refuse is never offered (carryBlocked)', async () => {
    const { sys, requests } = setup({ extra: { carryBlocked: true } });
    await run(sys, 60);
    assert.equal(requests.length, 0);
});
