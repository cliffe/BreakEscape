// overheadLift: one shared lift for talk icons, health bars, influence pips, damage numbers and the
// attack "!" over a sprite taller than 80px (dagon, 128px cell). The 80px cast keeps the exact old offsets.
// Run with: bin/test-js test/js/overhead-lift.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { overheadLift } from '../../public/break_escape/js/utils/constants.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('the 80px and legacy 64px cast get no lift, so y-40 stays exactly y-40', () => {
    assert.equal(overheadLift({ displayHeight: 80 }), 0);
    assert.equal(overheadLift({ displayHeight: 64 }), 0);
    assert.equal(overheadLift({}), 0);
    assert.equal(overheadLift(null), 0);
    assert.equal(-40 - overheadLift({ displayHeight: 80 }), -40);
});

test('a 128px sprite is lifted by half its extra height', () => {
    assert.equal(overheadLift({ displayHeight: 128 }), 24);
    assert.equal(overheadLift({ displayHeight: 148 }), 34);
});

test('every overhead call site uses the helper, with no inline copy of the rule left', () => {
    const js = (p) => readFileSync(join(root, 'public/break_escape/js', p), 'utf8');
    for (const p of ['ui/npc-health-bars.js', 'ui/npc-influence-pips.js', 'systems/attack-telegraph.js',
                     'systems/interactions.js', 'systems/player-combat.js']) {
        const s = js(p);
        assert.match(s, /overheadLift/, p);
        assert.doesNotMatch(s, /displayHeight \|\| 80\) - 80/, `${p} still inlines the rule`);
    }
    const count = (p) => (js(p).match(/overheadLift\(/g) || []).length;
    assert.equal(count('ui/npc-health-bars.js'), 2);
    assert.equal(count('ui/npc-influence-pips.js'), 2); // the pip, and the held cue's position
    assert.equal(count('systems/attack-telegraph.js'), 2);
    assert.equal(count('systems/interactions.js'), 4);
    assert.equal(count('systems/player-combat.js'), 4); // hit damage number, poise break number, guard break number, blocked number
});

test('behaviour: a 128px NPC health gauge sits 24px higher than an 80px one, on create and on update', async () => {
    const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
    const constants = readFileSync(join(root, 'public/break_escape/js/utils/constants.js'), 'utf8');
    globalThis.window = {};
    const src = readFileSync(join(root, 'public/break_escape/js/ui/npc-health-bars.js'), 'utf8')
        .split("'../config/combat-config.js'").join(`'${dataUrl('export const COMBAT_CONFIG = { ui: { healthBarOffsetY: -40, healthBarWidth: 20, healthBarHeight: 3 } };')}'`)
        .split("'../utils/constants.js'").join(`'${dataUrl(constants)}'`)
        .split("'../events/combat-events.js'").join(`'${dataUrl('export const CombatEvents = {};')}'`)
        .split("'./theme-colours.js'").join(`'${dataUrl('export const healthBarColours = () => ({});')}'`);
    const { NPCHealthBars } = await import(dataUrl(src));
    const gauge = () => ({ x: 0, y: 0, setDepth() { return this; }, setPosition(x, y) { this.x = x; this.y = y; return this; },
        setVisible() { return this; }, clear() {}, fillStyle() {}, fillRect() {}, destroy() {} });
    const sprites = { big: { npcId: 'big', x: 100, y: 200, displayHeight: 128, active: true, visible: true },
                      small: { npcId: 'small', x: 100, y: 200, displayHeight: 80, active: true, visible: true } };
    const hb = Object.create(NPCHealthBars.prototype);
    hb.scene = { time: { now: 0 }, add: { graphics: gauge } };
    hb.healthBars = new Map(); hb.colours = {};
    window.rooms = { r: { npcSprites: Object.values(sprites) } };
    window.npcHostileSystem = { getState: () => ({ currentHP: 10, maxHP: 10 }) };
    const l = console.log; console.log = () => {};
    try { hb.createHealthBar('big'); hb.createHealthBar('small'); } finally { console.log = l; }
    const y = (id) => hb.healthBars.get(id).graphics.y;
    assert.equal(y('small'), 200 - 40);
    assert.equal(y('small') - y('big'), 24);
    sprites.big.y = 260; sprites.small.y = 260;
    hb.update();
    assert.equal(y('small'), 260 - 40);
    assert.equal(y('small') - y('big'), 24);
});
