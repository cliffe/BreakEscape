// The bag (ui/inventory-bag.js, INVENTORY_PLAN.md stage 1) on the real tray (systems/inventory.js)
// and the real item menu (systems/inventory-menu.js): which slots stay in the strip, their order,
// the Bag button, the panel, its groups and tabs, actions on the real element, pins, keys.
// Run with: node test/js/inventory-bag.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'inventory-bag-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const copy = (src, out, rewrites = []) => {
    let code = readFileSync(join(js, src), 'utf8');
    for (const [a, b] of rewrites) code = code.replace(a, b);
    writeFileSync(join(dir, out), code);
    return pathToFileURL(join(dir, out)).href;
};
const stub = (out, code) => { writeFileSync(join(dir, out), code); };
stub('rooms-stub.mjs', 'export const rooms = {};');
stub('ink-stub.mjs', 'export default class InkEngine {}');
stub('config-stub.mjs', "export const CSRF_TOKEN = 'x';");
stub('info-label-stub.mjs', 'export function setHudLabel() {} export function clearHudLabel() {}');
copy('systems/forced-minigame-guard.js', 'forced-minigame-guard.mjs');
copy('systems/consumables.js', 'consumables.mjs');
const inventoryUrl = copy('systems/inventory.js', 'inventory.mjs', [
    ["'../core/rooms.js'", "'./rooms-stub.mjs'"],
    ["'./ink/ink-engine.js'", "'./ink-stub.mjs'"],
    ["'../config.js'", "'./config-stub.mjs'"],
    ["'../ui/info-label.js'", "'./info-label-stub.mjs'"],
    ["'./forced-minigame-guard.js'", "'./forced-minigame-guard.mjs'"],
    ["'./consumables.js'", "'./consumables.mjs'"],
]);

const dom = new JSDOM('<!doctype html><html><body><div id="inventory-container"></div></body></html>',
    { url: 'http://localhost/', pretendToBeVisual: true });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.MouseEvent = window.MouseEvent;
const inv = await import(inventoryUrl);
await import(pathToFileURL(join(js, 'systems/inventory-menu.js')).href);
const bagMod = await import(pathToFileURL(join(js, 'ui/inventory-bag.js')).href);
const lanes = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')).href);
const { addToInventory, removeFromInventory, initializeInventory, registerTrayRule, TRAY_HIDDEN_CLASS } = inv;

let bag = null, offs = [], used = [], examined = [], listeners = {}, gameId = 0;
const settle = () => new Promise(r => setTimeout(r, 0));
const add = (data) => addToInventory({ name: data.type, objectId: `obj_${data.id}`, scenarioData: { ...data } });
const held = (id) => window.inventory.items.find(it => it.scenarioData?.id === id);
const hidden = (id) => held(id).parentElement.classList.contains(TRAY_HIDDEN_CLASS);
const orderOf = (id) => Number(held(id).parentElement.style.order);
const button = () => document.getElementById('inventory-bag-button');
const panel = () => document.getElementById('bag-panel');
const toast = () => document.getElementById('bag-toast');
const toastText = () => [...toast().querySelectorAll('.bag-toast-lead, .bag-toast-rest')].map(e => e.textContent).join(' ');
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const newCount = () => button().querySelector('.bag-new-count');
const dot = () => button().querySelector('.bag-unread-dot');
/** The strip's items in the page's own order (what Tab and a screen reader follow). */
const domStrip = () => [...document.querySelectorAll('#inventory-container > *')]
    .filter(n => n.matches('.bag-button') || (n.matches('.inventory-slot') && !n.classList.contains(TRAY_HIDDEN_CLASS)))
    .map(n => n.matches('.bag-button') ? 'BAG' : n.querySelector('.inventory-item').scenarioData.id || n.querySelector('.inventory-item').scenarioData.type);
const byCssOrder = () => [...document.querySelectorAll('#inventory-container > *')]
    .filter(n => n.style.order && !n.classList.contains(TRAY_HIDDEN_CLASS))
    .sort((a, b) => a.style.order - b.style.order);
const cellNames = (root = panel()) => [...root.querySelectorAll('.bag-cell')].map(c => c.getAttribute('aria-label'));
const sections = () => [...panel().querySelectorAll('.bag-group')];
const cellOf = (name) => [...panel().querySelectorAll('.bag-cell')].find(c => c.getAttribute('aria-label').startsWith(name));
const action = (id) => panel().querySelector(`.bag-action[data-action="${id}"]`);
const detailName = () => panel().querySelector('.bag-detail-name').textContent;
const key = (k, target = window) => target.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

const DATA = {
    phone: { type: 'phone', id: 'phone', name: 'Phone' },
    laptop: { type: 'laptop', id: 'kali', name: 'Attack laptop', laptopDesktop: true },
    pick: { type: 'lockpick', id: 'pick', name: 'Lockpick set' },
    shed: { type: 'keycard', id: 'shed', name: 'Shed key', observations: 'A small brass key.' },
    memo: { type: 'text_file', id: 'memo', name: 'Memo' },
    ship: { type: 'ship_model', id: 'ship', name: '<b>Ship</b>' },
    urgency: { type: 'technique_card', id: 'card_urgency', technique_card: 'tech_urgency', name: 'Technique: Urgency', trayPinned: true },
    cover: { type: 'technique_card', id: 'card_cover', technique_card: 'tech_cover', name: 'Technique: Cover story', sprite: 'technique_icon_visible' },
};

async function fresh(list = ['phone', 'pick', 'shed', 'memo', 'ship'], { scenario = {} } = {}) {
    bag?.stop();
    for (const off of offs) off();
    offs = [];
    document.getElementById('bag-panel')?.remove();
    document.getElementById('bag-panel-shade')?.remove();
    document.getElementById('bag-toast')?.remove();
    used = [];
    examined = [];
    listeners = {};
    for (const k of ['MinigameFramework', 'playerInFight', 'gameConfirmOpen', 'inventoryBag', 'openModalCount', 'isInteractionMenuOpen',
        'player', 'rooms', 'currentPlayerRoom']) delete window[k];
    window.innerWidth = 1280;
    window.localStorage.clear();
    globalThis.fetch = async () => ({ json: async () => ({ success: true }) });
    window.breakEscapeConfig = { gameId: ++gameId, assetsPath: '/a' };
    window.lockRef = () => null;
    window.gameState = { notes: [], globalVariables: {} };
    window.addNote = () => null;
    window.gameAlert = () => {};
    window.gameScenario = {};
    window.eventDispatcher = {
        on: (n, fn) => (listeners[n] ||= []).push(fn),
        emit: (n, d) => (listeners[n] || []).forEach(fn => fn(d)),
    };
    window.handleObjectInteraction = (el) => used.push(el);
    window.examineHeldItem = (el) => examined.push(el);
    initializeInventory();
    for (const n of list) await add(scenario[n] || DATA[n]);
    bag = bagMod.createInventoryBag(document, window);
    assert.equal(bag.attach(), true);
    bag.layout();
    await settle();
}
const notepad = () => window.inventory.items.find(it => it.scenarioData?.type === 'notepad');

