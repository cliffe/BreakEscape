// eh_lodge (blind play 9D item 4): every live handler text waits until no other screen is open. Each sendTimedMessage on
// the handler has waitUntilIdle with a maxWaitMs of at least five minutes, none skips the wait (urgent or
// deliverWhileTalking), and each names a skipIfGlobal so a text that went stale while waiting is dropped when it would
// show. Retired mappings ("condition": "false") never fire and are left as they are.
// Run with: node test/js/lodge-handler-texts-wait.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function render(fed) {
    const src = erb.replace(/<% cp_fed = (true|false) %>/, `<% cp_fed = ${fed} %>`);
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: src, encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

for (const fed of [true, false]) {
    test(`every live handler text waits for a clear screen, cp_fed ${fed}`, () => {
        const sc = render(fed);
        const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
        const live = handler.eventMappings.filter((m) => m.sendTimedMessage && m.condition !== 'false');
        assert.ok(live.length >= 20, `found ${live.length} live handler texts`);
        for (const m of live) {
            const t = m.sendTimedMessage;
            const label = `${m.eventPattern}: ${t.message}`;
            assert.equal(t.waitUntilIdle, true, `waitUntilIdle on ${label}`);
            // The one exception: the news of the missing guest's loss reaches the player within a minute of it.
            if (m.setGlobal?.lodge_guest_loss_told) assert.ok(t.delay + t.maxWaitMs <= 60 * 1000, `inside a minute on ${label}`);
            else assert.ok(t.maxWaitMs >= 5 * 60 * 1000, `maxWaitMs of five minutes or more on ${label}`);
            assert.notEqual(t.urgent, true, `no urgent on ${label}`);
            assert.notEqual(t.deliverWhileTalking, true, `no deliverWhileTalking on ${label}`);
            assert.equal(typeof t.skipIfGlobal, 'string', `skipIfGlobal on ${label}`);
            assert.ok(Object.prototype.hasOwnProperty.call(sc.globalVariables, t.skipIfGlobal),
                `${t.skipIfGlobal} is declared (${label})`);
        }
        const errand = live.find((m) => m.eventPattern === 'npc_picked_up:*');
        const seal = live.find((m) => m.eventPattern === 'global_variable_changed:pq_seal');
        assert.ok(errand && seal, 'the errand and seal texts are live');
    });
}

// Blind play 9D item 2: one early laptop text, once, only if the laptop was never opened, never once a scripted fight
// or the finale has begun. The laptop is in the shared start kit, so every role holds it.
for (const fed of [true, false]) {
    test(`the early laptop text, cp_fed ${fed}`, () => {
        const sc = render(fed);
        assert.ok((sc.startItemsInInventory || []).some((i) => i.laptopDesktop === true), 'the laptop is in the shared start kit');
        assert.ok(sc.playerRoles.every((r) => !(r.items || []).some((i) => i?.laptopDesktop)), 'no role carries a laptop of its own');
        assert.equal(sc.globalVariables.lodge_laptop_opened, false);
        assert.equal(sc.globalVariables.lodge_laptop_nudge, false);
        const t = sc.timers.find((x) => x.id === 'lodge_laptop_nudge_t');
        assert.ok(t, 'timer exists in both renders');
        assert.equal(t.startOnGlobal, 'lodge_evening_started');
        assert.ok(t.delayMs >= 3 * 60 * 1000 && t.delayMs <= 8 * 60 * 1000, 'a few minutes in, inside the first ten');
        assert.equal(t.waitUntilIdle, true);
        assert.equal(t.cancelOnGlobal, 'lodge_laptop_opened');
        for (const g of ['lodge_laptop_opened', 'lodge_deep_a_line', 'lodge_deep_b_seen', 'pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale', 'pq_finale', 'lodge_gone_below']) {
            assert.ok(t.condition.includes(`!globalVars.${g}`), `timer skips on ${g}`);
        }
        assert.deepEqual(t.setGlobal, { lodge_laptop_nudge: true });
        const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    // Order is pinned up to the Deep One's warning text; later work appends after it (older indexes still hold)
    const pinned = handler.eventMappings.slice(0, handler.eventMappings.findIndex((m) => m.eventPattern === 'global_variable_changed:tide_deep_warned') + 1);
        // The gun warning pair follows it, then the Deep One's warning text (tide slice 5).
        const [opened, nudge] = pinned.slice(-5, -3);
        assert.deepEqual(pinned.slice(-3).map((m) => m.eventPattern),
            ['item_picked_up:revolver', 'global_variable_changed:lodge_gun_warned', 'global_variable_changed:tide_deep_warned']);
        assert.equal(opened.eventPattern, 'laptop_desktop_opened');
        assert.deepEqual(opened.setGlobal, { lodge_laptop_opened: true });
        assert.equal(nudge.eventPattern, 'global_variable_changed:lodge_laptop_nudge');
        assert.equal(nudge.onceOnly, true);
        assert.match(nudge.condition, /!globalVars\.lodge_laptop_opened/);
        assert.equal(nudge.sendTimedMessage.skipIfGlobal, 'lodge_laptop_opened');
        assert.equal(nudge.sendTimedMessage.message,
            "Your laptop can get into machines you can't walk up to. It needs a network first: open its Networks app and join the guest Wi-Fi.");
    });
}
