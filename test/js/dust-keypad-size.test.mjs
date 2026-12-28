// DUST KEYPAD button and the dusting view read at the game's normal zoom: pixel fonts at whole
// multiples of their grid, icons at whole-number scales. Run with: node test/js/dust-keypad-size.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const pub = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const pinCss = readFileSync(join(pub, 'css/pin.css'), 'utf8');
const dustCss = readFileSync(join(pub, 'css/dusting.css'), 'utf8');
const game = readFileSync(join(pub, 'js/minigames/dusting/dusting-game.js'), 'utf8');

const rule = (css, sel) => {
    const i = css.indexOf(sel + ' {');
    assert.ok(i >= 0, sel);
    return css.slice(i, css.indexOf('}', i));
};

test('DUST KEYPAD label is a pixel font at 24px (3 x the 8px grid)', () => {
    const r = rule(pinCss, '.pin-minigame-dust-button');
    assert.match(r, /Press Start 2P/);
    assert.match(r, /font-size: 24px/);
    assert.doesNotMatch(r, /border-radius/);
});

test('DUST KEYPAD icon is the 10x24 kit at 2x (48px tall), auto width, pixelated', () => {
    const r = rule(pinCss, '.pin-minigame-dust-icon');
    assert.match(r, /height: 48px/);
    assert.match(r, /width: auto/);
    assert.match(r, /image-rendering: pixelated/);
});

test('dusting view: headings and tool icons are larger, whole scales', () => {
    assert.match(rule(dustCss, '.dusting-root'), /font-size: 24px/);
    assert.match(rule(dustCss, '.dusting-panel h3'), /font-size: 16px/);
    assert.match(game, /data-slot="\$\{slot\}" data-scale="2"/);
    assert.match(game, /data-slot="tape-roll" data-scale="1"/);   // one text line beside it: 1x keeps the Lift step on screen at 768
    assert.equal(game.match(/data-scale="1"/g).length, 1);   // only the tape roll
});
