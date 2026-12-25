// m04 story slice S3: documents, objects, objectives, brief text and mission.json.
// Run with: node --test test/js/m04-documents.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const render = erb => {
    const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(erb)})
  STDOUT.puts JSON.generate(json)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
};
const dir = join(root, 'scenarios/m04_critical_failure');
const SC = render(join(dir, 'scenario.json.erb'));
const MISSION = readFileSync(join(dir, 'mission.json'), 'utf8');

const strings = [];
(function walk(v) {
    if (typeof v === 'string') strings.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
})(SC);
const count = frag => strings.filter(s => s.includes(frag)).length;
const items = [];
(function walk(v, inRoom) {
    if (Array.isArray(v)) v.forEach(x => walk(x));
    else if (v && typeof v === 'object') {
        if (v.type && v.name) items.push(v);
        Object.values(v).forEach(x => walk(x));
    }
})(SC.rooms);
const item = name => items.find(i => i.name === name);
const allMappings = () => Object.values(SC.rooms).flatMap(r => r.npcs || []).flatMap(n => (n.eventMappings || []).map(m => [n.id, m]));
const tasks = () => (SC.objectives || []).flatMap(a => a.tasks || []);

// [old fragment that must be gone, new fragment that must be present once]
const ROWS = {
    'S3-01': ['The shed of a full bank', 'Press the ESD. Grid control releases the load above 50 MW.', 2], // S3-02 uses the same sentence
    'S3-02': ['Press the hardwired ESD pushbutton', '1. Press the ESD. Grid control releases the load above 50 MW.'],
    'S3-03': ['Grid control is holding until the site is secure', 'NOT ARMED. GRID PERMISSIVE NOT RECEIVED. Not with him on his feet.'],
    'S3-04': ['"The man holding', "Once you have the crew's kit from the workshop, the man holding the trigger"],
    'S3-05': ['charge ceiling RAISED', 'user root'],
    'S3-06': ['built by SAFETYNET from the reader logs', 'cloned from her card as she went down by your RFID cloner.'],
    'S3-07': ['Their reference cards for the site staff', "I've added our file prints of the cell."],
    'S3-08': ['The SCADA HMI claims', 'consistent with battery thermal stress.'],
    'S3-09': ['coincides exactly with the OptiGrid', 'RECORDING GAPS'],
    'S3-10': ['Unauthorised hardware bypass', 'Hardware bypass module fitted across the interlock terminals.'],
    'S3-11': ['forcing charge beyond the certified ceiling', 'Night module-swap crew (9)'],
    'S3-12': ['The interlocks exist for exactly', 'ESD interlocks: hardwired to plant room'],
    'S3-13': ['64 modules', 'Rack Bank A: 64 racks'],
    'S3-14': ['Rack Bank B: 64 modules', 'Rack Bank B: 64 racks'],
    'S3-15': ['4 MW string inverters', '4 × 25 MW inverter blocks'],
    'S3-16': ['reading, cracking and emulating MIFARE', 'reading and replaying 125 kHz prox cards (and cracking MIFARE)'],
    'S3-17': ['The workshop terminal HaX pointed you to', "Your SAFETYNET field box, patched into the workshop's OT switch."],
    'S3-18': ['root-only calibration override', 'The charge-ceiling override - the charge ceiling'],
    'S3-19': ['Rack Bank C: PRIMARY', 'Rack Bank B: PRIMARY overcharge vector armed'],
    'S3-20': ['Rack Banks A & B: REDUNDANCY', 'Rack Banks A & C: REDUNDANCY backups armed'],
    'S3-22': ['Grid Safety Auditor', 'Jan 12 - Grid-safety regulator, audit (scheduled)'],
    'S3-23': ['Status: ADVISORY [AMBER]', 'Status: ELEVATED [above advisory], rising', 3], // PX X6: the base reading plus the two alarm-state textVariants
    'S3-24': ['Hydrogen venting and ESD interlocks disabled.', 'Hydrogen vent fans and software ESD interlocks disabled.'],
    'S3-25': ['dumped by the loading-dock door', 'A grab-bag stashed by the loading-dock door: the cell\'s extraction kit.'],
    'S3-26': ['Get a Level 2 workshop card from Relay', "Get Relay's Level 2 card", 3], // the title and its two titleWhenGlobal variants
    'S3-29': ['Keep the trigger holder away from his laptop', 'Stop the trigger holder. Then press the shutdown'],
    'S3-36': ['She walks the inverter room.', 'She walks Hall 2.', 2], // Hall 1 entry and the dial-read twin
    'S3-37': ["You're on the OT network.", "That terminal's on their OT network."],
    'S3-38': ['OptiGrid case by the bench', 'Their tool case is on the bench.', 2], // R4 m9: the all_flags_in workshop twin repeats it
    'S3-39': ['shoved against the end of the bench', 'at the end of the bench. Padlocked.'],
    'S3-40': ['keep pressing for harder', 'Tap Punch and hold Block, bottom right, or press F and hold Q. Or get clear. They won\'t stop while you read this.', 5], // ERB loop: one copy per hostile NPC, plus the hunter's first-fight text (PX X1)
    'S3-41': ["Lift Vance's print now, from the duty round panel in Battery Hall 1.", "That's the kit. Vance's print is on the Hall 1 duty panel.", 2], // second copy is the attack_mechanism_known variant
    'S3-42': ['Q for fists, then E or click', 'Put him down first: tap Punch, bottom right, or press F.'],
    'S3-43': ["inducting anyone tonight", "Nobody's inducting anyone this morning, are they?"],
    'S3-45': ['\u0000never', 'Second half of the fee on completion.'],
    'S3-46': ['\u0000never', 'Only Vance can sound the evacuation, from the ops-desk klaxon.', 2], // friction trim: merged into the two crew-hint texts
    'S3-48': ['Phase 3 looms.\u0000never', 'paid for tonight'],
};
for (const [row, [old, neu, n = 1]] of Object.entries(ROWS)) {
    test(`${row}: old text gone, new text present once`, () => {
        if (!old.includes('\u0000')) assert.strictEqual(count(old), 0, `old anchor still present: ${old}`);
        assert.strictEqual(count(neu), n, `new text must appear ${n} time(s): ${neu}`);
    });
}

