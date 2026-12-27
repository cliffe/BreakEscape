// lockpick_used_in_view gate shared by the direct pick path and "Switch to Lockpicking"
// in the key minigame (m02 DESIGN_REVIEW finding 1: a player holding any key skipped it).
// Run with: node --test test/js/lockpick-catch.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lockpick-catch-test-'));
const copy = (src, out, rewrites = []) => {
    let code = readFileSync(join(js, src), 'utf8');
    for (const [a, b] of rewrites) code = code.replace(a, b);
    writeFileSync(join(dir, out), code);
    return pathToFileURL(join(dir, out)).href;
};
copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('utils/parse-literal.js', 'parse-literal.mjs');
const npcManagerUrl = copy('systems/npc-manager.js', 'npc-manager.mjs', [
    ["'../utils/parse-literal.js'", "'./parse-literal.mjs'"],
    ["'./npc-los.js'", "'./npc-los.mjs'"],
    ["'./talk-busy.js'", "'./talk-busy.mjs'"],
    ["'./timed-text-hold.js'", "'./timed-text-hold.mjs'"],
    ["'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"],
]);
copy('utils/key-cut-calculator.js', 'key-cut-calculator.mjs');
const catchUrl = copy('systems/lockpick-catch.js', 'lockpick-catch.mjs', [["'../utils/key-cut-calculator.js'", "'./key-cut-calculator.mjs'"]]);
const toolUrl = copy('minigames/lockpicking/tool-manager.js', 'tool-manager.mjs');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { getElementById: () => null };
const { default: NPCManager } = await import(npcManagerUrl);
const { catchLockpickInView } = await import(catchUrl);
const { ToolManager } = await import(toolUrl);

function makeDispatcher() {
    const emitted = [];
    const listeners = new Map();
    return {
        emitted,
        on(name, fn) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); },
        off(name, fn) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== fn)); },
        emit(name, data) {
            emitted.push({ name, data });
            for (const fn of listeners.get(name) || []) fn(data);
        },
    };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function afterHintWait() { await wait(1100); }

// A guard who sees the whole room (LOS disabled = sees everything) and catches picks.
function setup({ guardRoom = 'checkpoint' } = {}) {
    const dispatcher = makeDispatcher();
    const m = new NPCManager(dispatcher, null);
    m.npcs.set('guard', {
        id: 'guard', npcType: 'person', roomId: guardRoom, x: 0, y: 0,
        los: { enabled: false },
        eventMappings: [{ eventPattern: 'lockpick_used_in_view', conversationMode: 'person-chat', targetKnot: 'caught' }],
    });
    window.npcManager = m;
    window.eventDispatcher = dispatcher;
    window.player = { x: 10, y: 10 };
    return dispatcher;
}
const door = { doorProperties: { roomId: 'checkpoint', connectedRoom: 'office' } };

test('a watching guard catches the pick: event emitted once, beforeEmit runs first', () => {
    const d = setup();
    const order = [];
    const npc = catchLockpickInView(door, { beforeEmit: () => order.push(`close:${d.emitted.length}`) });
    assert.equal(npc?.id, 'guard');
    assert.deepEqual(order, ['close:0']);
    assert.equal(d.emitted.length, 1);
    assert.equal(d.emitted[0].name, 'lockpick_used_in_view');
    assert.equal(d.emitted[0].data.npcId, 'guard');
    assert.equal(d.emitted[0].data.roomId, 'checkpoint');
    assert.equal(d.emitted[0].data.lockable, door);
});

test('nobody watching in the room: no event, pick goes ahead', () => {
    const d = setup({ guardRoom: 'elsewhere' });
    let closed = false;
    assert.equal(catchLockpickInView(door, { beforeEmit: () => { closed = true; } }), null);
    assert.equal(closed, false);
    assert.equal(d.emitted.length, 0);
});

function keyModeParent(gate, highlightBindingOrder = true) {
    const feedback = [];
    return {
        feedback,
        highlightBindingOrder,   // the real minigame always sets this
        params: { beforeSwitchToPickMode: gate },
        keyMode: true, keySelectionMode: true,
        lockConfig: { resetPinsToOriginalPositions() {} },
        keyInsertion: { updateFeedback: (t) => feedback.push(t) },
    };
}

