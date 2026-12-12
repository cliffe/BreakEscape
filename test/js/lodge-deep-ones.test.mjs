// The deep ones' wave in the lodge finale (eh_lodge): ded_l_deep_N rises only when eh_lodge_wrong_calls >= N, after the circle and
// the backfire figures are down, and every Dagon tier stays asleep (hostile.wakeHoldGlobal = lodge_deep_hold) until each spawned
// deep one is knocked out. No wrong call: no deep one, no hold, Dagon as before.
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

// a small trigger runner: set_global fires global_variable_changed triggers (once, where.value, condition), reveal_hostiles records ids
function world(wrongCalls, extra = {}, S = sc) {
    const g = { ...S.globalVariables, ...extra };
    const revealed = []; const fired = new Set(); const hints = [];
    function run(actions) {
        for (const a of actions) {
            if (!holds(a.condition, g)) continue;
            if (a.type === 'set_global') set(a.key, a.value);
            else if (a.type === 'reveal_hostiles') revealed.push(...a.npcs);
            else if (a.type === 'hint') hints.push(a.message);
        }
    }
    function set(key, value) {
        if (g[key] === value) return;
        g[key] = value;
        for (const t of S.triggers) {
            if (t.on !== `global_variable_changed:${key}` || fired.has(t.id)) continue;
            if (t.where && t.where.value !== value) continue;
            if (!holds(t.condition, g)) continue;
            if (t.once) fired.add(t.id);
            run(t.actions);
        }
    }
    // Finish writes the count the same way the onClose rows do
    g.deduction_wrong_calls = wrongCalls;
    run(S.social.deduction.stakes.onClose.filter((a) => a.type === 'set_global' && a.key === 'eh_lodge_wrong_calls'));
    return { g, set, revealed, hints, deep: () => revealed.filter((id) => id.startsWith('ded_l_deep_')) };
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
});

test('every Dagon fighting tier carries the wake hold; parseHostileConfig keeps it', () => {
    for (const id of TIERS) assert.equal(npcs[id].behavior.hostile.wakeHoldGlobal, 'lodge_deep_hold', id);
    const deps = { combatConfig: { npc: { chaseRange: 700 } }, resolveChaseRange: (v, d) => v ?? d };
    assert.equal(parseHostileConfig(npcs[TIERS[0]].behavior, deps).wakeHoldGlobal, 'lodge_deep_hold');
    assert.equal(parseHostileConfig({ hostile: {} }, deps).wakeHoldGlobal, undefined);
    const src = readFileSync(join(root, 'public/break_escape/js/systems/npc-behavior.js'), 'utf8');
    assert.ok(/!this\._wakeHeld\(\) && distanceSq < this\.config\.hostile\.aggroDistanceSq/.test(src), 'the chase test reads the hold');
});

for (const [backfire, label] of [[[], 'no favour backfired'], [['eh_end_a'], 'favour a backfired'], [['eh_end_a', 'eh_end_b'], 'both favours backfired']]) {
    for (const w of [0, 1, 2, 3]) {
        test(`${w} wrong call(s), ${label}: ${w} deep one(s) rise after the circle and backfire figures, Dagon waits for them`, () => {
            const extra = Object.fromEntries(backfire.map((k) => [k, true]));
            const wd = world(w, extra);
            assert.equal(wd.g.eh_lodge_wrong_calls, w);
            // nothing has risen before the circle is down
            assert.deepEqual(wd.deep(), []);
            wd.set('lodge_circle_clear', true);
            if (backfire.length) {
                // the backfire figures come first; the deep ones wait until each is down
                assert.deepEqual(wd.deep(), [], 'deep ones wait for the backfire figures');
                const order = ['a', 'b'].filter((x) => backfire.includes(`eh_end_${x}`));
                for (let i = 0; i < order.length; i++) {
                    assert.equal(wd.g.lodge_sent_clear, false);
                    wd.set(`lodge_ko_backfire_${order[i]}`, true);
                }
            }
            assert.equal(wd.g.lodge_sent_clear, true);
            assert.deepEqual(wd.deep(), [1, 2, 3].filter((i) => i <= w).map((i) => `ded_l_deep_${i}`), 'one deep one per wrong call');
            if (w === 0) {
                assert.equal(wd.g.lodge_deep_hold, false, 'no wrong call: Dagon is not held');
                return;
            }
            assert.equal(wd.g.lodge_deep_hold, true, 'Dagon is held while the deep ones stand');
            for (let i = 1; i <= w; i++) {
                assert.equal(wd.g.lodge_deep_hold, true, `still held before deep one ${i} falls`);
                wd.set(`lodge_ko_deep_${i}`, true);
            }
            assert.equal(wd.g.lodge_deep_hold, false, 'the last deep one down lets Dagon wake');
        });
    }
}

test('knocking the deep ones out in any order releases the hold only at the last one', () => {
    for (const order of [[3, 2, 1], [2, 3, 1], [2, 1, 3]]) {
        const wd = world(3);
        wd.set('lodge_circle_clear', true);
        assert.equal(wd.g.lodge_deep_hold, true);
        order.forEach((i, n) => {
            wd.set(`lodge_ko_deep_${i}`, true);
            assert.equal(wd.g.lodge_deep_hold, n === 2 ? false : true, `${order} after ${n + 1}`);
        });
    }
});

test('lodge_fed (the cutscene route) raises no deep ones and holds nothing', () => {
    const wd = world(3, { lodge_fed: true });
    wd.set('lodge_circle_clear', true);
    assert.deepEqual(wd.deep(), []);
    assert.equal(wd.g.lodge_deep_hold, false);
});

// R3 m1: the release must still match when the knob is lowered below the 3 wrong calls Finish can write
for (const knob of [1, 2]) {
    test(`fb_deep = ${knob}: with 3 wrong calls the hold is released by the last deep one that rises`, () => {
        const src = erbSrc.replace('<% fb_deep = 3 %>', `<% fb_deep = ${knob} %>`);
        assert.notEqual(src, erbSrc);
        const low = render(src);
        for (const calls of [1, 2, 3]) {
            const wd = world(calls, {}, low);
            wd.set('lodge_circle_clear', true);
            const rising = Math.min(calls, knob);
            assert.equal(wd.deep().length, rising, `${calls} wrong calls, knob ${knob}`);
            assert.equal(wd.g.lodge_deep_hold, true);
            for (let i = 1; i <= rising; i++) wd.set(`lodge_ko_deep_${i}`, true);
            assert.equal(wd.g.lodge_deep_hold, false, `${calls} wrong calls, knob ${knob}: Dagon is released`);
        }
    });
}
