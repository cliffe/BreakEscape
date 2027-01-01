// Playtest E3 (lab_physical_pentest): "the info line at the bottom goes stale". It did
// not reproduce: in the screenshots the player was still standing in reach of the object
// the line described. The line is a proximity label, recomputed from the player's
// position every 100 ms. These tests pin that down: it shows the nearest thing in reach,
// follows the object's current observations, and clears once the player walks away.
// Run with: node test/js/info-label-proximity.test.mjs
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
const { createInfoLabel, updateInfoLabel, setHudLabel, clearHudLabel, noteInteractionSource, dismissCaptionFor, _resetForTests } = await import(pathToFileURL(join(dir, 'info-label.js')));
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

test('the line shows the thing in reach and clears when the player walks away', () => {
    tick(300, 330);
    assert.equal(shown(), pcText);
    tick(300, 420);                       // 120 px away: out of reach
    assert.equal(shown(), null);
    tick(600, 130);
    assert.equal(shown(), 'The badge reader on the records door.');
    tick(450, 250);                       // between the two, in reach of neither
    assert.equal(shown(), null);
});

test('the line follows the object as its observations change', () => {
    tick(300, 330);
    assert.equal(shown(), pcText);
    pcText = "Chris's PC. Your keylogger behind it has recorded his password.";
    tick(300, 330);
    assert.equal(shown(), pcText);
});

test('a HUD hover overrides the line only until the hover ends', () => {
    tick(300, 330);
    setHudLabel('Lockpick set');
    tick(300, 420);
    assert.equal(shown(), 'Lockpick set');
    clearHudLabel();
    assert.equal(shown(), null, 'back to the proximity text, which is nothing out of reach');
});

test('on a screen that cannot hover a tap shows the label briefly (UX slice 16 R2 m1)', async () => {
    const { TOUCH_LABEL_MS } = await import(pathToFileURL(join(dir, 'info-label.js')));
    const listeners = [];
    document.addEventListener = (type, fn) => listeners.push({ type, fn });
    document.removeEventListener = (type, fn) => {
        const i = listeners.findIndex((l) => l.type === type && l.fn === fn);
        if (i >= 0) listeners.splice(i, 1);
    };
    window.matchMedia = (q) => ({ matches: q === '(hover: none)' });
    try {
        tick(300, 420);                       // nothing in reach
        setHudLabel('Music Controls');
        assert.equal(shown(), 'Music Controls', 'the tap shows the name');
        assert.equal(listeners.filter((l) => l.type === 'pointerdown').length, 1);
        await new Promise((r) => setTimeout(r, TOUCH_LABEL_MS + 50));
        assert.equal(shown(), null, 'gone after the delay');
        assert.equal(listeners.length, 0, 'the tap listener is removed');

        tick(300, 330);                       // the PC in reach
        setHudLabel('Lockpick set');
        assert.equal(shown(), 'Lockpick set');
        listeners.find((l) => l.type === 'pointerdown').fn({});
        assert.equal(shown(), pcText, 'the next tap anywhere brings the proximity line back');
        assert.equal(listeners.length, 0);
    } finally {
        delete window.matchMedia;
        delete document.addEventListener;
        delete document.removeEventListener;
        clearHudLabel();
    }
});

test('an object that is taken or hidden stops being described', () => {
    tick(300, 330);
    pc.active = false;
    tick(300, 330);
    assert.equal(shown(), null);
    pc.active = true;
});

