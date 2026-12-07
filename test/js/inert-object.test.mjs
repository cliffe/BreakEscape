// Undressed decor (no authored text, no action) gets no hand cursor and no use pose (card 20 follow-up).
// Run with: node test/js/inert-object.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isInertObject, dropHandCursorIfInert, isInertScenarioObject, TYPE_HANDLED } from '../../public/break_escape/js/utils/inert-object.js';

const decor = (extra = {}) => ({ name: 'Slate chair', type: 'chair', takeable: false, readable: false, observations: '', ...extra });

test('a decor default is inert', () => {
    assert.equal(isInertObject(decor()), true);
    assert.equal(isInertObject({ name: 'Slate chair', type: 'generic' }), true);
    assert.equal(isInertObject(decor({ observations: '   ', text: '' })), true);
    assert.equal(isInertObject(decor({ observationVariants: [], onInteract: null, minigameData: {} })), true);
});

test('anything the object can do keeps it live', () => {
    for (const extra of [
        { observations: 'The cushion is worn through.' }, { text: 'Note' }, { readable: true }, { takeable: true },
        { observationVariants: [{ condition: 'true', value: 'x' }] }, { onInteract: { actions: [{ type: 'x' }] } },
        { minigameData: { a: 1 } }, { contents: [{ type: 'key' }] }, { locked: true }, { interactable: true }, { app: 'mail' },
    ]) assert.equal(isInertObject(decor(extra)), false, JSON.stringify(extra));
    assert.equal(isInertObject(null), false);
});

test('a seat, a swivel chair or an interactable sprite is not inert', () => {
    for (const flag of ['isSeat', 'isSwivelChair', 'interactable']) assert.equal(isInertObject(decor(), { [flag]: true }), false, flag);
    assert.equal(isInertObject(decor(), {}), true);
});

test('no hand cursor on an inert sprite; the zone stays; a live one keeps it', () => {
    const inert = { scenarioData: decor(), input: { cursor: 'pointer', enabled: true } };
    assert.equal(dropHandCursorIfInert(inert), true);
    assert.equal(inert.input.cursor, undefined);
    assert.equal(inert.input.enabled, true);
    assert.equal(inert.inertDecor, true, 'flagged for the pose gate');
    const live = { scenarioData: decor({ observations: 'A seat.' }), input: { cursor: 'pointer' } };
    assert.equal(dropHandCursorIfInert(live), false);
    assert.equal(live.input.cursor, 'pointer');
    assert.equal(live.inertDecor, false);
    const noZone = { scenarioData: decor() };
    assert.equal(dropHandCursorIfInert(noZone), false, 'no input zone: nothing to do');
    assert.equal(noZone.inertDecor, true, 'still flagged, so the pose is skipped');
});

