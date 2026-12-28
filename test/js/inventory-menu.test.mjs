// The inventory click menu (feedback plan, section 5): a menu only for an item with
// more than one action, its entries in order, the greyed "Drop here" between rooms or
// in a doorway, the entries mapped onto the existing functions, and the overlay itself
// (keys 1 to 3, Esc, a greyed entry that does nothing).
// Run with: node test/js/inventory-menu.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const {
    inventoryMenuFor, openInventoryItemMenu, dropBlockedReason, hasTriggerOnInteract, slotPoint, inventoryMenuIcon
} = await import(pathToFileURL(join(js, 'systems/inventory-menu.js')).href);
const { showInteractionMenu, isInteractionMenuOpen, closeInteractionMenu } = await import(pathToFileURL(join(js, 'ui/interaction-menu.js')).href);

// A tray element: the item's data on an <img>, held in window.inventory.items.
const items = [];
const held = (data) => { const el = { scenarioData: { ...data, takeable: false }, alt: data.name }; items.push(el); return el; };
const menu = (el, dropBlocked = null) => inventoryMenuFor(el, { inventoryItems: items, dropBlocked });
const labels = (entries) => entries && entries.map(e => e.label);

// The eight droppable items in today's scenarios, as authored (lab_physical_pentest,
// test_needs_sims, test_npc_needs). None has triggerOnInteract.
const SCENARIO_DROPPABLES = [
    { id: 'kit_deviceB', type: 'usb', name: 'BadUSB', sprite: 'icon_deviceB', droppable: true, needsTag: 'usb_device' },
    { id: 'kit_usb', type: 'usb', name: 'USB storage stick', sprite: 'usb_bowl1', droppable: true, needsTag: 'usb_device' },
    { id: 'kit_qr', type: 'notes', name: 'QR code card', sprite: 'qr_card', droppable: true, needsTag: 'qr_code' },
    { id: 'kit_cable', type: 'usb', name: 'Charging cable', sprite: 'charging_cable', droppable: true, needsTag: 'charging_cable' },
    { id: 'parcel', type: 'm09_box_taped1', name: 'Parcel for Amara', droppable: true, needsTag: 'post' },
    { id: 'player_mugs', type: 'dirty_mugs1', name: 'Dirty Mugs', droppable: true, needsTag: 'dirty_mugs' },
    { id: 'cake', type: 'cake1', name: 'Cake', droppable: true, affordance: { magnet: { tempt: 30 } } },
    { id: 'sample_binder', type: 'book1', name: 'Sample Binder', droppable: true, needsTag: 'found_item' }
];

test('every droppable item in the scenarios shows "Drop here" and "Examine"', () => {
    for (const data of SCENARIO_DROPPABLES) {
        // the cake is a consumable and a magnet: it also offers "Eat", after "Drop here" (next test)
        const want = data.id === 'cake' ? ['Drop here', 'Eat', 'Examine'] : ['Drop here', 'Examine'];
        assert.deepEqual(labels(menu(held(data))), want, data.id);
    }
});

test('a magnet consumable (m06 pizza, cake) offers "Drop here" first, then Eat, then Examine', () => {
    const mag = { magnet: { tempt: 60, servings: 2, perPerson: 1 } };
    const pizza = { id: 'pizza', type: 'pizza_boxes', name: 'Leftover Pizza', takeable: true, droppable: true, affordance: mag };
    assert.deepEqual(labels(menu(held(pizza))), ['Drop here', 'Eat', 'Examine']);
    assert.deepEqual(labels(menu(held({ id: 'cake', type: 'cake1', name: 'Cake', droppable: true, affordance: mag }))), ['Drop here', 'Eat', 'Examine']);
    assert.deepEqual(menu(held(pizza)).map(e => e.id), ['drop', 'use', 'examine'], 'Eat is still the use action');
    assert.deepEqual(labels(menu(held({ ...pizza, healAmount: 0 }))), ['Drop here', 'Examine'], 'healAmount 0 opts out');
});

test('a non-magnet droppable consumable keeps Eat or Drink first, then "Drop here" and "Examine"', () => {
    assert.deepEqual(labels(menu(held({ id: 'p2', type: 'pizza_boxes', droppable: true }))), ['Eat', 'Drop here', 'Examine'], 'pizza without a magnet block');
    assert.deepEqual(labels(menu(held({ id: 'p3', type: 'pizza_boxes', droppable: true, affordance: { satisfies: ['hunger'] } }))), ['Eat', 'Drop here', 'Examine'], 'affordance without magnet');
    assert.deepEqual(labels(menu(held({ id: 'c', type: 'coffee', droppable: true }))), ['Drink', 'Drop here', 'Examine']);
    assert.deepEqual(labels(menu(held({ id: 'k', type: 'first_aid_kit', droppable: true }))), ['Use', 'Drop here', 'Examine']);
});

test('the scenario files still mark exactly those droppables, none with triggerOnInteract', () => {
    const root = join(js, '../../../scenarios');
    const found = [];
    for (const s of ['lab_physical_pentest', 'test_needs_sims', 'test_npc_needs']) {
        const text = readFileSync(join(root, s, 'scenario.json.erb'), 'utf8');
        // each "droppable": true belongs to the nearest "id" before it
        const re = /"droppable":\s*true/g;
        let m;
        while ((m = re.exec(text))) {
            const before = text.slice(0, m.index);
            const id = [...before.matchAll(/"id":\s*"([^"]+)"/g)].pop()?.[1];
            const block = text.slice(before.lastIndexOf('{'), text.indexOf('}', m.index));
            assert.ok(!/triggerOnInteract/.test(block), `${s} ${id} has triggerOnInteract`);
            found.push(id);
        }
    }
    assert.deepEqual(found.sort(), SCENARIO_DROPPABLES.map(d => d.id).sort());
});

test('a droppable item with triggerOnInteract: "Use" (or its useLabel), "Drop here", "Examine"', () => {
    assert.deepEqual(labels(menu(held({ id: 'b', name: 'Beacon', droppable: true, triggerOnInteract: [] }))),
        ['Use', 'Drop here', 'Examine']);
    assert.deepEqual(labels(menu(held({ id: 'b2', name: 'Beacon', droppable: true, useLabel: 'Switch on', triggerOnInteract: [{}] }))),
        ['Switch on', 'Drop here', 'Examine']);
    assert.deepEqual(menu(held({ id: 'b3', droppable: true, triggerOnInteract: [] })).map(e => e.id), ['use', 'drop', 'examine']);
});

