// EH1 laptop plan s3: a held laptop with `laptopDesktop: true` opens as a desktop of apps.
// The table in laptop-apps.js (kinds, empty states, starts) and the real container-minigame.js
// desktop against jsdom: no Take Container on a laptop, an app icon opens its screen, the app's X
// comes back to the desktop, an app with nothing yet says so and the desktop stays, and an
// ordinary PC is unchanged.
// Run with: node test/js/laptop-apps.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'laptop-apps-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
for (const rel of ['utils/escape-html.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/computer-keywords.js', 'utils/pc-monitor.js',
    'utils/npc-headshot.js', 'utils/pc-taskbar.js', 'utils/author-html.js', 'utils/remote-host-text.js', 'utils/compromise-bolt.js', 'minigames/container/container-item-image.js',
    'minigames/framework/base-minigame.js', 'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js',
    'minigames/text-file/text-file-minigame.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js', 'utils/sync-before-fetch.js', 'utils/desktop-answer.js', 'utils/container-read.js',
    'minigames/container/laptop-apps.js', 'minigames/container/laptop-home.js', 'minigames/mail-client/mail-data.js']) copy(rel);
put('utils/conditional-text.js', 'export function resolveObjectField(o, f, d) { return (o && o[f] != null) ? o[f] : d; }\n');
put('systems/inventory.js',
    'export async function addToInventory() { return { ok: true }; }\n' +
    'export function removeFromInventory() {}\n' +
    'export function inventoryImageKey(d) { return d?.type; }\n');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { ContainerMinigame } = await imp('minigames/container/container-minigame.js');
const apps = await imp('minigames/container/laptop-apps.js');

const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

function dispatcher() {
    const on = new Map();
    return {
        on(ev, fn) { if (!on.has(ev)) on.set(ev, []); on.get(ev).push(fn); },
        off(ev, fn) { on.set(ev, (on.get(ev) || []).filter(f => f !== fn)); },
        emit(ev, data) { for (const fn of [...(on.get(ev) || [])]) fn(data); }
    };
}

let starts, opened;
function base() {
    document.body.innerHTML = '<div id="mg"></div>';
    starts = []; opened = [];
    globalThis.Image = window.Image = class { set src(u) { this._src = u; setTimeout(() => this.onerror?.(), 0); } get src() { return this._src; } };
    window.inventory = { items: [] };
    window.breakEscapeConfig = { gameId: 7 };
    window.eventDispatcher = dispatcher();
    window.gameAlert = () => {};
    window.playUISound = () => {};
    window.startContainerMinigame = (...a) => starts.push(a);
    window.networkLinks = { list: () => [], open: (id, o) => { opened.push(['network', id]); window._returnTo = o.returnTo; }, get: () => null, landed: () => {} };
    window.wifiPanel = { open: (cfg, o) => { opened.push(['wifi', o.objectId]); window.MinigameFramework.currentMinigame = { closedByPlayer: false }; return true; } };
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => { window.MinigameFramework.currentMinigame = null; } };
}

const WIFI = { id: 'app_wifi', type: 'notes', name: 'Wi-Fi', laptopApp: { kind: 'wifi-panel' } };
const NET = { id: 'app_net', type: 'notes', name: 'Network', laptopApp: { kind: 'network-view' } };
const CAP = { id: 'app_cap', type: 'notes', name: 'Capture log', laptopApp: { kind: 'capture-log', emptyText: 'Nothing captured yet.' } };
const laptop = (extra = {}) => ({ scenarioData: { id: 'my_laptop', type: 'laptop', name: 'Your laptop', locked: false, laptopDesktop: true, ...extra } });
const plainPc = () => ({ scenarioData: { id: 'kevin_pc', type: 'pc', name: "Kevin's Workstation", locked: false } });

async function open(containerItem, { contents = [WIFI, NET, CAP], isTakeable = true } = {}) {
    window.fetch = globalThis.fetch = async () => ({ ok: true, status: 200, statusText: '200', json: async () => ({ contents: contents.map(c => ({ ...c })) }) });
    const mg = new ContainerMinigame(document.getElementById('mg'), { title: 'Laptop', containerItem, contents: null, isTakeable, desktopMode: true });
    window.MinigameFramework.currentMinigame = mg;
    await mg.init();
    mg.start();
    await settle();
    return mg;
}
const icon = (kind) => document.querySelector(`.desktop-icon[data-laptop-app="${kind}"]`);

// ── The table ────────────────────────────────────────────────────────────────

