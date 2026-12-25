// CA16: the 60 s timer can record "silent" while Niamh's reply choices are still on screen.
// The player's pick must still count. Run: node test/js/ca16-late-login-pick.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const json = readFileSync(join(root, 'scenarios/_office_kit/ink/niamh_doherty_ambient.json'), 'utf8').replace(/^\uFEFF/, '');
const run = (st) => { while (st.canContinue) st.Continue(); };

function atChoices() {
    const st = new Story(json);
    st.ChoosePathString('ca16_signin');
    run(st);
    assert.equal(st.currentChoices.length, 3);
    assert.equal(st.variablesState.kit_ca16_signin_choice, 'asked');
    return st;
}

for (const [index, choice] of [[0, 'desk'], [1, 'lend'], [2, 'silent']]) {
    test(`a ${choice} pick counts after the timer has recorded silent`, () => {
        const st = atChoices();
        st.variablesState.kit_ca16_signin_choice = 'silent';
        st.variablesState.kit_ca16_done = true;
        st.ChooseChoiceIndex(index);
        run(st);
        assert.equal(st.variablesState.kit_ca16_signin_choice, choice);
    });
}

test('a stale pick cannot overturn an answer already given', () => {
    const st = atChoices();
    st.variablesState.kit_ca16_signin_choice = 'desk';
    st.ChooseChoiceIndex(1);
    run(st);
    assert.equal(st.variablesState.kit_ca16_signin_choice, 'desk');
});
