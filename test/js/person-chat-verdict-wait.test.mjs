// A #verdict line holds the story until the server's answer is in the story (the call beat). Every path
// that calls conversation.continue() after a line must take that wait, not only the blocks path:
// the empty-text, the no-visible-lines and the linear-advance paths too (slice 4 delta review, 3a).
// The methods under test are lifted out of the source and run on stubs.
// Run with: bin/test-js test/js/person-chat-verdict-wait.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/person-chat/person-chat-minigame.js'), 'utf8');
console.log = () => {};
// Person-chat still asks the toast hold to flush once a line's tags settle; that call is a no-op while the chat is open
globalThis.window ??= {};

function method(name, params) {
    const m = src.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(...Object.keys(params), `return function (${m[1]}) {\n${m[2]}\n};`)(...Object.values(params));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function harness() {
    const story = { outcome: '' };
    const seen = [];   // what the line read after the verdict saw
    const deps = {
        rememberShownText: () => {}, rememberNpcLine: () => {},
        partitionSlowTags: (tags) => ({ fast: tags, slow: [] }),
        splitReplyTags: (tags) => ({ presentation: tags, state: [] }),
        isVerdictTag: (t) => /^verdict:/.test(t),
        // the verdict's answer lands after a delay, then is pushed into the story
        processGameActionTags: async () => { await sleep(20); story.outcome = 'right_guilty'; },
        pushDeductionGlobalsToStory: () => { story.pushed = story.outcome; },
        pushSetGlobalsToStory: () => {},
        npcConversationStateManager: { saveNPCState() {} },
        readingTimeMs: () => 0, DIALOGUE_AUTO_ADVANCE_DELAY: 0
    };
    const o = {
        npcId: 'n', ui: { showDialogue() {}, showChoices() {} }, inkEngine: { story }, isProcessingDialogue: false,
        _cleanedUp: false, _verdictWait: null, over: [],
        conversation: { continue() { seen.push(story.pushed || ''); return { text: '', tags: [], hasEnded: true, canContinue: false }; } },
        _tagOptions() { return {}; },
        // MI2 npcstate settle helpers the lifted methods call (no-ops here)
        _trackTags(run) { return run; }, _settle() {}, _showChoices(c) { this.ui.showChoices?.(c); }, _inkLaunchWaiting() { return false; },
        determineSpeaker: () => 'npc', _showParsedLine(t, sp, keep = true) { this.ui.showDialogue(t, sp, keep); },
        scheduleDialogueAdvance(cb) { cb(); },
        showConversationOverMessage(m) { this.over.push(m); }
    };
    o._continueAfterVerdict = method('_continueAfterVerdict', deps);
    o.displayAccumulatedDialogue = method('displayAccumulatedDialogue', deps);
    o.displayDialogueResult = method('displayDialogueResult', deps);
    return { o, story, seen };
}
const verdictLine = (extra) => ({ text: '', tags: ['verdict:accuse:s'], canContinue: true, choices: [], ...extra });

test('a verdict line with no text: the next line is read after the answer is in the story', async () => {
    const { o, seen } = harness();
    o.displayAccumulatedDialogue(verdictLine());
    assert.deepEqual(seen, [], 'not read yet: the answer is pending');
    await sleep(60);
    assert.deepEqual(seen, ['right_guilty']);
    assert.equal(o._verdictWait, null, 'consumed');
});

test('a verdict line with only whitespace text takes the same wait', async () => {
    const { o, seen } = harness();
    o.displayAccumulatedDialogue(verdictLine({ text: '   ' }));
    assert.deepEqual(seen, []);
    await sleep(60);
    assert.deepEqual(seen, ['right_guilty']);
});

test('a pending verdict wait is taken by the linear-advance path too', async () => {
    const { o, seen, story } = harness();
    o._verdictWait = (async () => { await sleep(20); story.pushed = 'right_guilty'; })();
    o.displayDialogueResult({ text: 'Done.', tags: [], canContinue: false, choices: [] });
    assert.deepEqual(seen, []);
    await sleep(60);
    assert.deepEqual(seen, ['right_guilty']);
});

test('with no verdict pending the continue still runs at once, synchronously', () => {
    const { o, seen } = harness();
    o.displayAccumulatedDialogue({ text: '', tags: [], canContinue: true, choices: [] });
    assert.equal(seen.length, 1);
});

test('closing during the wait stops the continue', async () => {
    const { o, seen } = harness();
    o.displayAccumulatedDialogue(verdictLine());
    o._cleanedUp = true;
    await sleep(60);
    assert.deepEqual(seen, []);
});
