// Eldritch Hacker lodge: Hargreaves's story mark (where their photo was taken). The mark choice reads as the
// photo line only when tc_mark_ded_l_hargreaves is true, and as the locked wording otherwise (its #needs tag
// lets the engine grey it). The scenario maps the member to the hargreaves_photo fact, and their photo post
// carries that fact. Prints pass/fail only, never a story line.
// Run with: node test/js/eh-lodge-hargreaves-mark.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const JSON_TEXT = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_hargreaves.json'), 'utf8').replace(/^\uFEFF/, '');
const LIVE = 'I could tell where your photo was taken, just from the picture.';
const LOCKED = 'About something you found';
const NEEDS = 'needs:tc_mark_ded_l_hargreaves';

let failed = 0;
function check(name, fn) {
    try { fn(); console.log(`pass ${name}`); } catch { failed++; console.log(`fail ${name}`); }
}

const run = (s) => { while (s.canContinue) s.Continue(); };
// Open the topic hub with these variables set.
function hub(vars) {
    const s = new Story(JSON_TEXT);
    s.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('hargreaves_hub_t');
    run(s);
    return s;
}
// The mark choice, found by its #needs tag.
const marks = (s) => s.currentChoices.filter(c => (c.tags || []).map(t => t.trim()).includes(NEEDS));

check('mark found: the choice is about the photo', () => {
    const m = marks(hub({ tc_mark_ded_l_hargreaves: true }));
    assert.equal(m.length, 1);
    assert.equal(m[0].text.trim(), LIVE);
});
check('mark not found: locked wording only', () => {
    const s = hub({ tc_mark_ded_l_hargreaves: false });
    const m = marks(s);
    assert.equal(m.length, 1);
    assert.equal(m[0].text.trim(), LOCKED);
    assert.ok(!s.currentChoices.some(c => c.text.includes(LIVE)));
});
check('asked once, the choice is gone', () => {
    const s = hub({ tc_mark_ded_l_hargreaves: true });
    s.ChooseChoiceIndex(marks(s)[0].index);
    run(s);
    assert.equal(s.variablesState.hargreaves_mark_heard, true);
    assert.equal(marks(s).length, 0);
});
for (const done of ['pq_ded_l_hargreaves_revealed', 'pq_ded_l_hargreaves_beaten', 'pq_ded_l_hargreaves_wronged']) {
    check(`no mark choice once ${done}`, () => {
        assert.equal(marks(hub({ tc_mark_ded_l_hargreaves: true, [done]: true })).length, 0);
    });
}

const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
check('storyMarks maps ded_l_hargreaves to hargreaves_photo', () => {
    const map = erb.match(/"storyMarks"\s*:\s*\{([^}]*)\}/)?.[1];
    assert.ok(map);
    assert.equal(map.match(/"ded_l_hargreaves"\s*:\s*"([^"]+)"/)?.[1], 'hargreaves_photo');
});
check('their photo post carries that fact', () => {
    const post = erb.match(/\{[^{}\n]*"id"\s*:\s*"lodge_feed_hargreaves_photo"[^{}\n]*\}/)?.[0];
    assert.ok(post);
    assert.equal(post.match(/"fact"\s*:\s*"([^"]+)"/)?.[1], 'hargreaves_photo');
});

console.log(failed ? `FAIL (${failed})` : 'PASS');
process.exit(failed ? 1 : 0);
