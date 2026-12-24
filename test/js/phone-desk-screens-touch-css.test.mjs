/**
 * Desk, ops and case screens on a touch screen: each listed control gives a tap area of
 * 40px or more (phone screen sweep, group 7). Every rule sits in a coarse-pointer block,
 * so a mouse sees no change.
 * Run: node test/js/phone-desk-screens-touch-css.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const read = (name) => strip(readFileSync(join(root, 'css', name), 'utf8'));
const opsStyle = () => strip(readFileSync(join(root, 'js/minigames/ops-cracker/ops-cracker-minigame.js'), 'utf8')
    .match(/const STYLE = `([\s\S]*?)`;/)[1]);

const HEAD = '@media (pointer: coarse) {';

/** Splits a stylesheet into what is inside its coarse-pointer blocks and what is outside. */
function split(css) {
    let inside = '';
    let outside = '';
    let from = 0;
    for (let at = css.indexOf(HEAD); at !== -1; at = css.indexOf(HEAD, from)) {
        let depth = 1;
        let i = at + HEAD.length;
        for (; depth && i < css.length; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
        outside += css.slice(from, at);
        inside += css.slice(at + HEAD.length, i - 1);
        from = i;
    }
    assert.ok(inside, HEAD);
    return { inside, outside: outside + css.slice(from) };
}
/** The declarations of every rule in `css` whose selector list holds `selector`, joined. */
function decls(css, selector) {
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(m => m[1].split(',').map(s => s.trim()).includes(selector))
        .map(m => m[2]).join(';');
}
const px = (body, prop) => Number(body.match(new RegExp(`(?:^|[\\s;])${prop}:\\s*(-?\\d+)px`))?.[1]);

/** Each selector is 40px in the coarse block, with border-box sizing. */
function atLeast40(css, selectors) {
    const { inside } = split(css);
    for (const s of selectors) {
        assert.ok(px(decls(inside, s), 'min-height') >= 40, `${s} min-height`);
        assert.match(decls(inside, s), /box-sizing:\s*border-box/, `${s} box-sizing`);
    }
    return inside;
}

test('ops cracker: fact chips are 40px high and wide (1)', () => {
    const inside = atLeast40(opsStyle(), ['.ops-cracker-chip', '.ops-cracker-go']);
    assert.ok(px(decls(inside, '.ops-cracker-chip'), 'min-width') >= 40);
});

test('wifi panel: the portal button is 40px (2)', () => {
    atLeast40(read('wifi-panel.css'), ['.wifi-panel .wifi-panel-button']);
});

test('authenticator: options and real buttons are 40px; the drawn card actions are left (3)', () => {
    const inside = atLeast40(read('authenticator-minigame.css'),
        ['.auth-choice-opt', '.auth-confirm', '.auth-send', 'button.auth-card-action']);
    // a 24px line with 8px above and below keeps the radio and label centred
    assert.equal(px(decls(inside, '.auth-choice-opt'), 'padding-top'), 8);
    assert.equal(px(decls(inside, '.auth-choice-opt'), 'padding-bottom'), 8);
    assert.equal(decls(inside, '.auth-card-action'), '');
});

test('SIEM: alert buttons are 40px over their 36px height (4)', () => {
    atLeast40(read('siem-dashboard-minigame.css'), ['button.siem-btn']);
});

test('sheet marker: step chips are one height, link or not (5)', () => {
    const inside = atLeast40(read('sheet-marker-minigame.css'), ['.smk-step']);
    assert.equal(px(decls(inside, '.smk-step-link'), 'min-height'), px(decls(inside, '.smk-step'), 'min-height'));
    assert.ok(!inside.includes('::after'));
});

test('sheet marker: on a phone held sideways the step chips share one row, so the first name shows', () => {
    const block = read('sheet-marker-minigame.css').split('@media (pointer: coarse) and (max-height: 450px) {')[1];
    assert.ok(block);
    assert.match(decls(block, '.smk-top .smk-steps'), /flex-direction: row;\s*flex-wrap: nowrap;/);
    assert.match(decls(block, '.smk-top > .smk-steps-wrap'), /flex: 1 1 100%;/);
    assert.match(decls(block, '.smk-top .smk-step'), /flex: 1 1 0;\s*min-width: 0;/);
    assert.match(decls(block, '.smk-top .smk-step-current:has(.smk-step-link)'), /align-items: stretch;/);
});

test('shared desk: items, taskbar items, buttons and options are 40px (6)', () => {
    atLeast40(read('shared-desk-minigame.css'),
        ['.shd-item', '.shd-taskbar .shd-item', '.shd-actions button', '.shd-opt']);
});

test('patch panel: a 36px port has a 40px hit area that stops short of its neighbour (7)', () => {
    const { inside } = split(read('patch-panel-minigame.css'));
    const area = decls(inside, '.patch-panel.patch-panel-s3 .patch-panel-port::before');
    assert.match(area, /content:\s*''/);
    assert.match(area, /position:\s*absolute/);
    // padding box at scale 3: 36px less the 3px border each side
    const [top, right, bottom, left] = ['top', 'right', 'bottom', 'left'].map(p => px(area, p));
    assert.ok(30 - left - right >= 40, 'tap width');
    assert.ok(30 - top - bottom >= 40, 'tap height');
    // outward reach each side is under half the 6px gap
    assert.ok(-left - 3 < 3 && -right - 3 < 3);
    assert.ok(!/\b(width|height|--pp-scale)\s*:/.test(inside), 'the drawing is not resized');
});

test('capture log, network architecture: rows are 40px (8, 9)', () => {
    atLeast40(read('capture-log-minigame.css'), ['.capture-log-open', '.signin-crack']);
    atLeast40(read('network-architecture-minigame.css'), ['.nad-detail-toggle']);
});

test('biometrics: the field notes summary is 40px and keeps its marker (10)', () => {
    const inside = atLeast40(read('biometrics-minigame.css'), ['.biometrics-field-notes summary']);
    assert.doesNotMatch(decls(inside, '.biometrics-field-notes summary'), /display:/);
    // 28px line plus 6px padding each side centres the label
    assert.equal(px(decls(inside, '.biometrics-field-notes summary'), 'line-height'), 28);
});

test('drug library: tabs and buttons are 40px (11)', () => {
    atLeast40(read('drug-library-integrity-minigame.css'),
        ['.dli-tab', '.dli-backup-btn', '.dli-source-btn', '.dli-view-log-btn']);
});

test('warranty checklist and forensic platform: buttons and tabs are 40px (13, 14)', () => {
    atLeast40(read('warranty-checklist-minigame.css'), ['.wcc-verdict-btn', '.wcc-header-btn']);
    atLeast40(read('forensic-data-platform-minigame.css'), ['.fdp-tab']);
});

test('the new 40px rules are only inside the coarse block', () => {
    const files = ['wifi-panel', 'authenticator-minigame', 'siem-dashboard-minigame', 'sheet-marker-minigame',
        'shared-desk-minigame', 'patch-panel-minigame', 'capture-log-minigame', 'network-architecture-minigame',
        'biometrics-minigame', 'drug-library-integrity-minigame',
        'warranty-checklist-minigame', 'forensic-data-platform-minigame'];
    const sheets = [...files.map(f => [f, read(`${f}.css`)]), ['ops-cracker', opsStyle()]];
    const controls = /\.(ops-cracker-chip|ops-cracker-go|wifi-panel-button|auth-choice-opt|auth-confirm|auth-send|auth-card-action|siem-btn|smk-step|smk-step-link|shd-item|shd-opt|patch-panel-port|capture-log-open|signin-crack|nad-detail-toggle|dli-tab|dli-backup-btn|dli-source-btn|dli-view-log-btn|wcc-verdict-btn|wcc-header-btn|fdp-tab)(?![\w-])|shd-actions button|field-notes summary/;
    for (const [name, css] of sheets) {
        for (const [, selector, body] of split(css).outside.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            if (!controls.test(selector)) continue;
            assert.ok(!(px(body, 'min-height') >= 40), `${name}: ${selector.trim()} is 40px for a mouse too`);
        }
    }
});

test('ending question: the "+N more" toggle is 40px, and the clock and question strip never shrinks', () => {
    const css = read('notifications.css');
    atLeast40(css, ['.ending-check-more']);
    assert.match(decls(css, '.ending-check-foot'), /flex:\s*0 0 auto/);
});

test('ending question sideways: the space round the parts is tightened, and only where the foot is', () => {
    const css = readFileSync(new URL('../../public/break_escape/css/notifications.css', import.meta.url), 'utf8');
    const block = /@media \(max-height: 450px\) \{\n([\s\S]*?)\n\}/.exec(css)[1];
    assert.match(block, /ending-check-overlay:has\(\.ending-check-foot\) \{ padding: 4px 12px/);
    assert.match(block, /:has\(\.ending-check-foot\) \.ending-check-dialog \{ padding: 10px 20px/);
    assert.match(block, /\.ending-check-ask \{ margin-bottom: 0/);
    for (const rule of block.split('}').filter((r) => r.includes('{'))) assert.match(rule, /ending-check-foot/);
    assert.ok(css.indexOf(block) > css.indexOf('padding: 16px 20px'), 'after the shared short-screen rule');
});

test('front PC sign-in (P45, P46): Change, the fields, the eye and Sign in are 40px on touch; the card still fits sideways', () => {
    const { inside, outside } = split(read('pc-monitor.css'));
    atLeast40(read('pc-monitor.css'), ['.pc-monitor button.pc-os-btn.signin-change', '.pc-monitor .pc-screen-area .hint-controls button.pc-os-btn']);
    assert.equal(px(decls(inside, '.pc-monitor[data-compact] .pc-screen-area .password-field'), 'height'), 40);
    assert.equal(px(decls(inside, '.pc-monitor[data-compact] button.pc-os-btn.pc-os-icon-btn'), 'height'), 40);
    assert.equal(px(decls(inside, '.pc-monitor[data-compact] button.pc-os-btn.pc-os-icon-btn:not(.keyboard-toggle-btn)'), 'width'), 40);
    assert.equal(decls(inside, '.pc-monitor[data-compact] button.pc-os-btn.keyboard-toggle-btn'), '', 'the keyboard toggle keeps its width');
    assert.match(decls(inside, '.pc-monitor[data-short] .pc-screen-area .signin-card .signin-form > .signin-field-row > label'), /display:\s*none/);
    assert.match(decls(inside, '.pc-monitor[data-short] .pc-screen-area .signin-card .hint-controls'), /margin-top:\s*0/);
    // a mouse keeps the compact 32px controls and its labels
    assert.equal(px(decls(outside, '.pc-monitor[data-compact] button.pc-os-btn.pc-os-icon-btn'), 'height'), 32);
    assert.ok(!/signin-field-row > label/.test(outside));
});

test('audit log (phone group 9): the empty message starts at the left on an upright phone', () => {
    const css = read('ops-log-minigame.css');
    const base = css.indexOf('.ol-message-cell { text-align: center;');
    const narrow = css.search(/@media \(max-width: 600px\) \{\s*\.ol-message-cell \{ text-align: left; \}/);
    assert.ok(base !== -1 && narrow > base, 'after the centred rule, so it wins');
});
