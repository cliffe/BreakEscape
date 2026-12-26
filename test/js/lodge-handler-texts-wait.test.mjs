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
            assert.ok(t.maxWaitMs >= 5 * 60 * 1000, `maxWaitMs of five minutes or more on ${label}`);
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
