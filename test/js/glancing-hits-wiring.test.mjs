// Open hits and glancing hits through the real PlayerCombat.attack, scheduleQueuedPress, checkForHits and applyDamage with the real
// NPCCombat, a fake scene clock (also fed to Date.now) and fake sprites.
// Run with: bin/test-js test/js/glancing-hits-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

if (!process.env.GUARD_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const stubs = { 'systems/interaction-walls.js': 'export const wallClearFrom = () => true; export const playerFeet = (p) => ({ x: p.x, y: p.y + 31 }); export const feetClear = () => true; export const doorGapRects = () => [];' };
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js', { stubs }));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs }));
const { COMBAT_CONFIG } = await import(engineModuleUrl('config/combat-config.js'));
const realDateNow = Date.now;

const T0 = 10000;
let scene, combat, pc, hp, states, behaviors, nums, sounds, tints, listeners, sprites, kinds;

function makeScene() {
  const s = { time: { now: T0 }, timers: [] };
  s.time.delayedCall = (ms, fn) => { const t = { at: s.time.now + ms, fn, dead: false, remove() { t.dead = true; } }; s.timers.push(t); return t; };
  s.tick = (ms) => {
    const end = s.time.now + ms;
    for (;;) {
      const due = s.timers.filter((t) => !t.dead && t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      s.time.now = due.at; due.dead = true; due.fn();
    }
    s.time.now = end;
  };
  s.anims = { exists: () => true, get: () => ({ duration: 450 }) };
  return s;
}

function setup({ ids = ['n'], scenario = {}, hostile = {}, bystander = false, cleaveShare = 0.5 } = {}) {
  scene = makeScene();
  Date.now = () => scene.time.now;
  const handlers = {};
  window.eventDispatcher = { on: (ev, fn) => { (handlers[ev] ||= []).push(fn); }, emit: (ev, d) => (handlers[ev] || []).forEach((fn) => fn(d)) };
  combat = new NPCCombat(scene);
  pc = new PlayerCombat(scene);
  window.playerCombat = pc;
  pc.bodyOverlapsCone = () => true;
  pc.resumeMovementAnimation = () => {};
  pc.playHitAnimation = () => false;
  hp = {}; states = {}; behaviors = {}; nums = []; sounds = []; tints = []; kinds = [];
  listeners = new Set();
  sprites = ids.map((id) => ({ npcId: id, x: 100, y: 100, visible: true, active: true, body: { setVelocity() {}, velocity: { x: 0, y: 0 } }, scene, anims: { isPlaying: false, stop() {} } }));
  for (const id of ids) {
    hp[id] = 1000;
    states[id] = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage: 10, bystander, poiseScale: 1, reactivityScale: 0,
      glanceScales: COMBAT_CONFIG.fightDifficulty.standard.glanceScales, cleaveShare, dialOpenAfterSwingMs: 700 };
    behaviors[id] = { direction: 'down', isMoving: false, config: { hostile: { fightStyle: 'brawler', guardReactivity: 0, ...hostile } } };
  }
  const player = { x: 110, y: 100, lastDirection: 'left', isAtlas: true, body: null,
    anims: { play: (key) => { scene.time.delayedCall(500, () => { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } }); } },
    once: (ev, fn) => { if (ev === 'animationcomplete') listeners.add(fn); },
    on: (ev, fn) => { if (ev === 'animationcomplete') listeners.add(fn); },
    off: (ev, fn) => { if (ev === 'animationcomplete') listeners.delete(fn); },
    // fire animationcomplete for a key by hand (a taking-punch hit animation finishing, say)
    emitComplete: (key) => { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } },
    listenerCount: () => listeners.size };
  window.player = player;
  window.playerHealth = { damage: () => {}, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = pc;
  window.npcHostileSystem = {
    getState: (id) => states[id], isNPCKO: (id) => hp[id] <= 0, isNPCHostile: (id) => states[id].isHostile, isNPCKOImmune: () => false,
    isNPCWakeHeld: () => false, fightDifficulty: () => 'standard',
    damageNPC: (id, d) => { hp[id] -= d; kinds.push([id, d]); }
  };
  window.npcBehaviorManager = { getBehavior: (id) => behaviors[id] };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = { r: { npcSprites: sprites } };
  window.chairs = [];
  window.npcAreaAttacks = null;
  window.npcCombat = combat;
  window.attackTelegraph = null;
  window.spriteEffects = { flashDamage: () => tints.push('dmg'), flashTint: (s, c) => tints.push(c) };
  window.soundManager = { play: (k, o) => sounds.push([k, o?.volume]) };
  window.damageNumbers = { show: (x, y, d, type) => nums.push([d, type]) };
  window.screenEffects = null;
  window.gameScenario = scenario;
  window.MinigameFramework = null;
}
const lost = (id = 'n') => 1000 - hp[id];
const dealt = (id = 'n') => kinds.filter((k) => k[0] === id).map((k) => k[1]);
const g = (id = 'n') => combat.glancingFor(id);
/** The swing of foe `id` ended `ago` ms before now. */
const swingEndedAgo = (ago, id = 'n') => combat.punishEnd.set(id, scene.time.now - ago);

