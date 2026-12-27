// eh_lodge chats: most choices are once-only (`*`) and a few stay sticky (`+`).
// For each story, play from start picking every choice not yet picked until only
// repeats are left, asserting every stop offers a choice or ends, and that the last
// menu still has a way out (a choice whose reply closes the chat, or the story ends).
// Plain node: node test/js/eh-lodge-sticky-exit.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const inkDir = join(here, '../../scenarios/eh_lodge/ink');
const STORIES = ['ded_l_barman', 'ded_l_eddie', 'ded_l_hargreaves', 'ded_l_menon', 'ded_l_netmender', 'ded_l_oduya',
    'ded_l_quayle', 'ded_l_secretary', 'ded_l_steward', 'ded_l_tide_caller', 'ded_l_wrona', 'tide_sleeper'];

function load(name) {
    const story = new Story(readFileSync(join(inkDir, `${name}.json`), 'utf8').replace(/^\uFEFF/, ''));
    story.allowExternalFunctionFallbacks = true;
    return story;
}

// Run to the next choice point; true if an #exit_conversation tag was seen.
function run(story) {
    let exit = false;
    while (story.canContinue) {
        story.Continue();
        if ((story.currentTags || []).some((t) => t.trim() === 'exit_conversation')) exit = true;
    }
    return exit;
}

// Does picking choice i close the chat (exit tag) or end the story?
function leaves(story, i) {
    const saved = story.state.ToJson();
    story.ChooseChoiceIndex(i);
    const out = run(story) || story.currentChoices.length === 0;
    story.state.LoadJson(saved);
    return out;
}

let failures = 0;
for (const name of STORIES) {
    try {
        const story = load(name);
        story.ChoosePathString('start');
        run(story);
        const picked = new Set();
        let steps = 0;
        for (; steps < 400; steps++) {
            const choices = story.currentChoices;
            if (choices.length === 0) {
                assert.ok(!story.canContinue, `${name}: stuck with no choices`);
                break; // the story ended (a call that hangs up): a way out
            }
            const key = (c) => `${c.sourcePath}|${c.text}`;
            const fresh = choices.findIndex((c) => !picked.has(key(c)));
            if (fresh === -1) {
                // Only repeats left: one of them must still let the player leave.
                assert.ok(choices.some((_, i) => leaves(story, i)),
                    `${name}: no way out among [${choices.map((c) => c.text).join(' | ')}]`);
                break;
            }
            picked.add(key(choices[fresh]));
            story.ChooseChoiceIndex(fresh);
            run(story);
        }
        assert.ok(steps < 400, `${name}: did not settle in 400 picks`);
        console.log(`ok ${name} (${picked.size} picks)`);
    } catch (e) {
        failures++;
        console.error(`FAIL ${name}: ${e.message}`);
    }
}
if (failures) process.exit(1);
console.log('eh-lodge-sticky-exit: all stories keep a way out');
