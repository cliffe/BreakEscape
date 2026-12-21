// behavior.hostile.startHP (owner pick lodge_solved_finale): an NPC may start a fight below its maxHP, so its health
// bar opens part-full. Opt-in; ignored unless a positive number below maxHP; a respawn reset goes back to it.
// Run with: bin/test-js test/js/npc-hostile-start-hp.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

const behaviors = new Map();
const globals = {};
globalThis.window = {
    eventDispatcher: { emit: () => {} },
    gameState: { globalVariables: globals },
    npcBehaviorManager: { getBehavior: (id) => behaviors.get(id) || null }
};

const configUrl = dataUrl(read('config/combat-config.js'));
const eventsUrl = dataUrl(read('events/combat-events.js'));
const hostileSrc = read('systems/npc-hostile.js')
    .split("'../config/combat-config.js'").join(`'${configUrl}'`)
    .split("'../events/combat-events.js'").join(`'${eventsUrl}'`)
    .split("'../utils/global-condition.js'").join(`'${dataUrl(read('utils/global-condition.js'))}'`)
    .split("'./hostile-config.js'").join(`'${dataUrl(read('systems/hostile-config.js'))}'`)
    .split("'./glancing-hits.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/glancing-hits.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-phases.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-phases.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
    .split("'./interaction-walls.js'").join(`'${dataUrl(read('systems/interaction-walls.js'))}'`);
const mod = await import(dataUrl(hostileSrc));
const { COMBAT_CONFIG } = await import(configUrl);
const sys = mod.initNPCHostileSystem();


test('startHP below maxHP: the NPC starts part-full, a hit lowers it from there', () => {
    behaviors.set('weak1', { config: { hostile: { maxHP: 45, startHP: 30 } } });
    sys.setNPCHostile('weak1', true);
    const s = sys.getState('weak1');
    assert.equal(s.maxHP, 45); assert.equal(s.currentHP, 30);
    sys.damageNPC('weak1', 10);
    assert.equal(sys.getState('weak1').currentHP, 20);
    // the saved record carries the part-full HP, so a reload keeps it
    const rec = sys.exportHostility();
    assert.equal(rec.weak1.hp, 20); assert.equal(rec.weak1.maxHP, 45);
});

test('a state read before the turn (default maxHP) still takes maxHP and startHP together', () => {
    sys.getState('weak2');
    behaviors.set('weak2', { config: { hostile: { maxHP: 45, startHP: 30 } } });
    sys.setNPCHostile('weak2', true);
    const s = sys.getState('weak2');
    assert.equal(s.maxHP, 45); assert.equal(s.currentHP, 30);
});

test('no startHP, or one at or above maxHP, leaves the NPC at full health', () => {
    behaviors.set('full1', { config: { hostile: { maxHP: 40 } } });
    behaviors.set('full2', { config: { hostile: { maxHP: 40, startHP: 40 } } });
    behaviors.set('full3', { config: { hostile: { maxHP: 40, startHP: 90 } } });
    for (const id of ['full1', 'full2', 'full3']) {
        sys.setNPCHostile(id, true);
        assert.equal(sys.getState(id).currentHP, 40, id);
    }
});

test('a respawn reset with keepDamageOnRespawn: false returns a hurt startHP NPC to its starting HP, not to full', () => {
    const base = { maxHP: 45, startHP: 30, startHostile: true, keepDamageOnRespawn: false };
    behaviors.set('weak3', { config: { hostile: base, hostileBase: base } });
    sys.setNPCHostile('weak3', true);
    sys.damageNPC('weak3', 12);
    sys.resetHostilesForRespawn();
    assert.equal(sys.getState('weak3').currentHP, 30);
});

test('a respawn reset keeps a hurt startHP NPC at the HP it had by default', () => {
    behaviors.set('weak4', { config: { hostile: { maxHP: 45, startHP: 30, startHostile: true } } });
    sys.setNPCHostile('weak4', true);
    sys.damageNPC('weak4', 12);
    sys.resetHostilesForRespawn();
    assert.equal(sys.getState('weak4').currentHP, 18);
});
