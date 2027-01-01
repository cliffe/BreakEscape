// Phone sweep F11 and F12: on a short screen the credits header and controls compact so the log has
// room; on touch phones Exit mission and the controls take a finger. Desktop is unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const css = readFileSync(join(root, 'public/break_escape/css/bond-visualiser.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// the text of every block of one @media query, joined
function media(query) {
    let out = '';
    const head = `@media ${query} {`;
    for (let at = css.indexOf(head); at >= 0; at = css.indexOf(head, at + 1)) {
        let depth = 1, i = at + head.length;
        for (; depth; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
        out += css.slice(at + head.length, i - 1);
    }
    return out;
}
// the body of the first rule with exactly this selector
function rule(block, selector) {
    const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(`(?:^|[{},])\\s*${esc}\\s*\\{([^}]*)\\}`).exec(block);
    assert.ok(m, `no rule for ${selector}`);
    return m[1];
}
const o = '#bond-vis-overlay';

test('F11: short screens put the status lines on one row and the modes on their own', () => {
    const block = media('(max-height: 500px)');
    assert.match(rule(block, `${o} .bv-status-block`), /flex:\s*1 1 100%;\s*display:\s*flex;\s*flex-wrap:\s*wrap/);
    assert.match(rule(block, `${o} .bv-header > div[style]`), /order:\s*2;\s*flex:\s*0 0 auto/);
    assert.match(rule(block, `${o} .bv-close-btn`), /order:\s*3/);
    assert.match(rule(block, `${o} .bv-controls .bv-mode-group`), /flex:\s*0 0 100%/);
    // the 700px block also orders the header: the short-screen rules must come later to win
    assert.ok(css.indexOf('@media (max-height: 500px) {') > css.indexOf('@media (max-width: 700px)'));
});

test('F12: touch phones get a 44px Exit, 44px controls and the whole music title upright', () => {
    const block = media('(pointer: coarse) and (max-height: 500px), (pointer: coarse) and (max-width: 600px)');
    assert.match(rule(block, `${o} .bv-close-btn`), /min-height:\s*44px/);
    assert.match(rule(block, `${o} .bv-controls .bv-btn`), /min-height:\s*44px;\s*min-width:\s*44px/);
    const upright = media('(pointer: coarse) and (max-width: 600px)');
    assert.match(rule(upright, `${o} .bv-track-info`), /flex:\s*1 0 100%;\s*white-space:\s*normal/);
});

test('the music title is never cut short: it wraps beside the buttons', () => {
    const base = rule(css, `${o} .bv-track-info`);
    assert.match(base, /flex:\s*1 1 200px/);
    assert.doesNotMatch(base, /nowrap|ellipsis|overflow:\s*hidden/);
});

test('F12: held sideways, the footer gives its room to a five-line card', () => {
    const block = media('(pointer: coarse) and (max-height: 500px)');
    assert.match(rule(block, `${o} .bv-footer`), /display:\s*none/);
    assert.match(rule(block, '#bv-credits-overlay #bv-cr-label.bv-cr-label'), /padding:\s*4px 10%/);
    assert.match(rule(block, '#bv-credits-overlay #bv-cr-label.bv-cr-label .bv-cr-card-line'), /line-height:\s*1;/);
    const small = media('(pointer: coarse) and (max-height: 500px) and (max-width: 740px)');
    assert.match(rule(small, `${o} .bv-header > div[style]`), /display:\s*none !important/);
});

test('phones: MORE BELOW and the skip hint take at least a 40px tap', () => {
    const block = media('(pointer: coarse) and (max-height: 500px), (pointer: coarse) and (max-width: 600px)');
    const px = (body, prop) => Number(new RegExp(`(?:^|[;\\s])${prop}:\\s*(-?\\d+)px`).exec(body)?.[1]);
    // Only this text skips under a finger, so tablets get the same size as phones
    assert.ok(px(rule(media('(pointer: coarse), (hover: none)'), `${o} .bv-skip-hint`), 'min-height') >= 40);
    // the cue: its drawn height inside the border, plus what the ::before adds above and below
    const cue = rule(css, '#bv-credits-overlay #bv-cr-more');
    const area = rule(block, '#bv-credits-overlay #bv-cr-more::before');
    const inner = px(cue, 'line-height') + 2 * px(cue, 'padding');
    assert.ok(inner - px(area, 'top') - px(area, 'bottom') >= 40);
    assert.match(area, /content:\s*'';\s*position:\s*absolute/);
});

test('upright phones: the mission name gets the width it needs, and Exit sits below it at the right', () => {
    const query = '(max-width: 600px) and (orientation: portrait)';
    const block = media(query);
    assert.match(rule(block, `${o} .bv-logo`), /flex:\s*1 1 auto/);
    assert.match(rule(block, `${o} .bv-header > div[style]`), /order:\s*2;\s*flex:\s*1 1 0/);
    assert.match(rule(block, `${o} .bv-close-btn`), /order:\s*3;\s*margin-left:\s*auto/);
    // same specificity as the 700px block, so it must come later to win
    assert.ok(css.indexOf(`@media ${query}`) > css.indexOf('@media (max-width: 700px)'));
});
