// BL1: at 844x390 with other sessions listed, the Resume overlay's heading sat at y=-39 and could
// not be scrolled to: a column flexbox with justify-content:center overflows above its top edge.
// The overlay now scrolls inside the screen, and auto margins (heading top, foot spacer) centre the
// content only while it fits.
// Run with: node test/js/session-resume-overlay-scroll.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
const open = erb.match(/<div id="session-resume-overlay" style="([^"]*)">/);
const style = open[1];
const body = erb.slice(open.index, erb.indexOf('<%# Enter = Resume', open.index));

test('the overlay scrolls inside the screen', () => {
    assert.match(style, /overflow-y:\s*auto/);
    assert.match(style, /box-sizing:\s*border-box/);
    assert.match(style, /height:\s*100%/);
});

test('it never centres with justify-content:center, which cuts off the top when it overflows', () => {
    assert.doesNotMatch(style, /justify-content:\s*center/);
    assert.match(style, /justify-content:\s*flex-start/);
});

test('auto margins centre it while it fits: on the heading and on a foot spacer, the last child', () => {
    assert.match(body, /<h1 style="[^"]*margin:\s*auto 0 0;[^"]*">RESUME SESSION\?<\/h1>/);
    const foot = body.match(/<div class="session-overlay-foot" aria-hidden="true" style="([^"]*)"><\/div>\s*<\/div>\s*$/);
    assert.ok(foot, 'the foot spacer closes the overlay');
    assert.match(foot[1], /margin-top:\s*auto/);
});

test('the heading and every button stay in the overlay (the script still shows it as a flex column)', () => {
    assert.match(style, /flex-direction:\s*column/);
    for (const id of ['session-resume-btn', 'session-restart-btn', 'session-new-btn']) assert.ok(body.includes(`id="${id}"`), id);
    assert.match(erb, /overlay\.style\.display = 'flex'/);
});

test('the gap is a whole number of pixels at every height, smaller on a short screen', () => {
    assert.doesNotMatch(style, /gap:/);
    assert.match(erb, /#session-resume-overlay \{ gap: 30px; \}/);
    assert.match(erb, /@media \(max-height: 600px\) \{ #session-resume-overlay \{ gap: 16px; \} \}/);
});
