// S3 (CA shared engine pass): a minigame the code reopens by itself (episode runner kiosk return) carries
// params.lockable and no E; the caption latches off that object until the player moves a tile.
// Intended: any code-opened minigame with params.lockable latches (campaign ones too), only hiding a caption until the player moves.
// Run with: node test/js/info-label-reopen-lockable.test.mjs
import './helpers/phaser-alive-fs.mjs';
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

// ---- R1 m1/m2 follow-ups ----
const door = { x: 300, y: 380, active: true, interactable: true, visible: true, doorProperties: { direction: 'north', door_sign: 'Records. Staff only.' } };
const latchedPc = () => {            // E open + close at the pc, latch held
    tick(300, 330);
    runMinigame(pc, 300, 330);
    tick(300, 330);
    assert.equal(shown(), null, 'latched');
};

test('stale E: E on a door that opens no minigame, then a code reopen of the pc within 10 s, still latches the pc', () => {
    tick(300, 330);
    noteInteractionSource(door);           // E on something that opened nothing
    clock += 3000;
    open({ lockable: pc, resume: true });
    tick(300, 330);
    close();
    tick(300, 330);
    assert.equal(shown(), null, 'latched off the lockable, not the stale door');
    tick(300, 420);
    tick(300, 330);
    assert.equal(shown(), pcText);
});

test('a lockable copy (not a sprite) leaves a fresh E source in charge', () => {
    tick(300, 330);
    noteInteractionSource(pc);
    open({ lockable: { ...pc } });
    tick(300, 330);
    close();
    tick(300, 330);
    assert.equal(shown(), null, 'latched off the E object');
});

test('a door as the lockable latches its sign', () => {
    window.rooms = { open_plan: { objects: { pc, reader }, doorSprites: { d: door } } };
    try {
        tick(300, 400);
        assert.equal(pickTarget(), door, 'door is the pick');
        assert.equal(shown(), door.doorProperties.door_sign);
        open({ lockable: door });
        tick(300, 400);
        close();
        tick(300, 400);
        assert.equal(shown(), null, 'latched on the door');
        tick(300, 520);
        tick(300, 400);
        assert.equal(shown(), door.doorProperties.door_sign, 'back after moving off');
    } finally {
        window.rooms = { open_plan: { objects: { pc, reader } } };
    }
});

test('a different interactable coming into range while latched shows its caption, and the latch lifts later', () => {
    latchedPc();
    const other = { x: 300, y: 340, active: true, interactable: true, visible: true, scenarioData: { observations: 'A filing cabinet.' } };
    window.rooms = { open_plan: { objects: { pc, reader, other } } };
    try {
        tick(300, 345);                    // other is nearer than the pc now
        assert.equal(pickTarget(), other);
        assert.equal(shown(), 'A filing cabinet.');
        tick(300, 330);                    // back at the pc spot: pick is other or pc, latch still on the pc
        if (pickTarget() === pc) assert.equal(shown(), null, 'pc still latched');
        tick(300, 500);
        window.rooms = { open_plan: { objects: { pc, reader } } };
        tick(300, 330);
        assert.equal(shown(), pcText, 'latch lifted after moving away');
    } finally {
        window.rooms = { open_plan: { objects: { pc, reader } } };
    }
});

test('leaving reach after the latch lifts it', () => {
    latchedPc();
    tick(300, 900);                        // nothing in reach
    assert.equal(shown(), null);
    tick(300, 330);                        // straight back, no 32 px move from the latch point
    assert.equal(shown(), pcText, 'latch gone once reach was left');
});

test('the object text changing lifts a reopen latch', () => {
    tick(300, 330);
    open({ lockable: pc, resume: true });
    tick(300, 330);
    close();
    tick(300, 330);
    assert.equal(shown(), null);
    const old = pcText;
    pcText = 'Chris is logged in.';
    try {
        tick(300, 330);
        assert.equal(shown(), pcText, 'new text shows');
    } finally { pcText = old; }
});

test('the move threshold is 32 px: 31 held, 33 lifted', () => {
    latchedPc();
    tick(300, 361);
    assert.equal(shown(), null, '31 px held');
});

test('33 px lifts the latch', () => {
    tick(300, 330);
    runMinigame(pc, 300, 330);
    tick(300, 330);
    assert.equal(shown(), null);
    tick(300, 363);
    assert.equal(shown(), pcText, '33 px lifted');
});

// EH Fight A (touch X): the lock window opened by E closes, then the contents window opens by itself a second
// later with params.containerItem (a copy that shares the case's id, no E). After that close the case's caption
// stays off: it has done its job.
const tabletCase = { x: 900, y: 900, active: true, interactable: true, visible: true,
    scenarioData: { id: 'case_1', name: 'Tablet case', observations: 'A padded case.' } };

test('lock window, gap, then the contents window (a copy, no E): the caption stays latched after it closes', () => {
    window.rooms = { open_plan: { objects: { pc, reader, tabletCase } } };
    tick(900, 930);
    assert.ok(shown(), 'caption up beside the case');
    runMinigame(tabletCase, 900, 930);            // the lock window, opened by E
    for (let i = 0; i < 7; i++) tick(900, 930);   // the gap before the contents window
    assert.equal(shown(), null, 'latched in the gap');
    open({ containerItem: { ...tabletCase, scenarioData: { ...tabletCase.scenarioData } } });
    tick(900, 930);
    close();
    tick(900, 930);
    assert.equal(shown(), null, 'still latched after the contents window closes');
    tick(900, 1030);
    tick(900, 930);
    assert.ok(shown(), 'back once the player has moved');
});

test('a scenario quiet moment (timer quietMs) blanks the caption, and it returns after', () => {
    tick(300, 330);
    assert.equal(shown(), pcText);
    let left = 1000;
    window.scenarioQuietLeftMs = () => left;
    tick(300, 330);
    assert.equal(shown(), null, 'no caption in the quiet moment');
    setHudLabel('Music Controls');
    assert.equal(shown(), null, 'a hover caption is not shown either');
    setHudLabel('');
    left = 0;
    tick(300, 330);
    assert.equal(shown(), pcText);
    delete window.scenarioQuietLeftMs;
});
