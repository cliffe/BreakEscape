// A tide event's chat grace: the phone on its contact list is no open chat, however the player got back to it. Each way
// is run on the real PhoneChatMinigame methods, then the doom ticker's own check reads the phone it left.
// Run with: bin/test-js test/js/phone-list-is-no-chat.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
// The phone's imports reach the music controller, which makes a Web Audio context as it loads
const node = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k === 'value' || k === 'currentTime' ? 0 : node()), apply: () => node(), set: () => true });
globalThis.AudioContext = window.AudioContext = function () { return node(); };

const { PhoneChatMinigame } = await import(pathToFileURL(join(js, 'minigames/phone-chat/phone-chat-minigame.js')).href);

// openChatNpc is private to the installed doom bar, so it is read out of the source and run on its own
const bar = readFileSync(join(js, 'systems/doom-bar.js'), 'utf8');
const source = (from, to) => bar.slice(bar.indexOf(from), bar.indexOf(to));
let current = null;
const openChatNpc = new Function('framework', `${source('const isChat =', '/** Why the ticker')}
${source('function openChatNpc()', 'let ticking = false;')}
return openChatNpc;`)(() => current);

/** A phone on NPC's thread, with just what the ways back touch. The view is the UI's own field, as in the game. */
function phoneOnThread({ npcs = { npc_a: { id: 'npc_a' } }, params = {} } = {}) {
    const ui = {
        currentView: 'conversation',
        getCurrentView() { return this.currentView; },
        showContactList() { this.currentView = 'contact-list'; },
        showConversation() { this.currentView = 'conversation'; },
        showNotification() {}
    };
    const phone = Object.assign(Object.create(PhoneChatMinigame.prototype), {
        _sceneType: 'phone-chat', ui, params, phoneId: 'player_phone', currentNPCId: 'npc_a', gameState: { isActive: true },
        npcManager: { getNPC: (id) => npcs[id] || null },
        _resetSkip() {}, _flushPendingMessages() {}, _endSocialRun() {}, _emitConversationClosed() {}
    });
    current = phone;
    return phone;
}

test('a thread is a chat for that NPC', () => {
    phoneOnThread();
    assert.equal(openChatNpc(), 'npc_a');
});

test('back button, end call, Escape and a "(Close.)" stub all go through closeConversation: no chat after it', () => {
    const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
    assert.match(src, /elements\.backButton, 'click'[\s\S]{0,120}this\.closeConversation\(\)/);
    assert.match(src, /elements\.callEndButton, 'click'[\s\S]{0,140}this\.closeConversation\(\)/);
    assert.match(src, /action === 'back'\) \{[\s\S]{0,120}this\.closeConversation\(\)/);
    assert.match(src, /_stubExitStaysInPhone\(silentChoice, accumulatedTags\)\) \{\s*this\.closeConversation\(\)/);
    const phone = phoneOnThread();
    phone.closeConversation();
    assert.equal(phone.ui.getCurrentView(), 'contact-list');
    assert.equal(openChatNpc(), null);
});

test('an unknown contact falls back to the list: no chat, though the last id is still on the phone', async () => {
    const phone = phoneOnThread();
    await phone.openConversation('nobody');
    assert.equal(phone.ui.getCurrentView(), 'contact-list');
    assert.equal(openChatNpc(), null);
});

test('a contact closed to talk (also the phone opened straight onto one) falls back to the list: no chat', async () => {
    window.talkClosed = { phoneTalkClosed: () => true, talkClosedLine: () => 'Not now.' };
    const phone = phoneOnThread();
    await phone.openConversation('npc_a');
    delete window.talkClosed;
    assert.equal(phone.ui.getCurrentView(), 'contact-list');
    assert.equal(openChatNpc(), null);
});