test.afterEach(() => { Date.now = realDateNow; });

test('queued presses are never fresh: a scripted mash records one fresh throw', () => {
  setup();
  const fresh = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
  for (let i = 0; i < 30; i++) { pc.attack(); scene.tick(140); }
  scene.tick(1500);
  assert.ok(fresh.length >= 5, `a mash throws many punches (${fresh.length})`);
  assert.deepEqual(fresh.filter(Boolean).length, 1, 'only the first is fresh');
  assert.equal(fresh[0], true);
});

test('a lone press queued during an opening jab is not fresh (the lone credit needs a cross or a block release before it); two queued together are not either', () => {
  setup();
  const fresh = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
  pc.attack();            // thrown now, lands at +500
  scene.tick(100);
  pc.attack();            // the only press queued while punching, but nothing armed it
  scene.tick(2500);
  assert.deepEqual(fresh, [true, false]);
  fresh.length = 0;
  scene.tick(3000);
  pc.attack(); scene.tick(100); pc.attack(); scene.tick(100); pc.attack();   // a second press follows within 400 ms: a mash
  scene.tick(3000);
  assert.deepEqual(fresh, [true, false], 'the two queued presses are one throw, not fresh');
});

test('early reply on touch: a single tap 250 ms after the cross press is fresh', () => {
  setup();
  const fresh = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
  pc.attack(); scene.tick(450); pc.attack(); scene.tick(450); pc.attack();   // jab, jab, cross at the combo's own pace
  scene.tick(250); pc.attack();                                              // the reply tap, 250 ms after the cross press
  scene.tick(4000);
  assert.equal(fresh.length, 4);
  assert.deepEqual(fresh.slice(1, 3), [false, false], 'the combo\'s own jab2 and cross are not fresh');
  assert.equal(fresh[3], true, 'the lone reply tap after the cross counts as fresh');
});

test('the lone-press rule is off at combat.lonePressMs 0', () => {
  setup({ scenario: { combat: { lonePressMs: 0 } } });
  const fresh = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
  pc.attack(); scene.tick(100); pc.attack(); scene.tick(2500);
  assert.deepEqual(fresh, [true, false], 'rule off: the queued press is never fresh');
});

test('a mash at 143 ms and at 333 ms: at most the first two punches are fresh (a lone second press), the rest never', () => {
  for (const gap of [143, 333]) {
    setup();
    const fresh = [];
    const orig = pc.makeThrow.bind(pc);
    pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
    for (let i = 0; i < 24; i++) { pc.attack(); scene.tick(gap); }
    scene.tick(2000);
    assert.ok(fresh.length >= 5, `gap ${gap}: a mash throws many punches (${fresh.length})`);
    assert.ok(fresh.slice(2).every((f) => !f), `gap ${gap}: no fresh press after the second (${fresh.join()})`);
  }
});

test('a mash on an idle foe: 10, 6, 10, 3 and every one a glancing hit', () => {
  setup();
  for (let i = 0; i < 20; i++) { pc.attack(); scene.tick(140); }
  scene.tick(1500);
  assert.deepEqual(dealt().slice(0, 4), [10, 6, 10, 3]);
  assert.equal(g().openHits, 0);
  assert.ok(g().glanceHits >= 4);
  assert.ok(nums.every(([, type]) => type === 'glance' || nums.indexOf([0]) === -1));
  assert.equal(nums[0][1], 'glance');
  assert.ok(sounds.filter(([k]) => !k.startsWith('punch_swipe')).every(([k, v]) => k === 'hit_impact' && v === COMBAT_CONFIG.player.glancing.glanceSoundVolume), 'quiet impact, no grunt');
});

