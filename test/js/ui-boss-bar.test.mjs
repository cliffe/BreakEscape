// Combat slice 7 (B1): the boss bar view, the overhead-bar skip and the CSS rules.
// Run with: node --test test/js/ui-boss-bar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const css = readFileSync(join(here, '../../public/break_escape/css/boss-bar.css'), 'utf8');
const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
const B = await import(pathToFileURL(join(js, 'ui/boss-bar.js')).href);

const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = {};
const hbSrc = readFileSync(join(js, 'ui/npc-health-bars.js'), 'utf8')
  .split("'../config/combat-config.js'").join(`'${dataUrl('export const COMBAT_CONFIG = { ui: { healthBarOffsetY: -40, healthBarWidth: 20, healthBarHeight: 3 } };')}'`)
  .split("'../utils/constants.js'").join(`'${dataUrl('export const overlayDepth = (d) => d; export const overheadLift = () => 0;')}'`)
  .split("'../events/combat-events.js'").join(`'${dataUrl('export const CombatEvents = {};')}'`)
  .split("'./theme-colours.js'").join(`'${dataUrl('export const healthBarColours = () => ({});')}'`);
const { NPCHealthBars } = await import(dataUrl(hbSrc));

const PHASED = { bossBar: 'Hostile <b>Dreamer</b>', phases: [{ atHPFraction: 0.66 }, { atHPFraction: 0.33 }] };
function rig({ base = PHASED, state = {}, boss = {} } = {}) {
  const doc = new JSDOM('<!doctype html><body><div id="boss-bar"></div></body>').window.document;
  const st = { currentHP: 300, maxHP: 300, startHP: 0, isHostile: true, isKO: false, ...state };
  const b = { npcId: 'dagon', spec: B.bossBarSpec(base, 'Dagon', 'dagon'), state: st, inRoom: true, wakeHeld: false, chasing: false, ...boss };
  let t = 1000;
  const bar = new B.BossBar(doc, { now: () => t, bosses: () => [b] });
  return { doc, st, b, bar, el: doc.getElementById('boss-bar'), tick: (ms) => { t += ms; } };
}

test('spec: title from a string, else the display name; notches from phases; none without bossBar', () => {
  assert.equal(B.bossBarSpec({ bossBar: true }, 'Dagon', 'd').title, 'Dagon');
  assert.equal(B.bossBarSpec({ bossBar: 'The Dreamer' }, 'Dagon', 'd').title, 'The Dreamer');
  assert.deepEqual(B.bossBarSpec(PHASED, 'x', 'd').fractions, [0.66, 0.33]);
  assert.equal(B.bossBarSpec({}, 'x', 'd'), null);
  assert.equal(B.bossBarSpec({ bossBar: '' }, 'x', 'd'), null);
});

test('layout: fill, dim segment above startHP, a notch per fraction, crossed at or below it', () => {
  const l = B.bossBarLayout({ currentHP: 55, maxHP: 85, startHP: 55, fractions: [0.5] });
  assert.ok(Math.abs(l.fillPct - (55 / 85) * 100) < 1e-9);
  assert.ok(Math.abs(l.dimPct - (30 / 85) * 100) < 1e-9, 'the dim segment is the 30 HP the boss never had');
  assert.deepEqual(l.notches, [{ pct: 50, crossed: false }]);
  const l2 = B.bossBarLayout({ currentHP: 100, maxHP: 300, startHP: 0, fractions: [0.66, 0.33] });
  assert.equal(l2.dimPct, 0);
  assert.deepEqual(l2.notches.map(n => n.crossed), [true, false]);
});

test('the name is set as text: a hostile string never becomes markup', () => {
  const r = rig({ state: { currentHP: 100 } });
  r.bar.update();
  const name = r.el.querySelector('.boss-bar__name');
  assert.equal(name.textContent, 'Hostile <b>Dreamer</b>');
  assert.equal(r.el.querySelector('b'), null);
});

