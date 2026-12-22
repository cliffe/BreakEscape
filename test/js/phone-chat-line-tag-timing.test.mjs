// E5: a phone call ran every tag of its batch while ink was read, before the first line was typed, so
// #complete_task:match_the_hand fired 0.2 s into the m09 HaX call and its toast waited for the call to
// close. Presentation tags (complete_task, unlock_task, unlock_aim, set_objective, add_note, ...) now ride
// with the line they follow and run when that line has been shown, as person-chat does. Tags ink itself
// reads (#set_global, #verdict) still run as the story is read, so a later line and the choices see them.
// Methods are lifted out of the source and run on stubs.
// Run with: node --test test/js/phone-chat-line-tag-timing.test.mjs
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

const INJECT = ['phoneStepLines', 'processGameActionTags', 'partitionSlowTags', 'stepDeliveries', 'deliveryFromTags', 'pushSetGlobalsToStory', 'isVerdictTag', 'pushDeductionGlobalsToStory', 'placeCallFromTags'];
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
        engine: { story: { variablesState: new Proxy({}, { get: (t, k) => k === 'GlobalVariableExistsWithName' ? (() => false) : t[k] }) } },
        continue() {
            const line = lines[i++];
            const last = i >= lines.length;
            return { text: line.text, tags: line.tags || [], choices: last ? [{ text: 'ok', index: 0 }] : [], canContinue: !last };
        }
    };
}

function harness() {
    const events = [];
    const globals = {};
    globalThis.window = { currentConversationNPCId: 'hax', gameState: { globalVariables: globals },
        flushHeldNotifications: () => { events.push('flush'); return 0; } };
    const deps = {
        phoneStepLines, partitionSlowTags, stepDeliveries, deliveryFromTags, pushSetGlobalsToStory, isVerdictTag, pushDeductionGlobalsToStory,
        placeCallFromTags: () => ({ found: false }),
        processGameActionTags: async (tags) => { for (const t of tags) events.push(`tag ${t}`); }
    };
    const mg = {
        _syncHomeStubHint() {},
        _resetSkip() {}, _beginBatch() { return 0; }, _setBatchBudget() {}, _setRepliesCue() {}, _scaledPause: (ms) => ms, _pace: () => Promise.resolve(),
        conversation: null, isConversationActive: true, currentNPCId: 'hax', params: {},
        presented: [], kept: [], shown: [],
        ui: { addChoices() { events.push('choices'); } },
        _tagOptions() { return {}; },
        _pretext: null,
        _saveStoryStateFor() {},
        saveStoryState() {},
        _endingKeptGoing: async () => false,
        _placeCallFromTags: () => false,
        _startLookup: () => false,
        _returnLaunchWaiting: () => false, _openReturnLaunch: () => false, _dropReturnLaunch: () => false,
        _releaseForcedCall() {},
        _showStoryLine: async (m) => { events.push(`line ${m}`); return !mg.closeAt || mg.closeAt !== m; },
        async _presentOutputStub(messages, tags, last, opts) { this.presented.push({ messages, tags, opts }); },
        _keepOutputAfterTeardown(npcId, conv, messages, tags) { this.kept.push({ messages, tags }); }
    };
    mg._applyLineTags = method('_applyLineTags', deps, false);
    mg._pushSetGlobalsToStory = method('_pushSetGlobalsToStory', deps, false);
    mg._isGatedGiveTag = method('_isGatedGiveTag', deps, false);
    mg._withholdIfUndelivered = method('_withholdIfUndelivered', deps, false);
    mg._deferLineTags = method('_deferLineTags', deps, false);
    mg._fileLineTags = method('_fileLineTags', deps, false);
    mg._runLineTags = method('_runLineTags', deps, false);
    mg.npcManager = { getNPC: () => ({ itemsHeld: [] }) };
    mg.continueStory = method('continueStory', deps);
    mg._presentOutput = method('_presentOutput', deps);
    return { mg, events, deps };
}

const HAX = [
    { text: 'Same hand.', tags: ['complete_task:match_the_hand'] },
    { text: 'I will keep it.', tags: ['set_global:hand_seen:true'] },
    { text: 'Your move.', tags: ['unlock_aim:next_aim'] }
];

test('continueStory runs #set_global as ink is read but holds #complete_task for its line', async () => {
    const { mg, events } = harness();
    mg.conversation = story(HAX);
    mg._presentOutput = async function (messages, tags, last, opts) { events.push('present'); mg.presented.push({ messages, tags, opts }); };
    await mg.continueStory();
    const presentAt = events.indexOf('present');
    assert.ok(presentAt >= 0);
    const before = events.slice(0, presentAt);
    assert.ok(before.includes('tag set_global:hand_seen:true'), 'set_global is in place when the choices are offered');
    assert.ok(!before.some(e => /complete_task|unlock_aim/.test(e)), `presentation tags wait for their line: ${before.join(' | ')}`);
    const { opts } = mg.presented[0];
    assert.deepEqual(opts.lineTags[0], ['complete_task:match_the_hand']);
    assert.deepEqual(opts.lineTags[2], ['unlock_aim:next_aim']);
    assert.ok(!opts.lineTags[1] || opts.lineTags[1].length === 0, 'the set_global line has nothing left to run');
});

test('_presentOutput runs a line\'s tags after that line is shown, then flushes held toasts', async () => {
    const { mg, events } = harness();
    await mg._presentOutput(['Same hand.', 'I will keep it.', 'Your move.'], [], { choices: [{ text: 'ok' }], canContinue: false, hasEnded: false },
        { tagsApplied: true, lineTags: { 0: ['complete_task:match_the_hand'], 2: ['unlock_aim:next_aim'] } });
    await new Promise(r => setTimeout(r, 0));
    const at = (s) => events.indexOf(s);
    assert.ok(at('line Same hand.') >= 0 && at('tag complete_task:match_the_hand') > at('line Same hand.'), 'tag after its line');
    assert.ok(at('tag complete_task:match_the_hand') < at('line I will keep it.'), 'tag before the next line');
    assert.ok(events.indexOf('flush', at('tag complete_task:match_the_hand')) > at('tag complete_task:match_the_hand'), 'flush after the tag');
    assert.ok(at('tag unlock_aim:next_aim') > at('line Your move.'));
    assert.ok(at('tag unlock_aim:next_aim') < at('choices'), 'every line tag has run by the time the choices show');
});

test('closing the phone mid-typeout still runs the tags of the lines not shown', async () => {
    const { mg, events } = harness();
    mg.closeAt = 'I will keep it.';
    await mg._presentOutput(['Same hand.', 'I will keep it.', 'Your move.'], [], { choices: [{ text: 'ok' }], canContinue: false, hasEnded: false },
        { tagsApplied: true, lineTags: { 0: ['complete_task:a'], 1: ['complete_task:b'], 2: ['unlock_aim:c'] } });
    await new Promise(r => setTimeout(r, 0));
    for (const t of ['complete_task:a', 'complete_task:b', 'unlock_aim:c']) assert.ok(events.includes(`tag ${t}`), `${t} ran once`);
    assert.equal(events.filter(e => e === 'tag complete_task:a').length, 1);
    assert.ok(!events.includes('choices'), 'no choices after a close');
});

test('a batch with no lineTags behaves as before', async () => {
    const { mg, events } = harness();
    await mg._presentOutput(['One.'], ['set_global:x:true'], { choices: [{ text: 'ok' }], canContinue: false, hasEnded: false }, { tagsApplied: true });
    assert.ok(events.includes('line One.'));
    assert.ok(!events.some(e => e.startsWith('tag ')), 'tagsApplied: nothing runs twice');
});