test('every other item has no menu: its click does what it did before', () => {
    const others = [
        { type: 'phone', id: 'phone', name: 'Your Phone', phoneId: 'player_phone' },
        { type: 'lockpick', id: 'lockpick', name: 'Lock Pick Kit' },
        { type: 'key_ring', name: 'Key Ring', allKeys: [] },
        { type: 'briefcase', id: 'case', name: 'Briefcase', contents: [] },
        { type: 'notes', id: 'memo', name: 'Memo', readable: true, text: 'Hi' },
        { type: 'coffee', id: 'coffee', name: 'Coffee', consumable: true },
        { type: 'network_link', id: 'link_1', name: 'Network link' },
        { type: 'usb', id: 'plain_usb', name: 'USB', droppable: false },
        { type: 'mug', id: 'mug', name: 'Mug', droppable: 'true' },        // only a real boolean
        { type: 'notepad', id: 'notepad', name: 'Notepad' }
    ];
    for (const data of others) assert.equal(menu(held(data)), null, data.type);
});

test('an item no longer in the inventory, or with no data, has no menu', () => {
    assert.equal(menu({ scenarioData: { id: 'gone', droppable: true } }), null);
    assert.equal(menu({}), null);
    assert.equal(menu(null), null);
});

test('a carried vest with nothing to read keeps its one click (not droppable, no observations: no menu)', () => {
    // As the lab gives it (give_item): wearable, not droppable
    const vest = held({ id: 'kit_hivis_vest', type: 'aes_hivis_hook1', name: 'Hi-vis courier vest',
        sprite: 'aes_hivis_hook1', wearable: { costume: 'courier', global: 'courier_ready' } });
    assert.equal(menu(vest), null);
    assert.equal(openInventoryItemMenu(vest, 0, 0, { ctx: { inventoryItems: items }, showInteractionMenu: () => assert.fail('no menu') }), false);
    // and the lab still authors it so
    const text = readFileSync(join(js, '../../../scenarios/lab_physical_pentest/scenario.json.erb'), 'utf8');
    const start = text.indexOf('"id": "kit_hivis_vest"');
    const block = text.slice(start, text.indexOf('"observations"', start));
    assert.ok(block.length > 0 && !/"droppable"/.test(block), 'the carried vest is not droppable');
    assert.ok(/"wearable"/.test(block), 'the carried vest is wearable');
});

test('hasTriggerOnInteract is the chain\'s own first test', () => {
    assert.equal(hasTriggerOnInteract({ triggerOnInteract: [] }), true);
    assert.equal(hasTriggerOnInteract({ triggerOnInteract: {} }), false);
    assert.equal(hasTriggerOnInteract(null), false);
    const inter = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
    const trig = inter.indexOf('if (hasTriggerOnInteract(sprite.scenarioData)) {');
    const drop = inter.indexOf('if (isDroppableInventoryItem(sprite, window.inventory?.items)) {');
    assert.ok(trig > 0 && drop > trig, 'the trigger branch comes before the drop branch');
});

test('"Drop here" is greyed with a reason between rooms or in a doorway', () => {
    const rooms = {
        office: { doorSprites: [{ x: 100, y: 100, displayWidth: 32, displayHeight: 64 }] },
        hall: { doorSprites: [{ x: 300, y: 100, displayWidth: 32, displayHeight: 32, active: false }] }
    };
    const player = (x, feetY) => ({ x, y: feetY - 5, body: { center: { x }, y: feetY - 10, height: 10 } });
    assert.match(dropBlockedReason({ currentPlayerRoom: null, rooms }), /between rooms/);
    assert.match(dropBlockedReason({ currentPlayerRoom: 'nowhere', rooms }), /between rooms/);
    assert.match(dropBlockedReason({ currentPlayerRoom: 'office', rooms, player: player(100, 120) }), /doorway/);
    assert.equal(dropBlockedReason({ currentPlayerRoom: 'office', rooms, player: player(200, 200) }), null);
    // an opened (inactive) door is no doorway
    assert.equal(dropBlockedReason({ currentPlayerRoom: 'office', rooms, player: player(300, 100) }), null);

    const entries = menu(held(SCENARIO_DROPPABLES[0]), 'You are in a doorway. Step into the room first.');
    assert.deepEqual(entries[0], { id: 'drop', label: 'Drop here', disabled: true, reason: 'You are in a doorway. Step into the room first.' });
    assert.equal(entries[1].disabled, undefined);
});


