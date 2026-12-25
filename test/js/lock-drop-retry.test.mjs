// The right code after a dropped connection opens the lock once and only once, and a request
// that checked no code costs no try. The real handleUnlock, pads, BLE scanner, base minigame,
// ApiClient and unlockTarget run in jsdom; the network is a stub. Codes and ids are made up here.
// Run with: node test/js/lock-drop-retry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');

const REAL = [
    'api-client.js', 'config.js', 'utils/lock-scope-refusal.js', 'systems/lock-step.js', 'ui/lock-step-pane.js',
    'ui/lock-step-push.js', 'systems/mfa-client.js', 'systems/npc-game-bridge.js', 'systems/talk-busy.js',
    'systems/timed-text-hold.js', 'systems/npc-los.js', 'minigames/person-chat/person-chat-conversation.js',
    'minigames/helpers/influence-message.js', 'minigames/phone-chat/phone-chat-speaker.js',
    'systems/unlock-system.js', 'systems/doors.js', 'systems/minigame-starters.js', 'systems/interaction-repeat.js',
    'systems/room-ready.js', 'systems/ui-sounds.js', 'systems/key-lock-system.js', 'systems/lockpick-catch.js',
    'systems/global-writer.js', 'utils/key-cut-calculator.js', 'utils/constants.js', 'utils/locked-hint.js',
    'utils/remote-host-text.js', 'utils/lock-titles.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/flag-wording.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/scroll-cue.js',
    'utils/more-below.js', 'ui/interaction-menu.js', 'ui/modal-stack.js', 'utils/computer-keywords.js',
    'utils/pc-monitor.js', 'utils/npc-headshot.js', 'utils/read-action.js', 'minigames/framework/base-minigame.js',
    'minigames/pin/pin-minigame.js', 'minigames/password/password-minigame.js',
    'minigames/ble-scanner/ble-scanner-minigame.js'
];
// Art, other minigames and the room loader: never reached by these locks
const STUBS = {
    'core/rooms.js': 'export const rooms = {};',
    'utils/helpers.js': 'export function makeDraggable() {}',
    'minigames/biometrics/fingerprint-reader-minigame.js': 'export function startFingerprintReader() {}',
    'utils/dispense-on-unlock.js': 'export const wantsDispense = () => false; export const dispenseContents = async () => ({ ok: false }); export const afterContainerUnlock = async (data, { openScreen }) => { openScreen(); };',
    'minigames/framework/social-overlay.js': 'export function socialOverlayParams() { return {}; }',
    'systems/triage-starter.js': 'export function startInboxTriageMinigame() {}',
    'systems/episode-starter.js': 'export function startEpisodeRunner() {}',
    'systems/ink-minigame-launch.js': '',
    'systems/mapping-minigame.js': ''
};

