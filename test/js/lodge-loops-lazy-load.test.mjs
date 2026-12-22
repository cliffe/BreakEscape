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
        loading: false,
        audio(key, files) { queued.push({ key, files }); },
        on(ev, fn) { (handlers[ev] ||= []).push({ fn, once: false }); },
        once(ev, fn) { (handlers[ev] ||= []).push({ fn, once: true }); },
        off(ev, fn) { handlers[ev] = (handlers[ev] || []).filter(h => h.fn !== fn); },
        isLoading() { return this.loading; },
        start() { this.starts++; this.loading = true; }
    };
    // the real loader is idle again by the time 'complete' reaches its listeners
    const emit = (ev, ...a) => {
        if (ev === 'complete') load.loading = false;
        const list = (handlers[ev] || []).slice();
        handlers[ev] = (handlers[ev] || []).filter(h => !h.once);
        list.forEach(h => h.fn(...a));
    };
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

test('the start room loop goes first, then one key per pass', () => {
    const { sm, queued, load, emit } = rig();
    sm.loadLoopsForRooms({
        a: { ambientSound: 'eh_drips' }, b: { ambientSound: 'eh_bar_murmur' },
        c: { ambientSound: 'eh_sea_shore' }, d: { ambientSound: 'eh_drips' }, e: { ambientSound: 'office_ambient' }
    }, 'c');
    assert.deepEqual(queued.map(q => q.key), ['eh_sea_shore'], 'only the start loop is queued');
    assert.equal(load.starts, 1);
    assert.deepEqual(queued[0].files, [LAZY_LOOPS.eh_sea_shore]);
    emit('filecomplete', 'eh_sea_shore', 'audio', {}); emit('complete');
    assert.deepEqual(queued.map(q => q.key), ['eh_sea_shore', 'eh_drips']);
    emit('filecomplete', 'eh_drips'); emit('complete');
    emit('filecomplete', 'eh_bar_murmur'); emit('complete');
    assert.deepEqual(queued.map(q => q.key), ['eh_sea_shore', 'eh_drips', 'eh_bar_murmur']);
    assert.equal(load.starts, 3);
    sm.loadLoopsForRooms({ a: { ambientSound: 'eh_drips' } }, 'a');
    assert.equal(queued.length, 3, 'a second ask does not queue again');
});

test('a loop waits for a busy loader and starts on its complete', () => {
    const { sm, queued, load, emit } = rig();
    load.loading = true; // another caller's pass
    sm.loadLoops(['eh_drips', 'eh_sea_waves']);
    sm.loadLoops(['eh_house_tone']);
    assert.equal(queued.length, 0);
    assert.equal(load.starts, 0);
    emit('complete'); // theirs ends
    assert.deepEqual(queued.map(q => q.key), ['eh_drips'], 'one loop only');
    assert.equal(load.starts, 1);
    emit('filecomplete', 'eh_drips'); emit('complete');
    assert.deepEqual(queued.map(q => q.key), ['eh_drips', 'eh_sea_waves']);
});

test('a room entered with its loop still queued jumps the queue', () => {
    const { sm, queued, emit } = rig();
    sm.loadLoops(['eh_sea_shore', 'eh_drips', 'eh_bar_murmur']);
    sm.prioritiseLoop('eh_bar_murmur');
    sm.prioritiseLoop('eh_sea_shore'); // already loading: no change
    emit('filecomplete', 'eh_sea_shore'); emit('complete');
    assert.equal(queued.at(-1).key, 'eh_bar_murmur');
    sm.prioritiseLoop('not_a_loop');
    emit('filecomplete', 'eh_bar_murmur'); emit('complete');
    assert.equal(queued.at(-1).key, 'eh_drips');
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
    for (const ev of ['filecomplete', 'loaderror', 'complete']) assert.equal((handlers[ev] || []).length, 0, ev);
});

test('a missing file warns once, throws nothing and leaves no sound', () => {
    const { sm, emit } = rig();
    warns.length = 0;
    sm.loadLoops(['eh_house_tone']);
    emit('loaderror', { key: 'eh_house_tone' });
    emit('loaderror', { key: 'eh_house_tone' });
    emit('loaderror', { key: 'some_other_file' });
    emit('complete');
    assert.equal(warns.length, 1);
    assert.ok(!sm.sounds.eh_house_tone);
    sm.loadLoops(['eh_house_tone']);
    assert.equal(warns.length, 1, 'a failed key is not retried');
});

test('a decode failure emits only complete: the key fails with one warning', () => {
    const { sm, emit, added } = rig();
    warns.length = 0;
    sm.loadLoops(['eh_sea_waves', 'eh_drips']);
    emit('complete');
    assert.equal(warns.length, 1);
    assert.match(warns[0], /eh_sea_waves/);
    assert.equal(sm._loopState.eh_sea_waves, 'failed');
    assert.ok(!sm.sounds.eh_sea_waves);
    assert.equal(added.length, 0);
    emit('filecomplete', 'eh_drips'); emit('complete');
    assert.equal(warns.length, 1, 'the next loop is unaffected');
    assert.ok(sm.sounds.eh_drips);
});

test('the queue leaves no timers behind', () => {
    const real = globalThis.setTimeout, realI = globalThis.setInterval;
    let timers = 0;
    globalThis.setTimeout = (...a) => { timers++; return real(...a); };
    globalThis.setInterval = (...a) => { timers++; return realI(...a); };
    try {
        const { sm, load, emit } = rig();
        load.loading = true;
        sm.loadLoops(['eh_drips', 'eh_sea_waves']);
        emit('complete'); emit('filecomplete', 'eh_drips'); emit('complete');
        emit('filecomplete', 'eh_sea_waves'); emit('complete');
    } finally { globalThis.setTimeout = real; globalThis.setInterval = realI; }
    assert.equal(timers, 0);
});

test('office loops stay on the eager path', () => {
    const { sm, queued } = rig();
    sm.loadLoops(['office_ambient', 'kitchen_tone']);
    assert.equal(queued.length, 0);
});