test('notches are drawn at each fraction and the crossed one changes class', () => {
  const r = rig({ state: { currentHP: 150 } });
  r.bar.update();
  const n = [...r.el.querySelectorAll('.boss-bar__notch')];
  assert.equal(n.length, 2);
  assert.equal(n[0].style.left, 'calc(66% - 1px)');
  assert.equal(n[1].style.left, 'calc(33% - 1px)');
  assert.ok(n[0].classList.contains('boss-bar__notch--crossed'));
  assert.ok(!n[1].classList.contains('boss-bar__notch--crossed'));
  assert.equal(r.el.querySelector('.boss-bar__fill').style.width, '50%');
});

test('hidden while wake-held, before engagement, KO-ed, calm or in another room', () => {
  const r = rig();
  r.bar.update();
  assert.ok(!r.el.classList.contains('boss-bar--on'), 'unhurt and unengaged: no bar');
  r.b.chasing = true; r.b.wakeHeld = true; r.bar.update();
  assert.ok(!r.el.classList.contains('boss-bar--on'), 'wake-held: no bar although the chase flag is set');
  r.b.wakeHeld = false; r.b.inRoom = false; r.bar.update();
  assert.ok(!r.el.classList.contains('boss-bar--on'), 'another room');
  r.b.inRoom = true; r.st.isHostile = false; r.bar.update();
  assert.ok(!r.el.classList.contains('boss-bar--on'), 'not hostile');
  r.st.isHostile = true; r.bar.update();
  assert.ok(r.el.classList.contains('boss-bar--on'), 'chasing and hostile: shown');
});

test('shown on a chase, kept while engaged, latch cleared when the leash releases an unhurt boss', () => {
  const r = rig();
  r.b.chasing = true; r.bar.update();
  assert.ok(r.el.classList.contains('boss-bar--on'));
  r.b.chasing = false; r.bar.update();
  assert.ok(!r.el.classList.contains('boss-bar--on'), 'leash released with full HP: hidden again');
});

test('shown at once when hurt (a reload, a leash return or a Restart with kept damage)', () => {
  const r = rig({ state: { currentHP: 120 } });
  r.bar.update();
  assert.ok(r.el.classList.contains('boss-bar--on'));
  const dim = rig({ state: { currentHP: 55, maxHP: 85, startHP: 55 } });
  dim.bar.update();
  assert.ok(!dim.el.classList.contains('boss-bar--on'), 'the dim tier opens at its starting HP: not hurt');
  dim.st.currentHP = 50; dim.bar.update();
  assert.ok(dim.el.classList.contains('boss-bar--on'));
});

// R2 m1: a KO that lands while a minigame is open still gets its 600 ms linger, from the first visible frame
test('a KO under an open minigame lingers for 600 ms once the minigame closes', () => {
  const doc = new JSDOM('<!doctype html><body><div id="boss-bar"></div></body>').window.document;
  const st = { currentHP: 100, maxHP: 300, startHP: 0, isHostile: true, isKO: false };
  const b = { npcId: 'dagon', spec: B.bossBarSpec(PHASED, 'Dagon', 'dagon'), state: st, inRoom: true, wakeHeld: false, chasing: true };
  let t = 1000; let open = false;
  const bar = new B.BossBar(doc, { now: () => t, bosses: () => [b], uiOpen: () => open });
  const el = doc.getElementById('boss-bar');
  bar.update();
  assert.ok(el.classList.contains('boss-bar--on'));
  open = true; bar.update();
  st.currentHP = 0; st.isKO = true; t += 2000; bar.update();
  assert.ok(!el.classList.contains('boss-bar--on'), 'hidden under the minigame');
  open = false; bar.update();
  assert.ok(el.classList.contains('boss-bar--on'), 'the linger shows once the minigame closes');
  assert.equal(el.querySelector('.boss-bar__fill').style.width, '0%');
  t += B.KO_HOLD_MS + 1; bar.update();
  assert.ok(!el.classList.contains('boss-bar--on'), 'then it goes');
});

