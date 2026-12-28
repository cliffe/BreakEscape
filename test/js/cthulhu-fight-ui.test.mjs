// The Cthulhu fight's page parts on short views (systems/cthulhu-fight-ui.js), on a jsdom page: the item tray moves
// out of the player's column while the fight or ending is on and comes back on every exit; and the controller's
// sync after each tick (systems/cthulhu-fight.js) says when.
// Run: node test/js/cthulhu-fight-ui.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createFightUi, TRAY_CLASS, TRAY_CLEAR_PX, TRAY_RECHECK_MS, HUD_FADED_CLASS, HUD_FADEIN_CLASS, HUD_FADEIN_MS, OBJECTIVES_FADED_CLASS, OBJECTIVES_FADEIN_CLASS, SHORT_PAGE_QUERY, CALLOUT_GAP_PX } from '../../public/break_escape/js/systems/cthulhu-fight-ui.js';
import { STATES as S, resolveFightConfig, createCthulhuFight } from '../../public/break_escape/js/systems/cthulhu-fight.js';

console.warn = () => {};

const dom = new JSDOM('<!doctype html><head></head><body><div id="inventory-container"><div id="player-hud-buttons"></div></div></body>');
globalThis.window = dom.window;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
const doc = dom.window.document;
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });

const windowSize = (w, h) => {
    Object.defineProperty(dom.window, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(dom.window, 'innerHeight', { value: h, configurable: true });
};

/** A window w x h with a view of w x h game px, drawn 1:1 from its top left; the portrait group ends at x 265. */
function page(w = 844, h = 390) {
    windowSize(w, h);
    const c = doc.getElementById('inventory-container');
    const g = doc.getElementById('player-hud-buttons');
    Object.defineProperty(c, 'offsetWidth', { value: w, configurable: true });
    c.getBoundingClientRect = () => rect(0, h - 108, w, 108);
    g.getBoundingClientRect = () => rect(20, h - 100, 245, 92);
    g.style.width = '245px';
    return { cameras: { main: { width: w, height: h, worldView: { x: 0, y: 0, width: w, height: h } } }, game: { canvas: { getBoundingClientRect: () => rect(0, 0, w, h) } } };
}
const groupMin = () => doc.body.style.getPropertyValue('--cthulhu-tray-group');
const aside = () => doc.body.classList.contains(TRAY_CLASS) && doc.getElementById('inventory-container').classList.contains(TRAY_CLASS);

test('short page: the tray moves right of the player while the fight is on, and back when it is off or destroyed', () => {
    const ui = createFightUi({ doc, scene: page(844, 390) });
    ui.sync({ fight: true });
    assert.equal(aside(), true);
    // the group's right edge goes to the view's centre + 64 game px: 245 + (422 + 64 - 265)
    assert.equal(groupMin(), `${245 + 422 + TRAY_CLEAR_PX - 265}px`);
    assert.ok(doc.getElementById('cthulhu-fight-style').textContent.includes(`body.${TRAY_CLASS} #inventory-container`));
    ui.sync({ fight: false });
    assert.equal(aside(), false);
    assert.equal(groupMin(), '');
    ui.sync({ fight: true });
    ui.destroy();
    assert.equal(aside(), false, 'destroy');
    assert.equal(groupMin(), '');
});

test('short page, full tray: the widened group has no backing panel and its empty part lets taps through; its buttons still take them', () => {
    // jsdom cascades by sheet order and ignores specificity, so the fight's rules are matched against the elements here:
    // the panel rule is !important (the theme's [data-ui-theme] ... .tray-overflows > #player-hud-buttons is not)
    const c = doc.getElementById('inventory-container');
    const g = doc.getElementById('player-hud-buttons');
    const btn = doc.createElement('div'); btn.className = 'hud-button'; g.appendChild(btn);
    c.classList.add('tray-overflows');
    const ui = createFightUi({ doc, scene: page(844, 390) });
    const rules = () => [...doc.getElementById('cthulhu-fight-style').sheet.cssRules].filter(r => r.selectorText);
    const on = (el, prop) => rules().filter(r => r.style.getPropertyValue(prop) && r.selectorText.split(',').some(sel => {
        sel = sel.trim();
        if (sel.endsWith('::before')) return el === c && c.matches(sel.slice(0, -8));
        return el !== c && el.matches(sel);
    })).map(r => [r.style.getPropertyValue(prop), r.style.getPropertyPriority(prop)]);
    ui.sync({ fight: true });
    assert.deepEqual(on(g, 'background'), [['none', 'important']], 'fight on a short view: no panel');
    assert.deepEqual(on(g, 'pointer-events'), [['none', '']]);
    assert.deepEqual(on(btn, 'pointer-events'), [['auto', '']]);
    assert.deepEqual(on(c, 'clip-path'), [['inset(0 0 0 var(--cthulhu-tray-group, 0px))', '']], 'the row band starts right of the group');
    ui.destroy();
    assert.deepEqual(on(g, 'background'), [], 'back after the fight');
    c.classList.remove('tray-overflows');
    assert.deepEqual(on(g, 'background'), [], 'a tray that fits has no panel to clear');
    btn.remove();
});

test('short page: the tray measures again when the canvas, --hud-zoom or the group\'s own width changes, at most twice a second', () => {
    let t = 0;
    const scene = page(844, 390);
    const g = doc.getElementById('player-hud-buttons');
    const kid = doc.createElement('div'); g.appendChild(kid);
    let kidW = 200;
    kid.getBoundingClientRect = () => rect(24, 300, kidW, 80);
    const ui = createFightUi({ doc, scene, now: () => t });
    ui.sync({ fight: true });
    const first = groupMin();
    assert.equal(first, `${245 + 422 + TRAY_CLEAR_PX - 265}px`);
    // the canvas settles after the first measure (main.js resizes it about 50 ms later): no window size change
    let reads = 0;
    scene.game.canvas.getBoundingClientRect = () => { reads++; return rect(0, 0, 900, 390); };
    scene.cameras.main.worldView.width = 900;
    t = 100; ui.sync({ fight: true });
    assert.equal(groupMin(), first, 'not before the next check');
    t = 100 + TRAY_RECHECK_MS; ui.sync({ fight: true });
    assert.equal(groupMin(), `${245 + 450 + TRAY_CLEAR_PX - 265}px`, 'the settled canvas');
    // nothing changed: no re-measure (the group's min-width stays put)
    doc.body.style.setProperty('--cthulhu-tray-group', 'sentinel');
    t += TRAY_RECHECK_MS; ui.sync({ fight: true });
    assert.equal(groupMin(), 'sentinel', 'same key, no measure');
    // a --hud-zoom change
    doc.documentElement.style.setProperty('--hud-zoom', '1.25');
    t += TRAY_RECHECK_MS; ui.sync({ fight: true });
    assert.notEqual(groupMin(), 'sentinel', 'hud zoom');
    // the group's own content grows (a health style change)
    doc.body.style.setProperty('--cthulhu-tray-group', 'sentinel');
    kidW = 260;
    t += TRAY_RECHECK_MS / 2; ui.sync({ fight: true });
    assert.equal(groupMin(), 'sentinel', 'twice a second at most');
    t += TRAY_RECHECK_MS / 2; ui.sync({ fight: true });
    assert.notEqual(groupMin(), 'sentinel', 'own width');
    ui.destroy();
    kid.remove();
    doc.documentElement.style.removeProperty('--hud-zoom');
    assert.ok(reads > 0);
});

test('tall views and no scene: the tray never moves', () => {
    for (const ui of [createFightUi({ doc, scene: page(960, 540) }), createFightUi({ doc })]) {
        ui.sync({ fight: true });
        assert.equal(doc.body.classList.contains(TRAY_CLASS), false);
        ui.destroy();
    }
});

function fight({ globals = {} } = {}) {
    let now = 1000, here = 'run_deck', ko = false;
    const g = { v_turned: true, v_rise_seen: true, ...globals };
    const syncs = [];
    const cfg = resolveFightConfig({ room: 'run_deck' });
    const env = {
        now: () => now, covered: () => null, byKey: () => false, room: () => here, roomInfo: () => ({ x: 0, y: 0, w: 512 }),
        player: () => ({ x: 256, y: 244 }), readGlobal: (n) => g[n], writeGlobal: (n, v) => { g[n] = v; }, on() {}, off() {}, emit() {},
        hp: () => 100, maxHP: () => 100, isKO: () => ko, damage() {}, knockback() {}, hold() {}, story: () => false, reducedMotion: () => false,
        playSound() {}, shake() {}, setCameraOffset() {}, viewMetrics: () => ({ viewH: 390, hudPx: 108 }), onScreen: () => true,
        ui: { showButton() {}, hideButton() {}, callout() {}, hideCombatButtons() {}, riseOverlay() {}, sync: (o) => syncs.push(o) },
        view: new Proxy({}, { get: () => () => {} })
    };
    const f = createCthulhuFight(cfg, env);
    return { f, syncs, run: (ms) => { const end = now + ms; while (now < end) { now += 50; f.tick(); } }, room: (r) => { here = r; }, ko: (v) => { ko = v; } };
}

test('controller: the fight is on after each tick in the room; off when he is down, on leaving, on a knock-out', () => {
    const w = fight();
    w.run(100);
    assert.equal(w.f.state() !== S.IDLE, true);
    assert.deepEqual(w.syncs.at(-1), { fight: true, ending: false, lost: false });
    w.ko(true); w.run(100);
    assert.deepEqual(w.syncs.at(-1), { fight: false, ending: false, lost: false }, 'knocked out');
    w.ko(false); w.run(100);
    assert.deepEqual(w.syncs.at(-1), { fight: true, ending: false, lost: false }, 'back up');
    w.room('hold'); w.run(100);
    assert.deepEqual(w.syncs.at(-1), { fight: false, ending: false, lost: false }, 'left the room');
    const d = fight({ globals: { v_cthulhu_down: true } });
    d.run(100);
    assert.equal(d.f.state(), S.DOWN);
    assert.deepEqual(d.syncs.at(-1), { fight: false, ending: false, lost: false }, 'down: the calm view');
});

test('call-out on a short page: right of the player, under the waterline, above the HUD; at the top on tall views', () => {
    let line = 132;
    const ui = createFightUi({ doc, scene: page(844, 390), view: () => ({ screenLine: () => line }), now: () => 0 });
    ui.callout({ speaker: 'Captain', text: 'Hold her steady.' });
    const c = doc.getElementById('cthulhu-callout');
    assert.deepEqual([c.style.left, c.style.top, c.style.maxWidth, c.style.transform], ['486px', '140px', '350px', 'none']);
    line = 180; ui.tick();
    assert.equal(c.style.top, '188px', 'follows the waterline as the camera eases');
    line = 300; ui.tick();
    assert.equal(c.style.top, `${390 - 108 - 8}px`, 'never on the HUD');
    ui.destroy();
    const tall = createFightUi({ doc, scene: page(960, 540), view: () => ({ screenLine: () => 301 }), now: () => 0 });
    tall.callout({ text: 'Again!' });
    const t = doc.getElementById('cthulhu-callout');
    assert.deepEqual([t.style.left, t.style.top, t.style.transform], ['', '', ''], 'the stylesheet places it');
    tall.destroy();
});

test('ending: the HUD fades out for the beats and back in with the calm view; leaving the room mid-ending brings it back', () => {
    // v_rams at the full count: the fight starts straight into the ending (as on a reload after the third ram)
    const w = fight({ globals: { v_rams: 3 } });
    w.run(100);
    assert.equal(w.f.state(), S.ENDING);
    assert.deepEqual(w.syncs.at(-1), { fight: true, ending: true, lost: false });
    w.run(11000);
    assert.equal(w.f.state(), S.DOWN);
    assert.deepEqual(w.syncs.at(-1), { fight: false, ending: false, lost: false }, 'calm view');
    const l = fight({ globals: { v_rams: 3 } });
    l.run(1000); l.room('hold'); l.run(100);
    assert.deepEqual(l.syncs.at(-1), { fight: false, ending: false, lost: false }, 'left mid-ending');
});

test('HUD fade: a class on the body, faded in over 600 ms after, at once on destroy', async () => {
    const ui = createFightUi({ doc, scene: page(844, 390) });
    const has = (c) => doc.body.classList.contains(c);
    ui.sync({ fight: true, ending: true });
    assert.equal(has(HUD_FADED_CLASS), true);
    assert.ok(doc.getElementById('cthulhu-fight-style').textContent.includes('opacity: 0'));
    ui.sync({ fight: false, ending: false });
    assert.deepEqual([has(HUD_FADED_CLASS), has(HUD_FADEIN_CLASS)], [false, true]);
    await new Promise((r) => setTimeout(r, HUD_FADEIN_MS + 50));
    assert.equal(has(HUD_FADEIN_CLASS), false, 'no lasting transition on the HUD');
    ui.sync({ fight: true, ending: true });
    ui.destroy();
    assert.deepEqual([has(HUD_FADED_CLASS), has(HUD_FADEIN_CLASS)], [false, false], 'destroy');
});

test('lost ram (SEA4): the objectives bar fades with the bottom HUD and comes back the same way, at once on destroy; the normal ending leaves it', async () => {
    const ui = createFightUi({ doc, scene: page(844, 390) });
    const has = (c) => doc.body.classList.contains(c);
    ui.sync({ fight: true, ending: true });
    assert.deepEqual([has(HUD_FADED_CLASS), has(OBJECTIVES_FADED_CLASS)], [true, false], 'the normal ending: the bar stays');
    ui.sync({ fight: false, ending: false });
    ui.sync({ fight: false, ending: false, lost: true });
    assert.equal(has(OBJECTIVES_FADED_CLASS), false, 'only with the ending switch');
    ui.sync({ fight: true, ending: true, lost: true });
    assert.deepEqual([has(HUD_FADED_CLASS), has(OBJECTIVES_FADED_CLASS)], [true, true], 'the lost ram: both out');
    const css = doc.getElementById('cthulhu-fight-style').textContent;
    assert.ok(css.includes('body.cthulhu-objectives-faded .objectives-panel:not(.objectives-sheet) { opacity: 0 !important; transition: opacity 600ms ease; }'));
    assert.ok(css.includes('body.cthulhu-objectives-faded .objectives-panel:not(.objectives-sheet) * { pointer-events: none !important; }'), 'faded, it takes no tap');
    ui.sync({ fight: false, ending: false, lost: false });
    assert.deepEqual([has(HUD_FADED_CLASS), has(HUD_FADEIN_CLASS), has(OBJECTIVES_FADED_CLASS), has(OBJECTIVES_FADEIN_CLASS)], [false, true, false, true], 'back the same way');
    await new Promise((r) => setTimeout(r, HUD_FADEIN_MS + 50));
    assert.deepEqual([has(HUD_FADEIN_CLASS), has(OBJECTIVES_FADEIN_CLASS)], [false, false], 'no lasting transition on either');
    ui.sync({ fight: true, ending: true, lost: true });
    ui.destroy();
    assert.deepEqual([has(HUD_FADED_CLASS), has(HUD_FADEIN_CLASS), has(OBJECTIVES_FADED_CLASS), has(OBJECTIVES_FADEIN_CLASS)], [false, false, false, false], 'destroy');
});

test('call-out while the HUD is faded: may go down to 8 px above the bottom', () => {
    const ui = createFightUi({ doc, scene: page(844, 390), view: () => ({ screenLine: () => 400 }), now: () => 0 });
    ui.sync({ fight: true, ending: true });
    ui.callout({ text: 'Shut.' });
    assert.equal(doc.getElementById('cthulhu-callout').style.top, '382px');
    ui.destroy();
});

test('wide view: a filler carries the bottom strip on to the right edge while the fight is on; gone when off, aside or destroyed', () => {
    const scene = page(1920, 1080);
    const c = doc.getElementById('inventory-container');
    c.getBoundingClientRect = () => rect(0, 972, 1700, 108);   // hud.css ends the strip 220 px short for the combat buttons
    c.style.backgroundImage = 'linear-gradient(to top, rgb(10, 13, 22), rgba(10, 13, 22, 0))';
    const ui = createFightUi({ doc, scene });
    const fill = () => doc.getElementById('cthulhu-strip-fill');
    ui.sync({ fight: true });
    assert.equal(aside(), false, 'tall view: the tray stays put');
    const f = fill();
    assert.ok(f && f.style.display !== 'none', 'shown');
    assert.deepEqual([f.style.left, f.style.top, f.style.height], ['1700px', '972px', '108px']);
    assert.equal(f.style.backgroundImage, c.style.backgroundImage, 'the strip\'s own background');
    assert.equal(f.getAttribute('aria-hidden'), 'true');
    assert.ok(doc.getElementById('cthulhu-fight-style').textContent.includes('#cthulhu-strip-fill { position: fixed; right: 0; z-index: 999; pointer-events: none; }'));
    ui.sync({ fight: false });
    assert.equal(fill().style.display, 'none', 'fight off');
    ui.sync({ fight: true });
    c.getBoundingClientRect = () => rect(0, 972, 1920, 108);
    ui.sync({ fight: true });
    assert.equal(fill().style.display, 'none', 'the strip reaches the edge: nothing to fill');
    c.getBoundingClientRect = () => rect(0, 972, 1700, 108);
    ui.sync({ fight: true });
    ui.destroy();
    assert.equal(fill(), null, 'destroy');
    c.style.backgroundImage = '';
});

/** A scaled canvas: a window ww x wh showing a view of gw x gh game px. */
function scaled(ww, wh, gw, gh) {
    const scene = page(ww, wh);
    scene.cameras.main = { width: gw, height: gh, worldView: { x: 0, y: 0, width: gw, height: gh } };
    return scene;
}

test('the page layout goes by the window, not the game height: 2560x1440 (game height 480) keeps the tray and the top call-out', () => {
    const ui = createFightUi({ doc, scene: scaled(2560, 1440, 853, 480), view: () => ({ screenLine: () => 132 }), now: () => 0 });
    ui.sync({ fight: true });
    ui.callout({ text: 'Now.' });
    const c = doc.getElementById('cthulhu-callout');
    assert.equal(aside(), false);
    assert.equal(groupMin(), '');
    assert.deepEqual([c.style.left, c.style.top, c.style.transform], ['', '', '']);
    ui.destroy();
    assert.equal(SHORT_PAGE_QUERY, '(orientation: landscape) and (max-height: 500px)');
});

test('a resize between a short and a tall window switches the tray and the call-out cleanly, both ways', () => {
    let t = 0;
    const ui = createFightUi({ doc, scene: page(844, 390), view: () => ({ screenLine: () => 132 }), now: () => t });
    ui.sync({ fight: true });
    ui.callout({ text: 'Now.' });
    const c = doc.getElementById('cthulhu-callout');
    assert.deepEqual([aside(), c.style.left], [true, '486px']);
    windowSize(1280, 800);   // the game height stays 390
    t += 50; ui.sync({ fight: true }); ui.tick();
    assert.deepEqual([aside(), groupMin(), c.style.left, c.style.top, c.style.transform, c.style.maxWidth], [false, '', '', '', '', '']);
    windowSize(844, 390);
    t += 50; ui.sync({ fight: true }); ui.tick();
    assert.deepEqual([aside(), c.style.left], [true, '486px']);
    ui.destroy();
});

test('call-out on an upright phone: below the top row of the HUD while the row would cover it, clear of the phone button', () => {
    const scene = page(390, 844);
    const add = (attr, value, r) => {
        const el = doc.createElement('div');
        el[attr] = value;
        el.getBoundingClientRect = () => r();
        doc.body.appendChild(el);
        return el;
    };
    let pillBottom = 60;
    const pill = add('className', 'objectives-panel', () => rect(8, 8, 220, pillBottom - 8));
    const menu = add('id', 'toggle-buttons-container', () => rect(262, 8, 120, 68));
    const phone = add('className', 'phone-access-button', () => rect(306, 760, 64, 64));
    const ui = createFightUi({ doc, scene, now: () => 0 });
    ui.callout({ text: "He's about to sink. Go now." });
    const c = doc.getElementById('cthulhu-callout');
    // as the stylesheet has it: 312 wide, centred, 8 px down unless moved
    c.getBoundingClientRect = () => rect(39, parseFloat(c.style.top) || 8, 312, 56);
    ui.tick();
    assert.equal(c.style.top, `${76 + CALLOUT_GAP_PX}px`);
    ui.tick();
    assert.equal(c.style.top, `${76 + CALLOUT_GAP_PX}px`, 'steady');
    menu.style.display = 'none'; ui.tick();
    assert.equal(c.style.top, `${pillBottom + CALLOUT_GAP_PX}px`, 'measured from what is shown');
    pill.style.display = 'none'; ui.tick();
    assert.equal(c.style.top, '', 'no row: the stylesheet places it');
    ui.destroy();
    pill.remove(); menu.remove(); phone.remove();
});

test('call-out on a wide page: a top row off to the sides leaves it where it was', () => {
    const scene = page(1920, 1080);
    const pill = doc.createElement('div'); pill.className = 'objectives-panel';
    pill.getBoundingClientRect = () => rect(8, 8, 300, 200);
    doc.body.appendChild(pill);
    const ui = createFightUi({ doc, scene, now: () => 0 });
    ui.callout({ text: 'Again!' });
    const c = doc.getElementById('cthulhu-callout');
    c.getBoundingClientRect = () => rect(680, 8, 560, 32);
    ui.tick();
    assert.equal(c.style.top, '');
    ui.destroy();
    pill.remove();
});
