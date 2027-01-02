// The bag's rules (ui/inventory-bag-model.js, INVENTORY_PLAN.md stage 1): the kit places, the bag's
// groups and their fixed order, the pin cap, and a browser store that is missing, throws or is damaged.
// Run with: node test/js/inventory-bag-model.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const m = await import(pathToFileURL(join(js, 'ui/inventory-bag-model.js')).href);

const item = (type, name, extra = {}) => ({ scenarioData: { type, name, id: name, ...extra } });
const keyOf = (el) => el.scenarioData.id;
const names = (list) => list.map(i => i.scenarioData.name);
const casebook = () => item('case-file', 'Casebook', { minigameData: { mode: 'deduction' } });
const memory = (seed = {}) => {
    const map = new Map(Object.entries(seed));
    return { map, getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) };
};

test('kit places are fixed, whatever the pick-up order', () => {
    const items = [item('key_ring', 'Ring'), casebook(), item('laptop', 'Kali', { laptopDesktop: true }),
        item('key', 'Key'), item('phone', 'Phone'), item('notepad', 'Notepad')];
    const kit = m.kitPlaces(items);
    assert.deepEqual([...kit].map(([el, at]) => [el.scenarioData.name, at]).sort((a, b) => a[1] - b[1]),
        [['Notepad', 0], ['Phone', 1], ['Kali', 2], ['Casebook', 3], ['Ring', 4]]);
});

test('a second phone or laptop goes to the bag; a plain laptop or case file is not kit', () => {
    const first = item('phone', 'Phone'), second = item('phone', 'Burner');
    const kali = item('laptop', 'Kali', { laptopDesktop: true }), spare = item('laptop', 'Spare', { laptopDesktop: true });
    const items = [first, second, kali, spare, item('laptop', 'Office laptop'), item('case-file', 'File')];
    const kit = m.kitPlaces(items);
    assert.deepEqual(names([...kit.keys()]), ['Phone', 'Kali']);
    assert.ok(!kit.has(second) && !kit.has(spare));
    assert.deepEqual(m.kitPlaces(null), new Map());
});

test('groups: by type, numbered notes are papers, unknown card and usb types find their group, the rest are finds', () => {
    const of = (type) => m.bagGroupOf({ type });
    assert.equal(of('lockpick'), 'tools');
    assert.equal(of('key'), 'keys');
    assert.equal(of('notes4'), 'papers');
    assert.equal(of('text_file'), 'papers');
    assert.equal(of('staff_badge'), 'keys');
    assert.equal(of('usb_thing'), 'tools');
    assert.equal(of('ship_in_bottle'), 'finds');
    assert.equal(of('technique_card'), null, 'a technique card is in no bag group');
});

test('technique cards (stage 3a): never kit, in no group, left out of the bag; the groups are the four', () => {
    const card = item('technique_card', 'Technique: Urgency', { technique_card: 'tech_urgency' });
    assert.equal(m.isTechniqueCard(card.scenarioData), true);
    assert.equal(m.isTechniqueCard({ type: 'keycard' }), false);
    assert.equal(m.isTechniqueCard(null), false);
    assert.equal(m.kitKind(card.scenarioData), null);
    assert.deepEqual(m.BAG_GROUPS.map(g => g.id), ['tools', 'keys', 'papers', 'finds']);
    const shape = m.groupBagItems([card, item('key', 'Shed key')], keyOf).map(g => [g.id, names(g.items)]);
    assert.deepEqual(shape, [['keys', ['Shed key']]]);
    assert.deepEqual(m.groupBagItems([card], keyOf), []);
    // A card the scenario marks trayPinned takes no pin
    const pinned = item('technique_card', 'Technique: Cover', { trayPinned: true });
    assert.deepEqual(m.effectivePins(null, [pinned, item('lockpick', 'Picks', { trayPinned: true })], keyOf), ['Picks']);
});

