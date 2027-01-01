// Each lodge member's resting choices belong to the `hub` knot. person-chat re-enters the knot that owns the
// first choice on a revisit, so choices kept in a knot of their own would skip hub's greeting and its beaten,
// wronged, cold and after-the-tide lines. Prints ids only, never a story line.
// Run with: node test/js/eh-lodge-member-rest-in-hub.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

for (const who of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
    test(`${who}: every resting choice is owned by hub`, () => {
        const s = new Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${who}.json`), 'utf8').replace(/^\uFEFF/, ''));
        s.allowExternalFunctionFallbacks = true;
        s.ChoosePathString('hub.topics');
        while (s.canContinue) s.Continue();
        assert.ok(s.currentChoices.length > 1, 'choices at rest');
        const owners = [...new Set(s.currentChoices.map((c) => String(c.sourcePath).split('.')[0]))];
        assert.deepEqual(owners, ['hub']);
    });
}

// Once the finale is open the server refuses every relic ask and hand-in, so neither choice may still be offered.
const RELIC = ['Can I look out for anything', "I've found what you asked for"];
for (const who of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
    const offered = (vars) => {
        const s = new Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${who}.json`), 'utf8').replace(/^\uFEFF/, ''));
        s.allowExternalFunctionFallbacks = true;
        for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
        s.ChoosePathString('hub.topics');
        while (s.canContinue) s.Continue();
        return RELIC.map((r) => s.currentChoices.some((c) => c.text.startsWith(r)));
    };
    // Favours v4: the hand-in is offered once the player has answered the favour (yes here; a no works the same).
    const ready = { [`pq_ded_l_${who}_wants`]: 'x', [`pq_ded_l_${who}_ready`]: true, [`lodge_fav_${who}_yes`]: true };
    test(`${who}: relic choices go once the finale opens`, () => {
        assert.deepEqual(offered({}), [true, false]);
        assert.deepEqual(offered(ready), [false, true]);
        assert.deepEqual(offered({ pq_finale: true }), [false, false]);
        assert.deepEqual(offered({ ...ready, pq_finale: true }), [false, false]);
    });
}

// The sea door's hint is read in every deal, and only an honest hand-in opens it: it must not name the lamp or its owner.
test('the sea door hint promises nothing', () => {
    const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    const hints = [...erb.matchAll(/"lockedHint": "(Barred from the far side[^"]*)"/g)].map((m) => m[1]);
    assert.equal(hints.length, 1);
    assert.doesNotMatch(hints[0], /lamp|Tomasz|Wrona/i);
});