test('the world line goes quiet under a confirm dialog, an action menu or a minigame (UX R1)', async () => {
    const { worldCaptionCovered } = await import(pathToFileURL(join(dir, 'info-label.js')));
    tick(300, 330);
    assert.equal(shown(), pcText);
    let overlay = null;
    document.querySelector = (sel) => (sel === '.game-confirm-overlay' ? overlay : null);
    overlay = {};
    tick(300, 330);
    assert.equal(shown(), null, 'confirm open');
    overlay = null;
    tick(300, 330);
    assert.equal(shown(), pcText, 'back once it closes');
    window.isInteractionMenuOpen = () => true;
    tick(300, 330);
    assert.equal(shown(), null, 'menu open');
    window.isInteractionMenuOpen = () => false;
    noteInteractionSource(pc);
    window.MinigameFramework = { currentMinigame: {} };
    assert.equal(worldCaptionCovered(), true);
    tick(300, 330);
    assert.equal(shown(), null, 'minigame open');
    window.MinigameFramework = { currentMinigame: null };
    delete document.querySelector;
    tick(300, 330);
    assert.equal(shown(), null, 'latched off: still beside the object that opened the minigame');
    tick(300, 420);                       // walk away
    tick(300, 330);
    assert.equal(shown(), pcText, 'back once the player has left reach and returned');
});

test('after a minigame closes the caption stays off until the player leaves or re-targets', () => {
    tick(300, 330);
    assert.equal(shown(), pcText);
    runMinigame(pc, 300, 330);
    tick(300, 330);
    assert.equal(shown(), null, 'latched');
    tick(300, 335);
    assert.equal(shown(), null, 'still latched while beside the same object');
    tick(600, 130);                       // re-target: the badge reader
    assert.equal(shown(), 'The badge reader on the records door.');
    tick(300, 330);                       // the PC again: the latch was cleared by moving off it
    assert.equal(shown(), pcText);
});

test('a second minigame on the same object latches again', () => {
    tick(300, 330);
    runMinigame(pc, 300, 330);
    tick(300, 330);
    assert.equal(shown(), null);
    runMinigame(pc, 300, 330);
    tick(300, 330);
    assert.equal(shown(), null);
    tick(300, 420);
    tick(300, 330);
    assert.equal(shown(), pcText);
});

test('a world speech bubble does not hide the caption (npc-world-bubbles keeps bubbles off it)', () => {
    tick(300, 330);
    window.npcWorldBubbles = { bubbles: new Map([['npc1', { box: { visible: true } }]]) };
    tick(300, 330);
    assert.equal(shown(), pcText);
    delete window.npcWorldBubbles;
});

test('a passing NPC for a tick does not lift the latch (m1)', () => {
    tick(300, 330);
    runMinigame(pc, 300, 330);
    tick(300, 330);
    assert.equal(shown(), null, 'latched');
    const npc = { x: 300, y: 310, active: true, interactable: true, visible: true, _isNPC: true, npcId: 'passer', scenarioData: {} };
    window.rooms.open_plan.npcSprites = [npc];
    window.npcManager = { getNPC: () => ({ observations: 'A colleague on the way to the coffee machine.' }) };
    try {
        tick(300, 330);
        assert.equal(pickTarget(), npc, 'the NPC is the pick for this tick');
        assert.equal(shown(), 'A colleague on the way to the coffee machine.', 'it shows its own caption');
        window.rooms.open_plan.npcSprites = [];
        tick(300, 330);
        assert.equal(shown(), null, 'the kiosk caption does not return once the NPC has passed');
    } finally {
        delete window.rooms.open_plan.npcSprites;
        delete window.npcManager;
    }
});

test('a minigame with no world target latches nothing: Notes at a keypad, a call (m2)', () => {
    tick(300, 330);
    assert.equal(shown(), pcText);
    // opened with no interaction on the pc (a tray item, an incoming call, a bark phone)
    window.MinigameFramework = { currentMinigame: {} };
    tick(300, 330);
    assert.equal(shown(), null, 'covered while open');
    window.MinigameFramework = { currentMinigame: null };
    tick(300, 330);
    assert.equal(shown(), pcText, 'caption stays');
    // a tray item whose temp sprite is not in the world
    runMinigame({ scenarioData: { name: 'Notes' } }, 300, 330);
    tick(300, 330);
    assert.equal(shown(), pcText, 'a different sprite is not the pick');
    // an old interaction does not arm a later call
    noteInteractionSource(pc);
    clock += 10000;
    window.MinigameFramework = { currentMinigame: {} };
    tick(300, 330);
    window.MinigameFramework = { currentMinigame: null };
    tick(300, 330);
    assert.equal(shown(), pcText, 'stale source ignored');
});