test('the table: eleven kinds, each with returns, empty and start; unknown kinds are not apps', () => {
    assert.deepEqual(apps.KIND_NAMES.sort(), ['blank-card', 'capture-log', 'cracker', 'mail', 'network-view', 'networks', 'notebook', 'osint-browser', 'page-builder', 'rogue-ap', 'wifi-panel']);
    for (const row of Object.values(apps.APP_KINDS)) {
        assert.ok(['minigame', 'trip'].includes(row.returns));
        assert.equal(typeof row.empty, 'function');
        assert.equal(typeof row.start, 'function');
    }
    assert.equal(apps.APP_KINDS['network-view'].returns, 'trip');
    assert.equal(apps.isApp({ laptopApp: { kind: 'nope' } }), false);
    assert.equal(apps.isApp({ laptopApp: { kind: 'toString' } }), false, 'no prototype keys');
    assert.equal(apps.isApp({ type: 'notes' }), false);
    assert.equal(apps.isLaptopDesktop({ scenarioData: { laptopDesktop: true } }), true);
    assert.equal(apps.isLaptopDesktop({ laptopDesktop: 'yes' }), false);
});

test('empty states: a kind with nothing to show says what to do; the scenario can word it', () => {
    const w = { inventory: { items: [] }, keyring: { latest: [] }, networkLinks: { list: () => [] }, rooms: {} };
    assert.match(apps.emptyText({ laptopApp: { kind: 'network-view' } }, w), /network jack/);
    assert.equal(apps.emptyText({ laptopApp: { kind: 'cracker' } }, w), null, 'the cracker opens on its list, which says it is empty');
    assert.match(apps.emptyText({ laptopApp: { kind: 'rogue-ap' } }, w), /rogue access point/);
    assert.equal(apps.emptyText({ laptopApp: { kind: 'capture-log', emptyText: 'Nothing captured yet.' } }, w), 'Nothing captured yet.');
    assert.equal(apps.emptyText({ laptopApp: { kind: 'wifi-panel' } }, w), null, 'Wi-Fi always opens');
    w.inventory.items.push({ scenarioData: { id: 'cap1', type: 'capture_log', holds: { captures: true } } });
    w.keyring.latest.push({ kind: 'hash', id: 'h1' });
    w.networkLinks.list = () => [{ id: 'jack1' }];
    w.rooms = { r: { objects: { a: { scenarioData: { id: 'twin', wifiTwin: true } } } } };
    for (const kind of ['network-view', 'cracker', 'rogue-ap', 'capture-log']) assert.equal(apps.emptyText({ laptopApp: { kind } }, w), null, kind);
    assert.match(apps.emptyText({ laptopApp: { kind: 'capture-log', target: 'other' } }, w), /./, 'a missing target is empty');
});

test('starts: each kind calls its own opener with the right target', async () => {
    const calls = [];
    const w = {
        inventory: { items: [{ scenarioData: { id: 'cap1', type: 'capture_log', holds: { captures: true } } }] },
        keyring: { latest: [{ kind: 'hash', id: 'h1' }, { kind: 'hash', id: 'h2' }], openCracker: async (id) => { calls.push(['crack', id]); return true; } },
        networkLinks: { list: () => [{ id: 'jack1' }], open: (id, o) => calls.push(['net', id, typeof o.returnTo]) },
        captureLog: { open: (id) => { calls.push(['cap', id]); return true; } },
        rooms: { r: { objects: { a: { scenarioData: { id: 'twin', wifiTwin: true } } } } },
        openWifiTwin: (s) => { calls.push(['ap', s.scenarioData.id]); return true; },
        startLandingPageBuilder: (s) => calls.push(['page', s.scenarioData.minigameData.landingPageId]),
        startOsintBrowserMinigame: (s) => calls.push(['osint', s.scenarioData.id]),
        wifiPanel: { open: (cfg, o) => { calls.push(['wifi', o.objectId]); return {}; } }
    };
    const ret = () => {};
    assert.equal(apps.start({ laptopApp: { kind: 'network-view' } }, { returnTo: ret }, w), true);
    assert.equal(apps.start({ laptopApp: { kind: 'capture-log' } }, {}, w), true);
    assert.equal(apps.start({ laptopApp: { kind: 'cracker' } }, {}, w), true);
    assert.equal(apps.start({ laptopApp: { kind: 'cracker', target: 'h1' } }, {}, w), true);
    assert.equal(apps.start({ laptopApp: { kind: 'rogue-ap' } }, {}, w), true);
    assert.equal(apps.start({ id: 'pb', laptopApp: { kind: 'page-builder' }, minigameData: { landingPageId: 'lp1' } }, {}, w), true);
    assert.equal(apps.start({ id: 'os', laptopApp: { kind: 'osint-browser' } }, {}, w), true);
    assert.equal(apps.start({ id: 'wf', laptopApp: { kind: 'wifi-panel' } }, {}, w), true);
    await new Promise(r => setTimeout(r, 0));
    assert.deepEqual(calls, [['net', 'jack1', 'function'], ['cap', 'cap1'], ['crack', null], ['crack', 'h1'], ['ap', 'twin'], ['page', 'lp1'], ['osint', 'os'], ['wifi', 'wf']]);
    assert.equal(apps.start({ laptopApp: { kind: 'nope' } }, {}, w), false);
    assert.equal(apps.start({ laptopApp: { kind: 'osint-browser' } }, {}, { startOsintBrowserMinigame: () => { throw new Error('x'); } }), false, 'a throwing opener answers false');
});

