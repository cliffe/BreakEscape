// dispensers.js: which sprites are coffee, water or fridge dispensers, what a tap does (POST
// /dispense, the server's item shown through applyInventoryDelta, no inventory POST), the
// hold notice, decor made interactable, the readable fridge's Read / Take menu (action-menu.js)
// and the water_glass consumable (consumables.js). No static imports: stub window, import directly.
// Run with: bin/test-js test/js/dispensers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = (p) => pathToFileURL(join(here, '../../public/break_escape/js', p)).href;

globalThis.window = {};
const D = await import(js('systems/dispensers.js'));
const { objectActions } = await import(js('systems/action-menu.js'));
const C = await import(js('systems/consumables.js'));

let toasts, posts, deltas, emitted, responder;
function resetWindow(extra = {}) {
    toasts = []; posts = []; deltas = []; emitted = [];
    responder = () => ({ status: 200, body: { success: true, kind: 'coffee', added: [{ id: 'dispensed_coffee', type: 'coffee', name: 'Coffee', dispensedFrom: 'coffee' }], removed: [] } });
    globalThis.window = {
        breakEscapeConfig: { gameId: 7 },
        inventory: { items: [] },
        gameAlert: (msg, type) => toasts.push({ msg, type }),
        applyInventoryDelta: (d) => deltas.push(d),
        eventDispatcher: { emit: (n, d) => emitted.push({ n, d }) },
        soundManager: { play: () => {} },
        dispensers: D.dispenserHooks,
        menuIcons: { openHand: () => ({ src: 'hand.png' }) },
        handleObjectInteraction: (s) => { globalThis.window._handled = s; },
        ...extra
    };
    globalThis.fetch = async (url, opts) => {
        posts.push({ url, body: JSON.parse(opts.body) });
        const r = responder();
        if (r.throws) throw new Error('network');
        return { status: r.status, json: async () => r.body };
    };
}

const station = () => ({ roomId: 'open_plan', objectId: 'coffee_station', scenarioData: { id: 'coffee_station', type: 'coffee_station', sprite: 'coffee_station1', takeable: false, observations: 'The coffee station.' } });
const fridge = () => ({ roomId: 'P2', objectId: 'p2_fridge', scenarioData: { id: 'p2_fridge', type: 'notes', sprite: 'qdc_fridge1', readable: true, text: 'Rota', takeable: false } });
const cooler = () => ({ name: 'water_cooler1', objectId: 'P2_water_cooler1_61', scenarioData: { name: 'water_cooler', type: 'water_cooler', takeable: false, readable: false } });

test('kindOf: scenario objects by sprite, type, officeType and dispenses; decor by image name', () => {
    assert.equal(D.kindOf(station()), 'coffee');
    assert.equal(D.kindOf(fridge()), 'fridge');
    assert.equal(D.kindOf(cooler()), 'water');
    assert.equal(D.kindOf({ roomId: 'r', scenarioData: { id: 'k', type: 'appliance', officeType: 'kettle' } }), 'coffee');
    assert.equal(D.kindOf({ roomId: 'r', scenarioData: { id: 't', type: 'sink', dispenses: 'water' } }), 'water');
    assert.equal(D.kindOf({ roomId: 'r', scenarioData: { id: 'c', type: 'coffee_station', dispenses: false } }), null);
    assert.equal(D.kindOf({ roomId: 'r', scenarioData: { id: 'm', type: 'coffee_machine', takeable: true } }), null);
    assert.equal(D.kindOf({ roomId: 'r', scenarioData: { id: 'f', type: 'fridge', locked: true } }), null);
    assert.equal(D.kindOf({ roomId: 'r', scenarioData: { type: 'fridge' } }), null, 'no id: nothing to name');
    assert.equal(D.kindOf({ name: 'office-misc-cup2', objectId: 'P2_office-misc-cup2_3', scenarioData: {} }), null);
    assert.equal(D.kindOf({ name: 'coffee', objectId: 'inventory_coffee_1', scenarioData: { type: 'coffee' } }), null, 'an inventory item');
    assert.equal(D.kindOf({ _isNPC: true, name: 'fridge1', objectId: 'x' }), null);
});

test('claims: a plain dispenser is ours; a readable one is not (it gets the menu)', () => {
    assert.equal(D.claims(station()), true);
    assert.equal(D.claims(cooler()), true);
    assert.equal(D.claims(fridge()), false);
    assert.equal(D.readableKind(fridge()), 'fridge');
    assert.equal(D.readableKind(station()), null);
    const evidence = fridge(); evidence.scenarioData.contents = [{ id: 'x' }];
    assert.equal(D.readableKind(evidence), null, 'a container keeps its own interaction');
    assert.equal(D.claims(evidence), false);
});

test('dispenserId: the scenario id, else the decor object id', () => {
    assert.equal(D.dispenserId(station()), 'coffee_station');
    assert.equal(D.dispenserId(cooler()), 'P2_water_cooler1_61');
});

