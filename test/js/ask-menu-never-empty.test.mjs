// Topic clues never run a chat dry (ENGINE_PLAN_B.md 5.4). Real InkEngine on a fixture hub with the four
// topic-clue choices, the real PersonChatUI and PhoneChatUI prototypes in jsdom, the real ChatAskMenu
// adapter and choice gate, and a stubbed deductionRuntime.ask. Asks every person about every topic until
// nothing is left; after every step: 1..6 visible choices, a Back or leave on show, no "system" line.
// At the end `#ask_about` is hidden and Goodbye is still there. Also: greyed reasons, a server refusal,
// and a scenario without topicClues rendering exactly as before.
// The minigames' handleChoice routing is mirrored by `click()` below; a source check keeps the two in step.
// Later the after-them agent can point FIXTURE at scenarios/test_topic_clues.
// Run with: node test/js/ask-menu-never-empty.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

if (!process.env.RT_DEBUG) for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const inert = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : inert()),
    apply: () => inert(), construct: () => inert()
});
globalThis.AudioContext = window.AudioContext = function () { return inert(); };
globalThis.Audio = window.Audio = function () { return inert(); };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: PersonChatUI } = await imp('minigames/person-chat/person-chat-ui.js');
const { default: PhoneChatUI } = await imp('minigames/phone-chat/phone-chat-ui.js');
const { ChatAskMenu } = await imp('minigames/helpers/ask-chat.js');
const { localAsked } = await imp('minigames/helpers/choice-gate.js');

const FIXTURE = join(here, 'fixtures/ask_menu/ask_menu_hub.json');
const SUSPECTS = ['s1', 's2', 's3'];

function hub() {
    const eng = new InkEngine('t');
    eng.loadStory(readFileSync(FIXTURE, 'utf8').replace(/^\uFEFF/, ''));
    eng.goToKnot('start');
    const r = eng.continue();
    return r.choices;
}

function setScenario({ topicClues = true, openers = { s1: true, s2: true, s3: true }, askCap } = {}) {
    localAsked.clear();
    const view = {
        tiles: { location: 1, interests: 2, belongings: 2 },
        openers,
        breakIns: {},
        asked: [],
        contacts: { s2: { phone: 's2_phone' } },
        chat: { questions: { location: { other: 'Where was {name} when the bell rang?', self: 'Where were you when the bell rang?' } } }
    };
    if (askCap) { view.askCap = askCap; view.askCount = {}; }
    window.gameScenario = {
        social: {
            people: [{ id: 's1', name: 'Ada Marsh' }, { id: 's2', name: 'Ben Gilman' }, { id: 's3', name: 'Cora Waite' }],
            deduction: { suspects: SUSPECTS.slice(), ...(topicClues ? { topicClues: view } : {}) }
        }
    };
    window.gameState = { globalVariables: { tc_mark_s1: false } };
    return view;
}

// ---- the two chats, with only the drawing parts stubbed -------------------------------------------------

function personChat(npcId) {
    const ui = Object.create(PersonChatUI.prototype);
    ui.npc = { id: npcId };
    ui.elements = { choicesContainer: document.createElement('div'), continueButton: document.createElement('button') };
    ui.revealPortrait = () => {};
    ui.setSkipRowVisible = () => {};
    ui.updateScrollCue = () => {};
    const lines = [];
    ui.showDialogue = (text, who) => { lines.push({ who, text }); };
    const hubChoices = hub();
    const box = () => ui.elements.choicesContainer;
    const chat = { ui, lines, hubChoices, inkSteps: 0 };
    chat.ask = new ChatAskMenu({
        npcId,
        channel: 'person',
        io: {
            render: (items) => { ui.showChoices(items); box().dataset.askMenu = '1'; },
            menuShown: () => box().dataset.askMenu === '1',
            restoreHub: () => ui.showChoices(hubChoices),
            showQuestion: (q) => ui.showDialogue(q, 'player', true),
            hold: () => {},
            showAnswer: (line) => ui.showDialogue(line, npcId, true),
            nudge: (t) => ui.showChoiceNudge(t)
        }
    });
    ui.showChoices(hubChoices);
    return chat;
}

function phoneChat(npcId) {
    const ui = Object.create(PhoneChatUI.prototype);
    ui.currentNPCId = npcId;
    ui.elements = { choicesContainer: document.createElement('div'), conversationView: document.createElement('div') };
    ui.isCallMode = false;
    for (const k of ['syncPanelButtons', 'scrollToBottom', 'updateChoicesScrollCue', 'syncSkipHint', 'showTypingIndicator', 'hideTypingIndicator']) ui[k] = () => {};
    const lines = [];
    ui.addMessage = (who, text) => { lines.push({ who, text }); };
    const hubChoices = hub();
    const box = () => ui.elements.choicesContainer;
    const chat = { ui, lines, hubChoices, inkSteps: 0 };
    chat.ask = new ChatAskMenu({
        npcId,
        channel: 'phone',
        io: {
            render: (items) => { ui.addChoices(items); box().dataset.askMenu = '1'; },
            menuShown: () => box().dataset.askMenu === '1',
            restoreHub: () => ui.addChoices(hubChoices),
            showQuestion: (q) => ui.addMessage('player', q),
            hold: (on) => { if (on) ui.clearChoices(); },
            showAnswer: (line) => ui.addMessage('npc', line),
            nudge: (t) => ui.showChoiceNudge(t)
        }
    });
    ui.addChoices(hubChoices);
    return chat;
}

