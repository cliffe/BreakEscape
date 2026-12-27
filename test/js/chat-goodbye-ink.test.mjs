// A goodbye must not come back as the greeting when a chat is reopened, done in ink alone
// (scenarios/test_chat_goodbye: the `back` variable, every goodbye on `-> hub`), with the
// scenario setting goodbyeSaidOnce left out.
// Drives the real PersonChatMinigame through choices, goodbyes, X closes, reopens and reloads,
// on the committed compiled ink. The two rejected patterns are compiled from variants of it.
// Run with: node test/js/chat-goodbye-ink.test.mjs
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
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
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
const reopen = await imp('minigames/person-chat/person-chat-reopen.js');
const { default: InkEngine } = await imp('systems/ink/ink-engine.js');
const { default: manager } = await imp('systems/npc-conversation-state.js');

mock.timers.enable({ apis: ['setTimeout'] });

const inkDir = join(root, 'scenarios/test_chat_goodbye/ink');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const INES = readJson(join(inkDir, 'ines.json'));
const SAM = readJson(join(inkDir, 'sam.json'));

function compile(source) {
    const dir = mkdtempSync(join(tmpdir(), 'goodbye-ink-'));
    writeFileSync(join(dir, 's.ink'), source);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return readJson(join(dir, 's.json'));
}

// ---- the page ----

function newGame() {
    window.gameState = { globalVariables: { gb_parcel_ready: false } };
    window.gameScenario = { globalVariables: { gb_parcel_ready: false } };
    window.breakEscapeConfig = { gameId: 77, csrfToken: 'x' };
    window.eventDispatcher = { emit: () => {}, on: () => () => {}, off: () => {} };
    window.npcConversationStateManager = manager;
    window.NPCGameBridge = {};
    manager.declaredGlobalNames = null;
    forgetPage();
}

/** What a page reload throws away. */
function forgetPage() {
    manager.clearAllStates();
    reopen.forgetShownText();
    reopen.forgetNpcLine();
    window.localStorage.clear();
}

/** A page reload: keep what the server holds (variables, settled stories), then seed a new page. */
function reload() {
    const vars = JSON.parse(JSON.stringify(manager.exportNpcInkVariables()));
    const stories = JSON.parse(JSON.stringify(manager.exportNpcStoryStates()));
    forgetPage();
    manager.importNpcInkVariables(vars);
    manager.importNpcStoryStates(stories);
}

async function settle() {
    for (let i = 0; i < 40; i++) {
        mock.timers.tick(500);
        for (let j = 0; j < 5; j++) await Promise.resolve();
    }
}

/** One open of a person-chat, recording what it shows. */
async function open(id, storyJSON, config = {}) {
    const chat = { said: [], choices: [], over: [], closed: false };
    const npc = { id, currentKnot: 'start', storyJSON, ...config };
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        npcId: id, npc, params: {}, characters: {}, gameState: { isActive: true },
        inkEngine: new InkEngine(id), _eventListeners: [], isClickThroughMode: false,
        npcManager: { getNPC: () => npc, getConversationHistory: () => [] },
        container: document.createElement('div'),
        ui: new Proxy({
            showDialogue: (text, speaker, recap) => {
                const t = String(text || '').trim();
                if (t && speaker !== 'player') chat.said.push({ t, recap: !!recap });
            },
            showChoices: (c) => { chat.choices = c.map(x => x.text); },
            hideChoices: () => {}
        }, { get: (t, k) => (k in t ? t[k] : () => {}) })
    });
    mg._tagOptions = () => ({});
    mg.showConversationOverMessage = (m) => { chat.over.push(m); };
    mg.showError = (m) => { throw new Error(m); };
    mg.complete = () => { chat.closed = true; mg.cleanup(); };
    mg._started = true;
    chat.mg = mg;
    await mg.startConversation();
    await settle();
    return chat;
}

async function pick(chat, re) {
    const choices = chat.mg.lastResult?.choices || [];
    const i = choices.findIndex(c => re.test(c.text));
    assert.ok(i >= 0, `choice ${re} in ${JSON.stringify(choices.map(c => c.text))}`);
    chat.mg.handleChoice(i);
    await settle();
}

