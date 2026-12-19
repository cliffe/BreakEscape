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

class ThrowAlwaysChat extends FakeChat {
    init() { throw new Error('chat init failed'); }
}

class FakePhoneChat extends MinigameScene {
    constructor(container, params) {
        super(container, params);
        this.npcId = params?.npcId;
        this.currentNPCId = params?.npcId;
    }
    start() {
        super.start();
        FakePhoneChat.starts.push({ npcId: this.npcId });
    }
}
FakePhoneChat.starts = [];

class ParentScene extends MinigameScene {}
class ChildThrow extends MinigameScene {
    init() { throw new Error('child init failed'); }
}

function sceneStub() {
    return { input: { mouse: { enabled: true }, keyboard: { enabled: true } } };
}

function frame({ chatClass = FakeChat, withScene = false } = {}) {
    const win = installDom();
    FakeChat.starts = [];
    FakePhoneChat.starts = [];
    ThrowOnceChat.inits = 0;
    const fw = Object.create(MinigameFramework);
    fw.currentMinigame = null;
    fw.registeredScenes = {
        rfid: RFIDMinigame, 'person-chat': chatClass, 'phone-chat': FakePhoneChat,
        other: FakeOther, parent: ParentScene, child: ChildThrow
    };
    fw.mainGameScene = withScene ? sceneStub() : null;
    fw.CHAT_RETURN_SETTLE_MS = 40;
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

test('both chat starts throw: input restored, no panel, pending cleared', async () => {
    const { fw } = frame({ chatClass: ThrowAlwaysChat, withScene: true });
    const reader = openClone(fw);
    reader.closeByPlayer();
    await wait(600);
    assert.equal(fw.mainGameScene.input.mouse.enabled, true, 'mouse restored');
    assert.equal(fw.mainGameScene.input.keyboard.enabled, true, 'keyboard restored');
    assert.equal(fw.currentMinigame, null);
    assert.equal(document.querySelectorAll('.minigame-container').length, 0, 'no panel left');
    assert.equal(window.pendingConversationReturn, null, 'pending cleared after abandon');
    assert.equal(FakeChat.starts.length, 0);
});

test('the clone reader failing to open returns the chat', async () => {
    const { fw } = frame({ withScene: true });
    const orig = RFIDMinigame.prototype.init;
    RFIDMinigame.prototype.init = function () { throw new Error('reader failed to open'); };
    try {
        assert.throws(() => openClone(fw), /reader failed to open/);
    } finally {
        RFIDMinigame.prototype.init = orig;
    }
    await wait(250);
    assert.equal(FakeChat.starts.length, 1, 'the chat came back after the reader failed');
    assert.equal(FakeChat.starts[0].npcId, 'operative_relay');
    assert.equal(fw.currentMinigame?._sceneType, 'person-chat');
    assert.equal(window.pendingConversationReturn, null);
    fw.endMinigame(false, null);
});

test('a different-NPC chat that opens in the gap is left alone', async () => {
    const { fw } = frame();
    const reader = openClone(fw);
    reader.closeByPlayer();
    await wait(40);
    fw.startMinigame('person-chat', null, { npcId: 'other_npc' });
    await wait(250);
    assert.equal(fw.currentMinigame?.npcId, 'other_npc', 'the other NPC chat stayed');
    assert.equal(FakeChat.starts.filter((s) => s.npcId === 'operative_relay').length, 0,
        'the original chat was not restarted over it');
    fw.endMinigame(false, null);
    window.pendingConversationReturn = null;
});

test('a knocked-out NPC does not restart the chat and pending is cleared', async () => {
    const { win, fw } = frame();
    win.npcHostileSystem = { isNPCKO: (id) => id === 'operative_relay' };
    const reader = openClone(fw);
    reader.closeByPlayer();
    await wait(220);
    assert.equal(FakeChat.starts.length, 0, 'no restart for a knocked-out NPC');
    assert.equal(window.pendingConversationReturn, null, 'pending cleared');
    assert.equal(fw.currentMinigame, null);
});

test('phone-chat return goes through the real startMinigame', async () => {
    const { fw } = frame();
    window.pendingConversationReturn = { npcId: 'operative_relay', type: 'phone-chat' };
    const reader = openClone(fw);
    reader.closeByPlayer();
    await wait(220);
    assert.equal(FakePhoneChat.starts.length, 1, 'the phone chat restarted once');
    assert.equal(FakePhoneChat.starts[0].npcId, 'operative_relay');
    assert.equal(fw.currentMinigame?._sceneType, 'phone-chat');
    assert.equal(window.pendingConversationReturn, null);
    fw.endMinigame(false, null);
});

test('a failed child start still releases its suspended parent', () => {
    const { fw } = frame({ withScene: true });
    window.pendingConversationReturn = null;
    const released = [];
    const parent = fw.startMinigame('parent', null, {
        onComplete: (success, result) => released.push({ success, result })
    });
    parent.params.suspended = true;
    assert.throws(() => fw.startMinigame('child', null, {
        returnTo: { sceneType: 'parent', params: {} }
    }), /child init failed/);
    assert.equal(released.length, 1, 'parent onComplete ran');
    assert.equal(released[0].success, false);
    assert.equal(released[0].result?.aborted, true);
    assert.equal(released[0].result?.viaChild, true);
    assert.equal(fw.currentMinigame, null);
    assert.equal(fw.mainGameScene.input.mouse.enabled, true);
});

test('a person chat that never started does not emit conversation_closed', async () => {
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const { dirname, join } = await import('node:path');
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)),
        '../../public/break_escape/js/minigames/person-chat/person-chat-minigame.js'), 'utf8');
    assert.match(src, /this\._started = true/);
    assert.match(src, /this\._started === true \|\| this\.gameState\?\.isActive === true/);
    const m04 = readFileSync(join(dirname(fileURLToPath(import.meta.url)),
        '../../scenarios/m04_critical_failure/scenario.json.erb'), 'utf8');
    assert.match(m04, /"eventPattern": "conversation_closed:robert_vance"/);
});