test('mail: the laptop mail app opens the mail client with its own accounts, and has its own picture', () => {
    const calls = [];
    const w = { startMailClientMinigame: (s) => calls.push([s.scenarioData.id, s.scenarioData.minigameData.accountIds, s.scenarioData.minigameData.defaultAccount]) };
    const mail = { id: 'lap_mail', type: 'notes', name: 'Mail', laptopApp: { kind: 'mail' }, minigameData: { accountIds: ['me'], defaultAccount: 'me' } };
    assert.equal(apps.isApp(mail), true);
    assert.equal(apps.start(mail, {}, w), true);
    assert.deepEqual(calls, [['lap_mail', ['me'], 'me']]);
    assert.equal(apps.start(mail, {}, {}), false, 'no opener loaded answers false');
    assert.equal(apps.iconFor(mail), '/break_escape/assets/icons/mail-inbox.png');
    const icons = Object.values(apps.APP_KINDS).map((r) => r.icon);
    assert.equal(icons.filter((i) => i === apps.iconFor(mail)).length, 1, 'no other kind shares the picture');
});

test('rogue-ap: a hidden access point opens from the laptop with its room not loaded', async () => {
    const opened = []; const fetched = []; const said = [];
    const TWIN = { id: 'twin', wifiTwin: true, apScan: [] };
    let gone = false;
    const world = (deviceData, roomObj) => ({
        rooms: {},
        breakEscapeConfig: { gameId: 7 },
        plantHiding: {
            hidden: new Map([['kit', { item: 'kit', room: 'reception' }]]),
            hideables: new Map([['kit', { device: 'twin', deviceData }]]),
            _roomDevices: new Map(),
            _retired: () => gone,
            noteHiddenWith: () => {}
        },
        openWifiTwin: (s) => opened.push(s.scenarioData.id),
        gameAlert: (t) => said.push(t),
        fetch: async (url) => { fetched.push(url); return { ok: !!roomObj, json: async () => ({ room: { objects: [roomObj] } }) }; }
    });
    const app = { laptopApp: { kind: 'rogue-ap' } };

    const known = world(TWIN);
    assert.equal(apps.emptyText(app, known), null);
    assert.equal(apps.start(app, {}, known), true);
    assert.deepEqual([opened, fetched], [['twin'], []]);

    const unknown = world({}, { ...TWIN, hiddenWith: 'kit' });
    assert.equal(apps.emptyText(app, unknown), null);
    apps.start(app, {}, unknown);
    await settle();
    assert.deepEqual(fetched, ['/break_escape/games/7/room/reception']);
    assert.deepEqual(opened, ['twin', 'twin']);

    let settledCount = 0;
    apps.start(app, { settled: () => settledCount++ }, world({}, null));
    await settle();
    assert.deepEqual([settledCount, said], [1, [apps.TWIN_NO_ANSWER_TEXT]]);

    gone = true;
    assert.match(apps.emptyText(app, world(TWIN)), /rogue access point/, 'a retired device is not offered');
    gone = false;
    assert.match(apps.emptyText(app, world({ id: 'mic', type: 'notes' })), /rogue access point/, 'another kind of hidden device');
    assert.match(apps.emptyText({ laptopApp: { kind: 'rogue-ap', target: 'other' } }, world(TWIN)), /rogue access point/);
});

// ── The desktop ──────────────────────────────────────────────────────────────

test('a laptop desktop has no Take Container even when held and takeable; a plain PC keeps it', async () => {
    base();
    const mg = await open(laptop());
    assert.equal(mg.isTakeable, false);
    assert.equal(document.getElementById('take-container-btn'), null);
    assert.ok(icon('wifi-panel') && icon('network-view') && icon('capture-log'), 'one icon per app');
    base();
    const pc = await open(plainPc(), { contents: [WIFI] });
    assert.equal(pc.isTakeable, true, 'an ordinary PC is unchanged');
    assert.equal(document.querySelector('[data-laptop-app]'), null, 'laptopApp on a plain PC does nothing');
});

test('an app opens its screen and its X comes back to the laptop desktop', async () => {
    base();
    const item = laptop();
    await open(item);
    icon('wifi-panel').click();
    assert.deepEqual(opened, [['wifi', 'app_wifi']]);
    // The app's own X: it is still current while it emits, closed by the player
    window.MinigameFramework.currentMinigame.closedByPlayer = true;
    window.eventDispatcher.emit('minigame_failed', { success: false });
    window.MinigameFramework.currentMinigame = null;
    await settle();
    assert.equal(starts.length, 1, 'the desktop reopens');
    assert.equal(starts[0][0], item);
    assert.equal(starts[0][2], false, 'reopened without Take Container');
});

