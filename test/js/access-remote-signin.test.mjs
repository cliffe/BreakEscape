// Slice 9.3a step 8 (docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md 4.3 and 4.4): remote
// sign-in and the remote desktop. A remote lockable opens the sign-in screen with no
// /login_accounts request and no tiles, whatever picker the PC has; Switch user on a remote
// desktop opens the remote screen, and a refused switch leaves the first session's desktop; a
// 403 no_session on a remote desktop returns to the view, drops the client's session and never
// opens the physical screen; a 403 unreachable returns to the view with its reason and keeps
// the session; closing the remote sign-in screen with no session returns to the view; a
// headless object's click shows its observations and opens nothing.
// The real unlock-system.js (its browser-only imports stubbed), container-minigame.js,
// pc-sessions.js and network-links.js run against jsdom.
// Run with: node test/js/access-remote-signin.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'remote-signin-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/constants.js', 'export const DOOR_ALIGN_OVERLAP = 64;\n');
put('core/rooms.js', 'export const rooms = {};\n');
put('systems/doors.js', 'export function unlockDoor() {}\n');
put('systems/minigame-starters.js', ['startLockpickingMinigame', 'startKeySelectionMinigame', 'startPinMinigame', 'startPasswordMinigame',
    'startRansomwareDisplayMinigame', 'startBackupRecoveryMinigame', 'startInfusionPumpMinigame'].map(n => `export function ${n}() {}`).join('\n'));
