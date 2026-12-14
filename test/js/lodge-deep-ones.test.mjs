// The deep ones' wave in the lodge finale (eh_lodge, PQ 7e): accusation.waveNpcs lists ded_l_deep_1..3; onGoBelow.always
// reveals deep one N when the finale tier plus the altar waves reach N (fed: none). The old circle / backfire-figure order and
// the lodge_deep_hold wake hold are gone: Dagon wakes by proximity, so no tier carries wakeHoldGlobal.
// Run with: bin/test-js test/js/lodge-deep-ones.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';
import { parseHostileConfig } from '../../public/break_escape/js/systems/hostile-config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erbSrc = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function render(src) {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: src, encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const sc = render(erbSrc);
const npcs = Object.fromEntries(sc.rooms.lodge_undercroft.npcs.map((n) => [n.id, n]));
const TIERS = ['ded_l_manifest_dim', 'ded_l_manifest_waking', 'ded_l_manifest_risen', 'ded_l_manifest_stands'];
const holds = (c, g) => c === undefined || evaluateActionCondition(c, g);
const acc = sc.social.deduction.accusation;


function revealedDeep(tier, waves, extra = {}) {
    const g = { ...sc.globalVariables, pq_finale_tier: tier, pq_altar_waves: waves, ...extra };
    return acc.onGoBelow.always.filter((a) => a.type === 'reveal_hostiles' && holds(a.condition, g)).flatMap((a) => a.npcs).filter((id) => id.startsWith('ded_l_deep_'));
}

test('the three deep ones exist, hidden hostiles on the deep_one sprite, and each has a KO global', () => {
    for (const i of [1, 2, 3]) {
        const n = npcs[`ded_l_deep_${i}`];
        assert.ok(n, `ded_l_deep_${i}`);
        assert.equal(n.spriteSheet, 'deep_one');
        assert.equal(n.behavior.initiallyHidden, true);
        assert.equal(n.behavior.hostile.startHostile, true);
        assert.equal(n.globalVarOnKO, `lodge_ko_deep_${i}`);
        assert.equal(sc.globalVariables[`lodge_ko_deep_${i}`], false);
        assert.ok(n.position.x > 1 && n.position.y > 1);
    }
    assert.deepEqual(acc.waveNpcs, ['ded_l_deep_1', 'ded_l_deep_2', 'ded_l_deep_3']);
});

test('no Dagon tier carries a wake hold any more, and nothing sets or reads lodge_deep_hold', () => {
    for (const id of TIERS) assert.equal(npcs[id].behavior.hostile.wakeHoldGlobal, undefined, id);
    assert.equal(JSON.stringify(sc).includes('lodge_deep_hold'), false);
    assert.equal(JSON.stringify(sc).includes('lodge_circle_clear'), false);
    const deps = { combatConfig: { npc: { chaseRange: 700 } }, resolveChaseRange: (v, d) => v ?? d };
    assert.equal(parseHostileConfig({ hostile: {} }, deps).wakeHoldGlobal, undefined);
});

for (let tier = 0; tier <= 3; tier++) {
    for (let waves = 0; waves <= 3; waves++) {
        test(`tier ${tier}, ${waves} altar wave(s): ${Math.min(3, tier + waves)} deep one(s) are revealed going below`, () => {
            assert.deepEqual(revealedDeep(tier, waves), [1, 2, 3].filter((i) => i <= tier + waves).map((i) => `ded_l_deep_${i}`));
        });
    }
}

test('the fed route (lodge_fed) reveals no deep ones', () => {
    assert.deepEqual(revealedDeep(3, 3, { lodge_fed: true }), []);
});
