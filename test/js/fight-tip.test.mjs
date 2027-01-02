// The boss fight tip's placing (ui/fight-tip.js) and the "Tap Punch" hint going after a punch.
// Run with: node test/js/fight-tip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const { placeFightTip, topClearOf, fightMarkTop, FIGHT_TIP_MS, FIGHT_TIP_SEE_THROUGH } = await import(join(js, 'ui/fight-tip.js'));
const { peekCombatHint } = await import(join(js, 'systems/combat-input.js'));

const desktop = { viewport: { width: 1280, height: 800 }, phone: false, size: { width: 300, height: 50 },
    itemBar: { left: 400, top: 720, right: 880, bottom: 800 }, bossBar: { left: 440, top: 40, right: 840, bottom: 70 } };
const phone = { ...desktop, viewport: { width: 390, height: 844 }, phone: true, size: { width: 250, height: 60 },
    itemBar: { left: 0, top: 760, right: 390, bottom: 844 }, bossBar: { left: 65, top: 50, right: 325, bottom: 80 } };

test('6 seconds, see-through at 0.75', () => {
    assert.equal(FIGHT_TIP_MS, 6000);
    assert.equal(FIGHT_TIP_SEE_THROUGH, 0.75);
});

test('desktop: centred just above the item tray; phone: directly under the boss bar', () => {
    assert.deepEqual(placeFightTip(desktop), { left: 490, top: 662, seeThrough: false });
    assert.deepEqual(placeFightTip(phone), { left: 70, top: 84, seeThrough: false });
});

test('never over the fight when there is another spot; see-through when there is none', () => {
    const low = { left: 500, top: 600, right: 700, bottom: 700 };
    assert.deepEqual(placeFightTip({ ...desktop, covered: [low] }), { left: 490, top: 74, seeThrough: false });
    const all = { left: 0, top: 0, right: 1280, bottom: 800 };
    assert.deepEqual(placeFightTip({ ...desktop, covered: [all] }), { left: 490, top: 662, seeThrough: true });
});

test('phone: the spot at the top is below the banner and a tide bar lying across the screen', () => {
    const wide = { viewport: { width: 844, height: 390 }, phone: true, size: { width: 274, height: 44 } };
    const topBars = [{ left: 22, top: 15, right: 498, bottom: 68 }, { left: 10, top: 82, right: 834, bottom: 106 }];
    assert.deepEqual(placeFightTip({ ...wide, topBars }), { left: 285, top: 110, seeThrough: false });
    assert.equal(topClearOf({ left: 600, top: 8, width: 100, height: 44 }, topBars.slice(0, 1)), 8, 'beside the banner');
});

test('never under a speech panel or a notice: over the tray, see-through, even where the ring is', () => {
    const over = [{ left: 325, top: 135, right: 978, bottom: 240 }, { left: 596, top: 258, right: 1192, bottom: 382 }];
    const ring = { left: 220, top: 146, right: 732, bottom: 700 };
    assert.deepEqual(placeFightTip({ ...desktop, bossBar: { left: 594, top: 86, right: 1194, bottom: 126 }, covered: [ring], over }),
        { left: 490, top: 662, seeThrough: true });
});

test('phone, no spot clear: it takes the one that hides least, not the one over the shield', () => {
    const page = { viewport: { width: 844, height: 390 }, phone: true, size: { width: 274, height: 44 }, itemBar: { left: 255, top: 302, right: 525, bottom: 370 },
        topBars: [{ left: 22, top: 15, right: 498, bottom: 68 }, { left: 10, top: 82, right: 834, bottom: 106 }] };
    const fighter = { left: 400, top: 100, right: 450, bottom: 190 };
    const buttons = { left: 550, top: 285, right: 830, bottom: 380 };
    const mark = { left: 407, top: 110, right: 443, bottom: 155 };
    const cards = [{ left: 0, top: 110, right: 270, bottom: 200 }, { left: 600, top: 110, right: 844, bottom: 200 }];
    assert.deepEqual(placeFightTip({ ...page, covered: [fighter, buttons], marks: [mark] }), { left: 8, top: 110, seeThrough: false }, 'beside the fight');
    assert.deepEqual(placeFightTip({ ...page, covered: [fighter, buttons], marks: [mark], over: cards }), { left: 285, top: 250, seeThrough: true });
    const crowd = { left: 280, top: 240, right: 560, bottom: 300 }; // hides more people, but no mark
    assert.equal(placeFightTip({ ...page, covered: [fighter, crowd], marks: [mark], over: cards }).top, 250);
});

test('over the tray it slides left of the "Tap Punch" callout when there is room', () => {
    const wide = { viewport: { width: 844, height: 390 }, phone: false, size: { width: 401, height: 62 }, itemBar: { left: 255, top: 302, right: 525, bottom: 370 } };
    const punchHint = { left: 582, top: 222, right: 820, bottom: 256 };
    assert.deepEqual(placeFightTip({ ...wide, punchHint }), { left: 173, top: 232, seeThrough: false });
    assert.equal(placeFightTip(wide).left, 222);
    assert.equal(placeFightTip({ ...wide, punchHint: { ...punchHint, left: 300 } }).left, 222, 'no room: it stays');
});

