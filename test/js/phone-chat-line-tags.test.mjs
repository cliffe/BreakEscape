// Phone chat applies a line's state tags as ink continues, not after the whole batch (F16).
// Before, continueStory / handleChoice collected every line up to the next choices and ran
// the tags afterwards, so a #set_global on an early line had not reached the story's
// variables or the game's globals when a later line of the same batch was evaluated
// (m09 dialogue review R2 m1).
// continueStory, handleChoice and _applyLineTags are lifted out of the source and run on stubs;
// the stub story reads the global at each continue(), as ink does for a conditional.
// Run with: node --test test/js/phone-chat-line-tags.test.mjs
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

// The phone's _pushSetGlobalsToStory calls the shared helper in chat-helpers.js; lift the real one
// (the module itself needs browser imports) so these lifted methods run it.
const pushSetGlobalsToStory = new Function(
    `return ${readFileSync(join(js, 'minigames/helpers/chat-helpers.js'), 'utf8').match(/export function pushSetGlobalsToStory[\s\S]*?\n}\n/)[0].replace('export ', '')}`)();
const helpersSrc = readFileSync(join(js, 'minigames/helpers/chat-helpers.js'), 'utf8');
const lift = (name) => new Function(`return ${helpersSrc.match(new RegExp(`export function ${name}[\\s\\S]*?\\n}\\n`))[0].replace('export ', '')}`)();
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
const tick = () => new Promise(r => setTimeout(r, 0));

// A story whose line 2 depends on the global line 1 set: "(flag ? B : A)"
function story(globals, { lines }) {
    let i = 0;
    // The story's own copy of the variables: it only changes when the minigame pushes into it
    const local = { ...globals };
    return {
        npcId: 'hax',
        engine: { story: { variablesState: new Proxy(local, {
            get: (t, k) => k === 'GlobalVariableExistsWithName' ? (n => n in t) : t[k],
            set: (t, k, v) => { t[k] = v; return true; } }) } },
        continue() {
            const line = lines[i++](local);
            const last = i >= lines.length;
            return { text: line.text, tags: line.tags || [], choices: last ? [{ text: 'ok', index: 0 }] : [], canContinue: !last };
        },
        makeChoice() { return this.continue(); }
    };
}

function harness({ slowDelay = 0 } = {}) {
    const globals = {};
    globalThis.window = { currentConversationNPCId: 'hax', gameState: { globalVariables: globals } };
    const applied = [];
    const deps = {
        phoneStepLines, partitionSlowTags, stepDeliveries, deliveryFromTags, pushSetGlobalsToStory, isVerdictTag, pushDeductionGlobalsToStory,
        processGameActionTags: async (tags) => {
            for (const tag of tags) {
                const [action, name, value] = tag.split(':');
                if (action === 'give_item') await new Promise(r => setTimeout(r, slowDelay));
                if (action === 'set_global') globals[name] = value === 'true';
                if (action === 'verdict') { await new Promise(r => setTimeout(r, slowDelay)); globals[`deduction_outcome_${value}`] = 'right_guilty'; }
                applied.push(tag);
            }
        }
    };
    const mg = { _supersedeForReplay() {}, _callRowTags() { return {}; }, _syncHomeStubHint() {},
        _resetSkip() {}, _beginBatch() { return 0; }, _stopOpening() {}, _setBatchBudget() {}, _setRepliesCue() {}, _scaledPause: (ms) => ms, _pace: () => Promise.resolve(),   // skip helpers (real ones need the browser timers)
        _returnLaunchWaiting: () => false, _openReturnLaunch: () => false, _dropReturnLaunch: () => false,
        _placeCallFromTags: () => false, _startLookup: () => false,
        conversation: null, isConversationActive: true, currentNPCId: 'hax',
        presented: [], kept: [],
        ui: { elements: { choicesContainer: { querySelectorAll: () => [{ dataset: { text: 'Go' } }] } },
              addMessage() {}, clearChoices() {} },
        history: { addMessage() {} },
        _tagOptions() { return {}; },
        _pretext: null,
        _saveStoryStateFor() {},
        async _presentOutput(messages, tags, last, opts) { this.presented.push({ messages, tags, opts }); },
        _keepOutputAfterTeardown(npcId, conv, messages, tags) { this.kept.push({ messages, tags }); }
    };
    mg._applyLineTags = method('_applyLineTags', deps, false);
    mg._pushSetGlobalsToStory = method('_pushSetGlobalsToStory', deps, false);
    mg._isGatedGiveTag = method('_isGatedGiveTag', deps, false);
    mg._withholdIfUndelivered = method('_withholdIfUndelivered', deps, false);
    // E5: a step's presentation tags (complete_task, an ungated give...) are filed under its line
    mg._deferLineTags = method('_deferLineTags', deps, false);
    mg._fileLineTags = method('_fileLineTags', deps, false);
    mg._runLineTags = method('_runLineTags', deps, false);
    mg.npcManager = { getNPC: () => ({ itemsHeld: [] }) };   // no gated entries: gives stay fire-and-forget
    mg.continueStory = method('continueStory', deps);
    mg.handleChoice = method('handleChoice', deps);
    return { mg, globals, applied };
}

