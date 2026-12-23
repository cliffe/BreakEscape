// A debrief the player opens by talking (no endingCheck mapping in the scenario): scenario timers freeze
// while the chat is open (ending-check.js D3), held in memory only. It is saved once the chat moves past the
// player's first answer (a further set of choices, the task completing, the ending committed). Backing out
// before that, or ink's own exit with the task still open ("not yet"), thaws, and nothing is ever saved for it.
// The real PersonChatMinigame is started, given choices and closed by its own paths, with the real
// MinigameFramework, ink state manager, ObjectivesManager task test and scenario timer gate.
// Run with: node test/js/timer-debrief-freeze-chat.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { setEndingAnswer, MISSING, NO_CONFIG } from './helpers/ending-answer.mjs';

if (!process.env.RT_DEBUG) for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
// BE_JS_DIR lets a mutated copy of the engine be tested without touching this tree
const js = process.env.BE_JS_DIR || join(root, 'public/break_escape/js');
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

const { _resetEndingCheck } = await imp('systems/ending-check.js');
const { scenarioTimersFrozen } = await imp('ui/scenario-timer-dispatcher.js');
const { ObjectivesManager } = await imp('systems/objectives-manager.js');
const { MinigameFramework } = await imp('minigames/framework/minigame-manager.js');
const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: stateManager } = await imp('systems/npc-conversation-state.js');

function compile(src) {
    const f = join(mkdtempSync(join(tmpdir(), 'debrief-freeze-chat-')), 's');
    writeFileSync(`${f}.ink`, src);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', `${f}.json`, `${f}.ink`], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(`${f}.json`, 'utf8').replace(/^\uFEFF/, ''));
}

const STORY = compile(`
=== start ===
Lead: Tell me what you found.
+ [Here is my report.]
  Lead: Go on.
  -> more
+ [Not yet.]
  Lead: Come back when you are ready. #exit_conversation
  -> start

=== more ===
+ [That is everything.]
  Lead: Thank you. #exit_conversation
  -> more
+ [One more thing.]
  Lead: Noted.
  -> more
`);

const DEBRIEF = '__debrief_begun';
const saved = () => window.gameState.globalVariables[DEBRIEF];
/** Every value the saved marker took, so a save that came and went is still seen. */
function watchSaved() {
    const writes = [];
    const g = window.gameState.globalVariables;
    window.gameState.globalVariables = new Proxy(g, {
        set: (t, k, v) => { if (k === DEBRIEF) writes.push(v); t[k] = v; return true; }
    });
    return writes;
}
let n = 0;

/** A fresh page on a made-up mission: one concluding aim whose only open task is a talk with `id`. */
function mission(...given) {
    const answer = given.length ? given[0] : false;
    const id = `lead_${++n}`;
    const task = { taskId: 'report_in', aimId: 'wrap_up', type: 'npc_conversation', targetNPC: id, status: 'active' };
    const aim = { aimId: 'wrap_up', missionConclusion: true, status: 'active', tasks: [task] };
    const objectives = Object.create(ObjectivesManager.prototype);
    Object.assign(objectives, { aims: [aim], aimIndex: { wrap_up: aim }, taskIndex: { report_in: task } });
    _resetEndingCheck();
    window.breakEscapeConfig = {};
    setEndingAnswer(window, answer);   // the server's answer, in the page config
    window.game = {};
    window.gameState = { globalVariables: {} };
    // Bootstrap-shaped (rooms carry no npcs); a value here is ignored
    window.gameScenario = { globalVariables: {}, hasEndingMapping: false, rooms: { office: { type: 'room_office', connections: {} } } };
    window.objectivesManager = objectives;
    window.__scenarioTimersMissionEnded = false;
    window.__scenarioTimersStopSince = null;
    delete window.__debriefBegunAt;
    delete window.__debriefOwnFrom;
    window.eventDispatcher = { emit() {}, on: () => () => {}, off() {} };
    window.npcConversationStateManager = stateManager;
    window.gameAlert = () => {};
    window.playUISound = () => {};
    const npc = { id, displayName: 'Lead', currentKnot: 'start', storyJSON: STORY };
    window.npcManager = { getNPC: () => npc, getConversationHistory: () => [], inkEngineCache: new Map() };
    return { id, task, npc };
}

