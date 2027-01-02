// BL1: the person chat's "More below" strip. A student on a landscape phone tapped it and picked
// the choice hidden under it (it had pointer-events: none). Now a tap scrolls the caption on by
// most of its height, keeps a little overlap, never picks a choice or moves the dialogue on, and
// the second tap of a double tap is dropped if a choice has scrolled into its place.
// Runs the real person-chat-ui.js in jsdom with the portrait renderer stubbed.
// Run with: node test/js/person-chat-more-below.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const css = readFileSync(join(here, '../../public/break_escape/css/person-chat-minigame.css'), 'utf8');

const { moreBelowStep, MoreBelowTapGuard, scrollCaptionOn, MORE_OVERLAP_PX, MORE_TAP_MS } =
    await import(pathToFileURL(join(js, 'minigames/person-chat/more-below.js')));

test('one step is the visible height less the strip and a little overlap', () => {
    // 300px caption, a 44px strip over its foot: 300 - 44 - 32
    assert.equal(moreBelowStep({ clientHeight: 300, scrollHeight: 2000, scrollTop: 0, coverPx: 44 }), 300 - 44 - MORE_OVERLAP_PX);
    // In flow (phone portrait): nothing covers the caption
    assert.equal(moreBelowStep({ clientHeight: 300, scrollHeight: 2000, scrollTop: 0 }), 300 - MORE_OVERLAP_PX);
});

test('a step never runs past the end and never skips content (overlap kept)', () => {
    assert.equal(moreBelowStep({ clientHeight: 300, scrollHeight: 400, scrollTop: 0, coverPx: 44 }), 100);
    assert.equal(moreBelowStep({ clientHeight: 300, scrollHeight: 400, scrollTop: 100 }), 0);
    for (const h of [60, 120, 200, 346, 600]) {
        const step = moreBelowStep({ clientHeight: h, scrollHeight: 5000, scrollTop: 0, coverPx: 30 });
        assert.ok(step > 0, `moves at height ${h}`);
        assert.ok(step >= Math.round(h / 3), `at least a third at height ${h}`);
    }
    // Whenever the box is taller than strip + overlap, the last visible rows stay in view
    const step = moreBelowStep({ clientHeight: 200, scrollHeight: 5000, scrollTop: 0, coverPx: 44 });
    assert.ok(step <= 200 - 44, 'nothing that sat under the strip is stepped over');
});

test('scrollCaptionOn glides, or jumps under reduced motion', () => {
    const calls = [];
    const area = { clientHeight: 300, scrollHeight: 1000, scrollTop: 0, scrollBy: (o) => calls.push(o) };
    scrollCaptionOn(area, { coverPx: 0 });
    scrollCaptionOn(area, { coverPx: 0, reduced: true });
    assert.deepEqual(calls.map(c => c.behavior), ['smooth', 'auto']);
    assert.equal(calls[0].top, 300 - MORE_OVERLAP_PX);
    assert.equal(scrollCaptionOn(null), 0);
});

test('the tap guard: a quick second tap in the same place is part of the strip tap', () => {
    const g = new MoreBelowTapGuard();
    assert.equal(g.isFollowOn(100, 360, 1000), false, 'no strip tap yet');
    g.tapped(100, 360, 1000);
    assert.equal(g.isFollowOn(104, 356, 1200), true);
    assert.equal(g.isFollowOn(100, 360, 1000 + MORE_TAP_MS), false, 'too late: a fresh tap');
    assert.equal(g.isFollowOn(100, 200, 1200), false, 'elsewhere: a deliberate pick');
    assert.equal(g.isFollowOn(100, 360, 900), false, 'before the strip tap');
});

// ---- the real UI in jsdom
const dir = mkdtempSync(join(tmpdir(), 'pc-more-below-'));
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
    const area = ui.elements.captionArea;
    const scrolls = [];
    Object.defineProperty(area, 'clientHeight', { value: 300, configurable: true });
    Object.defineProperty(area, 'scrollHeight', { value: 900, configurable: true });
    area.scrollBy = (o) => scrolls.push(o);
    const picks = [];
    const box = ui.elements.choicesContainer;
    const choice = document.createElement('button');
    choice.className = 'person-chat-choice-button';
    choice.textContent = '3. How do I read the results?';
    box.appendChild(choice);
    box.addEventListener('click', (e) => { if (e.target.closest('.person-chat-choice-button')) picks.push(e.target.textContent); });
    ui.updateScrollCue();
    return { ui, area, scrolls, picks, choice, more: ui.elements.moreBelow, root: ui.elements.root };
}
const tap = (el, x, y) => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }));

test('the strip is a button out of the tab order, shown while choices run on', () => {
    const { more } = build();
    assert.equal(more.tagName, 'BUTTON');
    assert.equal(more.type, 'button');
    assert.equal(more.tabIndex, -1);
    assert.equal(more.hidden, false);
});

