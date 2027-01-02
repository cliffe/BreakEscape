// Choice kinds: `#kind:<name>` inside a choice's brackets puts a kind icon beside the choice in
// face-to-face (PersonChatUI.showChoices) and phone (PhoneChatUI.addChoices) chats. The tag stays out
// of the choice text; a menu with no tagged choice renders exactly as before; an untagged choice in a
// tagged menu keeps an empty slot; button.textContent is unchanged; dialoguelint reports unknown kinds.
// Loads the real test_choice_kinds ink through the real InkEngine.
// Run with: node test/js/choice-kinds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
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

const K = await imp('minigames/helpers/choice-kinds.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: PersonChatUI } = await imp('minigames/person-chat/person-chat-ui.js');
const { default: PhoneChatUI } = await imp('minigames/phone-chat/phone-chat-ui.js');
const lint = await import(pathToFileURL(join(root, 'scripts/ink_runtime_check/dialoguelint.mjs')).href);

const KINDS = ['ask', 'trick', 'help', 'show', 'accuse', 'tech', 'quest', 'favour', 'con', 'rapport', 'say', 'leave'];
const WORDS = ['Ask', 'Trick', 'Help', 'Show', 'Accuse', 'Device', 'Quest', 'Favour', 'Con', 'Rapport', 'Say', 'Leave'];
// The test scenario's menus: the Clerk leaves "Nice weather." untagged, Dispatch tags its small talk `say`
const CLERK = ['ask', 'trick', 'help', 'show', 'accuse', 'tech', null, 'leave'];
const DISPATCH = ['ask', 'trick', 'help', 'show', 'accuse', 'tech', 'say', 'leave'];

function menu(file) {
    const eng = new InkEngine('t');
    eng.loadStory(readFileSync(join(root, 'scenarios/test_choice_kinds/ink', file), 'utf8').replace(/^\uFEFF/, ''));
    eng.goToKnot('start');
    return eng.continue().choices;
}

function personUI() {
    const ui = Object.create(PersonChatUI.prototype);
    ui.elements = { choicesContainer: document.createElement('div'), continueButton: document.createElement('button') };
    ui.revealPortrait = () => {};
    ui.setSkipRowVisible = () => {};
    ui.updateScrollCue = () => {};
    return ui;
}

function phoneUI() {
    const ui = Object.create(PhoneChatUI.prototype);
    ui.elements = { choicesContainer: document.createElement('div'), conversationView: document.createElement('div') };
    ui.isCallMode = false;
    for (const k of ['syncPanelButtons', 'scrollToBottom', 'updateChoicesScrollCue', 'syncSkipHint']) ui[k] = () => {};
    return ui;
}

test('kinds: the names and their words, the lint keeps the same list', () => {
    assert.deepEqual([...K.CHOICE_KIND_NAMES], KINDS);
    assert.deepEqual(lint.CHOICE_KIND_NAMES, KINDS);
    assert.deepEqual(KINDS.map((k) => K.CHOICE_KINDS[k].label), WORDS);
    assert.equal(K.CHOICE_KINDS.show.icon, 'choice-show.png');
});

test('kinds: every icon is a 16x16 PNG under assets/icons, and no two kinds share one', () => {
    const files = KINDS.map((k) => K.CHOICE_KINDS[k].icon);
    assert.equal(new Set(files).size, files.length);
    for (const f of files) {
        const p = join(root, 'public/break_escape/assets/icons', f);
        assert.ok(existsSync(p), p);
        const b = readFileSync(p);
        assert.equal(b.toString('latin1', 1, 4), 'PNG', f);
        assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [16, 16], f);
    }
});

test('choiceKind: reads the first kind tag; unknown, empty or missing is null', () => {
    assert.equal(K.choiceKind(['kind:ask']), 'ask');
    assert.equal(K.choiceKind([' Kind : Accuse ']), 'accuse');
    assert.equal(K.choiceKind(['ending_check', 'kind:leave']), 'leave');
    assert.equal(K.choiceKind(['kind:tech', 'kind:ask']), 'tech');
    assert.equal(K.choiceKind(['kind:bribe']), null);
    assert.equal(K.rawChoiceKind(['kind:bribe']), 'bribe');
    assert.equal(K.choiceKind(['kind:']), null);
    assert.equal(K.choiceKind(['kindly']), null);
    assert.equal(K.choiceKind([]), null);
    assert.equal(K.choiceKind(undefined), null);
    assert.equal(K.choiceKind(['kind:constructor']), null);
});

