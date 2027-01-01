// eh_lodge slice 3A: fitting a keylogger asks first, on the three shared-PC leads and on Menon's and Siobhan's
// keyboard docks. Driven through the real engine: interactions.js handleObjectInteraction, the real apply-actions.js
// (confirm_action, remove_item, set_global, hint, action conditions from utils/global-condition.js) and the real
// needs engine (npc-needs.js refuseFitting) running the lodge's evening in the sim world. Only the dialog, the
// toasts, the tray and fetch are stand-ins: the dialog answers when the test says, and fetch records the request.
// Checks: a lead refuses while somebody is on its PC, both at the tap and when they sit down before Yes; "Leave it"
// keeps the keylogger; "Fit it" takes it, sets the global and sends the remove with used_on naming the lead (the
// server side of that request is test/controllers/break_escape/lodge_shared_pc_proof_test.rb). The docks refuse
// while their owner is at the desk, at the tap and on Yes.
// Run with: node test/js/lodge-fit-confirm.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { renderLodge, makeLodgeWorld } from './fixtures/lodge-sim-world.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lfc-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const dataUrl = (src) => 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };

const parseLiteral = dataUrl(read('utils/parse-literal.js'));
const condText = read('utils/conditional-text.js').split("'./parse-literal.js'").join(`'${parseLiteral}'`);
const globalCond = read('utils/global-condition.js').split("'./parse-literal.js'").join(`'${parseLiteral}'`);
await import(dataUrl(globalCond));   // sets window.evaluateActionCondition, as main.js does
const evaluateActionCondition = window.evaluateActionCondition;
assert.equal(typeof evaluateActionCondition, 'function');
const reqHint = read('systems/requires-item-hint.js').split("'../utils/conditional-text.js'").join(`'${dataUrl(condText)}'`);
const applyActionsSrc = read('systems/apply-actions.js')
  .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
  .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
  .split("'../utils/conditional-text.js'").join(`'${dataUrl(condText)}'`)
  .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal(k, v) { window.gameState.globalVariables[k] = v; }')}'`)
  .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() { return {}; } export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`);
const pcPolicySrc = read('systems/pc-policy.js');

const stubs = {
  '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
  '../core/rooms.js': 'export const rooms={};',
  '../core/player.js': 'export function facePlayerToward(){}',
  './unlock-system.js': 'export function handleUnlock(){}',
  './doors.js': 'export function handleDoorInteraction(){}',
  './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
  './inventory.js': 'export function addToInventory(){return true;} export function createItemIdentifier(){return "";}',
  './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
  './apply-actions.js': applyActionsSrc,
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
  './pc-policy.js': pcPolicySrc,
  './interaction-reach.js': 'export * from "' + new URL('../../public/break_escape/js/systems/interaction-reach.js', import.meta.url).href + '"; export function reachX(){return 0;} export function reachY(){return 0;} export function reachYSeated(){return 0;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}',
  './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
  '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
  '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
  './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d && d.triggerOnInteract);} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
};
let interactionsSrc = read('systems/interactions.js');
for (const [spec, body] of Object.entries(stubs)) {
  const before = interactionsSrc;
  interactionsSrc = interactionsSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
  if (interactionsSrc === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), interactionsSrc);
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);
const { default: pcPolicy } = await import(dataUrl(pcPolicySrc));

const sc = renderLodge(root);
const objectsById = {};
for (const room of Object.values(sc.rooms)) for (const o of room.objects || []) if (o.id) objectsById[o.id] = o;
const LEADS = { lodge_portal_pc_lead: 'lodge_portal_pc', lodge_bar_pc_lead: 'lodge_bar_pc', lodge_catalogue_pc_lead: 'lodge_catalogue_pc' };
const DOCKS = { lodge_av_dock: ['lodge_av_dock_owner_away', 'lodge_away_ded_l_menon'],
  lodge_siobhan_dock: ['lodge_siobhan_dock_owner_away', 'lodge_away_ded_l_secretary'] };
const setGlobalOf = (id) => (id.endsWith('_lead') ? `${id.replace(/_lead$/, '')}_set` : `${id}_set`);