test.after(() => bag?.stop());

test('only the kit stays in the strip; everything else is hidden but still held', async () => {
    await fresh(['phone', 'laptop', 'pick', 'shed']);
    assert.equal(notepad().parentElement.classList.contains(TRAY_HIDDEN_CLASS), false);
    assert.equal(hidden('phone'), false);
    assert.equal(hidden('kali'), false);
    assert.equal(hidden('pick'), true);
    assert.equal(hidden('shed'), true);
    assert.ok(held('shed').isConnected);
});

test('a picked-up key goes on the real key ring, which stays in the strip', async () => {
    const brass = { type: 'key', id: 'brass', name: 'Brass key', key_id: 'brass_key' };
    await fresh(['brass'], { scenario: { brass } });
    const ring = window.inventory.items.find(it => it.scenarioData.type === 'key_ring');
    assert.ok(ring, 'inventory.js made the ring');
    assert.equal(ring.parentElement.classList.contains(TRAY_HIDDEN_CLASS), false);
    assert.equal(button().textContent, 'Bag');
});

test('strip order in the page and on screen: kit places, then the pins, then the Bag', async () => {
    await fresh(['shed', 'laptop', 'phone', 'pick']);
    assert.deepEqual(domStrip(), ['notepad', 'phone', 'kali', 'BAG']);
    assert.equal(document.querySelector('.bag-pin-empty'), null, 'no empty "Pin" places');
    bag.open();
    cellOf('Shed key').click();
    action('pin').click();
    assert.equal(hidden('shed'), false);
    assert.deepEqual(domStrip(), ['notepad', 'phone', 'kali', 'shed', 'BAG']);
    assert.deepEqual(byCssOrder(), [...document.querySelectorAll('#inventory-container > *')]
        .filter(n => n.style.order && !n.classList.contains(TRAY_HIDDEN_CLASS)));
});

test('a held weapon has its own place after the key ring', async () => {
    const gun = { type: 'revolver', id: 'gun', name: 'Revolver' };
    const brass = { type: 'key', id: 'brass', name: 'Brass key', key_id: 'brass_key' };
    await fresh(['gun', 'phone', 'brass', 'shed'], { scenario: { gun, brass } });
    assert.equal(hidden('gun'), false);
    assert.deepEqual(domStrip(), ['notepad', 'phone', 'brass', 'gun', 'BAG']);
});

test('the Bag button: "Bag" and a spoken count; it follows items gained and lost', async () => {
    await fresh(['phone', 'shed']);
    assert.equal(button().textContent, 'Bag');
    assert.equal(button().getAttribute('aria-label'), 'Bag, 1 thing');
    await add(DATA.pick);
    assert.equal(button().getAttribute('aria-label'), 'Bag, 2 things');
    assert.equal(hidden('pick'), true);
    removeFromInventory(held('pick'));
    removeFromInventory(held('shed'));
    await settle();
    assert.equal(button().getAttribute('aria-label'), 'Bag, 0 things');
});

test('the panel lists the bag in its groups, names on every button and as plain text', async () => {
    await fresh();
    button().click();
    assert.equal(panel().hidden, false);
    assert.equal(button().getAttribute('aria-expanded'), 'true');
    assert.deepEqual(sections().map(s => [s.dataset.group, cellNames(s)]),
        [['tools', ['Lockpick set']], ['keys', ['Shed key']], ['papers', ['Memo']], ['finds', ['<b>Ship</b>']]]);
    assert.equal(panel().querySelector('b'), null);
    assert.ok(sections().every(s => !s.hidden), 'all groups at once on a wide screen');
    assert.ok([...panel().querySelectorAll('button')].every(b => (b.getAttribute('aria-label') || b.textContent).trim()));
});

test('tabs on a phone: one group at a time', async () => {
    await fresh();
    window.innerWidth = 667;
    bag.open();
    const tabs = () => [...panel().querySelectorAll('.bag-tab')];
    assert.equal(panel().querySelector('.bag-tabs').hidden, false);
    assert.deepEqual(tabs().map(t => t.textContent), ['Tools 1', 'Cards 1', 'Papers 1', 'Finds 1'], 'short words, one row');
    assert.deepEqual(tabs().map(t => t.getAttribute('aria-label')), ['Tools, 1', 'Keys and cards, 1', 'Papers, 1', 'Relics and finds, 1']);
    assert.deepEqual(sections().filter(s => !s.hidden).map(s => s.dataset.group), ['tools']);
    tabs()[2].click();
    assert.deepEqual(sections().filter(s => !s.hidden).map(s => s.dataset.group), ['papers']);
    assert.equal(detailName(), 'Memo');
    assert.equal(tabs()[2].getAttribute('aria-selected'), 'true');
});

test('a filed item (another rule gives it a holder) is in neither the strip nor the bag', async () => {
    await fresh(['shed', 'memo']);
    offs.push(registerTrayRule(el => (el.scenarioData?.id === 'memo' ? { hidden: true, holderId: 'log' } : null)));
    await settle();
    assert.equal(button().getAttribute('aria-label'), 'Bag, 1 thing');
    bag.open();
    assert.deepEqual(cellNames(), ['Shed key']);
});

test('an item with no menu: one button that clicks the real element once, and the bag closes', async () => {
    await fresh(['shed', 'memo']);
    bag.open();
    cellOf('Shed key').click();
    assert.equal(panel().querySelector('.bag-detail-words').textContent, 'A small brass key.');
    assert.equal(action('click').textContent, 'Use');
    action('click').click();
    assert.equal(bag.isOpen(), false);
    assert.deepEqual(used, [held('shed')]);
    bag.open();
    cellOf('Memo').click();
    assert.equal(action('click').textContent, 'Read');
});