test('a tap on the strip scrolls the caption and picks nothing', () => {
    const { more, scrolls, picks, root } = build();
    let reachedRoot = 0;
    root.addEventListener('click', () => reachedRoot++);
    tap(more, 200, 370);
    assert.equal(scrolls.length, 1);
    assert.equal(scrolls[0].top, 300 - MORE_OVERLAP_PX);
    assert.deepEqual(picks, []);
    assert.equal(reachedRoot, 0, 'the tap stops at the strip, so nothing advances the dialogue');
});

test('the second tap of a double tap does not pick the choice that scrolled into place', async () => {
    const { more, picks, choice } = build();
    tap(more, 200, 370);
    tap(choice, 202, 368);
    assert.deepEqual(picks, [], 'dropped: the player never saw this choice');
    // A deliberate tap a moment later, or elsewhere, still picks
    tap(choice, 200, 150);
    assert.deepEqual(picks, ['3. How do I read the results?']);
});

test('keyboard and scripted presses (detail 0) are never dropped', () => {
    const { more, picks, choice } = build();
    tap(more, 200, 370);
    choice.click();
    assert.equal(picks.length, 1);
});

test('CSS: the strip takes taps, is a pixel-art button, 44px to a finger', () => {
    const base = css.match(/\n\.person-chat-more:not\(\[hidden\]\)\s*\{([^}]*)\}/)[1];
    assert.doesNotMatch(base, /pointer-events:\s*none/);
    const plain = css.match(/\n\.person-chat-more\s*\{([^}]*)\}/)[1];
    assert.match(plain, /border-radius:\s*0/);
    assert.match(plain, /cursor:\s*pointer/);
    assert.match(css, /@media \(pointer: coarse\)\s*\{\s*\.person-chat-more\s*\{\s*min-height:\s*44px/);
});

test('the UI honours reduced motion when it scrolls', () => {
    const ui = readFileSync(join(js, 'minigames/person-chat/person-chat-ui.js'), 'utf8');
    assert.match(ui, /scrollCaptionOn\(area, \{ coverPx, reduced: prefersReducedMotion\(\) \}\)/);
});

// ---- wheel and swipe begun on the strip
const fire = (el, type, props) => {
    const e = new dom.window.Event(type, { bubbles: true, cancelable: true });
    for (const [k, v] of Object.entries(props)) Object.defineProperty(e, k, { value: v });
    el.dispatchEvent(e);
    return e;
};
const pointer = (el, type, x, y, pointerType = 'touch') =>
    fire(el, type, { pointerId: 1, pointerType, buttons: 1, clientX: x, clientY: y });
const moved = (scrolls) => scrolls.reduce((n, s) => n + s.top, 0);

test('a wheel turn on the strip scrolls the caption by deltaY', () => {
    const { more, scrolls, picks } = build();
    const e = fire(more, 'wheel', { deltaY: 100, deltaMode: 0 });
    fire(more, 'wheel', { deltaY: -40, deltaMode: 0 });
    fire(more, 'wheel', { deltaY: 3, deltaMode: 1 });
    assert.deepEqual(scrolls.map(s => s.top), [100, -40, 48]);
    assert.equal(e.defaultPrevented, true);
    assert.deepEqual(picks, []);
    const zoom = fire(more, 'wheel', { deltaY: 100, deltaMode: 0, ctrlKey: true });
    assert.equal(zoom.defaultPrevented, false, 'pinch zoom is left alone');
});

test('a swipe on the strip scrolls the caption with the finger', () => {
    const { more, scrolls, picks } = build();
    pointer(more, 'pointerdown', 200, 370);
    pointer(more, 'pointermove', 200, 340);
    pointer(more, 'pointermove', 200, 300);
    pointer(more, 'pointermove', 200, 320);
    pointer(more, 'pointerup', 200, 320);
    assert.equal(moved(scrolls), 50);
    assert.deepEqual(picks, []);
});

test('a drag is not a tap; a wobble of a few pixels still is', () => {
    const { more, scrolls, root } = build();
    let reachedRoot = 0;
    root.addEventListener('click', () => reachedRoot++);
    pointer(more, 'pointerdown', 200, 370);
    pointer(more, 'pointermove', 200, 355);
    pointer(more, 'pointerup', 200, 355);
    tap(more, 200, 355);
    assert.equal(moved(scrolls), 15, 'the drag only, no tap step on top');
    assert.equal(reachedRoot, 0);
    scrolls.length = 0;
    pointer(more, 'pointerdown', 200, 370);
    pointer(more, 'pointermove', 204, 364);
    pointer(more, 'pointerup', 204, 364);
    tap(more, 204, 364);
    assert.equal(moved(scrolls), 300 - MORE_OVERLAP_PX);
});

test('a mouse drag neither scrolls nor taps', () => {
    const { more, scrolls } = build();
    pointer(more, 'pointerdown', 200, 370, 'mouse');
    pointer(more, 'pointermove', 260, 370, 'mouse');
    pointer(more, 'pointerup', 260, 370, 'mouse');
    tap(more, 260, 370);
    assert.deepEqual(scrolls, []);
});