test('a trip app (network view) is handed a way back and nothing is armed', async () => {
    base();
    window.networkLinks.list = () => [{ id: 'jack1' }];
    const item = laptop();
    await open(item);
    icon('network-view').click();
    assert.deepEqual(opened, [['network', 'jack1']]);
    assert.equal(window.pendingContainerReturn, null);
    window._returnTo({ reason: 'leave' });
    assert.equal(starts.length, 1);
    assert.equal(starts[0][0], item);
});

test('an app with nothing yet says so and the desktop stays open', async () => {
    base();
    const mg = await open(laptop());
    icon('capture-log').click();
    assert.equal(window.MinigameFramework.currentMinigame, mg, 'still open');
    assert.match(document.querySelector('.container-minigame .laptop-notice')?.textContent || '', /Nothing captured yet\./,
        'on the laptop\'s own screen');
    assert.equal(document.querySelectorAll('.laptop-notice').length, 1);
    icon('network-view').click();
    assert.equal(opened.length, 0);
    assert.match(document.body.textContent, /network jack/);
});

// ── Apps that appear when gained (slice 2) ────────────────────────────────────

test('showWhen: a global, a held item, an item type, an arrival; an unknown condition hides', () => {
    const w = { gameState: { globalVariables: { joined: true, stage: 2 } }, inventory: { items: [{ scenarioData: { id: 'dongle', type: 'wifi_adapter' } }] },
        laptopBadges: { hasArrived: (s) => s === 'captures' } };
    const app = (showWhen) => ({ laptopApp: { kind: 'wifi-panel', showWhen } });
    assert.equal(apps.visible(app(undefined), w), true);
    assert.equal(apps.visible(app({ global: 'joined' }), w), true);
    assert.equal(apps.visible(app({ global: 'missing' }), w), false);
    assert.equal(apps.visible(app({ global: 'stage', value: 2 }), w), true);
    assert.equal(apps.visible(app({ global: 'stage', value: 3 }), w), false);
    assert.equal(apps.visible(app({ item: 'dongle' }), w), true);
    assert.equal(apps.visible(app({ item: 'other' }), w), false);
    assert.equal(apps.visible(app({ itemType: 'wifi_adapter' }), w), true);
    assert.equal(apps.visible(app({ arrived: 'captures' }), w), true);
    assert.equal(apps.visible(app({ arrived: 'techniques' }), w), false);
    assert.equal(apps.visible(app({ weather: 'rain' }), w), false);
    assert.deepEqual(apps.watchedGlobals([app({ global: 'a' }), app({ global: 'a' }), app({ item: 'x' }), { type: 'notes' }]), ['a']);
});

test('an app appears live while the laptop is open, marked new with one cue; the first look is silent', async () => {
    base();
    apps.resetShown();
    let cues = 0;
    window.soundManager = { play: (k, o) => { if (k === 'ui_notification_1' && o.volume < 0.5) cues++; } };
    window.gameState = { globalVariables: {} };
    const ROGUE = { id: 'app_ap', type: 'notes', name: 'Rogue AP', laptopApp: { kind: 'wifi-panel', showWhen: { global: 'ap_ready' } } };
    await open(laptop(), { contents: [WIFI, ROGUE] });
    assert.equal(document.querySelectorAll('.desktop-icon').length, 1, 'hidden until gained');
    assert.equal(document.querySelector('.laptop-app-new'), null, 'first look: nothing is new');
    assert.equal(cues, 0);
    window.gameState.globalVariables.ap_ready = true;
    window.eventDispatcher.emit('global_variable_changed:ap_ready', { name: 'ap_ready', value: true });
    assert.equal(document.querySelectorAll('.desktop-icon').length, 2);
    assert.equal(document.querySelectorAll('.laptop-app-new').length, 1);
    assert.equal(cues, 1);
    window.eventDispatcher.emit('inventory_changed', {});
    assert.equal(cues, 1, 'a redraw does not cue again');
});

test('a laptop with no apps showing says so plainly', async () => {
    base();
    apps.resetShown();
    window.gameState = { globalVariables: {} };
    await open(laptop(), { contents: [{ id: 'a', type: 'notes', name: 'A', laptopApp: { kind: 'wifi-panel', showWhen: { global: 'never' } } }] });
    assert.equal(document.querySelector('.empty-desktop')?.textContent, 'No apps yet.');
});

test('closing the laptop stops its listeners', async () => {
    base();
    const mg = await open(laptop());
    const before = mg.populateDesktopIcons;
    let redraws = 0;
    mg.populateDesktopIcons = function () { redraws++; return before.call(this); };
    mg.cleanup();
    window.eventDispatcher.emit('inventory_changed', {});
    assert.equal(redraws, 0);
});

// ── Badges on the desktop (slice 3) ────────────────────────────────────────────

