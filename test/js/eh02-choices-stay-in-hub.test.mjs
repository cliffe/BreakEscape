// Every choice an Innsmouth person offers belongs to their `hub` knot (a stitch inside it is fine). Reopening a chat
// goes back into the knot that owns the first choice, so choices in a knot of their own skip hub's greeting and its
// "you hit me" and "you wronged me" lines. `start` may hold a first-meeting menu: it sends a second visit to hub.
// Reads the compiled story's structure, so choices behind a condition count too. Prints ids and knot names only.
// Run with: node test/js/eh02-choices-stay-in-hub.test.mjs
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

// The favour questions are asked in a tunnel or knot that returns to hub. Reopening in the middle of one goes on with
// that question, and hub's own lines come on the way back.
const ask = ['favour_ask', 'not_done'];
// The quest and job questions work the same way: asked in their own knot, which goes back to hub.
const FAVOUR_KNOTS = {
    colin: [...ask, 'quest_offer'], grace: [...ask, 'job', 'errand_ask'], rhys: [...ask, 'job', 'errand_ask'],
    samira: [...ask, 'job', 'errand_ask'],
    lorna: ['water_list', 'favour_ask', 'on_phone', 'phone_reply', 'quest_offer'],
    zadok: ['z_go_home'],
};

for (const who of ['colin', 'grace', 'lorna', 'rhys', 'samira', 'zadok', 'housekeeper']) {
    test(`${who}: only hub (and a first meeting in start) holds choices`, () => {
        const story = JSON.parse(readFileSync(join(root, `scenarios/eh02_low_season/ink/v_${who}.json`), 'utf8').replace(/^\uFEFF/, ''));
        const knots = story.root[story.root.length - 1];
        const owners = Object.keys(knots).filter((name) => countChoices(knots[name]) > 0);
        assert.ok(owners.includes('hub'), 'hub holds choices');
        assert.deepEqual(owners.filter((name) => !['hub', 'start', ...(FAVOUR_KNOTS[who] ?? [])].includes(name)), []);
    });
}