const quiet = async (fn) => {
  const l = console.log, w = console.warn; console.log = console.warn = () => {};
  try { return await fn(); } finally { console.log = l; console.warn = w; }
};
const settle = () => new Promise((r) => setTimeout(r, 5));

/** One game: the sim's needs engine as window.npcNeedsSystem, a keylogger in the tray, a dialog the test answers. */
function setup(seed, globals = {}) {
  const lw = makeLodgeWorld(sc);
  const sys = lw.start(seed);
  const kit = { scenarioData: { id: 'lodge_keylogger_a', type: 'keylogger', name: 'Hardware keylogger' } };
  const g = { alerts: [], confirms: [], posts: [], items: [kit], kit, lw, sys };
  globalThis.window = {
    evaluateActionCondition,
    gameState: { globalVariables: { ...structuredClone(sc.globalVariables || {}), ...globals } },
    MinigameFramework: { currentMinigame: null },
    gameScenario: sc,
    breakEscapeConfig: { gameId: 42 },
    inventory: { get items() { return g.items; } },
    pcPolicy,
    npcNeedsSystem: sys,
    eventDispatcher: { on() {}, off() {}, emit() {} },
    gameAlert: (...a) => g.alerts.push(a[0]),
    gameConfirmOpen: () => false,
    gameConfirm: (text, yes, no) => new Promise((resolve) => g.confirms.push({ text, yes, no, resolve })),
    removeFromInventory: (it) => { g.items = g.items.filter((x) => x !== it); },
  };
  globalThis.fetch = async (url, init) => { g.posts.push({ url, body: JSON.parse(init.body) }); return { ok: true, json: async () => ({}) }; };
  g.tap = (id) => quiet(async () => { handleObjectInteraction({ objectId: id, scenarioData: objectsById[id] }); await settle(); });
  g.answer = (yes) => quiet(async () => { g.confirms.at(-1).resolve(yes); await settle(); await settle(); });
  g.global = (k) => window.gameState.globalVariables[k];
  return g;
}

/** Whether somebody is in the use phase on the PC, read without asking refuseFitting (which notes a refused try). */
const usersOf = (sys, pc) => [...sys.states.values()].filter((s) => s.job?.phase === 'using' && s.job.targetId === pc).length;

/** Run the evening until `want(busy)` holds; null if it never does within the limit. */
function runUntil(g, pc, want, limitMs = 30 * 60000) {
  let t = 0;
  while (t < limitMs) {
    if (want(usersOf(g.sys, pc) > 0)) return t;
    g.lw.run(1000);
    t += 1000;
  }
  return null;
}