put('systems/ui-sounds.js', 'export function playUISound() {}\n');
put('minigames/biometrics/fingerprint-reader-minigame.js', 'export function startFingerprintReader() {}\n');
put('minigames/ble-scanner/ble-scanner-minigame.js', 'export function applyBlePairEffects() {}\n');
put('systems/lockpick-catch.js', 'export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
copy('utils/escape-html.js');
copy('utils/lock-scope-refusal.js'); // unlock-system.js now imports unlockWithRouteRoomRetry from here (GATED_DOOR §3.6)
copy('utils/dispense-on-unlock.js'); // unlock-system.js imports it (dispenses containers)
copy('utils/more-below.js');
copy('utils/scroll-cue.js');
copy('utils/computer-keywords.js');
copy('utils/pc-monitor.js');
copy('utils/npc-headshot.js');
copy('utils/pc-taskbar.js');
copy('utils/author-html.js');
put('systems/inventory.js',
    'export async function addToInventory() { return { ok: true }; }\n' +
    'export function removeFromInventory() {}\n' +
    'export function inventoryImageKey(d) { return (typeof d?.sprite === "string" && d.sprite) || d?.type; }\n');
for (const rel of ['utils/locked-hint.js', 'utils/conditional-text.js', 'utils/parse-literal.js', 'systems/global-writer.js', 'systems/captures.js',
    'utils/remote-host-text.js', 'utils/compromise-bolt.js',
    'systems/unlock-system.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js', 'utils/sync-before-fetch.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'utils/note-read-on-open.js', 'utils/read-action.js', 'systems/network-links.js',
    'minigames/framework/base-minigame.js', 'minigames/container/container-item-image.js',
    'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js']) copy(rel);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { openLoginSignIn, interactLoginPc, openLoginPc, remoteLockable, openRemoteSignIn, openRemoteDesktop, REMOTE_CAPTURES_WAIT_MS } = await imp('systems/unlock-system.js');
const { PcSessions } = await imp('systems/pc-sessions.js');
const { NetworkLinks } = await imp('systems/network-links.js');
const { ContainerMinigame } = await imp('minigames/container/container-minigame.js');

// UX slice 6: Switch user and Sign out are in the start panel
const startAction = (id) => { document.querySelector('.pc-start-btn').click(); document.getElementById(`pc-start-${id}`).click(); };
const settle = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

const foothold = { id: 'jack_comms_port', via: 'jack', name: 'Drop box: comms room', itemId: 'netlink_jack_comms_port',
    sourceId: 'comms_port', network: { id: 'office_lan', name: 'Harbour office LAN' } };
const LENA_ROW = { id: 'lena_pc', kind: 'pc', name: "Lena's PC", host: 'HB-FIN-02', sprite: 'pc_desktop', remoteSignIn: true };

let calls, started, views, alerts, sessions, links, fetches, fetchAnswer;

function setup() {
    calls = []; started = []; views = []; alerts = []; fetches = [];
    fetchAnswer = { status: 200, body: { contents: [], session: { npcId: 'lena', username: 'lfox', via: 'password', remote: true, footholdId: 'jack_comms_port', host: 'HB-FIN-02' } } };
    document.body.innerHTML = '';
    window.breakEscapeConfig = { gameId: 5 };
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit: () => {}, on: () => {} };
    window.gameAlert = (...a) => alerts.push(a);
    window.playUISound = () => {};
    window.ApiClient = {
        loginAccounts: async (pcId, opts = {}) => { calls.push(['loginAccounts', pcId, opts.foothold ?? null]); return { loginAccounts: [{ username: 'lfox', displayName: 'Lena Fox' }], loginPicker: 'accounts', headless: false, host: 'HB-FIN-02' }; },
        login: async (pcId, fields) => {
            calls.push(['login', pcId, fields]);
            if (fields.password !== 'right') throw Object.assign(new Error('no'), { status: 422, body: { message: "This account can't sign in on this PC", notPermitted: true } });
            return { success: true, npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'password', remote: true, footholdId: fields.foothold, host: 'HB-FIN-02' };
        },
        logout: async (pcId) => { calls.push(['logout', pcId]); return { success: true }; },
        network: async (id) => { calls.push(['network', id]); return { footholds: [{ ...foothold, hosts: [LENA_ROW] }] }; },
        get: async (path) => { calls.push(['get', path]); return { secrets: {}, accounts: {} }; }
    };
    window.fetch = globalThis.fetch = async (url) => {
        fetches.push(url);
        return { ok: fetchAnswer.status === 200, status: fetchAnswer.status, statusText: String(fetchAnswer.status), json: async () => fetchAnswer.body };
    };
    sessions = new PcSessions();
    window.pcSessions = sessions;
    links = new NetworkLinks();
    window.networkLinks = links;
    links.load([foothold], ['comms_port']);
    window.startNetworkViewMinigame = (footholdId, opts) => views.push([footholdId, opts?.message ?? null]);
    window.openLoginSignIn = openLoginSignIn;
    window.openRemoteDesktop = openRemoteDesktop;
    // A framework that ends the running minigame before the next one, as minigame-manager.js does
    window.MinigameFramework = {
        mainGameScene: {},
        currentMinigame: null,
        startMinigame(type, container, params) {
            if (this.currentMinigame) this.endMinigame(false, null);
            started.push([type, params]);
            let m;
            if (type === 'container') {
                const el = document.createElement('div');
                document.body.appendChild(el);
                m = new ContainerMinigame(el, params);
                this.currentMinigame = m;
                m._sceneType = type;
                m.init();
                m.start();
            } else {
                m = { _sceneType: type, params, cleanup() {} };
                this.currentMinigame = m;
            }
            return m;
        },
        endMinigame(success, result) {
            const m = this.currentMinigame;
            if (!m || m._ending) return;
            m._ending = true;
            m.cleanup();
            m.params?.onComplete?.(success, result);
            if (this.currentMinigame === m) this.currentMinigame = null;
            m.container?.remove?.();
        }
    };
    window.startContainerMinigame = (item, contents, takeable, desktop) =>
        window.MinigameFramework.startMinigame('container', null, { title: item.scenarioData.name, containerItem: item, contents, isTakeable: takeable, desktopMode: desktop, cancelText: 'Close', showCancel: true });
}

const current = () => window.MinigameFramework.currentMinigame;

async function remoteDesktopOpen() {
    links.open('jack_comms_port');
    await sessions.signIn('lena_pc', 'lfox', 'right', { foothold: 'jack_comms_port' });
    await links.view('jack_comms_port');
    openRemoteDesktop('lena_pc', 'jack_comms_port');
    await settle();
}

test('remoteLockable builds the lockable of 4.4 from a host row', () => {
    const l = remoteLockable(LENA_ROW, 'jack_comms_port');
    assert.deepEqual(l.scenarioData, { id: 'lena_pc', name: "Lena's PC", host: 'HB-FIN-02', type: 'pc', sprite: 'pc_desktop',
        lockType: 'login', locked: true, loginPicker: false, remote: { footholdId: 'jack_comms_port' } });
});