test('the latch releases when the object text changes (m3)', () => {
    tick(300, 330);
    runMinigame(pc, 300, 330);
    tick(300, 330);
    assert.equal(shown(), null, 'latched');
    pcText = 'Chris logged in. A mail about the audit is open.';
    tick(300, 330);
    assert.equal(shown(), pcText, 'new text shows');
    // text that changed during the minigame itself (a login) is not hidden either
    tick(300, 330);
    noteInteractionSource(pc);
    window.MinigameFramework = { currentMinigame: {} };
    tick(300, 330);
    pcText = 'Chris logged in. The audit mail is now marked read.';
    window.MinigameFramework = { currentMinigame: null };
    tick(300, 330);
    assert.equal(shown(), pcText, 'result of the minigame is shown');
});

// ---- the object's name ahead of the line (docs/IDEAS_BACKLOG.md, "Tie the info line to the highlighted object")
test('infoLineParts: a name goes ahead of the text', async () => {
    const { infoLineParts } = await import(pathToFileURL(join(dir, 'info-label.js')));
    assert.deepEqual(infoLineParts('Snack machine', 'Crisps, chocolate and one sad sandwich. Takes cards.'),
        { name: 'Snack machine', text: 'Crisps, chocolate and one sad sandwich. Takes cards.' });
});

test('infoLineParts: no name, an empty text, or a name already opening the text shows the text alone', async () => {
    const { infoLineParts } = await import(pathToFileURL(join(dir, 'info-label.js')));
    assert.equal(infoLineParts(null, 'Hello').name, null);
    assert.equal(infoLineParts('  ', 'Hello').name, null);
    assert.equal(infoLineParts('Wall socket', '').name, null);
    assert.equal(infoLineParts('Wall socket', 'Wall socket').name, null, 'text that is the name');
    assert.equal(infoLineParts('Wall socket', 'wall socket, still warm.').name, null, 'case-insensitive');
    assert.equal(infoLineParts('Coffee machine', 'Coffee machine Press E to pour.').name, null);
    assert.equal(infoLineParts('PC', 'PCs hum. Nobody is logged in.').name, 'PC', 'a longer first word is not the name');
});

test('infoLineParts: a very long name is cut with an ellipsis', async () => {
    const { infoLineParts, INFO_NAME_MAX } = await import(pathToFileURL(join(dir, 'info-label.js')));
    const out = infoLineParts('X'.repeat(80), 'Text.');
    assert.ok(out.name.length <= INFO_NAME_MAX);
    assert.ok(out.name.endsWith('…'));
});

test('the line renders the name in its own span and the text as a text node, never as HTML', () => {
    const made = [];
    const mk = (tag) => { const el = { tag, children: [], className: '', textContent: '' }; el.appendChild = c => { el.children.push(c); }; return el; };
    const saved = { createElement: document.createElement, createTextNode: document.createTextNode };
    const root = mk('div');
    root.classList = label.classList; root.setAttribute = () => {};
    // the real label element is already created; swap the module's target by recreating through the stub
    document.createElement = (tag) => { const el = mk(tag); made.push(el); return el; };
    document.createTextNode = (t) => ({ text: t });
    try {
        label.appendChild = (c) => { label.children = (label.children || []).concat(c); };
        window.rooms = { open_plan: { objects: { snack: { x: 300, y: 300, active: true, interactable: true, visible: true,
            scenarioData: { name: 'Snack <b>machine</b>', observations: '<img src=x onerror=alert(1)> Takes cards.' } } } } };
        label.children = [];
        tick(300, 330);
        assert.equal(label.children.length, 2);
        assert.equal(label.children[0].className, 'hud-info-name');
        assert.equal(label.children[0].textContent, 'Snack <b>machine</b>:');
        assert.equal(label.children[1].text, ' <img src=x onerror=alert(1)> Takes cards.');
        assert.equal(label.textContent, '', 'the old text is cleared');
    } finally {
        document.createElement = saved.createElement;
        document.createTextNode = saved.createTextNode;
        delete label.appendChild;
        window.rooms = { open_plan: { objects: { pc, reader } } };
        tick(0, 0);
    }
});

