// MCI slice L: the eighth narrator line, "hearsay struck". Every member's compiled ink plays it at the next hub visit after the
// engine writes ded_hs_struck, once per evening (lodge_nar_hs_struck), whoever is talked to first.
// Run with: node test/js/lodge-mci-l-struck-ink.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const LINE = "What you'd been told didn't match what you'd found. Someone had been wrong, or lying.";
const INKS = ['barman', 'secretary', 'menon', 'hargreaves', 'oduya', 'quayle', 'steward', 'wrona'];

function load(s) {
    const story = new inkjs.Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8'));
    story.allowExternalFunctionFallbacks = true;
    return story;
}
function talk(story, vars = {}) {
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString('hub');
    let text = '';
    while (story.canContinue) text += story.Continue();
    return text;
}

test('struck flag set: the line plays once at the next hub visit, in every member ink, then not again', () => {
    for (const s of INKS) {
        const story = load(s);
        assert.equal(story.variablesState.lodge_nar_hs_struck, false, `${s}: starts false`);
        assert.equal(story.variablesState.ded_hs_struck, false, `${s}: starts false`);
        assert.ok(!talk(story).includes(LINE), `${s}: not before the flag`);
        const text = talk(story, { ded_hs_struck: true });
        assert.ok(text.includes(LINE), `${s}: plays`);
        assert.equal(story.variablesState.lodge_nar_hs_struck, true, `${s}: once-flag set`);
        assert.ok(!talk(story).includes(LINE), `${s}: not on the next visit`);
    }
});

test('another member after the line was told: no repeat', () => {
    for (const s of INKS) {
        const text = talk(load(s), { ded_hs_struck: true, lodge_nar_hs_struck: true });
        assert.ok(!text.includes(LINE), `${s}: already told this evening`);
    }
});

test('the scenario declares both globals false', () => {
    const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    assert.match(erb, /"lodge_nar_hs_struck": false/);
    assert.match(erb, /"ded_hs_struck": false/);
});
