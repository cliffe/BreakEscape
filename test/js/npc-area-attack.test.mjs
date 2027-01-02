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
        delay: (ms, fn) => { const t = { at: now + ms, fn, live: true }; timers.push(t); return { cancel: () => { t.live = false; }, elapsed: () => now - (t.at - ms) }; },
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

// ---- Point 32: tell "stomp" (the boss rears and stamps in time with the ring) ----
const stompMod = await import(join(js, 'systems/npc-area-attack.js'));
const { stompLiftAt, stompRisePx, applyStompLift, cracksPath, collectCracksPaths, queueAreaCracks, cracksTextureKey, STOMP_SHAKE } = stompMod;
const STOMP = normaliseAreaAttack({ ...SPEC, tell: 'stomp', cracks: 'vfx/stomp_cracks.png' });
/** How far above its usual place the sprite is drawn (its position never moves). */
const drawnY = (sp) => sp.y - (sp.originY - 0.5) * sp.displayHeight;

function stompScene({ anims = {}, textures = [] } = {}) {
    const sc = fakeScene();
    sc.shakes = [];
    sc.images = [];
    sc.cameras = { main: { shake: (ms, i) => sc.shakes.push([ms, i]) } };
    sc.anims = { get: (k) => anims[k] };
    sc.textures = { exists: (k) => textures.includes(k) };
    sc.add.image = (x, y, key) => { const o = { x, y, key, active: true, depth: 0, setDepth(d) { this.depth = d; return this; }, destroy() { this.active = false; } }; sc.images.push(o); return o; };
    sc.tweens.addCounter = (cfg) => { const t = { cfg, counter: true, removed: false, stop() { this.removed = true; } }; sc.made_tweens.push(t); return t; };
    return sc;
}
const stompSprite = () => {
    const sp = fakeSprite();
    Object.assign(sp, { x: 100, y: 200, originX: 0.5, originY: 0.5, displayHeight: 128, scaleY: 1, body: { offset: { x: 30, y: 90 } } });
    sp.setOrigin = (x, y) => { sp.originX = x; sp.originY = y; return sp; };
    sp.anims = { played: [], currentAnim: null, play(cfg) { this.played.push(cfg); this.currentAnim = { key: cfg.key }; }, stop() { this.stopped = true; }, setCurrentFrame(f) { this.frame = f; } };   // Phaser keeps currentAnim on stop
    return sp;
};

test('stomp normalise: tell defaults to ring; stomp keeps every timing and the damage; cracks only for a safe stomp path', () => {
    assert.equal(normaliseAreaAttack(SPEC).tell, 'ring');
    assert.equal(normaliseAreaAttack({ ...SPEC, tell: 'roar' }).tell, 'ring');
    const ring = normaliseAreaAttack(SPEC);
    for (const k of ['radius', 'radiusPx', 'windUpMs', 'cooldownMs', 'damage', 'rings', 'maxWaves']) assert.equal(STOMP[k], ring[k], k);
    assert.equal(STOMP.tell, 'stomp');
    assert.equal(STOMP.cracks, 'vfx/stomp_cracks.png');
    assert.equal(normaliseAreaAttack({ ...SPEC, cracks: 'vfx/a.png' }).cracks, null, 'ring: no cracks');
    for (const bad of ['../x.png', '/abs.png', 'a b.png', 'x.jpg', 'http://e/x.png', 5]) assert.equal(cracksPath(bad), null, String(bad));
});

test('stomp stand-in curve: 28 px at normal scale; on the ground, a quick rise, a hang, a fast drop landing on the hit', () => {
    assert.equal(stompRisePx(1), 28);
    assert.equal(stompRisePx(undefined), 28);
    assert.equal(stompRisePx(1.5), 42);
    for (const windUp of [1000, 1500, 5000]) {
        const at = (msBeforeHit) => stompLiftAt((windUp - msBeforeHit) / windUp, 28, windUp);
        assert.equal(at(601), 0, 'still on the ground');
        assert.ok(at(500) > 0 && at(500) < 28, 'rising');
        assert.equal(at(379), 28, 'up within 220 ms');
        assert.equal(at(121), 28, 'hanging');
        assert.ok(at(60) > 14 && at(60) < 28, 'dropping, slowly at first');
        assert.ok(at(5) < 3, 'all but down');
        assert.equal(at(0), 0, 'down on the hit');
    }
});

test('applyStompLift: the sprite rises, its body stays put, and it is restored relative to where it stands', () => {
    const sp = stompSprite();
    const lift = { applied: 0 };
    applyStompLift(sp, lift, 8);
    assert.equal(drawnY(sp), 192);
    assert.equal(sp.body.offset.y, 98, 'body offset moves the other way: body.y = y + offset is unchanged');
    sp.y += 5;                                  // pushed mid-wind-up
    applyStompLift(sp, lift, 0);
    assert.equal(drawnY(sp), 205);
    assert.equal(sp.body.offset.y, 90);
});

test('stomp without the atlas frames: a code stand-in over exactly windUpMs, no violet tint; landing shakes and leaves cracks', () => {
    globalThis.window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down' }) };
    const sc = stompScene({ textures: [cracksTextureKey('vfx/stomp_cracks.png')] });
    const v = new AreaTellView(sc, () => {});
    const sp = stompSprite();
    let ms = 0;
    v.tell('dagon', sp, { x: 100, y: 220 }, STOMP, false, () => ms);
    assert.equal(sp.isTinted, false, 'no tint for a stomp');
    ms = 0.75 * STOMP.windUpMs; v.step();
    assert.equal(drawnY(sp), 172, 'jumped 28 px');
    sp.clearTint(); v.keepTint('dagon', sp);
    assert.equal(sp.isTinted, false, 'keepTint leaves a stomp untinted');
    v.impact('dagon', sp, { x: 100, y: 220 }, STOMP, false, 'hit');
    assert.equal(drawnY(sp), 200, 'standing normally at the landing');
    assert.equal(sp.body.offset.y, 90);
    assert.deepEqual(sc.shakes, [[STOMP_SHAKE.ms, STOMP_SHAKE.intensity]]);
    assert.equal(sc.images.length, 1);
    assert.equal(sc.images[0].depth, 220 - STOMP.radiusPx - 2 * TILE, 'on the floor, under everybody');
    delete globalThis.window.npcBehaviorManager;
});