test('an object without a name keeps the plain text line', () => {
    tick(300, 330);
    assert.equal(shown(), pcText);
});

test('the source window is about 10 s: a minigame that opens 9 s after E still latches, one after 11 s does not', async () => {
    const { SOURCE_MAX_AGE } = await import(pathToFileURL(join(dir, 'info-label.js')));
    assert.equal(SOURCE_MAX_AGE, 10000);
    for (const [wait, latched] of [[9000, true], [11000, false]]) {
        _resetForTests();
        tick(300, 330);
        noteInteractionSource(pc);
        clock += wait;
        window.MinigameFramework = { currentMinigame: {} };
        tick(300, 330);
        window.MinigameFramework = { currentMinigame: null };
        tick(300, 330);
        assert.equal(shown(), latched ? null : pcText, `${wait} ms`);
    }
});

test('the latch releases once the player has moved more than 32 px (n5)', async () => {
    const { LATCH_MOVE_SQ } = await import(pathToFileURL(join(dir, 'info-label.js')));
    assert.equal(LATCH_MOVE_SQ, 32 * 32);
    tick(300, 330);
    runMinigame(pc, 300, 330);
    tick(300, 330);
    assert.equal(shown(), null, 'latched');
    tick(300, 330 + 32);                  // exactly 32 px: still latched
    assert.equal(shown(), null, 'at 32 px');
    tick(300, 330 + 33);                  // 33 px: released
    assert.equal(shown(), pcText, 'past 32 px');
});

test('new words lift the lanes\' hud-lane-yield, so a short caption after a long hidden one is measured afresh', () => {
    pcText = 'A long line of words.';
    tick(300, 310);
    assert.ok(classes.has('visible'));
    classes.add('hud-lane-yield');
    tick(300, 311);
    assert.ok(classes.has('hud-lane-yield'), 'the same words stay aside');
    pcText = 'Short.';
    tick(300, 312);
    assert.ok(!classes.has('hud-lane-yield'));
});

test('someone attacking has no line over the fight; it comes back once they are down', () => {
    const state = { hostile: false, ko: false };
    const foe = { x: 900, y: 900, active: true, visible: true, _isNPC: true, npcId: 'foe' };
    window.rooms.yard = { objects: {}, npcSprites: [foe] };
    window.npcManager = { getNPC: () => ({ id: 'foe', displayName: 'A deep one' }) };
    window.npcHostileSystem = { isNPCHostile: () => state.hostile, isNPCKO: () => state.ko };
    try {
        tick(900, 910);
        assert.equal(shown(), 'A deep one');
        state.hostile = true;
        tick(900, 910);
        assert.equal(pickTarget(), foe, 'the pick itself does not change');
        assert.equal(shown(), null);
        state.ko = true;
        tick(900, 910);
        assert.equal(shown(), pickTarget() === foe ? 'A deep one' : null);
    } finally {
        delete window.rooms.yard; delete window.npcManager; delete window.npcHostileSystem;
    }
});

test('a door sign (the room name) is held while a fight is on; object lines are not', () => {
    const door = { x: 900, y: 300, active: true, visible: true, doorProperties: { door_sign: 'Server Room', roomId: 'open_plan', connectedRoom: 'b', direction: 'north' } };
    window.rooms.open_plan.doorSprites = { d: door };
    try {
        window.playerInFight = () => true;
        tick(900, 330);
        assert.equal(shown(), null);
        tick(300, 330);
        assert.equal(shown(), pcText);
        window.playerInFight = () => false;
        tick(900, 330);
        assert.equal(shown(), 'Server Room');
    } finally {
        delete window.playerInFight;
        delete window.rooms.open_plan.doorSprites;
    }
});