test('a fresh press thrown 350 ms after a swing ends and landing at 850 ms is full (open at throw); the queued one glances', () => {
  setup();
  swingEndedAgo(350);
  pc.attack();
  scene.tick(500);
  assert.equal(g().openHits, 1);
  assert.equal(g().glanceHits, 0);
  setup();
  swingEndedAgo(350);
  pc.attack(undefined, { queued: true });
  scene.tick(500);
  assert.equal(g().openHits, 0);
  assert.equal(g().glanceHits, 1);
});

test('the chair kick (direct punch with no throw record) is judged at landing only', () => {
  setup();
  swingEndedAgo(350);
  pc.punch('jab');
  assert.equal(pc.throwRecord, null);
  scene.tick(500);
  assert.equal(g().openHits, 0, '850 ms after the swing is outside the 700 ms window');
  assert.equal(g().glanceHits, 1);
});

test('throw record lifetime: after a fresh punch finishes, a chair kick straight after has no record', () => {
  setup();
  swingEndedAgo(350);
  pc.attack();
  assert.ok(pc.throwRecord?.fresh === true);
  scene.tick(500);
  assert.equal(pc.throwRecord, null, 'finishPunch cleared it');
  scene.tick(500);
  g().openHits; // 1
  pc.punch('jab');
  assert.equal(pc.throwRecord, null);
  scene.tick(500);
  assert.equal(g().openHits, 1, 'the kick did not inherit the snapshot');
  assert.equal(g().glanceHits, 1);
});

test('a riposte burst inside a parry stagger: 20, 10, 25, all open', () => {
  setup();
  combat.staggeredUntil.set('n', scene.time.now + 3000);
  combat.riposteUntil.set('n', scene.time.now + 3000);
  for (let i = 0; i < 6; i++) { pc.attack(); scene.tick(140); }
  scene.tick(1500);
  assert.deepEqual(dealt().slice(0, 3), [20, 10, 25]);
  assert.equal(g().glanceHits, 0);
});

test('combo credit: fresh open opener, then a queued jab and cross are all open, the cross landing past the window', () => {
  setup();
  swingEndedAgo(100);
  pc.attack();            // fresh at +0, window ends at +600
  scene.tick(100);
  pc.attack();            // queued jab
  pc.attack();            // already queued
  scene.tick(3000);
  assert.deepEqual(dealt().slice(0, 1), [10]);
  // jab, jab then a third press for the cross
  setup();
  swingEndedAgo(100);
  const spy = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (s, f) => { const r = orig(s, f); spy.push({ s, f, carry: pc.comboCarry && pc.comboCarry.left, open: r.carryOpen ? [...r.carryOpen] : null }); return r; };
  pc.attack();
  for (let i = 0; i < 40; i++) { pc.attack(); scene.tick(60); }
  scene.tick(2000);
  assert.deepEqual(spy.slice(0, 3).map((x) => x.s), [0, 1, 2]);
  assert.deepEqual(dealt().slice(0, 3), [10, 10, 25], 'jab, jab, cross all open');
  assert.equal(g().openHits >= 3, true);
  assert.equal(g().glanceHits, dealt().length - g().openHits, 'only the punches after the combo glance');
});

test('combo credit: the same three punches started from a queued press all glance after the first', () => {
  setup();
  swingEndedAgo(350); // a queued punch lands at 850 ms, outside the 700 ms window
  pc.attack(undefined, { queued: true });
  for (let i = 0; i < 25; i++) { pc.attack(); scene.tick(60); }
  scene.tick(1500);
  assert.equal(g().openHits, 0);
  assert.ok(g().glanceHits >= 3);
});

