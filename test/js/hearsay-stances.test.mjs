// Hearsay deal (HEARSAY_DEAL.md Session 4): a dealt card's stance is an ink-local VAR that
// hearsay-stances.js writes from GET /ink, with `hearsay_dealt`, before the first line.
// Drives the REAL module, InkEngine, state manager and PersonChatMinigame on compiled ink.
// Run with: node test/js/hearsay-stances.test.mjs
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
const { default: InkEngine, storyHashOf, hearsayFieldsOf } = await imp('systems/ink/ink-engine.js');
const { default: manager } = await imp('systems/npc-conversation-state.js');
const hearsay = await imp('systems/hearsay-stances.js');
const { ensureHearsayStances, hearsayVariablesFor, _resetHearsayStancesForTest } = hearsay;

const VAR = 'lodge_hs_mark_test_card';
const MARK = 'She said the marked thing.';
const CLEAN = 'She said the clean thing.';
const NONE = 'Nothing to tell you yet.';
const SOURCE = `VAR hearsay_dealt = false
VAR ${VAR} = false
VAR met = false
-> start
=== start ===
~ met = true
{ not hearsay_dealt:
    Dana: ${NONE}
- else:
    { ${VAR}:
        Dana: ${MARK}
    - else:
        Dana: ${CLEAN}
    }
}
+ [Bye.]
    -> DONE
`;
const PLAIN_SOURCE = 'VAR met = false\n-> start\n=== start ===\n~ met = true\nDana: Hello.\n+ [Bye.]\n    -> DONE\n';

function compile(source) {
    const dir = mkdtempSync(join(tmpdir(), 'hearsay-stances-'));
    writeFileSync(join(dir, 's.ink'), source);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(dir, 's.json'), join(dir, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(dir, 's.json'), 'utf8').replace(/^\uFEFF/, ''));
}

const BASE = compile(SOURCE);
const PLAIN = compile(PLAIN_SOURCE);
const metJson = (mark) => ({ ...BASE, hearsayStances: { [VAR]: mark } });
const pendingJson = () => ({ ...BASE, hearsayPending: true });

const calls = [];
let answer = null; // () => Promise<response>
const okResponse = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
globalThis.fetch = window.fetch = (url, opts) => { calls.push({ url, opts }); return answer(); };

function world() {
    calls.length = 0;
    answer = () => { throw new Error('no fetch expected'); };
    _resetHearsayStancesForTest();
    window.gameState = { globalVariables: {} };
    window.gameScenario = { globalVariables: {} };
    window.breakEscapeConfig = { gameId: 7 };
    window.eventDispatcher = { emit: () => {}, on: () => () => {}, off: () => {} };
    window.currentConversationNPCId = null;
    window.NPCGameBridge = {};
    window.npcConversationStateManager = manager;
    manager.declaredGlobalNames = null;
}

function load(json) {
    const engine = new InkEngine('dana');
    engine.loadStory(json);
    return engine.story;
}

const firstLine = (story) => story.Continue().trim();

// ── hashing and fields ──
test('storyHashOf ignores hearsayStances and hearsayPending, as objects and strings', () => {
    const bare = storyHashOf(BASE);
    assert.match(bare, /^[0-9a-f]{14}$/);
    for (const json of [metJson(true), metJson(false), pendingJson()]) {
        assert.equal(storyHashOf(json), bare);
        assert.equal(storyHashOf(JSON.stringify(json)), bare);
    }
    assert.notEqual(storyHashOf(PLAIN), bare);
});

test('hearsayFieldsOf reads stances or pending, and nothing from a plain story', () => {
    assert.deepEqual(hearsayFieldsOf(metJson(true)), { stances: { [VAR]: true }, pending: false });
    assert.deepEqual(hearsayFieldsOf(JSON.stringify(pendingJson())), { stances: null, pending: true });
    assert.deepEqual(hearsayFieldsOf(PLAIN), { stances: null, pending: false });
    assert.deepEqual(hearsayFieldsOf(JSON.stringify(PLAIN)), { stances: null, pending: false });
    assert.deepEqual(hearsayFieldsOf('not json "hearsay'), { stances: null, pending: false });
});

