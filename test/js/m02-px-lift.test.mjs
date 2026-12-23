// m02 PX lift, Changes 1 and 2 (PX_LIFT_PLAN.md): after the restore decision HaX points at the boardroom
// once, after any news about the patients. Run with: node test/js/m02-px-lift.test.mjs
//
// A small simulator drives HaX's and Ghost's real mappings with the real safeEvaluateCondition and the
// real ScenarioTimerDispatcher. It models the trigger-time condition, delivery-time skipIfGlobal, the
// holdWhileGlobal release (condition judged again, delay 0, 2 s after the clear) and the timers.
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const js = join(root, 'public/break_escape/js');

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());

const findNpc = (n, id) => {
    if (!n || typeof n !== 'object') return null;
    if (n.id === id && n.eventMappings) return n;
    for (const v of Object.values(n)) { const hit = findNpc(v, id); if (hit) return hit; }
    return null;
};
const HAX = findNpc(SC.rooms, 'agent_0x99').eventMappings;
const GHOST = findNpc(SC.rooms, 'ghost').eventMappings;

globalThis.window = { gameState: { globalVariables: {} } };
const quietly = (fn) => {
    const saved = [console.log, console.warn, console.debug];
    console.log = console.warn = console.debug = () => {};
    try { return fn(); } finally { [console.log, console.warn, console.debug] = saved; }
};
const load = (rel) => import(pathToFileURL(join(js, rel)).href);
const { safeEvaluateCondition } = await load('systems/npc-manager.js');
const dispatcherModule = await load('ui/scenario-timer-dispatcher.js');
const ScenarioTimerDispatcher = dispatcherModule.ScenarioTimerDispatcher || dispatcherModule.default;

const T0 = 1_700_000_000_000;
const STEP = 500;

function sim(start = {}) {
    const listeners = new Map();
    const bus = {
        on(e, h) { if (!listeners.has(e)) listeners.set(e, []); listeners.get(e).push(h); },
        off() {},
        emit(e, p) { for (const h of [...(listeners.get(e) || [])]) h(p || {}); }
    };
    const G = { ...SC.globalVariables, ...start };
    window.gameState = { globalVariables: G };
    window.eventDispatcher = bus;
    let now = 0;
    let held = [];
    let queue = [];
    const got = [];
    const spent = new Set();
    const realNow = Date.now;
    const clocked = (fn) => { Date.now = () => T0 + now; try { return quietly(fn); } finally { Date.now = realNow; } };

    const set = (k, v) => {
        if (G[k] === v) return;
        G[k] = v;
        bus.emit(`global_variable_changed:${k}`, { name: k, value: v });
    };
    const task = (id) => bus.emit(`objective_task_completed:${id}`, { taskId: id });

    function run(from, m, data) {
        if (m.onceOnly && spent.has(m)) return;
        // As NPCManager._handleEventMapping: the condition first, then the hold; both again at release.
        if (m.condition && !safeEvaluateCondition(m.condition, data)) return;
        if (m.holdWhileGlobal && G[m.holdWhileGlobal] && !data.released) { held.push({ from, m, data, clearedAt: null }); return; }
        spent.add(m);
        const t = m.sendTimedMessage;
        if (t) queue.push({ from, due: now + (data.released ? 0 : t.delay), skip: t.skipIfGlobal, hold: m.holdWhileGlobal, message: t.message });
        for (const [k, v] of Object.entries(m.setGlobal || {})) set(k, v);
        for (const id of [m.completeTask || []].flat()) task(id);
    }
    for (const [from, list] of [['hax', HAX], ['ghost', GHOST]]) {
        for (const m of list) if (m.eventPattern) bus.on(m.eventPattern, (data) => run(from, m, data));
    }
    const timers = clocked(() => new ScenarioTimerDispatcher({ timers: SC.timers }, {}));

    function advance(ms) {
        const end = now + ms;
        while (now < end) {
            now += STEP;
            clocked(() => {
                timers.update(T0 + now);
                for (const h of [...held]) {
                    if (G[h.m.holdWhileGlobal]) continue;
                    h.clearedAt ??= now;
                    if (now - h.clearedAt < 2000) continue;
                    held = held.filter((x) => x !== h);
                    run(h.from, h.m, { ...h.data, released: true });
                }
                for (const q of [...queue]) {
                    if (now < q.due || (q.hold && G[q.hold])) continue;
                    queue = queue.filter((x) => x !== q);
                    if (q.skip && G[q.skip]) continue;
                    got.push({ from: q.from, t: now, message: q.message });
                }
            });
        }
    }
    return { G, got, advance, timers, set: (k, v) => clocked(() => set(k, v)), task: (id) => clocked(() => task(id)), now: () => now };
}

