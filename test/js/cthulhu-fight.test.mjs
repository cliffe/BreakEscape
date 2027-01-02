// The Cthulhu fight controller (systems/cthulhu-fight.js) on a fake clock: hits only when low (or started while he
// sinks), what a miss costs, the free first slam, four slams knock out, rams kept over a knock-out and a reload, the
// rise once, reduced motion, each lamp's help, and the pure maths. The view, UI, globals and health are fakes.
// Run: node test/js/cthulhu-fight.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    FIGHT_DEFAULTS, LOST_DEFAULTS, LOST_HUD_HOLD_MS, STATES as S, resolveFightConfig, createCthulhuFight, ramHits, highMsFor, slamWarnTimes,
    underShadow, slamOutcome, recoilLookUp, lampHelps, sideOf, isCovered, placeHeldPlayer, playerSolids, defaultEnv,
} from '../../public/break_escape/js/systems/cthulhu-fight.js';
import { BEAT3, SCENERY } from '../../public/break_escape/js/systems/cthulhu-scenery.js';
import { createFightUi } from '../../public/break_escape/js/systems/cthulhu-fight-ui.js';

console.warn = () => {};

const ROOM = 'run_deck';
const WHEEL = { x: 256, y: 244 };

function world({ globals = {}, story = false, reduced = false, onScreen = true, raw = {}, respawned = false } = {}) {
    let cover = null;
    let byKey = false;
    let here = ROOM;
    let now = 1000;
    const g = { v_turned: true, ...globals };
    const calls = { damage: [], knock: [], hold: [], emit: [], callout: [], cam: [], shake: [], view: [], button: [], combatHidden: [] };
    const handlers = {};
    const player = { x: WHEEL.x, y: WHEEL.y };
    let hp = 100;
    let ko = false;
    const cfg = resolveFightConfig({
        room: ROOM,
        callouts: {
            miss: { speaker: 'Captain', text: 'Too high! Bring her round!' }, sonar: { speaker: 'Bell', text: "He's going down!" },
            lookout_port: 'Port rail!', lookout_starboard: 'Starboard rail!', foghorn: 'Horn!', hit1: 'One!', hit2: 'Two!', hit3: 'Three!',
            respawn: 'Wheel again!'
        },
        ...raw
    });
    const env = {
        now: () => now,
        covered: () => cover,
        byKey: () => byKey,
        room: () => here,
        roomInfo: () => ({ x: 0, y: 0, w: 512 }),
        player: () => player,
        readGlobal: (n) => g[n],
        writeGlobal: (n, v) => { g[n] = v; },
        on: (ev, cb) => { handlers[ev] = cb; },
        off: (ev) => { delete handlers[ev]; },
        emit: (ev, data) => calls.emit.push([ev, data]),
        hp: () => hp,
        maxHP: () => 100,
        isKO: () => ko,
        damage: (a) => { calls.damage.push(a); hp = Math.max(0, hp - a); if (hp === 0) ko = true; },
        knockback: (x, y) => calls.knock.push([x, y]),
        hold: (on) => calls.hold.push(on),
        story: () => story,
        reducedMotion: () => reduced,
        respawned: () => respawned,
        playSound: () => {},
        shake: (s, ms) => calls.shake.push([s, ms]),
        setCameraOffset: (x, y) => calls.cam.push(y),
        viewMetrics: () => ({ viewH: 390, hudPx: 80 }),
        onScreen: () => onScreen,
        ui: {
            showButton: (b) => calls.button.push(b), hideButton: () => {}, callout: (l) => calls.callout.push(l.text),
            hideCombatButtons: (on) => calls.combatHidden.push(on), riseOverlay: () => {}
        },
        view: new Proxy({}, { get: (_, k) => (...a) => calls.view.push([k, ...a]) })
    };
    const fight = createCthulhuFight(cfg, env);
    const w = {
        fight, g, calls, player, handlers, cfg,
        get now() { return now; },
        cover: (c) => { cover = c; }, room: (id) => { here = id; }, keys: (v) => { byKey = v; }, jump: (ms) => { now += ms; },
        hp: () => hp, setHP: (v) => { hp = v; ko = v <= 0; }, revive: () => { ko = false; hp = 100; },
        /** Advance the clock in 50 ms ticks. */
        run(ms) { const end = now + ms; while (now < end) { now = Math.min(end, now + 50); fight.tick(); } },
        until(state, max = 60000) { const end = now + max; while (fight.state() !== state && now < end) { now += 50; fight.tick(); } assert.equal(fight.state(), state, `reached ${state}`); },
        wheel() { return handlers[cfg.wheelEvent](); }
    };
    return w;
}

/** A fight on the deck (rise already seen), at the wheel, waiting in the first high. */
function onDeck(opts = {}) {
    const w = world({ ...opts, globals: { v_rise_seen: true, ...(opts.globals || {}) } });
    w.fight.tick();
    w.until(S.HIGH);
    assert.equal(w.wheel(), true);
    return w;
}

// ---- pure maths ---------------------------------------------------------------------------------------------------

test('config: no room, nothing; defaults and overrides', () => {
    assert.equal(resolveFightConfig({}), null);
    assert.equal(resolveFightConfig(null), null);
    const c = resolveFightConfig({ room: 'r', ms: { low: 5000, highAfterHit: [1, 2], bogus: 4 }, heights: { low: 200 } });
    assert.equal(c.ms.low, 5000);
    assert.deepEqual(c.ms.highAfterHit, [1, 2]);
    assert.equal(c.ms.bogus, undefined);
    assert.equal(c.heights.low, 200);
    assert.equal(c.heights.high, FIGHT_DEFAULTS.heights.high);
    assert.equal(c.rams, 3);
});

test('ram rule: a hit only when started once he began to sink, or landing while low', () => {
    assert.equal(ramHits(S.HIGH, S.LOW), true);
    assert.equal(ramHits(S.SINKING, S.LOW), true);
    assert.equal(ramHits(S.SINKING, S.SINKING), true);
    assert.equal(ramHits(S.LOW, S.RISING), true);
    assert.equal(ramHits(S.HIGH, S.HIGH), false);
    assert.equal(ramHits(S.HIGH, S.SINKING), false);
    assert.equal(ramHits(S.RISING, S.HIGH), false);
    assert.equal(ramHits(S.RECOIL, S.HIGH), false);
});

test('high lasts: 10 s first, 8 s, then 6.5 and 5 after hits', () => {
    const ms = FIGHT_DEFAULTS.ms;
    assert.equal(highMsFor(ms, 0, true), 10000);
    assert.equal(highMsFor(ms, 1, true), 10000);
    assert.equal(highMsFor(ms, 0, false), 8000);
    assert.equal(highMsFor(ms, 1, false), 6500);
    assert.equal(highMsFor(ms, 2, false), 5000);
});

test('slam warnings: at 1, 3, 5 s in a 6 s window; three at most in 8 s', () => {
    assert.deepEqual(slamWarnTimes(FIGHT_DEFAULTS.ms, 6000, 3), [1000, 3000, 5000]);
    assert.deepEqual(slamWarnTimes(FIGHT_DEFAULTS.ms, 8000, 3), [1000, 3000, 5000]);
});

test('shadow, side, camera offset, recoil look-up, lamps', () => {
    assert.equal(underShadow(100, 100, 132, 100, 64), true);
    assert.equal(underShadow(100, 100, 133, 100, 64), false);
    assert.equal(sideOf(100, 512), 'port');
    assert.equal(sideOf(400, 512), 'starboard');
    // 844x390: 390 - 80 - 18 - 6 - 195 = 91
    assert.equal(recoilLookUp(0, 3000, 60, 600), 0);
    assert.equal(recoilLookUp(1500, 3000, 60, 600), 60);
    assert.equal(recoilLookUp(3000, 3000, 60, 600), 0);
    assert.ok(recoilLookUp(300, 3000, 60, 600) > 0 && recoilLookUp(300, 3000, 60, 600) < 60);
    const h = lampHelps((n) => ({ v_lamp_sonar: 'green', v_lamp_engine: 'red' }[n]), FIGHT_DEFAULTS.lamps, 'green');
    assert.deepEqual(h, { sonar: true, lookout: false, engine: false, wheel: false, radio: false });
});

test('slam outcome: horn, free shove, hurt, knock-out on the fourth; Story softer', () => {
    const slam = FIGHT_DEFAULTS.slam;
    const base = { landedBefore: 0, freeUsed: false, hornReady: false, story: false, hp: 100, maxHP: 100, slam };
    assert.equal(slamOutcome({ ...base, hornReady: true }).kind, 'horn');
    assert.deepEqual(slamOutcome(base), { kind: 'shove', damage: 0 });
    assert.deepEqual(slamOutcome({ ...base, freeUsed: true, landedBefore: 1 }), { kind: 'hurt', damage: 25 });
    assert.deepEqual(slamOutcome({ ...base, freeUsed: true, landedBefore: 3, hp: 50 }), { kind: 'ko', damage: 50 });
    assert.deepEqual(slamOutcome({ ...base, freeUsed: true, landedBefore: 3, story: true }), { kind: 'hurt', damage: 13 });
    assert.deepEqual(slamOutcome({ ...base, freeUsed: true, story: true, hp: 5 }), { kind: 'hurt', damage: 4 });
    assert.deepEqual(slamOutcome({ ...base, freeUsed: true, story: true, hp: 1 }), { kind: 'hurt', damage: 0 });
    assert.equal(slamOutcome({ ...base, freeUsed: true, story: true, maxHP: 200 }).damage, 25);
});

// ---- the fight ----------------------------------------------------------------------------------------------------

test('nothing happens before the turn', () => {
    const w = world({ globals: { v_turned: false } });
    w.run(5000);
    assert.equal(w.fight.state(), S.IDLE);
    assert.equal(w.calls.view.length, 0);
});

test('the rise plays once, sets v_rise_seen when it starts, holds the player, a tap skips it', () => {
    const w = world();
    w.fight.tick();
    assert.equal(w.fight.state(), S.RISE);
    assert.equal(w.g.v_rise_seen, true);
    assert.equal(w.calls.hold.at(-1), true);
    assert.equal(w.wheel(), false, 'no wheel during the rise');
    w.run(3000);
    assert.equal(w.fight.onTap(), true);
    assert.equal(w.fight.state(), S.FLAT);
    assert.equal(w.calls.hold.at(-1), false);
    // a second fight on the same globals (a reload) starts on the deck
    const w2 = world({ globals: { v_rise_seen: true } });
    w2.fight.tick();
    assert.equal(w2.fight.state(), S.FLAT);
});

test('the rise ends by itself after 12 s; then the normal 8 s high', () => {
    const w = world();
    w.fight.tick();
    w.run(12000);
    assert.equal(w.fight.state(), S.FLAT);
    w.until(S.HIGH);
    const at = w.now;
    w.until(S.SINKING);
    assert.ok(Math.abs(w.now - at - 8000) <= 50);
});

