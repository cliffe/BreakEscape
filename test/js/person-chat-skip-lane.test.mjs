// The person chat's Skip lane (mi2 skip slot). A line could move on by itself just as the player
// tapped Skip; the replies then took Skip's place at the foot of the caption and the tap picked one
// they never saw. Skip, Skip all, Continue and Close now live in a lane outside the scrolling
// caption, where no reply ever appears. The lane stays (empty, taking the tap) while replies are up.
// Rule pinned here: no point that skips a line may later hold a reply in the same conversation.
// Runs the real person-chat-ui.js in jsdom with the portrait renderer stubbed, and reads the real CSS.
// Run with: node test/js/person-chat-skip-lane.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const rawCss = readFileSync(join(here, '../../public/break_escape/css/person-chat-minigame.css'), 'utf8');
const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, '');

const { stripOverlapPx } = await import(pathToFileURL(join(js, 'minigames/person-chat/more-below.js')));

// ---- the real UI in jsdom (same harness as person-chat-more-below)
const dir = mkdtempSync(join(tmpdir(), 'pc-skip-lane-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/person-chat/person-chat-ui.js',
    'minigames/person-chat/person-chat-camera.js',
    'minigames/person-chat/more-below.js',
    'systems/sprite-breath.js',
    'utils/display-dashes.js',
    'minigames/helpers/choice-kinds.js',
    'minigames/helpers/choice-gate.js', 'minigames/helpers/influence-view.js',
    'systems/deduction-strings.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
writeFileSync(join(dir, 'minigames/person-chat/person-chat-portraits.js'),
    'export default class PersonChatPortraits { constructor() {} init() {} }\n');
writeFileSync(join(dir, 'utils/portrait-variants.js'), 'export function portraitFor() { return null; }\n');
mkdirSync(join(dir, 'ui'), { recursive: true });
writeFileSync(join(dir, 'ui/pretext-chrome.js'), 'export class ChatInfluence {}\n');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
console.error = () => {};
const PersonChatUI = (await import(pathToFileURL(join(dir, 'minigames/person-chat/person-chat-ui.js')))).default;

function build() {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const ui = new PersonChatUI(container, { npc: { displayName: 'Tester' }, playerData: {} }, { getNPC: () => null });
    ui.elements.root = document.createElement('div');
    container.appendChild(ui.elements.root);
    ui.createMainContent();
    ui.elements.root.appendChild(ui.elements.mainContent);
    return ui;
}
const replies = (n) => Array.from({ length: n }, (_, i) => ({ text: `Reply ${i + 1}`, index: i }));
const tap = (el) => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
const shown = (el) => el.style.display !== 'none';

test('the lane is outside the scrolling caption, after the More strip, and holds Skip and Skip all', () => {
    const ui = build();
    const { lane, captionArea, moreBelow, mainContent, continueButton, skipAllButton } = ui.elements;
    assert.ok(lane, 'there is a lane');
    assert.equal(lane.className, 'person-chat-lane');
    assert.equal(lane.parentNode, mainContent);
    assert.ok(!captionArea.contains(lane), 'not inside the scroller');
    // caption, More strip, lane: the CSS + and ~ rules on the caption read this order
    assert.equal(captionArea.nextElementSibling, moreBelow);
    assert.equal(moreBelow.nextElementSibling, lane);
    assert.ok(lane.contains(continueButton), 'Skip (and Continue, Close) is in the lane');
    assert.ok(lane.contains(skipAllButton), 'Skip all is in the lane');
    assert.ok(!captionArea.contains(continueButton));
    assert.ok(!captionArea.contains(skipAllButton));
    assert.ok(!lane.contains(ui.elements.choicesContainer), 'replies stay in the caption');
});

for (const n of [1, 5, 9, 28]) {
    test(`${n} replies: none lands in the lane, the lane stays, its buttons hide by display`, () => {
        const ui = build();
        const { lane, captionArea } = ui.elements;
        ui.showChoices(replies(n));
        const buttons = ui.getChoiceButtons();
        assert.equal(buttons.length, n);
        for (const b of buttons) {
            assert.ok(!lane.contains(b), 'no reply in the lane');
            assert.ok(captionArea.contains(b), 'every reply is in the caption');
        }
        assert.equal(lane.parentNode, ui.elements.mainContent, 'the lane is still there');
        assert.ok(shown(lane), 'the lane itself is never hidden');
        assert.equal(lane.hidden, false);
        // the test bridge's canContinue reads this
        assert.equal(ui.elements.continueButton.style.display, 'none');
        assert.equal(ui.elements.skipRow.style.display, 'none');
        assert.equal(lane.querySelectorAll('button').length, 2, 'only Skip and Skip all, hidden');
        ui.hideChoices();
        assert.ok(shown(ui.elements.continueButton));
        assert.ok(shown(ui.elements.skipRow));
        assert.ok(lane.contains(ui.elements.continueButton));
    });
}

test('the empty lane takes the tap: it reaches nothing beyond the lane', () => {
    const ui = build();
    ui.showChoices(replies(5));
    let reached = 0;
    ui.elements.root.addEventListener('click', () => reached++);
    let picked = 0;
    ui.elements.choicesContainer.addEventListener('click', () => picked++);
    tap(ui.elements.lane);
    tap(ui.elements.skipRow);
    assert.equal(reached, 0, 'swallowed at the lane');
    assert.equal(picked, 0, 'no reply picked');
});

test('Skip, Continue and Close still work from the lane, after showContinueButton clones the button', () => {
    const ui = build();
    let presses = 0;
    ui.showContinueButton(() => presses++);
    const btn = ui.elements.continueButton;
    assert.ok(ui.elements.lane.contains(btn), 'the clone took the old button\'s place in the lane');
    tap(btn);
    assert.equal(presses, 1, 'a tap on Skip reaches its handler (not swallowed by the lane)');
    for (const label of ['Continue', 'Close', 'Skip']) {
        ui.setContinueLabel(label);
        assert.equal(btn.querySelector('.person-chat-continue-label').textContent, label);
        assert.ok(ui.elements.lane.contains(btn));
    }
    ui.setSkipAllVisible(false);
    assert.equal(ui.elements.skipAllButton.style.display, 'none', 'the Close line hides Skip all, as before');
    ui.hideContinueButton();
    assert.equal(btn.style.display, 'none');
    assert.ok(shown(ui.elements.lane), 'hiding the buttons leaves the lane');
});

test('Skip all still reaches its own click handler from the lane', () => {
    const ui = build();
    let skips = 0;
    ui.elements.skipAllButton.addEventListener('click', () => skips++);
    let reached = 0;
    ui.elements.root.addEventListener('click', () => reached++);
    tap(ui.elements.skipAllButton);
    assert.equal(skips, 1);
    assert.equal(reached, 1, 'a button tap is not swallowed by the lane');
});

// ---- where the strip covers the caption (scrollMoreBelow's step)
test('stripOverlapPx: the strip in the lane covers none of the caption; laid over the foot it covers its overlap', () => {
    const area = { left: 0, right: 600, top: 100, bottom: 400 };
    assert.equal(stripOverlapPx(area, { left: 0, right: 300, top: 400, bottom: 452 }), 0, 'in the lane, under the caption');
    assert.equal(stripOverlapPx(area, { left: 0, right: 600, top: 370, bottom: 400 }), 30, 'over the foot');
    assert.equal(stripOverlapPx(area, { left: 0, right: 600, top: 386, bottom: 430 }), 14, 'partly over');
    assert.equal(stripOverlapPx(area, { left: 600, right: 900, top: 300, bottom: 400 }), 0, 'beside it');
    assert.equal(stripOverlapPx(null, null), 0);
    assert.equal(stripOverlapPx({ left: 0, right: 0, top: 0, bottom: 0 }, { left: 0, right: 0, top: 0, bottom: 0 }), 0, 'no layout');
});

// ---- the CSS: one lane in every tier, never hidden, never under a reply
function mediaBlock(query) {
    const start = css.indexOf(query);
    assert.ok(start >= 0, `media query exists: ${query}`);
    let depth = 0, end = start;
    for (let i = css.indexOf('{', start); i < css.length; i++) {
        if (css[i] === '{') depth++;
        if (css[i] === '}' && --depth === 0) { end = i; break; }
    }
    return css.slice(css.indexOf('{', start) + 1, end);
}
const parse = (text) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
const bodyOf = (text, sel) => parse(text).filter((r) => r.sel === sel).map((r) => r.body).join(';');
const base = css.slice(0, css.indexOf('@media'));
// every rule outside a block (media blocks cut out), for rules after the first @media
const top = (() => {
    let out = '', i = 0;
    while (i < css.length) {
        const at = css.indexOf('@', i);
        if (at < 0) { out += css.slice(i); break; }
        out += css.slice(i, at);
        let depth = 0, j = css.indexOf('{', at);
        for (; j < css.length; j++) { if (css[j] === '{') depth++; if (css[j] === '}' && --depth === 0) break; }
        i = j + 1;
    }
    return out;
})();
const land = mediaBlock('@media (min-width: 600.02px) and (max-height: 520px)');
const phone = mediaBlock('@media (max-width: 600px)');

test('CSS: no rule hides the lane; only its buttons hide', () => {
    for (const r of parse(css)) {
        if (!/\.person-chat-lane(?![\w-])/.test(r.sel) || /\.person-chat-lane\s+\S/.test(r.sel)) continue;
        assert.doesNotMatch(r.body, /display:\s*none|visibility:\s*hidden/, r.sel);
    }
});

test('CSS: under the band (desktop) the lane is a full-width strip the caption stands on, Skip at the right', () => {
    const lane = bodyOf(base, '.person-chat-lane');
    assert.match(lane, /position:\s*absolute/);
    assert.match(lane, /left:\s*0/);
    assert.match(lane, /right:\s*0/);
    assert.match(lane, /bottom:\s*0/);
    assert.match(lane, /height:\s*var\(--pc-lane-h\)/);
    assert.match(lane, /justify-content:\s*flex-end/);
    const cap = bodyOf(base, '.person-chat-caption-area');
    assert.match(cap, /bottom:\s*var\(--pc-lane-h\)/, 'the caption ends where the lane starts');
    assert.match(cap, /max-height:\s*calc\(100% - var\(--pc-lane-h\)\)/);
    // the Skip box has a fixed width, so Skip's place does not move when Skip all hides
    const row = bodyOf(top, '.person-chat-skip-row');
    assert.match(row, /width:\s*var\(--pc-skip-box-w\)/);
    assert.match(row, /flex:\s*0 0 auto/);
    assert.match(bodyOf(base, '.person-chat-root'), /--pc-skip-box-w:\s*328px/);
});

test('CSS: "More below" in the lane stops 8px short of the Skip box (R3 point 4)', () => {
    const more = bodyOf(base, '.person-chat-more:not([hidden])');
    const inset = 'max(34px, calc((100% - 1200px) / 2))';
    assert.ok(more.includes(`right: calc(${inset} + var(--pc-skip-box-w) + 8px)`), 'desktop strip ends short of the box');
    assert.ok(bodyOf(base, '.person-chat-lane').includes(`padding: 4px ${inset}`), 'the box sits at that inset');
    assert.match(bodyOf(phone, '.person-chat-more:not([hidden])'), /right:\s*calc\(16px \+ var\(--pc-skip-box-w\) \+ 8px\)/);
    assert.match(bodyOf(phone, '.person-chat-lane'), /padding:\s*4px 16px/);
    // on its side the strip stays in the caption column and never reaches the lane
    const lmore = bodyOf(land, '.person-chat-more:not([hidden])');
    assert.match(lmore, /right:\s*auto/);
    assert.match(lmore, /width:\s*var\(--pc-caption-col\)/);
});

test('CSS: on a phone on its side the lane is beside the 60% column at the bottom right, capped', () => {
    const lane = bodyOf(land, '.person-chat-lane');
    assert.match(lane, /left:\s*auto/);
    assert.match(lane, /right:\s*16px/);
    assert.match(lane, /bottom:\s*8px/);
    // never wider than the space beside the column less 16px each side, so it never reaches a reply
    assert.match(lane, /width:\s*min\(288px, calc\(100% - var\(--pc-caption-col\) - 32px\)\)/);
    const cap = bodyOf(land, '.person-chat-caption-area');
    assert.match(cap, /width:\s*var\(--pc-caption-col\)/);
    assert.match(cap, /right:\s*auto/);
    assert.match(cap, /bottom:\s*0/, 'the column gains the height the Skip row used');
    assert.doesNotMatch(css, /person-chat-skip-row:not/, 'the old sticky Skip rule is gone');
});

test('CSS: upright the lane is in flow under the caption, and the caption cap allows for it', () => {
    const lane = bodyOf(phone, '.person-chat-lane');
    assert.match(lane, /position:\s*relative/);
    assert.match(lane, /bottom:\s*auto/);
    assert.match(lane, /flex:\s*0 0 var\(--pc-lane-h\)/);
    const cap = bodyOf(phone, '.person-chat-caption-area');
    assert.match(cap, /bottom:\s*auto/, 'the base offset must not shift the in-flow caption');
    // The portrait gives its foot when the replies need it: 100% - (portrait - give) - lane
    assert.match(bodyOf(phone, '.person-chat-main-content'), /--pc-portrait-give:\s*min\(var\(--pc-portrait-h, 64%\) \* 0\.5, max\(var\(--pc-lane-h\), min\(var\(--pc-lane-h\) \+ 28px, var\(--pc-portrait-h, 64%\) \* 0\.3\)\)\)/,
        'the lane, up to 28px more on a tall portrait, never over half of a short one');
    assert.match(cap, /max-height:\s*calc\(100% - var\(--pc-portrait-h, 64%\) \+ var\(--pc-portrait-give\) - var\(--pc-lane-h\)\)/);
    const section = bodyOf(phone, '.person-chat-portrait-section');
    assert.match(section, /min-height:\s*calc\(var\(--pc-portrait-h, 64%\) - var\(--pc-portrait-give\)\)/);
    assert.match(section, /overflow:\s*hidden/, 'the cut foot must not show under the caption');
    // Only the foot is cut: the picture hangs from the top at its full height, so its scale stays
    const canvas = bodyOf(phone, '.person-chat-portrait-canvas-container');
    assert.match(canvas, /bottom:\s*auto/);
    assert.match(canvas, /min-height:\s*var\(--pc-portrait-h, 100%\)/);
    assert.match(bodyOf(phone, '.person-chat-root'), /--pc-skip-box-w:\s*232px/);
    assert.match(bodyOf(mediaBlock('@media (max-width: 380px)'), '.person-chat-root'), /--pc-skip-box-w:\s*208px/);
    assert.match(bodyOf(mediaBlock('@media (max-width: 340px)'), '.person-chat-more-label'), /display:\s*none/);
});

test('CSS: lane buttons are 44px for a finger, 16px text, square, 2px borders', () => {
    const btn = bodyOf(top, '.person-chat-skip-row > .person-chat-continue-button,\n.person-chat-skip-row > .person-chat-skipall-button');
    assert.match(btn, /min-height:\s*44px/);
    assert.match(btn, /white-space:\s*nowrap/);
    assert.doesNotMatch(btn, /font-size/);
    assert.match(bodyOf(base, '.person-chat-continue-button'), /font-size:\s*16px/);
    assert.match(bodyOf(base, '.person-chat-continue-button'), /border:\s*2px solid/);
    assert.match(bodyOf(top, '.person-chat-skipall-button'), /border-radius:\s*0/);
    assert.match(bodyOf(base, '.person-chat-root'), /--pc-lane-h:\s*52px/, '44px buttons plus 4px above and below');
    assert.doesNotMatch(rawCss.slice(rawCss.indexOf('.person-chat-lane')), /border-radius:\s*[1-9]/);
});

test('CSS and titles: the narrow lane hides the key hints, keeps the keys in title and aria, and stays on one line', () => {
    const all = [...css.matchAll(/@media \(max-width: 600px\)\s*\{[\s\S]*?\n\}/g)].map((m) => m[0])
        .filter((block) => block.includes('continue-hint'))[0];
    assert.ok(all, 'a narrow block for the lane buttons');
    assert.match(all, /\.person-chat-skip-row \.person-chat-continue-hint\s*\{\s*display: none;/);
    assert.match(all, /border-left-width: 10px;\s*border-right-width: 10px;/);
    assert.match(all, /padding-left: 0;\s*padding-right: 0;/);
    assert.doesNotMatch(all, /font-size|white-space: normal/);
    const uiSource = readFileSync(new URL('../../public/break_escape/js/minigames/person-chat/person-chat-ui.js', import.meta.url), 'utf8');
    for (const text of ["continueButton.title = 'Space'", "'aria-keyshortcuts', 'Space'",
        "skipAllButton.title = 'Skip to the next choice (Shift+Space)'", "'aria-keyshortcuts', 'Shift+Space'"]) {
        assert.ok(uiSource.includes(text), text);
    }
});