test('Use on a card goes to the card door in reach that it opens, as a click on the door does', async () => {
    const card = { type: 'keycard', id: 'card', name: 'Door card', card_id: 'archive_card' };
    const door = (over = {}, x = 40) => ({ x, y: 0, doorProperties: { locked: true, lockType: 'rfid', requires: 'archive_card', ...over } });
    const opened = [];
    const use = async (doors, { revoked = false, numberKey = false } = {}) => {
        await fresh(['card'], { scenario: { card } });
        opened.length = 0;
        window.player = { x: 0, y: 0 };
        window.currentPlayerRoom = 'hall';
        window.rooms = { hall: { doorSprites: doors } };
        window.handleDoorInteraction = (d) => opened.push(d);
        window.isCardRevoked = () => revoked;
        bag.open();
        cellOf('Door card').click();
        action('click').click();
        assert.equal(bag.isOpen(), false);
    };
    for (const requires of ['archive_card', ['other', 'archive_card']]) {
        const d = door({ requires });
        await use([door({ requires: 'other' }), d]);
        assert.deepEqual(opened, [d]);
        assert.deepEqual(used, []);
    }
    const no = [[door({ requires: 'other' })], [door({}, 200)], [door({ locked: false })], [door({ open: true })],
        [door({ lockType: 'key' })], [door({ requires: undefined })], []];
    for (const doors of no) {
        await use(doors);
        assert.deepEqual(opened, []);
        assert.deepEqual(used, [held('card')]);
    }
    await use([door()], { revoked: true });
    assert.deepEqual(opened, []);
    assert.deepEqual(used, [held('card')]);
    delete window.isCardRevoked;
    delete window.handleDoorInteraction;
});

test('an item with a menu: the menu entries are the buttons and run the real action', async () => {
    const coffee = { type: 'coffee', id: 'coffee', name: 'Coffee', droppable: true };
    await fresh(['coffee'], { scenario: { coffee } });
    bag.open();
    assert.deepEqual([...panel().querySelectorAll('.bag-action')].map(b => b.textContent), ['Examine', 'Drink', 'Drop here', 'Pin to bar']);
    assert.equal(action('click'), null);
    action('examine').click();
    assert.deepEqual(examined, [held('coffee')]);
    assert.equal(bag.isOpen(), false);
    bag.open();
    action('use').click();
    assert.deepEqual(used, [held('coffee')]);
});

test('pin and unpin from the panel; a third pin is refused and says how to free one', async () => {
    await fresh();
    bag.open();
    for (const name of ['Shed key', 'Memo']) {
        cellOf(name).click();
        action('pin').click();
    }
    assert.equal(hidden('shed'), false);
    assert.equal(hidden('memo'), false);
    assert.ok(cellOf('Memo').getAttribute('aria-label').endsWith(', pinned'));
    cellOf('Lockpick set').click();
    action('pin').click();
    assert.equal(hidden('pick'), true);
    assert.equal(panel().querySelector('.bag-message').textContent, bagMod.PINS_FULL_TEXT);
    cellOf('Memo').click();
    assert.equal(panel().querySelector('.bag-message'), null, 'gone on another selection');
    assert.equal(action('pin').textContent, 'Unpin');
    action('pin').click();
    assert.equal(hidden('memo'), true);
    assert.deepEqual(bag.pinKeys().length, 1);
});

test('a used-up or dropped pinned item frees its place', async () => {
    await fresh(['shed', 'memo', 'pick']);
    bag.open();
    for (const name of ['Shed key', 'Memo']) { cellOf(name).click(); action('pin').click(); }
    bag.close();
    removeFromInventory(held('shed'));
    await settle();
    assert.equal(bag.pinKeys().length, 1);
    bag.open();
    cellOf('Lockpick set').click();
    action('pin').click();
    assert.equal(hidden('pick'), false);
    assert.equal(hidden('memo'), false);
});

test('a trayPinned scenario item starts pinned and can be unpinned', async () => {
    const shed = { ...DATA.shed, trayPinned: true };
    await fresh(['shed', 'memo'], { scenario: { shed } });
    assert.equal(hidden('shed'), false);
    bag.open();
    cellOf('Shed key').click();
    action('pin').click();
    assert.equal(hidden('shed'), true);
});

test('Escape, B, X and the shade close it; B opens it, but not while typing or in a conversation', async () => {
    await fresh();
    for (const [why, close] of [
        ['Escape', () => key('Escape')],
        ['B', () => key('b')],
        ['X', () => panel().querySelector('.bag-x').click()],
        ['shade', () => document.getElementById('bag-panel-shade').click()],
    ]) {
        key('b', document.body);
        assert.equal(bag.isOpen(), true, `opens before ${why}`);
        close();
        assert.equal(bag.isOpen(), false, why);
        assert.equal(panel().hidden, true, why);
        assert.equal(document.getElementById('bag-panel-shade').hidden, true, why);
        assert.equal(button().getAttribute('aria-expanded'), 'false', why);
    }
    const input = document.createElement('input');
    document.body.appendChild(input);
    key('b', input);
    assert.equal(bag.isOpen(), false, 'typing');
    input.remove();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } };
    key('b', document.body);
    assert.equal(bag.isOpen(), false, 'conversation');
    assert.equal(bag.open(), false);
});

test('a scanner panel stops the bag opening, and says so; a conversation stays quiet', async () => {
    await fresh();
    const alerts = [];
    window.gameAlert = (m, type) => alerts.push([m, type]);
    class BluetoothScannerMinigame {}
    window.MinigameFramework = { currentMinigame: new BluetoothScannerMinigame() };
    button().click();
    key('b', document.body);
    assert.equal(bag.isOpen(), false);
    assert.deepEqual(alerts, [['Close the scanner first.', 'warning'], ['Close the scanner first.', 'warning']]);
    class PersonChatMinigame {}
    window.MinigameFramework = { currentMinigame: new PersonChatMinigame() };
    button().click();
    assert.equal(alerts.length, 2);
});

test('a conversation that starts while it is open closes it, and no action runs', async () => {
    await fresh(['shed']);
    bag.open();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } };
    action('click').click();
    assert.equal(bag.isOpen(), false);
    assert.deepEqual(used, []);
});

test('keys in the panel: arrows move, P pins, Enter goes to the actions and runs none', async () => {
    await fresh(['shed', 'memo']);
    key('b', document.body);
    assert.equal(document.activeElement.getAttribute('aria-label'), 'Shed key');
    key('ArrowRight', document.activeElement);
    assert.equal(detailName(), 'Memo');
    assert.equal(document.activeElement.getAttribute('aria-label'), 'Memo');
    key('p', document.activeElement);
    assert.equal(hidden('memo'), false);
    assert.equal(document.activeElement.getAttribute('aria-label'), 'Memo, pinned', 'focus stays on the cell');
    key('Enter', document.activeElement);
    assert.equal(bag.isOpen(), true);
    assert.equal(document.activeElement, action('click'), 'on the first action');
    assert.deepEqual(used, []);
});

