// A2 item 1: on a short screen (844x390, 667x375) the confirm's text was cut off behind its buttons (the message
// scrolled inside the card and its last line sat under the buttons). Now the whole card scrolls, so the text is read
// in full before the buttons, the card takes the width a phone on its side has, and the text size is unchanged.
// Static checks on the CSS and the focus call; the live check is in tmp/A2_HANDOVER.md.
// Run with: node test/js/confirm-short-screen-layout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const css = readFileSync(join(root, 'css/notifications.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const js = readFileSync(join(root, 'js/systems/notifications.js'), 'utf8');

// The body of the first @media block whose query matches, braces balanced.
function mediaBody(text, query) {
    const at = text.indexOf(`@media ${query}`);
    assert.ok(at >= 0, `@media ${query} exists`);
    let i = text.indexOf('{', at) + 1;
    const start = i;
    for (let depth = 1; depth > 0; i++) {
        if (text[i] === '{') depth++;
        else if (text[i] === '}') depth--;
    }
    return text.slice(start, i - 1);
}
function rule(text, selector) {
    const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
    const m = text.match(new RegExp(`(?:^|[}\\s])${esc}\\s*\\{([^}]*)\\}`));
    return m ? m[1] : null;
}

const shortScreen = mediaBody(css, '(max-height: 500px)');

test('on a short screen the whole card scrolls, not the message alone', () => {
    const card = rule(shortScreen, '.game-confirm-dialog.game-confirm-scroll');
    assert.ok(card, 'a short-screen rule for the scrolling confirm');
    assert.match(card, /overflow-y:\s*auto/);
    assert.match(card, /box-sizing:\s*border-box/, 'the frame stays inside the max-width');
    assert.match(card, /max-height:\s*calc\(100dvh \/ var\(--hud-zoom, 1\) - 16px\)/);
    const msg = rule(shortScreen, '.game-confirm-scroll > .game-confirm-message');
    assert.ok(msg, 'a short-screen rule for the message');
    assert.match(msg, /overflow-y:\s*visible/, 'the message no longer scrolls under the buttons');
    assert.match(msg, /flex-shrink:\s*0/, 'the message keeps its full height');
});

test('the short-screen card is wider and its text is not shrunk', () => {
    const card = rule(shortScreen, '.game-confirm-dialog.game-confirm-scroll');
    assert.match(card, /--be-dialog-max:\s*680px/);
    assert.doesNotMatch(shortScreen, /font-size/, 'no text size change on short screens');
    assert.match(css, /\.game-confirm-message\s*\{[^}]*font-size:\s*22px/);
});

test('taller screens keep the old layout (message scrolls, buttons stay)', () => {
    const outside = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    assert.match(rule(outside, '.game-confirm-scroll > .game-confirm-message'), /overflow-y:\s*auto/);
    assert.match(rule(outside, '.game-confirm-dialog.game-confirm-scroll'), /- 120px\)/);
});

test('the confirm focuses its safe button without scrolling the card past the message', () => {
    assert.match(js, /cancelBtn\.focus\(\{ preventScroll: true \}\)/);
});

test('the X sticks to the top of the scrolling card', () => {
    const x = rule(shortScreen, '.game-confirm-dialog.game-confirm-scroll > .game-modal-close');
    assert.match(x, /position:\s*sticky/);
    assert.match(x, /top:\s*0/);
});

test('with a clock running, the card leaves the clock\'s height clear', () => {
    assert.match(shortScreen, /body:has\(#scenario-timer-display:not\(\.hidden\)[^{]*\.game-confirm-scroll\s*\{[^}]*100dvh \/ var\(--hud-zoom, 1\) - 88px/);
});
