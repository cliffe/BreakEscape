// A phone call whose ink opens a deferred minigame (#helpdesk_request, #trigger_minigame) stops
// reading at the tagged line, saves its story, opens the minigame once the line has shown, and
// carries on from there when the minigame closes (the reopened call reads the lines that follow,
// which read the result). Success, refusal and X all close normally (complete(true)), so the
// same resume covers them; a hang-up leaves nothing to resume.
// Methods are lifted out of the source and run on stubs (as phone-chat-line-tag-timing does).
// Run with: node --test test/js/phone-chat-minigame-resume.test.mjs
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
const launchSrc = readFileSync(join(js, 'systems/ink-minigame-launch.js'), 'utf8');
const isChatReturnTag = new Function(`const TAG_NAME = 'trigger_minigame'; return ${launchSrc.match(/export function isChatReturnLaunchTag[\s\S]*?\n}\n/)[0].replace('export ', '')}`)();
console.log = () => {};
console.trace = () => {};

const INJECT = ['phoneStepLines', 'processGameActionTags', 'partitionSlowTags', 'stepDeliveries', 'deliveryFromTags', 'pushSetGlobalsToStory', 'isVerdictTag', 'pushDeductionGlobalsToStory', 'placeCallFromTags'];
function method(name, deps, isAsync = true) {
    const m = src.match(new RegExp(`\\n    ${isAsync ? 'async ' : ''}${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const factory = new Function(...INJECT, `return ${isAsync ? 'async ' : ''}function (${m[1]}) {\n${m[2]}\n};`);
    return factory(...INJECT.map(k => deps[k]));
}

// A story with a cursor: each step is one continue(); the last step rests on choices.
function story(steps) {
    let i = 0;
    return {
        npcId: 'it_desk',
        reads: () => i,
        engine: { story: { variablesState: new Proxy({}, { get: (t, k) => k === 'GlobalVariableExistsWithName' ? (() => false) : t[k] }) } },
        continue() {
            const s = steps[i++];
            const last = i >= steps.length;
            return { text: s.text, tags: s.tags || [], choices: last ? [{ text: 'Hang up', index: 0 }] : [], canContinue: !last };
        }
    };
}

function harness({ flushOpens = true } = {}) {
    const events = [];
    let pending = false;
    const win = {
        currentConversationNPCId: 'it_desk',
        gameState: { globalVariables: {} },
        flushHeldNotifications: () => 0,
        MinigameFramework: { currentMinigame: null },
        inkMinigameLaunch: {
            isChatReturnTag,
            hasPending: () => pending,
            flush: () => { if (!pending) return false; pending = false; if (flushOpens) events.push('minigame opened'); return flushOpens; }
        }
    };
    globalThis.window = win;
    const deps = {
        phoneStepLines, partitionSlowTags, stepDeliveries, deliveryFromTags,
        pushSetGlobalsToStory: () => {}, isVerdictTag: () => false, pushDeductionGlobalsToStory: () => {},
        placeCallFromTags: () => ({ found: false }),
        processGameActionTags: async (tags) => {
            for (const t of tags) { events.push(`tag ${t}`); if (t.startsWith('helpdesk_request')) pending = true; }
        }
    };
    const mg = {
        _resetSkip() {}, _beginBatch() { return 0; }, _setBatchBudget() {}, _setRepliesCue() {}, _scaledPause: (ms) => ms, _pace: () => Promise.resolve(),
        conversation: null, isConversationActive: true, currentNPCId: 'it_desk', params: {},
        ui: { addChoices() { events.push('choices'); } },
        _tagOptions() { return {}; }, _pretext: null,
        _saveStoryStateFor() {}, saveStoryState() { events.push('saved'); },
        _endingKeptGoing: async () => false,
        _placeCallFromTags: () => false, _startLookup: () => false, _releaseForcedCall() {},
        _showStoryLine: async (m) => { events.push(`line ${m}`); return true; },
        _keepOutputAfterTeardown() {}
    };
    for (const n of ['_applyLineTags', '_pushSetGlobalsToStory', '_isGatedGiveTag', '_withholdIfUndelivered', '_deferLineTags', '_fileLineTags', '_runLineTags', '_returnLaunchWaiting', '_openReturnLaunch']) {
        mg[n] = method(n, deps, n === 'x');
    }
    mg.npcManager = { getNPC: () => ({ itemsHeld: [] }) };
    mg.continueStory = method('continueStory', deps);
    mg._presentOutput = method('_presentOutput', deps);
    return { mg, events, win };
}

const CALL = [
    { text: 'Let me raise that for you.', tags: ['helpdesk_request:main_desk'] },
    { text: 'The desk has answered.' },
    { text: 'Anything else?' }
];

for (const outcome of ['success', 'refusal', 'cancel (X)']) {
    test(`the call pauses at the form and reads on after it closes: ${outcome}`, async () => {
        const { mg, events, win } = harness();
        const conv = story(CALL);
        mg.conversation = conv;
        await mg.continueStory();
        assert.equal(conv.reads(), 1, 'reading stops at the tagged line');
        assert.deepEqual(events.filter(e => e.startsWith('line ')), ['line Let me raise that for you.']);
        assert.ok(events.includes('minigame opened'));
        assert.ok(!events.includes('choices'), 'no choices while the form is open');
        assert.equal(mg.params.suspended, true, 'paused, not ended');
        assert.ok(events.indexOf('saved') < events.indexOf('minigame opened'), 'story saved before the form opens');

        // The form closes normally (success, refusal and X all do) and the manager reopens the
        // phone; the reopened call is not suspended and continues its story.
        void outcome; void win;
        mg.params.suspended = false;
        await mg.continueStory();
        assert.equal(conv.reads(), 3);
        assert.ok(events.includes('line The desk has answered.'), 'the lines after the form run');
        assert.equal(events.filter(e => e === 'choices').length, 1);
        assert.equal(events.filter(e => e === 'minigame opened').length, 1, 'opened once only');
    });
}

test('a hang-up while the form is open: nothing reopens or continues', async () => {
    const { mg, events } = harness();
    const conv = story(CALL);
    mg.conversation = conv;
    await mg.continueStory();
    // The call is hung up (closeConversation clears the conversation) before the form closes
    mg.isConversationActive = false;
    mg.conversation = null;
    await mg.continueStory();
    assert.equal(conv.reads(), 1, 'the story is not read again');
    assert.equal(events.filter(e => e === 'minigame opened').length, 1);
    assert.ok(!events.includes('choices'));
});

test('a launch that cannot open leaves the call as it was and reads on', async () => {
    const { mg, events } = harness({ flushOpens: false });
    const conv = story(CALL);
    mg.conversation = conv;
    await mg.continueStory();
    assert.equal(mg.params.suspended, false, 'not left suspended');
    assert.ok(!events.includes('minigame opened'));
});

test('a launch that cannot open: the read picks up again and the choices show', async () => {
    const { mg, events } = harness({ flushOpens: false });
    const conv = story(CALL);
    conv.engine.story.canContinue = true;
    mg.conversation = conv;
    await mg.continueStory();
    await new Promise(r => setTimeout(r, 0));
    assert.equal(conv.reads(), 3);
    assert.ok(events.includes('line The desk has answered.'));
    assert.ok(events.includes('choices'));
});

test('a tag that queued nothing does not stop the read', async () => {
    const { mg, events } = harness();
    mg.conversation = story([{ text: 'A.', tags: ['helpdesk_request:'] }, { text: 'B.' }]);
    // processGameActionTags stub marks pending for any helpdesk_request; clear it as a failed tag would
    window.inkMinigameLaunch.hasPending = () => false;
    await mg.continueStory();
    assert.ok(events.includes('line B.'));
    assert.ok(events.includes('choices'));
});
