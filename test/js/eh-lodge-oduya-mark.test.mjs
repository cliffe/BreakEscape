// Eldritch Hacker lodge: Oduya's story mark (the sale notices sent in her name). The mark choice reads as the
// notices question only when tc_mark_ded_l_oduya is true, and as the locked wording otherwise (its #needs tag
// lets the engine grey it). The scenario maps the member to the oduya_trace fact, and her trace post carries
// that fact. Prints pass/fail only, never a story line.
// Run with: node test/js/eh-lodge-oduya-mark.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const JSON_TEXT = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_oduya.json'), 'utf8').replace(/^\uFEFF/, '');
const LIVE = 'Someone has been sending sale notices in your name.';
const LOCKED = 'About something you found';
const NEEDS = 'needs:tc_mark_ded_l_oduya';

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
    s.ChoosePathString('oduya_hub_t');
    run(s);
    return s;
}
// The mark choice, found by its #needs tag.
const marks = (s) => s.currentChoices.filter(c => (c.tags || []).map(t => t.trim()).includes(NEEDS));

check('mark found: the choice asks about the notices', () => {
    const m = marks(hub({ tc_mark_ded_l_oduya: true }));
    assert.equal(m.length, 1);
    assert.equal(m[0].text.trim(), LIVE);
});
check('mark not found: locked wording only', () => {
    const s = hub({ tc_mark_ded_l_oduya: false });
    const m = marks(s);
    assert.equal(m.length, 1);
    assert.equal(m[0].text.trim(), LOCKED);
    assert.ok(!s.currentChoices.some(c => c.text.includes(LIVE)));
});
check('asked once, the choice is gone', () => {
    const s = hub({ tc_mark_ded_l_oduya: true });
    s.ChooseChoiceIndex(marks(s)[0].index);
    run(s);
    assert.equal(s.variablesState.oduya_mark_heard, true);
    assert.equal(marks(s).length, 0);
});
for (const done of ['pq_ded_l_oduya_revealed', 'pq_ded_l_oduya_beaten', 'pq_ded_l_oduya_wronged']) {
    check(`no mark choice once ${done}`, () => {
        assert.equal(marks(hub({ tc_mark_ded_l_oduya: true, [done]: true })).length, 0);
    });
}

const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
check('storyMarks maps ded_l_oduya to oduya_trace', () => {
    const map = erb.match(/"storyMarks"\s*:\s*\{([^}]*)\}/)?.[1];
    assert.ok(map);
    assert.equal(map.match(/"ded_l_oduya"\s*:\s*"([^"]+)"/)?.[1], 'oduya_trace');
});
check('her trace post carries that fact', () => {
    const post = erb.match(/\{[^{}\n]*"id"\s*:\s*"lodge_feed_oduya_trace"[^{}\n]*\}/)?.[0];
    assert.ok(post);
    assert.equal(post.match(/"fact"\s*:\s*"([^"]+)"/)?.[1], 'oduya_trace');
});

console.log(failed ? `FAIL (${failed})` : 'PASS');
process.exit(failed ? 1 : 0);
