// Slice 4 R1 fixes: steady-tap cap (M1), cue window on hybrids (M2), guarded open window after the stagger (M3),
// hit-stop credit tied to the record (m1), bystander rest (m2), riposte vs double (m3), telegraph, pips.
// Run with: bin/test-js test/js/combat-parry-s4r1.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

if (!process.env.PARRY_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
globalThis.__colours = [];
const stubs = {
  'utils/pixel-text.js': `export const pixelText = () => ({ destroy() {}, id: 1 });
    export const placePixelText = () => {};
    export const setPixelColour = (o, c) => globalThis.__colours.push(c);`,
  'utils/constants.js': 'export const overheadLift = () => 0; export const fightMarkDepth = () => 900;'
};
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js'));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js'));
const { COMBAT_CONFIG } = await import(engineModuleUrl('config/combat-config.js'));
const P = await import(engineModuleUrl('systems/parry.js'));
const F = await import(engineModuleUrl('systems/combat-feedback.js'));
const FS = await import(engineModuleUrl('systems/fight-styles.js'));
const { AttackTelegraphSystem } = await import(engineModuleUrl('systems/attack-telegraph.js', { stubs }));
const B = COMBAT_CONFIG.block;

// ---- manual clock scene, as in combat-parry.test.mjs, with an optional frame-stepped swing animation ----
function makeScene() {
  const scene = { time: { now: 0 }, timers: [], add: { circle: () => ({ setStrokeStyle() {}, setDepth() {}, setPosition() {}, destroy() {} }) }, tweens: { add() {} } };
  scene.time.delayedCall = (ms, fn) => { const t = { at: scene.time.now + ms, fn, dead: false, remove() { t.dead = true; } }; scene.timers.push(t); return t; };
  scene.tick = (ms) => {
    const end = scene.time.now + ms;
    for (;;) {
      const due = scene.timers.filter((t) => !t.dead && t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      scene.time.now = due.at; due.dead = true; due.fn();
    }
    scene.time.now = end;
  };
  scene.anims = { exists: () => true, get: () => ({ duration: 450 }) };
  return scene;
}
function makeSprite(scene, id = 'n') {
  const listeners = new Set();
  const s = { npcId: id, x: 100, y: 100, active: true, destroyed: false, played: [], scene,
    anims: { isPlaying: false, stop() {}, timeScale: 1, currentAnim: null, currentFrame: null, msPerFrame: 50, nextTick: 50, accumulator: 0 },
    play(k) { s.played.push(k); },
    once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); }, off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
    complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } } };
  return s;
}
let scene, combat, pc, sprite, state, dmg, hp, style, tele, hidden;
function setup({ attackDamage = 30, dialName = 'standard', isBystander = false, fightStyle = 'brawler' } = {}) {
  scene = makeScene(); combat = new NPCCombat(scene); pc = new PlayerCombat(scene); sprite = makeSprite(scene);
  dmg = []; hp = 1000; hidden = [];
  state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 2000, attackDamage, bystander: isBystander, poiseScale: 1, reactivityScale: 1 };
  window.player = { x: 110, y: 100, lastDirection: 'left', body: null, anims: { timeScale: 1, play() {}, isPlaying: false } };
  window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
  window.playerCombat = pc; window.playerHUD = null;
  window.npcHostileSystem = { getState: () => state, isNPCKO: () => hp <= 0, fightDifficulty: () => dialName, damageNPC: (id, d) => { hp -= d; } };
  window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', isMoving: false, config: { hostile: { fightStyle, guardReactivity: 0 } } }) };
  window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
  window.rooms = {}; window.npcAreaAttacks = null; window.npcCombat = combat; window.attackTelegraph = null;
  window.spriteEffects = { flashDamage() {}, flashTint() {} };
  window.soundManager = null; window.damageNumbers = { show() {} };
  window.screenEffects = null; window.gameScenario = {}; window.MinigameFramework = null;
  sprite.body = { setVelocity() {}, velocity: { x: 0, y: 0 } };
}
function swing() { combat.performAttack('n', sprite, state); scene.tick(combat.attackRecord('n').windupMs); return scene.time.now + 450; }
const land = (at) => { scene.tick(at - scene.time.now); sprite.complete('npc-n-attack-down'); };
const pressAt = (landAt, lead, source = 'key') => { scene.tick(landAt - lead - scene.time.now); return pc.startBlock(source); };

