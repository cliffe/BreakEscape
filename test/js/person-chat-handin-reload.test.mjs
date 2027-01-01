// A hand-in lands, the chat is closed before the thanks are read, and the page is reloaded: the person still
// gives the thanks, once. Drives the real PersonChatMinigame tag and close methods and the real state manager
// over the test_feed_read_quest ink; the reload is an export into a fresh import.
// Run with: node test/js/person-chat-handin-reload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(), construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function () { return anything(); };
globalThis.Audio = window.Audio = function () { return anything(); };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { default: PhoneChatConversation } = await imp('minigames/phone-chat/phone-chat-conversation.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const stateManager = await imp('systems/npc-conversation-state.js').then(m => m.default || m.npcConversationStateManager);

const ID = 'ded_pq_nkem';
const ink = JSON.parse(readFileSync(join(root, `scenarios/test_feed_read_quest/ink/${ID}.json`), 'utf8').replace(/^\uFEFF/, ''));
const tick = () => new Promise((r) => setTimeout(r, 20));

async function conversation() {
    const npc = { id: ID, currentKnot: 'start', lastEnteredKnot: 'start' };
    const conv = new PhoneChatConversation(ID, { getNPC: () => npc, getConversationHistory: () => [] }, new InkEngine(ID));
    assert.equal(await conv.loadStory(ink), true);
    return { npc, conv };
}
const pick = (conv, text) => {
    const c = conv.engine.story.currentChoices.find(x => x.text.includes(text));
    assert.ok(c, `choice ${text}`);
    conv.engine.story.ChooseChoiceIndex(c.index);
};
const toRest = (conv) => {
    const lines = [];
    while (conv.engine.story.canContinue) lines.push(conv.engine.story.Continue().trim());
    return lines;
};

/** Play to the #quest line, run the hand-in, close. `answerFirst`: the answer lands before the close. */
async function handInAndClose({ answerFirst, ok = true, open, meanwhile }) {
    stateManager.clearAllNPCStates?.() ?? stateManager.conversationStates.clear();
    window.gameState = { globalVariables: { [`pq_${ID}_handed`]: false, [`pq_${ID}_revealed`]: false, [`pq_${ID}_refused`]: '' } };
    window.eventDispatcher = { emit() {}, on: () => () => {}, off() {} };
    window.npcConversationStateManager = stateManager;
    window.NPCGameBridge = {};
    window.currentConversationNPCId = ID;
    let land;
    const answer = new Promise((r) => { land = r; });
    window.deductionRuntime = {
        questHandInSent: () => true,
        doQuest: async () => {
            await answer;
            if (ok) window.gameState.globalVariables[`pq_${ID}_handed`] = true;
            return ok ? { ok: true } : { ok: false, error: 'steps' };
        }
    };
    const { npc, conv } = await conversation();
    conv.goToKnot('start');
    toRest(conv);
    pick(conv, 'what you asked for');
    toRest(conv);
    stateManager.settleNPCState(ID, conv.engine.story, { k: 'start', c: 'start' }); // the rest the click is made from
    pick(conv, 'Give her');
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId: ID, npc, characters: {}, isConversationActive: true,
        _eventListeners: [], gameState: { isActive: true }, ui: new Proxy({}, { get: () => () => {} })
    });
    const line = conv.continue(); // the Narrator line with #quest
    assert.ok(line.tags.some(t => t.startsWith('quest')), 'on the tag line');
    mg._trackTags(window.chatTags(line.tags, mg), line.tags);
    // answerFirst: closed with the first thank-you line on screen, more of the speech to come
    window.MinigameFramework = undefined;
    // open: the chat stays up, as `open` leaves it, while the answer lands
    if (open) { open(mg); land(); }
    else if (answerFirst) { land(); await tick(); conv.continue(); mg._displayInFlight = { tags: [], choices: [], text: 'x' }; mg.cleanup(); }
    else { mg.cleanup(); meanwhile?.(conv); land(); }
    await tick(); await tick();
    return mg;
}
const { processGameActionTags } = await imp('minigames/helpers/chat-helpers.js');
window.chatTags = (tags, mg) => processGameActionTags(tags, mg.ui, { npcId: mg.npcId });

/** A new page: only what the server holds comes back. */
async function reload() {
    const saved = JSON.parse(JSON.stringify(stateManager.exportNpcStoryStates()));
    stateManager.conversationStates.clear();
    stateManager.importNpcStoryStates(saved);
    const { conv } = await conversation();
    assert.equal(stateManager.restoreNPCState(ID, conv.engine.story), true);
    return conv;
}

for (const answerFirst of [true, false]) {
    test(`closed ${answerFirst ? 'during the thanks' : 'before the answer'}, then reloaded: the thanks play, once`, async () => {
        await handInAndClose({ answerFirst });
        const conv = await reload();
        const lines = toRest(conv);
        assert.ok(lines.some(l => /Thank you\. That tells me/.test(l)), lines.join('|'));
        // read to the end: the chat's rest replaces the saved position, so a second reload has no thanks
        stateManager.settleNPCState(ID, conv.engine.story, { k: 'start', c: 'start' });
        const again = await reload();
        assert.ok(!toRest(again).some(l => /Thank you/.test(l)));
    });
}

test('a refused hand-in keeps the rest the click was made from', async () => {
    await handInAndClose({ answerFirst: true, ok: false });
    const conv = await reload();
    assert.ok(conv.engine.story.currentChoices.some(c => c.text.includes('Give her')));
});

const stored = () => stateManager.getNPCState(ID).settled;

test('an answer landing on an open chat with a reply waiting leaves the settle to the chat', async () => {
    let before;
    const mg = await handInAndClose({ open: (chat) => { before = stored(); chat._pendingReply = {}; } });
    assert.equal(stored(), before);
    assert.ok(mg._settleWanted, 'asked for, not run');
});

test('an answer landing on a closed chat does not save while this person is being talked to again', async () => {
    let before;
    await handInAndClose({ meanwhile: () => { before = stored(); window.MinigameFramework = { currentMinigame: { npcId: ID } }; } });
    assert.equal(stored(), before);
});

test('an answer landing on a closed chat does not save over a position stored since', async () => {
    let newer;
    await handInAndClose({
        meanwhile: (conv) => { newer = stateManager.settleNPCState(ID, conv.engine.story, { k: 'start', c: 'later' }); }
    });
    assert.equal(stored(), newer);
});
