// Hostile NPCs stand down once the mission's ending is committed (ending-check.js commitEnding,
// npc-attack-guard.js endingStoodDown). Committed means "End the mission now", an ending_check
// choice or tag that goes ahead, a held ending that runs, the credits starting or the server
// concluding. "Keep going" never commits. The flag is a saved global, so a reload keeps it.
// Real systems/ending-check.js, npc-attack-guard.js and chat-helpers.js run together in jsdom.
// Run with: node --test test/js/ending-standdown.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

const dir = mkdtempSync(join(tmpdir(), 'ending-standdown-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'systems/npc-attack-guard.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const E = await import(pathToFileURL(join(dir, 'systems/ending-check.js')).href);
const G = await import(pathToFileURL(join(dir, 'systems/npc-attack-guard.js')).href);
const H = await import(pathToFileURL(join(js, 'minigames/helpers/chat-helpers.js')).href);

const manager = (ids) => ({ aims: [{ status: 'active', tasks: ids.map((id) => ({ taskId: id, title: id, optional: true, status: 'active' })) }] });
const click = (id) => document.getElementById(id)?.click();
const tick = () => new Promise((r) => setTimeout(r, 0));
const alive = { playerHealth: { isKO: () => false } };

test.beforeEach(() => {
    E._resetEndingCheck();
    window.breakEscapeConfig = {};
    window.gameState = { globalVariables: {} };
    window.objectivesManager = manager(['opt1']);
});

test('nothing committed: hostiles may attack', () => {
    assert.equal(G.endingStoodDown(), false);
    assert.equal(G.playerCanBeAttacked(alive), true);
});

test('the warning showing is not a commitment: attacks still allowed while it is up', async () => {
    const p = E.confirmEnding({ reason: 'tag' }, { manager: window.objectivesManager });
    await tick();
    assert.ok(document.getElementById(E.ENDING_CHECK_ID), 'the warning is up');
    assert.equal(G.endingStoodDown(), false);
    assert.equal(G.playerCanBeAttacked(alive), true);
    click('ending-check-keep');
    assert.equal(await p, false);
});

test('"End the mission now" commits: no attack, saved in the globals', async () => {
    const p = E.confirmEnding({ reason: 'tag' }, { manager: window.objectivesManager });
    await tick();
    click('ending-check-end');
    assert.equal(await p, true);
    assert.equal(window.gameState.globalVariables.__ending_committed, 'tag');
    assert.equal(G.endingStoodDown(), true);
    assert.equal(G.playerCanBeAttacked(alive), false, 'no windup starts and none lands');
});

test('"Keep going" does not commit: hostiles still attack, including after the held ending is offered', async () => {
    const p = E.confirmEnding({ reason: 'credits' }, { manager: window.objectivesManager });
    await tick();
    click('ending-check-keep');
    assert.equal(await p, false);
    E.holdEnding(() => {}, { reason: 'credits' }, { manager: window.objectivesManager });
    assert.equal(E.hasHeldEnding(), true);
    assert.equal(window.gameState.globalVariables.__ending_committed, undefined);
    assert.equal(G.playerCanBeAttacked(alive), true);
});

test('the player ends it later from the panel: a held ending that runs commits', () => {
    let ran = false;
    E.holdEnding(() => { ran = true; }, { reason: 'credits' }, { manager: window.objectivesManager });
    assert.equal(G.playerCanBeAttacked(alive), true);
    window.endingCheck.endHeld();
    assert.equal(ran, true);
    assert.equal(G.playerCanBeAttacked(alive), false);
});

test('no optional objective open (no question asked): the ending tag still commits', async () => {
    window.objectivesManager = manager([]);
    assert.equal(await window.endingCheck.confirm({ reason: 'tag' }), true);
    assert.equal(G.playerCanBeAttacked(alive), false);
});

test('an ending_check choice that goes ahead without a question commits; Keep going on it does not', async () => {
    window.objectivesManager = manager([]);
    assert.equal(await H.confirmEndingBeforeChoice(['ending_check']), true);
    assert.equal(G.playerCanBeAttacked(alive), false);

    E._resetEndingCheck();
    window.gameState = { globalVariables: {} };
    window.objectivesManager = manager(['opt1']);
    const p = H.confirmEndingBeforeChoice(['ending_check']);
    await tick();
    click('ending-check-keep');
    assert.equal(await p, false);
    assert.equal(G.playerCanBeAttacked(alive), true, 'Keep going on the choice leaves hostiles active');
    assert.equal(await H.confirmEndingBeforeChoice(['unrelated']), true);
    assert.equal(G.playerCanBeAttacked(alive), true, 'an ordinary choice commits nothing');
});

test('stays stood down through the debrief, after it closes, and the credits (no UI state matters)', async () => {
    window.objectivesManager = manager([]);
    await window.endingCheck.confirm({ reason: 'tag' });
    const chatOpen = { ...alive, framework: { currentMinigame: { _sceneType: 'person-chat', params: {} } } };
    assert.equal(G.attacksPausedByUI(chatOpen), true, 'debrief open: held');
    assert.equal(G.playerCanBeAttacked({ ...alive, framework: chatOpen.framework }), false);
    // debrief closed, grace over, credits overlay is not a minigame
    const none = { ...alive, framework: { currentMinigame: null } };
    assert.equal(G.attacksPausedByUI(none), false, 'the pause itself has ended');
    assert.equal(G.minigameBlocksAttacks(none), false, 'the credits do not block attacks');
    assert.equal(G.playerCanBeAttacked(none), false, 'but the ending stand-down holds');
});

test('reload: the saved global alone keeps hostiles stood down; Keep going before the reload does not', async () => {
    window.objectivesManager = manager([]);
    await window.endingCheck.confirm({ reason: 'tag' });
    const saved = { ...window.gameState.globalVariables };
    E._resetEndingCheck();                       // a fresh page: in-memory state gone
    window.gameState = { globalVariables: { ...saved } };
    assert.equal(G.playerCanBeAttacked(alive), false);
    assert.equal(window.endingCheck.committed(), true);

    window.gameState = { globalVariables: {} }; // a save made before the player committed
    assert.equal(G.playerCanBeAttacked(alive), true);
});

test('a game that loads already concluded (credits replay) is stood down', () => {
    window.breakEscapeConfig = { missionConcludedAt: '2026-12-07T10:00:00Z' };
    assert.equal(G.playerCanBeAttacked(alive), false);
});

test('nobody is KO\'d, hidden or moved: the stand-down only changes whether attacks and chases happen', () => {
    const guard = readFileSync(join(js, 'systems/npc-attack-guard.js'), 'utf8');
    const fn = guard.slice(guard.indexOf('export function endingStoodDown'), guard.indexOf('Whether hostile NPCs may attack'));
    assert.doesNotMatch(fn, /setNPCHostile|knockOut|setVisible|\.x\s*=|\.y\s*=/);
});

test('npc-combat holds a swing that lands after the commit; npc-behavior stops the chase', () => {
    const combat = readFileSync(join(js, 'systems/npc-combat.js'), 'utf8');
    const apply = combat.slice(combat.indexOf('applyAttackDamage(npcId, npcSprite, state) {'));
    assert.match(apply.slice(0, 2600), /!playerCanBeAttacked\(\)/);
    const beh = readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8');
    const det = beh.slice(beh.indexOf('determineState(playerPos) {'), beh.indexOf("// If KO, always idle"));
    assert.match(det, /window\.endingStoodDown\?\.\(\)/);
});

test('the credits starting and the server concluding commit too', () => {
    const music = readFileSync(join(js, 'music/scenario-music-events.js'), 'utf8');
    assert.match(music, /if \(hasEnding\) \{ try \{ window\.endingCheck\?\.commit\?\.\('credits'\)/);
    const obj = readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8');
    assert.match(obj, /window\.endingCheck\?\.commit\?\.\('concluded'\)/);
});
