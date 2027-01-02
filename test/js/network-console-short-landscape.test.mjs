// The Terminal on a short screen sideways (844x390): the prompt has the focus from the start on a fine pointer, so the
// "keyboard is up" rule must never hide the chips and Show commands there, or the player sees only the log and the prompt.
// Run with: node test/js/network-console-short-landscape.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/network-console.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The body of every @media block with exactly this query (one level of nested braces). */
function blocks(query) {
    const out = [];
    let at = 0;
    const head = `@media ${query} {`;
    while ((at = css.indexOf(head, at)) !== -1) {
        let depth = 0;
        let i = at + head.length - 1;
        for (; i < css.length; i++) {
            if (css[i] === '{') depth += 1;
            else if (css[i] === '}' && (depth -= 1) === 0) break;
        }
        out.push(css.slice(at + head.length, i));
        at = i;
    }
    return out.join('\n');
}

const FOCUS_HIDE = /\.network-term:has\(\.network-term-input:focus\) :is\([^)]*network-term-strip[^)]*\) \{ display: none; \}/;

test('the keyboard-up rule (hide the chips and the strip while the prompt has focus) is for coarse pointers only', () => {
    assert.doesNotMatch(blocks('(max-height: 460px)'), FOCUS_HIDE, 'a fine pointer sideways would lose Show commands and the chips');
    const coarse = blocks('(max-height: 460px) and (pointer: coarse)');
    assert.match(coarse, FOCUS_HIDE);
    assert.match(coarse, /\.network-term\.network-term-open:has\(\.network-term-input:focus\) \.network-term-log \{ display: block; \}/);
    // Nowhere else hides them on focus
    // (the 200px keyboard-up layout is coarse-only too)
    const rest = css.replace(coarse, '').replace(blocks('(max-height: 300px) and (pointer: coarse)'), '');
    assert.doesNotMatch(rest, /:has\(\.network-term-input:focus\)[^{]*\{[^}]*display: none/);
});

test('sideways, Show commands is a 44px touch target whatever the pointer', () => {
    assert.match(blocks('(max-height: 460px)'), /\.network-term \.network-term-fold \{ min-height: 44px; \}/);
});

test('pixel rule: no rounded corners in the console sheet', () => {
    assert.doesNotMatch(css, /border-radius:\s*[1-9]/);
});