test('"Switch to Lockpicking" stays in key mode when the gate catches the player', () => {
    const parent = keyModeParent(() => true);
    new ToolManager(parent).switchToPickMode();
    assert.equal(parent.keyMode, true);
    assert.equal(parent.feedback.length, 0);
});

test('"Switch to Lockpicking" switches as before when nobody is watching, or with no gate', () => {
    for (const gate of [() => false, undefined]) {
        const parent = keyModeParent(gate);
        new ToolManager(parent).switchToPickMode();
        assert.equal(parent.keyMode, false);
        assert.match(parent.feedback[0], /^Lockpicking: apply tension/);
    }
});

test('with no binding highlight ("feel" locks) the switch says how to find the pin instead', () => {
    const parent = keyModeParent(undefined, false);
    new ToolManager(parent).switchToPickMode();
    assert.equal(parent.keyMode, false);
    assert.match(parent.feedback[0], /The binding pin stays up/);
});

// m02 game 1417: one click reached the door twice, 2 ms apart. The first call
// caught the player; the second found Val's mapping on cooldown and let the pick
// through, so the lockpick opened under the catch scene.
test('a second attempt on the same lock straight after a catch is still blocked, with no second event', () => {
    const d = setup();
    const lock = { doorProperties: { roomId: 'checkpoint', connectedRoom: 'office' } };
    assert.equal(catchLockpickInView(lock)?.id, 'guard');
    assert.equal(catchLockpickInView(lock)?.id, 'guard');
    assert.equal(d.emitted.length, 1);
    // A different lock is a fresh decision
    assert.equal(catchLockpickInView({ doorProperties: { roomId: 'checkpoint', connectedRoom: 'store' } })?.id, 'guard');
    assert.equal(d.emitted.length, 2);
});

test('the hold does not outlive its catcher: a new NPC set-up decides afresh', () => {
    setup();
    const lock = { doorProperties: { roomId: 'checkpoint', connectedRoom: 'office' } };
    assert.equal(catchLockpickInView(lock)?.id, 'guard');
    const d = setup({ guardRoom: 'elsewhere' });
    assert.equal(catchLockpickInView(lock), null);
    assert.equal(d.emitted.length, 0);
});

// First-catch hint (eh_lodge proxy-log routes fix 5): the first stopped pick of a game
// says once, in plain narrator text, that someone is watching and to wait. No answer.
test('first catch shows one narrator hint; a second catch is silent', async () => {
    const { resetCatchHint, CATCH_HINT } = await import(catchUrl);
    resetCatchHint();
    const shown = [];
    window.gameAlert = (...args) => shown.push(args);
    setup();
    const a = { scenarioData: { id: 'bag_a' }, roomId: 'checkpoint' };
    const b = { scenarioData: { id: 'bag_b' }, roomId: 'checkpoint' };
    assert.equal(catchLockpickInView(a)?.id, 'guard');
    await afterHintWait();
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], CATCH_HINT);
    assert.match(CATCH_HINT, /watching/i);
    assert.match(CATCH_HINT, /look away/i);
    assert.equal(catchLockpickInView(b)?.id, 'guard');
    await afterHintWait();
    assert.equal(shown.length, 1);
    delete window.gameAlert;
});

// Scenario field catchHint: absent = the generic line once; false = no toast; string = that text once.
async function catchTwice(scenario) {
    const { resetCatchHint } = await import(catchUrl);
    resetCatchHint();
    const shown = [];
    window.gameAlert = (...args) => shown.push(args);
    window.gameScenario = scenario;
    setup();
    const a = { scenarioData: { id: 'bag_a' }, roomId: 'checkpoint' };
    const b = { scenarioData: { id: 'bag_b' }, roomId: 'checkpoint' };
    assert.equal(catchLockpickInView(a)?.id, 'guard');
    assert.equal(catchLockpickInView(b)?.id, 'guard');
    await afterHintWait();
    delete window.gameAlert;
    delete window.gameScenario;
    return shown;
}

test('catchHint absent: the generic line, once', async () => {
    const { CATCH_HINT } = await import(catchUrl);
    const shown = await catchTwice({});
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], CATCH_HINT);
});

