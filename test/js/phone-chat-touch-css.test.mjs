// Phone sweep F13: on touch phones the chat's back arrow takes a 40px tap without moving, and the
// reply rows are 36px sideways while two still fit the smallest replies box. Desktop is unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const css = readFileSync(join(root, 'public/break_escape/css/phone-chat-minigame.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('F13: the back arrow tap area is on touch phones only and stops short of the photo', () => {
    const at = css.search(/@media \(max-height: 500px\), \(max-width: 600px\) \{\s*@media \(pointer: coarse\)/);
    assert.ok(at >= 0);
    const block = css.slice(at);
    const m = /\.back-button::after \{[^}]*inset: -(\d+)px -(\d+)px -(\d+)px -\d+px;/.exec(block);
    assert.ok(m);
    // sideways the button is 24px with a 2px border: the inset counts from the 20px inside it
    assert.ok(20 + Number(m[1]) + Number(m[3]) >= 40);
    assert.ok(Number(m[2]) - 2 < 8, 'right overhang is inside the 8px gap');
});

test('F13: sideways replies are 36px, never squashed, and two fit the 84px box', () => {
    const at = css.search(/@media \(max-height: 500px\) \{\s*@media \(pointer: coarse\)/);
    const m = /:not\(\.phone-call-mode\) \.conversation-view \.choice-button \{ min-height: (\d+)px; flex-shrink: 0; \}/.exec(css.slice(at));
    assert.ok(at >= 0 && m);
    const pad = /:has\(\.se-chat-header\):has\(\.choices-more-cue\.visible\) \.choices-container \{ padding-top: (\d+)px; padding-bottom: (\d+)px; \}/.exec(css.slice(at));
    assert.ok(pad);
    // 84px border-box: 2px border, padding above and below, two rows, 4px gap
    assert.ok(2 + Number(pad[1]) + 2 * Number(m[1]) + 4 + Number(pad[2]) <= 84);
});

test('the missed row\'s Call back button takes a 40px tap on touch, and draws no taller', () => {
    const base = /\.message-call-row \.call-row-callback \{([^}]*)\}/.exec(css)[1];
    const px = (re) => Number(re.exec(base)[1]);
    const inner = px(/font-size: (\d+)px/) * px(/line-height: ([\d.]+)/) + 2 * px(/padding: (\d+)px/);
    const m = /@media \(pointer: coarse\) \{\s*\.message-call-row \.call-row-callback \{ position: relative; \}\s*\.message-call-row \.call-row-callback::after \{ content: ''; position: absolute; inset: -(\d+)px 0; \}/.exec(css);
    assert.ok(m);
    assert.ok(inner + 2 * Number(m[1]) >= 40);
});
