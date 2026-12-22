// Person-chat Skip all (skipToNextChoice, Shift+Space): one press shows the rest of a reply, unvoiced,
// up to the next choice; every tag on the skipped lines runs, in order; a line that opens a minigame
// stops the skip and is shown and voiced as by hand; the end of a conversation is reached; choices
// are never picked; a plain Skip is still one line.
// Drives the REAL PersonChatMinigame methods on compiled ink stories (same harness as person-chat-tag-gaps).
// Run with: node test/js/person-chat-skip-all.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

if (!process.env.RT_DEBUG) for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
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
const { hasSkipStopTag, SKIP_STOP_TAGS } = await imp('minigames/person-chat/dialogue-pacing.js');
const { default: PhoneChatConversation } = await imp('minigames/phone-chat/phone-chat-conversation.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { forgetShownText } = await imp('minigames/person-chat/person-chat-reopen.js');
const { default: stateManager } = await imp('systems/npc-conversation-state.js').then(m => ({ default: m.default || m.npcConversationStateManager }));

function world() {
    const events = [];
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit: (n, d) => events.push([n, d?.value]), on: () => () => {}, off: () => {} };
    window.currentConversationNPCId = null;
    window.NPCGameBridge = {};
    window.npcConversationStateManager = stateManager;
    window.inkMinigameLaunch = undefined;
    forgetShownText();
    return events;
}

function inkFrom(lines) {
    const dir = mkdtempSync(join(tmpdir(), 'skip-all-'));
    writeFileSync(join(dir, 's.ink'), lines.join('\n') + '\n');
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(dir, 's.json'), 'utf8').replace(/^\uFEFF/, ''));
}

// A chat opened at `knot`, with a fake UI and a voice whose clips "play" for 1 s and resolve at once.
async function chat(json, knot, npcId) {
    stateManager.conversationStates?.delete?.(npcId);
    const npc = { id: npcId, displayName: 'Dana Price', currentKnot: knot, lastEnteredKnot: knot, voice: { name: 'Kore' } };
    const mgr = { getNPC: () => npc, getConversationHistory: () => [] };
    const conv = new PhoneChatConversation(npcId, mgr, new InkEngine(npcId));
    assert.equal(await conv.loadStory(json), true);
    stateManager.observeGlobalVariableChanges(conv.engine.story, npcId);
    conv.goToKnot(knot);
    const t = { shown: [], over: [], choicesShown: [], plays: [], stops: 0, picked: 0, tagRuns: [], choices: [] };
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        conversation: conv, inkEngine: conv.engine, npcId, npc, characters: {}, params: {},
        isConversationActive: true, isClickThroughMode: false, _eventListeners: [], gameState: { isActive: true },
        _lineSeq: 0, _lineShownAt: 0, _conversationOverAt: 0, _skipBlock: false,
        ui: new Proxy({
            showDialogue: (text) => { t.shown.push(text); t.choices = []; },
            showChoices: (c) => { t.choicesShown.push(c.length); t.choices = c; },
            hideChoices: () => { t.choices = []; },
            getChoiceButtons: () => t.choices.map(() => ({})),
            elements: {}
        }, { get: (o, k) => (k in o ? o[k] : () => {}) }),
        ttsManager: {
            play: (_id, text) => { t.plays.push(text); return Promise.resolve(1000); },
            preload() {},
            stop: () => { t.stops++; }
        }
    });
    mg._tagOptions = () => ({});
    mg.handleChoice = () => { t.picked++; };
    mg.showConversationOverMessage = (m) => { mg._skipBlock = false; t.over.push(m); };
    const realTrack = mg._trackTags;
    mg._trackTags = function (run, tags) { t.tagRuns.push(...tags); return realTrack.call(this, run, tags); };
    t.mg = mg; t.conv = conv;
    return t;
}

const drain = async () => { for (let i = 0; i < 200; i++) await Promise.resolve(); };
async function tick(ms) {
    for (let x = 0; x < ms; x += 50) { mock.timers.tick(50); await drain(); }
}
const last = (t) => t.shown[t.shown.length - 1] || '';
const withTimers = (fn) => async () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 });
    try { await fn(); } finally { mock.timers.reset(); }
};

const FOUR_THEN_CHOICE = [
    'VAR g1 = 0', 'VAR g2 = 0', 'VAR g3 = 0',
    '-> start', '=== start ===',
    'Dana Price: One. #set_global:g1:1',
    'Dana Price: Two. #set_global:g2:2',
    'Dana Price: Three.',
    'Dana Price: Four. #set_global:g3:3',
    '* [Ask about the door] -> ask',
    '* [Leave] -> leave',
    '=== ask ===', 'Dana Price: The door.', '-> END',
    '=== leave ===', 'Dana Price: Bye.', '-> END'
];

