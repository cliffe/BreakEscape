// Lodge loops load on demand: only the keys a scenario's rooms name are queued, other missions
// queue nothing, a missing file warns once and stays silent, and a loop that arrives late starts
// through window.refreshAmbient. Office loops stay preloaded.
// Run with: node test/js/lodge-loops-lazy-load.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import SoundManager, { LAZY_LOOPS } from '../../public/break_escape/js/systems/sound-manager.js';

function rig() {
    const queued = [];
    const handlers = {};
    const added = [];
    const load = {
        starts: 0,
        audio(key, files) { queued.push({ key, files }); },
        on(ev, fn) { (handlers[ev] ||= []).push(fn); },
        once(ev, fn) { (handlers[ev] ||= []).push(fn); },
        off(ev, fn) { handlers[ev] = (handlers[ev] || []).filter(f => f !== fn); },
        start() { this.starts++; }
    };
    const emit = (ev, ...a) => (handlers[ev] || []).slice().forEach(f => f(...a));
    const scene = { load, sound: { add(key) { added.push(key); return { key }; } } };
    return { sm: new SoundManager(scene), queued, added, load, emit, handlers };
}

const warns = [];
console.warn = (...a) => warns.push(a.join(' '));
let refreshes = 0;
globalThis.window = { refreshAmbient: () => { refreshes++; } };

test('a scenario with no lodge loops queues nothing', () => {
    const { sm, queued, load } = rig();
    sm.loadLoopsForRooms({ a: { ambientSound: 'office_ambient' }, b: {} });
    sm.loadLoopsForRooms(undefined);
    assert.equal(queued.length, 0);
    assert.equal(load.starts, 0);
});

test('only the loops named by rooms are queued, once each', () => {
    const { sm, queued, load } = rig();
    sm.loadLoopsForRooms({
        a: { ambientSound: 'eh_drips' }, b: { ambientSound: 'eh_drips' },
        c: { ambientSound: 'eh_bar_murmur' }, d: { ambientSound: 'office_ambient' }
    });
    assert.deepEqual(queued.map(q => q.key).sort(), ['eh_bar_murmur', 'eh_drips']);
    assert.deepEqual(queued.find(q => q.key === 'eh_drips').files, [LAZY_LOOPS.eh_drips]);
    assert.equal(load.starts, 1);
    sm.loadLoopsForRooms({ a: { ambientSound: 'eh_drips' } });
    assert.equal(queued.length, 2, 'a second ask does not queue again');
});

test('a loop that arrives creates its sound and asks for an ambient refresh; listeners are removed on complete', () => {
    const { sm, added, emit, handlers } = rig();
    refreshes = 0;
    sm.loadLoops(['eh_sea_shore']);
    assert.ok(!sm.sounds.eh_sea_shore, 'silent until it arrives');
    emit('filecomplete', 'eh_sea_shore', 'audio', {});
    assert.deepEqual(added, ['eh_sea_shore']);
    assert.ok(sm.sounds.eh_sea_shore);
    assert.equal(refreshes, 1);
    emit('complete');
    assert.equal(handlers.filecomplete.length, 0);
    assert.equal(handlers.loaderror.length, 0);
});

test('a missing file warns once, throws nothing and leaves no sound', () => {
    const { sm, emit } = rig();
    warns.length = 0;
    sm.loadLoops(['eh_house_tone']);
    emit('loaderror', { key: 'eh_house_tone' });
    emit('loaderror', { key: 'eh_house_tone' });
    emit('loaderror', { key: 'some_other_file' });
    assert.equal(warns.length, 1);
    assert.ok(!sm.sounds.eh_house_tone);
    sm.loadLoops(['eh_house_tone']);
    assert.equal(warns.length, 1, 'a failed key is not retried');
});

test('a decode failure in sound.add warns once and does not throw', () => {
    const { sm, scene, emit } = (() => { const r = rig(); r.sm.scene.sound.add = () => { throw new Error('bad'); }; return { ...r, scene: r.sm.scene }; })();
    warns.length = 0;
    sm.loadLoops(['eh_sea_waves']);
    assert.doesNotThrow(() => emit('filecomplete', 'eh_sea_waves'));
    assert.equal(warns.length, 1);
    assert.ok(scene);
});

test('office loops stay on the eager path', () => {
    const { sm, queued } = rig();
    sm.loadLoops(['office_ambient', 'kitchen_tone']);
    assert.equal(queued.length, 0);
});
