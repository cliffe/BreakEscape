// gameClock story rate and phase anchors (7.5f, m05 M6): phone timestamps can follow
// the story ("half past four" at the start, after eight by the evening scene) instead
// of running at wall speed. Run with: node --test test/js/game-clock-rate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/systems/game-clock.js'), 'utf8');
globalThis.window = {};
const { GameClock, messageClockText, parseGameClockRate } =
    await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

const MIN = 60_000;

test('rate: game minutes per real minute', () => {
    const c = new GameClock({ config: { start: 'Wed 16:30', rate: 6 }, now: 0 });
    assert.equal(c.formatStamp(0), 'Wed 16:30');
    assert.equal(c.formatStamp(10 * MIN), 'Wed 17:30');       // 10 real minutes = 1 game hour
    assert.equal(c.formatStamp(80 * MIN), 'Thu 00:30');       // rolls over the day
    assert.equal(c.formatClock(30_000, true), '16:33:00');
});

test('no rate, a bad rate or a string config keeps 1:1', () => {
    assert.equal(parseGameClockRate({ start: '09:00' }), 1);
    assert.equal(parseGameClockRate({ rate: 0 }), 1);
    assert.equal(parseGameClockRate({ rate: -3 }), 1);
    assert.equal(parseGameClockRate({ rate: 'fast' }), 1);
    assert.equal(parseGameClockRate('Tue 07:30'), 1);
    assert.equal(new GameClock({ config: 'Tue 07:30', now: 0 }).formatStamp(12 * MIN), 'Tue 07:42');
});

test('a preloaded text sent before the game started keeps its written gap at any rate', () => {
    const c = new GameClock({ config: { start: 'Wed 16:30', rate: 6 }, now: 0 });
    assert.equal(c.formatClock(-20 * MIN), '16:10');
});

test('an anchor jumps the clock forward when its condition first holds, and the rate carries on from there', () => {
    const globals = { evening: false };
    const holds = (cond) => cond === 'globalVars.evening === true' && globals.evening === true;
    const T0 = 1_000_000;
    const c = new GameClock({ config: { start: 'Wed 16:30', rate: 6,
        anchors: [{ condition: 'globalVars.evening === true', time: '20:10' }] }, now: T0 });

    assert.equal(c.checkAnchors(holds, T0 + 5 * MIN), false, 'condition false: no jump');
    assert.equal(c.formatStamp(5 * MIN), 'Wed 17:00');

    globals.evening = true;
    assert.equal(c.checkAnchors(holds, T0 + 20 * MIN), true);
    assert.equal(c.formatStamp(20 * MIN), 'Wed 20:10');
    assert.equal(c.formatStamp(25 * MIN), 'Wed 20:40', 'rate 6 from the anchor');
    // A message from before the anchor keeps the time it had
    assert.equal(c.formatStamp(5 * MIN), 'Wed 17:00');
    assert.equal(c.checkAnchors(holds, T0 + 30 * MIN), false, 'an anchor fires once');
});

test('an anchor never winds the clock back', () => {
    const c = new GameClock({ config: { start: 'Wed 19:00', rate: 6,
        anchors: [{ condition: 'globalVars.a', time: '19:30' }] }, now: 0 });
    // 10 real minutes in it is already 20:00
    assert.equal(c.checkAnchors(() => true, 10 * MIN), false);
    assert.equal(c.formatStamp(10 * MIN), 'Wed 20:00');
    assert.equal(c.formatStamp(15 * MIN), 'Wed 20:30');
});

test('an anchor with a day lands on that day', () => {
    const c = new GameClock({ config: { start: 'Wed 22:00',
        anchors: [{ condition: 'globalVars.morning', time: 'Thu 07:00' }] }, now: 0 });
    c.checkAnchors(() => true, MIN);
    assert.equal(c.formatStamp(MIN), 'Thu 07:00');
});

test('reached anchors are exported and restored, so a reload keeps every time', () => {
    const cfg = { start: 'Wed 16:30', rate: 6, anchors: [{ condition: 'globalVars.evening', time: '20:10' }] };
    const before = new GameClock({ config: cfg, now: 0 });
    before.checkAnchors(() => true, 20 * MIN);
    const saved = JSON.parse(JSON.stringify(before.exportState(30 * MIN)));
    assert.deepEqual(saved, { elapsedMs: 30 * MIN, anchors: { 0: { atMs: 20 * MIN, gameSec: 20 * 3600 + 10 * 60 } } });

    const after = new GameClock({ config: cfg, saved, now: 1e9 });
    assert.equal(after.formatStamp(20 * MIN), 'Wed 20:10');
    assert.equal(after.formatStamp(5 * MIN), 'Wed 17:00');
    assert.equal(after.checkAnchors(() => true, 1e9 + MIN), false, 'already reached');
    // Phone message times follow the same mapping
    assert.equal(messageClockText({ gameTime: 25 * MIN }, after), '20:40');
});

