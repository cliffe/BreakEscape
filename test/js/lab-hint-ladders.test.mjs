// Lab instructors: once a hint ladder's last hint has been given, "Go over the hints on ... again"
// plays the whole ladder in order, with no tag and no variable change. Runs the compiled ink.
// Run with: node test/js/lab-hint-ladders.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

// [first choice, topic as the follow-up choices word it, "still stuck" wording, hints in the ladder]
const LADDERS = {
    lab_encoding_encryption: [
        ['Something encoded', 'the encoding', 'on the encoding', 3],
        ['A file encrypted with a password', 'the password file', 'on the password file', 3],
        ['A GPG file', 'the GPG file', 'on the GPG file', 2],
        ['A zip that wants a password', 'the zip', 'on the zip', 2],
    ],
    lab_exploitation: [
        ['Finding the servers', 'finding the servers', 'finding the servers', 2],
        ['Getting into the Windows server', 'the Windows server', 'on the Windows server', 3],
        ['Getting into the Linux server', 'the Linux server', 'on the Linux server', 3],
        ['Finding the flags', 'finding the flags', 'finding the flags', 2],
    ],
    lab_feeling_blu: [
        ['Finding a way in', 'finding a way in', 'finding a way in', 2],
        ['Getting a shell', 'getting a shell', 'getting a shell', 2],
        ['Becoming root', 'becoming root', 'becoming root', 3],
        ['Finding the flags', 'finding the flags', 'finding the flags', 2],
    ],
    lab_intro_linux: [
        ["A command isn't doing what I expect", 'commands', 'on a command', 2],
        ['Connecting with SSH', 'connecting with SSH', 'connecting with SSH', 2],
        ['Cracking a password with Hydra', 'Hydra', 'with Hydra', 3],
        ['Finding the flags', 'finding the flags', 'finding the flags', 2],
    ],
    lab_post_exploitation: [
        ['Getting into the Linux server', 'getting into the Linux server', 'getting into the Linux server', 3],
        ['Becoming root on the Linux server', 'becoming root', 'becoming root', 3],
        ['Getting into the Windows server', 'the Windows server', 'on the Windows server', 2],
        ['Finding the flags', 'finding the flags', 'finding the flags', 2],
    ],
    lab_scanning: [
        ['Tips for port scanning?', 'the ports', 'on the ports', 2],
        ['Tips for banner grabbing?', 'the banners', 'on the banners', 2],
        ['What about that familiar vulnerability?', 'the vulnerability', 'on the vulnerability', 2],
    ],
    lab_vulnerability_analysis: [
        ['Tips for exploiting found vulnerabilities?', 'exploiting', 'on exploiting', 2],
        ['Tips for privilege escalation?', 'privilege escalation', 'on privilege escalation', 2],
    ],
};

const json = (lab) => readFileSync(join(root, 'scenarios', lab, 'ink/instructor.json'), 'utf8').replace(/^﻿/, '');

function run(story) {
    const lines = [], tags = [];
    while (story.canContinue) {
        const line = story.Continue().trim();
        if (line) lines.push(line);
        tags.push(...(story.currentTags || []).map(t => t.trim()));
    }
    assert.ok(!story.hasError, String(story.currentErrors));
    return { lines, tags };
}
const choices = (story) => story.currentChoices.map(c => c.text);
function pick(story, text) {
    const i = choices(story).indexOf(text);
    assert.ok(i >= 0, `choice "${text}" offered, got ${JSON.stringify(choices(story))}`);
    story.ChooseChoiceIndex(i);
    return run(story);
}
const variables = (story) => JSON.stringify(JSON.parse(story.state.ToJson()).variablesState);

for (const [lab, ladders] of Object.entries(LADDERS)) {
    test(`${lab}: every ladder can be heard again from the start`, () => {
        const source = json(lab);
        // Every ladder, so a new one cannot be added without a row above.
        assert.equal((source.match(/"\^Go over the hints on /g) || []).length, ladders.length);
        assert.ok(!source.includes('Repeat the final hint'));

        for (const [first, topic, stuck, length] of ladders) {
            const story = new Story(source);
            story.ChoosePathString('challenge_tips_menu');
            run(story);
            const start = choices(story);
            const again = `Go over the hints on ${topic} again`;
            const heard = [];
            for (let n = 0; n < length; n++) {
                assert.ok(!choices(story).includes(again), `${again}: offered before the last hint`);
                const given = pick(story, n === 0 ? first : `I'm still stuck ${stuck}`);
                assert.ok(given.lines.length > 0);
                heard.push(...given.lines);
                assert.equal(choices(story).length, start.length, `${first}: hint ${n + 1}`);
            }
            const menu = choices(story);
            assert.ok(menu.includes(again));
            const before = variables(story);
            for (let repeat = 0; repeat < 2; repeat++) {
                // A save taken here and reloaded must still offer and play the repeat.
                const reloaded = new Story(source);
                reloaded.state.LoadJson(story.state.ToJson());
                assert.deepEqual(pick(reloaded, again), { lines: heard, tags: [] }, again);
                assert.deepEqual(pick(story, again), { lines: heard, tags: [] }, again);
                assert.deepEqual(choices(story), menu);
                assert.equal(variables(story), before);
            }
        }
    });
}