const ROUTES = {
    paid: { source: 'ransom_payment' },
    paidDeal: { source: 'ransom_payment', before: { ghost_deal_accepted: true } },
    keys: { source: 'ghost_keys' },
    combined: { source: 'combined_recovery' },
    offStab: { source: 'offline_keys_only', offline: 'stabilised' },
    offDead: { source: 'offline_keys_only', offline: 'deceased' },
};
const found = { insider_badge_id_found: true, flag_ghost_log_submitted: true };
const BADGE = {
    unknown: {},
    unread: { ...found },
    read: { ...found, inspected_asset_post: true },
    namedBefore: { ...found, inspected_asset_post: true, insider_identified: true },
    namedInside: { ...found, inspected_asset_post: true },
};

const OUTCOME = /nurse has the bag|about Bed 4/;
const POINT = /boardroom|relay/i;
const NUDGE = /^Name whoever works SC-4471/;
const BADGE_TEXT = /names the badge that held the doors/;
const boardroom = (s) => s.got.filter((q) => q.from === 'hax' && POINT.test(q.message));
const show = (s) => '\n' + s.got.map((q) => `${q.t / 1000}s ${q.from}: ${q.message}`).join('\n');

// Play one cell: decide at 0, then the Bed 4 outcome on the offline route (stabilised at 110 s; lost when
// the two slow-path clocks run out), then run well past every text.
function play(routeName, badge, { flag2 = true, nameAt = null, hook = null } = {}) {
    const route = ROUTES[routeName];
    const s = sim({ flag_proftpd_submitted: flag2, ...BADGE[badge], ...route.before });
    s.set('backup_recovery_source', route.source);
    let outcomeAt = null;
    while (s.now() < 260_000) {
        s.advance(STEP);
        if (route.offline === 'stabilised' && s.now() === 110_000) s.set('bed4_manually_stabilised', true);
        if (outcomeAt === null && (s.G.bed4_manually_stabilised || s.G.patient_bed4_deceased)) outcomeAt = s.now();
        if (nameAt && nameAt(s, outcomeAt)) s.set('insider_identified', true);
        hook?.(s);
    }
    s.outcomeAt = outcomeAt;
    return s;
}

for (const routeName of Object.keys(ROUTES)) {
    const offline = !!ROUTES[routeName].offline;
    for (const badge of ['unknown', 'unread', 'read', 'namedBefore']) {
        test(`${routeName}, ${badge}: HaX points at the boardroom exactly once`, () => {
            const s = play(routeName, badge);
            const pointers = boardroom(s);
            assert.equal(pointers.length, 1, show(s));
            const open = badge === 'unread' || badge === 'read';
            assert.equal(NUDGE.test(pointers[0].message), open, show(s));
            if (open) assert.equal(pointers[0].message.includes('boardroom, west of handover'), badge === 'unread', show(s));
            if (offline) {
                const news = s.got.filter((q) => OUTCOME.test(q.message));
                assert.equal(news.length, 1, show(s));
                if (open) {
                    assert.ok(news[0].t < pointers[0].t, 'Bed 4 news before the nudge' + show(s));
                    assert.doesNotMatch(news[0].message, POINT);
                    assert.ok(pointers[0].t - s.outcomeAt >= 15_000 && pointers[0].t - s.outcomeAt <= 19_000, show(s));
                }
            }
        });
    }
}