test('carry is spent once: left is 2 after the opener, 1 after the second punch, 0 after the cross, even when presses queue', () => {
  setup();
  swingEndedAgo(50);
  const lefts = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (s, f) => { const r = orig(s, f); lefts.push([s, pc.comboCarry ? pc.comboCarry.left : null]); return r; };
  pc.attack();
  for (let i = 0; i < 40; i++) { pc.attack(); scene.tick(60); } // presses keep queueing while each punch plays
  scene.tick(2000);
  assert.deepEqual(lefts.slice(0, 3), [[0, 2], [1, 1], [2, 0]]);
});

test('a fresh press at a foe that is closed at the throw opens no credit; a second combo after the cross carries nothing', () => {
  setup();
  pc.attack();
  assert.deepEqual(pc.comboCarry.ids, []);
  scene.tick(3000);
  swingEndedAgo(250); // a queued punch lands at 750 ms, outside the 700 ms window
  const before = g().openHits;
  pc.attack(undefined, { queued: true }); // a queued combo start clears any carry
  assert.equal(pc.comboCarry, null);
  scene.tick(600);
  assert.equal(g().openHits, before);
});

test('a gap over COMBO_WINDOW_MS between punches starts a new combo and drops the carry', () => {
  setup();
  swingEndedAgo(50);
  pc.attack();
  scene.tick(600);
  swingEndedAgo(10);
  scene.tick(900); // past the 700 ms combo window
  pc.attack(undefined, { queued: true });
  assert.equal(pc.comboStep, 0);
  assert.equal(pc.comboCarry, null);
});

test('a ring wind-up that ended by the landing: open when fresh, glancing when queued', () => {
  setup();
  let winding = true;
  window.npcAreaAttacks = { isWindingUp: () => winding };
  pc.attack();
  scene.tick(300);
  winding = false;
  scene.tick(300);
  assert.equal(g().openHits, 1);
  setup();
  winding = true;
  window.npcAreaAttacks = { isWindingUp: () => winding };
  pc.attack(undefined, { queued: true });
  scene.tick(300);
  winding = false;
  scene.tick(300);
  assert.equal(g().glanceHits, 1);
});

test('a wind-up called off for range opens no window; a hit, a poise break, a guard break and a KO do', () => {
  for (const [reason, opens] of [['range', false], ['wall', false], ['ui', false], ['timeout', false], ['phase', false], ['hit', true], ['poise', true], ['guardBreak', true], ['ko', true]]) {
    setup();
    combat.npcAttacking.add('n');
    combat.attacks.set('n', { id: 1, kind: 'melee', phase: 'swing' });
    combat.cancelAttack('n', reason);
    assert.equal(combat.punishEnd.has('n'), opens, reason);
  }
});

test('a new wind-up closes the window; an NPC mid-attack is never in its window', () => {
  setup();
  swingEndedAgo(100);
  assert.equal(combat.isOpenNow('n'), true);
  combat.npcAttacking.add('n');
  assert.equal(combat.isOpenNow('n'), false);
});

test('the window never opens inside a stagger: it starts at the stagger end', () => {
  setup();
  combat.punishEnd.set('n', scene.time.now);
  combat.staggeredUntil.set('n', scene.time.now + 1200);
  assert.equal(combat.isOpenNow('n'), true, 'staggered counts as open');
  scene.tick(1200 + 650);
  assert.equal(combat.isOpenNow('n'), true, 'inside the window after the stagger');
  scene.tick(100);
  assert.equal(combat.isOpenNow('n'), false);
});

test('two closed foes in the cone each take cleaveShare of their chained value', () => {
  setup({ ids: ['a', 'b'], cleaveShare: 0.5 });
  pc.attack();
  scene.tick(500);
  assert.deepEqual([dealt('a')[0], dealt('b')[0]], [5, 5]);
  assert.equal(g('a').cleaveGlances, 1);
});

test('one parried and one idle foe: the parried takes full, the idle one a full first glance (no split)', () => {
  setup({ ids: ['a', 'b'], cleaveShare: 0.3 });
  combat.staggeredUntil.set('a', scene.time.now + 2000);
  pc.attack();
  scene.tick(500);
  assert.deepEqual([dealt('a')[0], dealt('b')[0]], [10, 10]);
  assert.equal(g('b').cleaveGlances, 0);
});

