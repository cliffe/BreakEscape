// eh_lodge (C2 item 5): one Handler text a game, after the first wrong knockout. Every member's onWronged emits
// lodge_settle_wronged:<s>. The text opens with "That one was honest" only once the game has said so (the tide bar,
// shown from lodge_evening_started, names the member as no cultist; or a tapped search played the member's own line);
// otherwise it is the second sentence alone. Never twice, never after a reload, never once the player has gone below.
// Conditions go through the real safeEvaluateCondition; a ':*' pattern matches by prefix, as npc-events.js does.
// Run with: node test/js/lodge-wronged-warning.test.mjs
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

const FULL = "That one was honest. Keep getting it wrong and they'll finish the rite.";
const SHORT = "Keep getting it wrong and they'll finish the rite.";
const matches = (pattern, event) => pattern === event || (pattern.endsWith('*') && event.startsWith(pattern.slice(0, -1)));

for (const fed of [true, false]) {
    const sc = render(fed);
    const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const rows = handler.eventMappings.filter((m) => m.eventPattern === 'lodge_settle_wronged:*');

    // A small game: saved globals, the handler's mappings as the engine runs them (onceOnly per page load)
    function game(saved = {}) {
        const G = { ...sc.globalVariables, lodge_evening_started: true, ...saved };
        window.gameState.globalVariables = G;
        const g = { G, texts: [] };
        const fired = new Set();
        g.emit = (event, data) => {
            handler.eventMappings.forEach((m, i) => {
                if (!matches(m.eventPattern, event)) return;
                if (m.onceOnly && fired.has(i)) return;
                if (m.condition !== undefined && !safeEvaluateCondition(m.condition, data)) return;
                if (m.onceOnly) fired.add(i);
                for (const [k, v] of Object.entries(m.setGlobal || {})) G[k] = v;
                // skipIfGlobal is read when the text would show (after the wait)
                if (m.sendTimedMessage && G[m.sendTimedMessage.skipIfGlobal] !== true) g.texts.push(m.sendTimedMessage.message);
            });
        };
        g.wronged = (s, tapped) => g.emit(`lodge_settle_wronged:${s}`, { source: 'deduction_server', ...(tapped ? { searchTapped: true } : {}) });
        return g;
    }

    test(`the rows are appended last and wait for a clear screen, cp_fed ${fed}`, () => {
        assert.equal(rows.length, 3);
        // appended after the last row before them (the lost evening's closing scene), so older indexes hold
        const at = handler.eventMappings.findIndex((m) => m.setGlobal?.lodge_fed_speaks === true) + 1;
        assert.ok(at > 0);
        assert.deepEqual(handler.eventMappings.slice(at, at + 3), rows, 'the three rows follow it, together');
        assert.equal(sc.globalVariables.lodge_wronged_warned, false);
        for (const m of rows) {
            assert.equal(m.onceOnly, true);
            assert.equal(m.cooldown, 0);
            assert.deepEqual(m.setGlobal, { lodge_wronged_warned: true });
            const t = m.sendTimedMessage;
            assert.equal(t.waitUntilIdle, true);
            assert.ok(t.maxWaitMs >= 5 * 60 * 1000);
            assert.equal(t.skipIfGlobal, 'lodge_gone_below');
            assert.ok(t.message.split(/\s+/).length <= 25);
        }
        // every member's onWronged emits the event the rows listen for
        const members = Object.entries(sc.social.deduction.quests).filter(([, q]) => q.countsToGate === true);
        assert.equal(members.length, 5);
        for (const [s, q] of members) {
            assert.ok((q.onWronged || []).some((a) => a.type === 'emit_event' && a.event_name === `lodge_settle_wronged:${s}`), s);
        }
    });

    test(`once a game, the full line once the tide bar is up, cp_fed ${fed}`, () => {
        for (const tapped of [true, false]) {
            const g = game();
            g.wronged('ded_l_menon', tapped);
            assert.deepEqual(g.texts, [FULL]);
            assert.equal(g.G.lodge_wronged_warned, true);
            g.wronged('ded_l_oduya', true);
            g.wronged('ded_l_quayle', false);
            assert.deepEqual(g.texts, [FULL], 'no second warning');
        }
    });

    test(`before the tide bar shows, the first sentence only after a tapped search, cp_fed ${fed}`, () => {
        let g = game({ lodge_evening_started: false });
        g.wronged('ded_l_wrona', true);
        assert.deepEqual(g.texts, [FULL]);
        g = game({ lodge_evening_started: false });
        g.wronged('ded_l_wrona', false);
        assert.deepEqual(g.texts, [SHORT]);
        g.wronged('ded_l_hargreaves', true);
        assert.deepEqual(g.texts, [SHORT], 'no second warning');
    });

    test(`not after a reload, not after going below, cp_fed ${fed}`, () => {
        const first = game();
        first.wronged('ded_l_menon', true);
        // reload: mappings fresh, the saved global kept; the settle replays without a tap
        const again = game({ lodge_wronged_warned: first.G.lodge_wronged_warned });
        again.wronged('ded_l_menon', false);
        again.wronged('ded_l_oduya', true);
        assert.deepEqual(again.texts, []);
        // a settle at or after going below says nothing
        const below = game({ lodge_gone_below: true });
        below.wronged('ded_l_menon', false);
        assert.deepEqual(below.texts, []);
        const finale = game({ pq_finale: true });
        finale.wronged('ded_l_menon', true);
        assert.deepEqual(finale.texts, []);
    });
}
