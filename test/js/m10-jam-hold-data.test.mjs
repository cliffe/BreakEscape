// m10 jam hold, data half. Renders the real scenario ERB (no DB needed) and pins which mappings hold while HaX is
// jammed and which keep dropping. Run with: node test/js/m10-jam-hold-data.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const scenario = skip ? null : render();
const hax = () => {
    let found = null;
    const walk = (o) => {
        if (found) return;
        if (Array.isArray(o)) o.forEach(walk);
        else if (o && typeof o === 'object') { if (o.id === 'agent_0x99' && Array.isArray(o.eventMappings)) found = o; else Object.values(o).forEach(walk); }
    };
    walk(scenario);
    return found;
};
const held = () => hax().eventMappings.filter((m) => m.holdWhileGlobal === 'hax_jammed');

// handler index (the once-only key's tail, never moved: new rows go last) | eventPattern | start of the message or the call's knot
const HELD = [
    '162|global_variable_changed:share_zero_day|Your trace is gone',
    '170|global_variable_changed:flag2_submitted|The cells get an early copy',
    '180|object_interacted|There\'s the reply Netherton',
    '181|object_interacted|It isn\'t going out from here',
    '196|global_variable_changed:mercer_fighting|gallery_open_call',
    '198|global_variable_changed:gallery_open|gallery_open_call',
    '252|global_variable_changed:clue_door_log|Ten past two',
    '253|global_variable_changed:clue_door_log|The log says Malhotra',
    '263|global_variable_changed:officer_out|Sheriff\'s asking',
    '266|global_variable_changed:casualty_sheet_read|Copy just the encoded strip',
    '267|global_variable_changed:sleeper_caught|Her cracker matches',
    '269|global_variable_changed:casualty_sheet_read|Upper and lower case',
    '270|global_variable_changed:casualty_sheet_read|Upper and lower case',
    '271|global_variable_changed:clue_bench_log|That\'s a cloner',
    '273|global_variable_changed:clue_bench_log|Have a look at that rack',
    '274|global_variable_changed:clue_bench_log|All three point the same way',
    '275|global_variable_changed:clue_bench_log|Malhotra\'s badge sat',
    '276|global_variable_changed:clue_alibi|All three point the same way',
    '277|global_variable_changed:clue_door_log|All three point the same way',
    '303|global_variable_changed:fp_darren_struck|Darren and Sofia',
    '304|global_variable_changed:fp_sofia_struck|Darren and Sofia',
    '307|conversation_closed:ghost_phone|That was Ghost on the handset',
    '308|conversation_closed:ghost_phone|That was Ghost on the handset',
    '315|conversation_closed:ghost_phone|Ghost\'s stopped selling',
    '316|room_entered:server_hall|Their head start is set',
    '317|global_variable_changed:flag2_submitted|Their head start is set'
];
const keyOf = (m, i) => `${i}|${m.eventPattern}|${(m.sendTimedMessage?.message || m.targetKnot || '').slice(0, HELD.find((h) => h.startsWith(`${i}|`))?.split('|')[2].length || 20)}`;

test('exactly the 26 pinned mappings hold while jammed, none of them also drops on the jam', { skip }, () => {
    const all = hax().eventMappings;
    const got = all.map((m, i) => (m.holdWhileGlobal === 'hax_jammed' ? keyOf(m, i) : null)).filter(Boolean);
    assert.deepEqual(got, HELD);
    for (const m of all.filter((x) => x.holdWhileGlobal)) assert.equal(m.holdWhileGlobal, 'hax_jammed');
    for (const i of HELD.map((h) => Number(h.split('|')[0]))) {
        const m = all[i];
        assert.ok(!/hax_jammed/.test(m.condition || ''), `${i} ${m.eventPattern}: condition still reads hax_jammed`);
        assert.notEqual(m.sendTimedMessage?.skipIfGlobal, 'hax_jammed', `${i}: skipIfGlobal hax_jammed`);
    }
});

