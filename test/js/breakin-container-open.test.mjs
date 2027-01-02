/**
 * Topic clues (live play 3, A): a suspect's unspent break-in opens the container screen with the
 * "Look for:" picker whatever the object holds: by a click, through handleContainerInteraction,
 * and after a lock opens. "This container is empty." is not shown while the picker is up. A spent
 * break-in with nothing in it says "Nothing more in <name>." (or its emptyText). An object that is
 * not a break-in, and a case with no topicClues, still says "<name> is empty." as before.
 * Real container-minigame.js, interactions.js, unlock-system.js and breakin-picker.js.
 * Run: node test/js/breakin-container-open.test.mjs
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
const engineDir = process.env.BREAKIN_OPEN_ENGINE_DIR || '';
const dir = mkdtempSync(join(tmpdir(), 'breakin-container-open-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
// An engine file from BREAKIN_OPEN_ENGINE_DIR when it holds one, else this tree's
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
    'systems/forced-minigame-guard.js', 'systems/consumables.js',
    'minigames/helpers/breakin-picker.js', 'minigames/helpers/choice-kinds.js', 'minigames/helpers/choice-gate.js', 'minigames/helpers/influence-view.js',
    'systems/deduction-strings.js', 'systems/deduction-runtime.js', 'systems/body-search.js', 'systems/social-deduction.js',
    'systems/player-idle.js', 'systems/global-writer.js', 'systems/social-intel.js',
    'ui/casebook-peek.js', 'ui/modal-stack.js', 'ui/casebook-button.js']) copy(rel);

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
const unlockSystem = await import(at('unlock-system.mjs'));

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
let alerts = [];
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
    window.gameAlert = (text) => { alerts.push(text); };
    alerts = [];
    window.gameScenario = {};
    window.deductionRuntime = undefined;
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
    window.openLoginDesktopForTest = unlockSystem.openLoginDesktop;
    window.startContainerMinigame = startContainerMinigame;
    window.handleContainerInteraction = handleContainerInteraction;
    window.handleObjectInteraction = I.handleObjectInteraction;
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    window.startNotesMinigame = startNotes;
}

// ── what the player sees ──
const current = () => window.MinigameFramework.currentMinigame;
const screen = () => current()?._sceneType || 'room';
const picker = () => document.querySelector('.breakin-picker');
const emptyLine = () => document.querySelector('.empty-contents');

/** A topic-clue case whose break-ins are Ash's bag (used or not) and Bram's locker. */
function topicCase({ ashUsed = false } = {}) {
    const view = { breakIns: { ash: { object: 'ash_bag', name: "Ash's bag", used: ashUsed }, bram: { object: 'bram_locker', name: "Bram's locker" } } };
    window.deductionRuntime = { topicClues: () => view, breakIn: async () => ({ ok: true }) };
    window.gameScenario = { social: { deduction: { topicClues: view } } };
    store.ash_bag = []; store.bram_locker = []; // GET /container: both hold nothing
    return view;
}
const BAG = (extra = {}) => ({ scenarioData: { id: 'ash_bag', type: 'bag', name: "Ash's bag", takeable: false, locked: false, contents: [], ...extra }, objectId: 'ash_bag' });
const LOCKER = () => ({ scenarioData: { id: 'bram_locker', type: 'safe', name: "Bram's locker", takeable: false, locked: true, lockType: 'key', hasContents: true }, objectId: 'bram_locker' });
const pickerUp = async () => { for (let i = 0; i < 20 && !picker(); i++) await settle(); };

test('an unspent break-in with nothing in it opens the container with the picker (handleContainerInteraction)', async () => {
    setup();
    topicCase();
    handleContainerInteraction(BAG());
    await pickerUp();
    assert.equal(screen(), 'container', 'the container screen is up');
    assert.deepEqual(alerts, [], 'no "is empty" toast');
    assert.ok(picker(), 'the Look for: picker is up');
    assert.match(picker().textContent, /Look for:/);
    assert.equal(emptyLine(), null, 'no "This container is empty." under the picker');
});

test('Leave it closes the picker; the empty line then shows', async () => {
    setup();
    topicCase();
    handleContainerInteraction(BAG());
    await pickerUp();
    const leave = [...picker().querySelectorAll('button')].find((b) => /Leave it/.test(b.textContent));
    leave.click();
    await settle();
    assert.equal(picker(), null);
    assert.ok(emptyLine(), 'the empty line is back once the picker is gone');
});