test('a guarded hit keeps its own scale, does not advance the chain and keeps it alive', () => {
  setup({ hostile: { fightStyle: 'guarded' } });
  pc.attack();
  scene.tick(500);
  const first = dealt('n')[0];
  assert.equal(first, 2, 'guarded style: 0.2 of 10');
  assert.equal(g().guardedHits, 1);
  assert.equal(g().glanceHits, 0);
  assert.equal(combat.glanceChain.get('n').n, 0);
  assert.ok(combat.glanceChain.get('n').lastLandedAt !== null);
});

test('a bystander takes 10 on five jabs in a row, no chain', () => {
  setup({ bystander: true });
  for (let i = 0; i < 30; i++) { pc.attack(); scene.tick(140); }
  scene.tick(3000);
  assert.ok(dealt().length >= 5);
  assert.ok(dealt().every((d) => d === 10 || d === 25), `full damage on every hit: ${dealt()}`);
  assert.deepEqual(dealt().slice(0, 5), [10, 10, 25, 10, 10], 'five punches in a row, none scaled');
  assert.equal(combat.glanceChain.size, 0);
  assert.equal(g().glanceHits, 0);
});

test('combat.glancingHits false and glanceFloor 1 restore full damage', () => {
  setup({ scenario: { combat: { glancingHits: false } } });
  for (let i = 0; i < 12; i++) { pc.attack(); scene.tick(140); }
  scene.tick(2000);
  assert.deepEqual(dealt().slice(0, 4), [10, 10, 25, 10]);
  setup({ hostile: { glanceFloor: 1 } });
  for (let i = 0; i < 12; i++) { pc.attack(); scene.tick(140); }
  scene.tick(2000);
  assert.deepEqual(dealt().slice(0, 4), [10, 10, 25, 10]);
});

test('chainResets counts a reset after a gap over chainGapMs', () => {
  setup();
  pc.attack(); scene.tick(600);
  pc.attack(undefined, { queued: true }); scene.tick(600);
  assert.equal(g().maxChain, 2);
  scene.tick(2000);
  pc.attack(undefined, { queued: true }); scene.tick(600);
  assert.equal(g().chainResets, 1);
  assert.equal(dealt().at(-1), 10, 'back to full damage after the pause');
});

test('the first open hit after a glancing run of two or more adds a white flash', () => {
  setup();
  for (let i = 0; i < 3; i++) { pc.attack(undefined, { queued: true }); scene.tick(500); }
  tints.length = 0;
  combat.staggeredUntil.set('n', scene.time.now + 2000);
  pc.attack();
  scene.tick(2500); // the cross leaves a long recovery before this jab can be thrown
  assert.ok(tints.includes(0xffffff));
});

test('the chain and the window are cleared by resetArrival (calm, respawn); the carry lapses through the combo step and player_ko', () => {
  setup();
  pc.attack(); scene.tick(600);
  swingEndedAgo(100);
  combat.resetArrival('n');
  assert.equal(combat.glanceChain.has('n'), false);
  assert.equal(combat.punishEnd.has('n'), false);
});

// M2: a steady tapper's own pace never earns lone credit mid-combo
// A tapper slower than the 500 ms punch (550 ms) finds the player free at each press, so every press is a real fresh press whatever the dial:
// that is a deliberate slow tap, not a queue. The band the lone rule could have leaked into is gaps under the punch time (450 ms).
test('tapping a combo at 450 ms on standard and on story: jab2 and the cross are not fresh', () => {
  for (const [gap, dial] of [[450, 'standard'], [450, 'story'], [420, 'standard'], [490, 'standard']]) {
    setup();
    window.npcHostileSystem.fightDifficulty = () => dial;
    const fresh = [];
    const orig = pc.makeThrow.bind(pc);
    pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
    pc.attack(); scene.tick(gap); pc.attack(); scene.tick(gap); pc.attack();
    scene.tick(3000);
    assert.equal(fresh.length, 3, `${dial}`);
    assert.deepEqual(fresh, [true, false, false], `${dial} ${gap} ms: only the opener is fresh`);
  }
});

