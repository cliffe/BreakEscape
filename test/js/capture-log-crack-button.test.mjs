// The hash row's Crack button is styled like the panel's other buttons, not a full-width browser button.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/capture-log-minigame.css', import.meta.url), 'utf8');
const touchAt = css.indexOf('@media (pointer: coarse)');
const base = css.slice(0, touchAt).match(/^\.signin-crack \{([^}]*)\}/m)?.[1];

test('Crack button: 2px border, square corners, the panel font, its own width', () => {
    assert.ok(base, 'base rule');
    assert.match(base, /border:\s*2px solid/);
    assert.match(base, /border-radius:\s*0/);
    assert.match(base, /font:\s*inherit/);
    assert.match(base, /align-self:\s*flex-start/);
});

test('Crack button: at least 44px high on touch', () => {
    assert.match(css.slice(touchAt), /\.signin-crack \{\s*min-height:\s*44px;/);
});