test('Skip all reaches the next choice in one press, shows every line, voices none of the skipped ones, picks nothing', withTimers(async () => {
    world();
    const t = await chat(inkFrom(FOUR_THEN_CHOICE), 'start', 'sa_choice');
    t.mg.showCurrentDialogue();
    await drain();
    assert.match(last(t), /One\./, 'line 1 up');
    assert.equal(t.plays.length, 1, 'line 1 voiced');
    await tick(300);
    const stopsBefore = t.stops;
    t.mg.skipToNextChoice();
    await drain();
    assert.ok(t.shown.some(s => /Two\./.test(s)) && t.shown.some(s => /Three\./.test(s)), 'skipped lines went through the display');
    assert.match(last(t), /Four\./, 'the last line before the choice is on screen');
    assert.deepEqual(t.choicesShown, [2], 'the choices are up, once');
    assert.equal(t.plays.length, 1, 'no skipped line was voiced');
    assert.ok(t.stops > stopsBefore, 'the playing voice was cut');
    assert.equal(t.picked, 0, 'no choice picked');
    assert.equal(t.conv.engine.story.currentChoices.length, 2, 'the story rests on its choices');
    assert.equal(t.mg._skipBlock, false, 'the skip ended at the choice');
    // A second Skip all on the choices does nothing
    await tick(300);
    t.mg.skipToNextChoice();
    await drain();
    assert.equal(t.picked, 0);
    assert.equal(t.conv.engine.story.currentChoices.length, 2);
}));

test('every tag on the skipped lines runs once, in ink order', withTimers(async () => {
    const events = world();
    const t = await chat(inkFrom(FOUR_THEN_CHOICE), 'start', 'sa_tags');
    t.mg.showCurrentDialogue();
    await drain();
    await tick(300);
    t.mg.skipToNextChoice();
    await drain();
    assert.deepEqual(t.tagRuns, ['set_global:g1:1', 'set_global:g2:2', 'set_global:g3:3'], 'tags dispatched in order, once each');
    const changed = events.filter(e => /^global_variable_changed:g\d$/.test(e[0])).map(e => e[0]);
    assert.deepEqual(changed, ['global_variable_changed:g1', 'global_variable_changed:g2', 'global_variable_changed:g3']);
    assert.deepEqual([window.gameState.globalVariables.g1, window.gameState.globalVariables.g2, window.gameState.globalVariables.g3], [1, 2, 3]);
}));

test('a line that opens a minigame stops the skip there: shown, voiced, later lines not shown, minigame opens as by hand', withTimers(async () => {
    world();
    let flushed = 0, pending = false;
    window.inkMinigameLaunch = {
        request: () => { pending = true; return { success: true, message: 'queued' }; },
        isTriggerTag: (tag) => String(tag).startsWith('trigger_minigame'),
        isDeferredTag: (tag) => String(tag).startsWith('trigger_minigame'),
        hasPending: () => pending,
        flush: () => { flushed++; pending = false; return true; }
    };
    const t = await chat(inkFrom([
        '-> start', '=== start ===',
        'Dana Price: One.',
        'Dana Price: Two.',
        'Dana Price: Try the keypad. #trigger_minigame:keypad',
        'Dana Price: After the keypad.',
        '* [Done] -> END'
    ]), 'start', 'sa_launch');
    t.mg.showCurrentDialogue();
    await drain();
    await tick(300);
    t.mg.skipToNextChoice();
    await drain();
    assert.match(last(t), /Try the keypad\./, 'stopped on the launching line');
    assert.ok(!t.shown.some(s => /After the keypad/.test(s)), 'nothing past it shown');
    assert.equal(t.mg._skipBlock, false, 'skip ended');
    assert.deepEqual(t.plays.map(p => p.replace(/^Dana Price:\s*/, '')), ['One.', 'Try the keypad.'], 'the stop line is voiced, the skipped one is not');
    assert.equal(flushed, 0, 'the minigame waits for the line to be read');
    await tick(4000);
    assert.equal(flushed, 1, 'then opens, exactly as when advanced by hand');
    assert.equal(t.choicesShown.length, 0, 'no choices jumped to');
}));

test('Skip all on a reply that ends the conversation runs to the last line, then the ordinary end', withTimers(async () => {
    world();
    const t = await chat(inkFrom([
        'VAR done = 0',
        '-> start', '=== start ===',
        'Dana Price: One.',
        'Dana Price: Two.',
        'Dana Price: Last line. #set_global:done:1',
        '-> END'
    ]), 'start', 'sa_end');
    t.mg.showCurrentDialogue();
    await drain();
    await tick(300);
    t.mg.skipToNextChoice();
    await drain();
    assert.match(last(t), /Last line\./, 'the last line is on screen');
    assert.equal(window.gameState.globalVariables.done, 1, 'its tag ran');
    assert.equal(t.mg._skipBlock, false);
    assert.equal(t.over.length, 0, 'the end message waits a beat so the last line is seen');
    await tick(1200);
    assert.equal(t.over.length, 1, 'then the conversation ends normally');
    assert.equal(t.picked, 0);
}));

