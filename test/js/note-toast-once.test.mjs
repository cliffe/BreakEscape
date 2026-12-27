// sis01 gate m11: re-reading a readable object toasted "Added to your notes" every time.
// window.addNote returns the EXISTING note (marked read) on a duplicate, which is truthy, so
// `if (addedNote) announceNoteAdded(...)` fired on every re-read (the ICO tablet in sis01).
// The real window.addNote runs against the real interactions.js (its imports stubbed).
// Run with: node --max-old-space-size=2048 test/js/note-toast-once.test.mjs
// NOTE_JS_ROOT points at a copy of the engine (used to show the test fails on old code).
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = process.env.NOTE_JS_ROOT || join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'nt-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');

// The real addNote (notes-minigame.js defines window.addNote on import)
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
await import(pathToFileURL(join(js, 'minigames/notes/notes-minigame.js')).href);
const realAddNote = dom.window.addNote;
assert.ok(typeof realAddNote === 'function', 'notes-minigame defines window.addNote');

function dataUrl(src) { return 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27'); }

// ---------------------------------------------------------------------------
// interactions.js with ALL its static imports stubbed (data: URLs, so nothing is
// resolved relative to the temp file). applyActions records every call so the test
// can see onProceed/onDecline and the re-entrant normal interaction (triggerOnInteract).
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
  './apply-actions.js': 'export function applyActions(actions, opts){ (globalThis.__applied ||= []).push({ actions, opts }); }',
  // resolveObjectField is stubbed as obj[key] ?? null (the real resolver returns null for a missing key): observationVariants/textVariants are NOT exercised
  // here (gameDisplayParts takes already-resolved values; the variant path was proved live).
  '../utils/conditional-text.js': 'export function resolveObjectField(obj,key){ return obj ? (obj[key] ?? null) : null; } export function routeInfoOf(){ return ""; }',
  '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
  './npc-reach.js': 'export function npcReachDistSq(){return 0;}',
  './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
  './combat-input.js': 'export function showPastTalkingToast(){}',
  './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
  './talk-closed.js': 'export function refuseTalkIfClosed(){return false;} export function talkClosedByScene(){return false;}',
  './interaction-walls.js': 'export function interactionLineClear(){return true;}',
  '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
  './requires-item-hint.js': 'export function requiresItemHint(data){ return (data && data.requiresItemHint) || ""; }',
  './pc-policy.js': readFileSync(join(js, 'systems/pc-policy.js'), 'utf8'),
  './interaction-reach.js': 'export * from "' + new URL('../../public/break_escape/js/systems/interaction-reach.js', import.meta.url).href + '"; export function reachX(){return 0;} export function reachY(){return 0;} export function reachYSeated(){return 0;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}',
  './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
  '../utils/display-dashes.js': 'export * from "' + pathToFileURL(join(js, 'utils/display-dashes.js')).href + '";',
  '../utils/escape-html.js': 'export * from "' + pathToFileURL(join(js, 'utils/escape-html.js')).href + '";',
  './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d && d.triggerOnInteract);} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
};
let interactionsSrc = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, body] of Object.entries(stubs)) {
  const before = interactionsSrc;
  interactionsSrc = interactionsSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
  if (interactionsSrc === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), interactionsSrc);


globalThis.window = {};
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);

let toasts, gs;
function read(data) {
  toasts = [];
  globalThis.window = {
    player: { x: 0, y: 0 },
    gameState: gs,
    gameDisplay: () => {},
    gameAlert: () => {},
    announceNoteAdded: (n) => toasts.push(n),
    addNote: realAddNote,
  };
  handleObjectInteraction({ name: data.id, objectId: data.id, scenarioData: { id: data.id, ...data } });
}
const tablet = { id: 'ico_tablet', type: 'tablet', name: 'ICO Notification Deadline', readable: true, takeable: false,
  text: 'ICO must be told within 72 hours.' };
const board = { id: 'board', type: 'generic', name: 'Board', readable: true, readDisplay: 'gameDisplay', text: 'Rota' };

for (const [label, obj] of [['readable object (fallback route)', tablet], ['readDisplay gameDisplay route', board]]) {
  test(`${label}: the first read toasts once, a re-read does not`, () => {
    gs = { globalVariables: {}, notes: [] };
    read(obj);
    assert.ok(toasts.length === 1, 'first read toasts once, got ' + toasts.length);
    assert.ok(gs.notes.length === 1, 'one note stored');
    read(obj);
    read(obj);
    assert.ok(toasts.length === 0, 're-reads raise no toast, got ' + toasts.length);
    assert.ok(gs.notes.length === 1, 'still one note');
  });
}