// ── the writer ──
for (const [mark, line] of [[true, MARK], [false, CLEAN]]) {
    test(`writer: a met story with stance ${mark} speaks that branch`, () => {
        world();
        const story = load(metJson(mark));
        assert.deepEqual(hearsayVariablesFor({ npcId: 'dana', story }), { [VAR]: mark, hearsay_dealt: true });
        assert.equal(manager.applyEngineVariables('dana', story), 2);
        assert.equal(firstLine(story), `Dana: ${line}`);
    });
}

test('writer: a pending story gets the fallback', () => {
    world();
    const story = load(pendingJson());
    assert.deepEqual(hearsayVariablesFor({ npcId: 'dana', story }), { hearsay_dealt: false });
    story.variablesState.hearsay_dealt = true; // a value left by a restore
    manager.applyEngineVariables('dana', story);
    assert.equal(story.variablesState.hearsay_dealt, false);
    assert.equal(firstLine(story), `Dana: ${NONE}`);
});

test('writer: a story with neither field gets no writes (other missions)', () => {
    world();
    for (const json of [PLAIN, BASE]) {
        const story = load(json);
        assert.equal(hearsayVariablesFor({ npcId: 'dana', story }), null);
        assert.equal(manager.applyEngineVariables('dana', story), 0);
    }
});

test('writer: malformed names and non-boolean stances are dropped', () => {
    world();
    const story = load({ ...BASE, hearsayStances: { [VAR]: 'yes', 'bad name': true, hearsay_dealt: false } });
    assert.equal(hearsayVariablesFor({ npcId: 'dana', story }), null);
});

// ── the re-fetch ──
test('ensure: a pending story fetches GET /ink once and learns the stances', async () => {
    world();
    const story = load(pendingJson());
    answer = () => okResponse(metJson(true));
    assert.equal(await ensureHearsayStances('dana', story), true);
    assert.deepEqual(calls.map(c => c.url), ['/break_escape/games/7/ink?npc=dana']);
    assert.equal(story.__beHearsayPending, false);
    assert.deepEqual(story.__beHearsay, { [VAR]: true });
    manager.applyEngineVariables('dana', story);
    assert.equal(firstLine(story), `Dana: ${MARK}`);
});

test('ensure: a story that is not pending never fetches', async () => {
    world();
    assert.equal(await ensureHearsayStances('dana', load(PLAIN)), false);
    assert.equal(await ensureHearsayStances('dana', load(metJson(false))), true);
    assert.equal(calls.length, 0);
});

for (const [name, fail] of [
    ['rejects', () => Promise.reject(new Error('offline'))],
    ['answers not ok', () => Promise.resolve({ ok: false, json: () => Promise.resolve(metJson(true)) })],
    ['is still pending', () => okResponse(pendingJson())]
]) {
    test(`ensure: a fetch that ${name} leaves the fallback, after one request`, async () => {
        world();
        const story = load(pendingJson());
        answer = fail;
        assert.equal(await ensureHearsayStances('dana', story), false);
        assert.equal(calls.length, 1);
        assert.equal(story.__beHearsayPending, true);
        manager.applyEngineVariables('dana', story);
        assert.equal(firstLine(story), `Dana: ${NONE}`);
    });
}

// R2: the fallback talk is not the end. The next talk loads the same pending JSON, nothing was learned, so it fetches
// again; this time the answer comes and the first line is the stance branch.
for (const [name, fail, opts] of [
    ['failed', () => Promise.reject(new Error('offline')), {}],
    ['timed out', () => new Promise(() => {}), { timeoutMs: 50 }]
]) {
    test(`ensure: the next talk after a ${name} fetch fetches again and recovers the stances`, async () => {
        world();
        const json = pendingJson();
        answer = fail;
        assert.equal(await ensureHearsayStances('dana', load(json), opts), false);
        answer = () => okResponse(metJson(true));
        const next = load(json);
        assert.equal(await ensureHearsayStances('dana', next), true);
        assert.equal(calls.length, 2, 'one more request on the next talk');
        manager.applyEngineVariables('dana', next);
        assert.equal(firstLine(next), `Dana: ${MARK}`);
    });
}

