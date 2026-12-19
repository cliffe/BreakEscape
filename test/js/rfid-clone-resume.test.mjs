// A clone started from an NPC chat must hand the chat back on every close: X with no Save,
// Save, a failed read. A superseded reader restarts nothing. If the first restart throws,
// retry once; never drop pendingConversationReturn before the chat is running.
// Run with: node test/js/rfid-clone-resume.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug']) console[k] = () => {};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function installDom() {
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
    const win = dom.window;
    globalThis.window = win;
    globalThis.document = win.document;
    globalThis.HTMLElement = win.HTMLElement;
    globalThis.getComputedStyle = win.getComputedStyle.bind(win);
    win.breakEscapeConfig = { gameId: 1, csrfToken: 'x' };
    return win;
}

installDom();

const { MinigameFramework } = await import('../../public/break_escape/js/minigames/framework/minigame-manager.js');
const { MinigameScene } = await import('../../public/break_escape/js/minigames/framework/base-minigame.js');
const { RFIDMinigame, returnToConversationAfterRFID } = await import('../../public/break_escape/js/minigames/rfid/rfid-minigame.js');

class FakeChat extends MinigameScene {
    constructor(container, params) {
        super(container, params);
        this.npcId = params?.npcId;
    }
    start() {
        super.start();
        FakeChat.starts.push({
            npcId: this.npcId,
            cloned: window.gameState?.globalVariables?.relay_card_cloned === true,
            pendingAtStart: window.pendingConversationReturn
        });
    }
}
FakeChat.starts = [];

class FakeOther extends MinigameScene {}

class ThrowOnceChat extends FakeChat {
    init() {
        ThrowOnceChat.inits += 1;
        if (ThrowOnceChat.inits === 1) throw new Error('chat init failed');
        super.init();
    }
}
ThrowOnceChat.inits = 0;

function frame({ chatClass = FakeChat } = {}) {
    const win = installDom();
    FakeChat.starts = [];
    ThrowOnceChat.inits = 0;
    const fw = Object.create(MinigameFramework);
    fw.currentMinigame = null;
    fw.registeredScenes = { rfid: RFIDMinigame, 'person-chat': chatClass, other: FakeOther };
    fw.mainGameScene = null;
    win.MinigameFramework = fw;
    win.returnToConversationAfterRFID = returnToConversationAfterRFID;
    win.pendingConversationReturn = { npcId: 'operative_relay', type: 'person-chat' };
    win.gameState = { globalVariables: { relay_card_cloned: false } };
    win.eventDispatcher = { emit() {} };
    return { win, fw };
}

function openClone(fw) {
    return fw.startMinigame('rfid', null, {
        mode: 'clone',
        cardToClone: { card_id: 'server_room_keycard', name: 'Workshop Card', rfid_protocol: 'EM4100' },
        cloneSource: { npc_id: 'operative_relay' }
    });
}

test('X-close without Save restarts the chat once and the fail global stays unset', async () => {
    const { fw } = frame();
    const reader = openClone(fw);
    reader.closeByPlayer();
    await wait(220);
    assert.equal(FakeChat.starts.length, 1, 'the chat restarted once');
    assert.equal(FakeChat.starts[0].npcId, 'operative_relay');
    assert.equal(FakeChat.starts[0].cloned, false, 'ink sees the fail global unset');
    assert.equal(window.pendingConversationReturn, null, 'cleared once the chat is running');
    assert.equal(fw.currentMinigame?._sceneType, 'person-chat');
    fw.endMinigame(false, null);
});

test('Save restarts the chat once and the success global is set before the restart', async () => {
    const { win, fw } = frame();
    const reader = openClone(fw);
    // The card_cloned mapping sets the global on Save, before complete()
    win.gameState.globalVariables.relay_card_cloned = true;
    reader.complete(true);
    await wait(220);
    assert.equal(FakeChat.starts.length, 1, 'the chat restarted once');
    assert.equal(FakeChat.starts[0].cloned, true, 'success global was set before the restart');
    assert.equal(window.pendingConversationReturn, null);
    fw.endMinigame(false, null);
});

test('a superseded reader restarts nothing', async () => {
    const { fw } = frame();
    const reader = openClone(fw);
    fw.startMinigame('other', null, {});
    const fresh = { npcId: 'operative_relay', type: 'person-chat' };
    window.pendingConversationReturn = fresh;
    RFIDMinigame.prototype.complete.call(reader, false);
    await wait(220);
    assert.equal(FakeChat.starts.length, 0, 'no chat restarted over the new minigame');
    assert.equal(fresh.returning, undefined);
    fw.endMinigame(false, null);
    window.pendingConversationReturn = null;
});

test('the first restart throws in init: retry restarts the chat and pending is not dropped early', async () => {
    const { fw } = frame({ chatClass: ThrowOnceChat });
    const reader = openClone(fw);
    reader.closeByPlayer();
    await wait(180);
    assert.equal(FakeChat.starts.length, 0, 'the first start did not run');
    assert.ok(window.pendingConversationReturn, 'pending kept after the failed first start');
    assert.notEqual(fw.currentMinigame?._sceneType, 'person-chat', 'half-open chat torn down');
    await wait(320);
    assert.equal(FakeChat.starts.length, 1, 'the retry restarted the chat');
    assert.equal(window.pendingConversationReturn, null, 'cleared only after the chat ran');
    assert.equal(fw.currentMinigame?._sceneType, 'person-chat');
    fw.endMinigame(false, null);
});

test('an NPC with no cancel branch still gets the chat back', async () => {
    const { fw } = frame();
    window.pendingConversationReturn = { npcId: 'no_cancel_npc', type: 'person-chat' };
    const reader = openClone(fw);
    reader.closeByPlayer();
    await wait(220);
    assert.equal(FakeChat.starts.length, 1, 'the chat restarted even with no cancel knot');
    assert.equal(FakeChat.starts[0].npcId, 'no_cancel_npc');
    assert.equal(fw.currentMinigame?.npcId, 'no_cancel_npc');
    fw.endMinigame(false, null);
});