const settle = async () => {
    for (let i = 0; i < 8; i++) { mock.timers.tick(5000); for (let j = 0; j < 10; j++) await Promise.resolve(); }
};

/** The real chat, opened through the framework slot and its own start(). Only the drawing is faked. */
async function openChat({ id, npc }) {
    document.body.innerHTML = '<div id="mg"></div>';
    const fw = Object.create(MinigameFramework);
    fw.currentMinigame = null;
    window.MinigameFramework = fw;
    const mg = new PersonChatMinigame(document.getElementById('mg'), { npcId: id, title: 'Lead' });
    try { mg.init(); } catch { /* the portrait renderer needs a canvas jsdom lacks: the shell is built */ }
    const seen = { lines: [], choices: [], errors: [] };
    const ui = {
        elements: {},
        showDialogue: (t) => seen.lines.push(t),
        showChoices: (c) => seen.choices.push(c.map((x) => x.text)),
        getChoiceButtons: () => []
    };
    mg.ui = new Proxy(ui, { get: (t, k) => (k in t ? t[k] : () => {}) });
    mg.npc = npc;
    mg.inkEngine = new InkEngine(id);
    mg.showError = (m) => seen.errors.push(m);
    fw.currentMinigame = mg;
    mg.start();
    await settle();
    assert.deepEqual(seen.errors, []);
    assert.ok(seen.choices.length, 'the chat rests on its choices');
    return { mg, fw, seen };
}

async function choose({ mg, seen }, text) {
    const i = mg.inkEngine.story.currentChoices.findIndex((c) => c.text === text);
    assert.ok(i >= 0, `choice "${text}" is offered`);
    mg.handleChoice(i);
    await settle();
    assert.deepEqual(seen.errors, []);
}

const clickX = () => document.getElementById('minigame-close').click();
const pressEsc = () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));

function onClock(name, fn) {
    test(name, async () => {
        mock.timers.enable({ apis: ['setTimeout'] });
        try { await fn(); } finally { mock.timers.reset(); }
    });
}

for (const [how, close] of [['the X', clickX], ['Escape', pressEsc]]) {
    onClock(`${how} before any choice thaws`, async () => {
        const m = mission();
        const chat = await openChat(m);
        assert.equal(scenarioTimersFrozen(), true, 'frozen while the chat is open');
        assert.equal(saved(), undefined, 'nothing saved before a choice');
        close();
        assert.equal(chat.fw.currentMinigame, null, 'the chat closed');
        assert.equal(scenarioTimersFrozen(), false, 'the debrief had not begun');
        assert.equal(saved(), undefined);
    });
}

onClock('ink\'s own exit after a choice with the task still open thaws ("not yet"), never saved', async () => {
    const m = mission();
    const writes = watchSaved();
    const chat = await openChat(m);
    await choose(chat, 'Not yet.');
    assert.deepEqual(writes, [], 'nothing was ever saved, so a reload straight after is not frozen');
    assert.equal(chat.fw.currentMinigame, null, 'the story closed the chat itself');
    assert.equal(m.task.status, 'active');
    assert.equal(scenarioTimersFrozen(), false);
    assert.equal(saved(), undefined, 'the saved freeze is cleared');
});

onClock('a further set of choices after the first answer saves the freeze', async () => {
    const m = mission();
    const chat = await openChat(m);
    await choose(chat, 'Here is my report.');
    assert.equal(chat.fw.currentMinigame, chat.mg);
    assert.match(String(saved()), /^debrief-chat@\d+$/);
    assert.equal(scenarioTimersFrozen(), true);
});

