// CyberChef in the workstation popup on a phone: the vendored page carries a Break Escape
// style block that overrides the split panes' fixed minimum widths on narrow touch screens.
// Run with: node test/js/cyberchef-phone-layout.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const chef = readFileSync(join(root, 'public/break_escape/assets/cyberchef/CyberChef_v10.19.4.html'), 'utf8');
const block = (chef.match(/<style id="be-phone-layout">([\s\S]*?)<\/style>/) || [])[1] || '';
const width = (id) => Number((block.match(new RegExp(`#${id} \\{ width: (\\d+)% !important`)) || [])[1]);

test('the phone layout block follows CyberChef\'s own sheet, so its rules win', () => {
    assert.ok(block, 'style block present');
    assert.ok(chef.indexOf('be-phone-layout') > chef.indexOf('href="assets/main.css"'), 'after main.css');
});

test('every rule sits inside a touch-only, narrow-only media query (desktop is stock)', () => {
    const outside = block.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').trim();
    assert.equal(outside, '');
    const queries = block.match(/@media[^{]*/g);
    assert.equal(queries.length, 3);
    for (const q of queries) assert.match(q, /\(pointer: coarse\) and \(max-width: \d+px\)/);
});

test('the three panes share the full width, with Recipe the widest', () => {
    const [ops, recipe, io] = ['operations', 'recipe', 'IO'].map(width);
    assert.equal(ops + recipe + io, 100);
    assert.ok(recipe >= ops && recipe >= io);
});

test('pane widths leave CyberChef\'s "maximise output" alone', () => {
    for (const m of block.matchAll(/^(.*#(?:operations|recipe|IO)\b.*)\{/gm)) {
        for (const sel of m[1].split(',')) assert.match(sel, /body:not\(\.output-maximised\)/);
    }
});

test('a double-tap on an operation\'s name adds it, and its help stays out of the way', () => {
    // A search wraps the matching letters in <b>, and CyberChef only adds when the row itself is hit.
    // True with a mouse as well, so this rule is not touch-only.
    assert.match(chef, /<style id="be-op-name">\.op-list li\.operation b \{ pointer-events: none; \}<\/style>/);
    assert.match(block, /\.popover \{ position: fixed !important; transform: none !important;[^}]*bottom: 4px !important/);
    // The script only sets a class; the rule that hides the popover is touch-only like the rest.
    assert.match(block, /\.be-op-added \.popover \{ display: none !important; \}/);
    const script = (chef.match(/<script id="be-phone-popover">([\s\S]*?)<\/script>/) || [])[1] || '';
    assert.match(script, /"dblclick"[^\n]*classList\.add\("be-op-added"\)/);
    assert.match(script, /"pointerdown"[^\n]*classList\.remove\("be-op-added"\)/);
});

test('on touch, an operation\'s help says how to add it', () => {
    // A single tap only opens the help; nothing else on a phone says that a double-tap adds.
    assert.match(block, /\.popover \.popover-body::before \{ content: "Double-tap to add it";/);
});