const dir = mkdtempSync(join(tmpdir(), 'lock-drop-retry-'));
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
put('package.json', '{"type":"module"}\n');
for (const f of REAL) put(f, readFileSync(join(js, f), 'utf8'));
for (const [f, text] of Object.entries(STUBS)) put(f, text);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
for (const k of ['KeyboardEvent', 'MouseEvent', 'Event']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.breakEscapeConfig = { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' };
console.log = () => {};
console.warn = () => {};
console.error = () => {};
// The success holds and the auto-submit delay, shortened
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...a) => realSetTimeout(fn, ms >= 100 ? 1 : ms, ...a);
const settle = async () => { for (let i = 0; i < 25; i++) await new Promise((r) => realSetTimeout(r, 1)); };

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { ApiClient } = await load('api-client.js');
const { handleUnlock } = await load('systems/unlock-system.js');
const { PinMinigame } = await load('minigames/pin/pin-minigame.js');
const { PasswordMinigame, passwordLockStatus } = await load('minigames/password/password-minigame.js');
const ble = await load('minigames/ble-scanner/ble-scanner-minigame.js');

// ---- the server: one lock, one right code ----------------------------------------------------
// Each POST takes the next step of the script: 'drop' (never arrives), 'lost' (arrives and is
// acted on, the answer is lost), a { status, body } answer that judged nothing, or, with the
// script empty, the server's own verdict. An open object answers a plain 200 again
// (games_controller.rb#unlock sends alreadyOpen for rfid only).
const CONTENTS = [{ type: 'notes', id: 'made_up_note', name: 'Note' }];
function server(code, script = []) {
    const s = { posts: [], judged: 0, opened: false, script: [...script] };
    const answer = (status, body) => ({ ok: status < 400, status, json: async () => structuredClone(body) });
    const verdict = (attempt) => {
        s.judged++;
        if (!s.opened && code !== null && attempt !== code) return answer(422, { success: false, message: 'Invalid attempt' });
        s.opened = true;
        return answer(200, { success: true, type: 'object', hasContents: true, contents: CONTENTS });
    };
    globalThis.fetch = async (url, init = {}) => {
        assert.ok(String(url).endsWith('/unlock'), `unexpected request ${url}`);
        const sent = JSON.parse(init.body);
        s.posts.push(sent);
        const step = s.script.shift();
        if (step === 'drop') throw new TypeError('Failed to fetch');
        if (step === 'lost') { verdict(sent.attempt); throw new TypeError('Failed to fetch'); }
        if (step) return answer(step.status, step.body);
        return verdict(sent.attempt);
    };
    return s;
}

// ---- one page per test ------------------------------------------------------------------------
function page(scenarioData, { items = [] } = {}) {
    window.MinigameFramework?.currentMinigame?.cleanup();
    document.body.innerHTML = '';
    const log = { events: [], sounds: [], toasts: [], opened: 0, pads: [], results: [] };
    window.eventDispatcher = { emit: (name, data) => log.events.push([name, data]) };
    window.playUISound = (name) => log.sounds.push(name);
    window.gameAlert = (...a) => log.toasts.push(a);
    window.pauseKeyboardInput = () => {};
    window.resumeKeyboardInput = () => {};
    window.expectContainerAfterUnlock = () => {};
    window.handleContainerInteraction = () => { log.opened++; };
    window.lockRef = (d) => d.id;
    window.inventory = { items };
    window.gameScenario = { rooms: {} };
    window.gameState = { globalVariables: {} };
    window.DISABLE_LOCKS = false;
    window.ApiClient = ApiClient;
    const lockable = { scenarioData: { locked: true, ...scenarioData }, objectId: scenarioData.id };
    window.currentPlayerRoom = 'made_up_room';
    window.rooms = { made_up_room: { objects: { [scenarioData.id]: Object.assign(lockable, { x: 0, y: 0 }) } } };
    window.player = { x: 10, y: 0 };

    const scenes = { pin: PinMinigame, password: PasswordMinigame };
    const fw = { currentMinigame: null, mainGameScene: {}, registeredScenes: scenes };
    fw.registerScene = (name, Scene) => { scenes[name] = Scene; };
    fw.startMinigame = (name, _c, params) => {
        const container = document.createElement('div');
        container.className = 'minigame-container';
        document.body.appendChild(container);
        const pad = new scenes[name](container, params);
        pad._done = () => { pad.cleanup(); container.remove(); };
        pad._params = params;
        fw.currentMinigame = pad;
        log.pads.push(pad);
        pad.init();
        pad.start();
        return pad;
    };
    fw.endMinigame = (success, result) => {
        const pad = fw.currentMinigame;
        if (!pad) return;
        fw.currentMinigame = null;
        log.results.push({ success, result });
        pad._done();
        pad._params.onComplete?.(success, result);
    };
    window.MinigameFramework = fw;
    window.startBleScannerMinigame = ble.startBleScannerMinigame;
    log.lockable = lockable;
    log.pad = () => fw.currentMinigame;
    log.count = (name) => log.events.filter((e) => e[0] === name).length;
    log.failed = () => log.events.filter((e) => /unlock_failed/.test(e[0]));
    return log;
}

const key = (target, k) => target.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
// What a player can read: aria-hidden nodes (the PIN pad's hidden line sizer holds the
// longest wrong-code message) are left out
const screenText = (log) => {
    const seen = document.body.cloneNode(true);
    seen.querySelectorAll('[aria-hidden="true"]').forEach(n => n.remove());
    return `${seen.textContent} ${JSON.stringify(log.toasts)}`;
};
const WRONG = /incorrect|wrong|rejected|denied|invalid|did not|locked out|maximum attempts|won't give/i;
const NETWORK = /Network error/;

async function typePin(log, code) {
    for (const d of code) key(document.body, d);
    await settle();
}
async function enterPassword(log, word) {
    const pad = log.pad();
    pad.passwordField.value = word;
    key(pad.passwordField, 'Enter');
    await settle();
}

const PADS = {
    pin: {
        code: '8642', wrong: '1357',
        lock: (id) => ({ id, name: 'Box', type: 'safe', lockType: 'pin' }),
        send: typePin,
        again: async () => { key(document.body, 'Enter'); key(document.body, 'Enter'); await settle(); },
        tries: (pad) => pad.attemptCount
    },
    password: {
        code: 'made-up-word', wrong: 'other-word',
        lock: (id) => ({ id, name: 'Box', type: 'safe', lockType: 'password' }),
        send: enterPassword,
        again: async (log) => { const f = log.pad().passwordField; key(f, 'Enter'); key(f, 'Enter'); await settle(); },
        tries: (pad) => pad.gameData.attempts
    }
};

function assertOpenedOnce(log, srv) {
    assert.equal(log.count('item_unlocked'), 1, 'one unlocked event');
    assert.equal(log.results.filter((r) => r.success).length, 1, 'one success');
    assert.equal(log.opened, 1, 'the container opens once');
    assert.equal(log.lockable.scenarioData.locked, false);
    assert.deepEqual(log.lockable.scenarioData.contents, CONTENTS);
    assert.deepEqual(log.failed(), []);
    assert.equal(log.sounds.filter((n) => n === 'reject').length, 0);
}

for (const [name, p] of Object.entries(PADS)) {
    // 2a: the request never arrives. 2b: it arrives, and only the answer is lost.
    for (const [step, label] of [['drop', 'the request drops'], ['lost', 'only the answer is lost']]) {
        test(`${name}: ${label}, then the same right code opens once and only once`, async () => {
            const log = page(p.lock(`${name}_${step}`));
            const srv = server(p.code, [step]);
            handleUnlock(log.lockable, 'item');
            await p.send(log, p.code);
            assert.equal(srv.posts.length, 1);
            assert.ok(log.pad(), 'the pad stays up');
            assert.equal(p.tries(log.pad()), 0, 'no try is counted');
            assert.match(screenText(log), NETWORK);
            assert.doesNotMatch(screenText(log), WRONG);
            assert.deepEqual(log.failed(), []);
            assert.equal(log.count('item_unlocked'), 0);
            assert.equal(log.opened, 0);

            await p.again(log);
            assert.equal(srv.posts.length, 2, 'a double ENTER sends it once');
            assert.equal(srv.posts[1].attempt, p.code);
            assertOpenedOnce(log, srv);
        });
    }

    // 2c: nothing but the server's wrong-code 422 is a try
    const unjudged = [
        ['no answer', 'drop'],
        ...[400, 403, 404, 409, 429, 500, 502, 503].map((status) => [`a ${status}`, { status, body: { success: false } }]),
        ['a 401', { status: 401, body: { error: 'unauthorised' } }],
        ['a 419', { status: 419, body: { error: 'expired' } }],
        ['the CSRF 422', { status: 422, body: { error: 'invalid_authenticity_token' } }],
        ['a route room not reached (403)', { status: 403, body: { success: false, reason: 'room_not_reachable' } }]
    ];
    for (const [label, step] of unjudged) {
        test(`${name}: ${label} costs no try and the right code then opens`, async () => {
            const log = page(p.lock(`${name}_unjudged_${label.replace(/\W+/g, '_')}`));
            const srv = server(p.code, [step]);
            handleUnlock(log.lockable, 'item');
            await p.send(log, p.code);
            assert.ok(log.pad(), 'the pad stays up');
            assert.equal(p.tries(log.pad()), 0);
            assert.doesNotMatch(screenText(log), WRONG);
            // An expired page can't send again until it is reloaded, so the line says so
            if (/401|419|CSRF/.test(label)) {
                assert.match(screenText(log), /Session expired\. Reload the page\./);
                assert.doesNotMatch(screenText(log), /sign in|try again/i);
            } else assert.match(screenText(log), NETWORK);
            assert.deepEqual(log.failed(), []);
            assert.equal(log.sounds.filter((n) => n === 'reject').length, 0);
            await p.again(log);
            assertOpenedOnce(log, srv);
        });
    }

    test(`${name}: wrong codes are still charged and lock out at the limit, with drops in between`, async () => {
        const id = `${name}_limit`;
        const log = page({ ...p.lock(id), maxAttempts: 3, lockoutSeconds: name === 'password' ? 60 : 0 });
        const srv = server(p.code, []);
        handleUnlock(log.lockable, 'item');
        const pad = log.pad();
        for (let wrong = 1; wrong <= 3; wrong++) {
            srv.script.push('drop');
            await p.send(log, p.wrong);
            assert.equal(p.tries(pad), wrong - 1, 'the dropped send is free');
            assert.equal(srv.judged, wrong - 1, 'and was never checked');
            await p.again(log);
            assert.equal(srv.judged, wrong);
            assert.equal(p.tries(pad), wrong, 'the checked send is charged once');
        }
        assert.equal(srv.judged, 3, 'exactly the limit was checked');
        // Locked out: nothing more reaches the server, and a right code opens nothing
        const sent = srv.posts.length;
        if (log.pad()) await p.send(log, p.code);
        assert.equal(srv.posts.length, sent);
        if (name === 'password') assert.ok(passwordLockStatus(`item:${id}`).lockedLeftSeconds > 0, 'the lockout is held');
        assert.equal(srv.opened, false);
        assert.equal(log.count('item_unlocked'), 0);
        assert.equal(log.opened, 0);
    });
}

// 2d: BLE. Pairing happens in the browser; only the unlock that follows it can be dropped.
const PAIR_CODE = '2468';
const bleLock = (id, extra = {}) => ({
    id, name: `Made-up ${id}`, type: 'safe', lockType: 'ble', mac: `AA:BB:CC:00:00:${id.length}`,
    allowedPins: [PAIR_CODE], completesTask: `task_${id}`, onPairSetGlobal: { [`paired_${id}`]: true }, ...extra
});
async function pair(log) {
    const scanner = log.pad();
    assert.ok(scanner instanceof ble.BleScannerMinigame, 'the real scanner is up');
    scanner.checkBleDevices();
    scanner.gameContainer.querySelector('#ble-pin-input').value = PAIR_CODE;
    scanner.gameContainer.querySelector('#ble-pin-submit').click();
    await settle();
}

for (const [step, label] of [['drop', 'the unlock drops'], ['lost', 'only the unlock answer is lost']]) {
    for (const gated of [false, true]) {
        test(`ble${gated ? ' with a second step' : ''}: ${label}, then a tap opens once and the pairing effects run once`, async () => {
            const id = `ble_${step}_${gated ? 'gated' : 'plain'}`;
            const log = page(bleLock(id, gated ? { secondStep: true } : {}), { items: [{ scenarioData: { type: 'ble_scanner' } }] });
            const srv = server(null, [step]);
            const effects = () => log.count('task_completed_by_npc');
            handleUnlock(log.lockable, 'item');
            await pair(log);
            assert.equal(srv.posts.length, 1);
            assert.equal(log.count('item_unlocked'), 0);
            assert.equal(log.opened, 0);
            assert.equal(effects(), gated ? 0 : 1, 'a gated lock waits for the server');
            assert.doesNotMatch(JSON.stringify(log.toasts), WRONG);
            assert.match(JSON.stringify(log.toasts), /Couldn't reach the lock/);

            handleUnlock(log.lockable, 'item');
            handleUnlock(log.lockable, 'item');   // a second tap while the first is being answered
            await settle();
            assert.equal(log.pads.length, 1, 'no second pairing');
            assert.equal(srv.posts.length, 2);
            assert.equal(log.count('item_unlocked'), 1);
            assert.equal(log.opened, 1);
            assert.equal(effects(), 1, 'the task is completed once');
            assert.equal(window.gameState.globalVariables[`paired_${id}`], true);
            assert.deepEqual(log.failed(), []);
        });
    }
}