test('a click on the unlocked bag goes through the server and opens the picker', async () => {
    setup();
    topicCase();
    I.handleObjectInteraction(BAG());
    await sleep(650);
    await pickerUp();
    assert.equal(screen(), 'container');
    assert.ok(picker(), 'the picker is up after a click');
    assert.deepEqual(alerts.filter((a) => /empty/.test(a)), []);
});

test('a locked break-in with stripped contents opens with the picker once its lock opens', async () => {
    setup();
    topicCase();
    const locker = LOCKER();
    window.unlockTarget(locker, 'item', null, { success: true }, { method: 'lockpick' });
    await sleep(650);
    await pickerUp();
    assert.equal(screen(), 'container', 'the locker opened after the pick');
    assert.ok(picker(), 'the picker is up');
});

test('a spent break-in with nothing in it says "Nothing more in"', async () => {
    setup();
    topicCase({ ashUsed: true });
    handleContainerInteraction(BAG());
    await settle();
    assert.equal(screen(), 'room');
    assert.deepEqual(alerts, ["Nothing more in Ash's bag."]);
    alerts.length = 0;
    handleContainerInteraction(BAG({ emptyText: 'Only lint now.' }));
    assert.deepEqual(alerts, ['Only lint now.']);
});

test('not a break-in, or no topicClues: "is empty" as before', async () => {
    setup();
    topicCase();
    handleContainerInteraction({ scenarioData: { id: 'other_bin', type: 'bin1', name: 'Bin', contents: [] }, objectId: 'other_bin' });
    assert.deepEqual(alerts, ['Bin is empty.']);
    setup();
    handleContainerInteraction(BAG());
    assert.equal(screen(), 'room');
    assert.deepEqual(alerts, ["Ash's bag is empty."]);
    setup();
    const locker = LOCKER();
    window.unlockTarget(locker, 'item', null, { success: true }, { method: 'lockpick' });
    await sleep(650);
    assert.equal(screen(), 'room', 'a stripped empty locker in a case with no topicClues opens nothing, as before');
});

