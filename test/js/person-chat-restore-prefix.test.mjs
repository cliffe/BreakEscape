// A restored or re-shown line is parsed like a fresh one (PX m03 playtest, Victoria Sterling):
// after a reload and a re-talk her line showed the label "Victoria Sterling" above text that began
// "Victoria Sterling: Well?". The single-line paths (opening line with choices, the reopen recap,
// display-only hub line, result without choices) handed result.text to the UI unparsed.
// Drives the real PersonChatMinigame.showCurrentDialogue / _showDisplayOnly / displayDialogueResult.
// Run with: node test/js/person-chat-restore-prefix.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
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
    apply: () => anything(),
    construct: () => anything()
});
const FakeAudio = function () { return anything(); };
globalThis.AudioContext = window.AudioContext = FakeAudio;
globalThis.Audio = window.Audio = FakeAudio;
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { rememberNpcLine, forgetNpcLine } = await imp('minigames/person-chat/person-chat-reopen.js');

const ID = 'victoria_sterling';
const CHARS = {
    victoria_sterling: { id: 'victoria_sterling', displayName: 'Victoria Sterling' },
    player: { id: 'player', displayName: 'Agent 0x00' }
};

function chat() {
    const shown = [];
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        npcId: ID, npc: CHARS.victoria_sterling, params: {}, characters: CHARS, gameState: { isActive: true },
        npcManager: { getNPC: () => CHARS.victoria_sterling, getConversationHistory: () => [] },
        ui: {
            hideChoices: () => {}, showChoices: () => {},
            showDialogue: (text, speaker, preserve, isNarrator) => shown.push({ text, speaker, isNarrator: !!isNarrator })
        },
        _choiceRestReached: () => {}, _settle: () => {}, _revealPanel: () => {},
        conversation: { continue: () => { throw new Error('unused'); } }
    });
    return { mg, shown };
}
const CHOICES = [{ text: 'Go on', index: 0 }];

// [saved line, expected speaker, expected text, narrator?]
const CASES = [
    ['Victoria Sterling: Well?', ID, 'Well?', false],
    ['victoria_sterling: Well?', ID, 'Well?', false],
    ['You: Well?', 'player', 'Well?', false],
    ['Narrator: The lights hum.', 'narrator', 'The lights hum.', true],
    ['Well?', ID, 'Well?', false]
];

for (const [saved, speaker, expected, narr] of CASES) {
    const check = (shown, where) => {
        const last = shown[shown.length - 1];
        assert.ok(last, `${where}: nothing shown`);
        assert.equal(last.text, expected, `${where}: text for "${saved}"`);
        assert.equal(last.speaker, speaker, `${where}: speaker for "${saved}"`);
        assert.equal(last.isNarrator, narr, `${where}: narrator flag for "${saved}"`);
    };

    test(`re-entry recap of a remembered line "${saved}" shows no prefix`, () => {
        forgetNpcLine();
        const { mg, shown } = chat();
        // The line as an earlier display remembered it, then the reopen's choices-only step
        rememberNpcLine(ID, { text: saved, speaker: ID });
        mg.isResumedConversation = true;
        mg.conversation = { continue: () => ({ text: '', tags: [], choices: CHOICES, canContinue: false, hasEnded: false }) };
        mg.showCurrentDialogue();
        check(shown, 'recap');
    });

    test(`single line with choices "${saved}" shows no prefix`, () => {
        forgetNpcLine();
        const { mg, shown } = chat();
        mg.conversation = { continue: () => ({ text: saved, tags: ['speaker:npc'], choices: CHOICES, canContinue: false, hasEnded: false }) };
        mg.showCurrentDialogue();
        check(shown, 'single line');
    });

    test(`display-only hub line "${saved}" shows no prefix`, () => {
        forgetNpcLine();
        const { mg, shown } = chat();
        mg._showDisplayOnly({ text: saved, tags: [], actionTags: [] }, CHOICES);
        check(shown, 'display only');
    });
}

test('a seeded position restored on reload shows the line once', () => {
    forgetNpcLine();
    const { mg, shown } = chat();
    mg._seededContext = { text: 'Victoria Sterling: Well?', tags: [], parseLine: l => mg.parseDialogueLine(l), speakerFromTags: () => ID };
    mg.isResumedConversation = true;
    mg.conversation = { continue: () => ({ text: '', tags: [], choices: CHOICES, canContinue: false, hasEnded: false }) };
    mg.showCurrentDialogue();
    assert.deepEqual(shown.map(s => [s.speaker, s.text]), [[ID, 'Well?']]);
});
