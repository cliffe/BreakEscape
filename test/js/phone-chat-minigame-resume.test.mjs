// A phone call whose ink opens a deferred minigame (#helpdesk_request, #trigger_minigame) stops
// reading at the tagged line, saves its story, opens the minigame once the line has shown, and
// carries on from there when the minigame closes (the reopened call reads the lines that follow,
// which read the result). Success, refusal and X all close normally (complete(true)), so the
// same resume covers them; a hang-up leaves nothing to resume; a form forced shut (a hit, a
// knock-out) releases the call as an abnormal end.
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
const isDeferredTag = (t) => ['trigger_minigame', 'clone_keycard', 'helpdesk_request'].includes(String(t).split(':')[0].trim().toLowerCase());
console.log = () => {};
console.trace = () => {};

const INJECT = ['phoneStepLines', 'processGameActionTags', 'partitionSlowTags', 'stepDeliveries', 'deliveryFromTags', 'pushSetGlobalsToStory', 'isVerdictTag', 'pushDeductionGlobalsToStory', 'placeCallFromTags', 'phoneCloseLocked'];
function method(name, deps, isAsync = false, edit = (s) => s) {
    const m = src.match(new RegExp(`\\n    ${isAsync ? 'async ' : ''}${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const factory = new Function(...INJECT, `return ${isAsync ? 'async ' : ''}function (${m[1]}) {\n${edit(m[2])}\n};`);
    return factory(...INJECT.map(k => deps[k]));
}

// A story with a cursor: each step is one continue(); the last step rests on choices. A step's
// text can be a function, read when the step is reached (the line after a form reads its result).
// makeChoice continues once into `choiceSteps` and returns that first step, as PhoneChatConversation does.
function story(steps, { choiceSteps = null } = {}) {
    let i = 0;
    let active = steps;
    const step = () => {
        const s = active[i++];
        const last = i >= active.length;
        return { text: typeof s.text === 'function' ? s.text() : s.text, tags: s.tags || [], choices: last ? [{ text: 'Hang up', index: 0 }] : [], canContinue: !last };
    };
    return {
        npcId: 'it_desk',
        reads: () => i,
        engine: { story: { variablesState: new Proxy({}, { get: (t, k) => k === 'GlobalVariableExistsWithName' ? (() => false) : t[k] }) } },
        continue: step,
        makeChoice() { active = choiceSteps; i = 0; return step(); }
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
            waiting: (tags, { clone = true } = {}) => !!pending && !!tags && tags.some(t => (clone ? isDeferredTag(t) : isChatReturnTag(t))),
            dropPending: () => { pending = false; events.push('dropped'); },
            flush: () => { if (!pending) return false; pending = false; if (flushOpens) events.push('minigame opened'); return flushOpens; }
        },
        eventDispatcher: { emit: (name) => events.push(`emit ${name}`) },
        phoneRinger: { onMinigameEnded: (m) => events.push(`ringer end ${m.params.ringerCall?.id}`) }
    };
    globalThis.window = win;
    const deps = {
        phoneStepLines, partitionSlowTags, stepDeliveries, deliveryFromTags,
        pushSetGlobalsToStory: () => {}, isVerdictTag: () => false, pushDeductionGlobalsToStory: () => {},
        placeCallFromTags: () => ({ found: false }),
        phoneCloseLocked: (p) => !!p?.disableClose,
        processGameActionTags: async (tags) => {
            for (const t of tags) { events.push(`tag ${t}`); if (t.startsWith('helpdesk_request')) pending = true; }
        }
    };
    const mg = { _supersedeForReplay() {}, _callRowTags() { return {}; }, _syncHomeStubHint() {},
        _resetSkip() {}, _beginBatch() { return 0; }, _setBatchBudget() {}, _setRepliesCue() {}, _scaledPause: (ms) => ms, _pace: () => Promise.resolve(),
        conversation: null, isConversationActive: true, currentNPCId: 'it_desk', params: {},
        ui: {
            addChoices() { events.push('choices'); }, addMessage() {}, clearChoices() {}, cleanup() {},
            elements: { choicesContainer: { querySelectorAll: () => [{ dataset: { text: 'Ask for an account reset' }, hidden: false }] } }
        },
        history: { addMessage() {} },
        _stopOpening() {}, playMessageSent() {},
        _tagOptions() { return {}; }, _pretext: null,
        _saveStoryStateFor() {}, saveStoryState() { events.push('saved'); },
        _endingKeptGoing: async () => false,
        _placeCallFromTags: () => false, _startLookup: () => false, _releaseForcedCall() {},
        _showStoryLine: async (m) => { events.push(`line ${m}`); return true; },
        _keepOutputAfterTeardown() {},
        _resetAfterRingerCall() { events.push('ringer call reset'); }
    };
    for (const n of ['_pushSetGlobalsToStory', '_isGatedGiveTag', '_deferLineTags', '_fileLineTags', '_runLineTags', '_returnLaunchWaiting', '_dropReturnLaunch', '_openReturnLaunch', '_suspendForPanel', '_releaseAfterFormClose', '_resetRingerCallOnTeardown', '_emitConversationClosed']) {
        mg[n] = method(n, deps);
    }
    for (const n of ['_applyLineTags', '_withholdIfUndelivered']) mg[n] = method(n, deps);
    mg.npcManager = { getNPC: () => ({ itemsHeld: [] }) };
    mg.continueStory = method('continueStory', deps, true);
    mg._presentOutput = method('_presentOutput', deps, true);
    mg.handleChoice = method('handleChoice', deps, true);
    mg.cleanup = method('cleanup', deps, false, (s) => s.replace('super.cleanup();', ''));
    for (const n of ['_flushPendingMessages', '_endSocialRun', '_runAfterReply', '_forcedCallHasOnlyEndingChoices']) mg[n] = () => {};
    mg.gameState = { isActive: true };
    return { mg, events, win, queue: () => { pending = true; } };
}

// The line after the form reads its result, so each outcome has its own verdict line.
const VERDICTS = { success: 'The desk approved it.', refusal: 'The desk refused it.', 'cancel (X)': 'You closed the form without sending.' };
const callFor = (outcome) => [
    { text: 'Let me raise that for you.', tags: ['helpdesk_request:main_desk'] },
    { text: () => VERDICTS[outcome] },
    { text: 'Anything else?' }
];

for (const outcome of Object.keys(VERDICTS)) {
    test(`the call pauses at the form and reads on after it closes with its own verdict: ${outcome}`, async () => {
        const { mg, events } = harness();
        const conv = story(callFor(outcome));
        mg.conversation = conv;
        await mg.continueStory();
        assert.equal(conv.reads(), 1, 'reading stops at the tagged line');
        assert.deepEqual(events.filter(e => e.startsWith('line ')), ['line Let me raise that for you.']);
        assert.ok(events.includes('minigame opened'));
        assert.ok(!events.includes('choices'), 'no choices while the form is open');
        assert.equal(mg.params.suspended, true, 'paused, not ended');
        assert.ok(events.indexOf('saved') < events.indexOf('minigame opened'), 'story saved before the form opens');

        // The form closes normally and the manager reopens the phone; the reopened call is not
        // suspended and continues its story, so the verdict line is the one for what happened.
        mg.params.suspended = false;
        await mg.continueStory();
        assert.equal(conv.reads(), 3);
        assert.ok(events.includes(`line ${VERDICTS[outcome]}`), 'the verdict line for this outcome runs');
        for (const other of Object.keys(VERDICTS).filter(o => o !== outcome)) assert.ok(!events.includes(`line ${VERDICTS[other]}`));
        assert.equal(events.filter(e => e === 'choices').length, 1);
        assert.equal(events.filter(e => e === 'minigame opened').length, 1, 'opened once only');
    });
}

// ria.ink: "[Ask for an account reset] -> request": the tagged line is the one makeChoice returns,
// so the read-ahead loop must check it too, or it runs on into the verdict line before the form opens.
test('handleChoice: the tag on the choice\'s first line stops the read there and opens the form', async () => {
    const { mg, events } = harness();
    const choiceSteps = [
        { text: 'Let me raise that for you.', tags: ['helpdesk_request:main_desk'] },
        { text: 'The desk approved it.' },
        { text: 'Anything else?' }
    ];
    const conv = story([{ text: 'Hello.' }], { choiceSteps });
    mg.conversation = conv;
    await mg.handleChoice(0);
    assert.equal(conv.reads(), 1, 'only the choice\'s own line was read');
    assert.deepEqual(events.filter(e => e.startsWith('line ')), ['line Let me raise that for you.']);
    assert.ok(events.includes('minigame opened'));
    assert.equal(mg.params.suspended, true);
    assert.ok(!events.includes('choices'));
    // reopened: the call carries on with the verdict
    mg.params.suspended = false;
    await mg.continueStory();
    assert.ok(events.includes('line The desk approved it.'));
    assert.equal(conv.reads(), 3);
});

test('a hang-up while the form is open: nothing reopens or continues', async () => {
    const { mg, events } = harness();
    const conv = story(callFor('success'));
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

test('cleanup drops a request still waiting, but not for a phone suspended under its form', () => {
    const { mg, events } = harness();
    mg.params = {};
    mg.currentNPCId = null;
    mg.cleanup();
    assert.ok(events.includes('dropped'), 'a stale request does not stall a later chat');

    const second = harness();
    second.mg.params = { suspended: true };
    second.mg.currentNPCId = null;
    second.mg.cleanup();
    assert.ok(!second.events.includes('dropped'), 'the suspended phone has already flushed its own');
});

test('a launch that cannot open leaves the call as it was and reads on', async () => {
    const { mg, events } = harness({ flushOpens: false });
    const conv = story(callFor('success'));
    mg.conversation = conv;
    await mg.continueStory();
    assert.equal(mg.params.suspended, false, 'not left suspended');
    assert.ok(!events.includes('minigame opened'));
});

test('a launch that cannot open: the read picks up again and the choices show', async () => {
    const { mg, events } = harness({ flushOpens: false });
    const conv = story(callFor('success'));
    conv.engine.story.canContinue = true;
    mg.conversation = conv;
    await mg.continueStory();
    await new Promise(r => setTimeout(r, 0));
    assert.equal(conv.reads(), 3);
    assert.ok(events.includes(`line ${VERDICTS.success}`));
    assert.ok(events.includes('choices'));
});

test('a tag that queued nothing does not stop the read', async () => {
    const { mg, events } = harness();
    mg.conversation = story([{ text: 'A.', tags: ['helpdesk_request:'] }, { text: 'B.' }]);
    // processGameActionTags stub marks pending for any helpdesk_request; clear it as a failed tag would
    window.inkMinigameLaunch.waiting = () => false;
    await mg.continueStory();
    assert.ok(events.includes('line B.'));
    assert.ok(events.includes('choices'));
});

test('a story that ends on the tagged line drops the request instead of leaving it to open later', async () => {
    const { mg, events, queue } = harness();
    mg.conversation = story([{ text: '' }]);
    mg._finishPretextCall = () => false;
    mg._notifyConversationEnded = () => {};
    queue();   // the tag ran as the story was read and queued its request
    // the step is the last one and the story has ended with no text to show
    await mg._presentOutput([], ['helpdesk_request:main_desk'], { choices: [], canContinue: false, hasEnded: true }, { tagsApplied: true });
    assert.ok(events.includes('dropped'));
    assert.ok(!events.includes('minigame opened'));
});

test('the player keeping going on an ending question drops the request and the call reads on', async () => {
    const { mg, events, queue } = harness();
    const conv = story([{ text: 'Hello.' }, { text: 'Carrying on.' }]);
    conv.engine.story.canContinue = true;
    mg.conversation = conv;
    mg._endingKeptGoing = async () => true;
    queue();
    let resumed = false;
    mg.continueStory = async () => { resumed = true; };
    await mg._presentOutput(['Ending line.'], ['ending_check', 'helpdesk_request:main_desk'], { choices: [], canContinue: true, hasEnded: false }, { tagsApplied: true });
    assert.ok(events.includes('dropped'));
    assert.ok(!events.includes('minigame opened'));
    assert.ok(!events.includes('line Ending line.'), 'kept going: the line is not shown');
    assert.equal(resumed, true, 'the read is picked up, not left with no choices');
});

// ---- a form forced shut (hit, knock-out, displacement): the manager runs the phone's onComplete
// once with viaChild, and the phone does the end work its suspended teardown skipped ----

test('the phone sets an onComplete that releases the call when the form is forced shut', async () => {
    const { mg, events } = harness();
    let baseCalls = 0;
    mg.params = { ringerCall: { id: 7, direction: 'incoming' }, onComplete: () => { baseCalls += 1; } };
    const conv = story(callFor('success'));
    mg.conversation = conv;
    await mg.continueStory();
    assert.equal(mg.params.suspended, true);
    assert.equal(typeof mg.params.onComplete, 'function');

    // the manager's teardown of the suspended phone: cleanup clears the conversation
    mg.cleanup();
    assert.equal(mg.conversation, null);
    assert.ok(!events.includes('ringer call reset'), 'no reset while paused');
    assert.ok(!events.includes('emit conversation_closed:it_desk'), 'no close while paused');

    // the form is forced shut: _releaseParent calls the parent's onComplete with viaChild
    mg.params.onComplete(false, { aborted: true, viaChild: true, childSuccess: false, childResult: null });
    assert.ok(events.includes('ringer call reset'), 'the ringer call goes back to its home knot');
    assert.ok(events.includes('emit conversation_closed:it_desk'), 'the thread\'s close is announced');
    assert.ok(events.includes('ringer end 7'), 'the ringer is told the call is over');
    assert.equal(baseCalls, 1, 'the phone\'s earlier onComplete still runs');
    assert.equal(mg.params.suspended, false);
    assert.equal(mg.conversation, null);

    // and once only
    mg.params.onComplete(false, { aborted: true, viaChild: true });
    assert.equal(events.filter(e => e === 'ringer end 7').length, 1);
});

test('a normal close of the phone still reaches its earlier onComplete, with no release', async () => {
    const { mg, events } = harness();
    const seen = [];
    mg.params = { ringerCall: { id: 7 }, onComplete: (s, r) => seen.push([s, r]) };
    mg.conversation = story(callFor('success'));
    await mg.continueStory();
    mg.params.onComplete(true, { conversationEnded: true });
    assert.deepEqual(seen, [[true, { conversationEnded: true }]]);
    assert.ok(!events.includes('ringer end 7'));
});

// handleChoice's "Keep going" branch (an #ending_check choice the player answers "Keep going"): the
// choice is not taken, so the story does not move and no form request is queued for it.
function keepGoingCall({ ringerCall }) {
    const { mg, events } = harness();
    const choiceSteps = [{ text: 'Let me raise that for you.', tags: ['helpdesk_request:main_desk'] }, { text: 'Done.' }];
    const conv = story([{ text: 'Hello.' }], { choiceSteps });
    let made = 0;
    const realMake = conv.makeChoice;
    conv.makeChoice = (...a) => { made++; return realMake.apply(conv, a); };
    mg.conversation = conv;
    mg.params = ringerCall ? { ringerCall: { id: 9 } } : {};
    mg._askEndingBeforeChoice = async () => 'kept';
    mg._exitRingerCall = (o) => events.push(`exit ringer call ${JSON.stringify(o)}`);
    mg._setEndingChoicesAside = (i) => events.push(`aside ${i}`);
    mg.ui.elements.choicesContainer.innerHTML = '<button>x</button>';
    return { mg, events, conv, made: () => made };
}

test('Keep going on a ringer call: the choice is not taken and the call stays up at the same choice', async () => {
    const { mg, events, conv, made } = keepGoingCall({ ringerCall: true });
    await mg.handleChoice(0);
    assert.equal(made(), 0, 'makeChoice is never called');
    assert.equal(conv.reads(), 0, 'the story did not move');
    assert.equal(mg.isConversationActive, true, 'the call is still in progress');
    assert.notEqual(mg.ui.elements.choicesContainer.innerHTML, '', 'the buttons are still there');
    assert.ok(!events.some(e => e.startsWith('exit ringer call')), 'no hang-up');
    assert.ok(!events.some(e => e.startsWith('aside')), 'no aside on a call');
    assert.ok(!events.includes('minigame opened'), 'no form opens for a choice that was not taken');
    assert.ok(!events.some(e => e.startsWith('tag ')));
});

test('Keep going on a plain thread: the choice is set aside and nothing is taken', async () => {
    const { mg, events, made } = keepGoingCall({ ringerCall: false });
    await mg.handleChoice(0);
    assert.equal(made(), 0);
    assert.equal(mg.isConversationActive, true, 'a text thread stays live');
    assert.ok(events.includes('aside 0'));
    assert.ok(!events.some(e => e.startsWith('exit ringer call')));
    assert.ok(!events.includes('minigame opened'));
});

test('an ending question answered with neither (cancelled) takes nothing and queues no form', async () => {
    const { mg, events, made } = keepGoingCall({ ringerCall: true });
    mg._askEndingBeforeChoice = async () => false;
    await mg.handleChoice(0);
    assert.equal(made(), 0);
    assert.ok(!events.some(e => e.startsWith('exit ringer call') || e.startsWith('aside')));
});
