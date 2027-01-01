/**
 * Return to a room container (a safe, a briefcase) after an item opened from it: a cancelled
 * PIN pad, a pad that locked itself out, a declined warning, or a reader closed after the right
 * PIN brings the container back, in its room layout. A briefcase opened from a safe closes back
 * to the safe, and the safe's own X goes to the room. A hit, a knockout or a conversation never
 * reopens it, and a return given up is never spent later by something else.
 * Real container-minigame.js, interactions.js, unlock-system.js, read-action.js and
 * base-minigame.js; the PIN pad, the notes reader and a chat are stand-in scenes.
 * Run: node test/js/container-room-return.test.mjs
 * Against other engine files (the old code): CONTAINER_RETURN_ENGINE_DIR=<dir> node ...,
 * where <dir> holds minigames/container/container-minigame.js and/or systems/interactions.js.
 */
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const engineDir = process.env.CONTAINER_RETURN_ENGINE_DIR || '';
const dir = mkdtempSync(join(tmpdir(), 'container-room-return-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
// An engine file from CONTAINER_RETURN_ENGINE_DIR when it holds one, else this tree's
const real = (rel) => {
    const alt = engineDir && join(engineDir, rel);
    return readFileSync(alt && existsSync(alt) ? alt : join(js, rel), 'utf8');
};
const copy = (rel) => put(rel, real(rel));
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

// ── the container ────────────────────────────────────────────────────────────
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/conditional-text.js', 'export function resolveObjectField(o, f, d) { return (o && o[f] != null) ? o[f] : d; }\n');
put('systems/inventory.js',
    'export async function addToInventory() { return { ok: true, reason: "added" }; }\n' +
    'export function removeFromInventory() {}\n' +
    'export function inventoryImageKey(d) { return d?.type; }\n');
for (const rel of ['utils/display-dashes.js', 'utils/read-action.js', 'utils/escape-html.js', 'utils/more-below.js', 'utils/scroll-cue.js',
    'utils/computer-keywords.js', 'utils/pc-monitor.js', 'utils/npc-headshot.js', 'utils/pc-taskbar.js', 'utils/author-html.js',
    'utils/remote-host-text.js', 'utils/compromise-bolt.js', 'utils/sync-before-fetch.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'minigames/container/container-item-image.js',
    'minigames/framework/base-minigame.js', 'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js',
    'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js',
    'systems/forced-minigame-guard.js', 'systems/consumables.js']) copy(rel);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const at = (rel) => pathToFileURL(join(dir, rel)).href;
const C = await import(at('minigames/container/container-minigame.js'));
const { ContainerMinigame, startContainerMinigame, returnToContainerAfterNotes, disarmNetworkReturn,
    containerReturnArm, containerReturnBlocked } = C;
const { MinigameScene } = await import(at('minigames/framework/base-minigame.js'));

// ── unlock-system.js: real, its PIN pad starts the stand-in below ──
const unlockStubs = {
    '../utils/constants.js': 'export const DOOR_ALIGN_OVERLAP = 64;',
    '../core/rooms.js': 'export const rooms = {};',
    './doors.js': 'export function unlockDoor() {}',
    './minigame-starters.js': 'export function startLockpickingMinigame() {} export function startKeySelectionMinigame(lockable, type, keys, req, cb) { window.MinigameFramework.startMinigame("pin", null, ' +
        '{ title: "Key", lockable, onComplete: (s) => { if (s) cb(lockable, type, null, "key"); } }); } ' +
        'export function startPinMinigame(lockable, type, code, cb) { window.MinigameFramework.startMinigame("pin", null, ' +
        '{ title: "PIN", lockable, onComplete: (s, r) => cb(s, r) }); } ' +
        'export function startPasswordMinigame() {} export function startRansomwareDisplayMinigame() {} export function startBackupRecoveryMinigame() {} export function startInfusionPumpMinigame() {}',
    './ui-sounds.js': 'export function playUISound() {}',
    '../utils/locked-hint.js': real('utils/locked-hint.js'),
    '../utils/remote-host-text.js': real('utils/remote-host-text.js'),
    '../minigames/biometrics/fingerprint-reader-minigame.js': 'export function startFingerprintReader() {}',
    '../minigames/ble-scanner/ble-scanner-minigame.js': 'export function applyBlePairEffects() {}',
    '../utils/lock-scope-refusal.js': real('utils/lock-scope-refusal.js'),
    '../utils/dispense-on-unlock.js': 'export const wantsDispense = () => false; export const dispenseContents = async () => ({ ok: false }); export const afterContainerUnlock = async (d, { autoOpen = true, openScreen } = {}) => { if (!autoOpen) return "skipped"; if (d.dispenses) return "dispensed"; openScreen?.(); return "screen"; };',
    './lockpick-catch.js': 'export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }',
};
let unlockSrc = real('systems/unlock-system.js').split("'../utils/read-action.js'").join(`'${at('utils/read-action.js')}'`);
for (const [spec, body] of Object.entries(unlockStubs)) {
    assert.ok(unlockSrc.includes(`'${spec}'`), `unlock-system imports ${spec}`);
    unlockSrc = unlockSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
}
put('unlock-system.mjs', unlockSrc);
await import(at('unlock-system.mjs'));

// ── interactions.js: real, with the real unlock-system and the container's read-action ──
const interactionStubs = {
    '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
    '../core/rooms.js': 'export const rooms={};',
    '../core/player.js': 'export function facePlayerToward(){}',
    './unlock-system.js': `export * from '${at('unlock-system.mjs')}';`,
    './doors.js': 'export function handleDoorInteraction(){}',
    './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
    './inventory.js': 'export function addToInventory(){return true;} export function createItemIdentifier(){return "";}',
    './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
    './apply-actions.js': 'export function applyActions(){}',
    '../utils/conditional-text.js': 'export function resolveObjectField(obj,key){ return obj ? obj[key] : undefined; }',
    '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
    './npc-reach.js': 'export function npcReachDistSq(){return 0;}',
    './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
    './combat-input.js': 'export function showPastTalkingToast(){}',
    './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
    './talk-closed.js': 'export function refuseTalkIfClosed(){return false;} export function talkClosedByScene(){return false;}',
    './interaction-walls.js': 'export function interactionLineClear(){return true;}',
    '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
    './requires-item-hint.js': 'export function requiresItemHint(){ return ""; }',
    './pc-policy.js': real('systems/pc-policy.js'),
    './interaction-reach.js': 'export * from "' + pathToFileURL(join(js, 'systems/interaction-reach.js')).href + '"; export function reachX(){return 0;} export function reachY(){return 0;} export function reachYSeated(){return 0;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}',
    './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
    '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
    '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
    './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d && d.triggerOnInteract);} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
};
let interactionsSrc = real('systems/interactions.js').split("'../utils/read-action.js'").join(`'${at('utils/read-action.js')}'`);
for (const [spec, body] of Object.entries(interactionStubs)) {
    assert.ok(interactionsSrc.includes(`'${spec}'`), `interactions imports ${spec}`);
    interactionsSrc = interactionsSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
}
put('interactions.mjs', interactionsSrc);
const I = await import(at('interactions.mjs'));
const handleContainerInteraction = window.handleContainerInteraction; // set by interactions.js

// ── stand-in scenes ──
/** The PIN pad: the player's X (closeByPlayer), the right code, a lockout, a hit. */
class PinMinigame extends MinigameScene {
    correct() {
        const lockable = this.params.lockable;
        const resp = { success: true, ...(serverUnlock[lockable.scenarioData.id] || {}) };
        // as pin-minigame.js does with the server's answer
        if (resp.hasContents && resp.contents && lockable.scenarioData) lockable.scenarioData.contents = resp.contents;
        this.gameResult = { success: true, serverResponse: resp };
        this.complete(true);
    }
    lockout() {
        this.gameResult = { success: false, maxAttemptsReached: true };
        this.complete(false);
    }
    hit() {
        hitNow = true;
        this.complete(false);
    }
}
/** The notes reader: its close returns to the container as notes-minigame.js does. */
class NotesMinigame extends MinigameScene {}
class PersonChatMinigame extends MinigameScene {}
class TextFileMinigame extends MinigameScene {}
const SCENES = { container: ContainerMinigame, pin: PinMinigame, notes: NotesMinigame, 'person-chat': PersonChatMinigame, 'text-file': TextFileMinigame };

function startNotes(sprite, text) {
    window.MinigameFramework.startMinigame('notes', null, {
        title: sprite.scenarioData?.name || 'Note', item: sprite, text,
        onComplete: (success) => {
            const ending = window.MinigameFramework.currentMinigame;
            const ownClose = success === true || ending?.closedByPlayer === true;
            const arm = containerReturnArm();
            if (!window.pendingContainerReturn) return;
            const back = window.pendingContainerReturn;
            setTimeout(() => {
                if (window.pendingContainerReturn !== back) return;
                returnToContainerAfterNotes({ reopen: !containerReturnBlocked(arm, ownClose) });
            }, ownClose ? 100 : 0);
        }
    });
}

// ── the game around them ──
let store, serverUnlock, hitNow, knockedOut, modals, answers, confirms;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

function setup() {
    store = {}; serverUnlock = {}; hitNow = false; knockedOut = false; modals = 0; answers = []; confirms = [];
    document.body.innerHTML = '';
    disarmNetworkReturn();
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.pendingContainerReturn = null;
    window.pendingTextFileReturn = null;
    window.pendingPhoneReturn = null;
    window.gameState = { globalVariables: {} };
    window.currentPlayerRoom = 'office';
    window.breakEscapeConfig = { gameId: 7 };
    window.inventory = { items: [] };
    window.player = { x: 0, y: 0 };
    window.npcConversationStateManager = null;
    window.gameAlert = () => {};
    window.expectPanelWithin = () => {};
    window.clearExpectedPanel = () => {};
    window.playUISound = () => {};
    window.addNote = () => ({ read: false });
    window.playerIsKnockedOut = () => knockedOut;
    window.minigameClosedByDamage = () => hitNow;
    window.lastPlayerHitAtWall = () => null;
    window.isInteractionMenuOpen = () => false;
    window.openModalCount = () => modals;
    // gameConfirm: a modal while it is up; it unregisters before it resolves, as ui does
    window.gameConfirmOpen = () => modals > 0;
    window.gameConfirm = (text) => {
        confirms.push(text);
        modals++;
        return new Promise((resolve) => answers.push((yes) => { modals--; resolve(yes); }));
    };
    window.ApiClient = { unlock: async () => ({ success: true }) };
    window.fetch = globalThis.fetch = async (url) => {
        const id = decodeURIComponent(String(url).split('/container/')[1].split('?')[0]);
        const contents = store[id];
        return { ok: !!contents, status: contents ? 200 : 404, statusText: contents ? 'OK' : 'Not Found',
            json: async () => ({ contents: contents || [] }) };
    };
    const listeners = new Map();
    window.eventDispatcher = {
        emit: (n, d) => { [...(listeners.get(n) || [])].forEach(fn => fn(d)); },
        on: (n, fn) => { if (!listeners.has(n)) listeners.set(n, new Set()); listeners.get(n).add(fn); },
        off: (n, fn) => listeners.get(n)?.delete(fn)
    };
    window.MinigameFramework = {
        currentMinigame: null,
        mainGameScene: {},
        startMinigame(type, container, params) {
            if (window.playerIsKnockedOut()) return null;
            if (this.currentMinigame) this.endMinigame(false, null);
            const el = document.createElement('div');
            el.className = 'minigame-container';
            document.body.appendChild(el);
            const m = new SCENES[type](el, params);
            m._sceneType = type;
            this.currentMinigame = m;
            m.init();
            m.start();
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
    window.startContainerMinigame = startContainerMinigame;
    window.handleContainerInteraction = handleContainerInteraction;
    window.handleObjectInteraction = I.handleObjectInteraction;
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    window.startNotesMinigame = startNotes;
}

// ── what the player sees ──
const current = () => window.MinigameFramework.currentMinigame;
const screen = () => current()?._sceneType || 'room';
/** The open container's name and layout ('room' or 'desktop'), or null. */
function openContainer() {
    const m = current();
    if (m?._sceneType !== 'container') return null;
    const layout = m.container.querySelector('.container-minigame.desktop-mode') ? 'desktop' : 'room';
    return { name: m.containerItem.scenarioData.name, layout, item: m.containerItem };
}
function click(name) {
    const img = [...document.querySelectorAll('img.container-content-item')].find(i => i.alt === name);
    assert.ok(img, `${name} is listed in the open container`);
    img.click();
}
function pressX() {
    const x = document.getElementById('minigame-close');
    assert.ok(x, 'an X is on screen');
    x.click();
}
function pressEsc() {
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}
async function answer(yes) {
    assert.equal(answers.length, 1, 'one warning is up');
    answers.shift()(yes);
    await settle();
}

const KEY = () => ({ id: 'spare_key', type: 'key', name: 'Spare Key', takeable: true });
const LOCKED_NOTE = () => ({ id: 'memo', type: 'notes', name: 'Memo', readable: true, text: 'the memo', takeable: false, locked: true, lockType: 'pin' });
const SAFE = () => ({ scenarioData: { id: 'safe1', type: 'safe', name: 'Safe', locked: false }, objectId: 'safe1' });

async function openSafe(contents) {
    store.safe1 = contents;
    const safe = SAFE();
    startContainerMinigame(safe, null, false);
    await settle();
    assert.deepEqual(openContainer() && { name: openContainer().name, layout: openContainer().layout }, { name: 'Safe', layout: 'room' });
    return safe;
}
/** The Safe is open again in its room layout, and the one the player left. */
function assertSafeBack(safe, why) {
    const c = openContainer();
    assert.ok(c, `${why}: a container is open (screen: ${screen()})`);
    assert.equal(c.name, 'Safe', why);
    assert.equal(c.layout, 'room', `${why}: room layout, not a desktop`);
    assert.ok(c.item === safe, `${why}: the same safe`);
}

// ── cases ──
test('a locked note in a safe: the PIN pad\'s X brings the safe back', async () => {
    setup();
    const safe = await openSafe([LOCKED_NOTE(), KEY()]);
    click('Memo');
    assert.equal(screen(), 'pin', 'the PIN pad is up');
    pressX();
    await settle();
    assertSafeBack(safe, 'after the pad was cancelled');
});

test('a locked note in a safe: a pad that locks itself out brings the safe back', async () => {
    setup();
    const safe = await openSafe([LOCKED_NOTE(), KEY()]);
    click('Memo');
    assert.equal(screen(), 'pin');
    current().lockout();
    await settle();
    assertSafeBack(safe, 'after the lockout');
});

const WARNED_NOTE = () => ({ id: 'warned_memo', type: 'notes', name: 'Sealed Memo', readable: true, text: 'sealed', takeable: false,
    interactionWarning: { text: 'Open the sealed memo?', once: false } });
const NOTE = (id, name) => ({ id, type: 'notes', name, readable: true, text: `${name} text`, takeable: false });
const FILE = (id, name, extra = {}) => ({ id, type: 'text_file', name, text: `${name} text`, takeable: false, ...extra });

test('a warned note in a safe: Cancel at the warning brings the safe back', async () => {
    setup();
    const safe = await openSafe([WARNED_NOTE(), KEY()]);
    click('Sealed Memo');
    assert.equal(confirms.length, 1, 'the warning is asked');
    assert.equal(screen(), 'room', 'the safe closed under the warning');
    await answer(false);
    assertSafeBack(safe, 'after the warning was declined');
});

test('a warned note in a safe whose notes page: Cancel at the warning brings the safe back', async () => {
    setup();
    const safe = await openSafe([NOTE('n_a', 'Rota'), WARNED_NOTE(), NOTE('n_b', 'Minutes')]);
    click('Sealed Memo');
    assert.equal(confirms.length, 1);
    await answer(false);
    assertSafeBack(safe, 'after the warning was declined');
});

test('a warned text file in a safe whose files page: Cancel at the warning brings the safe back', async () => {
    setup();
    const safe = await openSafe([FILE('f_a', 'Log A'), FILE('f_w', 'Payroll', { interactionWarning: { text: 'Open payroll?', once: false } }), FILE('f_b', 'Log B')]);
    click('Payroll');
    await settle();
    assert.equal(confirms.length, 1, 'the warning is asked');
    await answer(false);
    assertSafeBack(safe, 'after the warning was declined');
});

test('a locked note in a safe: the right PIN opens the note, and its X brings the safe back', async () => {
    setup();
    const safe = await openSafe([LOCKED_NOTE(), KEY()]);
    click('Memo');
    current().correct();
    await settle();
    assert.equal(screen(), 'notes', 'the note opened after its PIN');
    assert.equal(current().params.item.scenarioData.name, 'Memo');
    pressX();
    await sleep(150);
    assertSafeBack(safe, 'after the note was closed');
});

const LOCKED_CASE = () => ({ id: 'case1', type: 'briefcase', name: 'Briefcase', locked: true, lockType: 'pin', hasContents: true });
const CASE_CONTENTS = () => [NOTE('c_a', 'Contract'), NOTE('c_b', 'Receipt')];

for (const how of ['X', 'Esc']) {
    test(`a briefcase in a safe: right PIN, ${how} goes back to the safe, ${how} again to the room`, async () => {
        setup();
        const safe = await openSafe([LOCKED_CASE(), KEY()]);
        const inside = CASE_CONTENTS();
        serverUnlock.case1 = { hasContents: true, contents: inside };
        store.case1 = inside;
        click('Briefcase');
        assert.equal(screen(), 'pin');
        current().correct();
        await sleep(650); // the container opens 500 ms after its unlock
        assert.deepEqual({ name: openContainer()?.name, layout: openContainer()?.layout }, { name: 'Briefcase', layout: 'room' });
        how === 'X' ? pressX() : pressEsc();
        await settle();
        assertSafeBack(safe, `after the briefcase's ${how}`);
        how === 'X' ? pressX() : pressEsc();
        await sleep(150);
        assert.equal(screen(), 'room', `the safe's ${how} goes to the room`);
    });
}

test('a hit while the PIN pad is up: nothing reopens', async () => {
    setup();
    await openSafe([LOCKED_NOTE(), KEY()]);
    click('Memo');
    current().hit();
    hitNow = false;
    await sleep(150);
    assert.equal(screen(), 'room');
});

test('a conversation that displaces the PIN pad: closing it leaves the player in the room', async () => {
    setup();
    await openSafe([LOCKED_NOTE(), KEY()]);
    click('Memo');
    window.MinigameFramework.startMinigame('person-chat', null, { title: 'Sam', npcId: 'sam' });
    assert.equal(screen(), 'person-chat');
    pressX();
    await sleep(150);
    assert.equal(screen(), 'room');
});

test('a knockout while the PIN pad is up: nothing reopens, then or after', async () => {
    setup();
    await openSafe([LOCKED_NOTE(), KEY()]);
    click('Memo');
    knockedOut = true;
    current().complete(false);
    await settle();
    knockedOut = false;
    await sleep(150);
    assert.equal(screen(), 'room');
});

for (const how of ['hit', 'chat']) {
    test(`a return given up (${how}) is not spent by an unrelated note read later`, async () => {
        setup();
        await openSafe([LOCKED_NOTE(), KEY()]);
        click('Memo');
        if (how === 'hit') { current().hit(); hitNow = false; } else {
            window.MinigameFramework.startMinigame('person-chat', null, { title: 'Sam', npcId: 'sam' });
            pressX();
        }
        await sleep(50);
        assert.equal(screen(), 'room');
        I.handleObjectInteraction({ scenarioData: { id: 'poster', type: 'notes', name: 'Poster', readable: true, text: 'a poster' }, objectId: 'poster' });
        assert.equal(screen(), 'notes', 'the poster opened');
        pressX();
        await sleep(150);
        assert.equal(screen(), 'room', 'the safe does not come back with the poster');
    });
}

test('an armed return keeps nothing in localStorage or sessionStorage (a reload starts in the room)', async () => {
    setup();
    await openSafe([LOCKED_NOTE(), KEY()]);
    click('Memo');
    assert.equal(screen(), 'pin');
    assert.equal(window.localStorage.length, 0);
    assert.equal(window.sessionStorage.length, 0);
    pressX();
    await settle();
    assert.equal(window.localStorage.length, 0);
    assert.equal(window.sessionStorage.length, 0);
});

test('the safe\'s own X and Esc go to the room, also after a return', async () => {
    setup();
    await openSafe([LOCKED_NOTE(), KEY()]);
    pressEsc();
    await sleep(150);
    assert.equal(screen(), 'room', 'Esc on the safe');
    const safe = await openSafe([LOCKED_NOTE(), KEY()]);
    click('Memo');
    pressX();
    await settle();
    assertSafeBack(safe, 'after the pad was cancelled');
    pressX();
    await sleep(150);
    assert.equal(screen(), 'room', 'X on the returned safe');
});

// ── an unlocked briefcase: opened after a server verify, which may answer late, or say no ──
const OPEN_CASE = () => ({ id: 'case2', type: 'briefcase', name: 'Old Case', locked: false, hasContents: true });
function deferUnlock() {
    const d = {};
    window.ApiClient = { unlock: () => new Promise((resolve) => { d.resolve = resolve; }) };
    return d;
}

test('an unlocked briefcase in a safe opens after its verify, and its X goes back to the safe', async () => {
    setup();
    const safe = await openSafe([OPEN_CASE(), KEY()]);
    store.case2 = CASE_CONTENTS();
    const unlock = deferUnlock();
    click('Old Case');
    await settle();
    assert.equal(screen(), 'room', 'nothing is open while the server answers');
    unlock.resolve({ success: true, hasContents: true, contents: store.case2 });
    await sleep(650);
    assert.equal(openContainer()?.name, 'Old Case');
    pressX();
    await settle();
    assertSafeBack(safe, 'after the briefcase was closed');
});

test('a refused verify brings the safe back; a second, late settle changes nothing', async () => {
    setup();
    const handed = [];
    window.handleObjectInteraction = (s) => { handed.push(s); I.handleObjectInteraction(s); };
    const safe = await openSafe([OPEN_CASE(), KEY()]);
    const unlock = deferUnlock();
    click('Old Case');
    await sleep(100);
    unlock.resolve({ success: false });
    await settle();
    assertSafeBack(safe, 'after the refusal');
    const shown = current();
    handed[0].onOpenSettled?.();
    await sleep(50);
    assert.ok(current() === shown, 'the same safe window, not a second one');
    pressX();
    await settle();
    handed[0].onOpenSettled?.();
    await sleep(50);
    assert.equal(screen(), 'room', 'a settle after the player left the safe reopens nothing');
});

for (const how of ['chat', 'knocked out']) {
    test(`a refused verify while ${how === 'chat' ? 'a conversation is open' : 'knocked out'}: nothing reopens`, async () => {
        setup();
        await openSafe([OPEN_CASE(), KEY()]);
        const unlock = deferUnlock();
        click('Old Case');
        await sleep(100);
        if (how === 'chat') window.MinigameFramework.startMinigame('person-chat', null, { title: 'Sam', npcId: 'sam' });
        else knockedOut = true;
        unlock.resolve({ success: false });
        await settle();
        if (how === 'chat') {
            assert.equal(screen(), 'person-chat', 'the conversation stays');
            pressX();
        } else {
            assert.equal(screen(), 'room');
            knockedOut = false;
        }
        await sleep(150);
        assert.equal(screen(), 'room');
    });
}

test('a key the server refuses on a briefcase in a safe: the safe is back at once', async () => {
    setup();
    const safe = await openSafe([{ ...OPEN_CASE(), locked: true, lockType: 'key' }, KEY()]);
    window.inventory.items = [{ scenarioData: KEY(), name: 'key', objectId: 'k1' }];
    const unlock = deferUnlock();
    click('Old Case');
    assert.equal(screen(), 'pin', 'the lock screen is up');
    current().correct();
    await settle();
    assert.equal(screen(), 'room', 'nothing is open while the server answers');
    unlock.resolve({ success: false, refused: true });
    await sleep(50);
    assertSafeBack(safe, 'after the refusal');
});

for (const walked of [false, true]) {
    test(`a server that never answers, the player ${walked ? 'has walked off: nothing springs open' : 'still there: the safe is back'}`, async () => {
        const realSet = globalThis.setTimeout;
        globalThis.setTimeout = (fn, ms, ...a) => realSet(fn, ms === 15000 ? 100 : ms, ...a);
        try {
            setup();
            const safe = await openSafe([OPEN_CASE(), KEY()]);
            deferUnlock();
            click('Old Case');
            await sleep(30);
            assert.equal(screen(), 'room', 'nothing is open while the server is asked');
            if (walked) window.player.x += 200;
            await sleep(250);
            if (walked) {
                assert.equal(screen(), 'room');
                assert.equal(window.pendingContainerReturn, null, 'the return is given up');
            } else assertSafeBack(safe, 'after the open was given up');
        } finally { globalThis.setTimeout = realSet; }
    });
}

test('a key the server refuses once the player has walked off: nothing springs open', async () => {
    setup();
    await openSafe([{ ...OPEN_CASE(), locked: true, lockType: 'key' }, KEY()]);
    window.inventory.items = [{ scenarioData: KEY(), name: 'key', objectId: 'k1' }];
    const unlock = deferUnlock();
    click('Old Case');
    current().correct();
    await settle();
    window.player.y += 200;
    unlock.resolve({ success: false, refused: true });
    await sleep(50);
    assert.equal(screen(), 'room');
});

test('a cancelled card reader on a locked note brings the safe back', async () => {
    setup();
    const safe = await openSafe([LOCKED_NOTE(), KEY()]);
    window.handleObjectInteraction = (s) => window.MinigameFramework.startMinigame('pin', null, { title: 'Reader', rfidLockTarget: s });
    click('Memo');
    assert.equal(screen(), 'pin');
    pressX();
    await settle();
    assertSafeBack(safe, 'after the reader was cancelled');
});

for (const [what, scenario, extra] of [
    ['a folder opened from a PC desktop', {}, { desktopBack: { scenarioData: { id: 'pc1', type: 'pc', name: 'Reception PC' }, objectId: 'pc1' } }],
    ['a folder under a PC sign-in', { sourcePcId: 'pc1' }, {}]
]) {
    test(`${what}: a cancelled PIN pad does as it did before, no room return`, async () => {
        setup();
        store.folder1 = [LOCKED_NOTE(), KEY()];
        const folder = { scenarioData: { id: 'folder1', type: 'safe', name: 'Folder', locked: false }, objectId: 'folder1', ...scenario };
        startContainerMinigame(folder, null, false, null, null, extra);
        await settle();
        assert.equal(openContainer()?.name, 'Folder');
        click('Memo');
        assert.equal(screen(), 'pin');
        pressX();
        await sleep(100);
        assert.equal(screen(), 'room');
    });
}