test('Drop, Put in, Eat and Drink are never the first action', async () => {
    const coffee = { type: 'coffee', id: 'coffee', name: 'Coffee', droppable: true };
    await fresh(['coffee'], { scenario: { coffee } });
    bag.open();
    key('Enter', (cellOf('Coffee').focus(), cellOf('Coffee')));
    assert.equal(document.activeElement.textContent, 'Examine');
    assert.deepEqual([used, examined], [[], []]);
});

test('Ctrl, Meta and Alt keys are left to the browser, in the panel and outside it', async () => {
    await fresh(['shed']);
    const chord = (k, mod, target) => {
        const e = new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, [mod]: true });
        target.dispatchEvent(e);
        return e;
    };
    for (const mod of ['ctrlKey', 'metaKey', 'altKey']) {
        assert.equal(chord('b', mod, document.body).defaultPrevented, false);
        assert.equal(bag.isOpen(), false, mod);
    }
    bag.open();
    assert.equal(chord('b', 'ctrlKey', document.body).defaultPrevented, false);
    chord('p', 'ctrlKey', document.body);
    assert.equal(bag.isOpen(), true);
    assert.equal(hidden('shed'), true, 'Ctrl+P pinned nothing');
});

test('the bag opens and stays open in a fight', async () => {
    await fresh(['shed']);
    window.playerInFight = () => true;
    assert.equal(bag.open(), true);
    await wait(300);   // past one poll
    assert.equal(bag.isOpen(), true);
    action('click').click();
    assert.deepEqual(used, [held('shed')]);
});

test('beside a receptacle every item that can be put down offers "Put in", the fitting one and the rest alike', async () => {
    const tag = { type: 'parcel_tag', id: 'tag', name: 'Parcel tag', droppable: true, needsTag: 'other' };
    const note = { type: 'envelope', id: 'env', name: 'Envelope', droppable: true, needsTag: 'desk' };
    await fresh(['tag', 'env'], { scenario: { tag, env: note } });
    window.player = { x: 100, y: 100 };
    window.currentPlayerRoom = 'r';
    window.rooms = { r: { doorSprites: [], objects: {
        box: { x: 110, y: 100, displayWidth: 20, displayHeight: 24,
            scenarioData: { id: 'box', receptacle: { label: 'the tray', accepts: ['desk'] } } },
    } } };
    bag.open();
    for (const name of ['Parcel tag', 'Envelope']) {
        cellOf(name).click();
        assert.equal(action('put:box').textContent, 'Put in the tray', name);
        assert.notEqual(panel().querySelector('.bag-action').dataset.action, 'put:box');
    }
});

test('badges, a card mark, worn and drawn labels on a hidden slot show on its cell and in words', async () => {
    await fresh(['shed', 'memo', 'pick']);
    const mark = (id, cls, text) => {
        const s = document.createElement('span');
        s.className = cls;
        s.textContent = text;
        held(id).parentElement.appendChild(s);
    };
    assert.equal(dot().hidden, true);
    mark('shed', 'tray-badge', '3');
    mark('shed', 'tray-mark', 'K');
    mark('memo', 'tray-worn-label', 'WORN');
    mark('pick', 'tray-gun-label', 'DRAWN');
    bag.layout();
    assert.equal(dot().hidden, false);
    assert.ok(button().getAttribute('aria-label').endsWith('something inside has a badge'));
    bag.open();
    const tags = (name) => [...cellOf(name).querySelectorAll(':scope > span:not(.bag-art)')].map(e => e.textContent);
    assert.deepEqual(tags('Shed key'), ['3', 'K']);
    assert.equal(cellOf('Shed key').getAttribute('aria-label'), 'Shed key, badge 3, marked K');
    assert.deepEqual(tags('Memo'), ['WORN']);
    assert.deepEqual(tags('Lockpick set'), ['DRAWN']);
    assert.equal(cellOf('Lockpick set').getAttribute('aria-label'), 'Lockpick set, drawn');
    cellOf('Shed key').click();
    assert.deepEqual([...panel().querySelector('.bag-detail-tags').children].map(e => e.textContent), ['3', 'K']);
});

test('NEW: counted on the button; the item selected for the player stays NEW until chosen', async () => {
    await fresh(['phone']);
    window.inventoryBag = bag;
    await add(DATA.shed);
    await add(DATA.memo);
    assert.equal(newCount().textContent, '2 NEW', 'the badge says new, not a total');
    assert.ok(button().getAttribute('aria-label').includes('2 new'));
    bag.open();
    assert.equal(detailName(), 'Shed key');
    assert.equal(cellOf('Shed key').querySelector('.bag-cell-new').textContent, 'NEW');
    assert.equal(newCount().textContent, '2 NEW', 'opening is not looking');
    cellOf('Shed key').click();
    assert.equal(cellOf('Shed key').querySelector('.bag-cell-new'), null);
    assert.equal(newCount().textContent, '1 NEW');
    key('ArrowRight', document.body);
    assert.equal(newCount().hidden, true);
});

test('pick-up message: one thing by name, several as a count; a tap opens the bag', async () => {
    await fresh(['phone']);
    window.inventoryBag = bag;
    await add(DATA.ship);
    await wait(350);
    assert.equal(toast().hidden, false);
    assert.equal(toast().getAttribute('role'), 'status');
    assert.equal(toastText(), 'Into your bag: <b>Ship</b>');
    assert.equal(toast().querySelector('b'), null);
    await add(DATA.shed);
    await add(DATA.memo);
    await wait(350);
    assert.equal(toastText(), 'Into your bag: 3 things', 'one slot, counting what it has not yet cleared');
    assert.equal(document.querySelectorAll('#bag-toast').length, 1);
    toast().click();
    assert.equal(toast().hidden, true);
    assert.equal(bag.isOpen(), true);
});

test('one pick-up message: what goes in the bag gets no "Picked up" toast, and keeps its advice', async () => {
    await fresh(['phone']);
    window.inventoryBag = bag;
    const alerts = [];
    window.gameAlert = (m) => alerts.push(m);
    const vm = { type: 'vm-launcher', id: 'vm', name: 'VM box' };
    const sprite = { name: vm.type, objectId: 'obj_vm', scenarioData: vm };
    const res = await addToInventory(sprite);
    assert.equal(res.bag, true);
    assert.equal(inv.announcePickup(sprite, res), false);
    assert.deepEqual(alerts, []);
    await wait(350);
    assert.equal(toastText(), 'Into your bag: VM box');
    assert.equal(toast().querySelector('.bag-toast-note').textContent, 'Open it from your bag to use it.');
    assert.match(toast().getAttribute('aria-label'), /Open it from your bag/);
});

