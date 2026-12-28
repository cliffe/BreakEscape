// The lodge: a won fight says in words whether the member was a cultist (blind10 Player 2: "No line says cultist in words").
// The settle already runs onBeaten or onWronged (deduction_accusation.rb apply_settle!), and their doom_add shows the
// "Tide falls" or "Tide rises" toast with the source's reason. That toast is now the one message: it names the member,
// says cultist or not, and sits under the tide title. The separate "Cultist Unmasked" / "Wrong" hints are gone, so the
// player gets one message in place of two. A reload shows no doom toast (doom-bar.js: a load is `initial`), so it is not repeated.
// Run with: bin/test-js test/js/lodge-fight-result-line.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const quests = sc.social.deduction.quests;
const sources = sc.doom.sources;
const MEMBERS = { ded_l_quayle: 'Prof. Quayle', ded_l_menon: 'Ravi Menon', ded_l_oduya: 'Delphine Oduya', ded_l_wrona: 'Tomasz Wrona', ded_l_hargreaves: 'Mei Lin Hargreaves' };

for (const [id, name] of Object.entries(MEMBERS)) {
    test(`${id}: a win over a cultist says so, with the tide, in one message`, () => {
        const list = quests[id].onBeaten;
        // The emit_event is the member's own line at a tapped search (lodge-settle-line.test.mjs), not a second toast
        assert.deepEqual(list.map((a) => a.type), ['doom_add', 'emit_event'], 'onBeaten is the tide, then the member\'s line: no second toast');
        const src = sources[list[0].source];
        assert.ok(src.amount < 0, 'the tide falls');
        assert.ok(src.reason.startsWith(`${name} was a cultist.`), src.reason);
    });
    test(`${id}: a win over an innocent says so, with the tide, in one message`, () => {
        const list = quests[id].onWronged;
        // Relic quests give no tool, except where the reward still sets a global (Wrona's opens the sea steps): that one is lost too.
        const tool = (quests[id].reward || []).some((a) => a.type === 'set_global');
        const want = tool ? ['set_global', 'doom_add', 'emit_event'] : ['doom_add', 'emit_event'];
        assert.deepEqual(list.map((a) => a.type), want, 'onWronged loses the tool (if any) and moves the tide, then the member\'s line: no second toast');
        const src = sources[list.find((a) => a.type === 'doom_add').source];
        assert.ok(src.amount > 0, 'the tide rises');
        assert.ok(src.reason.startsWith(`${name} was no cultist.`), src.reason);
    });
}

test('Wrona: the lost lamp, said in the old Wrong hint, is still said', () => {
    assert.match(sources.beat_ded_l_wrona.reason, /^Tomasz Wrona was a cultist\./);
    assert.match(sources.wronged_ded_l_wrona.reason, /lamp no longer opens anything/);
});

// How to accuse is said once, in the casebook, as the engine does it: the first punch asks "Accuse <name>...?" (deduction-runtime.js
// startAccusation, button "Accuse"), and the fight must then be won. The footer and the handler's call no longer give a second way.
test('how to accuse: one casebook line with the real rule; the close footer does not repeat it', () => {
    const ded = sc.social.deduction;
    assert.equal(ded.strings.notesHow, "Members only. Staff aren't suspects. To accuse a member, punch them and choose Accuse. Then win the fight.");
    assert.doesNotMatch(ded.closeRoute, /handler|accuse/i);
});
