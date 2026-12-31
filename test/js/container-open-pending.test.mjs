// Opening an unlocked container (a PC, bag, safe, folder) waits on POST /unlock. It used to
// show nothing meanwhile, and a second tap sent a second request and opened it twice. Now one
// attempt per object is in flight, a slow answer shows "<name>: Opening..." on the HUD info
// line, and a request that never answers frees the object after 15 s. The real unlock-system.js,
// info-label.js and dispense-on-unlock.js are loaded; the server and timers are fakes.
// Run with: node test/js/container-open-pending.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const node = (text = '') => {
    let own = text;
    const classes = new Set();
    const el = {
        children: [], setAttribute() {},
        classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c), toggle() {} },
        get textContent() { return own + el.children.map((c) => c.textContent).join(''); },
        set textContent(v) { own = v; el.children = []; },
        appendChild: (c) => el.children.push(c)
    };
    return el;
};
let label = null;
let onClick = null;
globalThis.window = {};
globalThis.document = {
    getElementById: (id) => (id === 'hud-info-label' ? label : null),
    createElement: () => Object.assign(node(), { addEventListener: (type, fn) => { if (type === 'click') onClick = fn; } }),
    createTextNode: (t) => node(t),
    querySelector: () => null, querySelectorAll: () => [],
    body: { appendChild: (el) => { label = el; }, classList: { toggle() {} } }
};
let clock = 0;
globalThis.performance = { now: () => clock };

