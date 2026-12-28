// 7.1i (m06, m05 M5): interacting with a hostile NPC shows "He's past
// talking." (gender-neutral when the NPC has no gender information).
// Run with: node test/js/combat-input.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'combat-input-'));
writeFileSync(join(dir, 'combat-input.mjs'), readFileSync(join(js, 'systems/combat-input.js'), 'utf8'));
const { pastTalkingMessage, showPastTalkingToast, sayDownedLine, sayOutCold, installCombatHintOnHostile, HINT_AFTER_QUIET_MS } =
    await import(pathToFileURL(join(dir, 'combat-input.mjs')).href);

test('the toast uses the NPC gender, else the sprite sheet, else is neutral', () => {
    assert.equal(pastTalkingMessage({ gender: 'male' }), "He's past talking.");
    assert.equal(pastTalkingMessage({ gender: 'female', spriteSheet: 'male_spy_v2' }), "She's past talking.");
    assert.equal(pastTalkingMessage({ spriteSheet: 'female_security_guard_v2' }), "She's past talking.");
    assert.equal(pastTalkingMessage({ spriteSheet: 'male_office_worker_v2' }), "He's past talking.");
    assert.equal(pastTalkingMessage({ spriteSheet: 'netherton' }), "They're past talking.");
    assert.equal(pastTalkingMessage({ gender: 'nonbinary' }), "They're past talking.");
    assert.equal(pastTalkingMessage(null), "They're past talking.");
    assert.equal(pastTalkingMessage({ tideCreature: true }), "There's no talking to that.");
});

test('the toast shows at most once every 3 s', () => {
    const shown = [];
    const notify = (...a) => shown.push(a);
    const npc = { spriteSheet: 'male_spy_v2' };
    assert.equal(showPastTalkingToast('torres', { notify, npc, now: 10_000 }), true);
    assert.equal(showPastTalkingToast('torres', { notify, npc, now: 11_000 }), false);
    assert.equal(showPastTalkingToast('torres', { notify, npc, now: 13_500 }), true);
    assert.equal(shown.length, 2);
    assert.equal(shown[0][0], "He's past talking.");
    assert.equal(shown[0][1], 'warning');
});

test('a downed NPC with a koLine says it on a tap; without one, or standing, the old text', () => {
    const tap = (npc, down, now) => {
        const said = [];
        showPastTalkingToast('dd_deep', { notify: (text) => said.push(text), npc, now, isKO: () => down });
        return said;
    };
    const body = { tideCreature: true, koLine: 'Sea water and weed.' };
    assert.deepEqual(tap(body, true, 20_000), ['Sea water and weed.']);
    assert.deepEqual(tap({}, true, 30_000), [pastTalkingMessage({})]);
    assert.deepEqual(tap(body, false, 40_000), [pastTalkingMessage(body)]);
});

test('wiring: interactions.js shows the toast', () => {
    const inter = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
    assert.match(inter, /import \{ showPastTalkingToast \} from '\.\/combat-input\.js'/);
    assert.equal((inter.match(/showPastTalkingToast\((sprite\.npcId|npcId)\)/g) || []).length, 2,
                 'both hostile paths: a click and the E key');
});

// The first-fight hint goes to the callout by the Punch button (ui/combat-hint-callout.js)
const HINT = 'Tap Punch (bottom right) to fight.';
const tutorial = { touchFirst: true, hasDeclinedTutorial: () => true, hasCompletedTutorial: () => false };
function fresh(extra = {}) {
    globalThis.window = { gameState: { globalVariables: {} }, ...extra };
    return () => window.gameState.globalVariables.engine_combat_hint_shown;
}
function fight(deps) {
    const bus = { l: {}, on(n, f) { (this.l[n] ||= []).push(f); }, off() {} };
    installCombatHintOnHostile({ eventDispatcher: bus, tutorial, minigameOpen: () => false, ...deps });
    bus.l.npc_became_hostile.forEach((f) => f({ npcId: 'g' }));
}

test('a fight starting: the hint goes to the callout, not to a toast', () => {
    const shown = fresh();
    const hints = [], toasts = [];
    fight({ showHint: (...a) => hints.push(a), notify: (...a) => toasts.push(a) });
    assert.deepEqual(hints, [[HINT, 5000]]);
    assert.equal(toasts.length, 0);
    assert.equal(shown(), true);
});

test('after a quiet moment the callout gets the short time', async () => {
    fresh();
    let left = 20;
    const hints = [];
    fight({ showHint: (...a) => hints.push(a), quietLeftMs: () => left });
    left = 0;
    await new Promise((r) => setTimeout(r, 100));
    assert.deepEqual(hints, [[HINT, HINT_AFTER_QUIET_MS]]);
});