const buttonsOf = (chat) => Array.from(chat.ui.elements.choicesContainer.querySelectorAll('button'));
const visible = (chat) => buttonsOf(chat).filter((b) => !b.hidden);
const label = (b) => (b.textContent || '').replace(/^\s*\d+\.\s*/, '').trim();
const nudgeText = (chat) => chat.ui.elements.choicesContainer.querySelector('p.choice-nudge')?.textContent || '';

/** The routing both minigames' handleChoice do before ink (person-chat-minigame.js, phone-chat-minigame.js). */
async function click(chat, i) {
    if (chat.ask.active) { await chat.ask.choose(i); return; }
    const gate = chat.ui.choiceGateAt(i);
    if (gate?.hidden) return;
    if (gate?.reason) { chat.ui.showChoiceNudge(gate.reason); return; }
    if (gate?.askAbout) { chat.ask.open(); return; }
    chat.inkSteps += 1;
}

function stubAsk(log, answer = () => ({ ok: true })) {
    window.deductionRuntime = {
        ask: async (q) => {
            log.push(q);
            const r = answer(q);
            return r.ok ? { ok: true, line: `Heard: ${q.about} ${q.topic}` } : r;
        }
    };
}

function assertSane(chat, where) {
    const v = visible(chat);
    assert.ok(v.length >= 1 && v.length <= 6, `${where}: ${v.length} choices on show`);
    assert.ok(v.some((b) => /^(Back|Goodbye)$/.test(label(b))), `${where}: no Back or leave in ${v.map(label)}`);
    assert.ok(!chat.lines.some((l) => l.who === 'system'), `${where}: a system line`);
}

async function askEverything(chat, speaker) {
    let guard = 0;
    for (;;) {
        assert.ok(guard++ < 200, 'runs away');
        assertSane(chat, `step ${guard}`);
        if (!chat.ask.active) {
            const i = buttonsOf(chat).findIndex((b) => label(b) === 'Ask about...');
            if (buttonsOf(chat)[i].hidden) return;
            await click(chat, i);
            continue;
        }
        // Who: the first person; Topic: the first question (Back is always last)
        await click(chat, 0);
    }
}

for (const [kind, make, speaker] of [['person chat', personChat, 's1'], ['phone chat', phoneChat, 's2_phone']]) {
    test(`${kind}: ask everyone everything, the menu never runs dry and ends on the hub`, async () => {
        const view = setScenario();
        const log = [];
        stubAsk(log);
        const chat = make(speaker);
        const s = speaker === 's1' ? 's1' : 's2';
        // the hub: Ask about live, the mark greyed, Goodbye there
        assert.deepEqual(visible(chat).map(label), ['Ask about...', 'Your errand', 'About the mark you found', 'Goodbye']);
        assert.equal(buttonsOf(chat)[2].dataset.greyed, 'true');
        // the first level: Yourself in suspect order, then Back
        await click(chat, 0);
        assert.deepEqual(visible(chat).map(label), s === 's1' ? ['Yourself', 'Ben Gilman', 'Cora Waite', 'Back'] : ['Ada Marsh', 'Yourself', 'Cora Waite', 'Back']);
        await click(chat, 3); // Back to the hub, ink untouched
        assert.equal(chat.inkSteps, 0);
        await askEverything(chat, s);
        assert.equal(log.length, SUSPECTS.length * 3, 'one question per person and topic');
        assert.ok(log.every((q) => q.speaker === s && q.channel === (kind === 'person chat' ? 'person' : 'phone')));
        assert.equal(new Set(log.map((q) => `${q.about}/${q.topic}`)).size, 9);
        // at the end: Ask about hidden, Goodbye still on show, ink never stepped
        const btns = buttonsOf(chat);
        assert.equal(btns.find((b) => label(b) === 'Ask about...').hidden, true);
        assert.ok(visible(chat).some((b) => label(b) === 'Goodbye'));
        assert.equal(chat.inkSteps, 0);
        // each question shown as the player's line, then the answer as the speaker's
        const said = chat.lines.map((l) => l.text);
        assert.ok(said.includes(s === 's1' ? 'Where were you when the bell rang?' : 'Where was Ada Marsh when the bell rang?'));
        assert.ok(said.includes(`Heard: ${s} belongings`));
        void view;
    });
}

