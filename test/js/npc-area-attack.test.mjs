// EP3 (lodge d20): the opt-in telegraphed area attack for hostile NPCs
// (systems/npc-area-attack.js). The wind-up (telegraph) comes before the damage, damage lands
// only inside the ring, the cooldown and the wave limit hold, the block global stops one
// ring and is cleared, and an NPC without the key is untouched.
// Run with: bin/test-js test/js/npc-area-attack.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

globalThis.window = globalThis.window || {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const {
    NPCAreaAttacks, normaliseAreaAttack, insideArea, minimumWindUpMs, AREA_ATTACK_LIMITS,
    AreaTellView, areaTellDepth, AREA_TELL_UNLIT_DEPTH, pauseSafeClock, hitPlayer, defaultAreaDeps, AREA_SOUNDS, AREA_TELL_COLOUR
} = await import(join(js, 'systems/npc-area-attack.js'));
const { isGone: spriteGone } = await import(join(js, 'utils/phaser-alive.js'));
const { LIGHT_DEPTH } = await import(join(js, 'utils/constants.js'));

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
        sound: (key) => log.push(['sound', key]),
        toast: (m) => log.push(['toast', m]),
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

const sprite = () => ({ x: 0, y: 0, roomId: 'circle', active: true, scene: {} });
const SPEC = { radius: 3, windUpMs: 1500, cooldownMs: 9000, damage: 15 };
const kinds = (log) => log.filter(e => e[0] !== 'sound').map(e => e[0] === 'emit' ? e[1] : e[0]);
const sounds = (log) => log.filter(e => e[0] === 'sound').map(e => e[1]);

test('hitMessage: toasts once, on the first hit only; a miss does not toast', () => {
    const r = rig({ player: { x: 0, y: 0 } });
    const spec = { ...SPEC, hitMessage: 'Get out of the ring!', cooldownMs: 6000 };
    const sp = sprite();
    r.sys.tryStart('d', sp, spec);
    r.advance(1600);
    assert.deepEqual(r.log.filter(e => e[0] === 'toast'), [['toast', 'Get out of the ring!']]);
    r.advance(7000);
    r.sys.tryStart('d', sp, spec);
    r.advance(1600);
    assert.equal(r.log.filter(e => e[0] === 'toast').length, 1, 'only the first hit');
    const m = rig({ player: { x: 500, y: 0 } });
    m.sys.land('d', sp, normaliseAreaAttack(spec));
    assert.equal(m.log.filter(e => e[0] === 'toast').length, 0);
    assert.equal(normaliseAreaAttack({ ...SPEC, hitMessage: '  ' }).hitMessage, null);
});

test('hitMessage: several NPCs sharing one message toast it once (a multi-NPC wave), a different message still toasts', () => {
    const r = rig({ player: { x: 0, y: 0 } });
    const spec = { ...SPEC, hitMessage: 'Get out of the ring!' };
    for (const id of ['a', 'b', 'c']) r.sys.land(id, sprite(), normaliseAreaAttack(spec));
    assert.equal(r.log.filter(e => e[0] === 'toast').length, 0, 'land without a wind-up is cancelled');
    for (const id of ['a', 'b', 'c']) { const sp = sprite(); r.sys.tryStart(id, sp, spec); }
    r.advance(1600);
    assert.deepEqual(r.log.filter(e => e[0] === 'toast'), [['toast', 'Get out of the ring!']], 'one toast for three NPCs');
    r.sys.tryStart('d', sprite(), { ...spec, hitMessage: 'Something else' });
    r.advance(1600);
    assert.equal(r.log.filter(e => e[0] === 'toast').length, 2);
});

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
    assert.equal(AREA_ATTACK_LIMITS.damage[1], 15, 'the cap: 15 per ring');
    assert.equal(AREA_ATTACK_LIMITS.cooldownMs[0], 6000, 'the cap: at least 6 s between waves');
    assert.ok(AREA_ATTACK_LIMITS.damage[1] * AREA_ATTACK_LIMITS.rings[1] <= 30, 'at most 30 per missed cycle');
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

test('trigger: a capped wave (maxWaves) starts only with the player inside the ring, so its one wave is not spent on a miss', () => {
    const once = { ...SPEC, damage: 10, maxWaves: 1 };
    const out = rig({ player: { x: 96 + 12, y: 0 } });
    const s = sprite();
    assert.equal(out.sys.tryStart('dreamer', s, once), false, 'just outside the ring: no wind-up');
    out.rigState.player = { x: 90, y: 0 };
    assert.equal(out.sys.tryStart('dreamer', s, once), true, 'inside the ring: it starts');
    out.advance(1500);
    assert.deepEqual(out.log.filter(e => e[0] === 'hit').map(e => e[2]), [10], 'and the one wave hits');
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
    const warded = { ...SPEC, cooldownMs: 6000, blockedBy: 'eh_player_warded' };
    r.sys.tryStart('dreamer', s, warded);
    r.advance(1500);
    assert.ok(!r.log.some(e => e[0] === 'hit'));
    assert.equal(r.globals.eh_player_warded, false);
    assert.equal(r.log.find(e => e[1] === 'hostile_area_wave')[2].outcome, 'blocked');
    r.advance(6000);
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
    const block = readFileSync(join(js, 'systems/hostile-config.js'), 'utf8');
    assert.match(behavior, /hostile: parseHostileConfig\(config, /);
    assert.match(block, /areaAttack: config\.hostile\?\.areaAttack && typeof config\.hostile\.areaAttack === 'object'\s*\? \{ \.\.\.config\.hostile\.areaAttack \} : undefined/);
    const update = behavior.slice(behavior.indexOf('updateHostileBehavior(playerPos, delta) {'));
    assert.match(update.slice(0, 2500), /if \(this\.config\.hostile\.areaAttack && window\.npcAreaAttacks &&/);
    assert.match(update.slice(0, 2500), /window\.npcAreaAttacks\.holding\(this\.npcId, this\.sprite\)/);
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /window\.npcAreaAttacks = new NPCAreaAttacks\(defaultAreaDeps\(this\)\)/);
    assert.match(game, /window\.npcAreaAttacks\.watch\(window\.eventDispatcher,/, 'cancel is wired to KO, calm and hide');
    assert.match(game, /window\.npcAreaAttacks\.watch\(window\.eventDispatcher,/);
});

test('parseConfig really keeps the key (run on the pure parser the method calls)', async () => {
    const { parseHostileConfig } = await import(join(js, 'systems/hostile-config.js'));
    const deps = { combatConfig: { npc: { chaseRange: 400 } }, resolveChaseRange: (v, d) => v ?? d };
    const withKey = parseHostileConfig({ hostile: { areaAttack: { radius: 3, damage: 10 } } }, deps);
    assert.deepEqual(withKey.areaAttack, { radius: 3, damage: 10 });
    const without = parseHostileConfig({ hostile: { attackDamage: 5 } }, deps);
    assert.equal(without.areaAttack, undefined);
});

// ---- review R1 additions ------------------------------------------------------------------

test('every landing has a sound: hit, miss and ward block; the wind-up too', () => {
    const r = rig({ player: { x: 10, y: 0 }, globals: { w: true } });
    const s = sprite();
    const spec = { ...SPEC, cooldownMs: 6000, blockedBy: 'w' };
    r.sys.tryStart('d', s, spec); r.advance(1500);              // blocked
    r.advance(6000); r.sys.tryStart('d', s, spec); r.advance(1500); // hit
    r.advance(6000); r.sys.tryStart('d', s, spec);
    r.rigState.player = { x: 300, y: 0 }; r.advance(1500);    // miss
    assert.deepEqual(sounds(r.log), [AREA_SOUNDS.windup, AREA_SOUNDS.blocked, AREA_SOUNDS.windup, AREA_SOUNDS.hit, AREA_SOUNDS.windup, AREA_SOUNDS.miss]);
});

test('the wave is also emitted per NPC (hostile_area_wave:<npcId>)', () => {
    const r = rig({ player: { x: 10, y: 0 } });
    r.sys.tryStart('dreamer', sprite(), SPEC);
    r.advance(1500);
    assert.equal(r.log.find(e => e[1] === 'hostile_area_wave:dreamer')[2].outcome, 'hit');
});

test('isGone (as the area attack uses it): inactive or off its scene', () => {
    assert.equal(spriteGone(null), true);
    assert.equal(spriteGone({ active: true, scene: {} }), false);
    assert.equal(spriteGone({ active: false, scene: {} }), false, 'isGone means destroyed only; npc-area-attack tests active === false itself');
    assert.equal(spriteGone({ active: true, scene: undefined }), true);
    assert.equal(spriteGone({ destroyed: true }), false, 'Phaser never sets destroyed, so it is not a signal');
});

test('a despawned sprite: no second ring, and holding() calls the wave off', () => {
    const r = rig({ player: { x: 10, y: 0 } });
    const s = sprite();
    r.sys.tryStart('d', s, { ...SPEC, rings: 2 });
    s.scene = undefined; s.active = false;
    r.advance(1500);
    assert.equal(r.sys.isWindingUp('d'), false);
    assert.equal(r.log.filter(e => e[0] === 'tell').length, 1);
    const r2 = rig({ player: { x: 10, y: 0 } });
    const s2 = sprite();
    r2.sys.tryStart('d', s2, SPEC);
    assert.equal(r2.sys.holding('d', s2), true);
    s2.active = false;
    assert.equal(r2.sys.holding('d', s2), false);
    assert.ok(r2.log.some(e => e[0] === 'clear-view'));
    r2.advance(1500);
    assert.ok(!r2.log.some(e => e[0] === 'hit'));
});

test('watch(): a KO, a calm turn or a hide cancels the wind-up at once', () => {
    for (const [ev, data] of [['npc_ko', { npcId: 'd' }], ['npc_hostile_state_changed', { npcId: 'd', isHostile: false }], ['npc_hidden', { npcId: 'd' }]]) {
        const handlers = {};
        const r = rig({ player: { x: 10, y: 0 } });
        r.sys.watch({ on: (n, fn) => { handlers[n] = fn; } }, () => null);
        r.sys.tryStart('d', sprite(), SPEC);
        handlers[ev](data);
        assert.equal(r.sys.isWindingUp('d'), false, ev);
        assert.ok(r.log.some(e => e[0] === 'release'), ev);
        r.advance(1500);
        assert.ok(!r.log.some(e => e[0] === 'hit'), ev);
    }
});

test('R2-m1: the cooldown clock stops while the scene is paused (no update events)', () => {
    assert.equal(defaultAreaDeps(null).now() > 1e12, true, 'no scene: wall clock');
    const handlers = {};
    const scene = { time: { now: 5000 }, events: { on: (n, f) => { handlers[n] = f; }, once: () => {}, off: () => {} } };
    const now = pauseSafeClock(scene);
    assert.equal(now(), 0);
    handlers.update(100, 16); handlers.update(116, 16);
    assert.equal(now(), 32);
    scene.time.now = 905000;            // 15 minutes of real time pass while paused: no update events
    assert.equal(now(), 32, 'a paused gap does not advance the cooldown');
    handlers.update(905016, 16);
    assert.equal(now(), 48, 'it resumes from where it stopped');
    assert.equal(defaultAreaDeps({ ...scene, add: {}, tweens: {} }).now(), 0, 'the wiring uses it');
});

// A fake Phaser scene that records what the view draws
function fakeScene() {
    const made = [], tweens = [], timers = [];
    const obj = (kind, args) => {
        const o = { kind, args, depth: 0, scale: 1, active: true, fill: args[4], setDepth(d) { this.depth = d; return this; },
            setStrokeStyle() { return this; }, setScale(v) { this.scale = v; return this; },
            setFillStyle(c, a) { this.fill = a; return this; }, destroy() { this.active = false; } };
        made.push(o); return o;
    };
    return {
        made, made_tweens: tweens, timers,
        add: { circle: (...a) => obj('circle', a) },
        tweens: { add: (cfg) => { const t = { cfg, removed: false, remove() { this.removed = true; }, stop() { this.removed = true; } }; tweens.push(t); return t; } },
        time: { delayedCall: (ms, fn) => { const t = { ms, fn, remove() { this.gone = true; } }; timers.push(t); return t; } }
    };
}
const fakeSprite = () => ({ active: true, scene: {}, isTinted: false, tintTopLeft: 0xffffff,
    setTint(c) { this.isTinted = true; this.tintTopLeft = c; }, clearTint() { this.isTinted = false; this.tintTopLeft = 0xffffff; } });
const SPEC_N = normaliseAreaAttack(SPEC);

test('B1: the ring draws above floors and NPCs, and above the light map in a lit room', () => {
    delete globalThis.window.lightingSystem;
    assert.equal(areaTellDepth(), AREA_TELL_UNLIT_DEPTH);
    assert.ok(areaTellDepth() > 64.1 + 5000, 'above any floor or NPC depth');
    globalThis.window.lightingSystem = {};
    assert.ok(areaTellDepth() > LIGHT_DEPTH, 'above the light map');
    const sc = fakeScene();
    new AreaTellView(sc, () => {}).tell('d', fakeSprite(), { x: 0, y: 0 }, SPEC_N, false);
    assert.ok(sc.made.every(o => o.depth > LIGHT_DEPTH), sc.made.map(o => o.depth).join(','));
    delete globalThis.window.lightingSystem;
    const sc2 = fakeScene();
    const v2 = new AreaTellView(sc2, () => {});
    v2.impact('d', fakeSprite(), { x: 0, y: 0 }, SPEC_N, false);
    assert.equal(sc2.made[0].depth, AREA_TELL_UNLIT_DEPTH, 'the flash too');
    assert.equal(areaTellDepth(), 8400);
    // R2-m2: unlit, under the bubbles (8500), the LOS cone (9999) and the screen flash (10000)
    assert.ok(areaTellDepth() < 8500, 'under the unlit bubbles, cone and screen flash');
});

test('the full view: the disc grows by tween; the tint is set and the old one restored', () => {
    const sc = fakeScene();
    const v = new AreaTellView(sc, () => {});
    const sp = fakeSprite();
    sp.setTint(0x334455);
    v.tell('d', sp, { x: 0, y: 0 }, SPEC_N, false);
    assert.equal(sp.tintTopLeft, AREA_TELL_COLOUR);
    assert.ok(sc.made_tweens.some(t => t.cfg.scaleX === 1 && t.cfg.duration === SPEC_N.windUpMs));
    sp.clearTint();                 // a punch's flash wipes it
    v.keepTint('d', sp);
    assert.equal(sp.tintTopLeft, AREA_TELL_COLOUR, 'put back');
    v.clear('d', sp);
    assert.equal(sp.tintTopLeft, 0x334455, 'the earlier tint comes back');
    assert.ok(sc.made_tweens.every(t => t.removed));
    assert.ok(sc.made.every(o => !o.active));
});

test('clear() survives a finished tween: remove() on a destroyed Phaser tween throws, stop() is safe (Dagon gate D1, 11 Dec)', () => {
    const sc = fakeScene();
    const v = new AreaTellView(sc, () => {});
    const sp = fakeSprite();
    v.tell('d', sp, { x: 0, y: 0 }, SPEC_N, false);
    let stopped = 0;
    const parts = v.tells.get('d');
    parts.tweens.push({ remove() { throw new TypeError("Cannot read properties of null (reading 'remove')"); }, stop() { stopped++; } });
    assert.doesNotThrow(() => v.clear('d', sp));
    assert.equal(stopped, 1, 'the fake finished tween was stopped, not removed');
    assert.ok(sc.made.every(o => !o.active), 'the tell parts are destroyed');
    assert.ok(!v.tells.has('d'));
});

test('reduced motion: no tweens; the disc is empty, then a third, two thirds and full exactly at the landing', () => {
    const sc = fakeScene();
    const ticks = [];
    const v = new AreaTellView(sc, (k) => ticks.push(k));
    v.tell('d', fakeSprite(), { x: 0, y: 0 }, SPEC_N, true);
    assert.equal(sc.made_tweens.length, 0, 'nothing moves');
    const fill = sc.made[1];
    assert.ok(fill.scale < 0.01, 'starts empty');
    const T = SPEC_N.windUpMs;
    assert.deepEqual(sc.timers.map(t => t.ms), [T / 3, (2 * T) / 3, T]);
    sc.timers[0].fn();
    assert.equal(fill.scale, 1 / 3);
    sc.timers[1].fn();
    assert.equal(fill.scale, 2 / 3);
    assert.ok(fill.scale < 1, 'not full before the landing');
    sc.timers[2].fn();
    assert.equal(fill.scale, 1, 'full at the landing');
    assert.deepEqual(ticks, [AREA_SOUNDS.tick, AREA_SOUNDS.tick]);
    const sc2 = fakeScene();
    new AreaTellView(sc2, () => {}).impact('d', fakeSprite(), { x: 0, y: 0 }, SPEC_N, true);
    assert.equal(sc2.made_tweens.length, 0, 'the flash is static too');
});

test('hitPlayer: damage and flash; no camera shake under reduced motion', () => {
    const calls = [];
    const w = globalThis.window;
    Object.assign(w, {
        player: { x: 0, y: 0 },
        playerHealth: { damage: (a) => calls.push(['damage', a]) },
        screenEffects: { flashDamage: () => calls.push(['flash']), shakePlayerHit: () => calls.push(['shake']) },
        matchMedia: () => ({ matches: true })
    });
    hitPlayer('d', { x: 0, y: 0 }, 12);
    assert.deepEqual(calls, [['damage', 12], ['flash']]);
    calls.length = 0;
    w.matchMedia = () => ({ matches: false });
    hitPlayer('d', { x: 0, y: 0 }, 12);
    assert.deepEqual(calls, [['damage', 12], ['flash'], ['shake']]);
    for (const k of ['player', 'playerHealth', 'screenEffects', 'matchMedia']) delete w[k];
});

test('the hostile update holds the NPC still (velocity 0) while it winds up, whatever pauseToAttack says', () => {
    const src = readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8');
    const start = src.indexOf('    updateHostileBehavior(playerPos, delta) {');
    const cut = src.indexOf('        const pathfindingManager = this.pathfindingManager', start);
    const body = src.slice(start + '    updateHostileBehavior(playerPos, delta) {'.length, cut) + '\n return "past";';
    const fn = new Function('playerPos', 'delta', 'window', body);
    const vel = [];
    const self = (area) => ({ npcId: 'd', isMoving: true, chasePath: [1], chasePathIndex: 1,
        config: { hostile: { pauseToAttack: false, areaAttack: area } },
        sprite: { body: { setVelocity: (x, y) => vel.push([x, y]) } } });
    const winding = { npcAreaAttacks: { holding: () => true, tryStart: () => false } };
    const me = self({ radius: 3, damage: 10 });
    assert.equal(fn.call(me, { x: 0, y: 0 }, 16, winding), true);
    assert.deepEqual(vel, [[0, 0]]);
    assert.equal(me.isMoving, false);
    assert.deepEqual(me.chasePath, []);
    vel.length = 0;
    const plain = self(undefined);
    assert.equal(fn.call(plain, { x: 0, y: 0 }, 16, { npcAreaAttacks: { holding: () => { throw new Error('asked'); } } }), 'past',
        'an NPC without the key never asks');
    assert.deepEqual(vel, []);
});

test('R2-m4: keepTint leaves a punch flash alone until it ends, then puts the tell tint back', () => {
    const sc = fakeScene();
    const v = new AreaTellView(sc, () => {});
    const sp = fakeSprite();
    v.tell('d', sp, { x: 0, y: 0 }, SPEC_N, false);
    const active = new Set();
    globalThis.window.spriteEffects = { activeTints: active };
    try {
        sp.setTint(0xff0000); active.add(sp);        // the flash is running
        v.keepTint('d', sp);
        assert.equal(sp.tintTopLeft, 0xff0000, 'the red flash is not cut short');
        active.delete(sp); sp.clearTint();           // the flash ended and cleared
        v.keepTint('d', sp);
        assert.equal(sp.tintTopLeft, AREA_TELL_COLOUR, 'the tell tint is back after the flash');
    } finally { delete globalThis.window.spriteEffects; }
});

test('R2-M1: a tell that starts inside a punch flash restores the resting tint, never the flash red', async () => {
    const { SpriteEffectsSystem } = await import(join(js, 'systems/sprite-effects.js'));
    const quiet = console.log; console.log = () => {};
    try {
        for (const resting of [null, 0x8844cc]) {
            const sc = fakeScene();
            const fx = new SpriteEffectsSystem(sc);
            globalThis.window.spriteEffects = fx;
            try {
                const v = new AreaTellView(sc, () => {});
                const sp = fakeSprite();
                if (resting !== null) sp.setTint(resting);
                fx.flashDamage(sp);                         // the punch's red flash
                assert.equal(sp.tintTopLeft, 0xff0000);
                assert.equal(fx.restingTint(sp), resting, 'the resting tint is reported while the flash runs');
                v.tell('d', sp, { x: 0, y: 0 }, SPEC_N, false); // wind-up starts inside the flash
                assert.equal(sp.tintTopLeft, AREA_TELL_COLOUR);
                sc.made_tweens.find(t => t.cfg.onComplete)?.cfg.onComplete(); // the flash ends
                v.keepTint('d', sp);
                assert.equal(sp.tintTopLeft, AREA_TELL_COLOUR, 'tell tint back after the flash');
                v.clear('d', sp);                           // the tell ends
                if (resting === null) assert.equal(sp.isTinted, false, 'no red left on the sprite');
                else assert.equal(sp.tintTopLeft, resting, 'the resting tint is back');
                assert.notEqual(sp.tintTopLeft, 0xff0000);
                // a second flash inside the first's window keeps the first's resting tint
                const sp2 = fakeSprite();
                if (resting !== null) sp2.setTint(resting);
                fx.flashDamage(sp2); fx.flashHit(sp2);
                assert.equal(fx.restingTint(sp2), resting);
            } finally { delete globalThis.window.spriteEffects; }
        }
    } finally { console.log = quiet; }
});

test('R2 of hostile bar, M1: a punch flash inside a wind-up, then the wave lands, then the flash ends: no violet left', async () => {
    const { SpriteEffectsSystem } = await import(join(js, 'systems/sprite-effects.js'));
    const quiet = console.log; console.log = () => {};
    try {
        for (const resting of [null, 0x8844cc]) {
            const sc = fakeScene();
            const fx = new SpriteEffectsSystem(sc);
            globalThis.window.spriteEffects = fx;
            try {
                const v = new AreaTellView(sc, () => {});
                const sp = fakeSprite();
                if (resting !== null) sp.setTint(resting);
                v.tell('d', sp, { x: 0, y: 0 }, SPEC_N, false);  // wind-up: violet
                assert.equal(sp.tintTopLeft, AREA_TELL_COLOUR);
                fx.flashDamage(sp);                              // punch flash records violet as its resting tint
                assert.equal(fx.restingTint(sp), AREA_TELL_COLOUR);
                v.clear('d', sp);                                // the wave lands while the flash runs
                assert.equal(sp.tintTopLeft, 0xff0000, 'the flash is not cut short');
                assert.equal(fx.restingTint(sp), resting, 'the flash now restores the pre-tell tint');
                sc.made_tweens.filter(t => t.cfg.onComplete).at(-1).cfg.onComplete(); // the flash ends
                if (resting === null) assert.equal(sp.isTinted, false, 'no violet left on the sprite');
                else assert.equal(sp.tintTopLeft, resting, 'the resting tint is back');
                assert.notEqual(sp.tintTopLeft, AREA_TELL_COLOUR);
                assert.equal(fx.setRestingTint(sp, 0x123456), false, 'no flash running: setRestingTint does nothing');
            } finally { delete globalThis.window.spriteEffects; }
        }
    } finally { console.log = quiet; }
});

test('R3 of hostile bar: a second flash replaces the first; the first one\'s late end leaves the second\'s entry alone', async () => {
    const { SpriteEffectsSystem } = await import(join(js, 'systems/sprite-effects.js'));
    const quiet = console.log; console.log = () => {};
    try {
        const sc = fakeScene();
        const fx = new SpriteEffectsSystem(sc);
        const sp = fakeSprite();
        sp.setTint(0x8844cc);                                  // resting tint
        fx.flashDamage(sp);
        const first = sc.made_tweens.filter(t => t.cfg.onComplete).at(-1);
        fx.flashHit(sp);                                       // second flash inside the first's window
        const second = sc.made_tweens.filter(t => t.cfg.onComplete).at(-1);
        assert.notEqual(first, second);
        assert.equal(first.removed, true, 'the first flash tween is removed');
        assert.equal(fx.restingTint(sp), 0x8844cc, 'the second flash keeps the first\'s resting tint');
        const entry = fx.activeTints.get(sp);
        first.cfg.onComplete();                                // a stale first end still fires
        assert.equal(fx.activeTints.get(sp), entry, 'the guard keeps the second flash\'s entry');
        assert.equal(fx.setRestingTint(sp, null), true, 'setRestingTint still reaches the live flash');
        second.cfg.onComplete();
        assert.equal(sp.isTinted, false, 'the updated resting tint (none) is what the second flash restores');
        assert.equal(fx.activeTints.has(sp), false);
    } finally { console.log = quiet; }
});

test('regression (L4 revert): the area-attack system is built unconditionally; room NPCs arrive only via the lazy room fetch, so the bootstrap scenario never shows hostile.areaAttack', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.doesNotMatch(game, /scenarioHasAreaAttack/, 'no bootstrap-scenario gate');
    assert.match(game, /window\.npcAreaAttacks = new NPCAreaAttacks\(defaultAreaDeps\(this\)\);/);
    assert.doesNotMatch(game, /window\.npcAreaAttacks = null/);
    // The bootstrap payload has no npcs or areaAttack: lodge_bootstrap_fixture_test.rb checks the live filter output.
    // A system built with no scenario knowledge still serves an NPC registered later.
    const sys = new NPCAreaAttacks({});
    assert.equal(sys.stateFor('late_room_npc').waves, 0);
    assert.ok(sys.state.has('late_room_npc'));
});

test('a boss phase beat holds the ring: no wave starts while deps.inBeat says so, and one starts after', () => {
    const r = rig({ player: { x: 10, y: 0 } });
    let beat = true;
    r.deps.inBeat = () => beat;
    assert.equal(r.sys.tryStart('dreamer', sprite(), SPEC), false, 'held in the beat');
    beat = false;
    assert.equal(r.sys.tryStart('dreamer', sprite(), SPEC), true);
});

test('cancel with restartCooldown starts the cooldown over; a plain cancel does not', () => {
    const plain = rig({ player: { x: 10, y: 0 } });
    plain.sys.tryStart('dreamer', sprite(), SPEC);
    plain.advance(300);
    plain.sys.cancel('dreamer', null);
    assert.equal(plain.sys.tryStart('dreamer', sprite(), SPEC), true, 'a plain cancel: it may wind up again at once');

    const r = rig({ player: { x: 10, y: 0 } });
    r.sys.tryStart('dreamer', sprite(), SPEC);
    r.advance(300);
    r.sys.cancel('dreamer', null, { restartCooldown: true });
    assert.equal(r.sys.tryStart('dreamer', sprite(), SPEC), false, 'the next ring waits a full cooldown');
    r.advance(SPEC.cooldownMs - 1);
    assert.equal(r.sys.tryStart('dreamer', sprite(), SPEC), false);
    r.advance(1);
    assert.equal(r.sys.tryStart('dreamer', sprite(), SPEC), true);
});

test('the wave hit message is attack advice: it never waits behind a panel opened after it (neverWait)', () => {
    const calls = [];
    const was = globalThis.window.gameAlert;
    globalThis.window.gameAlert = (...a) => calls.push(a);
    try { defaultAreaDeps(null).toast('Get out of the ring!'); } finally { globalThis.window.gameAlert = was; }
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'Get out of the ring!');
    assert.equal(calls[0][1], 'warning');
    assert.equal(calls[0][4]?.neverWait, true);
});