test('a fight mark under a bar moves down clear of it; one in the open, or whose fighter is off the top, stays', () => {
    const bar = { left: 10, top: 82, right: 834, bottom: 106, width: 824, height: 24 };
    const side = { left: 800, top: 0, right: 830, bottom: 300, width: 30, height: 300 };
    globalThis.document = { getElementById: (id) => (id === 'doom-bar' ? { getBoundingClientRect: () => bar }
        : id === 'boss-bar' ? { getBoundingClientRect: () => side } : null) };
    globalThis.window = { innerHeight: 390 };
    const scene = { game: { canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 844, height: 390 }) } },
        cameras: { main: { worldView: { x: 1000, y: 500, width: 422, height: 195 } } } };
    assert.equal(fightMarkTop(scene, 1200, 540, 18, 20, 590), 555); // screen 110 = bar bottom 106 + 4
    assert.equal(fightMarkTop(scene, 1200, 600, 18, 20, 650), 600);
    assert.equal(fightMarkTop(scene, 1200, 440, 18, 20, 490), 440);
    assert.equal(fightMarkTop(scene, 1408, 560, 18, 20, 610), 560, 'a bar on end down the side moves nothing');
    assert.equal(fightMarkTop({}, 1200, 540, 18, 20, 590), 540, 'no camera: left alone');
    delete globalThis.window; delete globalThis.document;
});

test('the "Tap Punch" hint is not owed once the player has punched', () => {
    const deps = { scenario: {}, touch: true, tutorial: { hasDeclinedTutorial: () => true, hasCompletedTutorial: () => false } };
    globalThis.window = {};
    assert.match(peekCombatHint(deps), /Tap Punch/);
    window.playerHasPunched = true;
    assert.equal(peekCombatHint(deps), null);
    delete globalThis.window;
    assert.match(readFileSync(join(js, 'systems/player-combat.js'), 'utf8'), /window\.notePlayerPunched\?\.\(\)/);
});

// The whole of showFightTip on a stub page. Rects are measured from live-proof screenshots (1280x720, 844x390)
const rect = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top });
async function onPage({ width, height, phone, tray, buttons, health, playerAt }) {
    const made = [];
    const node = (r = rect(0, 0, 0, 0)) => ({ style: {}, classList: { contains: () => phone }, children: [],
        append(...c) { this.children.push(...c); }, setAttribute() {}, remove() { this.removed = true; },
        getClientRects: () => [r], getBoundingClientRect: () => r });
    const ids = { 'inventory-container': node(tray), 'combat-buttons': node(buttons), 'health-ui-container': node(health) };
    const canvas = { getBoundingClientRect: () => rect(0, 0, width, height) };
    const scene = { game: { canvas }, cameras: { main: { worldView: { x: 0, y: 0, width, height } } } };
    globalThis.document = { body: Object.assign(node(), { appendChild() {} }), getElementById: (id) => ids[id] || null,
        createElement: () => { const el = node(rect(0, 0, 274, 44)); made.push(el); return el; } };
    globalThis.window = { innerWidth: width, innerHeight: height, game: scene, rooms: {},
        player: { scene, getBounds: () => ({ x: playerAt.x, y: playerAt.y, width: 80, height: 100 }) } };
    const { showFightTip } = await import(join(js, 'ui/fight-tip.js'));
    showFightTip('tip', 200);
    await new Promise((done) => setTimeout(done, 250));
    const el = made[0];
    const left = parseFloat(el.style.left), top = parseFloat(el.style.top);
    delete globalThis.window;
    delete globalThis.document;
    assert.equal(el.removed, true, 'gone after its time');
    assert.ok(left >= 0 && top >= 0 && left + 274 <= width && top + 44 <= height, 'on screen');
    return { tip: rect(left, top, left + 274, top + 44), el };
}
const hits = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const sizes = [
    { width: 1280, height: 720, phone: false, tray: rect(0, 640, 1060, 720), buttons: rect(1094, 627, 1254, 691), health: rect(100, 683, 264, 711) },
    { width: 844, height: 390, phone: true, tray: rect(0, 282, 624, 390), buttons: rect(658, 296, 818, 360), health: rect(100, 353, 264, 381) }
];

test('showFightTip keeps off the fighter, the fight buttons and the health display at both sizes', async () => {
    for (const s of sizes) {
        const usual = s.phone ? { x: s.width / 2 - 40, y: 0 } : { x: s.width / 2 - 40, y: s.tray.top - 100 };
        const { tip, el } = await onPage({ ...s, playerAt: usual }); // the fighter stands in the usual spot
        const player = rect(usual.x + 16, usual.y, usual.x + 64, usual.y + 100);
        for (const r of [player, s.buttons, s.health]) assert.equal(hits(tip, r), false, `${s.width}x${s.height}`);
        assert.equal(el.style.opacity, undefined);
    }
});

test('showFightTip counts the fight buttons and health as covered', async () => {
    const s = sizes[0];
    for (const key of ['buttons', 'health']) {
        const inSpot = rect(600, 600, 700, 630);
        const { tip } = await onPage({ ...s, [key]: inSpot, playerAt: { x: 0, y: 300 } });
        assert.equal(hits(tip, inSpot), false, key);
    }
});