for (const routeName of ['paid', 'paidDeal', 'keys', 'combined']) {
    test(`${routeName}: named between the decision and the nudge, no boardroom text`, () => {
        const s = play(routeName, 'namedInside', { nameAt: (x) => x.now() >= 15_000 });
        assert.equal(boardroom(s).length, 0, show(s));
    });
}
for (const routeName of ['offStab', 'offDead']) {
    test(`${routeName}: named after the Bed 4 news and before the nudge, no boardroom text`, () => {
        const s = play(routeName, 'namedInside', { nameAt: (x, outcome) => outcome !== null && x.now() >= outcome + 8000 });
        assert.equal(boardroom(s).length, 0, show(s));
    });
    test(`${routeName}: named before the Bed 4 outcome, the Bed 4 text carries the relay`, () => {
        const s = play(routeName, 'namedInside', { nameAt: (x) => x.now() >= 15_000 });
        assert.equal(boardroom(s).length, 1, show(s));
        assert.match(boardroom(s)[0].message, OUTCOME);
    });
    test(`${routeName}: flag 4 after the decision but before Bed 4 resolves: the Bed 4 text drops the relay, the late nudge carries it after the strike`, () => {
        const s = play(routeName, 'unknown', {
            hook: (x) => {
                if (x.now() === 40_000) { x.set('flag_ghost_log_submitted', true); x.task('submit_ghost_log_flag'); }
                if (x.now() === 100_000) x.set('bed2_pump_reset', true);
            }
        });
        assert.equal(boardroom(s).length, 1, show(s));
        assert.match(boardroom(s)[0].message, NUDGE);
        const badge = s.got.filter((q) => BADGE_TEXT.test(q.message));
        assert.equal(badge.length, 1, show(s));
        assert.ok(boardroom(s)[0].t - badge[0].t >= 15_000, 'badge text first' + show(s));
    });
}

