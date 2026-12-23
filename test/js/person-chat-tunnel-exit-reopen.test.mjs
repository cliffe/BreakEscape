// A step carrying #exit_conversation that runs on into choices inside a tunnel (`-> knot ->`)
// closes the chat resting there. The next visit re-entered the choices' knot with
// ChoosePathString, which empties the call stack, so picking one failed at `->->`
// ("An error occurred when processing your choice") until a reload. The minigame now leaves a
// restored story whose call stack is deeper than 1 where it is.
// Drives the real PersonChatMinigame.startConversation / handleChoice with the real state manager.
// Run with: node test/js/person-chat-tunnel-exit-reopen.test.mjs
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
const { closedByExit } = await imp('minigames/person-chat/person-chat-reopen.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: manager } = await imp('systems/npc-conversation-state.js');

function compile(src) {
    const f = join(mkdtempSync(join(tmpdir(), 'tunnel-exit-')), 's');
    writeFileSync(`${f}.ink`, src);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', `${f}.json`, `${f}.ink`], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(`${f}.json`, 'utf8').replace(/^﻿/, ''));
}

const STORY = compile(`
=== start ===
Boss: Hello.
-> hub
=== hub ===
+ [Records] -> recs ->
  Boss: That is filed.
  -> hub
+ [Bye] Boss: Bye. #exit_conversation
  -> hub
=== recs ===
Boss: Come back for the records. #exit_conversation
+ [The records, please.] Boss: Here are the records.
  ->->
`);

function chat(npc) {
    const shown = { lines: [], choices: [], errors: [] };
    const mg = Object.create(PersonChatMinigame.prototype);
    const ui = {
        showDialogue: (t) => shown.lines.push(t),
        showChoices: (c) => shown.choices.push(c.map(x => x.text))
    };
    Object.assign(mg, {
        npcId: npc.id, npc, params: {}, characters: {}, gameState: { isActive: true },
        inkEngine: new InkEngine(npc.id),
        npcManager: { getNPC: () => npc, getConversationHistory: () => [] },
        _eventListeners: [], isClickThroughMode: false,
        ui: new Proxy(ui, { get: (t, k) => (k in t ? t[k] : () => {}) }),
        complete: () => {}, endConversation: () => {},
        showConversationOverMessage: () => {},
        showError: (m) => shown.errors.push(m)
    });
    mg._tagOptions = () => ({});
    return { mg, shown };
}

const settle = async (ms) => {
    for (let i = 0; i < 6; i++) { mock.timers.tick(ms); for (let j = 0; j < 10; j++) await Promise.resolve(); }
};

test('closed by #exit_conversation inside a tunnel: the next visit can still pick the choice', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        window.gameState = { globalVariables: {} };
        window.gameScenario = { globalVariables: {} };
        window.eventDispatcher = { emit: () => {}, on: () => () => {}, off: () => {} };
        window.npcConversationStateManager = manager;
        const npc = { id: 'tunnel_boss', currentKnot: 'start', storyJSON: STORY };

        const first = chat(npc);
        await first.mg.startConversation();
        await settle(5000);
        first.mg.handleChoice(0); // Records: an exit line that runs on into the tunnel's choice
        await settle(5000);
        assert.equal(closedByExit(npc.id), true, 'the chat closed on the exit tag');
        assert.equal(first.mg.inkEngine.story.state.callStack.depth, 2, 'resting inside the tunnel');

        const second = chat(npc);
        await second.mg.startConversation();
        await settle(5000);
        const story = second.mg.inkEngine.story;
        assert.deepEqual(story.currentChoices.map(c => c.text), ['The records, please.']);
        assert.equal(story.state.callStack.depth, 2, 'the tunnel to return to is kept');
        second.mg.handleChoice(0);
        await settle(5000);
        assert.deepEqual(second.shown.errors, []);
        assert.match(second.shown.lines.join('\n'), /Here are the records\./);
    } finally {
        mock.timers.reset();
    }
});
