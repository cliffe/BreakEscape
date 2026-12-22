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

function setup({ declined = true, completed = false, scenario = null } = {}) {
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
    install({ eventDispatcher: bus, notify: (...a) => shown.push(a), minigameOpen: () => state.open });
    return { bus, shown, state };
}

test('hostile with no chat open: the hint shows at once, once', () => {
    const { bus, shown } = setup();
    bus.emit('npc_became_hostile', { npcId: 'g' });
    bus.emit('npc_became_hostile', { npcId: 'g2' });
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], HINT);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, true);
});

test('hostile during a chat: nothing until the chat closes, and not marked shown meanwhile', () => {
    const { bus, shown, state } = setup();
    state.open = true;
    bus.emit('npc_became_hostile', { npcId: 'g' });
    assert.equal(shown.length, 0);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
    bus.emit('minigame_ended', {});
    assert.equal(shown.length, 0);
    state.open = false;
    bus.emit('minigame_ended', {});
    assert.equal(shown.length, 1);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, true);
    bus.emit('minigame_ended', {});
    assert.equal(shown.length, 1);
});

test('two hostile events in one chat: one toast', () => {
    const { bus, shown, state } = setup();
    state.open = true;
    bus.emit('npc_became_hostile', { npcId: 'a' });
    bus.emit('npc_became_hostile', { npcId: 'b' });
    state.open = false;
    bus.emit('minigame_ended', {});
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

test('past-talking toast shown during the wait spends the hint: no second copy', () => {
    const { bus, shown, state } = setup();
    state.open = true;
    bus.emit('npc_became_hostile', { npcId: 'g' });
    state.open = false;
    mod.showPastTalkingToast('g', { notify: (...a) => shown.push(a), npc: {}, now: 1e9 });
    assert.match(shown[0][0], /punch\.$/);
    bus.emit('minigame_ended', {});
    assert.equal(shown.length, 1);
});

test('a throwing toast leaves the hint owed', () => {
    const { bus } = setup();
    // reinstall with a throwing notify
    globalThis.window.gameState.globalVariables = {};
    const b2 = { l: {}, on(n, f) { (this.l[n] ||= []).push(f); }, off() {} };
    mod.installCombatHintOnHostile({ eventDispatcher: b2, notify: () => { throw new Error('x'); }, minigameOpen: () => false });
    b2.l.npc_became_hostile.forEach((f) => f());
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
});

test('game.js installs it', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /installCombatHintOnHostile\(\)/);
});