test('a different object still toasts; the real addNote marks a duplicate read', () => {
  gs = { globalVariables: {}, notes: [] };
  read(tablet);
  read(board);
  assert.ok(toasts.length === 1, 'the second, new note toasts');
  assert.ok(gs.notes.length === 2, 'two notes');
  assert.ok(gs.notes[0].read !== true, 'a first-time note is stored unread');
  read(tablet);
  assert.ok(gs.notes[0].read === true, 'the duplicate re-read marks the existing note read');
});

// The NPC hand-over and the reward route run the real code, with imports stubbed.
function stubbed(file, specs) {
  let src = readFileSync(join(js, file), 'utf8');
  for (const [spec, body] of Object.entries(specs)) {
    const before = src;
    src = src.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
    if (src === before) throw new Error('import specifier not found to stub: ' + spec + ' in ' + file);
  }
  return src;
}
// Every static import of the file becomes a stub exporting each imported name as a no-op
function stubAll(file) {
  const out = {};
  const src = readFileSync(join(js, file), 'utf8');
  for (const m of src.matchAll(/import\s+([^;]*?)\s+from\s+'([^']+)'/g)) {
    const names = [...m[1].matchAll(/[{,]\s*(\w+)(?:\s+as\s+\w+)?/g)].map((x) => x[1]);
    const dflt = /^\w+/.test(m[1].trim()) ? 'export default {};' : '';
    out[m[2]] = (out[m[2]] || '') + dflt + names.map((n) => `export const ${n} = () => {};`).join('');
  }
  // The note's wording and its read rule are real code (no imports of their own)
  const wording = '../utils/note-read-on-open.js';
  if (out[wording]) out[wording] = readFileSync(join(js, 'utils/note-read-on-open.js'), 'utf8');
  return out;
}

function fakeWindow(extra) {
  toasts = [];
  globalThis.window = {
    gameState: gs,
    addNote: realAddNote,
    gameAlert: (msg) => toasts.push(msg),
    ...extra,
  };
  globalThis.window.eventDispatcher = { emit: () => {} };
}
const item = { type: 'notes', name: 'Rota', id: 'rota', text: 'Night shift rota' };

test('NPC hand-over (_receiveNote, real code): toasts a new note once, not one already read', async () => {
  const src = stubbed('systems/npc-game-bridge.js', stubAll('systems/npc-game-bridge.js'));
  writeFileSync(join(dir, 'npc-game-bridge.mjs'), src);
  const mod = await import(pathToFileURL(join(dir, 'npc-game-bridge.mjs')).href);
  const Bridge = mod.NPCGameBridge || mod.default || Object.values(mod).find((v) => typeof v === 'function' && v.prototype && v.prototype._receiveNote);
  assert.ok(Bridge && Bridge.prototype._receiveNote, 'the bridge class exposes _receiveNote');
  gs = { globalVariables: {}, notes: [] };
  fakeWindow({});
  Bridge.prototype._receiveNote.call({}, item);
  assert.ok(toasts.length === 1, 'a new note toasts once, got ' + toasts.length);
  Bridge.prototype._receiveNote.call({}, item);
  Bridge.prototype._receiveNote.call({}, item);
  assert.ok(toasts.length === 1, 'duplicates add no toast, got ' + toasts.length);
  assert.ok(gs.notes.length === 1, 'one note');
});

test('receiveRewardNote (inventory.js, real code) toasts a new note once, not a duplicate', async () => {
  const src = stubbed('systems/inventory.js', stubAll('systems/inventory.js'))
    .replace('function receiveRewardNote', 'export function receiveRewardNote');
  writeFileSync(join(dir, 'inventory.mjs'), src);
  const mod = await import(pathToFileURL(join(dir, 'inventory.mjs')).href);
  assert.ok(typeof mod.receiveRewardNote === 'function', 'reward route reachable');
  gs = { globalVariables: {}, notes: [] };
  fakeWindow({});
  mod.receiveRewardNote(item);
  assert.ok(toasts.length === 1, 'a new note toasts once, got ' + toasts.length);
  mod.receiveRewardNote(item);
  assert.ok(toasts.length === 1, 'a duplicate adds no toast, got ' + toasts.length);
});

