// The CyberChef and lab workstation windows are sized to the visible height. On a phone 96vh is
// measured with the address bar hidden, so the foot of the window (Bake, Output) sat off the screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/main.css', import.meta.url), 'utf8');

for (const id of ['laptop-popup', 'lab-popup']) {
    test(`#${id} uses the visible height, with vh first as the fallback`, () => {
        const start = css.indexOf(`\n#${id} {`);
        assert.ok(start >= 0, `#${id} rule found`);
        const rule = css.slice(start, css.indexOf('}', start));
        assert.match(rule, /top: 2vh;\s*top: 2dvh;/);
        assert.match(rule, /height: 96vh;\s*height: 96dvh;/);
    });
}
