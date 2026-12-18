// A player who declined the tutorial never learned to punch. Since E7 a tap or E
// on a hostile NPC shows "past talking" instead of punching, so the first such
// toast also says how to fight. Once per player, only after a declined tutorial.
// Run with: node --test test/js/combat-hint-after-decline.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'combat-hint-'));
writeFileSync(join(dir, 'combat-input.mjs'), readFileSync(join(js, 'systems/combat-input.js'), 'utf8'));
const { showPastTalkingToast, takeCombatHint, combatHintText } =
    await import(pathToFileURL(join(dir, 'combat-input.mjs')).href);

const HINT = 'Press F or right-click to punch.';
let clock = 0;
const nextNow = () => (clock += 10_000); // always clear of the 3 s toast gap

/** Fresh browser: empty localStorage, empty saved globals, a tutorial in the given state. */
function setup({ declined = false, completed = false, touch = false } = {}) {
    const store = {};
    globalThis.window = {
        localStorage: {
            getItem: (k) => (k in store ? store[k] : null),
            setItem: (k, v) => { store[k] = String(v); },
        },
        gameState: { globalVariables: {} },
        stateSync: { sync() { this.calls = (this.calls || 0) + 1; } },
        getTutorialManager: () => ({
            touchFirst: touch,
            hasDeclinedTutorial: () => declined,
            hasCompletedTutorial: () => completed,
        }),
    };
    const shown = [];
    const notify = (...a) => shown.push(a);
    const npc = { spriteSheet: 'female_security_guard_v2' };
    return { store, shown, hit: () => showPastTalkingToast('guard', { notify, npc, now: nextNow() }) };
}

test('declined tutorial: the first hostile contact says how to punch', () => {
    const { shown, hit } = setup({ declined: true });
    assert.equal(hit(), true);
    assert.equal(shown.length, 1);
    assert.equal(shown[0][0], `She's past talking. ${HINT}`);
    assert.equal(shown[0][1], 'warning');
});

test('declined tutorial on a touch device: names the Punch button, not F', () => {
    const { shown, hit } = setup({ declined: true, touch: true });
    hit();
    assert.match(shown[0][0], /^She's past talking\. Tap Punch/);
    assert.doesNotMatch(shown[0][0], /\bF\b/);
    assert.equal(combatHintText(false), HINT);
});

test('shown once: the second contact is the plain toast', () => {
    const { shown, hit } = setup({ declined: true });
    hit();
    hit();
    hit();
    assert.equal(shown.length, 3);
    assert.match(shown[0][0], /punch\.$/);
    assert.equal(shown[1][0], "She's past talking.");
    assert.equal(shown[2][0], "She's past talking.");
});

test('shown once across a reload: the stored flag survives, the page state does not', () => {
    const first = setup({ declined: true });
    first.hit();
    const { store } = first;
    const savedGlobals = { ...window.gameState.globalVariables };
    assert.equal(store.combat_hint_shown, 'true');
    assert.equal(savedGlobals.engine_combat_hint_shown, true);
    assert.equal(window.stateSync.calls, 1, 'saved at once, not at the next 30 s sync');

    // Reload with localStorage kept (same browser): the stored key alone holds it back
    const sameBrowser = setup({ declined: true });
    sameBrowser.store.combat_hint_shown = 'true';
    sameBrowser.hit();
    assert.equal(sameBrowser.shown[0][0], "She's past talking.");

    // Fresh browser profile: only the server-saved global comes back
    const freshBrowser = setup({ declined: true });
    window.gameState.globalVariables = { ...savedGlobals };
    freshBrowser.hit();
    assert.equal(freshBrowser.shown[0][0], "She's past talking.");
});

test('never declined: no hint', () => {
    const { shown, store, hit } = setup({ declined: false });
    hit();
    assert.equal(shown[0][0], "She's past talking.");
    assert.equal(store.combat_hint_shown, undefined, 'and it is not marked shown, so it stays available');
});

test('tutorial completed: no hint, even with a stale declined flag', () => {
    const { shown, hit } = setup({ declined: true, completed: true });
    hit();
    assert.equal(shown[0][0], "She's past talking.");
});

test('a toast held back by the 3 s gap does not use up the hint', () => {
    const { shown, hit } = setup({ declined: false });
    hit(); // plain toast; never declined, so nothing consumed
    // Now the player is declined, and a call lands inside the gap
    window.getTutorialManager = () => ({ hasDeclinedTutorial: () => true, hasCompletedTutorial: () => false });
    const t = clock;
    assert.equal(showPastTalkingToast('guard', { notify: (...a) => shown.push(a), npc: {}, now: t + 1000 }), false);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
    assert.equal(showPastTalkingToast('guard', { notify: (...a) => shown.push(a), npc: {}, now: t + 4000 }), true);
    assert.match(shown.at(-1)[0], /punch\.$/);
});

test('takeCombatHint gives the text once, then null', () => {
    setup({ declined: true });
    assert.equal(takeCombatHint(), HINT);
    assert.equal(takeCombatHint(), null);
});

test('non-hostile NPCs never reach it: every call sits behind a hostile check', () => {
    const inter = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
    const calls = [...inter.matchAll(/showPastTalkingToast\((sprite\.npcId|npcId)\)/g)];
    assert.equal(calls.length, 2, 'the click path and the E-key path');
    for (const m of calls) {
        const before = inter.slice(Math.max(0, m.index - 400), m.index);
        assert.match(before, /isNPCHostile\(/, 'a hostile check comes first');
    }
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /yieldDeps\.hostile\(n\)[\s\S]{0,400}showPastTalkingToast\?\.\(hostileOnFigure\.npcId\)/);
});

test('no hostile tap, no hint: the hint only rides on the toast', () => {
    const { shown } = setup({ declined: true });
    assert.equal(shown.length, 0);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
});

test('attacks switched off (CA, SIS): no punch hint, and none spent', () => {
    const { shown, store, hit } = setup({ declined: true });
    window.gameScenario = { disableAttacks: true };
    hit();
    assert.equal(shown[0][0], "She's past talking.");
    assert.equal(store.combat_hint_shown, undefined);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
});

test('a toast that throws does not spend the hint: the next contact still carries it', () => {
    setup({ declined: true });
    let fail = true;
    const shown = [];
    const notify = (...a) => { if (fail) throw new Error('panel open'); shown.push(a); };
    const npc = { spriteSheet: 'female_security_guard_v2' };
    showPastTalkingToast('guard', { notify, npc, now: nextNow() });
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, undefined);
    fail = false;
    showPastTalkingToast('guard', { notify, npc, now: nextNow() });
    assert.equal(shown[0][0], `She's past talking. ${HINT}`);
    assert.equal(window.gameState.globalVariables.engine_combat_hint_shown, true);
});

test('the tutorial manager still has what the hint reads (a rename would silence it)', () => {
    const tm = readFileSync(join(js, 'systems/tutorial-manager.js'), 'utf8');
    assert.match(tm, /^\s+hasDeclinedTutorial\(\)\s*\{/m);
    assert.match(tm, /^\s+hasCompletedTutorial\(\)\s*\{/m);
    assert.match(tm, /this\.touchFirst\s*=/);
    assert.match(tm, /window\.getTutorialManager\s*=|export function getTutorialManager/);
});
