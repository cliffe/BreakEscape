// Run: node test/js/dusting-glass-surface.test.mjs
// A clear-glass dusting surface (m06 press clipping behind frame glass).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SURFACES, POWDERS, surfaceForObject, contrastFactor, wrongPowderReason } from '../../public/break_escape/js/minigames/dusting/dusting-model.js';
import { SURFACE_SLOT, ART_SLOTS } from '../../public/break_escape/js/minigames/dusting/dusting-art.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('fingerprintSurface "glass" selects the glass surface', () => {
    assert.equal(surfaceForObject({ type: 'notes', fingerprintSurface: 'glass' }), 'glass');
    assert.equal(surfaceForObject({ scenarioData: { type: 'notes', fingerprintSurface: 'glass' } }), 'glass');
    assert.equal(SURFACES.glass.label, 'Clear glass');
    assert.ok(SURFACES.glass.smooth);
});

test('type-based fallback is unchanged: notes without a surface stay glossy_light', () => {
    assert.equal(surfaceForObject({ type: 'notes' }), 'glossy_light');
});

test('glass has the same field set as glossy_light and black powder suits it', () => {
    assert.deepEqual(Object.keys(SURFACES.glass).sort(), Object.keys(SURFACES.glossy_light).sort());
    assert.equal(SURFACES.glass.bestPowder, 'black');
    assert.equal(contrastFactor('black', 'glass'), 1);
    assert.equal(contrastFactor('silver', 'glass'), 0.85);
    assert.equal(wrongPowderReason('black', 'glass'), null);
    assert.match(wrongPowderReason('silver', 'glass'), /Silver powder on clear glass: low contrast/);
    assert.ok(POWDERS.black.tools.length > 0);
});

test('glass has an art slot', () => {
    assert.ok(ART_SLOTS[SURFACE_SLOT.glass]);
});

test('the scenario schema accepts "glass" as a fingerprintSurface', () => {
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    const walk = (n) => {
        if (n && typeof n === 'object') {
            if (n.fingerprintSurface) return n.fingerprintSurface;
            for (const v of Object.values(n)) { const r = walk(v); if (r) return r; }
        }
        return null;
    };
    const def = walk(schema);
    assert.ok(def.enum.includes('glass'));
    assert.deepEqual([...def.enum].sort(), Object.keys(SURFACES).sort());
});

// Review R1: render the art on a stub 2D context and check it stays a light backing, since the
// minigame picks its ridge colours from the brightness of pixel (0,0) (dusting-game.js: luma > 150,
// weights 0.3/0.59/0.11), and uses the mean luma elsewhere.
function stubCanvas(w, h) {
    const px = new Float64Array(w * h * 3);
    const parse = (s) => {
        let m = /^#([0-9a-f]{6})$/i.exec(s);
        if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255, 1]; }
        m = /^rgba?\(([^)]+)\)$/i.exec(s);
        if (m) { const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
        throw new Error(`unparsed fillStyle ${s}`);
    };
    const c = {
        fillStyle: '#000000', globalAlpha: 1, imageSmoothingEnabled: false,
        fillRect(x0, y0, rw, rh) {
            const [r, g, b, a0] = parse(c.fillStyle); const a = a0 * c.globalAlpha;
            for (let y = Math.max(0, Math.floor(y0)); y < Math.min(h, Math.ceil(y0 + rh)); y++) {
                for (let x = Math.max(0, Math.floor(x0)); x < Math.min(w, Math.ceil(x0 + rw)); x++) {
                    const i = (y * w + x) * 3;
                    px[i] = px[i] * (1 - a) + r * a; px[i + 1] = px[i + 1] * (1 - a) + g * a; px[i + 2] = px[i + 2] * (1 - a) + b * a;
                }
            }
        },
        save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, fill() {}, stroke() {},
    };
    const luma = (i) => 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2];
    const meanLuma = () => { let s = 0; for (let i = 0; i < px.length; i += 3) s += luma(i); return s / (w * h); };
    const cornerLuma = () => luma(0);
    return { c, meanLuma, cornerLuma };
}

test('the glass art draws without error and reads as a light backing', () => {
    const slot = ART_SLOTS[SURFACE_SLOT.glass];
    const { c, meanLuma, cornerLuma } = stubCanvas(slot.w, slot.h);
    slot.draw(c, slot.w, slot.h);
    assert.ok(cornerLuma() > 150, `pixel (0,0) luma ${cornerLuma().toFixed(1)} sets surfaceLight and should be above 150`);
    assert.ok(meanLuma() > 150, `mean luma ${meanLuma().toFixed(1)} should be above 150`);
});

test('the surface description does not describe the object behind the glass', () => {
    assert.doesNotMatch(SURFACES.glass.description, /paper/i);
});