// UX slice 4 R1 m1: menu entries carry icons, at whole-number scale
test('every tray menu entry has a pixel icon: the item picture for Use, shared icons for Drop and Examine', () => {
    const el = held({ id: 'b10', name: 'Beacon', droppable: true, triggerOnInteract: [] });
    Object.assign(el, { src: '/x/beacon.png', naturalWidth: 20, naturalHeight: 16 });
    let shown;
    openInventoryItemMenu(el, 10, 20, {
        ctx: { inventoryItems: items, dropBlocked: null },
        window: {},
        dropBlockedReason: () => null,
        showInteractionMenu: (entries) => { shown = entries; }
    });
    assert.deepEqual(shown.map(e => e.icon), [
        { src: '/x/beacon.png', width: 60, height: 48 },
        { src: '/break_escape/assets/icons/menu-drop.png', width: 64, height: 64 },
        { src: '/break_escape/assets/icons/menu-examine.png', width: 64, height: 64 }
    ]);
    // The two shared icons are 32x32 PNGs, drawn at 2x like the hand icon
    for (const f of ['menu-drop.png', 'menu-examine.png']) {
        const b = readFileSync(join(js, '../assets/icons', f));
        assert.equal(b.toString('ascii', 1, 4), 'PNG', f);
        assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [32, 32], f);
    }
    // A picture larger than the 64px box is never shrunk (R2 m6): it gets the shared open hand,
    // drawn at a whole-number scale; one that fits is scaled up by a whole number
    const hand = inventoryMenuIcon('use', { src: 'a.png', naturalWidth: 100, naturalHeight: 50 });
    assert.deepEqual(hand, { src: '/break_escape/assets/icons/hand_frames.png', frame: 0, cols: 4, cell: 32 });
    assert.equal(Number.isInteger(64 / hand.cell), true);
    assert.equal(inventoryMenuIcon('use', { src: 'a.png', naturalWidth: 65, naturalHeight: 10 }).src, hand.src);
    assert.deepEqual(inventoryMenuIcon('use', { src: 'a.png', naturalWidth: 64, naturalHeight: 30 }), { src: 'a.png', width: 64, height: 30 });
    assert.deepEqual(inventoryMenuIcon('use', { src: 'a.png', naturalWidth: 30, naturalHeight: 25 }), { src: 'a.png', width: 60, height: 50 });
    assert.equal(inventoryMenuIcon('use', {}), undefined);
    // The rendered menu draws them
    showInteractionMenu(shown, 10, 20, 'Beacon', { numberKeys: true });
    assert.equal(document.querySelectorAll('#be-interaction-menu .be-im-icon').length, 3);
    closeInteractionMenu();
});
test('the tray click maps the entries onto drop, examine and use', () => {
    const calls = [];
    const el = held({ id: 'b9', name: 'Beacon', droppable: true, triggerOnInteract: [] });
    let shown;
    const opened = openInventoryItemMenu(el, 10, 20, {
        ctx: { inventoryItems: items, dropBlocked: null },
        window: { handleObjectInteraction: (s) => calls.push(['use', s]), examineHeldItem: (s) => calls.push(['examine', s]) },
        dropInventoryItem: (s) => calls.push(['drop', s]),
        dropBlockedReason: () => null,
        showInteractionMenu: (entries, x, y, title, opts) => { shown = { title, entries, x, y, opts }; }
    });
    assert.equal(opened, true);
    assert.equal(shown.title, 'Beacon');
    assert.deepEqual([shown.x, shown.y], [10, 20]);
    assert.deepEqual({ ...shown.opts, onOutsideTap: undefined }, { numberKeys: true, holdKeys: true, onOutsideTap: undefined }, 'no fight: holds the game keys');
    assert.deepEqual(shown.entries.map(e => e.label), ['Use', 'Drop here', 'Examine']);
    shown.entries.forEach(e => e.onSelect());
    assert.deepEqual(calls, [['use', el], ['drop', el], ['examine', el]]);

    // a fight in the room: the menu leaves the game keys alone
    let fightShown;
    openInventoryItemMenu(el, 10, 20, {
        ctx: { inventoryItems: items, dropBlocked: null },
        window: { roomHasActiveHostile: () => true },
        dropBlockedReason: () => null,
        showInteractionMenu: (entries, x, y, title, opts) => { fightShown = opts; }
    });
    assert.deepEqual({ ...fightShown, onOutsideTap: undefined }, { numberKeys: true, holdKeys: false, onOutsideTap: undefined });

    // no menu: the caller runs the click as before
    const phone = held({ type: 'phone', id: 'p', name: 'Phone' });
    assert.equal(openInventoryItemMenu(phone, 0, 0, { ctx: { inventoryItems: items }, showInteractionMenu: () => assert.fail('no menu') }), false);
});

test('the tray click asks the menu first, then runs the click as before', () => {
    const inv = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
    assert.match(inv, /if \(window\.openInventoryItemMenu\?\.\(this, e\?\.clientX, e\?\.clientY\)\) return;\s*\n\s*if \(window\.handleObjectInteraction\)/);
});

test('the overlay: heading, entries, keys 1 to 3, Esc, a greyed entry does nothing', () => {
    const picked = [];
    const open = () => showInteractionMenu([
        { label: 'Drop here', detail: 'You are in a doorway. Step into the room first.', disabled: true, onSelect: () => picked.push('drop') },
        { label: 'Examine', onSelect: () => picked.push('examine') }
    ], 50, 50, 'BadUSB', { numberKeys: true });
    const key = (k) => document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true }));

    open();
    assert.equal(isInteractionMenuOpen(), true);
    assert.equal(document.querySelector('#be-interaction-menu .be-im-title').textContent, 'BadUSB');
    const buttons = [...document.querySelectorAll('.be-im-item')];
    assert.deepEqual(buttons.map(b => b.querySelector('.be-im-label').textContent), ['Drop here', 'Examine']);
    assert.equal(buttons[0].getAttribute('aria-disabled'), 'true');
    assert.match(buttons[0].querySelector('.be-im-detail').textContent, /doorway/);

    buttons[0].click();               // greyed: nothing happens, the menu stays
    key('1');
    assert.deepEqual(picked, []);
    assert.equal(isInteractionMenuOpen(), true);

    key('2');                          // Examine
    assert.deepEqual(picked, ['examine']);
    assert.equal(isInteractionMenuOpen(), false);

    open();
    key('Escape');
    assert.equal(isInteractionMenuOpen(), false);
    key('2');                          // closed: number keys do nothing
    assert.deepEqual(picked, ['examine']);

    open();
    document.querySelectorAll('.be-im-item')[1].click();
    assert.deepEqual(picked, ['examine', 'examine']);
    closeInteractionMenu();
});

test('the disambiguation menu keeps its heading and takes no number keys', async () => {
    const picked = [];
    showInteractionMenu([{ label: 'Memo', onSelect: () => picked.push(1) }, { label: 'Guard', onSelect: () => picked.push(2) }], 0, 0);
    assert.equal(document.querySelector('#be-interaction-menu .be-im-title').textContent, 'Interact with…');
    document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: '1', bubbles: true }));
    assert.deepEqual(picked, []);
    closeInteractionMenu();
});

// ---- Code review R1 (engine feedback changes) ----

