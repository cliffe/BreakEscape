// The ending stand-down on the REAL paths (REVIEW_R1 B1, M1, m1, t3): each path that goes ahead
// with no question commits through the one shared helper (ending-check.js commitIfNoQuestion),
// a swing in flight and an area attack do not hurt the player after a commit, a hostile stops
// chasing, and a refused conclusion clears the commit. Real modules, driven through their own
// functions; nothing is matched as source text.
// Run with: bin/test-js test/js/ending-standdown-paths.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
if (!process.env.SD_DEBUG) ['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };
window.breakEscapeConfig = {};
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
// Phaser stub: the real maths the modules use, and any other constant (constants.js reads Phaser.Scale.NONE etc.)
const phaserMath = {
    Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) },
    Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) },
    RadToDeg: (r) => r * 180 / Math.PI
};
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });

const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(),
    construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function AudioContext() { return anything(); };
globalThis.Audio = window.Audio = globalThis.AudioContext;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const E = await imp('systems/ending-check.js');
const G = await imp('systems/npc-attack-guard.js');
const { NPCAreaAttacks, defaultAreaDeps, normaliseAreaAttack } = await imp('systems/npc-area-attack.js');
const { NPCCombat } = await imp('systems/npc-combat.js');
const { NPCBehavior } = await imp('systems/npc-behavior.js');
const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');

