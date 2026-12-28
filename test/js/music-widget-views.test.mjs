// The music panel's two full-screen views: "Visualiser" and "Night Sea" (music-widget.js, music-widget.css).
// Run with: node test/js/music-widget-views.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const root = new URL('../../public/break_escape/', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

test('both buttons are real buttons in one row and each asks for its own view', async () => {
    const dom = new JSDOM('<!doctype html><body><div id="music-widget-btn-anchor"></div></body>');
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, MutationObserver: dom.window.MutationObserver, localStorage: undefined });
    globalThis.__views = [];
    const src = read('js/music/music-widget.js')
        .replace(/^import .*$/gm, '')
        .replace(/^/, "const MUSIC_CONFIG = { playlists: {} }; const setHudLabel = () => {}; const clearHudLabel = () => {};" +
            "const MusicController = { getState: () => null }; const BondVisualiser = { toggle: (v) => globalThis.__views.push(v) };\n");
    const { MusicWidget } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
    const w = new MusicWidget();
    w._loadUiSound = () => {};
    w.mount();
    const vis = document.getElementById('mw-vis-btn'), sea = document.getElementById('mw-sea-btn');
    assert.equal(vis.nextElementSibling, sea);
    assert.ok(vis.parentElement.classList.contains('mw-views'));
    assert.deepEqual([vis.tagName, sea.tagName], ['BUTTON', 'BUTTON']);
    assert.match(vis.textContent, /Visualiser/);
    assert.match(sea.textContent, /Night Sea/);
    w._showPanel(); sea.click();
    assert.equal(w._panelOpen, false);
    w._showPanel(); vis.click();
    assert.deepEqual(globalThis.__views, ['sea', 'vis']);
});

test('the pair is 16 px pixel font, 44 px tall on touch, square with 2px borders', () => {
    const css = read('css/music-widget.css');
    assert.match(css, /\.mw-views \.mw-btn \{[^}]*font-size: 16px/);
    assert.match(css, /pointer: coarse\)[\s\S]*\.mw-views \.mw-btn \{ min-height: 44px; \}/);
    assert.match(css, /\.mw-btn \{[^}]*border: 2px solid/);
    assert.doesNotMatch(css.match(/\.mw-views \.mw-btn \{[^}]*\}/)[0], /radius/);
});