test('the rendered lodge has the confirm on all five fitting places, each saying the keylogger stays', () => {
  for (const id of [...Object.keys(LEADS), ...Object.keys(DOCKS)]) {
    const o = objectsById[id];
    assert.ok(o, id);
    assert.notEqual(o.consumesItem, true, `${id}: no consumesItem, so nothing is taken before the answer`);
    assert.equal(o.triggerOnInteract.length, 1, id);
    const c = o.triggerOnInteract[0];
    assert.equal(c.type, 'confirm_action', id);
    assert.match(c.text, /Once fitted, it stays there: you can't take it back\./, id);
    assert.equal(c.confirmLabel, 'Fit it');
    assert.equal(c.cancelLabel, 'Leave it');
    assert.equal(c.onConfirm[0].type, 'remove_item', id);
    assert.deepEqual(c.onConfirm[0].item, ['lodge_keylogger_a', 'lodge_keylogger_b', 'lodge_kwame_keylogger'], id);
  }
  for (const [lead, pc] of Object.entries(LEADS)) assert.equal(objectsById[lead].affordance.busyBlocksFitting.of, pc, lead);
});

for (const [lead, pc] of Object.entries(LEADS)) {
  test(`${lead}: refused at the tap while somebody is on ${pc}; nothing asked, nothing taken`, async () => {
    const g = setup('eh_lodge');
    assert.notEqual(runUntil(g, pc, (busy) => busy), null, `somebody uses ${pc} within 30 minutes`);
    await g.tap(lead);
    assert.equal(g.confirms.length, 0, 'no dialog');
    assert.deepEqual(g.alerts, [objectsById[lead].affordance.busyBlocksFitting.hint]);
    assert.equal(g.items.length, 1, 'the keylogger stays in the tray');
    assert.equal(g.posts.length, 0, 'no remove sent');
    assert.notEqual(g.global(setGlobalOf(lead)), true);
  });

  test(`${lead}: free at the tap, somebody sits down before Yes: refused on Yes, keylogger kept`, async () => {
    const g = setup('7');
    assert.notEqual(runUntil(g, pc, (busy) => !busy), null);
    await g.tap(lead);
    assert.equal(g.confirms.length, 1, 'the dialog opens while the PC is free');
    assert.match(g.confirms[0].text, /stays there/);
    assert.notEqual(runUntil(g, pc, (busy) => busy), null, `somebody sits at ${pc} while the dialog is open`);
    await g.answer(true);
    assert.deepEqual(g.alerts, [objectsById[lead].affordance.busyBlocksFitting.hint]);
    assert.equal(g.items.length, 1);
    assert.equal(g.posts.length, 0);
    assert.notEqual(g.global(setGlobalOf(lead)), true);
  });

  test(`${lead}: "Leave it" keeps the keylogger; "Fit it" takes it, sets the global and names the lead as used_on`, async () => {
    const g = setup('scenario');
    assert.notEqual(runUntil(g, pc, (busy) => !busy), null);
    await g.tap(lead);
    await g.answer(false);
    assert.equal(g.items.length, 1, 'kept after Leave it');
    assert.equal(g.posts.length, 0);
    assert.notEqual(g.global(setGlobalOf(lead)), true);
    assert.equal(usersOf(g.sys, pc), 0, 'still free');
    await g.tap(lead);
    assert.equal(g.confirms.length, 2);
    await g.answer(true);
    assert.equal(g.items.length, 0, 'taken on Yes');
    assert.equal(g.global(setGlobalOf(lead)), true);
    assert.deepEqual(g.posts.map((p) => [p.url, p.body]),
      [['/break_escape/games/42/inventory', { action_type: 'remove', item: { id: 'lodge_keylogger_a' }, used_on: lead }]]);
  });
}

for (const [dock, [ownerAway, away]] of Object.entries(DOCKS)) {
  test(`${dock}: refused at the tap while the owner is at the desk, asks once they are away`, async () => {
    const g = setup('eh_lodge', { [ownerAway]: false, [away]: false });
    await g.tap(dock);
    assert.equal(g.confirms.length, 0);
    assert.deepEqual(g.alerts, [objectsById[dock].requiresItemConditionHint]);
    assert.equal(g.items.length, 1);
    Object.assign(window.gameState.globalVariables, { [ownerAway]: true, [away]: true });
    await g.tap(dock);
    assert.equal(g.confirms.length, 1);
    assert.match(g.confirms[0].text, /stays there/);
  });

  for (const [label, back] of [['the desk', { [ownerAway]: false }], ['the room', { [away]: false }]]) {
    test(`${dock}: the owner is back at ${label} before Yes: one refusal, nothing taken or sent`, async () => {
      const g = setup('eh_lodge', { [ownerAway]: true, [away]: true });
      await g.tap(dock);
      Object.assign(window.gameState.globalVariables, back);
      await g.answer(true);
      assert.equal(g.alerts.length, 1, 'one refusal line');
      assert.equal(g.alerts[0], objectsById[dock].requiresItemConditionHint);
      assert.equal(g.items.length, 1);
      assert.equal(g.posts.length, 0);
      assert.notEqual(g.global(`${dock}_set`), true);
    });
  }

  test(`${dock}: "Leave it" keeps the keylogger; "Fit it" takes it, sets the global and names the dock as used_on`, async () => {
    const g = setup('eh_lodge', { [ownerAway]: true, [away]: true });
    await g.tap(dock);
    await g.answer(false);
    assert.equal(g.items.length, 1);
    assert.equal(g.posts.length, 0);
    await g.tap(dock);
    await g.answer(true);
    assert.equal(g.items.length, 0);
    assert.equal(g.global(`${dock}_set`), true);
    assert.deepEqual(g.posts.map((p) => p.body), [{ action_type: 'remove', item: { id: 'lodge_keylogger_a' }, used_on: dock }]);
    assert.equal(g.alerts.length, 1, 'the planted line only');
  });
}
