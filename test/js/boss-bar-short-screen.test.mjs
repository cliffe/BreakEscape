// Boss fight on a short screen (EH1 boss-phone, playtest persona-06 u67/u68/u76): body.hud-boss-short is set
// and cleared by ui/boss-bar.js, the slim bar sits under the objectives pill, the speech lines share the top
// lane under the toasts, and the boss's own line is drawn on the bar when it fits whole.
// Run with: node test/js/boss-bar-short-screen.test.mjs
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
const B = await import(pathToFileURL(join(js, 'ui/boss-bar.js')).href);
const L = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')).href);

function rig({ vh = 390, state = {}, boss = {}, deps = {} } = {}) {
  const doc = new JSDOM('<!doctype html><body><div id="boss-bar"></div><div id="npc-speech-container"></div></body>').window.document;
  const st = { currentHP: 200, maxHP: 300, startHP: 0, isHostile: true, isKO: false, ...state };
  const b = { npcId: 'boss1', spec: B.bossBarSpec({ bossBar: true }, 'The Warden', 'boss1'), state: st, inRoom: true, wakeHeld: false, chasing: false, ...boss };
  const view = { vh, ui: false, down: false, width: 600 };
  // As a browser lays it out: nothing inside a hidden bar has a width. A line over 60 characters overflows.
  const proto = doc.defaultView.HTMLElement.prototype;
  Object.defineProperty(proto, 'clientWidth', { configurable: true, get() {
    if (this.className !== 'boss-bar__name') return 0;
    return doc.getElementById('boss-bar').classList.contains('boss-bar--on') ? view.width : 0;
  } });
  Object.defineProperty(proto, 'scrollWidth', { configurable: true, get() { return this.textContent.length * 10; } });
  let t = 1000;
  const bar = new B.BossBar(doc, {
    now: () => t, bosses: () => [b], viewHeight: () => view.vh, uiOpen: () => view.ui, playerDown: () => view.down,
    speechCards: () => Array.from(doc.querySelectorAll('#npc-speech-container .npc-bark')), ...deps
  });
  const on = () => doc.body.classList.contains(B.BOSS_SHORT_CLASS);
  return { doc, st, b, bar, view, on, tick: (ms) => { t += ms; }, el: doc.getElementById('boss-bar') };
}

function card(doc, npcId, text) {
  const el = doc.createElement('div');
  el.className = 'npc-bark npc-bark--speech';
  const span = doc.createElement('span');
  span.className = 'npc-bark-text';
  span.textContent = text;
  el.appendChild(span);
  el._npcId = npcId;
  doc.getElementById('npc-speech-container').appendChild(el);
  return el;
}

test('bossShortOn: only a shown bar on a viewport 500 CSS px tall or less', () => {
  assert.equal(B.bossShortOn({ shown: true, vh: 390 }), true);
  assert.equal(B.bossShortOn({ shown: true, vh: 500 }), true);
  assert.equal(B.bossShortOn({ shown: true, vh: 501 }), false);
  assert.equal(B.bossShortOn({ shown: false, vh: 390 }), false);
  assert.equal(B.bossShortOn({ shown: true, vh: undefined }), false);
  assert.equal(B.SHORT_MAX_HEIGHT, L.COMPACT_MAX_HEIGHT, 'the same rule as the compact HUD');
});

test('the class is set with the bar on a short screen and never on a tall one', () => {
  const r = rig();
  r.bar.update();
  assert.ok(r.el.classList.contains('boss-bar--on'));
  assert.ok(r.on());
  const tall = rig({ vh: 800 });
  tall.bar.update();
  assert.ok(tall.el.classList.contains('boss-bar--on'));
  assert.equal(tall.on(), false, 'desktop keeps today\'s bar');
});

test('the class clears on a resize or rotation past 500 px, and comes back', () => {
  const r = rig();
  r.bar.update();
  r.view.vh = 844;
  r.bar.update();
  assert.equal(r.on(), false);
  r.view.vh = 390;
  r.bar.update();
  assert.ok(r.on());
});