test('a ring wind-up engages the bar; a KO holds 600 ms at zero, then removes it', () => {
  const r = rig();
  r.bar.noteEngaged('dagon'); r.bar.update();
  assert.ok(r.el.classList.contains('boss-bar--on'));
  r.st.currentHP = 0; r.st.isKO = true; r.bar.update();
  assert.ok(r.el.classList.contains('boss-bar--on'), 'KO: still held');
  assert.equal(r.el.querySelector('.boss-bar__fill').style.width, '0%');
  r.tick(B.KO_HOLD_MS + 1); r.bar.update();
  assert.ok(!r.el.classList.contains('boss-bar--on'), 'removed after the hold');
});

test('a live crossing flashes the notch for 120 ms; a first look flashes nothing', () => {
  const r = rig({ state: { currentHP: 210 } });
  r.bar.update();
  assert.equal(r.el.querySelectorAll('.boss-bar__notch--flash').length, 0);
  r.st.currentHP = 190; r.bar.update();
  assert.equal(r.el.querySelectorAll('.boss-bar__notch--flash').length, 1);
  r.tick(B.NOTCH_FLASH_MS + 1); r.bar.update();
  assert.equal(r.el.querySelectorAll('.boss-bar__notch--flash').length, 0);
});

test('no overhead bar for a boss-bar NPC, from createHealthBar or the sweep', () => {
  const sprite = { npcId: 'dagon', x: 0, y: 0, active: true, visible: true };
  const made = [];
  const hb = Object.create(NPCHealthBars.prototype);
  hb.scene = { time: { now: 0 }, add: { graphics: () => { made.push(1); return { setDepth() { return this; }, setPosition() { return this; }, setVisible() { return this; }, clear() {}, fillStyle() {}, fillRect() {}, destroy() {} }; } } };
  hb.healthBars = new Map();
  hb.colours = {};
  window.rooms = { r: { npcSprites: [sprite] } };
  window.npcHostileSystem = { getState: () => ({ currentHP: 10, maxHP: 10 }), exportHostility: () => ({ dagon: { hostile: true } }) };
  window.npcBehaviorManager = { getBehavior: () => ({ config: { hostileBase: { bossBar: true } } }) };
  hb.createHealthBar('dagon');
  hb.update();
  assert.equal(made.length, 0);
  assert.equal(hb.healthBars.size, 0);
  window.npcBehaviorManager = { getBehavior: () => ({ config: { hostileBase: {} } }) };
  hb.createHealthBar('dagon');
  assert.equal(made.length, 1, 'an ordinary NPC still gets its bar');
});

test('CSS: no border radius, no media query, pixel fonts only, 2px borders; the element is static in the page', () => {
  assert.ok(!/border-radius/.test(css));
  assert.ok(!/@media/.test(css));
  const fonts = [...css.matchAll(/font-family:\s*([^;]+);/g)].map(m => m[1]);
  assert.ok(fonts.length > 0);
  for (const f of fonts) assert.match(f, /GNF|Press Start 2P|VT323/);
  assert.ok(!/Source Sans|sans-serif|Arial/.test(css));
  assert.ok(/border: 2px solid/.test(css));
  assert.match(erb, /<div id="boss-bar"/);
  assert.match(erb, /css\/boss-bar\.css/);
});

