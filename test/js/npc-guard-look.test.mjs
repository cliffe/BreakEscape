// NPC blocking, the look (systems/npc-guard-look.js): the shield while a fighter covers up, the clink and spark on a
// blocked punch, the break's flash, sound and cracked shield (and its still sign under reduced motion), the one-time
// tip, clean-up, the pose on the two sheets without a jab, the sound-manager pitch option, and the wiring in
// player-combat.js (a stub guard and the real engine). Run with: node test/js/npc-guard-look.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

if (!process.env.GUARD_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const stubs = {
  'systems/interaction-walls.js': 'export const wallClearFrom = () => true; export const playerFeet = (p) => ({ x: p.x, y: p.y }); export const feetClear = () => true; export const doorGapRects = () => [];',
  'systems/npc-sprites.js': STUB_NPC_SPRITES
};
const L = await import(engineModuleUrl('systems/npc-guard-look.js'));
const { CombatEvents: E } = await import(engineModuleUrl('events/combat-events.js'));
const { COMBAT_CONFIG } = await import(engineModuleUrl('config/combat-config.js'));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs }));
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js', { stubs }));
const SoundManager = (await import(engineModuleUrl('systems/sound-manager.js'))).default;
const { NPCBehavior } = (await import(engineModuleUrl('systems/npc-behavior.js', { stubs }))).default;

// ---- fakes -----------------------------------------------------------------

function makeDispatcher() {
  const map = new Map();
  return {
    on(ev, fn) { if (!map.has(ev)) map.set(ev, new Set()); map.get(ev).add(fn); },
    off(ev, fn) { map.get(ev)?.delete(fn); },
    emit(ev, d) { for (const fn of [...(map.get(ev) || [])]) fn(d); },
    count() { let n = 0; for (const s of map.values()) n += s.size; return n; }
  };
}

