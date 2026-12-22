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
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/player-damage-interrupt.js', 'interrupt.mjs');
copy('systems/npc-sight-challenge.js', 'sight.mjs', s => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'"));
copy('systems/npc-manager.js', 'npc-manager.mjs', s => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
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

// R2 M-A: the real recheck. _openMappingConversation builds it (heldCtx.recheck), _deferForCombat
// wraps beforeOpen with it, and it runs when the held chat reaches the front of the queue.
function mappingSetup() {
    const s = setup();
    s.m.npcs.set('torres', { id: 'torres', npcType: 'person', isVisible: true });
    const config = { conversationMode: 'person-chat', knot: 'vault_scene', handlerIndex: 6 };
    const open = () => s.m._openMappingConversation('torres', s.m.getNPC('torres'), 'npc_left:torres', config,
        { npcId: 'torres' }, { ownKOEvent: false, wasHostile: false, ownWrites: {}, isRing: false, ringSetGlobalRestore: null,
            persistOnClose: () => {}, eventKey: 'k' });
    return { ...s, open };
}

test('an npc_left chat for an NPC hidden by hideAndHome is held on the station, then opens on release', async () => {
    const { m, opened, framework, open } = mappingSetup();
    m.recordNpcVisibility('torres', false);            // what hideAndHome does as he walks out
    assert.equal(m.isHiddenByMapping('torres'), true);
    framework.currentMinigame = { _sceneType: 'flag-station' };
    open();
    await wait(120);
    assert.equal(chatsOpened(opened), 0, 'held while the station is open');
    assert.equal(m._scriptedCallQueue.length, 1);
    assert.equal(typeof m._scriptedCallQueue[0].recheck, 'function', 'it carries the real recheck');
    framework.currentMinigame = null;
    await wait(150);
    assert.equal(chatsOpened(opened), 1, 'opens with him hidden, as the unheld path does');
});

test('an NPC hidden by a mapping after the chat was queued is still dropped', async () => {
    const { m, opened, framework, open } = mappingSetup();
    framework.currentMinigame = { _sceneType: 'flag-station' };
    open();
    await wait(60);
    assert.equal(m._scriptedCallQueue.length, 1);
    m.recordNpcVisibility('torres', false);            // a setVisible mapping hides him during the wait
    framework.currentMinigame = null;
    await wait(150);
    assert.equal(chatsOpened(opened), 0, 'dropped at open');
    assert.equal(m._scriptedCallQueue.length, 0);
});

test('a chat held by a fight for an NPC hidden before it was queued opens after the fight (same direction only)', async () => {
    const { m, opened, open } = mappingSetup();
    m.recordNpcVisibility('torres', false);
    window.playerInCombat = () => true;
    open();
    await wait(80);
    assert.equal(chatsOpened(opened), 0);
    window.playerInCombat = () => false;
    await wait(150);
    assert.equal(chatsOpened(opened), 1);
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
