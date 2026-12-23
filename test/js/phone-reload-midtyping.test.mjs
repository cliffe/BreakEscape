// BL1 item 1: a reload while a text thread types a reply out. The reply's lines go to the
// thread (unread) and the story position is saved before typing starts, so the reload
// rebuilds the whole reply and the next choices; each line is marked read as it types,
// never written twice. Real NPCManager export/restore; the minigame's real methods.
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'phone-midtyping-test-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/npc-manager.js', 'npc-manager.mjs', s => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
globalThis.__midtyping = await import(pathToFileURL(join(dir, 'phone-chat-speaker.mjs')).href);

const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
globalThis.__partition = (await import(pathToFileURL(join(js, 'minigames/person-chat/person-chat-pending-reply.js')).href)).partitionSlowTags;
globalThis.__ran = [];
const header = `
const { classifyPhoneLine, phoneStepLines } = globalThis.__midtyping;
const processGameActionTags = async (tags) => { globalThis.__ran.push(...tags); return []; };
const stepDeliveries = (n) => Array(n).fill(null), deliveryFromTags = () => null;
const pushSetGlobalsToStory = () => {}, isVerdictTag = () => false;
const placeCallFromTags = (tags) => ({ found: tags.some(t => /^place_call/.test(t)) });
const partitionSlowTags = globalThis.__partition;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } }
const whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = () => false;
`;
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import(dataUrl(header + src));

const REPLY = ['First part.', 'You: I see.', 'Third part.'];
const AFTER = '{"at":"after-the-batch"}';

function makeDispatcher() {
    return { on() {}, off() {}, emit() {} };
}
function manager() {
    const m = new NPCManager(makeDispatcher(), null);
    m.registerNPC({ id: 'hax', npcType: 'phone', storyPath: 'hax.json', currentKnot: 'start' });
    m.addMessage('hax', 'player', 'Earlier choice');
    m.getNPC('hax').storyState = '{"at":"before"}';
    return m;
}
function minigame(mgr, { callMode = false } = {}) {
    const m = Object.create(PhoneChatMinigame.prototype);
    m.npcManager = mgr;
    m.currentNPCId = 'hax';
    m.conversation = { saveState: () => AFTER };
    m.params = {};
    m.phoneId = 'player_phone';
    m.isConversationActive = true;
    m._typeoutRun = 1;
    m.ui = { isCallMode: callMode, addMessage: () => Promise.resolve(true), showTypingIndicator() {}, hideTypingIndicator() {}, scrollToBottom() {} };
    m.history = { addMessage: (type, text, meta) => mgr.addMessage('hax', type, text, meta) };
    m._pace = async () => {};
    m._pendingNpcMessages = [...REPLY];
    return m;
}
// One line of the batch loop: type it, then take it off the pending list
async function typeLine(m, i) {
    assert.equal(await m._showStoryLine(REPLY[i], 0), true);
    m._pendingNpcMessages.shift();
}
const rows = (mgr) => mgr.getConversationHistory('hax').map(r => [r.type, r.text, r.read]);
function reload(mgr) {
    const saved = JSON.parse(JSON.stringify(mgr.exportPhoneState()));
    const after = new NPCManager(makeDispatcher(), null);
    after.restorePhoneState(saved);
    after.registerNPC({ id: 'hax', npcType: 'phone', storyPath: 'hax.json', currentKnot: 'start' });
    return after;
}

test('killed after the first of three lines: the reload has the whole reply once and the next position', async () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    await typeLine(m, 0);
    const after = reload(mgr);   // the tab dies here
    assert.deepEqual(rows(after), [
        ['player', 'Earlier choice', true],
        ['npc', 'First part.', true],
        ['player', 'I see.', true],
        ['npc', 'Third part.', false],
    ]);
    assert.equal(after.getNPC('hax').storyState, AFTER, 'the taken choice is not offered again');
});

test('killed before any line typed: every line is there, unread', () => {
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    const after = reload(mgr);
    assert.deepEqual(rows(after).slice(1).map(r => r[2]), [false, true, false]);
    assert.equal(after.getNPC('hax').storyState, AFTER);
});

test('a reply typed in full: each line once, all read, timestamps kept, badge refreshed', async () => {
    let badge = 0;
    globalThis.window = { gameState: { globalVariables: {} }, updatePhoneBadge: () => { badge++; } };
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    const stamps = mgr.getConversationHistory('hax').map(r => r.timestamp);
    for (let i = 0; i < REPLY.length; i++) await typeLine(m, i);
    m._pendingNpcMessages = [];
    m._endWriteAhead();
    assert.deepEqual(rows(mgr), [['player', 'Earlier choice', true], ['npc', 'First part.', true], ['player', 'I see.', true], ['npc', 'Third part.', true]]);
    assert.deepEqual(mgr.getConversationHistory('hax').map(r => r.timestamp), stamps);
    assert.equal(badge, 1);
});

