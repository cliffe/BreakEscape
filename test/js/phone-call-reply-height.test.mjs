// Sideways phone call with three replies: the thread may give the replies up to 24px (about 44px each),
// only when the last line still shows whole. The CSS reads --call-last-line-h, set by the real
// PhoneChatUI._syncCallLastLine. No browser: CSS text, and the methods lifted onto a jsdom view.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const css = readFileSync(path.join(root, 'css/phone-chat-minigame.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const { createBottomPin } = await import(path.join(root, 'js/minigames/phone-chat/phone-chat-scroll.js'));
const js = readFileSync(path.join(root, 'js/minigames/phone-chat/phone-chat-ui.js'), 'utf8');

let pass = 0;
function check(name, fn) {
    try { fn(); pass++; console.log('ok   ' + name); }
    catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
}
/** A class method's source, by name. */
function lift(name) {
    const at = js.search(new RegExp(`^    ${name}\\(`, 'm'));
    assert.ok(at >= 0, 'method ' + name);
    return js.slice(at, js.indexOf('\n    }\n', at) + 6);
}

check('css: the clamp is for touch, a third reply, not the terminal skin', () => {
    const at = css.indexOf(':has(.choice-button:nth-of-type(3)) .messages-container');
    assert.ok(at > 0, 'the rule is there');
    const selector = css.slice(css.lastIndexOf('{', at) + 1, css.indexOf('{', at));
    assert.match(selector, /:not\(\.phone-terminal-theme\) #conversation-view#conversation-view:has\(\.choices-container:not\(:empty\)\)/);
    assert.match(css.slice(css.lastIndexOf('@media', at), at), /^@media \(pointer: coarse\)/);
    const body = css.slice(css.indexOf('{', at), css.indexOf('}', at));
    const want = 'clamp(max(44px, 100vh - 310px), var(--call-last-line-h, 100vh), max(44px, 100vh - 286px))';
    for (const prop of ['height', 'min-height', 'max-height']) assert.ok(body.includes(` ${prop}: ${want};`), prop);
});

function setup({ callMode = true, tell = '' } = {}) {
    const { window } = new JSDOM(`<div id="v"><div id="m" style="padding: 3px 8px 2px; border-top: 2px solid"><div class="call-subtitle">a</div><div class="call-subtitle">b</div>${tell}</div><div id="c"></div></div>`);
    const $ = id => window.document.getElementById(id);
    const thread = $('m');
    const heights = [20.8, 41.6, 25];   // fractions, as laid out: the total rounds up
    [...thread.children].forEach((el, i) => Object.defineProperty(el, 'getBoundingClientRect', { value: () => ({ height: heights[i] }) }));
    const { _syncCallLastLine } = new Function('getComputedStyle', `return { ${lift('_syncCallLastLine')} };`)(el => window.getComputedStyle(el));
    const scrolls = [];
    const ui = {
        isCallMode: callMode,
        elements: { conversationView: $('v'), messagesContainer: thread, choicesContainer: $('c') },
        scrollToBottom: smooth => scrolls.push(smooth),
        _syncCallLastLine
    };
    const value = () => $('v').style.getPropertyValue('--call-last-line-h');
    const replies = () => { $('c').innerHTML = '<button class="choice-button">1</button>'; };
    return { ui, $, value, replies, scrolls };
}

check('js: last line plus padding and border, no scroll of its own; cleared with the replies', () => {
    const t = setup();
    t.replies();
    t.ui._syncCallLastLine();
    assert.equal(t.value(), '49px');   // 41.6 + 3 + 2 + 2 rounded up, the earlier line does not count
    assert.deepEqual(t.scrolls, []);
    t.$('c').innerHTML = '';
    t.ui._syncCallLastLine();
    assert.equal(t.value(), '');
});

check('js: a tell trailing the last line counts', () => {
    const t = setup({ tell: '<div class="pretext-tell">t</div>' });
    t.replies();
    t.ui._syncCallLastLine();
    assert.equal(t.value(), '74px');
});

check('js: nothing set outside a call', () => {
    const t = setup({ callMode: false });
    t.replies();
    t.ui._syncCallLastLine();
    assert.equal(t.value(), '');
});

check('js: drawing the replies sets it and clearing them removes it (real addChoices, clearChoices)', () => {
    const t = setup();
    const doc = t.$('v').ownerDocument;
    const methods = new Function('document', 'getComputedStyle', 'displayDashes', 'numberedChoiceText', 'menuHasKinds', 'fillKindButton', 'choicesNeedGate', 'gateOf',
        `return { ${lift('addChoices')}, ${lift('clearChoices')} };`)(doc, el => doc.defaultView.getComputedStyle(el), s => s, s => s, () => false, () => {}, () => false, () => null);
    Object.assign(t.ui, methods, { syncPanelButtons() {}, updateChoicesScrollCue() {}, syncSkipHint() {}, syncInfluence() {} });
    t.ui.addChoices([{ text: 'one' }, { text: 'two' }, { text: 'three' }]);
    assert.equal(t.value(), '49px');
    t.ui.clearChoices();
    assert.equal(t.value(), '');
});

check('js: a player who has scrolled up stays there on a resize (real bottom pin)', () => {
    const t = setup();
    t.replies();
    const thread = t.$('m');
    let top = 0;
    Object.defineProperties(thread, {
        scrollTop: { get: () => top, set: v => { top = Math.max(0, Math.min(v, 200)); } },
        scrollHeight: { value: 300 },
        clientHeight: { value: 100 }
    });
    const pin = createBottomPin(thread);
    const { scrollToBottom } = new Function(`return { ${lift('scrollToBottom')} };`)();
    Object.assign(t.ui, { _bottomPin: pin, scrollToBottom });
    pin.pin(false);
    top = 40;            // the player scrolls up
    pin._onScroll();
    t.ui._syncCallLastLine();   // what the resize hook runs
    pin._onResize();            // then the size observer
    assert.equal(top, 40);
    assert.equal(pin.isPinned(), false);
});

console.log(`${pass} passed`);
