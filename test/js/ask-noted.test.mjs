// After an "Ask about" answer, one row says what went into the casebook ("Noted as hearsay: Cole, the water's edge.").
// The real PersonChatUI and PhoneChatUI prototypes and the real ChatAskMenu in jsdom, with a stubbed deductionRuntime.
// Run with: node test/js/ask-noted.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const logged = [];
for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = (...a) => { logged.push(a.map(String).join(' ')); };
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const inert = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : inert()),
    apply: () => inert(), construct: () => inert()
});
globalThis.AudioContext = window.AudioContext = function () { return inert(); };
globalThis.Audio = window.Audio = function () { return inert(); };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const { default: PersonChatUI } = await imp('minigames/person-chat/person-chat-ui.js');
const { default: PhoneChatUI } = await imp('minigames/phone-chat/phone-chat-ui.js');
const { ChatAskMenu } = await imp('minigames/helpers/ask-chat.js');
const { localAsked } = await imp('minigames/helpers/choice-gate.js');

const CLUES = {
    water: { label: "The water's edge", icon: 'relic-tide' },
    ladder: { label: 'A ladder', icon: 'ladder' }
};
let heard = [];

function setScenario({ topicClues = true } = {}) {
    localAsked.clear();
    heard = [];
    window.gameScenario = {
        social: {
            people: [{ id: 'ash', name: 'Ash' }, { id: 'cole', name: 'Cole' }],
            deduction: {
                suspects: ['ash', 'cole'], clues: CLUES,
                ...(topicClues ? { topicClues: { tiles: { location: 1, interests: 1, belongings: 1 }, asked: [] } } : {})
            }
        }
    };
    window.gameState = { globalVariables: {} };
}

/** A server answer: `entry` is what lands in the case's heard list (null: nothing was noted). */
const runtime = (line, entry) => ({
    get case() { return { heard: heard.map((h) => ({ ...h })) }; },
    ask: async ({ speaker, about, topic }) => {
        if (entry) heard.push({ n: heard.length + 1, from: speaker, about, topic, ...entry });
        return { ok: true, line };
    }
});

function personChat(rt) {
    const ui = Object.create(PersonChatUI.prototype);
    const root = document.createElement('div');
    const talk = document.createElement('div');
    const box = document.createElement('div');
    const dialogueText = document.createElement('p');
    box.appendChild(dialogueText);
    talk.appendChild(box);
    const choicesContainer = document.createElement('div');
    root.append(talk, choicesContainer);
    ui.npc = { id: 'ash' };
    ui.characters = {};
    ui.playerData = {};
    ui.elements = {
        dialogueText, choicesContainer, continueButton: document.createElement('button'),
        portraitSection: document.createElement('div'), speakerName: document.createElement('div'),
        portraitLabel: document.createElement('div')
    };
    for (const k of ['revealPortrait', 'setSkipRowVisible', 'updateScrollCue', 'updatePortraitForSpeaker']) ui[k] = () => {};
    window.MinigameFramework = { currentMinigame: { ui } };
    const ask = new ChatAskMenu({
        npcId: 'ash', channel: 'person', runtime: rt, syncFirst: async () => {},
        io: {
            render: (items) => { ui.showChoices(items); choicesContainer.dataset.askMenu = '1'; },
            menuShown: () => choicesContainer.dataset.askMenu === '1',
            restoreHub: () => ui.showChoices([{ text: 'Bye', index: 0, tags: [] }]),
            showQuestion: (q) => ui.showDialogue(q, 'player', true),
            hold: () => {},
            showAnswer: (line) => ui.showDialogue(line, 'ash', true),
            nudge: (t) => ui.showChoiceNudge(t)
        }
    });
    return { ui, root, ask };
}

function phoneChat(rt) {
    const ui = Object.create(PhoneChatUI.prototype);
    const root = document.createElement('div');
    const messagesContainer = document.createElement('div');
    const choicesContainer = document.createElement('div');
    root.append(messagesContainer, choicesContainer);
    ui.currentNPCId = 'ash';
    ui.isCallMode = false;
    ui.params = {};
    ui.elements = { messagesContainer, choicesContainer, conversationView: document.createElement('div') };
    for (const k of ['syncPanelButtons', 'scrollToBottom', 'updateChoicesScrollCue', 'syncSkipHint']) ui[k] = () => {};
    window.MinigameFramework = { currentMinigame: { ui } };
    const ask = new ChatAskMenu({
        npcId: 'ash', channel: 'phone', runtime: rt,
        io: {
            render: (items) => { ui.addChoices(items); choicesContainer.dataset.askMenu = '1'; },
            menuShown: () => choicesContainer.dataset.askMenu === '1',
            restoreHub: () => ui.addChoices([{ text: 'Bye', index: 0, tags: [] }]),
            showQuestion: (q) => ui.addMessage('player', q),
            hold: (on) => { if (on) ui.clearChoices(); },
            showAnswer: (line) => ui.addMessage('npc', line),
            nudge: (t) => ui.showChoiceNudge(t)
        }
    });
    return { ui, root, ask, thread: messagesContainer };
}

