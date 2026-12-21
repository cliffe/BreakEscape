// m02 R4 slice B1 (minors m2 to m9). Run with: node test/js/m02-r4-minors.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';
import { playDebrief } from './m02-debrief-helper.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const maps = id => findAll(SC.rooms, n => n.id === id && n.eventMappings)[0].eventMappings;
const holds = (c, value, G) => new Function('value', 'globalVars', 'data', `return (${c ?? 'true'});`)(value, G, {});
const inkSrc = f => readFileSync(join(DIR, 'ink', f), 'utf8');
const HAX = maps('agent_0x99');

test('m2: the scenario has catchHint false; Gary\'s cabinet permission completes investigate_gary_office, last, once', () => {
    assert.equal(SC.catchHint, false);
    const m = HAX.find(x => x.eventPattern === 'global_variable_changed:gary_cabinet_permission');
    assert.ok(m);
    assert.equal(m.completeTask, 'investigate_gary_office');
    assert.equal(m.onceOnly, true);
    assert.ok(holds(m.condition, true, {}) && !holds(m.condition, false, {}));
    assert.equal(HAX.indexOf(m), HAX.length - 5, 'then the three left_lobby setters and the B2 cabinet-opened flag');
});

test('m3: Reeves voices the grievance once in the ambush', () => {
    const src = inkSrc('m02_npc_asset.ink');
    assert.equal(src.split("Since July on nights. Overtime nobody paid").length, 2);
});

test('m4: Ghost texts after the send on the refused-then-paid route, and the debrief says so', () => {
    const m = maps('ghost').at(-1);
    assert.equal(m.eventPattern, 'global_variable_changed:exposed_hospital');
    assert.equal(m.onceOnly, true);
    assert.equal(m.sendTimedMessage.message, 'You paid, and you sent it. I asked for one.');
    assert.ok(holds(m.condition, true, { paid_ransom: true, ghost_deal_refused: true }));
    assert.ok(!holds(m.condition, true, { paid_ransom: false, ghost_deal_refused: true }));
    assert.ok(!holds(m.condition, true, { paid_ransom: true, ghost_deal_refused: false }));
    const paid = playDebrief({ ghost_deal_refused: true, paid_ransom: true }, { knot: 'hospital_exposed_path' }).text;
    assert.ok(paid.includes('Ghost got both. The trusts got the warning. That was worth more.'));
    const free = playDebrief({ ghost_deal_refused: true, paid_ransom: false }, { knot: 'hospital_exposed_path' }).text;
    assert.ok(!free.includes('Ghost got both'));
});

test('m5: Doyle names Bay B in the tour; the curtain line opens on the next ward visit after Bed 4 dies, with no pointer', () => {
    assert.ok(inkSrc('m02_npc_ward_nurse.ink').includes('Sister Doyle: Two in Bay B were critical before any of this.'));
    const m = maps('patient_bed4').at(-1);
    assert.equal(m.eventPattern, 'room_entered:hospital_ward');
    assert.equal(m.targetKnot, 'curtain_drawn');
    assert.equal(m.onceOnly, true);
    assert.ok(holds(m.condition, undefined, { patient_bed4_deceased: true }));
    assert.ok(!holds(m.condition, undefined, { patient_bed4_deceased: false }));
    assert.ok(!m.sendTimedMessage);
});

test('m6: Val\'s bark is last on her list; the report task no longer counts at the ending warning', () => {
    const m = maps('security_guard_patrol').at(-1);
    assert.equal(m.bark, "You said you'd tell me. Go on.");
    assert.equal(m.onceOnly, true);
    const done = { bed2_pump_reset: true, cover_restored: true, backdoor_fully_exploited: true };
    assert.ok(holds(m.condition, undefined, done));
    assert.ok(!holds(m.condition, undefined, { ...done, val_reported_back: true }));
    assert.ok(!holds(m.condition, undefined, { ...done, guard_knocked_out: true }));
    const task = findAll(SC.objectives, n => n.taskId === 'tell_val_findings')[0];
    assert.ok(task, 'task found');
    assert.equal(task.endingCheck, false);
});

