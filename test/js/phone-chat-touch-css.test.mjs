// Phone sweep F13: on touch phones the chat's back arrow takes a 40px tap without moving, and the
// reply rows are 44px, sideways and upright, while two still fit the smallest replies box. Desktop is unchanged.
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

const ROW = Number(/@media \(pointer: coarse\) \{\s*\.phone-messages-container:not\(\.phone-call-mode\) \.conversation-view \.choice-button \{ min-height: (\d+)px; flex-shrink: 0; \}/.exec(css)?.[1]);
// the sideways box's own gap, 4px: no touch rule widens it
const GAP = Number(/\.conversation-view \.choices-container \{[^}]*max-height: 100px;[^}]*gap: (\d+)px;/.exec(css)?.[1]);

test('a reply is 44px tall on a touch screen of any size, and never squashed', () => {
    assert.equal(ROW, 44);
    assert.equal(GAP, 4);
});

test('a mouse keeps the smaller replies', () => {
    for (const m of css.matchAll(/\.choice-button \{[^}]*min-height: 44px/g)) {
        const before = css.slice(0, m.index);
        assert.ok(before.lastIndexOf('(pointer: coarse)') > before.lastIndexOf('\n}'), before.slice(-200));
    }
});

test('F13: sideways, two replies fit the smallest box (influence bar and cue up)', () => {
    const at = css.search(/@media \(max-height: 500px\) \{\s*@media \(pointer: coarse\)/);
    const box = /:has\(\.se-chat-header\):has\(\.choices-more-cue\.visible\) \.choices-container \{ min-height: (\d+)px; max-height: (\d+)px; \}/.exec(css.slice(at));
    assert.ok(at >= 0 && box);
    // border-box: 2px border, the 4px landscape padding above and below, two rows and the gap
    assert.equal(box[1], box[2]);
    assert.ok(2 + 4 + 2 * ROW + GAP + 4 <= Number(box[1]));
});

test('upright up to 820px tall: four replies fit without scrolling', () => {
    const cap = /@media \(pointer: coarse\) and \(min-height: 501px\) and \(max-height: 820px\) \{[^}]*max-height: clamp\(168px, 30vh, (\d+)px\)/.exec(css);
    assert.ok(cap);
    assert.ok(2 + 8 + 4 * ROW + 3 * 6 + 8 <= Number(cap[1]));
});

// m3 (phone R1): sideways, a plain chat's box (no influence bar) holds a two-line reply and a one-line one
test('m3: sideways plain chats: a two-line reply and a one-line reply fit the box', () => {
    const at = css.search(/@media \(max-height: 500px\) \{\s*@media \(pointer: coarse\)/);
    assert.ok(at >= 0);
    const block = css.slice(at, css.indexOf('\n    }\n}', at));
    const box = /\.conversation-view:not\(:has\(\.se-chat-header\)\) \.choices-container:not\(:empty\) \{ min-height: (\d+)px; max-height: (\d+)px; \}/.exec(block);
    assert.ok(box, 'a sideways touch box for plain chats');
    assert.equal(box[1], box[2]);
    // The sideways reply, just after the 100px replies box: 16px at line-height 1.2, 3px padding, 2px border
    const sideways = css.slice(css.search(/\.conversation-view \.choices-container \{[^}]*min-height: 100px;/));
    const btn = /\.conversation-view \.choice-button \{ padding: (\d+)px 10px; font-size: (\d+)px; line-height: ([\d.]+); \}/.exec(sideways);
    assert.ok(btn);
    const twoLine = 2 * Number(btn[1]) + 4 + 2 * Number(btn[2]) * Number(btn[3]);
    assert.ok(Math.abs(twoLine - 48.4) < 0.01, `two-line reply ${twoLine}`);
    // border-box: 2px border, 4px padding above and below
    const need = 2 + 4 + twoLine + GAP + ROW + 4;
    assert.ok(need <= Number(box[1]), `${need}px of replies in a ${box[1]}px box`);
    // The box grew 7px from the old 100; with "more choices" up the thread's 56px floor gives them back
    const floor = /:not\(:has\(\.se-chat-header\)\):has\(\.choices-more-cue\.visible\) \.messages-container \{ min-height: (\d+)px; \}/.exec(block);
    assert.ok(floor, 'a lower floor for the thread while the cue shows');
    assert.ok(Number(box[1]) + Number(floor[1]) <= 100 + 56);
});

test('the reply rules leave calls alone', () => {
    const at = css.indexOf('@media (pointer: coarse) {\n    .phone-messages-container:not(.phone-call-mode) .conversation-view .choice-button');
    const block = css.slice(at, css.indexOf('\n}', at));
    assert.ok(at >= 0);
    for (const r of block.match(/\.phone-[^{]*\{/g)) assert.match(r, /:not\(\.phone-call-mode\)/);
});

test('the missed row\'s Call back button takes a 40px tap on touch, and draws no taller', () => {
    const base = /\.message-call-row \.call-row-callback \{([^}]*)\}/.exec(css)[1];
    const px = (re) => Number(re.exec(base)[1]);
    const inner = px(/font-size: (\d+)px/) * px(/line-height: ([\d.]+)/) + 2 * px(/padding: (\d+)px/);
    const m = /@media \(pointer: coarse\) \{\s*\.message-call-row \.call-row-callback \{ position: relative; \}\s*\.message-call-row \.call-row-callback::after \{ content: ''; position: absolute; inset: -(\d+)px 0; \}/.exec(css);
    assert.ok(m);
    assert.ok(inner + 2 * Number(m[1]) >= 40);
});