test('in the fight view (body.hud-fight) every walk-near caption is held: one already up clears, and they come back after (pi1 stage 4a)', () => {
    const body = document.body;
    const on = new Set();
    body.classList = { contains: c => on.has(c) };
    const door = { x: 900, y: 300, active: true, visible: true, doorProperties: { door_sign: 'Server Room', roomId: 'open_plan', connectedRoom: 'b', direction: 'north' } };
    window.rooms.open_plan.doorSprites = { d: door };
    try {
        tick(300, 330);
        assert.equal(shown(), pcText, 'up before the fight');
        on.add('hud-fight');
        tick(300, 330);
        assert.equal(shown(), null, 'cleared on the next tick once the class is on');
        tick(900, 330);
        assert.equal(shown(), null, 'a door sign too, even with no playerInFight hook');
        // a tap walk-to an object in the fight names nothing either
        window.__pendingTapUse = () => ({ obj: pc, at: Date.now() });
        tick(300, 420);
        assert.equal(shown(), null, 'the tap-pending branch holds it too');
        delete window.__pendingTapUse;
        on.delete('hud-fight');
        tick(300, 330);
        assert.equal(shown(), pcText, 'back after the fight');
        tick(900, 330);
        assert.equal(shown(), 'Server Room');
    } finally {
        delete window.__pendingTapUse;
        delete body.classList;
        delete window.rooms.open_plan.doorSprites;
    }
});

test('a refusal takes the receptacle’s own line down until the player moves off (inventory bag)', () => {
    tick(600, 130);
    assert.equal(shown(), 'The badge reader on the records door.');
    dismissCaptionFor(reader);
    assert.equal(shown(), null, 'the toast speaks alone');
    tick(600, 132);
    assert.equal(shown(), null, 'and the line stays off while they stand there');
    tick(600, 420);
    tick(600, 130);
    assert.equal(shown(), 'The badge reader on the records door.', 'walking back shows it again');
});

test('a tap that noted a clue object\'s fact hushes its line until the player moves away (topic clues only)', () => {
    const shelf = { x: 900, y: 900, active: true, interactable: true, visible: true, name: 'Bookshelf',
        scenarioData: { id: 'dara_shelf', name: 'Bookshelf', clueText: true, observations: 'A shelf of old lighthouses.' } };
    window.rooms.open_plan.objects.shelf = shelf;
    tick(900, 930);
    assert.match(shown(), /lighthouses/);
    window.hushHeldLine('dara_shelf');    // the runtime, as the claim answers
    shelf.scenarioData.observations = "Nothing here you don't already have.";
    tick(900, 930);
    assert.equal(shown(), null, 'only "Noted" is on screen');
    tick(900, 1100);
    tick(900, 930);
    assert.match(shown(), /Nothing here/, 'a later visit, with nothing new, says so');
    window.hushHeldLine('dara_shelf');
    delete shelf.scenarioData.clueText;
    tick(900, 930);
    assert.match(shown(), /Nothing here/, 'outside topic-clue objects nothing changes');
    delete window.rooms.open_plan.objects.shelf;
});

test('a plant spot line is put away when a device is fitted or taken back', async () => {
    const { spotChanged } = await import(pathToFileURL(join(dir, 'info-label.js')));
    const idle = 'A keyboard lead. A keylogger would clip in here.';
    const data = { id: 'lead', name: 'Keyboard lead', observations: idle };
    const lead = { x: 900, y: 900, active: true, interactable: true, visible: true, scenarioData: data };
    window.rooms.open_plan.objects.lead = lead;
    let fitted = null;
    window.takeBack = { fittedItemFor: id => (id === 'lead' ? fitted : null) };
    try {
        tick(900, 930);
        assert.equal(shown(), idle);
        fitted = 'logger';
        spotChanged(lead);                    // the fit
        assert.equal(shown(), null);
        tick(900, 930);
        assert.equal(shown(), null);
        tick(900, 1100); tick(900, 930);      // away and back: the name, not the stale line
        assert.equal(shown(), 'Keyboard lead');
        fitted = null;
        spotChanged(data);                    // take-back knows only the scenarioData
        assert.equal(shown(), null);
        tick(900, 930);
        assert.equal(shown(), null);
    } finally {
        delete window.takeBack;
        delete window.rooms.open_plan.objects.lead;
    }
});