test('closed mid-typing: the flush writes nothing twice and the typed line is read', async () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    await typeLine(m, 0);
    m._flushPendingMessages();   // close while line 2 types
    m._markFlushedRowHeard('hax', 'First part.');
    assert.deepEqual(rows(mgr).map(r => r[1]), ['Earlier choice', 'First part.', 'I see.', 'Third part.']);
    assert.equal(mgr.getNPC('hax').storyState, AFTER);
    assert.equal(m._aheadRows, null);
});

test('a timed text delivered mid-typing stays, after the reply', async () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    await typeLine(m, 0);
    mgr.addMessage('hax', 'npc', 'Timed news', { timed: true });
    await typeLine(m, 1);
    await typeLine(m, 2);
    m._endWriteAhead();
    assert.deepEqual(rows(reload(mgr)).slice(1), [['npc', 'First part.', true], ['player', 'I see.', true], ['npc', 'Third part.', true], ['npc', 'Timed news', false]]);
});

test('calls are not written ahead', async () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    for (const setup of [(m) => { m.ui.isCallMode = true; }, (m) => { m.params.ringerCall = { knot: 'call' }; }, (m) => { m._pretext = {}; }]) {
        const mgr = manager();
        const m = minigame(mgr);
        setup(m);
        m._writeAhead('hax', m.conversation);
        assert.equal(m._aheadRows, null);
        assert.equal(mgr.getConversationHistory('hax').length, 1);
        assert.equal(mgr.getNPC('hax').storyState, '{"at":"before"}');
    }
});

// ---- the real handleChoice loop: a choice whose reply is three lines, tags on lines 2 and 3 ----
const STEPS = [
    { text: 'First part.', tags: ['set_global:asked:true'] },
    { text: 'Second part.', tags: ['complete_task:ask_hax'] },
    { text: 'Third part.', tags: ['give_item:keycard'] }
];
/** Runs handleChoice(0) up to the pause after `stopAfter` lines; resolves with the game as it was saved then. */
async function choose(steps, stopAfter, { finish = false, closeInstead = false, via = 'handleChoice', reRegister = false } = {}) {
    const urgent = [];
    globalThis.window = { gameState: { globalVariables: {} }, stateSync: { requestSoon: () => urgent.push([...(mgr.getNPC('hax').deferredTags || [])]) } };
    globalThis.__ran = [];
    const mgr = manager();
    const m = minigame(mgr);
    m.urgent = urgent;
    m._pendingNpcMessages = [];
    let at = 0;
    const step = () => {
        const s = steps[at++];
        const last = at >= steps.length;
        return { ...s, choices: last ? [{ text: 'Next', index: 0 }] : [], canContinue: !last, hasEnded: false };
    };
    m.conversation = { saveState: () => JSON.stringify({ at }), makeChoice: step, continue: step };
    m.ui.elements = { choicesContainer: { querySelectorAll: () => [{ dataset: { text: 'Ask' }, textContent: 'Ask' }] } };
    Object.assign(m.ui, { clearChoices() {}, addChoices() {} });
    for (const k of ['_syncHomeStubHint', '_setBatchBudget', '_setRepliesCue', '_resetSkip', '_stopOpening']) m[k] = () => {};
    m._beginBatch = () => 1;
    m._askEndingBeforeChoice = null;
    m._endingKeptGoing = async () => false;
    m._exitHoldsAfter = () => false;
    m._scaledPause = (ms) => ms;
    m._openReturnLaunch = m._placeCallFromTags = m._startLookup = () => false;
    m.syncs = [];
    m._requestPhoneSync = () => m.syncs.push(mgr.getConversationHistory('hax').length);
    const typed = [];
    const show = m._showStoryLine;
    let stopped;
    const reached = new Promise(res => { stopped = res; });
    let saved = null;
    m._showStoryLine = async function (text, ...rest) {
        if (typed.length === stopAfter && !saved) {
            saved = reload(mgr);
            saved.ranBefore = [...globalThis.__ran];
            if (closeInstead) { stopped(); return false; }
            stopped();
            if (!finish) return new Promise(() => {});   // the tab dies here
        }
        typed.push(text);
        if (reRegister && typed.length === 1) mgr.registerNPC({ id: 'hax', npcType: 'phone', storyPath: 'hax.json', currentKnot: 'start' });
        return show.call(this, text, ...rest);
    };
    const run = via === 'handleChoice' ? m.handleChoice(0) : m.continueStory();
    await (finish || closeInstead ? run : reached);
    return { mgr, m, saved };
}
const open = async (mgr, method, ...args) => {
    const m = minigame(mgr);
    globalThis.__ran = [];
    m[method](mgr.getNPC('hax'), 'hax', ...args);
    await new Promise(r => setTimeout(r));   // a give runs after the others
    return globalThis.__ran;
};

