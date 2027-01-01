// Wrona's relic hand-in: the line about the sea steps is the same words at the same moment whether or not the gift
// reveals him, for every relic he can ask for. The reveal comes after it.
// Run with: node test/js/eh-lodge-wrona-sea-steps.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const json = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_wrona.json'), 'utf8').replace(/^\uFEFF/, '');

// The relics are the ids wrona_relic_want has a request for
const src = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_wrona.ink'), 'utf8');
const RELICS = [...src.split('=== wrona_relic_want ===')[1].split('\n===')[0].matchAll(/pq_ded_l_wrona_wants == "([a-z_]+)":/g)].map((m) => m[1]);

// The hand-in as the game plays it: the server's answer (handed, and revealed for a cultist) lands after the #quest line
// Favours v4: the promise about the door is made only once the player has freed the sea door bar (his favour).
function handIn(relic, cultist, freed = true) {
    const s = new Story(json);
    s.allowExternalFunctionFallbacks = true;
    s.variablesState.pq_ded_l_wrona_wants = relic;
    s.variablesState.pq_ded_l_wrona_ready = true;
    if (freed) {
        s.variablesState.lodge_fav_wrona_yes = true;
        s.variablesState.lodge_fav_wrona_done = true;
    }
    s.ChoosePathString('wrona_relic_give');
    const talk = [];
    const step = () => { const text = s.Continue().trim(); talk.push({ text, tags: [...s.currentTags] }); };
    step();
    assert.ok(talk[0].tags.includes('quest:ded_l_wrona'), 'the first line sends the hand-in');
    s.variablesState.pq_ded_l_wrona_handed = true;
    s.variablesState.pq_ded_l_wrona_revealed = cultist;
    while (s.canContinue) step();
    return talk.filter((l) => l.text || l.tags.length);
}

test('every relic is covered', () => {
    assert.equal(RELICS.length, 8);
    assert.equal(new Set(RELICS).size, RELICS.length);
});

for (const relic of RELICS) {
    test(`${relic}: the sea steps line is the same words at the same moment in both roles`, () => {
        const [innocent, cultist] = [false, true].map((c) => handIn(relic, c));
        const at = (talk) => talk.findIndex((l) => /sea steps/i.test(l.text));
        const i = at(innocent);
        assert.ok(i > 0, 'the line is said');
        assert.equal(at(cultist), i, 'same place in the talk');
        assert.deepEqual(cultist[i], innocent[i], 'same words and tags');
        assert.deepEqual(cultist.slice(0, i), innocent.slice(0, i), 'nothing before it differs');
        assert.ok(cultist.length > innocent.length, 'the two runs really are different roles: the reveal follows');
    });

    test(`${relic}: with the bar never freed, neither role makes the promise`, () => {
        for (const cultist of [false, true]) {
            const talk = handIn(relic, cultist, false);
            assert.equal(talk.findIndex((l) => /unlocked behind me/i.test(l.text)), -1, `no promise (cultist ${cultist})`);
        }
    });
}
