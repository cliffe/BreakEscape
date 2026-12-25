// The tutorial's "Punch, then hold Block" step beside a colleague (m01, Sarah's desk): the punch it asks
// for counts for the tutorial and reaches nobody calm. Someone already hostile can still be hit, and
// fighting is as normal once the step is over or skipped. The real PlayerCombat, NPC hostility and
// TutorialManager run on a fake scene clock.
// Run with: node test/js/tutorial-practice-punch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
const emitted = [];
const records = new Map();
let hiddenEls = {};
const el = () => ({ textContent: '', style: {}, classList: { add() {}, remove() {}, contains: () => false }, fns: [], addEventListener(t, fn) { if (t === 'click') this.fns.push(fn); }, click() { this.fns.forEach(f => f()); }, blur() {} });
globalThis.document = {
    createElement: () => ({ className: '', style: {}, set innerHTML(h) { hiddenEls = {}; for (const [, c] of h.matchAll(/class="([^"]+)"/g)) hiddenEls['.' + c.split(' ')[0]] = el(); }, querySelector: (s) => hiddenEls[s] || null }),
    body: { appendChild() {}, removeChild() {} }, addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null
};
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true });
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.confirm = () => true;
globalThis.setInterval = () => 1;
globalThis.clearInterval = () => {};
globalThis.window = {
    innerWidth: 1280, innerHeight: 720,
    eventDispatcher: { emit: (type, data) => emitted.push({ type, data }), on() {}, off() {} },
    gameState: { globalVariables: {}, unlockedRooms: [] },
    npcManager: { getNPC: (id) => records.get(id) || null },
    npcBehaviorManager: { getBehavior: () => null }
};
const { initNPCHostileSystem } = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'systems/npc-sprites.js': STUB_NPC_SPRITES } }));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs: {
    'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK, 'systems/npc-sprites.js': STUB_NPC_SPRITES,
    'systems/interaction-walls.js': 'export const wallClearFrom = () => true; export const playerFeet = (p) => ({ x: p.x, y: p.y + 31 }); export const feetClear = () => true; export const doorGapRects = () => [];'
} }));
const { TutorialManager } = await import(engineModuleUrl('systems/tutorial-manager.js'));

const LAND = 500; // ms from the throw to the landing
let n = 0; // hostility outlives a setup, so each one has its own Sarah
let sarah;
let now = 1e6, timers = [], pc, sys, tutorial;
Date.now = () => now;
const later = (ms, fn) => { const t = { at: now + ms, fn, remove() { t.fn = () => {}; } }; timers.push(t); return t; };
function run(ms) {
    const end = now + ms;
    for (;;) {
        const t = timers.filter(x => x.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!t) break;
        timers.splice(timers.indexOf(t), 1); now = Math.max(now, t.at); t.fn();
    }
    now = end;
}

// ids stand beside the player; opts.touch picks the touch step list; step false starts no tutorial
async function setup({ ids = ['sarah'], touch = true, step = true, facing = 'left', disableAttacks = false } = {}) {
    sarah = `sarah${++n}`;
    ids = ids.map(id => (id === 'sarah' ? sarah : id));
    now += 60000; timers = []; emitted.length = 0; records.clear();
    ids.forEach(id => records.set(id, { id, displayName: id, koImmune: id === 'boss' }));
    delete window.deductionRuntime;
    window.gameScenario = { disableAttacks };
    window.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' ? touch : (q === '(any-pointer: fine)' ? !touch : false) });
    sys = window.npcHostileSystem = initNPCHostileSystem();
    const listeners = new Set();
    window.player = { x: 110, y: 100, lastDirection: facing, isAtlas: true, body: null,
        anims: { play: (key) => later(LAND, () => [...listeners].forEach(fn => { listeners.delete(fn); fn({ key }); })) },
        once: (e, fn) => listeners.add(fn), on: (e, fn) => listeners.add(fn), off: (e, fn) => listeners.delete(fn) };
    window.rooms = { r: { npcSprites: ids.map(npcId => ({ npcId, x: 90, y: 100, visible: true, active: true, body: { npcId } })) } };
    window.chairs = [];
    pc = new PlayerCombat({ time: { get now() { return now; }, delayedCall: later }, anims: { exists: () => true, get: () => ({ duration: LAND }) }, add: {}, tweens: { add() {} } });
    pc.bodyOverlapsCone = () => true;
    pc.resumeMovementAnimation = () => {};
    pc.playHitAnimation = () => false;
    tutorial = new TutorialManager();
    tutorial.promptOpen = false;
    window.getTutorialManager = () => tutorial;
    if (!step) return;
    await tutorial.start(() => {});
    const i = tutorial.steps.findIndex(s => /punch/i.test(s.objective));
    if (i >= 0) { tutorial.currentStep = i; tutorial.showStep(i); }
    return i;
}
const calm = (id) => !sys.isNPCHostile(id) && sys.getState(id).currentHP === sys.getState(id).maxHP && !emitted.some(e => e.type.includes(id));