// m1: the tray menu has the busy guard of action-menu.js maybeShowObjectActionMenu
test('no menu over a minigame or an open menu: the click is taken and nothing opens', () => {
    const el = held({ id: 'busy1', name: 'Box', droppable: true });
    const calls = [];
    const deps = (w) => ({
        ctx: { inventoryItems: items, dropBlocked: null },
        window: { ...w, handleObjectInteraction: () => calls.push('click') },
        showInteractionMenu: () => calls.push('menu')
    });
    assert.equal(openInventoryItemMenu(el, 5, 5, deps({ MinigameFramework: { currentMinigame: {} } })), true);
    assert.equal(openInventoryItemMenu(el, 5, 5, deps({ isInteractionMenuOpen: () => true })), true);
    assert.deepEqual(calls, [], 'no menu, and the click does not fall through to the item');
    assert.equal(openInventoryItemMenu(el, 5, 5, deps({ MinigameFramework: { currentMinigame: null }, isInteractionMenuOpen: () => false })), true);
    assert.deepEqual(calls, ['menu']);
    // the same guard as action-menu.js
    const am = readFileSync(join(js, 'systems/action-menu.js'), 'utf8');
    assert.match(am, /window\.MinigameFramework && window\.MinigameFramework\.currentMinigame/);
    assert.match(am, /window\.isInteractionMenuOpen && window\.isInteractionMenuOpen\(\)/);
});

// m8: "Drop here" is checked again when it is chosen
test('"Drop here" checks the doorway again when chosen, and shows the reason instead of dropping', () => {
    const el = held({ id: 'walker', name: 'Parcel', droppable: true });
    const dropped = [];
    const alerts = [];
    let reason = null;
    let shown;
    openInventoryItemMenu(el, 5, 5, {
        ctx: { inventoryItems: items, dropBlocked: null },
        window: { gameAlert: (...a) => alerts.push(a) },
        dropBlockedReason: () => reason,
        dropInventoryItem: (s) => dropped.push(s),
        showInteractionMenu: (entries) => { shown = entries; }
    });
    const drop = shown.find(e => e.label === 'Drop here');
    assert.equal(drop.disabled, false, 'usable when the menu opened');
    reason = 'You are in a doorway. Step into the room first.';   // walked into a doorway
    drop.onSelect();
    assert.deepEqual(dropped, []);
    assert.deepEqual(alerts, [['You are in a doorway. Step into the room first.', 'warning', 'Drop here', 3000, { plainText: true }]]);
    reason = null;                                                 // stepped back in
    drop.onSelect();
    assert.deepEqual(dropped, [el]);
});

test('by default the re-check reads the live window: between rooms at click time blocks the drop', () => {
    const el = held({ id: 'walker2', name: 'Parcel', droppable: true });
    const dropped = [];
    const w = { currentPlayerRoom: 'office', rooms: { office: { doorSprites: [] } }, player: { x: 10, y: 10 }, gameAlert() {} };
    let shown;
    openInventoryItemMenu(el, 5, 5, {
        ctx: { inventoryItems: items, dropBlocked: null }, window: w,
        dropInventoryItem: (s) => dropped.push(s),
        showInteractionMenu: (entries) => { shown = entries; }
    });
    w.currentPlayerRoom = null;
    shown[0].onSelect();
    assert.deepEqual(dropped, []);
    w.currentPlayerRoom = 'office';
    shown[0].onSelect();
    assert.deepEqual(dropped, [el]);
});

// m9: placement with no pointer, number hints and focus
test('a click with no pointer position places the menu over the item\'s slot', () => {
    const el = held({ id: 'nopointer', name: 'Parcel', droppable: true });
    el.getBoundingClientRect = () => ({ left: 300, top: 500, width: 40, height: 40 });
    let at;
    const deps = { ctx: { inventoryItems: items, dropBlocked: null }, window: {},
        showInteractionMenu: (entries, x, y) => { at = [x, y]; } };
    openInventoryItemMenu(el, 0, 0, deps);
    assert.deepEqual(at, [320, 500]);
    openInventoryItemMenu(el, undefined, undefined, deps);
    assert.deepEqual(at, [320, 500]);
    openInventoryItemMenu(el, 12, 34, deps);
    assert.deepEqual(at, [12, 34], 'a real pointer position is kept');
    assert.deepEqual(slotPoint({}), { x: undefined, y: undefined });
    assert.deepEqual(slotPoint({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }), { x: undefined, y: undefined });
});

test('a number-key menu shows each entry\'s key and focuses its first usable entry', () => {
    showInteractionMenu([
        { label: 'Drop here', detail: 'You are in a doorway.', disabled: true, onSelect() {} },
        { label: 'Examine', onSelect() {} }
    ], 50, 50, 'BadUSB', { numberKeys: true });
    const buttons = [...document.querySelectorAll('.be-im-item')];
    assert.deepEqual(buttons.map(b => b.querySelector('.be-im-key')?.textContent), ['1.', '2.']);
    assert.deepEqual(buttons.map(b => b.querySelector('.be-im-label').textContent), ['Drop here', 'Examine'], 'the label itself is unchanged');
    assert.ok(document.activeElement === buttons[1], 'focus on Examine, the first usable entry');
    closeInteractionMenu();

    // no number keys: no key hints, focus left alone
    showInteractionMenu([{ label: 'Memo', onSelect() {} }, { label: 'Guard', onSelect() {} }], 0, 0);
    assert.ok(document.querySelector('.be-im-key') === null);
    assert.notEqual(document.activeElement?.className, 'be-im-item');
    closeInteractionMenu();
});

test('a 0,0 position is no position: the menu is not pinned to the top-left corner', () => {
    const src = readFileSync(join(js, 'ui/interaction-menu.js'), 'utf8');
    const at = src.indexOf('if (clientX === 0 && clientY === 0) { clientX = undefined; clientY = undefined; }');
    assert.ok(at > 0 && at < src.indexOf('let x = (clientX ?? window.innerWidth / 2)'), 'cleared before the fallback is read');
});

// UX feedback slice 3a (main2-16): a small image icon drawn at the exact size asked for,
// centred, never scaled by a fraction; a sheet frame scales to the 64px box.
test('menu icons: an exact-size image is centred at that size, a sheet frame fills the box', () => {
    showInteractionMenu([
        { label: 'Copy it', icon: { src: '/a/rfid_cloner.png', width: 22, height: 44 }, onSelect() {} },
        { label: 'Take it', icon: { src: '/a/hand_frames.png', frame: 0, cols: 4, cell: 32 }, onSelect() {} },
        { label: 'Talk', icon: { src: '/a/talk.png' }, onSelect() {} }
    ], 50, 50, 'Card');
    const icons = [...document.querySelectorAll('.be-im-item .be-im-icon')];
    assert.equal(icons.length, 3);
    assert.equal(icons[0].style.backgroundSize, '22px 44px');
    assert.equal(icons[0].style.backgroundPosition, 'center');
    assert.equal(icons[1].style.backgroundSize, '256px auto', 'the 128px sheet at x2');
    assert.equal(icons[2].style.backgroundSize, 'contain', 'an image with no size keeps the old rule');
    closeInteractionMenu();
});