test('group order and the order inside a group do not depend on pick-up order', () => {
    const items = [item('ship', 'Ship'), item('notes2', 'Memo'), item('key', 'Shed key'), item('lockpick', 'Picks'),
        item('notes', 'Agenda'), item('key', 'Back key'), item('keycard', 'Aardvark card'), item('pin-cracker', 'Cracker')];
    const shape = (list) => m.groupBagItems(list, keyOf).map(g => [g.id, names(g.items)]);
    const want = [['tools', ['Picks', 'Cracker']], ['keys', ['Back key', 'Shed key', 'Aardvark card']],
        ['papers', ['Agenda', 'Memo']], ['finds', ['Ship']]];
    assert.deepEqual(shape(items), want);
    assert.deepEqual(shape([...items].reverse()), want);
    assert.deepEqual(m.groupBagItems([], keyOf), []);
});

test('two items of one name keep one order, by id', () => {
    const a = item('key', 'Key', { id: 'a' }), b = item('key', 'Key', { id: 'b' });
    assert.deepEqual(m.groupBagItems([b, a])[0].items, [a, b]);
    assert.deepEqual(m.groupBagItems([a, b])[0].items, [a, b]);
});

test('the words: observations, then description, then short description, else nothing', () => {
    assert.equal(m.bagItemWords({ observations: ' seen ', description: 'd' }), 'seen');
    assert.equal(m.bagItemWords({ observations: '  ', description: 'd' }), 'd');
    assert.equal(m.bagItemWords({ shortDescription: 's' }), 's');
    assert.equal(m.bagItemWords({ description: 5 }), '');
    assert.equal(m.bagItemWords(undefined), '');
});

test('two pins at most: a third is refused and nothing changes; kept per game', () => {
    const storage = memory();
    const s = m.createBagStore({ gameId: 7, storage });
    assert.equal(s.pins(), null, 'never set');
    assert.equal(s.setPinned('a', true).ok, true);
    assert.equal(s.setPinned('b', true).ok, true);
    assert.deepEqual(s.setPinned('c', true), { ok: false, pins: ['a', 'b'], reason: 'full' });
    assert.deepEqual(s.pins(), ['a', 'b']);
    assert.deepEqual(m.createBagStore({ gameId: 7, storage }).pins(), ['a', 'b'], 'after a reload');
    assert.equal(m.createBagStore({ gameId: 8, storage }).pins(), null, 'another game');
    assert.deepEqual(s.setPinned('a', false).pins, ['b']);
});

test('unpinning a scenario pin saves the rest, so it does not come back', () => {
    const s = m.createBagStore({ storage: memory() });
    assert.deepEqual(s.setPinned('a', false, ['a', 'b']).pins, ['b']);
    assert.deepEqual(s.pins(), ['b']);
});

test('prunePins drops what is no longer held', () => {
    const s = m.createBagStore({ storage: memory() });
    s.setPinned('a', true);
    s.setPinned('b', true);
    s.prunePins(['b', 'z']);
    assert.deepEqual(s.pins(), ['b']);
});

test('looked at is kept, once each', () => {
    const storage = memory();
    const s = m.createBagStore({ gameId: 1, storage });
    s.markSeen('a');
    s.markSeen('a');
    s.markSeen('');
    assert.deepEqual(JSON.parse(storage.map.get('be.bag.1')).seen, ['a']);
    assert.equal(m.createBagStore({ gameId: 1, storage }).isSeen('a'), true);
});

test('NEW: marked once, kept per game, and cleared when the player looks', () => {
    const storage = memory();
    const s = m.createBagStore({ gameId: 3, storage });
    assert.equal(s.isNew('a'), false);
    s.markNew('a');
    s.markNew('a');
    s.markNew('');
    assert.equal(s.isNew('a'), true);
    assert.equal(s.isSeen('a'), false);
    const again = m.createBagStore({ gameId: 3, storage });
    assert.equal(again.isNew('a'), true, 'after a reload');
    again.markSeen('a');
    assert.equal(again.isNew('a'), false);
    assert.equal(again.isSeen('a'), true);
    assert.equal(m.createBagStore({ gameId: 3, storage }).isNew('a'), false);
    again.markNew('a');
    assert.equal(again.isNew('a'), true, 'picked up again');
    again.markSeen('a');
    assert.equal(again.isNew('a'), false, 'already seen once: looking still clears NEW');
});