test('stomp under reduced motion: two steps up, no tween, no shake; cracks missing are skipped without error', () => {
    const sc = stompScene();
    const v = new AreaTellView(sc, () => {});
    const sp = stompSprite();
    v.tell('dagon', sp, { x: 100, y: 220 }, STOMP, true);
    assert.ok(!sc.made_tweens.some(t => t.counter));
    const steps = sc.timers.filter(t => t.ms < STOMP.windUpMs);
    sc.timers.forEach(t => t.fn());
    assert.equal(drawnY(sp), 196, 'fully up after the steps: 4 px');
    assert.ok(steps.length >= 2);
    assert.doesNotThrow(() => v.impact('dagon', sp, { x: 100, y: 220 }, STOMP, true, 'miss'));
    assert.equal(drawnY(sp), 200);
    assert.deepEqual(sc.shakes, [], 'no shake under reduced motion');
    assert.equal(sc.images.length, 0, 'no texture, no image');
});

test('stomp with the atlas frames: holds npc-<id>-stomp-<dir> from its first frame; a cancel stops it and the behaviour replays its idle', () => {
    const behaviour = { direction: 'down-left', lastAnimationKey: 'npc-dagon-idle-down-left' };
    globalThis.window.npcBehaviorManager = { getBehavior: () => behaviour };
    const sc = stompScene({ anims: { 'npc-dagon-stomp-down-left': { frames: [1, 2, 3, 4, 5, 6] } } });
    const v = new AreaTellView(sc, () => {});
    const sp = stompSprite();
    v.tell('dagon', sp, { x: 100, y: 220 }, STOMP, false);
    assert.deepEqual(sp.anims.played, [{ key: 'npc-dagon-stomp-down-left', repeat: 0 }]);
    assert.equal(drawnY(sp), 200, 'no stand-in rise when the frames exist');
    v.clear('dagon', sp);                         // KO, calm-down or a phase beat
    assert.equal(sp.anims.stopped, true);
    assert.equal(behaviour.lastAnimationKey, null, 'the next tick plays idle again');
    delete globalThis.window.npcBehaviorManager;
});

test('stomp cancelled mid wind-up (KO, calm): back on his feet at once', () => {
    const sc = stompScene();
    const v = new AreaTellView(sc, () => {});
    const sp = stompSprite();
    let ms = 0;
    v.tell('dagon', sp, { x: 100, y: 220 }, STOMP, false, () => ms);
    ms = 0.75 * STOMP.windUpMs; v.step();
    assert.ok(drawnY(sp) < 200);
    v.clear('dagon', sp);
    assert.equal(drawnY(sp), 200);
    assert.equal(sp.body.offset.y, 90);
    assert.equal(sc.shakes.length, 0, 'no landing shake on a cancel');
    // a late frame after the clear does nothing
    ms = 0.75 * STOMP.windUpMs; v.step();
    assert.equal(drawnY(sp), 200);
});

test('cracks loading: only named stomp images are queued (byDifficulty patches too); none named, none asked for', () => {
    const scen = { rooms: { a: { npcs: [{ behavior: { hostile: { areaAttack: { tell: 'stomp', cracks: 'vfx/c.png' } } } },
        { behavior: { hostile: { areaAttack: { tell: 'ring', cracks: 'vfx/r.png' } } } }] } },
        byDifficulty: { hard: { patch: { areaAttack: { tell: 'stomp', cracks: 'vfx/c.png' } } } } };
    assert.deepEqual(collectCracksPaths(scen), ['vfx/c.png']);
    const loads = [];
    queueAreaCracks({ load: { image: (k, p) => loads.push([k, p]) }, textures: { exists: () => false } }, scen);
    assert.deepEqual(loads, [['area-cracks:vfx/c.png', 'vfx/c.png']]);
    const none = [];
    queueAreaCracks({ load: { image: (k, p) => none.push(k) }, textures: { exists: () => false } }, { rooms: {} });
    assert.equal(none.length, 0);
});

test('wiring: game.js queues the cracks; playAnimation does not cut a stomp short', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /queueAreaCracks\(this, loaded\)/);
    const beh = readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8');
    assert.match(beh, /currentAnim\.startsWith\(/);
});

test('stomp stand-in never moves sprite.y: a teleport mid wind-up lands at the right height', () => {
    const sc = stompScene();
    const v = new AreaTellView(sc, () => {});
    const sp = stompSprite();
    let ms = 0;
    v.tell('dagon', sp, { x: 100, y: 220 }, STOMP, false, () => ms);
    ms = 0.75 * STOMP.windUpMs; v.step();
    assert.equal(sp.y, 200, 'position untouched while reared');
    sp.x = 500; sp.y = 640;                      // body.reset / snap home
    v.clear('dagon', sp);
    assert.equal(sp.y, 640);
    assert.equal(sp.originY, 0.5);
    assert.equal(sp.body.offset.y, 90);
});

test('stomp stand-in does not change what he is drawn in front of or behind', async () => {
    const src = readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8');
    const from = src.indexOf('    updateDepth() {');
    const body = src.slice(from, src.indexOf('\n    }\n', from) + 6);
    const updateDepth = new Function(`return ({ ${body} }).updateDepth`)();
    const sp = stompSprite();
    let depth;
    sp.setDepth = (d) => { depth = d; };
    updateDepth.call({ sprite: sp });
    const before = depth;
    applyStompLift(sp, { applied: 0 }, 8);
    updateDepth.call({ sprite: sp });
    assert.equal(depth, before);
});