test('continueStory: a #set_global on line 1 is in place when line 2 is evaluated', async () => {
    const { mg, globals } = harness();
    globals.primed = false;
    mg.conversation = story(globals, { lines: [
        () => ({ text: 'Opening.', tags: ['set_global:primed:true'] }),
        g => ({ text: g.primed ? 'You are primed.' : 'Not primed.' }),
        g => ({ text: g.primed ? 'Still primed.' : 'Still not.' })
    ] });
    await mg.continueStory();
    assert.deepEqual(mg.presented[0].messages, ['Opening.', 'You are primed.', 'Still primed.']);
    assert.equal(mg.presented[0].opts.tagsApplied, true, 'the batch tags are not run a second time');
});

test('handleChoice: the reply batch applies tags line by line, including the first line', async () => {
    const { mg, globals, applied } = harness();
    globals.chosen = false;
    mg.conversation = story(globals, { lines: [
        () => ({ text: 'Done.', tags: ['set_global:chosen:true'] }),
        g => ({ text: g.chosen ? 'Saw it.' : 'Missed it.' }),
        () => ({ text: 'End.', tags: ['set_global:later:true'] })
    ] });
    // handleChoice stops its own typeout loop on the stub ui; we only look at the tag order
    mg.ui.addChoices = () => {};
    mg._showStoryLine = async () => true;
    mg.saveStoryState = () => {};
    mg.complete = () => {};
    mg.isConversationActive = true;
    await mg.handleChoice(0);
    assert.deepEqual(applied, ['set_global:chosen:true', 'set_global:later:true'], 'each tag ran once, in order');
    assert.equal(globals.chosen, true);
});

test('give_item is a slow tag: a set_global after it, on the next line, does not wait', async () => {
    const { mg, globals, applied } = harness({ slowDelay: 20 });
    globals.got = false;
    mg.conversation = story(globals, { lines: [
        () => ({ text: 'Here.', tags: ['give_item:key', 'set_global:got:true'] }),
        g => ({ text: g.got ? 'Got it.' : 'Nothing.' })
    ] });
    await mg.continueStory();
    assert.deepEqual(mg.presented[0].messages, ['Here.', 'Got it.']);
    // E5: an ungated give is a presentation tag now: it rides with its line ("Here.") and lands when
    // _presentOutput has shown it, not while ink is read. The set_global still ran, so line 2 saw it.
    assert.deepEqual(applied, ['set_global:got:true'], 'give_item waits for its line');
    assert.deepEqual(mg.presented[0].opts.lineTags, { 0: ['give_item:key'] });
    await new Promise(r => setTimeout(r, 40));
    assert.deepEqual(applied, ['set_global:got:true'], 'and is not run by the read loop later either');
});