test('a ram started while he is high misses: captain calls it, coming about, he is drawn low', () => {
    const w = onDeck();
    assert.equal(w.fight.onFullAhead(), true);
    assert.equal(w.calls.hold.at(-1), true);
    w.run(2050);
    assert.equal(w.fight.rams(), 0);
    assert.ok(w.calls.callout.includes('Too high! Bring her round!'));
    assert.equal(w.fight.state(), S.SINKING);
    assert.equal(w.calls.hold.at(-1), false);
    assert.equal(w.fight.onFullAhead(), false, 'greyed while coming about');
    assert.equal(w.calls.button.at(-1).label, 'Coming about');
    assert.equal(w.calls.button.at(-1).enabled, false);
    w.run(7000);
    assert.equal(w.calls.button.at(-1).label, 'Full ahead');
    assert.equal(w.g.v_rams, undefined);
});

test('a ram started as he sinks lands as he arrives: a hit, recoil, held, no strikes', () => {
    const w = onDeck();
    w.until(S.SINKING);
    w.run(100);
    assert.equal(w.fight.onFullAhead(), true);
    w.run(2000);
    assert.equal(w.fight.rams(), 1);
    assert.equal(w.g.v_rams, 1);
    assert.equal(w.fight.state(), S.RECOIL);
    assert.equal(w.calls.hold.at(-1), true, 'held at the wheel through the recoil');
    assert.equal(w.fight.slams().length, 0);
    const before = w.calls.damage.length;
    w.until(S.HIGH);
    assert.equal(w.calls.hold.at(-1), false);
    assert.equal(w.calls.damage.length, before);
    assert.ok(w.calls.view.some(([k, n]) => k === 'damage' && n === 1));
});

test('a ram started while he is low hits; he cannot be rammed while rising', () => {
    const w = onDeck();
    w.until(S.LOW);
    w.fight.onFullAhead();
    w.run(2000);
    assert.equal(w.fight.rams(), 1);
    const w2 = onDeck();
    w2.until(S.RISING);
    assert.equal(w2.fight.onFullAhead(), false);
    w2.run(50);
    assert.equal(w2.calls.button.at(-1).enabled, false, 'greyed while rising');
    w2.run(1950);
    assert.equal(w2.fight.rams(), 0);
});

test('a run-up started as he sinks throws off the slams already telegraphed', () => {
    const w = onDeck();
    w.until(S.LOW);
    w.run(1100);
    assert.equal(w.fight.slams().length, 1);
    w.fight.onFullAhead();
    assert.equal(w.fight.slams().length, 0);
    assert.ok(w.calls.view.some(([k]) => k === 'slamCancel'));
});

test('first landed slam is free, then a quarter, the fourth knocks out', () => {
    const w = onDeck();
    w.until(S.LOW);
    w.run(2600);   // first slam lands at 2.5 s on the spot the player stands on
    assert.deepEqual(w.calls.damage, []);
    assert.equal(w.calls.knock.length, 1, 'shoved');
    w.player.x = WHEEL.x; w.player.y = WHEEL.y;   // stand still under the next
    w.run(2000);
    assert.deepEqual(w.calls.damage, [25]);
    w.run(2000);
    assert.deepEqual(w.calls.damage, [25, 25]);
    w.until(S.LOW);
    w.run(2600);
    assert.deepEqual(w.calls.damage, [25, 25, 50]);
    w.fight.tick();
    assert.equal(w.fight.state(), S.KO);
});

test('a dodged slam does nothing', () => {
    const w = onDeck();
    w.until(S.LOW);
    w.run(1100);
    w.player.x += 80;
    w.run(1600);
    assert.equal(w.calls.knock.length, 0);
    assert.equal(w.calls.damage.length, 0);
});

test('rams are kept over a knock-out and a reload; no rise again; long first high', () => {
    const w = onDeck();
    w.until(S.SINKING);
    w.fight.onFullAhead();
    w.run(2050);
    assert.equal(w.fight.rams(), 1);
    w.setHP(0);
    w.fight.tick();
    assert.equal(w.fight.state(), S.KO);
    w.revive();
    w.fight.tick();
    assert.equal(w.fight.state(), S.FLAT);
    assert.equal(w.fight.rams(), 1);
    w.until(S.HIGH);
    const at = w.now;
    w.until(S.SINKING);
    assert.ok(Math.abs(w.now - at - 10000) <= 50, '10 s high after a respawn');
    // reload: a new controller on the same globals
    const r = world({ globals: { ...w.g } });
    r.fight.tick();
    assert.equal(r.fight.state(), S.FLAT);
    assert.equal(r.fight.rams(), 1);
    assert.ok(r.calls.view.some(([k, n]) => k === 'damage' && n === 1), 'damage shows after reload');
});

test('respawn callout: after a knock-out in the page, and once on a Respawn load; not on a plain load or the first start', () => {
    const w = onDeck();
    assert.ok(!w.calls.callout.includes('Wheel again!'), 'not at the first start');
    w.setHP(0);
    w.fight.tick();
    assert.ok(!w.calls.callout.includes('Wheel again!'), 'not while knocked out');
    w.revive();
    w.fight.tick();
    assert.equal(w.calls.callout.filter((t) => t === 'Wheel again!').length, 1);
    const r = world({ globals: { ...w.g }, respawned: true });
    r.fight.tick();
    assert.equal(r.fight.state(), S.FLAT);
    assert.equal(r.calls.callout.filter((t) => t === 'Wheel again!').length, 1, 'said on the Respawn load');
    r.room('open_deck'); r.fight.tick(); r.room(ROOM); r.fight.tick();
    assert.equal(r.calls.callout.filter((t) => t === 'Wheel again!').length, 1, 'once per load, not on coming back');
    const p = world({ globals: { ...w.g } });
    p.fight.tick();
    assert.ok(!p.calls.callout.includes('Wheel again!'), 'a plain reload says nothing');
    const e = world({ globals: { ...w.g, v_rams: 3 }, respawned: true });
    e.fight.tick();
    assert.equal(e.fight.state(), S.ENDING);
    assert.ok(!e.calls.callout.includes('Wheel again!'), 'all rams in: the ending, no order');
});

test('a run-up cut short by a knock-out counts no ram', () => {
    const w = onDeck();
    w.until(S.SINKING);
    w.fight.onFullAhead();
    w.run(500);
    w.setHP(0);
    w.run(2000);
    assert.equal(w.fight.rams(), 0);
    assert.equal(w.g.v_rams, undefined);
});

test('three hits: ending beats, v_cthulhu_down at its end, the end event once; a later reload shows the calm sea at once', () => {
    const w = onDeck();
    for (let i = 0; i < 3; i++) {
        w.until(S.SINKING);
        w.fight.onFullAhead();
        w.run(2050);
    }
    assert.equal(w.fight.rams(), 3);
    assert.equal(w.fight.state(), S.ENDING);
    assert.notEqual(w.g.v_cthulhu_down, true, 'not down until the ending has played');
    w.run(11500);   // the ending: 2.5 + 3 + 5 s
    assert.equal(w.g.v_cthulhu_down, true);
    assert.equal(w.fight.state(), S.DOWN);
    assert.deepEqual(w.calls.emit.map(([e]) => e), ['cthulhu_down']);
    assert.deepEqual(w.calls.view.filter(([k]) => k === 'beat').map(([, n]) => n).slice(0, 3), [1, 2, 3]);
    assert.equal(w.calls.combatHidden.at(-1), false, 'Block and Punch back');
    const r = world({ globals: { ...w.g } });
    r.fight.tick();
    assert.equal(r.fight.state(), S.DOWN);
    assert.equal(r.calls.emit.length, 0, 'the end event is not sent again on a reload');
    assert.deepEqual(r.calls.view.filter(([k]) => k === 'beat').map(([, n]) => n), [4], 'calm at once: no replay');
});

test('a reload once he is down shows the calm view on the first tick, even behind the brief, and never sends the end event', () => {
    const r = world({ globals: { v_rams: 3, v_cthulhu_down: true } });
    r.cover('brief');
    r.fight.tick();
    assert.equal(r.fight.state(), S.DOWN);
    assert.deepEqual(r.calls.view.filter(([k]) => k === 'setVisible').map(([, v]) => v), [true], 'shown at once, not after the grace');
    assert.deepEqual(r.calls.view.filter(([k]) => k === 'beat').map(([, n]) => n), [4]);
    r.cover(null);
    r.run(3000);
    assert.equal(r.calls.emit.length, 0);
    assert.deepEqual(r.calls.view.filter(([k]) => k === 'beat').map(([, n]) => n), [4], 'no replay later either');
});

test('a reload after the third ram but before the ending finished plays the ending again from beat 1', () => {
    const w = onDeck();
    for (let i = 0; i < 3; i++) { w.until(S.SINKING); w.fight.onFullAhead(); w.run(2050); }
    assert.equal(w.fight.state(), S.ENDING);
    const r = world({ globals: { ...w.g } });
    r.fight.tick();
    assert.equal(r.fight.state(), S.ENDING);
    assert.deepEqual(r.calls.view.filter(([k]) => k === 'beat').map(([, n]) => n), [1]);
    r.run(11500);
    assert.equal(r.fight.state(), S.DOWN);
    assert.deepEqual([...new Set(r.calls.view.filter(([k]) => k === 'beat').map(([, n]) => n))], [1, 2, 3]);
    assert.equal(r.g.v_cthulhu_down, true);
    assert.equal(r.calls.emit.length, 1);
});

test('a knock-out during the ending: on revival the ending plays, never a new cycle', () => {
    const w = onDeck();
    for (let i = 0; i < 3; i++) { w.until(S.SINKING); w.fight.onFullAhead(); w.run(2050); }
    assert.equal(w.fight.state(), S.ENDING);
    w.setHP(0);
    w.fight.tick();
    assert.equal(w.fight.state(), S.KO);
    w.revive();
    w.fight.tick();
    assert.equal(w.fight.state(), S.ENDING, 'no new cycle after the third ram');
    assert.equal(w.fight.rams(), 3);
    w.run(11500);
    assert.equal(w.fight.state(), S.DOWN);
    assert.equal(w.g.v_cthulhu_down, true);
    assert.deepEqual(w.calls.emit.map(([e]) => e), ['cthulhu_down']);
});

