// Near misses and the dead area round the fight buttons (ui/fight-button-guard.js). Geometry as plain functions,
// then the capture-phase listeners on jsdom with the buttons' boxes stubbed.
// Run with: node test/js/fight-button-guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import * as G from '../../public/break_escape/js/ui/fight-button-guard.js';

const rect = (left, top, size = 64) => ({ left, top, right: left + size, bottom: top + size, width: size, height: size });
const btn = (key, left, extra = {}) => ({ key, rect: G.drawnRect(rect(left, 500), 11), nearOk: key !== 'mythos', dead: 32, ...extra });
// Block 200..264 and Punch 292..356, as drawn 189..275 and 281..367
const PAIR = [btn('block', 200), btn('punch', 292)];
const kind = (x, y, list = PAIR) => { const v = G.judgePress(x, y, list); return v.kind === 'near' ? v.key : v.kind; };

test('near, dead and clear, measured from the drawn edge', () => {
    assert.equal(kind(367 + 12, 530), 'punch');
    assert.equal(kind(367 + 13, 530), 'dead');
    assert.equal(kind(367 + 32, 530), 'dead');
    assert.equal(kind(367 + 33, 530), 'clear');
    assert.equal(kind(189 - 12, 530), 'block');
    assert.equal(kind(320, 489 - 8), 'punch');
});

test('between two buttons the nearer wins', () => {
    assert.equal(kind(277, 530), 'block');   // 2 px from Block, 4 from Punch
    assert.equal(kind(279, 530), 'punch');
});

test('Mythos is never pressed by a near miss, even between it and Block', () => {
    const row = [btn('mythos', 108), ...PAIR];    // drawn 97..183
    assert.equal(kind(90, 530, row), 'dead');
    assert.equal(kind(184, 530, row), 'dead');    // nearer Mythos
    assert.equal(kind(188, 530, row), 'block');   // nearer Block
});

test('a scaled HUD scales the ring, not the margins', () => {
    const big = [{ key: 'punch', nearOk: true, dead: 32, rect: G.drawnRect(rect(300, 500, 128), 11, 2) }];
    assert.equal(kind(450 + 12, 560, big), 'punch');
    assert.equal(kind(450 + 33, 560, big), 'clear');
});

test('the four seconds', () => {
    G.resetFightButtonUse();
    assert.equal(G.usedRecently(0), false);
    G.noteFightButtonUse(1000);
    assert.equal(G.usedRecently(4999), true);
    assert.equal(G.usedRecently(5000), false);
});

// ---- the listeners ----
const HTML = `<!doctype html><body><div id="game-container"><canvas></canvas></div>
<div id="combat-buttons"><div id="hud-mythos-button" class="combat-button"></div><div id="hud-block-button" class="combat-button"></div><div id="hud-punch-button" class="combat-button"></div></div>
<div id="inventory-container"><div class="slot"></div></div><button id="menu">Menu</button></body>`;

function setup() {
    G.resetFightButtonUse();
    const w = new JSDOM(HTML).window, d = w.document;
    const place = (el, left, size = 64) => {
        el.getBoundingClientRect = () => rect(left, 500, size);
    };
    place(d.getElementById('hud-mythos-button'), 108);
    place(d.getElementById('hud-block-button'), 200);
    place(d.getElementById('hud-punch-button'), 292);
    // the unthemed bezel (hud.css)
    for (const el of d.querySelectorAll('.combat-button')) el.style.boxShadow = '0 0 0 9px #c8c8c8';
    const s = { t: 10000, fight: true, log: [], walked: [] };
    const block = d.getElementById('hud-block-button');
    const actions = {
        punch: (e) => { e.preventDefault(); s.log.push('punch'); },
        blockOn: (e) => { e.preventDefault(); block.classList.add('held'); s.log.push(`on:${e.type}`); },
        blockOff: () => { block.classList.remove('held'); s.log.push('off'); }
    };
    w.playerInCombat = () => s.fight;
    s.remove = G.installFightButtonGuard({ win: w, doc: d, actions: () => actions, now: () => s.t });
    const canvas = d.querySelector('canvas');
    // stands in for the game's own listeners: what reaches them
    for (const type of ['pointerdown', 'mousedown', 'mouseup', 'touchstart']) d.addEventListener(type, () => s.walked.push(type));
    const mouse = (type, x, y = 530, target = canvas, button = 0) => {
        const e = new w.MouseEvent(type, { clientX: x, clientY: y, button, bubbles: true, cancelable: true });
        target.dispatchEvent(e);
        return e;
    };
    const touch = (type, id, x, y = 530, target = canvas, more = []) => {
        const e = new w.Event(type, { bubbles: true, cancelable: true });
        const list = [{ identifier: id, clientX: x, clientY: y, target }, ...more.map(([i, mx]) => ({ identifier: i, clientX: mx, clientY: 530, target }))];
        // a getter on the prototype, as a browser's TouchEvent has
        Object.setPrototypeOf(e, Object.create(Object.getPrototypeOf(e), { changedTouches: { get: () => list } }));
        target.dispatchEvent(e);
        return e;
    };
    /** True when a fresh press reached the game. */
    const passes = (x, y, target, button) => {
        s.walked.length = 0;
        mouse('mousedown', x, y, target, button);
        return s.walked.includes('mousedown');
    };
    return { w, d, s, canvas, block, mouse, touch, passes };
}