test('an app with something new shows its count; opening it clears the count', async () => {
    base();
    const counts = { captures: 3 };
    const cleared = [];
    window.laptopBadges = { count: (s) => counts[s] || 0, clear: (s) => { cleared.push(s); delete counts[s]; } };
    const LOG = { id: 'app_wifi2', type: 'notes', name: 'Wi-Fi', laptopApp: { kind: 'wifi-panel', badge: 'captures' } };
    await open(laptop(), { contents: [LOG] });
    const badge = document.querySelector('.desktop-icon .laptop-app-badge');
    assert.equal(badge?.textContent, '3');
    assert.match(document.querySelector('.desktop-icon').getAttribute('aria-label'), /3 new/);
    document.querySelector('.desktop-icon').click();
    assert.deepEqual(cleared, ['captures']);
    delete window.laptopBadges;
});

// ── The home screen, through the real container desktop ────────────────────────

test('a laptop gets the home screen (strip before the icons, state lines, no Start menu); a PC gets none of it', async () => {
    await imp('minigames/container/laptop-home.js');
    base();
    apps.resetShown();
    window.laptopBadges = { count: (s) => (s === 'captures' ? 2 : 0), clear: () => {} };
    const LOG = { ...CAP, laptopApp: { kind: 'capture-log', badge: 'captures' } };
    await open(laptop(), { contents: [NET, LOG] });
    const strip = document.querySelector('.laptop-news');
    assert.ok(strip, 'news: the strip is there');
    assert.ok(strip.compareDocumentPosition(document.querySelector('.desktop-icons')) & window.Node.DOCUMENT_POSITION_FOLLOWING, 'strip first in Tab order');
    assert.match(document.querySelector('.container-minigame').textContent, /Not joined/);
    assert.equal(document.querySelector('.pc-taskbar'), null, 'no taskbar on a laptop');
    base();
    await open(plainPc(), { contents: [WIFI] });
    assert.equal(document.querySelector('.laptop-news, .laptop-bar, .laptop-home'), null);
    delete window.laptopBadges;
    delete window.laptopHome;
});

test('blank-card opens the card window in print mode, with its own picture', () => {
    const app = { id: 'app_card', laptopApp: { kind: 'blank-card' } };
    const calls = [];
    assert.equal(apps.start(app, {}, { startBlankCard: (...a) => calls.push(a) }), true);
    assert.deepEqual(calls, [[{}, { mode: 'print' }]]);
    assert.equal(apps.start(app, {}, {}), false);
    assert.equal(apps.iconFor(app), '/break_escape/assets/icons/card-copier.png');
    assert.equal(apps.iconFor({ laptopApp: { kind: 'notebook' } }), '/break_escape/assets/icons/deduction/book.png');
    // A kind the laptop does not know gets no picture of anyone else's
    assert.equal(apps.iconFor({ laptopApp: { kind: 'no-such-app' } }), null);
});

test('the Notebook is added once, only where it is loaded', () => {
    const list = [{ id: 'a' }];
    assert.equal(apps.withNotebook(list, {}), list);
    const w = { laptopNotebook: {} };
    assert.deepEqual(apps.withNotebook(list, w).map((i) => i.id), ['a', 'laptop_notebook']);
    const own = [{ id: 'mine', laptopApp: { kind: 'notebook' } }];
    assert.equal(apps.withNotebook(own, w), own);
});

// ── Coming back (the live laptop has no `locked` of its own) ──────────────────

const NETS = { id: 'app_nets', type: 'notes', name: 'Networks', laptopApp: { kind: 'networks' } };
const WIFIB = { ...WIFI, laptopApp: { kind: 'wifi-panel', badge: 'twins' } };
const CAPB = { ...CAP, laptopApp: { kind: 'capture-log', badge: 'captures' } };

