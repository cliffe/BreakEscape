// The boss fight tip's placing (ui/fight-tip.js) and the "Tap Punch" hint going after a punch.
// Run with: node test/js/fight-tip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const { placeFightTip, FIGHT_TIP_MS, FIGHT_TIP_SEE_THROUGH } = await import(join(js, 'ui/fight-tip.js'));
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
    const dismiss = showFightTip('tip', 5000);
    await new Promise((done) => setTimeout(done, 150));
    const el = made[0];
    const left = parseFloat(el.style.left), top = parseFloat(el.style.top);
    dismiss();
    delete globalThis.window;
    delete globalThis.document;
    assert.equal(el.removed, true, 'dismiss takes it down');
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
