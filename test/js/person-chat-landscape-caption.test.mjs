// Phone landscape (844x390, 667x375, 915x412): the person-chat caption must stay inside the chat
// box and scroll, so the speaker line and all five choices are reachable. It used to grow upward
// off the screen. In landscape it is a left column (clear of the NPC and the X), shows the
// "More below" cue, and clears the video-call status bar. The cue itself shows at any width whenever
// the caption scrolls (in the Skip lane under the band and on phones, under the column on its
// side). Portrait scale logic stays untouched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const css = readFileSync(join(root, 'public/break_escape/css/person-chat-minigame.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const ui = readFileSync(join(root, 'public/break_escape/js/minigames/person-chat/person-chat-ui.js'), 'utf8');

function mediaBlock(query, from = 0) {
    const start = css.indexOf(query, from);
    assert.ok(start >= 0, `media query exists: ${query}`);
    let depth = 0, end = start;
    for (let i = css.indexOf('{', start); i < css.length; i++) {
        if (css[i] === '{') depth++;
        if (css[i] === '}' && --depth === 0) { end = i; break; }
    }
    return { start, block: css.slice(css.indexOf('{', start) + 1, end) };
}
const parse = (text) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
const bodyOf = (rules, sel) => rules.filter((r) => r.sel === sel).map((r) => r.body).join(';');

const QUERY = '@media (min-width: 600.02px) and (max-height: 520px)';
const land = mediaBlock(QUERY);
const lrules = parse(land.block);
const L = (sel) => bodyOf(lrules, sel);
// base rules: everything before the first @media
const base = parse(css.slice(0, css.indexOf('@media')));
const B = (sel) => bodyOf(base, sel);