// Ask about -> Cole (second on Who) -> the first topic
async function askCole(chat) {
    assert.equal(chat.ask.open(), true);
    await chat.ask.choose(1);
    await chat.ask.choose(0);
}
const rows = (chat) => Array.from(chat.root.querySelectorAll('.ask-noted'));

for (const [name, make] of [['person', personChat], ['phone', phoneChat]]) {
    test(`${name}: an answer shows one row with the clue's icon, a polite status`, async () => {
        setScenario();
        const chat = make(runtime("Cole was down at the water's edge.", { clue: 'water' }));
        await askCole(chat);
        const [row, ...more] = rows(chat);
        assert.ok(row, 'a row is shown');
        assert.equal(more.length, 0);
        assert.equal(row.textContent, "Noted as hearsay: Cole, the water's edge.");
        assert.equal(row.getAttribute('role'), 'status');
        assert.match(row.querySelector('img').getAttribute('src'), /\/assets\/icons\/deduction\/relic-tide\.png$/);
        assert.equal(row.querySelector('img').getAttribute('alt'), '');
    });

    test(`${name}: the row goes when the next line or question comes`, async () => {
        setScenario();
        const chat = make(runtime('A line.', { clue: 'water' }));
        await askCole(chat);
        assert.equal(rows(chat).length, 1);
        await chat.ui[name === 'person' ? 'showDialogue' : 'addMessage'](name === 'person' ? 'Next.' : 'npc', name === 'person' ? 'ash' : 'Next.');
        assert.equal(rows(chat).length, 0);
        await chat.ask.choose(0); // the next question: a fresh answer, one row again
        assert.equal(rows(chat).length, 1);
    });

    test(`${name}: true and false answers draw the same row`, async () => {
        const drawn = [];
        for (const extra of [{ text: 'x' }, { text: 'x', lie: true, truth: false }]) {
            setScenario();
            const chat = make(runtime('A line.', { clue: 'water', ...extra }));
            logged.length = 0;
            await askCole(chat);
            drawn.push({ html: rows(chat)[0].outerHTML, log: logged.filter((l) => !/\d\d:\d\d/.test(l)).join('\n') });
        }
        assert.deepEqual(drawn[0], drawn[1]);
    });

    test(`${name}: no row for an answer that names nothing, or a refusal`, async () => {
        for (const rt of [
            runtime('I could not say.', null),
            runtime('I could not say.', { clue: '' }),
            runtime('I could not say.', { clue: 'unknown' }),
            runtime('', { clue: 'water' }),
            { case: { heard: [] }, ask: async () => ({ ok: false, reason: 'cap_reached' }) }
        ]) {
            setScenario();
            const chat = make(rt);
            await askCole(chat);
            assert.equal(rows(chat).length, 0);
        }
    });

    test(`${name}: clue names go in as text, never markup`, async () => {
        setScenario();
        window.gameScenario.social.deduction.clues = { water: { label: '<img src=x onerror=1>', icon: '../../evil' } };
        const chat = make(runtime('A line.', { clue: 'water' }));
        await askCole(chat);
        const [row] = rows(chat);
        assert.equal(row.querySelectorAll('img').length, 0);
        assert.match(row.textContent, /<img src=x onerror=1>/);
    });
}

for (const [name, make] of [['person', personChat], ['phone', phoneChat]]) {
    test(`${name}: the Ask about list says how many questions are left`, async () => {
        setScenario();
        const tc = window.gameScenario.social.deduction.topicClues;
        Object.assign(tc, { askCap: 3, asked: ['ash/ash/location'], askCount: { ash: 1 } });
        const chat = make(runtime('A line.', { clue: 'water' }));
        const line = () => chat.root.querySelector('.choice-nudge')?.textContent || '';
        assert.equal(chat.ask.open(), true);
        assert.equal(line(), 'Ash will answer 2 more.');
        await chat.ask.choose(1);
        assert.equal(line(), 'Ash will answer 2 more.', 'on the Topic level too');
        await chat.ask.choose(0);
        assert.equal(line(), 'Ash will answer one more.');
    });

    test(`${name}: with no cap, no count`, async () => {
        setScenario();
        const chat = make(runtime('A line.', { clue: 'water' }));
        chat.ask.open();
        assert.equal(chat.root.querySelector('.choice-nudge'), null);
    });
}

// A sideways phone: the row's picture shrinks so the end of the answer stays on screen above the replies
test('a short screen draws the phone row small', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css/phone-chat-minigame.css'), 'utf8');
    assert.match(css, /@media \(max-height: 500px\) \{\s*\.messages-container \.ask-noted \{ margin: 2px 0; \}\s*\.messages-container \.ask-noted-art \{ width: 36px; height: 36px; \}/);
});
