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
    const top = px(area, 'top');
    const left = px(area, 'left');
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

test('log filter: upright the open detail sticks to the bottom of the scrolling body (1)', () => {
    const up = media(read('log-filter-minigame.css'), '(max-width: 600px)');
    const detail = rule(up, '.lf-session-detail');
    assert.match(detail, /position:\s*sticky/);
    assert.match(detail, /box-sizing:\s*border-box/);
    assert.equal(px(detail, 'bottom') || Number(detail.match(/bottom:\s*(\d+)/)[1]), 0);
    // a clipping pane would hold the detail inside itself
    assert.match(rule(up, '.lf-log-pane'), /overflow:\s*visible/);
    assert.ok(px(rule(up, '.lf-log-row'), 'scroll-margin-bottom') >= px(detail, 'max-height'));
    assert.match(rule(up, '.lf-body:has(> .lf-overlay)'), /overflow:\s*hidden/);
});

const COARSE_SHORT = '(pointer: coarse) and (orientation: landscape) and (max-height: 640px)';

test('SCADA historian: rack rows and buttons are 40px; on its side the toolbar is one swipeable row (2)', () => {
    const css = atLeast40('scada-historian-minigame.css',
        ['.sh-rack-label', '.sh-range-btn', '.sh-toggle-btn', '.sh-annotate-btn', '.sh-choice-btn']);
    assert.ok(px(rule(css, '.sh-range-btn'), 'min-width') >= 40);
    // the taller rows must not push ANNOTATE FINDING out of the panel's view
    assert.match(rule(css, '.sh-annotate-box'), /position:\s*sticky/);
    assert.match(rule(css, '.sh-annotate-btn'), /opacity:\s*1/);
    assert.match(rule(css, '.sh-annotate-btn'), /pointer-events:\s*auto\s*!important/);
    const side = media(read('scada-historian-minigame.css'), COARSE_SHORT);
    assert.match(rule(side, '.sh-toolbar'), /flex-wrap:\s*nowrap/);
    assert.match(rule(side, '.sh-toolbar'), /overflow-x:\s*auto/);
    assert.match(rule(side, '.sh-toolbar-group'), /flex:\s*0 0 auto/);
    // no label, and two-line toggles: the row fits a 667px screen, so COMPARE RACKS is in view
    assert.match(rule(side, '.sh-toggle-btn'), /width:\s*min-content/);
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
    // the list keeps a whole row beside an open target, which is scrolled into view
    // (both classes: `.scanner-panel .scan-list-wrap { min-height: 0 }` loads later, so equal weight loses)
    assert.ok(px(rule(css, '.ble-scanner-minigame-game-container > .ble-device-list-container.scan-list-wrap'), 'min-height') >= 180);
    assert.match(readFileSync(join(cssDir, '../js/minigames/ble-scanner/ble-scanner-minigame.js'), 'utf8'),
        /className = 'ble-device-list-container scan-list-wrap'/);
    assert.match(readFileSync(join(cssDir, '../js/minigames/ble-scanner/ble-scanner-minigame.js'), 'utf8'),
        /actionPanelEl\.style\.display = 'block';[^}]*actionPanelEl\.scrollIntoView\?\.\(\{ block: 'nearest' \}\)/);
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
    assert.match(rule(css, '.cryptex-wheel-arrow'), /z-index:\s*1/, 'above the letter, which has its own layer');
});

test('network view: row buttons and the finding alias are 40px (6)', () => {
    const css = atLeast40('network-view-minigame.css', ['.network-view .network-row-action', 'button.network-finding-alias']);
    assert.ok(px(rule(css, 'button.network-finding-alias'), 'min-width') >= 40);
    assert.match(rule(css, '.network-finding-head'), /align-items:\s*center/);
});

