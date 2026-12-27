// scripts/validate_scenario.rb check_engine_limits: the timer keys waitForScreens (boolean, only with
// waitUntilIdle: true) and settleMs (0-10000, only with waitForScreens: true).
// Run with: node test/js/timer-wait-for-screens-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function limits(timer, globals) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_engine_limits(JSON.parse(STDIN.read)))`;
    const sc = { startRoom: 'hall', rooms: { hall: { type: 'room_office', connections: {} } }, timers: [{ id: 't', delayMs: 1000, setGlobal: { a: true }, ...timer }], ...(globals ? { globalVariables: globals } : {}) };
    const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop()).filter((s) => s.includes('waitForScreens') || s.includes('settleMs') || s.includes('quietMs') || s.includes('holdCardsUntil'));
}

test('no key and the right shapes raise nothing', { skip }, () => {
    assert.deepEqual(limits({ waitUntilIdle: true }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true, settleMs: 600 }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true, settleMs: 0 }), []);
});

test('wrong types and missing companions are errors', { skip }, () => {
    const err = (t, frag) => assert.ok(limits(t).some((s) => s.startsWith('❌') && s.includes(frag)), `${JSON.stringify(t)} -> ${frag}`);
    err({ waitUntilIdle: true, waitForScreens: 'yes' }, 'waitForScreens must be true or false');
    err({ waitForScreens: true }, 'waitForScreens without waitUntilIdle');
    err({ waitUntilIdle: true, waitForScreens: true, settleMs: '600' }, 'settleMs must be a whole number');
    err({ waitUntilIdle: true, waitForScreens: true, settleMs: 20000 }, 'settleMs must be a whole number');
    err({ waitUntilIdle: true, waitForScreens: true, settleMs: -1 }, 'settleMs must be a whole number');
    err({ waitUntilIdle: true, settleMs: 600 }, 'settleMs without waitForScreens');
});

function openDoorWarnings(to, far = {}, hall = {}) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_npc_walk(JSON.parse(STDIN.read)))`;
    const npc = { id: 'sam', npcType: 'person', position: { x: 4, y: 4 }, eventMappings: [{ eventPattern: 'go', walkOut: { to, openDoor: true } }] };
    const sc = { startRoom: 'hall', rooms: {
        hall: { type: 'room_office', connections: { north: 'next' }, npcs: [npc], ...hall },
        next: { type: 'room_office', connections: { south: 'hall' }, ...far },
        apart: { type: 'room_office', connections: {} } } };
    const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop()).filter((s) => s.includes('can never open a door'));
}

test('openDoor warns when no door can ever be opened, and only then', { skip }, () => {
    const tile = (room) => ({ room, x: 3, y: 3 });
    assert.deepEqual(openDoorWarnings(tile('next')), []);
    assert.deepEqual(openDoorWarnings('next'), []);
    const warns = (frag, ...args) => assert.ok(openDoorWarnings(...args).some((s) => s.startsWith('⚠️') && s.includes(frag)), frag);
    warns('own room', tile('hall'));
    warns('not connected', tile('apart'));
    warns('is locked', tile('next'), { locked: true });
    warns('is gated', tile('next'), {}, { doors: [{ connectedRoom: 'next', direction: 'north', gate: { openFor: ['sam'] } }] });
});

test('quietMs: a whole number 0-15000, on any timer', { skip }, () => {
    assert.deepEqual(limits({ quietMs: 5700 }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true, settleMs: 600, quietMs: 0 }), []);
    for (const bad of ['5700', 20000, -1, 1.5]) assert.ok(limits({ quietMs: bad }).some((x) => x.startsWith('❌') && x.includes('quietMs must be')), String(bad));
});

test('holdCardsUntil: needs quietMs and a declared global; maxMs a whole number 0-60000', { skip }, () => {
    const ok = { global: 'foe_ko', maxMs: 60000 };
    assert.deepEqual(limits({ quietMs: 5700, holdCardsUntil: ok }, { foe_ko: false }), []);
    assert.deepEqual(limits({ quietMs: 5700, holdCardsUntil: { global: 'foe_ko' } }, { foe_ko: false }), [], 'maxMs may be left out');
    const err = (t, frag) => assert.ok(limits(t, { foe_ko: false }).some((x) => x.startsWith('❌') && x.includes(frag)), `${JSON.stringify(t)} -> ${frag}`);
    err({ holdCardsUntil: ok }, 'holdCardsUntil without quietMs');
    err({ quietMs: 0, holdCardsUntil: ok }, 'holdCardsUntil without quietMs');
    for (const bad of ['foe_ko', { maxMs: 1000 }, { global: '' }, { global: 'foe_ko', maxMs: 70000 }, { global: 'foe_ko', maxMs: -1 },
        { global: 'foe_ko', maxMs: '1000' }, { global: 'foe_ko', extra: 1 }]) err({ quietMs: 5700, holdCardsUntil: bad }, 'holdCardsUntil must be');
    const w = limits({ quietMs: 5700, holdCardsUntil: { global: 'fo_ko' } }, { foe_ko: false });
    assert.ok(w.some((x) => x.startsWith('⚠️') && x.includes("'fo_ko' is not a declared global")), JSON.stringify(w));
});

// Tide events slice 1: talkClosed globals must be declared, phoneMembers must be NPCs; waitOutCombat is a boolean
function tideIssues(extra) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_engine_limits(JSON.parse(STDIN.read)))`;
    const sc = { startRoom: 'hall', rooms: { hall: { type: 'room_office', connections: {}, npcs: [{ id: 'ann', npcType: 'person' }] } },
        npcs: [{ id: 'ann_phone', npcType: 'phone' }], globalVariables: { deep_in: false, deep_clear: false }, ...extra };
    const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop()).filter((s) => s.includes('talkClosed') || s.includes('waitOutCombat') || s.includes('holdWhileGlobal'));
}

