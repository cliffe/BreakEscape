// Two faults from a ca00 play at 390x844 (23 Dec 2026): the research browser's site tab was cut after its
// first line, and the end card's "This week" box had a stray rule and text larger than the message.
// Static rule check only; the pictures were looked at before the change went in.
// Run with: node test/js/ca-phone-osint-endcard-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css');
const read = (f) => readFileSync(join(css, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The body of the media block that starts with `head` and holds `needle` (brace-matched). */
function mediaBlock(src, head, needle) {
    for (let at = src.indexOf(head); at >= 0; at = src.indexOf(head, at + 1)) {
        const open = src.indexOf('{', at) + 1;
        let depth = 1, i = open;
        while (depth && i < src.length) { depth += src[i] === '{' ? 1 : src[i] === '}' ? -1 : 0; i++; }
        const body = src.slice(open, i - 1);
        if (body.includes(needle)) return body;
    }
    return assert.fail(`no ${head} block holds ${needle}`);
}

test('the narrow site strip scrolls sideways and is never squashed by a long page', () => {
    const block = mediaBlock(read('osint-browser-minigame.css'), '@media (max-width: 700px)', '.ob-strip');
    assert.match(block, /\.ob-strip\s*\{[^}]*overflow-x:\s*auto/);
    assert.match(block, /\.ob-head,\s*\.ob-address,\s*\.ob-strip\s*\{[^}]*flex-shrink:\s*0/);
});

test('the end card divider needs a line above it', () => {
    const src = read('notifications.css');
    const rules = [...src.matchAll(/([^{}]*\.ca-end-recap-research[^{}]*)\{([^}]*)\}/g)];
    const ruled = rules.filter(([, , body]) => /border-top/.test(body)).map(([, sel]) => sel.trim());
    assert.deepEqual(ruled, ['.ca-end-recap p + .ca-end-recap-research']);
});

test('on a phone the recap text is the size of the message', () => {
    const block = mediaBlock(read('notifications.css'), '@media (max-height: 450px), (max-width: 480px)', '.ca-end-recap');
    assert.match(block, /\.game-confirm-message,[^}]*font-size:\s*16px/);
    assert.match(block, /\.ca-end-recap p,\s*\.ca-end-recap \.ca-end-recap-research\s*\{\s*font-size:\s*16px/);
});
