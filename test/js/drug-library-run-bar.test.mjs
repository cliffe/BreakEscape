// Drug library console: the "[ RUN INTEGRITY VERIFICATION ]" button sits in a bar that sticks to
// the bottom of the scrolling panel. Before, the 23-row table pushed it to y 918-980 on a 1000 px
// viewport, below the frame (bottom 940), so a click at its centre hit nothing (sis01 gate, 11 Dec).
// Run with: node --test test/js/drug-library-run-bar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const mg = readFileSync(join(js, 'js/minigames/drug-library-integrity/drug-library-integrity-minigame.js'), 'utf8');
const css = readFileSync(join(js, 'css/drug-library-integrity-minigame.css'), 'utf8');

test('the run button is wrapped in the sticky bar', () => {
    assert.match(mg, /<div class="dli-run-bar"><button class="minigame-button dli-run-btn" id="dli-run-btn">/);
});
test('the bar sticks to the panel bottom, opaque, 2px rule, no radius', () => {
    const rule = css.match(/\.dli-run-bar \{[^}]*\}/)[0];
    assert.match(rule, /position: sticky/);
    assert.match(rule, /bottom:/);
    assert.match(rule, /background: #0a0e1a/);
    assert.match(rule, /border-top: 2px solid/);
    assert.doesNotMatch(rule, /radius/);
});

test('after a run the whole bar goes, not only the button', () => {
    assert.match(mg, /querySelector\('\.dli-run-bar'\);\s*if \(runBar\) runBar\.remove\(\);/);
    assert.doesNotMatch(mg, /runBtn\.remove\(\)/);
});