for (const route of ['app_nets', 'app_wifi', 'app_cap', 'laptop_notebook']) {
    test(`closing ${route} comes back to every app, in order, with its badges`, async () => {
        base();
        apps.resetShown();
        const counts = { captures: 2, twins: 1, techniques: 3 };
        window.laptopBadges = {
            count: (s) => counts[s] || 0, clear: (s) => { delete counts[s]; },
            hasArrived: () => true, shownApps: () => null, saveShownApps: () => {}
        };
        let back = null;
        const panel = () => { window.MinigameFramework.currentMinigame = { closedByPlayer: false }; return true; };
        window.laptopNetworks = { isEmpty: () => false, panelConfig: () => ({}), open: (returnTo) => { back = returnTo; return true; } };
        window.laptopNotebook = { open: panel };
        window.captureLog = { open: panel };
        window.inventory = { items: [{ scenarioData: { id: 'cap1', type: 'capture_log', holds: { captures: true } } }] };
        const item = { scenarioData: { id: 'my_laptop', type: 'laptop', name: 'Your laptop', laptopDesktop: true, contents: [NETS, WIFIB, CAPB] } };
        const fetched = [];
        window.fetch = globalThis.fetch = async (url) => { fetched.push(url); return { ok: false, status: 403, statusText: 'Forbidden', json: async () => ({}) }; };
        const show = async (params) => {
            document.getElementById('mg').replaceChildren();
            const mg = new ContainerMinigame(document.getElementById('mg'), { title: 'Laptop', ...params });
            window.MinigameFramework.currentMinigame = mg;
            await mg.init();
            mg.start();
            await settle();
            return mg;
        };
        const reopened = [];
        window.startContainerMinigame = (containerItem, contents, isTakeable, desktopMode) => reopened.push({ containerItem, contents, isTakeable, desktopMode });
        const icons = () => [...document.querySelectorAll('.desktop-icon')].map((el) => [
            el.getAttribute('aria-label').split(',')[0],
            el.querySelector('.laptop-app-badge')?.textContent || ''
        ]);

        await show({ containerItem: item, contents: item.scenarioData.contents, desktopMode: true });
        const before = icons();
        assert.equal(before.length, 4, 'three apps and the Notebook');
        document.querySelector(`.desktop-icon[aria-label^="${{ app_nets: 'Networks', app_wifi: 'Wi-Fi', app_cap: 'Capture log', laptop_notebook: 'Notebook' }[route]}"]`).click();
        if (route === 'app_nets') back({ reason: 'leave' });
        else {
            window.MinigameFramework.currentMinigame.closedByPlayer = true;
            window.eventDispatcher.emit('minigame_failed', { success: false });
            window.MinigameFramework.currentMinigame = null;
            await settle();
        }
        assert.equal(reopened.length, 1, 'the laptop reopens');
        await show(reopened[0]);
        const opened_ = { app_wifi: 1, app_cap: 2, laptop_notebook: 3 }[route];
        const want = before.map(([name, badge], i) => [name, i === opened_ ? '' : badge]);
        assert.deepEqual(icons(), want);
        assert.deepEqual(fetched, [], 'nothing fetched for the own app list');
        delete window.laptopBadges;
        delete window.laptopNetworks;
        delete window.laptopNotebook;
    });
}

test('rogue-ap: a running copied network is running, and opens on its Log; a stopped one opens as usual', () => {
    const opened = [];
    const twin = { scenarioData: { id: 'twin', wifiTwin: true, apScan: [{ ssid: 'Cafe', cloneGlobals: { copy_up: true } }] } };
    const w = { gameState: { globalVariables: {} }, rooms: { r: { objects: { a: twin } } }, openWifiTwin: (s, o) => { opened.push(o ?? null); return true; } };
    const app = { laptopApp: { kind: 'rogue-ap' } };
    assert.equal(apps.isRunning(app, w), false);
    apps.start(app, {}, w);
    w.gameState.globalVariables.copy_up = true;
    assert.equal(apps.isRunning(app, w), true);
    apps.start(app, {}, w);
    assert.deepEqual(opened, [null, { tab: 'log' }]);
});

// ── showWhen { hasContent } ───────────────────────────────────────────────────

put('systems/laptop-badges.js', readFileSync(join(js, 'systems/laptop-badges.js'), 'utf8'));
const badges = await imp('systems/laptop-badges.js');

const HAS = { hasContent: true };
const CATCHES = { id: 'app_catches', type: 'notes', name: 'Catches', laptopApp: { kind: 'capture-log', badge: 'captures', showWhen: HAS } };
const CRACK = { id: 'app_crack', type: 'notes', name: 'Cracker', laptopApp: { kind: 'cracker', showWhen: HAS } };
const PAGES = { id: 'app_pages', type: 'notes', name: 'Page maker', laptopApp: { kind: 'page-builder', showWhen: HAS }, minigameData: { landingPageId: 'p1' } };

/** A world with nothing in any app, and the real badge store, empty. */
function emptyWorld(gameId) {
    base();
    apps.resetShown();
    badges.resetForTests();
    const kept = new Map(); // the page has no origin, so jsdom refuses its own localStorage
    Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) } });
    window.breakEscapeConfig = { gameId };
    window.laptopApps = apps;
    window.laptopBadges = badges.laptopBadges;
    window.gameState = { globalVariables: {} };
    window.keyring = { latest: [] };
    window.captureLog = { rows: () => 0 };
    window.gameScenario = { social: { landingPages: [{ id: 'p1', targets: { lord: {} } }], intelFacts: { lord_name: { subject: 'lord' } } } };
}
const tidy = () => { for (const k of ['laptopBadges', 'keyring', 'captureLog', 'gameScenario', 'gameState', 'laptopHome']) delete window[k]; };

