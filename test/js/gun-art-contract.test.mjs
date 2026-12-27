// The revolver art matches what player-poses.js and player-gun.js draw. Run: node test/js/gun-art-contract.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FIRE_TEXTURES } from '../../public/break_escape/js/systems/player-poses.js';
import { HIT_SPARK } from '../../public/break_escape/js/systems/player-gun.js';

const root = new URL('../../public/break_escape/', import.meta.url);
const game = readFileSync(new URL('js/core/game.js', root), 'utf8');
const atlas = JSON.parse(readFileSync(new URL('assets/characters/gun_revolver.json', root), 'utf8'));

for (const dir of ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']) {
    const f = atlas.frames[dir];
    assert.ok(f, `frame ${dir}`);
    assert.ok(f.pivot.x > 0 && f.pivot.x < 1 && f.pivot.y > 0 && f.pivot.y < 1, `${dir} pivot on the grip`);
}
assert.ok(game.includes(`this.load.atlas('${FIRE_TEXTURES.gun}', 'characters/gun_revolver.png', 'characters/gun_revolver.json')`));
for (const key of [FIRE_TEXTURES.flash, HIT_SPARK, 'revolver']) {
    assert.ok(game.includes(`this.load.image('${key}', 'objects/${key}.png')`), `${key} is loaded`);
    assert.ok(existsSync(new URL(`assets/objects/${key}.png`, root)), `${key}.png exists`);
}
console.log('gun-art-contract: ok');
