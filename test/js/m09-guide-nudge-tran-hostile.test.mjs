// m09: the last-step field guide nudge, tran_hostile latched however Tran turns hostile, and the
// Montana order on the closing card.
// Read from the rendered scenario. Run with: node test/js/m09-guide-nudge-tran-hostile.test.mjs

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { closingCardLines } from '../../public/break_escape/js/music/closing-sequence.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY,
    join(root, 'scenarios/m09_digital_archaeology/scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv() }));
const npcs = new Map();
const walk = (n) => {
    if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === 'object') { if (n.npcType && n.eventMappings) npcs.set(n.id, n); Object.values(n).forEach(walk); }
};
walk(scenario);
const clauses = (m) => String(m.condition || '').split('&&').map(c => c.trim());
const nudges = npcs.get('agent_0x99').eventMappings.filter(m => m.setGlobal?.tomb_root_guide_offered);

test('the last-step guide nudge is delayed, and dropped once flag 4 is in or the guide is taken', () => {
    assert.deepEqual(nudges.map(m => m.eventPattern), ['conversation_closed:agent_0x99', 'global_variable_changed:flag3_submitted']);
    for (const m of nudges) {
        assert.ok(m.delayMs >= 15000, m.eventPattern); // the engine re-checks the condition when the delay is up
        assert.ok(m.sendTimedMessage.message, m.eventPattern);
        for (const c of ['!globalVars.flag4_submitted', '!globalVars.tomb_root_guide_hint_given', '!globalVars.tomb_root_guide_offered']) {
            assert.ok(clauses(m).includes(c), `${m.eventPattern} has ${c}`);
        }
    }
    // never ahead of the identity call: after the scene, or when no file means no call
    assert.ok(clauses(nudges[0]).includes('globalVars.identity_scene_done'));
    assert.ok(clauses(nudges[1]).includes('!globalVars.nightshade_file_held'));
    assert.equal(scenario.globalVariables.tomb_root_guide_offered, false);
});

test('any hostile turn latches tran_hostile', () => {
    const maps = npcs.get('jesse_tran').eventMappings.filter(m => m.eventPattern === 'npc_hostile_state_changed');
    assert.equal(maps.length, 1);
    assert.equal(maps[0].condition, "data.npcId === 'jesse_tran' && data.isHostile === true");
    assert.deepEqual(maps[0].setGlobal, { tran_hostile: true });
    assert.ok(!maps[0].onceOnly);
});

test('the signed Montana order makes the closing card whatever else holds', () => {
    const card = scenario.music.events.find(e => e.closingCard).closingCard;
    // the card shows the first 5 lines that hold (MAX_CARD_LINES), so it must be among the first 5 of all
    assert.ok(closingCardLines(card, () => true).includes('The Montana order: signed. Sun River.'));
});