test('ending callouts: fog at beat 2, re-forming at beat 3, shut at BEAT3.shut; each once; silent when absent', () => {
    const lines = { ending_mist: 'Fog back.', ending_reform: 'Coming together.', ending_shut: 'Shut.' };
    const w = world({ globals: { v_rise_seen: true, v_rams: 3 }, raw: { callouts: lines } });
    w.fight.tick();
    assert.equal(w.fight.state(), S.ENDING);
    const said = () => w.calls.callout.filter((t) => Object.values(lines).includes(t));
    w.run(2400);
    assert.deepEqual(said(), []);
    w.run(200);   // beat 2 (2.5 s)
    assert.deepEqual(said(), ['Fog back.']);
    w.run(3000);  // beat 3 starts
    assert.deepEqual(said(), ['Fog back.', 'Coming together.']);
    w.run(BEAT3.shut - 200);
    assert.deepEqual(said().length, 2, 'not before the shut');
    w.run(300);
    assert.deepEqual(said(), ['Fog back.', 'Coming together.', 'Shut.']);
    w.run(4000);
    assert.equal(w.fight.state(), S.DOWN);
    assert.equal(said().length, 3, 'each once');
    const q = world({ globals: { v_rise_seen: true, v_rams: 3 }, raw: { callouts: {} } });
    q.fight.tick(); q.run(11500);
    assert.deepEqual(q.calls.callout, [], 'silent without the keys');
});

test('Block and Punch hidden from the turn', () => {
    const w = onDeck();
    assert.equal(w.calls.combatHidden.at(-1), true);
});

test('the button shows only at the wheel and walking away leaves it', () => {
    const w = onDeck();
    w.run(100);
    assert.equal(w.fight.atWheel(), true);
    w.player.x += 100;
    w.run(100);
    assert.equal(w.fight.atWheel(), false);
    assert.equal(w.fight.onFullAhead(), false);
});

test('camera: the controller never sets the follow offset (the view owns it); no shake under reduced motion', () => {
    const w = onDeck();
    w.until(S.SINKING);
    w.fight.onFullAhead();
    w.run(2000);
    w.run(1500);
    assert.deepEqual(w.calls.cam, []);
    const r = onDeck({ reduced: true });
    r.until(S.SINKING);
    r.fight.onFullAhead();
    r.run(3500);
    assert.deepEqual(r.calls.cam, []);
    assert.equal(r.calls.shake.length, 0, 'no shake under reduced motion');
    assert.ok(w.calls.shake.length > 0);
});

// ---- lamps ----------------------------------------------------------------------------------------------------------

test('sonar green: "going down" 1 s before the sinking; dark: nothing', () => {
    const w = onDeck({ globals: { v_lamp_sonar: 'green' } });
    w.until(S.SINKING);
    assert.ok(w.calls.callout.includes("He's going down!"));
    const d = onDeck({ globals: { v_lamp_sonar: 'flicker' } });
    d.until(S.SINKING);
    assert.ok(!d.calls.callout.includes("He's going down!"));
});

test('sonar call comes 1 s early', () => {
    const w = onDeck({ globals: { v_lamp_sonar: 'green' } });
    w.until(S.SINKING);
    w.until(S.HIGH);   // second cycle
    const start = w.now;
    let calledAt = null;
    while (w.fight.state() === S.HIGH) { w.run(50); if (calledAt === null && w.calls.callout.filter((t) => t === "He's going down!").length === 2) calledAt = w.now; }
    assert.ok(calledAt !== null);
    assert.ok(Math.abs((w.now - calledAt) - 1000) <= 100);
    assert.ok(calledAt > start);
});

/** A fight waiting for this cycle's sonar call (the first high), then `after` ms past it. */
function atSonarCall(globals, after) {
    const w = onDeck({ globals: { v_lamp_sonar: 'green', ...globals } });
    const said = () => w.calls.callout.filter((t) => t === "He's going down!").length;
    while (said() === 0) w.run(50);
    w.run(after);
    return w;
}

test('obeying the sonar call always hits: 0, 500 and 999 ms after it, both run-ups', () => {
    for (const engine of [false, true]) {
        for (const after of [0, 500, 999]) {
            const w = atSonarCall(engine ? { v_lamp_engine: 'green' } : {}, after);
            assert.equal(w.fight.state(), S.HIGH, `still high ${after} ms after the call`);
            assert.equal(w.fight.onFullAhead(), true);
            w.run(engine ? 1550 : 2050);
            assert.equal(w.fight.rams(), 0, 'not low yet: the impact waits');
            assert.equal(w.calls.hold.at(-1), true, 'held through the wait');
            w.until(S.LOW, 5000);
            w.run(50);
            assert.equal(w.fight.rams(), 1, `hit (engine ${engine}, ${after} ms)`);
            assert.ok(!w.fight.log().some((e) => e.what === 'miss'));
            assert.ok(!w.fight.log().some((e) => e.what === 'warn'), 'no slam warned while the ram waits');
        }
    }
});

test('a ram before the sonar call still misses; with no sonar help a ram from high misses', () => {
    const w = onDeck({ globals: { v_lamp_sonar: 'green' } });
    w.run(5000);   // 10 s first high: well before the call
    assert.equal(w.calls.callout.filter((t) => t === "He's going down!").length, 0);
    assert.equal(w.fight.onFullAhead(), true);
    w.run(2050);
    assert.equal(w.fight.rams(), 0);
    assert.ok(w.fight.log().some((e) => e.what === 'miss'));
    // No sonar help: the same moment (under a second before the sinking) is judged as before, a miss.
    const d = onDeck();
    const highAt = d.fight.log().filter((e) => e.what === 'state' && e.state === S.HIGH).at(-1).t;
    while (d.fight.now() - highAt < FIGHT_DEFAULTS.ms.highFirst - 500) d.run(50);
    assert.equal(d.fight.state(), S.HIGH);
    assert.equal(d.fight.onFullAhead(), true);
    d.run(2050);
    assert.equal(d.fight.rams(), 0);
    assert.ok(d.fight.log().some((e) => e.what === 'miss'), 'no call, no cue: a miss');
});

test('the sonar cue is per cycle: a ram in the next high before its call misses', () => {
    const w = onDeck({ globals: { v_lamp_sonar: 'green' } });
    w.until(S.SINKING);
    w.until(S.HIGH);   // second cycle: last cycle's call must not count
    assert.equal(w.fight.onFullAhead(), true);
    w.run(2050);
    assert.ok(w.fight.log().some((e) => e.what === 'miss'));
    assert.equal(w.fight.rams(), 0);
});

test('engine green: 1.5 s run-up', () => {
    const w = onDeck({ globals: { v_lamp_engine: 'green' } });
    w.until(S.SINKING);
    w.fight.onFullAhead();
    w.run(1550);
    assert.equal(w.fight.rams(), 0, 'run up, but he is not low yet: the impact waits');
    assert.equal(w.calls.hold.at(-1), true);
    w.until(S.LOW);
    w.run(50);
    assert.equal(w.fight.rams(), 1);
});

test('wheel green: coming about 4 s', () => {
    const w = onDeck({ globals: { v_lamp_wheel: 'green' } });
    w.fight.onFullAhead();
    w.run(2050);
    w.run(3900);
    assert.equal(w.fight.onFullAhead(), false);
    w.run(150);
    assert.equal(w.calls.button.at(-1).label, 'Full ahead');
});

test('lookout green: side call only for an off-screen slam', () => {
    const off = onDeck({ globals: { v_lamp_lookout: 'green' }, onScreen: false });
    off.player.x = 100;
    off.until(S.LOW);
    off.run(1100);
    assert.ok(off.calls.callout.includes('Port rail!'));
    const on = onDeck({ globals: { v_lamp_lookout: 'green' }, onScreen: true });
    on.until(S.LOW);
    on.run(1100);
    assert.ok(!on.calls.callout.some((t) => t.endsWith('rail!')));
    const dark = onDeck({ onScreen: false });
    dark.until(S.LOW);
    dark.run(1100);
    assert.ok(!dark.calls.callout.some((t) => t.endsWith('rail!')));
});

test('radio green: the horn drives back the first landing slam, once', () => {
    const w = onDeck({ globals: { v_lamp_radio: 'green' } });
    w.until(S.LOW);
    w.run(2600);
    assert.ok(w.calls.callout.includes('Horn!'));
    assert.equal(w.calls.knock.length, 0);
    w.run(2000);
    assert.equal(w.calls.knock.length, 1, 'the next one is the free shove');
    assert.deepEqual(w.calls.damage, []);
});

test('Story: 8 s low window', () => {
    const w = onDeck({ story: true });
    w.until(S.LOW);
    const at = w.now;
    w.until(S.RISING);
    assert.ok(Math.abs(w.now - at - 8000) <= 50);
});

test('leaving the room suspends it and hides the view; coming back resumes on the deck', () => {
    let room = ROOM;
    const w = world();
    const calls = [];
    const g = { v_turned: true, v_rise_seen: true };
    let now = 0;
    const c = createCthulhuFight(w.cfg, {
        now: () => now, room: () => room, roomInfo: () => null, player: () => ({ x: 0, y: 0 }), readGlobal: (n) => g[n],
        writeGlobal: (n, v) => { g[n] = v; }, on() {}, off() {}, emit() {}, isKO: () => false, hold() {}, story: () => false,
        reducedMotion: () => false, setCameraOffset: () => calls.push('cam'),
        ui: null, view: { setVisible: (v) => calls.push(v) }
    });
    c.tick();
    now += 50; c.tick();
    assert.equal(calls.at(-1), true);
    room = 'elsewhere';
    now += 50; c.tick();
    assert.equal(c.state(), S.IDLE);
    assert.equal(calls.at(-1), false);
    assert.ok(!calls.includes('cam'));
    room = ROOM;
    now += 50; c.tick();
    assert.equal(c.state(), S.FLAT);
});

// ---- covers, keyboard, teardown -----------------------------------------------------------------------------------

test('a cover in any phase stops the fight; 1 s of grace after it; nothing lands', () => {
    for (const phase of [S.HIGH, S.SINKING, S.LOW, S.RISING]) {
        const w = onDeck();
        w.until(phase);
        if (phase === S.LOW) w.run(1100);
        const t = w.fight.now();
        const hits = [w.calls.damage.length, w.calls.knock.length];
        w.cover('minigame');
        w.run(30000);
        assert.equal(w.fight.state(), phase);
        assert.equal(w.fight.now(), t, 'no fight time behind a cover');
        assert.equal(w.fight.slams().length, 0, 'warned slams called off');
        assert.equal(w.fight.onFullAhead(), false);
        w.cover(null);
        w.run(900);
        assert.equal(w.fight.now(), t, 'grace');
        w.run(300);
        assert.ok(w.fight.now() > t);
        assert.deepEqual([w.calls.damage.length, w.calls.knock.length], hits);
    }
});

test('covered from the load: no rise, no end event, until it is gone', () => {
    const w = world();
    w.cover('minigame');
    w.run(40000);
    assert.equal(w.fight.state(), S.IDLE);
    assert.equal(w.g.v_rise_seen, undefined);
    w.cover(null);
    w.run(900);
    assert.equal(w.fight.state(), S.IDLE);
    w.run(200);
    assert.equal(w.fight.state(), S.RISE);
    const done = world({ globals: { v_rams: 3, v_cthulhu_down: true } });
    done.cover('brief');
    done.run(5000);
    assert.equal(done.calls.emit.length, 0);
});