test('a tag that closes the phone mid-batch: the rest of the lines are kept and no tag runs twice', async () => {
    const { mg, globals, applied } = harness();
    const conv = story(globals, { lines: [
        () => { mg.conversation = null; return { text: 'On my way.', tags: ['set_global:cutscene:true'] }; },
        () => ({ text: 'Second.' })
    ] });
    mg.conversation = conv;
    await mg.continueStory();
    assert.equal(mg.presented.length, 0, 'nothing typed into the closed phone');
    assert.deepEqual(mg.kept[0].messages, ['On my way.', 'Second.']);
    assert.deepEqual(mg.kept[0].tags, [], 'tags already applied are not handed over again');
    assert.deepEqual(applied, ['set_global:cutscene:true']);
});

// A preloaded opening (the first text from a contact, read before the thread is opened) is
// a dry run: its tags wait for the first open. Its later lines still have to see them (F16).
test('preload dry run: set_global tags are mirrored into the temp story only', async () => {
    globalThis.window = { npcConversationStateManager: { isReadOnlyGlobal: n => n === 'locked_in' } };
    const { default: PhoneChatConversation } = await import(join(js, 'minigames/phone-chat/phone-chat-conversation.js'));
    const store = { primed: false, count: 0, name: 'a', locked_in: 1 };
    const story = { variablesState: new Proxy(store, {
        get: (t, k) => k === 'GlobalVariableExistsWithName' ? (n => n in t) : t[k],
        set: (t, k, v) => { t[k] = v; return true; }
    }) };
    PhoneChatConversation.mirrorSetGlobalTags(story, [
        'set_global:primed:true', 'set_global:count:3', 'set_global:name:bob',
        'set_global:undeclared:true', 'set_global:locked_in:2', 'speaker:npc', 'give_item:key']);
    assert.deepEqual(store, { primed: true, count: 3, name: 'bob', locked_in: 1 });
    PhoneChatConversation.mirrorSetGlobalTags(null, ['set_global:primed:false']);   // no story: no throw
    PhoneChatConversation.mirrorSetGlobalTags(story, undefined);
    assert.equal(window.gameState, undefined, 'the game globals are not written');
});

test('continueStory and handleChoice hand each line\'s #delivery: note to _presentOutput (A1 R1 m2)', async () => {
    const { mg, globals } = harness();
    mg.conversation = story(globals, { lines: [
        () => ({ text: 'Quiet one.', tags: ['delivery: hushed'] }),
        () => ({ text: 'Plain one.' }),
        () => ({ text: 'Last, two lines\nwith one note.', tags: ['delivery: firm', 'set_global:x:true'] })
    ] });
    await mg.continueStory();
    assert.deepEqual(mg.presented[0].opts.deliveries, ['hushed', null, null, 'firm'], 'the note of a step goes to its last line');

    const again = harness();
    again.mg.conversation = story(again.globals, { lines: [
        () => ({ text: 'Reply.', tags: ['delivery: low'] }),
        () => ({ text: 'More.' })
    ] });
    again.mg.ui.addChoices = () => {};
    again.mg._showStoryLine = async (raw, delay, note) => { again.mg.shown = (again.mg.shown || []).concat([[raw, note]]); return true; };
    again.mg.saveStoryState = () => {};
    again.mg.complete = () => {};
    await again.mg.handleChoice(0);
    assert.deepEqual(again.mg.shown, [['Reply.', 'low'], ['More.', null]]);
});