test('person chat: after an answer the menu stays on that person while they have topics left', async () => {
    setScenario();
    stubAsk([]);
    const chat = personChat('s1');
    await click(chat, 0); // Ask about
    await click(chat, 1); // Ben
    assert.deepEqual(visible(chat).map(label), ['Where was Ben Gilman when the bell rang?', 'What is Ben Gilman into?', 'What does Ben Gilman carry?', 'Back']);
    await click(chat, 0);
    assert.deepEqual(visible(chat).map(label), ['What is Ben Gilman into?', 'What does Ben Gilman carry?', 'Back']);
    await click(chat, 2); // Back to Who
    assert.deepEqual(visible(chat).map(label), ['Yourself', 'Ben Gilman', 'Cora Waite', 'Back']);
});

test('greyed: no opener, the needs tag, its nudge replaces rather than stacks; then the global opens it', async () => {
    setScenario({ openers: { s1: false, s2: true, s3: true } });
    stubAsk([]);
    const chat = personChat('s1');
    const b = buttonsOf(chat);
    assert.equal(b[0].getAttribute('aria-disabled'), 'true');
    assert.equal(b[0].getAttribute('aria-description'), 'Needs something to open with: look them up on your laptop.');
    assert.equal(label(b[0]), 'Ask about...');
    await click(chat, 0);
    assert.equal(nudgeText(chat), 'Needs something to open with: look them up on your laptop.');
    await click(chat, 2);
    assert.equal(nudgeText(chat), 'You need something of theirs to bring up first.');
    assert.equal(chat.ui.elements.choicesContainer.querySelectorAll('p.choice-nudge').length, 1);
    assert.equal(chat.ask.active, false);
    assert.equal(chat.inkSteps, 0);
    window.gameState.globalVariables.tc_mark_s1 = true;
    chat.ui.showChoices(chat.hubChoices);
    assert.equal(buttonsOf(chat)[2].dataset.greyed, undefined);
    assert.equal(nudgeText(chat), '');
    await click(chat, 2);
    assert.equal(chat.inkSteps, 1);
});

test('a server refusal: its reason as the nudge, the same level again, nothing marked asked', async () => {
    setScenario();
    const log = [];
    stubAsk(log, () => ({ ok: false, reason: 'out_of_reach' }));
    const chat = phoneChat('s2_phone');
    await click(chat, 0);
    await click(chat, 0); // Ada
    const before = visible(chat).map(label);
    await click(chat, 0);
    assert.equal(log.length, 1);
    assert.deepEqual(visible(chat).map(label), before);
    assert.equal(nudgeText(chat), 'Go and find them first.');
    assert.equal(localAsked.size, 0);
    assertSane(chat, 'after refusal');
});

test('the cap: the answer that reaches it closes the menu; the hub greys Ask about once the view counts it', async () => {
    const view = setScenario({ askCap: 2 });
    stubAsk([]);
    const chat = personChat('s1');
    await click(chat, 0); await click(chat, 0); // Yourself
    await click(chat, 0);
    assert.equal(chat.ask.active, true);
    await click(chat, 0);
    assert.equal(chat.ask.active, false, 'second answer reaches the cap');
    assertSane(chat, 'after cap');
    view.askCount = { s1: 2 };
    chat.ui.showChoices(chat.hubChoices);
    assert.equal(buttonsOf(chat)[0].getAttribute('aria-description'), 'Ada Marsh has nothing more to tell you.');
});

test('no topicClues: the same hub renders with no gate (ink runs #ask_about as written)', async () => {
    setScenario({ topicClues: false });
    window.gameState.globalVariables.tc_mark_s1 = true;
    const chat = personChat('s1');
    const b = buttonsOf(chat);
    assert.ok(b.every((x) => !x.hidden && !x.dataset.greyed && !x.hasAttribute('aria-disabled')));
    assert.equal(chat.ui.choiceGateAt(0), null);
    await click(chat, 0);
    assert.equal(chat.inkSteps, 1);
});

test('the minigames route clicks the way click() above does', () => {
    const person = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
    const phone = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
    for (const src of [person, phone]) {
        assert.match(src, /if \(this\._askMenu\?\.active\) \{ (await )?this\._askMenu\.choose\(choiceIndex\); return; \}/);
        assert.match(src, /if \(gate\?\.reason\) \{ this\.ui\.showChoiceNudge\(gate\.reason\); return; \}/);
        assert.match(src, /if \(gate\?\.askAbout\) \{ (await )?this\._openAskMenu\(\); return; \}/);
        assert.match(src, /import\('\.\.\/helpers\/ask-chat\.js'\)/);
    }
    // person chat routes before its range check (Ask levels can be longer than the hub)
    const h = person.indexOf('handleChoice(choiceIndex, {');
    assert.ok(person.indexOf('this._askMenu?.active', h) < person.indexOf('out of range', h));
});