test('a paused scene (a jump in the clock) counts as a cover', () => {
    const w = onDeck();
    w.until(S.LOW);
    w.run(1100);
    const t = w.fight.now();
    w.jump(60000);
    w.run(50);
    assert.equal(w.fight.now(), t);
    assert.equal(w.fight.slams().length, 0);
    assert.equal(w.fight.state(), S.LOW);
});

test('a run-up and the ending beats wait under a cover', () => {
    const w = onDeck();
    w.until(S.LOW);
    w.fight.onFullAhead();
    w.cover('menu');
    w.run(10000);
    assert.equal(w.fight.rams(), 0);
    w.cover(null);
    w.run(3100);
    assert.equal(w.fight.rams(), 1);
});

test('isCovered lists every cover; the rise layer is not one', () => {
    const doc = ({ hidden = false, match = '', ring = null } = {}) => ({
        hidden, getElementById: () => null,
        querySelector: (sel) => (match && sel.includes(match) ? {} : null),
        querySelectorAll: () => (ring ? [ring] : [])
    });
    assert.equal(isCovered({}, doc()), null);
    assert.equal(isCovered({ MinigameFramework: { currentMinigame: {} } }, doc()), 'minigame');
    assert.equal(isCovered({ MinigameFramework: { currentMinigame: { _ending: true } } }, doc()), null);
    for (const k of ['missionBriefPending', 'breakEscapeSessionOverlayShowing', 'gameMenuOpen']) assert.ok(isCovered({ [k]: true }, doc()), k);
    assert.equal(isCovered({}, doc({ hidden: true })), 'hidden');
    for (const m of ['.game-menu-overlay', '.title-screen-container', '.game-confirm-overlay', '.tutorial-overlay']) assert.ok(isCovered({}, doc({ match: m })), m);
    assert.equal(isCovered({}, doc({ ring: { id: '', checkVisibility: () => true } })), 'screen');
    assert.equal(isCovered({}, doc({ ring: { id: '', checkVisibility: () => false } })), null);
    assert.equal(isCovered({}, doc({ ring: { id: 'cthulhu-rise-skip', checkVisibility: () => true } })), null);
});

test('Story at low health: slams never knock out', () => {
    const w = onDeck({ story: true });
    w.setHP(20);
    for (let i = 0; i < 4; i++) { w.until(S.LOW); w.run(6500); w.until(S.RISING); }
    assert.ok(w.hp() >= 1);
    assert.notEqual(w.fight.state(), S.KO);
});

test('E at the wheel a second time is Full ahead; a second tap is not', () => {
    const w = onDeck();
    w.until(S.LOW);
    w.wheel();
    w.run(50);
    assert.equal(w.calls.hold.includes(true), false);
    w.keys(true);
    w.wheel();
    assert.equal(w.calls.hold.at(-1), true);
    w.run(2000);
    assert.equal(w.fight.rams(), 1);
});

test('prompts: all hidden in the rise, the wheel only at the end; the button goes at the third hit', () => {
    const wheel = { scenarioData: { triggerOnInteract: [{ type: 'emit_event', event_name: 'cthulhu_wheel' }] } };
    const r = world();
    r.fight.tick();
    assert.equal(r.fight.hidesPrompt({}), true);
    const w = onDeck({ globals: { v_rams: 2 } });
    let hidden = 0;
    w.calls.button.length = 0;
    assert.equal(w.fight.hidesPrompt(wheel), false);
    w.until(S.LOW);
    w.fight.onFullAhead();
    w.run(2050);
    assert.equal(w.fight.state(), S.ENDING);
    assert.equal(w.fight.hidesPrompt(wheel), true);
    assert.equal(w.fight.hidesPrompt({}), false);
});

test('destroy mid-rise and mid-run-up leaves no handler, flag or camera offset', () => {
    for (const mid of ['rise', 'runup']) {
        const w = mid === 'rise' ? world() : onDeck();
        if (mid === 'rise') w.fight.tick();
        else { w.until(S.LOW); w.fight.onFullAhead(); }
        w.run(500);
        w.fight.destroy();
        assert.equal(w.handlers.cthulhu_wheel, undefined);
        assert.equal(w.calls.combatHidden.at(-1), false);
        assert.equal(w.calls.hold.at(-1), false, `${mid}: hold released`);
    }
});

test('leaving the room in the ending, then coming back, replays it and finishes once', () => {
    const w = onDeck();
    for (let i = 0; i < 3; i++) { w.until(S.SINKING); w.fight.onFullAhead(); w.run(2050); }
    assert.equal(w.fight.state(), S.ENDING);
    w.room('elsewhere');
    w.run(200);
    w.room(ROOM);
    w.run(200);
    assert.equal(w.fight.state(), S.ENDING, 'not seen to its end: it plays again from beat 1');
    w.run(11500);
    assert.equal(w.fight.state(), S.DOWN);
    assert.equal(w.calls.emit.length, 1);
    w.room('elsewhere'); w.run(200); w.room(ROOM); w.run(200);
    assert.equal(w.fight.state(), S.DOWN, 'seen: back in the room it stays calm');
    assert.equal(w.calls.emit.length, 1);
});

test('leaving the room in the ending and coming back replays it without saying its lines again', () => {
    const lines = { ending_mist: 'Fog back.', ending_reform: 'Coming together.', ending_shut: 'Shut.' };
    const w = world({ globals: { v_rise_seen: true, v_rams: 3 }, raw: { callouts: lines } });
    w.fight.tick();
    w.run(9000);   // into beat 3, past the shut
    assert.deepEqual(w.calls.callout, ['Fog back.', 'Coming together.', 'Shut.']);
    w.room('elsewhere'); w.run(200); w.room(ROOM); w.run(200);
    assert.equal(w.fight.state(), S.ENDING);
    w.run(11500);
    assert.equal(w.fight.state(), S.DOWN);
    assert.deepEqual(w.calls.callout, ['Fog back.', 'Coming together.', 'Shut.'], 'each once per load');
});

test('ending_shut scales with the length of beat 3', () => {
    const w = world({ globals: { v_rise_seen: true, v_rams: 3 }, raw: { callouts: { ending_shut: 'Shut.' }, ms: { beats: [1000, 1000, 10000] } } });
    w.fight.tick();
    w.run(2000);   // beat 3 starts
    const shut = 10000 * BEAT3.shut / BEAT3.ms;
    w.run(shut - 200);
    assert.deepEqual(w.calls.callout, [], 'not at the unscaled time');
    w.run(300);
    assert.deepEqual(w.calls.callout, ['Shut.']);
});

// ---- the page parts, on a stub document ---------------------------------------------------------------------------

function stubDoc() {
    const nodes = [];
    const make = (tag) => {
        const n = {
            tag, id: '', style: {}, attrs: {}, handlers: {}, disabled: false, textContent: '',
            addEventListener: (ev, cb) => { n.handlers[ev] = cb; },
            setAttribute: (k, v) => { n.attrs[k] = v; },
            appendChild: (c) => { nodes.push(c); },
            remove: () => { const i = nodes.indexOf(n); if (i >= 0) nodes.splice(i, 1); },
        };
        return n;
    };
    const doc = {
        head: make('head'), body: make('body'), createElement: make, createTextNode: (t) => ({ textContent: t }),
        getElementById: (id) => nodes.find((n) => n.id === id) || null,
    };
    return { doc, nodes, byId: doc.getElementById };
}

const ev = (detail) => ({ detail, preventDefault() {}, stopPropagation() {} });

test('Full ahead button: Enter/Space (click detail 0) and a press act once each; greyed does nothing', () => {
    const { doc, byId } = stubDoc();
    let n = 0;
    const ui = createFightUi({ onFullAhead: () => n++, doc });
    ui.showButton({ enabled: true, label: 'Full ahead' });
    const b = byId('cthulhu-full-ahead');
    b.handlers.click(ev(0));
    assert.equal(n, 1, 'keyboard');
    b.handlers.pointerdown(ev(0));
    b.handlers.click(ev(1));
    assert.equal(n, 2, 'a tap counts once');
    ui.showButton({ enabled: false, label: 'Full ahead' });
    b.handlers.click(ev(0));
    b.handlers.pointerdown(ev(0));
    assert.equal(n, 2);
    ui.destroy();
});

test('destroy takes the button, call-out and rise layer off the page and gives Block and Punch back', () => {
    const { doc, byId } = stubDoc();
    globalThis.window = {};
    const ui = createFightUi({ doc, calloutMs: 5 });
    ui.showButton({ enabled: true, label: 'Full ahead' });
    ui.callout({ speaker: 'Captain', text: 'Round!' });
    ui.riseOverlay(true);
    ui.hideCombatButtons(true);
    ui.destroy();
    for (const id of ['cthulhu-full-ahead', 'cthulhu-callout', 'cthulhu-rise-skip']) assert.equal(byId(id), null, id);
    assert.equal(window.__combatButtonsHiddenBy, null);
    delete globalThis.window;
});

test('one bottom offset per layout for the button: the portrait one and the combat strip one', () => {
    const { doc, byId } = stubDoc();
    createFightUi({ doc }).showButton({ enabled: true, label: 'x' });
    const css = byId('cthulhu-fight-style').textContent;
    assert.equal(css.match(/bottom:/g).length, 2);
});

test('a call-out expires on fight time, not real time', () => {
    const { doc, byId } = stubDoc();
    let t = 0;
    const ui = createFightUi({ doc, now: () => t, calloutMs: 100 });
    ui.callout({ text: 'Round!' });
    const line = byId('cthulhu-callout');
    ui.tick();   // the clock is frozen under a menu, however long it stays open
    assert.equal(line.style.display, '');
    t = 99; ui.tick();
    assert.equal(line.style.display, '');
    t = 100; ui.tick();
    assert.equal(line.style.display, 'none');
});

test('a wheel tap in the grace after the captain is kept: the button shows once the cycle starts', () => {
    for (const seen of [true, false]) {
        const w = world({ globals: { v_rise_seen: seen } });
        w.cover('chat');
        w.run(200);
        w.cover(null);
        w.run(200);
        assert.equal(w.fight.state(), S.IDLE);
        assert.equal(w.wheel(), true);
        w.until(S.HIGH);
        w.run(100);
        assert.equal(w.fight.atWheel(), true, `rise seen: ${seen}`);
        assert.equal(w.calls.button.at(-1).enabled, true);
    }
});

test('a kept tap is dropped if the player walks away or leaves the room before the start', () => {
    const graced = () => {
        const w = world({ globals: { v_rise_seen: true } });
        w.cover('chat');
        w.run(100);
        w.cover(null);
        w.run(100);
        assert.equal(w.wheel(), true);
        return w;
    };
    const away = graced();
    away.player.x += away.cfg.wheelLeavePx + 1;
    away.until(S.HIGH);
    assert.equal(away.fight.atWheel(), false);
    assert.equal(away.calls.button.length, 0);
    const left = graced();
    left.room('elsewhere');
    left.run(100);
    left.room(ROOM);
    left.until(S.HIGH);
    assert.equal(left.fight.atWheel(), false);
    assert.equal(left.calls.button.length, 0);
});