test('rooms.js drops the cursor on dynamic tables and Tiled decor; interactions.js gates the pose', async () => {
    const { readFileSync } = await import('node:fs');
    const root = new URL('../../public/break_escape/js/', import.meta.url);
    const rooms = readFileSync(new URL('core/rooms.js', root), 'utf8');
    assert.equal((rooms.match(/dropHandCursorIfInert\(/g) || []).length, 2);
    const inter = readFileSync(new URL('systems/interactions.js', root), 'utf8');
    assert.match(inter, /if \(!sprite\.inertDecor \|\| sprite\.interactable === true/);
});

test('restoreInteractive clears the flag and gives the hand cursor back; a chair stays inert', async () => {
    globalThis.window = {};
    const { restoreInteractive } = await import('../../public/break_escape/js/utils/inert-object.js?w');
    assert.ok(globalThis.window.inertObject?.restoreInteractive, 'published on window for the no-import systems');
    const mk = () => ({ scenarioData: decor(), input: { cursor: 'pointer' } });
    const chair = mk(); dropHandCursorIfInert(chair);
    assert.equal(chair.inertDecor, true); assert.equal(chair.input.cursor, undefined);
    const coffee = mk(); dropHandCursorIfInert(coffee);
    assert.equal(restoreInteractive(coffee), true);
    assert.equal(coffee.inertDecor, false); assert.equal(coffee.input.cursor, 'pointer');
    assert.equal(chair.inertDecor, true, 'a plain chair is untouched');
});

// ---- Scenario-authored objects (card 20b) ----
const sc = (extra = {}) => ({ id: 'bin_a', name: 'Bin', type: 'table', takeable: false, readable: false, observations: '',
    position: { x: 1, y: 2 }, sprite: 'table', active: true, interactable: false, puzzle_graph_role: 'decoy', _comment: 'x', ...extra });
// The bootstrap shape (GamesController#scenario): rooms carry no objects, the server adds referencedObjectIds.
const scenario = { startRoom: 'r', rooms: { r: { type: 'room_office', connections: {} } }, referencedObjectIds: ['other'] };
const ids = (b) => b?.referencedObjectIds;

test('scenario object with no observation, text or action is inert (layout and doc keys do not count)', () => {
    assert.equal(isInertScenarioObject(sc(), ids(scenario)), true);
    assert.equal(isInertScenarioObject(sc({ observations: '  ' }), ids(scenario)), true);
    assert.equal(isInertScenarioObject(sc({ id: undefined }), ids(scenario)), true, 'no id: nothing can refer to it');
});

test('every kind of keeper stays interactive', () => {
    const keepers = {
        observation: { observations: 'A bin.' }, observationVariants: { observationVariants: [{ condition: 'true', value: 'x' }] },
        text: { text: 'Memo' }, textVariants: { textVariants: [{ condition: 'true', value: 'x' }] }, readable: { readable: true },
        lock: { locked: true, lockType: 'key', requires: 'k' }, requiresItem: { requiresItem: 'k' }, takeable: { takeable: true },
        minigame: { minigameData: { a: 1 } }, contents: { contents: [{ type: 'key' }] }, npc: { npcIds: ['n'] }, owner: { owner: 'tom' },
        phone: { type: 'phone' }, phoneId: { phoneId: 'p' }, door: { type: 'door' }, onInteract: { onInteract: { actions: [{ type: 'x' }] } },
        triggerOnInteract: { triggerOnInteract: 'x' }, hiding: { hidingSpot: true }, hideable: { hideable: true },
        affordance: { affordance: { satisfies: 'work' } }, needsTag: { needsTag: 'printout' }, interactable: { interactable: true },
        app: { app: 'mail' }, inactive: { active: false }, handledType: { type: 'shredder' }, opensLock: { opens_lock: 'x' },
    };
    for (const [name, extra] of Object.entries(keepers)) assert.equal(isInertScenarioObject(sc(extra), ids(scenario)), false, name);
});

test('an object the server lists in referencedObjectIds stays interactive; a missing list keeps it live', () => {
    const boot = (list) => ({ startRoom: 'r', rooms: { r: { type: 'room_office', connections: {} } }, ...(list ? { referencedObjectIds: list } : {}) });
    assert.equal(isInertScenarioObject(sc(), ids(boot(['bin_a']))), false, 'named elsewhere in the full scenario');
    assert.equal(isInertScenarioObject(sc(), ids(boot(['other']))), true, 'another id is listed, not this one');
    assert.equal(isInertScenarioObject(sc(), ids(boot([]))), true, 'an empty list means nothing is referenced');
    assert.equal(isInertScenarioObject(sc(), ids(boot(null))), false, 'no list in the bootstrap: cannot check, stay live');
    assert.equal(isInertScenarioObject(sc(), ids(null)), false, 'no scenario at all: stay live');
    assert.equal(isInertScenarioObject(sc({ id: undefined }), ids(boot(null))), true, 'no id: nothing can refer to it');
});

test('every type with a case in interactions.js is in TYPE_HANDLED (fails on drift)', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/systems/interactions.js', import.meta.url), 'utf8');
    const found = new Set();
    for (const m of src.matchAll(/\b(?:scenarioData|data)\.type\s*===\s*['"]([\w-]+)['"]/g)) found.add(m[1]);
    assert.ok(found.size > 30, `found ${found.size} types`);
    // 'phone' and friends are included; a type only compared on an inventory item (not a click case) is too, harmlessly.
    const missing = [...found].filter((t) => !TYPE_HANDLED.has(t));
    assert.deepEqual(missing, [], 'add these to TYPE_HANDLED in utils/inert-object.js');
    for (const t of ['workstation', 'notepad', 'ble_scanner', 'flag_station', 'network_segmentation_map', 'lockpickset']) {
        assert.equal(isInertScenarioObject(sc({ type: t }), []), false, t);
    }
});

test('a dispenser named only by its sprite or type stays live; a plain sprite does not', () => {
    for (const extra of [{ sprite: 'coffee_machine1' }, { sprite: 'water_cooler2' }, { sprite: 'mini_fridge' }, { type: 'coffee_machine' }]) {
        assert.equal(isInertScenarioObject(sc(extra), []), false, JSON.stringify(extra));
    }
    assert.equal(isInertScenarioObject(sc({ sprite: 'table2' }), []), true);
});

test('rooms.js applies the verdict after the data copy, phones excepted', async () => {
    const { readFileSync } = await import('node:fs');
    const rooms = readFileSync(new URL('../../public/break_escape/js/core/rooms.js', import.meta.url), 'utf8');
    assert.match(rooms, /isInertScenarioObject\(scenarioObj, window\.gameScenario\?\.referencedObjectIds\)/);
    assert.match(rooms, /if \(inertScenario\) \{\s*sprite\.interactable = false;\s*sprite\.inertDecor = true;/);
    assert.ok(rooms.indexOf('if (inertScenario') > rooms.indexOf('sprite[key] = scenarioObj[key]'));
});
