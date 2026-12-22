// Press Start 2P, VT323 and Pixelify Sans draw "fi" and "fl" as one squeezed glyph ("Case file"
// read as "Case Ale"). fonts.css turns joined letters off for the page and for form controls,
// whose browser default `font` resets the inherited value.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';

const css = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css');
const bare = file => readFileSync(join(css, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('fonts.css turns joined letters off for the page and every form control', () => {
    const rule = bare('fonts.css').match(/([^{}]*)\{\s*font-variant-ligatures:\s*none;\s*\}/);
    assert.ok(rule, 'the rule is there');
    const selectors = rule[1].split(',').map(s => s.trim());
    for (const s of ['html', 'button', 'input', 'select', 'textarea']) assert.ok(selectors.includes(s), s);
});

test('no stylesheet turns joined letters back on', () => {
    for (const file of readdirSync(css).filter(f => f.endsWith('.css'))) {
        for (const [, value] of bare(file).matchAll(/font-variant-ligatures:\s*([^;}]+)/g)) {
            assert.equal(value.trim(), 'none', file);
        }
    }
});