test('a store that throws on read and write still works for this page', () => {
    const storage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };
    const s = m.createBagStore({ storage });
    assert.equal(s.setPinned('a', true).ok, true);
    assert.deepEqual(s.pins(), ['a']);
    s.markSeen('a');
    assert.equal(s.isSeen('a'), true);
});

test('safeStorage: the browser store when it works, else one in memory', () => {
    const good = memory();
    assert.equal(m.safeStorage({ localStorage: good }), good);
    assert.equal(good.map.size, 0, 'the probe is removed');
    for (const win of [
        {},
        { get localStorage() { throw new Error('SecurityError'); } },
        { localStorage: { setItem() { throw new Error('quota'); } } },
    ]) {
        const s = m.safeStorage(win);
        s.setItem('k', 1);
        assert.equal(s.getItem('k'), '1');
    }
});

test('a damaged record starts fresh; wrong shapes are cleaned', () => {
    const open = (raw) => m.createBagStore({ gameId: 1, storage: memory({ 'be.bag.1': raw }) });
    for (const raw of ['{not json', 'null', '"text"', '42']) {
        const s = open(raw);
        assert.equal(s.pins(), null, raw);
        assert.equal(s.setPinned('a', true).ok, true, raw);
    }
    const s = open(JSON.stringify({ pins: ['a', 3, null, 'b', 'c'], seen: 'no' }));
    assert.deepEqual(s.pins(), ['a', 'b']);
    assert.equal(s.isSeen('a'), false);
    assert.equal(open(JSON.stringify({ pins: 'a' })).pins(), null);
});

test('effectivePins: trayPinned items start pinned (not kit, two at most) until the player sets their own', () => {
    const items = [item('phone', 'Phone', { trayPinned: true }), item('key', 'A', { trayPinned: true }),
        item('key', 'B'), item('key', 'C', { trayPinned: true }), item('key', 'D', { trayPinned: true })];
    assert.deepEqual(m.effectivePins(null, items, keyOf), ['A', 'C']);
    assert.deepEqual(m.effectivePins([], items, keyOf), [], 'the player unpinned both');
    assert.deepEqual(m.effectivePins(['B'], items, keyOf), ['B']);
});

// A bag tap on a tool with no words of its own showed only a highlight (live play: the card copier)
test('a tool with no words of its own says how it is used', () => {
    assert.equal(m.bagItemWords({ type: 'rfid_cloner' }), 'Use it at a card reader, or next to somebody carrying a card.');
    assert.equal(m.bagItemWords({ type: 'pin-cracker' }), 'Use it at a PIN pad: its lights help you work out the code.');
    assert.equal(m.bagItemWords({ type: 'fingerprint_kit' }), 'Tap something with prints on it to lift them.');
    for (const type of ['lockpick', 'lockpickset']) assert.equal(m.bagItemWords({ type }), 'Used to pick pin tumbler locks.');
    assert.equal(m.bagItemWords({ type: 'rfid_cloner', observations: 'Scratched.' }), 'Scratched.');
    assert.equal(m.bagItemWords({ type: 'notes' }), '');
});

test('a drop box whose name starts with "Your" does not read "Your Your"', () => {
    assert.equal(m.bagItemWords({ type: 'network_link', observations: 'Your Your laptop on Wall network socket. Open it.' }),
        'Your laptop on Wall network socket. Open it.');
    assert.equal(m.bagItemWords({ type: 'network_link', observations: 'your your LAPTOP.' }), 'your LAPTOP.');
    assert.equal(m.bagItemWords({ type: 'network_link', observations: 'Your drop box on Wall network socket.' }),
        'Your drop box on Wall network socket.');
});