test('held HaX calls keep hax_jammed in their ringWhile and callbackWhen', { skip }, () => {
    const calls = held().filter((m) => m.conversationMode === 'phone-chat');
    assert.equal(calls.length, 2, 'the two gallery_open_call mappings');
    for (const m of calls) {
        const ring = JSON.stringify(m.ring || {});
        assert.ok(ring.includes('!globalVars.hax_jammed'), `${m.targetKnot}: ring no longer drops a call that was ringing as the jam began`);
    }
});

test('every other live HaX mapping that read hax_jammed still does', { skip }, () => {
    const others = hax().eventMappings.filter((m) => m.holdWhileGlobal !== 'hax_jammed' && /hax_jammed/.test(JSON.stringify(m)));
    assert.ok(others.length >= 40, `expected the place-tied mappings to keep their guard, found ${others.length}`);
    for (const m of others) assert.equal(m.holdWhileGlobal, undefined);
});

test('the mapping total is pinned and the held rows are in order', { skip }, () => {
    const all = hax().eventMappings;
    assert.equal(all.length, 355,'a new row goes last; if this moves, check check_mapping_index_drift.rb');
    const idx = all.map((m, i) => (m.holdWhileGlobal ? i : -1)).filter((i) => i >= 0);
    assert.deepEqual(idx, HELD.map((h) => Number(h.split('|')[0])));
});

const ev = (cond, g) => new Function('globalVars', 'data', 'value', `return (${cond})`)(g, {}, true);

test('MN-2: the clear no longer tells the trace text; only the stagger (held row) and a reload (appended twin) do', { skip }, () => {
    const all = hax().eventMappings;
    const rows = all.map((m, i) => [m, i]).filter(([m]) => /^Your trace is gone/.test(m.sendTimedMessage?.message || ''));
    // PX R6 t4 appended the Voltage room_exited row after these, and row 11 the counter-trace setter, so the twin sits fifth from last.
    assert.deepEqual(rows.map(([, i]) => i), [162, 163, all.length - 5]);
    const [held, dead, twin] = rows.map(([m]) => m);
    assert.equal(held.holdWhileGlobal, 'hax_jammed');
    assert.equal(dead.eventPattern, 'global_variable_changed:hax_jammed');
    assert.equal(dead.condition, 'false', 'the clear must not deliver outside the stagger');
    assert.equal(twin.eventPattern, 'game_loaded');
    assert.equal(twin.holdWhileGlobal, undefined);
    const lost = { share_zero_day: 'stopped', head_start_killed: 'trace', trace_loss_told: false };
    assert.equal(ev(twin.condition, lost), true, 'a hold lost with the page is told after the reload');
    assert.equal(ev(twin.condition, { ...lost, trace_loss_told: true }), false, 'spent once the held row has told it');
});

