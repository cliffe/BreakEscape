// A hiding place that has a job of its own (a fuse box) offers both on a tap: "Use the <name>"
// runs the tap as it is with no device, and the hiding choice runs plantHiding.interact. A plant
// with no job goes straight to plant hiding. Real action-menu.js and plant-hiding.js; the tap is
// the slice of handleObjectInteraction that matters, checked against the source at the end.
// Run with: timeout 200 node test/js/hide-or-use-menu.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

globalThis.window = {};
await import('../../public/break_escape/js/utils/inert-object.js');
const AM = await import('../../public/break_escape/js/systems/action-menu.js');
const { PlantHiding } = await import('../../public/break_escape/js/systems/plant-hiding.js');

function world(boxData, { held = true, hidden = false, retrievable = true, twin = false } = {}) {
    const log = { own: 0, hide: 0, menus: [] };
    const box = { objectId: 'box', roomId: 'plant_room', scenarioData: { id: 'box', hidingSpot: true, takeable: false, ...boxData } };
    const ph = new PlantHiding();
    ph.load({ ap: { rooms: ['plant_room'], spots: ['box'], device: 'ap_dev', retrievable } },
        hidden ? [{ item: 'ap', on: 'box', room: 'plant_room' }] : []);
    ph.interact = async (sprite) => { assert.equal(sprite, box); log.hide++; };
    const objects = { box };
    if (hidden) objects.ap_dev = { _plantOverlay: true, scenarioData: { name: 'Pocket AP', wifiTwin: twin } };
    Object.assign(window, {
        plantHiding: ph,
        rooms: { plant_room: { objects } },
        currentPlayerRoom: 'plant_room',
        inventory: { items: held ? [{ scenarioData: { id: 'ap', name: 'Pocket AP' } }] : [] },
        gameState: { globalVariables: {} },
        npcNeedsSystem: undefined,
        showInteractionMenu: (actions) => log.menus.push(actions),
        handleObjectInteraction: tap,
    });
    function tap(sprite) {
        if (!sprite._beActionMenuBypass && AM.maybeShowObjectActionMenu(sprite)) return;
        if (!sprite._beActionMenuBypass && ph.claims(sprite) && !AM.hidingPassesThrough(sprite)) { ph.interact(sprite); return; }
        log.own++;
    }
    return { log, box, tap: () => tap(box) };
}

const FUSE = { name: 'Fuse box', type: 'fusebox', triggerOnInteract: [{ type: 'set_global', key: 'power', value: false }] };
const labels = (log) => log.menus.at(-1).map(a => a.label);

test('device in the bag, object with a job: both are offered, each runs its own thing once', () => {
    const w = world(FUSE);
    w.tap();
    assert.equal(w.log.menus.length, 1);
    assert.deepEqual(labels(w.log), ['Use the fuse box', 'Hide the pocket AP here']);
    assert.deepEqual([w.log.own, w.log.hide], [0, 0]);
    w.log.menus[0][0].onSelect();
    assert.deepEqual([w.log.own, w.log.hide, w.log.menus.length], [1, 0, 1]);
    assert.equal('_beActionMenuBypass' in w.box, false);
    w.tap();
    w.log.menus[1][1].onSelect();
    assert.deepEqual([w.log.own, w.log.hide, w.log.menus.length], [1, 1, 2]);
});

test('hidden there: take back, or open when a tap would open the console', () => {
    for (const [opts, label] of [[{}, 'Take the pocket AP back'], [{ twin: true }, 'Open the pocket AP']]) {
        const w = world(FUSE, { held: false, hidden: true, ...opts });
        w.tap();
        assert.deepEqual(labels(w.log), ['Use the fuse box', label]);
        w.log.menus[0][1].onSelect();
        assert.deepEqual([w.log.own, w.log.hide], [0, 1]);
    }
});

test('hidden there with nothing to offer: the tap is the object own', () => {
    const w = world(FUSE, { held: false, hidden: true, retrievable: false });
    w.tap();
    assert.deepEqual([w.log.own, w.log.hide, w.log.menus.length], [1, 0, 0]);
});

test('no job (a description, or an opened empty lock): straight to plant hiding', () => {
    for (const data of [{ name: 'Fern', type: 'plant-large11', observations: 'A fern.', referenced: true },
        { name: 'Hatch', type: 'hatch', lockType: 'key', locked: false }]) {
        const w = world(data);
        w.tap();
        assert.deepEqual([w.log.own, w.log.hide, w.log.menus.length], [0, 1, 0], data.name);
    }
});

test('other jobs count: lock, container, text, handled type', () => {
    for (const job of [{ locked: true, lockType: 'key' }, { contents: [] }, { readable: true, text: 'x' }, { type: 'pc' }]) {
        const w = world({ name: 'Cabinet', type: 'cabinet', ...job });
        w.tap();
        assert.equal(w.log.menus.length, 1, JSON.stringify(job));
    }
});

test('no device: no menu, the own job runs', () => {
    const w = world(FUSE, { held: false });
    w.tap();
    assert.deepEqual([w.log.own, w.log.hide, w.log.menus.length], [1, 0, 0]);
});

test('an object with its own menu gains the hiding choice', () => {
    const w = world({ name: 'Fern', type: 'plant', actions: [{ label: 'Water it', do: [] }, { label: 'Smell it', do: [] }] });
    w.tap();
    assert.deepEqual(labels(w.log), ['Water it', 'Smell it', 'Hide the pocket AP here']);
});

test('cancel does nothing', () => {
    const w = world(FUSE);
    w.tap();   // the menu closed without a choice
    assert.deepEqual([w.log.own, w.log.hide], [0, 0]);
});

test('interactions.js: Use skips the menu and plant hiding, as does a follow-on tap', () => {
    const s = fs.readFileSync(new URL('../../public/break_escape/js/systems/interactions.js', import.meta.url), 'utf8');
    assert.match(s, /if \(!sprite\._beActionMenuBypass && window\.plantHiding\?\.claims\?\.\(sprite\) && !window\.hidingPassesThrough\?\.\(sprite\)\)/);
    assert.match(s, /sprite\._beActionMenuBypass = true;\s+try \{ handleObjectInteraction\(sprite\); \}/);
});
