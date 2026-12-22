// Person-chat holds a private InkEngine that is not in npcManager.inkEngineCache.
// #set_global already reaches that story through pushSetGlobalsToStory (501f93f9ff).
// #set_variable writes gameState and broadcasts only to the cache, so the open
// conversation keeps the old value (m06 Satoshi: assets_seized stays false later
// in the same chat). Sequential per-line paths process tags without that push.
// Run with: node test/js/chat-set-variable-own-story.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

globalThis.window = { gameState: { globalVariables: {} } };

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'chat-set-variable-own-story-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));

copy('utils/room-display-name.js', 'room-display-name.mjs');
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', (s) => s.replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
copy('utils/portrait-variants.js', 'portrait-variants.mjs', (s) => s.replace("'./global-condition.js'", "'./global-condition.mjs'"));
copy('systems/combat-input.js', 'combat-input.mjs');
copy('minigames/helpers/chat-helpers.js', 'chat-helpers.mjs',
    (s) => s.replace("'../../utils/room-display-name.js'", "'./room-display-name.mjs'")
        .replace("'../../utils/portrait-variants.js'", "'./portrait-variants.mjs'")
        .replace("'../../systems/combat-input.js'", "'./combat-input.mjs'"));
copy('minigames/person-chat/person-chat-pending-reply.js', 'pending-reply.mjs');

const { processGameActionTags, pushSetGlobalsToStory, isVerdictTag, pushDeductionGlobalsToStory } =
    await import(pathToFileURL(join(dir, 'chat-helpers.mjs')).href);
const { splitReplyTags, partitionSlowTags, tagAction } = await import(pathToFileURL(join(dir, 'pending-reply.mjs')).href);

const inkjs = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const fixture = readFileSync(join(here, 'fixtures/global_sync.json'), 'utf8').replace(/^\uFEFF/, '');