function makeScene() {
  const scene = { time: { now: 0 }, timers: [], graphics: [], handlers: new Map() };
  scene.time.delayedCall = (ms, fn) => {
    const t = { at: scene.time.now + ms, fn, dead: false, remove() { t.dead = true; } };
    scene.timers.push(t);
    return t;
  };
  scene.tick = (ms) => {
    const end = scene.time.now + ms;
    for (;;) {
      const due = scene.timers.filter((t) => !t.dead && t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      scene.time.now = due.at; due.dead = true; due.fn();
    }
    scene.time.now = end;
    for (const fn of [...(scene.handlers.get('update') || [])]) fn();
  };
  scene.add = {
    graphics() {
      const g = { rects: [], x: 0, y: 0, visible: true, destroyed: false, depth: 0, fill: null,
        fillStyle(c) { g.fill = c; }, fillRect(x, y, w, h) { g.rects.push({ x, y, w, h, c: g.fill }); },
        setDepth(d) { g.depth = d; return g; }, setPosition(x, y) { g.x = x; g.y = y; return g; },
        setVisible(v) { g.visible = v; return g; }, destroy() { g.destroyed = true; } };
      scene.graphics.push(g);
      return g;
    }
  };
  scene.events = {
    on(ev, fn) { if (!scene.handlers.has(ev)) scene.handlers.set(ev, new Set()); scene.handlers.get(ev).add(fn); },
    once(ev, fn) { scene.events.on(ev, fn); },
    off(ev, fn) { scene.handlers.get(ev)?.delete(fn); },
    emit(ev) { for (const fn of [...(scene.handlers.get(ev) || [])]) fn(); }
  };
  scene.anims = { exists: () => true, get: () => ({ duration: 450 }) };
  return scene;
}

function makeStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

let scene, dispatcher, look, sprite, played, tints, shakes, tips, store, reduced, tipUp, guardMap, tipsDown;
function setup({ reducedMotion = false, keepStore = false, sounds = {} } = {}) {
  scene = makeScene();
  dispatcher = makeDispatcher();
  played = []; tints = []; shakes = 0; tips = []; reduced = reducedMotion; tipUp = false; tipsDown = 0;
  if (!keepStore || !store) store = makeStore();
  guardMap = new Map();
  sprite = { npcId: 'n', x: 100, y: 100, active: true, visible: true, scene, displayHeight: 80 };
  const win = {
    eventDispatcher: dispatcher,
    soundManager: { sounds, play: (name, opts = {}) => played.push([name, opts.rate, opts.volume]) },
    spriteEffects: { flashTint: (s, c) => tints.push(c) },
    screenEffects: { shakeNPCHit: () => { shakes++; } },
    matchMedia: (q) => ({ matches: reduced && q.includes('reduce') }),
    localStorage: store,
    showFightTip: (text, ms) => { tips.push([text, ms]); return () => { tipsDown++; }; },
    document: { getElementById: (id) => (id === 'fight-tip' && tipUp ? {} : null) },
    player: { x: 120, y: 100 },
    npcCombat: { reactiveGuardUntil: guardMap },
    attackTelegraph: { isActive: () => false }
  };
  look = new L.NPCGuardLook(scene, { win, dispatcher, spriteOf: (id) => (id === 'n' ? sprite : null) });
  return win;
}
const up = () => { guardMap.set('n', 9999); dispatcher.emit(E.NPC_GUARD_UP, { npcId: 'n', own: false }); };
const hitEv = (count = 1) => dispatcher.emit(E.NPC_GUARD_HIT, { npcId: 'n', count, kind: 'jab', strain: 10, breakAt: 70 });
const mark = () => look.marks.get('n');

// ---- pure ------------------------------------------------------------------

test('pure: the clink rises a little with each punch on one guard and stops at a cap', () => {
  assert.equal(L.clinkRate(1), L.CLINK_BASE_RATE);
  assert.ok(L.clinkRate(2) > L.clinkRate(1) && L.clinkRate(3) > L.clinkRate(2));
  assert.ok(L.clinkRate(2) - L.clinkRate(1) <= 0.1, 'a little');
  assert.equal(L.clinkRate(50), L.CLINK_MAX_RATE);
  assert.equal(L.clinkRate(undefined), L.CLINK_BASE_RATE);
});

test('pure: the shield and cracked shield are small pixel maps with a black outline, the size of the "!" mark', () => {
  const cells = L.markCells(L.SHIELD, { '#': 0, o: 1, h: 2 });
  assert.ok(cells.some((c) => c.colour === 0) && cells.some((c) => c.colour === 1));
  assert.equal(L.SHIELD.length * L.MARK_CELL, 20, '20 px tall, beside the 21 px "!"');
  assert.equal(L.SHIELD_BROKEN.length, L.SHIELD.length);
  for (const row of [...L.SHIELD, ...L.SHIELD_BROKEN]) assert.equal(row.length, L.SHIELD[0].length);
  assert.notDeepEqual(L.SHIELD, L.SHIELD_BROKEN, 'the broken one shows a crack');
});

// ---- up / pose mark ----------------------------------------------------------

test('guard up: a grey shield over the head, the "!" spot, held and following the fighter until the guard drops', () => {
  setup();
  up();
  const m = mark();
  assert.ok(m, 'a mark');
  assert.equal(m.kind, 'guard');
  assert.equal(m.g.depth, L.MARK_DEPTH);
  assert.ok(m.g.rects.some((r) => r.c === L.COLOURS.shield), 'grey fill');
  assert.equal(m.g.x, Math.round(100 - m.w / 2));
  assert.ok(m.g.y < 100 - 40, 'above the head');
  sprite.x = 140; scene.tick(16);
  assert.equal(m.g.x, Math.round(140 - m.w / 2), 'follows');
  scene.tick(1500);
  assert.equal(mark(), m, 'held for the whole guard');
  dispatcher.emit(E.NPC_GUARD_DROPPED, { npcId: 'n', reason: 'time', counter: false });
  assert.equal(mark(), undefined);
  assert.equal(m.g.destroyed, true, 'gone at once');
});

test('the shield hides while the wind-up "!" takes its spot', () => {
  const win = setup();
  up();
  win.attackTelegraph.isActive = () => true;
  scene.tick(16);
  assert.equal(mark().g.visible, false);
  win.attackTelegraph.isActive = () => false;
  scene.tick(16);
  assert.equal(mark().g.visible, true);
});

// ---- hit ---------------------------------------------------------------------

test('a punch on the guard: a lockpick clink, higher each time, a spark that goes in 90 ms, no flash or shake', () => {
  setup();
  up();
  hitEv(1); hitEv(2); hitEv(3);
  const clinks = played.filter(([n]) => n === L.CLINK_SOUND);
  assert.ok(clinks.every(([, , v]) => v < 0.35), 'a blocked punch is quieter than one that lands');
  assert.equal(clinks.length, 3);
  assert.ok(clinks[1][1] > clinks[0][1] && clinks[2][1] > clinks[1][1], 'rising pitch');
  assert.equal(played.some(([n]) => n === 'hit_impact'), false, 'no thud');
  assert.deepEqual(tints, [], 'no hurt flash');
  assert.equal(shakes, 0);
  assert.equal(look.sparks.size, 3);
  const spark = [...look.sparks][0].g;
  assert.ok(spark.x > 100 - 10, 'on the player\'s side of the fighter');
  scene.tick(L.SPARK_MS + 1);
  assert.equal(look.sparks.size, 0);
  assert.equal(spark.destroyed, true);
  assert.equal(look.take('n'), 'hit');
  assert.equal(look.take('n'), null, 'read once');
});

test('held (pressed on red): the red shield swells, foot in place, and the clink sounds an octave down', () => {
  const win = setup();
  win.npcCombat.counterOwed = () => true;
  win.npcCombat.isGuardHeld = () => false;
  up();
  hitEv(2);
  const normal = played.at(-1);
  const scales = [];
  mark().g.setScale = (k) => scales.push(k);
  const foot = mark().g.y + mark().h;
  dispatcher.emit(E.NPC_GUARD_HELD, { npcId: 'n' });
  assert.deepEqual(scales, [L.HELD_SCALE]);
  assert.ok(Math.abs(mark().g.y + mark().h * L.HELD_SCALE - foot) <= 1, 'clear of the health bar still');
  assert.deepEqual(played.at(-1), [L.CLINK_SOUND, L.HELD_CLINK_RATE, L.HELD_VOLUME]);
  assert.ok(played.at(-1)[1] < normal[1] / 1.5, 'much lower than a normal block');
  win.npcCombat.isGuardHeld = () => true;
  hitEv(3);
  assert.equal(played.at(-1)[1], L.HELD_CLINK_RATE, 'and stays low while it holds');
});

// ---- break -------------------------------------------------------------------

test('guard broken: white flash, a shake, the heavy knock, and an amber cracked shield for the stagger', () => {
  setup();
  up();
  dispatcher.emit(E.NPC_GUARD_BROKEN, { npcId: 'n', caught: false });
  assert.deepEqual(tints, [0xffffff]);
  assert.equal(shakes, 1);
  const names = played.map(([n]) => n);
  assert.ok(names.includes(L.BREAK_CLICK_SOUND) && names.includes('hit_impact') && names.includes('punch_swipe_cross'));
  assert.equal(played.find(([n]) => n === L.BREAK_CLICK_SOUND)[1], L.BREAK_CLICK_RATE, 'a low click');
  assert.equal(mark().kind, 'broken');
  assert.ok(mark().g.rects.some((r) => r.c === L.COLOURS.broken));
  assert.equal(look.take('n'), 'broken');
  guardMap.delete('n'); // the engine's record has gone; the cracked shield stays for the stagger
  scene.tick(COMBAT_CONFIG.npc.guardBreakStaggerMs - 50);
  assert.equal(mark()?.kind, 'broken');
  scene.tick(100);
  assert.equal(mark(), undefined, 'gone with the stagger');
});

test('a dedicated combat_guard_break sound is used when one exists', () => {
  setup({ sounds: { combat_guard_break: {} } });
  dispatcher.emit(E.NPC_GUARD_BROKEN, { npcId: 'n', caught: true });
  assert.deepEqual(played.map(([n]) => n), ['combat_guard_break']);
});

test('reduced motion: no flash or shake on a break, but the cracked shield still shows', () => {
  setup({ reducedMotion: true });
  up();
  dispatcher.emit(E.NPC_GUARD_BROKEN, { npcId: 'n', caught: false });
  assert.deepEqual(tints, []);
  assert.equal(shakes, 0);
  assert.equal(mark().kind, 'broken');
  assert.ok(played.length > 0, 'the sound still plays');
});

// ---- tip ---------------------------------------------------------------------

test('the tip is up only while a red shield is on screen, once per browser, not over another tip', () => {
  const win = setup();
  let owed = false;
  let bang = false;
  win.npcCombat.counterOwed = () => owed;
  win.attackTelegraph.isActive = () => bang;
  up();
  hitEv(1); scene.tick(16);
  assert.equal(tips.length, 0, 'a grey guard, punched: no red shield, no tip');
  owed = true;
  tipUp = true;
  scene.tick(16);
  assert.equal(tips.length, 0, 'a boss tip is up: wait');
  tipUp = false;
  bang = true;
  scene.tick(16);
  assert.equal(tips.length, 0, 'the shield is hidden under the "!"');
  bang = false;
  scene.cameras = { main: { worldView: { x: 500, y: 500, width: 100, height: 100 } } };
  scene.tick(16);
  assert.equal(tips.length, 0, 'out of view');
  delete scene.cameras;
  scene.tick(16);
  assert.deepEqual(tips, [[L.GUARD_TIP_TEXT, L.GUARD_TIP_MS]]);
  scene.tick(16);
  assert.equal(tipsDown, 0, 'stays while red');
  owed = false;
  scene.tick(16);
  assert.equal(tipsDown, 1, 'down with the red');
  owed = true;
  scene.tick(16);
  assert.equal(tips.length, 1, 'once');
  assert.ok(L.GUARD_TIP_TEXT.length < 60, 'short');
  assert.doesNotMatch(L.GUARD_TIP_TEXT, /press|tap|click|key/i, 'the same words for keyboard and touch');
  look.destroy();
  const again = setup({ keepStore: true }); // a reload: the browser remembers
  again.npcCombat.counterOwed = () => true;
  up(); scene.tick(16);
  assert.equal(tips.length, 0);
});

test('the tip comes down when its shield is cleared (KO) or the look is destroyed', () => {
  for (const act of [() => dispatcher.emit(E.NPC_KO, { npcId: 'n' }), () => look.destroy()]) {
    const win = setup();
    win.npcCombat.counterOwed = () => true;
    up(); scene.tick(16);
    assert.equal(tips.length, 1);
    act(); scene.tick(16);
    assert.equal(tipsDown, 1);
  }
});

// ---- clean-up ----------------------------------------------------------------

test('clean-up: the mark goes on a KO, calm, hiding, a room change, the sprite going, or the engine record going', () => {
  const cases = [
    () => dispatcher.emit(E.NPC_KO, { npcId: 'n' }),
    () => dispatcher.emit(E.NPC_HOSTILE_CHANGED, { npcId: 'n', isHostile: false }),
    () => dispatcher.emit('npc_hidden', { npcId: 'n' }),
    () => dispatcher.emit('room_entered', { roomId: 'x' }),
    () => { sprite.active = false; scene.tick(16); },
    () => { guardMap.delete('n'); scene.tick(16); },
    () => scene.events.emit('shutdown')
  ];
  for (const [i, act] of cases.entries()) {
    setup();
    up();
    hitEv(1);
    const g = mark().g;
    act();
    assert.equal(mark(), undefined, `case ${i}`);
    assert.equal(g.destroyed, true, `case ${i} destroyed`);
  }
  // a room change takes sparks too, and shutdown stops every listener
  setup();
  hitEv(1);
  dispatcher.emit('room_entered', {});
  assert.equal(look.sparks.size, 0);
  assert.equal(scene.graphics.every((g) => g.destroyed), true);
  look.destroy();
  assert.equal(dispatcher.count(), 0, 'no listeners left');
  assert.equal(scene.handlers.get('update').size, 0);
});

test('a dropped guard leaves a cracked shield alone (the stagger keeps it)', () => {
  setup();
  up();
  dispatcher.emit(E.NPC_GUARD_BROKEN, { npcId: 'n', caught: false });
  dispatcher.emit(E.NPC_GUARD_DROPPED, { npcId: 'n', reason: 'stagger', counter: false });
  assert.equal(mark()?.kind, 'broken');
});

test('no cost when nobody is guarding: the frame update reads nothing', () => {
  const win = setup();
  Object.defineProperty(win, 'npcCombat', { get() { throw new Error('read'); } });
  scene.tick(16); scene.tick(16);
  assert.equal(look.marks.size, 0);
});

// ---- sound manager -----------------------------------------------------------

function makeSound() {
  const s = { rate: 1, volume: 1, plays: 0, setRate(r) { s.rate = r; }, setVolume(v) { s.volume = v; }, setLoop() {}, play() { s.plays++; } };
  return s;
}

test('sound manager: play() takes a rate, resets it to 1 for a plain play, and respects mute and volume', () => {
  const sm = new SoundManager({ time: { delayedCall: () => {} } });
  const click = makeSound();
  sm.sounds.lockpick_click = click;
  sm.play('lockpick_click', { rate: 1.16 });
  assert.equal(click.rate, 1.16);
  sm.play('lockpick_click');
  assert.equal(click.rate, 1, 'back to 1');
  sm.setVolume?.('effects', 0.5);
  sm.volumeSettings.effects = 0.5;
  sm.play('lockpick_click', { rate: 1.08 });
  assert.equal(click.volume, 0.5 * sm.masterVolume, 'the effects volume setting');
  sm.setEnabled(false);
  const before = click.plays;
  sm.play('lockpick_click', { rate: 1.24 });
  assert.equal(click.plays, before, 'muted: nothing plays');
});

// ---- pose --------------------------------------------------------------------

function poseFor(animSet) {
  const set = [];
  const b = Object.create(NPCBehavior.prototype);
  const anims = { get: (k) => animSet[k] || null };
  const s = { anims: { isPlaying: true, stop() { s.anims.isPlaying = false; } }, frame: { name: 'x' }, texture: { key: 't' },
    setTexture: (k, f) => set.push(['tex', k, f]), setFlipX: (v) => set.push(['flip', v]) };
  Object.assign(b, { npcId: 'n', direction: 'left', scene: { anims }, sprite: s, lastAnimationKey: 'idle', playAnimation: (t, d) => set.push(['play', t, d]) });
  b.showGuardPose();
  return set;
}
const fr = (name) => ({ frames: [{ textureKey: 'sheet', textureFrame: name }] });

test('pose: the lead-jab first frame in the facing direction; female_scientist (no jab) uses the cross-punch first frame', () => {
  assert.deepEqual(poseFor({ 'npc-n-jab-left': fr('lead-jab_west_frame_000'), 'npc-n-attack-left': fr('cross-punch_west_frame_000') })[0],
    ['tex', 'sheet', 'lead-jab_west_frame_000']);
  assert.deepEqual(poseFor({ 'npc-n-attack-left': fr('cross-punch_west_frame_000') })[0], ['tex', 'sheet', 'cross-punch_west_frame_000']);
});

test('pose: hodan_warsame_bedpack (idle and walk only) stands idle, and a legacy sheet\'s attack frame is not used', () => {
  assert.deepEqual(poseFor({}), [['play', 'idle', 'left']]);
  assert.deepEqual(poseFor({ 'npc-n-attack-left': fr('12') }), [['play', 'idle', 'left']]);
});

// ---- player-combat wiring ------------------------------------------------------

function wire({ broke = false, emit = true } = {}) {
  const win = setup();
  const numbers = [];
  let hp = 100;
  const sp = { npcId: 'n', x: 100, y: 100, active: true, scene, anims: { isPlaying: false, stop() {}, timeScale: 1 }, play() {}, once() {}, off() {} };
  sprite = sp;
  Object.assign(globalThis, {
    eventDispatcher: dispatcher, npcGuardLook: look, soundManager: win.soundManager, spriteEffects: win.spriteEffects,
    screenEffects: { shakeNPCHit: () => { shakes++; }, shake: () => { shakes++; } },
    damageNumbers: { show: (x, y, d, type) => numbers.push([d, type]) }, player: { x: 120, y: 100 }, rooms: {},
    npcAreaAttacks: null, attackTelegraph: null, gameScenario: {},
    npcHostileSystem: { getState: () => ({ isHostile: true, isKO: false, bystander: false }), isNPCKO: () => hp <= 0, damageNPC: (id, d) => { hp -= d; return true; } },
    npcBehaviorManager: { getBehavior: () => ({ direction: 'down', sprite: sp }) },
    npcCombat: {
      guardIntake: (id) => {
        if (emit) dispatcher.emit(broke ? E.NPC_GUARD_BROKEN : E.NPC_GUARD_HIT, { npcId: id, count: 2, kind: 'jab', caught: false });
        return { guarded: true, scale: broke ? 1 : 0.25, broke, raised: false };
      },
      styleFor: () => ({})
    }
  });
  const pc = new PlayerCombat(scene);
  pc.applyDamage({ id: 'n', sprite: sp }, 10, 'jab');
  return { numbers, hp };
}

test('wiring: a punch on a guard plays the clink, a small grey number, and no thud, flash or shake', () => {
  const { numbers, hp } = wire();
  assert.ok(played.some(([n]) => n === L.CLINK_SOUND));
  assert.equal(played.some(([n]) => n === 'hit_impact'), false);
  assert.deepEqual(tints, []);
  assert.equal(shakes, 0);
  assert.deepEqual(numbers, [[3, 'blocked']]);
  assert.equal(hp, 97);
});

test('wiring: a break uses the look (white flash, not the old grey one) and an amber number', () => {
  const { numbers } = wire({ broke: true });
  assert.deepEqual(tints, [0xffffff]);
  assert.equal(shakes, 1, 'one shake, not two');
  assert.deepEqual(numbers, [[10, 'poise']]);
});

test('wiring: without guard events (a phase beat) the old blocked feedback stays', () => {
  const { numbers } = wire({ emit: false });
  assert.ok(played.some(([n]) => n === 'hit_impact'));
  assert.deepEqual(numbers.map((x) => x[1]), ['blocked']);
});

// ---- the real engine ---------------------------------------------------------

test('real engine (Story, where strain breaks a guard): crosses into a guarded fighter clink, then break with the cracked shield, and nothing is left after a KO', () => {
  setup();
  const sc = scene;
  const combat = new NPCCombat(sc);
  const pc = new PlayerCombat(sc);
  let hp = 1000;
  const sp = { npcId: 'n', x: 100, y: 100, active: true, scene: sc, played: [], anims: { isPlaying: false, stop() {}, timeScale: 1 },
    play(k) { sp.played.push(k); }, once() {}, off() {}, body: { setVelocity() {}, velocity: { x: 0, y: 0 } } };
  sprite = sp;
  const state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage: 10, bystander: false, poiseScale: 1, reactivityScale: 1 };
  Object.assign(globalThis, {
    eventDispatcher: dispatcher, npcGuardLook: look, npcCombat: combat, player: { x: 110, y: 100, lastDirection: 'left', body: null },
    playerHealth: { damage() {}, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 }, playerCombat: {}, rooms: {},
    npcHostileSystem: { getState: () => state, isNPCKO: () => hp <= 0, fightDifficulty: () => 'story', damageNPC: (id, d) => { hp -= d; return true; } },
    npcBehaviorManager: { getBehavior: () => ({ direction: 'down', isMoving: false, sprite: sp, config: { hostile: { fightStyle: 'guarded' } } }) },
    npcManager: { getNPC: () => ({ displayName: 'N' }) }, npcAreaAttacks: null, attackTelegraph: null,
    damageNumbers: { show() {} }, screenEffects: { shakeNPCHit: () => { shakes++; } }, gameScenario: {}
  });
  let broke = false;
  for (let i = 0; i < 12 && !broke; i++) {
    pc.applyDamage({ id: 'n', sprite: sp }, 25, 'cross');
    broke = mark()?.kind === 'broken';
    sc.tick(150);
  }
  assert.ok(played.some(([n]) => n === L.CLINK_SOUND), 'clinked first');
  assert.ok(broke, 'then broke');
  assert.ok(tints.includes(0xffffff));
  hp = 0;
  dispatcher.emit(E.NPC_KO, { npcId: 'n' });
  sc.tick(200);
  assert.equal(look.marks.size, 0);
  assert.equal(look.sparks.size, 0);
});

