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

// Combat slice 6 crowd numbers, authored (not generated): a revert of any of these fails here, whatever the golden says. A deliberate change edits
// this test, the ERB comment and the lodge tide sim together.
test('slice 6 authored pins: crowd, deep ones and backfire figures', () => {
    const hostile = (id) => npcs.find((n) => n.id === id).behavior.hostile;
    for (const id of ['ded_l_robed_doorman_1', 'ded_l_robed_doorman_2', 'ded_l_robed_figure_1', 'ded_l_robed_figure_2']) {
        const h = hostile(id);
        assert.deepEqual([h.attackDamage, h.attackCooldown, h.fightStyle, h.maxHP], [5, 3600, 'brawler', 30], id);
    }
    for (const id of ['ded_l_deep_1', 'ded_l_deep_2', 'ded_l_deep_3']) {
        const h = hostile(id);
        assert.deepEqual([h.attackDamage, h.attackCooldown, h.fightStyle, h.maxHP], [7, 3500, 'slugger', 30], id);
    }
    for (const id of ['ded_l_backfire_a', 'ded_l_backfire_b']) {
        const h = hostile(id);
        assert.deepEqual([h.attackDamage, h.fightStyle, h.attackCooldown], [4, 'guarded', undefined], id);
    }
    assert.deepEqual(sc.playerRegen, { delayMs: 6000, tickMs: 1000, hpPerTick: 1, capFraction: 0.6 });
});

test('the deep ones keep their own damage and cooldown whatever the crowd keys are set to', () => {
    const flip = (pairs) => {
        let src = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
        for (const [a, b] of pairs) { assert.ok(src.includes(a), a); src = src.replace(a, b); }
        const q = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: src, encoding: 'utf8', env: plainRubyEnv() });
        assert.equal(q.status, 0, q.stderr);
        return Object.values(JSON.parse(q.stdout).rooms).flatMap((room) => room.npcs || []);
    };
    const x = flip([['<% fb_crowd_damage = 5 %>', '<% fb_crowd_damage = 9 %>'], ['<% fb_crowd_cooldown = 3600 %>', '<% fb_crowd_cooldown = 1000 %>']]);
    const of = (id) => x.find((n) => n.id === id).behavior.hostile;
    assert.deepEqual([of('ded_l_robed_doorman_1').attackDamage, of('ded_l_robed_doorman_1').attackCooldown], [9, 1000], 'the flip reaches the crowd');
    for (const id of ['ded_l_deep_1', 'ded_l_deep_2', 'ded_l_deep_3']) assert.deepEqual([of(id).attackDamage, of(id).attackCooldown], [7, 3500], id);
    const y = flip([['<% fb_deep_damage = 7 %>', '<% fb_deep_damage = 8 %>'], ['<% fb_deep_cooldown = 3500 %>', '<% fb_deep_cooldown = 2500 %>']]);
    const oy = (id) => y.find((n) => n.id === id).behavior.hostile;
    assert.deepEqual([oy('ded_l_deep_1').attackDamage, oy('ded_l_deep_1').attackCooldown, oy('ded_l_robed_doorman_1').attackDamage], [8, 2500, 5]);
});
