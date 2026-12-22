// Phone sweep F1: on a 390x844 phone at DPR 2 the auto pixel scale fitted 780 device px to 640 and
// gave 1 device px per game px, half a CSS px: a 160 px room and fiddly taps. The auto scale is now
// never below round(dpr). Ordinary desktop windows and the player's Game zoom steps keep working.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { autoPixelScale } from '../../public/break_escape/js/utils/pixel-scale.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const at = (cssW, cssH, dpr, touch = true) => autoPixelScale({ deviceWidth: Math.round(cssW * dpr), deviceHeight: Math.round(cssH * dpr), dpr, touch });

test('phones get about one CSS px per game px, not half', () => {
    assert.equal(at(390, 844, 2), 2, 'upright DPR 2 phone');
    assert.equal(at(667, 375, 2), 2, 'sideways DPR 2 phone (already 2)');
    assert.equal(at(390, 844, 3), 3, 'upright DPR 3 phone');
    assert.equal(at(844, 390, 3), 3, 'sideways DPR 3 phone');
    assert.equal(at(360, 800, 1.5), 2, 'DPR 1.5 phone rounds up to 2');
});

test('ordinary desktop and laptop windows keep the fit scale', () => {
    const cases = [
        [1920, 950, 1, 2], [1366, 650, 1, 1], [1280, 600, 1, 1], [800, 600, 1, 1], [400, 300, 1, 1],
        [1536, 730, 1.25, 2], [1280, 600, 1.25, 2], [500, 400, 1.25, 1],
        [1280, 600, 1.5, 2], [1920, 950, 1.5, 3],
        [1440, 800, 2, 3], [1280, 650, 2, 3], [800, 600, 2, 3],
        [1024, 768, 2, 3], [768, 1024, 2, 2], [2560, 1080, 1, 2],
    ];
    for (const [w, h, dpr, want] of cases) assert.equal(at(w, h, dpr), want, `${w}x${h} at DPR ${dpr}`);
});

test('a mouse screen has no floor: a laptop window at 150% browser zoom keeps its view', () => {
    assert.equal(at(911, 433, 1.5, false), 1);
    assert.equal(at(911, 433, 1.5), 2, 'the same view on a touch screen');
    assert.equal(at(390, 844, 2, false), 1);
});

test('DPR 1 and 1.25 never change: the floor is 1 there', () => {
    for (const dpr of [1, 1.25]) {
        for (let w = 200; w <= 3000; w += 97) {
            for (let h = 150; h <= 2000; h += 83) {
                const deviceWidth = Math.round(w * dpr), deviceHeight = Math.round(h * dpr);
                const fit = Math.max(1, Math.round(Math.min(deviceWidth / 640, deviceHeight / 480)));
                assert.equal(autoPixelScale({ deviceWidth, deviceHeight, dpr, touch: true }), fit, `${w}x${h} at ${dpr}`);
            }
        }
    }
});

test('always a whole number of at least 1, even with no dpr', () => {
    for (const dpr of [undefined, 0, 1, 1.1, 1.75, 2.25, 2.625, 3, 4]) {
        const s = autoPixelScale({ deviceWidth: 300, deviceHeight: 300, dpr, touch: true });
        assert.ok(Number.isInteger(s) && s >= 1, `dpr ${dpr} gave ${s}`);
    }
});

test('main.js uses the helper and Game zoom can still step down from it', () => {
    const main = readFileSync(join(root, 'public/break_escape/js/main.js'), 'utf8');
    assert.match(main, /import \{ autoPixelScale \} from '\.\/utils\/pixel-scale\.js';/);
    assert.match(main, /const autoScale = autoPixelScale\(\{ deviceWidth, deviceHeight, dpr, touch: !!window\.matchMedia\?\.\('\(pointer: coarse\)'\)\.matches \}\);/);
    assert.match(main, /const scale = Math\.max\(1, autoScale \+ zoomStep\);/,
        'zoomStep -1 takes a DPR 2 phone from 2 back to 1');
});