test('inbox triage: the address bar is 40px; the SMS link is padded to 40px in its own line (7)', () => {
    const css = atLeast40('inbox-triage-minigame.css', ['.tri-browser-bar .tri-address']);
    const link = rule(css, '.tri-sms-bubble .mail-chip-link');
    assert.match(link, /display:\s*inline-block/);
    // one line of the message is 24px high
    assert.ok(24 + 2 * px(link, 'padding') >= 40);
    // no overlapping hit area: with links on neighbouring lines a tap could show the other's address
    assert.ok(!css.includes('::after'));
});

test('blockchain explorer: row links and the mixer help and working buttons are 40px, rows do not overlap (8)', () => {
    const css = atLeast40('blockchain-explorer-minigame.css', ['.bce-link', '.bce-mx-help-btn', '.bce-mx-work-btn']);
    assert.ok(px(rule(css, '.bce-link'), 'min-width') >= 40);
    assert.match(rule(css, '.bce-io-row'), /padding:\s*0;/);
    assert.ok(!css.includes('::after'));
});

test('cryptex (phone group 8): six wheels fit a 667x375 phone on its side; more scroll from wheel 1', () => {
    const css = read('cryptex-minigame.css');
    // the rules outside any @media block (none of them nest)
    const top = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    const base = rule(top, '.cryptex-wheels');
    assert.match(base, /justify-content:\s*safe center/, 'an overflowing row starts at wheel 1');
    assert.match(base, /overflow-x:\s*auto/, 'wheels past the edge stay reachable');
    const short = media(css, '(max-height: 560px)');
    const disp = rule(short, '.cryptex-wheel-display');
    const wheels = rule(short, '.cryptex-wheels');
    const width = px(rule(top, '.cryptex-wheel-display'), 'width');
    assert.equal(px(rule(top, '.cryptex-wheel-display'), 'font-size'), 82, 'the letter keeps its crisp 82px');
    const [, side] = disp.match(/padding:\s*\d+px (\d+)px/).map(Number);
    const gap = px(wheels, 'gap');
    const [, , padX] = wheels.match(/padding:\s*(\d+)px (\d+)px/).map(Number);
    const wheel = width + 2 * side + 4;   // 2px border each side
    const row = 6 * wheel + 5 * gap;
    // The proof measured the .cryptex-wheels box at 631px wide at 667x375.
    assert.ok(row <= 631 - 2 * padX, `six wheels ${row}px fit in ${631 - 2 * padX}px`);
    // 36px arrows centred in each wheel, 6px of touch area past each side
    const between = wheel - 36 + gap - 12;
    assert.ok(between > 0, `neighbouring arrow touch areas are ${between}px apart`);
});

test('blockchain explorer: on a narrow touch screen the time drops under the row and a label sits inside its link', () => {
    const src = readFileSync(new URL('../../public/break_escape/css/blockchain-explorer-minigame.css', import.meta.url), 'utf8');
    const block = src.slice(src.indexOf('@media (max-width: 720px) and (pointer: coarse)'));
    const body = (sel) => block.slice(block.indexOf(`${sel} {`)).split('}')[0];
    assert.match(body('.bce-io-row.bce-io-row-3col'), /grid-template-columns:\s*1fr auto;/);
    // the link's area covers its own row, so a tap on the time never opens the next transaction
    assert.match(body('.bce-io-row.bce-io-row-3col'), /position:\s*relative;/);
    assert.match(body('.bce-io-row-3col .bce-link::after'), /content:\s*'';\s*position:\s*absolute;\s*inset:\s*0;/);
    assert.match(body('.bce-io-row-3col .bce-tx-time'), /grid-column:\s*1 \/ -1;/);
    // 24px of text and 16px of label make up the 40px link; taps on the label reach the link
    assert.match(body('.bce-io-row:not(.bce-io-row-3col) .bce-link'), /padding-bottom:\s*16px;\s*line-height:\s*24px;/);
    assert.match(body('.bce-io-row:not(.bce-io-row-3col) .bce-link-sublabel'), /margin-top:\s*-16px;\s*pointer-events:\s*none;/);
    assert.ok(block.length < src.length && src.indexOf('@media (pointer: coarse)') < src.length - block.length, 'comes after the general touch block, so it wins');
});