test('F: Leave it spends nothing; after taking the thing out, the next open offers the picker again', async () => {
    setup();
    topicCase();
    const note = { id: 'eve_note', type: 'notes', name: 'Shopping list', readable: false, takeable: true };
    store.ash_bag = [note];
    const bag = BAG({ contents: [note] });
    handleContainerInteraction(bag);
    await pickerUp();
    assert.ok(picker(), 'the picker is up with something inside');
    [...picker().querySelectorAll('button')].find((b) => /Leave it/.test(b.textContent)).click();
    await settle();
    // take the one thing out, then close
    const img = [...document.querySelectorAll('img.container-content-item')].find((i) => i.alt === 'Shopping list');
    assert.ok(img, 'the note is listed');
    img.click();
    await settle();
    bag.scenarioData.contents = [];
    store.ash_bag = [];
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    alerts.length = 0;
    handleContainerInteraction(bag);
    await pickerUp();
    assert.equal(screen(), 'container', 'the emptied bag still opens');
    assert.ok(picker(), 'the picker is back: Leave it spent nothing');
    assert.match(picker().textContent, /Ash's bag\. You have time to look for one thing\./);
    assert.deepEqual(alerts.filter((a) => /empty|Nothing more/.test(a)), []);
});

test('a break-in that opens as a sign-in desktop (Cole\'s computer) has the picker, at the top of the screen', async () => {
    setup();
    const view = topicCase();
    view.breakIns.cole = { object: 'cole_pc', name: "Cole's computer" };
    store.cole_pc = [];
    const sprite = { scenarioData: { id: 'cole_pc', type: 'pc', name: "Cole's computer", takeable: false, locked: true, lockType: 'login' }, objectId: 'cole_pc' };
    window.openLoginDesktopForTest(sprite);
    await pickerUp();
    assert.equal(screen(), 'container');
    assert.ok(document.querySelector('.desktop-mode'), 'it is a desktop');
    assert.ok(picker(), 'the Look for: picker is up');
    assert.match(picker().textContent, /Cole's computer\. You have time to look for one thing\./);
    assert.ok(picker().closest('.desktop-mode'), 'on the desktop itself');
    assert.equal(picker().parentElement.firstElementChild, picker());
});

// ── the find, shown in the window: real runtime, picker and container ──
const RT = await import(at('systems/deduction-runtime.js'));

/** Ash's bag holding `contents`, the real breakIn over a stubbed POST that answers with `reply`. */
let cases = 0;
async function findCase({ reply, contents = [] } = {}) {
    setup();
    const id = `ash${cases += 1}`; // the picker remembers a spent suspect for the whole page
    const view = { asked: [], openers: {}, breakIns: { [id]: { object: 'ash_bag', name: "Ash's bag", used: false } } };
    window.gameScenario = { social: { people: [{ id, name: 'Ash' }], intelFacts: {}, deduction: {
        suspects: [id], clues: { bells: { label: 'Drowned bells', icon: 'bell' } }, topicClues: view } } };
    window.addEventListener = window.addEventListener || (() => {});
    store.ash_bag = contents;
    const sent = [];
    const api = { post: (route) => route.endsWith('breakin') ? new Promise((resolve) => sent.push(resolve)) : Promise.resolve({}) };
    window.deductionRuntime = RT.installDeductionRuntime({ scenario: window.gameScenario, dispatcher: window.eventDispatcher, api });
    handleContainerInteraction(BAG({ contents }));
    await pickerUp();
    const choose = async () => {
        picker().querySelector('button[data-topic="belongings"]').click();
        for (let i = 0; i < 20 && !sent.length; i++) await settle();
        assert.equal(sent.length, 1, 'the break-in was posted');
    };
    const answer = async (body = reply) => { sent[0](body); await settle(20); };
    return { choose, answer };
}
const FOUND = { found: true, facts: { tc_ash_belongings_0: { deduction: { clue: 'bells' } } } };
const found = () => document.querySelector('.breakin-found');
const section = () => document.querySelector('.container-contents-section');

test('a find is shown in the window: icon, heading, line; no empty line and no second toast', async () => {
    const t = await findCase({ reply: FOUND });
    await t.choose();
    await t.answer();
    assert.equal(picker(), null);
    assert.ok(found(), 'the find is in the window');
    assert.equal(found().querySelector('.breakin-found-heading').textContent, 'You found something');
    assert.equal(found().querySelector('.breakin-found-line').textContent, 'Ash: Drowned bells.');
    assert.match(found().querySelector('img').getAttribute('src'), /icons\/deduction\/bell\.png$/);
    assert.equal(emptyLine(), null);
    assert.equal(section().hidden, true, 'no contents to show');
    assert.deepEqual(alerts, [], 'the toast does not repeat it');
    window.deductionRuntime.uninstall();
});

test('a find in a bag that also holds an item: both show; taking it leaves no empty line', async () => {
    const note = { id: 'eve_note', type: 'notes', name: 'Shopping list', readable: false, takeable: true };
    const t = await findCase({ reply: FOUND, contents: [note] });
    await t.choose();
    await t.answer();
    assert.ok(found());
    assert.equal(section().hidden, false);
    const img = [...document.querySelectorAll('img.container-content-item')].find((i) => i.alt === 'Shopping list');
    assert.ok(img, 'the note is listed');
    img.click();
    await settle(20);
    assert.equal(emptyLine(), null, 'never "empty" after a find');
    assert.equal(section().hidden, true);
    window.deductionRuntime.uninstall();
});

test('a refused answer says nothing was found', async () => {
    const t = await findCase({ reply: { found: false, reason: 'nothing_new' } });
    await t.choose();
    await t.answer();
    assert.equal(found(), null);
    assert.ok(picker(), 'the picker stays, with its nudge');
    assert.match(picker().textContent, /Nothing here you don't already know\./);
    assert.deepEqual(alerts, []);
    window.deductionRuntime.uninstall();
});

test('window closed before the answer: the toast speaks as before', async () => {
    const t = await findCase({ reply: FOUND });
    await t.choose();
    window.MinigameFramework.endMinigame(false, null);
    await t.answer();
    assert.equal(found(), null);
    assert.equal(alerts.length, 1);
    assert.match(alerts[0], /Ash's bag/);
    window.deductionRuntime.uninstall();
});

// The layout itself is checked in pictures; this keeps the short-screen rule from being dropped
test('a short screen lays the picker out two by two', () => {
    const css = readFileSync(join(js, '../css/container-minigame.css'), 'utf8');
    assert.match(css, /@media \(max-height: 500px\) \{\s*\.breakin-picker \.breakin-choices \{ display: grid; grid-template-columns: 1fr 1fr; \}/);
});
