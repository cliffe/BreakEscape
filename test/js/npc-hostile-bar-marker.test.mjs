// Owner 9 Dec: hostile NPCs are no longer tinted red. The overhead health bar wears the
// hostile marker (2px red rim + pixel skull) while the NPC is hostile and standing.
// Run with: node --test test/js/npc-hostile-bar-marker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
globalThis.window = { addEventListener(name, fn) { (this._l ||= {})[name] = fn; } };
const src = read('ui/npc-health-bars.js')
    .split("'../config/combat-config.js'").join(`'${dataUrl('export const COMBAT_CONFIG = { ui: { healthBarOffsetY: -40, healthBarWidth: 20, healthBarHeight: 3 } };')}'`)
    .split("'../utils/constants.js'").join(`'${dataUrl('export const overlayDepth = (d) => d; export const overheadLift = () => 0;')}'`)
    .split("'../events/combat-events.js'").join(`'${dataUrl('export const CombatEvents = {};')}'`)
    .split("'./theme-colours.js'").join(`'${dataUrl('export const healthBarColours = () => globalThis.__barColours || ({});')}'`);
const { NPCHealthBars, HOSTILE_RIM, HOSTILE_SKULL } = await import(dataUrl(src));

const COLOURS = { outline: 1, frame: 2, track: 3, fill: 4, fillHi: 5 };

function fakeGraphics() {
    const g = {
        fills: [], rects: [], destroyed: false, colour: null,
        setDepth() { return this; }, setPosition() { return this; }, setVisible() { return this; },
        clear() { this.fills = []; this.rects = []; },
        fillStyle(c) { this.colour = c; },
        fillRect(x, y, w, h) { this.rects.push({ c: this.colour, x, y, w, h }); },
        destroy() { this.destroyed = true; }
    };
    return g;
}

function setup(state) {
    const sprite = { npcId: 'deep', x: 0, y: 0, active: true, visible: true };
    const hb = Object.create(NPCHealthBars.prototype);
    hb.scene = { time: { now: 0 }, add: { graphics: fakeGraphics } };
    hb.healthBars = new Map();
    hb.colours = COLOURS;
    window.rooms = { r: { npcSprites: [sprite] } };
    window.npcHostileSystem = { getState: () => state, exportHostility: () => ({}) };
    return { hb, sprite };
}
const has = (g, colour) => g.rects.some(r => r.c === colour);

test('a hostile NPC bar draws the red rim and the skull', () => {
    const state = { currentHP: 10, maxHP: 10, isHostile: true };
    const { hb } = setup(state);
    hb.createHealthBar('deep');
    const g = hb.healthBars.get('deep').graphics;
    assert.ok(has(g, HOSTILE_RIM), 'red rim');
    assert.ok(has(g, HOSTILE_SKULL), 'skull');
    assert.ok(!has(g, COLOURS.frame), 'theme rim replaced while hostile');
});

test('the calm gauge look is unchanged: theme rim, no red, no skull', () => {
    const g = fakeGraphics();
    NPCHealthBars.drawGauge(g, 1, COLOURS);
    assert.ok(has(g, COLOURS.frame));
    assert.ok(!has(g, HOSTILE_RIM));
    assert.ok(!has(g, HOSTILE_SKULL));
});

test('the marker clears when the NPC is calmed: the bar is removed', () => {
    const state = { currentHP: 10, maxHP: 10, isHostile: true };
    const { hb } = setup(state);
    hb.createHealthBar('deep');
    const g = hb.healthBars.get('deep').graphics;
    state.isHostile = false;
    hb.update();
    assert.equal(hb.healthBars.has('deep'), false);
    assert.equal(g.destroyed, true);
});

test('the marker clears on a knockout', () => {
    const state = { currentHP: 0, maxHP: 10, isHostile: true, isKO: true };
    const { hb } = setup(state);
    hb.createHealthBar('deep');
    hb.update();
    assert.equal(hb.healthBars.has('deep'), false);
});

test('a bar redraws when only the hostile flag changes', () => {
    const state = { currentHP: 10, maxHP: 10, isHostile: true };
    const { hb } = setup(state);
    hb.createHealthBar('deep');
    const entry = hb.healthBars.get('deep');
    entry.drawnHostile = false; // as if drawn calm
    hb.updateHealthBar('deep');
    assert.ok(has(entry.graphics, HOSTILE_RIM));
});

test('hostility sets no sprite tint', () => {
    const b = read('systems/npc-behavior.js');
    assert.ok(!/setTint\(0xff6666\)/.test(b), 'hostile tint removed from npc-behavior');
    const d = read('systems/deduction-runtime.js');
    assert.ok(!/behavior\.sprite\?\.clearTint/.test(d), 'stand-down no longer clears a tint');
});

test('a theme change redraws the bar in the new colours and keeps the red rim and skull', () => {
    const state = { currentHP: 10, maxHP: 10, isHostile: true };
    const sprite = { npcId: 'deep', x: 0, y: 0, active: true, visible: true };
    window.rooms = { r: { npcSprites: [sprite] } };
    window.npcHostileSystem = { getState: () => state, exportHostility: () => ({}) };
    const quiet = console.log; console.log = () => {};
    try {
        globalThis.__barColours = COLOURS;
        const hb = new NPCHealthBars({ time: { now: 0 }, add: { graphics: fakeGraphics } });
        hb.createHealthBar('deep');
        const g = hb.healthBars.get('deep').graphics;
        assert.ok(has(g, COLOURS.track));
        const light = { outline: 11, frame: 12, track: 13, fill: 14, fillHi: 15 };
        globalThis.__barColours = light;
        window._l['be:display-settings-changed']();
        hb.update();
        assert.ok(has(g, light.track), 'redrawn in the new theme');
        assert.ok(!has(g, COLOURS.track), 'old theme colours gone');
        assert.ok(has(g, HOSTILE_RIM), 'red rim kept');
        assert.ok(has(g, HOSTILE_SKULL), 'skull kept');
        assert.ok(!has(g, light.frame), 'theme rim still replaced by the red one');
    } finally { console.log = quiet; delete globalThis.__barColours; }
});

test('the skull badge outline has its corners knocked off', () => {
    const g = fakeGraphics();
    NPCHealthBars.drawSkull(g, 10, 10, COLOURS);
    const dark = g.rects.filter(r => r.c === COLOURS.outline);
    const covers = (x, y) => dark.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    for (const [x, y] of [[9, 9], [15, 9], [9, 15], [15, 15]]) assert.ok(!covers(x, y), `corner ${x},${y} is clear`);
    assert.ok(covers(10, 9) && covers(9, 10), 'edges are drawn');
});