test('ensure: a fetch that never resolves returns at the timeout and is aborted', async () => {
    world();
    const story = load(pendingJson());
    answer = () => new Promise(() => {});
    const started = Date.now();
    assert.equal(await ensureHearsayStances('dana', story, { timeoutMs: 50 }), false);
    assert.ok(Date.now() - started < 2000);
    assert.equal(calls[0].opts.signal.aborted, true);
    assert.equal(story.__beHearsayPending, true);
});

test('ensure: the same cached pending JSON uses the learned stances with no second fetch', async () => {
    world();
    const json = pendingJson();
    answer = () => okResponse(metJson(true));
    await ensureHearsayStances('dana', load(json));
    const again = load(json);
    assert.equal(await ensureHearsayStances('dana', again), true);
    assert.equal(calls.length, 1);
    manager.applyEngineVariables('dana', again);
    assert.equal(firstLine(again), `Dana: ${MARK}`);
    assert.equal(json.hearsayStances, undefined, 'the cached JSON is not changed');
});

// ── never exported ──
test('hearsay_dealt and the stance names are never exported or recorded', () => {
    world();
    manager.conversationStates.clear();
    const story = load(metJson(true));
    manager.applyEngineVariables('dana', story);
    firstLine(story);
    manager.recordInkVariables('dana', story);
    assert.deepEqual(manager.getNPCState('dana').variables, { met: true });
    manager.saveNPCState('dana', story);
    assert.deepEqual(manager.exportNpcInkVariables().dana, { met: true });
    manager.conversationStates.clear();
});

// ── through the real person chat ──
function chat(json, { startKnot } = {}) {
    const npc = { id: 'dana', currentKnot: 'start', storyJSON: json };
    const shown = [];
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        npcId: 'dana', npc, params: {}, startKnot, characters: {}, gameState: { isActive: true },
        inkEngine: new InkEngine('dana'),
        npcManager: { getNPC: () => npc, getConversationHistory: () => [] },
        ui: { hideChoices: () => {}, showChoices: () => {}, showDialogue: (t) => shown.push(t) },
        displayAccumulatedDialogue: (r) => shown.push(r.text),
        showConversationOverMessage: () => {},
        endConversation: () => {},
        showError: (m) => { throw new Error(m); }
    });
    return { mg, text: () => shown.join('\n') };
}

for (const [name, opts] of [['first talk', {}], ['event talk with a startKnot', { startKnot: 'start' }]]) {
    test(`person chat, ${name}: a pending story fetches before the first line`, async () => {
        world();
        manager.clearNPCState('dana');
        answer = () => okResponse(metJson(true));
        const c = chat(pendingJson(), opts);
        await c.mg.startConversation();
        assert.equal(calls.length, 1);
        assert.match(c.text(), new RegExp(MARK));
        assert.doesNotMatch(c.text(), new RegExp(`${CLEAN}|${NONE}`));
    });

    test(`person chat, ${name}: a met story speaks its stance with no extra fetch`, async () => {
        world();
        manager.clearNPCState('dana');
        const c = chat(metJson(false), opts);
        await c.mg.startConversation();
        assert.equal(calls.length, 0);
        assert.match(c.text(), new RegExp(CLEAN));
    });
}

test('person chat: _rebuildStory on a cached pending JSON keeps the learned stances', async () => {
    world();
    manager.clearNPCState('dana');
    answer = () => okResponse(metJson(true));
    const c = chat(pendingJson());
    await c.mg.startConversation();
    await c.mg._rebuildStory();
    const story = c.mg.inkEngine.story;
    manager.applyEngineVariables('dana', story);
    assert.equal(story.variablesState.hearsay_dealt, true);
    assert.equal(story.variablesState[VAR], true);
    assert.equal(calls.length, 1);
});

test('person chat: a fetch that hangs still shows the fallback line', async () => {
    world();
    manager.clearNPCState('dana');
    answer = () => new Promise(() => {});
    const c = chat(pendingJson());
    await c.mg.startConversation(); // waits out HEARSAY_REFETCH_TIMEOUT_MS
    assert.match(c.text(), new RegExp(NONE));
});