const pcSrc = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
function method(name, deps) {
    const m = pcSrc.match(new RegExp(`\\n    (async )?${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const head = m[1] ? 'async function' : 'function';
    return new Function(...Object.keys(deps), `return ${head} (${m[2]}) {\n${m[3]}\n};`)(...Object.values(deps));
}

function openStory() {
    const story = new inkjs.Story(fixture);
    window.gameState = { globalVariables: { briefing_seen: false } };
    window.NPCGameBridge = {};
    window.npcManager = { inkEngineCache: new Map() }; // the open person-chat story is not in it
    window.npcConversationStateManager = {
        isGlobalVariable: (n) => n === 'briefing_seen',
        broadcastGlobalVariableChange() {},
        saveNPCState() {}
    };
    window.eventDispatcher = { emit() {} };
    return story;
}

test('(a) #set_variable on a declared global reaches the open person-chat story', async () => {
    const story = openStory();
    assert.equal(story.variablesState.briefing_seen, false);
    await processGameActionTags(['set_variable:briefing_seen=true'], null);
    assert.equal(window.gameState.globalVariables.briefing_seen, true, 'the tag wrote gameState');
    assert.equal(story.variablesState.briefing_seen, false, 'broadcast missed the private story');
    // Same call the accumulated-dialogue path already makes after processGameActionTags
    pushSetGlobalsToStory(['set_variable:briefing_seen=true', 'speaker:npc'], story);
    assert.equal(story.variablesState.briefing_seen, true);

    window.gameState.globalVariables.guard_hostile = true;
    pushSetGlobalsToStory(['set_variable:guard_hostile=true'], story);
    assert.equal(story.variablesState.guard_hostile, false, 'not a declared global');
    pushSetGlobalsToStory(null, story);
    pushSetGlobalsToStory(['set_variable:briefing_seen=true'], null);
});

function sequentialHarness(story) {
    const shown = [];
    const choicesShown = [];
    const deps = {
        processGameActionTags, pushSetGlobalsToStory, isVerdictTag, pushDeductionGlobalsToStory,
        splitReplyTags, partitionSlowTags, tagAction, window,
        npcConversationStateManager: window.npcConversationStateManager,
        isSessionOverlayShowing: () => false, onSessionOverlayClosed: () => () => {},
        whenSessionOverlayClosed: async () => {},
        rememberNpcLine: () => {}, rememberShownText: () => {}, markClosedByExit: () => {},
        readingTimeMs: () => 0, advanceDelayMs: () => 0,
        DIALOGUE_AUTO_ADVANCE_DELAY: 0, END_PROMPT: 'Tap Close or press Space.'
    };
    const next = [];
    const o = {
        npcId: 'guard', isClickThroughMode: false, autoAdvanceTimer: null, pendingContinueCallback: null,
        isProcessingDialogue: false, _cleanedUp: false, _verdictWait: null,
        inkEngine: { story }, ttsManager: null, characters: {}, npc: {},
        ui: { showDialogue: (text) => shown.push(text), showChoices: (c) => choicesShown.push(c), showNotification() {} },
        conversation: { continue: () => next.shift() },
        _tagOptions() { return {}; },
        // MI2 npcstate settle helpers the lifted methods call (no-ops here)
        _trackTags(run) { return run; }, _settle() {}, _showChoices(c) { this.ui.showChoices?.(c); },
        createDialogueBlocks: (lines) => lines.map(text => ({ speaker: 'guard', text })),
        showConversationOverMessage() {},
        determineSpeaker: () => 'npc', _showParsedLine(t, sp, keep = true) { this.ui.showDialogue(t, sp, keep); },
        scheduleDialogueAdvance(cb) { cb(); },
        showCurrentDialogue() {},
        complete() {},
        _continueAfterVerdict(fn) { return fn(); }
    };
    for (const name of ['_inkLaunchWaiting', 'displayAccumulatedDialogue',
        'displayDialogueBlocksSequentially', 'displayDialogueResult']) {
        o[name] = method(name, deps);
    }
    return { o, shown, choicesShown, next };
}

test('(b) #set_global on the sequential per-line path reaches the open story', async () => {
    const story = openStory();
    const h = sequentialHarness(story);
    // After the shown blocks, continue() yields a tags-only step with choices.
    // displayDialogueBlocksSequentially runs those tags and never goes through
    // displayAccumulatedDialogue (the path that already calls pushSetGlobalsToStory).
    h.next.push({
        text: '', tags: ['set_global:briefing_seen:true'], canContinue: false,
        choices: [{ text: 'Read the brief' }]
    });
    await h.o.displayDialogueBlocksSequentially(
        [], { text: 'Guard: Evening.', tags: [], canContinue: true, choices: [], hasEnded: false }, 0);
    assert.equal(window.gameState.globalVariables.briefing_seen, true, 'the sequential path ran the tag');
    assert.equal(story.variablesState.briefing_seen, true,
        'the open story still has the old value after the sequential set_global');
});

test('(b) #set_global on a sequential exit_conversation step reaches the open story', async () => {
    const story = openStory();
    const h = sequentialHarness(story);
    h.next.push({
        text: '', tags: ['exit_conversation', 'set_global:briefing_seen:true'],
        canContinue: false, choices: []
    });
    await h.o.displayDialogueBlocksSequentially(
        [], { text: 'Guard: Evening.', tags: [], canContinue: true, choices: [], hasEnded: false }, 0);
    assert.equal(window.gameState.globalVariables.briefing_seen, true, 'the exit path ran the tag');
    assert.equal(story.variablesState.briefing_seen, true,
        'the open story still has the old value after the sequential exit set_global');
});

test('(b) #set_global on a sequential hasEnded step reaches the open story', async () => {
    const story = openStory();
    const h = sequentialHarness(story);
    h.next.push({
        text: '', tags: ['set_global:briefing_seen:true'],
        canContinue: false, choices: [], hasEnded: true
    });
    await h.o.displayDialogueBlocksSequentially(
        [], { text: 'Guard: Evening.', tags: [], canContinue: true, choices: [], hasEnded: false }, 0);
    assert.equal(window.gameState.globalVariables.briefing_seen, true, 'the ended path ran the tag');
    assert.equal(story.variablesState.briefing_seen, true,
        'the open story still has the old value after the sequential ended set_global');
});

test('(b) #set_global on displayDialogueResult reaches the open story', async () => {
    const story = openStory();
    const h = sequentialHarness(story);
    h.o.displayDialogueResult({
        text: 'Guard: Done.', tags: ['set_global:briefing_seen:true'],
        canContinue: true, choices: [], hasEnded: false
    });
    await Promise.resolve();
    assert.equal(window.gameState.globalVariables.briefing_seen, true, 'displayDialogueResult ran the tag');
    assert.equal(story.variablesState.briefing_seen, true,
        'the open story still has the old value after displayDialogueResult set_global');
});
