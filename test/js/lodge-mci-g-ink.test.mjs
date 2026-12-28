// MCI slice G (catches), the compiled ink side: <s>_thaw_caught_n and the once-per-evening catch narrator line
// (global lodge_nar_catch). Greetings are read from the tracked compiled ded_l_<s>.json with the inkjs runtime.
// Run with: node test/js/lodge-mci-g-ink.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

const NARRATOR = "You'd been seen at their things. They were cooler with you now, and would stop helping if you were caught again.";
const NPCS = {
    oduya: { name: 'Delphine Oduya', catchLine: 'I notice who goes near my bag', plainLine: 'You again. Make it quick', coolLine: 'a little less attention' },
    menon: { name: 'Ravi Menon', catchLine: "I've counted my cables", plainLine: 'Is this going to be quick', coolLine: 'bit less attention tonight' },
};

function load(s) {
    const story = new inkjs.Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8'));
    story.allowExternalFunctionFallbacks = true;
    return story;
}
// One conversation on a persisting story: set the synced globals, enter the hub and read until the first choices.
function talk(story, vars = {}) {
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString('hub');
    let text = '';
    while (story.canContinue) text += story.Continue();
    return text;
}
const catchState = (s, n = 1) => ({ [`ded_l_${s}_caught_n`]: n, [`ded_l_${s}_influence`]: -20, [`ded_l_${s}_wary`]: true, [`ded_l_${s}_recovered`]: false });

test('a catch: Cool greeting is the catch-only line, the narrator line shows once and lodge_nar_catch turns true', () => {
    for (const s of Object.keys(NPCS)) {
        const n = NPCS[s];
        const story = load(s);
        assert.equal(story.variablesState.lodge_nar_catch, false, `${s}: starts false`);
        const text = talk(story, catchState(s));
        assert.ok(text.includes(NARRATOR), `${s}: narrator line shows`);
        assert.ok(text.includes(n.coolLine), `${s}: the Cool greeting follows`);
        assert.ok(!text.includes("You'd pushed too hard"), `${s}: not the push narrator line`);
        assert.equal(story.variablesState.lodge_nar_catch, true, `${s}: flag set`);
        assert.equal(story.variablesState.lodge_nar_cool, false, `${s}: the push line's flag is untouched`);
        // The narrator line is once per evening: the next visit shows the catch-only greeting but not the narrator
        const again = talk(story);
        assert.ok(!again.includes(NARRATOR), `${s}: narrator line does not repeat`);
        assert.ok(again.includes(n.catchLine), `${s}: the catch-only greeting`);
    }
});

test('a second NPC caught the same evening: Cool catch greeting, no narrator line', () => {
    for (const s of Object.keys(NPCS)) {
        const story = load(s);
        const text = talk(story, { lodge_nar_catch: true, ...catchState(s) });
        assert.ok(!text.includes(NARRATOR), `${s}: no narrator line, already told this evening`);
        assert.ok(text.includes(NPCS[s].coolLine), `${s}: still the Cool greeting`);
        assert.equal(story.variablesState.lodge_nar_catch, true);
        assert.ok(talk(story).includes(NPCS[s].catchLine), `${s}: and the catch-only greeting after it`);
    }
});

test('catch, thaw, talk: thaw_caught_n equals caught_n; a fresh catch plays the catch-only greeting again, a failed push after the thaw does not', () => {
    for (const s of Object.keys(NPCS)) {
        const n = NPCS[s];
        const story = load(s);
        assert.ok(talk(story, catchState(s, 1)).includes(NARRATOR), `${s}: first catch`);
        assert.equal(story.variablesState[`${s}_thaw_caught_n`], 0, `${s}: no thaw yet`);
        // Recovered: the favour lands, influence climbs, the thaw line plays and records the catches it covers
        const thaw = talk(story, { [`ded_l_${s}_recovered`]: true, [`ded_l_${s}_influence`]: -5, [`ded_l_${s}_wary`]: false });
        assert.ok(thaw.includes('They warmed to you a little.'), `${s}: the thaw line played`);
        assert.equal(story.variablesState[`${s}_thaw_caught_n`], 1, `${s}: thaw_caught_n equals caught_n`);
        assert.equal(story.variablesState[`${s}_thaw_caught_n`], story.variablesState[`ded_l_${s}_caught_n`]);
        // Cool again from a failed push, not a catch: the thaw's record means the old catch no longer counts.
        // Delphine's only push is her business-card trick, so its refusal flag is oduya_trick_done.
        const refused = s === 'oduya' ? 'oduya_trick_done' : `ded_l_${s}_show_refused`;
        const pushed = talk(story, { [refused]: true, [`ded_l_${s}_influence`]: -20, [`ded_l_${s}_wary`]: true,
            [`ded_l_${s}_recovered`]: false, [`${s}_cool_noted`]: false, lodge_nar_catch: false });
        assert.ok(!pushed.includes(NARRATOR), `${s}: a push-made Cool after the thaw is not the catch line`);
        assert.ok(pushed.includes("You'd pushed too hard"), `${s}: it is the push line`);
        story.variablesState[refused] = false;
        // A fresh catch (caught_n 2) is catch-only again
        const fresh = talk(story, { ...catchState(s, 2), [`${s}_cool_noted`]: false, lodge_nar_catch: false });
        assert.ok(fresh.includes(NARRATOR), `${s}: the catch narrator line plays again for the fresh catch`);
        story.variablesState[`${s}_cool_noted`] = true;
        assert.ok(talk(story).includes(n.catchLine), `${s}: the catch-only greeting plays again`);
    }
});