test('the class clears when the player is knocked out, and the bar hides under the KO card', () => {
  const r = rig();
  r.bar.update();
  r.view.down = true;
  assert.equal(r.bar.update(), null);
  assert.equal(r.on(), false);
  assert.equal(r.el.classList.contains('boss-bar--on'), false, 'no bar under the KO card text');
  // Respawn: the fight is still on (hurt boss), so the bar and the class return together
  r.view.down = false;
  r.bar.update();
  assert.ok(r.on());
});

test('the class clears on the boss\'s defeat once the KO linger ends, and on leaving the room', () => {
  const r = rig();
  r.bar.update();
  r.st.isKO = true;
  r.bar.update();
  assert.ok(r.on(), 'the bar lingers at zero for KO_HOLD_MS');
  r.tick(B.KO_HOLD_MS + 1);
  r.bar.update();
  assert.equal(r.on(), false);
  const r2 = rig();
  r2.bar.update();
  r2.b.inRoom = false;
  r2.bar.update();
  assert.equal(r2.on(), false);
});

test('a minigame clears the class with the bar', () => {
  const r = rig();
  r.bar.update();
  r.view.ui = true;
  r.bar.update();
  assert.equal(r.on(), false);
});

test('windowDeps reads the KO card and player health for playerDown', () => {
  const doc = new JSDOM('<!doctype html><body><div id="game-over-screen" style="display:none"></div></body>').window.document;
  const win = { document: doc, innerHeight: 390, playerHealth: { isKO: () => false } };
  const d = B.windowDeps(win);
  assert.equal(d.playerDown(), false);
  doc.getElementById('game-over-screen').style.display = 'flex';
  assert.equal(d.playerDown(), true);
  win.playerHealth.isKO = () => true;
  doc.getElementById('game-over-screen').style.display = 'none';
  assert.equal(d.playerDown(), true);
  assert.equal(d.viewHeight(), 390);
});

test('the boss\'s own line is drawn on the bar and its card hidden; the name returns when it goes', () => {
  const r = rig();
  r.bar.update();
  const name = r.el.querySelector('.boss-bar__name');
  assert.equal(name.textContent, 'The Warden');
  const c = card(r.doc, 'boss1', 'The Warden: Stand still.');
  r.bar.update();
  assert.equal(name.textContent, 'The Warden: Stand still.');
  assert.ok(c.classList.contains(B.BOSS_LINE_CLASS));
  c.remove();
  r.bar.update();
  assert.equal(name.textContent, 'The Warden');
});

test('another speaker\'s line stays a card; a line too long for the bar stays a card, never cut', () => {
  const r = rig();
  r.bar.update();
  const other = card(r.doc, 'someone', 'Someone: Run!');
  r.bar.update();
  assert.equal(other.classList.contains(B.BOSS_LINE_CLASS), false);
  const name = r.el.querySelector('.boss-bar__name');
  const long = card(r.doc, 'boss1', 'The Warden: a very long line that will not fit on the bar, not at any width here');
  r.bar.update();
  assert.equal(long.classList.contains(B.BOSS_LINE_CLASS), false);
  assert.equal(name.textContent, 'The Warden');
});

test('a line on the bar goes back to its card when the class clears (resize)', () => {
  const r = rig();
  const c = card(r.doc, 'boss1', 'The Warden: Stand still.');
  r.bar.update();
  assert.ok(c.classList.contains(B.BOSS_LINE_CLASS));
  r.view.vh = 800;
  r.bar.update();
  assert.equal(c.classList.contains(B.BOSS_LINE_CLASS), false);
  assert.equal(r.el.querySelector('.boss-bar__name').textContent, 'The Warden');
});

