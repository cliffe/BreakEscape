// CA phone landscape (844x390): the kiosk brief's Start is pinned inside the scroll area and the OSINT
// browser's chrome is compacted at max-height 500px. Static rule check only; the real proof is the live
// screenshots (tools/playtest probes at 844x390, 667x375, 932x430, with 1280x720 compared before/after).
// Run with: node test/js/ca-phone-landscape-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css');
const read = (f) => readFileSync(join(css, f), 'utf8');

/** The body of every `@media (max-height: 500px) { ... }` block in a stylesheet (brace-matched). */
function shortBlocks(src) {
    const out = [];
    const re = /@media\s*\(max-height:\s*500px\)\s*\{/g;
    let m;
    while ((m = re.exec(src))) {
        let depth = 1, i = re.lastIndex;
        while (depth && i < src.length) { depth += src[i] === '{' ? 1 : src[i] === '}' ? -1 : 0; i++; }
        out.push(src.slice(re.lastIndex, i - 1));
    }
    return out;
}
const ruleFor = (block, selector) => {
    const i = block.indexOf(selector);
    assert.ok(i >= 0, `${selector} has a rule`);
    return block.slice(i, block.indexOf('}', i));
};

test('kiosk: the brief Start is sticky at short heights, with a solid band behind it', () => {
    const blocks = shortBlocks(read('episode-runner.css')).filter((b) => b.includes('.epr-panel > .epr-start'));
    assert.equal(blocks.length, 1, 'one short-height block pins the brief buttons');
    const b = blocks[0];
    assert.match(ruleFor(b, '.epr-panel > .epr-start,'), /position:\s*sticky/);
    assert.match(ruleFor(b, '.epr-brief-card > .epr-back::before'), /left:\s*-100vw[\s\S]*background:\s*var\(--aw-surface/);
    assert.doesNotMatch(b, /border-radius|blur|box-shadow:\s*[^;]*[1-9]px [1-9]px/, 'no radius or soft shadow');
});

test('kiosk: the sticky rule is not in the base (tall viewport) rules', () => {
    const outside = read('episode-runner.css').replace(/@media[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
    assert.doesNotMatch(outside, /\.epr-start[^{]*\{[^}]*sticky/);
});

test('osint browser: the chrome is compacted at short heights and the frame can use the window', () => {
    const src = read('osint-browser-minigame.css');
    const blocks = shortBlocks(src).filter((b) => b.includes('.ob-head'));
    assert.equal(blocks.length, 1);
    const b = blocks[0];
    assert.match(ruleFor(b, '.osint-browser-game-container'), /max-height:\s*100dvh/);
    assert.match(ruleFor(b, '.osint-browser-game-container'), /border-width:\s*8px/);
    for (const sel of ['.ob-head', '.ob-address', '.ob-strip', '.ob-site', '.ob-main']) ruleFor(b, sel);
    assert.doesNotMatch(b, /font-size/, 'text sizes are not reduced');
    assert.ok(src.indexOf('@media (max-height: 500px)') > src.indexOf('@media (max-width: 700px)'), 'placed after the narrow-width block so it wins at 667px');
});