test('window.showCombatHint is used when no dep is given, and no toast function is needed', () => {
    const hints = [];
    fresh({ showCombatHint: (...a) => hints.push(a) });
    fight({});
    assert.deepEqual(hints, [[HINT, 5000]]);
});

test('with no callout the hint falls back to the toast', () => {
    fresh();
    const toasts = [];
    fight({ notify: (...a) => toasts.push(a) });
    assert.deepEqual(toasts, [[HINT, 'warning', '', 5000]]);
});

test('a callout that throws leaves the hint owed', () => {
    const shown = fresh();
    fight({ showHint: () => { throw new Error('x'); } });
    assert.equal(shown(), undefined);
});

test('tap on a hostile: the toast keeps its own words, the hint shows in the callout', () => {
    const shown = fresh();
    const hints = [], toasts = [];
    const npc = { gender: 'male' };
    const deps = { npc, tutorial, notify: (...a) => toasts.push(a), showHint: (...a) => hints.push(a) };
    showPastTalkingToast('g', { ...deps, now: 100_000 });
    assert.deepEqual(toasts, [["He's past talking.", 'warning', '', 2500]]);
    assert.deepEqual(hints, [[HINT, 5000]]);
    assert.equal(shown(), true);
    showPastTalkingToast('g', { ...deps, now: 110_000 });
    assert.equal(hints.length, 1, 'once only');
});

test('sayDownedLine: only a downed, visible body with a koLine under the tap speaks', () => {
    const said = [];
    const npcs = { deep: { koLine: 'Sea water and weed.' }, plain: {} };
    let t = 9e9;
    const run = (sprites, on, ko) => {
        t += 10000;
        return sayDownedLine(sprites, (s) => on.includes(s.npcId), {
            now: t, notify: (m) => said.push(m), getNPC: (id) => npcs[id] ?? null, isKO: (id) => ko.includes(id)
        });
    };
    const deep = { npcId: 'deep' }, plain = { npcId: 'plain' };
    assert.equal(run([plain, deep], ['plain', 'deep'], ['plain', 'deep']), true);
    assert.deepEqual(said, ['Sea water and weed.']);
    assert.equal(run([deep], ['deep'], []), false, 'standing');
    assert.equal(run([deep], [], ['deep']), false, 'tap elsewhere');
    assert.equal(run([plain], ['plain'], ['plain']), false, 'no line');
    assert.equal(run([{ npcId: 'deep', visible: false }], ['deep'], ['deep']), false, 'hidden');
    assert.equal(run(undefined, [], []), false);
    assert.equal(said.length, 1);
});

test('sayOutCold: one plain line for a downed person, and nothing where something else answers', () => {
    const run = ({ npc = {}, sprite = { npcId: 'a' }, ko = true, win = {} } = {}) => {
        const said = [];
        globalThis.window = { npcHostileSystem: { isNPCKO: () => ko }, npcManager: { getNPC: () => npc },
            gameAlert: (...a) => said.push(a), ...win };
        try { return { shown: sayOutCold(sprite), said }; } finally { delete globalThis.window; }
    };
    const ok = run({ npc: { displayName: 'Rosa Vale' } });
    assert.equal(ok.shown, true);
    const [text, type, title, ms, opts] = ok.said[0];
    assert.deepEqual([text, type, title, ms], ['Out cold.', 'info', '', 2500], 'no name, no title');
    assert.equal(opts.low, true);
    assert.equal(opts.kind, 'feedback', 'held past the moment, it is dropped');
    let down = true, fight = false;
    const held = run({ win: { npcHostileSystem: { isNPCKO: () => down }, roomHasActiveHostile: () => fight } }).said[0][4];
    const stale = () => { globalThis.window = { npcHostileSystem: { isNPCKO: () => down }, roomHasActiveHostile: () => fight };
        try { return held.staleIf(); } finally { delete globalThis.window; } };
    assert.equal(stale(), false);
    fight = true; assert.equal(stale(), true, 'a fight started');
    fight = false; down = false; assert.equal(stale(), true, 'up again');
    const silent = {
        standing: { ko: false },
        hidden: { sprite: { npcId: 'a', visible: false } },
        'not a person': { sprite: {} },
        'own koLine': { npc: { koLine: 'Sea water and weed.' } },
        'search spot': { win: { bodySearch: { has: (id) => id === 'a' } } },
        'search spot not yet back': { win: { deductionRuntime: { bodyPending: (id) => id === 'a' } } },
        'fight in the room': { win: { roomHasActiveHostile: () => true } },
        'player being hit': { win: { playerInCombat: () => true } },
        minigame: { win: { MinigameFramework: { currentMinigame: {} } } },
        'confirm open': { win: { gameConfirmOpen: () => true } },
    };
    for (const [why, o] of Object.entries(silent)) {
        const r = run(o);
        assert.equal(r.shown, false, why);
        assert.deepEqual(r.said, [], why);
    }
});