// ---- review round 1 ----------------------------------------------------------

test('the clink cannot be mistaken for the empty revolver (lockpick_click at rate 1)', () => {
  assert.notEqual(L.CLINK_SOUND, 'lockpick_click');
  assert.ok(L.clinkRate(1) >= 1.4, 'the files are identical, so the pitch has to differ clearly');
});

test('the red shield differs in shape as well as colour, at the same size', () => {
  assert.equal(L.SHIELD_OWED.length, L.SHIELD.length);
  for (const row of L.SHIELD_OWED) assert.equal(row.length, L.SHIELD[0].length);
  const silhouette = (rows) => rows.map((r) => r.replace(/[^.]/g, 'x'));
  assert.notDeepEqual(silhouette(L.SHIELD_OWED), silhouette(L.SHIELD));
  // A bar across, never a "!" (the sign to hit): a wide run of white, and the tip names both signs
  assert.ok(L.SHIELD_OWED.some((r) => r.includes('hhhhh')));
  assert.match(L.GUARD_TIP_TEXT, /^Red shield: stop\..*!$/);
});

test('no tip with hints off, and another game on the same browser gets its own', () => {
  const win = setup();
  win.npcCombat.counterOwed = () => true;
  win.beHintLayers = false;
  up(); scene.tick(16);
  assert.equal(tips.length, 0);
  win.beHintLayers = true;
  win.breakEscapeConfig = { gameId: 1 };
  scene.tick(16); scene.tick(16);
  assert.equal(tips.length, 1);
  look.dismissTip = null;
  win.breakEscapeConfig = { gameId: 2 };
  scene.tick(16);
  assert.equal(tips.length, 2);
});