// The 844x390 phone of u67: pill 17..67 at the left, menu buttons from x 630 down to y 74
const PHONE = () => ({ vw: 844, vh: 390, compact: true, topBarBottom: 74, dockTop: 300, notifyTopMin: 0, menuLeft: 630,
  topBoxes: [{ left: 22, top: 17, right: 497, bottom: 67 }, { left: 630, top: 18, right: 828, bottom: 74 }] });

test('foldBossBar on a short screen: slim, under the pill, left of the menu buttons', () => {
  const m = PHONE();
  const b = L.foldBossBar(m, { on: true, zoom: 1 });
  assert.equal(b.short, true);
  assert.equal(b.height, L.BOSS_BAR_SLIM_HEIGHT);
  assert.equal(b.top, 67 + L.BOSS_SHORT_GAP);
  assert.ok(b.left + b.width <= 630 - L.LANE_GAP);
  const lanes = L.computeLanes(m);
  assert.equal(lanes.notify.top, b.top + b.height + L.BOSS_SHORT_GAP, 'the lane starts a small gap under the bar');
  // One slim toast line (2 + 1 + 16 + 1 + 2 px) under it ends by about 110 px (the brief's target)
  assert.ok(lanes.notify.top + 22 <= 112, `lane top ${lanes.notify.top}`);
});

test('foldBossBar on a short screen with no room beside the buttons: the full lane under the top bar', () => {
  const m = { ...PHONE(), vw: 420, menuLeft: 200, topBoxes: [{ left: 16, top: 10, right: 190, bottom: 60 }, { left: 200, top: 10, right: 404, bottom: 74 }] };
  const b = L.foldBossBar(m, { on: true, zoom: 1 });
  assert.equal(b.top, 74 + L.BOSS_SHORT_GAP);
  assert.equal(b.width, 420 - 2 * L.SIDE_GUTTER);
});

test('foldBossBar on a tall screen is unchanged (40 px, a lane gap under the top bar)', () => {
  const m = { vw: 1280, vh: 800, compact: false, topBarBottom: 60, dockTop: 700, notifyTopMin: 78 };
  const b = L.foldBossBar(m, { on: true, zoom: 1 });
  assert.equal(b.short, undefined);
  assert.equal(b.height, L.BOSS_BAR_HEIGHT);
  assert.equal(b.top, 78 + L.LANE_GAP);
});

test('bossShortSpeechSpot: under the toasts and phone texts, never below the dock', () => {
  assert.deepEqual(L.bossShortSpeechSpot({ notifyTop: 93, phoneOffset: 24, phoneH: 0, dockTop: 300 }), { top: 117, maxHeight: 300 - L.BOSS_SHORT_GAP - 117 });
  assert.equal(L.bossShortSpeechSpot({ notifyTop: 93, phoneOffset: 24, phoneH: 20, dockTop: 300 }).top, 93 + 24 + 20 + L.BOSS_SHORT_GAP);
  assert.equal(L.bossShortSpeechSpot({ notifyTop: 93, phoneOffset: 0, dockTop: 90 }).maxHeight, 0);
});

test('applyLanes: on a short screen with the bar on, speech goes to the top lane under the toasts', () => {
  const dom = new JSDOM(`<!doctype html><body>
    <div class="objectives-panel"></div><div id="toggle-buttons-container"></div>
    <div id="boss-bar" class="boss-bar--on"></div>
    <div id="notification-container"></div><div id="npc-bark-container"></div><div id="npc-speech-container"></div>
    <div id="inventory-container"></div></body>`);
  const { window: win } = dom;
  const doc = win.document;
  Object.defineProperty(win, 'innerWidth', { value: 844 });
  Object.defineProperty(win, 'innerHeight', { value: 390 });
  const box = (el, [l, t, r, b]) => { el.getBoundingClientRect = () => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t }); };
  box(doc.querySelector('.objectives-panel'), [22, 17, 497, 67]);
  box(doc.getElementById('toggle-buttons-container'), [630, 18, 828, 74]);
  box(doc.getElementById('inventory-container'), [260, 300, 620, 390]);
  box(doc.getElementById('boss-bar'), [16, 71, 622, 89]);
  globalThis.getComputedStyle = win.getComputedStyle.bind(win);
  const r = L.applyLanes(doc, win);
  const speech = doc.getElementById('npc-speech-container');
  assert.equal(speech.style.bottom, 'auto');
  assert.equal(parseInt(speech.style.top, 10), r.lanes.notify.top, 'no toasts or texts: the speech line starts the lane');
  assert.ok(parseInt(speech.style.top, 10) <= 92);
  assert.equal(parseInt(doc.getElementById('boss-bar').style.top, 10), 67 + L.BOSS_SHORT_GAP);
});

