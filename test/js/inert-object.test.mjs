// Undressed decor (no authored text, no action) gets no hand cursor and no use pose (card 20 follow-up).
// Run with: node test/js/inert-object.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { isInertObject, dropHandCursorIfInert, isInertScenarioObject, TYPE_HANDLED, TYPE_HANDLED_PATTERNS, bindCandleTarget, candleIsTarget } from '../../public/break_escape/js/utils/inert-object.js';
import { pixelHits } from '../../public/break_escape/js/systems/tap-pick.js';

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
// The room payload (Game#filtered_room_data) marks each object with an id `referenced: true|false`.

test('scenario object with no observation, text or action is inert (layout and doc keys do not count)', () => {
    assert.equal(isInertScenarioObject(sc()), true);
    assert.equal(isInertScenarioObject(sc({ observations: '  ' })), true);
    assert.equal(isInertScenarioObject(sc({ id: undefined })), true, 'no id: nothing can refer to it');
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
    for (const [name, extra] of Object.entries(keepers)) assert.equal(isInertScenarioObject(sc(extra)), false, name);
});

test('an object the server marks referenced stays interactive; an unmarked one is decor', () => {
    assert.equal(isInertScenarioObject(sc({ referenced: true })), false, 'named elsewhere in the full scenario');
    assert.equal(isInertScenarioObject(sc()), true, 'no mark: nothing names it');
    assert.equal(isInertScenarioObject(sc({ referenced: false })), true);
    assert.equal(isInertScenarioObject(sc({ id: undefined })), true, 'no id: nothing can refer to it');
});