/** The real engine and look: one brawler, punched until covered up. */
function realFight(difficulty = 'standard') {
  setup();
  const combat = new NPCCombat(scene);
  const sp = { npcId: 'n', x: 100, y: 100, active: true, visible: true, scene, anims: { isPlaying: false, stop() {}, timeScale: 1 },
    play() {}, once() {}, off() {}, body: { setVelocity() {}, velocity: { x: 0, y: 0 } } };
  sprite = sp;
  const world = { moving: false, combat, sprite: sp };
  const state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage: 10, bystander: false };
  Object.assign(globalThis, {
    eventDispatcher: dispatcher, npcCombat: combat, player: { x: 110, y: 100 }, rooms: {}, playerCombat: {},
    playerHealth: { damage() {}, isKO: () => false }, npcHostileSystem: { getState: () => state, isNPCKO: () => false, fightDifficulty: () => difficulty },
    npcBehaviorManager: { getBehavior: () => ({ direction: 'down', isMoving: world.moving, sprite: sp, config: { hostile: {} } }) },
    npcManager: { getNPC: () => ({ displayName: 'N' }) }, npcAreaAttacks: null, attackTelegraph: null, gameScenario: {}, spriteEffects: null
  });
  look.win.npcCombat = combat;
  world.punch = () => combat.guardIntake('n', 'jab');
  for (let i = 0; i < 3 && !combat.reactiveGuardActive('n'); i++) world.punch();
  assert.ok(mark(), 'covered up');
  return world;
}
const red = () => mark()?.g.rects.some((r) => r.c === L.COLOURS.owed) === true;

