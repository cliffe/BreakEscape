/**
 * Container note paging: the container row's pixel-art rules (EH1 slice 1).
 * Run: node test/js/note-paging-css.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css/notes.css'), 'utf8');
const rule = (selector) => {
    const at = css.indexOf(`${selector} {`);
    assert.notEqual(at, -1, `rule for ${selector}`);
    return css.slice(at, css.indexOf('}', at));
};

test('container row buttons: no radius, 44px minimum, and no border shorthand to wipe a theme skin', () => {
    const r = rule('.notes-minigame-nav-container--container .minigame-button.notes-minigame-nav-button');
    assert.doesNotMatch(r, /border-radius/, 'notes.css may carry no radius (notepad-portrait-height)');
    assert.match(r, /min-height:\s*(4[4-9]|[5-9]\d)px/);
    assert.match(r, /min-width:\s*(4[4-9]|[5-9]\d)px/);
    // `border:` resets border-image, and the game always sets data-ui-theme (display-settings.js)
    assert.doesNotMatch(r, /(^|[\s;{])border\s*:/, 'the shorthand would drop the 9-slice');
    assert.doesNotMatch(r, /border-image\s*:\s*none/);
});

test('container row buttons with no UI theme: a 2px border', () => {
    const r = rule(':root:not([data-ui-theme]) .notes-minigame-nav-container--container .minigame-button.notes-minigame-nav-button');
    assert.match(r, /border:\s*2px solid/);
});

test('no other rule for the container row resets the button border', () => {
    const themed = css.split('}').filter(block => /notes-minigame-nav-container--container[^{]*notes-minigame-nav-button/.test(block)
        && !/:root:not\(\[data-ui-theme\]\)/.test(block));
    for (const block of themed) assert.doesNotMatch(block, /(^|[\s;{])border\s*:/, block);
});

test('container row counter: 2px border, no radius, long names clip with an ellipsis', () => {
    const r = rule('.notes-minigame-nav-container--container .notes-minigame-counter');
    assert.match(r, /border:\s*2px solid/);
    assert.doesNotMatch(r, /border-radius/, 'notes.css may carry no radius (notepad-portrait-height)');
    assert.match(r, /text-overflow:\s*ellipsis/);
    assert.match(r, /max-width:/);
});

test('slice 2: portrait grid rule, file row in flow, and no border-radius in notes.css outside comments', () => {
    assert.match(css, /@media \(max-width: 480px\) and \(orientation: portrait\)[\s\S]*grid-template-columns:\s*auto minmax\(0, 1fr\) auto/);
    assert.match(css, /\.notes-pager-row--file/);
    assert.match(css, /\.notes-pager-file\s*\{[^}]*white-space:\s*pre-wrap/);
    const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(code, /border-radius/);
});

test('slice 2: the monitor row buttons have a 2px-border look and a 44px hit area with ::before', () => {
    const pc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css/pc-monitor.css'), 'utf8');
    const at = pc.indexOf('.pc-monitor .pc-file-pager button.pc-os-btn {');
    assert.notEqual(at, -1);
    const btn = pc.slice(at, pc.indexOf('}', at));
    assert.match(btn, /position:\s*relative/);
    assert.match(btn, /min-height:\s*32px/);
    const bat = pc.indexOf('.pc-monitor .pc-file-pager button.pc-os-btn::before {');
    assert.notEqual(bat, -1);
    // 32px + 6px above and below = 44px
    assert.match(pc.slice(bat, pc.indexOf('}', bat)), /inset:\s*-6px -4px/);
    assert.match(pc, /\.pc-monitor button\.pc-os-btn \{[^}]*border:\s*2px solid/);
});

test('proof fixes: the notice is one line with an ellipsis, and short landscape gets the one-line grid row', () => {
    const n = rule('.notes-pager-notice');
    assert.match(n, /white-space:\s*nowrap/);
    assert.match(n, /overflow:\s*hidden/);
    assert.match(n, /text-overflow:\s*ellipsis/);
    assert.match(n, /line-height:\s*16px/);
    const at = css.indexOf('@media (orientation: landscape) and (max-height: 640px) {\n    .notes-minigame-nav-container--container {');
    assert.notEqual(at, -1, 'landscape container-row block');
    const block = css.slice(at, css.indexOf('\n}\n', at));
    assert.match(block, /grid-template-columns:\s*auto minmax\(0, 1fr\) auto/);
    assert.match(block, /width:\s*calc\(50vw/);
    assert.match(block, /\.notes-pager-notice\s*\{\s*grid-column:\s*1 \/ -1/);
    assert.doesNotMatch(block, /border-radius/);
});
