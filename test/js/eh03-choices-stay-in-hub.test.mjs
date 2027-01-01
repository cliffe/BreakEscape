// Every choice a ship person offers belongs to their `hub` knot (a stitch inside it is fine). Reopening a chat goes
// back into the knot that owns the first choice, so choices in a knot of their own skip hub's greeting and its
// "you hit me" and "you wronged me" lines. `start` may hold a first-meeting menu: it sends a second visit to hub.
// Reads the compiled story's structure, so choices behind a condition count too. Prints ids and knot names only.
// Run with: node test/js/eh03-choices-stay-in-hub.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

// A choice point in compiled ink is an object with a "*" key.
const countChoices = (node) => {
    if (!node || typeof node !== 'object') return 0;
    const own = !Array.isArray(node) && Object.hasOwn(node, '*') ? 1 : 0;
    return own + Object.values(node).reduce((n, child) => n + countChoices(child), 0);
};

// Allowed by name: one-off foredeck scenes. Each is the `currentKnot` of a separate hidden foredeck record, shown when
// the player walks out there (room_entered:foredeck), so nobody reopens a hub through them. Their choices only leave.
const foredeck = (who) => who === 'kit' ? [] : ['won_speech', 'helped_bow', ...(who === 'beatrix' ? ['twist'] : [])];

// Allowed by name: the yes or no to a favour, asked straight after the person explains it. Hub holds the same answers
// for a chat that was closed on the question.
const favour = (who) => who === 'kit' ? [] : ['doing_choice'];

// One knot of the ink source, without comment lines. The failure messages never quote it.
const knotSource = (source, name) => source.split(/^(?=\s*===)/m)
    .find((block) => new RegExp(`^\\s*===\\s*${name}\\b`).test(block))
    ?.split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');

for (const who of ['dev', 'joan', 'conor', 'luis', 'beatrix', 'kit']) {
    const ink = join(root, `scenarios/eh03_dead_reckoning/ink/s_${who}`);

    test(`${who}: only hub (and a first meeting in start, and the foredeck scenes) holds choices`, () => {
        const story = JSON.parse(readFileSync(`${ink}.json`, 'utf8').replace(/^\uFEFF/, ''));
        const knots = story.root[story.root.length - 1];
        const owners = Object.keys(knots).filter((name) => countChoices(knots[name]) > 0);
        assert.ok(owners.includes('hub'), 'hub holds choices');
        const allowed = ['hub', 'start', ...favour(who), ...foredeck(who)];
        assert.deepEqual(owners.filter((name) => !allowed.includes(name)), []);
    });

    test(`${who}: a foredeck scene's choices only leave, and no other knot goes to it`, () => {
        const source = readFileSync(`${ink}.ink`, 'utf8');
        for (const name of foredeck(who)) {
            const block = knotSource(source, name);
            assert.ok(block, `${name} exists`);
            const choices = block.split(/^(?=\s*[+*])/m).slice(1);
            assert.ok(choices.length > 0, `${name} has a choice`);
            for (const choice of choices) {
                assert.ok(/#kind:leave/.test(choice.split('\n')[0]), `${name}: a choice is not a leave`);
                assert.ok(/#exit_conversation\b/.test(choice), `${name}: a choice does not close the chat`);
                const diverts = [...choice.matchAll(/->\s*([\w.]+)/g)].map((m) => m[1]);
                assert.deepEqual(diverts, [name], `${name}: a choice goes elsewhere`);
            }
            const elsewhere = source.split('\n').filter((line) => !line.trim().startsWith('//')).join('\n').replace(block, '');
            assert.ok(!new RegExp(`->\\s*${name}\\b`).test(elsewhere), `${name} is entered from another knot`);
        }
    });
}
