// Caption follows a pending tap walk-to target and is cleared (text and all) while a minigame is open.
// Run with: node test/js/info-label-tap-target.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'info-label-tap-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'constants.js'), 'export const INTERACTION_RANGE = 64; export const INTERACTION_RANGE_SQ = 64 * 64;');
writeFileSync(join(dir, 'conditional-text.js'),
    'export function resolveObjectField(data, field, fallback) { const v = data && data[field]; return typeof v === "function" ? v() : (v || fallback); }');
writeFileSync(join(dir, 'display-dashes.js'), 'export const displayDashes = t => t;');
writeFileSync(join(dir, 'computer-keywords.js'), readFileSync(join(js, 'utils/computer-keywords.js'), 'utf8'));
writeFileSync(join(dir, 'pc-observations.js'), readFileSync(join(js, 'utils/pc-observations.js'), 'utf8'));
writeFileSync(join(dir, 'walls.js'), 'export const interactionLineClear = () => true;');
writeFileSync(join(dir, 'reach-real.js'), readFileSync(new URL('../../public/break_escape/js/systems/interaction-reach.js', import.meta.url), 'utf8'));
writeFileSync(join(dir, 'reach.js'), "export * from './reach-real.js'; export const reachX = o => o.x; export const reachY = o => o.y; export const reachYSeated = o => o.y; export const aimX = o => o.x; export const aimY = o => o.y; export const aimDiff = () => ({ diff: 0 });");
const code = readFileSync(join(js, 'ui/info-label.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants.js'")
    .replace("'../utils/conditional-text.js'", "'./conditional-text.js'")
    .replace("'../utils/display-dashes.js'", "'./display-dashes.js'")
    .replace("'../utils/pc-observations.js'", "'./pc-observations.js'")
    .replace("'../systems/interaction-walls.js'", "'./walls.js'")
    .replace("'../systems/interaction-reach.js'", "'./reach.js'")
    .replace("'../systems/npc-reach.js'", "'./npc-reach.js'");
writeFileSync(join(dir, 'npc-reach.js'), 'export function npcReachDistSq(p, s, d){return s.__reachSq ?? d;}');
writeFileSync(join(dir, 'info-label.js'), code);

const classes = new Set();
const label = { id: 'hud-info-label', textContent: '', setAttribute() {},
    classList: { add: c => classes.add(c), remove: c => classes.delete(c) } };
let created = null;
globalThis.document = {
    getElementById: () => created,
    createElement: () => label,
    body: { appendChild: el => { created = el; } },
};
let clock = 0;
globalThis.performance = { now: () => clock };
globalThis.window = {};
const { createInfoLabel, updateInfoLabel, setHudLabel, clearHudLabel, noteInteractionSource, _resetForTests } = await import(pathToFileURL(join(dir, 'info-label.js')));
createInfoLabel();

const fridge = { x: 300, y: 300, active: true, interactable: true, visible: true, scenarioData: { name: 'Bar fridge', observations: "Kwame's under-counter fridge." } };
const tablet = { x: 330, y: 300, active: true, interactable: true, visible: true, scenarioData: { name: 'Tablet', observations: "Wrona's tablet." } };
window.rooms = { bar: { objects: { fridge, tablet } } };
// the fridge is nearer than the tablet from (296, 300)
const tick = (x = 296) => { window.player = { x, y: 300, direction: 'up' }; clock += 150; updateInfoLabel(); };
const shown = () => (classes.has('visible') ? label.textContent : null);
beforeEach(() => {
    _resetForTests();
    clearHudLabel();
    window.MinigameFramework = { currentMinigame: null };
    delete window.__pendingTapUse; delete window.__pendingNpcTalk; delete window.__pendingDoorUse;
    delete window.__pendingOverlapWalk; delete window.__pendingGateWalk; delete window.__pendingHandoverWalk;
});

test('(c) no tap target, no minigame: the nearest in-reach caption shows', () => {
    tick();
    assert.match(shown(), /fridge/i);
});

test('(c) hover text still wins', () => {
    tick();
    setHudLabel('Inventory');
    tick();
    assert.equal(shown(), 'Inventory');
    clearHudLabel();
    assert.match(shown(), /fridge/i);
});

test('(a) a pending tap use shows its own target, not the nearest object', () => {
    window.__pendingTapUse = () => ({ obj: tablet });
    tick();
    assert.match(shown(), /tablet/i);
    assert.doesNotMatch(shown(), /fridge/i);
});

test('(a) a pending tap on a person or door shows nothing', () => {
    tick();
    assert.match(shown(), /fridge/i);
    window.__pendingNpcTalk = () => ({ obj: { _isNPC: true } });
    tick();
    assert.equal(shown(), null);
    delete window.__pendingNpcTalk;
    window.__pendingDoorUse = () => ({ obj: { doorProperties: {} } });
    tick();
    assert.equal(shown(), null);
});

test('(a) the nearest caption returns when the tap target clears', () => {
    window.__pendingTapUse = () => ({ obj: tablet });
    tick();
    window.__pendingTapUse = () => null;
    tick();
    assert.match(shown(), /fridge/i);
});

test('(b) an open minigame clears the caption text from the DOM', () => {
    tick();
    assert.match(shown(), /fridge/i);
    window.MinigameFramework = { currentMinigame: {} };
    tick();
    assert.equal(shown(), null);
    assert.equal(label.textContent, '');
});

test('(b) a minigame opened after a tap walk clears the caption', () => {
    window.__pendingTapUse = () => ({ obj: tablet });
    tick();
    assert.match(shown(), /tablet/i);
    window.__pendingTapUse = () => null;
    window.MinigameFramework = { currentMinigame: {} };
    tick();
    assert.equal(label.textContent, '');
    assert.equal(shown(), null);
});

test('T15 (minor 2) after a minigame opened by a tap walk closes, the caption stays off for that object until the player moves a tile', () => {
    window.__pendingTapUse = () => ({ obj: tablet });
    tick(334);
    assert.match(shown(), /tablet/i);
    noteInteractionSource(tablet);
    window.MinigameFramework = { currentMinigame: {} };
    tick(334);
    window.MinigameFramework = { currentMinigame: null };
    window.__pendingTapUse = () => null;
    tick(334);
    assert.equal(shown(), null, 'the latch hides the tablet, which is the pick');
    tick(296);
    assert.match(shown(), /fridge/i);
});

test('T16 (minor 1) overlap and gate walks show nothing; the hand-over walk names its object', () => {
    window.__pendingOverlapWalk = () => ({ obj: [fridge, tablet], at: Date.now() });
    tick();
    assert.equal(shown(), null);
    delete window.__pendingOverlapWalk;
    window.__pendingGateWalk = () => ({ door: { doorProperties: {} }, at: Date.now() });
    tick();
    assert.equal(shown(), null);
    delete window.__pendingGateWalk;
    window.__pendingHandoverWalk = () => ({ obj: tablet, at: Date.now() });
    tick();
    assert.match(shown(), /tablet/i);
    assert.doesNotMatch(shown(), /fridge/i);
});