const JS = (rel) => readFileSync(new URL(`../../public/break_escape/js/${rel}`, import.meta.url), 'utf8');
const handled = (t) => TYPE_HANDLED.has(t) || TYPE_HANDLED_PATTERNS.some((re) => re.test(t));
const quoted = (block) => [...block.matchAll(/['"]([\w-]+)['"]/g)].map((m) => m[1]);

test('every type the engine handles by type alone is in TYPE_HANDLED (fails on drift)', () => {
    const src = JS('systems/interactions.js');
    const found = new Map();   // type -> where it was read from
    const add = (t, from) => { if (!found.has(t)) found.set(t, from); };

    // 1. `type === '...'` cases in interactions.js
    for (const m of src.matchAll(/\b(?:scenarioData|data)\.type\s*===\s*['"]([\w-]+)['"]/g)) add(m[1], 'interactions.js type === case');
    assert.ok(found.size > 30, `found ${found.size} type === cases: has the pattern in interactions.js changed? Update this test.`);

    // 2. PICKUP_*_TYPES sets in interactions.js
    const sets = [...src.matchAll(/const (PICKUP_\w*TYPES)\s*=\s*new Set\(\[([^\]]*)\]/g)];
    assert.ok(sets.length >= 2, `found ${sets.length} PICKUP_*_TYPES sets (expected PICKUP_ONLY_TYPES and PICKUP_THEN_INTERACT_TYPES): has the declaration changed? Update this test.`);
    for (const [, name, body] of sets) for (const t of quoted(body.replace(/\/\/.*$/gm, ''))) add(t, name);

    // 3. Minigame starters: BUILT_IN keys in minigame-registry.js and registerMinigameStarter(...) calls anywhere
    const reg = JS('systems/minigame-registry.js');
    const builtIn = reg.match(/const BUILT_IN = \{([\s\S]*?)\n\};/);
    assert.ok(builtIn, 'minigame-registry.js: BUILT_IN = { ... } not found: has the registry changed? Update this test.');
    const builtInTypes = [...builtIn[1].matchAll(/^\s*['"]([\w-]+)['"]\s*:/gm)].map((m) => m[1]);
    assert.ok(builtInTypes.length >= 8, `found ${builtInTypes.length} built-in minigame starters`);
    for (const t of builtInTypes) add(t, 'minigame-registry.js BUILT_IN');
    let called = 0;
    const files = [];   // [relative path, text] for every js file under minigames/ and systems/
    const walkDir = (dir) => {
        for (const e of readdirSync(new URL(`../../public/break_escape/js/${dir}`, import.meta.url), { withFileTypes: true })) {
            const rel = `${dir}/${e.name}`;
            if (e.isDirectory()) walkDir(rel);
            else if (e.name.endsWith('.js') && rel !== 'systems/minigame-registry.js') files.push([rel, JS(rel)]);
        }
    };
    walkDir('minigames'); walkDir('systems');
    // The type may be a constant (maybe imported from a sibling file): resolve it across all of them.
    const constant = (name) => { for (const [, text] of files) { const m = text.match(new RegExp(`const ${name}\\s*=\\s*['"]([\\w-]+)['"]`)); if (m) return m[1]; } return null; };
    for (const [rel, text] of files) {
        for (const m of text.matchAll(/registerMinigameStarter\(\s*(?:['"]([\w-]+)['"]|([A-Z_]+))\s*,/g)) {
            called++;
            const type = m[1] ?? constant(m[2]);
            assert.ok(type, `${rel}: registerMinigameStarter(${m[2]}) names a constant this test cannot resolve: update this test.`);
            add(type, `${rel} registerMinigameStarter`);
        }
    }
    assert.ok(called >= 2, `found ${called} registerMinigameStarter calls: has the call shape changed? Update this test.`);

    // 4. The notes family regex (/^notes\d*$/.test(...)) must still be in interactions.js and in TYPE_HANDLED_PATTERNS
    assert.ok(/\/\^notes\\d\*\$\/\.test\(/.test(src), 'interactions.js: the /^notes\\d*$/ test is gone or changed: update TYPE_HANDLED_PATTERNS and this test.');
    assert.ok(TYPE_HANDLED_PATTERNS.some((re) => re.test('notes') && re.test('notes3') && !re.test('notebook')), 'TYPE_HANDLED_PATTERNS lost the notes family');

    const missing = [...found].filter(([t]) => !handled(t)).map(([t, from]) => `${t} (${from})`);
    assert.deepEqual(missing, [], 'add these to TYPE_HANDLED in utils/inert-object.js');
    for (const t of ['workstation', 'notepad', 'ble_scanner', 'flag_station', 'network_segmentation_map', 'lockpickset', 'notes2', 'helpdesk_form', 'capture_log']) {
        assert.equal(isInertScenarioObject(sc({ type: t })), false, t);
    }
});

test('a dispenser named only by its sprite or type stays live; a plain sprite does not', () => {
    for (const extra of [{ sprite: 'coffee_machine1' }, { sprite: 'water_cooler2' }, { sprite: 'mini_fridge' }, { type: 'coffee_machine' }]) {
        assert.equal(isInertScenarioObject(sc(extra), ), false, JSON.stringify(extra));
    }
    assert.equal(isInertScenarioObject(sc({ sprite: 'table2' })), true);
});

test('rooms.js applies the verdict after the data copy, phones excepted', async () => {
    const { readFileSync } = await import('node:fs');
    const rooms = readFileSync(new URL('../../public/break_escape/js/core/rooms.js', import.meta.url), 'utf8');
    assert.match(rooms, /isInertScenarioObject\(scenarioObj\)/);
    assert.match(rooms, /\} else if \(inertScenario\) \{\s*sprite\.interactable = false;\s*sprite\.inertDecor = true;/);
    assert.match(rooms, /if \(inertScenario && scenarioObj\.snuffable\) \{[^}]*bindCandleTarget\(sprite, scenarioObj/);
    assert.ok(rooms.indexOf('if (inertScenario') > rooms.indexOf('sprite[key] = scenarioObj[key]'));
});

// ---- snuffable candles (F4): a tap target only while out ----
// referenced: true as the room endpoint serves it (the candle's own lighting.emitters key names its id)
const candle = (extra = {}) => ({ id: 'c1', name: 'Candle', type: 'candles', sprite: 'candles', position: { x: 1, y: 2 }, referenced: true,
    snuffable: { by: 'hostile' }, spriteVariants: [{ condition: 'globalVars.c1_snuffed', value: 'candles_out' }], ...extra });
const candleSprite = (data, globals, extra = {}) => {
    const sprite = { scenarioData: data, interactable: true, input: { cursor: 'pointer' }, active: true, visible: true, alpha: 1, ...extra };
    bindCandleTarget(sprite, data, () => globals);
    return sprite;
};

test('a candle with only the snuffable key is inert data; any other key keeps it live', () => {
    assert.equal(isInertScenarioObject(candle()), true);
    assert.equal(isInertScenarioObject(candle({ observations: 'Wax.' })), false);
    assert.equal(isInertScenarioObject(candle({ locked: true })), false);
    assert.equal(isInertScenarioObject(candle({ referenced: false })), true);
    const { snuffable, ...plain } = candle();
    assert.equal(isInertScenarioObject(plain), false, 'any other referenced object behaves as before');
});

test('a lit candle is no tap target (no hand, not interactable); an out one is; read at tap time', () => {
    const globals = {};
    const s = candleSprite(candle(), globals);
    assert.equal(s.interactable, false);
    assert.equal(s.input.cursor, undefined);
    assert.equal(s.inertDecor, true);
    globals.c1_snuffed = true;
    assert.equal(s.interactable, true);
    assert.equal(s.input.cursor, 'pointer');
    globals.c1_snuffed = false;
    assert.equal(s.interactable, false);
    s.interactable = true;
    s.input.cursor = 'pointer';
    assert.equal(s.interactable, false, 'a later write cannot make a lit candle live');
    assert.equal(s.input.cursor, undefined);
});

test('an out candle with relight never is no target; one with no id is never one', () => {
    assert.equal(candleSprite(candle({ snuffable: { relight: 'never' } }), { c1_snuffed: true }).interactable, false);
    assert.equal(candleIsTarget(candle({ id: '' }), { _snuffed: true }), false);
    assert.equal(candleIsTarget({ id: 'c1' }, { c1_snuffed: true }), false, 'not snuffable');
    assert.equal(candleIsTarget(candle(), undefined), false);
});

test('a clue 20 px from a lit candle gets the tap; once the candle is out both are picked', () => {
    const globals = {};
    const lit = candleSprite(candle(), globals, { x: 100, y: 200, depth: 5 });
    const clue = { scenarioData: { id: 'note' }, interactable: true, active: true, visible: true, alpha: 1, x: 120, y: 200, depth: 4 };
    const deps = { onPixels: () => true, npcOnFigure: () => false };
    let r = pixelHits({ objectsUnderTap: [lit, clue] }, deps);
    assert.deepEqual(r.allHits, [clue], 'the lit candle takes no part');
    assert.deepEqual(r.menuHits, [clue]);
    globals.c1_snuffed = true;
    r = pixelHits({ objectsUnderTap: [lit, clue] }, deps);
    assert.deepEqual(r.allHits, [lit, clue]);
});
