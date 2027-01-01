/**
 * A container item that is locked, or behind an unanswered interactionWarning, reads (onRead or
 * onPickup setVariable, item_picked_up) when it opens, not at the click that was cancelled.
 * Real utils/read-action.js, container-minigame.js, interactions.js and unlock-system.js.
 * Run: node test/js/container-read-waits.test.mjs
 */
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'container-read-waits-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const real = (rel) => readFileSync(join(js, rel), 'utf8');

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

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const at = (rel) => pathToFileURL(join(dir, rel)).href;
const R = await import(at('utils/read-action.js'));
const { ContainerMinigame } = await import(at('minigames/container/container-minigame.js'));

// ── interactions.js, its imports stubbed; read-action is the same module the container uses ──
const interactionStubs = {
    '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
    '../core/rooms.js': 'export const rooms={};',
    '../core/player.js': 'export function facePlayerToward(){}',
    './unlock-system.js': 'export function handleUnlock(s){ (globalThis.__unlocks ||= []).push(s); }',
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
const interact = I.handleObjectInteraction;

// ── unlock-system.js, the same way ──
const unlockStubs = {
    '../utils/constants.js': 'export const DOOR_ALIGN_OVERLAP = 64;',
    '../core/rooms.js': 'export const rooms = {};',
    './doors.js': 'export function unlockDoor() {}',
    './minigame-starters.js': 'export function startLockpickingMinigame() {} export function startKeySelectionMinigame() {} export function startPinMinigame() {} export function startPasswordMinigame() {} export function startRansomwareDisplayMinigame() {} export function startBackupRecoveryMinigame() {} export function startInfusionPumpMinigame() {}',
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
const U = await import(at('unlock-system.mjs'));

// ── shared setup ──
let events, handed, confirms, answer;
const tick = () => new Promise(r => setTimeout(r, 10));
const opening = () => new Promise(r => setTimeout(r, 600)); // containerOpenDelayMs
function setup({ globals = {} } = {}) {
    events = []; handed = []; confirms = []; answer = true;
    globalThis.__unlocks = [];
    document.body.innerHTML = '<div id="mg"></div>';
    window.gameState = { globalVariables: { ...globals } };
    window.eventDispatcher = { emit: (name, data) => events.push([name, data]) };
    window.npcConversationStateManager = null;
    window.gameAlert = () => {};
    window.expectPanelWithin = () => {};
    window.clearExpectedPanel = () => {};
    window.playUISound = () => {};
    window.inventory = { items: [] };
    window.player = { x: 0, y: 0 };
    window.breakEscapeConfig = {};
    window.pendingContainerReturn = null;
    window.MinigameFramework = { currentMinigame: null, mainGameScene: {}, startMinigame: () => {} };
    window.gameConfirm = (text) => { confirms.push(text); return Promise.resolve(answer); };
    window.gameConfirmOpen = () => false;
    window.addNote = () => ({ read: false });
    window.startNotesMinigame = () => {};
    window.handleObjectInteraction = (sprite) => handed.push(sprite);
    window.handleContainerInteraction = () => {};
}
const SAFE = () => ({ scenarioData: { id: 'safe1', type: 'safe', name: 'Safe', locked: false } });
function container() {
    const mg = new ContainerMinigame(document.getElementById('mg'), {
        title: 'Safe', containerItem: SAFE(), contents: [], isTakeable: false });
    mg.complete = () => {};
    return mg;
}
const item = (extra = {}) => ({ type: 'notes', id: 'n1', name: 'Memo', readable: true, text: 'x', takeable: false,
    onRead: { setVariable: { probe: true } }, ...extra });
const value = () => window.gameState.globalVariables.probe;
const picked = () => events.filter(([n]) => n.startsWith('item_picked_up:')).length;
const changes = () => events.filter(([n]) => n === 'global_variable_changed:probe').length;

// ── the helper ──
test('applySetVariables writes every key before announcing, and skips a key a listener changed', () => {
    setup();
    const seen = [];
    window.eventDispatcher = { emit: (name) => {
        seen.push([name, { ...window.gameState.globalVariables }]);
        if (name === 'global_variable_changed:a') window.gameState.globalVariables.b = 'other';
    } };
    assert.equal(R.applySetVariables({ a: 1, b: 2 }), true);
    assert.deepEqual(seen, [['global_variable_changed:a', { a: 1, b: 2 }]]);
    assert.equal(R.applySetVariables(null), false);
});

test('readSetVariables takes onPickup only as a fallback', () => {
    const only = { onPickup: { setVariable: { p: 1 } } };
    assert.deepEqual(R.readSetVariables(only), { p: 1 });
    assert.equal(R.readSetVariables(only, { pickupFallback: false }), null);
});

test('readWaitsForOpen: locked, unanswered warning, warning with no id', () => {
    setup({ globals: { iw_w_1_answered: true } });
    assert.equal(R.readWaitsForOpen(item()), false);
    assert.equal(R.readWaitsForOpen(item({ locked: true })), true);
    assert.equal(R.readWaitsForOpen(item({ interactionWarning: { text: 't' } })), true);
    assert.equal(R.readWaitsForOpen(item({ id: 'w-1', interactionWarning: { text: 't' } })), false);
    assert.equal(R.readWaitsForOpen(item({ id: undefined, interactionWarning: { text: 't' } })), true);
});

test('interactionWarningKey agrees with the key interactions.js records', async () => {
    for (const sprite of [
        { objectId: 'o', scenarioData: { id: 'a b-c.1', interactionWarning: { text: 't' } } },
        { objectId: 'temp_1', scenarioData: { name: 'No Id', interactionWarning: { text: 't' } } },
        { scenarioData: { name: 'Only Name', interactionWarning: { text: 't' } } },
    ]) {
        setup();
        answer = false;
        I.maybeInteractionWarning(sprite);
        await tick();
        assert.deepEqual(Object.keys(window.gameState.globalVariables), [R.interactionWarningKey(sprite)]);
    }
});

test('firePendingRead runs once', () => {
    let n = 0;
    const sprite = {};
    R.setPendingRead(sprite, () => { n++; });
    assert.equal(R.firePendingRead(sprite), true);
    assert.equal(R.firePendingRead(sprite), false);
    assert.equal(n, 1);
});

// ── the container ──
test('an unlocked item reads at the click', () => {
    setup();
    container().handleInteractiveItem(item(), null);
    assert.equal(value(), true);
    assert.equal(picked(), 1);
    assert.equal(handed.length, 1);
    assert.ok(!handed[0]._pendingRead);
});

for (const [label, extra] of [['locked', { locked: true, lockType: 'pin' }], ['warned', { interactionWarning: { text: 't' } }]]) {
    for (const type of ['notes', 'generic']) {
        test(`a ${label} ${type} item reads nothing at the click; its sprite carries the read`, () => {
            setup();
            const it = item({ ...extra, type, ...(type === 'generic' ? { minigameId: 'x' } : {}) });
            container().handleInteractiveItem(it, null);
            assert.equal(value(), undefined);
            assert.equal(picked(), 0);
            assert.equal(typeof handed[0]._pendingRead, 'function');
        });
    }
}

test('a warning already answered reads at the click', () => {
    setup({ globals: { iw_n1_answered: true } });
    container().handleInteractiveItem(item({ interactionWarning: { text: 't' } }), null);
    assert.equal(value(), true);
    assert.equal(picked(), 1);
});

test('a takeable item taken past a warning reads at once', async () => {
    setup();
    const mg = container();
    let took = 0;
    mg.takeItem = async () => { took++; return true; };
    mg.handleInteractiveItem(item({ type: 'generic', takeable: true, interactionWarning: { text: 't' } }), null);
    await tick();
    assert.equal(took, 1);
    assert.equal(value(), true);
    assert.equal(changes(), 1);
});

// ── interactions.js ──
test('Decline reads nothing; a later Proceed reads once', async () => {
    setup();
    window.handleObjectInteraction = interact;
    const it = item({ interactionWarning: { text: 't', once: false } });
    answer = false;
    container().handleInteractiveItem(it, null);
    await tick();
    assert.equal(confirms.length, 1);
    assert.equal(value(), undefined);
    answer = true;
    container().handleInteractiveItem(it, null);
    await tick();
    assert.equal(confirms.length, 2);
    assert.equal(value(), true);
    assert.equal(changes(), 1);
    assert.equal(picked(), 1);
});

test('a warned item with no id reads on Proceed, not on Decline', async () => {
    setup();
    window.handleObjectInteraction = interact;
    const it = item({ id: undefined, interactionWarning: { text: 't', once: false } });
    answer = false;
    container().handleInteractiveItem(it, null);
    await tick();
    assert.equal(value(), undefined);
    answer = true;
    container().handleInteractiveItem(it, null);
    await tick();
    assert.equal(confirms.length, 2);
    assert.equal(value(), true);
    assert.equal(changes(), 1);
});

test('a warned triggerOnInteract item reads when its actions fire, not when requiresItem refuses', async () => {
    const extra = { type: 'generic', minigameId: 'x', interactionWarning: { text: 't' }, triggerOnInteract: [{}] };
    setup();
    window.handleObjectInteraction = interact;
    container().handleInteractiveItem(item({ ...extra, requiresItem: 'kit' }), null);
    await tick();
    assert.equal(confirms.length, 1);
    assert.equal(value(), undefined);
    setup();
    window.handleObjectInteraction = interact;
    container().handleInteractiveItem(item(extra), null);
    await tick();
    assert.equal(value(), true);
    assert.equal(changes(), 1);
});

test('a warned, unlocked container is read by its open, not by interactions.js', async () => {
    setup();
    window.handleObjectInteraction = interact;
    container().handleInteractiveItem(item({ type: 'briefcase', contents: [{ id: 'x' }], interactionWarning: { text: 't' } }), null);
    await tick();
    assert.equal(globalThis.__unlocks.length, 1);
    assert.equal(value(), undefined, 'the server has not said yes yet');
    U.unlockTarget(globalThis.__unlocks[0], 'item', null, {});
    await opening();
    assert.equal(value(), true);
});

test('a warned login item reads at the click', () => {
    setup();
    container().handleInteractiveItem(item({ type: 'pc', locked: true, lockType: 'login', interactionWarning: { text: 't' } }), null);
    assert.equal(value(), true);
});

test('click, PIN pad, the real unlockTarget, click again: one read, at the second click', () => {
    setup();
    window.handleObjectInteraction = interact;
    const it = item({ locked: true, lockType: 'pin' });
    container().handleInteractiveItem(it, null);
    U.unlockTarget(globalThis.__unlocks[0], 'item', null, {});
    assert.equal(it.locked, false, 'the container entry itself is unlocked');
    assert.equal(value(), undefined);
    container().handleInteractiveItem(it, null);
    assert.equal(value(), true);
    assert.equal(changes(), 1);
});

test('a warned item opened by an early type branch (a panel) reads on Proceed', async () => {
    setup();
    window.handleObjectInteraction = interact;
    window.startPatchPanelMinigame = () => {};
    container().handleInteractiveItem(item({ type: 'generic', minigameId: 'x', panelPorts: [], interactionWarning: { text: 't' } }), null);
    await tick();
    assert.equal(value(), true);
    assert.equal(changes(), 1);
});

test('a locked item, or one behind the stage gate, is not read by interactions.js', () => {
    for (const extra of [{ locked: true, lockType: 'pin' }, { minigameData: { requiresGlobal: 'not_set' } }]) {
        setup();
        let n = 0;
        const sprite = { objectId: 't', name: 'notes', scenarioData: item(extra) };
        R.setPendingRead(sprite, () => { n++; });
        interact(sprite);
        assert.equal(n, 0, JSON.stringify(extra));
    }
});

test('a cancelled lock leaves the read for the next click', () => {
    setup();
    window.handleObjectInteraction = interact;
    const it = item({ locked: true, lockType: 'pin' });
    container().handleInteractiveItem(it, null);
    assert.equal(globalThis.__unlocks.length, 1);
    assert.equal(value(), undefined);
    container().handleInteractiveItem(it, null); // reopened: still locked
    assert.equal(value(), undefined);
    it.locked = false; // the PIN was entered
    container().handleInteractiveItem(it, null);
    assert.equal(value(), true);
    assert.equal(changes(), 1);
});

// ── unlock-system.js ──
function pending(extra) {
    const sprite = { scenarioData: { id: 'box', type: 'safe', name: 'Box', locked: true, lockType: 'pin', ...extra } };
    sprite.fired = 0;
    R.setPendingRead(sprite, () => { sprite.fired++; });
    return sprite;
}

test('unlockTarget reads a container as its screen opens, not before and not on a late yes', async () => {
    setup();
    const open = pending({ contents: [{ id: 'x' }] });
    U.unlockTarget(open, 'item', null, {});
    assert.equal(open.fired, 0);
    const late = pending({ contents: [{ id: 'x' }] });
    U.unlockTarget(late, 'item', null, {}, { autoOpen: false });
    await opening();
    assert.equal(open.fired, 1);
    assert.equal(late.fired, 0);
});

test('a dispense counts as the open; no container screen means no read', async () => {
    setup();
    const printer = pending({ contents: [{ id: 'x' }], dispenses: true });
    U.unlockTarget(printer, 'item', null, {});
    window.handleContainerInteraction = undefined;
    const none = pending({ contents: [{ id: 'x' }] });
    U.unlockTarget(none, 'item', null, {});
    await opening();
    assert.equal(printer.fired, 1);
    assert.equal(none.fired, 0);
});

test('unlockTarget reads a log terminal only once its log is up', async () => {
    setup();
    window.openOpsLogTerminal = () => { window.MinigameFramework.currentMinigame = {}; return true; };
    const t = pending({ type: 'ops_log_terminal' });
    U.unlockTarget(t, 'item', null, {});
    assert.equal(t.fired, 0);
    await opening();
    assert.equal(t.fired, 1);
    setup();
    window.openOpsLogTerminal = () => false;
    const refused = pending({ type: 'ops_log_terminal' });
    U.unlockTarget(refused, 'item', null, {});
    await opening();
    assert.equal(refused.fired, 0);
});

test('the ransomware display fires a pending read once, and a room sprite reads its own onRead', () => {
    setup();
    const handedOver = pending({ lockType: 'ransomware_display', onRead: { setVariable: { own: true } } });
    U.handleUnlock(handedOver, 'item');
    assert.equal(handedOver.fired, 1);
    assert.equal(window.gameState.globalVariables.own, undefined, 'not read a second time from the sprite');
    setup();
    const room = { scenarioData: { id: 'd', type: 'pc', name: 'D', locked: true, lockType: 'ransomware_display' } };
    room.onRead = { setVariable: { own: true } };
    U.handleUnlock(room, 'item');
    assert.equal(window.gameState.globalVariables.own, true);
});