test('ink: the tag stays on choice.tags and out of the choice text', () => {
    for (const file of ['clerk.json', 'dispatch.json']) {
        const choices = menu(file);
        assert.equal(choices.length, 8, file);
        for (const c of choices) {
            assert.doesNotMatch(c.text, /#|kind:/, `${file}: ${c.text}`);
            assert.equal(c.text, c.text.trim(), `${file}: untrimmed "${c.text}"`);
        }
        assert.deepEqual(choices.map((c) => K.choiceKind(c.tags)), file === 'clerk.json' ? CLERK : DISPATCH, file);
    }
});

test("ink: Dispatch's first line completes open_phone, once only", () => {
    const eng = new InkEngine('t');
    eng.loadStory(readFileSync(join(root, 'scenarios/test_choice_kinds/ink/dispatch.json'), 'utf8').replace(/^\uFEFF/, ''));
    eng.goToKnot('start');
    const done = (r) => (r.tags || []).filter((t) => t.trim() === 'complete_task:open_phone').length;
    const first = eng.continue();
    assert.equal(done(first), 1);
    assert.doesNotMatch(first.text, /complete_task/);
    for (let i = 0; i < 7; i++) {
        eng.choose(i);
        assert.equal(done(eng.continue()), 0, `reply ${i + 1}`);
    }
});

test('ink: taking a tagged choice prints no tag text', () => {
    const eng = new InkEngine('t');
    eng.loadStory(readFileSync(join(root, 'scenarios/test_choice_kinds/ink/clerk.json'), 'utf8').replace(/^\uFEFF/, ''));
    eng.goToKnot('start');
    eng.continue();
    eng.choose(0);
    const r = eng.continue();
    assert.doesNotMatch(r.text, /#|kind:/);
    assert.ok(!(r.tags || []).some((t) => /^kind:/.test(t)), JSON.stringify(r.tags));
});

for (const [name, make, render, buttonClass] of [
    ['person chat', personUI, (ui, c) => ui.showChoices(c), 'person-chat-choice-button'],
    ['phone chat', phoneUI, (ui, c) => ui.addChoices(c), 'choice-button']
]) {
    test(`${name}: a tagged menu shows icon and word per kind, an empty slot for an untagged choice, same text`, () => {
        const ui = make();
        const choices = menu(name === 'phone chat' ? 'dispatch.json' : 'clerk.json');
        render(ui, choices);
        const buttons = [...ui.elements.choicesContainer.querySelectorAll('button')];
        assert.equal(buttons.length, 8);
        buttons.forEach((b, i) => {
            assert.ok(b.classList.contains(buttonClass));
            assert.ok(b.classList.contains('choice-kind-row'));
            // textContent is what it was before icons: "N. text"
            assert.equal(b.textContent, `${i + 1}. ${choices[i].text}`);
            assert.equal(b.querySelectorAll('.choice-kind-slot').length, 1);
            assert.equal(b.firstElementChild.className, 'choice-kind-slot');
            assert.equal(b.querySelector('.choice-kind-text').textContent, `${i + 1}. ${choices[i].text}`);
        });
        const kinds = buttons.map((b) => b.dataset.kind || null);
        assert.deepEqual(kinds, name === 'phone chat' ? DISPATCH : CLERK);
        for (const b of buttons.filter((x) => x.dataset.kind)) {
            const img = b.querySelector('img.choice-kind-icon');
            const { label, icon } = K.CHOICE_KINDS[b.dataset.kind];
            assert.equal(img.alt, label);
            assert.equal(img.getAttribute('src'), `/break_escape/assets/icons/${icon}`);
            // No tooltip: the word is on screen. It is drawn by CSS from data-word, so it is in no
            // text a script reads, and a screen reader hears the kind once, from the img alt
            assert.equal(b.querySelector('[title]'), null);
            const word = b.querySelector('.choice-kind-slot .choice-kind-word');
            assert.equal(word.dataset.word, label);
            assert.equal(word.getAttribute('aria-hidden'), 'true');
            assert.equal(word.textContent, '');
        }
        if (name === 'person chat') {
            const blank = buttons[6].querySelector('.choice-kind-slot');
            assert.equal(blank.children.length, 0);
            assert.equal(blank.getAttribute('aria-hidden'), 'true');
        }
        if (name === 'phone chat') assert.equal(buttons[0].dataset.text, choices[0].text);
    });

    test(`${name}: a menu with no known kind renders exactly as before`, () => {
        for (const tags of [[], ['ending_check'], ['kind:bribe']]) {
            const ui = make();
            render(ui, [{ text: 'Hello.', index: 0, tags }, { text: 'Bye.', index: 1, tags: [] }]);
            const buttons = [...ui.elements.choicesContainer.querySelectorAll('button')];
            assert.equal(buttons.length, 2);
            assert.equal(buttons[0].className, buttonClass);
            assert.equal(buttons[0].children.length, 0, JSON.stringify(tags));
            assert.equal(buttons[0].textContent, '1. Hello.');
            assert.equal(buttons[0].dataset.kind, undefined);
        }
    });
}

test('person chat: past nine choices the text has no number, the icon still shows', () => {
    const ui = personUI();
    const choices = Array.from({ length: 10 }, (_, i) => ({ text: `C${i}`, index: i, tags: ['kind:ask'] }));
    ui.showChoices(choices);
    const last = ui.elements.choicesContainer.querySelectorAll('button')[9];
    assert.equal(last.textContent, 'C9');
    assert.ok(last.querySelector('img'));
});

test('css: the word comes from data-word in both chats; the terminal theme brackets hug the text', () => {
    const css = (f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8');
    for (const f of ['person-chat-minigame.css', 'phone-chat-minigame.css']) {
        assert.match(css(f), /\.choice-kind-word::before \{\s*content: attr\(data-word\);/, f);
    }
    const phone = css('phone-chat-minigame.css');
    assert.match(phone, /\.choice-button\.choice-kind-row::after \{\s*content: none;/);
    assert.match(phone, /\.choice-kind-text::before \{\s*content: '\[ ';/);
    assert.match(phone, /\.choice-kind-text::after \{\s*content: ' \]';/);
});

test('lint: unknown kind, two kinds, and a kind after the bracket are reported; good tags are not', () => {
    const ink = [
        '=== start ===', 'Clerk: Hi.',
        '+ [Good. #kind:ask]', '    -> start',
        '+ [Odd. #kind:bribe]', '    -> start',
        '+ [Two. #kind:ask #kind:show]', '    -> start',
        '+ [Late.] #kind:help', '    -> start',
        '+ [Plain.]', '    -> start'
    ].join('\n') + '\n';
    const f = lint.structureFindings(ink).filter((x) => /kind/.test(x.rule));
    assert.deepEqual(f.map((x) => [x.rule, x.line]), [
        ['unknown-choice-kind', 5],
        ['choice-kind-placement', 7],
        ['choice-kind-placement', 9]
    ]);
    assert.doesNotMatch(f[0].text, /kind/);
});

test('lint: the test scenario inks are clean', () => {
    for (const f of ['clerk.ink', 'dispatch.ink']) {
        const src = readFileSync(join(root, 'scenarios/test_choice_kinds/ink', f), 'utf8');
        assert.deepEqual(lint.structureFindings(src).filter((x) => /kind/.test(x.rule)), [], f);
    }
});

test('tags: every tag list treats kind: as presentation, never as an action', async () => {
    const tags = ['kind:ask', 'give_item:key'];
    const H = await imp('minigames/helpers/chat-helpers.js');
    const P = await imp('minigames/person-chat/person-chat-pending-reply.js');
    const R = await imp('minigames/person-chat/person-chat-reopen.js');
    assert.deepEqual(H.getActionTags(tags), ['give_item:key']);
    window.NPCGameBridge = {};
    assert.deepEqual(await H.processGameActionTags(['kind:ask'], {}), []);
    delete window.NPCGameBridge;
    assert.deepEqual(P.splitReplyTags(tags), { state: ['give_item:key'], presentation: ['kind:ask'] });
    assert.equal(R.isPresentationTag('kind:ask'), true);
    assert.equal(R.hasStateTag(['kind:ask']), false);
    // The phone's list is local to _savedChoicesAreExits, so read it from the source
    const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-conversation.js'), 'utf8');
    const list = src.match(/const silentTag = t => \/\^\(([^)]*)\)\$\/i/)[1].split('|');
    assert.ok(list.includes('kind'), 'phone silentTag list');
});

test("the engine's Back row: a back arrow beside the word Back, no kind and no second word", () => {
    const ui = personUI();
    ui.showChoices([{ text: 'Ada', index: 0, tags: ['kind:ask'] }, { text: 'Back', index: 1, tags: ['kind:back'] }]);
    const back = ui.elements.choicesContainer.querySelectorAll('button')[1];
    const img = back.querySelector('.choice-kind-slot img.choice-kind-back');
    assert.equal(img.getAttribute('src'), '/break_escape/assets/icons/chevron-down.png');
    assert.equal(img.alt, '');
    assert.equal(back.querySelector('.choice-kind-word'), null);
    assert.equal(back.dataset.kind, undefined);
    assert.equal(back.textContent, '2. Back');
});
