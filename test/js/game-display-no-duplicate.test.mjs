// A read note opened twice with the same text is one overlay, so its X is the topmost thing and a
// tap on it closes it (sis02 NIS form: a second copy stacked over the first left the lower X under
// the upper backdrop; only Escape closed it). Different text still stacks.
// Also checks the X's CSS: positioned above the dialog's own content, and pixel-art (no radius).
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
const eng = mkdtempSync(join(tmpdir(), 'gd-nodup-'));
writeFileSync(join(eng, 'package.json'), '{"type":"module"}\n');
for (const f of ['systems/notifications.js', 'ui/modal-stack.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/overlay-open.js', 'ui/objectives-panel.js', 'ui/hud-lanes.js']) {
    mkdirSync(dirname(join(eng, f)), { recursive: true });
    writeFileSync(join(eng, f), readFileSync(join(js, f), 'utf8'));
}
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { gameDisplay } = await import(pathToFileURL(join(eng, 'systems/notifications.js')));
const useDom = () => { globalThis.window = dom.window; globalThis.document = dom.window.document; };
const count = () => document.querySelectorAll('.game-display-dialog').length;

test('the same note opened twice is one overlay, and one tap on the X closes it', async () => {
    useDom();
    const a = gameDisplay('Form text', 'NIS Notification Form', { html: true });
    const b = gameDisplay('Form text', 'NIS Notification Form', { html: true });
    assert.equal(count(), 1);
    assert.equal(a, b, 'both callers wait on the one overlay');
    document.querySelector('.game-modal-close').click();
    await a;
    assert.equal(count(), 0, 'nothing is left under it');
});

test('after it closes, the same note can be opened again', async () => {
    useDom();
    const a = gameDisplay('Again', 'T');
    document.querySelector('.game-modal-close').click();
    await a;
    const b = gameDisplay('Again', 'T');
    assert.equal(count(), 1);
    document.querySelector('.game-modal-close').click();
    await b;
});

test('different text still stacks', async () => {
    useDom();
    const a = gameDisplay('one', 'A');
    const b = gameDisplay('two', 'B');
    assert.equal(count(), 2);
    for (const _ of [1, 2]) document.querySelector('.game-display-dialog .game-modal-close').click();
    await Promise.all([a, b]);
    assert.equal(count(), 0);
});

test('the same text in plain and html mode is not treated as one note', async () => {
    useDom();
    const a = gameDisplay('x', 'T');
    const b = gameDisplay('x', 'T', { html: true });
    assert.equal(count(), 2);
    for (const _ of [1, 2]) document.querySelector('.game-modal-close').click();
    await Promise.all([a, b]);
});

test('the X is stacked above the dialog content and keeps the pixel-art look (no radius)', () => {
    const css = readFileSync(join(root, 'css/notifications.css'), 'utf8');
    const rule = css.match(/\.game-modal-close \{[^}]*\}/)[0];
    assert.match(rule, /position:\s*absolute/);
    assert.match(rule, /z-index:\s*2/);
    assert.doesNotMatch(rule, /border-radius/);
});