const dir = mkdtempSync(join(tmpdir(), 'open-pending-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
const stubs = (names, body = '') => names.map((n) => `export function ${n}() {${body}}`).join('\n');
put('utils/constants.js', 'export const DOOR_ALIGN_OVERLAP = 64; export const INTERACTION_RANGE = 64; export const INTERACTION_RANGE_SQ = 4096;\n');
put('core/rooms.js', 'export const rooms = {};\n');
put('systems/doors.js', 'export function unlockDoor() {}\n');
put('systems/minigame-starters.js', stubs(['startLockpickingMinigame', 'startKeySelectionMinigame', 'startPinMinigame', 'startPasswordMinigame',
    'startRansomwareDisplayMinigame', 'startBackupRecoveryMinigame', 'startInfusionPumpMinigame']));
put('systems/ui-sounds.js', 'export function playUISound(n) { window.__sounds.push(n); }\n');
put('minigames/biometrics/fingerprint-reader-minigame.js', stubs(['startFingerprintReader']));
put('minigames/ble-scanner/ble-scanner-minigame.js', stubs(['applyBlePairEffects']));
put('systems/lockpick-catch.js', stubs(['catchLockpickInView', 'anyKeyMightFitLock', 'lockKeyPinsOf']));
put('utils/locked-hint.js', stubs(['appendLockedHint', 'appendRfidReaderCue', 'rfidReaderCueDuration', 'lockedHintDuration', 'showLockedHintToast', 'doorRefusalTitle', 'refusalOptions', 'lockItemId']));
put('utils/lock-scope-refusal.js', 'export async function unlockWithRouteRoomRetry(type, id) { return window.ApiClient.unlock(type, id); }\nexport const SECOND_STEP_CANCELLED = "second_step_cancelled"; export function lockScopeRefusalLine() { return null; } export function lockScopeRefusal() { return null; }\n');
put('utils/remote-host-text.js', stubs(['remoteOffMessage', 'notRespondingMessage', 'unreachableMessage']));
put('utils/display-dashes.js', 'export const displayDashes = (s) => s;\n');
put('utils/conditional-text.js', 'export const resolveObjectField = (d, f, fb) => (d && d[f]) || fb;\n');
put('utils/pc-observations.js', 'export const worldObservations = (d, t) => t;\n');
put('systems/interaction-walls.js', 'export const interactionLineClear = () => true;\n');
put('systems/interaction-reach.js', 'export const pickInteractable = () => window.__pick || null;\n');
put('systems/npc-reach.js', 'export const npcReachDistSq = () => 0;\n');
put('minigames/container/container-item-image.js', 'export const takeStandIn = () => null;\n');
copy('utils/dispense-on-unlock.js');
copy('systems/unlock-system.js');
copy('ui/info-label.js');
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const info = await imp('ui/info-label.js');
const { handleUnlock } = await imp('systems/unlock-system.js');
info.createInfoLabel();

mock.timers.enable({ apis: ['setTimeout'] });
const flush = () => new Promise((r) => setImmediate(r));
const pass = async (ms) => { clock += ms; mock.timers.tick(ms); await flush(); };

let posts, opened, alerts;
function reset() {
    mock.timers.tick(60000);
    info._resetForTests();
    posts = []; opened = []; alerts = [];
    Object.assign(window, {
        __sounds: [], __pick: null, currentPlayerRoom: 'front', player: { x: 0, y: 0 }, rooms: {},
        MinigameFramework: { currentMinigame: null }, breakEscapeConfig: { gameId: 1 },
        ApiClient: { unlock: (type, id) => new Promise((resolve, reject) => posts.push({ type, id, resolve, reject })) },
        eventDispatcher: { emit() {} },
        gameAlert: (message) => alerts.push(message),
        handleContainerInteraction: (s) => opened.push(s),
        startContainerMinigame() {},
        lockStep: undefined
    });
    tick(); // drop the last test's proximity line
}
const pc = (name = 'Front desk PC') => ({ settled: 0, onOpenSettled() { this.settled++; },
    scenarioData: { id: name || 'box', type: 'pc', name, locked: false, contents: [{ id: 'a' }] } });
const yes = async (i) => { posts[i].resolve({ success: true }); await flush(); };
const line = () => (label.classList.contains('visible') ? label.textContent : null);
function tick() { clock += 150; info.updateInfoLabel(); }

test('a double tap sends one request, clicks once and opens once', async () => {
    reset();
    const a = pc();
    handleUnlock(a, 'item');
    handleUnlock(a, 'item');
    assert.equal(posts.length, 1);
    assert.equal(window.__sounds.length, 1);
    await yes(0);
    handleUnlock(a, 'item'); // answered, not yet open
    assert.equal(posts.length, 1);
    await pass(500);
    assert.equal(opened.length, 1);
    assert.equal(a.settled, 1);
    handleUnlock(a, 'item'); // open done: the object can be used again
    assert.equal(posts.length, 2);
    await yes(1);
    await pass(500);
});

test('a fast answer never shows the caption', async () => {
    reset();
    handleUnlock(pc(), 'item');
    await pass(100);
    assert.equal(line(), null);
    await yes(0);
    await pass(200);
    assert.equal(line(), null);
    await pass(300);
    assert.equal(opened.length, 1);
    assert.equal(line(), null);
});

test('a slow answer shows the caption after the grace, over the proximity line, until the open', async () => {
    reset();
    window.__pick = { kind: 'door', target: { doorProperties: { door_sign: 'Store' } } };
    handleUnlock(pc(), 'item');
    await pass(299);
    assert.equal(line(), null);
    await pass(1);
    assert.equal(line(), 'Front desk PC: Opening...');
    tick();
    assert.equal(line(), 'Front desk PC: Opening...', 'a proximity tick does not replace it');
    window.MinigameFramework.currentMinigame = {};
    tick();
    assert.equal(line(), null, 'hidden while another screen covers the world');
    window.MinigameFramework.currentMinigame = null;
    await yes(0);
    tick();
    assert.equal(line(), 'Front desk PC: Opening...', 'still waiting for the screen');
    await pass(500);
    assert.equal(opened.length, 1);
    assert.equal(line(), 'Store', 'the proximity line returns');
});

test('an object with no name shows "Opening..." alone', async () => {
    reset();
    handleUnlock(pc(''), 'item');
    await pass(300);
    assert.equal(line(), 'Opening...');
    await yes(0);
    await pass(500);
});

for (const [what, answer, message] of [
    ['a refusal', (p) => p.reject(Object.assign(new Error('no'), { status: 403 })), 'Access denied'],
    ['a failed request', (p) => p.reject(new TypeError('Failed to fetch')), "Couldn't open it. Try again."],
    ['a server error', (p) => p.reject(Object.assign(new Error('boom'), { status: 500 })), "Couldn't open it. Try again."],
    ['a second step cancelled', (p) => p.reject(Object.assign(new Error('x'), { status: 403, body: { reason: 'second_step_cancelled' } })), null]
]) {
    test(`${what} clears the caption and a new tap asks again`, async () => {
        reset();
        const a = pc();
        handleUnlock(a, 'item');
        await pass(400);
        assert.equal(line(), 'Front desk PC: Opening...');
        answer(posts[0]);
        await flush();
        assert.equal(line(), null);
        assert.deepEqual(alerts, message ? [message] : []);
        assert.equal(a.settled, 1);
        handleUnlock(a, 'item');
        assert.equal(posts.length, 2);
        await yes(1);
        await pass(500);
        assert.equal(opened.length, 1);
    });
}

test('no answer: after 15 s the object is freed, and the late yes opens nothing', async () => {
    reset();
    const a = pc();
    handleUnlock(a, 'item');
    await pass(14999);
    assert.equal(line(), 'Front desk PC: Opening...');
    handleUnlock(a, 'item');
    assert.equal(posts.length, 1);
    await pass(1);
    assert.equal(line(), null);
    assert.deepEqual(alerts, ["Couldn't open it. Try again."]);
    assert.equal(a.settled, 1);
    handleUnlock(a, 'item');
    assert.equal(posts.length, 2);
    await yes(0); // the old reply, during the retry
    await pass(500);
    assert.equal(opened.length, 0);
    assert.equal(a.settled, 1);
    handleUnlock(a, 'item');
    assert.equal(posts.length, 2, 'the old reply does not free the retry');
    await yes(1);
    await pass(500);
    assert.equal(opened.length, 1);
    assert.equal(a.settled, 2);
});

test('a late rejection after the release says nothing more', async () => {
    reset();
    const a = pc();
    handleUnlock(a, 'item');
    await pass(15000);
    posts[0].reject(new TypeError('Failed to fetch'));
    await flush();
    assert.deepEqual(alerts, ["Couldn't open it. Try again."]);
    assert.equal(a.settled, 1);
});

test('a second step pane in progress is not timed out', async () => {
    reset();
    let runs = 0;
    window.lockStep = { runCount: () => runs, cancelFeedback() {} };
    const a = pc();
    handleUnlock(a, 'item');
    runs = 1;
    await pass(20000);
    assert.deepEqual(alerts, []);
    assert.equal(line(), null);
    handleUnlock(a, 'item');
    assert.equal(posts.length, 1);
    await yes(0);
    await pass(500);
    assert.equal(opened.length, 1);
});

test('two objects can be opening at once', async () => {
    reset();
    const a = pc(), b = pc('Safe');
    handleUnlock(a, 'item');
    handleUnlock(b, 'item');
    assert.equal(posts.length, 2);
    await pass(300);
    assert.equal(line(), 'Safe: Opening...');
    await yes(1);
    await pass(500);
    assert.equal(line(), 'Front desk PC: Opening...', 'the other is still waiting');
    await yes(0);
    await pass(500);
    assert.deepEqual(opened, [b, a]);
    assert.equal(line(), null);
});

test('a room change drops the caption for good, before or after it appears', async () => {
    for (const before of [false, true]) {
        reset();
        handleUnlock(pc(), 'item');
        await pass(before ? 100 : 400);
        assert.equal(line(), before ? null : 'Front desk PC: Opening...');
        window.currentPlayerRoom = 'hall';
        await pass(300);
        tick();
        assert.equal(line(), null);
        window.currentPlayerRoom = 'front';
        tick();
        assert.equal(line(), null);
        await yes(0);
        await pass(500);
    }
});

test('control: doors keep their old behaviour, no guard and no caption', async () => {
    reset();
    const door = { doorProperties: { roomId: 'front', connectedRoom: 'hall', locked: false } };
    handleUnlock(door, 'door');
    handleUnlock(door, 'door');
    await pass(400);
    assert.equal(posts.length, 2);
    assert.equal(line(), null);
});

test('doors: a failed request says so too', async () => {
    reset();
    handleUnlock({ doorProperties: { roomId: 'front', connectedRoom: 'hall', locked: false } }, 'door');
    posts[0].reject(new TypeError('Failed to fetch'));
    await flush();
    assert.deepEqual(alerts, ["Couldn't open it. Try again."]);
    assert.deepEqual(alerts, ["The door won't open just now. Try again."]);

// R1 M1: a pane somewhere else inside the limit must not hold a dead request for good
test('a pane started elsewhere delays the release by one limit, and an open pane keeps waiting', async () => {
    reset();
    let runs = 0, pane = null;
    window.lockStep = { runCount: () => runs, paneState: () => pane };
    const a = pc();
    handleUnlock(a, 'item');
    runs = 1;
    pane = { open: true };
    await pass(15000);
    await pass(15000);
    assert.deepEqual(alerts, [], 'pane still up');
    pane = null;
    await pass(15000);
    assert.deepEqual(alerts, ["Couldn't open it. Try again."]);
    handleUnlock(a, 'item');
    assert.equal(posts.length, 2);
    await yes(1);
    await pass(500);
});

// R1 M2: the first reply comes after the release and asks for a second step the player passes
const passedPane = async (i) => { posts[i].resolve({ success: true, afterSecondStep: true }); await flush(); await pass(500); };
test('a late reply that the player passed a pane for opens the object', async () => {
    reset();
    const a = pc();
    handleUnlock(a, 'item');
    await pass(15000);
    await passedPane(0);
    assert.equal(opened.length, 1);
    handleUnlock(a, 'item');
    assert.equal(posts.length, 2, 'not left held');
    await yes(1);
    await pass(500);
});

test('...but not while a newer attempt or another screen holds the way', async () => {
    reset();
    const a = pc();
    handleUnlock(a, 'item');
    await pass(15000);
    handleUnlock(a, 'item');
    await passedPane(0);
    assert.equal(opened.length, 0);
    await yes(1);
    await pass(500);
    assert.equal(opened.length, 1);
    handleUnlock(a, 'item');
    await pass(15000);
    window.MinigameFramework.currentMinigame = {};
    await passedPane(2);
    assert.equal(opened.length, 1);
});

// R1 M4
test('a click on the line does nothing while it says "Opening..."', async () => {
    reset();
    let clicks = 0;
    globalThis.MouseEvent = class {};
    info.setHudLabel('Lockpick', { target: { isConnected: true, dispatchEvent: () => clicks++ } });
    handleUnlock(pc(), 'item');
    await pass(400);
    onClick({ preventDefault() {}, stopPropagation() {} });
    assert.equal(clicks, 0);
    await yes(0);
    await pass(500);
    onClick({ preventDefault() {}, stopPropagation() {} });
    assert.equal(clicks, 1, 'the hovered item is clickable again');
    info.setHudLabel(null);
});
