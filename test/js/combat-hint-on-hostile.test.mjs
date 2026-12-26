// A player who declined the tutorial is told how to fight when an NPC turns hostile:
// once, as a game toast, only when the player can act (after any chat closes).
// Run with: node test/js/combat-hint-on-hostile.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'combat-hint-host-'));
writeFileSync(join(dir, 'combat-input.mjs'), readFileSync(join(js, 'systems/combat-input.js'), 'utf8'));
const mod = await import(pathToFileURL(join(dir, 'combat-input.mjs')).href);
const HINT = 'Press F or right-click to punch.';

const tick = () => new Promise((r) => setTimeout(r, 25));

function setup({ declined = true, completed = false, scenario = null, extra = {}, live = false } = {}) {
    const store = {};
    const listeners = {};
    const bus = {
        on: (n, f) => (listeners[n] ||= []).push(f),
        off: (n, f) => { listeners[n] = (listeners[n] || []).filter((x) => x !== f); },
        emit: (n, d) => [...(listeners[n] || [])].forEach((f) => f(d)),
    };
    globalThis.window = {
        localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
        gameState: { globalVariables: {} },
        gameScenario: scenario,
        getTutorialManager: () => ({ hasDeclinedTutorial: () => declined, hasCompletedTutorial: () => completed }),
    };
    const shown = [];
    const state = { open: false };
    const install = mod.installCombatHintOnHostile;
    assert.equal(typeof install, 'function', 'installCombatHintOnHostile is exported');
    const deps = { eventDispatcher: bus, notify: (...a) => shown.push(a), settleMs: 5, ...extra };
    if (!live) deps.minigameOpen = () => state.open;
    const remove = install(deps);
    return { bus, shown, state, remove, listeners };
}

test('hostile with no chat open: the hint shows at once, once', () => {
    const { bus, shown } = setup();
    bus.emit('npc_became_hostile', { npcId: 'g' });
    bus.emit('npc_became_hostile', { npcId: 'g2' });
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], HINT);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, true);
});

test('just after a gunshot: no punch tip, and it stays owed for the next turn', () => {
    let recent = true;
    const { bus, shown } = setup({ extra: { shotRecently: () => recent } });
    bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(shown.length, 0);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
    recent = false;
    bus.emit('npc_became_hostile', { npcId: 'g2' });
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], HINT);
});

test('the live gun\'s shotRecently is read when no seam is given', () => {
    const { bus, shown } = setup();
    window.playerGun = { shotRecently: () => true };
    bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(shown.length, 0);
    delete window.playerGun;
});

test('the revolver drawn: no punch tip however long ago the shot was; holstered, the next turn shows it', () => {
    const { bus, shown } = setup();
    let drawn = true;
    window.playerGun = { shotRecently: () => false, isDrawn: () => drawn };
    bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(shown.length, 0);
    drawn = false;
    bus.emit('npc_became_hostile', { npcId: 'g2' });
    assert.equal(shown.length, 1);
    delete window.playerGun;
});

test('hostile during a chat: nothing until the chat closes, and not marked shown meanwhile', async () => {
    const { bus, shown, state } = setup();
    state.open = true;
    bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(shown.length, 0);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
    bus.emit('minigame_ended', {});
    await tick();
    assert.equal(shown.length, 0);
    state.open = false;
    bus.emit('minigame_ended', {});
    await tick();
    assert.equal(shown.length, 1);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, true);
    bus.emit('minigame_ended', {});
    await tick();
    assert.equal(shown.length, 1);
});

test('two hostile events in one chat: one toast', async () => {
    const { bus, shown, state } = setup();
    state.open = true;
    bus.emit('npc_became_hostile', { npcId: 'a' });
    bus.emit('npc_became_hostile', { npcId: 'b' });
    state.open = false;
    bus.emit('minigame_ended', {});
    await tick();
    assert.equal(shown.length, 1);
});

