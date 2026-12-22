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
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';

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
test('slice 6 authored pins: crowd and deep ones (the robed figures and backfire figures went with the old ending, PQ 7e)', () => {
    const hostile = (id) => npcs.find((n) => n.id === id).behavior.hostile;
    for (const id of ['ded_l_robed_doorman_1', 'ded_l_robed_doorman_2']) {
        const h = hostile(id);
        assert.deepEqual([h.attackDamage, h.attackCooldown, h.fightStyle, h.maxHP], [5, 3600, 'brawler', 40], id); // doormen 40 (live G1, 11 Dec)
    }
    for (const id of ['ded_l_deep_1', 'ded_l_deep_2', 'ded_l_deep_3']) {
        const h = hostile(id);
        assert.deepEqual([h.attackDamage, h.attackCooldown, h.fightStyle, h.maxHP], [7, 3500, 'slugger', 30], id);
    }
    for (const id of ['ded_l_robed_figure_1', 'ded_l_robed_figure_2', 'ded_l_backfire_a', 'ded_l_backfire_b']) assert.equal(npcs.find((n) => n.id === id), undefined, `${id} is gone`);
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

// ---- Combat slice 7 (Dagon B4): the four Dreamer tiers carry phases, a boss bar and kept damage. Authored pins: a deliberate change
// (the sim's tuning order, plan section 6) edits these numbers, the ERB variables and the lodge tide sim together.
const H = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/hostile-phases.js')).href);
const A = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/npc-area-attack.js')).href);
const TIERS = ['dim', 'waking', 'risen', 'stands'];
const tier = (t) => npcs.find((n) => n.id === `ded_l_manifest_${t}`);
const hostileOf = (t) => tier(t).behavior.hostile;

test('every Dreamer tier has a boss bar, kept damage and its line', () => {
    const titles = { dim: 'The shadow of Dagon - low tide', waking: 'Dagon - rising tide', risen: 'Dagon of the Deep - high tide', stands: 'Father Dagon - full tide' }; // tide-story: the bar names the tide
    for (const t of TIERS) {
        const h = hostileOf(t);
        assert.equal(h.bossBar, titles[t], t);
        assert.equal(h.keepDamageOnRespawn, true, t);
        assert.equal(typeof h.keptDamageLine, 'string', t);
        assert.ok(h.keptDamageLine.length > 0 && h.keptDamageLine.length <= 120, t);
    }
});

test('HP pins: dim 80 (full start), then 85, 90, 80 (Dagon round 4: blockChip lets melee damage rise so a masher loses)', () => {
    assert.deepEqual([hostileOf('dim').maxHP, hostileOf('dim').startHP], [80, undefined]); // tide-story: was 100; low water has the fewest HP (tied with stands), no phases and no guard
    assert.deepEqual(['waking', 'risen', 'stands'].map((t) => hostileOf(t).maxHP), [85, 90, 80]); // tide-story: waking was 120 // round 6: risen and stands cut from 125 and 140 to shorten careful fights; R7d: stands 90 to 80
    assert.deepEqual(TIERS.map((t) => hostileOf(t).blockChip), [2, 2, 3, 3], 'a blocked hit lets only a few HP through, whatever the swing damage');
    const stands = hostileOf('stands');
    assert.ok(stands.phases.at(-1).set.attackDamage >= stands.attackDamage, 'stands phase 3 is never weaker than phase 1');
    for (const t of TIERS) for (const p of hostileOf(t).phases || []) assert.ok(!('maxHP' in p.set) && !('startHP' in p.set), `${t}: a phase never sets HP`);
});

test('the phase tables: fractions, patches and the story entry per tier', () => {
    assert.equal(hostileOf('dim').phases, undefined, 'dim stays a one-phase brawler');
    assert.equal(hostileOf('dim').fightStyle, 'guarded');
    const phases = (t) => hostileOf(t).phases.map((p) => [p.atHPFraction, p.set]);
    assert.deepEqual(phases('waking'), [[0.5, { guardReactivity: 0.7, areaAttack: { cooldownMs: 7000 } }]]);
    assert.deepEqual(phases('risen'), [
        [0.66, { guardReactivity: 0.7 }],
        [0.33, { windupScale: 0.8, recoveryMs: 1400, areaAttack: { cooldownMs: 6000 } }]]);
    assert.deepEqual(phases('stands'), [
        [0.66, { guardReactivity: 0.8 }],
        [0.33, { tint: '#7fd03a', windupScale: 0.75, recoveryMs: 1400, attackDamage: 50, areaAttack: { cooldownMs: 6000 } }]]);
    assert.deepEqual(['waking', 'risen', 'stands'].map((t) => [hostileOf(t).fightStyle, hostileOf(t).guardBreakAt, hostileOf(t).guardReactivity]),
        [['guarded', 50, 0], ['guarded', 80, 0], ['guarded', 160, 0.55]]);   // 11 Dec: stands phase 1 reactivity 0.4 -> 0.55 (BE0, D2 mash tune)
    assert.deepEqual(['waking', 'risen', 'stands'].map((t) => [hostileOf(t).areaAttack.damage, hostileOf(t).areaAttack.cooldownMs]), [[12, 9000], [12, 7000], [15, 6000]]);
    // The story entry: a brawler with lighter rings, ring damage round(x0.6) and cooldown +2000.
    for (const [t, dmg, cd] of [['dim', 6, 11000], ['waking', 7, 11000], ['risen', 7, 9000], ['stands', 9, 8000]]) {
        const s = hostileOf(t).byDifficulty.story;
        assert.equal(s.fightStyle, 'brawler', t);
        assert.deepEqual(s.areaAttack, { damage: dmg, cooldownMs: cd }, t);
    }
    assert.equal(hostileOf('risen').byDifficulty.story.windupScale, 1);
    assert.equal(hostileOf('stands').byDifficulty.story.windupScale, 1);
    assert.equal(hostileOf('waking').byDifficulty.story.windupScale, undefined, 'waking has no phase 3, so no windupScale to cancel');
});

// tide-story: the handler says a higher tide means a stronger Dagon, so no tier may fall below the one under it
test('hit damage, helpers and phase count never fall from one tier to the next', () => {
    const acc = sc.social.deduction.accusation;
    const hits = TIERS.map((t) => { const h = hostileOf(t); return Math.max(h.attackDamage, ...(h.phases || []).map((p) => p.set.attackDamage ?? 0)); });
    const opening = TIERS.map((t) => hostileOf(t).attackDamage);
    const phaseCounts = TIERS.map((t) => (hostileOf(t).phases || []).length);
    const helpers = (waves) => TIERS.map((t, i) => {
        const g = { ...sc.globalVariables, pq_finale_tier: i, pq_altar_waves: waves };
        const deep = acc.onGoBelow.always.filter((a) => a.type === 'reveal_hostiles' && (a.condition === undefined || evaluateActionCondition(a.condition, g)))
            .flatMap((a) => a.npcs).filter((id) => id.startsWith('ded_l_deep_'));
        const adds = (sc.triggers || []).filter((x) => String(x.on).startsWith(`npc_phase:ded_l_manifest_${t}:`))
            .flatMap((x) => x.actions).filter((a) => a.type === 'reveal_hostiles').flatMap((a) => a.npcs);
        return deep.length + adds.length;
    });
    const series = { opening, hits, phaseCounts };
    for (let waves = 0; waves <= 3; waves++) series[`helpers, ${waves} altar wave(s)`] = helpers(waves);
    for (const [name, values] of Object.entries(series)) {
        for (let i = 1; i < values.length; i++) assert.ok(values[i] >= values[i - 1], `${name}: ${values.join(', ')}`);
    }
});

test('rings stays 1 on every tier and is in no patch; every merged ring cooldown is at or above the 6000 floor', () => {
    for (const t of TIERS) {
        const h = hostileOf(t);
        if (!h.areaAttack) continue; // dim's ring exists only with solved_wave
        assert.ok(!('rings' in h.areaAttack) || h.areaAttack.rings === 1, `${t} base rings`);
        for (const p of h.phases || []) assert.ok(!('rings' in (p.set.areaAttack || {})), `${t} phase patch carries no rings`);
        for (const d of Object.values(h.byDifficulty || {})) assert.ok(!('rings' in (d.areaAttack || {})), `${t} dial patch carries no rings`);
        const top = (h.phases || []).length + 1;
        for (let phase = 1; phase <= top; phase++) for (const dial of ['story', 'standard', 'hard']) {
            const w = H.resolveWorkingHostile(h, { phase, dial });
            if ('cooldownMs' in w.areaAttack) assert.ok(w.areaAttack.cooldownMs >= 6000, `${t} ${phase}/${dial} raw ${w.areaAttack.cooldownMs}`); // dim's one wave sets none
            const n = A.normaliseAreaAttack(w.areaAttack);
            assert.ok(n.cooldownMs >= 6000, `${t} ${phase}/${dial} normalised`);
            assert.equal(n.rings, 1, `${t} ${phase}/${dial} rings`);
        }
    }
});

test('the bark mappings are each tier\'s only mappings, each onceOnly, on the NPC and not in behavior', () => {
    const want = { dim: [], waking: [2], risen: [2, 3], stands: [2, 3] };
    for (const t of TIERS) {
        const n = tier(t);
        assert.equal(n.behavior.eventMappings, undefined, t);
        const ms = n.eventMappings || [];
        // The phase barks, then the windup bark last (new mappings go last), scoped to this tier's own id so the
        // three hidden variants do not bark too (the engine emits one bare hostile_area_windup for every NPC).
        assert.deepEqual(ms.map((m) => m.eventPattern), [...want[t].map((k) => `npc_phase:ded_l_manifest_${t}:${k}`), 'hostile_area_windup'], t);
        for (const m of ms) {
            assert.equal(m.onceOnly, true, `${t} ${m.eventPattern}`);
            const keys = m.eventPattern === 'hostile_area_windup' ? ['eventPattern', 'condition', 'bark', 'onceOnly'] : ['eventPattern', 'bark', 'onceOnly'];
            assert.ok(typeof m.bark === 'string' && m.bark.length > 0 && Object.keys(m).every((k) => keys.includes(k)), `${t} ${m.eventPattern}`);
        }
        const windup = ms.at(-1);
        assert.equal(windup.condition, `data.npcId === 'ded_l_manifest_${t}'`, t);
    }
});

test('a phase entered exists: every mapping names a phase the tier has', () => {
    for (const t of ['waking', 'risen', 'stands']) {
        const count = H.phaseCount(hostileOf(t));
        for (const m of tier(t).eventMappings.filter((x) => x.eventPattern.startsWith('npc_phase:'))) assert.ok(Number(m.eventPattern.split(':')[2]) <= count, `${t} ${m.eventPattern}`);
    }
});

test('the two doormen take fb_doormen_hp; the deep ones and the add stay 30', () => {
    const hp = (id) => npcs.find((n) => n.id === id).behavior.hostile.maxHP;
    const doormen = hp('ded_l_robed_doorman_1');
    assert.equal(hp('ded_l_robed_doorman_2'), doormen);
    assert.equal(doormen, 40, 'doormen are 40 HP (live gate: 35 gave D 1.3 against 1.5; sim at 40: crowd pair R 1.34, D 2.93; plan section 5)');
    for (const id of ['ded_l_deep_1', 'ded_l_deep_2', 'ded_l_deep_3', 'ded_l_dagon_add']) assert.equal(hp(id), 30, id);
});
