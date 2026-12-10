// eh_lodge: every NPC drawn from a large atlas (frameSize/feetY in the atlas JSON meta: dagon, deep_one)
// must not be offered as a player avatar (the player body is hard-coded for 80px). The four hostile Dagon
// tiers are unpushable (behavior.pushable:false) but never immovable: an immovable chaser walks through walls.
// The stationary fed stage is immovable.
// Run with: bin/test-js test/js/eh-lodge-dagon-npcs.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const npcs = Object.values(sc.rooms).flatMap((room) => room.npcs || []);

function isLarge(sheet) {
    const f = join(root, 'public/break_escape/assets/characters', `${sheet}.json`);
    if (!existsSync(f)) return false;
    const meta = JSON.parse(readFileSync(f, 'utf8')).meta || {};
    return !!(meta.frameSize || meta.feetY);
}

test('NPCs on a large atlas are withheld from the avatar catalogue', () => {
    const large = npcs.filter((n) => isLarge(n.spriteSheet));
    assert.ok(large.length >= 5, 'the five Dagon tiers are found');
    for (const n of large) assert.equal(n.unlockableAvatar, false, n.id);
});

test('hostile dagon tiers: pushable:false, never immovable; the fed stage is immovable', () => {
    const dagons = npcs.filter((n) => n.spriteSheet === 'dagon');
    assert.equal(dagons.length, 5);
    for (const n of dagons) {
        if (n.id === 'ded_l_manifest_fed') {
            assert.equal(n.behavior?.immovable, true, n.id);
        } else {
            assert.notEqual(n.behavior?.immovable, true, `${n.id} must collide with walls`);
            assert.equal(n.behavior?.pushable, false, n.id);
            assert.ok(n.behavior?.hostile, n.id);
        }
    }
});
