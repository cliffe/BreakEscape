// B2: the week tiles keep "Wednesday" on one line. The day label never breaks inside the word, and
// the tile cell is wide enough for it at the 16px pixel font. Comments are stripped before matching.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css/shared-desk-minigame.css');
const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
function decl(sel, prop) {
    const out = [];
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!m[1].split(',').map((x) => x.trim()).includes(sel)) continue;
        const d = m[2].match(new RegExp(`(?:^|[;\\s])${prop}:\\s*([^;]+)`));
        if (d) out.push(d[1].trim());
    }
    return out;
}

test('.shd-tileday never wraps inside a word', () => {
    assert.deepEqual(decl('.shd-tileday', 'white-space'), ['nowrap']);
    assert.deepEqual(decl('.shd-tileday', 'overflow-wrap'), ['normal']);
});

test('.shd-tilecell is a short chip: a day abbreviation fits, and the dock stays one low row', () => {
    const minW = decl('.shd-tilecell', 'min-width');   // the base rule first, then the narrow-screen override
    assert.equal(minW.length, 2);
    assert.ok(parseInt(minW[0], 10) >= 48, `min-width ${minW[0]}`);
    assert.ok(/^1 1 \d+px$/.test(decl('.shd-tilecell', 'flex')[0]));
    assert.ok(parseInt(decl('.shd-tile', 'min-height')[0], 10) <= 48, 'chips are two short lines high: the day over the pick');
    assert.deepEqual(decl('.shd-tilecall', 'white-space'), ['nowrap'], 'a pick label never wraps or splits');
    assert.deepEqual(decl('.shd-tilecall', 'overflow-wrap'), ['normal']);
});
test('the desk look and summary action rows stick to the bottom of the frame', () => {
    for (const sel of ['.shd-look .shd-actions', '.shd-summary .shd-actions']) assert.deepEqual(decl(sel, 'position'), ['sticky']);
});

test('pixel rules still hold on the tile: 2px border, no radius', () => {
    assert.ok(decl('.shd-tile', 'border').every((b) => /^2px solid/.test(b)));
    assert.deepEqual(decl('.shd-tile', 'border-radius'), []);
});

test('a narrow-screen rule (max 380px) lets a chip size to its label, with the font, border and radius untouched', () => {
    const blocks = [...css.matchAll(/@media\s*\(max-width:\s*(\d+)px\)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)];
    const m = blocks.find((b) => b[2].includes('.shd-tilecell'));
    assert.ok(m, 'a max-width media block styles .shd-tilecell');
    const w = parseInt(m[1], 10);
    assert.ok(w >= 360 && w <= 380, `breakpoint ${w}px covers a 360px screen and stays under the 420px look`);
    assert.ok(/\.shd-tilecell\s*\{[^}]*flex:\s*1 0 auto/.test(m[2]), 'the chip grows to its label, never shrinks below it');
    assert.ok(/\.shd-tilecell\s*\{[^}]*min-width:\s*0/.test(m[2]), 'the fixed 52px floor is lifted');
    assert.ok(!/font|border|radius|letter-spacing|padding/.test(m[2]), 'the rule leaves font, border, radius and padding alone');
});