test('a hit during a stomp wind-up does not cut off the stomp frames (both flinch paths)', () => {
    for (const [file, call] of [['systems/player-combat.js', 'playHitAnimation(sprite, npcId)'], ['systems/npc-combat.js', 'playHitAnimation(sprite)']]) {
        const src = readFileSync(join(js, file), 'utf8');
        const from = src.indexOf(`  ${call} {`);
        const body = src.slice(from, src.indexOf('\n  }\n', from) + 4);
        const fn = new Function('window', `return ({ ${body} }).playHitAnimation`)({ player: {}, npcBehaviorManager: null });
        const played = [];
        const sprite = (key, isPlaying) => ({ npcId: 'dagon', lastDirection: 'down', scene: { anims: { exists: () => true } },
            anims: { isPlaying, currentAnim: { key } }, play: (k) => played.push(k) });
        fn.call({}, sprite('npc-dagon-stomp-down', true), 'dagon');
        assert.deepEqual(played, [], `${file}: the stomp plays on`);
        fn.call({}, sprite('npc-dagon-idle-down', true), 'dagon');
        assert.deepEqual(played, ['npc-dagon-hit-down'], `${file}: otherwise the flinch as before`);
    }
});

test('a KO mid wind-up stands him up before the death animation takes his origin', () => {
    const src = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8');
    assert.match(src, /npcAreaAttacks\?\.cancel\?\.\(npcId, sprite\);\s+playNPCDeathAnimation\(npcId, sprite\);/);
});

// ---- Live findings L1, L2 and review R2-m1, R2-m2, R2-m4 ----
const { crackLines, drawCracks, applyStompSquash } = stompMod;
const NOART = normaliseAreaAttack({ ...SPEC, tell: 'stomp' });
function drawingScene(opts) {
    const sc = stompScene(opts);
    sc.graphics = [];
    sc.add.graphics = () => {
        const g = { rects: [], alpha: 1, active: true, depth: 0, clear() { this.rects = []; }, fillStyle() {}, fillRect(...r) { this.rects.push(r); }, setDepth(d) { this.depth = d; return this; }, destroy() { this.active = false; } };
        sc.graphics.push(g); return g;
    };
    return sc;
}

test('crack lines: 6 to 8 jagged lines in whole pixels out to the ring, drawn as 2 px blocks that grow', () => {
    for (let x = 0; x < 30; x++) {
        const lines = crackLines({ x: 100 + x, y: 220 }, 96);
        assert.ok(lines.length >= 6 && lines.length <= 8, String(lines.length));
        assert.ok(lines.every(l => l.every(p => Number.isInteger(p.x) && Number.isInteger(p.y)) && l.at(-1).r === 96));
    }
    const g = { rects: [], clear() { this.rects = []; }, fillStyle() {}, fillRect(...r) { this.rects.push(r); } };
    const lines = crackLines({ x: 100, y: 220 }, 96);
    drawCracks(g, lines, 24);
    const near = g.rects.length;
    drawCracks(g, lines, 96);
    assert.ok(near > 0 && g.rects.length > near * 2);
    assert.ok(g.rects.every(([a, b, w, h]) => Number.isInteger(a) && Number.isInteger(b) && w === 2 && h === 2));
});

test('drawn cracks: grow during the warning, sit on the floor, fade over 1.5 s after the hit; a loaded picture replaces them', () => {
    globalThis.window.roomLayerDepthsFor = () => ({ other: 50 });
    const sc = drawingScene();
    const v = new AreaTellView(sc, () => {});
    const sp = stompSprite();
    v.tell('dagon', sp, { x: 100, y: 220 }, NOART, false);
    const g = sc.graphics[0];
    assert.equal(g.depth, 50.03);
    const grow = sc.made_tweens.filter(t => t.counter);
    grow[0].cfg.onUpdate({ getValue: () => 0.5 });
    assert.ok(g.rects.length > 0);
    v.impact('dagon', sp, { x: 100, y: 220 }, NOART, false, 'miss');
    assert.equal(g.active, true, 'still there after the hit');
    assert.ok(sc.made_tweens.some(t => t.cfg?.targets === g && t.cfg.duration === 1500 && t.cfg.alpha === 0));
    const pic = drawingScene({ textures: [cracksTextureKey('vfx/stomp_cracks.png')] });
    new AreaTellView(pic, () => {}).tell('dagon', stompSprite(), { x: 100, y: 220 }, STOMP, false);
    assert.equal(pic.graphics.length, 1, 'only the jump shadow: no drawn cracks');
    delete globalThis.window.roomLayerDepthsFor;
});

test('no camera shake once the player has left the room', () => {
    const sc = drawingScene();
    const v = new AreaTellView(sc, () => {});
    const sp = Object.assign(stompSprite(), { roomId: 'shrine' });
    globalThis.window.currentPlayerRoom = 'hall';
    v.impact('dagon', sp, { x: 100, y: 220 }, NOART, false, 'miss');
    assert.deepEqual(sc.shakes, []);
    globalThis.window.currentPlayerRoom = 'shrine';
    v.impact('dagon', sp, { x: 100, y: 220 }, NOART, false, 'miss');
    assert.equal(sc.shakes.length, 1);
    delete globalThis.window.currentPlayerRoom;
});

test('landing squash keeps the feet and the body box, and is undone', () => {
    const sp = { scaleX: 1, scaleY: 1, originX: 0.5, originY: 0.5, width: 80, height: 80, active: true, scene: {},
        setScale(x, y) { this.scaleX = x; this.scaleY = y; }, setOrigin(x, y) { this.originX = x; this.originY = y; },
        body: { offset: { x: 31, y: 66 }, sourceWidth: 18, sourceHeight: 10 } };
    const box = () => [sp.scaleX * (sp.body.offset.x - sp.originX * 80), sp.scaleY * (sp.body.offset.y - sp.originY * 80), sp.scaleX * sp.body.sourceWidth, sp.scaleY * sp.body.sourceHeight];
    const before = box();
    const squash = applyStompSquash(sp);
    squash.step(1);
    assert.ok(sp.scaleY < 1 && sp.scaleX > 1);
    box().forEach((v, i) => assert.ok(Math.abs(v - before[i]) < 1e-9, `body ${i}`));
    squash.restore();
    assert.deepEqual([sp.scaleX, sp.scaleY, sp.originY, sp.body.offset.x, sp.body.offset.y, sp.body.sourceWidth], [1, 1, 0.5, 31, 66, 18]);
});

