// BF-E1 (showcase fixes): four opt-in world changes, each inert unless its key is set.
//  E1-a hint "display": "panel" (examine panel, "already in your case file" on a repeat click)
//  E1-b commandBoard.statusOnly (no timeline, no POST bar)
//  E1-c scenario "ambientConsumables": false (decor cups and kettles are scenery)
//  E1-d requiresGlobal / lockedMessage on the coverage_decision_form branch
// Run with: node test/js/bf-e1-world.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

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

test('E1-d: the coverage_decision_form branch gates on minigameData.requiresGlobal before it starts', () => {
    const src = read('systems/interactions.js');
    const at = src.indexOf("sprite.scenarioData.type === 'coverage_decision_form'");
    const branch = src.slice(at, src.indexOf('startCoverageDecisionFormMinigame(sprite)', at));
    assert.match(branch, /minigameData\.requiresGlobal/);
    assert.match(branch, /lockedMessage/);
    assert.match(branch, /globalVariables\[formGate\] === true/);
    assert.ok(branch.indexOf('requiresGlobal') < branch.indexOf('return;'), 'the gate returns before the form opens');
});
