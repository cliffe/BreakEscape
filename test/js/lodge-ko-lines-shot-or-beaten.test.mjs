// Lodge follow-up fix 5: a member's lines after a knock-out are true whether the player beat or SHOT them,
// so none says "You hit me" or "You struck me". Each keeps its own verb (five voices), the same in the
// guilty and honest versions. The compiled .json must carry the same words as the .ink.
// Run with: node test/js/lodge-ko-lines-shot-or-beaten.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ink = (n, ext) => readFileSync(new URL(`../../scenarios/eh_lodge/ink/ded_l_${n}.${ext}`, import.meta.url), 'utf8');
const lines = {
    quayle: ['You assaulted me, and you were wrong. Leave me be.'],
    menon: ['You attacked me. Nobody else knows all those names.', 'You attacked me, and you were wrong. Stay away from me.'],
    oduya: ['You put me down. Half the people I summoned', 'You put me down, and you were wrong. Keep away from me.'],
    wrona: ['You took me down. With nobody on the steps', 'You took me down, and you were wrong. Keep away from me.'],
    hargreaves: ["You hurt me. They can't finish the Codex without me.", "You hurt me, and I'd done nothing. Stay away from me."],
};

for (const [n, want] of Object.entries(lines)) {
    test(`${n}: no "hit me" or "struck me"; the knock-out lines are in the ink and the compiled json`, () => {
        const src = ink(n, 'ink');
        const json = ink(n, 'json');
        assert.doesNotMatch(src, /You (hit|struck) me/);
        assert.doesNotMatch(json, /You (hit|struck) me/);
        for (const w of want) {
            assert.ok(src.includes(w), `${n}.ink: ${w}`);
            assert.ok(json.includes(w), `${n}.json: ${w}`);
        }
    });
}

test('five members, five different openings', () => {
    const openings = Object.values(lines).map((l) => l[0].split(/[.,]/)[0]);
    assert.equal(new Set(openings).size, 5);
});