test('a plain Skip (Space, tap) still advances exactly one line', withTimers(async () => {
    world();
    const t = await chat(inkFrom(FOUR_THEN_CHOICE), 'start', 'sa_plain');
    t.mg.showCurrentDialogue();
    await drain();
    await tick(300);
    t.mg.handleContinueButtonClick();
    await drain();
    assert.match(last(t), /Two\./, 'one line on');
    assert.ok(!t.shown.some(s => /Three\./.test(s)), 'not two');
    assert.equal(t.choicesShown.length, 0);
    assert.equal(t.plays.length, 2, 'the new line is voiced');
    // Space (no Shift) goes through the same one-line path; Shift+Space is Skip all
    await tick(300);
    const ev = (shift) => ({ key: ' ', code: 'Space', shiftKey: shift, repeat: false, target: { tagName: 'DIV' }, preventDefault() {}, stopPropagation() {} });
    t.mg.onChatKeydown(ev(false));
    await drain();
    assert.match(last(t), /Three\./);
    assert.ok(!t.shown.some(s => /Four\./.test(s)));
    await tick(300);
    t.mg.onChatKeydown(ev(true));
    await drain();
    assert.match(last(t), /Four\./);
    assert.deepEqual(t.choicesShown, [2], 'Shift+Space went on to the choice');
}));

test('a Skip all pressed just as a line appears is ignored (it was meant for the line before)', withTimers(async () => {
    world();
    const t = await chat(inkFrom(FOUR_THEN_CHOICE), 'start', 'sa_guard');
    t.mg.showCurrentDialogue();
    await drain();
    t.mg.skipToNextChoice();
    await drain();
    assert.match(last(t), /One\./);
    assert.equal(t.choicesShown.length, 0);
}));

test('the stop-tag list covers hand-overs, launches, mode changes and the exit', () => {
    for (const tag of ['give_item:badge', 'give_npc_inventory_items', 'trigger_minigame:keypad', 'clone_keycard:x',
        'helpdesk_request:desk', 'transition_to_person_chat:x', 'ending_check', 'verdict:a', 'hostile', 'remove_npc:x', 'exit_conversation']) {
        assert.equal(hasSkipStopTag([tag]), true, tag);
    }
    for (const tag of ['set_global:x:1', 'influence:+1', 'grant_fact:f', 'add_note:n', 'portrait:x', 'speaker:player']) {
        assert.equal(hasSkipStopTag([tag]), false, tag);
    }
    assert.equal(hasSkipStopTag(undefined), false);
    assert.ok(Object.isFrozen(SKIP_STOP_TAGS));
});

test('Skip all stays beside any label but "Close" (a tap-to-continue "Continue" keeps it)', async () => {
    const { default: PersonChatUI } = await imp('minigames/person-chat/person-chat-ui.js');
    const cont = document.createElement('button');
    cont.innerHTML = '<span class="person-chat-continue-label">Skip</span>';
    const skipAll = document.createElement('button');
    const ui = { elements: { continueButton: cont, skipAllButton: skipAll } };
    const set = (text) => PersonChatUI.prototype.setContinueLabel.call(ui, text);
    set('Continue');
    assert.equal(cont.textContent, 'Continue');
    assert.notEqual(skipAll.style.display, 'none', 'shown with "Continue"');
    set('Close');
    assert.equal(skipAll.style.display, 'none', 'hidden on the Close line');
    set('Skip');
    assert.notEqual(skipAll.style.display, 'none', 'back with "Skip"');
});

test('click-through mode: Skip all still runs to the next choice, and a stop line waits for a press', withTimers(async () => {
    world();
    const a = await chat(inkFrom(FOUR_THEN_CHOICE), 'start', 'sa_ct_choice');
    a.mg.isClickThroughMode = true;
    a.mg.showCurrentDialogue();
    await drain();
    await tick(20000);
    assert.match(last(a), /One\./, 'no timer advance in click-through mode');
    a.mg.skipToNextChoice();
    await drain();
    assert.match(last(a), /Four\./);
    assert.deepEqual(a.choicesShown, [2], 'reached the choice');
    assert.equal(a.picked, 0);

    world();
    let flushed = 0, pending = false;
    window.inkMinigameLaunch = {
        request: () => { pending = true; return { success: true, message: 'queued' }; },
        isTriggerTag: (tag) => String(tag).startsWith('trigger_minigame'),
        isDeferredTag: (tag) => String(tag).startsWith('trigger_minigame'),
        hasPending: () => pending,
        flush: () => { flushed++; pending = false; return true; }
    };
    const b = await chat(inkFrom([
        '-> start', '=== start ===', 'Dana Price: One.', 'Dana Price: Two.',
        'Dana Price: Try the keypad. #trigger_minigame:keypad', 'Dana Price: After the keypad.', '* [Done] -> END'
    ]), 'start', 'sa_ct_launch');
    b.mg.isClickThroughMode = true;
    b.mg.showCurrentDialogue();
    await drain();
    await tick(300);
    b.mg.skipToNextChoice();
    await drain();
    assert.match(last(b), /Try the keypad\./, 'stopped on the launching line');
    await tick(20000);
    assert.match(last(b), /Try the keypad\./, 'it waits: nothing advances on its own');
    assert.equal(flushed, 0);
    b.mg.handleContinueButtonClick();
    await drain();
    await tick(20000);
    b.mg.handleContinueButtonClick();
    await drain();
    assert.equal(flushed, 1, 'presses take it on, and the minigame opens');
}));