test('a near miss presses and the game never sees it; the dead area does nothing', () => {
    const { s, mouse, passes } = setup();
    assert.equal(passes(372), false);
    assert.deepEqual(s.log, ['punch']);
    s.walked.length = 0;
    mouse('mouseup', 372);
    mouse('pointerdown', 390);
    assert.deepEqual(s.walked, []);
    assert.equal(passes(390), false);
    assert.equal(passes(420), true);
    assert.deepEqual(s.log, ['punch']);
});

test('no change outside a fight, until a fight button has been used: then 64 px for 4 seconds', () => {
    const { s, passes } = setup();
    s.fight = false;
    assert.equal(passes(372), true);
    assert.equal(passes(390), true);
    assert.deepEqual(s.log, []);
    G.noteFightButtonUse(s.t);
    assert.equal(passes(367 + 60), false);
    assert.equal(passes(367 + 70), true);
    assert.equal(passes(372), false);
    assert.deepEqual(s.log, ['punch']);
    s.t += 4001;
    assert.equal(passes(390), true);
});

test('exceptions: other controls, open windows, a right click on a hostile', () => {
    const { w, d, s, canvas, passes } = setup();
    assert.equal(passes(380, 530, d.getElementById('menu')), true);
    assert.equal(passes(380, 530, d.querySelector('.slot')), true);
    assert.equal(passes(380, 530, d.getElementById('hud-punch-button')), true);   // its own handler
    assert.equal(passes(380, 530, d.getElementById('inventory-container')), false);
    assert.equal(passes(380, 530, d.getElementById('combat-buttons')), false);
    w.MinigameFramework = { currentMinigame: {} };
    assert.equal(passes(380, 530, canvas), true);
    w.MinigameFramework = null;
    w.npcAtClientPoint = () => ({ npcId: 'guard' });
    w.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
    assert.equal(passes(380, 530, canvas, 2), true);
    assert.equal(passes(380, 530, canvas, 0), true);    // past the near miss, as without the guard
    w.npcHostileSystem.isNPCHostile = () => false;
    assert.equal(passes(380, 530, canvas, 2), false);
    assert.deepEqual(s.log, []);
});

test('Mythos gets the dead area and no press', () => {
    const { s, passes } = setup();
    assert.equal(passes(92), false);
    assert.deepEqual(s.log, []);
});

test('a near Block held by the mouse ends on release, or on sliding off, once', () => {
    const { d, s, block, mouse } = setup();
    d.getElementById('hud-mythos-button').remove();
    // the button's own release, as ui/hud.js wires it
    block.addEventListener('mouseleave', () => { if (block.classList.contains('held')) { block.classList.remove('held'); s.log.push('off'); } });
    mouse('mousedown', 180);
    mouse('mousemove', 178);
    assert.deepEqual(s.log, ['on:mousedown']);
    mouse('mouseup', 178);
    assert.deepEqual(s.log, ['on:mousedown', 'off']);
    s.log.length = 0;
    mouse('mousedown', 180);
    mouse('mousemove', 230, 530, block);   // onto the button
    block.dispatchEvent(new block.ownerDocument.defaultView.MouseEvent('mouseleave'));   // and off
    mouse('mousemove', 150);
    mouse('mouseup', 150);
    assert.deepEqual(s.log, ['on:mousedown', 'off']);
    assert.equal(block.classList.contains('held'), false);
});