test('real engine: red from the rise, left alone, through the drop until the counter starts', () => {
  const w = realFight();
  scene.tick(16);
  assert.equal(red(), true, 'red as it rises, with no punch into it');
  scene.tick(COMBAT_CONFIG.npcGuard.standard.holdMs + 100); // dropped, out of reach: only the look's frame update runs
  assert.equal(w.combat.reactiveGuardUntil.has('n'), false);
  assert.equal(red(), true);
  w.combat.attemptAttack('n', w.sprite);
  assert.equal(w.combat.attackRecord('n')?.kind, 'counter');
  scene.tick(16);
  assert.equal(mark(), undefined, 'thrown');
});

test('real engine: red goes when the counter is forgotten, and on a break', () => {
  let w = realFight();
  w.punch();
  w.combat.tickReactiveGuard('n');
  scene.tick(700); // dropped
  assert.equal(red(), true);
  scene.tick(COMBAT_CONFIG.npc.counterWindowMs + 16);
  assert.equal(mark(), undefined, 'cancelled');
  w = realFight();
  w.punch();
  w.combat.breakGuard('n');
  assert.equal(mark().kind, 'broken');
});

test('real engine: a grey (Story) shield goes the moment the guard drops; a red one stays for its counter; walking drops either', () => {
  let w = realFight('story');
  scene.tick(COMBAT_CONFIG.npcGuard.light.holdMs - 16);
  assert.ok(mark());
  scene.tick(32); // nothing calls attemptAttack
  assert.notEqual(mark()?.kind, 'guard', 'time'); // the open mark takes its place
  w = realFight();
  scene.tick(COMBAT_CONFIG.npcGuard.standard.holdMs + 16);
  assert.equal(w.combat.reactiveGuardUntil.has('n'), false, 'dropped');
  assert.equal(red(), true, 'Normal: the red shield stays until its counter');
  w = realFight();
  w.punch();
  w.moving = true;
  scene.tick(16);
  assert.equal(mark(), undefined, 'walking off cancels it, red or not');
});

