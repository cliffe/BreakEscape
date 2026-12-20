// The mistakes-cost influence engine (MCI plan E): the `influence` action, stages, cascade, recovery,
// stored catch state, and the immediate sync of a negative change.
// Run with: node --test test/js/social-influence-mci.test.mjs

import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-influence-mci-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-conversation-state.js', 'npc-conversation-state.mjs');
copy('systems/global-writer.js', 'global-writer.mjs');
copy('systems/social-influence.js', 'social-influence.mjs', s => s.replace("'./global-writer.js'", "'./global-writer.mjs'"));
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', s => s.replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
copy('systems/scenario-triggers.js', 'scenario-triggers.mjs',
    s => s.replace("'../utils/global-condition.js'", "'./global-condition.mjs'").replace("'./global-writer.js'", "'./global-writer.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: stateSingleton } = await import(pathToFileURL(join(dir, 'npc-conversation-state.mjs')).href);
const StateManager = stateSingleton.constructor;
const { installSocialInfluence, bandForLatched } = await import(pathToFileURL(join(dir, 'social-influence.mjs')).href);
const { installScenarioTriggers } = await import(pathToFileURL(join(dir, 'scenario-triggers.mjs')).href);

const quiet = (fn) => {
    const { log, warn } = console;
    console.log = () => {}; console.warn = () => {};
    try { return fn(); } finally { console.log = log; console.warn = warn; }
};

function makeDispatcher() {
    const listeners = new Map();
    const emitted = [];
    return {
        emitted,
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { emitted.push([name, data]); (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

const thresholds = (s, friendEffects = []) => [
    { id: 'wary', at: -20, icon: 'wary', effects: [{ type: 'setGlobal', global: `${s}_wary`, value: true, clearOnRearm: true }] },
    { id: 'cold', at: -40, icon: 'refuses', effects: [{ type: 'setGlobal', global: `${s}_cold`, value: true, clearOnRearm: true }] },
    { id: 'burned', at: -60, icon: 'hostile', effects: [
        { type: 'setGlobal', global: `${s}_burned`, value: true }, { type: 'endConversation' }, ...friendEffects] }
];
const character = (s, friend, extra = []) => ({
    displayName: s, channels: { person: `${s}_npc` },
    influence: { global: `${s}_influence`, min: -100, max: 100, start: 0, rearmMargin: 10 },
    ...(friend ? { friend } : {}),
    thresholds: thresholds(s, extra)
});
const scenario = () => {
    const globalVariables = {};
    for (const s of ['ada', 'ben', 'kwame']) {
        Object.assign(globalVariables, { [`${s}_influence`]: 0, [`${s}_latched`]: '', [`${s}_wary`]: false, [`${s}_cold`]: false,
            [`${s}_burned`]: false, [`${s}_lockout_until`]: 0, [`${s}_lockout_channel`]: '' });
    }
    return {
        globalVariables,
        social: { characters: {
            ada: character('ada', 'ben', [{ type: 'cascade' }]),
            ben: character('ben', 'ada', [{ type: 'cascade' }]),
            kwame: character('kwame', null, [])
        } }
    };
};

function setup({ saved = {}, sc = scenario() } = {}) {
    const manager = new StateManager();
    const dispatcher = makeDispatcher();
    const clock = { t: 1000 };
    const wall = { t: 1_700_000_000 };
    const calls = { end: [], syncs: 0 };
    globalThis.window = {
        gameScenario: sc,
        gameState: { globalVariables: { ...sc.globalVariables, ...saved } },
        eventDispatcher: dispatcher,
        npcConversationStateManager: manager,
        npcManager: { inkEngineCache: new Map() },
        stateSync: { sync: () => { calls.syncs++; } }
    };
    manager.setDeclaredGlobals(Object.keys(sc.globalVariables));
    const hooks = { now: () => clock.t, wallSeconds: () => wall.t, toast: () => {}, endConversation: (i) => calls.end.push(i), setHostile: () => {} };
    const service = quiet(() => installSocialInfluence({ scenario: sc, dispatcher, hooks }));
    return { service, g: window.gameState.globalVariables, clock, wall, calls, dispatcher };
}
const push = (s, npc, delta, extra = {}) => quiet(() => s.service.applyAction({ npc, delta, ...extra }));
const flush = () => new Promise(r => setImmediate(r));

test('stage edges: -19 friendly, -20 cool, -39 cool, -40 cold, -59 cold, -60 burned', () => {
    const edges = [[-19, false, false, false], [-20, true, false, false], [-39, true, false, false],
        [-40, true, true, false], [-59, true, true, false], [-60, true, true, true]];
    for (const [v, wary, cold, burned] of edges) {
        const s = setup();
        quiet(() => s.service.setInfluence('ada', v, 'test'));
        assert.equal(s.g.ada_wary, wary, `wary at ${v}`);
        assert.equal(s.g.ada_cold, cold, `cold at ${v}`);
        assert.equal(s.g.ada_burned, burned, `burned at ${v}`);
    }
});

test('rearm: Cool and Cold clear above the margin, Burned and the cold flag rules hold', () => {
    const s = setup();
    quiet(() => s.service.setInfluence('ada', -45, 'test'));
    assert.equal(s.g.ada_cold, true);
    quiet(() => s.service.setInfluence('ada', -29, 'test')); // -40 + 10 rearm = -30 clears Cold
    assert.equal(s.g.ada_cold, false);
    assert.equal(s.g.ada_wary, true);
    quiet(() => s.service.setInfluence('ada', -9, 'test'));
    assert.equal(s.g.ada_wary, false);
    // Burned never clears
    const b = setup();
    quiet(() => b.service.setInfluence('ada', -70, 'test'));
    quiet(() => b.service.setInfluence('ada', 50, 'test'));
    assert.equal(b.g.ada_burned, true);
});

test('delta pushes and one-stage clamp', () => {
    const s = setup();
    push(s, 'ada', -60, { oneStage: true });
    assert.equal(s.service.getInfluence('ada'), -39, 'a -60 push from Friendly stops one stage down (just inside Cool... -39 is last Cool value)');
    assert.equal(s.g.ada_cold, false);
    push(s, 'ada', -60, { oneStage: true });
    assert.equal(s.service.getInfluence('ada'), -59);
    assert.equal(s.g.ada_burned, false);
});

test('a push with a window counts once however often it is pressed inside it', () => {
    const s = setup();
    for (let i = 0; i < 5; i++) push(s, 'ada', -10, { window: 60 });
    assert.equal(s.service.getInfluence('ada'), -10);
});

test('five taps on one caught object move nothing: the catch event fired five times through a real trigger counts once', () => {
    const s = setup();
    const catchTrigger = { id: 't_catch', on: 'lockpick_used_in_view', once: false,
        actions: [{ type: 'influence', npc: 'ada', delta: -10, reason: 'caught', window: 60, cap: 2 }] };
    const applyActions = (actions) => actions.forEach(a => quiet(() => s.service.applyAction(a, {})));
    const handle = installScenarioTriggers({ scenario: { triggers: [catchTrigger] }, dispatcher: s.dispatcher, applyActions });
    assert.ok(handle, 'the trigger installed');
    s.dispatcher.emit('game_loaded', {});
    for (let i = 0; i < 5; i++) s.dispatcher.emit('lockpick_used_in_view', { lockable: { scenarioData: { id: 'bag' } } });
    assert.equal(s.service.getInfluence('ada'), -10, 'one catch counted, the other four taps moved nothing');
    assert.equal(s.g.ada_caught_n, 1);
});

test('a catch inside 60 s counts once; outside it counts again; cap stops at 2', () => {
    const s = setup();
    push(s, 'ada', -10, { window: 60, cap: 2 });
    s.wall.t += 59;
    const r = push(s, 'ada', -10, { window: 60, cap: 2 });
    assert.equal(r.skipped, 'window');
    assert.equal(s.g.ada_caught_n, 1);
    s.wall.t += 2;
    push(s, 'ada', -10, { window: 60, cap: 2 });
    assert.equal(s.g.ada_caught_n, 2);
    s.wall.t += 600;
    const c = push(s, 'ada', -10, { window: 60, cap: 2 });
    assert.equal(c.skipped, 'cap');
    assert.equal(s.service.getInfluence('ada'), -20);
});

test('a reload inside the window keeps it; a game-clock rewind does not reopen it', () => {
    const s = setup();
    push(s, 'ada', -10, { window: 60, cap: 2 });
    const saved = { ...s.g };
    const r = setup({ saved });
    r.wall.t = s.wall.t + 5;
    assert.equal(push(r, 'ada', -10, { window: 60, cap: 2 }).skipped, 'window');
    r.clock.t -= 100000; // the game clock goes backwards
    assert.equal(push(r, 'ada', -10, { window: 60, cap: 2 }).skipped, 'window');
    r.wall.t -= 30; // the wall clock set back: still inside
    assert.equal(push(r, 'ada', -10, { window: 60, cap: 2 }).skipped, 'window');
});

test('once: a named bool applies a change a single time', () => {
    const s = setup();
    push(s, 'ada', -5, { once: 'ada_once_x' });
    assert.equal(push(s, 'ada', -5, { once: 'ada_once_x' }).skipped, 'once');
    assert.equal(s.service.getInfluence('ada'), -5);
});

test('exactly one of delta and set; an unknown npc does nothing', () => {
    const s = setup();
    assert.equal(quiet(() => s.service.applyAction({ npc: 'ada', delta: -5, set: 0 })), null);
    assert.equal(quiet(() => s.service.applyAction({ npc: 'nobody', delta: -5 })), null);
});

test('cascade: friend takes one step once, never chains, never into Burned', async () => {
    const s = setup();
    quiet(() => s.service.setInfluence('ada', -70, 'test'));
    assert.equal(s.service.getInfluence('ben'), -20);
    assert.equal(s.g.ben_cascade_heard, true);
    assert.equal(s.g.ben_burned, false);
    assert.equal(s.g.ada_burned, true);
    // ben going Burned later does not cascade back to a Burned ada, and nothing chains
    quiet(() => s.service.setInfluence('ben', -70, 'test'));
    assert.equal(s.service.getInfluence('ada'), -70);
});

test('cascade fires once: a second Burned of the pair does not drop the friend again', () => {
    const s = setup();
    quiet(() => s.service.setInfluence('ada', -70, 'test'));
    quiet(() => s.service.setInfluence('ben', -5, 'test')); // ben recovers a little (not from Burned)
    s.g.ada_burned = true;
    quiet(() => s.service.setInfluence('ada', -80, 'test'));
    assert.equal(s.service.getInfluence('ben'), -5);
});

test('cascade clamps to one stage and stops above Burned', () => {
    const s = setup();
    quiet(() => s.service.setInfluence('ben', -45, 'test')); // Cold
    quiet(() => s.service.setInfluence('ada', -70, 'test'));
    assert.equal(s.service.getInfluence('ben'), -59);
    assert.equal(s.g.ben_burned, false);
});

test('cascade never reaches a character with no friend (Kwame) and never from Kwame', () => {
    const sc = scenario();
    sc.social.characters.ada.friend = 'kwame';
    const s = setup({ sc });
    quiet(() => s.service.setInfluence('ada', -70, 'test'));
    assert.equal(s.service.getInfluence('kwame'), 0);
    quiet(() => s.service.setInfluence('kwame', -70, 'test'));
    assert.equal(s.service.getInfluence('ada'), -70);
});

test('cascade ends no chat: only the Burned NPC runs endConversation', () => {
    const s = setup();
    quiet(() => s.service.setInfluence('ada', -70, 'test'));
    assert.equal(s.calls.end.length, 1);
    const ended = s.dispatcher.emitted.filter(([e]) => e === 'social_conversation_ended');
    const ofChar = (c) => ended.filter(([, d]) => d.character === c).length;
    assert.equal(s.service.getInfluence('ben'), -20, 'the cascade did land on ben');
    assert.equal(ofChar('ben'), 0, 'no end for the cascade side');
    assert.equal(s.calls.end.length, 1);
    assert.equal(s.calls.end[0].character, 'ada');
});

test('recovery: a rise from Cool or Cold works once, never from Burned', () => {
    const cool = setup();
    quiet(() => cool.service.setInfluence('ada', -25, 'test'));
    assert.equal(quiet(() => cool.service.applyAction({ npc: 'ada', set: 0, reason: 'thaw' })).applied, true);
    assert.equal(cool.service.getInfluence('ada'), 0);
    const cold = setup();
    quiet(() => cold.service.setInfluence('ada', -45, 'test'));
    quiet(() => cold.service.applyAction({ npc: 'ada', set: -20, reason: 'thaw', oneStage: true }));
    assert.equal(cold.service.getInfluence('ada'), -20);
    const burned = setup();
    quiet(() => burned.service.setInfluence('ada', -70, 'test'));
    const r = quiet(() => burned.service.applyAction({ npc: 'ada', set: -20, reason: 'thaw' }));
    assert.equal(r.skipped, 'burned');
    assert.equal(burned.service.getInfluence('ada'), -70);
    assert.equal(quiet(() => burned.service.applyAction({ npc: 'ada', delta: 10 })).skipped, 'burned');
});

test('a negative change syncs at once (microtask); a positive one does not', async () => {
    const s = setup();
    const before = s.calls.syncs;
    push(s, 'ada', -10);
    assert.equal(s.calls.syncs, before, 'not synchronous: after the current Continue ends');
    await flush();
    assert.equal(s.calls.syncs, before + 1);
    quiet(() => s.service.setInfluence('ada', 5, 'test'));
    await flush();
    assert.equal(s.calls.syncs, before + 1);
});

test('a windowed, capped negative push sends one sync, not two', async () => {
    const s = setup();
    const before = s.calls.syncs;
    push(s, 'ada', -10, { window: 60, cap: 2 });
    await flush();
    assert.equal(s.calls.syncs, before + 1);
});

test('fail a push, reload at once: influence and _refused are both kept', async () => {
    const sc = scenario();
    sc.globalVariables.ada_show_refused = false;
    const s = setup({ sc });
    // A stand-in for the server row: what stateSync.sync() would have saved when it ran.
    const server = {};
    window.stateSync.sync = () => { Object.assign(server, JSON.parse(JSON.stringify(window.gameState.globalVariables))); };
    // One Continue(): ink writes _refused first, then calls se_influence(-20). inkjs holds an ink
    // assignment back until Continue() ends, so the write reaches gameState afterwards.
    const held = [];
    const continueStep = () => {
        held.push(['ada_show_refused', true]);
        push(s, 'ada', -20, { reason: 'push failed' });
    };
    continueStep();
    for (const [k, v] of held) window.gameState.globalVariables[k] = v; // Continue() ends: the held write lands
    await flush();                                                        // then the microtask sync runs
    assert.equal(server.ada_influence, -20, 'the influence change reached the saved row');
    assert.equal(server.ada_show_refused, true, 'the refusal reached the saved row');
    assert.equal(server.ada_wary, true, 'the stage flag too');
    // Reload at once: a new game state built from the saved row, not from the live one.
    const reloaded = setup({ sc, saved: server });
    assert.equal(reloaded.service.getInfluence('ada'), -20);
    assert.equal(reloaded.g.ada_show_refused, true);
});

test('fail a push through the ink se_influence external, reload at once: influence and _refused both kept', async () => {
    const sc = scenario();
    sc.globalVariables.ada_show_refused = false;
    const s = setup({ sc });
    const server = {};
    window.stateSync.sync = () => { Object.assign(server, JSON.parse(JSON.stringify(window.gameState.globalVariables))); };
    // The real binding path: bindInfluenceExternals hands inkjs the function it will call from the story
    const bound = {};
    s.service.bindInfluenceExternals({ bindExternalFunction: (name, fn) => { bound[name] = fn; } }, { characterId: 'ada', runId: 7 });
    assert.equal(typeof bound.se_influence, 'function');
    // One Continue(): the held `~ _refused = true` write, then se_influence(-20) from the failed push
    const held = [['ada_show_refused', true]];
    const band = quiet(() => bound.se_influence(-20, 'push failed'));
    assert.equal(band, 1, 'the external returns the new band (Cool) for ink to branch on');
    for (const [k, v] of held) window.gameState.globalVariables[k] = v; // Continue() ends: the held write lands
    await flush();
    assert.equal(server.ada_influence, -20, 'the external change reached the saved row');
    assert.equal(server.ada_show_refused, true);
    const reloaded = setup({ sc, saved: server });
    assert.equal(reloaded.service.getInfluence('ada'), -20);
    assert.equal(reloaded.g.ada_show_refused, true);
});

// ---- M1: a reload must not wipe a flag a scenario mapping set directly ---------------------------------------

const renderLodge = () => {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(join(js, '../../../scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
};

test('a band that owns a flag wipes a directly-set flag at construction; a band that does not own it keeps it', () => {
    const owning = scenario(); // the test scenario's wary band owns ada_wary with clearOnRearm
    const a = setup({ sc: owning, saved: { ada_wary: true } });
    assert.equal(a.g.ada_wary, false, 'pins the engine rule: an owned band flag follows the influence number');
    const free = scenario();
    free.social.characters.ada.thresholds[0].effects[0] = { type: 'setGlobal', global: 'ada_wary', value: true };
    const b = setup({ sc: free, saved: { ada_wary: true } });
    assert.equal(b.g.ada_wary, true, 'no clearOnRearm: a mapping-set flag survives a reload');
});

test('eh_lodge: no eventMapping writes a wary flag (MCI G: catches go through the influence action, the band sets wary), and no band owns one that a mapping sets', () => {
    const lodge = renderLodge();
    const mapped = new Set();
    const walk = (n) => {
        if (Array.isArray(n)) return n.forEach(walk);
        if (!n || typeof n !== 'object') return;
        if (n.setGlobal && typeof n.setGlobal === 'object') Object.keys(n.setGlobal).forEach(k => mapped.add(k));
        Object.values(n).forEach(walk);
    };
    walk(lodge.rooms);
    assert.deepEqual([...mapped].filter(k => /^ded_l_.+_wary$/.test(k)), [], 'no mapping sets a ded_l_<s>_wary flag');
    for (const [id, c] of Object.entries(lodge.social.characters)) {
        for (const t of c.thresholds || []) for (const e of t.effects || []) {
            if (e.type === 'setGlobal' && e.clearOnRearm === true && mapped.has(e.global)) assert.fail(`${id}:${e.global} is band-owned and mapping-set`);
        }
    }
    // A reload keeps a band-set wary flag at influence 0 for every suspect with a character entry (T805: no clearOnRearm on the wary band)
    const sc = { globalVariables: lodge.globalVariables, social: lodge.social };
    for (const id of ['ded_l_quayle', 'ded_l_menon', 'ded_l_oduya', 'ded_l_wrona', 'ded_l_hargreaves', 'ded_l_steward', 'ded_l_secretary']) {
        const r = setup({ sc, saved: { [`${id}_wary`]: true, [`${id}_influence`]: 0 } });
        assert.equal(r.g[`${id}_wary`], true, `${id}_wary survives a reload`);
    }
});

// ---- m3: a cascade queued from report() runs at once ----------------------------------------------------------

test('a cascade effect on a reports threshold runs when report() returns, not at the next unrelated change', () => {
    const sc = scenario();
    sc.social.characters.ada.thresholds.push({ id: 'reports', at: -90, effects: [{ type: 'cascade' }] });
    const s = setup({ sc });
    const r = quiet(() => s.service.report('ada', 'test'));
    assert.equal(r.reported, true);
    assert.equal(s.service.getInfluence('ben'), -20, 'the friend dropped one step during report()');
    assert.equal(s.g.ben_cascade_heard, true);
    assert.equal(s.service.deferred.length, 0, 'nothing left queued');
});

// ---- m4: Burned is not "reported" -----------------------------------------------------------------------------

test('Burned reads as band 2 (refusing), never 3 (reported), through getBand and bandForLatched; a lockout still makes it 4', () => {
    const s = setup();
    quiet(() => s.service.setInfluence('ada', -70, 'test'));
    assert.equal(s.service.getBand('ada'), 2);
    const t = (id, effects = []) => ({ id, effects });
    assert.equal(bandForLatched([t('burned')], ['burned']), 2);
    assert.equal(bandForLatched([t('cold')], ['cold']), 2);
    assert.equal(bandForLatched([t('burned', [{ type: 'lockout' }])], ['burned']), 4);
    assert.equal(bandForLatched([t('reports')], ['reports']), 3, 'a genuine report is still 3');
});