test('m7: left_lobby drops the ransom-note text; Val\'s-safe and drill texts wait for idle; the 30 s nudges hold while Bed 4 is in crisis', () => {
    const note = HAX.find(x => /Ransom note read/.test(x.sendTimedMessage?.message || ''));
    assert.equal(note.sendTimedMessage.skipIfGlobal, 'left_lobby');
    for (const room of ['office_corridor', 'hospital_ward', 'staff_room']) {
        const s = HAX.find(x => x.eventPattern === `room_entered:${room}` && x.setGlobal?.left_lobby === true);
        assert.ok(s, room);
        assert.equal(s.onceOnly, true);
    }
    for (const t of [/^Keypad safe on Val/, /^Tonight's 'drill'/]) {
        const m = HAX.find(x => t.test(x.sendTimedMessage?.message || ''));
        assert.equal(m.sendTimedMessage.waitUntilIdle, true);
        assert.ok(m.sendTimedMessage.delay >= 12000, String(m.sendTimedMessage.delay));
    }
    const nudges = HAX.filter(x => x.holdWhileGlobal === 'bed4_crisis_live');
    assert.equal(nudges.length, 2);
    assert.ok(HAX.some(x => x.setGlobal?.bed4_crisis_live === true && x.setGlobal?.slow_path_window_open === true));
    const closers = HAX.filter(x => x.setGlobal && 'bed4_window_closed' in x.setGlobal);
    assert.equal(closers.length, 2);
    for (const c of closers) assert.equal(c.setGlobal.bed4_crisis_live, false);
    assert.equal(SC.globalVariables.bed4_crisis_live, false);
    assert.equal(SC.globalVariables.left_lobby, false);
});

test('m8: one ghost_keys text; the PIN-safe hub choice goes once the ladder is given; cover_burned_who is one answer', () => {
    const keys = HAX.filter(x => x.eventPattern === 'global_variable_changed:backup_recovery_source' && x.condition === "value === 'ghost_keys'");
    assert.equal(keys.length, 1);
    assert.match(keys[0].sendTimedMessage.message, /^Ghost's keys are in\./);
    const retired = HAX.filter(x => /^Ghost's keys are running the restore/.test(x.sendTimedMessage?.message || ''));
    for (const m of retired) assert.equal(m.condition, 'false', 'the old 24 s text is retired in place');
    const ink = inkSrc('m02_phone_agent0x99.ink');
    assert.match(ink, /not pin_hint_plaque_given\} \[I need the offline backup keys\]/);
    assert.ok(!ink.includes('If Ghost wanted you stopped'));
    assert.ok(!ink.includes('Which means somebody on the staff is helping them'));
});

test('m9: the press confirm screen shows two lines', () => {
    const src = inkSrc('m02_object_press_terminal.ink');
    const body = src.split('=== confirm_upload ===')[1].split('->->')[0];
    const spoken = body.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//') && !l.startsWith('#') && l !== 'CONFIRM SEND?' && !/^[{}]/.test(l));
    // R4 B2 UB8: one extra line, only when the inside man has been exposed
    assert.deepEqual(spoken, ["Gary Whitlock's warnings become public.", "The inside man's name goes out with them.", 'Sent in your name.']);
    assert.match(body, /\{insider_asset_exposed:\s+The inside man's name goes out with them\.\s+\}/);
});

// m02 R4 slice B2 (minors m10, m11, m14, m15, m16 and trivials)
test('B2 m11: opening the filing cabinet sets gary_cabinet_opened, last on HaX, no onceOnly; Gary skips the quiz until then', () => {
    const m = HAX.at(-1);
    assert.equal(m.eventPattern, 'item_unlocked');
    assert.match(m.condition, /it_filing_cabinet/);
    assert.deepEqual(m.setGlobal, { gary_cabinet_opened: true });
    assert.ok(!m.onceOnly);
    assert.equal(SC.globalVariables.gary_cabinet_opened, false);
    assert.equal(SC.globalVariables.val_named_reeves, false);
    assert.match(inkSrc('m02_npc_gary_whitlock.ink'), /gary_influence >= 25 and not cost_checked and gary_cabinet_opened/);
});

test('B2 t6: both "Backups found" texts are skipped once the restore manifest is held', () => {
    const texts = HAX.filter(x => /There's more on that server|restore manifest's in your kit/.test(x.sendTimedMessage?.message || ''));
    assert.equal(texts.length, 2);
    for (const t of texts) assert.equal(t.sendTimedMessage.skipIfGlobal, 'restore_manifest_obtained');
});

test('B2 m14: the go-public option needs the relay decision not to have been sent', () => {
    assert.match(inkSrc('m02_npc_asset.ink'), /\+ \{not exposed_hospital and not relay_decision_sent\} \[You go public\./);
});