test('S3-21 the work-orders note is renamed', () => {
    assert.ok(item("Vance's Email: Unscheduled Crew"));
    assert.ok(!item('Maintenance Work Orders'));
});

test('S3-30 mission.json description says eleven on the rota', () => {
    assert.ok(MISSION.includes('Eleven on the rota and 240,000 are on the feed'));
    assert.ok(!MISSION.includes('Eleven people are on site'));
});

test('no player-facing "auditor" in the scenario or mission.json', () => {
    assert.strictEqual(strings.filter(s => /auditor/i.test(s)).length, 0);
    assert.ok(!/auditor/i.test(MISSION));
});

test('S3-03 the third ESD refusal is gated on voltage_neutralised and stops at "on his feet" (R5 n2)', () => {
    const esd = items.find(i => i.type === 'esd_pushbutton' || i.id === 'esd_pushbutton') || {};
    const v = (esd.minigameData || esd).unauthorizedTextVariants || [];
    const third = v[2];
    assert.ok(third, 'third variant exists');
    assert.match(third.condition, /voltage_neutralised/);
    assert.strictEqual(third.text, 'NOT ARMED. GRID PERMISSIVE NOT RECEIVED. Not with him on his feet.');
    assert.strictEqual(v[1].text.includes('has the hazard, not the cause'), true, 'S3-27 second refusal unchanged');
    assert.ok(v[0].text.includes("won't drop supply on a screen that says everything is fine"), 'S3-27 first refusal unchanged');
});

test('S3-44 mercer_config_sheet sits in optigrid_tool_case and sets both globals on pickup', () => {
    const sheet = items.find(i => i.id === 'mercer_config_sheet');
    assert.ok(sheet, 'item exists');
    const kase = items.find(i => i.id === 'optigrid_tool_case') || Object.values(SC.rooms).flatMap(r => r.objects || []).find(o => o.id === 'optigrid_tool_case');
    assert.ok(kase, 'case exists');
    assert.ok((kase.contents || []).some(c => c.id === 'mercer_config_sheet'));
    assert.strictEqual(sheet.onPickup.setVariable.mercer_signature_found, true);
    // R4 M3: the sheet no longer sets blackout_named (the briefing or the debrief says the name first).
    assert.strictEqual(sheet.onPickup.setVariable.blackout_named, undefined);
    assert.match(sheet.text, /Approved: J\.M\./);
    assert.match(sheet.observations, /left only initials/);
    for (const g of ['mercer_signature_found', 'blackout_named']) assert.strictEqual(SC.globalVariables[g], false, `${g} declared false`);
});

test('S3-47 the Marked Layout sets marked_layout_read on pickup (text unchanged)', () => {
    const layout = item('Facility Blueprints (Marked)');
    assert.ok(layout);
    assert.strictEqual(layout.onPickup.setVariable.marked_layout_read, true);
    // R1 m3: the layout text itself names Blackout, so reading it counts as the player having met the name.
    assert.strictEqual(layout.onPickup.setVariable.blackout_named, true);
    assert.strictEqual(SC.globalVariables.marked_layout_read, false);
    assert.match(layout.text, /MARKED LAYOUT/);
});

test('S3-28 meet_robert_vance is no longer optional; S3-31/32 keep their titles', () => {
    const t = tasks().find(x => x.taskId === 'meet_robert_vance');
    assert.ok(t);
    assert.ok(!('optional' in t));
    assert.strictEqual(tasks().find(x => x.taskId === 'get_past_plant_reader').title, 'Get into the plant room');
    assert.strictEqual(tasks().find(x => x.taskId === 'neutralize_operative_cipher').title, 'Deal with the intruder in Battery Hall 1');
});

test('S3-46 (friction trim) the klaxon clause rides on the crew hint texts; the follow-up keeps its mapping but sends nothing', () => {
    const hax = Object.values(SC.rooms).flatMap(r => r.npcs || []).find(n => n.id === 'agent_0x99');
    const hints = hax.eventMappings.filter(m => /ops-desk klaxon/.test(m.sendTimedMessage?.message || ''));
    assert.equal(hints.length, 2, 'dial-read and clock-started crew hints');
    for (const m of hints) assert.ok(m.sendTimedMessage.message.split(/\s+/).length <= 30);
    const followUp = hax.eventMappings.find(m => m.eventPattern === 'global_variable_changed:crew_hint_texted');
    assert.ok(followUp, 'mapping kept so no eventMapping index moves');
    assert.equal(followUp.sendTimedMessage, undefined);
});

test('S3-33/34/35 credits lines are unchanged', () => {
    for (const frag of ['BLACKOUT: signed the casualty model. Still at large.', 'GRID HELD: 240,000 residents kept on supply', 'SOCIAL FABRIC SAFEHOUSE: located']) {
        assert.strictEqual(count(frag), 1, frag);
    }
});
