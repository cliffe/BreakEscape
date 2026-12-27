// Toasts and the two modals (systems/notifications.js) render plain text by default
// (code review R4 M1). Callers pass scenario object names, observations, task titles,
// item names and server error text; none of it may become markup. A caller that builds
// HTML on purpose (the read-in-place display in interactions.js, which puts the
// observations in <em>) opts in with { html: true } and escapes its parts once, so
// nothing is escaped twice. The real notifications.js runs against jsdom, and the
// real interactions.js (its other imports stubbed) drives it with a hostile object.
// Run with: bin/test-js test/js/notifications-plain-default.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
// The modal-dialog poll (notifications.js:198) is still running when the file ends: the last test leaves a modal dialog open.
reapAfterTests({ allowIntervals: ['notifications.js:armModalPoll'] });
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
// SWEEP_JS_ROOT points at a copy of the engine (used to show the tests fail on old code)
const js = process.env.SWEEP_JS_ROOT || join(here, '../../public/break_escape/js');
// (a quote is encoded too, so a real module's source can sit inside a quoted specifier)
const dataUrl = (src) => 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27');

const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const notif = await import(pathToFileURL(join(js, 'systems/notifications.js')).href);
const { showNotification, gameAlert, gameDisplay, gameConfirm, RECENT_TOAST_MS } = notif;

const NAME = 'Safe <img src=x onerror="window.__pwned=1"> & <b>co</b>';
const OBS = 'Scratched <u>note</u>\n<script>window.__pwned=2</script>line two';

function reset() {
    window.__pwned = undefined;
    document.body.innerHTML = '<div id="notification-container"></div>';
}
function assertNoMarkup(root, label) {
    assert.ok(root.querySelector('img, b, u, script') === null, `${label}: no author element`);
    assert.ok(root.querySelector('[onerror]') === null, `${label}: no handler`);
}
const tick = () => new Promise((r) => setTimeout(r, 0));
// Info toasts paint RECENT_TOAST_MS after the call and the call returns null: wait past it, then take the drawn toast
const settle = () => new Promise((r) => setTimeout(r, RECENT_TOAST_MS + 30));

test('gameAlert: a hostile title and message are text, newlines kept as line breaks', async () => {
    reset();
    gameAlert(OBS, 'info', NAME, 0);
    await settle();
    const el = document.querySelector('.notification');
    assertNoMarkup(el, 'toast');
    assert.equal(el.querySelector('.notification-title').textContent, NAME);
    const msg = el.querySelector('.notification-message');
    assert.equal(msg.textContent, OBS.replace('\n', ''));
    assert.equal(msg.querySelectorAll('br').length, 1, 'the newline is one <br> element');
});

test('showNotification with { html: true } keeps deliberate markup', async () => {
    reset();
    showNotification('One <strong>two</strong>', 'info', 'T', 0, { html: true });
    await settle();
    const el = document.querySelector('.notification');
    assert.equal(el.querySelector('.notification-message strong')?.textContent, 'two');
});

test('the old plainText option still renders plain text', async () => {
    reset();
    showNotification(NAME, 'info', '', 0, { plainText: true });
    await settle();
    const el = document.querySelector('.notification');
    assertNoMarkup(el, 'plainText toast');
    assert.equal(el.querySelector('.notification-message').textContent, NAME);
});

test('gameDisplay: a hostile title and body are text by default', () => {
    reset();
    gameDisplay(OBS, NAME);
    const dialog = document.querySelector('.game-display-dialog');
    assertNoMarkup(dialog, 'display');
    assert.equal(dialog.querySelector('.game-display-title').textContent, NAME);
    assert.equal(dialog.querySelector('.game-display-body').textContent, OBS.replace('\n', ''));
    assert.equal(dialog.querySelectorAll('.game-display-body br').length, 1);
});

test('gameConfirm: a hostile message and both labels are text by default', () => {
    reset();
    gameConfirm(OBS, `Open ${NAME}`, `<i>Leave</i>`);
    const dialog = document.querySelector('.game-confirm-dialog');
    assertNoMarkup(dialog, 'confirm');
    assert.ok(dialog.querySelector('i') === null, 'label markup stays text');
    assert.equal(dialog.querySelector('.game-confirm-message').textContent, OBS);
    assert.equal(dialog.querySelector('.game-confirm-ok').textContent, `Open ${NAME}`);
    assert.equal(dialog.querySelector('.game-confirm-cancel').textContent, '<i>Leave</i>');
});