// The call beat: a #verdict line holds the story until the server's answer is in, so the next line (the named
// beat that branches on deduction_outcome_<s>) reads it. Without the wait the loop ran ahead and the else
// branch (silent) was taken: the handler's report said "Done." and nothing else (LODGE_PERSONA_CAREFUL_2).
test('continueStory: the line after a #verdict sees the outcome the verdict wrote (the report beat)', async () => {
    const { mg, globals } = harness({ slowDelay: 15 });
    globals.deduction_outcome_s = '';
    mg.conversation = story(globals, { lines: [
        () => ({ text: 'Done. Someone will have a quiet word.', tags: ['verdict:report:s'] }),
        g => ({ text: g.deduction_outcome_s === 'right_guilty' ? "That's one of them." : '' })
    ] });
    await mg.continueStory();
    assert.deepEqual(mg.presented[0].messages, ['Done. Someone will have a quiet word.', "That's one of them."]);
});

test('handleChoice: the reply to a choice that carries the #verdict waits for it too', async () => {
    const { mg, globals } = harness({ slowDelay: 15 });
    globals.deduction_outcome_s = '';
    mg.conversation = story(globals, { lines: [
        () => ({ text: 'Done.', tags: ['verdict:report:s'] }),
        g => ({ text: g.deduction_outcome_s === 'right_guilty' ? 'Right call.' : '(silent)' })
    ] });
    mg.ui.addChoices = () => {};
    const shown = [];
    mg._showStoryLine = async (raw) => { shown.push(raw); return true; };
    mg.saveStoryState = () => {};
    mg.complete = () => {};
    await mg.handleChoice(0);
    assert.deepEqual(shown, ['Done.', 'Right call.']);
});

test('a line with no #verdict still returns at once (no extra wait for other tags)', async () => {
    const { mg, globals } = harness({ slowDelay: 50 });
    mg.conversation = story(globals, { lines: [() => ({ text: 'Plain.', tags: ['set_global:a:true'] }), () => ({ text: 'Two.' })] });
    const t0 = Date.now();
    await mg.continueStory();
    assert.ok(Date.now() - t0 < 40);
});

// Closing the phone during a #verdict's wait: the loop must not keep reading a dead conversation (slice 4 delta, 3b).
test('continueStory: the phone closed during the verdict wait stops the loop and keeps the text', async () => {
    const { mg, globals } = harness({ slowDelay: 30 });
    globals.deduction_outcome_s = '';
    const conv = story(globals, { lines: [
        () => ({ text: 'Done.', tags: ['verdict:report:s'] }),
        () => ({ text: 'Never read.' })
    ] });
    let reads = 0;
    const cont = conv.continue.bind(conv);
    conv.continue = () => { reads++; return cont(); };
    mg.conversation = conv;
    const run = mg.continueStory();
    await tick();
    mg.conversation = null;   // cleanup() nulls it
    await run;
    assert.equal(reads, 1, 'no second line read');
    assert.equal(mg.presented.length, 0);
    assert.deepEqual(mg.kept[0].messages, ['Done.']);
});

test('handleChoice: closed during the verdict wait on the choice reply stops too (first result and loop)', async () => {
    for (const where of ['first', 'loop']) {
        const { mg, globals } = harness({ slowDelay: 30 });
        const conv = story(globals, { lines: where === 'first'
            ? [() => ({ text: 'Done.', tags: ['verdict:report:s'] }), () => ({ text: 'Never.' })]
            : [() => ({ text: 'Hm.' }), () => ({ text: 'Done.', tags: ['verdict:report:s'] }), () => ({ text: 'Never.' })] });
        let reads = 0;
        const cont = conv.continue.bind(conv);
        conv.continue = () => { reads++; return cont(); };
        mg.conversation = conv;
        mg.ui.addChoices = () => {};
        mg._showStoryLine = async () => true;
        mg.saveStoryState = () => {};
        mg.complete = () => {};
        const run = mg.handleChoice(0);
        await tick();
        mg.conversation = null;
        await run;
        assert.equal(reads, where === 'first' ? 1 : 2, `${where}: nothing read after the close`);
        assert.equal(mg.kept.length, 1, `${where}: output kept`);
    }
});