test('catchHint false: no toast at all', async () => {
    const shown = await catchTwice({ catchHint: false });
    assert.equal(shown.length, 0);
});

test('catchHint string: that text replaces the line, once, as plain text', async () => {
    const { CATCH_HINT } = await import(catchUrl);
    const custom = 'The porter is looking <b>your way</b>.';
    const shown = await catchTwice({ catchHint: custom });
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], custom);
    assert.notEqual(shown[0][0], CATCH_HINT);
    assert.notEqual(shown[0][4]?.html, true);
});

test('catchHint of another type (true, empty string) falls back to the generic line', async () => {
    const { CATCH_HINT } = await import(catchUrl);
    for (const bad of [true, '', 5, null]) {
        const shown = await catchTwice({ catchHint: bad });
        assert.equal(shown.length, 1);
        assert.equal(shown[0][0], CATCH_HINT);
    }
});

test('no hint when nobody catches the pick, and the hint is not spent by it', async () => {
    const { resetCatchHint } = await import(catchUrl);
    resetCatchHint();
    const shown = [];
    window.gameAlert = (...args) => shown.push(args);
    setup({ guardRoom: 'elsewhere' });
    assert.equal(catchLockpickInView(door), null);
    assert.equal(shown.length, 0);
    setup();
    assert.equal(catchLockpickInView({ doorProperties: { roomId: 'checkpoint', connectedRoom: 'x' } })?.id, 'guard');
    await afterHintWait();
    assert.equal(shown.length, 1);
    delete window.gameAlert;
});

// m02 Gary: his catch is conditioned on which lock is picked (data.lockable.scenarioData.id).
test('a catch conditioned on the lock only fires for that lock; the other pick goes ahead', () => {
    const d = setup();
    window.npcManager.npcs.get('guard').eventMappings[0].condition = "data.lockable.scenarioData.id === 'it_filing_cabinet'";
    const itDoor = { doorProperties: { roomId: 'checkpoint', connectedRoom: 'it_department' } };
    assert.equal(catchLockpickInView(itDoor), null);
    assert.equal(d.emitted.length, 0);
    const cabinet = { scenarioData: { id: 'it_filing_cabinet' }, roomId: 'checkpoint' };
    assert.equal(catchLockpickInView(cabinet)?.id, 'guard');
    assert.equal(d.emitted.length, 1);
});

// m02 release-gate F1: Gary's catch fired after he had said "take the lot". His
// offer_cabinet knot now sets gary_cabinet_permission and the mapping excludes it.
// The condition is read from the scenario source so the test breaks if it is edited out.
{
    const root = join(here, '../..');
    const erb = readFileSync(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'), 'utf8');
    const condition = erb.match(/"targetKnot": "on_cabinet_picked",[\s\S]*?"condition": "([^"]+)"/)[1];
    const cabinet = { scenarioData: { id: 'it_filing_cabinet' }, roomId: 'checkpoint' };

    test('Gary cabinet catch: does not fire once he has given permission', () => {
        const d = setup();
        window.npcManager.npcs.get('guard').eventMappings[0].condition = condition;
        window.gameState.globalVariables = { accused_wrong_suspect: false, gary_cabinet_permission: true };
        assert.equal(catchLockpickInView(cabinet), null);
        assert.equal(d.emitted.length, 0);
    });

    test('Gary cabinet catch: still fires without permission', () => {
        const d = setup();
        window.npcManager.npcs.get('guard').eventMappings[0].condition = condition;
        window.gameState.globalVariables = { accused_wrong_suspect: false, gary_cabinet_permission: false };
        assert.equal(catchLockpickInView(cabinet)?.id, 'guard');
        assert.equal(d.emitted.length, 1);
    });

    test('Gary cabinet permission is declared as a global and set by offer_cabinet', () => {
        assert.match(erb, /"gary_cabinet_permission": false/);
        const ink = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_npc_gary_whitlock.ink'), 'utf8');
        const knot = ink.split('=== offer_cabinet ===')[1].split('=== hub ===')[0];
        assert.match(knot, /~ gary_cabinet_permission = true/);
        assert.ok(readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_npc_gary_whitlock.json'), 'utf8').includes('gary_cabinet_permission'));
    });
    // Real inkjs run. Closing the chat on "take the lot" must not lose the permission, so
    // the variable has to be true as soon as the first line of the offer is shown.
    test('Gary cabinet permission: already true on the first offer_cabinet line', async () => {
        const { createRequire } = await import('node:module');
        const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
        const json = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_npc_gary_whitlock.json'), 'utf8').replace(/^\uFEFF/, '');
        const story = new inkjs.Story(json);
        story.BindExternalFunction('player_name', () => 'Agent 0x00', false);
        assert.equal(story.variablesState.$('gary_cabinet_permission'), false);
        story.ChoosePathString('offer_cabinet');
        const first = story.Continue();
        assert.match(first, /One more thing\. Filing cabinet/);
        assert.equal(story.variablesState.$('gary_cabinet_permission'), true);
    });
}

test('catch hint waits while the catch chat is open, then shows on minigame_ended', async () => {
    const { resetCatchHint, CATCH_HINT } = await import(catchUrl);
    resetCatchHint();
    const shown = [];
    window.gameAlert = (...args) => shown.push(args);
    const d = setup();
    window.currentPlayerRoom = 'checkpoint';
    window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } };
    assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_chat' }, roomId: 'checkpoint' })?.id, 'guard');
    await afterHintWait();
    assert.equal(shown.length, 0, 'hint stays off the open catch chat');
    window.MinigameFramework = { currentMinigame: null };
    d.emit('minigame_ended', { conversationEnded: true });
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], CATCH_HINT);
    delete window.gameAlert;
    delete window.MinigameFramework;
    delete window.currentPlayerRoom;
});