test('cryptex (phone group 9): a 568x320 phone on its side keeps the short-screen padding, so Reset and Submit fit', () => {
    const css = read('cryptex-minigame.css');
    const narrow = media(css, '(max-width: 600px)');
    const both = media(css, '(max-width: 600px) and (max-height: 560px)');
    assert.ok(css.indexOf('@media (max-width: 600px) and (max-height: 560px) {') > css.indexOf('@media (max-width: 600px) {'), 'later, so it wins');
    const top = (block, sel) => Number(rule(block, sel).match(/(?:^|[\s;])padding:\s*(\d+)px/)[1]);
    const saved = ['.cryptex-header', '.cryptex-wheels', '.cryptex-hint-strip', '.cryptex-footer']
        .reduce((sum, sel) => sum + 2 * (top(narrow, sel) - top(both, sel)), 0);
    // 32px of savings still left the frame's border over the bottom 13px of the content (P53).
    assert.ok(saved >= 45, `saves ${saved}px; Reset and Submit must clear the frame at 568x320`);
});

test('drop box (P42): on a short screen Unplug takes room in the strip, so the list never draws over it', () => {
    const css = media(read('network-view-minigame.css'), '(orientation: landscape) and (max-height: 460px)');
    const body = rule(css, '.network-view-header-body');
    assert.match(body, /display:\s*grid/);
    assert.match(body, /grid-template-columns:\s*minmax\(0, 1fr\) auto/);
    const actions = rule(css, '.network-view-header-body > .network-view-actions');
    assert.match(actions, /grid-column:\s*2/);
    assert.match(actions, /grid-row:\s*1 \/ span 2/);
    assert.doesNotMatch(css, /position:\s*absolute/, 'nothing out of flow in the strip');
    assert.doesNotMatch(css, /padding-right:\s*100px/);
    // the strip is in flow everywhere: no absolute Unplug at any size
    assert.doesNotMatch(read('network-view-minigame.css').match(/\.network-view-actions[^{]*\{[^}]*\}/g).join('\n'), /position:\s*absolute/);
});

test('drop box (P43): sideways the title stays on one line and the subtitle takes two; upright the title may take four', () => {
    const side = media(read('network-view-minigame.css'), '(max-height: 500px) and (min-width: 601px)');
    const title = rule(side, '.network-view-minigame .console-titlebar .console-title');
    assert.match(title, /white-space:\s*nowrap/);
    assert.match(title, /flex:\s*0 0 auto/);
    const sub = rule(side, '.network-view-minigame .console-titlebar .console-subtitle:not([hidden]):not(.console-subtitle-nowidth)');
    assert.match(sub, /white-space:\s*normal/);
    assert.match(sub, /-webkit-line-clamp:\s*2/);
    assert.match(rule(side, '.network-view-minigame .console-titlebar .console-subtitle'), /flex:\s*1 1 0/);
    const up = media(read('network-view-minigame.css'), '(max-width: 600px) and (min-height: 500.02px)');
    assert.match(rule(up, '.network-view-minigame .console-titlebar .console-title'), /-webkit-line-clamp:\s*4/);
});

test('drop box Terminal (P44): the command field fills its line at 40px on touch', () => {
    const css = atLeast40('network-view-minigame.css', ['.network-term-input']);
    assert.match(rule(css, '.network-term-input'), /box-sizing:\s*border-box/);
    const line = rule(css, '.network-term-line');
    assert.match(line, /padding-top:\s*0;/);
    assert.match(line, /padding-bottom:\s*0;/);
    // a mouse keeps the 4px line padding
    assert.match(read('network-view-minigame.css'), /\.network-term-line \{[^}]*padding: 4px 6px;/);
});