test('a wheel tap before the turn is not kept', () => {
    const w = world({ globals: { v_turned: false, v_rise_seen: true } });
    w.fight.tick();
    assert.equal(w.wheel(), false);
    w.g.v_turned = true;
    w.until(S.HIGH);
    assert.equal(w.fight.atWheel(), false);
});

test('leaving the deck takes the call-out down', () => {
    const w = world({ globals: { v_rise_seen: true } });
    let hidden = 0;
    const ui = { showButton() {}, hideButton() {}, callout() {}, hideCombatButtons() {}, riseOverlay() {}, hideCallout: () => { hidden += 1; } };
    let here = ROOM;
    const fight = createCthulhuFight(w.cfg, { now: () => 0, covered: () => null, room: () => here, readGlobal: (n) => w.g[n],
        writeGlobal: () => {}, on: () => {}, off: () => {}, isKO: () => false, hold: () => {}, ui });
    fight.tick();
    assert.equal(hidden, 0);
    here = 'below';
    fight.tick();
    assert.ok(hidden > 0);
});

// ---- the lost ram (cthulhuFight.lost) -------------------------------------------------------------------------------

const LOST_AFTER_RISE = 11000;   // after the rise he is already up (SEA4): up 2 + run-up 2 + recoil 3 + standing 4 s
const LOST_REPLAY = 11000;       // no rise (reload, back in the room): already up (SEA5), up 2 + run-up 2 + recoil 3 + standing 4 s
const SOUNDS = { roar: 'roar', hit: 'hit', groan: 'groan', shriek: 'shriek', slam: 'slam', drip: 'drip', splash: 'splash', masonry: 'masonry' };

function lostWorld({ globals = {}, view = 'proxy', lost = {}, noLost = false, reduced = false, placeOk = true } = {}) {
    let now = 1000;
    let here = ROOM;
    let cover = null;
    const g = { ...globals };
    const calls = { hold: [], emit: [], callout: [], view: [], sound: [], button: [], combatHidden: [], damage: [], knock: [], writes: [], shake: [], cancel: [], sync: [], place: [] };
    const handlers = {};
    const cfg = resolveFightConfig({
        room: ROOM, sounds: SOUNDS, callouts: { hit1: 'One!' },
        ...(noLost ? {} : { lost: { callouts: { run_up: 'She runs!', hit: 'Hit him!', standing: 'He is still up.' }, ...lost } })
    });
    const env = {
        now: () => now, covered: () => cover, byKey: () => false, room: () => here, roomInfo: () => ({ x: 0, y: 0, w: 512 }),
        player: () => ({ x: WHEEL.x, y: WHEEL.y }),
        readGlobal: (n) => g[n], writeGlobal: (n, v) => { g[n] = v; calls.writes.push(n); },
        on: (ev, cb) => { handlers[ev] = cb; }, off: (ev) => { delete handlers[ev]; }, emit: (ev) => calls.emit.push(ev),
        hp: () => 100, maxHP: () => 100, isKO: () => false, damage: (a) => calls.damage.push(a), knockback: (x, y) => calls.knock.push([x, y]),
        hold: (on) => calls.hold.push(on), story: () => false, reducedMotion: () => reduced, playSound: (k) => calls.sound.push(k),
        shake: (...a) => calls.shake.push(a), cancelWalk: () => calls.cancel.push(now), onScreen: () => true,
        placeHeld: (x, y) => { calls.place.push([x, y, calls.view.length]); return placeOk; },
        ui: {
            showButton: (b) => calls.button.push(b), hideButton() {}, callout: (l) => calls.callout.push(l.text),
            hideCombatButtons: (on) => calls.combatHidden.push(on), riseOverlay() {}, sync: (o) => calls.sync.push(o)
        },
        // rise() says it drew (the real view returns true once its full-screen picture is up)
        view: view === 'proxy' ? new Proxy({}, { get: (_, k) => (...a) => { const n = calls.view.push([k, ...a]); return k === 'rise' ? true : n; } }) : view
    };
    const fight = createCthulhuFight(cfg, env);
    return {
        fight, g, calls, handlers, cfg,
        get now() { return now; },
        cover: (c) => { cover = c; }, room: (id) => { here = id; },
        run(ms) { const end = now + ms; while (now < end) { now = Math.min(end, now + 50); fight.tick(); } },
        start() { return handlers[cfg.lost.startEvent](); },
        wheel() { return handlers[cfg.wheelEvent](); },
        at: (what) => fight.log().filter((e) => e.what === what).map((e) => e.t),
        steps: () => fight.log().filter((e) => e.what === 'lost').map((e) => e.step)
    };
}

test('lost: absent, nothing changes (no handler, no state, config null)', () => {
    const w = lostWorld({ noLost: true, globals: { v_turned: false } });
    assert.equal(w.cfg.lost, null);
    assert.deepEqual(Object.keys(w.handlers), ['cthulhu_wheel']);
    assert.equal(w.fight.onLostStart(), false);
    w.run(20000);
    assert.equal(w.fight.state(), S.IDLE);
    assert.deepEqual(w.calls.writes, []);
    assert.deepEqual(w.calls.view, []);
    // and the fight still starts from the turn as before
    const f = lostWorld({ noLost: true, globals: { v_turned: true } });
    f.fight.tick();
    assert.equal(f.fight.state(), S.RISE);
    assert.equal(f.g.v_rise_seen, true);
});

test('lost: config defaults, overrides, and names that clash with the fight turn it off', () => {
    const d = resolveFightConfig({ room: 'r', lost: {} }).lost;
    assert.deepEqual({ ...d, ms: { ...d.ms } }, { ...LOST_DEFAULTS, ms: { ...LOST_DEFAULTS.ms }, callouts: {} });
    const o = resolveFightConfig({ room: 'r', lost: { startEvent: 'a', endEvent: 'b', startedGlobal: 'c', doneGlobal: 'd', ms: { standing: 2000 } } }).lost;
    assert.deepEqual([o.startEvent, o.endEvent, o.startedGlobal, o.doneGlobal, o.ms.standing], ['a', 'b', 'c', 'd', 2000]);
    assert.equal(resolveFightConfig({ room: 'r', lost: { endEvent: 'cthulhu_down' } }).lost, null, 'never the winning end event');
    assert.equal(resolveFightConfig({ room: 'r', lost: { doneGlobal: 'v_cthulhu_down' } }).lost, null, 'never the down global');
    assert.equal(resolveFightConfig({ room: 'r', globals: { rams: 'x' }, lost: { startedGlobal: 'x' } }).lost, null);
    assert.equal(resolveFightConfig({ room: 'r', lost: { startedGlobal: 'x', doneGlobal: 'x' } }).lost, null, 'started and done must differ');
    assert.equal(resolveFightConfig({ room: 'r', lost: 'yes' }).lost, null);
});

test('lost: rise, run-up, hit, recoil, still standing at full height; done once; only its own globals written', () => {
    const w = lostWorld({ globals: { v_rams: 0 } });
    w.fight.tick();
    assert.equal(w.fight.state(), S.IDLE, 'nothing before the start event');
    assert.equal(w.start(), true);
    assert.equal(w.g.v_lost_started, true);
    w.fight.tick();
    assert.equal(w.fight.state(), S.RISE);
    assert.equal(w.calls.hold.at(-1), true);
    assert.equal(w.calls.combatHidden.at(-1), true);
    assert.equal(w.fight.hidesPrompt({}), true);
    w.run(12000);   // the rise ends by itself
    const riseEnd = w.at('lost')[0];
    assert.deepEqual(w.steps(), ['up'], 'one rise: the deck with him already up');
    // The rise stays up to its end (no sink), and the room's first frame after it is already at full height.
    const rises = w.calls.view.filter(([k, p]) => k === 'rise' && p !== null);
    assert.ok(rises.length > 0 && rises.every(([, , stay]) => stay === true), 'the lost rise holds him up');
    const closed = w.calls.view.findIndex(([k, p]) => k === 'rise' && p === null);
    assert.deepEqual(w.calls.view.slice(closed).find(([k]) => k === 'setHeight'), ['setHeight', FIGHT_DEFAULTS.heights.high]);
    w.run(LOST_AFTER_RISE + 200);
    assert.deepEqual(w.steps(), ['up', 'runup', 'recoil', 'standing']);
    assert.ok(!w.calls.view.slice(closed).some(([k, v]) => k === 'setState' && ['flat', 'surfacing', 'rising'].includes(v)), 'never sinks or rises again');
    assert.ok(w.calls.view.slice(closed).filter(([k]) => k === 'setHeight').every(([, h]) => h >= FIGHT_DEFAULTS.heights.high), 'never below full height');
    const t = Object.fromEntries(w.fight.log().filter((e) => e.what === 'lost').map((e) => [e.step, e.t - riseEnd]));
    assert.ok(Math.abs(t.runup - 2000) <= 50 && Math.abs(t.recoil - 4000) <= 50 && Math.abs(t.standing - 7000) <= 50, JSON.stringify(t));
    const endAt = w.at('lost_end')[0] - riseEnd;
    assert.ok(Math.abs(endAt - LOST_AFTER_RISE) <= 50 && endAt <= 15000, `ends ${endAt} ms after the rise`);
    assert.equal(w.fight.state(), S.LOST_DONE);
    assert.equal(w.fight.height(), FIGHT_DEFAULTS.heights.high, 'still standing at full height');
    assert.deepEqual(w.calls.sound, ['roar', 'hit', 'groan']);
    assert.deepEqual(w.calls.callout, ['She runs!', 'Hit him!', 'He is still up.']);
    assert.deepEqual(w.calls.emit, ['cthulhu_lost']);
    assert.equal(w.g.v_lost_done, true);
    assert.deepEqual([...new Set(w.calls.writes)].sort(), ['v_lost_done', 'v_lost_started'], 'score and ending globals untouched');
    assert.equal(w.g.v_rams, 0);
    assert.equal(w.calls.hold.at(-1), false);
    assert.equal(w.calls.combatHidden.at(-1), true, 'the combat buttons stay hidden under the ending\'s start');
    assert.deepEqual([w.calls.damage, w.calls.knock, w.calls.button], [[], [], []], 'no slams, damage or wheel button');
    assert.ok(!w.calls.view.some(([k]) => ['slamWarn', 'slam', 'beat'].includes(k)));
    assert.ok(w.calls.view.some(([k]) => k === 'recoil') && w.calls.view.some(([k]) => k === 'hit'));
    assert.equal(w.wheel(), false, 'no wheel');
    w.run(10000);
    assert.deepEqual(w.calls.emit, ['cthulhu_lost'], 'end event once');
    assert.equal(w.calls.combatHidden.at(-1), false, 'and back once the hold is over');
});

