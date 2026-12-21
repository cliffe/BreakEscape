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