test('CSS: the short-screen rules key on the class; tide bar hidden; adopted card hidden; slim text 12 px or more', () => {
  assert.match(css, /body\.hud-boss-short #doom-bar,\s*body\.hud-boss-short \.doom-tip\s*\{\s*display: none !important;/);
  // hidden from sight only: display none or visibility hidden would silence it for a screen reader
  const hidden = css.match(/\.npc-bark\.boss-bar-line\s*\{([^}]*)\}/)[1];
  assert.match(hidden, /clip-path: inset\(50%\)/);
  assert.doesNotMatch(hidden, /display:|visibility:/);
  assert.match(css, /notification-close::after\s*\{[^}]*inset: -9px/);
  assert.match(css, /body\.hud-boss-short #boss-bar\s*\{\s*height: 18px;/);
  for (const m of css.matchAll(/hud-boss-short[^{]*\{[^}]*font-size: (\d+)px/g)) {
    // the close X's glyph is the one smaller size; every word a player reads is 12 px or more
    if (Number(m[1]) < 12) assert.match(m[0], /notification-close/);
  }
  assert.doesNotMatch(css, /border-radius:\s*[1-9]/);
  assert.equal(L.BOSS_BAR_SLIM_HEIGHT, 18, 'matches the CSS height');
});

const LONG = 'The Warden: ' + 'x'.repeat(80);

test('the first frame of the bar measures a shown bar: a long line stays a card', () => {
  const r = rig();
  const long = card(r.doc, 'boss1', LONG);
  r.bar.update();
  assert.equal(long.classList.contains(B.BOSS_LINE_CLASS), false);
  assert.equal(r.el.querySelector('.boss-bar__name').textContent, 'The Warden');
  // and again when the bar re-shows after a minigame
  r.view.ui = true;
  r.bar.update();
  r.view.ui = false;
  r.bar.update();
  assert.equal(long.classList.contains(B.BOSS_LINE_CLASS), false);
});

test('a bar with no width yet keeps the card and measures on the next update', () => {
  const r = rig();
  const c = card(r.doc, 'boss1', 'The Warden: Stand still.');
  r.view.width = 0;
  r.bar.update();
  assert.equal(c.classList.contains(B.BOSS_LINE_CLASS), false);
  r.view.width = 600;
  r.bar.update();
  assert.ok(c.classList.contains(B.BOSS_LINE_CLASS));
});

test('a resize or rotation measures the line again, both ways', () => {
  const r = rig();
  const c = card(r.doc, 'boss1', 'The Warden: Stand still.');
  r.bar.update();
  assert.ok(c.classList.contains(B.BOSS_LINE_CLASS));
  r.view.width = 120;
  r.bar.update();
  assert.equal(c.classList.contains(B.BOSS_LINE_CLASS), false);
  assert.equal(r.el.querySelector('.boss-bar__name').textContent, 'The Warden');
  r.view.width = 600;
  r.bar.update();
  assert.ok(c.classList.contains(B.BOSS_LINE_CLASS));
});

test('no flash: a new card is taken before the next frame, and stays hidden while it fades out', async () => {
  let doc;
  const r = rig({ deps: { speechHost: () => doc.getElementById('npc-speech-container') } });
  doc = r.doc;
  r.bar.update();
  const c = card(r.doc, 'boss1', 'The Warden: Stand still.');
  await new Promise(res => setTimeout(res, 0));
  assert.ok(c.classList.contains(B.BOSS_LINE_CLASS), 'taken without an update()');
  c._removing = true;
  r.bar.update();
  assert.ok(c.classList.contains(B.BOSS_LINE_CLASS), 'no return to the lane for the fade');
});

test('the tide card closes once when the tide bar hides', () => {
  let closed = 0;
  const r = rig({ deps: { closeTideCard: () => closed++ } });
  r.bar.update();
  r.bar.update();
  assert.equal(closed, 1);
});

// The 844x390 lanes with live toasts: each toast is `lines` text lines (22 px for one, 38 for two, margin 2)
function fight() {
  const dom = new JSDOM(`<!doctype html><body>
    <div class="objectives-panel"></div><div id="toggle-buttons-container"></div>
    <div id="boss-bar" class="boss-bar--on"></div>
    <div id="notification-container"></div><div id="npc-bark-container"></div><div id="npc-speech-container"></div>
    <div id="inventory-container"></div></body>`);
  const { window: win } = dom;
  const doc = win.document;
  Object.defineProperty(win, 'innerWidth', { value: 844 });
  Object.defineProperty(win, 'innerHeight', { value: 390, writable: true });
  const rect = (l, t, w, h) => () => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h });
  doc.querySelector('.objectives-panel').getBoundingClientRect = rect(22, 17, 475, 50);
  doc.getElementById('toggle-buttons-container').getBoundingClientRect = rect(630, 18, 198, 56);
  doc.getElementById('inventory-container').getBoundingClientRect = rect(260, 300, 360, 90);
  globalThis.getComputedStyle = win.getComputedStyle.bind(win);
  const speech = doc.getElementById('npc-speech-container');
  let speechH = 0;
  Object.defineProperty(speech, 'scrollHeight', { get: () => speechH });
  // the container's content height is its shown toasts and their margins
  Object.defineProperty(doc.getElementById('notification-container'), 'scrollHeight', { get: () =>
    Array.from(doc.querySelectorAll('.notification:not(.hud-lane-yield)')).reduce((a, t) => a + t.getBoundingClientRect().height + 2, 0) });
  const toast = (type, lines = 1) => {
    const t = doc.createElement('div');
    t.className = `notification ${type}`;
    t.style.marginBottom = '2px';
    t._toast = { type };
    const h = lines === 1 ? 22 : 38;
    t.getBoundingClientRect = rect(16, 89, 600, h);
    t.paused = false;
    t._onLaneYield = (on) => { t.paused = on; };
    doc.getElementById('notification-container').appendChild(t);
    return t;
  };
  const say = (h = 22) => { const c = card(doc, 'other', 'Someone: Run!'); speechH = h; return { card: c, end: () => { c.remove(); speechH = 0; } }; };
  const run = () => L.applyLanes(doc, win);
  const showing = () => Array.from(doc.querySelectorAll('.notification')).filter(t => !t.classList.contains('hud-lane-yield'));
  return { doc, win, toast, say, run, showing, speech };
}