// UX slice 3a R1 M1: a menu entry's detail shows in full. With a 64px icon in the row the
// old two-line clamp cut the Copy entry's last sentence (the one that tells Copy from Take).
test('no menu detail is clamped or cut with an ellipsis', () => {
    showInteractionMenu([
        { label: 'Copy it', detail: 'Read the card and save a copy on the card copier. The card stays where it is.',
            icon: { src: '/a/rfid_cloner.png', width: 22, height: 44 }, onSelect() {} }
    ], 50, 50, 'Card');
    const css = document.getElementById('be-interaction-menu-styles').textContent;
    const rule = css.match(/#be-interaction-menu \.be-im-detail \{([^}]*)\}/);
    assert.ok(rule, 'the detail has a rule');
    assert.doesNotMatch(rule[1], /line-clamp|text-overflow|overflow\s*:\s*hidden|white-space\s*:\s*nowrap|max-height|-webkit-box/,
        'the detail wraps to as many lines as it needs');
    // Only the room's own touch menu may shorten (be-im-short, more-below-tap.test.mjs); never this one.
    const rest = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/#be-interaction-menu\.be-im-short [^{]*\{[^}]*\}/g, '');
    assert.doesNotMatch(rest, /ellipsis|line-clamp/, 'nothing else in the menu is cut with an ellipsis');
    assert.equal(document.getElementById('be-interaction-menu').classList.contains('be-im-short'), false, 'an item menu is never shortened');
    const detail = document.querySelector('.be-im-detail');
    assert.match(detail.textContent, /The card stays where it is\.$/, 'the whole detail is in the entry');
    closeInteractionMenu();
});

// ── Keyring K3b (CREDENTIAL_KEYRING_PLAN.md 8.2): Connect from the tray ───────────────────────
// The item's own `credential` never reaches the client, so the menu matches the tray item's id
// against a GET /keyring row's heldItem through window.keyring (the real Keyring class).
const { Keyring } = await import(pathToFileURL(join(js, 'systems/keyring.js')).href);
const { trayClickIsConnect, connectMenuEntry, CONNECTING_TEXT } = await import(pathToFileURL(join(js, 'systems/inventory-menu.js')).href);
const RDP = { id: 'lena_rdp_file', type: 'text_file', name: 'HB-FIN-02.rdp', text: 'Saved connection.', observations: 'A saved connection file.' };
const keyringWith = (entries) => { const kr = new Keyring(); kr.latest = entries; return kr; };
const rdpEntry = { id: 'lena_rdp', kind: 'saved_connection', heldItem: 'lena_rdp_file', host: 'HB-FIN-02', connectsTo: 'lena_pc' };
const assistEntry = { id: 'jake_assist', kind: 'assist_invite', heldItem: 'jake_assist_code', host: 'HB-FIN-03', connectsTo: 'jake_pc' };

test('K3b: a held saved connection gets [Connect, Examine]', () => {
    const w = { keyring: keyringWith([rdpEntry]) };
    const el = held(RDP);
    const entries = inventoryMenuFor(el, { inventoryItems: items, dropBlocked: null, window: w });
    assert.deepEqual(labels(entries), ['Connect', 'Examine']);
    assert.equal(entries[0].id, 'connect');
    assert.equal(trayClickIsConnect(el, { inventoryItems: items, window: w }), false, 'it has a menu');
});

test('K3b: a droppable saved connection adds Drop here between Connect and Examine', () => {
    const w = { keyring: keyringWith([rdpEntry]) };
    const el = held({ ...RDP, droppable: true });
    el.scenarioData.takeable = true;
    assert.deepEqual(labels(inventoryMenuFor(el, { inventoryItems: items, dropBlocked: null, window: w })), ['Connect', 'Drop here', 'Examine']);
});

test('K3b: with nothing to read, the click is Connect itself, no menu', () => {
    const connects = [];
    const kr = keyringWith([rdpEntry]);
    kr.connect = (s) => { connects.push(s); return Promise.resolve({ outcome: 'stub' }); };
    const w = { keyring: kr };
    const el = held({ id: 'lena_rdp_file', type: 'text_file', name: 'HB-FIN-02.rdp' });
    assert.equal(inventoryMenuFor(el, { inventoryItems: items, dropBlocked: null, window: w }), null);
    assert.equal(trayClickIsConnect(el, { inventoryItems: items, window: w }), true);
    let shown = false;
    const opened = openInventoryItemMenu(el, 1, 1, {
        ctx: { inventoryItems: items, dropBlocked: null, window: w }, window: w,
        showInteractionMenu: () => { shown = true; }
    });
    assert.equal(opened, true, 'the click is taken');
    assert.equal(shown, false, 'no menu');
    assert.deepEqual(connects, [el], 'Connect ran once');
    // Over a minigame the click does nothing
    openInventoryItemMenu(el, 1, 1, { ctx: { inventoryItems: items, window: w }, window: { ...w, MinigameFramework: { currentMinigame: {} } } });
    assert.equal(connects.length, 1);
});

test('K3b: the Connect entry runs keyring.connect, with the tray picture as its icon', () => {
    const connects = [];
    const kr = keyringWith([rdpEntry]);
    kr.connect = (s) => { connects.push(s); };
    const w = { keyring: kr };
    const el = held(RDP);
    el.src = '/assets/objects/text_file.png'; el.naturalWidth = 16; el.naturalHeight = 16;
    let shown;
    openInventoryItemMenu(el, 1, 1, {
        ctx: { inventoryItems: items, dropBlocked: null, window: w }, window: w,
        showInteractionMenu: (entries) => { shown = entries; }
    });
    assert.deepEqual(shown.map(e => e.label), ['Connect', 'Examine']);
    assert.deepEqual(shown[0].icon, { src: el.src, width: 64, height: 64 }, 'the item picture, whole-number scale');
    shown[0].onSelect();
    assert.deepEqual(connects, [el]);
});

test('K3b: while a Connect runs the entry is greyed', () => {
    const kr = keyringWith([rdpEntry]);
    kr.connecting = 'lena_rdp_file';
    const entries = inventoryMenuFor(held(RDP), { inventoryItems: items, dropBlocked: null, window: { keyring: kr } });
    assert.equal(entries[0].disabled, true);
    assert.equal(entries[0].reason, CONNECTING_TEXT);
});

test('K3c: the assist code gets Connect from its keyring row and keeps its tray slot', () => {
    const w = { keyring: keyringWith([rdpEntry, assistEntry]) };
    const code = held({ id: 'jake_assist_code', type: 'text_file', name: 'Remote assist code (Jake)', text: 'Code 4471' });
    assert.deepEqual(connectMenuEntry(code, w), { id: 'connect', label: 'Connect' });
    assert.equal(labels(inventoryMenuFor(code, { inventoryItems: items, dropBlocked: null, window: w }))[0], 'Connect');
    assert.ok(items.includes(code), 'still in the tray');
});

test('K3b: an item with no keyring row, or no keyring at all, has no Connect', () => {
    const el = held({ id: 'notes1', type: 'notes', name: 'Notes', text: 'x' });
    assert.equal(connectMenuEntry(el, { keyring: keyringWith([rdpEntry]) }), null);
    assert.equal(connectMenuEntry(held(RDP), {}), null, 'no keyring (a scenario without credentials)');
    assert.equal(connectMenuEntry(held(RDP), { keyring: keyringWith([{ ...rdpEntry, kind: 'password' }]) }), null);
});

// ── S7-2 (follow-up A5): the cracker from a held hash file ─────────────────────────────────────
// Rows are read from the shared answer fixture; the real Keyring answers hashEntryFor and crackSecondsLeft.
const CRACK_FIX = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures/ops_crack/answers.json'), 'utf8'));
const DANA_FILE = { id: 'dana_file', type: 'text_file', name: 'dana_record.dat', text: 'A record.' };
// The real Keyring answer path: the fixture answer goes through prime() against a stubbed fetch
const crackKeyring = async (name) => {
    window.breakEscapeConfig = { gameId: 5 };
    window.gameScenario = { credentialsDeclared: true };
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit: () => {}, on: () => {} };
    window.ApiClient = { keyring: async () => ({ ...CRACK_FIX[name], rev: 'r1' }) };
    const kr = new Keyring();
    await kr.prime();
    return kr;
};
const crackMenu = (kr, data = DANA_FILE) => inventoryMenuFor(held(data), { inventoryItems: items, dropBlocked: null, window: { keyring: kr } });