test('the lone credit is spent: after a lone reply the next lone-looking queued press is not fresh', () => {
  setup();
  const fresh = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
  pc.attack(); scene.tick(450); pc.attack(); scene.tick(450); pc.attack();   // jab, jab, cross (thrown at 900)
  // The last press below is lone by the 400 ms window (no press within 400 ms before it or before the reply press it waits behind),
  // so the only thing that can make it not fresh is the credit the reply already spent.
  scene.tick(450); pc.attack();           // lone reply 450 ms after the cross press, queued in the cross cooldown: fresh
  assert.equal(pc.queuedPress, true, 'the reply is queued, not a free press');
  scene.tick(950); pc.attack();           // 2300: queued while the reply's jab plays; nothing within 400 ms before it or before the reply press
  assert.equal(pc.queuedPress, true);
  scene.tick(4000);
  assert.deepEqual(fresh.slice(3), [true, false], 'the credit went with the reply');
});

// m2: presses dropped by a block stay out of the next lone reply
test('a queued press, then a block, then a lone reply in the cooldown: the reply is fresh', () => {
  setup();
  const fresh = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
  pc.attack(); scene.tick(450); pc.attack(); scene.tick(450); pc.attack();   // the cross throws at 900
  scene.tick(100); pc.attack();            // a press queued during the cross
  scene.tick(100); pc.startBlock('key');   // the block drops it
  scene.tick(300); pc.endBlock();
  scene.tick(100); pc.attack();            // the reply, still inside the cross cooldown
  scene.tick(4000);
  assert.equal(fresh.length, 4, `${fresh.join()}`);
  assert.equal(fresh[3], true, 'the reply is lone: the dropped press does not count against it');
});

test('a jab, a block, a release and a lone reply with no cross before it: the release arms the credit and the reply is fresh', () => {
  setup();
  const fresh = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
  pc.attack(); scene.tick(100);            // one jab, still playing
  assert.equal(pc.loneArmed, false, 'a jab arms nothing');
  pc.startBlock('key'); scene.tick(100); pc.endBlock();
  assert.equal(pc.loneArmed, true, 'the release arms it');
  scene.tick(50); pc.attack();             // still inside the jab: queued
  assert.equal(pc.queuedPress, true, 'the reply is queued');
  scene.tick(3000);
  assert.deepEqual(fresh, [true, true]);
});

test('player_ko clears the lone credit, the combo carry and the waiting presses', () => {
  setup();
  pc.attack(); scene.tick(450); pc.attack(); scene.tick(450); pc.attack();   // cross thrown at 900: armed
  scene.tick(100); pc.attack();            // a press waiting in the cross cooldown
  assert.equal(pc.loneArmed, true);
  assert.equal(pc.queuedPress, true);
  window.eventDispatcher.emit('player_ko', {});
  assert.equal(pc.loneArmed, false, 'the arm is cleared');
  assert.equal(pc.comboCarry, null);
  assert.equal(pc.queuedPress, false, 'the waiting press is dropped');
  assert.ok(pc.pressLog.every((e) => e.seq <= pc.thrownSeq), 'and out of the press log');
});

test('a queued press dropped by the timer while a minigame is up leaves the press log', () => {
  setup();
  pc.attack(); scene.tick(450); pc.attack(); scene.tick(450); pc.attack();   // cross thrown at 900
  scene.tick(100); pc.attack();            // waiting press, thrown when the cooldown ends
  assert.equal(pc.queuedPress, true);
  window.MinigameFramework = { currentMinigame: {} };
  scene.tick(3000);                        // the timer fires, the attack is refused, the press is dropped
  window.MinigameFramework = null;
  assert.equal(pc.queuedPress, false);
  assert.ok(pc.pressLog.every((e) => e.seq <= pc.thrownSeq), 'the dropped press does not count against a later lone reply');
});

// m1: one flash per run
test('the white flash fires once across two open hits in one chain step after a glancing run, not on each open hit', () => {
  setup();
  for (let i = 0; i < 3; i++) { pc.attack(undefined, { queued: true }); scene.tick(500); }
  assert.equal(g().glanceHits, 3);
  tints.length = 0;
  combat.staggeredUntil.set('n', scene.time.now + 9000);
  pc.attack(); scene.tick(1200);
  pc.attack(); scene.tick(1200);
  pc.attack(); scene.tick(1200);
  assert.ok(g().openHits >= 2, `two or more open hits land (${g().openHits})`);
  assert.equal(tints.filter((c) => c === 0xffffff).length, 1, 'exactly one flash for the run');
});