/** Close with X / Esc. */
const closeX = (chat) => { chat.closed = true; chat.mg.cleanup(); };

// ---- reading a chat ----

const MEETING = "Ines: Morning. I'm Ines, I run the post room.";
const BACK = 'Ines: Back again?';
const ELSE = 'Ines: Something else?';
const lines = (chat) => chat.said.map(s => s.t);
const POST = /Who sorts/;
const BYE = /See you later/;
const LEAVE = /\(Leave/;
const FRANKING = /franking/;

/** A reopen that says `line` afresh, once, above some choices. */
function greets(chat, line) {
    assert.deepEqual(chat.said, [{ t: line, recap: false }]);
    assert.ok(chat.choices.length > 0, 'no empty chat');
    assert.deepEqual(chat.over, []);
}

/** A reopen after X: nothing new said, only the recap of the last ordinary line. */
function recaps(chat, line) {
    assert.deepEqual(chat.said, [{ t: line, recap: true }]);
    assert.ok(chat.choices.length > 0, 'no empty chat');
    assert.deepEqual(chat.over, []);
}

const usedUp = (chat) => assert.ok(!chat.choices.some(c => POST.test(c)), `used choice came back: ${chat.choices}`);
const vars = (chat) => chat.mg.inkEngine.story.variablesState;

async function goodbye(chat, re = BYE) {
    await pick(chat, re);
    assert.equal(chat.closed, true, 'the goodbye closes the chat');
    assert.deepEqual(chat.over, []);
}

const ines = (story = INES, config) => open('ines', story, config);

// ---- the nine cases, on the committed ink ----

test('1: goodbye, reopen', async () => {
    newGame();
    let c = await ines();
    await pick(c, POST);
    await goodbye(c);
    assert.equal(lines(c).at(-1), 'Ines: Mind the stairs.');
    c = await ines();
    greets(c, BACK);
    usedUp(c);
});

test('2: goodbye, reload, reopen', async () => {
    newGame();
    let c = await ines();
    await goodbye(c);
    reload();
    c = await ines();
    greets(c, BACK);
});

test('3: X at the choices, and X after a return line, with and without a reload', async () => {
    newGame();
    let c = await ines();
    closeX(c);
    c = await ines();
    recaps(c, MEETING);
    closeX(c);
    reload();
    c = await ines();
    recaps(c, MEETING);
    await goodbye(c);
    c = await ines();
    greets(c, BACK);
    closeX(c);
    c = await ines();
    recaps(c, BACK);
    closeX(c);
    reload();
    c = await ines();
    recaps(c, BACK);
});

test('4: wordless goodbye, reopen, and with a reload between', async () => {
    newGame();
    let c = await ines();
    await goodbye(c, LEAVE);
    assert.deepEqual(lines(c), [MEETING], 'the wordless goodbye says nothing');
    c = await ines();
    greets(c, BACK);
    await goodbye(c, LEAVE);
    assert.deepEqual(lines(c), [BACK]);
    reload();
    c = await ines();
    greets(c, ELSE);
});

test('5: goodbye twice running; goodbye, reopen, X, reopen', async () => {
    newGame();
    let c = await ines();
    await goodbye(c);
    c = await ines();
    greets(c, BACK);
    await goodbye(c);
    assert.deepEqual(lines(c), [BACK, 'Ines: Mind the stairs.']);
    c = await ines();
    greets(c, ELSE);
    closeX(c);
    c = await ines();
    recaps(c, ELSE);
});

test('6: a global changed while away: the new choice shows', async () => {
    for (const [bye, reloading] of [[BYE, false], [BYE, true], [LEAVE, false], [LEAVE, true], [null, false]]) {
        newGame();
        let c = await ines();
        if (bye) await goodbye(c, bye); else closeX(c);
        assert.ok(!c.choices.includes('Is that parcel for me?'));
        const sam = await open('sam', SAM);
        await pick(sam, /parcel/);
        closeX(sam);
        assert.equal(window.gameState.globalVariables.gb_parcel_ready, true);
        if (reloading) reload();
        c = await ines();
        assert.ok(c.choices.includes('Is that parcel for me?'), `${bye} reload=${reloading}: ${c.choices}`);
        if (bye) greets(c, BACK); else recaps(c, MEETING);
    }
});

test('7: the first-meeting line plays once only', async () => {
    newGame();
    const all = [];
    let c = await ines();
    all.push(...c.said);
    closeX(c);
    for (const step of [BYE, LEAVE, BYE]) {
        c = await ines();
        await goodbye(c, step);
        all.push(...c.said);
        reload();
    }
    c = await ines();
    all.push(...c.said);
    assert.deepEqual(all.filter(s => !s.recap && s.t === MEETING).length, 1);
});

test('8: a goodbye in a side topic', async () => {
    for (const [bye, reloading] of [[/leave you/, false], [/leave you/, true], [/Slip out/, false], [/Slip out/, true]]) {
        newGame();
        let c = await ines();
        await pick(c, FRANKING);
        await goodbye(c, bye);
        if (reloading) reload();
        c = await ines();
        greets(c, BACK);
        assert.ok(c.choices.includes('See you later.'), `back at the hub: ${c.choices}`);
    }
});

test('9: used-up choices stay used, counts keep counting, nothing is set twice', async () => {
    newGame();
    let c = await ines();
    await pick(c, POST);
    await pick(c, FRANKING);
    assert.equal(lines(c).at(-1), 'Ines: It jams if you feed it two at once.');
    await pick(c, /Back to/);
    await goodbye(c);
    for (const reloading of [false, true]) {
        if (reloading) reload();
        c = await ines();
        usedUp(c);
        assert.equal(vars(c).sorter_asked, 1);
        await pick(c, FRANKING);
        assert.equal(lines(c).at(-1), "Ines: Still jamming. I've asked for a new one.");
        await goodbye(c, /leave you/);
    }
    c = await ines();
    greets(c, BACK); // third visit back: the rotation {&Back again?|Something else?} has come round
    usedUp(c);
});

// ---- what the pattern is for, and why not the other two ----

test('control: a plain goodbye is shown again above the choices on reopen', async () => {
    newGame();
    let c = await open('sam', SAM);
    await goodbye(c, /Cheers/);
    c = await open('sam', SAM);
    recaps(c, 'Sam: No bother.');
});

const source = readFileSync(join(inkDir, 'ines.ink'), 'utf8');
const BLOCK = /\{\n- back == 2:\n[\s\S]*?- back == 1:\n {4}~ back = 2\n\}\n/;
const GREET = '{ back > 0:\n    ~ back = 0\n    Ines: {&Back again?|Something else?}\n}\n';

test('rejected (a), one flag read at the hub top: a wordless goodbye speaks the return line', async () => {
    assert.match(source, BLOCK);
    const a = compile(source.replace(BLOCK, GREET));
    newGame();
    const c = await ines(a);
    await goodbye(c, LEAVE);
    assert.deepEqual(lines(c), [MEETING, BACK]);
});

// (b) does keep used-up choices: inkjs has no state.hasEnded, so an ended story is saved whole.
// What rules it out is a person who is not restarted on a re-talk.
test('rejected (b), goodbye ends the story: a restartOnRetalk:false person has no choices left', async () => {
    const moved = source.replace(BLOCK, '')
        .replace(/(#exit_conversation\n +)-> hub/g, '$1-> DONE')
        .replace('}\n-> hub\n', `}\n${GREET}-> hub\n`);
    assert.equal(moved.match(/^ +-> DONE$/gm).length, 4);
    assert.ok(moved.includes(GREET));
    const b = compile(moved);
    const once = { restartOnRetalk: false };
    newGame();
    let c = await ines(b);
    await pick(c, POST);
    await goodbye(c);
    c = await ines(b);
    greets(c, BACK);
    usedUp(c);
    newGame();
    c = await ines(b, once);
    await goodbye(c);
    c = await ines(b, once);
    assert.equal(c.over.length, 1, 'the end message');
    assert.deepEqual(c.choices, []);
    // The picked pattern, same person setting
    newGame();
    c = await ines(INES, once);
    await goodbye(c);
    c = await ines(INES, once);
    greets(c, BACK);
});
