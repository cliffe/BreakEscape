// The network map's sever confirm, run against jsdom: the "more below" cue belongs to the text
// that scrolls, opening the window starts it at the top, YES is outside that text, and closing
// the map takes the cue away.
// Run with: node test/js/nsm-sever-window-dom.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = process.env.SWEEP_JS_ROOT || join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body><div id="mg"></div></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.requestAnimationFrame = (f) => dom.window.requestAnimationFrame(f);
window.gameState = { globalVariables: {} };
window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
window.playUISound = () => {};
const { NetworkSegmentationMapMinigame } = await import(pathToFileURL(join(js, 'minigames/network-segmentation-map/network-segmentation-map-minigame.js')).href);

test('the cue sits beside YES, follows the window opening, and goes when the map closes', () => {
    const mg = new NetworkSegmentationMapMinigame(document.getElementById('mg'), {
        consequences: ['One link goes down.', 'A second thing stops.']
    });
    mg.init();
    mg.start();
    const body = mg.container.querySelector('.nsm-modal-body');
    const cues = () => document.querySelectorAll('.nsm-modal-body .scroll-cue-below, .nsm-modal .scroll-cue-below');
    assert.equal(cues().length, 1);
    assert.ok(mg.container.querySelector('.nsm-modal-actions').contains(cues()[0]), 'the cue is on the YES row, off the text');
    assert.equal(body.contains(mg.container.querySelector('#nsm-modal-yes')), false, 'YES does not scroll away');

    let updates = 0;
    const update = mg._moreBelow.update;
    mg._moreBelow.update = () => { updates++; update(); };
    body.scrollTop = 40;
    mg._openModal();
    assert.equal(body.scrollTop, 0, 'it opens at the top of the text');
    assert.equal(updates, 1, 'the cue is measured once the window is open');

    mg.cleanup();
    assert.equal(cues().length, 0);
    assert.doesNotThrow(() => mg.cleanup(), 'a second close is harmless');
});