test('label adds what E gives', () => {
    assert.equal(D.label(station(), 'The coffee station.'), 'The coffee station. Take a coffee.');
    assert.equal(D.label(cooler(), null), 'Take a glass of water.');
    assert.equal(D.label(fridge(), 'Staff fridge'), 'Staff fridge Take something to eat.');
    assert.equal(D.label({ roomId: 'r', scenarioData: { id: 'd', type: 'desk' } }, 'A desk.'), 'A desk.');
});

test('use: POSTs only the dispenser id and shows the server item as a delta', async () => {
    resetWindow();
    const d = new D.Dispensers();
    const r = await d.use(station());
    assert.equal(r.action, 'taken');
    assert.equal(posts.length, 1);
    assert.equal(posts[0].url, '/break_escape/games/7/dispense');
    assert.deepEqual(posts[0].body, { dispenser_id: 'coffee_station' });
    assert.equal(deltas.length, 1);
    assert.equal(deltas[0].added[0].id, 'dispensed_coffee');
    assert.deepEqual(toasts.map(t => t.msg), ['You pour a coffee.']);
    assert.equal(emitted[0].n, 'item_dispensed');
    assert.ok(!posts.some(p => p.url.endsWith('/inventory')), 'no second inventory POST');
});

test('use: the fridge item name comes from the server answer', async () => {
    resetWindow();
    responder = () => ({ status: 200, body: { success: true, kind: 'fridge', added: [{ id: 'dispensed_food', type: 'pizza_boxes1', name: 'Pizza', dispensedFrom: 'fridge' }], removed: [] } });
    const r = await new D.Dispensers().use(fridge());
    assert.equal(r.item.type, 'pizza_boxes1');
    assert.deepEqual(toasts.map(t => t.msg), ['You take a pizza from the fridge.']);
});

test('use: already holding one gives the notice with no request', async () => {
    resetWindow({ inventory: { items: [{ scenarioData: { id: 'dispensed_water', type: 'water_glass' } }] } });
    const r = await new D.Dispensers().use(cooler());
    assert.equal(r.action, 'held');
    assert.equal(posts.length, 0);
    assert.deepEqual(toasts.map(t => t.msg), ['You already have a glass of water.']);
});

test('use: the server\'s held answer, a 403 and a network error each add nothing', async () => {
    resetWindow();
    responder = () => ({ status: 200, body: { success: false, held: true, kind: 'coffee', message: 'You already have a coffee.' } });
    assert.equal((await new D.Dispensers().use(station())).action, 'held');
    responder = () => ({ status: 403, body: { success: false, reason: 'out_of_reach' } });
    assert.equal((await new D.Dispensers().use(station())).action, 'refused');
    responder = () => ({ throws: true });
    assert.equal((await new D.Dispensers().use(station())).action, 'error');
    assert.equal(posts.length, 4, 'a network error is retried once');
    assert.equal(deltas.length, 0);
    assert.deepEqual(toasts.map(t => t.msg), ['You already have a coffee.', D.MSG_OUT_OF_REACH, D.MSG_RETRY]);
});

test('use: a 5xx whose first try committed retries into held; the server item still reaches the tray', async () => {
    resetWindow();
    const served = { id: 'dispensed_coffee', type: 'coffee', name: 'Coffee', dispensed: true, dispensedFrom: 'coffee' };
    const answers = [
        { status: 502, body: null },
        { status: 200, body: { success: false, held: true, kind: 'coffee', item: served, message: 'You already have a coffee.' } }
    ];
    responder = () => answers.shift();
    const r = await new D.Dispensers().use(station());
    assert.equal(posts.length, 2, 'the 5xx is retried once');
    assert.equal(r.action, 'held');
    assert.equal(deltas.length, 1, 'the held item is applied as a delta');
    assert.deepEqual(deltas[0], { added: [served], removed: [] });
    assert.deepEqual(toasts.map(t => t.msg), ['You already have a coffee.']);
});

test('use: a held answer while the tray already shows the item adds nothing more', async () => {
    resetWindow();
    let first = true;
    responder = () => ({ status: 200, body: { success: false, held: true, kind: 'coffee', item: { id: 'dispensed_coffee' } } });
    window.applyInventoryDelta = (d) => { deltas.push(d); };
    const d = new D.Dispensers();
    // Tray gains the item between the client's own check and the answer (another tab's sync)
    window.inventory = { get items() { if (first) { first = false; return []; } return [{ scenarioData: { id: 'dispensed_coffee' } }]; } };
    assert.equal((await d.use(station())).action, 'held');
    assert.equal(deltas.length, 0);
});