test('what stays in the strip keeps the usual result', async () => {
    await fresh([]);
    window.inventoryBag = bag;
    const res = await add(DATA.phone);
    assert.equal(res.bag, undefined);
});

test('pick-up message: held while a minigame is open, shown when it closes', async () => {
    await fresh(['phone']);
    window.inventoryBag = bag;
    window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } };
    await add(DATA.shed);
    await wait(350);
    assert.equal(toast()?.hidden ?? true, true);
    delete window.MinigameFramework;
    await wait(600);
    assert.equal(toastText(), 'Into your bag: Shed key');
});

test('two phones: each shows its own name on hover, on Tab focus and to a screen reader', async () => {
    const mine = { type: 'phone', id: 'mine', name: 'Your phone' };
    const found = { type: 'phone', id: 'found', name: 'Found phone' };
    await fresh(['mine', 'shed', 'found'], { scenario: { mine, found } });
    assert.equal(held('mine').alt, 'Your phone');
    assert.equal(held('found').alt, 'Found phone');
    bag.open();
    cellOf('Shed key').click();
    assert.equal(cellOf('Found phone').title, 'Found phone');
    cellOf('Found phone').focus();
    assert.equal(detailName(), 'Found phone');
    assert.equal(document.activeElement, cellOf('Found phone'));
    cellOf('Shed key').click();
    assert.equal(detailName(), 'Shed key', 'a click is not undone by the focus left behind');
});

test('the revolver: one press or its number key draws and holsters; right click and long press keep Examine', async () => {
    const gun = { type: 'revolver', id: 'gun', name: 'Revolver' };
    await fresh([]);
    let drawn = false, closed = 0;
    const menus = [];
    window.playerGun = { ownsItem: (d) => d?.type === 'revolver', isDrawn: () => drawn, toggle: () => { drawn = !drawn; }, decorateSlot() {} };
    window.showInteractionMenu = () => {};
    window.closeInteractionMenu = () => { closed++; };
    await add(gun);
    bag.layout();
    const el = held('gun'), slot = el.parentElement;
    el.click();
    assert.equal(drawn, true);
    key('2', document.body);
    assert.equal(drawn, false, 'its number key (the notepad is 1)');
    let clock = 0;
    const menuMod = await import(pathToFileURL(join(js, 'systems/inventory-menu.js')).href);
    const other = document.createElement('div');
    other.appendChild(document.createElement('img'));
    const otherEl = other.firstChild;
    otherEl.scenarioData = gun;
    otherEl.addEventListener('click', () => menuMod.openInventoryItemMenu(otherEl, 1, 1));
    menuMod.bindRevolverMenu(other, otherEl, { now: () => clock, showInteractionMenu: (entries) => menus.push(entries.map(e => e.label)) });
    const fire = (type) => other.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0 }));
    fire('contextmenu');
    assert.deepEqual(menus, [['Use', 'Examine']]);
    fire('pointerdown'); clock += 600; fire('pointerup');
    otherEl.click();
    assert.equal(menus.length, 2);
    assert.equal(drawn, false, 'the click after a long press does nothing');
    fire('pointerdown'); clock += 50; fire('pointerup');
    otherEl.click();
    assert.equal(drawn, true);
    assert.equal(menus.length, 2);
    bag.open();
    assert.ok(closed > 0, 'opening the bag closes an item menu');
    cellOf('Revolver')?.click();
    delete window.playerGun;
});

test('the revolver: after a right click and its menu closing, the next number key works first time', async () => {
    const gun = { type: 'revolver', id: 'gun', name: 'Revolver' };
    await fresh([]);
    let drawn = false;
    window.playerGun = { ownsItem: (d) => d?.type === 'revolver', isDrawn: () => drawn, toggle: () => { drawn = !drawn; }, decorateSlot() {} };
    await add(gun);
    bag.layout();
    const menuMod = await import(pathToFileURL(join(js, 'systems/inventory-menu.js')).href);
    const real = await import(pathToFileURL(join(js, 'ui/interaction-menu.js')).href);
    const el = held('gun');
    menuMod.bindRevolverMenu(el.parentElement, el, { showInteractionMenu: real.showInteractionMenu });
    el.parentElement.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
    assert.ok(document.getElementById('be-interaction-menu-overlay'), 'the menu is up');
    real.closeInteractionMenu();
    key('2', document.body);
    assert.equal(drawn, true);
    delete window.playerGun;
});

test('number keys use the strip places, and only when nothing else is using them', async () => {
    await fresh(['phone', 'shed']);
    const press = (k, target = document.body) => { used = []; key(k, target); return used; };
    const phone = held('phone');
    assert.deepEqual(press('2'), [phone]);
    assert.deepEqual(press('3'), [], 'no third place');
    assert.deepEqual(press('8'), []);
    const input = document.createElement('input');
    document.body.appendChild(input);
    assert.deepEqual(press('2', input), [], 'typing');
    input.remove();
    for (const [why, name, value] of [
        ['a conversation or minigame', 'MinigameFramework', { currentMinigame: {} }],
        ['a dialog', 'openModalCount', () => 1],
        ['an item menu', 'isInteractionMenuOpen', () => true],
    ]) {
        window[name] = value;
        assert.deepEqual(press('2'), [], why);
        delete window[name];
    }
    bag.open();
    assert.deepEqual(press('2'), [], 'the open bag');
    bag.close();
    assert.deepEqual(press('2'), [phone]);
});

test('hud-lanes: the open bag counts as the dock, even when its top is above half height', async () => {
    await fresh();
    window.innerWidth = 844;
    window.innerHeight = 390;
    bag.open();
    panel().getBoundingClientRect = () => ({ left: 400, right: 840, top: 60, bottom: 278, width: 440, height: 218 });
    assert.equal(lanes.measureHud(document, window).dockTop, 60);
    bag.close();
    assert.equal(lanes.measureHud(document, window).dockTop, 390, 'closed: no dock from it');
});