test('a warning shows at once over an ordinary toast, which waits, paused, and comes back next', () => {
  const f = fight();
  const a = f.toast('info', 2);
  f.run();
  const older = f.toast('info');
  const w = f.toast('warning', 2);
  f.run();
  assert.deepEqual(f.showing(), [w]);
  assert.ok(a.paused && older.paused);
  const e = f.toast('error');
  f.run();
  assert.deepEqual(f.showing(), [w], 'a second loud one waits for the first');
  w.remove();
  f.run();
  assert.deepEqual(f.showing(), [e]);
  e.remove();
  f.run();
  assert.deepEqual(f.showing(), [a]);
  assert.equal(a.paused, false);
  a.remove();
  f.run();
  assert.deepEqual(f.showing(), [older]);
});

test('a warning is not held by speech, even at two lines; the speech goes under it', () => {
  const f = fight();
  f.say(22);
  f.run();
  const w = f.toast('warning', 2);
  const r = f.run();
  assert.deepEqual(f.showing(), [w]);
  assert.ok(!w.paused);
  assert.equal(parseInt(f.speech.style.top, 10), r.lanes.notify.top + 40);
});

test('one ordinary toast at a time under the boss bar; the rest wait, paused, and come in turn', () => {
  const f = fight();
  const a = f.toast('info', 2);
  f.run();
  const b = f.toast('success', 2);
  const w = f.toast('info', 2);
  f.run();
  assert.deepEqual(f.showing(), [a]);
  assert.ok(b.paused && w.paused);
  a.remove();
  f.run();
  assert.deepEqual(f.showing(), [b]);
  assert.equal(b.paused, false);
  b.remove();
  f.run();
  assert.deepEqual(f.showing(), [w]);
});