test('the shadow stays on the floor while the sprite rears', async () => {
    const { charFootprint } = await import(join(js, 'systems/atmosphere/shadows.js'));
    const sp = Object.assign(stompSprite(), { isAtlas: true });
    const floor = charFootprint(sp).cy;
    applyStompLift(sp, { applied: 0 }, 16);
    assert.equal(charFootprint(sp).cy, floor);
});

test('the stomp-frame guards match this NPC\'s own animation key only', () => {
    for (const f of ['systems/npc-behavior.js', 'systems/npc-combat.js', 'systems/player-combat.js']) {
        const src = readFileSync(join(js, f), 'utf8');
        assert.match(src, /startsWith\(`npc-\$\{(this\.)?npcId\}-stomp-`\)/, f);
        assert.ok(!src.includes("includes('-stomp-')"), f);
    }
});

test('a sprite with no roomId: the cracks sit on the floor of his room, top, middle and bottom; no shake from next door', () => {
    const { npcRoomId } = stompMod;
    const rooms = { shrine: { position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 320 } } };
    Object.assign(globalThis.window, { rooms, roomLayerDepthsFor: (id) => (id === 'shrine' ? { other: 64.4 } : null) });
    const records = {
        behaviour: { npcBehaviorManager: { getBehavior: () => ({ roomId: 'shrine', direction: 'down' }) } },
        npc: { npcManager: { getNPC: () => ({ roomId: 'shrine' }) } },
        floor: {}
    };
    for (const [from, record] of Object.entries(records)) {
        Object.assign(globalThis.window, { npcBehaviorManager: null, npcManager: null }, record);
        for (const y of [80, 180, 300]) {
            const sp = Object.assign(stompSprite(), { y, npcId: 'dagon', roomId: null });
            const centre = { x: 100, y };
            assert.equal(npcRoomId(sp, centre), 'shrine', `${from} ${y}`);
            const sc = drawingScene();
            const v = new AreaTellView(sc, () => {});
            v.tell('dagon', sp, centre, NOART, false);
            assert.equal(sc.graphics[0].depth, 64.4 + 0.03, `${from} ${y}`);
            globalThis.window.currentPlayerRoom = 'hall';
            v.impact('dagon', sp, centre, NOART, false, 'miss');
            assert.deepEqual(sc.shakes, [], `${from} ${y}: no shake in the hall`);
        }
    }
    for (const k of ['rooms', 'roomLayerDepthsFor', 'npcBehaviorManager', 'npcManager', 'currentPlayerRoom']) delete globalThis.window[k];
});

test('a floor oval shrinks under him while he is up, is gone on landing; the drop shadow gives way to it', () => {
    const sc = drawingScene();
    const v = new AreaTellView(sc, () => {});
    const sp = stompSprite();
    let ms = 0;
    v.tell('dagon', sp, { x: 100, y: 220 }, NOART, false, () => ms);
    const oval = sc.graphics[1];
    const widthAt = (t) => { oval.rects.length = 0; ms = t * NOART.windUpMs; v.step(); return Math.max(0, ...oval.rects.map(r => r[2])); };
    assert.equal(widthAt(0.3), 0, 'none while he stands');
    const low = widthAt(0.63), top = widthAt(0.8);
    assert.ok(top > 0 && low > top, `shrinks as he rises (${low} to ${top})`);
    assert.equal(sp._stompLiftPx, 28);
    assert.equal(widthAt(1), 0, 'gone on landing');
    v.impact('dagon', sp, { x: 100, y: 220 }, NOART, false, 'miss');
    assert.equal(oval.active, false);
    assert.equal(sp._stompLiftPx, 0);
    const shadows = readFileSync(join(js, 'systems/atmosphere/shadows.js'), 'utf8');
    assert.match(shadows, /onScreen\(view, cx, cy\) && !\(owner\._stompLiftPx > 0\)/);
    assert.match(shadows, /if \(o\?\._stompLiftPx > 0\) \{ img\.setVisible\(false\); return; \}/);
});

test('cracks stop at the floor top and the side walls, keeping their shape, for a boss at the top, middle and bottom', () => {
    const { clipCracks, floorBounds } = stompMod;
    globalThis.window.rooms = { shrine: { position: { x: 32, y: 64 }, map: { widthInPixels: 320, heightInPixels: 320 } } };
    const bounds = floorBounds('shrine');
    assert.deepEqual(bounds, { top: 128, left: 64, right: 320 });
    for (const x of [70, 190, 310]) {
        for (const y of [134, 240, 370]) {
            const full = crackLines({ x, y }, 96);
            const cut = clipCracks(full, bounds);
            cut.forEach((l, i) => l.slice(0, -1).forEach((p, k) => assert.deepEqual(p, full[i][k], 'same shape on the floor')));
            const sc = drawingScene();
            const v = new AreaTellView(sc, () => {});
            v.tell('dagon', Object.assign(stompSprite(), { x, y, roomId: 'shrine' }), { x, y }, NOART, false);
            const grow = sc.made_tweens.filter(tw => tw.counter)[0].cfg;
            for (const at of [0.25, 0.5, 1]) {
                grow.onUpdate({ getValue: () => at });
                assert.ok(sc.graphics[0].rects.length > 0);
                for (const [px, py, w] of sc.graphics[0].rects) assert.ok(py >= bounds.top && px >= bounds.left && px + w <= bounds.right, `${x},${y}: ${px},${py}`);
            }
        }
    }
    delete globalThis.window.rooms;
});

