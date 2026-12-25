// The read-only popup (gameDisplay: signs, plaques, the m04 HMI) shows the "MORE BELOW" cue on
// phones while text lies under the fold, hides it at the end of the text and drops it on close.
// Notice paper keeps its own CSS cue and gets no second one.
// Run with: node test/js/game-display-more-below.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const js = join(root, 'js');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
const eng = mkdtempSync(join(tmpdir(), 'gd-more-'));
writeFileSync(join(eng, 'package.json'), '{"type":"module"}\n');
for (const f of ['systems/notifications.js', 'ui/modal-stack.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/overlay-open.js', 'ui/objectives-panel.js', 'ui/hud-lanes.js', 'utils/scroll-cue.js']) {
    mkdirSync(dirname(join(eng, f)), { recursive: true });
    writeFileSync(join(eng, f), readFileSync(join(js, f), 'utf8'));
}
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { gameDisplay } = await import(pathToFileURL(join(eng, 'systems/notifications.js')));
const { attachMoreBelowCue } = await import(pathToFileURL(join(eng, 'utils/scroll-cue.js')));

// jsdom has no layout: give the body a long text in a short box
const size = { content: 600, client: 150 };
const proto = dom.window.HTMLElement.prototype;
Object.defineProperty(proto, 'scrollHeight', { configurable: true, get() { return this.classList.contains('game-display-body') ? size.content : 0; } });
Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return this.classList.contains('game-display-body') ? size.client : 0; } });

const open = (options) => {
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    dom.window.matchMedia = () => ({ matches: true });
    dom.window.attachMoreBelowCue = attachMoreBelowCue;
    return gameDisplay('A long reading', 'SCADA HMI', options);
};
const close = () => document.querySelector('.game-modal-close').click();

test('the cue shows while text lies below and hides at the end, by scroll and by resize', async () => {
    const shown = open();
    const body = document.querySelector('.game-display-body');
    const cue = body.lastElementChild;
    assert.ok(cue?.classList.contains('scroll-cue-below'), 'the cue is the body\'s last child');
    assert.equal(cue.style.display, 'block');
    assert.equal(cue.style.visibility, 'visible');
    body.scrollTop = 450;
    body.dispatchEvent(new dom.window.Event('scroll'));
    assert.equal(cue.style.visibility, 'hidden');
    size.client = 700;
    dom.window.dispatchEvent(new dom.window.Event('resize'));
    assert.equal(cue.style.display, 'none', 'the whole text fits');
    size.client = 150;
    close();
    await shown;
    assert.equal(cue.isConnected, false);
    assert.equal(body.querySelector('.scroll-cue'), null, 'destroyed on close');
});

test('notice paper keeps its own cue only', async () => {
    const shown = open({ className: 'notice-paper' });
    assert.equal(document.querySelector('.scroll-cue'), null);
    close();
    await shown;
});

test('main.js publishes the cue, and the phone body drops the padding under it', () => {
    const main = readFileSync(join(js, 'main.js'), 'utf8');
    assert.match(main, /import \{ attachMoreBelowCue \} from '\.\/utils\/scroll-cue\.js';/);
    assert.match(main, /window\.attachMoreBelowCue = attachMoreBelowCue;/);
    const css = readFileSync(join(root, 'css/notifications.css'), 'utf8');
    // n3 (phone R1): keyed on the shown state, not on the cue element, which is there (display none) on a short popup too
    assert.match(css, /@media \(max-width: 600px\), \(max-height: 500px\) \{\s*html \.game-display-dialog \.game-display-body\.scroll-cue-below-shown \{ padding-bottom: 0; \}/);
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /game-display-body:has\(> \.scroll-cue-below\)/);
});

// n3 (phone R1): the body's class follows the cue. A short popup keeps its bottom padding, a long one drops it
// while the cue shows, and the drop never turns the cue off again (scrollHeight loses the padding with it).
test('the shown class follows the cue, and dropping the padding does not flip it back', async () => {
    const { MORE_BELOW_SHOWN_CLASS } = await import(pathToFileURL(join(eng, 'utils/scroll-cue.js')));
    const win = dom.window;
    win.matchMedia = () => ({ matches: true });
    const box = document.createElement('div');
    document.body.appendChild(box);
    // As notifications.css does: 16px of bottom padding, none while the class is on. The text itself runs 6px
    // past the box, so the answer must be the same with the padding there and with it gone.
    let text = 156;
    const pad = () => (box.classList.contains(MORE_BELOW_SHOWN_CLASS) ? 0 : 16);
    let client = 150;
    Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => text + pad() + (cueEl()?.style.display === 'block' ? 24 : 0) });
    Object.defineProperty(box, 'clientHeight', { configurable: true, get: () => client });
    const cueEl = () => box.querySelector('.scroll-cue-below');
    const realGcs = win.getComputedStyle.bind(win);
    win.getComputedStyle = (el, p) => {
        const cs = realGcs(el, p);
        if (el !== box) return cs;
        return new Proxy(cs, { get(t, k) { if (k === 'paddingBottom') return `${pad()}px`; const v = Reflect.get(t, k); return typeof v === 'function' ? v.bind(t) : v; } });
    };
    const realOffset = Object.getOwnPropertyDescriptor(win.HTMLElement.prototype, 'offsetHeight');
    Object.defineProperty(win.HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return this.classList.contains('scroll-cue-below') ? 24 : 0; } });
    try {
        const c = attachMoreBelowCue(box, { document, window: win });
        const states = [];
        for (let i = 0; i < 4; i++) { c.update(); states.push(`${c.cue.style.display}/${box.classList.contains(MORE_BELOW_SHOWN_CLASS)}`); }
        assert.deepEqual(states, Array(4).fill('block/true'), 'the cue stays on and the class with it');
        // The text fits (a taller box): the cue goes, the class goes, the padding comes back, and it stays so
        client = 400;
        for (let i = 0; i < 3; i++) c.update();
        assert.equal(c.cue.style.display, 'none');
        assert.equal(box.classList.contains(MORE_BELOW_SHOWN_CLASS), false, 'a short popup keeps its padding');
        client = 150;
        c.update();
        assert.equal(box.classList.contains(MORE_BELOW_SHOWN_CLASS), true);
        // Only the padding runs over (biometric_breach's Director's Computer): every line is in view, so no cue
        text = 144;
        for (let i = 0; i < 4; i++) { c.update(); assert.equal(c.cue.style.display, 'none', `pass ${i}`); }
        assert.equal(box.classList.contains(MORE_BELOW_SHOWN_CLASS), false);
        text = 156;
        c.update();
        c.destroy();
        assert.equal(box.classList.contains(MORE_BELOW_SHOWN_CLASS), false, 'destroy removes the class');
    } finally {
        win.getComputedStyle = realGcs;
        if (realOffset) Object.defineProperty(win.HTMLElement.prototype, 'offsetHeight', realOffset);
        else delete win.HTMLElement.prototype.offsetHeight;
        box.remove();
    }
});
