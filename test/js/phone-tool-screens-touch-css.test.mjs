/**
 * Tool screens on a touch screen: controls and rows give a 40px tap area or more
 * (phone screen sweep, group 6). Every rule sits in a coarse-pointer block, so a mouse
 * sees no change.
 * Run: node test/js/phone-tool-screens-touch-css.test.mjs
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

/** Each selector's rule in the coarse block sets `prop` to 40px or more. */
function atLeast40(file, selectors, prop = 'min-height') {
    const css = media(read(file), COARSE);
    for (const s of selectors) assert.ok(px(rule(css, s), prop) >= 40, `${s} ${prop}`);
    return css;
}

/** A hit area: ::after absolutely placed on a positioned control, giving `drawn - 2 * inset` >= 40. */
function hitArea(css, selector, drawnH, drawnW = Infinity) {
    const area = rule(css, `${selector}::after`);
    assert.match(area, /content:\s*''/, `${selector}::after content`);
    assert.match(area, /position:\s*absolute/, `${selector}::after position`);
    const top = px(area, 'top') ?? px(area, 'inset');
    const left = px(area, 'left') ?? px(area, 'inset');
    assert.ok(drawnH - 2 * top >= 40, `${selector} tap height`);
    assert.ok(drawnW - 2 * left >= 40, `${selector} tap width`);
    assert.match(rule(css, selector), /position:\s*relative/, `${selector} positioned`);
}

test('log filter: tabs, filter builder, detail buttons and log rows are 40px (1)', () => {
    const css = atLeast40('log-filter-minigame.css', [
        '.lf-tab-btn', '.lf-add-filter-btn', '.lf-clear-filters-btn', '.lf-detail-btn',
        '.lf-tab2-prompt-btn', '.lf-filter-category', '.lf-filter-value-item', '.lf-filter-text-input',
    ]);
    const x = rule(css, '.lf-filter-token-remove');
    assert.ok(px(x, 'min-width') >= 40 && px(x, 'min-height') >= 40);
    assert.ok(px(rule(css, '.lf-log-table td'), 'height') >= 40);
    assert.ok(px(rule(css, '.lf-audit-anomaly-row td'), 'height') >= 40);
});

test('log filter: on its side the selectable log rows are 30px, so more stay in view (1)', () => {
    const side = media(read('log-filter-minigame.css'), '(pointer: coarse) and (orientation: landscape) and (max-height: 640px)');
    assert.equal(px(rule(side, '.lf-log-table td'), 'height'), 30);
    // with a row open, the detail leaves the table room and its buttons stay on one row
    assert.ok(px(rule(side, '.lf-session-detail'), 'max-height') <= 112);
    assert.match(rule(side, '.lf-detail-actions'), /flex-wrap:\s*nowrap/);
    // upright keeps 40px, and the short-screen block comes later so it wins
    const css = read('log-filter-minigame.css');
    assert.ok(css.indexOf('(pointer: coarse) and (orientation: landscape)') > css.indexOf('@media (pointer: coarse) {'));
});

const COARSE_SHORT = '(pointer: coarse) and (orientation: landscape) and (max-height: 640px)';

test('SCADA historian: rack rows and buttons are 40px; on its side the toolbar is one swipeable row (2)', () => {
    const css = atLeast40('scada-historian-minigame.css',
        ['.sh-rack-label', '.sh-range-btn', '.sh-toggle-btn', '.sh-annotate-btn', '.sh-choice-btn']);
    assert.ok(px(rule(css, '.sh-range-btn'), 'min-width') >= 40);
    const side = media(read('scada-historian-minigame.css'), COARSE_SHORT);
    assert.match(rule(side, '.sh-toolbar'), /flex-wrap:\s*nowrap/);
    assert.match(rule(side, '.sh-toolbar'), /overflow-x:\s*auto/);
    assert.match(rule(side, '.sh-toolbar-group'), /flex:\s*0 0 auto/);
    // without its label the row fits a 667px screen, so COMPARE RACKS is in view
    assert.match(rule(side, '.sh-toolbar-label'), /display:\s*none/);
});