// SEA10: the credits come about 0.3 s after the lost ram's end event; the fight HUD must not flash in between.
test('lost: after the end event the combat buttons stay hidden and the HUD faded for LOST_HUD_HOLD_MS, then come back; leaving the room ends the hold', () => {
    const w = lostWorld();
    w.start(); w.fight.tick();
    const steps = 12000 + LOST_AFTER_RISE;
    for (let e = 0; e < steps + 50 && !w.at('lost_end').length; e += 16) w.run(16);
    const endAt = w.at('lost_end')[0];
    assert.ok(Number.isFinite(endAt), 'ended');
    const last = () => { const o = w.calls.sync.at(-1); return { ending: o.ending, lost: o.lost }; };
    for (let e = 0; e < LOST_HUD_HOLD_MS - 100; e += 16) {
        w.run(16);
        assert.equal(w.calls.combatHidden.at(-1), true, `hidden ${e} ms after the end`);
        assert.deepEqual(last(), { ending: true, lost: true }, `HUD faded ${e} ms after the end`);
    }
    w.run(200);
    assert.equal(w.calls.combatHidden.at(-1), false, 'back after the hold');
    assert.deepEqual(last(), { ending: false, lost: false });
    assert.deepEqual(w.calls.emit, ['cthulhu_lost']);
    const b = lostWorld();
    b.start(); b.fight.tick();
    for (let e = 0; e < steps + 50 && !b.at('lost_end').length; e += 16) b.run(16);
    b.run(300); assert.equal(b.calls.combatHidden.at(-1), true);
    b.room('elsewhere'); b.run(16);
    assert.equal(b.calls.combatHidden.at(-1), false, 'left the room: back at once');
    assert.deepEqual({ ending: b.calls.sync.at(-1).ending, lost: b.calls.sync.at(-1).lost }, { ending: false, lost: false });
});

test('lost: the page parts hear it is the lost ram while it plays in the room (the objectives bar fades), not after', () => {
    const w = lostWorld();
    w.start(); w.fight.tick();
    w.run(12000 + 1000);
    assert.equal(w.fight.state(), S.LOST);
    const last = () => { const o = w.calls.sync.at(-1); return { ending: o.ending, lost: o.lost }; };
    assert.deepEqual(last(), { ending: true, lost: true });
    w.room('elsewhere'); w.run(100);
    assert.deepEqual(last(), { ending: false, lost: false }, 'left the room');
    w.room(ROOM); w.run(LOST_REPLAY + 200);
    assert.equal(w.fight.state(), S.LOST_DONE);
    w.run(LOST_HUD_HOLD_MS);
    assert.deepEqual(last(), { ending: false, lost: false }, 'over');
});

test('lost: a tap skips only the rise, never the hit', () => {
    const w = lostWorld();
    w.start();
    w.fight.tick();
    w.run(500);
    assert.equal(w.fight.onTap(), true);
    assert.equal(w.fight.state(), S.LOST);
    const tapAt = w.at('skip')[0];
    w.run(2100);   // into the run-up
    assert.equal(w.steps().at(-1), 'runup');
    assert.equal(w.fight.onTap(), false);
    w.run(2000);
    assert.equal(w.steps().at(-1), 'recoil');
    assert.equal(w.fight.onTap(), false);
    assert.equal(w.fight.state(), S.LOST);
    w.run(8000);
    assert.ok(Math.abs(w.at('lost_end')[0] - tapAt - LOST_AFTER_RISE) <= 50);
});

test('lost: a reload partway plays it again without the rise and ends once; a reload once done does nothing', () => {
    const w = lostWorld();
    w.start();
    w.fight.tick();
    w.run(12000 + 3000);   // in the run-up
    assert.equal(w.steps().at(-1), 'runup');
    const r = lostWorld({ globals: { ...w.g, v_turned: true } });
    r.fight.tick();
    assert.equal(r.fight.state(), S.LOST, 'no rise after a reload');
    assert.equal(r.start(), false, 'its start event again does nothing');
    assert.equal(r.steps()[0], 'up', 'the replay finds him already up (SEA5): no flat deck, no surfacing');
    const firstState = r.calls.view.findIndex(([k]) => k === 'setState');
    const firstHeight = r.calls.view.findIndex(([k]) => k === 'setHeight');
    assert.ok(firstHeight >= 0 && firstHeight < firstState, 'his height is set before the deck draws');
    assert.equal(r.calls.view[firstHeight][1], FIGHT_DEFAULTS.heights.high, 'full height at once');
    assert.ok(!r.calls.view.some(([k, v]) => k === 'setState' && ['flat', 'surfacing', 'rising'].includes(v)), 'never under the deck');
    r.run(LOST_REPLAY + 100);
    assert.deepEqual(r.calls.emit, ['cthulhu_lost']);
    assert.ok(!('v_rise_seen' in r.g) && !('v_rams' in r.g));
    const d = lostWorld({ globals: { ...r.g } });
    d.run(20000);
    assert.equal(d.fight.state(), S.IDLE);
    assert.deepEqual([d.calls.emit, d.calls.writes, d.calls.view, d.calls.hold], [[], [], [], []], 'nothing at all, and no fight');
    assert.equal(d.start(), false);
    assert.equal(d.fight.hidesPrompt({ scenarioData: { triggerOnInteract: [{ event_name: 'cthulhu_wheel' }] } }), true, 'no wheel prompt');
});

test('lost: leaving the room partway frees the player and gives the controls back; coming back ends it once', () => {
    for (const leaveAt of [3000, 12000 + 3000, 12000 + 5000]) {   // in the rise, the run-up, the recoil
        const w = lostWorld();
        w.start();
        w.fight.tick();
        w.run(leaveAt);
        w.room('elsewhere');
        w.run(100);
        assert.equal(w.fight.state(), S.IDLE);
        assert.equal(w.calls.hold.at(-1), false, `free after leaving at ${leaveAt}`);
        assert.equal(w.calls.combatHidden.at(-1), false);
        assert.deepEqual(w.calls.view.filter(([k]) => k === 'setVisible').at(-1), ['setVisible', false]);
        w.run(30000);
        assert.deepEqual(w.calls.emit, [], 'nothing ends while away');
        w.room(ROOM);
        w.fight.tick();
        w.run(100);
        assert.equal(w.fight.state(), S.LOST, 'back on the deck, no rise');
        w.run(LOST_REPLAY);
        assert.deepEqual(w.calls.emit, ['cthulhu_lost']);
        assert.equal(w.calls.hold.at(-1), false);
    }
});

test('lost: the start event twice starts it once', () => {
    const w = lostWorld();
    assert.equal(w.start(), true);
    assert.equal(w.start(), false);
    w.fight.tick();
    w.run(500);
    assert.equal(w.start(), false);
    w.run(12000 + LOST_AFTER_RISE);
    assert.equal(w.fight.log().filter((e) => e.what === 'lost_start').length, 1);
    assert.deepEqual(w.calls.emit, ['cthulhu_lost']);
});

test('lost: with no view, or one that throws, it still ends on time and sends its event', () => {
    const throwing = new Proxy({}, { get: () => () => { throw new Error('no view'); } });
    for (const view of [null, throwing]) {
        const w = lostWorld({ view });
        w.start();
        w.fight.tick();
        w.run(12000 + LOST_AFTER_RISE + 100);
        assert.deepEqual(w.calls.emit, ['cthulhu_lost'], view ? 'throwing view' : 'no view');
        assert.equal(w.g.v_lost_done, true);
        assert.equal(w.calls.hold.at(-1), false);
    }
});

test('lost: it waits under a cover, like the fight', () => {
    const w = lostWorld({ globals: { v_lost_started: true } });
    w.cover('minigame');
    w.run(20000);
    assert.equal(w.fight.state(), S.IDLE);
    w.cover(null);
    w.run(1100);   // the grace after a cover
    assert.equal(w.fight.state(), S.LOST);
    w.run(LOST_REPLAY + 100);
    assert.deepEqual(w.calls.emit, ['cthulhu_lost']);
});

test('lost and fight both asked for: the first to start wins', () => {
    // the fight first: the lost ram is refused, now and after a reload
    const f = lostWorld({ globals: { v_turned: true } });
    f.fight.tick();
    assert.equal(f.fight.state(), S.RISE);
    assert.equal(f.start(), false);
    assert.ok(f.fight.log().some((e) => e.what === 'lost_refused'));
    assert.equal(f.g.v_lost_started, undefined);
    f.run(20000);
    assert.notEqual(f.fight.state(), S.LOST);
    const fr = lostWorld({ globals: { ...f.g } });
    assert.equal(fr.start(), false, 'refused after a reload too (the rise was seen)');
    // the lost ram first: the turn starts no fight, before or after it ends
    const l = lostWorld({ globals: { v_turned: false } });
    l.start();
    l.g.v_turned = true;
    l.fight.tick();
    assert.equal(l.fight.state(), S.RISE);
    assert.equal(l.g.v_rise_seen, undefined, 'the lost rise writes no fight global');
    l.run(12000 + LOST_AFTER_RISE + 100);
    assert.equal(l.fight.state(), S.LOST_DONE);
    assert.equal(l.wheel(), false);
    l.room('elsewhere'); l.run(100); l.room(ROOM); l.run(20000);
    assert.equal(l.fight.state(), S.IDLE, 'no fight after the lost ram');
    assert.deepEqual(l.calls.emit, ['cthulhu_lost']);
});

test('lost: with the ship taken by the lost ram, a wheel tap is not kept', () => {
    for (const globals of [{ v_lost_started: true }, { v_lost_done: true }]) {
        const w = lostWorld({ globals: { ...globals, v_turned: true } });
        assert.equal(w.wheel(), false, JSON.stringify(globals));
    }
    const live = lostWorld({ globals: { v_turned: true } });
    live.start();
    assert.equal(live.wheel(), false, 'started, not yet running');
});

test('lost: configured but the fight is won with three rams: cthulhu_down once, nothing of the lost ram', () => {
    const w = lostWorld({ globals: { v_turned: true, v_rise_seen: true } });
    assert.ok(w.cfg.lost);
    const until = (state) => { for (let i = 0; i < 1200 && w.fight.state() !== state; i++) w.run(50); assert.equal(w.fight.state(), state); };
    w.fight.tick();
    until(S.HIGH);
    assert.equal(w.wheel(), true);
    for (let i = 0; i < 3; i++) {
        until(S.SINKING);
        assert.equal(w.fight.onFullAhead(), true);
        w.run(2050);
    }
    until(S.DOWN);
    assert.equal(w.start(), false, 'refused after the win');
    w.run(30000);
    assert.equal(w.g.v_cthulhu_down, true);
    assert.deepEqual(w.calls.emit, ['cthulhu_down']);
    assert.ok(!w.calls.writes.includes('v_lost_started') && !w.calls.writes.includes('v_lost_done'));
});

// ---- LR4: the lost ram on a phone (wheel framing, the hit's jolt, no walk after the hold) ---------------------------

