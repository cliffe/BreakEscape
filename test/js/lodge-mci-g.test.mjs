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
copy('utils/global-condition.js', 'global-condition.mjs');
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
        assert.deepEqual(t.actions, [{ type: 'influence', npc: t.actions[0].npc, delta: -20, reason: 'caught', window: 60, cap: 2, oneStage: true }], id);
    }
    assert.ok(!/_wary": true/.test(JSON.stringify(lodge.rooms)), 'no eventMapping sets wary');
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

test('one catch never moves an NPC more than one stage: -35 to Cold (-55), a Friendly -90 start never skips Cool and Cold', () => {
    const a = setup({ saved: { ded_l_wrona_influence: -35 } });
    a.dispatcher.emit('npc_caught_at_post:ded_l_wrona', { npcId: 'ded_l_wrona' });
    assert.equal(inf(a, 'ded_l_wrona'), -55, 'Cool to Cold, no further');
    assert.equal(a.g.ded_l_wrona_burned, false);
    const b = setup({ saved: { ded_l_wrona_influence: -10 } });
    b.dispatcher.emit('npc_caught_at_post:ded_l_wrona', { npcId: 'ded_l_wrona' });
    assert.equal(inf(b, 'ded_l_wrona'), -30, 'a plain -20 is not clamped when it stays inside one stage');
    // the clamp itself: a stronger action never passes a second boundary
    const c = setup();
    quiet(() => c.service.applyAction({ npc: 'ded_l_wrona', delta: -70, oneStage: true }, {}));
    assert.equal(inf(c, 'ded_l_wrona'), -39, 'Friendly stops at the last Cool value');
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

test('the post catch prices the same, for all six owners including Siobhan', () => {
    for (const s of ['menon', 'oduya', 'wrona', 'quayle', 'hargreaves', 'secretary']) {
        const t = setup();
        t.dispatcher.emit(`npc_caught_at_post:ded_l_${s}`, { npcId: `ded_l_${s}` });
        assert.equal(inf(t, `ded_l_${s}`), -20, s);
        assert.equal(t.g[`ded_l_${s}_caught_n`], 1, s);
    }
});

test('a machine entry with the owner at their post is a catch; with the owner away, or a tap that only opens the examine panel, it moves nothing', () => {
    const machines = [['oduya', 'lodge_oduya_phone'], ['hargreaves', 'lodge_hargreaves_phone'], ['menon', 'lodge_av_laptop'], ['secretary', 'lodge_siobhan_pc']];
    for (const [s, item] of machines) {
        const t = setup();
        t.dispatcher.emit('item_unlocked', { itemId: item, method: 'pin' });
        assert.equal(inf(t, `ded_l_${s}`), -20, `${s}: owner present`);
        const away = setup({ saved: { [`lodge_away_ded_l_${s}`]: true } });
        away.dispatcher.emit('item_unlocked', { itemId: item, method: 'pin' });
        assert.equal(inf(away, `ded_l_${s}`), 0, `${s}: owner away`);
        const tap = setup();
        for (let i = 0; i < 5; i++) tap.dispatcher.emit('object_interacted', { objectName: lodge.rooms ? `${s}'s phone` : '', objectType: 'phone', roomId: 'x' });
        assert.equal(inf(tap, `ded_l_${s}`), 0, `${s}: a passive tap moves nothing`);
        assert.equal(tap.g[`ded_l_${s}_wary`], false, `${s}: and sets no wary`);
    }
    const other = setup();
    other.dispatcher.emit('item_unlocked', { itemId: 'lodge_key_safe', method: 'pin' });
    for (const s of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves', 'secretary']) assert.equal(inf(other, `ded_l_${s}`), 0, `the key safe is nobody's machine (${s})`);
});

test('a wrong accusation sets the target to Burned (and only the target), whatever their stage', () => {
    for (const s of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        const list = lodge.social.deduction.stakes.suspects[`ded_l_${s}`].onWrongGuilty;
        const act = list.find(a => a.type === 'influence');
        assert.deepEqual(act, { type: 'influence', npc: `ded_l_${s}`, set: -60, reason: 'wrong_accusation' }, s);
        for (const start of [0, -25, -45]) {
            const t = setup({ saved: start ? { [`ded_l_${s}_influence`]: start } : {} });
            quiet(() => t.service.applyAction(act, {}));
            assert.equal(inf(t, `ded_l_${s}`), -60, `${s} from ${start}`);
            assert.equal(t.g[`ded_l_${s}_burned`], true, `${s} from ${start}: burned`);
        }
    }
});
