// The Story dial through the real hostile system (Slice 2 R2 M1): damage x0.6 and poise x0.5 reach the
// state at the turn (npc-hostile.js applyHostileStats / createHostileState) and again at room entry
// (refreshHostileStats), and NPCCombat.poiseLimit reads the scaled number. A brawler is 25 poise, so
// story is 12.5. Run with: bin/test-js test/js/combat-story-dial.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
const behaviors = new Map();
globalThis.window = globalThis;
const handlers = {};
window.eventDispatcher = { emit: (ev, d) => (handlers[ev] || []).forEach((f) => f(d)), on: (ev, f) => { (handlers[ev] = handlers[ev] || []).push(f); } };
window.gameState = { globalVariables: {} };
window.npcBehaviorManager = { getBehavior: (id) => behaviors.get(id) || null };
window.gameScenario = { combat: { resolvedFightDifficulty: 'standard' } };
const phaserMath = { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) }, Angle: { Between: (a, b, c, d) => Math.atan2(d - b, c - a) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });

const hostileMod = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'systems/npc-sprites.js': 'export const getNPCDirection = () => "down";' } }));
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js'));
const sys = hostileMod.initNPCHostileSystem();
window.npcHostileSystem = sys;
const combat = new NPCCombat({ time: { now: 0 } });

let n = 0;
function turn(style, difficulty, extra = {}) {
    const id = `foe${n++}`;
    window.beStoryMode = difficulty === 'story';
    window.gameScenario.combat.resolvedFightDifficulty = difficulty === 'story' ? 'standard' : difficulty;
    behaviors.set(id, { config: { hostile: { authored: true, attackDamageAuthored: true, fightStyle: style, attackDamage: 30, maxHP: 100, ...extra } } });
    sys.setNPCHostile(id, true);
    return id;
}

test('story scales damage x0.6 and poise x0.5 at the turn; standard leaves both alone', () => {
    const s = turn('brawler', 'story');
    assert.equal(sys.getState(s).attackDamage, 18);
    assert.equal(sys.getState(s).poiseScale, 0.5);
    assert.equal(combat.poiseLimit(s), 12.5);
    const t = turn('brawler', 'standard');
    assert.equal(sys.getState(t).attackDamage, 30);
    assert.equal(sys.getState(t).poiseScale, 1);
    assert.equal(combat.poiseLimit(t), 25);
});

test('hard scales damage x1.4 and poise x1.3', () => {
    const h = turn('brawler', 'hard');
    assert.equal(sys.getState(h).attackDamage, 42);
    assert.equal(sys.getState(h).poiseScale, 1.3);
    assert.equal(combat.poiseLimit(h), 32.5);
});

test('a toggle changes nothing mid-fight and applies at the next room entry (damage and poise together)', () => {
    const id = turn('slugger', 'standard');
    assert.equal(sys.getState(id).attackDamage, 30);
    assert.equal(combat.poiseLimit(id), 30);
    window.beStoryMode = true;
    assert.equal(sys.getState(id).attackDamage, 30, 'unchanged before a refresh');
    assert.equal(combat.poiseLimit(id), 30);
    sys.refreshStats(); // what room_entered and a respawn call
    assert.equal(sys.getState(id).attackDamage, 18);
    assert.equal(sys.getState(id).poiseScale, 0.5);
    assert.equal(combat.poiseLimit(id), 15);
    window.beStoryMode = false;
    sys.refreshStats();
    assert.equal(sys.getState(id).attackDamage, 30);
    assert.equal(combat.poiseLimit(id), 30);
});

test('a guarded fighter stays at poise 0 under story', () => {
    const id = turn('guarded', 'story');
    assert.equal(combat.poiseLimit(id), 0);
});

test('Story zeroes the guard reactivity and room_entered, through the real dispatcher, re-reads poise and reactivity (R3 m1)', () => {
    const id = turn('brawler', 'standard');
    assert.equal(sys.getState(id).reactivityScale, 1);
    assert.equal(combat.reactivityFor(id), 0.5);
    window.beStoryMode = true;
    assert.equal(combat.poiseLimit(id), 25, 'unchanged until the room is entered');
    window.eventDispatcher.emit('room_entered', { roomId: 'next' });
    assert.equal(sys.getState(id).poiseScale, 0.5);
    assert.equal(combat.poiseLimit(id), 12.5, 'the brawler now breaks at 12.5 (two quick jabs)');
    assert.equal(sys.getState(id).reactivityScale, 0);
    assert.equal(combat.reactivityFor(id), 0, 'no reactive guard under Story');
    window.beStoryMode = false;
    window.eventDispatcher.emit('room_entered', { roomId: 'back' });
    assert.equal(combat.reactivityFor(id), 0.5);
    assert.equal(combat.reactivityFor(turn('brawler', 'hard')), 0.65);
});