test('a remote lockable opens the sign-in screen with one /login_accounts request carrying the foothold, and never a post-it', async () => {
    setup();
    const lockable = remoteLockable(LENA_ROW, 'jack_comms_port');
    // Even a lockable that carries tiles and a picker reads them from the server, not itself
    lockable.scenarioData.loginPicker = 'accounts';
    lockable.scenarioData.loginAccounts = [{ username: 'lfox' }];
    lockable.scenarioData.postitNote = 'lfox / secret';
    await openLoginSignIn(lockable);
    // The remote screen fetches GET /login_accounts with the foothold (credential keyring K0), once
    const la = calls.filter(c => c[0] === 'loginAccounts');
    assert.equal(la.length, 1);
    assert.deepEqual(la[0], ['loginAccounts', 'lena_pc', 'jack_comms_port'], 'the foothold is on the request');
    const [type, params] = started[0];
    assert.equal(type, 'password');
    assert.equal(params.signIn.picker, false, 'the lockable picker stays false; the server answer decides');
    assert.deepEqual(params.signIn.tiles, [], 'no tiles until the server answers');
    assert.deepEqual(params.signIn.remote, { footholdId: 'jack_comms_port', linkName: 'Drop box: comms room' });
    assert.equal(params.showPostit, false, 'a sticky note is never shown remotely');
    assert.equal(params.signIn.pcName, "Lena's PC (HB-FIN-02)");
});

test('the remote screen starts before the answers, fetches /login_accounts with the foothold and /capture_secrets, and lays out once', async () => {
    setup();
    window.gameState.globalVariables.se_captures = { lena: { targetId: 'lena', kind: 'password', roleLabel: 'Lena Fox', at: 1 } };
    window.capturedSignIns = (captures, accounts) => Object.values(captures)
        .filter(e => accounts[e.targetId]).map(e => ({ targetId: e.targetId, label: e.roleLabel, username: accounts[e.targetId], password: null }));
    let answerSecrets;
    window.ApiClient.get = (path) => { calls.push(['get', path]); return new Promise(r => { answerSecrets = r; }); };
    const scene = { _sceneType: 'password', cleanup() {}, laidOut: null, setRemoteAccounts(info) { this.laidOut = info; } };
    const start = window.MinigameFramework.startMinigame.bind(window.MinigameFramework);
    window.MinigameFramework.startMinigame = (type, c, params) => {
        const m = start(type, c, params);
        if (type !== 'password') return m;
        Object.assign(scene, { params });
        window.MinigameFramework.currentMinigame = scene;
        return scene;
    };
    const opening = openRemoteSignIn(LENA_ROW, 'jack_comms_port');
    assert.equal(current(), scene, 'the screen is open before any answer');
    assert.deepEqual(scene.params.signIn.captured, []);
    assert.equal(scene.params.signIn.capturedLoading, true);
    await settle();
    assert.equal(scene.laidOut, null, 'nothing laid out before /capture_secrets answers');
    assert.deepEqual(calls.find(c => c[0] === 'loginAccounts'), ['loginAccounts', 'lena_pc', 'jack_comms_port']);
    assert.deepEqual(calls.filter(c => c[0] === 'get'), [['get', '/capture_secrets']]);
    answerSecrets({ accounts: { lena: 'lfox' }, secrets: {} });
    await opening;
    assert.deepEqual(scene.laidOut.tiles, [{ username: 'lfox', displayName: 'Lena Fox' }], 'the server PC tiles');
    assert.deepEqual(scene.laidOut.captured, [{ targetId: 'lena', label: 'Lena Fox', username: 'lfox', password: null }]);
    assert.equal(scene.laidOut.picker, 'accounts');
    assert.equal(scene.laidOut.host, 'HB-FIN-02');
    assert.equal(scene.laidOut.pending, false);
    delete window.capturedSignIns;
});