test('catch hint is dropped if the player has left the room when the chat closes', async () => {
    const { resetCatchHint, CATCH_HINT } = await import(catchUrl);
    resetCatchHint();
    const shown = [];
    window.gameAlert = (...args) => shown.push(args);
    const d = setup();
    window.currentPlayerRoom = 'checkpoint';
    window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } };
    assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_left' }, roomId: 'checkpoint' })?.id, 'guard');
    window.currentPlayerRoom = 'reception_lobby';
    window.MinigameFramework = { currentMinigame: null };
    d.emit('minigame_ended', { conversationEnded: true });
    assert.equal(shown.length, 0);
    // Dropping for the room does not spend the once-per-game flag
    window.currentPlayerRoom = 'checkpoint';
    window.npcManager._scriptedCall = null;
    window.npcManager._scriptedCallQueue = [];
    window.npcManager._scriptedCallTimer = null;
    assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_left_again' }, roomId: 'checkpoint' })?.id, 'guard');
    window.MinigameFramework = { currentMinigame: null };
    window.npcManager._scriptedCall = null;
    window.npcManager._scriptedCallQueue = [];
    d.emit('minigame_ended', { conversationEnded: true });
    await afterHintWait();
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], CATCH_HINT);
    delete window.gameAlert;
    delete window.MinigameFramework;
    delete window.currentPlayerRoom;
});

test('catch hint stays down while a combat hold keeps the catch chat from opening', async () => {
    const { resetCatchHint, CATCH_HINT } = await import(catchUrl);
    resetCatchHint();
    const shown = [];
    window.gameAlert = (...args) => shown.push(args);
    const d = setup();
    window.currentPlayerRoom = 'checkpoint';
    assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_fight' }, roomId: 'checkpoint' })?.id, 'guard');
    window.playerInCombat = () => true;   // the fight starts before the chat opens (in a fight nobody catches a pick)
    await afterHintWait();
    assert.equal(shown.length, 0, 'hint waits out the combat hold');
    window.playerInCombat = () => false;
    window.npcManager._scriptedCall = null;
    window.npcManager._scriptedCallQueue = [];
    window.npcManager._scriptedCallTimer = null;
    d.emit('minigame_ended', { conversationEnded: true });
    await afterHintWait();
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], CATCH_HINT);
    delete window.gameAlert;
    delete window.playerInCombat;
    delete window.currentPlayerRoom;
});