// ---- M1: the steady tapper ----
test('M1 pure: the top lock step is at least floor ms, lower steps are untouched', () => {
  const ladder = [600, 900, 1350];
  assert.equal(P.topLockFloor(350, 5), 1750);
  let l = P.registerMiss(null, 0, ladder, 4000, 1750);
  assert.equal(l.until, 600);
  l = P.registerMiss(l, 100, ladder, 4000, 1750);
  assert.equal(l.until, 100 + 900);
  l = P.registerMiss(l, 200, ladder, 4000, 1750);
  assert.equal(l.until, 200 + 1750, 'the top step takes the floor');
  l = P.registerMiss(l, 300, [400, 600, 900], 4000, 0);
  assert.equal(l.until, 200 + 1750, 'a miss never shortens a lock already running');
});

// The sweep drives the real PlayerCombat.registerPress and consumeParry on a fake clock (R2 M2: it must fail if the call's floor argument goes)
function driveTapper({ T, source, dial, cycle, seed: sd, dur = 300000, phase = 0 }) {
  setup({ dialName: dial });
  let seed = sd; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const lands = []; for (let L = 1500; L < dur; L += Math.round(cycle * (0.8 + 0.4 * rnd()))) lands.push(L);
  const evs = []; for (let t = phase; t < dur; t += T) evs.push([t, 'p']); for (const L of lands) evs.push([L, 'l']);
  evs.sort((a, b) => a[0] - b[0] || (a[1] === 'l' ? -1 : 1));
  let parried = 0, swings = 0, cur = null;
  window.npcCombat = { pendingAttack: () => { const L = lands.find((x) => x >= scene.time.now && x - 1000 <= scene.time.now); return L != null ? { recId: L, toLandMs: L - scene.time.now } : null; } };
  for (const [t, k] of evs) {
    scene.time.now = t;
    if (k === 'p') pc.registerPress(source);
    else { swings++; if (pc.consumeParry(t, {})) parried++; }
  }
  return parried / swings;
}

test('M1/M2: a steady tapper, through the real registerPress and consumeParry, parries at most 25% of swings (story touch 31%) at every period', () => {
  // Story touch is the exception (R2 M1): its 675 ms window is a third of a swing cycle, and letting an honest reader out of the top
  // lock within two swings lets a tapper whose period matches the cycle lapse the lock as often. Measured worst 29.9%: capped at 31% (R3 m4).
  for (const [name, source, dial, cap] of [['standard key', 'key', 'standard', 0.25], ['standard touch', 'touch', 'standard', 0.25], ['story key', 'key', 'story', 0.25], ['story touch', 'touch', 'story', 0.31]]) {
    let worst = 0, worstT = 0;
    // averaged over six runs per period (different seeds and phases): one run alone is noisy at the edge
    for (let T = 100; T <= 3400; T += 100) {
      let s = 0; for (let i = 0; i < 6; i++) s += driveTapper({ T, source, dial, cycle: 2300, seed: 7 + i * 31, phase: i * 311 });
      if (s / 6 > worst) { worst = s / 6; worstT = T; }
    }
    assert.ok(worst <= cap, `${name}: worst mean parry rate ${(worst * 100).toFixed(1)}% at period ${worstT} ms`);
  }
});

test('M2: the top lock step in registerPress is the floor (5 windows), not the dial ladder alone', () => {
  for (const [source, dial, win] of [['key', 'standard', 350], ['touch', 'standard', 450], ['key', 'story', 525], ['touch', 'story', 675]]) {
    setup({ dialName: dial }); window.npcCombat = { pendingAttack: () => null };
    for (let i = 0; i < 3; i++) { pc.registerPress(source); scene.time.now += 100; }
    scene.time.now -= 100;
    assert.equal(pc.parryLock.level, 2);
    assert.equal(pc.parryLock.until - scene.time.now, B.parryTopLockMult * win, `${dial} ${source}`);
  }
});

