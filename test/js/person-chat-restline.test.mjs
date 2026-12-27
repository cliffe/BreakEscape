// The line above the choices after a reload. The server's settled position often rests on a
// tag-only step (a topic answer ending `#influence_increased`, a goodbye's `#exit_conversation`)
// with no text, and a lab menu prints nothing on re-entry, so the box was blank. The line last
// shown is now kept in localStorage with the choices it sat above (person-chat-reopen.js).
// With the scenario's `goodbyeSaidOnce`, a chat closed on a goodbye shows no line when reopened, only the
// NPC's name; without it the last line stands, goodbye or not.
// Drives the real PersonChatMinigame and state manager over the compiled lab_scanning ink.
// Run with: node test/js/person-chat-restline.test.mjs
import test from 'node:test';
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
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.test/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(),
    construct: () => anything()
});
const FakeAudio = function () { return anything(); };
globalThis.AudioContext = window.AudioContext = FakeAudio;
globalThis.Audio = window.Audio = FakeAudio;
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { forgetNpcLine, forgetShownText, rememberNpcLine } = await imp('minigames/person-chat/person-chat-reopen.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: manager } = await imp('systems/npc-conversation-state.js');

const ID = 'instructor';
const json = JSON.parse(readFileSync(join(root, 'scenarios/lab_scanning/ink/instructor.json'), 'utf8').replace(/^\uFEFF/, ''));
const tick = () => new Promise(r => setTimeout(r, 0));

window.breakEscapeConfig = { gameId: 7 };
window.gameState = { globalVariables: {} };
window.gameScenario = { globalVariables: {} };

/** The real minigame with the screen faked: `screen` is the line now in the box. */
function chat(story = json) {
    const npc = { id: ID, displayName: 'Instructor', currentKnot: 'start', storyJSON: story };
    const view = { screen: null, choices: [] };
    const queue = [];
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        npcId: ID, npc, params: {}, characters: { [ID]: npc }, gameState: { isActive: true },
        inkEngine: new InkEngine(ID),
        npcManager: { getNPC: () => npc, getConversationHistory: () => [] },
        ui: {
            hideChoices: () => { view.choices = []; },
            showChoices: (c) => { view.choices = c.map(x => x.text); },
            showDialogue: (text, speaker) => { view.screen = { text, speaker }; }
        },
        scheduleDialogueAdvance: (fn) => queue.push(fn),
        _deferReply: (r) => mg.displayAccumulatedDialogue(r),
        _tagOptions: () => ({}),
        showConversationOverMessage: () => {},
        complete: () => {},
        showError: (m) => { throw new Error(m); }
    });
    const settle = async () => { for (let i = 0; i < 100; i++) { await tick(); if (queue.length) queue.shift()(); } };
    const open = async () => { await mg.startConversation(); await settle(); };
    const pick = async (label) => {
        const i = view.choices.indexOf(label);
        assert.ok(i >= 0, `choice "${label}" not in ${JSON.stringify(view.choices)}`);
        mg.handleChoice(i);
        await settle();
    };
    return { mg, view, open, pick };
}

/** A fresh page: the in-memory lines and states go, the server's copy and localStorage stay. */
function reload() {
    const saved = JSON.parse(JSON.stringify(manager.exportNpcStoryStates()));
    assert.ok(saved[ID], 'the position reached the server');
    manager.clearNPCState(ID);
    forgetNpcLine();
    forgetShownText();
    assert.equal(manager.importNpcStoryStates(saved), 1);
}
function freshGame() {
    manager.clearNPCState(ID);
    forgetNpcLine();
    forgetShownText();
    window.localStorage.clear();
}

const LEGAL = 'In this lab environment, you have permission to scan the provided VMs. Never scan external networks without authorisation.';
const HUB = 'What aspect of scanning and information gathering would you like to explore?';
const KEY = `be:restline:7:${ID}`;

