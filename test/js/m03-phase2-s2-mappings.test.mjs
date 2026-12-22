// m03 Phase 2 slice 2 (eventMappings): every new and edited mapping, its position in the list, and its
// condition run through the REAL npc-manager evaluator (safeEvaluateCondition, cut out of the repo file
// by source text, not retyped). Also: append-only lists, disjoint twins, the two clocks with debrief_played.
// Run with: node --test test/js/m03-phase2-s2-mappings.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { countWords } from '../../scripts/ink_runtime_check/dialoguelint.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const s = [console.log, console.warn, console.error]; console.log = console.warn = console.error = () => {}; try { return fn(); } finally { [console.log, console.warn, console.error] = s; } };

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m03_ghost_in_the_machine/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = rubySync(['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));

globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {}, emit() {} } };
// The real evaluator: the function's own source from npc-manager.js (it is not exported).
const mgr = readFileSync(join(js, 'systems/npc-manager.js'), 'utf8');
const from = mgr.indexOf('function safeEvaluateCondition(');
const to = mgr.indexOf('\n}\n', from) + 3;
const { safeEvaluateCondition } = await import(dataUrl(`import { parseLiteral } from '${pathToFileURL(join(js, 'utils/parse-literal.js')).href}';\n` + mgr.slice(from, to) +'\nexport { safeEvaluateCondition };'));
const { ScenarioTimerDispatcher } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`).split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() { return []; }')}'`)));

const npcs = {};
for (const r of Object.values(sc.rooms)) for (const n of r.npcs || []) npcs[n.id] = n;
const base = () => ({ ...sc.globalVariables });
const ev = (cond, data, g) => { window.gameState.globalVariables = { ...base(), ...g }; return quiet(() => !!safeEvaluateCondition(cond, data)); };
const M = (npc, i) => npcs[npc].eventMappings[i];
const fires = (npc, i, data, g = {}) => { const m = M(npc, i); return m.condition === undefined || ev(m.condition, data, g); };
const evt = (value, extra = {}) => ({ value, ...extra });
// Pins by pattern and message, so a later appended row cannot shift them.
const hax = () => npcs.agent_0x99.eventMappings;
const haxAt = (pred, what) => { const i = hax().findIndex(pred); assert.ok(i >= 0, what); return i; };
const lastMoveTwin = (re) => haxAt((m) => m.eventPattern === 'global_variable_changed:revelation_heard' && m.sendTimedMessage && /last move/.test(m.sendTimedMessage.message) && re.test(m.condition), String(re));

// counts: the base commit had these list sizes; every addition is at the end
const OLD = { agent_0x99: 67, closing_debrief: 14, terry_mott: 2, victoria_sterling: 2, danny_foster: 1 };
// R1 fixes (7 Dec) appended HaX 77-79 (sold twin, Danny KO, list in the scene) and Terry 12 (fate-set reload twin).
// Blind fix c3e4 (11 Dec) appended closing_debrief 21 (skip Face Sterling on escape); R1 fix (12 Dec) appended 22 (game_loaded catch-up for that skip).
// MS2 (m29) appended Terry 15 (conversation_closed:terry_mott sets terry_walk_started, the Terry timer's start).
// MS2 R1 (S1) appended Terry 16 (room_entered:executive_wing_hallway reload twin of Terry 15: a reload before the close fires no close).
// Slice 3 (7 Dec) appended HaX 80 (sold, Danny KO twin) and Terry 13 (fate-set show-him twin).
// Office-life alignment (Dec 16) appended HaX 83-84 (npc_attacked:ffion_rees: receptionist_attacked and text; wh_staff_upset by day).
// Friction pass (18 Dec) appended HaX 85 (terry_ordered_out hallway text).
// Round 3 (18 Dec) appended Terry 14 (player_resumed:terry_mott -> reopen_menu after a reload with a menu open).
// PX fix batch (18 Dec) appended HaX 86 (M2 office-entry paper-trail text), HaX 87-88 (M5 sale still live) and HaX 89-90 (M8 car text).
// PX round 3 (18 Dec) appended HaX 94-95 (M10 walked-past and Danny-left car texts) and HaX 96-97 (M11 guard-KO radio texts).
// PX round 4 (18 Dec) appended HaX 98 (M15 collection text) and Sterling 4-5 (M15 hide after collection).
// PX round 5 (18 Dec) appended Danny 4 (m5 protected hide) and HaX 99 (m23 police-call text).
// R2 m1 (19 Dec) appended HaX 100-101 (roster and usb twins of the distcc-last Danny-settled text; mapping conditions have no ||).
// m45 (19 Dec) appended HaX 102 (office pointer after Danny's chat closes, when the call left Danny open).
// m45 correction (19 Dec) appended HaX 103 (same office pointer on npc_ko:danny_foster) and the office_pointer_sent latch.
// R1 fixes (19 Dec) appended HaX 104-105 (last_move_held latch on revelation_heard; held last-move text after the decode).
// R4 (20 Dec) appended HaX 106-108 (t15 Sterling pointer on Danny's close, one per read state) and HaX 109 (m27 silent twin of the wing-entry warning).
// R4 R1 fix (20 Dec) appended HaX 110 (sterling_pointer_sent latch, set after the three t15 rows on the same close).
// R4 KO residual (20 Dec) appended HaX 111-113 (t15 Sterling pointer on npc_ko:danny_foster, one per read state) and HaX 114 (KO latch).
// m03 polish (20 Dec) appended HaX 115-116 (t16 last_move_held close and KO latches) and HaX 117-118 (PX-A exposed and left KO texts).
// m03 polish R1 fixes (20 Dec) appended HaX 119 (short decode text on last_move_held_short); the six t15 senders also set sterling_pointer_texted in place.
// m03 PX lift (Dec 22) appended HaX 120 (left twin of the sale text: no list promise); the two M5 rows gained skipIfGlobal in place.
const NEW = { agent_0x99: 54, closing_debrief: 9, terry_mott: 16, victoria_sterling: 4, danny_foster: 4 };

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
        for (const s of sets) {
            if (s === 'office_pointer_sent') continue; // latch: both office-pointer mappings read !== true and set true
            if (s === 'terry_walk_started' && m.eventPattern === 'room_entered:executive_wing_hallway') continue; // reload twin: skips when the close mapping already started the count
            assert.ok(!reads.includes(s), `${id}: tests the flag it sets (${s})`);
        }
    }
});

