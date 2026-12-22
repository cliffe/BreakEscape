// A4: a bark that waited in barkQueue is checked again (stillValid) as it reaches the front, so
// a condition or global that changed meanwhile drops it. A34: a timed text for the open phone
// thread waits until the reply being shown has finished its last line, then goes in.
// Run with: node --max-old-space-size=2048 test/js/bark-stale-and-reply-wait.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'bark-stale-reply-'));
writeFileSync(join(dir, 'overlay-open.mjs'), readFileSync(join(js, 'utils/overlay-open.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-barks.mjs'), `
import { phoneBarkText } from './phone-chat-speaker.mjs';
import { workstationPopupOpen, phoneThreadOpenFor, openPhoneThread, threadTextKey } from './overlay-open.mjs';
const ASSETS_PATH = '', displayDashes = (s) => s, releaseHeldBarks = () => {}, HELD_BARK_VOICE_CAP_MS = 30000;
const dialogLayerOpen = () => false, barkSource = ({ npcType }) => (npcType === 'person' ? 'speech' : 'phone');
const arrowDirection = () => null, startHudLanes = () => {}, applyHeadshotBox = () => {};
const barkLifetimeMs = () => 0, barksToTrim = () => 0, BARK_RESUME_MIN_MS = 0, barkMaxVisible = () => 3;
const inventoryBlockedByForcedMinigame = () => false;
class TTSManager {}
` + readFileSync(join(js, 'systems/npc-barks.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '').replace('export default class', 'export class'));
globalThis.window = {};
globalThis.document = { getElementById: () => null };
const { NPCBarkSystem } = await import(pathToFileURL(join(dir, 'npc-barks.mjs')).href);

// The real afterReply / _runAfterReply bodies from the phone-chat minigame
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const after = src.match(/\n    afterReply\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
const run = src.match(/\n    _runAfterReply\(\) \{\n([\s\S]*?)\n    \}\n/);
const inFlight = src.match(/\n    isReplyInFlight\(\) \{ return ([^;]*); \}\n/);
assert.ok(after && run && inFlight, 'afterReply, _runAfterReply and isReplyInFlight found');
const afterReply = new Function(`return function (${after[1]}) {\n${after[2]}\n};`)();
const runAfterReply = new Function(`return function () {\n${run[1]}\n};`)();
const isReplyInFlight = new Function(`return function () { return ${inFlight[1]}; };`)();

function phone({ replying }) {
    const added = [];
    const m = { _sceneType: 'phone-chat', currentNPCId: 'hax', phoneId: 'p1', _handlingChoice: replying,
        afterReply, _runAfterReply: runAfterReply, isReplyInFlight,
        ui: { getCurrentView: () => 'conversation', historyDrawn: true, isCallMode: false,
              addMessage: async (t, x) => { added.push([t, x]); }, elements: { messagesContainer: { querySelectorAll: () => [] } } } };
    window.MinigameFramework = { isOpen: () => true, currentMinigame: m };
    return { m, added };
}
function system() {
    const bark = Object.create(NPCBarkSystem.prototype);
    const mgr = { getNPC: () => ({ id: 'hax', displayName: 'HaX', npcType: 'phone' }), conversationHistory: new Map([['hax', []]]) };
    Object.assign(bark, { container: {}, barkQueue: [], deferredBarkQueue: [], isDrainingDeferred: false, npcManager: mgr,
        _refreshPhoneUnread() {}, _processBarkQueue() {}, drainDeferredBarks() {} });
    return bark;
}

test('A4: a queued bark whose stillValid turns false is dropped as it reaches the front', async () => {
    const bark = system();
    let valid = true;
    const payload = { npcId: 'hax', message: 'Timed hint', stillValid: () => valid, playSound: false };
    bark.container = null;   // a render that got past the check would throw on the missing container
    valid = false;
    const out = await bark._renderBark(payload);
    assert.equal(out, null);
});

test('A4: a still-valid bark goes on to render (the check does not drop it)', async () => {
    const bark = system();
    const payload = { npcId: 'hax', message: 'Timed hint', stillValid: () => true, playSound: false };
    await assert.rejects(() => bark._renderBark(payload), 'passes the check and reaches the DOM code');
});

test('A4: a stillValid that throws keeps the bark; a continuation is never checked', async () => {
    const bark = system();
    await assert.rejects(() => bark._renderBark({ npcId: 'hax', message: 'x', stillValid: () => { throw new Error('boom'); } }));
    await assert.rejects(() => bark._renderBark({ npcId: 'hax', message: 'x', continuation: true, stillValid: () => false }));
});

test('A34: a timed text due mid-reply is not drawn until the reply finishes', () => {
    const t = phone({ replying: true });
    const bark = system();
    assert.equal(bark._foldIntoOpenThread({ npcId: 'hax', message: 'Timed text' }), true);
    assert.deepEqual(t.added, [], 'nothing spliced between the reply lines');
    t.m._handlingChoice = false;
    t.m._runAfterReply();
    assert.deepEqual(t.added, [['npc', 'Timed text']], 'drawn after the last reply line');
});

test('A34: no reply in flight: the text is drawn at once, as before', () => {
    const t = phone({ replying: false });
    assert.equal(system()._foldIntoOpenThread({ npcId: 'hax', message: 'Timed text' }), true);
    assert.deepEqual(t.added, [['npc', 'Timed text']]);
});

test('m2: a text that went stale during the reply is still drawn and marked read (its history row exists)', () => {
    const t = phone({ replying: true });
    const bark = system();
    const read = [];
    bark._markThreadRead = (id) => read.push(id);
    let valid = true;
    bark._foldIntoOpenThread({ npcId: 'hax', message: 'Timed text', stillValid: () => valid });
    valid = false;
    t.m._handlingChoice = false;
    t.m._runAfterReply();
    assert.deepEqual(t.added, [['npc', 'Timed text']], 'drawn, not left as an unread row nobody was shown');
    assert.deepEqual(read, ['hax'], 'and marked read');
});

test('m2: a stale text whose thread closed during the reply is dropped by the normal path (no toast)', async () => {
    const t = phone({ replying: true });
    const bark = system();
    let valid = true;
    const payload = { npcId: 'hax', message: 'Timed text', stillValid: () => valid, playSound: false };
    bark._foldIntoOpenThread(payload);
    valid = false;
    window.MinigameFramework = { isOpen: () => false };
    t.m._handlingChoice = false;
    t.m._runAfterReply();
    bark.container = null;   // a render that got past the stale check would throw on the missing container
    assert.equal(await bark._renderBark(bark.barkQueue[0] || bark.deferredBarkQueue[0]), null, 'dropped as stale at render');
});

test('m3: a deferred text carrying a reaction token still shows as a toast when the phone closed during the reply', () => {
    const t = phone({ replying: true });
    const bark = system();
    const settled = [];
    const token = { settled: false, claim() {}, settle(why) { settled.push(why); this.settled = true; } };
    const payload = { npcId: 'hax', message: 'Timed text', dueReaction: token };
    assert.equal(bark.showBark(payload), null);
    assert.deepEqual(settled, [], 'not settled as "in thread" while the fold is only deferred');
    assert.deepEqual(t.added, []);
    window.MinigameFramework = { isOpen: () => false };
    t.m._handlingChoice = false;
    t.m._runAfterReply();
    assert.equal(bark.barkQueue.length + bark.deferredBarkQueue.length, 1, 'the fallback reached the bark queue, not a settled no-op');
    assert.deepEqual(settled, [], 'the reaction stays open until the toast is heard');
});

test('m3: a deferred text with a reaction token that folds in settles it as in thread', () => {
    const t = phone({ replying: true });
    const bark = system();
    const settled = [];
    const token = { settled: false, claim() {}, settle(why) { settled.push(why); this.settled = true; } };
    bark.showBark({ npcId: 'hax', message: 'Timed text', dueReaction: token });
    t.m._handlingChoice = false;
    t.m._runAfterReply();
    assert.deepEqual(t.added, [['npc', 'Timed text']]);
    assert.deepEqual(settled, ['in thread']);
});

test('A34: if the phone closed during the reply, the text takes the normal bark path', () => {
    const t = phone({ replying: true });
    const bark = system();
    const payload = { npcId: 'hax', message: 'Timed text' };
    bark._foldIntoOpenThread(payload);
    window.MinigameFramework = { isOpen: () => false };
    t.m._handlingChoice = false;
    t.m._runAfterReply();
    assert.equal(bark.barkQueue.length + bark.deferredBarkQueue.length, 1, 'queued as a toast');
    assert.deepEqual(t.added, []);
});

test('afterReply runs a hook at once when no reply is in flight, and each hook once after one', () => {
    const m = { _handlingChoice: false, afterReply, _runAfterReply: runAfterReply, isReplyInFlight };
    let n = 0;
    m.afterReply(() => n++);
    assert.equal(n, 1);
    m._handlingChoice = true;
    m.afterReply(() => n++);
    m.afterReply(() => n++);
    assert.equal(n, 1);
    m._handlingChoice = false;
    m._runAfterReply();
    m._runAfterReply();
    assert.equal(n, 3);
});

// The real _chooseOnce body (it owns the finally that runs the hooks)
const chooseM = src.match(/\n    async _chooseOnce\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n\n    \/\*\*\n     \* Handle player choice selection/);
assert.ok(chooseM, '_chooseOnce found');
const chooseOnce = new Function(`return async function (${chooseM[1]}) {\n${chooseM[2]}\n};`)();

test('the choice handler runs the queued hooks once the reply ends, also when it throws', async () => {
    for (const fails of [false, true]) {
        const ran = [];
        const m = { _handlingChoice: false, afterReply, _runAfterReply: runAfterReply, isReplyInFlight, _choiceRefreshPending: false,
            async handleChoice() {
                m.afterReply(() => ran.push('hook'));
                assert.deepEqual(ran, [], 'held while the reply is in flight');
                if (fails) throw new Error('reply failed');
            } };
        await chooseOnce.call(m, 0).catch(() => {});
        assert.deepEqual(ran, ['hook'], `the hook ran after the reply (${fails ? 'failed' : 'finished'})`);
        assert.equal(m._handlingChoice, false);
    }
});

// m4: the minigame torn down mid-reply (handleChoice never reaches its finally): the queued texts go
// on the normal bark path instead of being lost. The real cleanup body, run on a stub.
const cleanM = src.match(/\n    cleanup\(\) \{\n([\s\S]*?)\n    \}\n\}\n/);
assert.ok(cleanM, 'cleanup found');
const cleanup = new Function(`return function () {\n${cleanM[1].replace('super.cleanup();', '')}\n};`)();

test('m4: cleanup mid-reply hands queued texts to the normal bark path, once', () => {
    window.dismissPhoneHitNotice = () => {};
    const t = phone({ replying: true });
    const bark = system();
    window.npcBarks = bark;
    bark._foldIntoOpenThread({ npcId: 'hax', message: 'Timed text' });
    assert.deepEqual(t.added, []);
    // the framework marks the minigame ending before it calls cleanup, so the thread is no longer open
    t.m._ending = true;
    t.m.params = {}; t.m.gameState = {}; t.m.ui.cleanup = () => {};
    for (const k of ['_clearCallHold', '_flushPendingMessages', '_resetRingerCallOnTeardown', '_emitConversationClosed', '_stopDial', '_unwatchChoiceGlobals', '_endSocialRun']) t.m[k] = () => {};
    cleanup.call(t.m);
    assert.equal(bark.barkQueue.length + bark.deferredBarkQueue.length, 1, 'queued as a toast, not lost');
    assert.deepEqual(t.added, [], 'not drawn on the torn-down thread');
    t.m._runAfterReply();   // a late finally finds nothing left: no duplicate
    assert.equal(bark.barkQueue.length + bark.deferredBarkQueue.length, 1, 'not duplicated');
});
