// m10 row 11: ENTROPY acts when the second share dies. Killing Zero Day's share at the console sets
// zd_counter_trace (a mapping on agent_0x99); closing that chat (or re-entering the hall after a
// reload) recalls the hall guards: the stand-down is cleared, both resume their patrols, one of them
// barks, and a recalled guard who sees the player opens at its _recalled knot. The conditions are
// run under the engine's own safeEvaluateCondition (npc-manager.js).
// Run with: node test/js/m10-counter-trace-recall-mappings.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');

const script = `require 'json'; require 'erb'
require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
b = BreakEscape::ScenarioBinding.new({}).get_binding
puts ERB.new(File.read(${JSON.stringify(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'))})).result(b)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 28 });
assert.equal(r.status, 0, r.stderr);
const scenario = JSON.parse(r.stdout);

const tmp = mkdtempSync(join(tmpdir(), 'm10-recall-'));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(tmp, 'npc-los.mjs'), readFileSync(join(js, 'systems/npc-los.js'), 'utf8'));
writeFileSync(join(tmp, 'talk-busy.mjs'), readFileSync(join(js, 'systems/talk-busy.js'), 'utf8'));
writeFileSync(join(tmp, 'timed-text-hold.js'), readFileSync(join(js, 'systems/timed-text-hold.js'), 'utf8'));
writeFileSync(join(tmp, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(tmp, 'npc-manager.mjs'),
    readFileSync(join(js, 'systems/npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
globalThis.window = { gameState: { globalVariables: {} } };
const quiet = { ...console };
console.log = console.warn = console.info = () => {};
const { safeEvaluateCondition } = await import(pathToFileURL(join(tmp, 'npc-manager.mjs')).href);
Object.assign(console, quiet);
const holds = (cond, globalVars, data = {}) => {
    globalThis.window = { gameState: { globalVariables: globalVars } };
    console.error = () => {};
    try { return safeEvaluateCondition(cond, data); } finally { console.error = quiet.error; }
};

const npcs = [];
(function walk(node) {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') { if (node.npcType) npcs.push(node); Object.values(node).forEach(walk); }
})(scenario);
const npc = (id) => { const n = npcs.find((x) => x.id === id); assert.ok(n, id); return n; };
const a = npc('hall_guard_a');
const b = npc('hall_guard_b');

test("R11.1 setter: agent_0x99's appended row sets zd_counter_trace on the Zero Day console kill only", () => {
    const m = npc('agent_0x99').eventMappings[354];   // landed rows never move
    assert.equal(m.eventPattern, 'global_variable_changed:head_start_killed');
    assert.deepEqual(m.setGlobal, { zd_counter_trace: true });
    assert.equal(m.onceOnly, true);
    assert.equal(holds(m.condition, {}, { value: 'zero_day' }), true);
    for (const value of ['ghost', 'trace', '']) assert.equal(holds(m.condition, {}, { value }), false, value);
});

test('R11.2: the schedule terminal shows the banner first once the trace is set', () => {
    const found = [];
    (function walk(node) {
        if (Array.isArray(node)) node.forEach(walk);
        else if (node && typeof node === 'object') { if (node.id === 'schedule_terminal') found.push(node); Object.values(node).forEach(walk); }
    })(scenario);
    const [first] = found[0].observationVariants;
    assert.match(first.value, /COUNTER-TRACE/);
    assert.equal(holds(first.condition, { zd_counter_trace: true }), true);
    assert.equal(holds(first.condition, { zd_counter_trace: false }), false);
});

test('globals are declared false and both guards record their KO', () => {
    for (const g of ['zd_counter_trace', 'zd_guards_recalled', 'zd_recall_heard', 'hall_a_ko', 'hall_b_ko']) assert.equal(scenario.globalVariables[g], false, g);
    assert.equal(a.globalVarOnKO, 'hall_a_ko');
    assert.equal(b.globalVarOnKO, 'hall_b_ko');
});

test('R11.3 state row and twin: on guard A only, once, clear the stand-down and resume both patrols', () => {
    for (const eventPattern of ['conversation_closed:agent_0x99', 'room_entered:server_hall']) {
        const rows = a.eventMappings.filter((m) => m.eventPattern === eventPattern && m.setGlobal?.zd_guards_recalled);
        assert.equal(rows.length, 1, eventPattern);
        const [m] = rows;
        assert.equal(m.onceOnly, true);
        assert.deepEqual(m.setGlobal, { hall_guards_stood_down: false, zd_guards_recalled: true });
        assert.deepEqual(m.actions, ['hall_guard_a', 'hall_guard_b'].map((n) => ({ type: 'resume_patrol', npc: n })));
        assert.equal(holds(m.condition, { zd_counter_trace: true }), true);
        assert.equal(holds(m.condition, { zd_counter_trace: false }), false, 'no counter-trace');
        assert.equal(holds(m.condition, { zd_counter_trace: true, zd_guards_recalled: true }), false, 'already recalled');
        assert.equal(holds(m.condition, { zd_counter_trace: true, closing_done: true }), false, 'after the end');
        assert.equal(b.eventMappings.some((x) => x.setGlobal?.zd_guards_recalled), false, 'not on guard B');
    }
});

const barks = [a, b].flatMap((n) => n.eventMappings
    .filter((m) => m.eventPattern === 'global_variable_changed:zd_guards_recalled')
    .map((m) => ({ ...m, speaker: n.id })));
const speakers = (vars) => barks.filter((m) => holds(m.condition, vars, { value: true })).map((m) => m.speaker);

test('R11.3 bark rows: explicit fields', () => {
    assert.equal(barks.length, 3);
    for (const m of barks) {
        assert.equal(m.onceOnly, true);
        assert.equal(m.cooldown, 0);
        assert.equal(m.barkDelay, 2500);
        assert.equal(m.bark, "Desk says someone's been at the console. Eyes open.");
        assert.equal(holds(m.condition, {}, { value: false }), false);
    }
});

test('R11.3 bark rows: exactly one live, free guard speaks, or nobody', () => {
    assert.deepEqual(speakers({}), ['hall_guard_a'], 'A speaks');
    assert.deepEqual(speakers({ hall_a_ko: true }), ['hall_guard_b'], 'A KO\'d');
    assert.deepEqual(speakers({ hall_a_ko: true, hall_a_engaged: true }), ['hall_guard_b'], 'A KO\'d after turning');
    assert.deepEqual(speakers({ hall_a_engaged: true }), ['hall_guard_b'], 'A engaged');
    assert.deepEqual(speakers({ hall_a_ko: true, hall_b_ko: true }), [], 'both KO\'d');
    assert.deepEqual(speakers({ hall_a_ko: true, hall_b_engaged: true }), [], 'A KO\'d, B engaged');
    assert.deepEqual(speakers({ hall_a_engaged: true, hall_b_ko: true }), [], 'A engaged, B KO\'d');
    assert.deepEqual(speakers({ hall_b_ko: true }), ['hall_guard_a'], 'B KO\'d does not silence A');
    assert.deepEqual(speakers({ closing_done: true }), [], 'after the end');
});

test('R11.3 bark rows: nobody barks the lead-in once a guard has said the desk line', () => {
    for (const vars of [{}, { hall_a_ko: true }, { hall_a_engaged: true }]) {
        assert.deepEqual(speakers({ ...vars, zd_recall_heard: true }), [], JSON.stringify(vars));
    }
});

for (const [n, wv] of [[a, 'hall_a'], [b, 'hall_b']]) {
    test(`R11.4 ${wv}: the recalled sight row is once only, claims the floor, and takes over from the first-sight row`, () => {
        const rows = n.eventMappings.filter((x) => x.targetKnot === `${wv}_recalled`);
        assert.equal(rows.length, 1);
        const [m] = rows;
        assert.equal(m.eventPattern, `player_spotted:${n.id}`);
        assert.deepEqual(m.setGlobal, { [`${wv}_has_floor`]: true });
        assert.equal(m.targetKnot, `${wv}_recalled`);
        assert.equal(m.onceOnly, true);
        assert.equal(m.cooldown, 30000);
        assert.equal(m.delayMs, wv === 'hall_b' ? 4000 : undefined);
        const recalled = { zd_guards_recalled: true, hall_guards_stood_down: false, [`${wv}_warnings`]: 0, [`${wv}_engaged`]: false, [`${wv}_backed_off`]: false };
        assert.equal(holds(m.condition, recalled), true);
        assert.equal(holds(m.condition, { ...recalled, zd_guards_recalled: false }), false);
        for (const [k, v] of [['hall_guards_stood_down', true], [`${wv}_warnings`, 1], [`${wv}_engaged`, true], [`${wv}_backed_off`, true], ['closing_done', true],
            ['hall_a_has_floor', true], ['hall_b_has_floor', true], ['hall_recall_grace', true]]) {
            assert.equal(holds(m.condition, { ...recalled, [k]: v }), false, k);
        }
        const first = n.eventMappings.find((x) => x.targetKnot === wv && x.eventPattern.startsWith('player_spotted'));
        assert.equal(holds(first.condition, { hall_guards_stood_down: false, [`${wv}_warnings`]: 0, zd_guards_recalled: false }), true);
        assert.equal(holds(first.condition, { hall_guards_stood_down: false, [`${wv}_warnings`]: 0, zd_guards_recalled: true }), false, 'no two chats');
    });
}

// Recall pile-up (PX row 11 M1). A small model of the engine's dispatch over the real rows of both hall guards and
// Quintero: rows run in order; a row's setGlobal is written in the same call as its condition check, every key before
// any is announced, and each key emits global_variable_changed even if unchanged (npc-manager.js
// _applyMappingSetGlobal; a key a listener has since changed is skipped); a delayMs row is scheduled only if it
// would fire then, is not scheduled twice, waits while a chat is open and re-checks when it runs (_scheduleDelayedMapping);
// the sight watcher sends nothing while a chat is open and sends a sighting that began during it when it closes
// (npc-sight-challenge.js); a chat asked for while another is open waits its turn. A chat with nothing ahead of it
// opens 500 ms after it is asked for, and delayed rows still run in that gap (_queueScriptedConversation). A delayed
// row keeps the event data it was scheduled with. The watcher's own cooldown is the guards' 30 s: every sighting it
// sends starts it, refused or not, and it restarts when the chat of a guard who has sighted closes. The ink's writes
// are played by hand.
class Hall {
    constructor(vars = {}) {
        this.G = { ...scenario.globalVariables, zd_counter_trace: true, zd_guards_recalled: true, hall_team_present: true, breach_open: true, ...vars };
        this.t = 0; this.fired = new Map(); this.pending = new Map(); this.chat = null; this.queue = []; this.sightings = new Set();
        this.opened = []; this.barks = []; this.sighted = new Map();
        this.rows = [a, b, npc('quintero_hall')].flatMap((n) => n.eventMappings.map((m, i) => ({ n, m, key: `${n.id}:${i}` })));
    }
    wouldFire({ m, key }, data) {
        const f = this.fired.get(key);
        if (f && m.onceOnly) return false;
        if (f && this.t - f.last < (m.cooldown ?? 5000)) return false;
        return !m.condition || holds(m.condition, this.G, data);
    }
    emit(pattern, data = {}) {
        for (const row of this.rows.filter((r) => r.m.eventPattern === pattern)) {
            if (row.m.delayMs > 0) {
                if (!this.pending.has(row.key) && this.wouldFire(row, data)) this.pending.set(row.key, { row, data, at: this.t + row.m.delayMs });
            } else this.run(row, data);
        }
    }
    run(row, data) {
        if (!this.wouldFire(row, data)) return;
        this.fired.set(row.key, { last: this.t });
        const { m, n } = row;
        if (m.bark) this.barks.push(`${n.id}: ${m.bark}`);
        this.write(m.setGlobal || {});
        if (m.conversationMode) {
            const c = { who: n.id, knot: m.targetKnot, delay: 500 };
            if (this.chat) this.queue.push(c); else this.open(c);
        }
    }
    write(values) {
        const entries = Object.entries(values);
        for (const [k, v] of entries) this.G[k] = v;
        for (const [k, v] of entries) if (this.G[k] === v) this.emit(`global_variable_changed:${k}`, { value: v });
    }
    set(k, v) { this.write({ [k]: v }); }
    open(c) {
        this.chat = { ...c, openAt: this.t + (c.delay || 0) };
        if (!c.delay) this.start();
    }
    start() {
        const c = this.chat;
        delete c.openAt;
        const wv = c.who.replace('hall_guard_', 'hall_');
        if (this.G[`${wv}_ko`]) { this.chat = null; return; }   // dropped at open: a knocked-out NPC cannot chat (npcDown)
        this.opened.push(c.knot);
        // the knots count before the line, so an X close still counts
        if (c.knot.endsWith('_recalled') || (c.knot.endsWith('_final') && this.G[`${wv}_warnings`] < 2)) {
            this.set(`${wv}_warnings`, this.G[`${wv}_warnings`] + 1);
            this.set('zd_recall_heard', true);
        }
    }
    choose(choice) {
        while (this.chat?.openAt !== undefined) this.advance(100);
        const wv = this.chat.who.replace('hall_guard_', 'hall_');
        if (choice === 'backoff') this.set(`${wv}_backed_off`, true);
        if (choice === 'fight') this.set(`${wv}_engaged`, true);
        const { who } = this.chat;
        this.chat = null;
        if (this.sighted.has(who)) this.sighted.set(who, this.t);
        this.emit(`conversation_closed:${who}`);
        if (this.queue.length) this.open(this.queue.shift());
        if (!this.chat) { const seen = [...this.sightings]; this.sightings.clear(); seen.forEach((g) => this.spot(g)); }
    }
    // the player taps a guard: no row, no floor claim
    tap(who) { this.open({ who, knot: 'tapped' }); }
    spot(gid) {
        if (this.chat && this.chat.openAt === undefined) { this.sightings.add(gid); return; }
        if (this.sighted.has(gid) && this.t - this.sighted.get(gid) < 30000) return;
        this.sighted.set(gid, this.t);
        this.emit(`player_spotted:${gid}`);
    }
    advance(ms) {
        for (const end = this.t + ms; this.t < end;) {
            this.t += 100;
            if (this.chat?.openAt <= this.t) this.start();
            for (const [key, p] of [...this.pending]) {
                if (p.at > this.t) continue;
                if (this.chat && this.chat.openAt === undefined) { p.at = this.t + 500; continue; }
                this.pending.delete(key);
                this.run(p.row, p.data);
            }
        }
    }
}

test('pile-up: two sightings in the same tick open one chat, whichever guard is first', () => {
    const h = new Hall();
    h.spot('hall_guard_a'); h.spot('hall_guard_b'); h.advance(5000);
    assert.deepEqual(h.opened, ['hall_a_recalled']);
    const h2 = new Hall();
    h2.spot('hall_guard_b'); h2.spot('hall_guard_a'); h2.advance(5000);
    assert.deepEqual(h2.opened, ['hall_a_recalled'], 'B\'s 4 s re-check finds the floor taken');
    h2.choose('backoff'); h2.advance(1000);
    assert.deepEqual(h2.opened, ['hall_a_recalled'], 'nor does B\'s waiting sighting open on the close (grace)');
    assert.equal(h2.G.hall_b_warnings, 0, 'B never warned, so nothing counted');
});

test('pile-up: A seen during B\'s chat does not cut in or reopen on the close; B backs up with one line', () => {
    const h = new Hall();
    h.spot('hall_guard_b'); h.advance(4500);
    assert.deepEqual(h.opened, ['hall_b_recalled']);
    h.spot('hall_guard_a'); h.advance(16000);
    assert.deepEqual(h.opened, ['hall_b_recalled'], 'no chat over the open one');
    h.choose('backoff');
    assert.deepEqual(h.opened, ['hall_b_recalled'], 'A\'s sighting is spent in the grace');
    assert.deepEqual(h.barks, ['hall_guard_a: You heard her. Off this floor.']);
    assert.equal(h.G.hall_a_warnings, 0);
});

test('pile-up: the second guard speaks only after the grace, on a fresh sighting, with its own opener', () => {
    const h = new Hall();
    h.spot('hall_guard_a'); h.choose('backoff');
    assert.deepEqual(h.barks, ['hall_guard_b: You heard him. Off this floor.']);
    h.advance(10000); h.spot('hall_guard_b'); h.advance(4500);
    assert.deepEqual(h.opened, ['hall_a_recalled'], 'seen in the grace: spent');
    h.advance(26000); h.spot('hall_guard_b'); h.advance(4500);
    assert.deepEqual(h.opened, ['hall_a_recalled', 'hall_b_recalled'], 'after the grace: B\'s first recalled chat, not _final');
    h.choose('backoff');
    assert.equal(h.barks.length, 1, 'the backing line plays once');
});

test('pile-up: closing with X still counts as the one warning and is no free pass', () => {
    const h = new Hall();
    h.spot('hall_guard_a'); h.choose('x');
    assert.equal(h.G.hall_a_warnings, 1);
    assert.deepEqual(h.barks, [], 'no backing line for a chat the player never answered');
    h.advance(31000); h.spot('hall_guard_a'); h.advance(1900);
    assert.deepEqual(h.opened, ['hall_a_recalled'], 'A waits 2 s before he speaks up');
    h.advance(700);
    assert.deepEqual(h.opened, ['hall_a_recalled', 'hall_a_final']);
    assert.equal(h.G.hall_a_warnings, 2);
});

test('pile-up: the floor never sticks (KO, turning, a dropped chat, a reload)', () => {
    // KO of the guard holding the floor while his chat waits behind another
    const h = new Hall();
    h.chat = { who: 'someone_else' };   // already open
    h.emit('player_spotted:hall_guard_a');
    assert.equal(h.G.hall_a_has_floor, true);
    h.set('hall_a_ko', true);
    assert.equal(h.G.hall_a_has_floor, false);
    h.choose('x');
    assert.deepEqual(h.opened, [], 'the KO\'d guard\'s chat is dropped at open');
    h.advance(16000); h.spot('hall_guard_b'); h.advance(4500);
    assert.deepEqual(h.opened, ['hall_b_recalled']);
    // turning hostile in the chat
    const f = new Hall();
    f.spot('hall_guard_a'); f.choose('fight');
    assert.equal(f.G.hall_a_has_floor, false);
    f.advance(16000); f.spot('hall_guard_b'); f.advance(4500);
    assert.deepEqual(f.opened, ['hall_a_recalled', 'hall_b_recalled']);
    // a claim whose chat never opens lapses after 20 s
    const d = new Hall();
    d.set('hall_b_has_floor', true); d.advance(20500);
    assert.equal(d.G.hall_b_has_floor, false);
    // a reload with the floor saved (its timer is gone): entering the hall clears it
    const r = new Hall({ hall_a_has_floor: true });
    r.emit('room_entered:server_hall');
    assert.equal(r.G.hall_a_has_floor, false);
    r.spot('hall_guard_b'); r.advance(4500);
    assert.deepEqual(r.opened, ['hall_b_recalled']);
});

test('grace saved over a reload: entering the hall starts its 15 s again, so it holds and does not strand', () => {
    const h = new Hall({ hall_recall_grace: true });
    h.emit('room_entered:server_hall');
    h.advance(14000);
    assert.equal(h.G.hall_recall_grace, true, 'not cleared by the entry');
    h.advance(1500);
    assert.equal(h.G.hall_recall_grace, false, 'ends 15 s after the entry');
});

test('grace and a step out and back: the running timer is neither cut nor stretched', () => {
    const h = new Hall();
    h.spot('hall_guard_a'); h.choose('x');
    h.advance(5000);
    h.emit('room_exited', { roomId: 'server_hall' }); h.emit('room_entered:server_hall');
    assert.equal(h.G.hall_recall_grace, true, 're-entry keeps the grace');
    h.spot('hall_guard_b'); h.advance(4500);
    assert.deepEqual(h.opened, ['hall_a_recalled'], 'B is held, so no chat can straddle an older timer');
    h.advance(6000);
    assert.equal(h.G.hall_recall_grace, false, 'ends 15 s after the close, not after the re-entry');
    h.emit('room_entered:server_hall'); h.advance(100);
    assert.equal(h.G.hall_recall_grace, false, 'entry does not start a grace of its own');
    // B's next fresh sighting opens, and the grace after its chat runs the full 15 s
    h.advance(20000); h.spot('hall_guard_b'); h.advance(4500);
    h.advance(20000); h.choose('backoff'); h.advance(14000);
    assert.equal(h.G.hall_recall_grace, true);
    h.spot('hall_guard_a'); h.advance(500);
    assert.deepEqual(h.opened, ['hall_a_recalled', 'hall_b_recalled']);
});

test('F-R2-2: entering the hall after the recall sets hall_left, with no room_exited seen', () => {
    const h = new Hall();
    h.emit('room_entered:server_hall');
    assert.equal(h.G.hall_left, true);
    h.tap('hall_guard_b'); h.choose('x');
    assert.equal(h.G.hall_left, false, 'until the next chat closes');
    const pre = new Hall({ zd_counter_trace: false, zd_guards_recalled: false });
    pre.emit('room_entered:server_hall');
    assert.equal(pre.G.hall_left, false, 'not before the recall');
    const onEntry = new Hall({ zd_guards_recalled: false });
    onEntry.emit('room_entered:server_hall');
    assert.deepEqual([onEntry.G.zd_guards_recalled, onEntry.G.hall_left], [true, true], 'recalled by this very entry');
});

test('pile-up: before the recall nothing changes (no floor, no grace)', () => {
    const h = new Hall({ zd_counter_trace: false, zd_guards_recalled: false, hall_a_warnings: 1, hall_recall_grace: true, hall_b_has_floor: true });
    h.spot('hall_guard_a'); h.advance(500);
    assert.deepEqual(h.opened, ['hall_a_final']);
    h.choose('backoff');
    assert.deepEqual(h.barks, []);
});

test('pile-up F1: any close of a recalled guard\'s chat starts the grace, floor or no floor', () => {
    const h = new Hall();
    h.tap('hall_guard_b'); h.choose('x');
    assert.equal(h.G.hall_recall_grace, true);
    const off = new Hall({ hall_guards_stood_down: true });
    off.tap('hall_guard_b'); off.choose('x');
    assert.equal(off.G.hall_recall_grace, false, 'not once stood down');
});

test('F2: hall_left is set by leaving the hall after the recall and cleared by the next hall-guard chat', () => {
    assert.equal(scenario.globalVariables.hall_left, false);
    const h = new Hall();
    h.emit('room_exited', { roomId: 'server_room' });
    assert.equal(h.G.hall_left, false);
    h.emit('room_exited', { roomId: 'server_hall' });
    assert.equal(h.G.hall_left, true);
    h.tap('hall_guard_a'); h.choose('x');
    assert.equal(h.G.hall_left, false);
    const pre = new Hall({ zd_guards_recalled: false });
    pre.emit('room_exited', { roomId: 'server_hall' });
    assert.equal(pre.G.hall_left, false);
});

test('F3: no backing line from a guard whose own chat is still waiting to open', () => {
    const h = new Hall();
    h.spot('hall_guard_a');   // A has the floor; his chat opens in 500 ms
    const waiting = h.chat;
    h.tap('hall_guard_b'); h.queue.push(waiting); h.choose('backoff');
    assert.deepEqual(h.barks, []);
    assert.equal(h.G.hall_recall_backup_done, false, 'the line is not spent');
});

test('m-c: Quintero says once that the guards were called back, when one refuses the wave or turns', () => {
    const h = new Hall({ hall_were_stood_down: true });
    h.set('hall_a_wave_refused', true);
    assert.deepEqual(h.barks, [], 'not while the refusing chat is open');
    h.emit('conversation_closed:hall_guard_a');
    h.set('hall_b_engaged', true);
    assert.deepEqual(h.barks, ["quintero_hall: Their desk called them back. We can't clear them for you now."]);
    const off = new Hall({ hall_were_stood_down: true, quintero_ko: true });
    off.set('hall_b_wave_refused', true); off.emit('conversation_closed:hall_guard_b');
    assert.deepEqual(off.barks, [], 'not from a knocked-out Quintero');
    const pre = new Hall({ hall_were_stood_down: true, zd_guards_recalled: false });
    pre.set('hall_a_engaged', true);
    assert.deepEqual(pre.barks, [], 'not before the recall');
    const never = new Hall();
    never.set('hall_a_wave_refused', true); never.emit('conversation_closed:hall_guard_a');
    never.set('hall_b_engaged', true);
    assert.deepEqual(never.barks, [], 'not when the team never stood them down');
});