test('hasContent: each app is hidden while empty and shows once it holds something', () => {
    emptyWorld(101);
    window.inventory = { items: [{ scenarioData: { id: 'cap1', holds: { captures: true } } }] };
    assert.deepEqual([CATCHES, CRACK, PAGES].map((a) => apps.visible(a)), [false, false, false]);
    window.captureLog.rows = () => 1;
    assert.equal(apps.visible(CATCHES), true);
    window.keyring.latest = [{ kind: 'password', id: 'x' }];
    assert.equal(apps.visible(CRACK), false, 'a saved password is nothing to crack');
    window.keyring.latest = [{ kind: 'hash', id: 'h' }];
    assert.equal(apps.visible(CRACK), true);
    window.gameState.globalVariables.se_intel_lord_name = true;
    assert.equal(apps.visible(PAGES), true);
    tidy();
});

test('hasContent: announced once, kept after a reload and after the content goes, and lights the tray', () => {
    emptyWorld(102);
    const item = { scenarioData: { id: 'my_laptop', laptopDesktop: true, contents: [CRACK, PAGES] } };
    window.inventory = { items: [item] };
    badges.ensureListening();
    assert.equal(badges.laptopTrayRule(item, []), null);
    window.keyring.latest = [{ kind: 'hash', id: 'h' }];
    window.eventDispatcher.emit('keyring_changed', {});
    assert.ok(badges.newsFor('app:app_crack'));
    assert.deepEqual(badges.laptopTrayRule(item, []), { badge: 1 });
    assert.deepEqual(badges.noteContent(), [], 'once only');
    window.keyring.latest = [];
    badges.resetForTests();
    assert.equal(apps.visible(CRACK), true, 'still shown after a reload with nothing left');
    assert.equal(apps.visible(PAGES), false);
    assert.deepEqual(badges.laptopTrayRule(item, []), { badge: 1 }, 'the news survives too');
    badges.dropNews('app:app_crack');
    assert.equal(badges.laptopTrayRule(item, []), null);
    tidy();
});

test('hasContent: a new catch and its new app count once on the tray', () => {
    emptyWorld(103);
    const item = { scenarioData: { id: 'my_laptop', laptopDesktop: true, contents: [CATCHES], holds: { captures: true } } };
    window.inventory = { items: [item] };
    badges.ensureListening();
    window.gameState.globalVariables.se_captures = { a: {} };
    window.captureLog.rows = () => 1;
    window.eventDispatcher.emit('global_variable_changed:se_captures', {});
    assert.ok(badges.newsFor('app:app_catches'));
    assert.deepEqual(badges.laptopTrayRule(item, []), { badge: 1 });
    tidy();
});

const CARDS = { id: 'app_card', type: 'notes', name: 'Page maker', laptopApp: { kind: 'blank-card', showWhen: HAS } };

/** The server's answer to GET writable_cards, counting how often it is asked. */
function cardServer(canPrint) {
    const asked = [];
    window.blankCardsCanPrint = undefined;
    window.breakEscapeConfig = { gameId: 7 };
    window.fetch = async (url) => { asked.push(url); return { ok: true, json: async () => ({ success: true, canPrint }) }; };
    return asked;
}

test('hasContent: the blank-card app shows with a blank held, and stays once it is used', () => {
    emptyWorld(120);
    window.inventory = { items: [] };
    assert.equal(apps.visible(CARDS), false);
    window.inventory.items.push({ scenarioData: { id: 'blank', type: 'blank_card' } });
    assert.equal(apps.visible(CARDS), true);
    badges.noteContent(window, [CARDS]);
    assert.ok(badges.newsFor('app:app_card'), 'announced like the others');
    window.inventory.items = [];
    assert.equal(apps.visible(CARDS), true);
    tidy();
});

test('hasContent: a player who may print gets the blank-card app from the server, once', async () => {
    emptyWorld(121);
    window.inventory = { items: [] };
    window.gameScenario = { captureRecheck: true };
    const asked = cardServer(true);
    await apps.askContent([CARDS], window);
    assert.deepEqual(asked, ['/break_escape/games/7/writable_cards']);
    assert.equal(apps.visible(CARDS), true);
    assert.ok(badges.newsFor('app:app_card'));
    await apps.askContent([CARDS], window);
    assert.equal(asked.length, 1, 'no second request once it shows');
    delete window.blankCardsCanPrint;
    tidy();
});

test('hasContent: not allowed to print stays hidden; no request without writable cards', async () => {
    emptyWorld(122);
    window.inventory = { items: [] };
    const asked = cardServer(false);
    window.gameScenario = {};
    await apps.askContent([CARDS], window);
    assert.equal(asked.length, 0);
    window.gameScenario = { captureRecheck: true };
    await apps.askContent([CATCHES, CRACK], window);
    assert.equal(asked.length, 0, 'no blank-card app on this laptop');
    await apps.askContent([CARDS], window);
    assert.equal(asked.length, 1);
    assert.equal(apps.visible(CARDS), false);
    tidy();
});