// ---- R2 M1: an honest reader at the top step is not kept there by their own cue presses ----
test('R2 M1: a locked press at the cue is a candidate, cannot parry and leaves the lock alone', () => {
  setup({ dialName: 'story' });
  let pending = null; window.npcCombat = { pendingAttack: () => pending };
  for (let i = 0; i < 3; i++) { pc.registerPress('touch'); scene.time.now += 100; }
  const lock = { ...pc.parryLock };
  scene.time.now = 1000; pending = { recId: 1, toLandMs: 300 };
  pc.registerPress('touch');
  assert.equal(pc.blockPress.kind, 'candidate');
  assert.equal(pc.blockPress.canParry, false);
  assert.deepEqual(pc.parryLock, lock, 'level, last miss and end are untouched');
  assert.equal(pc.parryLocked(), true);
  scene.time.now = lock.until;
  assert.equal(pc.parryLocked(), false);
});

test('R2 M1: an honest reader at the top step (three panic taps, then one press per cue) parries again within two swings in every mode, one or two attackers', () => {
  for (const [source, dial] of [['key', 'standard'], ['touch', 'standard'], ['key', 'story'], ['touch', 'story'], ['key', 'hard'], ['touch', 'hard']]) {
    for (const attackers of dial === 'story' ? [1] : [1, 2]) {
      setup({ dialName: dial });
      const win = pc.parryWindow(source);
      // landings: every 2000 ms (the shortest cycle, a bystander's) for each attacker, a second attacker offset by 1000
      const lands = []; for (let L = 3000; L < 40000; L += 2000) { lands.push(L); if (attackers === 2) lands.push(L + 1000); }
      window.npcCombat = { pendingAttack: () => { const L = lands.find((x) => x >= scene.time.now && x - 1000 <= scene.time.now); return L != null ? { recId: L, toLandMs: L - scene.time.now } : null; } };
      // three misses in a row, well clear of any landing: the top step
      for (let i = 0; i < 3; i++) { scene.time.now = 100 + i * 200; pc.registerPress(source); }
      assert.equal(pc.parryLock.level, 2, 'at the top step');
      const evs = []; for (const L of lands) { evs.push([L - Math.round(win * 0.75), 'p']); evs.push([L, 'l']); }
      evs.sort((a, b) => a[0] - b[0] || (a[1] === 'l' ? -1 : 1));
      let swings = 0, first = null;
      for (const [t, k] of evs) {
        scene.time.now = t;
        if (k === 'p') pc.registerPress(source);
        else { swings++; if (pc.consumeParry(t, {}) && first == null) first = swings; }
      }
      assert.ok(first != null && first <= (attackers === 2 ? 3 : 2), `${dial} ${source} x${attackers}: first parry on landing ${first}`);
    }
  }
});

// ---- M2: hybrids ----
test('M2: with the touch HUD shown a key press is judged on the cue window (450), recorded at press time', () => {
  setup();
  window.playerHUD = { touchButtonsShown: () => true };
  let at = swing();
  pressAt(at, 420, 'key');
  assert.equal(pc.blockPress.kind, 'candidate', 'white has been up for 420 ms: a press now is a candidate, not early');
  assert.equal(pc.blockPress.windowMs, 450);
  window.playerHUD = { touchButtonsShown: () => false }; // the HUD changing later does not re-judge the press
  land(at);
  assert.deepEqual(dmg, [], 'parried');
  setup();
  at = swing(); pressAt(at, 420, 'key');
  assert.notEqual(pc.blockPress.kind, 'candidate', 'no touch HUD: 420 ms is before the 350 ms window');
});

// ---- M3: the guarded open window runs after the stagger ----
test('M3: a parried guarded NPC stays unguarded until the stagger ends plus its recovery, then guards', () => {
  setup({ fightStyle: 'guarded' });
  const at = swing(); pressAt(at, 200); land(at);
  const t0 = scene.time.now;
  assert.equal(B.parryStaggerMs, 1200);
  scene.tick(B.parryStaggerMs - 1);
  assert.equal(combat.isGuarding('n'), false, 'still staggered');
  scene.tick(2);
  assert.equal(combat.isGuarding('n'), false, 'stagger over, open window runs on');
  scene.tick(1000 - 50);
  assert.equal(combat.isGuarding('n'), false, 'open until stagger end + recovery');
  scene.tick(100);
  assert.equal(scene.time.now - t0 > 1200 + 1000, true);
  assert.equal(combat.isGuarding('n'), true, 'guards again after the window');
});

