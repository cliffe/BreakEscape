// The mail composer covers the toolbar. The window's own X must stay above it at every size, and
// the composer's title must leave room for the X. (That it can be pressed: social-mail-narrow.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/mail-client-minigame.css', import.meta.url), 'utf8');
const rule = (text, selector) => {
    const at = text.indexOf(`${selector} {`);
    assert.ok(at >= 0, `missing rule ${selector}`);
    return text.slice(at, text.indexOf('}', at));
};
const z = (text) => Number(/z-index:\s*(\d+)/.exec(text)[1]);

test('the X is above the composer and the title clears it', () => {
    const x = rule(css, '\n.mail-client .mail-toolbar .se-overlay-close');
    assert.ok(z(x) > z(rule(css, '\n.mail-composer')));
    const title = rule(css, '\n.mail-composer .mail-compose-title');
    assert.match(title, /position: sticky/);
    assert.match(title, /padding:[^;]* 40px /);
    // At 1280x720 a shorter band let the X hang over the "To" list.
    assert.ok(Number(/min-height:\s*(\d+)px/.exec(title)?.[1]) >= 48);
    assert.match(title, /box-sizing: border-box/);
});

test('the contacts, create-account and checklist panels still cover the X', () => {
    for (const panel of ['.mail-contacts-panel', '.mail-create-panel', '.mail-checklist']) {
        const m = new RegExp(`\\${panel}[^{}]*\\{[^}]*z-index:\\s*(\\d+)`).exec(css);
        assert.ok(m && Number(m[1]) > 4, panel);
    }
});

test('on small screens Create account and the send result start below the header row, and dead controls look it', () => {
    const at = css.lastIndexOf('@media (max-width: 1000px), (max-height: 500px)');
    const small = css.slice(at);
    assert.match(small, /\.mail-client \.mail-create-panel,\s*\.mail-client \.mail-checklist \{ inset: 56px 4px 4px; \}/);
    assert.match(small, /\.mail-client \.mail-toolbar > \[inert\] \{ opacity: 0\.4; \}/);
});
