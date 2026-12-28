// test_topic_clues: every deal can reach an ending. The call on the case file opens two ways: an errand handed in for
// someone outside the Order (the server's pq_seal), or every member unmasked and then "Report in" to The Office by phone
// (#report_in, the server's pq_all_revealed). A deal where both errand givers are in the Order has only the second.
// Run with: node test/js/topic-clues-every-deal-ends.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dealtTopicScenario, npcsOf } from './helpers/mapping-sim.mjs';

const inkjs = createRequire(import.meta.url)('../../public/break_escape/assets/vendor/ink.js');
const phoneInk = readFileSync(new URL('../../scenarios/test_topic_clues/ink/tc_office_phone.json', import.meta.url), 'utf8').replace(/^\uFEFF/, '');
const SEEDS = 60;

function phoneHub(globals = {}) {
    const story = new inkjs.Story(phoneInk);
    story.ChoosePathString('start');
    for (const [k, v] of Object.entries(globals)) story.variablesState[k] = v;
    while (story.canContinue) story.Continue();
    return story;
}

// Picks the choice and reads on to the next choices, returning every tag passed on the way.
function pick(story, text) {
    const choice = story.currentChoices.find((c) => c.text.startsWith(text));
    assert.ok(choice, `no "${text}" among: ${story.currentChoices.map((c) => c.text).join(' | ')}`);
    story.ChooseChoiceIndex(choice.index);
    const tags = [];
    while (story.canContinue) { story.Continue(); tags.push(...story.currentTags.map((t) => t.trim())); }
    return tags;
}

test('the phone offers Report in from the start, and only the confirm sends it', () => {
    const story = phoneHub();
    assert.ok(!pick(story, 'Report in').some((t) => t.startsWith('report_in')), 'nothing sent before the confirm');
    assert.ok(!pick(story, 'Not yet').some((t) => t.startsWith('report_in')));
    pick(story, 'Report in');
    assert.ok(pick(story, 'Yes, report in').some((t) => t.startsWith('report_in')));
    assert.ok(story.currentChoices.some((c) => c.text.startsWith('Report in')), 'it can be tried again later');
});

test(`each of ${SEEDS} deals can reach an ending`, () => {
    let reportOnly = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
        const dealt = dealtTopicScenario('test_topic_clues', seed);
        assert.ok(!dealt.error, dealt.error);
        const { scenario, deal } = dealt;
        const ded = scenario.social.deduction;
        const honestErrand = Object.entries(ded.quests)
            .filter(([s, q]) => q.countsToGate === true && !deal.guilty.includes(s)).length >= ded.gate;
        if (honestErrand) continue;
        reportOnly++;
        const npcs = npcsOf(scenario);
        for (const member of deal.guilty) {
            const npc = npcs.find((n) => n.id === member);
            assert.ok(npc && npc.npcType === 'person' && !npc.invulnerable, `seed ${seed}: ${member} cannot be knocked out`);
        }
        assert.equal(ded.accusation.searchBody, true, 'a knock-out and search unmasks a member');
        assert.ok(npcs.some((n) => n.id === 'office' && n.npcType === 'phone'), `seed ${seed}: nowhere to report in`);
    }
    assert.ok(reportOnly > 0, 'the sample holds no deal with both errand givers in the Order');
});
