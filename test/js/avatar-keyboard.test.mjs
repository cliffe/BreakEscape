// The character radios on the You page and the in-game modal must stay reachable by keyboard.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const css = read('public/break_escape/css/player_preferences.css');

test('the character radio is hidden to the eye but focusable', () => {
    const rule = css.match(/\n\.sprite-radio\s*\{([^}]*)\}/)[1];
    assert.ok(!/display:\s*none|visibility:\s*hidden/.test(rule), 'still in the tab order');
    assert.match(rule, /opacity:\s*0/);
});

test('the focused card has a ring', () => {
    assert.match(css, /\.sprite-card:has\(\.sprite-radio:focus-visible\)\s*\{[^}]*outline:/);
});

test('the chosen card follows the radio, so arrow keys mark it', () => {
    for (const view of ['show', '_modal']) {
        const src = read(`app/views/break_escape/player_preferences/${view}.html.erb`);
        assert.match(src, /grid\.addEventListener\('change'[\s\S]{0,300}classList\.add\('selected'\)/, view);
    }
});
