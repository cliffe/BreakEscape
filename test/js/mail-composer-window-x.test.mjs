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

test('at every size Contacts, Create account and the send result sit below the header, clear of the X', () => {
    // Rules outside any @media block apply to large windows and to the phone frame inside one.
    const everywhere = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    assert.match(everywhere, /\.mail-client \.mail-contacts-panel,\s*\.mail-client \.mail-create-panel,\s*\.mail-client \.mail-checklist \{ position: static; inset: auto; flex: 1; min-height: 0; \}/);
    assert.match(everywhere, /\.mail-client:has\(> \.mail-contacts-panel, > \.mail-create-panel, > \.mail-checklist\) > \.mail-reader \{ display: none; \}/);
    assert.match(everywhere, /\.mail-client:has\(> \.mail-checklist\) > \.mail-composer \{ visibility: hidden; \}/);
    // Dead controls under the send result look dead.
    assert.match(everywhere, /\.mail-client:has\(> \.mail-checklist\) > \.mail-toolbar > \[inert\] \{ opacity: 0\.4; \}/);
});