// The screen's wait for the pair is capped (plan 5.2): the sync retries and a fetch can take 8 s
// or more on a struggling server. Fake timers drive the cap; setImmediate drains.
function slowCapturesScene() {
    window.gameState.globalVariables.se_captures = { lena: { targetId: 'lena', kind: 'password', roleLabel: 'Lena Fox', at: 1 } };
    window.capturedSignIns = (captures, accounts) => Object.values(captures)
        .filter(e => accounts[e.targetId]).map(e => ({ targetId: e.targetId, label: e.roleLabel, username: accounts[e.targetId], password: null }));
    const answer = {};
    window.ApiClient.get = (path) => { calls.push(['get', path]); return new Promise((ok, fail) => { answer.ok = ok; answer.fail = fail; }); };
    const scene = { _sceneType: 'password', cleanup() {}, layouts: [], setRemoteAccounts(info) { this.layouts.push(info); } };
    const start = window.MinigameFramework.startMinigame.bind(window.MinigameFramework);
    window.MinigameFramework.startMinigame = (type, c, params) => {
        const m = start(type, c, params);
        if (type !== 'password') return m;
        Object.assign(scene, { params });
        window.MinigameFramework.currentMinigame = scene;
        return scene;
    };
    return { scene, answer };
}
const drain = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };

test('plan 5.2: a slow /capture_secrets shows the Other user form at the cap, and the late answer still lays out', async () => {
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const { scene, answer } = slowCapturesScene();
        const opening = openRemoteSignIn(LENA_ROW, 'jack_comms_port');
        await drain();
        assert.equal(REMOTE_CAPTURES_WAIT_MS, 3000);
        mock.timers.tick(REMOTE_CAPTURES_WAIT_MS - 1);
        assert.deepEqual(scene.layouts, [], 'still "Checking..." just before the cap');
        mock.timers.tick(1);
        assert.equal(scene.layouts.length, 1, 'at the cap: one layout, marked still on its way');
        assert.equal(scene.layouts[0].pending, true);
        assert.equal(scene.layouts[0].capturedPending, true);
        answer.ok({ accounts: { lena: 'lfox' }, secrets: {} });
        await opening;
        assert.equal(scene.layouts.length, 2);
        assert.equal(scene.layouts[1].pending, false);
        assert.deepEqual(scene.layouts[1].captured, [{ targetId: 'lena', label: 'Lena Fox', username: 'lfox', password: null }]);
    } finally {
        mock.timers.reset();
        delete window.capturedSignIns;
    }
});

// R1 fixes (M8, m1, m2): the /login_accounts side of the dual fetch. A scene stub records what
// the screen is told (layouts, closes) and what the player is shown (gameAlert).
function loginScene({ captures = true } = {}) {
    const scene = { _sceneType: 'password', cleanup() {}, layouts: [], closedByPlayer: 0,
        signInState: { tiles: [{ username: 'lfox' }] },
        setRemoteAccounts(info) { this.layouts.push(info); return true; },
        closeByPlayer() { this.closedByPlayer++; if (window.MinigameFramework.currentMinigame === this) window.MinigameFramework.currentMinigame = null; } };
    const start = window.MinigameFramework.startMinigame.bind(window.MinigameFramework);
    window.MinigameFramework.startMinigame = (type, c, params) => {
        const m = start(type, c, params);
        if (type !== 'password') return m;
        Object.assign(scene, { params });
        window.MinigameFramework.currentMinigame = scene;
        return scene;
    };
    window.capturedSignIns = (caps, accounts) => Object.values(caps)
        .filter(e => accounts[e.targetId]).map(e => ({ targetId: e.targetId, label: e.roleLabel, username: accounts[e.targetId], password: null }));
    if (captures) window.gameState.globalVariables.se_captures = { lena: { targetId: 'lena', kind: 'password', roleLabel: 'Lena Fox', at: 1 } };
    return scene;
}
const heldLogin = () => { const h = {}; window.ApiClient.loginAccounts = () => new Promise((ok, fail) => { h.ok = ok; h.fail = fail; }); return h; };
const shownCalls = () => { const seen = []; sessions.screenShown = (...a) => seen.push(a); return seen; };

