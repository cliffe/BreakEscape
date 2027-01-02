// The network map's sever confirm: the consequences and YES are on screen together on a short
// window. The box is capped to the window, only its text scrolls, and a cue says there is more.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../../public/break_escape/', import.meta.url);
const css = readFileSync(new URL('css/network-segmentation-map-minigame.css', root), 'utf8');
const js = readFileSync(new URL('js/minigames/network-segmentation-map/network-segmentation-map-minigame.js', root), 'utf8');
const rule = (sel) => {
    const at = css.indexOf('\n' + sel + ' {');
    assert.ok(at >= 0, sel + ' has a rule');
    return css.slice(at, css.indexOf('}', at));
};

const modal = rule('.nsm-modal');
assert.match(modal, /max-height: 100%/, 'the confirm is never taller than the window');
assert.match(modal, /flex-direction: column/);
assert.match(modal, /box-sizing: border-box/, 'the cap includes padding and border');
const body = rule('.nsm-modal > .nsm-modal-body');
assert.match(body, /overflow-y: auto/, 'only the text scrolls');
assert.match(body, /min-height: 0/, 'the text can shrink');
assert.match(rule('.nsm-modal > *'), /flex: none/, 'the title and YES keep their height');

const markup = js.slice(js.indexOf('<div class="nsm-modal">'), js.indexOf('id="nsm-modal-yes"'));
assert.ok(/nsm-modal-body">\s*\$\{this\._buildModalBodyHTML\(\)\}\s*<\/div>\s*<div class="nsm-modal-actions">/.test(markup),
    'YES sits after the scrolling text, not in it');
assert.match(js, /attachMoreBelowCue\([^)]*nsm-modal-body[^)]*\),\s*\{ anySize: true, footer: [^}]*nsm-modal-actions[^}]*\}\)/, 'a cue shows when text is below');
assert.match(js, /_moreBelow\?\.destroy\(\)/, 'the cue is removed with the window');
console.log('nsm-sever-window-fits: OK');
