// Live fault 8 (LIVEFIX1_BRIEF.md): both testers saw no Mission Brief at the first start of a new
// test_topic_clues game, only after a reload. Not new-game.sh and not the tutorial prompt: the scenario
// said show_scenario_brief "on_resume", which suits a mission whose opening chat briefs the player, and
// this one has none, so a first-time player never saw the three rules. It now says "once". This reads the
// real rendered scenario through the real popup rule.
// Run with: node test/js/topic-clues-brief-first-start.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderScenario } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/utils/scenario-brief.js'), 'utf8');
const { shouldShowBriefPopup } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

const { scenario, error } = renderScenario('test_topic_clues');
if (error) throw new Error(`test_topic_clues render failed: ${error}`);

test('a new game shows the Mission Brief, and the brief holds the three rules', () => {
    assert.equal(shouldShowBriefPopup(scenario, { hasProgress: false }, {}), true, 'first start of a new game');
    for (const rule of ['One:', 'Two:', 'Three:']) assert.ok(scenario.scenario_brief.includes(rule), rule);
});

test('once shown, a reload leaves it in the Notepad', () => {
    assert.equal(shouldShowBriefPopup({ ...scenario, scenarioBriefShown: true }, { hasProgress: true }, {}), false);
});