test('offers: out-of-play, container and trigger dispensers are never taken from (the server rule)', async () => {
    resetWindow();
    const with_ = (extra) => { const s = station(); Object.assign(s.scenarioData, extra); return s; };
    for (const f of D.OUT_OF_PLAY_FIELDS) {
        assert.equal(D.kindOf(with_({ [f]: false })), null, `${f}: false`);
        assert.equal(D.kindOf(with_({ [f]: true })), 'coffee', `${f}: true`);
    }
    assert.equal(D.offers(station()), true);
    assert.equal(D.offers(fridge()), true, 'the readable fridge offers Take');
    for (const extra of [{ contents: [{ id: 'x' }] }, { triggerOnInteract: 'x' }, { text: 'no readable flag' }, { readable: 'yes' }, { active: false }]) {
        assert.equal(D.offers(with_(extra)), false, JSON.stringify(extra));
        assert.equal((await new D.Dispensers().use(with_(extra))).action, 'none', JSON.stringify(extra));
    }
    assert.equal(D.offers(with_({ contents: [] })), true, 'an empty contents list is no role');
    assert.equal(posts.length, 0);
});

test('use: a non-dispenser does nothing', async () => {
    resetWindow();
    assert.equal((await new D.Dispensers().use({ roomId: 'r', scenarioData: { id: 'desk', type: 'desk' } })).action, 'none');
    assert.equal(posts.length, 0);
});

test('syncRoom makes decor dispensers interactable and leaves other sprites alone', () => {
    const c = cooler();
    const bare = { name: 'kettle1', objectId: 'P2_kettle1_52' };
    const cup = { name: 'office-misc-cup2', objectId: 'P2_office-misc-cup2_9', scenarioData: {}, interactable: false };
    const obj = station(); obj.interactable = 'unchanged';
    resetWindow({ rooms: { P2: { objects: { a: c, b: bare, c: cup, d: obj } } } });
    assert.equal(new D.Dispensers().syncRoom('P2'), 2);
    assert.equal(c.interactable, true);
    assert.equal(bare.interactable, true);
    assert.equal(bare.scenarioData.type, 'kettle');
    assert.equal(cup.interactable, false);
    assert.equal(obj.interactable, 'unchanged');
    assert.equal(new D.Dispensers().syncRoom('nowhere'), 0);
});

test('syncRoom gives a decor machine flagged inert its hand cursor back', async () => {
    const { dropHandCursorIfInert, restoreInteractive } = await import(js('utils/inert-object.js'));
    const c = cooler(); c.scenarioData = { name: 'water-cooler', type: 'water-cooler', takeable: false, readable: false };
    c.input = { cursor: 'pointer' };
    dropHandCursorIfInert(c);
    assert.equal(c.inertDecor, true); assert.equal(c.input.cursor, undefined);
    resetWindow({ rooms: { P2: { objects: { a: c } } }, inertObject: { restoreInteractive } });
    new D.Dispensers().syncRoom('P2');
    assert.equal(c.inertDecor, false);
    assert.equal(c.input.cursor, 'pointer');
});

test('action menu: the readable fridge offers Read it and Take something to eat', () => {
    resetWindow();
    const f = fridge();
    const actions = objectActions(f);
    assert.deepEqual(actions.map(a => a.label), ['Read it', 'Take something to eat']);
    assert.ok(actions[1].icon, 'take has the open-hand icon');
    actions[0].onSelect();
    assert.equal(window._handled, f, 'Read it runs the normal interaction');
    assert.equal(f._beActionMenuBypass, undefined, 'bypass cleared afterwards');
    assert.deepEqual(objectActions(station()), [], 'a plain dispenser has no menu');
});

test('consumables: a glass of water is a drink that heals 10', () => {
    const glass = { id: 'dispensed_water', type: 'water_glass', name: 'Glass of water', consumable: true, takeable: true };
    assert.equal(C.consumableHealAmount(glass, { inInventory: true }), 10);
    assert.equal(C.consumableKind(glass), 'drink');
    assert.equal(C.consumableKind({ type: 'cake1' }), 'food');
    assert.equal(C.consumableKind({ type: 'pizza_boxes1' }), 'food');
    assert.equal(C.consumableHealAmount({ type: 'coffee', consumable: true }), 15);
});

test('consumables: a dispensed item is used up from the inventory with a sound at full health', () => {
    const item = { scenarioData: { id: 'dispensed_food', type: 'cake1', name: 'Cake', consumable: true, takeable: true } };
    const sounds = []; const notes = []; let usedUp = null;
    globalThis.window = {};
    const healed = C.useConsumable(item, {
        playerHealth: { isKO: () => false, getHP: () => 100, getMaxHP: () => 100, heal: () => { throw new Error('no heal at full HP'); } },
        inventoryItems: [item],
        notify: (m) => notes.push(m),
        playSound: (n) => sounds.push(n),
        noCombat: false,
        useUp: (s) => { usedUp = s; }
    });
    assert.equal(healed, 0);
    assert.deepEqual(sounds, ['eat_snack']);
    assert.deepEqual(notes, ['You eat the cake.']);
    assert.equal(usedUp, item);
});

test('use: a spoiled dispenser gives nothing and posts nothing', async () => {
    resetWindow({ spoiledRefusal: () => true });
    let posts = 0;
    const real = globalThis.fetch;
    globalThis.fetch = async () => { posts++; };
    try {
        assert.deepEqual(await new D.Dispensers().use(station()), { action: 'spoiled', kind: 'coffee' });
        assert.equal(posts, 0);
    } finally { globalThis.fetch = real; }
});
