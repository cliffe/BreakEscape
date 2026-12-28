// Thought pictures for a scenario's own needs (BRIEF_ENGINE1 B): picture chat for a need that has
// no built-in icon uses the scenario's actionIcons[need] when it is a texture, else today's picture.
// Run with: bin/test-js test/js/npc-scenario-need-pictures.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem, needPicture, createEngineWorld } from '../../public/break_escape/js/systems/npc-needs.js';
import { pictureTexture } from '../../public/break_escape/js/systems/npc-world-bubbles.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

test('needPicture: built-in needs keep their icon; others take a texture from actionIcons, never text', () => {
    assert.equal(needPicture('caffeine', null), 'caffeine');
    assert.equal(needPicture('caffeine', { caffeine: 'icon:tea_cup' }), 'caffeine', 'built-in icon unchanged');
    assert.equal(needPicture('tea', { tea: 'icon:tea_cup' }), 'icon:tea_cup');
    assert.equal(needPicture('tea', { tea: { sprite: 'kettle1' } }), 'sprite:kettle1');
    assert.equal(needPicture('tea', { tea: 'T' }), null, 'a text glyph is no picture');
    assert.equal(needPicture('tea', { tea: 'icon:' }), null);
    assert.equal(needPicture('tea', {}), null);
    assert.equal(needPicture('tea', null), null);
});

test('pictureTexture: bare names unchanged; icon: and sprite: forms match resolveIcon keys', () => {
    assert.deepEqual(pictureTexture('caffeine'), { key: 'icon:npc-caffeine', path: 'icons/npc-caffeine.png' });
    assert.deepEqual(pictureTexture('icon:tea_cup'), { key: 'icon:tea_cup', path: 'icons/tea_cup.png' });
    assert.deepEqual(pictureTexture('sprite:kettle1'), { key: 'kettle1', path: 'objects/kettle1.png' });
});

function rig(icons) {
    const w = makeWorld({ npcs: { ann: { pos: { x: 100, y: 300 }, rec: { id: 'ann', needsHome: { room: 'office', x: 3, y: 10 }, needs: { tea: { decayPerMin: 1, urgentAt: 50, initial: 20, jitterPct: 0 } } } } }, objects: [] });
    w.world.chatterConfig = () => ({});
    if (icons !== undefined) w.world.actionIcons = () => icons;
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    const seen = [];
    const real = sys._pickBark.bind(sys);
    sys._pickBark = (s, topic, o = {}) => { seen.push(o.icons); return real(s, topic, o); };
    return { sys, seen };
}

test('an off turn-back for a scenario need shows its own picture; without one, the topic picture as today', () => {
    for (const [icons, want] of [[{ tea: 'icon:tea_cup' }, ['icon:tea_cup']], [{ tea: { sprite: 'kettle1' } }, ['sprite:kettle1']], [{ tea: 'T' }, null], [undefined, null]]) {
        const { sys, seen } = rig(icons);
        const s = sys.states.get('ann');
        s.job = { need: 'tea', target: 'kettle' };
        sys._grumble(s, 'kettle', 'off');
        assert.deepEqual(seen.at(-1), want, JSON.stringify(icons));
    }
});

test('createEngineWorld().actionIcons reads window.gameScenario.actionIcons', () => {
    const had = Object.getOwnPropertyDescriptor(globalThis, 'window');
    try {
        globalThis.window = { gameScenario: { actionIcons: { tea: 'icon:tea_cup' } } };
        assert.deepEqual(createEngineWorld().actionIcons(), { tea: 'icon:tea_cup' });
        globalThis.window = { gameScenario: {} };
        assert.equal(createEngineWorld().actionIcons(), null);
    } finally {
        if (had) Object.defineProperty(globalThis, 'window', had); else delete globalThis.window;
    }
});