test('MN-3: a game_loaded backstop for the held gallery call goes last and is spent by the latch', { skip }, () => {
    const all = hax().eventMappings;
    const callRows = all.filter((m) => m.targetKnot === 'gallery_open_call');
    assert.equal(callRows.length, 5, 'two held rows, the deferred reload row, the reload backstop, the jam-clear re-offer');
    for (const m of callRows) assert.equal(m.setGlobal?.gallery_call_sent, true, `${m.eventPattern} must set the latch`);
    const backstops = callRows.filter((m) => m.eventPattern === 'game_loaded' && !('gallery_call_deferred' in m.setGlobal));
    assert.equal(backstops.length, 1, 'one reload backstop (the deferred reload row is the one that clears gallery_call_deferred)');
    const last = backstops[0];
    assert.ok(all.indexOf(last) >= all.length - 5,'appended after the pre-fix rows');
    const base = { gallery_open: true, gallery_call_sent: false, gallery_call_deferred: false, mercer_fighting: false, outer_lock_open: false, head_start_out: '' };
    assert.equal(ev(last.condition, base), true, 'a reload in the gallery with the call still owed rings it');
    assert.equal(ev(last.condition, { ...base, gallery_call_sent: true }), false, 'no double ring once it went');
    assert.equal(ev(last.condition, { ...base, gallery_call_deferred: true }), false, 'the deferred reload row owns that case');
    assert.equal(ev(last.condition, { ...base, outer_lock_open: true }), false);
    // The Voltage room_exited row (PX R6 t4) and the row 11 counter-trace setter were appended after this one.
    const reoffer = all[all.length - 3];
    assert.equal(reoffer.targetKnot, 'gallery_open_call');
    assert.equal(reoffer.eventPattern, 'global_variable_changed:hax_jammed');
    assert.equal(reoffer.onceOnly, undefined, 'latched by gallery_call_sent, so a second quiet drop is re-offered');
    assert.equal(reoffer.cooldown, 0);
    const evv = (cond, g, value) => new Function('globalVars', 'data', 'value', `return (${cond})`)(g, {}, value);
    assert.equal(evv(reoffer.condition, base, false), true, 'a call dropped quietly by the jam is re-offered when it clears');
    assert.equal(evv(reoffer.condition, base, true), false, 'never while the jam goes on');
    assert.equal(evv(reoffer.condition, { ...base, gallery_call_sent: true }, false), false, 'no double ring once it went');
    assert.equal(evv(reoffer.condition, { ...base, gallery_call_deferred: true }, false), false);
    // R3 Major: with the jam on at gallery_open, the held row and the re-offer both wait for the clear. The re-offer rings
    // first (no release lead); the held row must then be dropped at release by the latch, not ring the call a second time.
    const heldOpen = callRows.find((m) => m.eventPattern === 'global_variable_changed:gallery_open' && m.holdWhileGlobal === 'hax_jammed');
    assert.ok(heldOpen, 'the held gallery_open call row');
    assert.equal(evv(heldOpen.condition, base, true), true, 'the gallery opening rings the call');
    assert.equal(evv(heldOpen.condition, { ...base, gallery_call_sent: true }, true), false, 'released after the re-offer rang: dropped, no second ring');
});

// A held row is now saved and restored on a reload (jam-hold-persist.test.mjs), so on the reload both the restored held row
// and its game_loaded twin can come due. Whichever runs first must leave the other's condition false through its setGlobal.
test('held rows restored on a reload never double with their game_loaded twins', { skip }, () => {
    const all = hax().eventMappings;
    const evv = (m, g, value) => new Function('globalVars', 'data', 'value', `return (${m.condition})`)(g, {}, value);
    const after = (m, g) => ({ ...g, ...m.setGlobal });
    const pairs = [
        // [held row, its value at the event, twin, a state in which both are due]
        [162, 'stopped', 350, { share_zero_day: 'stopped', head_start_killed: 'trace', trace_loss_told: false }],
        [198, true, 351, { gallery_open: true, gallery_call_sent: false, gallery_call_deferred: false, mercer_fighting: false, outer_lock_open: false, head_start_out: '' }],
        [196, false, 197, { gallery_open: true, gallery_call_sent: false, gallery_call_deferred: true, mercer_fighting: false, outer_lock_open: false, head_start_out: '' }]
    ];
    for (const [hi, value, ti, state] of pairs) {
        const held = all[hi], twin = all[ti];
        assert.equal(held.holdWhileGlobal, 'hax_jammed', `${hi} is a held row`);
        assert.equal(twin.eventPattern, 'game_loaded', `${ti} is a reload twin`);
        assert.equal(evv(held, state, value), true, `${hi} is due in the test state`);
        assert.equal(evv(twin, state, true), true, `${ti} is due in the test state`);
        assert.equal(evv(twin, after(held, state), true), false, `${hi} ran first: twin ${ti} must not deliver again`);
        assert.equal(evv(held, after(twin, state), value), false, `twin ${ti} ran first: restored ${hi} must drop at release`);
    }
    // The cross pairs: the gallery call's two held rows against the other gallery twin
    const g198 = { gallery_open: true, gallery_call_sent: false, gallery_call_deferred: false, mercer_fighting: false, outer_lock_open: false, head_start_out: '' };
    assert.equal(evv(all[197], after(all[198], g198), true), false, '198 ran: 197 (deferred twin) needs the deferred flag 198 never sets');
    const g196 = { ...g198, gallery_call_deferred: true };
    assert.equal(evv(all[351], after(all[196], g196), true), false, '196 ran: 351 sees gallery_call_sent');
    assert.equal(evv(all[196], after(all[351], g198), false), false, '351 ran with nothing deferred: 196 needs the deferred flag');
});