const flag4At = (at, more = {}) => ({
    hook: (x) => { if (x.now() === at) { for (const [k, v] of Object.entries(more)) x.set(k, v); x.set('flag_ghost_log_submitted', true); x.task('submit_ghost_log_flag'); } }
});
test('paid, flag 4 submitted after the decision: the lockbox pointer, the badge text, then the naming nudge', () => {
    const s = play('paid', 'unknown', flag4At(90_000));
    const points = boardroom(s);
    assert.equal(points.length, 2, show(s));
    assert.match(points[0].message, /^Restore's running/);
    assert.match(points[1].message, NUDGE);
    const badge = s.got.filter((q) => BADGE_TEXT.test(q.message));
    assert.equal(badge.length, 1, show(s));
    assert.ok(badge[0].t < points[1].t, show(s));
});
test('late flag 4: no nudge once the post log is read', () => {
    const s = play('paid', 'unknown', flag4At(90_000, { inspected_asset_post: true }));
    assert.equal(s.got.filter((q) => NUDGE.test(q.message)).length, 0, show(s));
});
for (const down of ['ward_nurse_ko', 'patient_bed2_ko']) {
    test(`late flag 4 with no strike (${down}): one badge text, one nudge`, () => {
        const s = play('offStab', 'unknown', flag4At(130_000, { [down]: true }));
        assert.equal(s.got.filter((q) => BADGE_TEXT.test(q.message)).length, 1, show(s));
        assert.equal(s.got.filter((q) => NUDGE.test(q.message)).length, 1, show(s));
    });
}

test('paid, the player asks HaX what is next: her answer replaces the lockbox pointer', () => {
    const s = play('paid', 'unknown', { hook: (x) => { if (x.now() === 30_000) x.set('log_pointer_moot', true); } });
    assert.equal(boardroom(s).length, 0, show(s));
    const ink = readFileSync(join(DIR, 'ink/m02_phone_agent0x99.ink'), 'utf8');
    assert.equal(ink.split('#set_global:log_pointer_moot:true').length - 1, 2, 'both answers set it');
});

test('decision between the pump reset and its badge text: the badge text lands before the nudge', () => {
    const s = sim({ flag_proftpd_submitted: true, ...BADGE.unread });
    s.set('bed2_pump_reset', true);
    s.advance(10_000);
    s.set('backup_recovery_source', 'ransom_payment');
    s.advance(120_000);
    const badge = s.got.find((q) => BADGE_TEXT.test(q.message));
    const nudge = s.got.find((q) => NUDGE.test(q.message));
    assert.ok(badge && nudge && badge.t < nudge.t, show(s));
    assert.equal(boardroom(s).length, 1, show(s));
});

// Recorded in the plan and unchanged: with no flag 2 the pointer and the Bed 4 texts stay silent.
for (const routeName of ['paid', 'offStab', 'offDead']) {
    test(`${routeName}, no flag 2, badge unknown: no boardroom text`, () => {
        const s = play(routeName, 'unknown', { flag2: false });
        assert.equal(boardroom(s).length, 0, show(s));
    });
}

test('Ghost texts are Ghost\'s own, and the relay opened early silences the pointer', () => {
    const s = play('keys', 'unread');
    assert.ok(s.got.some((q) => q.from === 'ghost'), show(s));
    const moot = play('paid', 'namedBefore', { hook: (x) => { if (x.now() === 30_000) x.set('relay_pointer_moot', true); } });
    assert.equal(boardroom(moot).length, 0, show(moot));
    for (const f of ['m02_phone_agent0x99.ink', 'm02_object_press_terminal.ink']) {
        assert.match(readFileSync(join(DIR, 'ink', f), 'utf8'), /#set_global:relay_pointer_moot:true/, f);
    }
});

// Live proof run 2: the relay refuses until flag 4 opens Ghost's lockbox, so no text may send the player
// there first or call it the last job while the box is shut.
const LOCKBOX = /Ghost's log.*lockbox.*Then the boardroom|Ghost's log.*lockbox.*then the boardroom/;
for (const routeName of ['paid', 'paidDeal', 'keys', 'offStab', 'offDead']) {
    test(`${routeName}: lockbox still shut, the one boardroom text gives the lockbox first`, () => {
        const s = play(routeName, 'unknown');
        assert.equal(boardroom(s).length, 1, show(s));
        assert.match(boardroom(s)[0].message, LOCKBOX, show(s));
    });
    test(`${routeName}: lockbox open, no text mentions it`, () => {
        for (const badge of ['unread', 'read', 'namedBefore']) {
            const s = play(routeName, badge);
            assert.ok(boardroom(s).every((q) => !/lockbox/.test(q.message)), show(s));
        }
    });
}
test('the lockbox opened before the pointer lands: the pointer is dropped, not stale', () => {
    const s = play('paid', 'unknown', {
        hook: (x) => { if (x.now() === 40_000) { x.set('flag_ghost_log_submitted', true); x.task('submit_ghost_log_flag'); } }
    });
    assert.equal(s.got.filter((q) => /lockbox/.test(q.message)).length, 0, show(s));
});
test("the badge number and flag 4 arrive together, so 'no badge' always means the lockbox is shut", () => {
    const setters = HAX.filter((m) => m.setGlobal?.insider_badge_id_found);
    assert.deepEqual(setters.map((m) => m.eventPattern), ['objective_task_completed:submit_ghost_log_flag']);
});

test('Change 1: the insider thread texts carry only new facts', () => {
    const msg = (pattern) => HAX.filter((m) => m.eventPattern === pattern && m.sendTimedMessage).map((m) => m.sendTimedMessage.message);
    assert.deepEqual(msg('global_variable_changed:val_opened_office'),
        ["That'll hold. My guess: someone didn't want you on that backup server. Find out what's on it."]);
    assert.deepEqual(msg('global_variable_changed:insider_evidence_partial'),
        ["That's filed with the rest. Ghost's files on the backup server should name the badge."]);
});

test('bed4_news_settled: survives a fresh init, fires 15 s after the window closes, and reloads correctly', () => {
    const timer = SC.timers.find((t) => t.id === 'bed4_news_settled');
    assert.equal(timer, SC.timers.at(-1));
    const make = (globals, saved) => {
        window.gameState = { globalVariables: { ...globals } };
        window.eventDispatcher = { on() {}, off() {}, emit() {} };
        return quietly(() => new ScenarioTimerDispatcher({ timers: [timer] }, { saved }));
    };
    const fresh = make(SC.globalVariables);
    assert.ok(!fresh.isDone(timer.id));
    assert.equal(fresh.getTimerStartTime(timer), null);

    const s = sim();
    s.set('bed4_crisis_live', true);
    s.advance(5000);
    s.set('bed4_window_closed', true);
    s.advance(14_000);
    assert.equal(s.G.bed4_crisis_live, true);
    s.advance(1500);
    assert.equal(s.G.bed4_crisis_live, false);
    assert.equal(s.G.bed4_news_settled, true);

    const after = { ...SC.globalVariables, bed4_window_closed: true, bed4_crisis_live: true };
    const resumed = make(after, { elapsedMs: 200_000, fired: [], started: { [timer.id]: 10_000 } });
    assert.ok(!resumed.isDone(timer.id));
    const left = resumed.getTimerStartTime(timer) + timer.delayMs - Date.now();
    assert.ok(left > 3000 && left <= 5000, `resumes with about 5 s left, not ${left}`);

    const done = make({ ...after, bed4_crisis_live: false, bed4_news_settled: true }, { fired: [timer.id] });
    assert.ok(done.isDone(timer.id));
});

test('no m02 timer is born already done (every setGlobal key at its target at game start)', () => {
    for (const t of SC.timers) {
        const entries = Object.entries(t.setGlobal || {});
        if (!entries.length) continue;
        assert.ok(entries.some(([k, v]) => SC.globalVariables[k] !== v), `${t.id} would be skipped at init`);
    }
});