// ---- m1: hit-stop credit is the actual frozen time of that record ----
test('m1: frozenMsSince counts only the holds inside the interval, including one still running', () => {
  const sc = makeScene(); const s = makeSprite(sc);
  F.hitStop([s], 100, null, { timeApi: sc.time }); sc.tick(100);
  sc.tick(50);
  F.hitStop([s], 100, null, { timeApi: sc.time }); sc.tick(40);
  assert.equal(F.frozenMsSince(s, 0, sc.time.now), 140);
  assert.equal(F.frozenMsSince(s, 60, sc.time.now), 40 + 40, 'the first hold from 60 to 100 plus the running one');
});

test('m1: three real freezes of the swing between the cue and the landing keep the parry; another attacker\'s record gets no credit', () => {
  setup();
  const at = swing();
  pressAt(at, 350);
  assert.equal(pc.blockPress.kind, 'candidate');
  for (let i = 0; i < 3; i++) { F.hitStop([sprite], 110, null, { timeApi: scene.time }); scene.tick(110); }
  land(at + 330); // frozen 330 ms, more than the old fixed 220
  assert.deepEqual(dmg, [], 'parried');
  setup();
  const at2 = swing();
  pressAt(at2, 350);
  pc.blockPress.recId = 999; // the press was a candidate for another attacker's swing
  F.hitStop([sprite], 110, null, { timeApi: scene.time }); scene.tick(110);
  land(at2 + 110);
  assert.deepEqual(dmg, [6], 'no credit for a freeze of someone else\'s swing');
  setup();
  const at3 = swing();
  pressAt(at3, 350);
  land(at3 + 60); // late with no freeze at all
  assert.deepEqual(dmg, [6]);
  setup();
  const at4 = swing();
  pressAt(at4, 450); // an early press is no candidate, so a freeze does not help it
  assert.notEqual(pc.blockPress.kind, 'candidate');
  F.hitStop([sprite], 110, null, { timeApi: scene.time }); scene.tick(110);
  land(at4 + 110);
  assert.deepEqual(dmg, [6]);
});

test('m1: two hit-stops during a swing keep the white cue and the parry check in agreement (frame-stepped swing)', () => {
  setup();
  window.attackTelegraph = tele = new AttackTelegraphSystem(scene);
  const frames = Array.from({ length: 9 }, (_, i) => ({ i }));
  const anim = sprite.anims;
  let running = false, idx = 0;
  sprite.play = (k) => { if (!k.includes('attack')) return; anim.currentAnim = { frames }; anim.currentFrame = frames[0]; anim.accumulator = 0; running = true; idx = 0; };
  const step = (ms) => {
    scene.tick(ms);
    if (running && anim.timeScale > 0) {
      anim.accumulator += ms * anim.timeScale;
      while (anim.accumulator >= 50 && running) {
        anim.accumulator -= 50; idx++;
        if (idx >= frames.length) { running = false; sprite.complete('npc-n-attack-down'); } else anim.currentFrame = frames[idx];
      }
    }
  };
  combat.performAttack('n', sprite, state);
  let cueAt = null, froze = 0, t = 0;
  for (; t < 3000 && !running; t += 10) step(10); // through the wind-up to the swing
  const swingFrom = t;
  for (; t < swingFrom + 2000; t += 10) {
    tele.update();
    if (cueAt == null && tele.isCue('n')) { cueAt = t; pc.startBlock('key'); }
    // two freezes after the press, as two punches landing on the attacker would
    if (cueAt != null && froze === 0 && t === cueAt + 100) { F.hitStop([sprite], 110, null, { timeApi: scene.time }); froze = 1; }
    if (cueAt != null && froze === 1 && t === cueAt + 300) { F.hitStop([sprite], 110, null, { timeApi: scene.time }); froze = 2; }
    step(10);
    if (!combat.attackRecord('n')) break;
  }
  assert.notEqual(cueAt, null, 'the cue showed');
  assert.equal(froze, 2);
  assert.deepEqual(dmg, [], 'the press made when the cue turned white parried through both freezes');
  assert.equal(combat.outcomesFor('n').parried, 1);
});