async function askIfLegal() {
    freshGame();
    const first = chat();
    await first.open();
    await first.pick('Why is scanning so important?');
    await first.pick('Is scanning legal?');
    assert.equal(first.view.screen.text, LEGAL);
    assert.equal(first.mg.inkEngine.story.state.currentText.trim(), '', 'the rest is a tag-only step');
}

test('a reload after an answer ending in a reward tag shows the answer\'s last line', async () => {
    await askIfLegal();
    reload();
    const second = chat();
    await second.open();
    assert.ok(second.view.choices.includes('Is scanning legal?'));
    assert.deepEqual(second.view.screen, { text: LEGAL, speaker: ID });
});

test('a reload after a goodbye shows the line, and so does talking again', async () => {
    freshGame();
    const first = chat();
    await first.open();
    assert.equal(first.view.screen.text, HUB);
    await first.pick('That\'s all for now');
    reload();
    const second = chat();
    await second.open();
    assert.deepEqual(second.view.screen, { text: HUB, speaker: ID });
    const third = chat();
    await third.open();
    assert.deepEqual(third.view.screen, { text: HUB, speaker: ID });
});

test('order: the line remembered in this page load beats the stored one', async () => {
    await askIfLegal();
    reload();
    rememberNpcLine(ID, { text: 'From this page.', speaker: ID });
    const second = chat();
    await second.open();
    assert.equal(second.view.screen.text, 'From this page.');
});

test('order: the line the seeded position rested on beats a stored one that differs', async () => {
    freshGame();
    const first = chat();
    await first.open();
    const value = JSON.parse(window.localStorage.getItem(KEY));
    window.localStorage.setItem(KEY, JSON.stringify({ ...value, text: 'From storage.' }));
    reload();
    const second = chat();
    await second.open();
    assert.equal(second.view.screen.text, HUB);
});

test('a rest with no line above it clears the entry an earlier run left', async () => {
    await askIfLegal();
    assert.ok(window.localStorage.getItem(KEY));
    const again = chat();
    again.mg.inkEngine = { story: { currentChoices: [{ text: 'Is scanning legal?' }] } };
    forgetNpcLine();
    again.mg._choiceRestReached({ settle: false });
    assert.equal(window.localStorage.getItem(KEY), null);
});

test('a stored speaker that is an inherited key is refused', async () => {
    for (const speaker of ['__proto__', 'constructor']) {
        await askIfLegal();
        const value = JSON.parse(window.localStorage.getItem(KEY));
        window.localStorage.setItem(KEY, JSON.stringify({ ...value, speaker }));
        reload();
        const second = chat();
        await second.open();
        assert.equal(second.view.screen, null);
    }
});

test('a stored line is not used on a first visit, or on a reopen that was not restored from the server', async () => {
    freshGame();
    window.localStorage.setItem(KEY, JSON.stringify({ text: 'Stale.', speaker: ID, choices: ['Is scanning legal?'] }));
    const first = chat();
    await first.open();
    assert.equal(first.view.screen.text, HUB);

    await askIfLegal();
    manager.saveNPCState(ID, first.mg.inkEngine.story); // as a close does
    forgetNpcLine(); // same page, nothing seeded: the stored line stays unread
    const second = chat();
    await second.open();
    assert.equal(second.view.screen, null);
});

// `goodbyeSaidOnce`: a goodbye is not shown again when the chat is reopened (A2 item 5), driven through the real minigame
const saidOnce = (on = true) => { window.gameScenario = { globalVariables: {}, ...(on ? { goodbyeSaidOnce: true } : {}) }; };
const GOODBYE_INK = `-> start
=== start ===
Ask me something.
-> hub
=== hub ===
+ [Question]
    An answer.
    -> hub
+ [Bye]
    Goodbye then. # exit_conversation
    -> hub
+ [Later]
    See you. 
    # exit_conversation
    -> hub
`;
function compileInk(ink) {
    const dir = mkdtempSync(join(tmpdir(), 'bye-ink-'));
    writeFileSync(join(dir, 's.ink'), ink);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(dir, 's.json'), 'utf8').replace(/^\uFEFF/, ''));
}