for (const [name, err, line] of [
    ['422 remoteBlocked', { status: 422, body: { remoteBlocked: true } }, 'Remote sign-in is off on HB-FIN-02.'],
    ['403 not_responding', { status: 403, body: { reason: 'not_responding' } }, 'HB-FIN-02 is not responding.'],
    ['a plain 403', { status: 403, body: {} }, "HB-FIN-02 can't be reached over this link."],
    ['a 404', { status: 404, body: {} }, "HB-FIN-02 can't be reached over this link."]
]) {
    test(`R1 M8: ${name} from /login_accounts closes the screen with the host line while /capture_secrets is still pending`, async () => {
        setup();
        const scene = loginScene();
        const seen = shownCalls();
        window.ApiClient.get = () => new Promise(() => {});          // /capture_secrets never answers
        window.ApiClient.loginAccounts = async () => { throw Object.assign(new Error('x'), err); };
        const opening = openRemoteSignIn(LENA_ROW, 'jack_comms_port');
        await Promise.race([opening, drain(8)]);
        assert.equal(scene.closedByPlayer, 1, 'the screen closed');
        assert.deepEqual(alerts.map(a => [a[0], a[1]]), [[line, 'error']], 'the host line, as an error toast');
        assert.deepEqual(scene.layouts, [], 'nothing was laid out');
        assert.deepEqual(seen, [], 'no pc_signin_shown for a screen that never showed');
        delete window.capturedSignIns;
    });
}

test('R1 M8: a slow /login_accounts past the cap shows the pending form without a picker, then the late answer carries picker and tiles', async () => {
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const scene = loginScene();
        const seen = shownCalls();
        const held = heldLogin();
        window.ApiClient.get = async () => ({ accounts: { lena: 'lfox' }, secrets: {} });
        const opening = openRemoteSignIn(LENA_ROW, 'jack_comms_port');
        await drain();
        assert.deepEqual(scene.layouts, [], 'captures are in but "Checking..." holds until the cap');
        mock.timers.tick(REMOTE_CAPTURES_WAIT_MS);
        assert.equal(scene.layouts.length, 1);
        assert.equal('picker' in scene.layouts[0], false, 'no picker until the server has answered');
        assert.equal(scene.layouts[0].pending, true);
        assert.deepEqual(scene.layouts[0].captured.map(c => c.username), ['lfox'], 'the captures are in the cap layout');
        assert.deepEqual(seen, [], 'pc_signin_shown waits for the server tiles');
        held.ok({ loginAccounts: [{ username: 'lfox', displayName: 'Lena Fox' }, { username: 'sokafor', displayName: 'Sam Okafor' }], loginPicker: 'accounts', host: 'HB-FIN-02' });
        await opening;
        assert.equal(scene.layouts.length, 2);
        assert.equal(scene.layouts[1].picker, 'accounts');
        assert.equal(scene.layouts[1].pending, false);
        assert.deepEqual(scene.layouts[1].tiles.map(t => t.username), ['lfox', 'sokafor']);
        assert.equal(seen.length, 1, 'pc_signin_shown fires once, after the layout');
        assert.deepEqual(seen[0][1], scene.signInState.tiles, 'with the tiles the row shows');
        assert.equal(seen[0][2], 'remote');
    } finally {
        mock.timers.reset();
        delete window.capturedSignIns;
    }
});

test('R1 M1 (client side): a failed /login_accounts lays out with no picker key, so the captures stay', async () => {
    setup();
    const scene = loginScene();
    window.ApiClient.get = async () => ({ accounts: { lena: 'lfox' }, secrets: {} });
    window.ApiClient.loginAccounts = async () => { throw Object.assign(new Error('boom'), { status: 500, body: {} }); };
    await openRemoteSignIn(LENA_ROW, 'jack_comms_port');
    assert.equal(scene.layouts.length, 1);
    const info = scene.layouts[0];
    assert.equal(info.accountsFailed, true);
    assert.equal('picker' in info, false, 'a failure says nothing about the picker');
    assert.deepEqual(info.captured.map(c => c.username), ['lfox'], 'the captured sign-in is still offered');
    delete window.capturedSignIns;
});

