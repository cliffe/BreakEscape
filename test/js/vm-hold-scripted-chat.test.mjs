// A scripted conversation (a mapping's person-chat on npc_left / npc_arrived, a walk follow-on) does
// not replace the VM launcher or a flag station the player has open, and does not open while the VM
// Controls overlay is up or the window is out of focus (npc-manager.js _vmHold, beside _combatHold).
// It waits in the scripted-call queue and opens when the VM context ends. The m05 vault chain
// (Torres walks in, walks out, his npc_left opens a forced chat next to the flag station) is this case.
// Run with: node test/js/vm-hold-scripted-chat.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'vm-hold-chat-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/player-damage-interrupt.js', 'interrupt.mjs');
copy('systems/npc-sight-challenge.js', 'sight.mjs', s => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'"));
copy('systems/npc-manager.js', 'npc-manager.mjs', s => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} }, addEventListener() {}, removeEventListener() {} };
globalThis.document = { addEventListener() {}, removeEventListener() {}, querySelector: () => null, visibilityState: 'visible' };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const I = await import(pathToFileURL(join(dir, 'interrupt.mjs')).href);
const vmPause = await import(pathToFileURL(join(js, 'systems/vm-context-pause.js')).href);
const wait = ms => new Promise(r => setTimeout(r, ms));

const live = [];
let blurred = false;
afterEach(() => { for (const m of live) m._scriptedCallQueue.length = 0; live.length = 0; blurred = false; window.playerInCombat = () => false; });

function setup() {
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    const opened = [];
    const framework = {
        currentMinigame: null,
        startMinigame(type, _c, params) { opened.push({ type, params }); framework.currentMinigame = { _sceneType: type }; return framework.currentMinigame; },
        endMinigame() { opened.push({ ended: true }); framework.currentMinigame = null; }
    };
    window.MinigameFramework = framework;
    window.showNotification = () => {};
    window.playerInCombat = () => false;
    // The real context test, as vm-context-pause.js wires it into window
    window.isVmContextActive = () => vmPause.isVmContextActive({ framework: window.MinigameFramework, vmControlsWidget: null, document: { hidden: false }, blurred });
    live.push(m);
    NPCManager.SCRIPTED_CALL_RETRY_MS = 20;
    NPCManager.SCRIPTED_CALL_START_MS = 20;
    return { m, opened, framework };
}
const chat = (extra = {}) => ({ npcId: 'torres', label: 'npc_left:torres', sceneType: 'person-chat', params: () => ({ npcId: 'torres' }), startDelayMs: 20, ...extra });
const chatsOpened = (opened) => opened.filter(o => o.type === 'person-chat').length;

test('a mapping chat on npc_left during a flag-station scene is held, and the station stays open', async () => {
    const { m, opened, framework } = setup();
    framework.currentMinigame = { _sceneType: 'flag-station' };
    m._queueScriptedConversation(chat());
    await wait(120);
    assert.equal(chatsOpened(opened), 0, 'the chat did not open');
    assert.ok(!opened.some(o => o.ended), 'the flag station was not ended');
    assert.equal(framework.currentMinigame._sceneType, 'flag-station', 'still the open scene');
    assert.equal(m._scriptedCallQueue.length, 1, 'it waits in the queue');
});

test('the held chat opens once the flag station closes', async () => {
    const { m, opened, framework } = setup();
    framework.currentMinigame = { _sceneType: 'flag-station' };
    m._queueScriptedConversation(chat());
    await wait(80);
    assert.equal(chatsOpened(opened), 0);
    framework.currentMinigame = null;   // the station closes
    await wait(120);
    assert.equal(chatsOpened(opened), 1, 'opens after the station closed');
    assert.equal(m._scriptedCallQueue.length, 0);
});

test('an immediate chat (no start delay) is held by the launcher too', async () => {
    const { m, opened, framework } = setup();
    framework.currentMinigame = { _sceneType: 'vm-launcher' };
    m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    await wait(60);
    assert.equal(chatsOpened(opened), 0);
    assert.ok(!opened.some(o => o.ended));
    framework.currentMinigame = null;
    await wait(80);
    assert.equal(chatsOpened(opened), 1);
});

test('with no VM context a mapping chat opens at once (after its start delay)', async () => {
    const { m, opened } = setup();
    m._queueScriptedConversation(chat());
    await wait(80);
    assert.equal(chatsOpened(opened), 1);
    const imm = setup();
    imm.m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.equal(chatsOpened(imm.opened), 1, 'no delay: open in the same call');
});

test('a window out of focus (a VM console in its own window) holds the chat; focus back releases it', async () => {
    const { m, opened } = setup();
    blurred = true;
    m._queueScriptedConversation(chat());
    await wait(100);
    assert.equal(chatsOpened(opened), 0);
    blurred = false;
    await wait(100);
    assert.equal(chatsOpened(opened), 1);
});

test('a VM context that starts during the start delay still holds the chat', async () => {
    const { m, opened, framework } = setup();
    m._queueScriptedConversation(chat({ startDelayMs: 60 }));
    framework.currentMinigame = { _sceneType: 'flag-station' };
    await wait(140);
    assert.equal(chatsOpened(opened), 0);
    assert.equal(framework.currentMinigame._sceneType, 'flag-station');
    framework.currentMinigame = null;
    await wait(100);
    assert.equal(chatsOpened(opened), 1);
});

test('an auto-challenge (dropIfBusy) met on the VM is dropped, not queued', async () => {
    const { m, opened, framework } = setup();
    framework.currentMinigame = { _sceneType: 'flag-station' };
    m._queueScriptedConversation(chat({ dropIfBusy: true }));
    framework.currentMinigame = null;
    await wait(100);
    assert.equal(chatsOpened(opened), 0);
    assert.equal(m._scriptedCallQueue.length, 0);
});

test('playerInCombat and fightIsOver are not touched by the VM hold', async () => {
    I.resetCombatState();
    const { m, framework } = setup();
    framework.currentMinigame = { _sceneType: 'flag-station' };
    assert.equal(window.isVmContextActive(), true);
    assert.equal(m._combatHold(), false, 'the combat hold is its own test');
    assert.equal(m._vmHold(), true);
    assert.equal(I.playerInCombat({ behaviors: new Map(), hostileSystem: { isNPCHostile: () => false, isNPCKO: () => false }, now: 1 }), false);
});