test('a drag that reaches the end cannot pick the choice now under the finger', () => {
    const { more, area, picks, choice } = build();
    pointer(more, 'pointerdown', 200, 370);
    area.scrollTop = 600;
    pointer(more, 'pointermove', 200, 355);
    pointer(more, 'pointerup', 200, 355);
    assert.equal(more.hidden, true);
    tap(choice, 200, 357);
    assert.deepEqual(picks, []);
});

test('closing the chat removes the strip listeners', () => {
    const { ui, more, scrolls } = build();
    ui.destroy();
    fire(more, 'wheel', { deltaY: 100, deltaMode: 0 });
    pointer(more, 'pointerdown', 200, 370);
    pointer(more, 'pointermove', 200, 300);
    assert.deepEqual(scrolls, []);
});

test('CSS: beside a tall column of choices the question stays in view, clear of the strip', () => {
    const block = css.match(/@media \(min-width: 600\.02px\) and \(min-height: 520\.02px\) \{([\s\S]*?)\n\}/)[1];
    assert.match(block, /\.person-chat-talk-right \{\s*position: sticky;\s*bottom: 20px;/);
    // Skip lane: the strip lies in the lane under the band, not over its foot, so the line needs no
    // higher offset while it shows (the old 48px rule is gone) and the strip ends above no line
    assert.doesNotMatch(block, /bottom: 48px/);
    const base = css.match(/\n\.person-chat-more:not\(\[hidden\]\)\s*\{([^}]*)\}/)[1];
    assert.match(base, /height:\s*var\(--pc-lane-h\)/);
    assert.match(css, /\n\.person-chat-caption-area \{[^}]*bottom:\s*var\(--pc-lane-h\)/);
});

// ---- the influence bar on a phone (it scrolled away with the caption when upright)
const width = (w) => Object.defineProperty(dom.window, 'innerWidth', { value: w, configurable: true, writable: true });
function withBar(w) {
    width(w);
    const { ui } = build();
    const talk = ui.elements.talkRightArea;
    // Mounts as ui/pretext-chrome.js does: reuses the header in the talk area, else adds one first
    const chat = {
        session: null, header: null,
        mountBar() {
            this.session = null;
            this.header = talk.querySelector('.se-chat-header');
            if (!this.header) {
                this.header = document.createElement('div');
                this.header.className = 'se-chat-header person-chat-header';
                talk.insertBefore(this.header, talk.firstChild);
            }
        },
        mountPretext() { this.session = {}; }
    };
    ui._chatInfluence = chat;
    ui.mountInfluenceBar('x');
    return { ui, chat, talk };
}

test('upright phone: the bar sits on the portrait, outside the scrolling caption, and is never doubled', () => {
    const { ui, chat } = withBar(390);
    assert.equal(chat.header.parentElement, ui.elements.portraitSection);
    ui.mountInfluenceBar('x');
    assert.equal(ui.elements.mainContent.querySelectorAll('.se-chat-header').length, 1);
    assert.equal(chat.header.parentElement, ui.elements.portraitSection);
});

test('turning the phone moves the bar above the speaker name and back', () => {
    const { ui, chat, talk } = withBar(390);
    width(844); ui.updatePortraitHeight();
    assert.equal(talk.firstChild, chat.header);
    width(390); ui.updatePortraitHeight();
    assert.equal(chat.header.parentElement, ui.elements.portraitSection);
});

test('desktop keeps the bar above the speaker name; so does a pretext call on a phone', () => {
    const desk = withBar(1280);
    desk.ui.updatePortraitHeight();
    assert.equal(desk.talk.firstChild, desk.chat.header);
    const phone = withBar(390);
    phone.ui.mountPretext({});
    assert.equal(phone.talk.firstChild, phone.chat.header);
});

test('padding under the last choice is not "more"; a line of it hidden is', async () => {
    const { hiddenBelowPx, MORE_LINE_PX } = await import(pathToFileURL(join(js, 'minigames/person-chat/more-below.js')));
    // 390x844 as played: 22px of scroll range (470 - 448), the last button's foot on the box's edge
    const box = (bottom) => ({ tagName: 'BUTTON', childNodes: [], getBoundingClientRect: () => ({ bottom, height: 60 }) });
    const area = (contentBottom, scrollTop = 0) => ({ scrollHeight: 470, clientHeight: 448, scrollTop,
        querySelectorAll: () => [box(contentBottom)], getBoundingClientRect: () => ({ bottom: 772 }) });
    assert.ok(hiddenBelowPx(area(772)) < MORE_LINE_PX);
    assert.ok(hiddenBelowPx(area(772 + MORE_LINE_PX)) >= MORE_LINE_PX);
    assert.ok(hiddenBelowPx(area(900, 22)) < MORE_LINE_PX, 'at the end of the scroll there is no more');
});