test('A5: a held hash file has Crack (ready), Open (running, time left) or Finish (running, 0 s)', async () => {
    assert.deepEqual(labels(crackMenu((await crackKeyring('keyringOneReady')))), ['Crack', 'Examine']);
    const running = (await crackKeyring('keyringRunning'));
    assert.deepEqual(labels(crackMenu(running)), ['Open', 'Examine']);
    running.crackEndsAt.set('dana_hash', Date.now() - 1000);
    assert.deepEqual(labels(crackMenu(running)), ['Finish', 'Examine']);
    assert.deepEqual(labels(crackMenu((await crackKeyring('keyringOneReady')), { ...DANA_FILE, droppable: true })), ['Crack', 'Drop here', 'Examine']);
});

test('A5: no Crack entry once cracked or infeasible; the file keeps today\'s menu', async () => {
    assert.equal(crackMenu((await crackKeyring('keyringCracked'))), null, 'a plain text file with no drop has no menu');
    assert.equal(crackMenu(await crackKeyring('keyringInfeasible'), { ...DANA_FILE, id: 'eli_hash_file' }), null);
    assert.deepEqual(labels(crackMenu((await crackKeyring('keyringCracked')), { ...DANA_FILE, droppable: true })), ['Drop here', 'Examine']);
    assert.equal(crackMenu(new Keyring()), null, 'no row, no entry');
});

test('A5: choosing Crack opens the cracker for that hash, with the tray picture as its icon', async () => {
    const kr = (await crackKeyring('keyringOneReady'));
    const opened = [];
    kr.openCracker = (id) => { opened.push(id); return true; };
    const el = held(DANA_FILE);
    let shown;
    const ok = openInventoryItemMenu(el, 5, 5, {
        window: { keyring: kr }, ctx: { inventoryItems: items, dropBlocked: null, window: { keyring: kr } },
        showInteractionMenu: (entries) => { shown = entries; }
    });
    assert.equal(ok, true);
    assert.deepEqual(shown.map(e => e.label), ['Crack', 'Examine']);
    shown[0].onSelect();
    assert.deepEqual(opened, ['dana_hash']);
    assert.deepEqual(inventoryMenuIcon('crack', { src: 'x.png', naturalWidth: 32, naturalHeight: 32 }), { src: 'x.png', width: 64, height: 64 });
});

test('A5: a saved connection\'s Connect entry and click are unchanged beside a hash row', () => {
    const kr = keyringWith([rdpEntry, ...CRACK_FIX.keyringOneReady.entries]);
    const w = { keyring: kr };
    assert.deepEqual(labels(inventoryMenuFor(held(RDP), { inventoryItems: items, dropBlocked: null, window: w })), ['Connect', 'Examine']);
    assert.equal(trayClickIsConnect(held({ id: 'lena_rdp_file', type: 'text_file', name: 'x' }), { inventoryItems: items, window: w }), true);
});

// S8c R1-CLIENT1: a droppable item that is locked (a carried briefcase with a PIN) has no click that
// reaches its lock but this entry. handleObjectInteraction would drop it, so "Unlock" calls handleUnlock.
const BRIEFCASE = { id: 'gordon_briefcase', type: 'briefcase', name: "Gordon's briefcase", locked: true, lockType: 'pin', droppable: true, hasContents: true };

test('S8c: a droppable locked item has "Unlock" first, then "Drop here" and "Examine"', () => {
    assert.deepEqual(labels(menu(held(BRIEFCASE))), ['Unlock', 'Drop here', 'Examine']);
    assert.deepEqual(menu(held(BRIEFCASE)).map(e => e.id), ['unlock', 'drop', 'examine']);
});

