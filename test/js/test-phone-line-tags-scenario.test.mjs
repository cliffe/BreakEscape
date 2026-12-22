// E5 regression on scenarios/test_phone_line_tags: the REAL compiled call under inkjs.
// Checks that #complete_task rides on the "Same hand." line, that #set_global before the choice is
// readable by ink when the choice is offered (the engine pushes it at read time), and that the
// scenario wires the call and the task the toast belongs to.
// Run with: node --test test/js/test-phone-line-tags-scenario.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const dir = join(root, 'scenarios/test_phone_line_tags');

function playToChoice() {
    const story = new Story(readFileSync(join(dir, 'ink/hax_call.json'), 'utf8'));
    story.ChoosePathString('line_call');
    const steps = [];
    while (story.canContinue) {
        const text = story.Continue().trim();
        const tags = story.currentTags || [];
        steps.push({ text, tags });
        // The engine applies set_global at read time and pushes it into the story.
        for (const t of tags) {
            const m = /^set_global:([^:]+):(.+)$/.exec(t);
            if (m) story.variablesState[m[1]] = m[2] === 'true';
        }
    }
    return { story, steps };
}

test('complete_task rides on the Same hand line', () => {
    const { steps } = playToChoice();
    const i = steps.findIndex((s) => s.text.startsWith('Agent HaX: Same hand.'));
    assert.ok(i > 0, 'a line before it, so the toast has something to follow');
    assert.deepEqual(steps[i].tags, ['complete_task:match_hand']);
    assert.ok(steps.slice(0, i).every((s) => !s.tags.length), 'no earlier line carries a tag');
});

test('the global set before the choice is readable when the choice is offered', () => {
    const { story, steps } = playToChoice();
    assert.equal(story.variablesState.hand_matched, true);
    assert.ok(steps.some((s) => s.text.includes('The match is confirmed')));
    assert.equal(story.currentChoices.length, 2);
});

test('scenario wires the call to the task', () => {
    const sc = JSON.parse(readFileSync(join(dir, 'scenario.json.erb'), 'utf8'));
    const npc = sc.rooms.test_room.npcs[0];
    assert.equal(npc.timedConversation.targetKnot, 'line_call');
    assert.equal(sc.objectives[0].tasks[0].taskId, 'match_hand');
    assert.equal(sc.objectives[0].tasks[0].toastDuringCall, true, 'opted in: its toast paints over the call');
});

test('mission objective states the toastDuringCall opt-in and the person-chat hold', () => {
    const mission = JSON.parse(readFileSync(join(dir, 'mission.json'), 'utf8'));
    assert.match(mission.test_objective, /match_hand carries toastDuringCall, so its Task Complete toast appears with the 'Same hand.' line, not at call close; other toasts wait for the close/);
    assert.match(mission.test_objective, /Person-chat holds toasts until close/);
});
