// Doom DB-J: behavior.hostile.statsWhen. The first row whose condition holds overrides the
// base combat numbers it names, when the NPC turns hostile and when a reload restores it
// (applyRestoredStats / announceRestoredHostile re-read the condition). Without the key
// (or with no match) applyHostileStats gets exactly the base numbers: the DT4 row.
// Run with: bin/test-js test/js/npc-hostile-stats-when.test.mjs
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

const rows = [
    { condition: 'globalVars.doom_level >= 80', attackDamage: 25, maxHP: 200 },
    { condition: 'globalVars.doom_level >= 50', attackDamage: 15, maxHP: 120 }
];
const base = { attackDamage: 8, maxHP: 60, attackCooldown: 3000, attackRange: 40 };
const reset = () => { for (const k of Object.keys(globals)) delete globals[k]; };

test('first matching row wins, and leaves keys it does not name at the base value', () => {
    reset();
    globals.doom_level = 85; // matches both rows; the first wins
    behaviors.set('foe1', { config: { hostile: { ...base, statsWhen: rows } } });
    sys.setNPCHostile('foe1', true);
    const s = sys.getState('foe1');
    assert.equal(s.attackDamage, 25);
    assert.equal(s.maxHP, 200);
    assert.equal(s.attackCooldown, 3000);
    assert.equal(s.attackRange, 40);
});

test('a later row matches when the first does not', () => {
    reset();
    globals.doom_level = 60;
    behaviors.set('foe2', { config: { hostile: { ...base, statsWhen: rows } } });
    sys.setNPCHostile('foe2', true);
    assert.equal(sys.getState('foe2').attackDamage, 15);
    assert.equal(sys.getState('foe2').maxHP, 120);
});

test('no match falls back to the base stats', () => {
    reset();
    globals.doom_level = 10;
    behaviors.set('foe3', { config: { hostile: { ...base, statsWhen: rows } } });
    sys.setNPCHostile('foe3', true);
    const s = sys.getState('foe3');
    assert.equal(s.attackDamage, 8);
    assert.equal(s.maxHP, 60);
});

test('restore on reload re-reads the condition', () => {
    reset();
    globals.doom_level = 10;
    behaviors.set('foe4', { config: { hostile: { ...base, statsWhen: rows } } });
    sys.restoreHostility({ foe4: { hostile: true, ko: false } });
    // the level rose before the behavior exists and applies its config
    globals.doom_level = 90;
    assert.equal(mod.applyRestoredStats('foe4', undefined), true);
    assert.equal(sys.getState('foe4').attackDamage, 25);
    assert.equal(sys.getState('foe4').maxHP, 200);
    // announceRestoredHostile reads it again (accepted: a foe re-read after a rise; and an unhurt foe takes the current max, so a fall then a rise heals it, DOOM_BAR_DESIGN.md 4.1)
    globals.doom_level = 55;
    assert.equal(mod.announceRestoredHostile('foe4', undefined), true);
    assert.equal(sys.getState('foe4').attackDamage, 15);
});

test('restore keeps a hurt foe\'s saved HP when the row raises or holds the max (no heal)', () => {
    reset();
    globals.doom_level = 90; // row max 200
    behaviors.set('foe8', { config: { hostile: { ...base, statsWhen: rows } } });
    sys.restoreHostility({ foe8: { hostile: true, ko: false, hp: 100, maxHP: 200 } });
    mod.applyRestoredStats('foe8', undefined);
    const s = sys.getState('foe8');
    assert.equal(s.maxHP, 200);
    assert.equal(s.currentHP, 100);
});

test('restore onto a lower max caps a hurt foe\'s HP and never leaves it at 0', () => {
    reset();
    globals.doom_level = 60; // row max 120
    behaviors.set('foe9', { config: { hostile: { ...base, statsWhen: rows } } });
    sys.restoreHostility({ foe9: { hostile: true, ko: false, hp: 150, maxHP: 200 } });
    mod.applyRestoredStats('foe9', undefined);
    let s = sys.getState('foe9');
    assert.equal(s.maxHP, 120);
    assert.equal(s.currentHP, 120, 'capped at the new max');
    // no row matches: the base max 60 caps it
    reset();
    globals.doom_level = 10;
    behaviors.set('foe10', { config: { hostile: { ...base, statsWhen: rows } } });
    sys.restoreHostility({ foe10: { hostile: true, ko: false, hp: 100, maxHP: 200 } });
    mod.applyRestoredStats('foe10', undefined);
    s = sys.getState('foe10');
    assert.equal(s.maxHP, 60);
    assert.equal(s.currentHP, 60);
    assert.ok(s.currentHP > 0);
});

test('DT4: without the key applyHostileStats gets exactly the base numbers', () => {
    reset();
    globals.doom_level = 99; // would match, but there is no statsWhen
    behaviors.set('foe5', { config: { hostile: { ...base } } });
    sys.setNPCHostile('foe5', true);
    let s = sys.getState('foe5');
    assert.deepEqual([s.attackDamage, s.maxHP, s.attackCooldown, s.attackRange], [8, 60, 3000, 40]);
    behaviors.set('foe6', { config: { hostile: { attackDamage: 7 } } });
    sys.setNPCHostile('foe6', true);
    s = sys.getState('foe6');
    assert.equal(s.attackDamage, 7);
    assert.equal(s.maxHP, COMBAT_CONFIG.npc.defaultMaxHP);
});

test('malformed rows are skipped', () => {
    reset();
    globals.doom_level = 90;
    behaviors.set('foe7', { config: { hostile: { ...base, statsWhen: [null, 'x', { maxHP: 5 }, { condition: 'globalVars.doom_level >= 50', maxHP: -3, attackDamage: 12 }] } } });
    sys.setNPCHostile('foe7', true);
    const s = sys.getState('foe7');
    assert.equal(s.attackDamage, 12);
    assert.equal(s.maxHP, 60, 'a non-positive value in the row falls through to base');
});

test('hostile-config.js (the parseConfig parser) copies statsWhen', () => {
    assert.match(read('systems/hostile-config.js'), /statsWhen: Array\.isArray\(config\.hostile\?\.statsWhen\)/);
});