test('S8c R2-CLIENT4: an opened droppable container (contents or hasContents) has "Open" first, never "Unlock"', () => {
    assert.deepEqual(labels(menu(held({ ...BRIEFCASE, locked: false, contents: [{ id: 'x' }] }))), ['Open', 'Drop here', 'Examine']);
    assert.deepEqual(labels(menu(held({ ...BRIEFCASE, locked: undefined, hasContents: true }))), ['Open', 'Drop here', 'Examine']);
    assert.deepEqual(menu(held({ ...BRIEFCASE, locked: false, contents: [{ id: 'x' }] })).map(e => e.id), ['open', 'drop', 'examine']);
    // R3-CLIENT1: an emptied container offers no "Open"
    assert.deepEqual(labels(menu(held({ ...BRIEFCASE, locked: false, hasContents: false, contents: [] }))), ['Drop here', 'Examine']);
    // R4-6: the S8c briefcase keeps hasContents true after the player takes the last item (the client never clears it); the
    // contents the client holds decide. With no contents list at all (a USB stick) hasContents still decides.
    assert.deepEqual(labels(menu(held({ ...BRIEFCASE, locked: false, hasContents: true, contents: [] }))), ['Drop here', 'Examine']);
    assert.deepEqual(labels(menu(held({ ...BRIEFCASE, locked: false, hasContents: true, contents: [{ id: 'x' }] }))), ['Open', 'Drop here', 'Examine']);
});

test('S8c R2-CLIENT4: a droppable with no contents and no lock keeps just Drop here and Examine', () => {
    assert.deepEqual(labels(menu(held({ id: 'plain', type: 'notes', name: 'Plain', droppable: true }))), ['Drop here', 'Examine']);
});

test('S8c R2-CLIENT4: "Open" calls handleUnlock(item, "item"), the same path a non-droppable container takes', () => {
    const el = held({ ...BRIEFCASE, locked: false, contents: [{ id: 'x' }] });
    const calls = { unlock: [], interact: 0 };
    const w = { handleUnlock: (e, t) => calls.unlock.push([e, t]), handleObjectInteraction: () => { calls.interact++; } };
    let shown;
    openInventoryItemMenu(el, 1, 1, { ctx: { inventoryItems: items, dropBlocked: null, window: w }, window: w, showInteractionMenu: (entries) => { shown = entries; } });
    assert.equal(shown[0].label, 'Open');
    shown[0].onSelect();
    assert.deepEqual(calls.unlock, [[el, 'item']]);
    assert.equal(calls.interact, 0);
});

test('S8c R2-CLIENT4: a locked droppable whose lock is a flag has no "Unlock" (the flag station is not reached from the tray)', () => {
    assert.deepEqual(labels(menu(held({ ...BRIEFCASE, lockType: 'flag' }))), ['Drop here', 'Examine']);
});

test('S8c: a locked item that is not droppable keeps no menu (its click already unlocks)', () => {
    assert.equal(menu(held({ ...BRIEFCASE, droppable: false })), null);
});

test('S8c: "Unlock" calls handleUnlock(item, "item"), never handleObjectInteraction (which would drop it)', () => {
    const el = held(BRIEFCASE);
    const calls = { unlock: [], interact: 0, drop: 0 };
    const w = { handleUnlock: (e, t) => calls.unlock.push([e, t]), handleObjectInteraction: () => { calls.interact++; } };
    let shown;
    const took = openInventoryItemMenu(el, 1, 1, {
        ctx: { inventoryItems: items, dropBlocked: null, window: w }, window: w,
        dropInventoryItem: () => { calls.drop++; },
        showInteractionMenu: (entries) => { shown = entries; }
    });
    assert.equal(took, true);
    assert.deepEqual(shown.map(e => e.label), ['Unlock', 'Drop here', 'Examine']);
    shown[0].onSelect();
    assert.deepEqual(calls.unlock, [[el, 'item']]);
    assert.equal(calls.interact, 0);
    assert.equal(calls.drop, 0);
});

test('S8c: a locked wearable or item with Use keeps its Use entry after "Unlock"', () => {
    assert.deepEqual(labels(menu(held({ ...BRIEFCASE, id: 'tr', triggerOnInteract: [{ do: 'x' }] }))), ['Unlock', 'Use', 'Drop here', 'Examine']);
});

// Fridge food from POST dispense (Dispensers::DISPENSED_ITEMS): the shape the server answers with.
const DISPENSED = {
    cake: { id: 'dispensed_food', type: 'cake1', name: 'Cake', sprite: 'cake1', droppable: true, takeable: true, consumable: true,
        dispensed: true, dispensedFrom: 'fridge',
        affordance: { satisfies: ['hunger', 'social'], restores: 40, useSeconds: 12, capacity: 3, chatter: 'cake', useSound: 'eat_snack',
            magnet: { tempt: 45, servings: 2, perPerson: 1 } } },
    pizza: { id: 'dispensed_food', type: 'pizza_boxes1', name: 'Pizza', sprite: 'pizza_boxes1', droppable: true, takeable: true, consumable: true,
        dispensed: true, dispensedFrom: 'fridge',
        affordance: { satisfies: ['hunger'], restores: 60, useSeconds: 12, magnet: { tempt: 60, servings: 2, perPerson: 1 } } },
    coffee: { id: 'dispensed_coffee', type: 'coffee', name: 'Coffee', sprite: 'office-misc-cup2', takeable: true, consumable: true,
        dispensed: true, dispensedFrom: 'coffee' },
    water: { id: 'dispensed_water', type: 'water_glass', name: 'Glass of water', sprite: 'water_glass1', takeable: true, consumable: true,
        dispensed: true, dispensedFrom: 'water' }
};

test('dispensed fridge cake and pizza offer Drop here and Eat (and Examine)', () => {
    for (const key of ['cake', 'pizza']) {
        const entries = menu(held(DISPENSED[key]));
        assert.deepEqual(labels(entries), ['Drop here', 'Eat', 'Examine'], key);
        assert.deepEqual(entries.map(e => e.id), ['drop', 'use', 'examine'], key);
    }
});

test('dispensed coffee and water keep the one-click drink: no menu', () => {
    assert.equal(menu(held(DISPENSED.coffee)), null);
    assert.equal(menu(held(DISPENSED.water)), null);
});

