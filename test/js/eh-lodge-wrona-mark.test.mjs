// Eldritch Hacker lodge: Wrona's story mark (his tablet PIN on a card in its case). The mark choice reads as the
// PIN question only when tc_mark_ded_l_wrona is true, and as the locked wording otherwise (its #needs tag
// lets the engine grey it). The scenario maps the member to the lodge_mark_ded_l_wrona fact, and only the PIN
// reminder on his tablet grants it. Prints pass/fail only, never a story line.
// Run with: node test/js/eh-lodge-wrona-mark.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const JSON_TEXT = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_wrona.json'), 'utf8').replace(/^\uFEFF/, '');
const LIVE = 'You keep your tablet PIN on a card in its case.';
const LOCKED = 'About something you found';
const NEEDS = 'needs:tc_mark_ded_l_wrona';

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
    s.ChoosePathString('wrona_hub_t');
    run(s);
    return s;
}
// The mark choice, found by its #needs tag.
const marks = (s) => s.currentChoices.filter(c => (c.tags || []).map(t => t.trim()).includes(NEEDS));

check('mark found: the choice asks about the PIN card', () => {
    const m = marks(hub({ tc_mark_ded_l_wrona: true }));
    assert.equal(m.length, 1);
    assert.equal(m[0].text.trim(), LIVE);
});
check('mark not found: locked wording only', () => {
    const s = hub({ tc_mark_ded_l_wrona: false });
    const m = marks(s);
    assert.equal(m.length, 1);
    assert.equal(m[0].text.trim(), LOCKED);
    assert.ok(!s.currentChoices.some(c => c.text.includes(LIVE)));
});
check('asked once, the choice is gone', () => {
    const s = hub({ tc_mark_ded_l_wrona: true });
    s.ChooseChoiceIndex(marks(s)[0].index);
    run(s);
    assert.equal(s.variablesState.wrona_mark_heard, true);
    assert.equal(marks(s).length, 0);
});
for (const done of ['pq_ded_l_wrona_revealed', 'pq_ded_l_wrona_beaten', 'pq_ded_l_wrona_wronged']) {
    check(`no mark choice once ${done}`, () => {
        assert.equal(marks(hub({ tc_mark_ded_l_wrona: true, [done]: true })).length, 0);
    });
}

const FACT = 'lodge_mark_ded_l_wrona';
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(r.stdout);
// Every string value in the scenario that names the fact or the two globals that stand for it, with its path.
const uses = [];
(function walk(o, path) {
    if (typeof o === 'string') {
        if ([FACT, `se_intel_${FACT}`, 'tc_mark_ded_l_wrona'].some((n) => o.includes(n))) uses.push({ path, value: o });
    } else if (o && typeof o === 'object') {
        for (const [k, v] of Object.entries(o)) walk(v, [...path, o.id && Array.isArray(o) === false ? `${k}@${o.id}` : k]);
    }
})(sc, []);

check('storyMarks maps ded_l_wrona to lodge_mark_ded_l_wrona', () => {
    assert.equal(sc.social.deduction.topicClues.storyMarks.ded_l_wrona, FACT);
});
check('the PIN note carries the fact, and nothing else in the scenario grants it', () => {
    assert.ok(sc.social.intelFacts[FACT]);
    assert.ok(!sc.social.intelFacts[FACT].deduction, 'no clue route to it');
    const where = uses.map((u) => u.path.join('.'));
    const note = uses.filter((u) => u.path.some((p) => p.endsWith('@lodge_wrona_pin_note')));
    assert.equal(note.length, 1);
    assert.ok(note[0].path.some((p) => p.startsWith('revealsFacts')) && note[0].value === FACT);
    const rest = uses.filter((u) => u !== note[0]).map((u) => u.path.at(-1).split('@')[0]);
    assert.deepEqual(rest, ['ded_l_wrona'], `only the story mark map besides the note: ${where.join(' ')}`);
});
check('his ink grants neither the fact nor its global', () => {
    const src = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_wrona.ink'), 'utf8');
    assert.ok(!src.includes(FACT));
    assert.ok(!/~\s*tc_mark_ded_l_wrona\s*=|#set_global:(se_intel_lodge_mark|tc_mark)_ded_l_wrona/.test(src));
    assert.ok(!JSON_TEXT.includes(FACT));
});

console.log(failed ? `FAIL (${failed})` : 'PASS');
process.exit(failed ? 1 : 0);