test('the oval under him lies over the cracks and the inner disc, and under the characters', () => {
    globalThis.window.roomLayerDepthsFor = () => ({ other: 50 });
    const sc = drawingScene();
    const sp = Object.assign(stompSprite(), { depth: 220.5 });
    new AreaTellView(sc, () => {}).tell('dagon', sp, { x: 100, y: 220 }, NOART, false);
    const [cracks, oval] = sc.graphics;
    const fill = sc.made[1];
    assert.ok(cracks.depth < fill.depth && fill.depth < oval.depth && oval.depth < sp.depth, `${cracks.depth} ${fill.depth} ${oval.depth}`);
    delete globalThis.window.roomLayerDepthsFor;
});

// ---- The rest after a stomp (areaAttack.restMs) --------------------------------------------

const { stompCrouchAt, STOMP_REST_MS } = stompMod;
const REST_SPEC = { ...SPEC, tell: 'stomp' };
// A landed stomp: the player in the ring, the wind-up run out
function landed(spec = REST_SPEC, opts = {}) {
    const r = rig({ player: { x: 10, y: 0 }, ...opts });
    const rested = [];
    r.deps.openForRest = (id, ms) => rested.push([id, ms]);
    r.deps.view.endRest = (id) => r.log.push(['end-rest', id]);
    r.deps.view.impact = (id, s, c, sp) => r.log.push(['impact', id, sp.restMs]);
    const s = sprite();
    r.sys.tryStart('d', s, spec);
    r.advance(1500);
    return { ...r, s, rested, ends: () => r.log.filter(e => e[0] === 'end-rest').length };
}

test('restMs: 1500 by default for a stomp, 0 for other tells, kept within 0 to 3000', () => {
    assert.equal(STOMP_REST_MS, 1500);
    assert.equal(normaliseAreaAttack(REST_SPEC).restMs, 1500);
    assert.equal(normaliseAreaAttack(SPEC).restMs, 0);
    assert.equal(normaliseAreaAttack({ ...SPEC, tell: 'roar' }).restMs, 0);
    assert.equal(normaliseAreaAttack({ ...REST_SPEC, restMs: 0 }).restMs, 0);
    assert.equal(normaliseAreaAttack({ ...SPEC, restMs: 500 }).restMs, 500);
    assert.equal(normaliseAreaAttack({ ...REST_SPEC, restMs: 9000 }).restMs, 3000);
    assert.equal(normaliseAreaAttack({ ...REST_SPEC, restMs: -5 }).restMs, 0);
});

test('rest: held for exactly restMs after the landing, open for that long, and no new wave inside it', () => {
    const r = landed();
    assert.deepEqual(r.rested, [['d', 1500]]);
    assert.equal(r.sys.holding('d', r.s), true);
    r.sys.state.get('d').lastLandedAt = null;               // even with no cooldown in the way
    assert.equal(r.sys.tryStart('d', r.s, REST_SPEC), false);
    r.advance(1499);
    assert.equal(r.sys.holding('d', r.s), true);
    r.advance(1);
    assert.equal(r.sys.holding('d', r.s), false);
    assert.equal(r.ends(), 1);
    r.advance(10000);
    assert.equal(r.ends(), 1, 'no left-over timer');
});

test('rest: reduced motion is the same length; other tells have none; two rings rest after the second only', () => {
    const q = landed(REST_SPEC, { reduced: true });
    q.advance(1499);
    assert.equal(q.sys.isResting('d'), true);
    q.advance(1);
    assert.equal(q.sys.isResting('d'), false);
    const ring = landed(SPEC);
    assert.equal(ring.sys.holding('d', ring.s), false);
    assert.deepEqual(ring.rested, []);
    const two = landed({ ...REST_SPEC, rings: 2 });
    assert.equal(two.sys.isResting('d'), false, 'the second ring winds up at once');
    assert.deepEqual(two.log.filter(e => e[0] === 'impact'), [['impact', 'd', 0]]);
    two.advance(1500);
    assert.equal(two.sys.isResting('d'), true);
});

test('rest: cancel (KO, phase change, hide, wake hold), a pause or conversation, and a gone sprite each end it once', () => {
    const ways = {
        cancel: (r) => r.sys.cancel('d', r.s),
        phase: (r) => r.sys.cancel('d', r.s, { restartCooldown: true }),
        paused: (r) => { r.deps.interrupted = () => true; assert.equal(r.sys.holding('d', r.s), false); },
        unloaded: (r) => { r.s.active = false; assert.equal(r.sys.holding('d', r.s), false); }
    };
    for (const [name, end] of Object.entries(ways)) {
        const r = landed();
        end(r);
        assert.equal(r.sys.isResting('d'), false, name);
        r.advance(5000);
        assert.equal(r.ends(), 1, name);
    }
    for (const [event, data] of [['npc_ko', {}], ['npc_hostile_state_changed', { isHostile: false }], ['npc_hidden', {}]]) {
        const r = landed();
        const on = {};
        r.sys.watch({ on: (n, f) => { on[n] = f; } });
        on[event]({ npcId: 'd', ...data });
        assert.equal(r.sys.isResting('d'), false, event);
    }
    const beat = landed(REST_SPEC);
    beat.sys.cancel('d');
    beat.deps.inBeat = () => true;
    beat.sys.windUp('d', beat.s, normaliseAreaAttack(REST_SPEC), { x: 0, y: 0 }, 1);
    beat.advance(1500);
    assert.equal(beat.sys.isResting('d'), false, 'a phase beat holds him instead');
});

test('rest: the player leaving does not strand him; the timer ends it with nobody asking', () => {
    const r = landed();
    r.rigState.player = { x: 5000, y: 0 };
    r.advance(1500);
    assert.equal(r.sys.isResting('d'), false);
    assert.equal(r.ends(), 1);
});

test('crouch curve: down, held, and up over 200 ms, finished before the rest ends', () => {
    assert.equal(stompCrouchAt(0, 1000), 0);
    assert.equal(stompCrouchAt(70, 1000), 1);
    assert.equal(stompCrouchAt(760, 1000), 1);
    assert.ok(Math.abs(stompCrouchAt(860, 1000) - 0.5) < 1e-9);
    assert.equal(stompCrouchAt(960, 1000), 0);
    for (const rest of [1, 30, 100, 250, 3000]) {
        for (let ms = 0; ms <= rest; ms++) assert.ok(stompCrouchAt(ms, rest) >= 0 && stompCrouchAt(ms, rest) <= 1, `${rest}@${ms}`);
        assert.equal(stompCrouchAt(rest, rest), 0);
    }
});

