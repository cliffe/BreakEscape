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
    assert.match(body({}), /^\s*<div class="nsm-modal-parts">\s*<div class="[^"]*">This will disconnect all clinical zone systems from the enterprise network\.<\/div>/);
});

test('a custom confirmText replaces it, escaped', () => {
    const html = body({ confirmText: 'Cut the <b>lab</b> link.' });
    assert.ok(html.includes('Cut the &lt;b&gt;lab&lt;/b&gt; link.'));
    assert.ok(!html.includes('clinical zone systems'));
});

test('consequencesLabel: default heading unchanged; custom shows, escaped', () => {
    assert.ok(body({}).includes('<span class="mg-section-label">CLINICAL CONSEQUENCES:</span>'));
    const html = body({ consequencesLabel: 'WHAT <i>BREAKS</i>:' });
    assert.ok(html.includes('<span class="mg-section-label">WHAT &lt;i&gt;BREAKS&lt;/i&gt;:</span>'));
    assert.ok(!html.includes('CLINICAL CONSEQUENCES'));
});

const panel = (params) => {
    const self = {
        params, ruleStates: {}, severed: false, rulesReviewedSet: false,
        container: { querySelector: () => self.el },
        el: { innerHTML: '' },
        _buildConsequenceItem: NetworkSegmentationMapMinigame.prototype._buildConsequenceItem,
    };
    NetworkSegmentationMapMinigame.prototype._updateConsequencePanel.call(self);
    return self.el.innerHTML;
};

test('rulesIntro: default sentence unchanged; custom shows, escaped, instructions kept', () => {
    const def = panel({ rules: [{ id: 'a' }, { id: 'b' }] });
    assert.match(def, /<span class="nsm-warn-text">2 legacy exception rules<\/span>\s*currently bridge enterprise and clinical zones\./);
    const html = panel({ rules: [{ id: 'a' }], rulesIntro: 'One <b>old</b> link remains.' });
    assert.ok(html.includes('One &lt;b&gt;old&lt;/b&gt; link remains.'));
    assert.ok(!html.includes('legacy exception'));
    assert.ok(html.includes('Click each orange dashed line'));
});