test('in a fight a pick goes ahead: the catch chat would only be held, leaving a lock that does nothing', async () => {
    const { resetCatchHint } = await import(catchUrl);
    resetCatchHint();
    const d = setup();
    let caught = 0;
    d.on('lockpick_used_in_view', () => { caught += 1; });
    window.currentPlayerRoom = 'checkpoint';
    window.playerInCombat = () => true;
    assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_mid_fight' }, roomId: 'checkpoint' }), null);
    assert.equal(caught, 0);
    window.playerInCombat = () => false;
    assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_mid_fight' }, roomId: 'checkpoint' })?.id, 'guard');
    delete window.playerInCombat;
    delete window.currentPlayerRoom;
});

test('catch hint stays down while a VM hold keeps the catch chat from opening', async () => {
    const { resetCatchHint, CATCH_HINT } = await import(catchUrl);
    resetCatchHint();
    const shown = [];
    window.gameAlert = (...args) => shown.push(args);
    setup();
    window.currentPlayerRoom = 'checkpoint';
    window.isVmContextActive = () => true;
    assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_vm' }, roomId: 'checkpoint' })?.id, 'guard');
    await afterHintWait();
    assert.equal(shown.length, 0, 'hint waits out the VM hold');
    window.isVmContextActive = () => false;
    window.npcManager._scriptedCall = null;
    window.npcManager._scriptedCallQueue = [];
    window.npcManager._scriptedCallTimer = null;
    await afterHintWait();
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], CATCH_HINT);
    delete window.gameAlert;
    delete window.isVmContextActive;
    delete window.currentPlayerRoom;
});

test('catch hint gives up after 30 s of pending, without spending the once-per-game flag', async () => {
    const { resetCatchHint, CATCH_HINT, CATCH_HINT_GIVE_UP_MS } = await import(catchUrl);
    resetCatchHint();
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const shown = [];
        window.gameAlert = (...args) => shown.push(args);
        setup();
        window.currentPlayerRoom = 'checkpoint';
        assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_stuck' }, roomId: 'checkpoint' })?.id, 'guard');
        window.playerInCombat = () => true;   // the fight starts before the chat opens (in a fight nobody catches a pick)
        mock.timers.tick(CATCH_HINT_GIVE_UP_MS - 1);
        assert.equal(shown.length, 0, 'hint still waiting just before 30 s');
        mock.timers.tick(1);
        mock.timers.tick(500);
        assert.equal(shown.length, 0, 'stuck hold gives up without painting');
        window.playerInCombat = () => false;
        window.npcManager._scriptedCall = null;
        window.npcManager._scriptedCallQueue = [];
        window.npcManager._scriptedCallTimer = null;
        assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_stuck_later' }, roomId: 'checkpoint' })?.id, 'guard');
        mock.timers.tick(500);
        assert.equal(shown.length, 1, 'a later catch can still show the hint');
        assert.equal(shown[0][0], CATCH_HINT);
    } finally {
        mock.timers.reset();
        delete window.gameAlert;
        delete window.playerInCombat;
        delete window.currentPlayerRoom;
    }
});

test('two catches in a row paint the hint once', async () => {
    const { resetCatchHint, CATCH_HINT } = await import(catchUrl);
    resetCatchHint();
    const shown = [];
    window.gameAlert = (...args) => shown.push(args);
    setup();
    window.currentPlayerRoom = 'checkpoint';
    assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_one' }, roomId: 'checkpoint' })?.id, 'guard');
    assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_two' }, roomId: 'checkpoint' })?.id, 'guard');
    await afterHintWait();
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], CATCH_HINT);
    delete window.gameAlert;
    delete window.currentPlayerRoom;
});

