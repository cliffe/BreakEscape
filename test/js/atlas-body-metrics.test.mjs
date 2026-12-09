// Frame-size-derived NPC body, offset, depth padding and KO drop (utils/constants.js
// atlasBodyMetrics / spritePaddingBottom, systems/npc-direction.js koOriginShiftFor).
// An 80x80 atlas must give the old hard-coded numbers; a big atlas (a large cell such as Dagon's 128x128, or the old 176x176 test numbers, with the
// feet on row 135 and a koDrop of 0 in its meta) gets a feet-anchored body.
// Run with: node test/js/atlas-body-metrics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const { atlasBodyMetrics, spritePaddingBottom, SPRITE_PADDING_BOTTOM_ATLAS, SPRITE_PADDING_BOTTOM_LEGACY } =
    await import(pathToFileURL(join(js, 'utils/constants.js')).href);
const { koOriginShiftFor } = await import(pathToFileURL(join(js, 'systems/npc-direction.js')).href);

test('80x80 atlas keeps the old body, offset and padding', () => {
    const m = atlasBodyMetrics(80, 80);
    assert.deepEqual([m.bodyW, m.bodyH, m.offsetX, m.offsetY, m.paddingBottom, m.koDrop], [20, 10, 30, 66, 6, 40]);
    assert.equal(m.feetY, 69);
    // meta that says the same thing changes nothing
    assert.deepEqual(atlasBodyMetrics(80, 80, 69, 40), m);
});

test('176x176 atlas with feet on row 135 gets a 40x14 body straddling the feet', () => {
    const m = atlasBodyMetrics(176, 176, 135, 0);
    assert.equal(m.bodyW, 40);
    assert.equal(m.bodyH, 14);
    assert.equal(m.offsetX, 68);          // centred in the cell
    assert.equal(m.offsetY, 130);         // feet - 5
    assert.equal(m.paddingBottom, 36);    // depth line 5px under the feet: 176 - 135 - 5
    assert.equal(m.koDrop, 0);
});

test('a big atlas without feet meta falls back to frameH - 11', () => {
    const m = atlasBodyMetrics(128, 128);
    assert.equal(m.feetY, 117);
    assert.equal(m.koDrop, 40);
});

test('depth line sits 5px under the feet for both sizes', () => {
    for (const [w, h, feet] of [[80, 80, 69], [176, 176, 135]]) {
        const m = atlasBodyMetrics(w, h, feet);
        assert.equal(h - m.paddingBottom, feet + 5);
    }
});

test('spritePaddingBottom: per-sprite value, else atlas or legacy default', () => {
    assert.equal(spritePaddingBottom({ _paddingBottom: 36 }), 36);
    assert.equal(spritePaddingBottom({ isAtlas: true }), SPRITE_PADDING_BOTTOM_ATLAS);
    assert.equal(spritePaddingBottom({}), SPRITE_PADDING_BOTTOM_LEGACY);
    assert.equal(spritePaddingBottom(null), SPRITE_PADDING_BOTTOM_LEGACY);
});

test('koOriginShiftFor: half the height by default, the per-sprite drop otherwise', () => {
    assert.equal(koOriginShiftFor({ displayHeight: 80 }), 0.5);
    assert.equal(koOriginShiftFor(null), 0.5);
    assert.equal(koOriginShiftFor({ _koDropPx: 0, displayHeight: 176 }), 0);
    assert.equal(koOriginShiftFor({ _koDropPx: 44, displayHeight: 176 }), 0.25);
});