// ---- HaX
test('HaX B0: car text on night_transition close, six seconds on, within the phone cap', () => {
    const m = M('agent_0x99', 67);
    assert.equal(m.eventPattern, 'conversation_closed:night_transition'); assert.equal(m.onceOnly, true);
    assert.equal(m.sendTimedMessage.delay, 6000);
    assert.match(m.sendTimedMessage.message, /SAFETYNET car parked on the square/);
    assert.ok(countWords(m.sendTimedMessage.message) <= 25, m.sendTimedMessage.message);
});
test('every new HaX text is within the 25-word phone cap and every new bark within the 30-word face-to-face cap', () => {
    for (const [id, n] of Object.entries(OLD)) for (const m of npcs[id].eventMappings.slice(n)) {
        if (m.sendTimedMessage) {
            const msg = m.sendTimedMessage.message;
            // A new text that copies an already shipped HaX text word for word is exempt from the cap.
            const copied = id === 'agent_0x99' && npcs[id].eventMappings.slice(0, n).some((o) => o.sendTimedMessage && o.sendTimedMessage.message === msg);
            assert.ok(copied || countWords(msg) <= 25, `${id}: ${msg}`);
        }
        if (m.bark) assert.ok(countWords(m.bark) <= 30, `${id}: ${m.bark}`);
    }
    for (const i of [23, 41, 42]) assert.ok(countWords(M('agent_0x99', i).sendTimedMessage.message) <= 25, `edited HaX ${i}`);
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
test('HaX sites_phoned text: the sale-dead line and its sold twin are disjoint (M1)', () => {
    assert.equal(M('agent_0x99', 70).eventPattern, 'global_variable_changed:sites_phoned');
    assert.equal(M('agent_0x99', 77).eventPattern, 'global_variable_changed:sites_phoned');
    for (const sold of [false, true]) {
        assert.equal(fires('agent_0x99', 70, evt(true), { next_site_sold: sold }), !sold);
        assert.equal(fires('agent_0x99', 77, evt(true), { next_site_sold: sold }), sold);
        assert.equal(fires('agent_0x99', 70, evt(false), { next_site_sold: sold }), false);
        assert.equal(fires('agent_0x99', 77, evt(false), { next_site_sold: sold }), false);
    }
    assert.equal(M('agent_0x99', 70).sendTimedMessage.delay, 6500); assert.equal(M('agent_0x99', 77).sendTimedMessage.delay, 6500);
    assert.match(M('agent_0x99', 70).sendTimedMessage.message, /That sale's dead/);
    assert.doesNotMatch(M('agent_0x99', 77).sendTimedMessage.message, /sale's dead/);
    assert.match(M('agent_0x99', 77).sendTimedMessage.message, /patch the one that sold/);
});
test('HaX Danny knocked out after the FTP flag (m6) and the list got in the scene (m7)', () => {
    const ko = 78, list = 79;
    assert.equal(M('agent_0x99', ko).eventPattern, 'global_variable_changed:danny_ko');
    assert.equal(fires('agent_0x99', ko, evt(true), { flag_ftp_submitted: true }), true);
    assert.equal(fires('agent_0x99', ko, evt(true), {}), false, 'no clock before the FTP flag');
    for (const g of [{ danny_named_sites: true }, { next_site_sold: true }, { debrief_played: true }]) assert.equal(fires('agent_0x99', ko, evt(true), { flag_ftp_submitted: true, ...g }), false, JSON.stringify(g));
    assert.equal(M('agent_0x99', list).eventPattern, 'global_variable_changed:danny_named_sites');
    assert.equal(fires('agent_0x99', list, evt(true), {}), true);
    for (const g of [{ sites_phoned: true }, { next_site_sold: true }, { debrief_played: true }]) assert.equal(fires('agent_0x99', list, evt(true), g), false, JSON.stringify(g));
    assert.equal(fires('agent_0x99', list, evt(false), {}), false);
});
test('HaX sterling_alerted car texts: disjoint on night_confrontation_ready', () => {
    for (const ready of [false, true]) {
        const g = { night_confrontation_ready: ready };
        assert.equal(fires('agent_0x99', 71, evt(true), g), !ready);
        assert.equal(fires('agent_0x99', 72, evt(true), g), ready);
        assert.equal(fires('agent_0x99', 72, evt(true), { ...g, victoria_night_started: true }), false);
        // M2: a Sterling who is already knocked out or taken is not 'alerted'
        for (const fate of ['ko', 'taken', 'escaped']) for (const i of [71, 72]) assert.equal(fires('agent_0x99', i, evt(true), { ...g, victoria_fate: fate }), false, `${i} ${fate}`);
    }
    // m2: no route order that the fourth-flag text (Danny's office first) would contradict
    assert.doesNotMatch(M('agent_0x99', 71).sendTimedMessage.message, /straight to her|Finish the flags/);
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
        assert.doesNotMatch(m.sendTimedMessage.message, /Sterling's still in the conference room/);
        const g = { night_confrontation_ready: true, danny_fate: i === 41 ? '' : 'left', draft_seen: i === 42 };
        assert.equal(fires('agent_0x99', i, evt(true), g), true);
        assert.equal(fires('agent_0x99', i, evt(true), { ...g, sterling_gone: true }), false);
        assert.equal(fires('agent_0x99', i, evt(true), { ...g, sterling_clock_armed: true }), false);
    }
    assert.equal(fires('agent_0x99', 42, evt(true), { night_confrontation_ready: true, danny_fate: 'left' }), false, 'office unread: the call already pointed at her office');
    const rosterI = lastMoveTwin(/roster_seen === true/), usbI = lastMoveTwin(/usb_seen === true/);
    for (const i of [rosterI, usbI]) {
        assert.equal(M('agent_0x99', i).eventPattern, 'global_variable_changed:revelation_heard');
        assert.match(M('agent_0x99', i).sendTimedMessage.message, /She's your last move/);
    }
    const settled = { night_confrontation_ready: true, danny_fate: 'left' };
    assert.equal(fires('agent_0x99', rosterI, evt(true), { ...settled, roster_seen: true }), true);
    assert.equal(fires('agent_0x99', rosterI, evt(true), { ...settled, roster_seen: true, draft_seen: true }), false);
    assert.equal(fires('agent_0x99', usbI, evt(true), { ...settled, usb_seen: true, directive_decoded: true }), true);
    assert.equal(fires('agent_0x99', usbI, evt(true), { ...settled, usb_seen: true }), false, 't11: drive not decoded, the call asks for the decode and the text stays quiet');
    assert.equal(fires('agent_0x99', usbI, evt(true), { ...settled, usb_seen: true, directive_decoded: true, roster_seen: true }), true, 't1: decoded drive sends the text whatever else was read');
    assert.equal(fires('agent_0x99', rosterI, evt(true), { ...settled, roster_seen: true, usb_seen: true }), false, 't1: roster read, drive undecoded: the call asks for the decode');
    const draftI = npcs.agent_0x99.eventMappings.findIndex((m) => m.eventPattern === 'global_variable_changed:revelation_heard' && m.sendTimedMessage && /last move/.test(m.sendTimedMessage.message) && /draft_seen === true/.test(m.condition));
    assert.ok(draftI >= 0);
    assert.equal(fires('agent_0x99', draftI, evt(true), { ...settled, draft_seen: true }), true);
    assert.equal(fires('agent_0x99', draftI, evt(true), { ...settled, draft_seen: true, usb_seen: true }), false, 't1: draft read, drive undecoded');
});
test('t2: a held last-move text follows the decode, once', () => {
    const hold = haxAt((m) => m.eventPattern === 'global_variable_changed:revelation_heard' && m.setGlobal && m.setGlobal.last_move_held === true, 'hold');
    const send = haxAt((m) => m.eventPattern === 'global_variable_changed:directive_decoded' && m.sendTimedMessage && /last move/.test(m.sendTimedMessage.message), 'send');
    assert.equal(M('agent_0x99', hold).eventPattern, 'global_variable_changed:revelation_heard');
    assert.deepEqual(M('agent_0x99', hold).setGlobal, { last_move_held: true });
    assert.equal(M('agent_0x99', send).eventPattern, 'global_variable_changed:directive_decoded');
    assert.match(M('agent_0x99', send).sendTimedMessage.message, /She's your last move/);
    assert.equal(sc.globalVariables.last_move_held, false);
    const settled = { night_confrontation_ready: true, danny_fate: 'left', usb_seen: true };
    assert.equal(fires('agent_0x99', hold, evt(true), settled), true);
    assert.equal(fires('agent_0x99', hold, evt(true), { ...settled, directive_decoded: true }), false);
    assert.equal(fires('agent_0x99', hold, evt(true), { ...settled, sterling_clock_armed: true }), false);
    assert.equal(fires('agent_0x99', hold, evt(true), { ...settled, sterling_gone: true }), false);
    assert.equal(fires('agent_0x99', hold, evt(true), { ...settled, night_confrontation_ready: false }), false, 'not-distcc-last: no latch');
    assert.equal(fires('agent_0x99', hold, evt(true), { ...settled, danny_fate: '' }), false);
    assert.equal(fires('agent_0x99', send, evt(true), { last_move_held: true, victoria_fate: '' }), true);
    assert.equal(fires('agent_0x99', send, evt(true), { victoria_fate: '' }), false, 'no hold, no text');
    assert.equal(fires('agent_0x99', send, evt(true), { last_move_held: true, victoria_fate: '', sterling_clock_armed: true }), false);
    assert.equal(fires('agent_0x99', send, evt(true), { last_move_held: true, victoria_fate: '', victoria_ko: true }), false);
});
test('m45: office pointer after Danny closes, only when the office aim is unlocked and the paper trail is unread', () => {
    const i = haxAt((m) => m.eventPattern === 'conversation_closed:danny_foster' && m.setGlobal && m.setGlobal.office_pointer_sent === true, 'm45 chat');
    const m = M('agent_0x99', i);
    assert.equal(m.eventPattern, 'conversation_closed:danny_foster');
    assert.match(m.sendTimedMessage.message, /Her office is next/);
    assert.deepEqual(m.setGlobal, { office_pointer_sent: true });
    const ok = { revelation_heard: true, night_confrontation_ready: true, danny_fate: 'protected', exec_wing_night: true };
    assert.equal(fires('agent_0x99', i, {}, ok), true);
    assert.equal(fires('agent_0x99', i, {}, { ...ok, danny_fate: '' }), false);
    assert.equal(fires('agent_0x99', i, {}, { ...ok, exec_wing_night: false }), false);
    assert.equal(fires('agent_0x99', i, {}, { ...ok, usb_seen: true }), false);
    assert.equal(fires('agent_0x99', i, {}, { ...ok, sterling_clock_armed: true }), false);
    assert.equal(fires('agent_0x99', i, {}, { ...ok, revelation_heard: false }), false);
    assert.equal(fires('agent_0x99', i, {}, { ...ok, office_pointer_sent: true }), false);
});
test('m45: Danny KO still sends the office pointer, and the latch stops a second send', () => {
    const chat = haxAt((m) => m.eventPattern === 'conversation_closed:danny_foster' && m.setGlobal && m.setGlobal.office_pointer_sent === true, 'm45 chat');
    const ko = haxAt((m) => m.eventPattern === 'npc_ko:danny_foster' && m.setGlobal && m.setGlobal.office_pointer_sent === true, 'm45 ko');
    const m = M('agent_0x99', ko);
    assert.equal(m.eventPattern, 'npc_ko:danny_foster');
    assert.match(m.sendTimedMessage.message, /Her office is next/);
    assert.deepEqual(m.setGlobal, { office_pointer_sent: true });
    const ok = { revelation_heard: true, night_confrontation_ready: true, exec_wing_night: true };
    assert.equal(fires('agent_0x99', ko, {}, ok), true, 'KO with no chat close still points at the office');
    assert.equal(fires('agent_0x99', ko, {}, { ...ok, exec_wing_night: false }), false);
    assert.equal(fires('agent_0x99', ko, {}, { ...ok, usb_seen: true }), false);
    assert.equal(fires('agent_0x99', ko, {}, { ...ok, sterling_clock_armed: true }), false);
    assert.equal(fires('agent_0x99', ko, {}, { ...ok, revelation_heard: false }), false);
    assert.equal(fires('agent_0x99', ko, {}, { ...ok, office_pointer_sent: true }), false);
    assert.equal(fires('agent_0x99', chat, {}, { ...ok, danny_fate: 'ko', office_pointer_sent: true }), false, 'chat close after KO does not send again');
});

test('t15: Sterling pointer on Danny\'s close, one per read state, none off-route, latched after the first send', () => {
    const rows = hax().map((m, i) => [m, i]).filter(([m]) => m.eventPattern === 'conversation_closed:danny_foster' && m.sendTimedMessage && /She's your last move/.test(m.sendTimedMessage.message));
    assert.equal(rows.length, 3, 'draft, roster and usb rows');
    const ok = { danny_pointer_sent: true, revelation_heard: true, night_confrontation_ready: true, danny_fate: 'exposed', victoria_fate: '' };
    const states = { draft: { draft_seen: true }, roster: { roster_seen: true }, usb: { usb_seen: true, directive_decoded: true } };
    // R5 t16: drive read but not decoded: no row sends (the decode sends it, via last_move_held)
    assert.equal(rows.filter(([, i]) => fires('agent_0x99', i, {}, { ...ok, usb_seen: true })).length, 0, 't16: undecoded drive sends nothing on the close');
    for (const [name, read] of Object.entries(states)) {
        const g = { ...ok, ...read };
        const hits = rows.filter(([, i]) => fires('agent_0x99', i, {}, g));
        assert.equal(hits.length, 1, `${name}: exactly one t15 row`);
        const i = hits[0][1];
        for (const bad of [{ danny_pointer_sent: false }, { sterling_clock_armed: true }, { victoria_fate: 'escaped' }, { victoria_ko: true }, { sterling_gone: true }, { debrief_played: true }, { danny_fate: '' }, { sterling_pointer_sent: true }]) {
            assert.equal(fires('agent_0x99', i, {}, { ...g, ...bad }), false, `${name}: ${JSON.stringify(bad)}`);
        }
    }
    // Danny's text names him only on the distcc-last call; no read state at all: no t15 row
    assert.equal(rows.filter(([, i]) => fires('agent_0x99', i, {}, ok)).length, 0, 'nothing read: the m45 office pointer is the step');
    // m45 office pointer fires on a read-nothing close; t15 rows stay out of its way
    const m45 = haxAt((m) => m.eventPattern === 'conversation_closed:danny_foster' && m.setGlobal && m.setGlobal.office_pointer_sent === true, 'm45');
    const g45 = { ...ok, exec_wing_night: true };
    assert.equal(fires('agent_0x99', m45, {}, g45), true);
    assert.equal(rows.filter(([, i]) => fires('agent_0x99', i, {}, g45)).length, 0);
});
test('t15 latch: a second close with exposed Danny cannot send a second Sterling pointer', () => {
    const latch = haxAt((m) => m.setGlobal && m.setGlobal.sterling_pointer_sent === true, 'latch');
    const mm = hax();
    assert.equal(sc.globalVariables.sterling_pointer_sent, false);
    // R1 fix N2: list what may follow the close latch (KO twins, the KO latch, the two hold rows that only set
    // a flag, the two PX-A danny_ko texts and the short decode text), so nothing else can send on a close.
    const sig = (m) => `${m.eventPattern} | ${m.sendTimedMessage ? 'send: ' + m.sendTimedMessage.message : 'set: ' + Object.keys(m.setGlobal || {}).join(',')}`;
    assert.deepEqual(mm.slice(latch + 1).map(sig), [
        "npc_ko:danny_foster | send: She's your last move.",
        "npc_ko:danny_foster | send: She's your last move.",
        "npc_ko:danny_foster | send: She's your last move.",
        'npc_ko:danny_foster | set: sterling_pointer_sent',
        'conversation_closed:danny_foster | set: last_move_held_short',
        'npc_ko:danny_foster | set: last_move_held_short',
        "global_variable_changed:danny_ko | send: Danny's out cold. We'll find the hospital the slow way.",
        "global_variable_changed:danny_ko | send: Danny's out cold. We'll find the hospital the slow way.",
        "global_variable_changed:directive_decoded | send: She's your last move.",
        // PX lift C1 (22 Dec): the left twin of the sale text; it fires on next_site_sold, never on a close.
        "global_variable_changed:next_site_sold | send: Too late. The next hospital's just been sold.",
    ], 'rows after the close latch');
    const senders = mm.map((m, i) => [m, i]).filter(([m]) => m.eventPattern === 'conversation_closed:danny_foster' && m.sendTimedMessage && /She's your last move/.test(m.sendTimedMessage.message)).map(([, i]) => i);
    assert.ok(senders.every((i) => i < latch), 'every sender runs before the setter (array order)');
    // Replay the engine: rows in array order, onceOnly spent, setGlobal applied at once.
    const g = { danny_pointer_sent: true, revelation_heard: true, night_confrontation_ready: true, danny_fate: 'exposed', victoria_fate: '', roster_seen: true };
    const spent = new Set(); let sent = 0;
    const close = () => { for (let i = 0; i < mm.length; i++) {
        const m = mm[i]; if (m.eventPattern !== 'conversation_closed:danny_foster' || spent.has(i)) continue;
        if (!fires('agent_0x99', i, {}, g)) continue;
        if (m.onceOnly) spent.add(i);
        if (m.setGlobal) Object.assign(g, m.setGlobal);
        if (m.sendTimedMessage && /last move/.test(m.sendTimedMessage.message)) sent++;
    } };
    close(); assert.equal(sent, 1, 'first close sends once');
    assert.equal(g.sterling_pointer_sent, true);
    g.draft_seen = true; g.roster_seen = false; close();
    g.usb_seen = true; close();
    assert.equal(sent, 1, 're-talk after another read sends nothing more');
    // A first close with nothing read latches too: the m45 office pointer was the step.
    const h = { danny_pointer_sent: true, danny_fate: 'exposed' };
    assert.equal(fires('agent_0x99', latch, {}, h), true);
    assert.equal(fires('agent_0x99', latch, {}, { ...h, danny_pointer_sent: false }), false);
    assert.equal(fires('agent_0x99', latch, {}, { ...h, danny_fate: '' }), false);
    assert.equal(fires('agent_0x99', latch, {}, { ...h, debrief_played: true }), false);
});
test('R5 t16/t17: drive read but undecoded when Danny settles holds the pointer; the decode sends one short "She\'s your last move."', () => {
    const holdClose = haxAt((m) => m.eventPattern === 'conversation_closed:danny_foster' && m.setGlobal && m.setGlobal.last_move_held_short === true, 'close hold');
    const holdKo = haxAt((m) => m.eventPattern === 'npc_ko:danny_foster' && m.setGlobal && m.setGlobal.last_move_held_short === true, 'ko hold');
    // R1 fix S1: the hold rows set their own flag; the short decode row reads it. The older decode row (long text) cannot fire on it.
    const send = haxAt((m) => m.eventPattern === 'global_variable_changed:directive_decoded' && m.sendTimedMessage && /^Everything's off their network/.test(m.sendTimedMessage.message), 'old decode send');
    const sendShort = haxAt((m) => m.eventPattern === 'global_variable_changed:directive_decoded' && m.sendTimedMessage && m.sendTimedMessage.message === "She's your last move.", 'short decode send');
    assert.equal(sc.globalVariables.last_move_held_short, false);
    assert.equal(sc.globalVariables.sterling_pointer_texted, false);
    assert.ok(sendShort > holdClose && sendShort > holdKo, 'appended after the holds');
    assert.equal(sendShort, hax().length - 2, 'appended last but the PX lift left twin');
    assert.equal(fires('agent_0x99', sendShort, evt(true), { last_move_held_short: true, victoria_fate: '' }), true);
    assert.equal(fires('agent_0x99', send, evt(true), { last_move_held_short: true, last_move_held: true, victoria_fate: '' }), false, 'old row stays out of the short route');
    assert.equal(fires('agent_0x99', sendShort, evt(true), { last_move_held_short: true, last_move_held: true, victoria_fate: '' }), false, 'and the short row stays out of the long route');
    assert.equal(fires('agent_0x99', sendShort, evt(true), { last_move_held_short: true, sterling_pointer_texted: true, victoria_fate: '' }), false);
    assert.equal(fires('agent_0x99', sendShort, evt(true), { victoria_fate: '' }), false, 'no hold, no text');
    assert.equal(fires('agent_0x99', sendShort, evt(true), { last_move_held_short: true, victoria_fate: '', sterling_clock_armed: true }), false);
    assert.equal(M('agent_0x99', sendShort).sendTimedMessage.message, "She's your last move.", 'S1: the short text only, no "Everything\'s off their network"');
    assert.doesNotMatch(M('agent_0x99', sendShort).sendTimedMessage.message, /off their network/);
    const ok = { danny_pointer_sent: true, revelation_heard: true, night_confrontation_ready: true, danny_fate: 'exposed', victoria_fate: '', usb_seen: true };
    for (const i of [holdClose, holdKo]) {
        assert.equal(fires('agent_0x99', i, {}, ok), true);
        assert.equal(fires('agent_0x99', i, {}, { ...ok, directive_decoded: true }), false, 'decoded: the usb row sends instead');
        assert.equal(fires('agent_0x99', i, {}, { ...ok, danny_pointer_sent: false }), false);
        assert.equal(fires('agent_0x99', i, {}, { ...ok, sterling_clock_armed: true }), false);
        assert.equal(fires('agent_0x99', i, {}, { ...ok, debrief_played: true }), false);
    }
    assert.equal(fires('agent_0x99', send, evt(true), { last_move_held: true, victoria_fate: '' }), true);
    for (const i of [holdClose, holdKo]) assert.equal(fires('agent_0x99', i, {}, { ...ok, sterling_pointer_texted: true }), false, 'S2: already pointed, no hold');
    // t17: the close and KO pointer rows no longer repeat "Everything's off their network".
    // R2 N-a: all six senders (draft, roster, usb x close, KO) set sterling_pointer_texted, so any of them blocks a later hold.
    const senders = hax().filter((m) => (m.eventPattern === 'conversation_closed:danny_foster' || m.eventPattern === 'npc_ko:danny_foster') && m.sendTimedMessage && /last move/.test(m.sendTimedMessage.message));
    assert.equal(senders.length, 6, 'three close and three KO senders');
    for (const m of senders) {
        assert.equal(m.sendTimedMessage.message, "She's your last move.");
        assert.equal(m.setGlobal && m.setGlobal.sterling_pointer_texted, true, 'S2: every sender sets sterling_pointer_texted');
    }
});
test('PX-A: Danny exposed or left, then knocked out with the FTP flag: one "sale" text on that route, not two', () => {
    const koRows = hax().map((m, i) => [m, i]).filter(([m]) => m.eventPattern === 'global_variable_changed:danny_ko' && m.sendTimedMessage);
    const g = { flag_ftp_submitted: true };
    const sends = (fate) => koRows.filter(([, i]) => fires('agent_0x99', i, evt(true), { ...g, danny_fate: fate })).map(([m]) => m.sendTimedMessage.message);
    for (const fate of ['exposed', 'left']) {
        const s = sends(fate);
        assert.equal(s.length, 1, fate);
        assert.doesNotMatch(s[0], /sale|no site list/, 'the sale point was made by the earlier text');
    }
    for (const fate of ['ko', 'protected', '']) {
        const s = sends(fate);
        assert.equal(s.length, 1, fate);
        assert.match(s[0], /no site list tonight\. The sale still goes ahead/, 'other routes keep the original text');
    }
});
test('m27: wing-entry warning skips for a player Terry already challenged; the twin keeps the two globals and offers the guide by name', () => {
    const rows = hax().map((m, i) => [m, i]).filter(([m]) => m.eventPattern === 'room_entered:executive_wing_hallway');
    const warn = rows.find(([m]) => m.sendTimedMessage && /guard_challenged !== true/.test(m.condition || ''));
    const twin = rows.find(([m]) => m.sendTimedMessage && /guard_challenged === true/.test(m.condition || '') && m.setGlobal && m.setGlobal.exec_wing_entered === true);
    assert.ok(warn && twin, 'warning and twin');
    assert.ok(twin[1] > warn[1], 'twin appended after the warning row');
    assert.deepEqual(twin[0].setGlobal, { lockpicking_guide_offered: true, exec_wing_entered: true });
    assert.equal(warn[0].setGlobal.exec_wing_entered, true);
    assert.equal(warn[0].setGlobal.lockpicking_guide_offered, true);
    // PX t1 (20 Dec): the player has met Terry by now, so the twin names him and still offers the guide.
    assert.match(twin[0].sendTimedMessage.message, /Terry works this corridor/);
    assert.match(twin[0].sendTimedMessage.message, /lockpicking guide/);
    assert.ok(countWords(twin[0].sendTimedMessage.message) <= 25);
    const g = { clone_call_done: true };
    assert.equal(fires('agent_0x99', warn[1], {}, { ...g, guard_challenged: false }), true);
    assert.equal(fires('agent_0x99', twin[1], {}, { ...g, guard_challenged: false }), false);
    assert.equal(fires('agent_0x99', warn[1], {}, { ...g, guard_challenged: true }), false);
    assert.equal(fires('agent_0x99', twin[1], {}, { ...g, guard_challenged: true }), true);
    assert.equal(fires('agent_0x99', twin[1], {}, { ...g, guard_challenged: true, debrief_played: true }), false);
    // MI2: a one-sided latch. The first row sets it, the twin only reads it, so a player stopped after
    // an unchallenged entry hears about the keyed office once.
    assert.equal(warn[0].setGlobal.wing_warning_sent, true);
    assert.equal(fires('agent_0x99', twin[1], {}, { ...g, guard_challenged: true, wing_warning_sent: false }), true);
    assert.equal(fires('agent_0x99', twin[1], {}, { ...g, guard_challenged: true, wing_warning_sent: true }), false);
});
test('m44/t2: Danny walk-out car text stays quiet once Sterling\'s clock is armed', () => {
    const i = haxAt((m) => m.eventPattern === 'conversation_closed:danny_foster' && m.sendTimedMessage && /walk out the front/.test(m.sendTimedMessage.message), 'walk-out text');
    assert.equal(fires('agent_0x99', i, {}, { danny_fate: 'left' }), true);
    assert.equal(fires('agent_0x99', i, {}, { danny_fate: 'left', sterling_clock_armed: true }), false);
});

test('m46: the Danny pointer texts wait out Sterling\'s clock; the car text carries the step', () => {
    const find = (re) => npcs.agent_0x99.eventMappings.findIndex((m) => m.eventPattern === 'global_variable_changed:night_confrontation_ready' && m.sendTimedMessage && re.test(m.sendTimedMessage.message));
    const open = find(/See him before Sterling/);
    const settled = find(/Everything's off their network\. She's your last move\./);
    assert.ok(open >= 0 && settled >= 0);
    const g = { revelation_heard: true };
    assert.equal(fires('agent_0x99', open, evt(true), { ...g, danny_fate: '' }), true, 'clock off: Danny first');
    assert.equal(fires('agent_0x99', settled, evt(true), { ...g, danny_fate: 'left' }), true);
    // The arm-2 mapping that sets sterling_clock_armed sits later in the list, so the clock flag is
    // not yet set when these are read; they key on the alert instead (the arm needs victoria_fate '').
    assert.equal(fires('agent_0x99', open, evt(true), { ...g, danny_fate: '', sterling_alerted: true }), false, 'clock arming: only the car text');
    assert.equal(fires('agent_0x99', settled, evt(true), { ...g, danny_fate: 'left', sterling_alerted: true }), false);
    const car = npcs.agent_0x99.eventMappings.findIndex((m) => m.sendTimedMessage && /Get to the conference room/.test(m.sendTimedMessage.message) && m.eventPattern === 'global_variable_changed:night_confrontation_ready');
    assert.ok(car >= 0);
    assert.equal(fires('agent_0x99', car, evt(true), { sterling_alerted: true, victoria_fate: '', danny_fate: '' }), true, 'car text still fires with Danny open');
    assert.equal(fires('agent_0x99', car, evt(true), { sterling_alerted: true, victoria_fate: '', danny_fate: 'left' }), true, 'Danny settled and alerted: the car text is the one pointer');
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
test('closing_debrief sterling_gone: opens the call-in; the later mapping skips only the non-last Face Sterling task (ending-bypass F1)', () => {
    const m = M('closing_debrief', 20);
    assert.equal(m.eventPattern, 'global_variable_changed:sterling_gone');
    assert.equal(m.skipTask, undefined); assert.equal(m.unlockTask, 'call_in_after_sweep');
    assert.equal(fires('closing_debrief', 20, evt(true)), true);
    const sk = M('closing_debrief', 21);
    assert.equal(sk.eventPattern, 'global_variable_changed:sterling_gone');
    assert.equal(sk.skipTask, 'victoria_choice_made');
    assert.equal(fires('closing_debrief', 21, evt(true), { victoria_choice_made: false }), true);
    assert.equal(fires('closing_debrief', 21, evt(true), { victoria_choice_made: true }), false);
    assert.equal(fires('closing_debrief', 21, evt(false)), false);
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
test('Terry timer (m1, M2): he must actually have left and Sterling must still be open', () => {
    const t = sc.timers.find(x => x.id === 'terry_reaches_sterling');
    const d = quiet(() => new ScenarioTimerDispatcher(sc, {}));
    assert.equal(d._evaluateCondition(t.condition, base()), true);
    for (const g of [{ guard_knocked_out: true }, { guard_attacking: true }, { victoria_fate: 'ko' }, { victoria_fate: 'taken' }]) assert.equal(d._evaluateCondition(t.condition, { ...base(), ...g }), false, JSON.stringify(g));
});
test('Terry walk-in barks: lie and SAFETYNET variants are disjoint; not after a knockout or on the radio route', () => {
    const base2 = { ...nightG, terry_to_sterling: true };
    for (const told of [false, true]) {
        assert.equal(fires('terry_mott', T + 1, evt(true), { ...base2, guard_told_safetynet: told }), !told);
        assert.equal(fires('terry_mott', T + 2, evt(true), { ...base2, guard_told_safetynet: told }), told);
    }
    for (const i of [T + 1, T + 2]) {
        assert.equal(fires('terry_mott', i, evt(true), { ...base2, victoria_fate: 'ko' }), false, 'M2: Sterling is on the floor');
        assert.equal(fires('terry_mott', i, evt(true), { ...base2, guard_knocked_out: true }), false);
        assert.equal(fires('terry_mott', i, evt(true), nightG), false, 'radio route: no walk-in');
        assert.deepEqual(M('terry_mott', i).walkIn, { from: 'main_hallway' }); assert.equal(M('terry_mott', i).onceOnly, true);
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
    // M2 twin (index 12): fate settled while he was away, so no alert and no walk-in; show him on entry
    const f = T + 10;
    assert.equal(M('terry_mott', f).setVisible, true); assert.equal(M('terry_mott', f).onceOnly, undefined);
    assert.equal(fires('terry_mott', f, {}, { terry_to_sterling: true, victoria_fate: 'ko' }), true);
    assert.equal(fires('terry_mott', f, {}, { terry_to_sterling: true }), false);
    assert.equal(fires('terry_mott', f, {}, { victoria_fate: 'ko' }), false);
    assert.equal(fires('terry_mott', f, {}, { terry_to_sterling: true, victoria_fate: 'ko', guard_knocked_out: true }), false);
});
test('Terry door-hold barks (m5): Danny rang down; the post is taken after a 20 s phone call', () => {
    for (const i of [T + 5, T + 6]) {
        const m = M('terry_mott', i);
        assert.equal(m.bark, 'Mr Foster rang down. Wants someone on his door. Didn\'t say why.');
        assert.equal(m.delayMs, 20000); assert.ok(m.barkDelay >= 300);
        assert.doesNotMatch(m.bark, /Company says/);
    }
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
    assert.equal(fires('terry_mott', e, {}, { danny_fate: 'exposed', sterling_alerted: true, terry_to_sterling: true }), true);
    assert.equal(fires('terry_mott', e, {}, { danny_fate: 'exposed', sterling_alerted: true }), false, 't1: radio route is covered by the never-left twin only');
    assert.equal(fires('terry_mott', e, {}, { danny_fate: 'left', sterling_alerted: true, terry_to_sterling: true }), false);
    for (const i of [d, e]) assert.equal(fires('terry_mott', i, {}, { danny_fate: 'exposed', sterling_alerted: true, terry_to_sterling: true, guard_attacking: true }), false);
    // t1: the two reload twins are never both true
    for (const tts of [false, true]) for (const al of [false, true]) assert.ok(!(fires('terry_mott', d, {}, { danny_fate: 'exposed', terry_to_sterling: tts, sterling_alerted: al }) && fires('terry_mott', e, {}, { danny_fate: 'exposed', terry_to_sterling: tts, sterling_alerted: al })));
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
    assert.equal(fires('danny_foster', 0, {}, { mission_phase: 'act2_infiltration', danny_fate: 'left' }), false);
    assert.equal(fires('danny_foster', 0, {}, { mission_phase: 'act1' }), false);
    const leftWalk = M('danny_foster', 2), leftHide = M('danny_foster', 3);
    assert.equal(leftWalk.eventPattern, 'conversation_closed:danny_foster'); assert.deepEqual(leftWalk.walkOut, { to: 'executive_wing_hallway' });
    assert.equal(fires('danny_foster', 2, {}, { danny_fate: 'left' }), true);
    assert.equal(fires('danny_foster', 2, {}, { danny_fate: 'protected' }), false);
    assert.equal(leftHide.eventPattern, 'room_entered:danny_office'); assert.equal(leftHide.setVisible, false);
    assert.equal(fires('danny_foster', 3, {}, { danny_fate: 'left' }), true);
    const protHide = M('danny_foster', 4);
    assert.equal(protHide.eventPattern, 'room_entered:danny_office'); assert.equal(protHide.setVisible, false);
    assert.equal(fires('danny_foster', 4, {}, { danny_fate: 'protected' }), true);
    assert.equal(fires('danny_foster', 4, {}, { danny_fate: 'left' }), false);
});
test('m23: HaX covers the police call once guard_police_called is set', () => {
    const i = npcs.agent_0x99.eventMappings.findIndex(m => /Security called it in/.test((m.sendTimedMessage && m.sendTimedMessage.message) || ''));
    assert.ok(i >= 67);
    const m = M('agent_0x99', i);
    assert.equal(m.eventPattern, 'global_variable_changed:guard_police_called');
    assert.equal(m.onceOnly, true);
    assert.equal(fires('agent_0x99', i, evt(true), { guard_police_called: true }), true);
    assert.equal(fires('agent_0x99', i, evt(true), { guard_police_called: true, debrief_played: true }), false);
});
test('M10: Danny-left car text waits for his walk-out, not the fate flag', () => {
    const i = npcs.agent_0x99.eventMappings.findIndex(m => /Car saw Danny walk out/.test((m.sendTimedMessage && m.sendTimedMessage.message) || ''));
    assert.ok(i >= 67);
    const m = M('agent_0x99', i);
    assert.equal(m.eventPattern, 'conversation_closed:danny_foster');
    assert.equal(fires('agent_0x99', i, {}, { danny_fate: 'left' }), true);
    assert.equal(fires('agent_0x99', i, evt('left'), { danny_fate: 'left' }), true);
    assert.equal(fires('agent_0x99', i, {}, { danny_fate: '' }), false);
    assert.equal(fires('agent_0x99', i, {}, { danny_fate: 'left', debrief_played: true }), false);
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

test('every global a new mapping sets has a reader: a timer, a mapping condition or pattern, or the ink', () => {
    const text = JSON.stringify(sc);
    const inkDir = join(root, 'scenarios/m03_ghost_in_the_machine/ink');
    const ink = readdirSync(inkDir).filter(f => f.endsWith('.ink')).map(f => readFileSync(join(inkDir, f), 'utf8')).join('\n');
    const timerKeys = new Set(sc.timers.flatMap(t => [t.startOnGlobal, t.cancelOnGlobal]));
    for (const [id, n] of Object.entries(OLD)) for (const m of npcs[id].eventMappings.slice(n)) for (const key of Object.keys(m.setGlobal || {})) {
        const readers = timerKeys.has(key) || text.includes(`global_variable_changed:${key}`) || text.includes(`globalVars.${key}`) || new RegExp(`\\b${key}\\b`).test(ink);
        assert.ok(readers, `${id}: ${key} is set but nothing reads it`);
    }
});

// ---- chains end to end: setGlobal -> mapping -> setGlobal -> real timer dispatcher (M2/m8)
// A tiny bus stands in for window.eventDispatcher. Every mapping of every NPC listens by eventPattern;
// a passing condition applies setGlobal (which emits in turn) and records sendTimedMessage texts.
// The dispatcher is the real ScenarioTimerDispatcher, listening on the same bus.
function rig(start = {}) {
    const globals = { ...base(), ...start };
    const handlers = {}; const said = []; const walked = []; const once = new Set();
    const bus = {
        on(e, h) { (handlers[e] ||= []).push(h); }, off() {},
        emit(e, data) { for (const h of [...(handlers[e] || [])]) h(data); },
    };
    for (const [nid, n] of Object.entries(npcs)) (n.eventMappings || []).forEach((m, idx) => {
        bus.on(m.eventPattern, (data) => {
            if (m.onceOnly) { const k = nid + ':' + idx; if (once.has(k)) return; }
            window.gameState.globalVariables = globals;
            if (m.condition && !quiet(() => safeEvaluateCondition(m.condition, data || {}))) return;
            if (m.onceOnly) once.add(nid + ':' + idx);
            if (m.walkOut) walked.push([nid, 'out']);
            if (m.walkIn) walked.push([nid, 'in']);
            for (const [k, v] of Object.entries(m.setGlobal || {})) set(k, v);
            if (m.sendTimedMessage) said.push({ npc: nid, idx, text: m.sendTimedMessage.message });
            if (m.skipTask) said.push({ npc: nid, idx, skip: m.skipTask });
        });
    });
    const set = (k, v) => { const old = globals[k]; globals[k] = v; bus.emit(`global_variable_changed:${k}`, { varName: k, oldValue: old, value: v }); };
    window.gameState = { globalVariables: globals }; window.eventDispatcher = bus;
    const t0 = Date.now();
    const d = quiet(() => new ScenarioTimerDispatcher(sc, { startTime: t0 }));
    const tick = (ms) => quiet(() => d.update(t0 + ms));
    const texts = () => said.filter(x => x.text).map(x => x.text);
    return { globals, set, bus, d, tick, said, texts, walked, ftp: () => bus.emit('objective_task_completed:submit_ftp_flag', {}), cancelled: (id) => d._cancelledTimers.has(id), fired: (id) => d.firedTimers.has(id) };
}
const MIN = 60000;
// The excuse sets terry_to_sterling inside the chat; Terry sets off, and the Terry timer starts, when it closes.
const lieToldAndClosed = (r) => { r.set('terry_to_sterling', true); r.bus.emit('conversation_closed:terry_mott', { data: { npcId: 'terry_mott' } }); };
test('chain: Danny protected, then the FTP flag: list phoned, sale timer cancelled, never sold, one HaX text', () => {
    const r = rig();
    r.set('danny_fate', 'protected');
    assert.equal(r.globals.sites_phoned, false);
    r.ftp();
    assert.equal(r.globals.flag_ftp_submitted, true); assert.equal(r.globals.sites_phoned, true); assert.equal(r.globals.danny_named_sites, true);
    assert.equal(r.cancelled('next_site_sale'), true);
    r.tick(30 * MIN);
    assert.equal(r.globals.next_site_sold, false);
    const t = r.texts();
    assert.ok(t.some(x => /rung us/.test(x)) && t.some(x => /Danny's phoned his site list/.test(x)) && t.some(x => /sale's dead/.test(x)));
    assert.ok(!t.some(x => /just been sold/.test(x)));
});
test('chain: the sale runs out first, then Danny is protected: SOLD text, then the sold twin, never "sale\'s dead" (M1)', () => {
    const r = rig();
    r.ftp();
    assert.equal(r.globals.flag_ftp_submitted, true);
    r.tick(19 * MIN); assert.equal(r.globals.next_site_sold, false);
    r.tick(21 * MIN); assert.equal(r.globals.next_site_sold, true);
    r.set('danny_fate', 'protected');
    assert.equal(r.globals.danny_named_sites, true);
    const t = r.texts();
    assert.ok(t.some(x => /just been sold/.test(x)));
    assert.ok(t.some(x => /patch the one that sold/.test(x)));
    assert.ok(!t.some(x => /sale's dead/.test(x)), t.join(' | '));
});
test('chain: the list is got in Danny\'s scene (ink sets danny_named_sites): clock cancelled and HaX says the sale is dead (m7)', () => {
    const r = rig();
    r.set('danny_fate', 'exposed'); r.ftp();
    r.set('danny_named_sites', true);
    assert.equal(r.cancelled('next_site_sale'), true);
    r.tick(30 * MIN); assert.equal(r.globals.next_site_sold, false);
    assert.ok(r.texts().some(x => /Got Danny's list/.test(x)));
});
test('chain: Danny knocked out after the FTP flag: the clock keeps running, the sale goes ahead, HaX says so (m6, R2 m1)', () => {
    const r = rig();
    r.ftp(); r.set('danny_ko', true);
    assert.equal(r.cancelled('next_site_sale'), false);
    r.tick(30 * MIN);
    assert.equal(r.globals.next_site_sold, true);
    const t = r.texts();
    assert.ok(t.some(x => /out cold, so no site list tonight/.test(x)));
    assert.ok(t.some(x => /Too late\. The next hospital's just been sold\.$/.test(x)), t.join(' | '));
    assert.ok(!t.some(x => /can still get it patched/.test(x)), t.join(' | '));
});
test('R2 m1: HaX 78 ("the sale still goes ahead") agrees with the timer, and HaX 69/80 are disjoint on danny_ko', () => {
    assert.match(M('agent_0x99', 78).sendTimedMessage.message, /The sale still goes ahead/);
    const sale = sc.timers.find(t => t.id === 'next_site_sale').condition;
    assert.ok(!/danny_ko/.test(sale), sale);
    assert.equal(M('agent_0x99', 24).sendTimedMessage.message.includes('The next one sells tonight. Danny\'s out cold, so no list.'), true);
    const m69 = M('agent_0x99', 69), m80 = M('agent_0x99', 80);
    assert.equal(m80.eventPattern, 'global_variable_changed:next_site_sold'); assert.equal(m80.onceOnly, true); assert.equal(m80.sendTimedMessage.delay, 1000);
    assert.equal(m80.sendTimedMessage.message, "Too late. The next hospital's just been sold.");
    for (const danny_ko of [false, true]) for (const debrief_played of [false, true]) {
        const g = { danny_ko, debrief_played };
        assert.equal(ev(m69.condition, evt(true), g), !danny_ko && !debrief_played, JSON.stringify(g));
        assert.equal(ev(m80.condition, evt(true), g), danny_ko && !debrief_played, JSON.stringify(g));
    }
});
test('R2 m2: HaX speaks of Danny, never "Foster", in its timed texts 68 and 70-79', () => {
    for (const i of [68, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79]) assert.doesNotMatch(M('agent_0x99', i).sendTimedMessage.message, /Foster/, String(i));
});
test('t3: Terry 13 shows him again when a fate is set and the timer never alerted her', () => {
    const m = M('terry_mott', 13);
    assert.equal(m.eventPattern, 'global_variable_changed:victoria_fate'); assert.equal(m.setVisible, true);
    const ok = { terry_to_sterling: true };
    assert.equal(ev(m.condition, evt('ko'), ok), true);
    assert.equal(ev(m.condition, evt(''), ok), false);
    assert.equal(ev(m.condition, evt('ko'), { ...ok, sterling_alerted: true }), false);
    assert.equal(ev(m.condition, evt('ko'), { ...ok, guard_knocked_out: true }), false);
    assert.equal(ev(m.condition, evt('ko'), {}), false);
});
test('chain: the lie, 20 s, Sterling alerted, the clock armed by the fourth flag, 8 minutes, she is gone', () => {
    const r = rig({ clone_call_done: true });
    lieToldAndClosed(r);
    assert.deepEqual(r.walked, [['terry_mott', 'out']]);
    r.tick(19000); assert.equal(r.globals.sterling_alerted, false);
    r.tick(21000);
    assert.equal(r.globals.sterling_alerted, true);
    assert.deepEqual(r.walked.map(x => x[1]), ['out', 'in']);
    assert.equal(r.globals.sterling_clock_armed, false, 'alert first: the fourth flag has not landed');
    assert.ok(r.texts().some(x => /engine running\. I think it's for Sterling/.test(x)));
    r.set('night_confrontation_ready', true);
    assert.equal(r.globals.sterling_clock_armed, true);
    r.tick(21000 + 7 * MIN); assert.equal(r.globals.sterling_gone, false);
    r.tick(21000 + 9 * MIN); assert.equal(r.globals.sterling_gone, true);
    assert.ok(r.texts().some(x => /got away/.test(x)));
    assert.ok(r.said.some(x => x.skip === 'victoria_choice_made'), 'Face Sterling is skipped once she has gone');
});
test('chain: Sterling already knocked out when the lie is told: no alert, no clock, no car text (M2)', () => {
    const r = rig({ clone_call_done: true, victoria_fate: 'ko' });
    lieToldAndClosed(r);
    r.tick(60000);
    assert.equal(r.globals.sterling_alerted, false);
    assert.equal(r.globals.sterling_clock_armed, false);
    assert.deepEqual(r.walked.map(x => x[1]), ['out'], 'never walks back in on an alert that did not happen');
    assert.ok(!r.texts().some(x => /car's pulled up/.test(x)));
});
test('chain: Terry is knocked out before he leaves: M11 alerts Sterling on the radio silence, timer does not walk him in', () => {
    const r = rig({ clone_call_done: true });
    r.set('terry_to_sterling', true);
    r.set('guard_knocked_out', true);
    r.tick(60000);
    assert.equal(r.globals.sterling_alerted, true);
    assert.ok(r.texts().some(x => /stopped answering his radio/.test(x)));
    assert.deepEqual(r.walked.map(x => x[1]), ['out'], 'timer does not walk a KO guard in');
});
test('chain: Sterling\'s fate is settled during the 8 minutes: her timer is cancelled and she never leaves', () => {
    const r = rig({ clone_call_done: true });
    r.set('night_confrontation_ready', true); lieToldAndClosed(r); r.tick(21000);
    assert.equal(r.globals.sterling_clock_armed, true);
    r.set('victoria_fate', 'taken');
    assert.equal(r.cancelled('sterling_leaves'), true);
    r.tick(30 * MIN); assert.equal(r.globals.sterling_gone, false);
});

// ---- Pre-deploy m03 fix (11 Dec): warning beat, escape bark, decode_directive close
test('predeploy: the warning timer sits two minutes before the leave timer, hidden, and HaX answers it', () => {
    const w = sc.timers.find(t => t.id === 'sterling_warning'), l = sc.timers.find(t => t.id === 'sterling_leaves');
    assert.equal(w.startOnGlobal, l.startOnGlobal); assert.equal(w.cancelOnGlobal, l.cancelOnGlobal);
    assert.equal(l.delayMs - w.delayMs, 120000); assert.equal(w.showCountdown, false);
    assert.deepEqual(w.setGlobal, { sterling_time_short: true });
    const i = npcs.agent_0x99.eventMappings.findIndex(m => m.eventPattern === 'global_variable_changed:sterling_time_short');
    assert.ok(i >= 80, 'appended last');
    assert.equal(fires('agent_0x99', i, evt(true), { victoria_fate: '' }), true);
    assert.equal(fires('agent_0x99', i, evt(true), { victoria_fate: 'ko' }), false);
    assert.equal(fires('agent_0x99', i, evt(true), { sterling_gone: true }), false);
});
test('predeploy: the warning is not held by a chat, so a long chat cannot swallow it or move the deadline', () => {
    const w = sc.timers.find(t => t.id === 'sterling_warning'), l = sc.timers.find(t => t.id === 'sterling_leaves');
    assert.ok(!w.waitUntilIdle, 'warning fires on time');
    assert.equal(l.waitUntilIdle, true, 'the leave timer is still held while a chat is open');
});
test('chain: warning at 6 min, HaX text, gone at 8 min; a chat open from 5.5 to 9 min holds only the leave, never the warning', () => {
    const r = rig({ clone_call_done: true });
    lieToldAndClosed(r); r.tick(21000);
    r.set('night_confrontation_ready', true);
    assert.equal(r.globals.sterling_clock_armed, true);
    r.tick(21000 + 5 * MIN); assert.equal(r.globals.sterling_time_short, false);
    assert.ok(!r.texts().some(x => /car door open/.test(x)));
    r.tick(21000 + 6.5 * MIN);
    assert.equal(r.globals.sterling_time_short, true);
    assert.equal(r.texts().filter(x => /car door open/.test(x)).length, 1);
    assert.equal(r.globals.sterling_gone, false);
    // a chat is open past the deadline: the leave timer waits, with the warning already given
    window.MinigameFramework = { isOpen: (s) => s === 'person-chat', currentMinigame: { _ending: false } };
    try {
        r.tick(21000 + 9 * MIN); assert.equal(r.globals.sterling_gone, false, 'held while the chat is open');
    } finally { window.MinigameFramework = undefined; }
    r.tick(21000 + 9.1 * MIN); assert.equal(r.globals.sterling_gone, true, 'fires on the first idle frame');
    assert.equal(r.texts().filter(x => /car door open/.test(x)).length, 1, 'the warning is not repeated');
    assert.ok(r.texts().some(x => /got away/.test(x)));
});
test('predeploy: HaX warning reports only what the car sees outside, and names no room or route', () => {
    const m = npcs.agent_0x99.eventMappings.find(m => m.eventPattern === 'global_variable_changed:sterling_time_short');
    const t = m.sendTimedMessage.message;
    assert.match(t, /driver/); assert.match(t, /out front/);
    assert.doesNotMatch(t, /office|desk|coat|bag|inside|upstairs|corridor|conference|lift|stairs/i);
});
test('predeploy: decode_directive is skipped at the debrief only when the drive was found and not decoded', () => {
    const i = npcs.agent_0x99.eventMappings.findIndex(m => m.skipTask === 'decode_directive');
    assert.ok(i >= 80);
    assert.equal(fires('agent_0x99', i, evt(true), { usb_seen: true }), true);
    assert.equal(fires('agent_0x99', i, evt(true), { usb_seen: true, directive_decoded: true }), false);
    assert.equal(fires('agent_0x99', i, evt(true), {}), false);
    assert.equal(fires('agent_0x99', i, evt(false), { usb_seen: true }), false);
});
test('predeploy: Terry says she has driven off, only while he is on his feet', () => {
    const i = npcs.terry_mott.eventMappings.findIndex(m => /car pulling out/.test(m.bark || ''));
    assert.ok(i >= 13);
    assert.equal(fires('terry_mott', i, evt(true), {}), true);
    assert.equal(fires('terry_mott', i, evt(true), { guard_attacking: true }), false, 'not mid-chase');
    assert.equal(fires('terry_mott', i, evt(true), { guard_knocked_out: true }), false);
});
test('round 3: Terry resume mapping matches challengeOnSight.resumeEvent and sits third from last (close mapping, then the reload twin, follow it); Sterling expiry shows a toast', () => {
    const t = npcs.terry_mott;
    const n = t.eventMappings.length;
    const last = t.eventMappings.find(m => m.eventPattern === t.los.challengeOnSight.resumeEvent);
    assert.ok(last, 'the resume mapping exists');
    assert.equal(t.eventMappings[n - 3], last, 'resume mapping at length-3');
    assert.equal(t.eventMappings[n - 2].eventPattern, 'conversation_closed:terry_mott', 'close mapping at length-2');
    assert.equal(t.eventMappings[n - 1].eventPattern, 'room_entered:executive_wing_hallway', 'reload twin at length-1');
    assert.equal(last.targetKnot, 'reopen_menu');
    assert.equal(last.conversationMode, 'person-chat');
    const gone = npcs.agent_0x99.eventMappings.find(m => m.eventPattern === 'global_variable_changed:sterling_gone');
    assert.ok(gone.actions.some(a => a.type === 'hint' && a.tone === 'warning'));
});

// MS2 (m29): the 20 s count starts when Terry sets off (his chat closes), not when the excuse sets the flag.
test('MS2: a chat open past 20 s after the excuse no longer leaves the Terry timer overdue; the count starts at close', () => {
    const t = sc.timers.find(x => x.id === 'terry_reaches_sterling');
    assert.equal(t.startOnGlobal, 'terry_walk_started'); assert.equal(t.delayMs, 20000);
    const i = npcs.terry_mott.eventMappings.findIndex(m => m.eventPattern === 'conversation_closed:terry_mott');
    assert.equal(i, npcs.terry_mott.eventMappings.length - 2, 'after the resume mapping, before the reload twin'); assert.deepEqual(npcs.terry_mott.eventMappings[i].setGlobal, { terry_walk_started: true });
    const r = rig({ clone_call_done: true });
    r.set('terry_to_sterling', true);
    r.tick(60000); // the chat stays open for a minute (slow reader, voiced lines)
    assert.equal(r.globals.sterling_alerted, false, 'no count while the chat is open');
    assert.equal(r.globals.terry_walk_started, false);
    r.bus.emit('conversation_closed:terry_mott', { data: { npcId: 'terry_mott' } });
    assert.equal(r.globals.terry_walk_started, true);
    // the rig's clock is simulated but the timer stamps real time: move the stamp to the simulated close (60 s)
    r.d._timerStartTimes.set('terry_reaches_sterling', r.d._timerStartTimes.get('terry_reaches_sterling') + 60000);
    r.tick(60000 + 19000); assert.equal(r.globals.sterling_alerted, false, 'still walking at 19 s');
    r.tick(60000 + 21000); assert.equal(r.globals.sterling_alerted, true, 'alerted 20 s after the close');
    // a fast clicker gets the same 20 s
    const f = rig({ clone_call_done: true });
    lieToldAndClosed(f);
    f.tick(19000); assert.equal(f.globals.sterling_alerted, false);
    f.tick(21000); assert.equal(f.globals.sterling_alerted, true);
});

// MS2 R1 (S1): a reload between the excuse and the chat close fires no conversation_closed, so the timer never started.
test('MS2 S1: the reload twin starts the Terry timer on wing entry (20 s, not before) and does nothing once it has started or he is down', () => {
    const t = npcs.terry_mott;
    const i = t.eventMappings.findIndex(m => m.eventPattern === 'room_entered:executive_wing_hallway' && m.setGlobal && m.setGlobal.terry_walk_started === true);
    assert.equal(i, t.eventMappings.length - 1, 'appended last');
    const m = t.eventMappings[i];
    assert.equal(m.onceOnly, true); assert.ok(!m.walkOut && !m.setVisible, 'he never left after a reload either');
    const r = rig({ clone_call_done: true });
    r.set('terry_to_sterling', true); // reload: no conversation_closed follows
    r.tick(5000); assert.equal(r.globals.terry_walk_started, false);
    r.bus.emit('room_entered:executive_wing_hallway', {});
    assert.equal(r.globals.terry_walk_started, true);
    r.tick(19000); assert.equal(r.globals.sterling_alerted, false, 'not before 20 s');
    r.tick(21000); assert.equal(r.globals.sterling_alerted, true, 'at +20 s');
    // already started (close fired first): the twin adds nothing
    assert.equal(ev(m.condition, {}, { terry_to_sterling: true, terry_walk_started: true }), false);
    assert.equal(ev(m.condition, {}, { terry_to_sterling: true, guard_knocked_out: true }), false);
    assert.equal(ev(m.condition, {}, {}), false, 'never sent');
    assert.equal(ev(m.condition, {}, { terry_to_sterling: true }), true);
    // PX postland462: he never left, so the walk-in "where's our friend" bark is skipped on this path.
    assert.equal(m.setGlobal.terry_stayed_put, true);
    assert.equal(r.globals.terry_stayed_put, true);
    const walkIn = t.eventMappings.find(x => x.eventPattern === 'global_variable_changed:sterling_alerted' && x.bark === "Right. Where's our friend with the files got to?");
    const g = { terry_to_sterling: true, guard_told_safetynet: false, guard_knocked_out: false, victoria_fate: '' };
    assert.equal(ev(walkIn.condition, evt(true), g), true, 'normal walk: the bark plays');
    assert.equal(ev(walkIn.condition, evt(true), { ...g, terry_stayed_put: true }), false, 'reload path: no bark');
    // MI1 (PX R5 m29): the told-SAFETYNET twin skips the walk-in the same way.
    const toldIn = t.eventMappings.find(x => x.eventPattern === 'global_variable_changed:sterling_alerted' && x.bark === "Had to tell her. It's my job.");
    const gt = { ...g, guard_told_safetynet: true };
    assert.equal(ev(toldIn.condition, evt(true), gt), true, 'told walk: the bark plays');
    assert.equal(ev(toldIn.condition, evt(true), { ...gt, terry_stayed_put: true }), false, 'told reload path: no walk-in');
});

// m03 PX lift C1 / C1b: the sale text on the left route, and the M5 "still live" texts that drop out once the sale has run.
const saleRows = () => {
    const rows = hax().filter(m => m.eventPattern === 'global_variable_changed:next_site_sold' && m.sendTimedMessage);
    return {
        rows,
        list: rows.find(m => /can still get it patched/.test(m.sendTimedMessage.message)),
        ko: rows.find(m => /danny_ko === true/.test(m.condition)),
        left: rows.find(m => /danny_fate === 'left'/.test(m.condition)),
    };
};
test('PX C1: the left twin of the sale text is the last HaX row, same text as the KO twin, no list promise', () => {
    const { rows, list, ko, left } = saleRows();
    assert.equal(rows.length, 3);
    assert.ok(left && list && ko);
    assert.equal(left, hax()[hax().length - 1], 'appended last');
    assert.equal(left.onceOnly, true); assert.equal(left.sendTimedMessage.delay, 1000);
    assert.equal(left.sendTimedMessage.message, "Too late. The next hospital's just been sold.");
    assert.equal(left.sendTimedMessage.message, ko.sendTimedMessage.message);
    assert.match(list.condition, /danny_fate !== 'left'/);
});
test('PX C1: exactly one of the three sale rows fires per route once the sale ran, none after the debrief', () => {
    const { rows } = saleRows();
    for (const danny_ko of [false, true]) for (const danny_fate of ['', 'exposed', 'left', 'protected']) for (const debrief_played of [false, true]) {
        const g = { danny_ko, danny_fate, debrief_played };
        const hits = rows.filter(m => ev(m.condition, evt(true), g));
        assert.equal(hits.length, debrief_played ? 0 : 1, JSON.stringify(g));
        assert.equal(rows.filter(m => ev(m.condition, evt(false), g)).length, 0, 'value false never fires');
    }
    // a left Danny who is also knocked out falls to the KO twin, not the left twin
    const { ko, left } = saleRows();
    assert.equal(ev(ko.condition, evt(true), { danny_ko: true, danny_fate: 'left' }), true);
    assert.equal(ev(left.condition, evt(true), { danny_ko: true, danny_fate: 'left' }), false);
});
test('PX C1b: both M5 "still live" rows carry skipIfGlobal next_site_sold', () => {
    const m5 = hax().filter(m => m.eventPattern === 'global_variable_changed:danny_fate' && m.sendTimedMessage && /That sale's still live/.test(m.sendTimedMessage.message));
    assert.equal(m5.length, 2);
    for (const m of m5) assert.equal(m.sendTimedMessage.skipIfGlobal, 'next_site_sold');
});
test('offer build R1 M1: no "sale still live" text once the arrest has stopped the sale', () => {
    const live = hax().filter(m => m.sendTimedMessage && /That sale's still live|The sale still goes ahead/.test(m.sendTimedMessage.message));
    assert.equal(live.length, 3);
    for (const m of live) {
        const ko = m.eventPattern === 'global_variable_changed:danny_ko';
        const value = ko ? true : /value === 'left'/.test(m.condition) ? 'left' : 'exposed';
        const g = { flag_ftp_submitted: true, ...(ko ? { danny_ko: true } : { danny_fate: value }) };
        assert.equal(ev(m.condition, evt(value), g), true, `${value}: sale open`);
        assert.equal(ev(m.condition, evt(value), { ...g, sale_offer_closed: true }), false, `${value}: sale stopped`);
    }
});
test('PX C1 chain: Danny left, then the sale: one text, the left twin, no list promise', () => {
    const r = rig();
    r.set('danny_fate', 'left'); r.ftp(); r.tick(30 * MIN);
    assert.equal(r.globals.next_site_sold, true);
    const t = r.texts().filter(x => /just been sold/.test(x));
    assert.equal(t.length, 1, r.texts().join(' | '));
    assert.match(t[0], /Too late\. The next hospital's just been sold\.$/);
    assert.ok(!r.texts().some(x => /can still get it patched/.test(x)), r.texts().join(' | '));
});

// ---- the open sale settled in Sterling's room: sale_offer_closed reaches the mappings first
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const { default: inkState } = await import(dataUrl(readFileSync(join(js, 'systems/npc-conversation-state.js'), 'utf8')));
const victoriaInk = readFileSync(join(root, 'scenarios/m03_ghost_in_the_machine/ink/m03_npc_victoria.json'), 'utf8').replace(/^\uFEFF/, '');
const soldTexts = (r) => r.texts().filter(x => /just been sold/.test(x));
for (const [name, knot, pick] of [['recruit', 'confrontation_recruit'], ['release', 'confrontation_escape'], ['trade', 'sale_question', /drive puts you away/]]) {
    test(`offer accepted in the room (${name}): sale_offer_closed is emitted before next_site_sold, and no "Too late" text`, () => {
        for (const danny of [{}, { danny_ko: true }, { danny_fate: 'left' }]) {
            const r = rig({ flag_ftp_submitted: true, usb_seen: true, ...danny });
            const emits = []; const emit = r.bus.emit;
            r.bus.emit = (e, data) => {
                if (e.startsWith('global_variable_changed:')) emits.push([e.split(':')[1], r.globals.sale_offer_closed]);
                emit(e, data);
            };
            const story = new inkjs.Story(victoriaInk);
            story.allowExternalFunctionFallbacks = true;
            quiet(() => {
                inkState.syncGlobalVariablesToStory(story);
                inkState.observeGlobalVariableChanges(story, 'victoria_sterling');
                story.ChoosePathString(knot);
                while (story.canContinue) story.Continue();
                if (pick) {
                    story.ChooseChoiceIndex(story.currentChoices.findIndex(c => pick.test(c.text)));
                    while (story.canContinue) story.Continue();
                }
            });
            const at = (n) => emits.findIndex(([k]) => k === n);
            assert.ok(at('sale_offer_closed') >= 0 && at('sale_offer_closed') < at('next_site_sold'), JSON.stringify(emits));
            assert.equal(emits[at('next_site_sold')][1], true, 'the store already holds sale_offer_closed');
            assert.deepEqual(soldTexts(r), []);
        }
    });
}
test('the three "just been sold" rows: blocked once the sale was settled in the room, at trigger and at delivery', () => {
    const late = hax().filter(m => m.eventPattern === 'global_variable_changed:next_site_sold' && m.sendTimedMessage);
    assert.equal(late.length, 3);
    for (const m of late) assert.equal(m.sendTimedMessage.skipIfGlobal, 'sale_offer_closed');
    for (const danny of [{}, { danny_ko: true }, { danny_fate: 'left' }]) {
        assert.equal(late.filter(m => ev(m.condition, evt(true), danny)).length, 1, JSON.stringify(danny));
        assert.equal(late.filter(m => ev(m.condition, evt(true), { ...danny, sale_offer_closed: true })).length, 0, JSON.stringify(danny));
    }
});
