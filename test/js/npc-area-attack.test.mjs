// EP3 (lodge d20): the opt-in telegraphed area attack for hostile NPCs
// (systems/npc-area-attack.js). The wind-up (telegraph) comes before the damage, damage lands
// only inside the ring, the cooldown and the wave limit hold, the block global stops one
// ring and is cleared, and an NPC without the key is untouched.
// Run with: bin/test-js test/js/npc-area-attack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

globalThis.window = globalThis.window || {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const {
    NPCAreaAttacks, normaliseAreaAttack, insideArea, minimumWindUpMs, AREA_ATTACK_LIMITS
} = await import(join(js, 'systems/npc-area-attack.js'));

const TILE = 32;

/** A fake game: a clock, timers, a log of what happened in order. */
function rig({ player = { x: 0, y: 0 }, globals = {}, reaches = () => true, npcAble = true, strike = true, melee = false, reduced = false } = {}) {
    let now = 1000;
    const timers = [];
    const log = [];
    const deps = {
        now: () => now,
        delay: (ms, fn) => { const t = { at: now + ms, fn, live: true }; timers.push(t); return { cancel: () => { t.live = false; } }; },
        reducedMotion: () => reduced,
        playerFeet: () => rigState.player,
        reaches: (a, b) => reaches(a, b),
        strikeAllowed: () => rigState.strike,
        npcAble: () => rigState.npcAble,
        meleeBusy: () => melee,
        holdNpc: (id) => log.push(['hold', id]),
        releaseNpc: (id) => log.push(['release', id]),
        getGlobal: (n) => globals[n],
        clearGlobal: (n) => { globals[n] = false; log.push(['clear', n]); },
        hitPlayer: (id, c, amount) => log.push(['hit', id, amount]),
        emit: (name, data) => log.push(['emit', name, data]),
        view: {
            tell: (id, s, c, spec, r) => log.push(['tell', id, spec.radiusPx, r]),
            impact: (id) => log.push(['impact', id]),
            clear: (id) => log.push(['clear-view', id])
        }
    };
    const rigState = { player, strike, npcAble };
    const advance = (ms) => {
        const until = now + ms;
        for (;;) {
            const due = timers.filter(t => t.live && t.at <= until).sort((a, b) => a.at - b.at)[0];
            if (!due) break;
            now = due.at; due.live = false; due.fn();
        }
        now = until;
    };
    return { deps, log, advance, rigState, globals, sys: new NPCAreaAttacks(deps) };
}

const sprite = () => ({ x: 0, y: 0, roomId: 'circle', destroyed: false });
const SPEC = { radius: 3, windUpMs: 1500, cooldownMs: 9000, damage: 15 };
const kinds = (log) => log.map(e => e[0] === 'emit' ? e[1] : e[0]);

test('normalise: absent or unusable blocks are null; values are kept in range', () => {
    assert.equal(normaliseAreaAttack(undefined), null);
    assert.equal(normaliseAreaAttack({}), null);
    assert.equal(normaliseAreaAttack({ radius: 3 }), null, 'no damage');
    assert.equal(normaliseAreaAttack({ radius: 0, damage: 10 }), null);
    assert.equal(normaliseAreaAttack([1, 2]), null);
    const s = normaliseAreaAttack(SPEC);
    assert.deepEqual([s.radius, s.radiusPx, s.windUpMs, s.cooldownMs, s.damage, s.rings, s.maxWaves, s.blockedBy],
        [3, 96, 1500, 9000, 15, 1, 0, null]);
    const wild = normaliseAreaAttack({ radius: 99, damage: 500, windUpMs: 10, cooldownMs: 1, rings: 9, maxWaves: -3, blockedBy: '  ward ' });
    assert.equal(wild.radius, AREA_ATTACK_LIMITS.radius[1]);
    assert.equal(wild.damage, AREA_ATTACK_LIMITS.damage[1]);
    assert.equal(wild.windUpMs, minimumWindUpMs(AREA_ATTACK_LIMITS.radius[1]), 'never shorter than the walk out of the ring');
    assert.equal(wild.cooldownMs, AREA_ATTACK_LIMITS.cooldownMs[0]);
    assert.equal(wild.rings, 2);
    assert.equal(wild.maxWaves, 0);
    assert.equal(wild.blockedBy, 'ward');
    assert.equal(normaliseAreaAttack({ radius: 2, damage: 5, windupMs: 2200 }).windUpMs, 2200, 'windupMs spelling accepted');
});

test('a fair wind-up: walking out of a 3-tile ring takes 640 ms, plus reaction', () => {
    assert.equal(minimumWindUpMs(3), 1140);
    assert.ok(normaliseAreaAttack({ radius: 3, damage: 10, windUpMs: 1000 }).windUpMs >= 1140);
});

test('insideArea: the edge counts, one pixel past it does not', () => {
    assert.equal(insideArea({ x: 0, y: 0 }, { x: 96, y: 0 }, 96), true);
    assert.equal(insideArea({ x: 0, y: 0 }, { x: 97, y: 0 }, 96), false);
    assert.equal(insideArea({ x: 0, y: 0 }, { x: 60, y: 60 }, 96), true);
    assert.equal(insideArea({ x: 0, y: 0 }, { x: 70, y: 70 }, 96), false);
});

test('the telegraph comes first; damage lands only when the wind-up ends', () => {
    const r = rig({ player: { x: 40, y: 0 } });
    const s = sprite();
    assert.equal(r.sys.tryStart('dreamer', s, SPEC), true);
    assert.deepEqual(kinds(r.log), ['hold', 'tell', 'hostile_area_windup']);
    assert.equal(r.sys.isWindingUp('dreamer'), true);
    r.advance(1499);
    assert.ok(!r.log.some(e => e[0] === 'hit'), 'no damage during the wind-up');
    r.advance(1);
    const order = kinds(r.log);
    assert.ok(order.indexOf('tell') < order.indexOf('hit'));
    assert.deepEqual(r.log.find(e => e[0] === 'hit'), ['hit', 'dreamer', 15]);
    assert.equal(r.sys.isWindingUp('dreamer'), false);
    assert.ok(order.includes('release'), 'the NPC is let go after the wave');
});

test('radius: a player who steps out of the ring during the wind-up is missed', () => {
    const r = rig({ player: { x: 40, y: 0 } });
    r.sys.tryStart('dreamer', sprite(), SPEC);
    r.rigState.player = { x: 97, y: 0 };
    r.advance(1500);
    assert.ok(!r.log.some(e => e[0] === 'hit'));
    assert.equal(r.log.find(e => e[1] === 'hostile_area_wave')[2].outcome, 'miss');
    assert.ok(r.log.some(e => e[0] === 'impact'), 'the wave still shows');
});

test('radius: the ring stays where it was drawn, the NPC moving does not drag it', () => {
    const r = rig({ player: { x: 90, y: 0 } });
    const s = sprite();
    r.sys.tryStart('dreamer', s, SPEC);
    s.x = 200;
    r.advance(1500);
    assert.ok(r.log.some(e => e[0] === 'hit'), 'measured from the drawn centre');
});

test('trigger: nothing starts beyond the ring plus a tile, or through a wall', () => {
    const far = rig({ player: { x: 96 + TILE + 1, y: 0 } });
    assert.equal(far.sys.tryStart('dreamer', sprite(), SPEC), false);
    const near = rig({ player: { x: 96 + TILE, y: 0 } });
    assert.equal(near.sys.tryStart('dreamer', sprite(), SPEC), true, 'the margin lets it start just outside the ring');
    const walled = rig({ player: { x: 10, y: 0 }, reaches: () => false });
    assert.equal(walled.sys.tryStart('dreamer', sprite(), SPEC), false);
});

test('a wall between at the landing: no damage', () => {
    let open = true;
    const r = rig({ player: { x: 10, y: 0 }, reaches: () => open });
    r.sys.tryStart('dreamer', sprite(), SPEC);
    open = false;
    r.advance(1500);
    assert.ok(!r.log.some(e => e[0] === 'hit'));
});

test('cooldown: the next wave waits cooldownMs after the last one landed', () => {
    const r = rig({ player: { x: 10, y: 0 } });
    const s = sprite();
    r.sys.tryStart('dreamer', s, SPEC);
    assert.equal(r.sys.tryStart('dreamer', s, SPEC), false, 'not twice at once');
    r.advance(1500);
    r.advance(8999);
    assert.equal(r.sys.tryStart('dreamer', s, SPEC), false, 'still cooling down');
    r.advance(1);
    assert.equal(r.sys.tryStart('dreamer', s, SPEC), true);
});

test('maxWaves 1: one wave only (the solved case)', () => {
    const r = rig({ player: { x: 10, y: 0 } });
    const s = sprite();
    const once = { ...SPEC, damage: 10, maxWaves: 1 };
    r.sys.tryStart('dreamer', s, once);
    r.advance(1500);
    r.advance(60000);
    assert.equal(r.sys.tryStart('dreamer', s, once), false);
});

test('rings 2: a second ring winds up as the first lands, then one cooldown', () => {
    const r = rig({ player: { x: 10, y: 0 } });
    const s = sprite();
    const two = { ...SPEC, rings: 2, cooldownMs: 7000 };
    r.sys.tryStart('dreamer', s, two);
    r.advance(1500);
    assert.equal(r.sys.isWindingUp('dreamer'), true, 'the second ring is winding up');
    assert.equal(r.log.filter(e => e[0] === 'tell').length, 2);
    r.advance(1500);
    assert.equal(r.log.filter(e => e[0] === 'hit').length, 2);
    assert.equal(r.sys.tryStart('dreamer', s, two), false);
    r.advance(7000);
    assert.equal(r.sys.tryStart('dreamer', s, two), true);
});

test('blockedBy: the ward stops one ring that would hit, and is then cleared', () => {
    const r = rig({ player: { x: 10, y: 0 }, globals: { eh_player_warded: true } });
    const s = sprite();
    const warded = { ...SPEC, cooldownMs: 2000, blockedBy: 'eh_player_warded' };
    r.sys.tryStart('dreamer', s, warded);
    r.advance(1500);
    assert.ok(!r.log.some(e => e[0] === 'hit'));
    assert.equal(r.globals.eh_player_warded, false);
    assert.equal(r.log.find(e => e[1] === 'hostile_area_wave')[2].outcome, 'blocked');
    r.advance(2000);
    r.sys.tryStart('dreamer', s, warded);
    r.advance(1500);
    assert.ok(r.log.some(e => e[0] === 'hit'), 'the next wave lands');
});

test('blockedBy: a miss does not use the ward up', () => {
    const r = rig({ player: { x: 10, y: 0 }, globals: { w: true } });
    r.sys.tryStart('dreamer', sprite(), { ...SPEC, blockedBy: 'w' });
    r.rigState.player = { x: 200, y: 0 };
    r.advance(1500);
    assert.equal(r.globals.w, true);
});

test('cancelled: KO, a conversation opening, or a calm NPC fizzles the wave, uncounted', () => {
    for (const change of [(r) => { r.rigState.npcAble = false; }, (r) => { r.rigState.strike = false; }]) {
        const r = rig({ player: { x: 10, y: 0 } });
        const s = sprite();
        r.sys.tryStart('dreamer', s, { ...SPEC, maxWaves: 1 });
        change(r);
        r.advance(1500);
        assert.ok(!r.log.some(e => e[0] === 'hit'));
        assert.ok(r.log.some(e => e[0] === 'clear-view'), 'the ring is taken down');
        r.rigState.npcAble = true; r.rigState.strike = true;
        assert.equal(r.sys.tryStart('dreamer', s, { ...SPEC, maxWaves: 1 }), true, 'a fizzled wave is not counted');
    }
    const r = rig({ player: { x: 10, y: 0 } });
    r.sys.tryStart('dreamer', sprite(), SPEC);
    r.sys.cancel('dreamer');
    r.advance(1500);
    assert.ok(!r.log.some(e => e[0] === 'hit'));
});

test('no start while a punch is in progress, or when the player cannot be attacked', () => {
    assert.equal(rig({ player: { x: 10, y: 0 }, melee: true }).sys.tryStart('d', sprite(), SPEC), false);
    assert.equal(rig({ player: { x: 10, y: 0 }, strike: false }).sys.tryStart('d', sprite(), SPEC), false);
});

test('reduced motion reaches the view', () => {
    const r = rig({ player: { x: 10, y: 0 }, reduced: true });
    r.sys.tryStart('dreamer', sprite(), SPEC);
    assert.equal(r.log.find(e => e[0] === 'tell')[3], true);
});

test('no key, no effect: an NPC without areaAttack never starts one', () => {
    const r = rig({ player: { x: 0, y: 0 } });
    assert.equal(r.sys.tryStart('guard', sprite(), undefined), false);
    assert.equal(r.sys.tryStart('guard', sprite(), null), false);
    assert.equal(r.log.length, 0);
});

test('wiring: parseConfig keeps areaAttack (undefined without it); the hostile update gates on it', () => {
    const behavior = readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8');
    const hostile = behavior.slice(behavior.indexOf('hostile: {\n                startHostile'));
    const block = hostile.slice(0, hostile.indexOf('\n        };'));
    assert.match(block, /areaAttack: config\.hostile\?\.areaAttack && typeof config\.hostile\.areaAttack === 'object'\s*\? \{ \.\.\.config\.hostile\.areaAttack \} : undefined/);
    const update = behavior.slice(behavior.indexOf('updateHostileBehavior(playerPos, delta) {'));
    assert.match(update.slice(0, 1500), /if \(this\.config\.hostile\.areaAttack && window\.npcAreaAttacks &&/);
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /window\.npcAreaAttacks = new NPCAreaAttacks\(defaultAreaDeps\(this\)\)/);
});

test('parseConfig really keeps the key (run on the method itself)', async () => {
    const src = readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8');
    const start = src.indexOf('    parseConfig(config) {');
    const end = src.indexOf('        // Auto-enable patrol', start);
    const body = src.slice(start + '    parseConfig(config) {'.length, end) + '\n return merged;';
    const parse = new Function('config', 'resolveChaseRange', 'COMBAT_CONFIG', body);
    const cfg = { npc: { chaseRange: 400 } };
    const withKey = parse({ hostile: { areaAttack: { radius: 3, damage: 10 } } }, (v, d) => v ?? d, cfg);
    assert.deepEqual(withKey.hostile.areaAttack, { radius: 3, damage: 10 });
    const without = parse({ hostile: { attackDamage: 5 } }, (v, d) => v ?? d, cfg);
    assert.equal(without.hostile.areaAttack, undefined);
});
