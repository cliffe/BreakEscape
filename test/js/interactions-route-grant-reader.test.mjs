// A clue note or text file (the server marks objectTexts objects `clueText: true`) that grants its own route fact sends
// the grant and then opens its normal reader; a route note without the mark keeps main's rule (review R2, major 2), in the form the page receives in a deduction case (routeObject, a numeric route,
// no routeFacts) and as authored. A coat or shelf with no reader keeps the grant-only tap. REAL interactions.js over
// stand-ins. Run with: bin/test-js test/js/interactions-route-grant-reader.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'route-grant-reader-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
function dataUrl(src) { return 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27'); }

const condText = readFileSync(join(js, 'utils/conditional-text.js'), 'utf8')
  .split("'./parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const reqHint = readFileSync(join(js, 'systems/requires-item-hint.js'), 'utf8')
  .split("'../utils/conditional-text.js'").join(`'${dataUrl(condText)}'`);
const stubs = {
  '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
  '../core/rooms.js': 'export const rooms={};',
  '../core/player.js': 'export function facePlayerToward(){}',
  './unlock-system.js': 'export function handleUnlock(s, t){ (globalThis.__unlocked ||= []).push([s, t]); }',
  './doors.js': 'export function handleDoorInteraction(){}',
  './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
  './inventory.js': 'export function addToInventory(s){ (globalThis.__taken ||= []).push(s); return Promise.resolve({ ok: true, reason: "added" }); } export function createItemIdentifier(){return "";}',
  './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
  './apply-actions.js': 'export function applyActions(actions, opts){ (globalThis.__applied ||= []).push({ actions, opts }); globalThis.__claim?.(opts); }',
  '../utils/conditional-text.js': condText,
  '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
  './npc-reach.js': 'export function npcReachDistSq(){return 0;}',
  './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
  './combat-input.js': 'export function showPastTalkingToast(){}',
  './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
  './talk-closed.js': 'export function refuseTalkIfClosed(){return false;} export function talkClosedByScene(){return false;}',
  './interaction-walls.js': 'export function interactionLineClear(){return true;}',
  '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
  './requires-item-hint.js': reqHint,
  './pc-policy.js': readFileSync(join(js, 'systems/pc-policy.js'), 'utf8'),
  './interaction-reach.js': 'export * from "' + new URL('../../public/break_escape/js/systems/interaction-reach.js', import.meta.url).href + '"; export function reachX(){return 0;} export function reachY(){return 0;} export function reachYSeated(){return 0;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}',
  './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
  '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
  '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
  './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d && d.triggerOnInteract);} export function isDroppableInventoryItem(s){ return s?.scenarioData?.droppable === true && (globalThis.window?.inventory?.items || []).includes(s); } export function dropInventoryItem(s){ (globalThis.__dropped ||= []).push(s); } export function inventoryMenuFor(){return null;}',
};
let interactionsSrc = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, body] of Object.entries(stubs)) {
  const before = interactionsSrc;
  interactionsSrc = interactionsSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
  if (interactionsSrc === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), interactionsSrc);
globalThis.window = {};
const { handleObjectInteraction, lockedRouteGrant, grantsOwnRouteFact, readsAfterRouteGrant } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);



function setup() {
  // by default the claim answers at once with the dealt words, as the runtime writes them
  globalThis.__claim = (opts) => {
    if (!opts?.onClaimSettled) return;
    opts.objectData.text = 'Meet at the slipway after dark.'; opts.objectData.clueEarned = true;
    opts.onClaimSettled({ granted: true });
  };
  globalThis.__unlocked = []; globalThis.__applied = []; globalThis.__taken = []; globalThis.__read = []; globalThis.__expected = 0;
  globalThis.window = {
    gameState: { globalVariables: {} }, MinigameFramework: { currentMinigame: null }, gameScenario: {},
    player: { x: 0, y: 0 }, inventory: { items: [] }, gameAlert: () => {}, eventDispatcher: { emit: () => {} },
    expectPanelWithin: () => { globalThis.__expected += 1; },
    startNotesMinigame: (s, text) => { globalThis.__read.push(['notes', s, text]); },
    startTextFileMinigame: (s, text) => { globalThis.__read.push(['text_file', s, text]); },
    addNote: () => null
  };
}
// The page form a deduction case ships: routeFacts gone, a bare marker, the grant as a numeric route; objectTexts
// objects carry the clue mark too
const pageNote = (extra = {}) => ({ objectId: 'lounge_note', scenarioData: { id: 'lounge_note', type: 'notes', name: 'A torn note',
  takeable: true, readable: true, text: 'Meet at the slipway after dark.', routeObject: true, clueText: true,
  triggerOnInteract: [{ type: 'grant_fact', route: 0 }], ...extra } });

