// eh_lodge (C2 item 7): while the Deep One is in, the members run out to their exit rooms and come back only once it is
// down (tide_maps in the scenario). One Handler text says so on its arrival, once a game, with a load twin for an
// arrival written while the page was away. It never sends once the creature is down or the finale has begun, and a
// text still waiting when it is cleared is dropped (skipIfGlobal tide_deep_clear).
// Conditions go through the real safeEvaluateCondition.
// Run with: node test/js/lodge-deep-hide-text.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

globalThis.window = globalThis.window || {};
window.gameState = { globalVariables: {} };
const { safeEvaluateCondition } = await import('../../public/break_escape/js/systems/npc-manager.js');

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function render(fed) {
    const src = erb.replace(/<% cp_fed = (true|false) %>/, `<% cp_fed = ${fed} %>`);
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: src, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const TEXT = "The members have run for cover. They'll stay hidden while that thing is loose.";

for (const fed of [true, false]) {
    const sc = render(fed);
    const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const rows = handler.eventMappings.filter((m) => m.setGlobal?.lodge_deep_hide_told === true);

    function game(saved = {}) {
        const G = { ...sc.globalVariables, ...saved };
        window.gameState.globalVariables = G;
        const g = { G, texts: [] };
        const fired = new Set();
        g.emit = (event, data = {}) => {
            handler.eventMappings.forEach((m, i) => {
                if (m.eventPattern !== event) return;
                if (m.onceOnly && fired.has(i)) return;
                if (m.condition !== undefined && !safeEvaluateCondition(m.condition, data)) return;
                if (m.onceOnly) fired.add(i);
                for (const [k, v] of Object.entries(m.setGlobal || {})) G[k] = v;
                if (m.sendTimedMessage?.message === TEXT && G[m.sendTimedMessage.skipIfGlobal] !== true) g.texts.push(TEXT);
            });
        };
        g.set = (k, v) => { G[k] = v; g.emit(`global_variable_changed:${k}`, { name: k, value: v }); };
        return g;
    }

    test(`two rows, after the wrong-knockout warning, cp_fed ${fed}`, () => {
        assert.equal(rows.length, 2);
        assert.equal(sc.globalVariables.lodge_deep_hide_told, false);
        const at = handler.eventMappings.indexOf(rows[0]);
        assert.equal(handler.eventMappings[at - 1].setGlobal?.lodge_wronged_warned, true);
        assert.equal(handler.eventMappings[at + 1], rows[1]);
        assert.deepEqual(rows.map((m) => m.eventPattern), ['global_variable_changed:tide_deep_in', 'game_loaded']);
        for (const m of rows) {
            assert.equal(m.onceOnly, true);
            assert.equal(m.sendTimedMessage.message, TEXT);
            assert.equal(m.sendTimedMessage.waitUntilIdle, true);
            assert.ok(m.sendTimedMessage.maxWaitMs >= 5 * 60 * 1000);
            assert.equal(m.sendTimedMessage.skipIfGlobal, 'tide_deep_clear');
        }
        // the text is true in every deal: every member runs from the Deep One
        const members = Object.entries(sc.social.deduction.quests).filter(([, q]) => q.countsToGate === true).map(([s]) => s);
        assert.equal(members.length, 5);
        for (const s of members) {
            const npc = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === s);
            assert.ok(npc.eventMappings.some((m) => m.eventPattern === 'global_variable_changed:tide_deep_in' && m.walkOut), `${s} runs`);
        }
    });

    test(`once on arrival, not again after a reload, cp_fed ${fed}`, () => {
        const g = game();
        g.set('tide_deep_in', true);
        assert.deepEqual(g.texts, [TEXT]);
        g.emit('game_loaded');
        assert.deepEqual(g.texts, [TEXT]);
        const again = game({ tide_deep_in: true, lodge_deep_hide_told: true });
        again.emit('game_loaded');
        assert.deepEqual(again.texts, []);
    });

    test(`an arrival while the page was away is told on load, cp_fed ${fed}`, () => {
        const g = game({ tide_deep_in: true });
        g.emit('game_loaded');
        assert.deepEqual(g.texts, [TEXT]);
    });

    test(`never once it is down or the finale has begun, cp_fed ${fed}`, () => {
        for (const extra of [{ tide_deep_down: true, tide_deep_clear: true }, { pq_finale: true }]) {
            const g = game({ tide_deep_in: true, ...extra });
            g.emit('game_loaded');
            assert.deepEqual(g.texts, []);
        }
        const late = game({ pq_finale: true });
        late.set('tide_deep_in', true);
        assert.deepEqual(late.texts, []);
    });
}
