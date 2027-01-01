// "unlimitedTries": true (mission) and "maxAttempts": 0 (one lock): many wrong tries, then the
// right one, with no count or lockout words; a lock's own limit wins; unchanged without either.
// Run with: node test/js/unlimited-tries.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const root = mkdtempSync(join(tmpdir(), 'unlimited-tries-'));
const put = (rel, text) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), text); };
put('package.json', '{"type":"module"}');
put('config.js', 'export const ASSETS_PATH = "";\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
for (const f of ['escape-html', 'scroll-cue', 'more-below', 'lock-scope-refusal', 'computer-keywords', 'pc-monitor', 'npc-headshot', 'remote-host-text']) {
    put(`utils/${f}.js`, read(`utils/${f}.js`));
}
put('minigames/framework/base-minigame.js', 'export class MinigameScene { constructor(container, params) { this.params = params; } cleanup() {} complete() {} getTestState() { return {}; } holdSuccess() {} markSuccessPending() {} resolveEarlyClose(s) { return s; } }\n');
const files = ['pin/pin', 'password/password', 'combination/combination', 'cryptex/cryptex', 'ble-scanner/ble-scanner'];
for (const f of files) put(`minigames/${f}-minigame.js`, read(`minigames/${f}-minigame.js`));

globalThis.window = { ApiClient: {}, breakEscapeConfig: { gameId: 1 }, gameScenario: {} };
const load = (rel) => import(pathToFileURL(join(root, rel)).href);
const { resolveAttemptLimit } = await load('utils/lock-scope-refusal.js');
const [{ PinMinigame }, P, { CombinationMinigame }, { CryptexMinigame }, { BleScannerMinigame }] =
    await Promise.all(files.map((f) => load(`minigames/${f}-minigame.js`)));

const FORBIDDEN = /attempts? (remaining|left)|attempts:|locked out|maximum attempts|system locked|entry locked/i;
const mission = (unlimited) => { window.gameScenario = unlimited ? { unlimitedTries: true } : {}; };
const el = () => ({ textContent: '', className: '', value: '', disabled: false, style: {}, focus() {}, appendChild() {}, classList: { add() {}, remove() {} } });
function container() {
    const els = {};
    return { els, querySelector(sel) { return (els[sel] ||= el()); } };
}

test('resolveAttemptLimit: own above 0 wins, 0 is no limit, then the mission, then the default', () => {
    mission(false);
    assert.equal(resolveAttemptLimit(undefined, 3), 3);
    assert.equal(resolveAttemptLimit(0, 3), Infinity);
    assert.equal(resolveAttemptLimit(7, 3), 7);
    mission(true);
    assert.equal(resolveAttemptLimit(undefined, 3), Infinity);
    assert.equal(resolveAttemptLimit(null, 5), Infinity);
    assert.equal(resolveAttemptLimit(2, 3), 2);
});

const pin = (maxAttempts) => new PinMinigame({}, { type: 'object', pinLength: 4, maxAttempts, lockable: { scenarioData: { id: 'safe' } } });

test('PIN: 0 or unlimitedTries gives no count; the lock\'s own limit wins; 5 without either', () => {
    for (const [unlimited, own, want] of [[false, undefined, 5], [false, 0, Infinity], [true, undefined, Infinity], [true, 2, 2], [false, 4, 4]]) {
        mission(unlimited);
        assert.equal(pin(own).maxAttempts, want, `${unlimited} ${own}`);
    }
    mission(true);
    const { verdict } = pin().wrongPinParts(Infinity);
    assert.equal(verdict, 'Incorrect PIN. Try again.');
});

function password(params = {}) {
    const g = new P.PasswordMinigame({}, { type: 'object', lockable: { scenarioData: { id: 'pc' } }, ...params });
    g.gameState = { isActive: true };
    g.passwordField = el();
    g.msgs = [];
    g.payloads = [];
    g.showScreenMessage = (t) => g.msgs.push(t);
    g.failed = 0;
    g.passwordFailed = () => { g.failed++; };
    g.emitPasswordFailed = (_c, remaining) => g.payloads.push(remaining);
    return g;
}

test('password: many wrong tries say only that they are wrong, and the count never locks', async () => {
    for (const [unlimited, maxAttempts] of [[true, undefined], [false, 0]]) {
        mission(unlimited);
        P.clearPasswordLocks();
        const g = password({ maxAttempts, lockoutSeconds: 30 });
        g.validatePasswordWithServer = async () => g.passwordIncorrect();
        for (let i = 0; i < 25; i++) { g.passwordField.value = 'wrong'; await g.submitPassword(); }
        assert.equal(g.failed, 0);
        assert.equal(g.msgs.filter((m) => m === 'Incorrect password.').length, 25);
        assert.equal(g.passwordField.value, '');
        assert.ok(!g.msgs.some((m) => FORBIDDEN.test(m)));
        let opened = false;
        g.validatePasswordWithServer = async () => { opened = true; };
        g.passwordField.value = 'right';
        await g.submitPassword();
        assert.ok(opened, 'the right one still reaches the server');
    }
});

test('password: own limit wins over the mission; 3 without either', () => {
    mission(true);
    assert.equal(password({ maxAttempts: 2 }).gameData.maxAttempts, 2);
    mission(false);
    assert.equal(password().gameData.maxAttempts, 3);
    assert.equal(P.incorrectPasswordMessage(2), 'Incorrect password. 2 attempts remaining.');
});

test('password: a note-only view passed a stock 3 has no count where there is no limit', () => {
    mission(true);
    assert.equal(password({ submitText: 'x', maxAttempts: 3 }).gameData.maxAttempts, Infinity);
    mission(false);
    assert.equal(password({ submitText: 'x', maxAttempts: 3 }).gameData.maxAttempts, 3);
});

for (const [name, Game] of [['combination', CombinationMinigame], ['cryptex', CryptexMinigame]]) {
    const lock = (own) => {
        const g = new Game(null, { type: 'object', lockable: { scenarioData: { id: 'box', ...(own === undefined ? {} : { maxAttempts: own }) } } });
        g.gameContainer = container();
        g._checkCompletion = () => {};
        return g;
    };
    test(`${name}: many wrong tries never lock and say no count`, () => {
        mock.timers.enable({ apis: ['setTimeout'] });
        for (const [unlimited, own] of [[true, undefined], [false, 0]]) {
            mission(unlimited);
            const g = lock(own);
            for (let i = 0; i < 20; i++) g._handleFailure();
            assert.equal(g.isLocked, false);
            const said = Object.values(g.gameContainer.els).map((e) => e.textContent).join('\n');
            assert.match(said, /did not open it\./);
            assert.doesNotMatch(said, FORBIDDEN);
        }
        mock.timers.reset();
    });
    test(`${name}: 3 without either; the lock's own limit wins over the mission`, () => {
        mission(false);
        assert.equal(lock().maxAttempts, 3);
        mission(true);
        assert.equal(lock(2).maxAttempts, 2);
    });
}

function ble(sd) {
    const g = new BleScannerMinigame({}, {});
    g.gameContainer = container();
    g.selectedDevice = { pinAttempts: 0, paired: false, _scenarioData: { allowedPins: ['1234'], ...sd } };
    g.said = [];
    g.syncBleDevices = () => {};
    g.handlePairingFailure = (_d, msg) => g.said.push(msg);
    g.showActionFeedback = (msg) => g.said.push(msg);
    g.handlePairingSuccess = (d) => { d.paired = true; };
    return g;
}

test('pairing PIN: no limit keeps the entry open, hides the count, and the right PIN pairs', () => {
    for (const [unlimited, sd] of [[true, {}], [false, { maxAttempts: 0 }], [false, { maxPinAttempts: 0 }]]) {
        mission(unlimited);
        const g = ble(sd);
        for (let i = 0; i < 20; i++) g.attemptPin('0000');
        assert.deepEqual([...new Set(g.said)], ['Incorrect PIN. Try again.']);
        const count = g.gameContainer.querySelector('#ble-attempts-remaining');
        assert.equal(count.textContent, '');
        assert.equal(count.style.display, 'none');
        assert.equal(g.gameContainer.querySelector('#ble-pin-input').disabled, false);
        g.attemptPin('1234');
        assert.equal(g.selectedDevice.paired, true);
    }
});

test('pairing PIN: 3 without either; the device\'s own limit wins', () => {
    for (const [unlimited, sd, n] of [[false, {}, 3], [true, { maxPinAttempts: 2 }, 2]]) {
        mission(unlimited);
        const g = ble(sd);
        for (let i = 0; i < n; i++) g.attemptPin('0000');
        g.attemptPin('1234');
        assert.equal(g.selectedDevice.paired, false);
        assert.match(g.said.at(-1), /PIN entry locked/);
    }
});
