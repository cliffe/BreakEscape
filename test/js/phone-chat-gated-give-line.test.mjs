// Server trust S8 follow-up: a phone line that sits on a gated #give_item ("pushed you a copy") is
// shown only after the server has accepted the give. A refused give takes the line out of the batch,
// so it reaches neither the typed thread nor the history. An ungated give stays fire-and-forget.
// continueStory, handleChoice and _applyLineTags are lifted out of the source (as in
// phone-chat-line-tags.test.mjs) and run on stubs.
// Run with: node --test test/js/phone-chat-gated-give-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const { phoneStepLines } = await import(join(js, 'minigames/phone-chat/phone-chat-speaker.js'));
const { stepDeliveries } = await import(join(js, 'minigames/phone-chat/phone-call-voice.js'));
const { deliveryFromTags } = await import(join(js, 'systems/tts-delivery.js'));
const { partitionSlowTags } = await import(join(js, 'minigames/person-chat/person-chat-pending-reply.js'));
const helpersSrc = readFileSync(join(js, 'minigames/helpers/chat-helpers.js'), 'utf8');
const lift = (name) => new Function(`return ${helpersSrc.match(new RegExp(`export function ${name}[\\s\\S]*?\\n}\\n`))[0].replace('export ', '')}`)();
const pushSetGlobalsToStory = lift('pushSetGlobalsToStory');
const isVerdictTag = lift('isVerdictTag');
const pushDeductionGlobalsToStory = lift('pushDeductionGlobalsToStory');
console.log = () => {};
console.trace = () => {};