for (const touch of [true, false]) {
    const who = touch ? 'touch' : 'mouse and keyboard';
    test(`${who}: the practice punch counts, and the colleague beside the player stays calm`, async () => {
        await setup({ touch });
        assert.equal(tutorial.isPractisingAttack(), true);
        assert.equal(pc.attack(), true);
        run(LAND);
        assert.equal(tutorial.playerAttackedInCombatMode, true, 'the tutorial has its punch');
        assert.ok(calm(sarah));
    });
    test(`${who}: right-click or a run of presses is as harmless`, async () => {
        await setup({ touch });
        pc.attack({ x: 90, y: 100 });
        for (let i = 0; i < 8; i++) { run(140); pc.attack(); }
        run(3000);
        assert.ok(calm(sarah));
    });
}

test('facing away from a colleague, the first press throws and counts instead of only turning', async () => {
    await setup({ facing: 'right' });
    pc.calmFoeToFace = () => window.rooms.r.npcSprites[0];
    assert.equal(pc.attack(), true);
    assert.equal(tutorial.playerAttackedInCombatMode, true);
});

test('someone already hostile is hit during the step; a calm person in the same swing is not', async () => {
    await setup({ ids: ['thug', 'sarah'] });
    sys.setNPCHostile('thug', true);
    emitted.length = 0;
    pc.attack(); run(LAND);
    assert.ok(sys.getState('thug').currentHP < sys.getState('thug').maxHP);
    assert.ok(calm(sarah));
});

for (const end of ['Continue', 'Skip']) {
    test(`a punch still in the air at ${end}, and a press kept from the step, stay harmless; the next press is a real one`, async () => {
        await setup();
        pc.attack(); run(100); pc.attack(); run(100);
        if (end === 'Skip') tutorial.skip(); else tutorial.nextStep();
        assert.equal(tutorial.isPractisingAttack(), false);
        run(3000);
        assert.ok(calm(sarah));
        pc.attack(); run(LAND);
        assert.equal(sys.isNPCHostile(sarah), true, 'normal fighting again');
        assert.ok(emitted.some(e => e.type === `npc_attacked:${sarah}`));
    });
}

test('any other step, or no tutorial: a punch lands as before', async () => {
    await setup();
    tutorial.currentStep = 0;
    assert.equal(tutorial.isPractisingAttack(), false);
    pc.attack(); run(LAND);
    assert.equal(sys.isNPCHostile(sarah), true);
    await setup({ step: false });
    pc.attack(); run(LAND);
    assert.equal(sys.isNPCHostile(sarah), true);
});

test('no shrug from someone who cannot be fought, and no "accuse?" confirm for a case suspect', async () => {
    await setup({ ids: ['boss', 'suspect'] });
    let asked = 0;
    window.deductionRuntime = { fightGate: () => { asked++; return 'confirm'; }, startFight: () => { asked++; } };
    pc.attack(); run(LAND);
    assert.equal(asked, 0);
    assert.ok(!emitted.some(e => e.type.startsWith('npc_shrugged_off')));
    assert.ok(calm('suspect'));
});

test('a direct punch (a chair kick) after the step is not taken for practice', async () => {
    await setup();
    pc.attack(); run(3000);
    tutorial.skip();
    pc.punch('jab'); run(LAND);
    assert.equal(sys.isNPCHostile(sarah), true);
});

test('where attacks are off there is no such step', async () => {
    assert.equal(await setup({ disableAttacks: true }), -1);
    assert.equal(tutorial.isPractisingAttack(), false);
});