test('jam-stale: newly held texts drop at release once they would read wrong late', { skip }, () => {
    const all = hax().eventMappings;
    const evv = (cond, g, value = true) => new Function('globalVars', 'data', 'value', `return (${cond})`)(g, {}, value);
    // 170: the early-copy stakes line is past once the head start has gone.
    const early = { head_start_out: '' };
    assert.equal(evv(all[170].condition, early), true);
    assert.equal(evv(all[170].condition, { head_start_out: 'zero_day' }), false);
    // 307/308: "the stair down to the workshop's next" is past once the workshop is reached.
    const ghost = { ghost_call_done: true, m02_ghost_deal_accepted: false, m02_ghost_deal_refused: false, ghost_sale: 'selling', m02_exposed_hospital: false, workshop_entered: false };
    assert.equal(evv(all[307].condition, ghost), true);
    assert.equal(evv(all[307].condition, { ...ghost, workshop_entered: true }), false);
    assert.equal(evv(all[308].condition, { ...ghost, m02_ghost_deal_accepted: true }), true);
    assert.equal(evv(all[308].condition, { ...ghost, m02_ghost_deal_accepted: true, workshop_entered: true }), false);
    // 315: "Workshop stair next" and the outer-lock rule are past once either has happened.
    const stop = { ghost_sale: 'stopped', head_start_out: '', share_zero_day: 'live', workshop_entered: false, outer_lock_open: false };
    assert.equal(evv(all[315].condition, stop), true);
    assert.equal(evv(all[315].condition, { ...stop, workshop_entered: true }), false);
    assert.equal(evv(all[315].condition, { ...stop, outer_lock_open: true }), false);
    // 316/317: the outer-lock warning is past once the lock is open or the head start has gone.
    const hall = { flag2_submitted: true, server_hall_entered: true, hax_lock_rule_told: false, outer_lock_open: false, head_start_out: '' };
    for (const i of [316, 317]) {
        assert.equal(evv(all[i].condition, hall), true, `${i}`);
        assert.equal(evv(all[i].condition, { ...hall, outer_lock_open: true }), false, `${i} after the lock`);
        assert.equal(evv(all[i].condition, { ...hall, head_start_out: 'zero_day' }), false, `${i} after the head start`);
        // The text can wait up to two minutes behind a minigame, so it is checked again when it is due.
        assert.equal(all[i].sendTimedMessage.skipIfGlobal, 'outer_lock_open', `${i} drops once the lock is open`);
    }
});

test('PX t1: clue texts that point at a suspect drop once the player has accused', { skip }, () => {
    const all = hax().eventMappings;
    const evv = (cond, g) => new Function('globalVars', 'data', 'value', `return (${cond})`)(g, {}, true);
    const open = { whodunit_live: true, accused: '', signout_read: false };
    for (const i of [253, 271, 275]) {
        assert.equal(evv(all[i].condition, open), true, `${i} before an accusation`);
        assert.equal(evv(all[i].condition, { ...open, accused: 'someone' }), false, `${i} after an accusation`);
    }
});