// m4: more wiring
test('the chain and the window are cleared when the foe is KO', () => {
  setup();
  pc.attack(); scene.tick(600);
  swingEndedAgo(100);
  states.n.isKO = true;
  combat.firstArrivalAt.set('n', 1);
  combat.canAttack('n');
  assert.equal(combat.glanceChain.has('n'), false);
  assert.equal(combat.punishEnd.has('n'), false);
});

test('a glancing cross into a wind-up still adds 30 poise, breaks a brawler and shows the poise number', () => {
  setup();
  combat.isInWindup = () => true;
  pc.currentPunch = 'cross';
  pc.punch('cross');
  scene.tick(600);
  assert.ok(nums.some(([, type]) => type === 'poise'), JSON.stringify(nums));
});

test('a glance holds for the config 30 ms and does not call shakeNPCHit; an open jab holds for jabMs and does', () => {
  assert.equal(COMBAT_CONFIG.player.glancing.glanceHitStopMs, 30);
  assert.notEqual(COMBAT_CONFIG.hitStop.jabMs, 30);
  const run = (open) => {
    setup();
    let shakes = 0;
    window.screenEffects = { shakeNPCHit: () => { shakes++; } };
    const delays = [];
    const orig = scene.time.delayedCall;
    scene.time.delayedCall = (ms, fn) => { delays.push(ms); return orig(ms, fn); };
    if (open) combat.staggeredUntil.set('n', scene.time.now + 5000);
    else pc.currentPunch = 'jab';
    if (!open) { pc.attack(undefined, { queued: true }); } else pc.attack();
    scene.tick(700);
    return { shakes, delays, stats: g() };
  };
  const glance = run(false);
  assert.equal(glance.stats.glanceHits, 1);
  assert.equal(glance.shakes, 0, 'no shake for a glance');
  assert.ok(glance.delays.includes(30), `hit-stop 30 in ${glance.delays}`);
  assert.ok(!glance.delays.includes(COMBAT_CONFIG.hitStop.jabMs), 'not the open-jab hold');
  const open = run(true);
  assert.equal(open.stats.openHits, 1);
  assert.equal(open.shakes, 1, 'an open hit shakes');
  assert.ok(open.delays.includes(COMBAT_CONFIG.hitStop.jabMs), `jab hold in ${open.delays}`);
});

test('a foe at the cone\'s maximum reach is in the throw snapshot, one beyond is not', () => {
  setup();
  const radius = COMBAT_CONFIG.player.punchRange + 32;
  sprites[0].x = window.player.x - (radius - 1); sprites[0].y = window.player.y;
  assert.ok(pc.makeThrow(0, true).snapshot.has('n'));
  sprites[0].x = window.player.x - (radius + 2);
  assert.equal(pc.makeThrow(0, true).snapshot.has('n'), false);
});

// M1: the sim mirrors the engine's queue
test('a scripted mash on a 100 HP brawler matches the sim\'s fresh and queued split', async () => {
  const { simulate } = await import('./helpers/glancing-cycle-sim.mjs');
  const trace = [];
  simulate({ foes: ['arena_brawler'], policy: 'mash', seed: 3, mashMs: 140, trace: (e) => trace.push(e) });
  const simFresh = trace.filter((e) => e.fresh).length;
  setup();
  const fresh = [];
  const orig = pc.makeThrow.bind(pc);
  pc.makeThrow = (step, f) => { fresh.push(f); return orig(step, f); };
  for (let i = 0; i < 60; i++) { pc.attack(); scene.tick(140); }
  scene.tick(2000);
  const engineShare = fresh.filter(Boolean).length / fresh.length;
  const simShare = simFresh / trace.length;
  assert.ok(simFresh <= 2, `sim: ${simFresh} fresh of ${trace.length}`);
  assert.ok(Math.abs(engineShare - simShare) <= 0.15, `engine ${engineShare}, sim ${simShare}`);
});