test('the query uses min-width 600.02px (fractional widths, older Safari) and is landscape-only', () => {
    assert.ok(land.start > css.indexOf('.person-chat-caption-area'), 'after the base rule');
    assert.doesNotMatch(css, /min-width:\s*601px/);
    assert.doesNotMatch(css, /\(width\s*[<>]/, 'no range-syntax queries');
});
test('base caption is capped to the chat box above the Skip lane, scrolls and packs from the start edge (heights 521-700)', () => {
    const b = B('.person-chat-caption-area');
    // Skip lane: the band stands on the lane and is capped to the box less the lane
    assert.match(b, /bottom:\s*var\(--pc-lane-h\)/);
    assert.match(b, /max-height:\s*calc\(100% - var\(--pc-lane-h\)\)/);
    assert.match(B('.person-chat-root'), /--pc-lane-h:\s*52px/);
    // on its side the lane is beside the column, so the column keeps the whole box
    assert.match(L('.person-chat-caption-area'), /bottom:\s*0/);
    assert.match(L('.person-chat-caption-area'), /max-height:\s*100%/);
    assert.match(b, /overflow-y:\s*auto/);
    assert.match(b, /align-items:\s*flex-start/);
});
test('scrollbar-gutter is stable in the base caption rule, with scroll padding for the strip', () => {
    assert.match(B('.person-chat-caption-area'), /scrollbar-gutter:\s*stable both-edges/);
    // phone and landscape keep the one-sided gutter: both-edges would cost them 28px
    assert.match(L('.person-chat-caption-area'), /scrollbar-gutter:\s*stable;/);
    const ph = parse(mediaBlock('@media (max-width: 600px)').block);
    assert.match(bodyOf(ph, '.person-chat-caption-area'), /scrollbar-gutter:\s*stable;/);
    // Skip lane: "More below" lies in the lane, not over the band, so no extra padding for it,
    // and the coarse-pointer 48px rule for the overlaid strip is gone
    assert.match(B('.person-chat-caption-area'), /scroll-padding-bottom:\s*4px/);
    assert.doesNotMatch(css, /scroll-padding-bottom:\s*(36|48)px/);
    assert.doesNotMatch(css, /@media \(max-height: 700px\)/);
});
test('landscape caption is a left column, 60% wide, clear of the NPC and the X', () => {
    assert.match(L('.person-chat-caption-area'), /right:\s*auto/);
    assert.match(L('.person-chat-caption-area'), /width:\s*var\(--pc-caption-col\)/);
    assert.match(L('.person-chat-root'), /--pc-caption-col:\s*60%/);
    assert.equal((land.block.match(/60%/g) || []).length, 1, 'the column width is written once');
    assert.match(L('.person-chat-caption-content'), /flex-direction:\s*column/);
    assert.match(L('.person-chat-caption-content'), /flex-wrap:\s*nowrap/);
    assert.match(L('.person-chat-controls-area'), /max-width:\s*100%/);
    assert.match(L('.person-chat-controls-area'), /min-width:\s*0/);
});
test('landscape dialogue text is the phone block size (24px, GNF crisp) on a 30px line; name is 16px', () => {
    assert.match(L('.person-chat-dialogue-text'), /font-size:\s*24px/);
    assert.match(L('.person-chat-dialogue-text'), /line-height:\s*30px/);
    assert.match(L('.person-chat-speaker-name'), /font-size:\s*16px/);
    const phone = mediaBlock('@media (max-width: 600px)');
    assert.match(bodyOf(parse(phone.block), '.person-chat-dialogue-text'), /font-size:\s*24px/);
});
test('the More below cue: base rule lies in the Skip lane short of the Skip box, takes its own taps; landscape keeps it in the column; phone in the lane too', () => {
    const b = B('.person-chat-more:not([hidden])');
    assert.match(b, /display:\s*flex/);
    assert.match(b, /position:\s*absolute/);
    assert.match(b, /bottom:\s*0/);
    assert.doesNotMatch(b, /pointer-events:\s*none/); // BL1: a tap on the strip used to pick the hidden choice
    // Skip lane (R3 point 4): the lane's height, from the left edge to 8px short of the Skip box,
    // whose right edge is the lane's own inline padding
    assert.match(b, /left:\s*0/);
    assert.match(b, /height:\s*var\(--pc-lane-h\)/);
    assert.match(b, /right:\s*calc\(max\(34px, calc\(\(100% - 1200px\) \/ 2\)\) \+ var\(--pc-skip-box-w\) \+ 8px\)/);
    assert.match(B('.person-chat-lane'), /padding:\s*4px max\(34px, calc\(\(100% - 1200px\) \/ 2\)\)/, 'the same inset as the strip uses');
    assert.match(b, /width:\s*auto/); // the plain .person-chat-more rule's width:100% would push it past the right edge
    const l = L('.person-chat-more:not([hidden])');
    assert.match(l, /left:\s*0/);
    assert.match(l, /right:\s*auto/);
    assert.match(l, /width:\s*var\(--pc-caption-col\)/); // under the column, not over its scrollbar
    assert.doesNotMatch(l, /display:/);
    const phone = parse(mediaBlock('@media (max-width: 600px)').block);
    // upright: over the left part of the in-flow lane (absolute from the base rule), short of the Skip box
    assert.doesNotMatch(bodyOf(phone, '.person-chat-more:not([hidden])'), /position:/);
    assert.match(bodyOf(phone, '.person-chat-more:not([hidden])'), /left:\s*0/);
    assert.match(bodyOf(phone, '.person-chat-more:not([hidden])'), /right:\s*calc\(16px \+ var\(--pc-skip-box-w\) \+ 8px\)/);
    assert.match(bodyOf(phone, '.person-chat-lane'), /padding:\s*4px 16px/, 'the 16px the strip allows for');
    assert.match(bodyOf(phone, '.person-chat-caption-area'), /scroll-padding-bottom:\s*4px/);
    assert.match(B('.person-chat-caption-area'), /scroll-padding-top:\s*4px/);
    // the strip no longer lies over the scrollbar gutter, so the overlay-scrollbar inset block is gone
    assert.doesNotMatch(css, /@supports not selector\(::-webkit-scrollbar\)/);
    assert.match(ui, /updateScrollCue/);
});
test('desktop video call (heights 521-700) keeps the capped caption clear of the status bar and PiP', () => {
    const wide = parse(mediaBlock('@media (min-width: 600.02px) {').block);
    // Skip lane: the band stands on the lane, so its height comes off the cap too
    assert.match(bodyOf(wide, '.video-call-mode .person-chat-caption-area'), /max-height:\s*calc\(100% - 180px - var\(--pc-lane-h\)\)/);
    const mid = parse(mediaBlock('@media (min-width: 600.02px) and (max-width: 768px)').block);
    assert.match(bodyOf(mid, '.video-call-mode .person-chat-caption-area'), /max-height:\s*calc\(100% - 138px - var\(--pc-lane-h\)\)/);
    assert.ok(css.indexOf('calc(100% - 180px') < land.start, 'before the landscape block');
});
test('video call: the band starts below the status bar and the PiP is dropped', () => {
    assert.match(L('.video-call-mode .person-chat-caption-area'), /max-height:\s*calc\(100% - 40px\)/);
    assert.match(L('.video-call-mode .person-chat-pip'), /display:\s*none/);
});
test('choice padding is 6px 10px', () => {
    assert.match(L('.person-chat-choice-button'), /padding:\s*6px 10px/);
});
test('landscape rules leave the portrait sprite scale alone; the <=600 block still owns --pc-portrait-h', () => {
    assert.doesNotMatch(land.block, /pc-portrait-h|portrait-section|canvas|transform|scale/);
    const phone = mediaBlock('@media (max-width: 600px)');
    assert.match(phone.block, /--pc-portrait-h/);
});
test('no radius in the landscape block', () => {
    assert.doesNotMatch(land.block, /border-radius/);
});

test('landscape: the "More below" strip sits under the column, and Skip stays in view in the lane beside it', () => {
    const lifted = L('.person-chat-caption-area:has(+ .person-chat-more:not([hidden]))');
    const strip = L('.person-chat-more:not([hidden])');
    const h = strip.match(/height:\s*(\d+px)/)[1];
    assert.match(lifted, new RegExp(`bottom:\\s*${h}`), 'the column stops where the strip starts');
    assert.match(lifted, new RegExp(`max-height:\\s*calc\\(100% - ${h}\\)`));
    // Skip lane: Skip no longer sits in the scrolling column (the sticky row is gone); it is in the
    // lane at the bottom right, beside the column, capped in width and clear of the column by 16px
    assert.doesNotMatch(css, /person-chat-skip-row:not/);
    const lane = L('.person-chat-lane');
    assert.match(lane, /left:\s*auto/);
    assert.match(lane, /right:\s*16px/);
    assert.match(lane, /bottom:\s*8px/);
    assert.match(lane, /width:\s*min\(288px, calc\(100% - var\(--pc-caption-col\) - 32px\)\)/);
    assert.match(lane, /background:\s*none/);
    assert.match(L('.person-chat-skip-row'), /width:\s*100%/);
});

test('the influence bar is one line on a phone upright as well as on its side', () => {
    const bar = readFileSync(join(root, 'public/break_escape/css/influence-bar.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const at = bar.indexOf('.person-chat-header .influence-bar {');
    assert.ok(at > 0, 'the compact person-chat bar exists');
    const query = bar.slice(bar.lastIndexOf('@media', at), at).split('{')[0].slice('@media'.length);
    const parts = query.split(',').map((q) => q.trim());
    assert.ok(parts.includes(QUERY.replace('@media ', '')), 'sideways phone');
    assert.ok(parts.includes('(max-width: 600px)'), 'upright phone');
    assert.match(bar.slice(at), /\.ib-infl-legend-item:not\(\.is-reached\)\s*\{[^}]*clip-path: inset\(50%\)/, 'unreached thresholds stay for a screen reader');
});

test('sideways the influence number comes before the track, clear of the call-waiting banner', () => {
    const bar = readFileSync(join(root, 'public/break_escape/css/influence-bar.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const at = bar.lastIndexOf(QUERY + ' {');
    assert.ok(at > bar.indexOf('.ib-infl-number { order: 2; }'), 'after the shared phone rule');
    assert.match(bar.slice(at), /\.ib-infl-number \{ order: 0; \}/);
    const upright = css.match(/\.person-chat-portrait-section > \.person-chat-header\.se-chat-header\s*\{([^}]*)\}/);
    assert.match(upright[1], /position:\s*absolute/);
});