test('without anchors exportState is unchanged', () => {
    assert.deepEqual(new GameClock({ config: { start: '09:00', rate: 2 }, now: 0 }).exportState(5000), { elapsedMs: 5000 });
});

test('exportState elapsedMs never goes down when a pause shifts startTime (rite screen, S7a m9)', () => {
    const c = new GameClock({ now: 0 });
    assert.equal(c.exportState(10_000).elapsedMs, 10_000);
    c.startTime += 8_000; // shiftTimers after an 8 s pause; the save made during the pause read 10 s
    assert.equal(c.exportState(12_000).elapsedMs, 10_000, 'a later save reads 4 s of play, but the saved value holds');
    assert.equal(c.exportState(30_000).elapsedMs, 22_000, 'and it rises again once play passes it');
});

// E5 (m05): a relative anchor, "+20m", resolves when its condition first holds
const REL = { start: 'Wed 16:30', rate: 2.5, anchors: [{ condition: 'globalVars.esc === true', time: '+20m' }] };

test('a relative anchor lands n game minutes after the moment its condition first holds', () => {
    let esc = false;
    const holds = (c) => c === 'globalVars.esc === true' && esc;
    const c = new GameClock({ config: REL, now: 0 });
    assert.equal(c.anchors.length, 1, 'a "+20m" time parses');
    assert.equal(c.checkAnchors(holds, 36 * MIN), false, 'condition false: no jump');
    assert.equal(c.formatClock(36 * MIN), '18:00');
    esc = true;
    assert.equal(c.checkAnchors(holds, 36 * MIN), true);
    assert.equal(c.formatClock(36 * MIN), '18:20', 'about 18:00 becomes about 18:20, not an hour on');
    assert.equal(c.formatClock(36 * MIN + 60_000), '18:22', 'the rate carries on from the new time');
    assert.equal(c.formatClock(10 * MIN), '16:55', 'earlier times keep what they had');
});

test('a relative anchor resolves at the moment it fires, whenever that is', () => {
    const early = new GameClock({ config: REL, now: 0 });
    early.checkAnchors(() => true, 4 * MIN);
    assert.equal(early.formatClock(4 * MIN), '17:00');
    const late = new GameClock({ config: REL, now: 0 });
    late.checkAnchors(() => true, 60 * MIN);
    assert.equal(late.formatClock(60 * MIN), '19:20');
});

test('a relative anchor only moves the clock forward and fires once', () => {
    const c = new GameClock({ config: REL, now: 0 });
    assert.equal(c.checkAnchors(() => true, 36 * MIN), true);
    const after = c.formatClock(40 * MIN);
    assert.equal(c.checkAnchors(() => true, 40 * MIN), false, 'not applied a second time');
    assert.equal(c.formatClock(40 * MIN), after);
    const zero = new GameClock({ config: { start: 'Wed 16:30', anchors: [{ condition: 'globalVars.a', time: '+0m' }] }, now: 0 });
    assert.equal(zero.checkAnchors(() => true, MIN), false, '+0m never moves it and never goes back');
    assert.equal(zero.formatClock(MIN), '16:31');
});

test('a relative anchor is saved, restored and not re-applied after a reload', () => {
    const before = new GameClock({ config: REL, now: 0 });
    before.checkAnchors(() => true, 36 * MIN);
    const saved = JSON.parse(JSON.stringify(before.exportState(50 * MIN)));
    assert.deepEqual(saved.anchors, { 0: { atMs: 36 * MIN, gameSec: 18 * 3600 + 20 * 60 } });
    const after = new GameClock({ config: REL, saved, now: 1e9 });
    assert.equal(after.formatClock(36 * MIN), '18:20', 'the value survives the reload');
    assert.equal(after.checkAnchors(() => true, 1e9 + 50 * MIN), false, 'the condition still holds, but it is not applied again');
    assert.equal(after.formatClock(36 * MIN), '18:20');
});

test('relative and absolute anchors keep their indices side by side; absolute ones past are ignored', () => {
    const cfg = { start: 'Wed 16:30', rate: 2.5, anchors: [
        { condition: 'globalVars.a', time: '17:00' },
        { condition: 'globalVars.b', time: '+10m' },
        { condition: 'globalVars.c', time: 'nonsense' }] };
    const c = new GameClock({ config: cfg, now: 0 });
    assert.deepEqual(c.anchors.map(a => a.index), [0, 1], 'an unparseable time is dropped without moving the others');
    c.checkAnchors((x) => x === 'globalVars.b', 36 * MIN);
    assert.equal(c.formatClock(36 * MIN), '18:10');
    assert.equal(c.reached.has(1), true);
    // The absolute 17:00 anchor now fires with the clock already past it: no jump back
    assert.equal(c.checkAnchors((x) => x === 'globalVars.a', 37 * MIN), false);
    assert.equal(c.formatClock(37 * MIN), '18:12');
});
