/**
 * PC, ops log, key field and text file controls on a touch screen: tap areas of 40px or more
 * (phone screen sweep, P7, P10, P11, P12). Drawn sizes on a desktop do not change.
 * Run: node test/js/pc-terminal-touch-css.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const cssDir = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css');
const read = (name) => readFileSync(join(cssDir, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The bodies of every @media block whose condition is exactly `condition`. */
function media(css, condition) {
    const out = [];
    const head = `@media ${condition} {`;
    for (let at = css.indexOf(head); at !== -1; at = css.indexOf(head, at + 1)) {
        let depth = 1;
        let i = at + head.length;
        for (; depth && i < css.length; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
        out.push(css.slice(at + head.length, i - 1));
    }
    assert.ok(out.length, `@media ${condition}`);
    return out.join('\n');
}
/** The declarations of the one rule in `css` whose selector list holds `selector`. */
function rule(css, selector) {
    const hits = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(m => m[1].split(',').map(s => s.trim()).includes(selector));
    assert.equal(hits.length, 1, `one rule for ${selector}`);
    return hits[0][2];
}
const px = (body, prop) => Number(body.match(new RegExp(`(?:^|[\\s;])${prop}:\\s*(-?\\d+)px`))?.[1]);

const COARSE = '(pointer: coarse)';
const COARSE_SHORT = '(pointer: coarse) and (orientation: landscape) and (max-height: 640px)';

test('the Start button is 40px and the taskbar, its panel and its notice make room for it', () => {
    const css = read('pc-monitor.css');
    const touch = media(css, COARSE);
    const border = Number(/border-top: (\d+)px/.exec(rule(css.slice(0, css.indexOf('@media (pointer: coarse)')), '.pc-monitor .pc-taskbar'))[1]);
    const bar = px(rule(touch, '.pc-monitor .pc-taskbar'), 'height');
    const start = px(rule(touch, '.pc-monitor .pc-taskbar button.pc-os-btn.pc-start-btn'), 'min-height');
    assert.ok(start >= 40);
    assert.ok(bar - border >= start, 'the bar clips what does not fit');
    const panel = rule(touch, '.pc-monitor .pc-start-panel');
    assert.equal(px(panel, 'bottom'), bar);
    assert.ok(panel.includes(`calc(100% - ${bar}px)`));
    assert.ok(px(rule(touch, '.pc-monitor .pc-taskbar-notice'), 'bottom') >= bar);
});

test('Start panel entries are 40px rows, and Places keeps a whole one (P7)', () => {
    const css = media(read('pc-monitor.css'), COARSE);
    const row = px(rule(css, '.pc-monitor button.pc-start-item'), 'min-height');
    assert.ok(row >= 40);
    assert.ok(px(rule(css, '.pc-monitor .pc-start-places-list'), 'min-height') >= row);
    // heading 18 + padding 8 + border 2 + one row; the compact rule must be beaten too
    assert.ok(px(rule(css, '.pc-monitor .pc-start-section.pc-start-places'), 'min-height') >= row + 28);
    assert.ok(px(rule(css, '.pc-monitor .pc-start-compact .pc-start-section.pc-start-places'), 'min-height') >= row + 28);
});

test('Start panel on a short touch screen: the actions share one row (P7)', () => {
    const css = media(read('pc-monitor.css'), COARSE);
    assert.match(rule(css, '.pc-monitor[data-short] .pc-start-actions'), /flex-flow:\s*row wrap/);
    assert.match(rule(css, '.pc-monitor[data-short] .pc-start-actions button.pc-start-item'), /width:\s*auto/);
});

test('ops log filters and buttons are 40px; on its side the filters are one swipeable row (P10)', () => {
    const css = read('ops-log-minigame.css');
    for (const s of ['.ol-filter-input', '.ol-btn']) assert.ok(px(rule(media(css, COARSE), s), 'min-height') >= 40, s);
    const side = media(css, COARSE_SHORT);
    assert.match(rule(side, '.ol-filters'), /flex-wrap:\s*nowrap/);
    assert.match(rule(side, '.ol-filters'), /overflow-x:\s*auto/);
    assert.match(rule(side, '.ol-filter'), /flex:\s*0 0 auto/);
});

test('the show/hide eye in a key field has a 44px tap area, and the PC one is left alone (P11)', () => {
    const body = rule(media(read('password-minigame.css'), COARSE), '.toggle-password-btn:not(.pc-os-btn)::after');
    assert.match(body, /position:\s*absolute/);
    assert.ok(26 - 2 * px(body, 'inset') >= 40);
});

test('text file buttons: drawn 40px, with a 44px tap area on its side (P12)', () => {
    const css = read('notepad-window.css');
    const upright = rule(media(css, `${COARSE}, (max-height: 500px), (max-width: 600px)`), '.text-file-container .action-btn');
    assert.ok(px(upright, 'min-height') >= 40);
    assert.match(upright, /position:\s*relative/);
    const side = media(css, COARSE_SHORT);
    assert.doesNotMatch(side, /\.action-btn\s*\{/, 'nothing shrinks the drawn button on its side');
    const area = rule(side, '.text-file-container .action-btn::after');
    assert.ok(px(area, 'height') >= 40);
    assert.equal(px(area, 'left'), -2);
    // .file-content-area clips above the buttons: header padding + drawn 28px + the 8px below
    const above = px(rule(side, '.text-file-container .content-header'), 'padding-top');
    assert.ok(above + 28 + 8 >= 40);
    assert.ok(css.lastIndexOf('padding-top: 6px') > css.indexOf('.text-file-container .content-header { padding: 2px 8px'), 'after the 2px rule');
});
