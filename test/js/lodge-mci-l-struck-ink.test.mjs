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

// Order against the other greeting beats: the struck line sits above the Burned / Cold / cascade / thaw chain, so with both in play
// it comes first, then the beat, each exactly once; the first-meeting path (hub.topics) skips the block and keeps the flag.
const BEATS = {
    burned: ['They would tell you nothing more tonight, and their friends would hear why.', (s) => ({ [`ded_l_${s}_burned`]: true, [`ded_l_${s}_cold`]: true })],
    cold: ['They had stopped helping you. Whatever else they knew, you would have to find another way.', (s) => ({ [`ded_l_${s}_cold`]: true })],
    cascade: ['Word had got round. A friend of theirs was cooler with you too.', (s) => ({ [`ded_l_${s}_cascade_heard`]: true })],
    thaw: ['A small kindness. They warmed to you a little.', (s) => ({ [`ded_l_${s}_recovered`]: true })]
};
const count = (text, needle) => text.split(needle).length - 1;

test('struck line plays before the Burned, Cold, cascade and thaw beats, each once', () => {
    const checked = {};
    for (const s of INKS) {
        for (const [beat, [line, vars]] of Object.entries(BEATS)) {
            const story = load(s);
            const v = vars(s);
            // only members whose ink has this beat (the barman, secretary and steward have none or a part of the ladder)
            if (!Object.keys(v).every((k) => story.variablesState[k] !== undefined) || !readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.ink`), 'utf8').includes(line)) continue;
            checked[beat] = (checked[beat] || 0) + 1;
            const text = talk(story, { ...v, ded_hs_struck: true });
            assert.equal(count(text, LINE), 1, `${s}/${beat}: struck line once`);
            assert.equal(count(text, line), 1, `${s}/${beat}: beat line once`);
            assert.ok(text.indexOf(LINE) < text.indexOf(line), `${s}/${beat}: struck line first`);
            const again = talk(story, v);
            assert.ok(!again.includes(LINE), `${s}/${beat}: struck line not repeated`);
        }
    }
    for (const beat of Object.keys(BEATS)) assert.ok(checked[beat] >= 5, `${beat}: checked on the five push suspects at least (${checked[beat]})`);
});

test('first meeting (hub.topics) skips the struck block and leaves the once-flag unset', () => {
    for (const s of INKS) {
        const story = load(s);
        story.variablesState.ded_hs_struck = true;
        story.ChoosePathString('hub.topics');
        let text = '';
        while (story.canContinue) text += story.Continue();
        assert.ok(!text.includes(LINE), `${s}: no struck line on the first-meeting path`);
        assert.equal(story.variablesState.lodge_nar_hs_struck, false, `${s}: flag untouched`);
    }
});

test('the scenario declares both globals false', () => {
    const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    assert.match(erb, /"lodge_nar_hs_struck": false/);
    assert.match(erb, /"ded_hs_struck": false/);
});