// UX q99: a confirm keeps its two named buttons and has no X; Esc is the cancel choice
test('gameConfirm has no close X, both buttons named, and Esc resolves false', async () => {
    for (const html of [false, true]) {
        reset();
        const answer = gameConfirm('Switch off the copier?', 'Switch off', 'Leave it', { html });
        const dialog = document.querySelector('.game-confirm-dialog');
        assert.ok(dialog.querySelector('.game-modal-close') === null, `html ${html}: no X`);
        assert.equal(dialog.querySelectorAll('button').length, 2, `html ${html}: exactly two buttons`);
        assert.equal(dialog.querySelector('.game-confirm-ok').textContent, 'Switch off');
        assert.equal(dialog.querySelector('.game-confirm-cancel').textContent, 'Leave it');
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.equal(await answer, false, `html ${html}: Esc picks the cancel choice`);
        assert.ok(document.querySelector('.game-confirm-overlay') === null, 'the dialog is gone');
    }
    reset();
    const yes = gameConfirm('Go?', 'Go', 'Stay');
    document.querySelector('.game-confirm-ok').click();
    assert.equal(await yes, true);
    reset();
    const no = gameConfirm('Go?', 'Go', 'Stay');
    document.querySelector('.game-confirm-cancel').click();
    assert.equal(await no, false);
});

// EP1 (lodge plan §8.1): safeFirst puts the cancel ("Not yet") first; it is focused either way
test('gameConfirm safeFirst: the cancel button comes first and has focus; the default order is unchanged', async () => {
    reset();
    const a = gameConfirm('Start a fight?', 'Fight', 'Not yet', { safeFirst: true });
    let labels = [...document.querySelectorAll('.game-confirm-buttons button')].map((b) => b.textContent);
    assert.deepEqual(labels, ['Not yet', 'Fight']);
    assert.ok(document.activeElement === document.querySelector('.game-confirm-cancel'), 'the safe button has focus');
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(await a, false);
    reset();
    const b = gameConfirm('Go?', 'Go', 'Stay');
    labels = [...document.querySelectorAll('.game-confirm-buttons button')].map((x) => x.textContent);
    assert.deepEqual(labels, ['Go', 'Stay']);
    document.querySelector('.game-confirm-cancel').click();
    await b;
});

test('gameDisplay keeps its close X and has no button row (it is not a confirm)', () => {
    reset();
    gameDisplay('Body', 'Title');
    assert.ok(document.querySelector('.game-display-dialog .game-modal-close'));
    assert.ok(document.querySelector('.game-display-dialog .game-confirm-ok') === null, 'no Close button beside the X');
    assert.ok(document.querySelector('.game-display-dialog .game-confirm-buttons') === null, 'no button row');
    assert.equal(document.querySelectorAll('.game-display-dialog button').length, 1, 'the X is the only button');
});

test('gameDisplay: the X closes it, resolves, and focus starts on the X', async () => {
    reset();
    const done = gameDisplay('Body', 'Title');
    const x = document.querySelector('.game-display-dialog .game-modal-close');
    assert.ok(document.activeElement === x, 'focus starts on the X');
    x.click();
    await done;
    assert.ok(document.querySelector('.game-confirm-overlay') === null, 'overlay removed');
});

test('gameDisplay: Esc closes it and resolves', async () => {
    reset();
    const done = gameDisplay('Body', 'Title');
    assert.ok(document.querySelector('.game-display-dialog'));
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await done;
    assert.ok(document.querySelector('.game-confirm-overlay') === null, 'overlay removed');
});

test('gameDisplay: a second Esc after closing does nothing and a confirm still has its two buttons', async () => {
    reset();
    const done = gameDisplay('Body', '');
    document.querySelector('.game-modal-close').click();
    await done;
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    gameConfirm('Go?', 'Go', 'Stay');
    assert.ok(document.querySelector('.game-confirm-ok'));
    assert.ok(document.querySelector('.game-confirm-cancel'));
    assert.ok(document.querySelector('.game-modal-close') === null, 'a confirm still has no X');
    document.querySelector('.game-confirm-cancel').click();
});

test('gameConfirm with { html: true } keeps deliberate markup', () => {
    reset();
    gameConfirm('Really <strong>sure</strong>?', 'Yes', 'No', { html: true });
    assert.equal(document.querySelector('.game-confirm-message strong')?.textContent, 'sure');
});