// A sprite applyStompSquash can work on, 160 px square
function squashSprite() {
    const sp = fakeSprite();
    Object.assign(sp, { x: 100, y: 200, width: 160, height: 160, scaleX: 1, scaleY: 1, originX: 0.5, originY: 0.5, displayHeight: 160,
        body: { offset: { x: 60, y: 120 }, sourceWidth: 40, sourceHeight: 30 } });
    sp.setScale = (x, y) => { sp.scaleX = x; sp.scaleY = y; };
    sp.setOrigin = (x, y) => { sp.originX = x; sp.originY = y; };
    sp.anims = { currentAnim: null, play() {}, stop() {} };
    return sp;
}
const drawn = (sp) => ({ top: sp.y - sp.originY * sp.height * sp.scaleY, width: sp.width * sp.scaleX });

test('rest squash: crouch held, a smooth rise with no size or position jump, everything restored', () => {
    const sc = stompScene();
    const v = new AreaTellView(sc, () => {});
    const sp = squashSprite();
    const before = JSON.stringify([drawn(sp), sp.originY, sp.body]);
    v.impact('d', sp, { x: 100, y: 220 }, normaliseAreaAttack(REST_SPEC), false, 'miss');
    const t = sc.made_tweens.filter(x => x.counter).find(x => x.cfg.duration === 1500);
    assert.ok(t, 'a squash tween as long as the rest');
    let last = null;
    for (let ms = 0; ms <= 1500; ms += 16) {
        t.cfg.onUpdate({ getValue: () => ms / 1500 });
        const now = drawn(sp);
        if (ms >= 500 && ms <= 1260) assert.ok(now.top - drawn(squashSprite()).top > 10, 'still crouched');
        if (ms > 100) {
            assert.ok(Math.abs(now.top - last.top) <= 3, `top ${ms}`);
            assert.ok(Math.abs(now.width - last.width) <= 3, `width ${ms}`);
        }
        last = now;
    }
    assert.deepEqual(last, drawn(squashSprite()), 'standing before the rest ends: nothing to snap back');
    v.endRest('d');
    assert.equal(JSON.stringify([drawn(sp), sp.originY, sp.body]), before);
});

test('rest view: cut short mid-crouch it stands him up; reduced motion never squashes', () => {
    const sc = stompScene();
    const v = new AreaTellView(sc, () => {});
    const sp = squashSprite();
    v.impact('d', sp, { x: 100, y: 220 }, normaliseAreaAttack(REST_SPEC), false, 'miss');
    const t = sc.made_tweens.filter(x => x.counter).find(x => x.cfg.duration === 1500);
    t.cfg.onUpdate({ getValue: () => 0.5 });
    v.endRest('d');
    assert.equal(sp.scaleY, 1);
    assert.equal(t.removed, true);
    const calm = squashSprite();
    const sc2 = stompScene();
    new AreaTellView(sc2, () => {}).impact('d', calm, { x: 100, y: 220 }, normaliseAreaAttack(REST_SPEC), true, 'miss');
    assert.equal(calm.scaleY, 1);
    assert.equal(sc2.made_tweens.length, 0);
});

test('rest view with stomp frames: the last frame is held until the rest ends, then the idle replays', () => {
    const behaviour = { direction: 'down', lastAnimationKey: 'x' };
    globalThis.window.npcBehaviorManager = { getBehavior: () => behaviour };
    const sc = stompScene({ anims: { 'npc-d-stomp-down': { frames: [1, 2, 3] } } });
    const v = new AreaTellView(sc, () => {});
    const sp = stompSprite();
    let frame = null;
    sp.anims.play = function (cfg) { this.currentAnim = { key: cfg.key }; };
    sp.anims.stop = () => {};
    sp.anims.setCurrentFrame = (f) => { frame = f; };
    v.tell('d', sp, { x: 100, y: 220 }, normaliseAreaAttack(REST_SPEC), false);
    v.impact('d', sp, { x: 100, y: 220 }, normaliseAreaAttack(REST_SPEC), false, 'miss');
    assert.equal(frame, 3, 'the last frame');
    assert.equal(behaviour.lastAnimationKey, 'x', 'still held');
    v.endRest('d');
    assert.equal(behaviour.lastAnimationKey, null);
    delete globalThis.window.npcBehaviorManager;
});

test('rest in combat: no swing or counter, no guard, open at least as long as the rest, and it ends with a reset', async () => {
    const maths = { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } };
    const anything = () => new Proxy(function () {}, { get: () => anything() });
    globalThis.Phaser ??= new Proxy({ Math: maths }, { get: (t, k) => (k in t ? t[k] : anything()) });
    const { NPCCombat } = await import(join(js, 'systems/npc-combat.js'));
    const saved = { hostile: window.npcHostileSystem, area: window.npcAreaAttacks, behaviour: window.npcBehaviorManager };
    const scene = { time: { now: 1000 } };
    const combat = new NPCCombat(scene);
    let resting = true;
    window.npcAreaAttacks = { isResting: () => resting, isWindingUp: () => false };
    window.npcHostileSystem = { getState: () => ({ isHostile: true, isKO: false, attackRange: 40, bystander: false }) };
    window.npcBehaviorManager = { getBehavior: () => ({ config: { hostile: { fightStyle: 'brawler', openAfterSwingMs: 0 } } }) };
    combat.reactiveGuardUntil.set('d', 99999);
    combat.counterDueAt.set('d', 1000);
    combat.openForRest('d', 3000);
    assert.equal(combat.canAttack('d'), false);
    assert.equal(combat.canAttack('d', { counter: true }), false);
    assert.equal(combat.isGuarding('d'), false);
    assert.equal(combat.counterDueAt.has('d'), false);
    scene.time.now = 3999;
    assert.equal(combat.isOpenNow('d'), true);
    scene.time.now = 4000;
    assert.equal(combat.isOpenNow('d'), false);
    scene.time.now = 2000;
    combat.resetGlancing('d');
    assert.equal(combat.isOpenNow('d'), false);
    Object.assign(window, { npcHostileSystem: saved.hostile, npcAreaAttacks: saved.area, npcBehaviorManager: saved.behaviour });
});

