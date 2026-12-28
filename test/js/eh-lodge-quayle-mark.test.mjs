// Eldritch Hacker lodge: the desk line's story mark for the password-reset pretext. The mark tag
// (#grant_fact:lodge_mark_ded_l_quayle) is said only once the helpdesk result is granted: never on the
// ask alone, a refusal, a burned route or after the close. It also sits in the story of the NPC the
// scenario's helpdesk entry names. Prints pass/fail only, never a story line.
// Run with: node test/js/eh-lodge-quayle-mark.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const STORY_REL = 'scenarios/eh_lodge/ink/ded_l_secretary_line.json';
const JSON_TEXT = readFileSync(join(root, STORY_REL), 'utf8').replace(/^\uFEFF/, '');
const MARK = 'grant_fact:lodge_mark_ded_l_quayle';

let failed = 0;
function check(name, fn) {
    try { fn(); console.log(`pass ${name}`); } catch { failed++; console.log(`fail ${name}`); }
}

// Dial the desk, take the reset claim if it is offered, set the form's result, then say "that's everything".
// Returns every tag heard and whether the claim was offered.
function dial(vars, result) {
    const s = new Story(JSON_TEXT);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('desk_call');
    const tags = [];
    const run = () => { while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || []).map(t => t.trim())); } };
    run();
    // The reset claim is the choice whose next step opens the helpdesk form (found by trying each one).
    const saved = s.state.ToJson();
    let claim = -1;
    for (const c of s.currentChoices.map(x => x.index)) {
        s.state.LoadJson(saved);
        s.ChooseChoiceIndex(c);
        const t = [];
        while (s.canContinue) { s.Continue(); t.push(...(s.currentTags || []).map(x => x.trim())); }
        if (t.includes('helpdesk_request:lodge_desk')) { claim = c; break; }
    }
    s.state.LoadJson(saved);
    if (claim < 0) return { tags, offered: false, askTags: [] };
    s.ChooseChoiceIndex(claim);
    run();
    const askTags = tags.slice();
    if (result !== undefined) {
        s.variablesState.helpdesk_lodge_desk_result = result;
        if (s.currentChoices.length) { s.ChooseChoiceIndex(0); run(); }
    }
    return { tags, offered: true, askTags };
}
const has = (tags) => tags.includes(MARK);

check('granted result says the mark', () => {
    const r = dial({}, 'granted');
    assert.ok(r.offered);
    assert.ok(has(r.tags));
});
check('asking alone does not say the mark', () => {
    const r = dial({});
    assert.ok(r.offered);
    assert.ok(!has(r.askTags));
    assert.ok(!has(r.tags));
});
for (const result of ['refused', 'blocked', 'unavailable', 'error', '']) {
    check(`result "${result || 'none'}" does not say the mark`, () => {
        const r = dial({}, result);
        assert.ok(r.offered);
        assert.ok(!has(r.tags));
    });
}
check('last-try refusal does not say the mark', () => {
    const r = dial({ lodge_reset_tries_left: 1 }, 'refused');
    assert.ok(!has(r.tags));
});
check('burned route does not say the mark', () => {
    const r = dial({ lodge_reset_burned: true }, 'granted');
    assert.ok(!r.offered);
    assert.ok(!has(r.tags));
    const s = new Story(JSON_TEXT);
    s.variablesState.lodge_reset_burned = true;
    s.ChoosePathString('reset_verdict');
    const t = [];
    while (s.canContinue) { s.Continue(); t.push(...(s.currentTags || []).map(x => x.trim())); }
    assert.ok(!t.includes(MARK));
});
check('after the close the claim is gone and no mark', () => {
    const r = dial({ pq_finale: true }, 'granted');
    assert.ok(!r.offered);
    assert.ok(!has(r.tags));
});
check('already granted: claim hidden, no second mark', () => {
    const r = dial({ helpdesk_lodge_desk_result: 'granted' }, 'granted');
    assert.ok(!r.offered);
    assert.ok(!has(r.tags));
});
check('helpdesk npc uses this story', () => {
    const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    const npc = erb.match(/"lodge_desk"\s*:\s*\{\s*"npc"\s*:\s*"([^"]+)"/)?.[1];
    assert.ok(npc);
    const at = erb.indexOf(`"id": "${npc}"`);
    assert.ok(at >= 0);
    const path = erb.slice(at, at + 2000).match(/"storyPath"\s*:\s*"([^"]+)"/)?.[1];
    assert.equal(path, STORY_REL);
});

console.log(failed ? `FAIL (${failed})` : 'PASS');
process.exit(failed ? 1 : 0);
