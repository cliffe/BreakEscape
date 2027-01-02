// m10: tapping the release console ("Release Console: Share Controls", id release_console_controls)
// must open HaX's `console` knot. #407 renamed the object but the phone-chat mapping still matched the
// old objectName, so the kill/trace menu was unreachable. The mapping now matches on objectId.
// Drives the real handleObjectInteraction (static imports stubbed, as in pickup-then-interact-refusal)
// to get the payload the engine really emits, and the real safeEvaluateCondition from npc-manager.js.
// Run with: node test/js/m10-share-console-mapping.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const sys = join(js, 'systems');

// ---------------------------------------------------------------- the scenario, rendered
const script = `require 'json'; require 'erb'
require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
b = BreakEscape::ScenarioBinding.new({}).get_binding
puts ERB.new(File.read(${JSON.stringify(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'))})).result(b)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 28 });
assert.equal(r.status, 0, r.stderr);
const scenario = JSON.parse(r.stdout);

const findAll = (node, pred, out = []) => {
    if (Array.isArray(node)) node.forEach((x) => findAll(x, pred, out));
    else if (node && typeof node === 'object') { if (pred(node)) out.push(node); Object.values(node).forEach((x) => findAll(x, pred, out)); }
    return out;
};
const consoleObjs = findAll(scenario, (n) => n.id === 'release_console_controls' && n.type);
assert.equal(consoleObjs.length, 1, 'one release_console_controls object');
const consoleObj = consoleObjs[0];
const mappings = findAll(scenario, (n) => Array.isArray(n.eventMappings)).flatMap((n) => n.eventMappings)
    .filter((m) => m.eventPattern === 'object_interacted' && m.targetKnot === 'console');
assert.equal(mappings.length, 1, 'one object_interacted mapping opens the console knot');

// ---------------------------------------------------------------- the real condition evaluator
globalThis.window = { gameState: { globalVariables: {} } };
const dir = mkdtempSync(join(tmpdir(), 'm10-share-console-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
const quiet = { ...console };
console.log = console.warn = console.info = () => {};
const { safeEvaluateCondition } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
Object.assign(console, quiet);

// ---------------------------------------------------------------- the real emit
function dataUrl(src) { return 'data:text/javascript,' + encodeURIComponent(src); }
const stubs = {
    '../utils/constants.js': 'export const INTERACTION_RANGE=1e6, INTERACTION_RANGE_SQ=1e12, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
    '../core/rooms.js': 'export const rooms={};',
    '../core/player.js': 'export function facePlayerToward(){}',
    './unlock-system.js': 'export function handleUnlock(){}',
    './doors.js': 'export function handleDoorInteraction(){}',
    './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
    './inventory.js': 'export function addToInventory(){ return Promise.resolve({ ok: true }); } export function createItemIdentifier(){return "";}',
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
    './pc-policy.js': readFileSync(join(sys, 'pc-policy.js'), 'utf8'),
    './interaction-reach.js': 'export function reachX(){return 0;} export function reachYSeated(){return 0;} export function directionAngle(){return 0;} export function pickInteractable(){return null;} export function seatedNpcReachDistSq(){return 0;} export function npcTalkBlocked(){return false;} export function talkWithoutConversation(){return false;} export function npcOnlyBarks(){return false;}',
    './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
    '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
    '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
    './inventory-menu.js': 'export function hasTriggerOnInteract(){return false;} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
};
let src = readFileSync(join(sys, 'interactions.js'), 'utf8');
for (const [spec, body] of Object.entries(stubs)) {
    const before = src;
    src = src.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
    if (src === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), src);
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);

// What the engine emits when the player taps this scenario object in `roomId`
function emittedPayload(obj, roomId) {
    const events = [];
    globalThis.window = {
        gameState: { globalVariables: {} },
        currentPlayerRoom: roomId,
        player: { x: 0, y: 0 },
        eventDispatcher: { emit: (name, data) => events.push([name, data]) },
        gameAlert() {},
        MinigameFramework: { mainGameScene: {}, init() {}, startMinigame() {} },
    };
    const sprite = { objectId: obj.id, name: obj.type, x: 0, y: 0, scenarioData: obj };
    console.log = console.warn = console.info = () => {};
    try { handleObjectInteraction(sprite); } catch { /* only the emit matters here */ } finally { Object.assign(console, quiet); }
    const hit = events.filter(([n]) => n === 'object_interacted');
    assert.equal(hit.length, 1, 'one object_interacted emitted');
    return hit[0][1];
}

const GLOBALS = { flag2_submitted: true, hax_jammed: false, ending: '' };
const holds = (data, globals = {}) => {
    globalThis.window = { gameState: { globalVariables: { ...GLOBALS, ...globals } } };
    console.error = () => {};
    try { return safeEvaluateCondition(mappings[0].condition, data); } finally { console.error = quiet.error; }
};

test('tapping the release console in server_hall satisfies the console mapping', () => {
    const data = emittedPayload(consoleObj, 'server_hall');
    assert.equal(data.objectId, 'release_console_controls', 'payload carries the object id');
    assert.equal(holds(data), true);
});

test('another object in server_hall does not open the console knot', () => {
    const other = findAll(scenario, (n) => n.id && n.id !== 'release_console_controls' && n.type && n.name && !n.takeable && !n.eventMappings && !n.npcType)[0];
    assert.ok(other, 'found another scenario object');
    const data = emittedPayload(other, 'server_hall');
    assert.equal(holds(data), false);
});

test('the console knot waits for the gate globals and the right room', () => {
    const data = emittedPayload(consoleObj, 'server_hall');
    assert.equal(holds({ ...data, roomId: 'lobby' }), false);
    assert.equal(holds(data, { flag2_submitted: false }), false, 'needs flag 2 submitted');
    assert.equal(holds(data, { hax_jammed: true }), false, 'not while HaX is jammed');
    assert.equal(holds(data, { ending: 'kill' }), false, 'not once an ending is set');
});

const { evaluateGlobalCondition } = await import(join(js, 'utils/conditional-text.js'));

// PX t-d: once a share is worked, or both have gone, the console's own line stops offering kill or trace.
test('the console line offers kill or trace only while it can still do either', () => {
    const base = Object.fromEntries(['head_start_killed', 'head_start_out', 'backdoor_channel_live', 'backdoor_closed', 'flag2_submitted']
        .map((k) => [k, scenario.globalVariables[k]]));
    const line = (vars) => {
        const g = { ...base, ...vars };
        return (consoleObj.observationVariants.find((v) => evaluateGlobalCondition(v.condition, g)) || { value: consoleObj.observations }).value;
    };
    assert.match(line({}), /^Locked/);
    assert.match(line({ flag2_submitted: true }), /kill it, or trace it/);
    for (const spent of [{ head_start_killed: 'zero_day' }, { head_start_killed: 'ghost' }, { head_start_killed: 'trace' }, { head_start_out: 'both' }, { head_start_out: 'zero_day' }, { head_start_out: 'none' }]) {
        const closed = line({ flag2_submitted: true, ...spent });
        const open = line({ flag2_submitted: true, backdoor_channel_live: true, ...spent });
        assert.doesNotMatch(closed, /kill|trace|backdoor/, JSON.stringify(spent));
        assert.doesNotMatch(closed, /shares/, 'never says both went');
        assert.doesNotMatch(open, /kill|trace/, JSON.stringify(spent));
        assert.match(open, /backdoor's queue is still open/, JSON.stringify(spent));
        assert.equal(line({ flag2_submitted: true, backdoor_channel_live: true, backdoor_closed: true, ...spent }), closed);
    }
});
