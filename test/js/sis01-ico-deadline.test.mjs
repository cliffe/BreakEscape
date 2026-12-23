// sis01: Helen Carver's ICO menu stays put while the clock runs. Persuading her after the 72 hours
// have run out must give the late report, not "Submitted early" beside "Deadline missed".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = new URL('../../', import.meta.url);
const { Story } = require(new URL('public/break_escape/assets/vendor/ink.js', root).pathname);
const json = readFileSync(new URL('scenarios/sis01_healthcare/ink/npc_helen.json', root), 'utf8').replace(/^\uFEFF/, '');

function run(knot, vars, pick, late) {
    const story = new Story(json);
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString(knot);
    while (story.canContinue) story.Continue();
    for (const [k, v] of Object.entries(late)) story.variablesState[k] = v;
    const choice = story.currentChoices.find(c => pick.test(c.text));
    assert.ok(choice, `no choice ${pick}`);
    story.ChooseChoiceIndex(choice.index);
    let text = '';
    const tags = [];
    while (story.canContinue) { text += story.Continue(); tags.push(...story.currentTags); }
    return { text, tags, vars: story.variablesState };
}

const MENU = [
    [{ helen_met: true, ico_argued: true, ico_guidance_read: true }, /IG briefing/],
    [{ helen_met: true, ico_argued: true, hartley_backs_early_ico: true }, /Dr Hartley/]
];

for (const [vars, pick] of MENU) {
    test(`after the deadline, ${pick} gives the late report`, () => {
        const r = run('ico_argument', vars, pick, { ico_deadline_missed: true });
        assert.match(r.text, /seventy-two hours are gone/);
        assert.equal(r.vars.ico_notified, true);
        assert.equal(r.vars.ico_notified_early, false);
        assert.ok(!r.tags.some(t => /ico_notified_early/.test(t)));
    });

    test(`before the deadline, ${pick} still wins the early report`, () => {
        const r = run('ico_argument', vars, pick, {});
        assert.equal(r.vars.ico_notified_early, true);
        assert.doesNotMatch(r.text, /seventy-two hours are gone/);
    });
}
