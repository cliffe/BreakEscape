// Phone landscape room for the choices (be0/chat-choices): at 844x390 three or more choices show
// under a greeting, at 667x375 three with the last one in view. Checks the block's rules stay in
// place and that desktop and the upright phone get none of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const css = readFileSync(join(root, 'public/break_escape/css/person-chat-minigame.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function blocksOf(query) {
    const out = [];
    let from = 0;
    for (;;) {
        const start = css.indexOf(query, from);
        if (start < 0) return out;
        let depth = 0, end = start;
        for (let i = css.indexOf('{', start); i < css.length; i++) {
            if (css[i] === '{') depth++;
            if (css[i] === '}' && --depth === 0) { end = i; break; }
        }
        out.push(css.slice(css.indexOf('{', start) + 1, end));
        from = end;
    }
}
const parse = (text) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
const LAND = '@media (min-width: 600.02px) and (max-height: 520px)';
const SMALL = '@media (min-width: 600.02px) and (max-width: 720px) and (max-height: 520px)';
const land = blocksOf(LAND);
const own = parse(land[1] || '');
const B = (sel) => own.filter((r) => r.sel === sel).map((r) => r.body).join(';');

test('the choices block is a second landscape block, apart from the original', () => {
    assert.equal(land.length, 2);
    assert.match(parse(land[0]).map((r) => r.body).join(), /--pc-caption-col:\s*60%/, 'the original column stays 60%');
});
test('the shell header goes and the game area fills the window, for person chat only', () => {
    assert.match(B('.minigame-container[data-minigame="person-chat"] > .minigame-header'), /display:\s*none/);
    assert.match(B('.minigame-container[data-minigame="person-chat"] > .minigame-game-container'), /margin:\s*0/);
});
test('tighter padding keeps room for the focus ring and a 40px touch target', () => {
    assert.match(B('.person-chat-choice-button'), /padding-top:\s*4px/);
    assert.match(B('.person-chat-caption-area'), /padding-top:\s*4px/);
    assert.match(B('.person-chat-choices-container'), /gap:\s*4px/);
    assert.match(css, /min-height:\s*40px/);
});
test('five replies fit at 844x390: the gaps give back the 6px they ran over', () => {
    const gap = (rules, sel) => Number([...rules.filter((r) => r.sel.split(',').map((x) => x.trim()).includes(sel))
        .map((r) => r.body).join(';').matchAll(/(?<![-\w])gap:\s*(\d+)px/g)].pop()?.[1]);
    const before = parse(land[0]);
    let saved = 0;
    for (const sel of ['.person-chat-talk-right', '.person-chat-caption-content']) saved += gap(before, sel) - gap(own, sel);
    assert.ok(saved >= 6, `saved ${saved}px`);
});
test('"More below" sits beside the column, not over it, and the column no longer stops short', () => {
    assert.match(B('.person-chat-caption-area:has(+ .person-chat-more:not([hidden]))'), /bottom:\s*0/);
    assert.match(B('.person-chat-caption-area:has(+ .person-chat-more:not([hidden]))'), /max-height:\s*100%/);
    const more = B('.person-chat-more:not([hidden])');
    assert.match(more, /left:\s*auto/);
    assert.match(more, /right:\s*16px/);
    assert.match(more, /height:\s*44px/);
    assert.match(more, /border:\s*2px solid/);
});
test('667-class: a 66% column and a 16px line only while replies are up', () => {
    const small = parse(blocksOf(SMALL)[0] || '');
    const S = (sel) => small.filter((r) => r.sel === sel).map((r) => r.body).join(';');
    assert.match(S('.person-chat-root'), /--pc-caption-col:\s*66%/);
    const line = S('.person-chat-caption-area:has(.person-chat-choices-container[style*="flex"]) .person-chat-dialogue-text');
    assert.match(line, /font-size:\s*16px/);
    assert.match(line, /line-height:\s*20px/);
});
test('pixel-art rule: no radius, no blur in the new blocks', () => {
    for (const b of [land[1], blocksOf(SMALL)[0]]) {
        assert.doesNotMatch(b, /border-radius:\s*[1-9]/);
        assert.doesNotMatch(b, /blur\(/);
    }
});
