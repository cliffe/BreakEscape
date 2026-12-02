// Network segmentation map: optional confirmText sets the confirm modal's first line; absent, the
// hospital default is unchanged.
// Run with: node --test test/js/nsm-confirm-text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;

const { NetworkSegmentationMapMinigame } = await import(pathToFileURL(join(here,
    '../../public/break_escape/js/minigames/network-segmentation-map/network-segmentation-map-minigame.js')).href);

const body = (params) => NetworkSegmentationMapMinigame.prototype._buildModalBodyHTML.call({ params });

test('default confirm text is the hospital wording', () => {
    assert.match(body({}), /^\s*This will disconnect all clinical zone systems from the enterprise network\.\n\s*<br\/><br\/>/);
});

test('a custom confirmText replaces it, escaped', () => {
    const html = body({ confirmText: 'Cut the <b>lab</b> link.' });
    assert.ok(html.includes('Cut the &lt;b&gt;lab&lt;/b&gt; link.'));
    assert.ok(!html.includes('clinical zone systems'));
});