// ---------------------------------------------------------------------------
// sis02 "NIS Notification Form" (readDisplay gameDisplay): ONE toast, drawn once.
// The toast used to be raised before the viewer opened, so the real notifications.js drew it,
// pulled it back when the viewer opened (same tick, never painted) and drew it again on close:
// two toast elements and, in the bridge's toast log, two "Note Added" entries for one read.
// Here the real notifications.js runs with the real interactions.js; the viewer stub opens a
// .game-confirm-overlay and calls modalDialogOpened, as gameDisplay does.
// ---------------------------------------------------------------------------
// the toast hold poll is a setInterval that would keep this node process alive: unref it
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = (...a) => { const t = realSetInterval(...a); if (t && t.unref) t.unref(); return t; };
const NT = await import(pathToFileURL(join(js, 'systems/notifications.js')).href);
const nisForm = { id: 'nis_notification_form', type: 'notes', name: 'NIS Notification Form', readable: true, takeable: false,
  readDisplay: 'gameDisplay', text: 'NIS REGULATIONS 2018: INCIDENT NOTIFICATION' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('readDisplay gameDisplay note: one Note Added toast element is drawn across open and close', async () => {
  document.body.innerHTML = '<div id="notification-container"></div>';
  const drawn = [];
  const mo = new dom.window.MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType === 1 && n.classList?.contains('notification') && /NIS Notification Form/.test(n.textContent)) drawn.push(n.textContent);
  })));
  mo.observe(document.body, { childList: true, subtree: true });
  gs = { globalVariables: {}, notes: [] };
  const alerts = [];
  globalThis.window = {
    player: { x: 0, y: 0 }, gameState: gs, addNote: realAddNote,
    // the real toast system: gameAlert is showNotification, expectPanelWithin its real hold hint
    gameAlert: (...args) => { alerts.push(args); return NT.showNotification(...args); },
    expectPanelWithin: NT.expectPanelWithin,
    announceNoteAdded: (n) => window.gameAlert(`Added "${n}" to your notes.`, 'info', 'Note Added', 3000),
    gameDisplay: () => {
      const o = document.createElement('div'); o.className = 'game-confirm-overlay'; document.body.appendChild(o);
      NT.modalDialogOpened();
      return Promise.resolve();
    },
  };
  handleObjectInteraction({ name: nisForm.id, objectId: nisForm.id, scenarioData: { ...nisForm } });
  await wait(30);
  assert.equal(drawn.length, 0, 'nothing drawn while the viewer is open (toast held, not drawn then pulled back)');
  document.querySelector('.game-confirm-overlay').remove();
  NT.modalDialogClosed();
  await wait(1300);
  mo.disconnect();
  assert.equal(alerts.length, 1, 'one gameAlert call');
  assert.equal(drawn.length, 1, 'the toast element is drawn once, on close, got ' + drawn.length);
  document.querySelectorAll('.notification').forEach((e) => NT.removeNotification(e));
});

// The same draw, pull back and redraw happened on the two other routes that open the viewer
// without readDisplay: observationDisplay "gameDisplay", and text too long for the toast.
async function viewerRouteDrawn(obj) {
  document.body.innerHTML = '<div id="notification-container"></div>';
  const drawn = [];
  const mo = new dom.window.MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType === 1 && n.classList?.contains('notification') && n.textContent.includes(obj.name)) drawn.push(n.textContent);
  })));
  mo.observe(document.body, { childList: true, subtree: true });
  gs = { globalVariables: {}, notes: [] };
  globalThis.window = {
    player: { x: 0, y: 0 }, gameState: gs, addNote: realAddNote,
    gameAlert: (...args) => NT.showNotification(...args),
    expectPanelWithin: NT.expectPanelWithin,
    announceNoteAdded: (n) => window.gameAlert(`Added "${n}" to your notes.`, 'info', 'Note Added', 3000),
    gameDisplay: () => {
      const o = document.createElement('div'); o.className = 'game-confirm-overlay'; document.body.appendChild(o);
      NT.modalDialogOpened();
      return Promise.resolve();
    },
  };
  handleObjectInteraction({ name: obj.id, objectId: obj.id, scenarioData: { ...obj } });
  await wait(30);
  const whileOpen = drawn.length;
  document.querySelector('.game-confirm-overlay').remove();
  NT.modalDialogClosed();
  await wait(1300);
  mo.disconnect();
  document.querySelectorAll('.notification').forEach((e) => NT.removeNotification(e));
  return { whileOpen, total: drawn.length };
}

test('observationDisplay gameDisplay note: one Note Added toast element, drawn on close', async () => {
  const r = await viewerRouteDrawn({ id: 'od_note', type: 'generic', name: 'OD Memo', readable: true, takeable: false,
    observationDisplay: 'gameDisplay', observations: 'A memo.', text: 'Short memo text.' });
  assert.equal(r.whileOpen, 0, 'nothing drawn while the viewer is open');
  assert.equal(r.total, 1, 'one toast element per read, got ' + r.total);
});

test('long readable text note: one Note Added toast element, drawn on close', async () => {
  const r = await viewerRouteDrawn({ id: 'long_note', type: 'generic', name: 'Long Memo', readable: true, takeable: false,
    text: Array.from({ length: 40 }, (_, i) => `Line ${i} of a long memo that cannot fit a toast.`).join('\n') });
  assert.equal(r.whileOpen, 0, 'nothing drawn while the viewer is open');
  assert.equal(r.total, 1, 'one toast element per read, got ' + r.total);
});