test('no hint when completed, never declined, attacks off, or already shown', () => {
    for (const opts of [{ completed: true }, { declined: false }, { scenario: { disableAttacks: true } }]) {
        const { bus, shown } = setup(opts);
        bus.emit('npc_became_hostile', { npcId: 'g' });
        assert.equal(shown.length, 0);
    }
    const { bus, shown } = setup();
    window.localStorage.setItem('combat_hint_shown', 'true');
    bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(shown.length, 0);
});

test('past-talking toast shown during the wait spends the hint: no second copy', async () => {
    const { bus, shown, state } = setup();
    state.open = true;
    bus.emit('npc_became_hostile', { npcId: 'g' });
    state.open = false;
    mod.showPastTalkingToast('g', { notify: (...a) => shown.push(a), npc: {}, now: 1e9 });
    assert.match(shown[0][0], /punch\.$/);
    bus.emit('minigame_ended', {});
    await tick();
    assert.equal(shown.length, 1);
});

test('a throwing toast leaves the hint owed', () => {
    const { bus } = setup();
    // reinstall with a throwing notify
    globalThis.window.gameState.globalVariables = {};
    const b2 = { l: {}, on(n, f) { (this.l[n] ||= []).push(f); }, off() {} };
    mod.installCombatHintOnHostile({ eventDispatcher: b2, notify: () => { throw new Error('x'); }, minigameOpen: () => false, settleMs: 0 });
    b2.l.npc_became_hostile.forEach((f) => f());
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
});

test('M1: a real turn (restored, startHostile) shows the hint; a calm change does not; one toast with both events', () => {
    let t = setup();
    t.bus.emit('npc_hostile_state_changed', { npcId: 'g', isHostile: true, restored: true });
    assert.equal(t.shown.length, 1);
    t = setup();
    t.bus.emit('npc_hostile_state_changed', { npcId: 'g', isHostile: false });
    assert.equal(t.shown.length, 0);
    t = setup();
    t.bus.emit('npc_hostile_state_changed', { npcId: 'g', isHostile: true });
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(t.shown.length, 1);
});

test('M2: an NPC that did not turn (dormant, KO, calm) does not spend the hint; no hostile system still shows it', () => {
    const state = { hostile: false, ko: false };
    const hostileSystem = { isNPCHostile: () => state.hostile, isNPCKO: () => state.ko };
    const t = setup({ extra: { hostileSystem } });
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(t.shown.length, 0);
    state.hostile = true; state.ko = true;
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(t.shown.length, 0);
    state.ko = false;
    t.bus.emit('npc_hostile_state_changed', { npcId: 'g', isHostile: true });
    assert.equal(t.shown.length, 1);
    const n = setup(); // window.npcHostileSystem absent
    n.bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(n.shown.length, 1);
});

test('M3: a displaced chat keeps the wait; a pending chat return keeps it; remover cancels the timer', async () => {
    let t = setup();
    t.state.open = true;
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    t.state.open = false;
    t.bus.emit('minigame_ended', { displaced: true });
    await tick();
    assert.equal(t.shown.length, 0);
    window.pendingConversationReturn = { npcId: 'g' };
    t.bus.emit('minigame_ended', {});
    await tick();
    assert.equal(t.shown.length, 0);
    window.pendingConversationReturn = null;
    t.bus.emit('minigame_ended', {});
    await tick();
    assert.equal(t.shown.length, 1);

    t = setup();
    t.state.open = true;
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    t.state.open = false;
    t.bus.emit('minigame_ended', {});
    t.remove();
    await tick();
    assert.equal(t.shown.length, 0, 'removed before the timer fired');
    assert.equal((t.listeners.minigame_ended || []).length, 0);
});