for (const bye of ['Bye', 'Later']) {
    test(`a chat closed on a goodbye ("${bye}") does not show it, or an older line, when talked to again`, async (t) => {
        saidOnce();
        t.after(() => saidOnce(false));
        freshGame();
        const story = compileInk(GOODBYE_INK);
        const first = chat(story);
        await first.open();
        await first.pick('Question');
        await first.pick(bye);
        assert.match(first.view.screen.text, /Goodbye then|See you/);
        for (const when of ['same page', 'again', 'after a reload']) {
            if (when === 'after a reload') reload();
            const next = chat(story);
            await next.open();
            assert.deepEqual(next.view.choices, ['Question', 'Bye', 'Later'], when);
            assert.deepEqual(next.view.screen, { text: '', speaker: ID }, when);
        }
    });
}

// The exit tag above a conditional line comes out on a different step from the words
const TAG_FIRST_INK = `VAR done = false
-> start
=== start ===
Ask me something.
-> hub
=== hub ===
-> topics
= topics
+ [Question]
    An answer.
    -> hub.topics
+ [Bye]
    #exit_conversation
    { done:
        Off with you.
    - else:
        I am here if wanted.
    }
    -> hub.topics
`;

// Reload straight after the goodbye: a same-page reopen first would settle the story again and hide the fault
test('a goodbye whose exit tag sits above a conditional line is not shown again after a reload', async (t) => {
    saidOnce();
    t.after(() => saidOnce(false));
    freshGame();
    const story = compileInk(TAG_FIRST_INK);
    const first = chat(story);
    await first.open();
    await first.pick('Question');
    await first.pick('Bye');
    assert.equal(first.view.screen.text, 'I am here if wanted.');
    for (const when of ['after a reload', 'again', 'after a second reload']) {
        if (when !== 'again') reload();
        const next = chat(story);
        await next.open();
        assert.deepEqual(next.view.choices, ['Question', 'Bye'], when);
        assert.deepEqual(next.view.screen, { text: '', speaker: ID }, when);
    }
});

test('a save with x but no w (made before the flag) restores as before, without an error', async (t) => {
    saidOnce();
    t.after(() => saidOnce(false));
    freshGame();
    const story = compileInk(TAG_FIRST_INK);
    const first = chat(story);
    await first.open();
    await first.pick('Question');
    await first.pick('Bye');
    const saved = JSON.parse(JSON.stringify(manager.exportNpcStoryStates()));
    assert.equal(saved[ID].w, true);
    delete saved[ID].w;
    manager.clearNPCState(ID);
    forgetNpcLine();
    forgetShownText();
    manager.importNpcStoryStates(saved);
    const next = chat(story);
    await next.open();
    assert.deepEqual(next.view.choices, ['Question', 'Bye']);
    assert.equal(next.view.screen.text, 'I am here if wanted.');
});

for (const [ink, bye, words] of [[GOODBYE_INK, 'Bye', 'Goodbye then.'], [GOODBYE_INK, 'Later', 'See you.'], [TAG_FIRST_INK, 'Bye', 'I am here if wanted.']]) {
    test(`without the setting a goodbye ("${words}") is shown again on every reopen, and nothing new is saved`, async () => {
        freshGame();
        const story = compileInk(ink);
        const first = chat(story);
        await first.open();
        await first.pick('Question');
        await first.pick(bye);
        const saved = manager.exportNpcStoryStates()[ID];
        assert.equal(saved.x, true);
        assert.equal('w' in saved, false);
        for (const when of ['same page', 'after a reload', 'again']) {
            if (when === 'after a reload') reload();
            const next = chat(story);
            await next.open();
            assert.equal(next.view.screen?.text, words, when);
        }
    });
}
