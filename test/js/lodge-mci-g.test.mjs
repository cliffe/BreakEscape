// MCI slice G (catches): the real eh_lodge scenario's catch triggers, run through the real influence service and the
// real scenario-trigger runner. Event in, delta out: -20 per deliberate catch, one counted per NPC per 60 s of wall
// clock, two per evening, one stage at most, nothing for a passive tap, nothing for a reload inside the window.
// Run with: node test/js/lodge-mci-g.test.mjs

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
const dir = mkdtempSync(join(tmpdir(), 'lodge-mci-g-'));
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
const { installSocialInfluence } = await import(pathToFileURL(join(dir, 'social-influence.mjs')).href);
const { installScenarioTriggers } = await import(pathToFileURL(join(dir, 'scenario-triggers.mjs')).href);

const quiet = (fn) => {
    const { log, warn } = console;
    console.log = () => {}; console.warn = () => {};
    try { return fn(); } finally { console.log = log; console.warn = warn; }
};
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(here, '../../scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const lodge = JSON.parse(r.stdout);

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

function setup({ saved = {}, wall = 1_700_000_000, start = {} } = {}) {
    const manager = new StateManager();
    const dispatcher = makeDispatcher();
    const clock = { t: 1000 };
    const w = { t: wall };
    const globalVariables = { ...lodge.globalVariables, ...start, ...saved };
    globalThis.window = {
        gameScenario: lodge,
        gameState: { globalVariables },
        eventDispatcher: dispatcher,
        npcConversationStateManager: manager,
        npcManager: { inkEngineCache: new Map() },
        stateSync: { sync: () => {} }
    };
    manager.setDeclaredGlobals(Object.keys(lodge.globalVariables));
    const hooks = { now: () => clock.t, wallSeconds: () => w.t, toast: () => {}, endConversation: () => {}, setHostile: () => {} };
    const service = quiet(() => installSocialInfluence({ scenario: lodge, dispatcher, hooks }));
    // Only the catch triggers: the rest of the scenario's triggers need the whole game
    const triggers = lodge.triggers.filter(t => /^t_lodge_catch_/.test(t.id));
    const applyActions = (actions) => actions.forEach(a => quiet(() => service.applyAction(a, {})));
    window.applyActions = applyActions;
    assert.ok(installScenarioTriggers({ scenario: { triggers }, dispatcher, applyActions }), 'catch triggers installed');
    dispatcher.emit('game_loaded', {});
    return { service, g: globalVariables, w, dispatcher };
}
const inf = (s, id) => s.service.getInfluence(id);

test('the real scenario has the 15 catch triggers and no mapping or trigger writes a wary flag', () => {
    const ids = lodge.triggers.filter(t => /^t_lodge_catch_/.test(t.id)).map(t => t.id);
    assert.equal(ids.length, 15);
    for (const id of ids) {
        const t = lodge.triggers.find(x => x.id === id);
        assert.equal(t.once, false, id);
        assert.deepEqual(t.actions[0], { type: 'influence', npc: t.actions[0].npc, delta: -20, reason: 'caught', window: 60, cap: 2, oneStage: true, doing: t.actions[0].doing }, id);
        // EH catch cues: every catch shows its cause through the engine's Seen cue (apply-actions.js, reason
        // "caught", the action's `doing`); no trigger carries its own hint any more
        assert.ok(typeof t.actions[0].doing === 'string' && t.actions[0].doing.length > 0, id);
        assert.equal(t.actions.length, 1, id);
    }
    // JSON.stringify writes no space after the colon; walk every setGlobal block as well as the raw text
    for (const [label, part] of [['rooms', lodge.rooms], ['triggers', lodge.triggers]]) {
        const text = JSON.stringify(part);
        assert.ok(!/_wary":true/.test(text), `${label}: nothing writes a wary flag to true`);
        assert.ok(!/"global":"[a-z_]*_wary"/.test(text), `${label}: no setGlobal block names a wary flag`);
    }
    assert.ok(/_wary":true/.test('{"ded_l_x_wary":true}'), 'the pattern matches what JSON.stringify writes');
});

test('a deliberate pick in view: -20, Cool, the band sets wary, one catch counted', () => {
    for (const s of ['menon', 'oduya', 'wrona', 'quayle', 'hargreaves']) {
        const t = setup();
        t.dispatcher.emit('lockpick_used_in_view', { npcId: `ded_l_${s}`, lockable: { scenarioData: { id: 'x' } } });
        assert.equal(inf(t, `ded_l_${s}`), -20, s);
        assert.equal(t.g[`ded_l_${s}_wary`], true, `${s}: the band sets wary`);
        assert.equal(t.g[`ded_l_${s}_caught_n`], 1, s);
        assert.ok(t.g[`ded_l_${s}_caught_at`] > 0, s);
        for (const o of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) if (o !== s) assert.equal(inf(t, `ded_l_${o}`), 0, `${s} catch moves only the owner (${o})`);
    }
});

test('a second catch inside 60 s moves nothing; one after it counts; the third in an evening moves nothing', () => {
    const t = setup();
    const pick = () => t.dispatcher.emit('lockpick_used_in_view', { npcId: 'ded_l_oduya', lockable: { scenarioData: { id: 'lodge_oduya_briefcase' } } });
    pick();
    t.w.t += 59; pick(); pick();
    assert.equal(inf(t, 'ded_l_oduya'), -20, 'inside the window: nothing');
    assert.equal(t.g.ded_l_oduya_caught_n, 1);
    t.w.t += 2; pick();
    assert.equal(t.g.ded_l_oduya_caught_n, 2);
    assert.equal(inf(t, 'ded_l_oduya'), -40, 'the second catch from Cool takes it one stage down, to Cold');
    assert.equal(t.g.ded_l_oduya_cold, true);
    assert.equal(t.g.ded_l_oduya_burned, false);
    t.w.t += 600; pick();
    assert.equal(t.g.ded_l_oduya_caught_n, 2, 'cap of two');
    assert.equal(inf(t, 'ded_l_oduya'), -40, 'the third catch moves nothing');
});

test('one catch never moves an NPC more than one stage: -35 to Cold (-55), a -70 action from 0 stops at -39, short of Cold', () => {
    const a = setup({ saved: { ded_l_quayle_influence: -35 } });
    a.dispatcher.emit('npc_caught_at_post:ded_l_quayle', { npcId: 'ded_l_quayle', inMinigame: true });
    assert.equal(inf(a, 'ded_l_quayle'), -55, 'Cool to Cold, no further');
    assert.equal(a.g.ded_l_quayle_burned, false);
    const b = setup({ saved: { ded_l_quayle_influence: -10 } });
    b.dispatcher.emit('npc_caught_at_post:ded_l_quayle', { npcId: 'ded_l_quayle', inMinigame: true });
    assert.equal(inf(b, 'ded_l_quayle'), -30, 'a plain -20 is not clamped when it stays inside one stage');
    // the clamp itself: a stronger action never passes a second boundary
    const c = setup();
    quiet(() => c.service.applyAction({ npc: 'ded_l_wrona', delta: -70, oneStage: true }, {}));
    assert.equal(inf(c, 'ded_l_wrona'), -39, 'Friendly stops at the last Cool value');
});

test('Wrona: standing at his post when he comes back costs nothing; a pick open there, or a pick started in view, still does (owner, 18 Dec)', () => {
    const t = setup();
    t.dispatcher.emit('npc_caught_at_post:ded_l_wrona', { npcId: 'ded_l_wrona', playerDistance: 4, inMinigame: false });
    assert.equal(inf(t, 'ded_l_wrona'), 0, 'proximity alone no longer costs');
    assert.ok(!t.g.ded_l_wrona_caught_n, 'no catch counted');
    t.dispatcher.emit('lockpick_used_in_view', { npcId: 'ded_l_wrona', lockable: {} });
    assert.equal(inf(t, 'ded_l_wrona'), -20, 'the pick catch is untouched');
    const m = setup();
    m.dispatcher.emit('npc_caught_at_post:ded_l_wrona', { npcId: 'ded_l_wrona', playerDistance: 4, inMinigame: true });
    assert.equal(inf(m, 'ded_l_wrona'), -20, 'a pick open on his bag as he returns costs -20');
    m.dispatcher.emit('npc_caught_at_post:ded_l_wrona', { npcId: 'ded_l_wrona', inMinigame: true });
    assert.equal(inf(m, 'ded_l_wrona'), -20, 'inside the 60 s window a repeat moves nothing');
    const o = setup();
    o.dispatcher.emit('npc_caught_at_post:ded_l_oduya', { npcId: 'ded_l_oduya', inMinigame: true });
    assert.equal(inf(o, 'ded_l_oduya'), -20, 'the other five keep their post catch for an open minigame on the object');
});

test('a reload inside the window keeps it: the saved caught_at still blocks a second catch', () => {
    const t = setup();
    t.dispatcher.emit('lockpick_used_in_view', { npcId: 'ded_l_quayle', lockable: {} });
    const saved = { ...t.g };
    const again = setup({ saved, wall: t.w.t + 5 });
    again.dispatcher.emit('lockpick_used_in_view', { npcId: 'ded_l_quayle', lockable: {} });
    assert.equal(inf(again, 'ded_l_quayle'), -20, 'the reload did not reopen the window');
    assert.equal(again.g.ded_l_quayle_caught_n, 1);
});

test('all six post catches cost only with a minigame open on the home object: -20 once; standing near it moves nothing (owner, 18 Dec)', () => {
    for (const s of ['menon', 'oduya', 'wrona', 'quayle', 'hargreaves', 'secretary']) {
        const near = setup();
        near.dispatcher.emit(`npc_caught_at_post:ded_l_${s}`, { npcId: `ded_l_${s}`, playerDistance: 4, inMinigame: false });
        assert.equal(inf(near, `ded_l_${s}`), 0, `${s}: proximity alone costs nothing`);
        assert.ok(!near.g[`ded_l_${s}_caught_n`], `${s}: no catch counted`);
        const t = setup();
        t.dispatcher.emit(`npc_caught_at_post:ded_l_${s}`, { npcId: `ded_l_${s}`, inMinigame: true });
        assert.equal(inf(t, `ded_l_${s}`), -20, s);
        assert.equal(t.g[`ded_l_${s}_caught_n`], 1, s);
    }
});

test('each of the six post-catch triggers in the scenario carries where.inMinigame, and the old proximity scold mappings are retired in place', () => {
    const sc = lodge;
    for (const s of ['menon', 'oduya', 'wrona', 'quayle', 'hargreaves', 'secretary']) {
        const tr = sc.triggers.find((x) => x.id === `t_lodge_catch_${s}_post`);
        assert.ok(tr, s);
        assert.deepEqual(tr.where, { inMinigame: true }, s);
    }
    const npcs = [];
    const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { if (Array.isArray(n.eventMappings)) npcs.push(n); Object.values(n).forEach(walk); } };
    walk(sc);
    const live = npcs.flatMap((n) => n.eventMappings).filter((m) => /^npc_caught_at_post:/.test(m.eventPattern || ''));
    assert.equal(live.length, 0, 'no NPC keeps a live npc_caught_at_post scold bark');
});

test('a machine entry with the owner at their post is a catch; with the owner away, or a tap that only opens the examine panel, it moves nothing', () => {
    const machines = [['oduya', 'lodge_oduya_phone'], ['hargreaves', 'lodge_hargreaves_phone'], ['menon', 'lodge_av_laptop'], ['secretary', 'lodge_siobhan_pc']];
    const realName = { oduya: "Oduya's phone", hargreaves: "Hargreaves's phone" };
    for (const [s, item] of machines) {
        const t = setup();
        t.dispatcher.emit('item_unlocked', { itemId: item, method: 'pin' });
        assert.equal(inf(t, `ded_l_${s}`), -20, `${s}: owner present`);
        const away = setup({ saved: { [`lodge_away_ded_l_${s}`]: true } });
        away.dispatcher.emit('item_unlocked', { itemId: item, method: 'pin' });
        assert.equal(inf(away, `ded_l_${s}`), 0, `${s}: owner away`);
        const tap = setup();
        // The real tap names, and the real phone bark mappings: a tap fires a bark only, never an influence or a global write
        for (let i = 0; i < 5; i++) tap.dispatcher.emit('object_interacted', { objectName: realName[s] || 'AV laptop', objectType: 'phone', roomId: 'x' });
        assert.equal(inf(tap, `ded_l_${s}`), 0, `${s}: a passive tap moves nothing`);
        assert.equal(tap.g[`ded_l_${s}_wary`], false, `${s}: and sets no wary`);
    }
    const npcs = Object.values(lodge.rooms).flatMap(room => room.npcs || []);
    const phoneMaps = npcs.flatMap(n => (n.eventMappings || []).filter(m => m.eventPattern === 'object_interacted' && /phone/.test(m.condition || '')));
    assert.ok(phoneMaps.length >= 2, 'both phone tap mappings found');
    for (const m of phoneMaps) assert.deepEqual(Object.keys(m).filter(k => !['_comment', 'eventPattern', 'condition', 'cooldown', 'bark'].includes(k)), [], 'a phone tap mapping is a bark only');
    // The new machine barks: one per laptop and PC, a bark only, on the same item and the same not-away condition
    for (const [s, item] of [['menon', 'lodge_av_laptop'], ['secretary', 'lodge_siobhan_pc']]) {
        const owner = npcs.find(n => n.id === `ded_l_${s}`);
        // PQ 7e: attacked replies (npc_attacked:*) are appended after it now, so it is the last item_unlocked mapping
        // Priya round 1 added a later item_unlocked mapping on Menon (the bag), so pick the last one that names this machine
        const last = owner.eventMappings.filter(m => m.eventPattern === 'item_unlocked' && (m.condition || '').includes(item)).pop();
        assert.ok(last, `${s}: has a machine bark mapping`);
        assert.ok(last.condition.includes(item) && last.condition.includes(`lodge_away_ded_l_${s}`), `${s}: same item and away flag`);
        assert.ok(typeof last.bark === 'string' && last.bark.length > 0 && !last.actions && !last.setGlobal, `${s}: a bark only`);
    }
    const other = setup();
    other.dispatcher.emit('item_unlocked', { itemId: 'lodge_key_safe', method: 'pin' });
    for (const s of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves', 'secretary']) assert.equal(inf(other, `ded_l_${s}`), 0, `the key safe is nobody's machine (${s})`);
});

test('a set to -60 (the Burned action) sets the target to Burned, whatever their stage; the cascade moves the friend one stage and never Kwame', () => {
    for (const s of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        // PQ 7e: the per-suspect stakes (onWrongGuilty) are gone with the accusation; the Burned set and the cascade are the
        // influence service's own, so the test applies the same action the old rows carried.
        assert.equal(lodge.social.deduction.stakes.suspects, undefined, 'no per-suspect stakes in the lodge now');
        const act = { type: 'influence', npc: `ded_l_${s}`, set: -60, reason: 'wrong_accusation' };
        for (const start of [0, -25, -45]) {
            const t = setup({ saved: start ? { [`ded_l_${s}_influence`]: start } : {} });
            quiet(() => t.service.applyAction(act, {}));
            assert.equal(inf(t, `ded_l_${s}`), -60, `${s} from ${start}`);
            assert.equal(t.g[`ded_l_${s}_burned`], true, `${s} from ${start}: burned`);
        }
        const friend = lodge.social.characters[`ded_l_${s}`].friend;
        assert.ok(friend && friend !== 'ded_l_barman', `${s}: has a friend that is not Kwame (${friend})`);
        const f = setup();
        quiet(() => f.service.applyAction(act, {}));
        assert.equal(inf(f, friend), -20, `${s}: the friend (${friend}) drops one stage`);
        assert.equal(f.g[`${friend}_cascade_heard`], true, `${s}: the friend heard`);
        assert.equal(f.g[`${friend}_burned`], false, `${s}: the friend is not burned`);
        assert.equal(inf(f, 'ded_l_barman'), 0, `${s}: Kwame never moves`);
        const low = setup({ saved: { [`${friend}_influence`]: -45 } });
        quiet(() => low.service.applyAction(act, {}));
        assert.equal(inf(low, friend), -59, `${s}: the cascade is clamped short of Burned (${friend})`);
        assert.equal(low.g[`${friend}_burned`], false, `${s}: ${friend} still not burned`);
    }
});

// Lodge follow-up 3 (catchConfirm): lockpick-catch.js asks before a pick only when the catch would cost. It asks the
// trigger runner (wouldFire) and the service (previewAction), both dry runs. Here with the real lodge.
test('catchConfirm dry runs: every watcher who can catch a pick is a member whose catch costs -20; nothing is written', () => {
    assert.equal(lodge.catchConfirm, true, 'the lodge opts in');
    const watchers = Object.values(lodge.rooms).flatMap(r => r.npcs || [])
        .filter(n => (n.eventMappings || []).some(m => m.eventPattern === 'lockpick_used_in_view' && m.conversationMode === 'person-chat'))
        .map(n => n.id).sort();
    assert.deepEqual(watchers, ['ded_l_hargreaves', 'ded_l_menon', 'ded_l_oduya', 'ded_l_quayle', 'ded_l_wrona'], 'only the five members can catch a pick');
    for (const id of watchers) {
        const t = setup();
        const before = JSON.stringify(t.g);
        const fire = window.scenarioTriggers.wouldFire('lockpick_used_in_view', { npcId: id, lockable: { scenarioData: { id: 'x' } } });
        assert.deepEqual(fire.map(f => f.id), [`t_lodge_catch_${id.slice(6)}_pick`], id);
        assert.equal(t.service.previewAction(fire[0].actions[0]), -20, id);
        assert.equal(JSON.stringify(t.g), before, `${id}: the dry runs write nothing`);
        assert.equal(inf(t, id), 0, id);
    }
    setup();
    assert.deepEqual(window.scenarioTriggers.wouldFire('lockpick_used_in_view', { npcId: 'someone_else' }), [], 'any other watcher: no cost trigger');
});

test('catchConfirm dry runs follow the window and cap: no cost inside 60 s or after two catches, so no question', () => {
    const t = setup();
    const id = 'ded_l_quayle';
    const preview = () => window.scenarioTriggers.wouldFire('lockpick_used_in_view', { npcId: id })
        .reduce((sum, f) => sum + f.actions.reduce((s, a) => s + (t.service.previewAction(a) || 0), 0), 0);
    const pick = () => t.dispatcher.emit('lockpick_used_in_view', { npcId: id, lockable: { scenarioData: { id: 'lodge_quayle_handbag' } } });
    assert.equal(preview(), -20);
    pick();
    assert.equal(preview(), 0, 'inside the window');
    t.w.t += 61;
    assert.equal(preview(), -20, 'after it');
    pick();
    t.w.t += 600;
    assert.equal(preview(), 0, 'cap of two');
    assert.equal(inf(t, id), -40, 'previews moved nothing');
});
