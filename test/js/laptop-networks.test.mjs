// The laptop's Networks app (minigames/container/laptop-networks.js): what it lists, what each row
// does, and the way back to the list. The real module and the real wifi-panel; the minigame
// framework is a small stand-in.
// Run with: node test/js/laptop-networks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'laptop-networks-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));

for (const f of ['systems/global-writer.js', 'systems/wifi-panel.js', 'utils/conditional-text.js']) copy(f);
copy('minigames/container/laptop-networks.js');
put('minigames/framework/base-minigame.js', `export class MinigameScene {
    constructor(container, params) { this.container = container; this.params = params; this.gameContainer = document.createElement('div'); container.appendChild(this.gameContainer); }
    init() {}
    addEventListener(n, e, f) { n.addEventListener(e, f); }
    complete() { window.MinigameFramework.currentMinigame = null; }
    getTestState() { return {}; }
}\n`);
put('minigames/framework/minigame-manager.js', `export const scenes = {};
export const MinigameFramework = {
    mainGameScene: {}, currentMinigame: null, started: [],
    registerScene(type, cls) { scenes[type] = cls; },
    startMinigame(type, _c, params) {
        this.started.push([type, params]);
        const mg = new scenes[type](document.createElement('div'), params);
        this.currentMinigame = mg; mg.init(); return mg;
    }
};\n`);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
const load = (rel) => import(pathToFileURL(join(dir, rel)));
const { MinigameFramework: framework } = await load('minigames/framework/minigame-manager.js');
const { wifiPanel } = await load('systems/wifi-panel.js');
const net = await load('minigames/container/laptop-networks.js');

const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const ap = (data) => ({ scenarioData: { wifiAp: true, ...data }, visible: true });
const lan = { id: 'wifi_office', via: 'wifi', name: 'Link', sourceId: 'staff', network: { id: 'office', name: 'Office' } };
const HOTSPOT = { extraRows: [{ id: 'hotspot', ssid: 'Work phone hotspot', signal: 3, setGlobal: 'hotspot_used' }] };
const bus = () => {
    const map = new Map();
    return { map, on: (n, f) => map.set(n, [...(map.get(n) || []), f]), off: (n, f) => map.set(n, (map.get(n) || []).filter((x) => x !== f)),
        emit: (n, d) => (map.get(n) || []).slice().forEach((f) => f(d)), count: () => [...map.values()].reduce((a, l) => a + l.length, 0) };
};

/** A room with `aps`, holding `held` footholds. `opened` records the machine views asked for. */
function world({ aps = [], held = [], gained = [] } = {}) {
    wifiPanel._resetCurrent();
    window.gameState = { globalVariables: {} };
    window.inventory = { items: [] };
    window.currentPlayerRoom = 'office';
    window.rooms = { office: { objects: Object.fromEntries(aps.map((a) => [a.scenarioData.id, a])) } };
    window.wifiPanel = wifiPanel;
    window.eventDispatcher = bus();
    const opened = [];
    window.networkLinks = {
        opened, trip: null,
        list: () => held,
        heldAt: (id) => held.find((f) => f.sourceId === id) || null,
        wasGained: (id) => gained.includes(id),
        open: (id, o) => opened.push([id, o]),
        interactWifiAp: async () => ({ action: 'prompt' })
    };
    Object.assign(framework, { currentMinigame: null, started: [], mainGameScene: {} });
    window.MinigameFramework = framework;
    return window.networkLinks;
}
const list = () => framework.currentMinigame;
const rows = () => list().getTestState().networks;
const button = (name) => [...list().frame.querySelectorAll('button.laptop-networks-row')]
    .find((b) => b.querySelector('.laptop-networks-name').textContent === name);

test('nearby only: each says whether it needs a key, and nothing reads Joined', () => {
    world({ aps: [ap({ id: 'staff', ssid: 'Staff', wifiOpen: false, wifiSignal: 3 }), ap({ id: 'guest', ssid: 'Guest', wifiOpen: true, wifiSignal: 2 })] });
    assert.equal(net.open(null), true);
    assert.deepEqual(rows(), [
        { name: 'Staff', state: 'Wireless. Not joined. Needs a key.' },
        { name: 'Guest', state: 'Wireless. Not joined. Open, no key.' }
    ]);
    assert.equal(net.isEmpty(), false);
});

test('a network not joined says Join; a joined one has the arrow', () => {
    world({ aps: [ap({ id: 'guest', ssid: 'Guest', wifiOpen: true })], held: [lan] });
    net.open(null);
    const more = (name) => button(name).querySelector('.laptop-networks-more').textContent;
    assert.equal(more('Guest'), 'Join');
    assert.equal(more('Office'), '>');
});

test('joined only: one network with machines opens straight away, and their X comes to the list', () => {
    const links = world({ held: [{ id: 'f1', via: 'jack', name: 'Box', sourceId: 'jack', network: { id: 'n', name: 'Office LAN' } }] });
    let backs = 0;
    assert.equal(net.open(() => backs++), true);
    assert.equal(links.opened[0][0], 'f1');
    assert.equal(framework.started.length, 0, 'no list on the way in');
    links.opened[0][1].returnTo();
    assert.deepEqual(rows(), [{ name: 'Office LAN', state: 'Wired, through your planted device. Joined.' }]);
    list().closeByPlayer();
    return wait().then(() => assert.equal(backs, 1, 'X on the list goes back to the laptop'));
});

