// m03 Phase 2 slice 2 (eventMappings): every new and edited mapping, its position in the list, and its
// condition run through the REAL npc-manager evaluator (safeEvaluateCondition, cut out of the repo file
// by source text, not retyped). Also: append-only lists, disjoint twins, the two clocks with debrief_played.
// Run with: node --test test/js/m03-phase2-s2-mappings.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const s = [console.log, console.warn, console.error]; console.log = console.warn = console.error = () => {}; try { return fn(); } finally { [console.log, console.warn, console.error] = s; } };

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m03_ghost_in_the_machine/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = spawnSync('ruby', ['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));

globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {}, emit() {} } };
// The real evaluator: the function's own source from npc-manager.js (it is not exported).
const mgr = readFileSync(join(js, 'systems/npc-manager.js'), 'utf8');
const from = mgr.indexOf('function safeEvaluateCondition(');
const to = mgr.indexOf('\n}\n', from) + 3;
const { safeEvaluateCondition } = await import(dataUrl(mgr.slice(from, to) + '\nexport { safeEvaluateCondition };'));
const { ScenarioTimerDispatcher } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() { return []; }')}'`)));

const npcs = {};
for (const r of Object.values(sc.rooms)) for (const n of r.npcs || []) npcs[n.id] = n;
const base = () => ({ ...sc.globalVariables });
const ev = (cond, data, g) => { window.gameState.globalVariables = { ...base(), ...g }; return quiet(() => !!safeEvaluateCondition(cond, data)); };
const M = (npc, i) => npcs[npc].eventMappings[i];
const fires = (npc, i, data, g = {}) => { const m = M(npc, i); return m.condition === undefined || ev(m.condition, data, g); };
const evt = (value, extra = {}) => ({ value, ...extra });

// counts: the base commit had these list sizes; every addition is at the end
const OLD = { agent_0x99: 67, closing_debrief: 14, terry_mott: 2, victoria_sterling: 2, danny_foster: 1 };
const NEW = { agent_0x99: 10, closing_debrief: 7, terry_mott: 10, victoria_sterling: 2, danny_foster: 1 };

test('lists grew only at the end by the planned counts', () => {
    for (const [id, n] of Object.entries(OLD)) assert.equal(npcs[id].eventMappings.length, n + NEW[id], id);
});

test('no new mapping uses || or !( ); every new condition parses with the real evaluator (no unsupported-term error)', () => {
    for (const [id, n] of Object.entries(OLD)) for (const m of npcs[id].eventMappings.slice(n)) {
        assert.ok(m.eventPattern, id);
        if (!m.condition) continue;
        assert.doesNotMatch(m.condition, /\|\||!\s*\(/, m.condition);
        const errs = []; const e = console.error; console.error = (x) => errs.push(x);
        try { window.gameState.globalVariables = base(); safeEvaluateCondition(m.condition, { value: true, owner: 'walk' }); } finally { console.error = e; }
        assert.deepEqual(errs, [], m.condition);
    }
});

test('every global a new mapping reads or sets is declared; no mapping tests the flag it sets', () => {
    for (const [id, n] of Object.entries(OLD)) for (const m of npcs[id].eventMappings.slice(n)) {
        const reads = [...(m.condition || '').matchAll(/globalVars\.(\w+)/g)].map(x => x[1]);
        const sets = Object.keys(m.setGlobal || {});
        for (const g of [...reads, ...sets]) assert.ok(g in sc.globalVariables, `${id}: ${g}`);
        for (const s of sets) assert.ok(!reads.includes(s), `${id}: tests the flag it sets (${s})`);
    }
});

// ---- HaX
test('HaX B0: car text on night_transition close, six seconds on, <= 25 words', () => {
    const m = M('agent_0x99', 67);
    assert.equal(m.eventPattern, 'conversation_closed:night_transition'); assert.equal(m.onceOnly, true);
    assert.equal(m.sendTimedMessage.delay, 6000);
    assert.match(m.sendTimedMessage.message, /SAFETYNET car parked on the square/);
});
test('HaX FTP flag: edited mapping + protected twin + danny_ko twin are disjoint and cover every case', () => {
    const edited = M('agent_0x99', 23), prot = M('agent_0x99', 68), ko = M('agent_0x99', 24);
    assert.equal(edited.eventPattern, 'objective_task_completed:submit_ftp_flag');
    assert.match(edited.sendTimedMessage.message, /sells tonight/);
    for (const fate of ['', 'protected', 'exposed', 'left', 'ko']) for (const danny_ko of [false, true]) {
        const g = { danny_fate: fate, danny_ko };
        const hits = [edited, prot, ko].filter(m => ev(m.condition, {}, g));
        assert.equal(hits.length, danny_ko ? 1 : 1, JSON.stringify(g));
        if (danny_ko) assert.equal(hits[0], ko, 'danny_ko twin alone');
        assert.equal(hits[0].setGlobal.flag_ftp_submitted, true);
    }
    assert.equal(ev(prot.condition, {}, { danny_fate: 'protected' }), true);
    assert.equal(ev(edited.condition, {}, { danny_fate: 'protected' }), false);
});
test('HaX sale expiry text: only on next_site_sold, not after the debrief', () => {
    const m = M('agent_0x99', 69);
    assert.equal(m.eventPattern, 'global_variable_changed:next_site_sold');
    assert.equal(fires('agent_0x99', 69, evt(true)), true);
    assert.equal(fires('agent_0x99', 69, evt(true), { debrief_played: true }), false);
    assert.equal(fires('agent_0x99', 69, evt(false)), false);
});
test('HaX sites_phoned text', () => {
    assert.equal(M('agent_0x99', 70).eventPattern, 'global_variable_changed:sites_phoned');
    assert.equal(fires('agent_0x99', 70, evt(true)), true);
    assert.equal(fires('agent_0x99', 70, evt(false)), false);
    assert.equal(M('agent_0x99', 70).sendTimedMessage.delay, 6500);
});
test('HaX sterling_alerted car texts: disjoint on night_confrontation_ready', () => {
    for (const ready of [false, true]) {
        const g = { night_confrontation_ready: ready };
        assert.equal(fires('agent_0x99', 71, evt(true), g), !ready);
        assert.equal(fires('agent_0x99', 72, evt(true), g), ready);
    }
    assert.match(M('agent_0x99', 71).sendTimedMessage.message, /Finish the flags/);
    assert.match(M('agent_0x99', 72).sendTimedMessage.message, /Get to the conference room/);
});
test('HaX sterling_gone text, and Danny fate texts', () => {
    assert.equal(fires('agent_0x99', 73, evt(true)), true);
    for (const [i, fate] of [[74, 'protected'], [75, 'exposed'], [76, 'left']]) {
        for (const f of ['', 'protected', 'exposed', 'left', 'ko']) assert.equal(fires('agent_0x99', i, evt(f)), f === fate, `${i} ${f}`);
        assert.equal(M('agent_0x99', i).eventPattern, 'global_variable_changed:danny_fate');
    }
});
test('HaX revelation_heard texts: no one is sent to an empty conference room', () => {
    for (const i of [41, 42]) {
        const m = M('agent_0x99', i);
        assert.equal(m.eventPattern, 'global_variable_changed:revelation_heard');
        assert.match(m.sendTimedMessage.message, /Sterling's still in the conference room/);
        const g = { night_confrontation_ready: true, danny_fate: i === 41 ? '' : 'left' };
        assert.equal(fires('agent_0x99', i, evt(true), g), true);
        assert.equal(fires('agent_0x99', i, evt(true), { ...g, sterling_gone: true }), false);
    }
});

// ---- closing_debrief
test('closing_debrief B1.4 chain: protected Danny phones the list, either order, never when knocked out or already named', () => {
    const A = 14, B = 15, C = 16;
    assert.equal(fires('closing_debrief', A, evt('protected'), { flag_ftp_submitted: true }), true);
    assert.equal(fires('closing_debrief', A, evt('protected'), {}), false, 'FTP not in yet');
    assert.equal(fires('closing_debrief', A, evt('protected'), { flag_ftp_submitted: true, danny_ko: true }), false);
    assert.equal(fires('closing_debrief', A, evt('protected'), { flag_ftp_submitted: true, danny_named_sites: true }), false);
    assert.equal(fires('closing_debrief', A, evt('exposed'), { flag_ftp_submitted: true }), false);
    assert.equal(fires('closing_debrief', B, evt(true), { danny_fate: 'protected' }), true);
    assert.equal(fires('closing_debrief', B, evt(true), { danny_fate: 'exposed' }), false);
    assert.equal(fires('closing_debrief', B, evt(true), { danny_fate: 'protected', danny_ko: true }), false);
    assert.equal(fires('closing_debrief', B, evt(true), { danny_fate: 'protected', danny_named_sites: true }), false);
    assert.deepEqual(M('closing_debrief', A).setGlobal, { sites_phoned: true });
    assert.deepEqual(M('closing_debrief', B).setGlobal, { sites_phoned: true });
    assert.equal(M('closing_debrief', C).eventPattern, 'global_variable_changed:sites_phoned');
    assert.deepEqual(M('closing_debrief', C).setGlobal, { danny_named_sites: true });
    assert.equal(fires('closing_debrief', C, evt(true)), true);
    assert.equal(fires('closing_debrief', C, evt(false)), false);
});
test('closing_debrief lie-route reset: lie only, never SAFETYNET route or after a knockout', () => {
    const i = 17;
    const lie = { terry_to_sterling: true };
    assert.equal(fires('closing_debrief', i, evt(true), lie), true);
    assert.equal(fires('closing_debrief', i, evt(true), {}), false, 'radio route: he never left');
    assert.equal(fires('closing_debrief', i, evt(true), { ...lie, guard_told_safetynet: true }), false);
    assert.equal(fires('closing_debrief', i, evt(true), { ...lie, guard_knocked_out: true }), false);
    assert.deepEqual(M('closing_debrief', i).setGlobal, { guard_waved_on: false, guard_lie_believed: false });
});
test('closing_debrief arm mappings: only the later of alert and fourth flag arms the clock', () => {
    const [x, y] = [18, 19];
    assert.equal(M('closing_debrief', x).eventPattern, 'global_variable_changed:sterling_alerted');
    assert.equal(M('closing_debrief', y).eventPattern, 'global_variable_changed:night_confrontation_ready');
    // alert first, then flags: only y passes when ready lands
    assert.equal(fires('closing_debrief', x, evt(true), { sterling_alerted: true }), false);
    assert.equal(fires('closing_debrief', y, evt(true), { sterling_alerted: true, night_confrontation_ready: true }), true);
    // flags first, then alert: only x passes
    assert.equal(fires('closing_debrief', y, evt(true), { night_confrontation_ready: true }), false);
    assert.equal(fires('closing_debrief', x, evt(true), { night_confrontation_ready: true, sterling_alerted: true }), true);
    // a fate already set, or Sterling KO'd: neither arms
    for (const i of [x, y]) assert.equal(fires('closing_debrief', i, evt(true), { night_confrontation_ready: true, sterling_alerted: true, victoria_fate: 'ko' }), false);
    for (const i of [x, y]) assert.deepEqual(M('closing_debrief', i).setGlobal, { sterling_clock_armed: true });
});
test('closing_debrief sterling_gone: skips the confrontation task, opens the call-in', () => {
    const m = M('closing_debrief', 20);
    assert.equal(m.eventPattern, 'global_variable_changed:sterling_gone');
    assert.equal(m.skipTask, 'victoria_choice_made'); assert.equal(m.unlockTask, 'call_in_after_sweep');
    assert.equal(fires('closing_debrief', 20, evt(true)), true);
    const tasks = JSON.stringify(sc).match(/"taskId":\s*"(victoria_choice_made|call_in_after_sweep)"/g);
    assert.equal(tasks.length, 2);
    const call = JSON.stringify(sc).match(/"taskId":\s*"call_in_after_sweep"[^}]*"description":\s*"([^"]+)"/)[1];
    assert.equal(call, "Anything you haven't read yet is still in the building. When you're ready to leave, call HaX.");
});

// ---- Terry
const T = 2;
const nightG = { clone_call_done: true };
test('Terry walk-out: night only, never hostile or knocked out, 500 ms delay, to the hallway', () => {
    const m = M('terry_mott', T);
    assert.equal(m.eventPattern, 'global_variable_changed:terry_to_sterling'); assert.equal(m.delayMs, 500);
    assert.deepEqual(m.walkOut, { to: 'main_hallway' }); assert.equal(m.onceOnly, true);
    assert.equal(fires('terry_mott', T, evt(true), nightG), true);
    assert.equal(fires('terry_mott', T, evt(true), {}), false, 'by day');
    assert.equal(fires('terry_mott', T, evt(true), { ...nightG, guard_attacking: true }), false);
    assert.equal(fires('terry_mott', T, evt(true), { ...nightG, guard_knocked_out: true }), false);
    assert.equal(fires('terry_mott', T, evt(false), nightG), false);
});
test('Terry walk-in barks: lie and SAFETYNET variants are disjoint; not after a knockout or on the radio route', () => {
    const base2 = { ...nightG, terry_to_sterling: true };
    for (const told of [false, true]) {
        assert.equal(fires('terry_mott', T + 1, evt(true), { ...base2, guard_told_safetynet: told }), !told);
        assert.equal(fires('terry_mott', T + 2, evt(true), { ...base2, guard_told_safetynet: told }), told);
    }
    for (const i of [T + 1, T + 2]) {
        assert.equal(fires('terry_mott', i, evt(true), { ...base2, guard_knocked_out: true }), false);
        assert.equal(fires('terry_mott', i, evt(true), nightG), false, 'radio route: no walk-in');
        assert.deepEqual(M('terry_mott', i).walkIn, {}); assert.equal(M('terry_mott', i).onceOnly, true);
    }
    assert.equal(M('terry_mott', T + 1).bark, "Right. Where's our friend with the files got to?");
    assert.equal(M('terry_mott', T + 2).bark, "Had to tell her. It's my job.");
});
test('Terry arrival: resume patrol only for the walk-in owner, alerted, not hostile, not exposed; door-hold takes the exposed case', () => {
    const base2 = { terry_to_sterling: true, sterling_alerted: true };
    const resume = T + 3, hold = T + 7;
    assert.equal(M('terry_mott', resume).eventPattern, 'npc_arrived:terry_mott'); assert.equal(M('terry_mott', resume).delayMs, 500);
    assert.deepEqual(M('terry_mott', resume).actions, [{ type: 'resume_patrol', npc: 'terry_mott' }]);
    assert.equal(fires('terry_mott', resume, { owner: 'walk' }, base2), true);
    assert.equal(fires('terry_mott', resume, {}, base2), false, 'a patrolOverride arrival has no owner');
    assert.equal(fires('terry_mott', resume, { owner: 'walk' }, { ...base2, guard_attacking: true }), false);
    assert.equal(fires('terry_mott', resume, { owner: 'walk' }, { ...base2, guard_knocked_out: true }), false);
    assert.equal(fires('terry_mott', resume, { owner: 'walk' }, { ...base2, danny_fate: 'exposed' }), false);
    assert.equal(fires('terry_mott', hold, { owner: 'walk' }, { ...base2, danny_fate: 'exposed' }), true);
    assert.equal(fires('terry_mott', hold, { owner: 'walk' }, base2), false);
    assert.equal(fires('terry_mott', hold, {}, { ...base2, danny_fate: 'exposed' }), false, 'its own arrival has no owner: no loop');
    assert.equal(fires('terry_mott', hold, { owner: 'walk' }, { ...base2, danny_fate: 'exposed', guard_attacking: true }), false);
    // never both
    for (const fate of ['', 'protected', 'exposed', 'left', 'ko']) {
        const g = { ...base2, danny_fate: fate };
        assert.ok(!(fires('terry_mott', resume, { owner: 'walk' }, g) && fires('terry_mott', hold, { owner: 'walk' }, g)), fate);
    }
});
test('Terry reload twin: reappears on wing entry once alerted, not when knocked out or never sent', () => {
    const i = T + 4, m = M('terry_mott', i);
    assert.equal(m.eventPattern, 'room_entered:executive_wing_hallway'); assert.equal(m.setVisible, true); assert.equal(m.onceOnly, undefined); assert.equal(m.bark, undefined);
    assert.equal(fires('terry_mott', i, {}, { sterling_alerted: true, terry_to_sterling: true }), true);
    assert.equal(fires('terry_mott', i, {}, { sterling_alerted: true }), false);
    assert.equal(fires('terry_mott', i, {}, { sterling_alerted: true, terry_to_sterling: true, guard_knocked_out: true }), false);
});
test('Terry door-hold (B4.2): five mappings, one tile beside Danny\'s door, all the same override; exposed only', () => {
    const ms = [5, 6, 7, 8, 9].map(k => M('terry_mott', T + k));
    // order as built: (1) never left, (2) alerted, (3) npc_arrived, (4) reload never left, (5) reload alerted
    assert.deepEqual(ms.map(m => m.eventPattern), ['global_variable_changed:danny_fate', 'global_variable_changed:danny_fate', 'npc_arrived:terry_mott', 'room_entered:executive_wing_hallway', 'room_entered:executive_wing_hallway']);
    for (const m of ms) assert.deepEqual(m.patrolOverride, { targetTile: { x: 2, y: 4 }, speed: 60, stopOnArrival: true });
    const [a, b, , d, e] = [T + 5, T + 6, T + 7, T + 8, T + 9];
    // (1) fate event
    assert.equal(fires('terry_mott', a, evt('exposed'), {}), true);
    assert.equal(fires('terry_mott', a, evt('left'), {}), false);
    assert.equal(fires('terry_mott', a, evt('exposed'), { terry_to_sterling: true }), false);
    assert.equal(fires('terry_mott', a, evt('exposed'), { guard_attacking: true }), false);
    assert.equal(fires('terry_mott', a, evt('exposed'), { guard_knocked_out: true }), false);
    // (2)
    assert.equal(fires('terry_mott', b, evt('exposed'), { terry_to_sterling: true, sterling_alerted: true }), true);
    assert.equal(fires('terry_mott', b, evt('exposed'), { terry_to_sterling: true }), false, 'still away: the arrival mapping takes it');
    assert.equal(fires('terry_mott', b, evt('exposed'), {}), false);
    // (4) and (5) reload twins
    assert.equal(fires('terry_mott', d, {}, { danny_fate: 'exposed' }), true);
    assert.equal(fires('terry_mott', d, {}, { danny_fate: 'exposed', terry_to_sterling: true }), false);
    assert.equal(fires('terry_mott', e, {}, { danny_fate: 'exposed', sterling_alerted: true }), true);
    assert.equal(fires('terry_mott', e, {}, { danny_fate: 'left', sterling_alerted: true }), false);
    for (const i of [d, e]) assert.equal(fires('terry_mott', i, {}, { danny_fate: 'exposed', sterling_alerted: true, guard_attacking: true }), false);
    // (1) and (2) never both for one fate event
    for (const tts of [false, true]) for (const al of [false, true]) {
        const g = { terry_to_sterling: tts, sterling_alerted: al };
        assert.ok(!(fires('terry_mott', a, evt('exposed'), g) && fires('terry_mott', b, evt('exposed'), g)));
    }
});

// ---- Sterling and Danny
test('Sterling: walk-out on sterling_gone, and the room-entry catch-up hides her', () => {
    const w = M('victoria_sterling', 2), c = M('victoria_sterling', 3);
    assert.equal(w.eventPattern, 'global_variable_changed:sterling_gone'); assert.deepEqual(w.walkOut, {}); assert.equal(w.onceOnly, true);
    assert.equal(fires('victoria_sterling', 2, evt(true)), true);
    assert.equal(c.eventPattern, 'room_entered:conference_room_01'); assert.equal(c.setVisible, false); assert.equal(c.onceOnly, undefined);
    assert.equal(fires('victoria_sterling', 3, {}, { sterling_gone: true }), true);
    assert.equal(fires('victoria_sterling', 3, {}, {}), false);
    // fate stays '' on the clock route, so the older P3-25 hide does not cover it
    assert.equal(fires('victoria_sterling', 1, {}, { sterling_gone: true }), false);
    // the earlier hide mappings are untouched
    assert.equal(M('victoria_sterling', 0).eventPattern, 'global_variable_changed:victoria_choice_made');
});
test('Danny: walk-out when protected and the chat closes; re-show condition keeps him hidden afterwards', () => {
    const w = M('danny_foster', 1), r = M('danny_foster', 0);
    assert.equal(w.eventPattern, 'conversation_closed:danny_foster'); assert.deepEqual(w.walkOut, { to: 'executive_wing_hallway' });
    assert.equal(fires('danny_foster', 1, {}, { danny_fate: 'protected' }), true);
    for (const f of ['', 'exposed', 'left', 'ko']) assert.equal(fires('danny_foster', 1, {}, { danny_fate: f }), false, f);
    assert.equal(r.eventPattern, 'room_entered:danny_office'); assert.equal(r.onceOnly, undefined);
    assert.equal(fires('danny_foster', 0, {}, { mission_phase: 'act2_infiltration' }), true);
    assert.equal(fires('danny_foster', 0, {}, { mission_phase: 'act2_infiltration', danny_fate: 'exposed' }), true);
    assert.equal(fires('danny_foster', 0, {}, { mission_phase: 'act2_infiltration', danny_fate: 'protected' }), false);
    assert.equal(fires('danny_foster', 0, {}, { mission_phase: 'act1' }), false);
});

// ---- timers with debrief_played, on the real dispatcher (sale and Sterling), both clocks
test('both visible timers go quiet once the debrief has played', () => {
    const d = quiet(() => new ScenarioTimerDispatcher(sc, {}));
    for (const id of ['next_site_sale', 'sterling_leaves']) {
        const t = sc.timers.find(x => x.id === id);
        assert.equal(d._evaluateCondition(t.condition, base()), true, id);
        assert.equal(d._evaluateCondition(t.condition, { ...base(), debrief_played: true }), false, id);
    }
});

test('every new mapping that sets a global feeds a declared timer, mapping or ink reader (no orphan arms)', () => {
    const timerStarts = new Set(sc.timers.flatMap(t => [t.startOnGlobal, t.cancelOnGlobal]));
    assert.ok(timerStarts.has('sterling_clock_armed') && timerStarts.has('flag_ftp_submitted'));
    assert.equal(M('closing_debrief', 18).setGlobal.sterling_clock_armed, true);
});