for (const [how, close] of [['the X', clickX], ['Escape', pressEsc]]) {
    onClock(`${how} after a choice keeps the freeze`, async () => {
        const m = mission();
        const chat = await openChat(m);
        await choose(chat, 'Here is my report.');
        const stamp = saved();
        close();
        assert.equal(chat.fw.currentMinigame, null);
        assert.equal(scenarioTimersFrozen(), true);
        assert.equal(saved(), stamp);
    });
}

onClock('ink\'s own exit after the task has completed keeps the freeze', async () => {
    const m = mission();
    const chat = await openChat(m);
    await choose(chat, 'Here is my report.');
    m.task.status = 'completed';
    await choose(chat, 'That is everything.');
    assert.equal(chat.fw.currentMinigame, null, 'the story closed the chat itself');
    assert.equal(scenarioTimersFrozen(), true);
    assert.match(String(saved()), /^debrief-chat@/);
});

/** As a reload leaves it: the saved global, nothing in the page's memory. */
function reloadedWithSavedFreeze() {
    const m = mission();
    window.gameState.globalVariables[DEBRIEF] = `debrief-chat@${Date.now() - 60000}`;
    return m;
}

onClock('reopened after a saved freeze, closing before a choice keeps it', async () => {
    const m = reloadedWithSavedFreeze();
    const stamp = saved();
    assert.equal(scenarioTimersFrozen(), true, 'frozen straight after the reload');
    const chat = await openChat(m);
    clickX();
    assert.equal(chat.fw.currentMinigame, null);
    assert.equal(scenarioTimersFrozen(), true);
    assert.equal(saved(), stamp);
});

onClock('reopened after a saved freeze, "not yet" thaws and clears the marker', async () => {
    const m = reloadedWithSavedFreeze();
    assert.equal(scenarioTimersFrozen(), true);
    const chat = await openChat(m);
    await choose(chat, 'Not yet.');
    assert.equal(chat.fw.currentMinigame, null);
    assert.equal(scenarioTimersFrozen(), false);
    assert.equal(saved(), undefined);
});

onClock('the debrief task completing while the chat is open saves the freeze', async () => {
    const m = mission();
    const chat = await openChat(m);
    assert.equal(saved(), undefined);
    m.task.status = 'completed';
    window.endingCheck.noteTaskCompleted('report_in');
    assert.match(String(saved()), /^debrief-chat@\d+$/);
    assert.equal(chat.fw.currentMinigame, chat.mg);
});

onClock('another task completing saves nothing', async () => {
    const m = mission();
    await openChat(m);
    window.endingCheck.noteTaskCompleted('something_else');
    assert.equal(saved(), undefined);
    assert.equal(scenarioTimersFrozen(), true, 'still held in memory');
});

onClock('the ending committed while the chat is open saves the freeze', async () => {
    const m = mission();
    await openChat(m);
    window.endingCheck.commit('test');
    assert.match(String(saved()), /^debrief-chat@\d+$/);
});

onClock('the saved begin time is the moment the chat opened', async () => {
    const m = mission();
    const chat = await openChat(m);
    const opened = window.__debriefBegunAt;
    assert.ok(Number.isFinite(opened));
    await choose(chat, 'Here is my report.');
    assert.equal(saved(), `debrief-chat@${opened}`);
});

for (const [label, answer] of [['missing', MISSING], ['with no config', NO_CONFIG], ['undefined', undefined], ['null', null], ['a string', 'false'], ['true', true]]) {
    onClock(`the server's answer ${label}: a debrief character's chat freezes nothing and saves nothing`, async () => {
        const m = mission(answer);
        const writes = watchSaved();
        const chat = await openChat(m);
        assert.equal(scenarioTimersFrozen(), false, 'timers run as on main');
        await choose(chat, 'Here is my report.');
        assert.equal(scenarioTimersFrozen(), false);
        assert.deepEqual(writes, []);
    });
}
