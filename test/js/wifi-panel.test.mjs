// ca20 E1 (client): the Wi-Fi panel's rows and picks (systems/wifi-panel.js), the open_wifi_panel and
// lock_screen actions, the inventory "Wi-Fi" entry, and the keyed path through the REAL password
// minigame with the REAL network-links join: no network view opens for a wifiLinkItem:false access point.
// Run with: bin/test-js test/js/wifi-panel.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'wifi-panel-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
const stub = (src) => 'data:text/javascript,' + encodeURIComponent(src);

put('config.js', 'export const ASSETS_PATH = "/break_escape/assets";\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
for (const f of ['utils/escape-html.js', 'utils/scroll-cue.js', 'utils/lock-scope-refusal.js', 'utils/dispense-on-unlock.js',
    'minigames/container/container-item-image.js', 'utils/computer-keywords.js', 'utils/pc-monitor.js',
    'utils/npc-headshot.js', 'utils/display-dashes.js', 'minigames/framework/base-minigame.js',
    'utils/remote-host-text.js', 'minigames/password/password-minigame.js',
    'utils/conditional-text.js', 'systems/global-writer.js', 'utils/sync-before-fetch.js',
    'systems/network-links.js', 'systems/wifi-panel.js']) copy(f);
// apply-actions.js and inventory-menu.js with their static imports stubbed
put('systems/apply-actions.mjs', readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${stub('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/author-html.js'").join(`'${stub('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'./global-writer.js'").join(`'${stub('export function writeGlobal(k, v){ window.gameState.globalVariables[k] = v; (window.written ||= []).push([k, v]); }')}'`)
    .split("'./social-intel.js'").join(`'${stub('export function grantFact(){return{granted:false};} export function readyToastText(){return "";} export function readyToastTitle(){return "";}')}'`));
put('systems/inventory-menu.mjs', readFileSync(join(js, 'systems/inventory-menu.js'), 'utf8')
    .split("'./item-drop.js'").join(`'${stub('export const isDroppableInventoryItem = (s) => s?.scenarioData?.takeable === true; export const dropInventoryItem = () => {}; export const putInventoryItem = () => {}; export const isMagnet = () => false;')}'`)
    .split("'./receptacle-drop.js'").join(`'${stub('export const receptaclesInRange = () => []; export const receptacleAvoidBox = () => null; export const cameraFactsOf = () => null;')}'`)
    .split("'../ui/interaction-menu.js'").join(`'${stub('export const showInteractionMenu = () => {}; export const menuIconsBase = () => ""; export const openHandIcon = () => ({});')}'`)
    .split("'../utils/conditional-text.js'").join(`'${stub('export const resolveObjectField = (o, f) => o?.[f];')}'`)
    .split("'./consumables.js'").join(`'${stub('export const consumableHealAmount = () => 0; export const consumableKind = () => null;')}'`));

// The panel scene with its framework imports stubbed: only renderList is exercised.
put('minigames/wifi-panel/wifi-panel-minigame.mjs', readFileSync(join(js, 'minigames/wifi-panel/wifi-panel-minigame.js'), 'utf8')
    .split("'../framework/base-minigame.js'").join(`'${stub('export class MinigameScene {}')}'`)
    .split("'../framework/minigame-manager.js'").join(`'${stub('export const MinigameFramework = { registerScene() {} };')}'`)
    .split("'../inbox-triage/triage-kinds.js'").join(`'${stub('export function wifiRow(o){ const li = document.createElement("li"); li.textContent = (o.ssid || "") + "|" + (o.note || ""); return li; }')}'`)
    .split("'../landing-page-builder/landing-page-render.js'").join(`'${stub('export const renderLandingPage = () => ({ root: document.createElement("div") });')}'`));

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
const { wifiPanel } = await import(pathToFileURL(join(dir, 'systems/wifi-panel.js')));
const { NetworkLinks } = await import(pathToFileURL(join(dir, 'systems/network-links.js')));
const { PasswordMinigame } = await import(pathToFileURL(join(dir, 'minigames/password/password-minigame.js')));
const { WifiPanelMinigame } = await import(pathToFileURL(join(dir, 'minigames/wifi-panel/wifi-panel-minigame.mjs')));
const { applyActions } = await import(pathToFileURL(join(dir, 'systems/apply-actions.mjs')));
const { inventoryMenuFor } = await import(pathToFileURL(join(dir, 'systems/inventory-menu.mjs')));

const ap = (data, visible = true) => ({ scenarioData: { wifiAp: true, ...data }, visible });
function world(objects) {
    window.gameState.globalVariables = {};
    window.currentPlayerRoom = 'cafe';
    window.rooms = { cafe: { objects }, other: { objects: { far: ap({ id: 'far_ap', name: 'Far' }) } } };
    window.networkLinks = { heldAt: () => null, interactWifiAp: async (s) => { (window.clicked ||= []).push(s.scenarioData.id); return { action: 'joined' }; } };
    window.clicked = [];
    window.MinigameFramework = { currentMinigame: null };
}

test('rows: this room, visible, strongest first, same-name rows kept, twin and hidden left out', () => {
    world({
        a: ap({ id: 'guest', name: 'Guest access point', ssid: 'BeanBarrow Guest', wifiOpen: true, wifiSignal: 2 }),
        b: ap({ id: 'copy', name: 'Copy', ssid: 'BeanBarrow Guest', wifiOpen: true, wifiSignal: 4 }),
        c: ap({ id: 'staff', name: 'Staff access point', wifiSignal: 3 }),
        d: ap({ id: 'twin', name: 'Planted', wifiTwin: true, wifiSignal: 4 }),
        e: ap({ id: 'later', name: 'Later', revealOnGlobal: 'g_open', wifiSignal: 4 }),
        f: { scenarioData: { id: 'box', name: 'Box' } }
    });
    const rows = wifiPanel.rows();
    assert.deepEqual(rows.map(r => r.apId), ['copy', 'staff', 'guest']);
    assert.equal(rows[0].label, 'BeanBarrow Guest');
    assert.equal(rows[1].label, 'Staff access point', 'name fallback');
    assert.equal(rows[0].secured, false);
    assert.equal('secured' in rows[1], false, 'no lock mark without wifiOpen');
    window.gameState.globalVariables.g_open = true;
    assert.ok(wifiPanel.rows().some(r => r.apId === 'later'));
});

test('extra rows follow the access points and write one global', () => {
    world({ a: ap({ id: 'guest', ssid: 'G', wifiSignal: 1 }) });
    const cfg = { extraRows: [{ id: 'hotspot', ssid: 'Work phone hotspot', signal: 3, setGlobal: 'ca20_hotspot_used' }] };
    const rows = wifiPanel.rows(cfg.extraRows);
    assert.deepEqual(rows.map(r => r.label), ['G', 'Work phone hotspot']);
    wifiPanel._config = cfg;
    wifiPanel.pickExtra('hotspot');
    assert.equal(window.gameState.globalVariables.ca20_hotspot_used, true);
    assert.deepEqual(window.clicked, []);
});

test('only the latest joined network reads Joined, a hotspot row included', () => {
    world({ a: ap({ id: 'guest', ssid: 'G', wifiSignal: 2 }), b: ap({ id: 'copy', ssid: 'G', wifiSignal: 4 }) });
    window.networkLinks.heldAt = (id) => ({ guest: {}, copy: {} })[id] || null;
    const extra = [{ id: 'hotspot', ssid: 'Work phone hotspot', signal: 3, setGlobal: 'ca20_hotspot_used' }];
    const joined = () => wifiPanel.rows(extra).filter(r => r.joined).map(r => r.apId || r.extraId);
    wifiPanel._resetCurrent();
    assert.deepEqual(joined().sort(), ['copy', 'guest'], 'after a reload nothing is current, so held ones read Joined as before');
    const handlers = {};
    const before = window.eventDispatcher;
    window.eventDispatcher = { on: (n, f) => { handlers[n] = f; }, emit() {} };
    wifiPanel._attached = false;
    wifiPanel.attach();
    handlers.network_joined({ apId: 'copy' });
    assert.deepEqual(joined(), ['copy']);
    handlers.network_joined({ apId: 'guest' });
    assert.deepEqual(joined(), ['guest'], 'a later join moves the mark');
    wifiPanel._config = { extraRows: extra };
    wifiPanel.pickExtra('hotspot');
    assert.deepEqual(joined(), ['hotspot'], 'the hotspot takes it, and keeps it when the panel reopens');
    wifiPanel._resetCurrent();
    window.eventDispatcher = before;
    wifiPanel._attached = false;
});

test('pick closes the panel, then makes the access point click', async () => {
    world({ a: ap({ id: 'guest', ssid: 'G' }) });
    const order = [];
    const panel = { _sceneType: 'wifi-panel', _ending: false, complete() { order.push('closed'); window.MinigameFramework.currentMinigame = null; } };
    window.MinigameFramework.currentMinigame = panel;
    window.networkLinks.interactWifiAp = async (s) => { order.push('click:' + s.scenarioData.id); return { action: 'joined' }; };
    const r = await wifiPanel.pick('guest');
    assert.deepEqual(order, ['closed', 'click:guest']);
    assert.equal(r.action, 'joined');
    assert.equal((await wifiPanel.pick('nope')).action, 'none');
});

test('portal: opens for an unanswered portal on join, never once answered', () => {
    const portal = { page: { pageType: 'x' }, button: 'Sign in', submitGlobals: { signed: true }, closeGlobals: { closed: true } };
    world({ a: ap({ id: 'copy', ssid: 'G', portal }) });
    const started = [];
    window.MinigameFramework = { currentMinigame: null, mainGameScene: {}, startMinigame: (t, c, p) => { started.push([t, p.apId]); return {}; } };
    wifiPanel.maybeOpenPortal({ apId: 'copy', already: false });
    wifiPanel.maybeOpenPortal({ apId: 'copy', already: true });
    assert.equal(started.length, 2, 'a re-join with nothing answered opens it again');
    wifiPanel.answerPortal(portal, true);
    assert.equal(window.gameState.globalVariables.signed, true);
    wifiPanel.maybeOpenPortal({ apId: 'copy', already: true });
    assert.equal(started.length, 2);
    window.gameState.globalVariables = { closed: true };
    wifiPanel.maybeOpenPortal({ apId: 'copy' });
    assert.equal(started.length, 2, 'a closed portal does not return');
    world({ a: ap({ id: 'lab', ssid: 'L' }) });
    assert.equal(wifiPanel.portalFor('lab'), null, 'no portal, no page');
});

test('open_wifi_panel opens the object panel, sets panel_opened and unlocks; lock_screen locks', () => {
    window.gameState = { globalVariables: { laptop_screen_locked: true } };
    window.rooms = { cafe: { objects: { l: { scenarioData: { id: 'laptop', wifiPanel: { extraRows: [{ id: 'h' }] } } } } } };
    window.inventory = { items: [] };
    window.written = [];
    const opened = [];
    window.wifiPanel = { open: (cfg, o) => opened.push([cfg, o]) };
    applyActions([{ type: 'open_wifi_panel', objectId: 'laptop' }]);
    assert.equal(opened.length, 1);
    assert.deepEqual(opened[0][1], { objectId: 'laptop' });
    assert.equal(window.gameState.globalVariables.laptop_screen_locked, false);
    assert.equal(window.gameState.globalVariables.laptop_panel_opened, true);
    const events = [];
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    applyActions([{ type: 'lock_screen', objectId: 'laptop' }]);
    assert.equal(window.gameState.globalVariables.laptop_screen_locked, true);
    assert.equal(events[0][0], 'workstation_player_locked:laptop');
    // no object: a logged no-op
    opened.length = 0;
    applyActions([{ type: 'open_wifi_panel' }]);
    assert.equal(opened.length, 0);
    // a held laptop is found in the tray
    window.rooms = {};
    window.inventory = { items: [{ scenarioData: { id: 'laptop', wifiPanel: {} } }] };
    applyActions([{ type: 'open_wifi_panel' }], { objectId: 'laptop' });
    assert.equal(opened.length, 1);
});

test('the inventory menu leads with Wi-Fi for an item with a wifiPanel, and is unchanged without', () => {
    const held = { scenarioData: { id: 'laptop', takeable: true, wifiPanel: {} } };
    const entries = inventoryMenuFor(held, { inventoryItems: [held], dropBlocked: null, window: {} });
    assert.deepEqual(entries.map(e => e.id), ['wifi', 'drop', 'examine']);
    const plain = { scenarioData: { id: 'mug', takeable: true } };
    assert.deepEqual(inventoryMenuFor(plain, { inventoryItems: [plain], dropBlocked: null, window: {} }).map(e => e.id), ['drop', 'examine']);
});

test('the keyed path: the real password minigame joins through the real network-links, no view opens', async () => {
    world({ k: ap({ id: 'keyed_ap', name: 'Keyed', ssid: 'Keyed', wifiOpen: false, wifiLinkItem: false }) });
    const links = new NetworkLinks();
    const opened = [];
    links.open = (id) => opened.push(id);
    window.networkLinks = links;
    const foothold = { id: 'wifi_keyed', via: 'wifi', name: 'Wi-Fi: Keyed', sourceId: 'keyed_ap', network: { id: 'kn', name: 'K' }, wifiLinkItem: false };
    const keys = [];
    window.ApiClient = { networkJoin: async (id, key) => {
        keys.push(key);
        if (key !== 'right-key') { const e = new Error('x'); e.status = 422; e.body = { reason: 'wrong_key' }; throw e; }
        return { success: true, first: true, foothold };
    } };
    window.applyInventoryDelta = () => {};
    window.gameAlert = () => {}; window.playUISound = () => {};
    let pw;
    const ended = [];
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = {
        currentMinigame: null, mainGameScene: {},
        endMinigame: (s, r) => ended.push([s, r]),
        startMinigame: (type, _c, params) => {
            assert.equal(type, 'password');
            pw = new PasswordMinigame(document.getElementById('mg'), params);
            window.MinigameFramework.currentMinigame = pw; pw.init(); pw.start();
            return pw;
        }
    };
    const r = await links.interactWifiAp(window.rooms.cafe.objects.k);
    assert.notEqual(r.action, 'error');
    assert.ok(pw, 'the key minigame opened');
    document.querySelector('#password-field').value = 'right-key';
    await pw.submitPassword();
    assert.deepEqual(keys, [null, 'right-key']);
    assert.ok(links.heldAt('keyed_ap') || links.get('wifi_keyed'), 'foothold held');
    assert.deepEqual(opened, [], 'no network view for a wifiLinkItem:false access point');
    assert.equal(pw.gameResult.success, true);
    assert.equal(pw.gameResult.join.action, 'joined');
});

test('the hotspot row keeps its Joined text and class when the panel is reopened', () => {
    world({ a: ap({ id: 'guest', ssid: 'G', wifiSignal: 2 }) });
    const extra = [{ id: 'hotspot', ssid: 'Work phone hotspot', signal: 3, setGlobal: 'ca20_hotspot_used' }];
    wifiPanel._resetCurrent();
    wifiPanel._config = { extraRows: extra };
    window.wifiPanel = wifiPanel;
    const render = () => {
        const fake = { extraRows: extra, pane: document.createElement('div'), addEventListener() {}, choose() {} };
        WifiPanelMinigame.prototype.renderList.call(fake);
        return [...fake.pane.querySelectorAll('li.wifi-panel-row')];
    };
    const hot = (rows) => rows.find((li) => li.dataset.extraId === 'hotspot');
    assert.equal(hot(render()).classList.contains('wifi-panel-row-joined'), false, 'not joined yet');
    wifiPanel.pickExtra('hotspot');
    // a brand new instance, as when the panel is closed and opened again
    const li = hot(render());
    assert.match(li.textContent, /\|Joined$/);
    assert.equal(li.classList.contains('wifi-panel-row-joined'), true);
    wifiPanel._resetCurrent();
});

test('attach clears the current network, so a new game does not inherit the last one', () => {
    world({ a: ap({ id: 'guest', ssid: 'G', wifiSignal: 2 }) });
    const handlers = {};
    const before = window.eventDispatcher;
    window.eventDispatcher = { on: (n, f) => { handlers[n] = f; }, emit() {} };
    wifiPanel._resetCurrent();
    wifiPanel._attached = false;
    wifiPanel.attach();
    handlers.network_joined({ apId: 'guest' });
    window.networkLinks.heldAt = () => null;
    assert.equal(wifiPanel.rows()[0].joined, true);
    wifiPanel._attached = false;
    wifiPanel.attach();
    assert.equal(wifiPanel.rows()[0].joined, false, 'nothing current after a re-attach, and nothing held');
    window.eventDispatcher = before;
    wifiPanel._attached = false;
});

test('choosing the hotspot again still emits its global, so the scenario sees the move back', () => {
    world({ a: ap({ id: 'guest', ssid: 'G', wifiSignal: 1 }) });
    const emitted = [];
    const before = window.eventDispatcher;
    window.eventDispatcher = { on() {}, emit: (n) => emitted.push(n) };
    wifiPanel._config = { extraRows: [{ id: 'hotspot', ssid: 'H', signal: 3, setGlobal: 'ca20_hotspot_used' }] };
    wifiPanel.pickExtra('hotspot');
    wifiPanel.pickExtra('hotspot');
    assert.equal(emitted.filter((n) => n === 'global_variable_changed:ca20_hotspot_used').length, 2);
    wifiPanel._resetCurrent();
    window.eventDispatcher = before;
});

test('wifi_panel_open mirrors the panel and sign-in page: set on open, cleared on close, cleared on attach, only when declared', () => {
    const saved = window.gameState.globalVariables;
    // not declared by the scenario: nothing is written
    window.gameState.globalVariables = {};
    wifiPanel.setOpen(true);
    assert.deepEqual(window.gameState.globalVariables, {});
    // declared: the panel's cleanup clears it, whichever way the panel closed
    window.gameState.globalVariables = { wifi_panel_open: false };
    wifiPanel.setOpen(true);
    assert.equal(window.gameState.globalVariables.wifi_panel_open, true);
    WifiPanelMinigame.prototype.cleanup.call({});
    assert.equal(window.gameState.globalVariables.wifi_panel_open, false);
    // a save taken with it open: attach resets it
    window.gameState.globalVariables = { wifi_panel_open: true };
    const before = window.eventDispatcher;
    window.eventDispatcher = { on() {}, emit() {} };
    wifiPanel._attached = false;
    wifiPanel.attach();
    assert.equal(window.gameState.globalVariables.wifi_panel_open, false);
    window.eventDispatcher = before;
    wifiPanel._attached = false;
    window.gameState.globalVariables = saved;
});

test('X on a sign-in page steps back to the Wi-Fi list; X on the list just closes', async () => {
    const started = [];
    window.MinigameFramework = { currentMinigame: null, mainGameScene: {}, startMinigame: (t, c, p) => { started.push([t, p]); return {}; } };
    wifiPanel._config = { extraRows: [{ id: 'h', ssid: 'Hotspot' }] };
    wifiPanel._objectId = 'laptop';
    const portal = { page: {}, button: 'Sign in', submitGlobals: {}, closeGlobals: {} };
    const mk = (p) => { const m = Object.create(WifiPanelMinigame.prototype); m.portal = p; m.complete = () => {}; return m; };
    mk(portal).closeByPlayer();
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(started.length, 1, 'the list comes back');
    assert.equal(started[0][1].portal, undefined, 'the list, not a portal');
    assert.equal(started[0][1].objectId, 'laptop');
    mk(null).closeByPlayer();
    const answered = mk(portal); answered.answered = true; answered.closeByPlayer();
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(started.length, 1, 'closing the list, or a submitted page, does not reopen it');
});