// ---- m2: bystander rest; m3: riposte vs double ----
test('m2: a parried bystander rests until the later of its own cooldown (from the swing start, seeded jitter) and the stagger end, not both stacked', () => {
  for (const cooldown of [2000, 5000]) {
    setup({ isBystander: true, attackDamage: 8 });
    state.attackCooldown = cooldown;
    assert.equal(combat.isBystander('n'), true, 'the setup makes it a bystander, so the bystander branch runs');
    const start = scene.time.now;
    const due = start + Math.round(cooldown * FS.restJitterFactor('n', 1, COMBAT_CONFIG.npc.restJitter));
    const at = swing();
    assert.equal(combat.restUntil.get('n'), due, 'swing start stamps the jittered cooldown');
    pressAt(at, 200); land(at);
    const staggerEnd = scene.time.now + B.parryStaggerMs;
    const expected = Math.max(due, staggerEnd);
    assert.equal(combat.restUntil.get('n'), expected);
    // the authored-NPC formula would give max(rest, now) + stagger: it differs here, so the branch is the one under test
    assert.notEqual(Math.max(due, scene.time.now) + B.parryStaggerMs, expected);
    assert.equal(combat.isStaggered('n'), true);
  }
});

test('m2 (R2): the riposte multiplier is pinned at 2', () => {
  assert.equal(B.parryRiposteMult, 2);
});

test('m3 (R2): bystander swing timing carries the seeded jitter, repeatable per swing and not flat', () => {
  const seen = new Set();
  for (let n = 1; n <= 6; n++) seen.add(Math.round(2000 * FS.restJitterFactor('n', n, COMBAT_CONFIG.npc.restJitter)));
  assert.ok(seen.size >= 4, 'six swings give at least four different cooldowns');
  for (const ms of seen) assert.ok(ms >= 1700 && ms <= 2300);
  assert.equal(Math.round(2000 * FS.restJitterFactor('n', 3, 0.15)), Math.round(2000 * FS.restJitterFactor('n', 3, 0.15)));
});

test('m3: a riposte replaces the guard-break double and leaves it unspent for the next punch', () => {
  setup();
  const at = swing(); pressAt(at, 200); land(at);
  pc.endBlock();
  combat.doublePunchUntil.set('n', scene.time.now + 5000);
  pc.applyDamage({ id: 'n', sprite }, 20, 'jab');
  assert.equal(hp, 1000 - B.parryRiposteMult * 20, 'riposte only');
  pc.applyDamage({ id: 'n', sprite }, 20, 'jab');
  assert.equal(hp, 1000 - B.parryRiposteMult * 20 - 40, 'the double comes next');
});

// ---- telegraph hidden on cancel; strain pips ----
test('cancelAttack hides a held telegraph', () => {
  setup();
  window.attackTelegraph = tele = new AttackTelegraphSystem(scene);
  combat.performAttack('n', sprite, state);
  assert.equal(tele.isActive('n'), true);
  combat.cancelAttack('n', 'hit');
  assert.equal(tele.isActive('n'), false);
  // and a landing hides it
  combat.performAttack('n', sprite, state); scene.tick(combat.attackRecord('n').windupMs);
  assert.equal(tele.isActive('n'), true);
  sprite.complete('npc-n-attack-down');
  assert.equal(tele.isActive('n'), false);
});

function fakeEl(tag) {
  const el = { tag, children: [], style: {}, dataset: {}, attrs: {}, listeners: {}, _text: '', classes: new Set(),
    classList: { add: (c) => el.classes.add(c), remove: (c) => el.classes.delete(c), contains: (c) => el.classes.has(c), toggle: (c, on) => (on ? el.classes.add(c) : el.classes.delete(c)) },
    appendChild(c) { el.children.push(c); return c; }, setAttribute(k, v) { el.attrs[k] = v; }, addEventListener(ev, fn) { (el.listeners[ev] ||= []).push(fn); },
    set textContent(v) { el._text = v; }, get textContent() { return el._text; } };
  return el;
}
const { PlayerHUD } = await import(engineModuleUrl('ui/hud.js', { stubs: { 'ui/info-label.js': 'export const setHudLabel=()=>{};export const clearHudLabel=()=>{};', 'systems/player-combat.js': 'export const attacksDisabled=()=>false;' } }));
function makeHud() {
  globalThis.document = { createElement: fakeEl, body: fakeEl('body') };
  const hud = Object.create(PlayerHUD.prototype);
  hud.createCombatButtons();
  return hud;
}

