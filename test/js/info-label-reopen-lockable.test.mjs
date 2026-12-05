// S3 (CA shared engine pass): a minigame the code reopens by itself (episode runner kiosk return) carries
// params.lockable and no E; the caption latches off that object until the player moves a tile.
// Intended: any code-opened minigame with params.lockable latches (campaign ones too), only hiding a caption until the player moves.
// Run with: node test/js/info-label-reopen-lockable.test.mjs
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'info-label-'));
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
const { pickInteractable } = await import(pathToFileURL(join(dir, 'reach.js')));
const { createInfoLabel, updateInfoLabel, setHudLabel, clearHudLabel, noteInteractionSource, _resetForTests } = await import(pathToFileURL(join(dir, 'info-label.js')));
createInfoLabel();

let pcText = "Chris's PC. Your keylogger is clipped inline on the cable behind it.";
const pc = { x: 300, y: 300, active: true, interactable: true, visible: true, scenarioData: { observations: () => pcText } };
const reader = { x: 600, y: 100, active: true, interactable: true, visible: true, scenarioData: { observations: 'The badge reader on the records door.' } };
window.rooms = { open_plan: { objects: { pc, reader } } };
const tick = (x, y) => { window.player = { x, y, direction: 'up' }; clock += 150; updateInfoLabel(); };
beforeEach(() => { _resetForTests(); });
// E on a sprite, then its minigame opens and closes while the player stays put
const runMinigame = (sprite, x, y) => {
    noteInteractionSource(sprite);
    window.MinigameFramework = { currentMinigame: {} };
    tick(x, y);
    window.MinigameFramework = { currentMinigame: null };
};
const pickTarget = () => pickInteractable(window.player, { rooms: window.rooms, range: 64, rangeSq: 4096, npcReachDistSq: (p, s, d) => s.__reachSq ?? d, lineClear: () => true })?.target;
const shown = () => (classes.has('visible') ? label.textContent : null);
const open = (params) => { window.MinigameFramework = { currentMinigame: { params } }; };
const close = () => { window.MinigameFramework = { currentMinigame: null }; };

test('E opens, closes (latched), then the engine reopens with params.lockable and no E: still latched after that close', () => {
    tick(300, 330);
    assert.equal(shown(), pcText);
    runMinigame(pc, 300, 330);
    tick(300, 330);
    assert.equal(shown(), null, 'latched after the E open');
    tick(300, 330);
    open({ lockable: pc, resume: true });          // no noteInteractionSource: the runner reopened it
    tick(300, 330);
    assert.equal(shown(), null, 'covered while open');
    close();
    tick(300, 330);
    assert.equal(shown(), null, 'latched after the engine reopen closes');
    tick(300, 335);
    assert.equal(shown(), null, 'still latched under a tile of movement');
    tick(300, 420);
    tick(300, 330);
    assert.equal(shown(), pcText, 'back once the player has moved');
});

test('a reopen whose lockable is not the pick latches nothing', () => {
    tick(300, 330);
    open({ lockable: reader });
    tick(300, 330);
    close();
    tick(300, 330);
    assert.equal(shown(), pcText);
});

test('a minigame with no lockable and no E latches nothing', () => {
    tick(300, 330);
    open({ resume: true });
    tick(300, 330);
    close();
    tick(300, 330);
    assert.equal(shown(), pcText);
    window.MinigameFramework = { currentMinigame: {} };   // no params at all
    tick(300, 330);
    close();
    tick(300, 330);
    assert.equal(shown(), pcText);
});

test('a fresh E source wins over params.lockable', () => {
    tick(300, 330);
    noteInteractionSource(pc);
    open({ lockable: reader });
    tick(300, 330);
    close();
    tick(300, 330);
    assert.equal(shown(), null, 'latched off the E object, not the lockable');
});