// R1 M2: a reload announces the restored hostile from inside the behaviour constructor, before registerBehavior has stored it
test('reload order: no behaviour registered yet, the scenario data still marks a boss-bar NPC, so it gets no overhead bar', () => {
  const sprite = { npcId: 'dagon', x: 0, y: 0, active: true, visible: true };
  const made = [];
  const hb = Object.create(NPCHealthBars.prototype);
  hb.scene = { time: { now: 0 }, add: { graphics: () => { made.push(1); return { setDepth() { return this; }, setPosition() { return this; }, setVisible() { return this; }, clear() {}, fillStyle() {}, fillRect() {}, destroy() {} }; } } };
  hb.healthBars = new Map();
  hb.colours = {};
  const guardSprite = { npcId: 'guard', x: 0, y: 0, active: true, visible: true };
  window.rooms = { r: { npcSprites: [sprite, guardSprite] } };
  window.npcHostileSystem = { getState: () => ({ currentHP: 10, maxHP: 10 }) };
  window.npcBehaviorManager = { getBehavior: () => undefined };
  window.npcManager = { getNPC: (id) => (id === 'dagon' ? { behavior: { hostile: { bossBar: true } } } : { behavior: { hostile: {} } }) };
  assert.equal(NPCHealthBars.hasBossBar('dagon'), true);
  hb.createHealthBar('dagon');
  assert.equal(made.length, 0, 'no bar for the boss');
  hb.createHealthBar('guard');
  assert.equal(made.length, 1, 'the guard has a sprite and no bossBar in its data, so it gets its overhead bar');
  assert.equal(NPCHealthBars.hasBossBar('guard'), false);
  delete window.npcManager;
});

// R1 m4: a hidden hostile boss that had been hurt shows no bar
test('a boss hidden by a mapping shows no bar even when hurt and engaged', () => {
  const r = rig({ state: { currentHP: 100 }, boss: { chasing: true } });
  r.bar.update();
  assert.ok(r.el.classList.contains('boss-bar--on'));
  r.b.hidden = true; r.bar.update();
  assert.ok(!r.el.classList.contains('boss-bar--on'));
});

// R1 m5: the bar is hidden while a minigame (person-chat included) is open
test('the bar hides while a minigame or person-chat is open and returns when it closes', () => {
  const doc = new JSDOM('<!doctype html><body><div id="boss-bar"></div></body>').window.document;
  const b = { npcId: 'dagon', spec: B.bossBarSpec(PHASED, 'Dagon', 'dagon'), state: { currentHP: 100, maxHP: 300, startHP: 0, isHostile: true, isKO: false }, inRoom: true, wakeHeld: false, chasing: true };
  let open = false;
  const bar = new B.BossBar(doc, { now: () => 1000, bosses: () => [b], uiOpen: () => open });
  const el = doc.getElementById('boss-bar');
  bar.update();
  assert.ok(el.classList.contains('boss-bar--on'));
  open = true; bar.update();
  assert.ok(!el.classList.contains('boss-bar--on'));
  open = false; bar.update();
  assert.ok(el.classList.contains('boss-bar--on'));
  // the window wiring reads MinigameFramework.currentMinigame
  const win = { MinigameFramework: { currentMinigame: { _ending: false } } };
  assert.equal(B.windowDeps(win).uiOpen(), true);
  win.MinigameFramework.currentMinigame._ending = true;
  assert.equal(B.windowDeps(win).uiOpen(), false);
  win.MinigameFramework.currentMinigame = null;
  assert.equal(B.windowDeps(win).uiOpen(), false);
});

test('windowDeps marks a boss hidden by a mapping or with an invisible sprite', () => {
  let hiddenMap = false;
  const beh = { config: { hostileBase: { bossBar: true } }, roomId: 'r', sprite: { visible: true } };
  const win = {
    npcBehaviorManager: { behaviors: new Map([['dagon', beh]]) },
    npcHostileSystem: { getState: () => ({}), isNPCWakeHeld: () => false },
    npcManager: { getNPC: () => ({ displayName: 'D' }), isHiddenByMapping: () => hiddenMap },
    currentPlayerRoom: 'r'
  };
  assert.equal(B.windowDeps(win).bosses()[0].hidden, false);
  hiddenMap = true;
  assert.equal(B.windowDeps(win).bosses()[0].hidden, true);
  hiddenMap = false; beh.sprite.visible = false;
  assert.equal(B.windowDeps(win).bosses()[0].hidden, true);
});
