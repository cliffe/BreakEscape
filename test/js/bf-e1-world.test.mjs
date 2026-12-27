// BF-E1 (showcase fixes): four opt-in world changes, each inert unless its key is set.
//  E1-a hint "display": "panel" (examine panel, "already in your case file" on a repeat click)
//  E1-b commandBoard.statusOnly (no timeline, no POST bar)
//  E1-c scenario "ambientConsumables": false (decor cups and kettles are scenery)
//  E1-d requiresGlobal / lockedMessage on the coverage_decision_form branch
// Run with: node test/js/bf-e1-world.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const condTextSrc = () => read('utils/conditional-text.js').split("'./parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`);

globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {}, emit() {} } };
const grantStub = `export function grantFact(id) {
  const g = window.gameState.globalVariables, k = 'se_intel_' + id;
  if (g[k] === true) return { granted: false, id };
  g[k] = true; window.__grants.push(id); return { granted: true, id, label: 'Label ' + id };
}
export function readyToastText() { return ''; } export function readyToastTitle() { return ''; }`;
const { applyActions } = await import(dataUrl(read('systems/apply-actions.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl(condTextSrc())}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl(grantStub)}'`)));

const quietly = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
function setup() {
    window.gameState.globalVariables = {};
    window.__grants = [];
    window.__alerts = []; window.__panels = [];
    window.gameAlert = (...a) => window.__alerts.push(a);
    window.gameDisplay = (body, title, opts) => window.__panels.push({ body, title, opts });
}
const obj = { name: 'Floor plan', observations: 'A pinned plan.' };
const panelList = [
    { type: 'grant_fact', fact: 'plan_a' },
    { type: 'hint', display: 'panel', title: 'Floor plan', message: 'The north door is staff only.' }
];
const click = (list) => quietly(() => applyActions(list, { source: 'object_interact', objectData: obj }));

test('E1-a: click 1 opens a panel with no "already" line and the grant toast shows', () => {
    setup();
    click(panelList);
    assert.equal(window.__panels.length, 1);
    const p = window.__panels[0];
    assert.equal(p.title, 'Floor plan');
    assert.equal(p.opts.html, true);
    assert.match(p.body, /A pinned plan\./);
    assert.match(p.body, /The north door is staff only\./);
    assert.doesNotMatch(p.body, /already in your case file/);
    assert.deepEqual(window.__alerts.map(a => a[2]), ['Noted'], 'the clue toast, and no hint toast');
});

test('E1-a: click 2 re-shows the panel with the "already" line and no grant toast', () => {
    setup();
    click(panelList);
    window.__panels.length = 0; window.__alerts.length = 0;
    click(panelList);
    assert.equal(window.__panels.length, 1);
    assert.match(window.__panels[0].body, /Noted: already in your case file\./);
    assert.equal(window.__alerts.length, 0);
});

test('E1-a: the line needs every fact held; a list with a new fact shows none', () => {
    setup();
    window.gameState.globalVariables.se_intel_plan_a = true;
    click([{ type: 'grant_facts', facts: ['plan_a', 'plan_b'] }, panelList[1]]);
    assert.doesNotMatch(window.__panels[0].body, /already/);
});

test('E1-a: a deduction route-form grant (no fact ids) says "already" only once the runtime vouches for the route', () => {
    setup();
    const routeList = [panelList[1], { type: 'grant_facts', facts: [], route: 0, place: 'the log' }];
    const opts = { source: 'object_interact', objectId: 'gw', objectData: obj };
    const seen = [];
    window.deductionRuntime = { routeHeld: (o, n) => { seen.push([o.objectId, n]); return window.__held === true; } };
    window.__held = false;
    quietly(() => applyActions(routeList, opts));
    assert.doesNotMatch(window.__panels[0].body, /already/, 'first click: the claim has not settled');
    window.__held = true;
    quietly(() => applyActions(routeList, opts));
    assert.match(window.__panels[1].body, /Noted: already in your case file\./);
    assert.deepEqual(seen[1], ['gw', 0]);
    delete window.deductionRuntime;
    quietly(() => applyActions(routeList, opts));
    assert.doesNotMatch(window.__panels[2].body, /already/, 'no runtime: not held');
});

test('E1-a: a mixed list (plain id plus route) needs both halves held; a two-route list needs every route', () => {
    setup();
    const opts = { source: 'object_interact', objectId: 'gw', objectData: obj };
    const heldRoutes = new Set();
    window.deductionRuntime = { routeHeld: (o, n) => heldRoutes.has(n) };
    const mixed = [panelList[1], { type: 'grant_fact', fact: 'plan_a' }, { type: 'grant_facts', facts: [], route: 0 }];
    // route held, plain id not held
    heldRoutes.add(0);
    quietly(() => applyActions(mixed, opts));
    assert.doesNotMatch(window.__panels[0].body, /already/, 'the plain id is new');
    // plain id now held (the first run granted it), route not held
    heldRoutes.clear();
    quietly(() => applyActions(mixed, opts));
    assert.doesNotMatch(window.__panels[1].body, /already/, 'the route is not held');
    // both held
    heldRoutes.add(0);
    quietly(() => applyActions(mixed, opts));
    assert.match(window.__panels[2].body, /Noted: already in your case file\./);
    // two routes: one held is not enough
    const two = [panelList[1], { type: 'grant_facts', facts: [], route: 0 }, { type: 'grant_fact', route: 1 }];
    quietly(() => applyActions(two, opts));
    assert.doesNotMatch(window.__panels[3].body, /already/, 'route 1 is not held');
    heldRoutes.add(1);
    quietly(() => applyActions(two, opts));
    assert.match(window.__panels[4].body, /Noted: already in your case file\./);
    delete window.deductionRuntime;
});

test('E1-a: without display "panel" a hint is still a toast (no panel)', () => {
    setup();
    click([{ type: 'hint', title: 'T', message: 'Plain hint.' }]);
    assert.equal(window.__panels.length, 0);
    assert.equal(window.__alerts.length, 1);
    assert.equal(window.__alerts[0][0], 'Plain hint.');
    assert.equal(window.__alerts[0][2], 'T');
});

test('E1-b: statusOnly draws no timeline column and no POST bar; the default draws both', async () => {
    const { commandBoardLayoutHtml } = await import(dataUrl(read('minigames/command-board/command-board-layout.js')));
    const full = commandBoardLayoutHtml(false);
    assert.match(full, /cb-timeline-list/); assert.match(full, /cb-manual-post/);
    assert.doesNotMatch(full, /cb-status-only/);
    const only = commandBoardLayoutHtml(true);
    assert.doesNotMatch(only, /cb-timeline-list|cb-manual-post|cb-manual-input|cb-entry-bar/);
    assert.match(only, /cb-status-list/); assert.match(only, /cb-status-only/);
    assert.equal(commandBoardLayoutHtml(), full);
    assert.match(read('minigames/command-board/command-board-minigame.js'), /commandBoardLayoutHtml\(this\.boardConfig\.statusOnly === true\)/);
});

test('E1-c: ambientConsumables false makes decor kettles scenery; scenario objects and the default are unchanged', async () => {
    const { kindOf } = await import(dataUrl(read('systems/dispensers.js')));
    const decor = { objectId: 'room_kettle_1', name: 'kettle' };
    window.gameScenario = {};
    assert.equal(kindOf(decor), 'coffee');
    window.gameScenario = { ambientConsumables: true };
    assert.equal(kindOf(decor), 'coffee');
    window.gameScenario = { ambientConsumables: false };
    assert.equal(kindOf(decor), null);
    const scen = { objectId: 'k', roomId: 'r', name: 'kettle', scenarioData: { id: 'k', type: 'kettle' } };
    assert.equal(kindOf(scen), 'coffee', 'an authored object keeps its own dispenses setting');
    delete window.gameScenario;
});

test('E1-c: rooms.js makes the decor cup a pickup unless ambientConsumables is false', () => {
    assert.match(read('core/rooms.js'),
        /if \(cupName && window\.gameScenario\?\.ambientConsumables !== false\) \{/);
});

test('E1-d: the coverage_decision_form branch gates on minigameData.requiresGlobal (real interactions.js)', async () => {
    const { handleObjectInteraction, started, alerts } = await interactionsHarness();
    const form = (g) => ({ objectId: 'form', scenarioData: { id: 'form', type: 'coverage_decision_form', name: 'Review form',
        minigameData: { requiresGlobal: 'inspector_here', lockedMessage: 'Wait for the inspector.' } }, ...g });
    window.gameState = { globalVariables: {} };
    handleObjectInteraction(form());
    assert.equal(started.length, 0, 'global unset: the form does not open');
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0][0], 'Wait for the inspector.');
    window.gameState.globalVariables.inspector_here = true;
    handleObjectInteraction(form());
    assert.equal(started.length, 1, 'global true: the form opens');
    assert.equal(alerts.length, 1, 'and nothing more is said');
    // no requiresGlobal at all: opens as before
    const plain = form(); delete plain.scenarioData.minigameData;
    window.gameState = { globalVariables: {} };
    handleObjectInteraction(plain);
    assert.equal(started.length, 2);
});

test('E1-a (m3): the panel shows the observationVariants text that applies, not the base line', () => {
    setup();
    const o = { name: 'Tag', observations: 'A clean tag.', observationVariants: [{ condition: 'globalVars.tampered', value: 'The tag has been swapped.' }] };
    const list = [{ type: 'grant_fact', fact: 'tag_a' }, { type: 'hint', display: 'panel', title: 'Tag', message: 'Batch 7.' }];
    quietly(() => applyActions(list, { source: 'object_interact', objectData: o }));
    assert.match(window.__panels[0].body, /A clean tag\./);
    setup(); window.gameState.globalVariables.tampered = true;
    quietly(() => applyActions(list, { source: 'object_interact', objectData: o }));
    assert.match(window.__panels[0].body, /The tag has been swapped\./);
    assert.doesNotMatch(window.__panels[0].body, /A clean tag\./);
});

// A real interactions.js over stand-ins for its imports (the pattern of interactions-dropped-locked-pickup.test.mjs)
async function interactionsHarness() {
    const { writeFileSync, mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { pathToFileURL } = await import('node:url');
    const url = (src) => 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27');
    const condText = condTextSrc();
    const reqHint = read('systems/requires-item-hint.js').split("'../utils/conditional-text.js'").join(`'${url(condText)}'`);
    const stubs = {
        '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
        '../core/rooms.js': 'export const rooms={};', '../core/player.js': 'export function facePlayerToward(){}',
        './unlock-system.js': 'export function handleUnlock(){}', './doors.js': 'export function handleDoorInteraction(){}',
        './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
        './inventory.js': 'export function addToInventory(){ return Promise.resolve({ ok: true }); } export function createItemIdentifier(){return "";}',
        './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
        './apply-actions.js': 'export function applyActions(){}', '../utils/conditional-text.js': condText,
        '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
        './npc-reach.js': 'export function npcReachDistSq(){return 0;}',
        './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
        './combat-input.js': 'export function showPastTalkingToast(){}',
        './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
        './talk-closed.js': 'export function refuseTalkIfClosed(){return false;} export function talkClosedByScene(){return false;}',
        './interaction-walls.js': 'export function interactionLineClear(){return true;}',
        '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }', './requires-item-hint.js': reqHint,
        './pc-policy.js': read('systems/pc-policy.js'),
        './interaction-reach.js': 'export * from "' + new URL('../../public/break_escape/js/systems/interaction-reach.js', import.meta.url).href + '"; export function reachX(){return 0;} export function reachY(){return 0;} export function reachYSeated(){return 0;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}',
        './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
        '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
        '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
        './inventory-menu.js': 'export function hasTriggerOnInteract(){return false;} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
    };
    let src = read('systems/interactions.js');
    for (const [spec, body] of Object.entries(stubs)) {
        const before = src;
        src = src.split(`'${spec}'`).join(`'${url(body)}'`);
        if (src === before) throw new Error(`import specifier not found to stub: ${spec}`);
    }
    const dir = mkdtempSync(join(tmpdir(), 'bf-e1d-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    writeFileSync(join(dir, 'interactions.mjs'), src);
    const started = [], alerts = [];
    globalThis.window = Object.assign(globalThis.window || {}, {
        gameScenario: {}, player: { x: 0, y: 0 }, inventory: { items: [] }, MinigameFramework: { currentMinigame: null },
        gameAlert: (...a) => alerts.push(a), startCoverageDecisionFormMinigame: (s) => started.push(s)
    });
    let handleObjectInteraction;
    try {
        ({ handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href));
    } finally {
        rmSync(dir, { recursive: true, force: true }); // the module is loaded; the temp folder is not needed after the import
    }
    return { handleObjectInteraction, started, alerts };
}
