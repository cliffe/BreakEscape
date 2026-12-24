// m02 phone run (844x390), second half: the Clinical Recovery Console showed only its status boxes
// with the routes below and no cue (shot 75); the result's last line was cut off (shot 77); the
// pump confirm covered the countdown chip (shot 54).
// Run with: node test/js/m02-console-phone-cues.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const js = join(root, 'js');
const css = (f) => readFileSync(join(root, 'css', f), 'utf8');
const { attachMoreBelowCue, MORE_BELOW_SHOWN_CLASS } = await import(pathToFileURL(join(js, 'utils/scroll-cue.js')).href);

// A box that scrolls down, a sticky footer row inside it, and a window whose phone query matches
function world({ phone = true, scrollHeight = 600, clientHeight = 280 } = {}) {
    const listeners = {};
    const classes = new Set();
    const makeEl = () => ({
        style: {}, attrs: {}, children: [], offsetHeight: 20, removed: false,
        setAttribute(k, v) { this.attrs[k] = v; },
        appendChild(c) { this.children.push(c); c.parent = this; return c; },
        remove() { this.removed = true; if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); }
    });
    const scroller = Object.assign(makeEl(), {
        scrollTop: 0, scrollHeight, clientHeight,
        classList: { contains: (c) => classes.has(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), remove: (c) => classes.delete(c) },
        addEventListener(t, f) { listeners[t] = f; }, removeEventListener(t) { delete listeners[t]; }
    });
    const footer = makeEl();
    const win = {
        matchMedia: () => ({ matches: phone }),
        getComputedStyle: () => ({ paddingBottom: '8px' }),
        addEventListener() {}, removeEventListener() {}
    };
    const doc = { createElement: () => makeEl(), defaultView: win };
    return { scroller, footer, win, doc, listeners, classes };
}

test('footer option: the cue sits on the sticky row\'s top edge, not as a line of its own', () => {
    const w = world();
    const h = attachMoreBelowCue(w.scroller, { window: w.win, document: w.doc, footer: w.footer, footerInset: 'var(--br-pad, 12px)' });
    assert.equal(h.cue.textContent, 'MORE BELOW');
    assert.ok(w.footer.children.includes(h.cue), 'placed in the footer row');
    assert.ok(!w.scroller.children.includes(h.cue), 'not appended to the box');
    assert.equal(h.cue.style.position, 'absolute');
    assert.equal(h.cue.style.bottom, '100%');
    assert.equal(h.cue.style.right, 'var(--br-pad, 12px)');
    assert.equal(h.cue.style.pointerEvents, 'auto', 'a tap on it scrolls the box, never picks what lies under it');
    assert.equal(h.cue.style.border, '2px solid #ffffff', 'pixel-art 2px border');
});

test('footer option: shown while routes lie below, hidden at the end of the scroll, gone when it all fits', () => {
    const w = world();
    const h = attachMoreBelowCue(w.scroller, { window: w.win, document: w.doc, footer: w.footer });
    assert.equal(h.cue.style.display, 'block');
    assert.equal(h.cue.style.visibility, 'visible');
    assert.ok(w.classes.has(MORE_BELOW_SHOWN_CLASS));
    w.scroller.scrollTop = 309; w.listeners.scroll();
    assert.equal(h.cue.style.visibility, 'visible', '3px of content still below');
    w.scroller.scrollTop = 312; w.listeners.scroll();
    assert.equal(h.cue.style.visibility, 'hidden', 'only the padding is left below');
    w.scroller.scrollTop = 320; w.listeners.scroll();
    assert.equal(h.cue.style.visibility, 'hidden', 'at the end of the scroll');
    // An overflow smaller than the cue's height still counts: the footer cue takes no line
    const small = world({ scrollHeight: 298, clientHeight: 280 });   // 10px of content and the box's 8px padding
    const h2 = attachMoreBelowCue(small.scroller, { window: small.win, document: small.doc, footer: small.footer });
    assert.equal(h2.cue.style.display, 'block', '10px of hidden content shows the cue');
    const fits = world({ scrollHeight: 288, clientHeight: 280 });   // only the padding runs over
    const h3 = attachMoreBelowCue(fits.scroller, { window: fits.win, document: fits.doc, footer: fits.footer });
    assert.equal(h3.cue.style.display, 'none');
    // The cue's own height never counts as hidden content, however tall it is
    small.footer.children[0].offsetHeight = 40; small.listeners.scroll();
    assert.equal(h2.cue.style.display, 'block', 'still shown with a cue taller than the overflow');
    h.destroy();
    assert.ok(h.cue.removed && !w.footer.children.includes(h.cue), 'destroy removes it from the footer');
});

test('desktop: no cue at all (phone query only)', () => {
    const w = world({ phone: false });
    const h = attachMoreBelowCue(w.scroller, { window: w.win, document: w.doc, footer: w.footer });
    assert.equal(h.cue.style.display, 'none');
});

