// The mail composer covers the toolbar. On small and touch screens (and the phone layout) the
// window's own X must stay above it, and the composer's title must leave room for the X.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/mail-client-minigame.css', import.meta.url), 'utf8');
const small = css.slice(css.indexOf('@media (max-width: 1000px), (max-height: 500px), (pointer: coarse)'));
const rule = (text, selector) => {
    const at = text.indexOf(`${selector} {`);
    assert.ok(at >= 0, `missing rule ${selector}`);
    return text.slice(at, text.indexOf('}', at));
};
const z = (text) => Number(/z-index:\s*(\d+)/.exec(text)[1]);

for (const [where, prefix] of [['small or touch screen', '    .mail-client'], ['phone layout', '\n.mail-client--phone']]) {
    test(`${where}: the X is above the composer and the title clears it`, () => {
        const x = rule(small, `${prefix} .mail-toolbar .se-overlay-close`);
        assert.ok(z(x) > z(rule(css, '\n.mail-composer')));
        const title = rule(small, `${prefix === '    .mail-client' ? '    ' : '\n.mail-client--phone '}.mail-composer .mail-compose-title`);
        assert.match(title, /position: sticky/);
        assert.match(title, /padding:[^;]* 40px /);
    });
}

test('the contacts, create-account and checklist panels still cover the X', () => {
    for (const panel of ['.mail-contacts-panel', '.mail-create-panel', '.mail-checklist']) {
        const m = new RegExp(`\\${panel}[^{}]*\\{[^}]*z-index:\\s*(\\d+)`).exec(css);
        assert.ok(m && Number(m[1]) > 4, panel);
    }
});