test('R1 m1/m2: after the player closed the screen, a late 403 raises no toast and a late 200 lays out nothing and emits nothing', async () => {
    for (const late of ['403', '200']) {
        setup();
        const scene = loginScene();
        const seen = shownCalls();
        const held = heldLogin();
        window.ApiClient.get = async () => ({ accounts: { lena: 'lfox' }, secrets: {} });
        const opening = openRemoteSignIn(LENA_ROW, 'jack_comms_port');
        await drain();
        window.MinigameFramework.currentMinigame = null;           // the player pressed X
        if (late === '403') held.fail(Object.assign(new Error('x'), { status: 403, body: {} }));
        else held.ok({ loginAccounts: [{ username: 'lfox' }], loginPicker: 'accounts', host: 'HB-FIN-02' });
        await opening;
        assert.deepEqual(alerts, [], `a late ${late} raises no toast`);
        assert.deepEqual(scene.layouts, [], `a late ${late} lays out nothing`);
        assert.deepEqual(seen, [], `a late ${late} emits no pc_signin_shown`);
        assert.equal(scene.closedByPlayer, 0);
        delete window.capturedSignIns;
    }
});

test('plan 5.2: an answer inside the cap lays out once; a failed /capture_secrets is marked', async () => {
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        let { scene, answer } = slowCapturesScene();
        let opening = openRemoteSignIn(LENA_ROW, 'jack_comms_port');
        await drain();
        mock.timers.tick(1000);
        answer.ok({ accounts: { lena: 'lfox' }, secrets: {} });
        await opening;
        mock.timers.tick(REMOTE_CAPTURES_WAIT_MS);
        assert.equal(scene.layouts.length, 1, 'the cap is cleared once both are in');
        assert.equal(scene.layouts[0].capturedFailed, false);

        setup();
        ({ scene, answer } = slowCapturesScene());
        opening = openRemoteSignIn(LENA_ROW, 'jack_comms_port');
        await drain();
        answer.fail(new Error('500'));
        await opening;
        mock.timers.tick(REMOTE_CAPTURES_WAIT_MS);
        assert.equal(scene.layouts.length, 1);
        assert.equal(scene.layouts[0].capturedFailed, true);
    } finally {
        mock.timers.reset();
        delete window.capturedSignIns;
    }
});

test('the remote option asks /login_accounts with the foothold and never serves the sticky note (9.1 m5, K0)', async () => {
    setup();
    window.ApiClient.loginAccounts = async (pcId, opts = {}) => { calls.push(['loginAccounts', pcId, opts.foothold ?? null]); return { loginAccounts: [{ username: 'lfox' }], loginPicker: 'accounts', host: 'HB-FIN-02', postitNote: 'lfox / Ledger-Lena-9' }; };
    const sprite = { scenarioData: { id: 'lena_pc', type: 'pc', name: "Lena's PC", lockType: 'login', locked: true, loginPicker: 'accounts', hasPostit: true } };
    await openLoginSignIn(sprite, { switching: true, remote: { footholdId: 'jack_comms_port' } });
    // The foothold request goes through remote_login_accounts, which never serves the post-it
    assert.deepEqual(calls.filter(c => c[0] === 'loginAccounts'), [['loginAccounts', 'lena_pc', 'jack_comms_port']]);
    const [, params] = started[0];
    assert.equal(params.showPostit, false);
    assert.equal(params.postitNote, '');
    assert.deepEqual(params.signIn.tiles, [], 'the start params carry no tiles; the server answer decides');
    assert.equal(params.signIn.remote.footholdId, 'jack_comms_port');
    assert.equal(sprite.scenarioData.remote, undefined, 'the world sprite is not changed');
});

test('signed in remotely, the screen hands over to the remote desktop, whose fetch carries the foothold', async () => {
    setup();
    links.open('jack_comms_port');
    views.length = 0;
    await openRemoteSignIn(LENA_ROW, 'jack_comms_port');
    await sessions.signIn('lena_pc', 'lfox', 'right', { foothold: 'jack_comms_port' });
    assert.deepEqual(calls.find(c => c[0] === 'login'), ['login', 'lena_pc', { username: 'lfox', password: 'right', foothold: 'jack_comms_port' }]);
    window.MinigameFramework.endMinigame(true, null);
    await settle();
    assert.equal(current()?._sceneType, 'container');
    assert.equal(fetches.at(-1), '/break_escape/games/5/container/lena_pc?foothold=jack_comms_port');
    assert.match(document.body.textContent, /Remote session through Drop box: comms room/);
    assert.deepEqual(views, [], 'no view: the desktop took over');
});