test('without a footer the cue is still the box\'s sticky last line (other users unchanged)', () => {
    const w = world();
    const h = attachMoreBelowCue(w.scroller, { window: w.win, document: w.doc });
    assert.ok(w.scroller.children.includes(h.cue));
    assert.equal(h.cue.style.position, 'sticky');
    assert.equal(h.cue.style.bottom, '0');
});

test('the console attaches the cue on each render, on the confirm row on the choice screen, and drops it on cleanup', () => {
    const src = readFileSync(join(js, 'minigames/backup-recovery/backup-recovery-minigame.js'), 'utf8');
    assert.match(src, /import \{ attachMoreBelowCue \} from '\.\.\/\.\.\/utils\/scroll-cue\.js';/);
    const render = src.slice(src.indexOf('    render() {'));
    assert.match(render, /CONFIRM RESTORE FROM THIS SOURCE[\s\S]*?`;\s*this\.attachMoreCue\(\);/, 'after the choice screen is drawn');
    const outcome = src.slice(src.indexOf('    showOutcomeScreen(source) {'), src.indexOf('    scheduleDelayedReinfection() {'));
    assert.match(outcome, /backup-recovery-outcome-close-note[\s\S]*?`;\s*this\.attachMoreCue\(\);/, 'after the result is drawn');
    assert.match(src, /attachMoreBelowCue\(shell, \{ footer, footerInset: 'var\(--br-pad, 12px\)' \}\)/);
    assert.match(src, /cleanup\(\) \{\s*this\.unsubscribeLive\(\);\s*this\.detachMoreCue\(\);/);
});

// The @media block that starts at `head`, up to its closing brace
function block(text, head) {
    const i = text.indexOf(head);
    assert.ok(i >= 0, `found ${head}`);
    let depth = 0;
    for (let j = text.indexOf('{', i); j < text.length; j++) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}' && --depth === 0) return text.slice(i, j + 1);
    }
    return '';
}

test('short windows: routes side by side, tighter status lines and confirm row, a 44px confirm', () => {
    const br = css('backup-recovery-minigame.css');
    const short = block(br, '/* Short windows (a sideways phone');
    assert.match(short, /\.backup-recovery-shell \{\s*--br-pad: 8px;/);
    assert.match(short, /\.backup-recovery-header-line,[\s\S]*?\{\s*font-size: 16px;\s*line-height: 24px;/);
    assert.match(short, /\.backup-recovery-tile \{\s*min-height: 0;/);
    // 8px + 24px + 8px + two 2px borders = 44px, over the 40px touch floor
    assert.match(short, /\.backup-recovery-confirm-btn \{\s*padding: 8px 10px;/);
    assert.match(br, /@media \(max-height: 500px\) and \(min-width: 701px\) \{\s*\.backup-recovery-tiles \{\s*grid-template-columns: none;\s*grid-auto-flow: column;\s*grid-auto-columns: minmax\(0, 1fr\);\s*align-items: stretch;/, 'one row, whatever the number of routes');
    // 8 + 44 + 8 + 2 = 62px row, 24px cue, 2px clear: the cue never sits on the last cost line
    assert.match(short, /\.backup-recovery-panel \{[^}]*scroll-margin-bottom: 88px;/);
    // The short block comes after the 860px and sticky blocks, so it wins at 844x390
    assert.ok(br.indexOf('/* Short windows (a sideways phone') > br.indexOf('@media (max-width: 860px), (max-height: 1080px)'));
    const outcome = block(br, '/* Short windows: the result');
    assert.match(outcome, /\.backup-recovery-outcome-panel \.backup-recovery-panel-bullets li \{\s*font-size: 16px;\s*line-height: 24px;/);
    assert.match(outcome, /\.backup-recovery-outcome-panel \{\s*padding: 8px 12px;/);
    assert.doesNotMatch(br, /border-radius:\s*[1-9]/);
});

test('pump confirm: the clock is drawn above an open confirm on phones, and a plain confirm sits low on a short screen', () => {
    const hud = css('hud.css');
    const lift = block(hud, '/* A countdown and a confirm at once on a phone');
    assert.match(lift, /@media \(max-width: 899\.98px\), \(max-height: 500px\) \{\s*body:has\(\.game-confirm-overlay:not\(\.game-display-overlay\):not\(\.ending-check-overlay\)\) #scenario-timer-display \{\s*z-index: 3001;/);
    const low = block(hud, '/* Sideways phone: a centred confirm');
    assert.match(low, /@media \(max-height: 500px\)/);
    assert.match(low, /\.game-confirm-overlay:not\(\.game-display-overlay\):not\(\.ending-check-overlay\) \{\s*align-items: safe flex-end;/);
    assert.match(low, /#scenario-timer-display:not\(\.hidden\):not\(\[style\*="display: none"\]\)/, 'only while a clock shows');
    // Above the confirm overlay (3000), below the ending check (10001)
    assert.match(css('notifications.css'), /\.game-confirm-overlay \{[^}]*z-index: 3000;/);
});