test('both: two sections; a joined row opens its machines, a venue network is plain text', async () => {
    const venue = { id: 'f2', via: 'wifi', sourceId: 'cafe', network: { id: 'c', name: 'Cafe' }, wifiLinkItem: false };
    const links = world({ aps: [ap({ id: 'guest', ssid: 'Guest', wifiOpen: true })], held: [lan, venue] });
    net.open(null);
    assert.deepEqual([...list().frame.querySelectorAll('h3')].map((h) => h.textContent), ['Joined (2)', 'Nearby (1)']);
    assert.equal(rows()[1].state, 'Wireless. Joined. No machines to look at.');
    assert.equal(button('Cafe'), undefined);
    button('Office').click();
    await wait();
    assert.equal(links.opened[0][0], 'wifi_office');
});

test('none: the empty words, and no button to press', () => {
    world();
    assert.equal(net.isEmpty(), true);
    net.open(null);
    assert.equal(list().frame.querySelector('.laptop-networks-empty').textContent, net.EMPTY_TEXT);
    assert.equal(list().frame.querySelector('button.laptop-networks-row'), null);
});

test('hostile names are shown as text', () => {
    const bad = '<img src=x onerror=alert(1)>';
    world({ aps: [ap({ id: 'g', ssid: bad })], held: [{ ...lan, network: { id: 'o', name: bad } }] });
    net.open(null);
    net.open(null);
    assert.equal(list().frame.querySelector('img'), null);
    assert.deepEqual(rows().map((r) => r.name), [bad, bad]);
});

test('a second access point of a network joined here is not offered as needing a key', () => {
    const aps = [ap({ id: 'staff2', ssid: 'Staff upstairs', wifiOpen: false, network: 'office' })];
    world({ aps, held: [lan] });
    assert.equal(net.nearbyRows()[0].known, false, 'not until the player has joined there');
    world({ aps, held: [lan], gained: ['staff2'] });
    net.open(null);
    assert.equal(rows()[1].state, 'Wireless. Its network is already joined.');
});

const keyed = () => world({ aps: [ap({ id: 'staff', ssid: 'Staff', wifiOpen: false })] });

test('join: the player closing the key prompt comes back to the list; a forced close does not', async () => {
    for (const byPlayer of [true, false]) {
        keyed();
        framework.currentMinigame = null;
        await net.join('staff', null);
        const prompt = { closedByPlayer: byPlayer };
        framework.currentMinigame = prompt;
        window.eventDispatcher.emit('minigame_failed', {});
        framework.currentMinigame = null;
        await wait();
        assert.equal(framework.started.length, byPlayer ? 1 : 0, `closed by player: ${byPlayer}`);
        assert.equal(window.eventDispatcher.count(), 0, 'no listener left behind');
    }
});

test('join: a first join opens its view itself; X there comes back to the list', async () => {
    const links = keyed();
    await net.join('staff', null);
    links.trip = { footholdId: 'wifi_office' };
    window.eventDispatcher.emit('network_joined', { apId: 'staff', footholdId: 'wifi_office' });
    await wait();
    assert.equal(links.opened.length, 0, 'not opened a second time');
    links.trip.returnTo();
    assert.equal(framework.started[0][0], net.SCENE_TYPE);
});

test('join: with no view opened, on to the machines; with no machines, the list', async () => {
    for (const view of [true, false]) {
        const links = keyed();
        await net.join('staff', null);
        links.list = () => [{ ...lan, wifiLinkItem: view ? undefined : false }];
        window.eventDispatcher.emit('network_joined', { apId: 'staff', footholdId: 'wifi_office' });
        await wait();
        assert.equal(links.opened.length, view ? 1 : 0);
        assert.equal(framework.started.length, view ? 0 : 1);
    }
});

test('join: a refusal or a gone access point puts the list back', async () => {
    const links = keyed();
    links.interactWifiAp = async () => ({ action: 'error', status: 403 });
    await net.join('staff', null);
    assert.equal(framework.started.length, 1);
    assert.equal(window.eventDispatcher.count(), 0);
    keyed();
    await net.join('nowhere', null);
    assert.equal(framework.started.length, 1);
});

test('the phone hotspot row is listed, writes its global and moves to Joined', async () => {
    const links = world({ held: [lan] });
    window.inventory = { items: [{ scenarioData: { laptopDesktop: true, wifiPanel: HOTSPOT } }] };
    const config = net.panelConfig({ laptopApp: { kind: 'networks' } });
    assert.equal(config, HOTSPOT);
    net.open(null, window, config);
    assert.equal(links.opened.length, 0, 'the list, since there is something else to pick');
    assert.equal(rows()[1].state, 'Wireless. Not joined.');
    button('Work phone hotspot').click();
    assert.equal(window.gameState.globalVariables.hotspot_used, true);
    assert.deepEqual(rows()[1], { name: 'Work phone hotspot', state: 'Wireless. Joined.' });
    assert.equal(button('Work phone hotspot'), undefined);
});

test('a hotspot alone is not an empty list, and a laptop without one is unchanged', () => {
    world();
    assert.equal(net.isEmpty(window, HOTSPOT), false);
    assert.equal(net.panelConfig({}), null);
    assert.equal(net.panelConfig({ wifiPanel: HOTSPOT }), HOTSPOT);
});