test('a toast still animating out keeps its room', () => {
  const f = fight();
  const a = f.toast('info');
  f.run();
  const b = f.toast('info');
  a._toast.closing = true;
  f.run();
  assert.ok(b.classList.contains('hud-lane-yield'));
});

test('speech with one line of toast on screen: both, the speech under it, ending by y 135', () => {
  const f = fight();
  const a = f.toast('info');
  f.run();
  f.say(22);
  const r = f.run();
  assert.deepEqual(f.showing(), [a]);
  const top = parseInt(f.speech.style.top, 10);
  assert.equal(top, r.lanes.notify.top + 24);
  assert.ok(top + 22 <= 135, `bottom ${top + 22}`);
});

test('speech with a two-line toast on screen: the speech has the lane and the toast waits', () => {
  const f = fight();
  const a = f.toast('info', 2);
  f.run();
  const s = f.say(22);
  const r = f.run();
  assert.deepEqual(f.showing(), []);
  assert.ok(a.paused);
  assert.equal(parseInt(f.speech.style.top, 10), r.lanes.notify.top);
  s.end();
  f.run();
  assert.deepEqual(f.showing(), [a]);
  assert.equal(a.paused, false);
});

test('a toast arriving during speech waits for it to end', () => {
  const f = fight();
  const s = f.say(22);
  f.run();
  const a = f.toast('info');
  f.run();
  assert.deepEqual(f.showing(), []);
  s.end();
  f.run();
  assert.deepEqual(f.showing(), [a]);
});

test('every held toast comes back when the fight ends', () => {
  const f = fight();
  const all = [f.toast('info'), f.toast('info'), f.toast('info')];
  f.run();
  f.doc.getElementById('boss-bar').classList.remove('boss-bar--on');
  f.run();
  assert.deepEqual(f.showing(), all);
  assert.ok(all.every(t => !t.paused));
});

test('an urgent phone text is not held behind a toast; another text is', () => {
  const f = fight();
  const text = (msg) => {
    const el = f.doc.createElement('div');
    el.className = 'npc-bark npc-bark--phone';
    el._npcId = 'handler';
    el._barkText = msg;
    el.getBoundingClientRect = () => ({ left: 16, top: 120, right: 616, bottom: 160, width: 600, height: 40 });
    f.doc.getElementById('npc-bark-container').appendChild(el);
    return el;
  };
  f.win.npcManager = { timedMessages: [{ npcId: 'handler', text: 'Now.', deliverWhileTalking: true }] };
  const plain = text('Later.');
  const urgent = text('Now.');
  f.toast('info');
  f.run();
  assert.equal(urgent.classList.contains('hud-lane-yield'), false);
  assert.ok(plain.classList.contains('hud-lane-yield'));
});