test('talkClosed: declared globals and NPC members pass; an undeclared global or unknown member is an error', { skip }, () => {
    assert.deepEqual(tideIssues({ talkClosed: { whenGlobal: 'deep_in', untilGlobal: 'deep_clear', line: 'Not now.', phoneMembers: ['ann_phone', 'ann'] },
        timers: [{ id: 'clear', delayMs: 1000, setGlobal: { deep_clear: true } }] }), []);
    const u = tideIssues({ talkClosed: { whenGlobal: 'deep_inn', line: 'Not now.' } });
    assert.ok(u.some((s) => s.startsWith('❌') && s.includes("'talkClosed/whenGlobal' names 'deep_inn'")), JSON.stringify(u));
    const v = tideIssues({ talkClosed: { whenGlobal: 'deep_in', untilGlobal: 'nope' } });
    assert.ok(v.some((s) => s.startsWith('❌') && s.includes("'talkClosed/untilGlobal' names 'nope'")), JSON.stringify(v));
    const m = tideIssues({ talkClosed: { whenGlobal: 'deep_in', phoneMembers: ['bob_phone'] } });
    assert.ok(m.some((s) => s.startsWith('❌') && s.includes("'bob_phone', which is no NPC")), JSON.stringify(m));
});

test('waitOutCombat: true or false pass; anything else is an error', { skip }, () => {
    const t = (v) => tideIssues({ timers: [{ id: 't', delayMs: 1000, setGlobal: { deep_in: true }, waitOutCombat: v }] });
    assert.deepEqual(t(true), []);
    assert.deepEqual(t(false), []);
    for (const bad of ['yes', 1]) assert.ok(t(bad).some((s) => s.startsWith('❌') && s.includes('waitOutCombat must be true or false')), String(bad));
});

test('holdWhileGlobal: a declared global passes; an undeclared one or a non-string is an error', { skip }, () => {
    const t = (v) => tideIssues({ timers: [{ id: 't', delayMs: 1000, setGlobal: { deep_in: true }, holdWhileGlobal: v }] });
    assert.deepEqual(t('deep_clear'), []);
    assert.ok(t('nope').some((s) => s.startsWith('❌') && s.includes("holdWhileGlobal names 'nope'")));
    for (const bad of [true, '']) assert.ok(t(bad).some((s) => s.startsWith('❌') && s.includes("holdWhileGlobal must be a global's name")), String(bad));
    assert.deepEqual(t(['deep_clear', 'deep_in']), []);
    assert.ok(t(['deep_clear', 'nope']).some((s) => s.startsWith('❌') && s.includes("holdWhileGlobal names 'nope'")));
    for (const bad of [[], [''], [true]]) assert.ok(t(bad).some((s) => s.startsWith('❌') && s.includes("holdWhileGlobal must be a global's name")), JSON.stringify(bad));
});