test('M4: KO or an ending overlay leaves it owed, no stuck wait, and a later hostile event shows it', async () => {
    const t = setup();
    window.playerIsKnockedOut = () => true;
    t.state.open = true;
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    t.state.open = false;
    t.bus.emit('minigame_ended', {});
    await tick();
    assert.equal(t.shown.length, 0);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
    assert.equal((t.listeners.minigame_ended || []).length, 0, 'no stuck listener');
    window.playerIsKnockedOut = () => false;
    window.__objectivesPanelHideWanted = true;
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(t.shown.length, 0);
    window.__objectivesPanelHideWanted = false;
    t.state.open = true;
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    t.state.open = false;
    t.bus.emit('minigame_ended', {});
    await tick();
    assert.equal(t.shown.length, 1);
});

test('M5: default minigameOpen reads MinigameFramework.currentMinigame and _ending', async () => {
    let t = setup({ live: true });
    window.MinigameFramework = { currentMinigame: { _ending: false } };
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(t.shown.length, 0);
    window.MinigameFramework.currentMinigame = null;
    t.bus.emit('minigame_ended', {});
    await tick();
    assert.equal(t.shown.length, 1);

    t = setup({ live: true });
    window.MinigameFramework = { currentMinigame: { _ending: true } };
    t.bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(t.shown.length, 1);
});

test('a Mission Brief about to open holds the hint until it closes (reload into a fight)', async () => {
    const t = setup({ live: true });
    window.MinigameFramework = { currentMinigame: null };
    window.missionBriefPending = true;
    t.bus.emit('npc_hostile_state_changed', { npcId: 'g', isHostile: true });
    t.bus.emit('minigame_ended', {}); // the title screen closes, the brief is still to come
    await tick();
    assert.equal(t.shown.length, 0);
    window.missionBriefPending = false;
    window.MinigameFramework.currentMinigame = { _ending: false };
    window.MinigameFramework.currentMinigame = null;
    t.bus.emit('minigame_ended', {});
    await tick();
    assert.equal(t.shown.length, 1);
});

test('game.js installs it', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /installCombatHintOnHostile\(\)/);
});

// Timer quietMs (scenario-timer-dispatcher.js): the reveal of a hostile plays in a quiet moment. The hint waits
// until it ends, then shows as a short brief line, so it does not cover the change.
test('in a quiet moment the hint waits, then shows brief and shorter', async () => {
    let left = 60;
    const { bus, shown } = setup({ extra: { quietLeftMs: () => left } });
    bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(shown.length, 0, 'held in the quiet moment');
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined, 'still owed');
    left = 0;
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(shown.length, 1);
    assert.deepEqual(shown[0], [HINT, 'warning', '', mod.HINT_AFTER_QUIET_MS, { brief: true }]);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, true);
});

test('a quiet moment ended early by a window: the hint waits for that window to close', async () => {
    let left = 40;
    const { bus, shown, state } = setup({ extra: { quietLeftMs: () => left } });
    bus.emit('npc_became_hostile', { npcId: 'g' });
    left = 0; state.open = true;
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(shown.length, 0, 'not over the window');
    state.open = false;
    bus.emit('minigame_ended', {});
    await tick();
    assert.equal(shown.length, 1);
});

test('knocked out when the quiet moment ends: the hint stays owed', async () => {
    let left = 40;
    const { bus, shown } = setup({ extra: { quietLeftMs: () => left } });
    window.playerIsKnockedOut = () => true;
    bus.emit('npc_became_hostile', { npcId: 'g' });
    left = 0;
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(shown.length, 0);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
});

test('a tap on the hostile in a quiet moment is answered without the hint, which stays owed', () => {
    setup();
    const said = [];
    mod.showPastTalkingToast('g', { now: 1e12, notify: (...a) => said.push(a), npc: { displayName: 'Eddie' }, quietLeftMs: () => 500,
        tutorial: { hasDeclinedTutorial: () => true, hasCompletedTutorial: () => false } });
    assert.equal(said.length, 1);
    assert.ok(!said[0][0].includes('Punch') && !said[0][0].includes('punch'), said[0][0]);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
});
