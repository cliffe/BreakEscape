// triggerOnInteractWhen (TIDE S11, the lodge desk phone's cold call): an object's
// triggerOnInteract fires only while the condition holds; while it is false the object acts
// as if it had none, so the click does what it always did (a desk phone opens its own phone).
// hasTriggerOnInteract (inventory-menu.js) is the one test: unit cases on the real module,
// then interactions.js handleObjectInteraction with the REAL inventory-menu.js and
// conditional-text.js, and the validator/schema entries.
// Run with: node test/js/trigger-on-interact-when.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { inventoryMenuUrl } from './fixtures/inventory-menu-url.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

globalThis.window = {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'toiw-'));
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
  './unlock-system.js': 'export function handleUnlock(){}',
  './doors.js': 'export function handleDoorInteraction(){}',
  './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
  './inventory.js': 'export function addToInventory(){return true;} export function createItemIdentifier(){return "";}',
  './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
  './apply-actions.js': 'export function applyActions(actions, opts){ (globalThis.__applied ||= []).push({ actions, opts }); }',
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
};
let interactionsSrc = readFileSync(join(js, 'systems/interactions.js'), 'utf8')
  .split("'./inventory-menu.js'").join(`'${inventoryMenuUrl}'`);
for (const [spec, body] of Object.entries(stubs)) {
  const before = interactionsSrc;
  interactionsSrc = interactionsSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
  if (interactionsSrc === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), interactionsSrc);
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);

const { hasTriggerOnInteract } = await import(inventoryMenuUrl);

const LIVE = 'globalVars.tide_caller_due && !globalVars.tide_caller_done';
const ACTIONS = [{ type: 'set_global', key: 'tide_caller_done', value: true }];

// The lodge desk phone, shaped as the S11 wiring uses it: its own outgoing line, plus a
// cold call that takes the tap only while it rings.
const deskPhone = () => ({ objectId: 'desk_phone', scenarioData: { id: 'desk_phone', type: 'phone', name: 'Desk phone',
  phoneId: 'desk_line', npcIds: ['secretary_line'],
  triggerOnInteract: ACTIONS, triggerOnInteractWhen: LIVE } });

function setup(globals) {
  globalThis.__applied = [];
  const w = { started: [], alerts: [] };
  globalThis.window = {
    gameState: { globalVariables: { ...globals } },
    MinigameFramework: { currentMinigame: null, startMinigame: (...a) => w.started.push(a) },
    npcManager: { getNPC: () => null },
    player: { x: 0, y: 0 },
    gameScenario: {},
    inventory: { items: [] },
    gameAlert: (...a) => w.alerts.push(a),
    eventDispatcher: { emit: () => {} },
  };
  return w;
}

test('hasTriggerOnInteract: no condition is as before; a condition gates it on the live globals', () => {
  setup({});
  assert.equal(hasTriggerOnInteract({ triggerOnInteract: [] }), true);
  assert.equal(hasTriggerOnInteract({ triggerOnInteract: {} }), false);
  assert.equal(hasTriggerOnInteract({ triggerOnInteractWhen: 'globalVars.a' }), false, 'no list, no trigger');
  const d = { triggerOnInteract: ACTIONS, triggerOnInteractWhen: LIVE };
  assert.equal(hasTriggerOnInteract(d), false, 'unset globals: false');
  window.gameState.globalVariables.tide_caller_due = true;
  assert.equal(hasTriggerOnInteract(d), true);
  window.gameState.globalVariables.tide_caller_done = true;
  assert.equal(hasTriggerOnInteract(d), false);
  delete window.gameState;
  assert.equal(hasTriggerOnInteract(d), false, 'no game state: the condition reads false');
});

test('condition false: the desk phone opens its own phone; no action fires', () => {
  const w = setup({ tide_caller_due: false });
  handleObjectInteraction(deskPhone());
  assert.equal(globalThis.__applied.length, 0, 'no action');
  assert.equal(w.started.length, 1, 'phone-chat opened');
  assert.equal(w.started[0][0], 'phone-chat');
  assert.equal(w.started[0][2].phoneId, 'desk_line');
});

test('condition true: the same tap fires the actions and does not open the phone', () => {
  const w = setup({ tide_caller_due: true, tide_caller_done: false });
  handleObjectInteraction(deskPhone());
  assert.deepEqual(globalThis.__applied.map(a => a.actions), [ACTIONS]);
  assert.equal(globalThis.__applied[0].opts.objectId, 'desk_phone');
  assert.equal(w.started.length, 0);
});

test('once the call is done the phone is back to its own line', () => {
  const w = setup({ tide_caller_due: true, tide_caller_done: true });
  handleObjectInteraction(deskPhone());
  assert.equal(globalThis.__applied.length, 0);
  assert.equal(w.started.length, 1);
});

test('no triggerOnInteractWhen: the trigger wins as before (the phone never opens)', () => {
  const w = setup({});
  const s = deskPhone(); delete s.scenarioData.triggerOnInteractWhen;
  handleObjectInteraction(s);
  assert.equal(globalThis.__applied.length, 1);
  assert.equal(w.started.length, 0);
});

// Validator and schema
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
function validatorIssues(fn, scenario) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    puts JSON.generate(${fn}(JSON.parse(STDIN.read)))`;
  const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const scenarioWith = extra => ({
  startRoom: 'foyer',
  globalVariables: { tide_caller_due: false, tide_caller_done: false },
  rooms: { foyer: { type: 'room_office', connections: {}, objects: [{ ...deskPhone().scenarioData, ...extra }] } }
});
function schemaErrors(scenario) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    puts JSON.generate(validate_json(JSON.parse(STDIN.read), ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))`;
  const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const about = list => list.filter(s => s.includes('triggerOnInteractWhen'));

test('validator: a good condition raises nothing, and the key is a known schema field', { skip }, () => {
  const sc = scenarioWith({});
  assert.deepEqual(about(validatorIssues('check_engine_limits', sc)), []);
  assert.deepEqual(about(validatorIssues('check_unknown_fields', sc)), []);
  assert.deepEqual(about(schemaErrors(sc)), []);
  assert.ok(about(schemaErrors(scenarioWith({ triggerOnInteractWhen: true }))).length > 0, 'the schema refuses a non-string');
});

test('validator: a condition the evaluator would mis-read is an error', { skip }, () => {
  for (const bad of ['globalVars.a || globalVars.b', '(globalVars.a)', 'globalVars.a == true', '']) {
    const out = about(validatorIssues('check_engine_limits', scenarioWith({ triggerOnInteractWhen: bad })));
    assert.ok(out.some(s => s.startsWith('❌')), `${bad}: ${out.join('\n')}`);
  }
});

test('validator: an undeclared global and a missing triggerOnInteract each warn', { skip }, () => {
  let out = about(validatorIssues('check_engine_limits', scenarioWith({ triggerOnInteractWhen: 'globalVars.nobody_sets_this' })));
  assert.ok(out.some(s => s.includes('WARNING') && s.includes('nobody_sets_this')), out.join('\n'));
  out = about(validatorIssues('check_engine_limits', scenarioWith({ triggerOnInteract: undefined })));
  assert.ok(out.some(s => s.includes('but no triggerOnInteract')), out.join('\n'));
});