test('lost: framed as at the wheel from the start to the end; the hit jolts at the hit; a held tap never walks after', () => {
    const w = lostWorld();
    w.start();
    w.fight.tick();
    const frames = () => w.calls.view.filter(([k]) => k === 'wheelFraming').map(([, on]) => on);
    assert.deepEqual(frames(), [true], 'wheel framing from the start (the rise covers it)');
    w.run(12000 + 3900);
    assert.equal(w.steps().at(-1), 'runup');
    assert.deepEqual(w.calls.shake, [[2, FIGHT_DEFAULTS.ms.runUp]], 'the run-up shake, as a winning ram');
    w.run(200);
    assert.equal(w.steps().at(-1), 'recoil');
    const hitAt = w.at('lost').at(-1);
    const iv = w.calls.view.findIndex(([k]) => k === 'hit');
    assert.ok(iv >= 0 && w.calls.view.slice(iv).some(([k]) => k === 'recoil'), 'flash and recoil at the hit');
    assert.deepEqual(w.calls.shake.at(-1), [3, 250, true], 'a jolt at the hit');
    assert.equal(w.calls.cancel.length, 0, 'nothing cancelled while held');
    w.run(8000);
    assert.equal(w.fight.state(), S.LOST_DONE);
    assert.deepEqual(frames(), [true, false], 'framing given back at the end');
    assert.equal(w.calls.cancel.length, 1, 'the walk dropped once, as the hold ends');
    assert.equal(w.calls.hold.lastIndexOf(true) < w.calls.hold.length - 1, true);
    assert.equal(w.calls.hold.at(-1), false);
    assert.ok(hitAt > 0);
});

// SEA5: the held player is stood at the wheel's own spot under the rise picture, so the player and his eyes both fit.
test('lost: under the rise picture the held player is stood at the wheel, once; a tap, reduced motion and a block keep the scene the same; a replay never moves them', () => {
    const wheelSpot = [256, SCENERY.framing.wheelPlayerY];   // roomInfo (0, 0), pictureX 256
    for (const reduced of [false, true]) {
        const w = lostWorld({ reduced });
        w.start(); w.fight.tick();
        assert.equal(w.calls.place.length, 1, 'moved once, as the rise starts');
        const [x, y, viewAt] = w.calls.place[0];
        assert.deepEqual([x, y], wheelSpot);
        assert.ok(w.calls.view.slice(0, viewAt).some(([k, p]) => k === 'rise' && p === 0), 'after the rise picture is up');
        assert.equal(w.calls.hold.at(-1), true, 'held while moved');
        assert.deepEqual(w.fight.log().filter((e) => e.what === 'lost_place').map((e) => e.moved), [true]);
        w.run(500); assert.equal(w.fight.onTap(), true);   // the tap skips the rise: no second move
        w.run(LOST_AFTER_RISE + 200);
        assert.equal(w.calls.place.length, 1);
        assert.equal(w.fight.state(), S.LOST_DONE);
    }
    // No rise picture drawn (no view, or one that throws): nothing covers the deck, so no move.
    for (const view of [null, new Proxy({}, { get: () => () => { throw new Error('no view'); } })]) {
        const w = lostWorld({ view });
        w.start(); w.fight.tick();
        assert.deepEqual(w.calls.place, []);
    }
    // The spot is taken (a prop or a person there): the player stays where they are and the scene plays the same.
    const b = lostWorld({ placeOk: false });
    b.start(); b.fight.tick();
    assert.deepEqual(b.fight.log().filter((e) => e.what === 'lost_place').map((e) => e.moved), [false]);
    b.run(12000 + LOST_AFTER_RISE + 200);
    assert.deepEqual(b.calls.emit, ['cthulhu_lost']);
    // SEA10: a reload partway stands them at the wheel as the deck first shows (held below it, a 1280x720 view kept
    // only their head and shoulders); back in the room on the same page they walked in, so they are not moved.
    const r = lostWorld({ globals: { v_lost_started: true, v_turned: true } });
    r.fight.tick();
    assert.deepEqual(r.calls.place.map(([x, y]) => [x, y]), [wheelSpot], 'a reload: stood at the wheel, once');
    assert.equal(r.calls.hold.at(-1), true, 'held while moved');
    r.run(4000); r.room('elsewhere'); r.run(100); r.room(ROOM); r.run(LOST_REPLAY + 200);
    assert.equal(r.calls.place.length, 1, 'back in the room: not moved again');
    assert.deepEqual(r.calls.emit, ['cthulhu_lost']);
    // After a rise on this page, a return to the room never moves them either.
    const q = lostWorld();
    q.start(); q.fight.tick(); q.run(3000); q.room('elsewhere'); q.run(100); q.room(ROOM); q.run(LOST_REPLAY + 200);
    assert.equal(q.calls.place.length, 1, 'only the rise\'s move');
    // SEA13 (FSR minor): a page that loads in another room and then walks into the deck mid lost ram is not a reload
    // in the room: they walked in, so they stay where they are.
    const e = lostWorld({ globals: { v_lost_started: true, v_turned: true } });
    e.room('elsewhere'); e.fight.tick(); e.run(500);
    e.room(ROOM); e.run(LOST_REPLAY + 200);
    assert.deepEqual(e.calls.place, [], 'walked in from another room: never moved');
    assert.deepEqual(e.calls.emit, ['cthulhu_lost'], 'and the lost ram still plays');
    // A tick before the page knows its room says nothing about where they are: a reload in the room still places them.
    for (const none of [null, undefined, '']) {
        const n = lostWorld({ globals: { v_lost_started: true, v_turned: true } });
        n.room(none); n.fight.tick();
        n.room(ROOM); n.fight.tick();
        assert.equal(n.calls.place.length, 1, 'no room name yet: still a reload, stood at the wheel');
    }
    // The normal fight never moves the player.
    const f = lostWorld({ noLost: true, globals: { v_turned: true } });
    f.fight.tick(); f.run(20000);
    assert.deepEqual(f.calls.place, []);
});

test('placeHeldPlayer: sprite and body together, facing up, whole pixels; refused onto another solid body', () => {
    const body = (x, y, w, h, o = {}) => ({ x, y, width: w, height: h, enable: true, checkCollision: { none: false }, ...o });
    const mk = () => {
        const p = { x: 300, y: 290, direction: 'down', played: [], scene: { anims: { exists: (k) => k === 'idle-up' } } };
        p.anims = { play: (k) => p.played.push(k) };
        p.body = body(290, 310, 20, 12, {
            reset(x, y) { p.x = x; p.y = y; this.x = x - 10; this.y = y + 20; },
            updateFromGameObject() { this.position = { x: this.x, y: this.y }; },
            prev: { copy() {} }, prevFrame: { copy() {} }
        });
        return p;
    };
    let p = mk();
    assert.equal(placeHeldPlayer(p, 256.4, 191.6, [p.body]), true, 'its own body does not block');
    assert.deepEqual([p.x, p.y, p.direction, p.lastDirection, p.played], [256, 192, 'up', 'up', ['idle-up']]);
    // A body where the player's feet would land blocks; one beside it, a disabled one or a non-colliding one does not.
    p = mk();
    assert.equal(placeHeldPlayer(p, 256, 192, [body(250, 210, 10, 10)]), false);
    assert.deepEqual([p.x, p.y, p.direction], [300, 290, 'down'], 'not moved');
    p = mk();
    assert.equal(placeHeldPlayer(p, 256, 192, [body(200, 210, 10, 10), body(250, 210, 10, 10, { enable: false }), body(250, 210, 10, 10, { checkCollision: { none: true } })]), true);
    assert.equal(placeHeldPlayer(null, 1, 1), false);
    assert.equal(placeHeldPlayer(mk(), NaN, 1), false);
});

test('playerSolids: the other side of each colliding collider (sprites, groups, lists); overlap-only ones and the player skipped', () => {
    const b = (n) => ({ body: { n } });
    const player = { body: { n: 'me' } };
    const group = { getChildren: () => [b('g1'), b('g2')] };
    const colliders = [
        { object1: player, object2: b('prop') }, { object1: group, object2: player }, { object1: player, object2: [b('l1'), player] },
        { object1: player, object2: b('zone'), overlapOnly: true }, { object1: b('x'), object2: b('y') }
    ];
    const scene = { physics: { world: { colliders: { getActive: () => colliders } } } };
    assert.deepEqual(playerSolids(scene, player).map((o) => o.n), ['prop', 'g1', 'g2', 'l1']);
    assert.deepEqual(playerSolids(null, player), []);
});

test('env.placeHeld: moves the held player when the spot is free; refuses when it is taken, or they are seated or knocked out', () => {
    const saved = globalThis.window;
    const mk = () => {
        const p = { x: 300, y: 290, scene: { anims: { exists: () => false } } };
        p.body = { x: 290, y: 310, width: 20, height: 12, enable: true, reset(x, y) { p.x = x; p.y = y; this.x = x - 10; this.y = y + 20; } };
        return p;
    };
    const run = ({ seated = false, ko = false, solid = null } = {}) => {
        const p = mk(); p.isSeated = seated;
        const depth = [];
        globalThis.window = { player: p, playerHealth: { isKO: () => ko }, updatePlayerDepth: (x, y) => depth.push([x, y]) };
        const colliders = solid ? [{ object1: p, object2: { body: solid } }] : [];
        const env = defaultEnv({ physics: { world: { colliders: { getActive: () => colliders } } } });
        return { moved: env.placeHeld(256, 192), at: [p.x, p.y], depth };
    };
    try {
        assert.deepEqual(run(), { moved: true, at: [256, 192], depth: [[256, 192]] }, 'free: moved, depth follows');
        const taken = { x: 250, y: 210, width: 10, height: 10, enable: true };
        assert.deepEqual(run({ solid: taken }), { moved: false, at: [300, 290], depth: [] }, 'spot taken');
        assert.deepEqual(run({ seated: true }), { moved: false, at: [300, 290], depth: [] }, 'seated');
        assert.deepEqual(run({ ko: true }), { moved: false, at: [300, 290], depth: [] }, 'knocked out');
        globalThis.window = {};
        assert.equal(defaultEnv(null).placeHeld(1, 1), false, 'no player');
    } finally { globalThis.window = saved; }
});

test('lost: reduced motion has no shake at all; the framing is the same', () => {
    const w = lostWorld({ reduced: true });
    w.start(); w.fight.tick();
    w.run(12000 + LOST_AFTER_RISE + 200);
    assert.equal(w.fight.state(), S.LOST_DONE);
    assert.deepEqual(w.calls.shake, []);
    assert.deepEqual(w.calls.view.filter(([k]) => k === 'wheelFraming').map(([, on]) => on), [true, false]);
});