test('the strip labels its groups: KIT, PINNED and BAG with the total; no empty pin places', async () => {
    await fresh();
    window.innerWidth = 1280;   // a wide screen: phones leave the labels out
    window.innerHeight = 720;
    bag.layout();
    const groups = () => [...document.querySelectorAll('#inventory-container > [data-bag-group]')].map(n => n.dataset.bagGroup);
    const n = Number(button().getAttribute('aria-label').match(/Bag, (\d+)/)[1]);
    assert.ok(groups().includes(`BAG ${n}`), groups().join());
    assert.equal(button().dataset.bagGroup, `BAG ${n}`);
    // an upright phone leaves the strip's label out: the button carries the number (CSS shows it there)
    assert.equal(button().querySelector('.bag-button-label').dataset.total, `${n}`);
    assert.equal(groups().includes('PINNED'), false, 'nothing pinned: no PINNED label and no empty place');
    assert.equal(document.querySelectorAll('#inventory-container > .bag-pin-empty').length, 0);
    bag.open();
    cellOf('Memo').click();
    panel().querySelector('.bag-pin-toggle').click();
    bag.layout();
    assert.ok(groups().includes('PINNED'), groups().join());
    assert.equal(held('memo').parentElement.dataset.bagGroup, 'PINNED');
    bag.close();
});

test('one yellow frame: when the selection moves, focus moves with it', async () => {
    await fresh();
    bag.open({ keyboard: true });
    cellOf('Memo').focus();
    cellOf('Shed key').click();   // a tap elsewhere: jsdom moves no focus, as a stale keyboard focus would stay
    const sel = panel().querySelectorAll('.bag-cell-selected');
    assert.equal(sel.length, 1);
    assert.equal(document.activeElement, sel[0], 'focus follows the selection');
    bag.close();
});

test('typing b, p and 1 to 7 in a text field leaves the bag alone, shut or open', async () => {
    await fresh(['phone', 'pick', 'shed', 'memo']);
    const input = document.createElement('input');
    document.body.appendChild(input);
    const keys = ['b', 'B', 'p', 'P', '1', '2', '3', '4', '5', '6', '7'];
    const typeAll = () => keys.filter(k => !key(k, input));   // the keys that were taken from the field
    used = [];
    assert.deepEqual(typeAll(), [], 'shut');
    assert.equal(bag.isOpen(), false);
    assert.deepEqual(used, []);
    bag.open();
    const pins = bag.pinKeys();
    assert.deepEqual(typeAll(), [], 'open');
    assert.equal(bag.isOpen(), true);
    assert.deepEqual(bag.pinKeys(), pins);
    assert.deepEqual(used, []);
    bag.close();
    input.remove();
});

test('three quick pick-ups give one message with the count', async () => {
    await fresh(['phone']);
    for (const n of ['pick', 'shed', 'memo']) await add(DATA[n]);
    for (const n of ['pick', 'shed', 'memo']) bag.arrived(held(n));
    await wait(400);
    assert.equal(document.querySelectorAll('#bag-toast').length, 1);
    assert.equal(toastText(), 'Into your bag: 3 things');
});

test('with a menu, popup, dialog or screen over the game, B, P and 1 to 7 do nothing', async () => {
    await fresh(['phone', 'shed', 'memo']);
    const add2 = (html) => { const d = document.createElement('div'); d.innerHTML = html; const el = d.firstElementChild; document.body.appendChild(el); return el; };
    const cases = [
        ['the game menu', () => { window.gameMenu = { isOpen: true }; return () => delete window.gameMenu; }],
        ['the briefing about to open', () => { window.missionBriefPending = true; return () => delete window.missionBriefPending; }],
        ['a confirm', () => { window.gameConfirmOpen = () => true; return () => delete window.gameConfirmOpen; }],
        ['a workstation popup', () => { const el = add2('<div id="lab-popup" style="display:block"></div>'); return () => el.remove(); }],
        ['a choice dialog', () => { const el = add2('<div role="dialog" aria-modal="true"></div>'); return () => el.remove(); }],
        ['an end screen', () => { const el = add2('<div id="scenario-end-screen"></div>'); return () => el.remove(); }],
    ];
    for (const [why, put] of cases) {
        const off = put();
        used = [];
        key('b', document.body);
        assert.equal(bag.isOpen(), false, `${why}: B`);
        key('2', document.body);
        assert.deepEqual(used, [], `${why}: 2`);
        off();
    }
    bag.open();
    cellOf('Memo').click();
    const pins = bag.pinKeys();
    window.gameMenu = { isOpen: true };
    key('p', document.body);
    assert.deepEqual(bag.pinKeys(), pins, 'the game menu over the bag: P');
    delete window.gameMenu;
    bag.close();
    // a menu that is in the page but shut does not count
    const shut = add2('<div id="game-menu-overlay"><div role="dialog" aria-modal="true"></div></div>');
    key('b', document.body);
    assert.equal(bag.isOpen(), true, 'shut game menu');
    bag.close();
    shut.remove();
});

test('after a redraw focus stays on the same button, or goes to the next thing when it has gone; never the body', async () => {
    await fresh(['pick', 'shed', 'memo', 'ship']);
    bag.open();
    const click = (el) => { el.focus(); el.click(); };
    cellOf('Lockpick').click();
    for (let i = 0; i < 2; i++) {   // Pin, then Unpin
        click(action('pin'));
        assert.equal(document.activeElement, action('pin'), 'focus stays on Pin / Unpin');
    }
    const names = () => [...panel().querySelectorAll('.bag-cell')].map(c => c.dataset.bagKey);
    const order = names();
    cellOf('Lockpick').click();
    const at = order.indexOf(cellOf('Lockpick').dataset.bagKey);
    const next = order[at + 1] || order[at - 1];
    action('pin').focus();
    removeFromInventory(held('pick'));
    bag.refresh();
    assert.equal(document.activeElement.dataset.bagKey, next, 'the next thing in the grid');
    // the focused cell's own thing goes too
    const left = names();
    const i = left.indexOf(document.activeElement.dataset.bagKey);
    const gone = window.inventory.items.find(el => el.scenarioData?.id && document.activeElement.getAttribute('aria-label').startsWith(el.alt));
    removeFromInventory(gone);
    bag.refresh();
    assert.equal(document.activeElement.dataset.bagKey, left[i + 1] || left[i - 1]);
});

test('a held Enter never runs an action: repeats on a cell or a button do nothing', async () => {
    await fresh(['pick', 'shed']);
    bag.open({ keyboard: true });
    const repeat = (target) => {
        const e = new window.KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
        target.dispatchEvent(e);
        return e.defaultPrevented;   // prevented: the browser gives the focused button no click
    };
    assert.ok(repeat(document.activeElement), 'on a cell');
    const b = panel().querySelector('.bag-action:not([disabled])');
    b.focus();
    assert.ok(repeat(b), 'on an action button');
    assert.equal(bag.isOpen(), true);
});