test('closing the remote sign-in screen with no session returns to the view', async () => {
    setup();
    links.open('jack_comms_port');
    views.length = 0;
    await openRemoteSignIn(LENA_ROW, 'jack_comms_port');
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    assert.deepEqual(views, [['jack_comms_port', null]]);
});

test('Switch user on a remote desktop opens the remote screen; a refused switch returns to the first desktop', async () => {
    setup();
    await remoteDesktopOpen();
    views.length = 0;
    calls.length = 0;
    startAction('switch');
    await settle();
    const [type, params] = started.at(-1);
    assert.equal(type, 'password');
    assert.equal(params.signIn.picker, false);
    assert.equal(params.signIn.current.username, 'lfox');
    // Switch user on a remote desktop takes the same dual fetch: /login_accounts with the foothold
    assert.deepEqual(calls.filter(c => c[0] === 'loginAccounts'), [['loginAccounts', 'lena_pc', 'jack_comms_port']]);
    // Sam's details are refused; the screen is left with no new sign-in
    const refused = await sessions.signIn('lena_pc', 'sokafor', 'wrong', { foothold: 'jack_comms_port' });
    assert.equal(refused.reason, 'not_permitted');
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    assert.equal(current()?._sceneType, 'container', "Lena's desktop is back");
    assert.equal(current().loginPcId, 'lena_pc');
    assert.deepEqual(views, []);
    assert.equal(sessions.get('lena_pc').username, 'lfox');
});

test('a 403 no_session on a remote desktop returns to the view, drops the session, never opens the physical screen', async () => {
    setup();
    await remoteDesktopOpen();
    views.length = 0;
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    views.length = 0;
    let physical = 0;
    window.openLoginSignIn = (...a) => { physical++; return openLoginSignIn(...a); };
    fetchAnswer = { status: 403, body: { error: 'Not signed in', reason: 'no_session' } };
    openRemoteDesktop('lena_pc', 'jack_comms_port');
    await settle(6);
    assert.equal(sessions.has('lena_pc'), false, 'the client drops its copy');
    assert.equal(physical, 0);
    assert.equal(started.filter(([t]) => t === 'password').length, 0);
    assert.deepEqual(views, [['jack_comms_port', 'Your session on HB-FIN-02 has ended.']]);
});

test('a 403 unreachable on a remote desktop returns to the view with its reason and keeps the session', async () => {
    setup();
    await remoteDesktopOpen();
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    views.length = 0;
    fetchAnswer = { status: 403, body: { error: 'PC not reachable', reason: 'unreachable' } };
    openRemoteDesktop('lena_pc', 'jack_comms_port');
    await settle(6);
    assert.equal(sessions.has('lena_pc'), true, 'the server still holds it');
    assert.deepEqual(views, [['jack_comms_port', "HB-FIN-02 can't be reached over this link."]]);
});

// 9.3b plan 5.2, review R2 nit 1: a host whose own service is off says "not responding", as its row
test('a 403 not_responding on a remote desktop returns to the view saying so and keeps the session', async () => {
    setup();
    await remoteDesktopOpen();
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    views.length = 0;
    fetchAnswer = { status: 403, body: { error: 'PC not responding', reason: 'not_responding' } };
    openRemoteDesktop('lena_pc', 'jack_comms_port');
    await settle(6);
    assert.equal(sessions.has('lena_pc'), true, 'the session is kept for when it comes back on');
    assert.deepEqual(views, [['jack_comms_port', 'HB-FIN-02 is not responding.']]);
});

// q72: the desktop at the keyboard of a switched-off PC is refused and the session is kept
test('a 403 off at the keyboard says "This PC is off.", keeps the session and opens no sign-in screen', async () => {
    setup();
    await sessions.signIn('lena_pc', 'lfox', 'right');
    let physical = 0;
    window.openLoginSignIn = () => { physical++; };
    fetchAnswer = { status: 403, body: { error: 'This PC is off.', reason: 'off' } };
    const sprite = { scenarioData: { id: 'lena_pc', type: 'pc', name: "Lena's PC", lockType: 'login', locked: true } };
    window.startContainerMinigame(sprite, null, false, true);
    await settle(6);
    assert.equal(sessions.has('lena_pc'), true, 'the client keeps its copy');
    assert.equal(physical, 0, 'no sign-in screen');
    assert.ok(alerts.some(a => a[0] === 'This PC is off.'));
    assert.equal(current(), null, 'the desktop closed');
});