test('rest wiring: a leashed boss is not pulled back, the body may still be pushed, a flinch keeps the held frame', () => {
    const behavior = readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8');
    const early = behavior.indexOf("if (isHostile && window.npcAreaAttacks?.isResting?.(this.npcId)) return 'chase';");
    assert.ok(early > behavior.indexOf('followKeepsChase({ tether'), 'after the follow tether: followers as before');
    assert.ok(early < behavior.indexOf('this._stepLeashCalm(isHostile, playerPos)) {'), 'before any calm-down or pull back');
    assert.match(behavior, /!\(this\.sprite\.knockbackTimer && window\.npcAreaAttacks\.isResting/);
    const player = readFileSync(join(js, 'systems/player-combat.js'), 'utf8');
    assert.match(player, /sprite\.anims\?\.isPlaying \|\| window\.npcAreaAttacks\?\.isWindingUp\?\.\(npcId\) \|\| window\.npcAreaAttacks\?\.isResting/);
    assert.match(readFileSync(join(js, 'systems/npc-area-attack.js'), 'utf8'), /openForRest\?\.\(npcId, ms\)/);
});

// ---- The landing frame on the damage's clock, and the rest's tint ----------------------------

const { stompFrameAt, restTintAt, REST_TINT } = stompMod;
const { SpriteEffectsSystem } = await import(join(js, 'systems/sprite-effects.js'));
const FRAMES = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * The real system and view on a fake scene stepped a game frame at a time: the timers advance only
 * while the scene runs, then the scene's update listeners run, as Phaser orders them.
 */
function game({ anims = true, reduced = false } = {}) {
    const sc = stompScene({ anims: anims ? { 'npc-d-stomp-down': { frames: FRAMES, frameRate: 8 } } : {} });
    const listeners = [], clocks = [];
    let now = 0;
    sc.events = { on: (n, f) => { if (n === 'update') listeners.push(f); }, once: () => {}, off: () => {} };
    sc.time.delayedCall = (ms, fn) => {
        const c = { ms, fn, elapsed: 0, live: true, getElapsed: () => c.elapsed, remove: () => { c.live = false; } };
        clocks.push(c); return c;
    };
    const sp = stompSprite();
    sp.anims = {
        currentAnim: null, frame: null,
        play(cfg) { this.currentAnim = { key: cfg.key, frames: FRAMES }; this.frame = 0; },
        stop() {}, setCurrentFrame(f) { this.frame = f; }
    };
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down' }) };
    const view = new AreaTellView(sc, () => {});
    const log = [];
    const real = defaultAreaDeps(sc);
    const sys = new NPCAreaAttacks({
        now: () => now, delay: real.delay, view, reducedMotion: () => reduced,
        playerFeet: () => ({ x: 100, y: 200 }), reaches: () => true, strikeAllowed: () => true,
        npcAble: () => true, meleeBusy: () => false, holdNpc: () => {}, releaseNpc: () => {},
        hitPlayer: () => log.push(now), emit: () => {}, sound: () => {}
    });
    const tick = (delta = 16) => {
        now += delta;
        for (const c of [...clocks]) {
            if (!c.live) continue;
            c.elapsed += delta;
            if (c.elapsed >= c.ms) { c.live = false; c.fn(); }
        }
        listeners.forEach(f => f());
    };
    return { sys, view, sp, log, tick, get now() { return now; } };
}

/** Run a whole wind-up; returns the game time each frame (or the stand-in's touchdown) first showed. */
function windUpRun(windUpMs, { delta = 16, pauseAt = null, anims = true } = {}) {
    const g = game({ anims });
    const spec = { ...REST_SPEC, windUpMs };
    g.sys.windUp('d', g.sp, { ...normaliseAreaAttack(spec), windUpMs }, { x: 100, y: 200 }, 1);
    const first = new Map();
    let up = false, down = null, paused = false;
    while (g.log.length === 0 && g.now < windUpMs * 2) {
        // A paused scene gets no ticks: neither the timers nor the update listeners run
        if (pauseAt !== null && !paused && g.now >= pauseAt) paused = true;
        g.tick(delta);
        if (anims && !first.has(g.sp.anims.frame)) first.set(g.sp.anims.frame, g.now);
        const lifted = drawnY(g.sp) < 200;
        if (up && !lifted && down === null) down = g.now;
        up ||= lifted;
    }
    return { ...g, first, down, hit: g.log[0] };
}

test('landing frame: begins with the damage at 800, 1000, 2000 and 3000 ms, also after a pause', () => {
    for (const windUp of [800, 1000, 2000, 3000]) {
        for (const opts of [{}, { delta: 50 }, { pauseAt: windUp / 2 }]) {
            const r = windUpRun(windUp, opts);
            const label = `${windUp} ${JSON.stringify(opts)}`;
            assert.ok(Math.abs(r.first.get(7) - r.hit) <= (opts.delta || 16), label);
            assert.equal(r.first.get(7), r.hit, `${label}: the same game frame`);
            const each = Math.min(125, windUp / 8);
            const step = opts.delta || 16;
            for (let i = 1; i < 8; i++) assert.ok(Math.abs(r.first.get(i) - (windUp - (7 - i) * each)) <= step, `${label}: frame ${i} at ${r.first.get(i)}`);
            assert.ok(r.first.get(0) <= step, `${label}: first frame at ${r.first.get(0)}`);
        }
    }
    assert.equal(stompFrameAt(0, 2000, 8, 125), 0);
    assert.equal(stompFrameAt(1124, 2000, 8, 125), 0);
    assert.equal(stompFrameAt(1999, 2000, 8, 125), 6);
    assert.equal(stompFrameAt(2000, 2000, 8, 125), 7);
});

test('stand-in: touches down on the game frame the damage lands, also after a pause', () => {
    for (const windUp of [800, 1000, 2000, 3000]) {
        for (const opts of [{}, { delta: 50 }, { pauseAt: windUp / 2 }]) {
            const r = windUpRun(windUp, { ...opts, anims: false });
            assert.equal(r.down, r.hit, `${windUp} ${JSON.stringify(opts)}`);
        }
    }
});

// A landed stomp in the game harness, resting
function resting(opts = {}) {
    const g = game(opts);
    g.sys.windUp('d', g.sp, normaliseAreaAttack(REST_SPEC), { x: 100, y: 200 }, 1);
    while (!g.sys.isResting('d')) g.tick();
    return g;
}
const run = (g, ms) => { for (let t = 0; t < ms; t += 10) g.tick(10); };

test('rest tint: two swells over 1500 ms, the landing frame held, then he stands, and no tint is left', () => {
    const g = resting();
    assert.equal(g.sp.anims.frame, 7);
    run(g, 380);
    assert.equal(g.sp.tintTopLeft, REST_TINT, 'first swell');
    run(g, 370);
    assert.equal(g.sp.isTinted, false, 'between them');
    run(g, 370);
    assert.equal(g.sp.tintTopLeft, REST_TINT, 'second swell');
    assert.equal(g.sp.anims.frame, 7);
    run(g, 200);
    assert.equal(g.sp.anims.frame, 1, 'rising');
    run(g, 100);
    assert.equal(g.sp.anims.frame, 0, 'standing');
    assert.equal(g.sys.isResting('d'), true);
    run(g, 100);
    assert.equal(g.sys.isResting('d'), false);
    assert.equal(g.sp.isTinted, false);
    let peaks = 0;
    for (let ms = 1; ms < 1500; ms++) if (restTintAt(ms, 1500) > restTintAt(ms - 1, 1500) && restTintAt(ms, 1500) >= restTintAt(ms + 1, 1500)) peaks++;
    assert.equal(peaks, 2);
});

test('rest tint: gone after a knock-out, a calm turn or a hide; a phase tint comes back', () => {
    for (const [event, data] of [['npc_ko', {}], ['npc_hostile_state_changed', { isHostile: false }], ['npc_hidden', {}]]) {
        const g = resting();
        run(g, 370);
        assert.equal(g.sp.isTinted, true);
        const on = {};
        g.sys.watch({ on: (n, f) => { on[n] = f; } }, () => g.sp);
        on[event]({ npcId: 'd', ...data });
        assert.equal(g.sp.isTinted, false, event);
        run(g, 500);
        assert.equal(g.sp.isTinted, false, `${event}: stays off`);
    }
    const g = game();
    g.sp.setTint(0x8844cc);
    g.sys.windUp('d', g.sp, normaliseAreaAttack(REST_SPEC), { x: 100, y: 200 }, 1);
    run(g, 1900);
    g.sys.cancel('d', g.sp);
    assert.equal(g.sp.tintTopLeft, 0x8844cc);
});

test('rest tint: a punch flash runs untouched; the tint comes back, or ends cleanly', () => {
    const saved = window.spriteEffects;
    for (const endsInRest of [true, false]) {
        const flashes = [];
        const fx = new SpriteEffectsSystem({ tweens: { add: (cfg) => { flashes.push(cfg); return { stop() {} }; } } });
        window.spriteEffects = fx;
        const g = resting();
        run(g, 370);
        fx.flashDamage(g.sp);
        run(g, 50);
        assert.equal(g.sp.tintTopLeft, 0xff0000, 'the flash shows');
        if (endsInRest) {
            flashes[0].onComplete();
            run(g, 700);
            assert.equal(g.sp.tintTopLeft !== 0xff0000 && g.sp.isTinted, true, 'the rest tint is back');
            run(g, 600);
        } else {
            g.sys.cancel('d', g.sp);
            flashes[0].onComplete();
        }
        assert.equal(g.sp.isTinted, false, `ends in rest: ${endsInRest}`);
    }
    window.spriteEffects = saved;
});

test('rest tint under reduced motion: steady, then gone', () => {
    const g = resting({ reduced: true });
    for (let i = 0; i < 140; i++) { assert.equal(g.sp.tintTopLeft, REST_TINT); g.tick(10); }
    run(g, 200);
    assert.equal(g.sp.isTinted, false);
});

test('a second ring shows the first landing before it crouches again', () => {
    const g = game();
    g.sys.windUp('d', g.sp, normaliseAreaAttack({ ...REST_SPEC, rings: 2 }), { x: 100, y: 200 }, 1);
    while (g.log.length === 0) g.tick();
    assert.equal(g.sp.anims.frame, 7);
    run(g, 100);
    assert.equal(g.sp.anims.frame, 7);
    run(g, 100);
    assert.equal(g.sp.anims.frame, 0);
    // One ring with no rest: nothing carries over into a later wave
    const one = game();
    const spec = normaliseAreaAttack({ ...REST_SPEC, restMs: 0 });
    for (let wave = 0; wave < 2; wave++) {
        one.sys.windUp('d', one.sp, spec, { x: 100, y: 200 }, 1);
        assert.equal(one.sp.anims.frame, 0, `wave ${wave} starts on the first frame`);
        while (one.log.length === wave) one.tick();
    }
});

test('flinch and playAnimation leave held stomp frames alone through the wind-up', () => {
    for (const f of ['systems/npc-behavior.js', 'systems/npc-combat.js', 'systems/player-combat.js']) {
        assert.match(readFileSync(join(js, f), 'utf8'), /npcAreaAttacks\?\.isWindingUp\?\.\(/, f);
    }
});

test('no start while a guard owes a counter-jab', () => {
    const { sys, deps } = rig();
    deps.counterOwed = () => true;
    assert.equal(sys.tryStart('a', sprite(), SPEC), false);
    deps.counterOwed = () => false;
    assert.equal(sys.tryStart('a', sprite(), SPEC), true);
});