test('handleChoice killed after line 1: the reload has every line and the tags still owed', async () => {
    const { saved, m } = await choose(STEPS, 1);
    assert.deepEqual(rows(saved).slice(2), [['npc', 'First part.', true], ['npc', 'Second part.', false], ['npc', 'Third part.', false]]);
    assert.equal(saved.getNPC('hax').storyState, '{"at":3}');
    assert.deepEqual(saved.ranBefore, ['set_global:asked:true']);
    assert.deepEqual(saved.getNPC('hax').deferredTags, ['complete_task:ask_hax', 'give_item:keycard']);
    assert.equal(m.syncs[0], 5, 'the first early sync waits until the whole reply is in the thread');
    // The next open runs them, once
    assert.deepEqual(await open(saved, '_runOpeningTags', false), ['complete_task:ask_hax', 'give_item:keycard']);
    assert.deepEqual(await open(saved, '_runOpeningTags', false), []);
});

test('handleChoice killed after line 2: the tag that ran is not owed', async () => {
    const { saved } = await choose(STEPS, 2);
    assert.deepEqual(saved.ranBefore, ['set_global:asked:true', 'complete_task:ask_hax']);
    assert.deepEqual(saved.getNPC('hax').deferredTags, ['give_item:keycard']);
});

test('handleChoice typed in full, or closed after line 1: each tag runs once and nothing is owed', async () => {
    for (const opts of [{ finish: true }, { closeInstead: true }]) {
        const { mgr } = await choose(STEPS, 1, opts);
        await new Promise(r => setTimeout(r));
        assert.deepEqual([...globalThis.__ran].sort(), ['complete_task:ask_hax', 'give_item:keycard', 'set_global:asked:true']);
        assert.equal(mgr.getNPC('hax').deferredTags ?? null, null);
    }
});

test('the reloaded thread opens at another knot: owed tags run, a preload\'s own do not', async () => {
    const { saved } = await choose(STEPS, 1);
    const real = [{ type: 'npc', text: 'First part.' }];
    assert.deepEqual(await open(saved, '_runOwedTags', real), ['complete_task:ask_hax', 'give_item:keycard']);
    saved.getNPC('hax').deferredTags = ['complete_task:intro'];
    assert.deepEqual(await open(saved, '_runOwedTags', [{ type: 'npc', text: 'Hi', preloaded: true }]), []);
});

test('a reply that places a call, or whose tags the save would cut, is not written ahead', async () => {
    const withTag = (tag) => [STEPS[0], STEPS[1], { text: 'Third part.', tags: [tag] }];
    for (const tag of ['place_call:ring', 'add_note:' + 'x'.repeat(400)]) {
        const { saved, m } = await choose(withTag(tag), 1);
        assert.equal(rows(saved).length, 3, 'only the lines that typed');
        assert.equal(m._aheadRows, null);
        assert.equal(saved.getNPC('hax').deferredTags ?? null, null);
    }
});

test('continueStory: killed, closed or typed in full, the tags are owed or run exactly once', async () => {
    const via = 'continueStory';
    for (const [after, owed] of [[1, ['complete_task:ask_hax', 'give_item:keycard']], [2, ['give_item:keycard']]]) {
        const { saved } = await choose(STEPS, after, { via });
        assert.equal(rows(saved).length, 4, 'every line is in the thread');
        assert.deepEqual(saved.getNPC('hax').deferredTags, owed);
    }
    for (const opts of [{ finish: true }, { closeInstead: true }]) {
        const { mgr } = await choose(STEPS, 1, { via, ...opts });
        await new Promise(r => setTimeout(r));
        assert.deepEqual([...globalThis.__ran].sort(), ['complete_task:ask_hax', 'give_item:keycard', 'set_global:asked:true']);
        assert.equal(mgr.getNPC('hax').deferredTags ?? null, null);
    }
});

test('a tag that ran asks for a save at once, with the shorter list', async () => {
    const { m } = await choose(STEPS, 1, { finish: true });
    assert.deepEqual(m.urgent, [['give_item:keycard'], []]);
});

test('the contact registered again mid-reply: nothing is left owed', async () => {
    const { mgr } = await choose(STEPS, 1, { finish: true, reRegister: true });
    await new Promise(r => setTimeout(r));
    assert.deepEqual([...globalThis.__ran].sort(), ['complete_task:ask_hax', 'give_item:keycard', 'set_global:asked:true']);
    assert.equal(mgr.getNPC('hax').deferredTags ?? null, null);
});