test('RFID copier: menu rows, Back and footer buttons are 40px; on its side the frame spacing gives way to the screen (3)', () => {
    atLeast40('rfid-minigame.css', ['.flipper-menu-item', '.flipper-button', '.flipper-button-back']);
    const side = media(read('rfid-minigame.css'), COARSE_SHORT);
    assert.ok(px(rule(side, '.flipper-zero-frame'), 'padding') < 20);
    assert.ok(px(rule(side, '.flipper-header'), 'margin-bottom') < 15);
    // the orange body layer sits 4px in: 12px of padding still clears it and the steps
    assert.ok(px(rule(side, '.flipper-zero-frame'), 'padding') >= 10);
});

test('BLE scanner: SAVE has a 40px hit area in its row; panel buttons and PIN field are 40px (4)', () => {
    const css = atLeast40('ble-scanner.css',
        ['.ble-clear-target-btn', '.ble-pin-btn', '.ble-pin-input', '.ble-replay-btn']);
    assert.match(rule(css, '.ble-save-btn'), /position:\s*relative/);
    const area = rule(css, '.ble-save-btn::after');
    assert.match(area, /content:\s*''/);
    assert.match(area, /position:\s*absolute/);
    // padding box: 16px text at line height 1 plus 1px padding top and bottom = 18px
    assert.ok(18 - px(area, 'top') - px(area, 'bottom') >= 40);
    // up no further than the row's 8px top padding
    assert.ok(px(area, 'top') >= -8);
});

test('scanner panels: chips, search and buttons are 40px (4)', () => {
    atLeast40('scanner-panel.css',
        ['.scanner-panel .scan-chips > *', '.scanner-panel .scan-search', '.scanner-panel .scan-button']);
});

test('cryptex: wheel arrows get a 40px hit area at their drawn size; Reset and Submit are 40px (5)', () => {
    const css = atLeast40('cryptex-minigame.css', ['.cryptex-reset-btn', '.cryptex-submit-btn']);
    // padding box of the smallest arrow: 36x28 less the 2px border = 32x24
    hitArea(css, '.cryptex-wheel-arrow', 24, 32);
});

test('network view: row buttons and the finding alias are 40px (6)', () => {
    const css = atLeast40('network-view-minigame.css', ['.network-view .network-row-action', 'button.network-finding-alias']);
    assert.ok(px(rule(css, 'button.network-finding-alias'), 'min-width') >= 40);
    assert.match(rule(css, '.network-finding-head'), /align-items:\s*center/);
});

test('inbox triage: address bar, padlock and Certificate are 40px; the SMS link has a taller hit area only (7)', () => {
    const css = atLeast40('inbox-triage-minigame.css', ['.tri-browser-bar .tri-address', '.tri-padlock', '.tri-cert-btn']);
    const link = '.tri-sms-bubble .mail-chip-link';
    assert.match(rule(css, link), /position:\s*relative/);
    const area = rule(css, `${link}::after`);
    assert.match(area, /content:\s*''/);
    assert.match(area, /position:\s*absolute/);
    // one line of the message is 24px high
    assert.ok(24 - px(area, 'top') - px(area, 'bottom') >= 40);
    assert.match(rule(css, '.tri-sms-bubble .mail-highlight'), /z-index:\s*1/);
});

test('blockchain explorer: row links and the mixer help and working buttons are 40px, rows do not overlap (8)', () => {
    const css = atLeast40('blockchain-explorer-minigame.css', ['.bce-link', '.bce-mx-help-btn', '.bce-mx-work-btn']);
    assert.ok(px(rule(css, '.bce-link'), 'min-width') >= 40);
    assert.match(rule(css, '.bce-io-row'), /padding:\s*0;/);
    assert.ok(!css.includes('::after'));
});
