// A deploy can remove or rename a knot. Compiled ink is served live from the tree while a game
// keeps the scenario (and saves) it was created with, so a saved phone thread on the lost knot,
// or a knot the stored scenario names (currentKnot, targetKnot, timed message, call), used to
// open an empty chat. Now the chat enters the contact's entry knot instead (callHomeKnot, then
// currentKnot, then start), and a phone save that loads but whose first step throws (a renamed
// stitch) is dropped like one that does not load.
//
// Drives the real openConversation (lifted from phone-chat-minigame.js, as in
// phone-call-rows-not-conversation), the real PhoneChatConversation and InkEngine, the real
// startEventConversation and restartAfterEnd, over real compiled stories:
// fixtures/missing_knot/v1.json (the game's story) and v2.json (after the deploy).
// Run with: node test/js/missing-knot-fallback.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const warnings = [];
if (!process.env.MK_DEBUG) for (const k of ['log', 'info', 'debug', 'error']) console[k] = () => {};
const realWarn = console.warn;
console.warn = (...a) => { warnings.push(a.map(String).join(' ')); if (process.env.MK_DEBUG) realWarn(...a); };

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { default: PhoneChatConversation } = await imp('minigames/phone-chat/phone-chat-conversation.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { startEventConversation } = await imp('minigames/person-chat/person-chat-event-start.js');
const { callHomeKnot } = await imp('minigames/phone-chat/phone-call-voice.js');

const fixture = (name) => JSON.parse(readFileSync(join(here, 'fixtures/missing_knot', name), 'utf8').replace(/^\uFEFF/, ''));
const v1 = fixture('v1.json');
const v2 = fixture('v2.json');

/** Play v1 to a point and save, as the game did before the deploy. */
async function savedV1(steps) {
    const npc = { id: 'pat', homeKnot: 'start', currentKnot: 'start' };
    const conv = new PhoneChatConversation('pat', { getNPC: () => npc }, new InkEngine('pat'));
    assert.equal(await conv.loadStory(v1), true);
    const story = conv.engine.story;
    story.ChoosePathString('start');
    const shown = [];
    const read = (n = Infinity) => { while (story.canContinue && n-- > 0) shown.push(story.Continue().trim()); };
    steps(story, read);
    return { state: story.state.ToJson(), shown: shown.filter(Boolean) };
}

// ---- phone-chat-minigame.js openConversation, lifted out of the source ----
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const INJECT = ['PhoneChatHistory', 'PhoneChatConversation', 'isVoicedCall', 'voicedCallKnots',
    'callStartKnots', 'callHomeKnot', 'attachPretext', 'processGameActionTags', 'savedCallPositionFinished'];
const mm = src.match(/\n    async openConversation\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(mm, 'openConversation found');
const openConversation = new Function(...INJECT, `return async function (${mm[1]}) {\n${mm[2]}\n};`)(
    class { constructor() { this.h = currentHistory; } loadHistory() { return this.h; } markAllRead() {} },
    PhoneChatConversation, () => false, () => new Set(), () => new Set(), callHomeKnot,
    async () => null, () => {}, () => false);
let currentHistory = [];

/** Open the contact with the served story `json`; returns what the thread then shows. */
async function openPhone({ json, npc, history, params = {} }) {
    currentHistory = history;
    warnings.length = 0;
    const out = { restored: false, lines: [], choices: [], ended: false };
    const mg = {
        params, gameState: { isActive: true }, phoneId: 'player_phone', inkEngine: new InkEngine(npc.id),
        npcManager: { getNPC: () => npc, getConversationHistory: () => history },
        ui: { showConversation() {}, addMessages() {}, showNotification(m) { out.notified = m; } },
        _resetSkip() {}, _drawOpenedHistory() {}, _refreshCallButton() {}, _beginSocialRun() {},
        _replayLastLineAfterPanel() {}, _runOpeningTags() {}, saveStoryState() {},
        // What the real paths end in: show the restored choices, or read on to the next ones
        _showRestoredThread() { out.restored = true; mg.continueStory(); },
        continueStory() {
            const conv = mg.conversation;
            for (let i = 0; i < 50; i++) {
                const r = conv.continue();
                if (r.text?.trim()) out.lines.push(r.text.trim());
                if (r.choices?.length) { out.choices = r.choices.map(c => c.text); return; }
                if (r.hasEnded || !r.canContinue) { out.ended = true; return; }
            }
        }
    };
    npc.storyJSON = json;
    await openConversation.call(mg, npc.id);
    out.warnings = [...warnings];
    return out;
}

const rows = (lines) => lines.map(text => ({ type: 'npc', text, read: true }));

test('phone restore: a thread saved inside a knot the deploy renamed opens on the home knot, not empty', async () => {
    // Saved after reading the door answer; an event had set the contact to the door knot
    const save = await savedV1((story, read) => { read(); story.ChooseChoiceIndex(0); read(1); });
    const npc = { id: 'pat', homeKnot: 'start', currentKnot: 'door', lastEnteredKnot: 'door', storyState: save.state };
    const seen = await openPhone({ json: v2, npc, history: rows(save.shown) });
    assert.equal(seen.restored, false, 'the save no longer loads');
    assert.deepEqual(seen.choices, ['Ask about the door', 'Bye'], 'a working conversation');
    assert.deepEqual(seen.lines, [], 'no line the thread already shows is posted again');
    assert.equal(npc.currentKnot, 'start', 'the contact is moved off the lost knot, so the next open works too');
    assert.equal(seen.warnings.filter(w => w.includes('not in the story')).length, 0, 'the home knot exists: no fallback needed');
});

test('phone restore: the lost knot is the contact\'s current knot and there is no home: falls back with one warning', async () => {
    const save = await savedV1((story, read) => { read(); story.ChooseChoiceIndex(0); read(1); });
    // currentKnot set by an event since the last visit: it is the knot the open would enter
    const npc = { id: 'pat', homeKnot: 'door', currentKnot: 'door', lastEnteredKnot: 'hub', storyState: save.state };
    const seen = await openPhone({ json: v2, npc, history: rows(save.shown) });
    assert.deepEqual(seen.choices, ['Ask about the door', 'Bye']);
    assert.deepEqual(seen.lines, [], 'the opening is in the thread already');
    assert.equal(seen.warnings.filter(w => w.includes('"door" is not in the story')).length, 1, 'one warning');
});

test('phone restore: a save inside a renamed stitch (loads, first step throws) is dropped and the thread works', async () => {
    const save = await savedV1((story, read) => { read(); story.ChoosePathString('briefing'); read(2); });
    assert.deepEqual(save.shown.slice(-2), ['Briefing line one.', 'Detail line one.']);
    const npc = { id: 'pat', homeKnot: 'start', currentKnot: 'briefing', lastEnteredKnot: 'briefing', storyState: save.state };
    const seen = await openPhone({ json: v2, npc, history: rows(['Hi, it\'s Pat.', 'What do you need?', ...save.shown.slice(-2)]) });
    assert.equal(seen.restored, false);
    assert.equal(seen.ended, false, 'not shown as an ended thread');
    assert.deepEqual(seen.choices, ['Ask about the door', 'Bye']);
    assert.deepEqual(seen.lines, [], 'the briefing is not replayed');
});

test('phone explicit knot: a call or timed message naming a removed knot opens the entry knot', async () => {
    const npc = { id: 'pat', homeKnot: 'start', currentKnot: 'start' };
    const seen = await openPhone({ json: v2, npc, history: [], params: { startKnot: 'call_knot', npcId: 'pat' } });
    assert.deepEqual(seen.lines, ['Hi, it\'s Pat.', 'What do you need?']);
    assert.deepEqual(seen.choices, ['Ask about the door', 'Bye']);
    assert.equal(seen.warnings.filter(w => w.includes('"call_knot" is not in the story')).length, 1);
});

test('control: the unchanged story restores the saved position and plays an explicit knot', async () => {
    const save = await savedV1((story, read) => { read(); story.ChooseChoiceIndex(0); read(1); });
    const npc = { id: 'pat', homeKnot: 'start', currentKnot: 'door', lastEnteredKnot: 'door', storyState: save.state };
    const seen = await openPhone({ json: v1, npc, history: rows(save.shown) });
    assert.equal(seen.restored, true, 'the saved position is restored');
    assert.deepEqual(seen.lines, ['Nobody checks it after six.', 'What do you need?'], 'reading on from where it was saved');
    assert.deepEqual(seen.warnings, []);

    const midStitch = await savedV1((story, read) => { read(); story.ChoosePathString('briefing'); read(2); });
    const npc2 = { id: 'pat', homeKnot: 'start', currentKnot: 'briefing', lastEnteredKnot: 'briefing', storyState: midStitch.state };
    const seen2 = await openPhone({ json: v1, npc: npc2, history: rows(midStitch.shown) });
    assert.equal(seen2.restored, true, 'a readable mid-stitch save is kept');
    assert.deepEqual(seen2.lines, ['Detail line two.']);

    const npc3 = { id: 'pat', homeKnot: 'start', currentKnot: 'start' };
    const seen3 = await openPhone({ json: v1, npc: npc3, history: [], params: { startKnot: 'call_knot', npcId: 'pat' } });
    assert.deepEqual(seen3.lines, ['Calling about the alarm.']);
    assert.deepEqual(seen3.choices, ['OK']);
    assert.deepEqual(seen3.warnings, []);
});

// ---- person chat: an event knot (eventMappings targetKnot, cutscene) the deploy removed ----

async function personConversation(json, npc) {
    const conv = new PhoneChatConversation(npc.id, { getNPC: () => npc }, new InkEngine(npc.id));
    assert.equal(await conv.loadStory(json), true);
    return conv;
}
function readToChoices(story) {
    const lines = [];
    while (story.canContinue) { const t = story.Continue().trim(); if (t) lines.push(t); }
    return { lines, choices: story.currentChoices.map(c => c.text) };
}

test('person chat explicit knot: an event knot the deploy removed enters the NPC\'s entry knot', async () => {
    const npc = { id: 'pat', homeKnot: 'start', currentKnot: 'start' };
    const conv = await personConversation(v2, npc);
    warnings.length = 0;
    startEventConversation({ npcId: 'pat', story: conv.engine.story, conversation: conv, startKnot: 'call_knot',
        stateManager: { restoreNPCState: () => false } });
    const r = readToChoices(conv.engine.story);
    assert.deepEqual(r.choices, ['Ask about the door', 'Bye'], 'not the empty root');
    assert.equal(warnings.filter(w => w.includes('"call_knot" is not in the story')).length, 1);
});

test('person chat first talk: a scenario currentKnot the deploy removed enters the entry knot', async () => {
    const npc = { id: 'pat', homeKnot: 'door', currentKnot: 'door' };
    const conv = await personConversation(v2, npc);
    assert.equal(conv.goToKnotOrEntry(npc.currentKnot), 'start');
    assert.deepEqual(readToChoices(conv.engine.story).choices, ['Ask about the door', 'Bye']);
    // goToKnot itself stays strict: its result still says whether the move worked
    assert.equal(conv.goToKnot('door'), false);
});

test('control: person chat event knot in the unchanged story plays that knot', async () => {
    const npc = { id: 'pat', homeKnot: 'start', currentKnot: 'start' };
    const conv = await personConversation(v1, npc);
    warnings.length = 0;
    startEventConversation({ npcId: 'pat', story: conv.engine.story, conversation: conv, startKnot: 'call_knot',
        stateManager: { restoreNPCState: () => false } });
    assert.deepEqual(readToChoices(conv.engine.story), { lines: ['Calling about the alarm.'], choices: ['OK'] });
    assert.deepEqual(warnings, []);
});

test('restartAfterEnd: with start and the current knot both gone it enters the home knot', async () => {
    const npc = { id: 'pat', homeKnot: 'hub', currentKnot: 'door', lastEnteredKnot: 'door' };
    const noStart = JSON.parse(JSON.stringify(v2));
    noStart.root[noStart.root.length - 1].start = undefined;
    delete noStart.root[noStart.root.length - 1].start;
    const conv = await personConversation(noStart, npc);
    assert.equal(conv.hasKnotPath('start'), false, 'fixture: no start knot');
    assert.equal(conv.restartAfterEnd(), true);
    assert.deepEqual(readToChoices(conv.engine.story).choices, ['Ask about the door', 'Bye']);
});

test('nothing to fall back to: behaves as before, no throw', async () => {
    const npc = { id: 'pat', homeKnot: 'gone', currentKnot: 'gone' };
    const noStart = JSON.parse(JSON.stringify(v2));
    delete noStart.root[noStart.root.length - 1].start;
    delete noStart.root[noStart.root.length - 1].hub;
    const conv = await personConversation(noStart, npc);
    assert.equal(conv.goToKnotOrEntry('gone'), null);
    assert.equal(conv.restartAfterEnd(), false);
});