test('taken from a container: the message shows at once, over the container, and not again on closing', async () => {
    await fresh([]);
    window.inventoryBag = bag;
    window.MinigameFramework = { currentMinigame: new (class ContainerMinigame {})() };
    await add(DATA.shed);
    assert.equal(toast()?.hidden, false, 'then and there');
    assert.equal(toastText(), 'Into your bag: Shed key');
    assert.ok(toast().classList.contains('bag-toast-over'));
    toast().click();
    window.MinigameFramework.currentMinigame = null;
    await wait(900);
    assert.equal(toast().hidden, true);
    delete window.MinigameFramework;
});

test('a worn thing says so once: no "(worn)" in its name in the bag', async () => {
    await fresh(['shed']);
    const el = held('shed');
    el.alt = 'Shed key (worn)';
    el.parentElement.classList.add('tray-worn');
    bag.open();
    bag.refresh();
    assert.equal(detailName(), 'Shed key');
    assert.equal(cellNames()[0], 'Shed key, worn');
    assert.equal(panel().querySelector('.bag-cell').title, 'Shed key');
});

test('wide layout: the objectives panel is hidden while the bag is open, and back after', async () => {
    await fresh(['shed']);
    window.innerHeight = 720;
    const hiding = () => document.body.classList.contains('bag-hides-objectives');
    bag.open();
    assert.equal(hiding(), true);
    bag.close();
    assert.equal(hiding(), false);
});


// ---- Stage 3a: technique cards leave the strip and the bag, and stay held ----

test('technique cards stay held but leave the strip and the bag; the Bag does not count them; no pin', async () => {
    await fresh(['phone', 'pick', 'urgency', 'cover']);
    assert.ok(held('card_urgency') && held('card_cover'), 'still in window.inventory.items');
    assert.equal(hidden('card_urgency'), true, 'a scenario trayPinned card takes no pin');
    assert.equal(hidden('card_cover'), true);
    assert.deepEqual(bag.pinKeys().filter(k => /card_/.test(k)), []);
    assert.equal(bag.bagItems().some(el => el.scenarioData.type === 'technique_card'), false);
    assert.match(button().getAttribute('aria-label'), /^Bag, 1 thing/);
    bag.open();
    assert.deepEqual(cellNames().filter(n => /Technique/.test(n)), []);
    assert.equal(panel().textContent.includes('Technique cards'), false, 'no Technique cards group');
    assert.deepEqual(domStrip(), ['notepad', 'phone', 'BAG']);
});

test('the real readers still see a hidden card: Notebook list, laptop badge, Network view art, ink sync', async () => {
    await fresh(['phone', 'urgency']);
    assert.equal(hidden('card_urgency'), true);
    // Network view: the panel's card art is read from the held item (network-view-panels.js cardArtHtml)
    const { PanelsRenderer } = await import(pathToFileURL(join(js, 'minigames/network-view/network-view-panels.js')).href);
    await add(DATA.cover);
    const art = PanelsRenderer.prototype.cardArtHtml.call({}, { id: 'tech_cover' });
    assert.match(art, /technique_icon_visible\.png/);
    // Laptop badges: a card newly held is counted unread whether or not its slot shows
    const badges = await import(pathToFileURL(join(js, 'systems/laptop-badges.js')).href);
    badges.resetForTests();
    window.localStorage.clear();
    badges.noteTechniques(window);   // seeds what is held
    await add({ ...DATA.cover, id: 'card_extra', technique_card: 'tech_extra', name: 'Technique: Extra' });
    badges.noteTechniques(window);   // the badges' own listener may have noted it already
    assert.deepEqual(badges.unread(window), ['card_extra']);
    // Talk: the ink sync reads window.inventory.items, and a hidden card is still in it
    assert.equal(window.inventory.items.filter(it => it.scenarioData?.type === 'technique_card').length, 3);
    // The Notebook's list (laptop-notebook.js heldTechniques), the same rule, read from the same items
    const { heldTechniques } = await import(pathToFileURL(join(js, 'minigames/container/laptop-notebook.js')).href);
    assert.deepEqual(heldTechniques(window).map(t => t.key), ['tech_urgency', 'tech_cover', 'tech_extra']);
});

test('a picked-up card: "Filed under Techniques" with its own name, never "Into your bag"; a tap opens the page', async () => {
    await fresh(['phone']);
    window.inventoryBag = bag;
    const opened = [];
    window.techniquesButton = { open: () => opened.push('techniques') };
    await add(DATA.urgency);
    await wait(350);
    assert.equal(toast().hidden, false);
    assert.equal(toastText(), 'Filed under Techniques: Urgency');
    assert.equal(newCount().hidden, true, 'a card is not NEW in the bag');
    toast().click();
    assert.deepEqual(opened, ['techniques']);
    assert.equal(bag.isOpen(), false);
    // With a bag item in the same moment: the bag's words, and the card in the note
    await add(DATA.shed);
    await add(DATA.cover);
    await wait(350);
    assert.equal(toastText(), 'Into your bag: Shed key');
    assert.equal(toast().querySelector('.bag-toast-note').textContent, 'Filed under Techniques: Cover story');
    delete window.techniquesButton;
});

test('heard-of message: waits for the note, then its own message; a tap opens Techniques, not the bag', async () => {
    await fresh(['phone']);
    window.inventoryBag = bag;
    let opened = 0;
    window.techniquesButton = { open: () => opened++ };
    window.MinigameFramework = { currentMinigame: { _sceneType: 'notes' } };
    bag.heard([{ key: 'tailgate', name: 'Tailgating' }]);
    await wait(350);
    assert.equal(toast()?.hidden ?? true, true, 'nothing over the open note');
    delete window.MinigameFramework;
    await wait(600);
    assert.equal(toastText(), 'Heard of: Tailgating');
    toast().click();
    assert.equal(opened, 1);
    assert.equal(bag.isOpen(), false);
    delete window.techniquesButton;
});

test('heard-of message: an arrival takes the slot first and it comes back; a held card says nothing', async () => {
    await fresh(['phone']);
    window.inventoryBag = bag;
    bag.heard([{ key: 'tailgate', name: 'Tailgating' }]);
    await add(DATA.shed);
    await wait(350);
    assert.equal(toastText(), 'Into your bag: Shed key');
    toast().click();
    bag.close();
    await wait(600);
    assert.equal(toastText(), 'Heard of: Tailgating');
    toast().click();
    await add(DATA.urgency);
    await wait(350);
    toast().click();
    bag.heard([{ key: 'tech_urgency', name: 'Urgency' }]);
    await wait(350);
    assert.equal(toast().hidden, true);
});

