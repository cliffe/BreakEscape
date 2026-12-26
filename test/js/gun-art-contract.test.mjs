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
// Every gun-only atlas a free pose names is preloaded and has the frames it names (tools/gun_anchors.py pack)
const anchors = JSON.parse(readFileSync(new URL('assets/characters/gun_anchors.json', root), 'utf8'));
const named = new Set();
for (const [look, byDir] of Object.entries(anchors)) {
    for (const [compass, entry] of Object.entries(byDir)) {
        if (!entry?.atlas) continue;
        named.add(entry.atlas);
        const frames = JSON.parse(readFileSync(new URL(`assets/characters/${entry.atlas}.json`, root), 'utf8')).frames;
        assert.ok(frames[entry.pose ?? compass], `${look} ${compass}: ${entry.atlas} has ${entry.pose ?? compass}`);
        for (const f of Object.values(frames)) assert.deepEqual([f.frame.w, f.frame.h], [80, 80], `${entry.atlas} frames are 80 x 80`);
    }
}
assert.deepEqual([...named], ['gun_pose_female_scientist_v2']);
for (const key of named) {
    assert.ok(game.includes(`this.load.atlas('${key}', 'characters/${key}.png', 'characters/${key}.json')`), `${key} is preloaded`);
    assert.ok(existsSync(new URL(`assets/characters/${key}.png`, root)), `${key}.png exists`);
}
// The scientist's own atlas keeps its everyday use frames
const sci = JSON.parse(readFileSync(new URL('assets/characters/female_scientist_v2.json', root), 'utf8')).frames;
for (const dir of ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']) {
    assert.ok(sci[`pose_use_${dir}_frame_000`], `female_scientist_v2 pose_use_${dir}`);
}
console.log('gun-art-contract: ok');