test('a chat opening 500 ms after a catch holds the hint until it closes', async () => {
    const { resetCatchHint, CATCH_HINT } = await import(catchUrl);
    resetCatchHint();
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const shown = [];
        window.gameAlert = (...args) => shown.push(args);
        const d = setup();
        window.currentPlayerRoom = 'checkpoint';
        window.MinigameFramework = { currentMinigame: null };
        assert.equal(catchLockpickInView({ scenarioData: { id: 'bag_late_chat' }, roomId: 'checkpoint' })?.id, 'guard');
        mock.timers.tick(499);
        assert.equal(shown.length, 0, 'hint waits the scripted-call delay');
        window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } };
        mock.timers.tick(1);
        mock.timers.tick(500);
        assert.equal(shown.length, 0, 'hint stays off the chat that opened at 500 ms');
        window.MinigameFramework = { currentMinigame: null };
        d.emit('minigame_ended', { conversationEnded: true });
        assert.equal(shown.length, 1);
        assert.equal(shown[0][0], CATCH_HINT);
    } finally {
        mock.timers.reset();
        delete window.gameAlert;
        delete window.MinigameFramework;
        delete window.currentPlayerRoom;
    }
});

// ---- catchFirstWarning: the first catch of a page load warns and costs nothing ----

async function warningSetup(warning, { alert = true, displayName = 'Sergeant Val' } = {}) {
    const { resetCatchHint } = await import(catchUrl);
    resetCatchHint();
    const dispatcher = setup();
    window.npcManager.npcs.get('guard').displayName = displayName;
    window.gameScenario = warning === undefined ? {} : { catchFirstWarning: warning };
    window.currentPlayerRoom = 'checkpoint';
    const alerts = [];
    if (alert) window.gameAlert = (...args) => alerts.push(args); else delete window.gameAlert;
    return { dispatcher, alerts, resetCatchHint };
}
function warningTeardown(resetCatchHint) {
    resetCatchHint();
    delete window.gameAlert;
    delete window.gameScenario;
    delete window.currentPlayerRoom;
}

test('catchFirstWarning: the first catch warns, names the watcher and emits nothing; after the hold it emits', async () => {
    const { dispatcher, alerts, resetCatchHint } = await warningSetup('{name} is watching. {name} will mind.');
    mock.timers.enable({ apis: ['Date'], now: 10000 });
    try {
        const lock = { ...door };
        let closed = 0;
        assert.equal(catchLockpickInView(lock, { beforeEmit: () => closed++ }).id, 'guard');
        assert.equal(closed, 1);
        assert.deepEqual(alerts, [['Sergeant Val is watching. Sergeant Val will mind.', 'info', '', 6000]]);
        assert.equal(catchLockpickInView(lock).id, 'guard', 'the repeat in the hold is still blocked');
        assert.equal(dispatcher.emitted.length, 0);
        assert.equal(alerts.length, 1);
        mock.timers.tick(1100);
        assert.equal(catchLockpickInView(lock).id, 'guard');
        assert.deepEqual(dispatcher.emitted.map((e) => e.name), ['lockpick_used_in_view']);
    } finally {
        mock.timers.reset();
        warningTeardown(resetCatchHint);
    }
});

test('catchFirstWarning: unset, blank, not a string, or no gameAlert: the first catch is as before', async () => {
    for (const [warning, alert] of [[undefined, true], ['', true], ['   ', true], [true, true], ['{name}!', false]]) {
        const { dispatcher, alerts, resetCatchHint } = await warningSetup(warning, { alert });
        assert.equal(catchLockpickInView({ ...door }).id, 'guard');
        assert.equal(dispatcher.emitted.length, 1, String(warning));
        assert.equal(alerts.length, 0, String(warning));
        warningTeardown(resetCatchHint);
    }
});

test('catchFirstWarning: a missing gameAlert does not spend the warning; reset brings it back', async () => {
    const { dispatcher, resetCatchHint } = await warningSetup('Careful.', { alert: false });
    catchLockpickInView({ ...door });
    const alerts = [];
    window.gameAlert = (...args) => alerts.push(args);
    catchLockpickInView({ ...door });
    assert.equal(alerts[0][0], 'Careful.');
    assert.equal(dispatcher.emitted.length, 1);
    resetCatchHint();
    catchLockpickInView({ ...door });
    assert.equal(alerts.length, 2);
    assert.equal(dispatcher.emitted.length, 1);
    warningTeardown(resetCatchHint);
});

test('catchFirstWarning: the catchHint toast is not shown for the warned attempt', async () => {
    const { alerts, resetCatchHint } = await warningSetup('Careful.');
    catchLockpickInView({ ...door });
    await afterHintWait();
    assert.deepEqual(alerts.map((a) => a[0]), ['Careful.']);
    warningTeardown(resetCatchHint);
});