// npc-manager.js through a temp copy, as npc-manager-triggers.test.mjs does (relative imports)
const sys = join(js, 'systems');
const dir = mkdtempSync(join(tmpdir(), 'standdown-paths-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'), readFileSync(join(sys, 'npc-manager.js'), 'utf8')
    .replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'").replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const openManager = (ids) => ({ aims: [{ status: 'active', tasks: ids.map((id) => ({ taskId: id, title: id, optional: true, status: 'active' })) }] });
const committed = () => window.gameState.globalVariables.__ending_committed;
const noPause = { framework: { currentMinigame: null } };

test.beforeEach(() => {
    E._resetEndingCheck();
    window.breakEscapeConfig = {};
    window.gameState = { globalVariables: {} };
    window.objectivesManager = openManager([]);   // nothing optional open: no question
    window.playerHealth = null; window.player = null; window.npcHostileSystem = null;
    window.MinigameFramework = null;
});

// ---- B1: the no-question paths commit ----

test('person chat: an ending_check choice with nothing open commits before ink moves', () => {
    const chat = Object.create(PersonChatMinigame.prototype);
    chat.lastResult = { choices: [{ text: 'Start the debrief', tags: ['ending_check'] }] };
    assert.equal(chat._askEndingBeforeChoice(0), false, 'no question: the click goes on');
    assert.equal(committed(), 'choice');
    assert.equal(G.endingStoodDown(), true);
});

test('person chat: a choice without the tag commits nothing; with a question open it asks and commits nothing yet', () => {
    const chat = Object.create(PersonChatMinigame.prototype);
    chat.lastResult = { choices: [{ text: 'Chat', tags: [] }, { text: 'Debrief', tags: ['ending_check'] }] };
    assert.equal(chat._askEndingBeforeChoice(0), false);
    assert.equal(committed(), undefined);
    window.objectivesManager = openManager(['opt1']);
    assert.equal(chat._askEndingBeforeChoice(1), true, 'the question is up');
    assert.equal(committed(), undefined, 'the warning showing is not a commitment');
    document.getElementById(E.ENDING_CHECK_ID)?.querySelector('#ending-check-keep')?.click();
});

test('mapping: an endingCheck mapping with nothing open commits; one without the flag does not', async () => {
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('closer', { id: 'closer', npcType: 'person', currentKnot: 'start' });
    const run = async (config, pattern) => {
        try { await m._handleEventMapping('closer', pattern, { handlerIndex: 0, ...config }, {}); } catch (e) { /* what runs after the commit is not under test */ }
    };
    await run({ conversationMode: 'person-chat' }, 'plain_event');
    assert.equal(committed(), undefined, 'no endingCheck flag: nothing committed');
    await run({ endingCheck: true, conversationMode: 'person-chat' }, 'conversation_closed:closer');
    assert.equal(committed(), 'mapping');
});

test('the shared helper: commits only when no answer is needed', () => {
    window.objectivesManager = openManager(['opt1']);
    assert.equal(E.commitIfNoQuestion('x'), false);
    assert.equal(committed(), undefined);
    window.objectivesManager = openManager([]);
    assert.equal(E.commitIfNoQuestion('x'), true);
    assert.equal(committed(), 'x');
    assert.equal(window.endingCheck.commitIfNoQuestion, E.commitIfNoQuestion);
});

test('commit asks for a sync (the OS may kill the tab)', () => {
    let asked = 0;
    window.stateSync = { requestSoon: () => { asked++; } };
    E.commitEnding('t');
    assert.equal(asked, 1);
    delete window.stateSync;
});

// ---- M1: a swing in flight, an area attack, pursuit ----

test('a swing in flight does not damage the player after a commit (real applyAttackDamage)', () => {
    const dmg = [];
    window.player = { x: 100, y: 100 };
    window.playerHealth = { damage: (n) => dmg.push(n), isKO: () => false, getHP: () => 50, getMaxHP: () => 100 };
    const combat = new NPCCombat({});
    combat.endAttack = () => {};
    const sprite = { x: 110, y: 100 };
    const state = { attackRange: 80, attackDamage: 7 };
    combat.applyAttackDamage('fight_guard', sprite, state);
    assert.deepEqual(dmg, [7], 'control: the swing lands before the commit');
    E.commitEnding('choice');
    combat.applyAttackDamage('fight_guard', sprite, state);
    assert.deepEqual(dmg, [7], 'no damage after the commit');
});

test('an area attack winding up does not land after a commit (real default strikeAllowed)', () => {
    const log = [];
    const timers = [];
    const base = defaultAreaDeps({});
    const deps = {
        ...base,
        now: () => 0, delay: (ms, fn) => { timers.push(fn); return { cancel() {} }; },
        playerFeet: () => ({ x: 0, y: 0 }), reaches: () => true, npcAble: () => true, meleeBusy: () => false,
        holdNpc() {}, releaseNpc() {}, getGlobal: () => undefined, clearGlobal() {},
        hitPlayer: (id, c, amount) => log.push(['hit', amount]), emit() {}, sound() {}, toast() {},
        view: { tell() {}, impact() {}, clear() {} }, reducedMotion: () => false
    };
    const areas = new NPCAreaAttacks(deps);
    const sprite = { x: 0, y: 0, active: true, getCenter: () => ({ x: 0, y: 0 }) };
    const spec = areas.specFor({ radius: 3, windUpMs: 500, damage: 5 });
    assert.ok(spec, 'a usable area spec');
    // control: no commit, the wave lands
    areas.windUp('g', sprite, spec, { x: 0, y: 0 }, 1);
    assert.notEqual(areas.land('g', sprite, spec), 'cancelled', 'control: lands when not committed');
    // committed mid wind-up
    areas.windUp('g', sprite, spec, { x: 0, y: 0 }, 1);
    E.commitEnding('choice');
    log.length = 0;
    assert.equal(areas.land('g', sprite, spec), 'cancelled');
    assert.deepEqual(log, [], 'no hit');
    assert.equal(areas.tryStart('g', sprite, { radius: 3, windUpMs: 500, damage: 5 }), false, 'and no new wave starts');
});

function hostileBehavior() {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'fight_guard';
    b.sprite = {};
    b.config = {
        hostile: { aggroDistanceSq: 400 * 400, leash: false },
        personalSpace: { enabled: false }, facePlayer: false, patrol: { enabled: false },
        awareness: {}, _isStatic: false
    };
    b.npcBodyPos = () => ({ x: 0, y: 0 });
    b._isStaticSprite = () => false;
    b._chasePost = () => ({ x: 0, y: 0 });
    b._releaseChaseAnchor = () => {};
    b.canSeePlayerToFace = () => true;
    return b;
}

test('determineState: a hostile in aggro range chases before the commit and stops after', () => {
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
    window.currentPlayerRoom = 'lobby';
    const b = hostileBehavior();
    assert.equal(b.determineState({ x: 32, y: 0 }), 'chase', 'control');
    E.commitEnding('choice');
    assert.notEqual(b.determineState({ x: 32, y: 0 }), 'chase');
    // still hostile in the hostile system: nothing else about it changed
    assert.equal(window.npcHostileSystem.isNPCHostile('fight_guard'), true);
});

// ---- m1: a commit that was not the end is cleared ----

test('uncommit clears the global, asks for a sync and leaves a concluded game alone', () => {
    let asked = 0;
    window.stateSync = { requestSoon: () => { asked++; } };
    E.commitEnding('credits');
    assert.equal(G.endingStoodDown(), true);
    assert.equal(window.endingCheck.uncommit('conclusion-refused'), true);
    assert.equal(committed(), undefined);
    assert.equal(G.endingStoodDown(), false);
    assert.ok(asked >= 2, 'the clear is saved too');
    // hostiles attack again
    assert.equal(G.playerCanBeAttacked({ playerHealth: { isKO: () => false } }), true);
    // a game concluded on the server is never uncommitted
    E.commitEnding('credits');
    window.breakEscapeConfig = { missionConcludedAt: '2026-12-07' };
    assert.equal(window.endingCheck.uncommit('x'), false);
    assert.equal(committed(), 'credits');
    delete window.stateSync;
});

// ---- t3: sight challenge ----

test('a sight challenge fires in plain view, and not once the ending is committed', async () => {
    const { SightChallengeWatcher } = await imp('systems/npc-sight-challenge.js');
    const emitted = [];
    const guard = { id: 'guard', npcType: 'person', roomId: 'lobby', x: 0, y: 0, facingDirection: 0,
        los: { enabled: true, range: 100, angle: 90, challengeOnSight: true } };
    window.npcManager = { npcs: new Map([['guard', guard]]), eventDispatcher: { emit: (n) => emitted.push(n) } };
    window.currentPlayerRoom = 'lobby';
    window.player = { x: 500, y: 0 };
    window.MinigameFramework = { currentMinigame: null };
    const watcher = new SightChallengeWatcher();
    watcher.update(1000, { force: true });
    window.player = { x: 50, y: 0 };
    assert.deepEqual(watcher.update(2000, { force: true }), ['guard'], 'control: it fires');
    watcher.reset();
    window.player = { x: 500, y: 0 };
    watcher.update(3000, { force: true });
    E.commitEnding('choice');
    window.player = { x: 50, y: 0 };
    assert.deepEqual(watcher.update(4000, { force: true }), [], 'committed: no challenge');
});

// ---- REVIEW_R2 M2: the mapping's negative cases, the uncommit guards, the person-chat entry point ----

test('mapping: a false condition, an already-fired once handler and a held ending do not commit', async () => {
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('closer', { id: 'closer', npcType: 'person', currentKnot: 'start' });
    const run = async (config, data = {}) => {
        try { await m._handleEventMapping('closer', 'conversation_closed:closer', { handlerIndex: 0, endingCheck: true, conversationMode: 'person-chat', ...config }, data); } catch (e) { /* after the commit is not under test */ }
    };
    await run({ condition: 'value === true' }, { value: false });
    assert.equal(committed(), undefined, 'condition false: the debrief does not open, so nothing is committed');
    m.triggeredEvents.set('closer:conversation_closed:closer:0', { count: 1, lastTime: 0 });
    await run({ once: true });
    assert.equal(committed(), undefined, 'a once-only handler that already fired does not commit');
    const realHeld = window.endingCheck.hasHeld;
    window.endingCheck.hasHeld = () => true;
    await run({ handlerIndex: 1 });
    window.endingCheck.hasHeld = realHeld;
    assert.equal(committed(), undefined, 'an ending held on Keep going: the sibling mapping does not commit');
    await run({ handlerIndex: 2 });
    assert.equal(committed(), 'mapping', 'control: the same mapping with none of those commits');
});

test('mapping: with an optional task open it asks first, and Keep going commits nothing', async () => {
    window.objectivesManager = openManager(['opt1']);
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('closer', { id: 'closer', npcType: 'person', currentKnot: 'start' });
    try { await m._handleEventMapping('closer', 'conversation_closed:closer', { handlerIndex: 0, endingCheck: true, conversationMode: 'person-chat' }, {}); } catch (e) { /* ignore */ }
    assert.ok(document.getElementById(E.ENDING_CHECK_ID), 'the question is up');
    assert.equal(committed(), undefined, 'the warning showing is not a commitment');
    document.getElementById('ending-check-keep').click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(committed(), undefined, 'Keep going commits nothing');
});

test('person chat: handleChoice commits through the real entry point, not only the helper (R2 t2)', () => {
    const chat = Object.create(PersonChatMinigame.prototype);
    chat.lastResult = { choices: [{ text: 'Start the debrief', tags: ['ending_check'] }] };
    chat.conversation = { makeChoice: () => { throw new Error('stop after the commit'); } };
    chat.ui = { hideChoices() {}, disableChoices() {} };
    try { chat.handleChoice(0); } catch (e) { /* the ink step is not under test */ }
    assert.equal(committed(), 'choice');
});

test('uncommit never clears a commit once the conclusion was handled this session (R2 t1)', () => {
    E.commitEnding('aim');
    window.objectivesManager = { _conclusionHandled: true, aims: [] };
    assert.equal(window.endingCheck.uncommit('late-refusal'), false);
    assert.equal(committed(), 'aim');
    window.objectivesManager = openManager([]);
    E.commitEnding('x');            // idempotent: still 'aim'
    delete window.gameState.globalVariables.__ending_committed;
    E.commitEnding('concluded');
    assert.equal(window.endingCheck.uncommit('late-refusal'), false, 'a "concluded" commit is final');
    assert.equal(committed(), 'concluded');
});