const INJECT = ['phoneStepLines', 'processGameActionTags', 'partitionSlowTags', 'stepDeliveries', 'deliveryFromTags', 'pushSetGlobalsToStory', 'isVerdictTag', 'pushDeductionGlobalsToStory'];
function method(name, deps, isAsync = true) {
    const m = src.match(new RegExp(`\\n    ${isAsync ? 'async ' : ''}${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const factory = new Function(...INJECT, `return ${isAsync ? 'async ' : ''}function (${m[1]}) {\n${m[2]}\n};`);
    return factory(...INJECT.map(k => deps[k]));
}

function story(lines) {
    let i = 0;
    return {
        npcId: 'hax',
        engine: { story: { variablesState: new Proxy({}, { get: (t, k) => k === 'GlobalVariableExistsWithName' ? (() => false) : t[k], set: () => true }) } },
        continue() {
            const line = lines[i++];
            const last = i >= lines.length;
            return { text: line.text, tags: line.tags || [], choices: last ? [{ text: 'ok', index: 0 }] : [], canContinue: !last };
        },
        makeChoice() { return this.continue(); }
    };
}

// held: the NPC's itemsHeld; accept: did the server take the give
function harness({ held, accept }) {
    globalThis.window = { currentConversationNPCId: 'hax', gameState: { globalVariables: {} } };
    const calls = [];
    const deps = {
        phoneStepLines, partitionSlowTags, stepDeliveries, deliveryFromTags, pushSetGlobalsToStory, isVerdictTag, pushDeductionGlobalsToStory,
        processGameActionTags: async (tags) => {
            const out = [];
            for (const tag of tags) {
                if (tag.startsWith('give_item')) {
                    await new Promise(r => setTimeout(r, 15));
                    calls.push(tag);
                    out.push(accept ? { action: 'give_item', success: true } : { action: 'give_item', success: false, notDelivered: true });
                }
            }
            return out;
        }
    };
    const mg = { _supersedeForReplay() {}, _callRowTags() { return {}; }, _syncHomeStubHint() {},
        _resetSkip() {}, _beginBatch() { return 0; }, _stopOpening() {}, _setBatchBudget() {}, _setRepliesCue() {}, _scaledPause: (ms) => ms, _pace: () => Promise.resolve(),
        _returnLaunchWaiting: () => false, _openReturnLaunch: () => false, _dropReturnLaunch: () => false,
        _placeCallFromTags: () => false, _startLookup: () => false,
        conversation: null, isConversationActive: true, currentNPCId: 'hax',
        npcManager: { getNPC: () => ({ id: 'hax', itemsHeld: held }) },
        presented: [], kept: [], typing: [],
        ui: { showTypingIndicator() { mg.typing.push('show'); }, hideTypingIndicator() { mg.typing.push('hide'); }, elements: { choicesContainer: { querySelectorAll: () => [{ dataset: { text: 'Go' } }] } }, addMessage() {}, clearChoices() {}, addChoices() {} },
        history: { addMessage() {} },
        _tagOptions() { return {}; }, _pretext: null, _saveStoryStateFor() {},
        async _presentOutput(messages, tags, last, opts) { this.presented.push({ messages, tags, opts }); },
        _keepOutputAfterTeardown(npcId, conv, messages) { this.kept.push({ messages }); }
    };
    mg._applyLineTags = method('_applyLineTags', deps, false);
    mg._pushSetGlobalsToStory = method('_pushSetGlobalsToStory', deps, false);
    mg._isGatedGiveTag = method('_isGatedGiveTag', deps, false);
    mg._withholdIfUndelivered = method('_withholdIfUndelivered', deps, false);
    // E5: a step's presentation tags are filed under its line; an ungated give is one of them
    mg._deferLineTags = method('_deferLineTags', deps, false);
    mg._fileLineTags = method('_fileLineTags', deps, false);
    mg._runLineTags = method('_runLineTags', deps, false);
    mg.continueStory = method('continueStory', deps);
    mg.handleChoice = method('handleChoice', deps);
    return { mg, calls };
}

const GATED = [{ type: 'keycard', id: 'relayed_card', giveRequires: true }];
const lines = () => [
    { text: 'Relay is down.' },
    { text: 'I pushed you a copy.', tags: ['give_item:keycard:relayed_card'] },
    { text: 'That is the workshop.' }
];

test('continueStory: a refused gated give leaves its line out; the other lines stay', async () => {
    const { mg, calls } = harness({ held: GATED, accept: false });
    mg.conversation = story(lines());
    await mg.continueStory();
    assert.equal(calls.length, 1, 'the give ran');
    assert.deepEqual(mg.presented[0].messages, ['Relay is down.', 'That is the workshop.']);
});

test('continueStory: an accepted gated give keeps its line', async () => {
    const { mg } = harness({ held: GATED, accept: true });
    mg.conversation = story(lines());
    await mg.continueStory();
    assert.deepEqual(mg.presented[0].messages, ['Relay is down.', 'I pushed you a copy.', 'That is the workshop.']);
});

test('continueStory: the line is not typed before the server has answered', async () => {
    const { mg, calls } = harness({ held: GATED, accept: true });
    mg.conversation = story(lines());
    const done = mg.continueStory();
    await new Promise(r => setTimeout(r, 2));
    assert.equal(mg.presented.length, 0, 'nothing presented while the give is awaiting the server');
    await done;
    assert.equal(calls.length, 1);
    assert.equal(mg.presented.length, 1);
});

test('continueStory: an ungated give never holds or removes its line, even when it fails', async () => {
    const { mg } = harness({ held: [{ type: 'keycard', id: 'relayed_card' }], accept: false });
    mg.conversation = story(lines());
    await mg.continueStory();
    assert.deepEqual(mg.presented[0].messages, ['Relay is down.', 'I pushed you a copy.', 'That is the workshop.']);
});

test('handleChoice: a refused gated give on the first reply line leaves that line out', async () => {
    const { mg } = harness({ held: GATED, accept: false });
    mg.conversation = story([{ text: 'Sending it now.', tags: ['give_item:keycard:relayed_card'] }, { text: 'Done.' }]);
    mg.conversation.makeChoice = function () { return this.continue(); };
    const typed = [];
    mg._showStoryLine = async (raw) => { typed.push(raw); return true; };
    mg.saveStoryState = () => {}; mg.complete = () => {};
    await mg.handleChoice(0);
    const shown = [...typed, ...mg.presented.flatMap(x => x.messages), ...mg.kept.flatMap(x => x.messages)];
    assert.equal(shown.includes('Done.'), true, 'the rest of the reply is still shown');
    assert.equal(shown.includes('Sending it now.'), false, 'the claim is not shown');
});

test('handleChoice: a refused gated give on a later reply line leaves that line out (second path)', async () => {
    const { mg } = harness({ held: GATED, accept: false });
    mg.conversation = story([{ text: 'Hold on.' }, { text: 'Sending it now.', tags: ['give_item:keycard:relayed_card'] }, { text: 'Done.' }]);
    mg.conversation.makeChoice = function () { return this.continue(); };
    const typed = [];
    mg._showStoryLine = async (raw) => { typed.push(raw); return true; };
    mg.saveStoryState = () => {}; mg.complete = () => {};
    await mg.handleChoice(0);
    const shown = [...typed, ...mg.presented.flatMap(x => x.messages), ...mg.kept.flatMap(x => x.messages)];
    assert.equal(shown.includes('Hold on.'), true);
    assert.equal(shown.includes('Done.'), true);
    assert.equal(shown.includes('Sending it now.'), false, 'the claim is not shown');
});

test('continueStory: the typing indicator shows while a gated give waits and is cleared after (m4)', async () => {
    const { mg } = harness({ held: GATED, accept: true });
    mg.conversation = story(lines());
    const done = mg.continueStory();
    await new Promise(r => setTimeout(r, 2));
    assert.deepEqual(mg.typing, ['show'], 'visible during the wait');
    await done;
    assert.deepEqual(mg.typing, ['show', 'hide']);
});

test('continueStory: an ungated give shows no typing indicator (m4)', async () => {
    const { mg } = harness({ held: [{ type: 'keycard', id: 'relayed_card' }], accept: true });
    mg.conversation = story(lines());
    await mg.continueStory();
    assert.deepEqual(mg.typing, []);
});

test('chat-helpers processGameActionTags passes notDelivered from the bridge through to the tag result', async () => {
    const { processGameActionTags } = await import(join(js, 'minigames/helpers/chat-helpers.js'));
    globalThis.window = { currentConversationNPCId: 'hax', NPCGameBridge: { giveItem: async () => ({ success: false, notDelivered: true, error: 'no' }) } };
    const out = await processGameActionTags(['give_item:keycard:relayed_card'], null, {});
    const row = out.find(r => r.action === 'give_item');
    assert.equal(row.notDelivered, true);
});
