// Phone-only layout points from the lab plays (844x390): a toast over an open panel is only as
// wide as its words, the folded objectives pill has two lines sideways, and a minigame's backdrop is solid.
// Run with: node test/js/phone-shared-points-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = (f) => readFileSync(new URL(`../../public/break_escape/css/${f}`, import.meta.url), 'utf8');
/** The body of the media block that starts at `at` */
function block(src, at) {
    let depth = 0;
    for (let i = src.indexOf('{', at); i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}' && --depth === 0) return src.slice(at, i + 1);
    }
    throw new Error('unclosed block');
}

test('a toast over an open panel fits its words, on phones only', () => {
    const src = css('notifications.css');
    const at = src.indexOf('body.hud-compact .notification.placed-over-panel {');
    assert.ok(at > 0);
    assert.match(src.slice(at, src.indexOf('}', at)), /width:\s*fit-content;\s*margin-left:\s*auto/);
    assert.ok(!/\n\.notification\.placed-over-panel\s*\{[^}]*fit-content/.test(src), 'desktop keeps its width');
});

test('the folded pill shows two lines sideways and stays 40px inside its frame', () => {
    const src = css('objectives.css');
    const b = block(src, src.indexOf('@media (max-height: 500px) and (orientation: landscape) {'));
    assert.match(b, /-webkit-line-clamp:\s*2/);
    assert.match(b, /white-space:\s*normal/);
    const pad = +b.match(/padding:\s*(\d+)px 8px/)[1];
    const text = +b.match(/\n\s*max-height:\s*(\d+)px/)[1];
    const min = +b.match(/min-height:\s*(\d+)px/)[1];
    assert.equal(text + 2 * pad + 2, min, 'two lines, the padding and the 2px line');
    assert.match(css('ui-themes.css'), new RegExp(`max-height: calc\\(${min}px \\+ 2 \\* var\\(--ui-square-px\\)\\)`), 'the cap it must fit');
});

test('a minigame covers the HUD completely on phones; desktop keeps its backdrop', () => {
    const src = css('minigames-framework.css');
    const base = src.indexOf('.minigame-container {');
    assert.match(src.slice(base, src.indexOf('}', base)), /rgba\(0, 0, 0, 0\.95\)/);
    const b = block(src, src.indexOf('@media (max-height: 500px), (max-width: 600px) {', base));
    assert.match(b, /^[^{]*\{\s*\.minigame-container\s*\{\s*background:\s*#000;/);
});