test('a readable note with a dealt clue grants it, then opens the reader on the dealt words', () => {
  setup();
  const s = pageNote();
  handleObjectInteraction(s);
  assert.equal(globalThis.__applied.length, 1);
  assert.deepEqual(globalThis.__applied[0].actions, [{ type: 'grant_fact', route: 0 }]);
  assert.equal(globalThis.__applied[0].opts.objectId, 'lounge_note');
  assert.equal(globalThis.__read.length, 1, 'the notes reader opens');
  assert.equal(globalThis.__read[0][0], 'notes');
  assert.equal(globalThis.__read[0][2], 'Meet at the slipway after dark.');
  assert.ok(globalThis.__expected >= 1, 'the Noted toast waits for the reader');
});

test('a note handed over from a container or the tray (takeable false) opens too, and a second tap reads again', () => {
  setup();
  const s = pageNote({ takeable: false });
  handleObjectInteraction(s);
  handleObjectInteraction(s);
  assert.equal(globalThis.__read.length, 2);
  assert.equal(globalThis.__applied.length, 2, 'the repeat claim goes to the runtime, which grants nothing twice');
});

const held = () => { const h = {}; globalThis.__claim = (opts) => { h.opts = opts; }; return h; };
const authored = 'A note about the weather.';
const answer = (h) => { h.opts.objectData.text = 'DEALT'; h.opts.objectData.clueEarned = true; h.opts.onClaimSettled({ granted: true }); };

test('the reader waits for the claim and shows the text that came back; a tap meanwhile does nothing', () => {
  setup();
  const h = held();
  const s = pageNote({ text: authored });
  handleObjectInteraction(s);
  handleObjectInteraction(s);
  assert.deepEqual(globalThis.__read, []);
  assert.equal(globalThis.__applied.length, 1, 'one claim');
  answer(h);
  assert.equal(globalThis.__read.length, 1);
  assert.equal(globalThis.__read[0][2], 'DEALT');
});

test('a failed claim says so and opens nothing; a second tap retries', () => {
  setup();
  const said = [];
  window.gameAlert = (m) => said.push(m);
  const h = held();
  const s = pageNote({ text: authored });
  handleObjectInteraction(s);
  h.opts.onClaimSettled({ granted: false, pending: true });
  assert.deepEqual(said, ["Couldn't reach the case file. Try again."]);
  assert.deepEqual(globalThis.__read, []);
  handleObjectInteraction(s);
  assert.equal(globalThis.__applied.length, 2);
  answer(h);
  assert.equal(globalThis.__read[0][2], 'DEALT');
});

test('a claim slower than three seconds says so; its late answer opens nothing, the next tap opens at once', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  setup();
  const said = [];
  window.gameAlert = (m) => said.push(m);
  const h = held();
  const s = pageNote({ text: authored });
  handleObjectInteraction(s);
  t.mock.timers.tick(3000);
  assert.equal(said.length, 1);
  answer(h);
  assert.deepEqual(globalThis.__read, []);
  handleObjectInteraction(s);
  assert.equal(globalThis.__read[0][2], 'DEALT');
});

test('a clue already earned opens at once, with no wait', () => {
  setup();
  held();
  handleObjectInteraction(pageNote({ takeable: false, clueEarned: true, text: 'DEALT' }));
  assert.equal(globalThis.__read[0][2], 'DEALT');
});