test('game keys stay out of the game while the panel has the focus, except in a fight', async () => {
    await fresh(['phone', 'shed']);
    bag.open({ keyboard: true });
    const got = [];
    const spy = (e) => got.push(e.key);
    document.addEventListener('keydown', spy);
    const at = () => document.activeElement;
    for (const k of ['e', 'F', ' ', 'w', 'a', 's', 'd']) key(k, at());
    assert.deepEqual(got, []);
    window.playerInFight = () => true;
    key('e', at());
    assert.deepEqual(got, ['e']);
    document.removeEventListener('keydown', spy);
});

test('a bag opened by mouse holds back use, punch and jump, and lets the walk keys through', async () => {
    await fresh(['phone', 'shed']);
    bag.open();
    document.activeElement?.blur?.();
    const got = [];
    const spy = (e) => got.push(e.key);
    document.addEventListener('keydown', spy);
    for (const k of ['e', 'F', ' ', 'w']) key(k, document.body);
    assert.deepEqual(got, ['w']);
    assert.equal(bag.isOpen ? bag.isOpen() : true, true);
    window.playerInFight = () => true;
    key('e', document.body);
    assert.deepEqual(got, ['w', 'e']);
    document.removeEventListener('keydown', spy);
});

test('two coffees with no id pin and select apart', async () => {
    const coffee = { type: 'coffee', name: 'Coffee' };
    await fresh(['phone']);
    // Pick-up takes a second alike for a duplicate, so both get an id that is then dropped (as a restore can leave them)
    await add({ ...coffee, id: 'c1' });
    await add({ ...coffee, id: 'c2' });
    for (const el of window.inventory.items) if (el.scenarioData.type === 'coffee') delete el.scenarioData.id;
    await settle();
    bag.open();
    const cells = () => [...panel().querySelectorAll('.bag-cell')];
    assert.equal(cells().length, 2);
    assert.equal(new Set(cells().map(c => c.dataset.bagKey)).size, 2);
    cells()[1].click();
    action('pin').click();
    assert.equal(bag.pinKeys().length, 1);
    assert.equal(window.inventory.items.filter(el => bag.isPinned(el)).length, 1);
});

test('a second phone in the bag: a message after pick-up lights the Bag dot and counts on its cell', async () => {
    const found = { type: 'phone', id: 'ble', name: 'Found phone', phoneId: 'ble_phone' };
    await fresh(['phone', 'found'], { scenario: { found } });
    assert.equal(hidden('ble'), true);
    assert.equal(dot().hidden, true);
    let unread = 1;
    window.npcManager = { getTotalUnreadCount: () => unread };
    bag.open();
    inv.updatePhoneBadge('ble_phone');   // no inventory_changed: the badge alone
    await settle();
    assert.equal(dot().hidden, false);
    assert.equal(cellOf('Found phone').querySelector('.bag-cell-badge').textContent, '1');
    unread = 3;
    inv.updatePhoneBadge('ble_phone');
    await settle();
    assert.equal(cellOf('Found phone').querySelector('.bag-cell-badge').textContent, '3');
    unread = 0;
    inv.updatePhoneBadge('ble_phone');
    await settle();
    assert.equal(dot().hidden, true);
    assert.equal(cellOf('Found phone').querySelector('.bag-cell-badge'), null);
    delete window.npcManager;
});

test('closing by B, Escape, X or the shade leaves no focus on the Bag button unless it was opened from it', async () => {
    await fresh(['phone', 'shed']);
    const closers = [() => key('b'), () => key('Escape'), () => panel().querySelector('.bag-x').click(),
        () => document.getElementById('bag-panel-shade').click()];
    for (const shut of closers) {
        key('b', document.body);
        assert.equal(bag.isOpen(), true);
        shut();
        assert.equal(document.activeElement, document.body);
    }
    // Enter or Space on the button: a click with no pointer
    button().focus();
    button().click();
    key('Escape');
    assert.equal(document.activeElement, button());
    // B while the button has the focus is not "from the button"
    key('b', button());
    key('Escape');
    assert.equal(document.activeElement, document.body);
});

test('a tap outside that lands on the strip closes the bag and does that click, once', async () => {
    const casebook = { type: 'case-file', id: 'book', name: 'Casebook', minigameData: { mode: 'deduction' } };
    await fresh(['phone', 'book', 'shed'], { scenario: { book: casebook } });
    const shade = () => document.getElementById('bag-panel-shade');
    let under = null;
    document.elementFromPoint = () => under;
    for (const target of [held('book'), held('book').parentElement, held('phone')]) {
        used.length = 0;
        bag.open();
        under = target;
        shade().click();
        assert.equal(bag.isOpen(), false);
        assert.deepEqual(used, [held(target.scenarioData?.id || 'book')]);
    }
    for (const target of [document.body, button(), document.getElementById('inventory-container')]) {
        used.length = 0;
        bag.open();
        under = target;
        shade().click();
        assert.equal(bag.isOpen(), false);
        assert.deepEqual(used, []);
    }
    delete document.elementFromPoint;
});

test('a carried thing left with one action beside Take still offers it, from the strip and the bag', async () => {
    const actions = [{ label: 'Wi-Fi', do: [{ type: 'open_wifi_panel' }] }, { label: 'Take', default: true }];
    const laptop = { ...DATA.laptop, actions };
    const gadget = { type: 'gadget', id: 'gadget', name: 'Gadget', actions };
    await fresh(['kali', 'gadget'], { scenario: { kali: laptop, gadget } });
    const menu = await import(pathToFileURL(join(js, 'systems/action-menu.js')).href);
    const shown = [], applied = [];
    window.showInteractionMenu = (entries) => shown.push(entries.map(e => e.label));
    window.applyActions = (list) => applied.push(list);
    // as interactions.js does: the action menu first, else the normal click
    window.handleObjectInteraction = (el) => { if (!menu.maybeShowObjectActionMenu(el)) used.push(el); };

    held('kali').click();
    assert.deepEqual(shown, [['Wi-Fi']], 'from the strip');
    bag.open();
    cellOf('Gadget').click();
    action('click').click();
    assert.equal(bag.isOpen(), false);
    assert.deepEqual(shown, [['Wi-Fi'], ['Wi-Fi']], 'from the bag\'s Use');
    assert.deepEqual(used, []);

    // lying in a room: both actions; a thing that only ever had one keeps its normal click
    window.handleObjectInteraction({ objectId: 'study_laptop', scenarioData: { ...laptop, takeable: true } });
    assert.deepEqual(shown.at(-1), ['Wi-Fi', 'Take']);
    const single = { objectId: 'study_radio', scenarioData: { type: 'radio', takeable: true, actions: [actions[0]] } };
    window.handleObjectInteraction(single);
    assert.deepEqual(used, [single]);
    assert.equal(shown.length, 3);
});
