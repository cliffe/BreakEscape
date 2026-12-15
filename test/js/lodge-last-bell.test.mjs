// eh_lodge last bell (PERSONAL_QUESTS_PLAN section 3, trigger 4): the timer pq_last_bell_t starts on eh_briefing_done, sets
// pq_last_bell after 60 minutes of game time, and does nothing once the finale has started. It is in the timers array of
// both the cp_fed and the pre-penalty renders; the three lodge_fed_* timers come only with cp_fed.
// Run with: node test/js/lodge-last-bell.test.mjs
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
    test(`last bell timer, cp_fed ${fed}`, () => {
        const sc = render(fed);
        assert.ok(Array.isArray(sc.timers), 'timers array is always emitted');
        const t = sc.timers.find((x) => x.id === 'pq_last_bell_t');
        assert.ok(t, 'pq_last_bell_t exists');
        assert.equal(t.startOnGlobal, 'eh_briefing_done');
        assert.equal(t.delayMs, 60 * 60 * 1000);
        assert.deepEqual(t.setGlobal, { pq_last_bell: true });
        assert.match(t.condition, /pq_finale !== true/);
        assert.ok(Object.prototype.hasOwnProperty.call(sc.globalVariables, 'pq_last_bell'));
        assert.ok(Object.prototype.hasOwnProperty.call(sc.globalVariables, 'eh_briefing_done'));
        const fedIds = sc.timers.map((x) => x.id).filter((id) => id.startsWith('lodge_fed_'));
        assert.equal(fedIds.length, fed ? 3 : 0);
        assert.equal(new Set(sc.timers.map((x) => x.id)).size, sc.timers.length, 'timer ids are unique');
    });
}

test('the trigger opens the rite and the handler texts the plan line', () => {
    const sc = render(true);
    const trig = sc.triggers.find((x) => x.id === 't_pq_last_bell');
    assert.equal(trig.on, 'global_variable_changed:pq_last_bell');
    assert.deepEqual(trig.actions, [{ type: 'open_rite', trigger: 'auto' }]);
    const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const m = handler.eventMappings.find((x) => x.eventPattern === 'global_variable_changed:pq_last_bell');
    assert.equal(m.sendTimedMessage.message, "The last bell's gone. They're starting without you. Go below when you're ready.");
    const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
    assert.match(ink, /pq_seal or pq_last_bell or pq_wrong_ko_finale \} \[Go below\]/);
});
