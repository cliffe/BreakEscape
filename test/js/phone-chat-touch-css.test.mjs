// Phone sweep F13: on touch phones the chat's back arrow takes a 40px tap without moving, and the
// reply rows are 36px sideways while two still fit the smallest replies box. Replies take a 44px tap
// on touch phones, sideways and upright. Desktop is unchanged.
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
    const box = /:has\(\.se-chat-header\):has\(\.choices-more-cue\.visible\) \.choices-container \{ min-height: (\d+)px; max-height: (\d+)px; \}/.exec(css.slice(at));
    const gap = /:not\(\.phone-call-mode\) \.conversation-view \.choices-container \{ gap: (\d+)px; \}/.exec(css);
    assert.ok(box && gap);
    // border-box: 2px border, the 4px landscape padding above and below, two rows and the gap
    assert.equal(box[1], box[2]);
    assert.ok(2 + 4 + 2 * Number(m[1]) + Number(gap[1]) + 4 <= Number(box[1]));
});

// m3 (phone R1): sideways, a plain chat's box (no influence bar) holds a two-line reply and a one-line one
test('m3: sideways plain chats: a two-line reply and a one-line reply fit the box with the 8px gap', () => {
    const at = css.search(/@media \(max-height: 500px\) \{\s*@media \(pointer: coarse\)/);
    assert.ok(at >= 0);
    const block = css.slice(at, css.indexOf('\n    }\n}', at));
    const box = /\.conversation-view:not\(:has\(\.se-chat-header\)\) \.choices-container:not\(:empty\) \{ min-height: (\d+)px; max-height: (\d+)px; \}/.exec(block);
    assert.ok(box, 'a sideways touch box for plain chats');
    assert.equal(box[1], box[2]);
    const row = Number(/\.conversation-view \.choice-button \{ min-height: (\d+)px; flex-shrink: 0; \}/.exec(block)[1]);
    const gap = Number(/:not\(\.phone-call-mode\) \.conversation-view \.choices-container \{ gap: (\d+)px; \}/.exec(css)[1]);
    // The sideways reply, just after the 100px replies box: 16px at line-height 1.2, 3px padding, 2px border
    const sideways = css.slice(css.search(/\.conversation-view \.choices-container \{[^}]*min-height: 100px;/));
    const btn = /\.conversation-view \.choice-button \{ padding: (\d+)px 10px; font-size: (\d+)px; line-height: ([\d.]+); \}/.exec(sideways);
    assert.ok(btn);
    const twoLine = 2 * Number(btn[1]) + 4 + 2 * Number(btn[2]) * Number(btn[3]);
    assert.ok(Math.abs(twoLine - 48.4) < 0.01, `two-line reply ${twoLine}`);
    // border-box: 2px border, 4px padding above and below
    const need = 2 + 4 + twoLine + gap + row + 4;
    assert.ok(need <= Number(box[1]), `${need}px of replies in a ${box[1]}px box`);
    // The box grew 4px from the old 100; with "more choices" up the thread's 56px floor gives them back
    const floor = /:not\(:has\(\.se-chat-header\)\):has\(\.choices-more-cue\.visible\) \.messages-container \{ min-height: (\d+)px; \}/.exec(block);
    assert.ok(floor, 'a lower floor for the thread while the cue shows');
    assert.ok(Number(box[1]) + Number(floor[1]) <= 100 + 56);
});

const rule = (scope, selector) => {
    const found = new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}').exec(scope);
    assert.ok(found, selector);
    return found[1];
};
const PLAIN = '.phone-messages-container:not(.phone-call-mode):not(.phone-terminal-theme) .conversation-view .choice-button';
const TERM = '.phone-messages-container.phone-terminal-theme:not(.phone-call-mode) #conversation-view';
const touchBlock = (query) => {
    const at = css.search(query);
    assert.ok(at >= 0);
    return css.slice(at, css.indexOf('\n    }\n}', at));
};
// inset counts from inside the 2px border
const reach = (scope) => Number(/inset: -(\d+)px 0;/.exec(rule(scope, `${PLAIN}:where(:not([data-reason]))::after`))[1]) - 2;

test('touch phones, sideways or upright: a reply takes a 44px tap and neighbours do not overlap', () => {
    const block = touchBlock(/@media \(max-height: 500px\), \(max-width: 600px\) \{\s*@media \(pointer: coarse\) \{\s*\.phone-messages-container/);
    const gap = Number(/gap: (\d+)px/.exec(rule(block, '.phone-messages-container:not(.phone-call-mode) .conversation-view .choices-container'))[1]);
    // the shortest rows: 36px sideways; upright up to 820px tall, 16px x 1.3 + 2 x 7px padding + 4px border
    assert.ok(Math.min(36, 16 * 1.3 + 14 + 4) + 2 * reach(block) >= 44);
    assert.ok(2 * reach(block) <= gap);
    assert.match(rule(block, `${TERM} .choice-button`), /min-height: 44px/);
    assert.match(rule(block, `${TERM} .choices-container:not(:empty)`), /gap: 0/);
});

test('the reply tap rules leave calls alone', () => {
    for (const r of css.match(/[^{}]*choice-button[^{},]*::after[^{]*\{[^}]*inset[^}]*\}/g)) assert.match(r, /:not\(\.phone-call-mode\)/);
});

test('the missed row\'s Call back button takes a 40px tap on touch, and draws no taller', () => {
    const base = /\.message-call-row \.call-row-callback \{([^}]*)\}/.exec(css)[1];
    const px = (re) => Number(re.exec(base)[1]);
    const inner = px(/font-size: (\d+)px/) * px(/line-height: ([\d.]+)/) + 2 * px(/padding: (\d+)px/);
    const m = /@media \(pointer: coarse\) \{\s*\.message-call-row \.call-row-callback \{ position: relative; \}\s*\.message-call-row \.call-row-callback::after \{ content: ''; position: absolute; inset: -(\d+)px 0; \}/.exec(css);
    assert.ok(m);
    assert.ok(inner + 2 * Number(m[1]) >= 40);
});