test('lost: leaving the room partway drops a held walk; the view puts the camera back', () => {
    for (const leaveAt of [3000, 12000 + 3000]) {
        const w = lostWorld();
        w.start(); w.fight.tick();
        w.run(leaveAt);
        w.room('elsewhere'); w.run(100);
        assert.equal(w.calls.cancel.length, 1, `left at ${leaveAt}`);
        assert.equal(w.calls.view.filter(([k]) => k === 'setVisible').at(-1)[1], false);
        w.room(ROOM); w.run(LOST_REPLAY + 200);
        assert.deepEqual(w.calls.view.filter(([k]) => k === 'wheelFraming').map(([, on]) => on), [true, true, false], 'framed again on return');
        assert.equal(w.calls.cancel.length, 2);
    }
});

test('LR4: with no lost block, and in a win with it configured, no wheel framing, no walk cancel, the same shakes', () => {
    for (const noLost of [true, false]) {
        const w = lostWorld({ noLost, globals: { v_turned: true, v_rise_seen: true } });
        const until = (state) => { for (let i = 0; i < 1200 && w.fight.state() !== state; i++) w.run(50); assert.equal(w.fight.state(), state); };
        w.fight.tick();
        until(S.HIGH);
        w.wheel();
        for (let i = 0; i < 3; i++) { until(S.SINKING); assert.equal(w.fight.onFullAhead(), true); w.run(2050); }
        until(S.DOWN);
        w.run(5000);
        assert.ok(!w.calls.view.some(([k]) => k === 'wheelFraming'), `noLost ${noLost}: no wheel framing`);
        assert.deepEqual(w.calls.cancel, [], `noLost ${noLost}: no walk cancelled`);
        assert.deepEqual(w.calls.shake, [0, 1, 2].map(() => [2, FIGHT_DEFAULTS.ms.runUp]), `noLost ${noLost}: one run-up shake a ram, two arguments`);
        w.fight.destroy();
        assert.deepEqual(w.calls.cancel, []);
    }
});

// ---- LR6: the walk is only ever dropped by the lost ram ---------------------------------------------------------

// A win-route fight (lost configured) taken to the rise, or to the first ram's run-up.
function winAt(where) {
    const w = lostWorld({ globals: { v_turned: true } });
    w.fight.tick();
    assert.equal(w.fight.state(), S.RISE);
    if (where === 'run-up') {
        for (let i = 0; i < 1200 && w.fight.state() !== S.HIGH; i++) w.run(50);
        w.wheel();
        for (let i = 0; i < 1200 && w.fight.state() !== S.SINKING; i++) w.run(50);
        assert.equal(w.fight.onFullAhead(), true);
        w.run(200);
        assert.equal(w.calls.hold.at(-1), true, 'held in the run-up');
    }
    return w;
}

for (const where of ['rise', 'run-up']) {
    test(`LR6: leaving the room or closing in the winning fight's ${where} drops no walk`, () => {
        const left = winAt(where);
        left.room('elsewhere'); left.run(100);
        assert.equal(left.calls.hold.at(-1), false);
        assert.deepEqual(left.calls.cancel, []);
        const closed = winAt(where);
        closed.fight.destroy();
        assert.deepEqual(closed.calls.cancel, []);
    });
}

test('LR6: closing partway through the lost ram drops the held walk once; after its end, nothing more', () => {
    for (const [at, state] of [[3000, S.RISE], [12000 + 5000, S.LOST]]) {
        const w = lostWorld();
        w.start(); w.fight.tick();
        w.run(at);
        assert.equal(w.fight.state(), state);
        assert.deepEqual(w.calls.cancel, []);
        w.fight.destroy();
        assert.equal(w.calls.cancel.length, 1, `closed at ${at}`);
        assert.equal(w.calls.hold.at(-1), false);
    }
    const done = lostWorld();
    done.start(); done.fight.tick();
    done.run(12000 + LOST_AFTER_RISE + 100);
    assert.equal(done.fight.state(), S.LOST_DONE);
    done.fight.destroy();
    assert.equal(done.calls.cancel.length, 1, 'only the one at the end of the hold');
});

test('test_cthulhu_fight can be played both ways, and the fight is set up as before', () => {
    const file = new URL('../../scenarios/test_cthulhu_fight/scenario.json.erb', import.meta.url);
    const sc = JSON.parse(readFileSync(file, 'utf8'));
    const { lost, ...fight } = sc.cthulhuFight;
    assert.deepEqual(Object.keys(fight).sort(), ['callouts', 'endEvent', 'labels', 'postLamps', 'room', 'wheelEvent']);
    assert.deepEqual([fight.room, fight.wheelEvent, fight.endEvent], ['run_deck', 'cthulhu_wheel', 'cthulhu_down']);
    const cfg = resolveFightConfig(sc.cthulhuFight);
    assert.ok(cfg.lost, 'the lost ram is on');

    const objects = Object.fromEntries(sc.rooms.run_deck.objects.map((o) => [o.id, o]));
    assert.deepEqual(objects.start_fight.triggerOnInteract, [{ type: 'set_global', key: 'v_turned', value: true, syncSoon: true }]);
    assert.deepEqual(objects.start_lost.triggerOnInteract, [{ type: 'emit_event', event_name: cfg.lost.startEvent }]);

    for (const [end, global] of [[cfg.endEvent, cfg.globals.down], [cfg.lost.endEvent, cfg.lost.doneGlobal]]) {
        assert.equal(sc.globalVariables[global], false, global);
        const cards = sc.music.events.filter((e) => e.closingCard && e.condition.includes(global));
        assert.deepEqual(cards.map((e) => e.trigger), [end, 'game_loaded']);
        assert.deepEqual(cards[0].closingCard, cards[1].closingCard);
        assert.ok(cards[1].condition.includes('!window.breakEscapeConfig?.missionConcludedAt'), 'a concluded load shows it once');
    }
});

// ---- SEA2: the streaming sea follows the real run-up -------------------------------------------------------------

test('full ahead: the view gets the run-up\'s start and length on the fight clock; hit or miss lands on the clock of runUp(false); log times as before', () => {
    for (const into of [S.HIGH, S.SINKING]) {
        const w = onDeck();
        if (into !== S.HIGH) w.until(into);
        const at = w.fight.now();   // the fight clock (paused time taken out)
        assert.equal(w.fight.onFullAhead(), true);
        const on = w.calls.view.filter(([k, v]) => k === 'runUp' && v === true);
        assert.deepEqual(on.at(-1), ['runUp', true, { at, ms: FIGHT_DEFAULTS.ms.runUp }], `${into}: start and length`);
        const runup = w.fight.log().find((e) => e.what === 'runup');
        assert.equal(runup.t, at, 'the log\'s run-up time is the press');
        w.run(FIGHT_DEFAULTS.ms.runUp + 100);
        const i = w.calls.view.findLastIndex(([k, v]) => k === 'runUp' && v === false);
        assert.ok(i >= 0, 'runUp(false) at the ram');
        const next = w.calls.view.slice(i + 1).find(([k]) => k === 'hit' || k === 'miss');
        assert.ok(next, `${into}: a hit or a miss follows it`);
        const res = w.fight.log().find((e) => e.what === 'hit' || e.what === 'miss');
        assert.ok(res.t - at >= FIGHT_DEFAULTS.ms.runUp && res.t - at < FIGHT_DEFAULTS.ms.runUp + 60, `resolved after the run-up (${res.t - at} ms)`);
    }
});

// SEA4 step 3: the streaming sea in the lost ram. A view that stamps each call with the fight clock.
function stampedView() {
    const calls = [], at = { now: () => 0 };
    return { calls, at, view: new Proxy({}, { get: (_, k) => (...a) => calls.push([k, at.now(), ...a]) }) };
}

test('lost ram: the sea runs up once, from the run-up step, then stops with the hit on the same clock time; the replay runs none before its own run-up', () => {
    const v = stampedView();
    const w = lostWorld({ view: v.view });
    v.at.now = () => w.fight.now();   // the fight clock (stands under a cover)
    w.start(); w.fight.tick();
    w.run(12000 + LOST_AFTER_RISE + 200);
    const step = (k) => w.fight.log().find((e) => e.what === 'lost' && e.step === k).t;
    const sea = v.calls.filter(([k]) => k === 'runUp' || k === 'hit').map(([k, t, ...a]) => [k, t, ...a]);
    assert.deepEqual(sea, [
        ['runUp', step('runup'), true, { at: step('runup'), ms: FIGHT_DEFAULTS.ms.runUp }],
        ['runUp', step('recoil'), false],
        ['hit', step('recoil'), 1]
    ]);
    // A reload in the run-up: a fresh view, him already up, then its own run-up.
    const w1 = lostWorld();
    w1.start(); w1.fight.tick(); w1.run(12000 + 3000);
    const v2 = stampedView();
    const r = lostWorld({ globals: { ...w1.g, v_turned: true }, view: v2.view });
    v2.at.now = () => r.fight.now();
    r.fight.tick();
    r.run(LOST_REPLAY + 100);
    const runupAt = r.fight.log().find((e) => e.what === 'lost' && e.step === 'runup').t;
    const ons = v2.calls.filter(([k, , on]) => k === 'runUp' && on === true);
    assert.equal(ons.length, 1, 'one run-up');
    assert.equal(ons[0][1], runupAt, 'no runUp(true) before the replay\'s own run-up');
    assert.deepEqual(r.steps(), ['up', 'runup', 'recoil', 'standing']);
});

test('lost ram: the view gets the run-up step\'s start and length on the fight clock', () => {
    const w = lostWorld();
    w.start(); w.fight.tick();
    w.run(12000 + LOST_AFTER_RISE + 200);
    const step = w.fight.log().find((e) => e.what === 'lost' && e.step === 'runup');
    const on = w.calls.view.filter(([k, v]) => k === 'runUp' && v === true);
    assert.deepEqual(on, [['runUp', true, { at: step.t, ms: FIGHT_DEFAULTS.ms.runUp }]]);
    const i = w.calls.view.findIndex(([k, v]) => k === 'runUp' && v === false);
    assert.equal(w.calls.view[i + 1][0], 'hit', 'the hit straight after runUp(false)');
});

// ---- run_up call-out ----------------------------------------------------------------------------------------------

test('run_up callout: once for each run-up that starts, not on a refused press', () => {
    const w = onDeck({ raw: { callouts: { run_up: { speaker: 'Captain', text: 'Full ahead!' } } } });
    const said = () => w.calls.callout.filter((t) => t === 'Full ahead!').length;
    assert.equal(w.fight.onFullAhead(), true);
    assert.equal(said(), 1);
    assert.equal(w.fight.onFullAhead(), false, 'already running up');
    assert.equal(said(), 1);
    w.run(2100);   // the miss: coming about
    assert.equal(w.fight.onFullAhead(), false, 'coming about');
    assert.equal(said(), 1);
    w.run(8000);
    w.until(S.HIGH);
    assert.equal(w.fight.onFullAhead(), true);
    assert.equal(said(), 2);
});

test('run_up callout: key not set, a run-up says nothing', () => {
    const w = onDeck();
    const before = w.calls.callout.length;
    assert.equal(w.fight.onFullAhead(), true);
    assert.equal(w.calls.callout.length, before);
});