/** Block with its own release handlers, as ui/hud.js wires them; Punch pressed once by a near miss first. */
function releaseSetup() {
    const t = setup();
    t.d.getElementById('hud-mythos-button').remove();
    const off = () => { t.block.classList.remove('held'); t.s.log.push('off'); };
    t.block.addEventListener('mouseup', off);
    t.block.addEventListener('mouseleave', () => { if (t.block.classList.contains('held')) off(); });
    t.mouse('mousedown', 372);
    t.mouse('mouseup', 372);
    t.leave = () => t.block.dispatchEvent(new t.w.MouseEvent('mouseleave'));
    t.blur = () => t.w.dispatchEvent(new t.w.Event('blur'));
    t.ended = (on = 'on:mousedown') => {
        assert.deepEqual(t.s.log, ['punch', on, 'off']);
        assert.equal(t.block.classList.contains('held'), false);
    };
    return t;
}

test('a near Block slid onto the button and released there is ended once', () => {
    const { block, mouse, leave, ended } = releaseSetup();
    mouse('mousedown', 180);
    mouse('mousemove', 230, 530, block);
    mouse('mouseup', 230, 530, block);
    ended();
    leave();
    ended();
});

test('a near Block released off the button is ended once, straight or by way of the button', () => {
    for (const viaButton of [false, true]) {
        const { block, mouse, leave, ended } = releaseSetup();
        mouse('mousedown', 180);
        if (viaButton) { mouse('mousemove', 230, 530, block); leave(); }
        mouse('mousemove', 178);
        mouse('mouseup', 178);
        ended();
    }
});

test('off the button, into the margin and back on: no second release', () => {
    const { block, mouse, leave, ended } = releaseSetup();
    mouse('mousedown', 180);
    mouse('mousemove', 230, 530, block);
    leave();
    mouse('mousemove', 180);
    mouse('mousemove', 230, 530, block);
    mouse('mouseup', 230, 530, block);
    // the button's own mouseup is not the guard's to give twice
    ended();
});

test('a near Block released outside the window is ended once', () => {
    for (const viaButton of [false, true]) {
        const { d, block, mouse, leave, ended } = releaseSetup();
        mouse('mousedown', 180);
        if (viaButton) { mouse('mousemove', 230, 530, block); leave(); }
        mouse('mousemove', -50, -50, d.documentElement);
        mouse('mouseup', -50, -50, d.documentElement);
        ended();
    }
});

test('blur ends a near Block once, by mouse (off or on the button) or finger', () => {
    for (const viaButton of [false, true]) {
        const { block, mouse, blur, leave, ended } = releaseSetup();
        mouse('mousedown', 180);
        if (viaButton) mouse('mousemove', 230, 530, block);
        blur();
        ended();
        mouse('mouseup', 230, 530, block);   // the late release does not reach the button
        leave();
        ended();
    }
    const { touch, blur, ended } = releaseSetup();
    touch('touchstart', 1, 180);
    blur();
    touch('touchend', 1, 180);
    ended('on:touchstart');
});

test('touchcancel ends a near Block once', () => {
    const { touch, blur, ended } = releaseSetup();
    touch('touchstart', 1, 180);
    touch('touchcancel', 1, 180);
    touch('touchend', 1, 180);
    blur();
    ended('on:touchstart');
});

test('fingers: walking and near punching together; a near Block holds until that finger lifts', () => {
    const { d, s, touch } = setup();
    d.getElementById('hud-mythos-button').remove();
    touch('touchstart', 1, 700);                       // walking, clear of the buttons
    assert.deepEqual(s.walked, ['touchstart']);
    const punch = touch('touchstart', 2, 372);
    assert.equal(punch.defaultPrevented, true);
    assert.deepEqual(s.walked, ['touchstart']);
    touch('touchstart', 3, 180);
    touch('touchend', 1, 700);
    touch('touchend', 2, 372);
    assert.deepEqual(s.log, ['punch', 'on:touchstart']);
    touch('touchcancel', 3, 600);                      // slid far off: ends only when lifted, as on the button
    assert.deepEqual(s.log, ['punch', 'on:touchstart', 'off']);
});