// ---- catchConfirm (lodge follow-up 3): ask before a catch that would cost, in the small confirm ----

async function confirmSetup({ cost = -20, setting = true, warning } = {}) {
    const { resetCatchHint } = await import(catchUrl);
    resetCatchHint();
    const dispatcher = setup();
    window.npcManager.npcs.get('guard').displayName = 'Sergeant Val';
    window.gameScenario = { catchConfirm: setting, ...(warning ? { catchFirstWarning: warning } : {}) };
    window.currentPlayerRoom = 'checkpoint';
    const alerts = [];
    window.gameAlert = (...args) => alerts.push(args);
    const asks = [];
    window.gameConfirm = (...args) => new Promise((resolve) => asks.push({ args, resolve }));
    const action = { type: 'influence', npc: 'guard', delta: -20 };
    window.scenarioTriggers = { wouldFire: (name, data) => (name === 'lockpick_used_in_view' && data.npcId === 'guard' ? [{ id: 't', actions: [action] }] : []) };
    window.socialInfluence = { previewAction: (a) => (a === action ? cost : null) };
    return { dispatcher, alerts, asks, resetCatchHint };
}
function confirmTeardown(resetCatchHint) {
    warningTeardown(resetCatchHint);
    delete window.gameConfirm;
    delete window.scenarioTriggers;
    delete window.socialInfluence;
}
const flush = () => new Promise((r) => setImmediate(r));

test('catchConfirm: a costly catch asks first in plain words that say the pick is stopped; "Try it" with the watcher still looking is the catch as before', async () => {
    const { dispatcher, asks, resetCatchHint } = await confirmSetup();
    try {
        let closed = 0;
        assert.equal(catchLockpickInView(door, { beforeEmit: () => closed++ }).id, 'guard', 'the pick is stopped');
        assert.equal(asks.length, 1);
        assert.deepEqual(asks[0].args, ["Sergeant Val can see you. They'll stop you and trust you less. Try anyway?", 'Try it', 'Leave it', { dismissable: true, armMs: 500 }]);
        assert.equal(dispatcher.emitted.length, 0, 'nothing before the answer');
        assert.equal(closed, 0);
        asks[0].resolve(true);
        await flush();
        assert.equal(asks.length, 1, 'the same watcher is not asked twice');
        assert.equal(closed, 1);
        assert.deepEqual(dispatcher.emitted.map((e) => [e.name, e.data.npcId, e.data.lockable]), [['lockpick_used_in_view', 'guard', door]]);
    } finally { confirmTeardown(resetCatchHint); }
});

test('catchConfirm: "Try it" runs the caller\'s normal start again (retry); it charges only a watcher who still sees, else the pick opens free', async () => {
    const { dispatcher, asks, resetCatchHint } = await confirmSetup();
    try {
        const lock = { ...door };
        let opened = 0;
        const start = () => { if (!catchLockpickInView(lock, { retry: start })) opened++; };
        start();
        assert.equal(opened, 0);
        const guard = window.npcManager.npcs.get('guard');
        window.npcManager.npcs.delete('guard');   // walked off while the question was up
        asks[0].resolve(true);
        await flush();
        assert.equal(opened, 1, 'nobody sees now: the pick opens');
        assert.equal(dispatcher.emitted.length, 0, 'and nobody is charged');
        window.npcManager.npcs.set('guard', guard);
        start();
        assert.equal(asks.length, 1, 'inside 30 s of "Try it" the same watcher is not asked: the try is the catch');
        assert.equal(opened, 1);
        assert.deepEqual(dispatcher.emitted.map((e) => e.data.npcId), ['guard']);
    } finally { confirmTeardown(resetCatchHint); }
});

