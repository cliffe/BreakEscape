// Sideways phones: the post-it and its button sit beside the machine list, not under it, so the machine's
// row is not cut through. Desktop, upright phones and narrow short screens keep the stacked layout.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const css = readFileSync(new URL('../../public/break_escape/css/vm-launcher-minigame.css', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
const start = css.indexOf('@media (max-height: 500px) and (min-width: 560px)');
assert.ok(start > 0, 'a short, wide screen has its own layout');

let depth = 0;
let end = css.indexOf('{', start);
do {
    if (css[end] === '{') depth++;
    if (css[end] === '}') depth--;
    end++;
} while (depth > 0 && end < css.length);
const block = css.slice(start, end);
const outside = css.slice(0, start) + css.slice(end);

const rule = (source, selector) => {
    const at = source.split('}').find(r => r.slice(0, r.lastIndexOf('{')).split('{').pop().split(',').some(s => s.trim() === selector));
    assert.ok(at, `${selector} has a rule`);
    return at.slice(at.lastIndexOf('{') + 1);
};

assert.match(rule(block, '.vm-launcher-frame'), /display:\s*grid/);
assert.match(rule(block, '.vm-launcher-frame'), /grid-template-rows:\s*auto auto minmax\(0, 1fr\)/, 'the last row gives way, so the list scrolls inside the frame');
assert.match(rule(block, '.vm-launcher-frame:has(> .minigame-controls)'), /grid-template-columns:\s*minmax\(0, 1fr\) calc\(200px/, 'the side column keeps its width when the note is dragged out');
assert.match(rule(block, '.vm-launcher-frame > .vm-launcher'), /grid-row:\s*2 \/ span 2/, 'the list runs the full height beside the post-it');
assert.match(rule(block, '.vm-launcher-frame > .minigame-controls'), /grid-column:\s*2/);
assert.match(rule(block, '.vm-launcher-frame > .minigame-controls'), /align-self:\s*end/, 'the button stays put when the post-it is pinned');
for (const note of ['.vm-launcher-frame > .postit-note', '.vm-launcher-frame > .postit-note.vm-postit-overlay']) {
    const body = rule(block, note);
    assert.match(body, /position:\s*relative/, `${note} takes a place in the layout`);
    assert.doesNotMatch(body, /grid-(row|column|area)/, `${note} is not placed: a dragged note is measured from the frame`);
}
assert.doesNotMatch(block.slice(block.indexOf('{')), /max-height:/, 'the frame keeps its own height cap');
assert.doesNotMatch(rule(outside, '.vm-launcher-frame'), /display:\s*grid/, 'other screens keep the stacked layout');

console.log('PASS vm-launcher-short-screen');