test('the remote desktop closed by its Close returns to the view; Sign out too', async () => {
    setup();
    await remoteDesktopOpen();
    views.length = 0;
    document.querySelector('#minigame-close').click();   // the X: no Cancel beside it (slice 7 R1)
    await settle();
    assert.deepEqual(views, [['jack_comms_port', null]]);
    openRemoteDesktop('lena_pc', 'jack_comms_port');
    await settle();
    views.length = 0;
    startAction('signout');
    await settle(6);
    assert.equal(sessions.has('lena_pc'), false);
    assert.deepEqual(views, [['jack_comms_port', null]]);
});

test('an unplug that ends the session closes the open desktop with "The link dropped" and leaves to the world', async () => {
    setup();
    let closed = null;
    window.eventDispatcher = { emit: (n, d) => { if (n === 'network_view_closed') closed = d; }, on: () => {} };
    await remoteDesktopOpen();
    sessions.linkDropped(['lena_pc']);
    await settle();
    assert.equal(current(), null);
    assert.ok(alerts.some(a => a[0] === 'The link dropped'));
    assert.deepEqual(closed, { footholdId: 'jack_comms_port', reason: 'link_dropped' });
});

test('a keyboard fetch settles a remote session (the answer has no remote)', async () => {
    setup();
    await sessions.signIn('lena_pc', 'lfox', 'right', { foothold: 'jack_comms_port' });
    fetchAnswer = { status: 200, body: { contents: [], session: { npcId: 'lena', username: 'lfox', via: 'password' } } };
    const sprite = { scenarioData: { id: 'lena_pc', type: 'pc', name: "Lena's PC", lockType: 'login', locked: true } };
    window.startContainerMinigame(sprite, null, false, true);
    await settle();
    assert.equal(fetches.at(-1), '/break_escape/games/5/container/lena_pc', 'no foothold at the keyboard');
    assert.equal(sessions.get('lena_pc').remote, undefined);
});

test('a headless object\'s click shows its observations and opens nothing', async () => {
    setup();
    const box = { scenarioData: { id: 'door_box', type: 'pc', name: 'Door controller', lockType: 'login', locked: true, headless: true,
        observations: 'A door controller with no screen or keyboard.' } };
    window.workstationState = { presence: () => ({ ownerId: null, present: null }), onInteract: () => 'signin' };
    assert.equal(await interactLoginPc(box), 'headless');
    openLoginPc(box);
    await settle();
    assert.equal(started.length, 0);
    assert.equal(calls.length, 0);
    assert.equal(alerts.length, 2);
    assert.equal(alerts[0][0], 'A door controller with no screen or keyboard.');
    delete window.workstationState;
});

test('a from lockable opens the remote sign-in screen asking /login_accounts with from, headed by the source host (K4)', async () => {
    setup();
    const { fromLockable } = await imp('systems/unlock-system.js');
    window.ApiClient.loginAccounts = async (pcId, opts = {}) => { calls.push(['loginAccounts', pcId, opts.foothold ?? null, opts.from ?? null]); return { loginAccounts: [{ username: 'lfox', displayName: 'Lena Fox' }], loginPicker: 'accounts', headless: false, host: 'HB-FIN-02' }; };
    const l = fromLockable('lena_pc', 'ops_pc');
    l.scenarioData.remote.fromHost = 'OPS-PC';
    await openLoginSignIn(l);
    const la = calls.filter(c => c[0] === 'loginAccounts');
    assert.equal(la.length, 1);
    assert.deepEqual(la[0], ['loginAccounts', 'lena_pc', null, 'ops_pc']);
    const [type, params] = started[0];
    assert.equal(type, 'password');
    assert.equal(params.signIn.remote.fromPcId, 'ops_pc');
    assert.equal(params.signIn.remote.footholdId ?? null, null);
    assert.equal(params.showPostit, false, 'a sticky note is never shown remotely');
});