test('strain pips: hidden at 0, quarter pips lit as strain rises, all four near the break, max from the config', () => {
  const hud = makeHud();
  let strain = 0;
  window.playerCombat = { strainValue: () => strain, strainMax: () => B.strainMax };
  hud.updateStrain();
  assert.equal(hud.strainStrip.style.display, 'none');
  for (const [v, lit] of [[1, 1], [25, 1], [26, 2], [50, 2], [75, 3], [76, 4], [99, 4]]) {
    strain = v; hud.updateStrain();
    assert.equal(hud.strainStrip.dataset.lit, String(lit), `strain ${v}`);
    assert.equal(hud.strainPips.filter((p) => p.classes.has('on')).length, lit);
    assert.equal(hud.strainStrip.style.display, '');
  }
  strain = 0; hud.updateStrain();
  assert.equal(hud.strainStrip.style.display, 'none');
  window.playerCombat = { strainValue: () => 100, strainMax: () => 200 };
  hud._strainLit = undefined; hud.updateStrain();
  assert.equal(hud.strainStrip.dataset.lit, '2', 'the pips follow strainMax, not a fixed 100');
});

test('the block button passes the source: touchstart is touch, mousedown is mouse', () => {
  const hud = makeHud();
  const seen = [];
  window.playerCombat = { startBlock: (s) => { seen.push(s); return true; }, endBlock() {} };
  const ev = (type) => ({ type, button: 0, preventDefault() {} });
  hud.blockButton.listeners.touchstart[0](ev('touchstart'));
  hud.blockButton.listeners.mousedown[0](ev('mousedown'));
  assert.deepEqual(seen, ['touch', 'mouse']);
  assert.equal(hud.blockButton.classList.contains('held'), true);
});

test('touchButtonsShown asks matchMedia once per query object, not per call', () => {
  const hud = makeHud();
  let made = 0; let coarse = false;
  window.matchMedia = () => { made++; return { get matches() { return coarse; } }; };
  assert.equal(hud.touchButtonsShown(), false);
  coarse = true;
  assert.equal(hud.touchButtonsShown(), true, 'the cached query still reads live');
  for (let i = 0; i < 20; i++) hud.touchButtonsShown();
  assert.equal(made, 2);
  delete window.matchMedia;
});

test('R2 M1: the block button greys while the parry is locked and clears when it ends', () => {
  const hud = makeHud();
  setup(); window.npcCombat = { pendingAttack: () => null };
  window.playerCombat = pc;
  hud.updateParryLock();
  assert.equal(hud.blockButton.classList.contains('parry-locked'), false);
  for (let i = 0; i < 3; i++) { pc.registerPress('key'); scene.time.now += 100; }
  hud.updateParryLock();
  assert.equal(hud.blockButton.classList.contains('parry-locked'), true);
  scene.time.now += 5000;
  hud.updateParryLock();
  assert.equal(hud.blockButton.classList.contains('parry-locked'), false);
});

test('R3 m2: a KO or a fight starting clears the parry lock', () => {
  setup(); window.npcCombat = { pendingAttack: () => null };
  const handlers = {};
  window.eventDispatcher = { on: (k, f) => { (handlers[k] ||= []).push(f); } };
  const p = new PlayerCombat(scene); window.playerCombat = p;
  const lock = () => { for (let i = 0; i < 3; i++) { p.registerPress('key'); scene.time.now += 100; } };
  lock(); assert.equal(p.parryLocked(), true);
  handlers.player_ko.forEach((f) => f({}));
  assert.equal(p.parryLocked(), false, 'KO clears the lock');
  lock(); assert.equal(p.parryLocked(), true);
  handlers.npc_hostile_state_changed.forEach((f) => f({ npcId: 'x', isHostile: false, reset: true }));
  assert.equal(p.parryLocked(), true, 'a reset to non-hostile does not clear it');
  handlers.npc_hostile_state_changed.forEach((f) => f({ npcId: 'x', isHostile: true }));
  assert.equal(p.parryLocked(), false, 'a fight starting clears the lock');
  window.playerCombat = null; delete window.eventDispatcher;
});

test('R3 m3: the CSS keeps the cyan held bezel while the block button is locked', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../public/break_escape/css/hud.css', import.meta.url), 'utf8');
  const rule = css.match(/#hud-block-button\.parry-locked\.held\s*\{([^}]*)\}/);
  assert.ok(rule, 'a locked+held rule exists');
  assert.match(rule[1], /--bezel:\s*#28c8ff/);
  assert.ok(css.indexOf(rule[0]) > css.indexOf('#hud-block-button.parry-locked {'), 'it comes after the plain locked rule');
});