test("Full ahead: guarded while shown, pressed by a near miss through its own listener", () => {
    const { d, s, passes } = setup();
    s.fight = false;
    d.getElementById('combat-buttons').remove();
    const fa = d.createElement('button');
    fa.id = 'cthulhu-full-ahead';
    fa.getBoundingClientRect = () => rect(292, 500, 80);
    fa.addEventListener('pointerdown', (e) => { e.stopPropagation(); s.log.push('ahead'); });
    d.body.appendChild(fa);
    assert.equal(passes(380), false);
    assert.deepEqual(s.log, ['ahead']);
    assert.equal(passes(372 + 60), false);   // just used: 64 px
    s.t += 4001;
    assert.equal(passes(372 + 40), true);
});

test('a hostile in the room that is not fighting leaves taps alone', () => {
    const { w, s, passes } = setup();
    s.fight = false;
    w.roomHasActiveHostile = () => true;
    assert.equal(passes(390), true);
});

test('no bezel drawn, no extra 11 px; a drawn one scales with --hud-zoom', () => {
    const { d, s, passes } = setup();
    const punch = d.getElementById('hud-punch-button');   // box ends at 356
    punch.style.boxShadow = 'none';
    assert.equal(passes(356 + 12), false);
    assert.deepEqual(s.log, ['punch']);
    assert.equal(passes(356 + 13), false);
    assert.equal(passes(356 + 33), true);
    assert.deepEqual(s.log, ['punch']);
    punch.style.boxShadow = '0 0 0 9px red';
    punch.style.setProperty('--hud-zoom', '2');
    assert.equal(passes(356 + 22 + 32), false);
    assert.equal(passes(356 + 22 + 33 + 32), true);
});

test('a tap or click on a hostile beyond the near miss goes to the game; within it, Punch', () => {
    const { w, s, passes, touch } = setup();
    w.npcAtClientPoint = () => ({ npcId: 'guard' });
    w.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
    assert.equal(passes(390), true);
    touch('touchstart', 1, 390);
    assert.deepEqual(s.walked, ['mousedown', 'touchstart']);
    assert.equal(passes(372), false);
    assert.deepEqual(s.log, ['punch']);
    w.npcHostileSystem.isNPCKO = () => true;
    assert.equal(passes(390), false);
});

test('two fingers in one event are judged one by one', () => {
    const { w, d, s, touch, canvas } = setup();
    const seen = [];
    d.addEventListener('touchstart', (e) => seen.push([e.defaultPrevented, Array.from(e.changedTouches, (t) => t.identifier)]));
    touch('touchstart', 1, 700, 530, canvas, [[2, 372], [3, 390]]);
    assert.deepEqual(seen, [[false, [1]]]);
    assert.deepEqual(s.log, ['punch']);
});

test('a dead touch on the tray strip is not cancelled, so it can still swipe; on the game it is', () => {
    const { d, s, touch } = setup();
    const strip = touch('touchstart', 1, 390, 530, d.getElementById('inventory-container'));
    assert.equal(strip.defaultPrevented, false);
    assert.deepEqual(s.walked, []);
    assert.equal(touch('touchstart', 2, 390).defaultPrevented, true);
});

test('a second install replaces the first', () => {
    const { w, d, s, passes } = setup();
    let punches = 0;
    const remove = G.installFightButtonGuard({ win: w, doc: d, actions: () => ({ punch: () => punches++ }), now: () => s.t });
    passes(372);
    assert.equal(punches, 1);
    assert.deepEqual(s.log, []);
    remove();
    assert.equal(passes(372), true);
});

test('removed, it changes nothing', () => {
    const { s, passes } = setup();
    s.remove();
    assert.equal(passes(372), true);
});

test('the HUD installs it and marks Punch and Block use', () => {
    const hud = readFileSync(new URL('../../public/break_escape/js/ui/hud.js', import.meta.url), 'utf8');
    assert.match(hud, /installFightButtonGuard\(/);
    assert.equal(hud.match(/noteFightButtonUse\(\)/g).length, 3);
});