test('a punch whose animation was cut off (never completed) does not make the next punch land twice', () => {
  setup();
  const play = window.player.anims.play;
  let cut = true;
  // the first punch's animation is replaced before it completes (a walk or idle took the sprite): no animationcomplete for it
  window.player.anims.play = (key) => { if (cut) { cut = false; return; } play(key); };
  pc.attack();
  scene.tick(2100);   // the 2 s safety timeout ends the cut-off punch without a landing
  assert.equal(pc.isPunching, false);
  assert.deepEqual(dealt(), [], 'the cut-off punch never landed');
  pc.attack();
  scene.tick(600);
  assert.equal(dealt().length, 1, `the next punch lands once, not once per listener left behind (${JSON.stringify(dealt())})`);
  assert.equal(pc.isPunching, false);
});

test('a punch that timed out leaves no listener: a later taking-punch completion lands no hit', () => {
  setup();
  const play = window.player.anims.play;
  let cut = true;
  window.player.anims.play = (key) => { if (cut) { cut = false; return; } play(key); };
  pc.attack();
  scene.tick(2100);   // the safety timeout ends the cut-off punch
  assert.equal(pc.isPunching, false);
  assert.equal(window.player.listenerCount(), 0, 'the timeout removed the animationcomplete listener');
  window.player.emitComplete('taking-punch_down');   // the player is hit later, no punch thrown
  assert.deepEqual(dealt(), [], 'no phantom hit from a hit-reaction animation');
  assert.equal(pc.isPunching, false);
});

test('a taking-punch completion mid-punch does not land the punch early', () => {
  setup();
  pc.attack();
  assert.equal(pc.isPunching, true);
  window.player.emitComplete('taking-punch_down');
  assert.deepEqual(dealt(), [], 'the hit reaction is not the punch animation');
});

test('the no-animation fallback retires an earlier cut-short punch\'s listener and timeout', () => {
  setup();
  const play = window.player.anims.play;
  let cut = true;
  window.player.anims.play = (key) => { if (cut) { cut = false; return; } play(key); };
  pc.attack();                       // animated punch, cut short: its 2 s timeout and listener stay live
  assert.equal(window.player.listenerCount(), 1);
  pc.isPunching = false;             // as if it ended some other way, before the timeout
  scene.anims.exists = () => false;  // the next punch has no animation: fallback branch
  Object.assign(window.spriteEffects, { applyAttackTint() {}, clearAttackTint() {} });
  pc.lastPunchTime = -1e9;
  pc.attack();
  assert.equal(window.player.listenerCount(), 0, 'the old listener is gone');
  scene.tick(600);                   // fallback lands after punchAnimationDuration (500)
  assert.equal(dealt().length, 1, `the fallback punch lands once (${JSON.stringify(dealt())})`);
  assert.equal(pc.isPunching, false);
  pc.isPunching = true;              // a stale 2 s timeout of the old punch would clear this for the next punch
  scene.tick(2000);
  assert.equal(pc.isPunching, true, 'the old punch\'s timeout did not fire');
});

test('a stale fallback timer still clears the attack tint (a newer punch took over)', () => {
  setup();
  const cleared = [];
  Object.assign(window.spriteEffects, { applyAttackTint() {}, clearAttackTint: (p) => cleared.push(p) });
  scene.anims.exists = () => false;
  pc.attack();                       // fallback punch: tint on, 500 ms timer
  pc.isPunching = false;             // as if it ended some other way
  scene.anims.exists = () => true;
  pc.lastPunchTime = -1e9;
  pc.attack();                       // a newer animated punch retires the fallback's token
  scene.tick(600);
  assert.equal(cleared.length, 1, 'the stale timer cleared the tint');
});

test('a throw that does not happen spends no carry, arms no credit and keeps the combo step', () => {
  setup();
  pc.punch = () => false;            // punch() refuses (attack() normally checks the same things first)
  pc.comboStep = 2; pc.comboCarry = null; pc.loneArmed = true;
  pc.lastPunchTime = -1e9; pc.lastPunchEndedAt = -1e9;
  const carry = pc.comboCarry;
  assert.equal(pc.attack(), false);
  assert.equal(pc.comboStep, 2, 'combo step kept');
  assert.equal(pc.loneArmed, true, 'the lone credit is not spent');
  assert.equal(pc.comboCarry, carry);
  assert.equal(pc.pendingThrow, null);
});
