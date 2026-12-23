// eh_lodge: the terrace wall lantern goes out with the lamp in Eddie's scene. A scenario object claims the lantern
// in the room map and swaps to the unlit picture on lodge_deep_a_lamp_out. It stays decor (no hand cursor, no tap).
// Run with: bin/test-js test/js/eh-lodge-terrace-lantern.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { renderScenario, root } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('eh_lodge');
const skip = error || false;
const assets = join(root, 'public/break_escape/assets');
const ID = 'lodge_terrace_lantern';
const KEY = 'eh_lodge_caged_lantern';
const lantern = () => scenario.rooms.lodge_terrace.objects.find((o) => o.id === ID);
const pngSize = (key) => {
    const b = readFileSync(join(assets, 'objects', `${key}.png`));
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

test('the lantern object claims the one lantern in the terrace map', { skip }, () => {
    const map = JSON.parse(readFileSync(join(assets, 'rooms', `${scenario.rooms.lodge_terrace.type}.json`), 'utf8'));
    const image = {};
    for (const ts of map.tilesets) for (const t of ts.tiles || []) image[ts.firstgid + t.id] = t.image || '';
    const inMap = map.layers.flatMap((l) => (l.objects || []).map((o) => [l.name, image[o.gid] || '']))
        .filter(([, img]) => img.endsWith(`/${KEY}.png`));
    assert.deepEqual(inMap.map(([layer]) => layer), ['items']);
    const claims = scenario.rooms.lodge_terrace.objects.filter((o) => o.type === KEY || o.sprite === KEY);
    assert.deepEqual(claims.map((o) => o.id), [ID]);
    assert.equal(lantern().position, undefined, 'it keeps the place the map gives it');
});

test('it swaps to an unlit picture of the same size on the lamp-out global', { skip }, () => {
    assert.equal(scenario.globalVariables.lodge_deep_a_lamp_out, false);
    assert.deepEqual(lantern().spriteVariants, [{ condition: 'globalVars.lodge_deep_a_lamp_out', value: `${KEY}_out` }]);
    assert.ok(existsSync(join(assets, 'objects', `${KEY}_out.png`)));
    assert.deepEqual(pngSize(`${KEY}_out`), pngSize(KEY));
});

test('it is decor: inert, and its id is named nowhere else (that would make it tappable)', { skip }, async () => {
    const { isInertScenarioObject } = await import(join(root, 'public/break_escape/js/utils/inert-object.js'));
    assert.equal(isInertScenarioObject(lantern()), true);
    assert.equal(JSON.stringify(scenario).split(ID).length - 1, 1);
});
