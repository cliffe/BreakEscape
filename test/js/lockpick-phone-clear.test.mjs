// Phones: no teaching label, leader or feedback line over a pin or the key slot. Desktop unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/');
const imp = (f) => import(pathToFileURL(join(root, f)).href);
const { layoutClearLabels, layoutLockLabels, layoutTextScale, leaderLegs, segmentHitsRect } = await imp('js/minigames/lockpicking/label-layout.js');
const { measurePixelLabel } = await imp('js/minigames/lockpicking/pixel-label.js');
const chars = {};
for (const [c] of readFileSync(join(root, 'assets/fonts/gnf-bitmap/gnf.xml'), 'utf8').matchAll(/<char [^>]*>/g)) {
    const n = (k) => Number(c.match(new RegExp(`\\b${k}="(-?\\d+)"`))[1]);
    chars[n('id')] = { width: n('width'), height: n('height'), yOffset: n('yoffset'), xOffset: n('xoffset'), xAdvance: n('xadvance') };
}
const measure = (l, f) => measurePixelLabel(chars, l, f, 3, 1);
const pinXs = (n) => Array.from({ length: n }, (_, i) => 100 + 400 / (n + 1) * (0.75 + i));
const SLOT = { x: 100, y: 70, w: 400, h: 220 }; // springs, pins and keyway
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// canvas CSS widths measured live at 390x844, 844x390, 360x800 and 320x568
const SIZES = [[390, 390, 20], [844, 481, 30], [360, 360, 20], [320, 320, 20]];

for (const [name, css, top] of SIZES) for (const n of [3, 4, 5, 6, 7, 8]) {
    test(`labels clear of the pins and key slot (${name} wide, ${n} pins)`, () => {
        const view = { left: 0, top, right: 580, bottom: top + 340 };
        const r = layoutClearLabels({ scale: css / 580, pinXs: pinXs(n), view, measure });
        assert.equal(r.font, layoutTextScale(css / 580), 'text no smaller than before');
        const all = Object.entries(r.labels);
        assert.equal(all.length, 6);
        for (const [id, b] of all) {
            assert.ok(!hit(b, SLOT), `${id} box`);
            assert.ok(b.x >= view.left && b.x + b.w <= view.right && b.y >= view.top && b.y + b.h <= view.bottom, `${id} in view`);
            for (const leg of leaderLegs(b.leader)) assert.ok(!segmentHitsRect(leg, SLOT), `${id} leader`);
            for (const [other, o] of all) if (other !== id) {
                assert.ok(!hit(b, o), `${id} over ${other}`);
                assert.ok(!segmentHitsRect(b.leader, o), `${id} leader over ${other}`);
            }
        }
    });
}

test('desktop label positions are unchanged', () => {
    const want = { 3: [[397, 143], [1, 268], [161, 268], [142, 42], [226, 42], [338, 294]],
        5: [[439, 143], [1, 268], [161, 268], [117, 42], [188, 42], [246, 294]],
        6: [[451, 143], [1, 268], [161, 268], [110, 42], [179, 42], [220, 294]] };
    for (const n of [3, 5, 6]) {
        const r = layoutLockLabels({ scale: 1, pinXs: pinXs(n), view: { left: 0, top: 0, right: 600, bottom: 400 }, measure });
        assert.deepEqual(['shear', 'wrench', 'hook', 'spring', 'driver', 'key'].map((k) => [r.labels[k].x, r.labels[k].y]), want[n]);
    }
});

test('phones: the feedback line stays in its own place under the canvas', () => {
    const css = readFileSync(join(root, 'css/lockpicking.css'), 'utf8');
    assert.match(css, /@media \(max-width: 768px\), \(max-height: 560px\) \{\s*#phaser-game-container\.lockpicking-fit ~ \.lockpick-feedback \{\s*position: static;/);
});