test('Drink / Drop for coffee and water is one field: droppable true on the dispensed item', () => {
    // Dispensers::DISPENSED_ITEMS would add 'droppable' => true; the menu already does the rest
    assert.deepEqual(labels(menu(held({ ...DISPENSED.coffee, droppable: true }))), ['Drink', 'Drop here', 'Examine']);
});

test('Eat on dispensed food consumes it with the eating sound, at full health', async () => {
    const { useConsumable } = await import(pathToFileURL(join(js, 'systems/consumables.js')).href);
    const sprite = { scenarioData: { ...DISPENSED.pizza } };
    const sounds = [], used = [], notes = [];
    useConsumable(sprite, {
        inventoryItems: [sprite], playerHealth: { isKO: () => false, getHP: () => 100, getMaxHP: () => 100, heal() {} },
        playSound: (n) => sounds.push(n), useUp: (s) => used.push(s), notify: (m) => notes.push(m), noCombat: false
    });
    assert.deepEqual(sounds, ['eat_snack']);
    assert.deepEqual(used, [sprite]);
    assert.match(notes[0], /eat the pizza/i);
});

// ---- receptacles: "Put in <label>" sits just before "Drop here" (ca16 desk boxes) ----
const REC = (id, label, distance) => ({ id, label, distance });
const mug = () => held({ id: 'ca16_ross_mug', type: 'ca16_ross_mug', name: 'Ross\'s mug', droppable: true, needsTag: 'ca16_desk_item' });

test('Put in entries come just before Drop here, in the order given (nearest first)', () => {
    const el = mug();
    const base = labels(inventoryMenuFor(el, { inventoryItems: items, dropBlocked: null, receptacles: [] }));
    assert.deepEqual(base, ['Drop here', 'Examine']);
    const entries = inventoryMenuFor(el, {
        inventoryItems: items, dropBlocked: null,
        receptacles: [REC('ca16_ross_box', "Ross's box"), REC('ca16_handover_folder', 'the handover folder')]
    });
    assert.deepEqual(labels(entries), ["Put in Ross's box", 'Put in the handover folder', 'Drop here', 'Examine']);
    assert.deepEqual(entries.slice(0, 2).map(e => e.id), ['put:ca16_ross_box', 'put:ca16_handover_folder']);
});

test('no receptacle in range: the menu is exactly what it was', () => {
    const el = mug();
    assert.deepEqual(inventoryMenuFor(el, { inventoryItems: items, dropBlocked: null, receptacles: [] }),
        inventoryMenuFor(el, { inventoryItems: items, dropBlocked: null }));
});

test('a Put in menu is headed "Choose where <item> goes" and highlights no row; any other menu keeps the item name and focus', () => {
    const el = mug();
    let shown;
    const deps = (rec) => ({
        ctx: { inventoryItems: items, dropBlocked: null, receptacles: rec },
        window: {}, dropBlockedReason: () => null, avoidBox: null,
        showInteractionMenu: (entries, x, y, title, opts) => { shown = { title, opts }; }
    });
    openInventoryItemMenu(el, 10, 20, deps([REC('ca16_ross_box', "Ross's box")]));
    assert.equal(shown.title, "Choose where Ross's mug goes");
    assert.equal(shown.opts.focusFirst, false);
    openInventoryItemMenu(el, 10, 20, deps([]));
    assert.equal(shown.title, "Ross's mug");
    assert.equal(shown.opts.focusFirst, undefined, 'no put-in entries: the default focus stays');
});

test('a greyed Drop here leaves Put in enabled', () => {
    const el = mug();
    const entries = inventoryMenuFor(el, { inventoryItems: items, dropBlocked: 'doorway', receptacles: [REC('b', 'the box')] });
    assert.equal(entries.find(e => e.id === 'put:b').disabled, undefined);
    assert.equal(entries.find(e => e.id === 'drop').disabled, true);
});

test('real lookup: receptacles come from the player room objects within reach', () => {
    const el = mug();
    const w = {
        currentPlayerRoom: 'r', player: { x: 100, y: 100 },
        rooms: { r: { objects: {
            box: { x: 110, y: 100, displayWidth: 32, displayHeight: 32, scenarioData: { id: 'box', receptacle: { label: 'the box', accepts: ['ca16_desk_item'] } } },
            far: { x: 900, y: 100, displayWidth: 32, displayHeight: 32, scenarioData: { id: 'far', receptacle: { label: 'far box' } } }
        } } }
    };
    assert.deepEqual(labels(inventoryMenuFor(el, { inventoryItems: items, dropBlocked: null, window: w })), ['Put in the box', 'Drop here', 'Examine']);
});

test('real lookup: every receptacle within 3 tiles is offered, accepting or not (review 1 M3), with Drop here kept', () => {
    const el = mug();
    const box = (id, x, y, extra = {}) => ({ x, y, displayWidth: 20, displayHeight: 24, scenarioData: { id, receptacle: { label: id, ...extra } } });
    const w = {
        currentPlayerRoom: 'r', player: { x: 100, y: 200 },
        rooms: { r: { objects: {
            tray: box('tray', 100, 140),          // ~48px from the edge: past 1.25 tiles, inside 3
            waste: box('waste', 100, 170),
            nope: box('nope', 100, 150, { accepts: ['other'] }),
            far: box('far', 100, 20)
        } } }
    };
    assert.deepEqual(labels(inventoryMenuFor(el, { inventoryItems: items, dropBlocked: null, window: w })), ['Put in waste', 'Put in nope', 'Put in tray', 'Drop here', 'Examine']);
});

test('choosing Put in calls the put handler with the receptacle id', async () => {
    const el = mug();
    const calls = [];
    let shown = null;
    openInventoryItemMenu(el, 5, 5, {
        ctx: { inventoryItems: items, dropBlocked: null, receptacles: [REC('ca16_ross_box', "Ross's box")] },
        showInteractionMenu: (entries) => { shown = entries; },
        putInventoryItem: (sprite, rid) => calls.push([sprite, rid]),
        dropBlockedReason: () => null
    });
    shown[0].onSelect();
    assert.equal(calls.length, 1);
    assert.equal(calls[0][1], 'ca16_ross_box');
});