test('a locked readable note in page form opens its lock first and grants nothing', () => {
  setup();
  handleObjectInteraction(pageNote({ locked: true, lockType: 'key' }));
  assert.equal(globalThis.__unlocked.length, 1);
  assert.deepEqual(globalThis.__applied, []);
  assert.deepEqual(globalThis.__read, []);
});

test('a coat with no reader keeps the grant-only tap', () => {
  setup();
  handleObjectInteraction({ objectId: 'coat', scenarioData: { id: 'coat', type: 'coat_rail', name: 'Coat rail', takeable: false,
    observations: 'A wet coat.', routeObject: true, triggerOnInteract: [{ type: 'grant_fact', route: 0 }] } });
  assert.equal(globalThis.__applied.length, 1);
  assert.deepEqual(globalThis.__read, []);
});

test('a readable note whose trigger is not its own route grant keeps the documented rule (actions replace the tap)', () => {
  setup();
  handleObjectInteraction(pageNote({ routeObject: undefined, triggerOnInteract: [{ type: 'set_global', key: 'x', value: true }] }));
  handleObjectInteraction(pageNote({ routeObject: undefined, triggerOnInteract: [{ type: 'grant_fact', fact: 'plain_fact' }] }));
  assert.equal(globalThis.__applied.length, 2);
  assert.deepEqual(globalThis.__read, []);
});

test('major 2: a route note in a deduction case without the clue mark grants only, as on main: no reader after', () => {
  setup();
  const s = pageNote({ clueText: undefined });
  handleObjectInteraction(s);
  assert.equal(globalThis.__applied.length, 1, 'its actions run');
  assert.deepEqual(globalThis.__read, [], 'and replace the tap, as the documented rule says');
  assert.equal(readsAfterRouteGrant(s.scenarioData), false);
});

test('tap order: words drawn after the claim; "nothing new" only on a later read, for notes and shelves', () => {
  for (const extra of [{}, { type: 'bookshelf', readable: undefined, takeable: false, text: undefined, observations: 'A shelf.' }]) {
    setup();
    const said = [];
    window.gameAlert = (m) => said.push(m);
    const s = pageNote(extra);
    globalThis.__claim = (opts) => {
      window.routeHeldIds = new Set(['lounge_note']);   // as the runtime: held before the words are drawn
      if (extra.type) opts.objectData.observations = 'DEALT';
      opts.objectData.clueEarned = true;
      opts.onClaimSettled?.({ granted: true });
    };
    handleObjectInteraction(s);
    assert.ok(!said.some((m) => /Nothing here/.test(m)), 'first read');
    if (extra.type) assert.ok(said.some((m) => /DEALT/.test(m)), 'the words are drawn');
    said.length = 0;
    handleObjectInteraction(s);
    assert.equal(said.filter((m) => /Nothing here/.test(m)).length, 1, 'later read');
    if (extra.type) assert.ok(said.some((m) => /DEALT/.test(m)));
  }
});

test('the helpers read both the authored and the page form', () => {
  const authored = { clueText: true, readable: true, text: 'x', triggerOnInteract: [{ type: 'grant_fact', fact: 'tc_a_location_0' }], routeFacts: ['tc_a_location_0'] };
  assert.equal(grantsOwnRouteFact(authored), true);
  assert.equal(readsAfterRouteGrant(authored), true);
  assert.equal(readsAfterRouteGrant({ ...authored, readable: false }), false);
  assert.equal(readsAfterRouteGrant({ ...authored, readable: undefined, type: 'text_file' }), true);
  assert.equal(readsAfterRouteGrant({ ...authored, text: '' }), false);
  assert.equal(grantsOwnRouteFact({ triggerOnInteract: [{ type: 'grant_fact', route: 1 }] }), false, 'a route with no marker');
  assert.equal(lockedRouteGrant({ locked: true, routeObject: true, clueText: true, triggerOnInteract: [{ type: 'grant_fact', route: 1 }] }), true);
  assert.equal(lockedRouteGrant({ locked: true, routeObject: true, triggerOnInteract: [{ type: 'grant_fact', route: 1 }] }), false, 'no clue mark');
  assert.equal(readsAfterRouteGrant({ ...authored, clueText: undefined }), false, 'no clue mark');
});