test('hasContent: on the open laptop the new app has a What\'s new card with Open, and a NEW badge', async () => {
    const { laptopHome } = await imp('minigames/container/laptop-home.js');
    emptyWorld(104);
    window.laptopHome = laptopHome;
    await open(laptop(), { contents: [NET, CRACK] });
    assert.equal(icon('cracker'), null);
    window.keyring.latest = [{ kind: 'hash', id: 'h' }];
    badges.noteContent();
    await settle();
    assert.ok(icon('cracker')?.querySelector('.laptop-app-newtag'), 'NEW on the icon');
    const card = document.querySelector('.laptop-card-app');
    assert.match(card?.textContent || '', /NEW APP.*Cracker/);
    assert.equal(card.querySelector('.laptop-card-open').getAttribute('aria-label'), 'Open Cracker');
    tidy();
});

test('openApp: the laptop opens at the app asked for, its close comes back to the desktop; once only', async () => {
    base();
    const item = laptop();
    window.fetch = globalThis.fetch = async () => ({ ok: true, status: 200, statusText: '200', json: async () => ({ contents: [WIFI, NET, CAP].map(c => ({ ...c })) }) });
    const mg = new ContainerMinigame(document.getElementById('mg'), { title: 'Laptop', containerItem: item, contents: null, isTakeable: false, desktopMode: true, openApp: 'app_wifi' });
    window.MinigameFramework.currentMinigame = mg;
    await mg.init();
    mg.start();
    await settle();
    assert.deepEqual(opened, [['wifi', 'app_wifi']]);
    assert.equal(mg.params.openApp, '', 'spent');
    window.MinigameFramework.currentMinigame.closedByPlayer = true;
    window.eventDispatcher.emit('minigame_failed', { success: false });
    window.MinigameFramework.currentMinigame = null;
    await settle();
    assert.equal(starts.length, 1, 'the desktop reopens');
    assert.equal(starts[0][0], item);
    // An app not on the desktop: the desktop stays
    base();
    const stay = new ContainerMinigame(document.getElementById('mg'), { title: 'Laptop', containerItem: laptop(), contents: null, isTakeable: false, desktopMode: true, openApp: 'no_such_app' });
    window.MinigameFramework.currentMinigame = stay;
    await stay.init();
    stay.start();
    await settle();
    assert.equal(opened.length, 0);
    assert.equal(window.MinigameFramework.currentMinigame, stay);
});

test('laptop_desktop_opened: opening the laptop desktop sends it with the laptop id; a plain PC sends nothing', async () => {
    base();
    const seen = [];
    window.eventDispatcher.on('laptop_desktop_opened', (d) => seen.push(d));
    await open(laptop());
    assert.deepEqual(seen, [{ id: 'my_laptop' }]);
    base();
    const none = [];
    window.eventDispatcher.on('laptop_desktop_opened', (d) => none.push(d));
    await open(plainPc(), { contents: [] });
    assert.deepEqual(none, [], 'a PC that is not a laptop desktop sends nothing');
});

// A fitted keylogger lists the capture log before its first catch (systems/take-back.js, laptop-badges.js)
const LOGGER_APP = { id: 'app_catches', type: 'notes', name: 'Catches', laptopApp: { kind: 'capture-log', target: 'my_laptop', showWhen: { hasContent: true } } };

test('a capture log waiting on content shows while a keylogger is fitted, and is not marked new', async () => {
    base();
    let fitted = false;
    const news = [];
    window.laptopBadges = { loggerFitted: () => fitted, hadContent: () => false, noteContent: () => [],
        shownApps: () => [], saveShownApps: () => {}, addNews: (k) => news.push(k), newsFor: () => null };
    window.inventory.items = [{ scenarioData: { id: 'my_laptop', holds: { captures: true } } }];
    window.captureLog = { rows: () => 0, open: () => true };
    try {
        apps.resetShown();
        assert.equal(apps.visible(LOGGER_APP), false, 'nothing fitted, nothing caught');
        fitted = true;
        assert.equal(apps.visible(LOGGER_APP), true, 'fitted');
        assert.equal(apps.visible({ ...LOGGER_APP, laptopApp: { ...LOGGER_APP.laptopApp, showWhen: { arrived: 'captures' } } }), true);
        assert.equal(apps.visible({ ...LOGGER_APP, laptopApp: { ...LOGGER_APP.laptopApp, showWhen: { global: 'unset' } } }), false,
            'an authored global still decides');
        await open(laptop(), { contents: [WIFI, LOGGER_APP], isTakeable: false });
        assert.ok(icon('capture-log'), 'on the desktop');
        assert.ok(!/NEW/.test(icon('capture-log').textContent), 'no NEW tag');
        assert.deepEqual(news.filter((k) => k === 'app:app_catches'), [], 'no news for an empty app');
        window.takeBack = { keyloggerFitted: () => true };
        fitted = false;
        assert.equal(apps.visible(LOGGER_APP), true, 'the server list, after a reload');
    } finally {
        delete window.laptopBadges; delete window.takeBack; delete window.captureLog;
    }
});