test('catchConfirm: "Leave it" (or X, Esc, a tap outside: all false) starts nothing; a tap while it is up does nothing; the next try asks again', async () => {
    const { dispatcher, asks, resetCatchHint } = await confirmSetup();
    try {
        let closed = 0;
        const lock = { ...door };
        catchLockpickInView(lock, { beforeEmit: () => closed++ });
        assert.equal(catchLockpickInView(lock).id, 'guard', 'a second tap is still blocked');
        assert.equal(asks.length, 1, 'and asks nothing more');
        asks[0].resolve(false);
        await flush();
        assert.equal(closed, 0);
        assert.equal(dispatcher.emitted.length, 0);
        catchLockpickInView(lock);
        assert.equal(asks.length, 2, 'asked again straight after "Leave it"');
        assert.equal(dispatcher.emitted.length, 0, 'and not charged');
        asks[1].resolve(false);
        await flush();
    } finally { confirmTeardown(resetCatchHint); }
});

test('catchConfirm: after "Try it" the same lock and watcher are quiet for 30 s (the try goes to the catch); another lock, or after 30 s, they are asked', async () => {
    const { dispatcher, asks, resetCatchHint } = await confirmSetup();
    mock.timers.enable({ apis: ['Date'], now: 50000 });
    try {
        const lock = { ...door };
        catchLockpickInView(lock);
        asks[0].resolve(true);
        await flush();
        assert.equal(dispatcher.emitted.length, 1, '"Try it" with the watcher looking: the catch');
        mock.timers.tick(29000);
        catchLockpickInView(lock);
        assert.equal(asks.length, 1, 'not asked inside 30 s of "Try it"');
        assert.equal(dispatcher.emitted.length, 2, 'the try is today\'s catch');
        catchLockpickInView({ ...door });
        assert.equal(asks.length, 2, 'another lock is asked');
        asks[1].resolve(false);
        await flush();
        mock.timers.tick(31001);
        catchLockpickInView(lock);
        assert.equal(asks.length, 3, 'asked again after 30 s');
        asks[2].resolve(false);
        await flush();
    } finally { mock.timers.reset(); confirmTeardown(resetCatchHint); }
});

test('catchConfirm: no question when the catch costs nothing, when it is off, or when the free first warning is due', async () => {
    for (const [opts, label] of [[{ cost: 0 }, 'no cost'], [{ cost: null }, 'not an influence action'], [{ setting: null }, 'off'], [{ setting: false }, 'false']]) {
        const { dispatcher, asks, resetCatchHint } = await confirmSetup(opts);
        try {
            assert.equal(catchLockpickInView({ ...door }).id, 'guard', label);
            assert.equal(asks.length, 0, label);
            assert.equal(dispatcher.emitted.length, 1, `${label}: the catch as before`);
        } finally { confirmTeardown(resetCatchHint); }
    }
    const { dispatcher, asks, alerts, resetCatchHint } = await confirmSetup({ warning: '{name} can see you.' });
    try {
        catchLockpickInView({ ...door });
        assert.equal(asks.length, 0, 'the warned catch is free: no question');
        assert.equal(alerts[0][0], 'Sergeant Val can see you.');
        assert.equal(dispatcher.emitted.length, 0);
        catchLockpickInView({ ...door });
        assert.equal(asks.length, 1, 'the next, costly one is asked');
        asks[0].resolve(false);
        await flush();
    } finally { confirmTeardown(resetCatchHint); }
});

test('catchConfirm: a string or object sets the words; the watcher gone by "Try it" means no catch', async () => {
    const { asks, resetCatchHint } = await confirmSetup({ setting: '{name} is looking.' });
    try {
        catchLockpickInView({ ...door });
        assert.deepEqual(asks[0].args.slice(0, 3), ['Sergeant Val is looking.', 'Try it', 'Leave it']);
        asks[0].resolve(false);
        await flush();
    } finally { confirmTeardown(resetCatchHint); }
    const two = await confirmSetup({ setting: { confirm: 'Go on', cancel: 'Wait' } });
    try {
        catchLockpickInView({ ...door });
        assert.deepEqual(two.asks[0].args.slice(1, 3), ['Go on', 'Wait']);
        assert.match(two.asks[0].args[0], /^Sergeant Val can see you\./);
        window.npcManager.npcs.delete('guard');
        two.asks[0].resolve(true);
        await flush();
        assert.equal(two.dispatcher.emitted.length, 0);
    } finally { confirmTeardown(two.resetCatchHint); }
});