// ---------------------------------------------------------------------------
// interactions.js, with every static import stubbed, drives the real notifications
// ---------------------------------------------------------------------------
const stubs = {
    '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
    '../core/rooms.js': 'export const rooms={};',
    '../core/player.js': 'export function facePlayerToward(){}',
    './unlock-system.js': 'export function handleUnlock(){}',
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
    './pc-policy.js': readFileSync(join(js, 'systems/pc-policy.js'), 'utf8'),
    './interaction-reach.js': 'export * from "' + new URL('../../public/break_escape/js/systems/interaction-reach.js', import.meta.url).href + '"; export function reachX(){return 0;} export function reachY(){return 0;} export function reachYSeated(){return 0;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}',
    './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
    './inventory-menu.js': 'export function hasTriggerOnInteract(){return false;} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
    '../utils/display-dashes.js': readFileSync(join(js, 'utils/display-dashes.js'), 'utf8'),
    '../utils/escape-html.js': readFileSync(join(js, 'utils/escape-html.js'), 'utf8'),
};
let src = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, body] of Object.entries(stubs)) {
    const before = src;
    src = src.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
    if (src === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
const dir = mkdtempSync(join(tmpdir(), 'notif-plain-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'interactions.mjs'), src);
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);

function interactWindow() {
    reset();
    window.gameState = { globalVariables: {} };
    window.MinigameFramework = { currentMinigame: null };
    window.inventory = { items: [] };
    window.gameAlert = gameAlert;
    window.gameDisplay = gameDisplay;
    window.gameConfirm = gameConfirm;
    window.showNotification = showNotification;
    window.addNote = () => null;
}
// Held in the inventory, so the interaction skips the player range check
const obj = (extra) => {
    const sprite = { objectId: 'thing', name: 'thing', scenarioData: { id: 'thing', type: 'generic', name: NAME, observations: OBS, ...extra } };
    window.inventory.items.push(sprite);
    return sprite;
};

test('interactions: an object with only observations raises a toast whose name and observations are text', async () => {
    interactWindow();
    handleObjectInteraction(obj({}));
    await settle();
    const toast = document.querySelector('.notification');
    assert.ok(toast, 'a toast was raised');
    assertNoMarkup(toast, 'observation toast');
    assert.equal(toast.querySelector('.notification-title').textContent, NAME);
    assert.match(toast.querySelector('.notification-message').textContent, /Scratched <u>note<\/u>/);
    assert.equal(window.__pwned, undefined);
});

test('interactions: observationDisplay "gameDisplay" shows the name and observations as text', () => {
    interactWindow();
    handleObjectInteraction(obj({ observationDisplay: 'gameDisplay' }));
    const dialog = document.querySelector('.game-display-dialog');
    assert.ok(dialog, 'the display opened');
    assertNoMarkup(dialog, 'observation display');
    assert.equal(dialog.querySelector('.game-display-title').textContent, NAME);
    assert.match(dialog.querySelector('.game-display-body').textContent, /<script>window.__pwned=2<\/script>/);
});

test('interactions: a read-in-place sign keeps its <em> and escapes the author text exactly once', () => {
    interactWindow();
    handleObjectInteraction(obj({ readable: true, text: 'Fire exit <b>&amp;</b> stairs', readDisplay: 'gameDisplay', addToNotes: false }));
    const dialog = document.querySelector('.game-display-dialog');
    assert.ok(dialog, 'the display opened');
    assert.ok(dialog.querySelector('img, b, u, script, [onerror]') === null, 'no author element');
    assert.equal(dialog.querySelector('.game-display-title').textContent, NAME, 'title shown once escaped, not as &lt;');
    const em = dialog.querySelector('.game-display-body em');
    assert.ok(em, 'the deliberate <em> around the observations is kept');
    assert.match(em.textContent, /^Scratched <u>note<\/u>/);
    assert.match(dialog.querySelector('.game-display-body').textContent, /Fire exit <b>&amp;<\/b> stairs$/);
});

test('interactions: an onInteract confirmationText is text in the confirm dialog', async () => {
    interactWindow();
    handleObjectInteraction(obj({ onInteract: { confirmationText: `Pull the <img src=x onerror="window.__pwned=3"> lever?` } }));
    await tick();
    const dialog = document.querySelector('.game-confirm-dialog');
    assert.ok(dialog, 'the confirm opened');
    assertNoMarkup(dialog, 'confirmation');
    assert.match(dialog.querySelector('.game-confirm-message').textContent, /<img src=x/);
});

test('interactions: an onInteract confirm names its buttons from confirmLabel and cancelLabel', async () => {
    interactWindow();
    handleObjectInteraction(obj({ onInteract: { confirmationText: 'Pull the lever?', confirmLabel: 'Pull it', cancelLabel: 'Leave it' } }));
    await tick();
    const dialog = document.querySelector('.game-confirm-dialog');
    assert.ok(dialog.querySelector('.game-modal-close') === null, 'no X (UX q99)');
    assert.equal(dialog.querySelector('.game-confirm-ok').textContent, 'Pull it');
    assert.equal(dialog.querySelector('.game-confirm-cancel').textContent, 'Leave it');
});