test('real engine: on Story the shield stays grey', () => {
  const w = realFight('story');
  w.punch();
  scene.tick(16);
  assert.ok(mark());
  assert.equal(red(), false);
});

test('a queued punch carries its press time to the guard', () => {
  setup();
  const pc = new PlayerCombat(scene);
  Object.assign(globalThis, { player: { x: 0, y: 0 }, npcCombat: null, npcHostileSystem: null, rooms: {} });
  scene.time.now = 100;
  pc.notePress();
  scene.time.now = 900;
  assert.equal(pc.makeThrow(0, false).pressedAt, 100);
});

test('a drop with no counter shows the open mark for as long as the fighter is open', () => {
  setup();
  const l = new L.NPCGuardLook(scene, { win: { eventDispatcher: dispatcher }, dispatcher, spriteOf: () => sprite });
  dispatcher.emit(E.NPC_GUARD_DROPPED, { npcId: 'n', reason: 'time', counter: false, openMs: 500 });
  assert.equal(l.marks.get('n')?.kind, 'open');
  assert.equal(l.marks.get('n').until - scene.time.now, 500);
  scene.tick(500);
  assert.equal(l.marks.has('n'), false);
});

test('the "!" is larger in a short view, and the open arrow is not its red or yellow', async () => {
  const T = await import(engineModuleUrl('systems/attack-telegraph.js'));
  assert.equal(T.markScale({ innerHeight: 390 }), 4);
  assert.equal(T.markScale({ innerHeight: 720 }), 3);
  assert.equal(T.markScale({}), 3);
  assert.ok(![...T.PULSE_COLOURS, L.COLOURS.sparkTip].includes(L.COLOURS.open));
});
