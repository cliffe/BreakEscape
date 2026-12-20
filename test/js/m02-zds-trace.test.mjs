// m02 ZDVM slice A: the "Who Sold Ghost This Hospital" aim, the briefing line, the invoice reward,
// Kim's WhiteHat letter and the single debrief version. Reads the rendered scenario and the ink.
// Run with: node test/js/m02-zds-trace.test.mjs
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { playDebrief } from './m02-debrief-helper.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const ink = f => readFileSync(join(DIR, 'ink', f + '.ink'), 'utf8');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());

const findAll = (n, f, out = []) => {
    if (Array.isArray(n)) n.forEach(x => findAll(x, f, out));
    else if (n && typeof n === 'object') { if (f(n)) out.push(n); Object.values(n).forEach(x => findAll(x, f, out)); }
    return out;
};
const knot = (text, name) => {
    const lines = text.split('\n');
    const i = lines.findIndex(l => l.trim() === `=== ${name} ===`);
    assert.ok(i >= 0, `knot ${name}`);
    let j = i + 1; while (j < lines.length && !/^=== /.test(lines[j])) j++;
    return lines.slice(i, j).join('\n');
};
const hax = findAll(SC, n => n.id === 'agent_0x99' && Array.isArray(n.eventMappings))[0];
const maps = hax.eventMappings;
const BRIEF = ink('m02_opening_briefing');

test('trace_the_sale: locked, no unlock condition, not the conclusion, not required', () => {
    const aim = SC.objectives.find(a => a.aimId === 'trace_the_sale');
    assert.ok(aim);
    assert.equal(aim.status, 'locked');
    assert.equal(aim.unlockCondition, undefined);
    assert.ok(!aim.missionConclusion);
    assert.equal(aim.tasks.length, 1);
    assert.equal(aim.tasks[0].taskId, 'find_zds_invoice');
    assert.ok(!JSON.stringify(SC.concludeRequires || SC.missionConclusion || '').includes('trace_the_sale'));
    assert.ok(!JSON.stringify(SC.objectives.filter(a => a.aimId !== 'trace_the_sale' && a.concludeRequires)).includes('trace_the_sale'));
});

test('briefing: arrival unlocks the aim; every route out of the hub passes the_job and its new line', () => {
    assert.match(knot(BRIEF, 'arrival'), /#unlock_aim:trace_the_sale/);
    assert.match(knot(BRIEF, 'the_job'), /Agent HaX: Somebody sold Ghost this hospital\. Find me the proof\./);
    for (const k of ['why_us', 'q_entropy_link', 'q_ransomware', 'q_zds']) assert.match(knot(BRIEF, k), /-> briefing_hub\s*$/, `${k} returns to the hub`);
    const hub = knot(BRIEF, 'briefing_hub');
    const targets = [...hub.matchAll(/-> (\w+)/g)].map(m => m[1]).sort();
    assert.deepEqual(targets, ['q_entropy_link', 'q_ransomware', 'q_zds', 'the_job']);
    assert.ok(!BRIEF.includes('bring it home'), 'old :69 line gone');
    assert.ok(!BRIEF.includes('ties this back to the Syndicate'));
});

test('flag-2 mapping sets the global and unlocks the Ghost-log task; mappings 1 and 2 are appended, then the proposal pointer', () => {
    const f2 = maps.find(m => m.eventPattern === 'objective_task_completed:submit_proftpd_flag');
    assert.ok(f2);
    assert.equal(f2.unlockTask, 'submit_ghost_log_flag');
    assert.deepEqual(f2.setGlobal, { lore_zds_invoice_found: true });
    // find the proposal pointer by pattern so later appends do not break this
    const pi = maps.findIndex(m => m.eventPattern === 'global_variable_changed:zds_proposal_read');
    assert.ok(pi >= 2, 'proposal pointer present');
    const a = maps[pi - 2], b = maps[pi - 1];
    assert.equal(a.eventPattern, 'global_variable_changed:lore_zds_invoice_found');
    assert.equal(a.condition, 'value === true');
    assert.equal(a.completeTask, 'find_zds_invoice');
    assert.equal(a.sendTimedMessage.delay, 5000);
    assert.equal(b.eventPattern, 'global_variable_changed:whitehat_survey_found');
    assert.equal(b.condition, 'value === true');
    for (const m of [a, b]) assert.equal(m.onceOnly, true);
});

test('reward: item name matches, text holds the invoice, and equals the XML copy', () => {
    const give = findAll(SC.rooms, n => n.type === 'give_item' && /Deployment Log/.test(n.item_name || ''))[0];
    const item = findAll(SC.rooms, n => n.id === 'equipment_deployment_log')[0];
    assert.ok(give && item);
    assert.equal(give.item_name, item.name);
    assert.equal(item.name, "Ghost's Deployment Log and Invoice");
    assert.match(item.text, /ZERO DAY SYNDICATE - INVOICE #ZDS-2024-0847/);
    assert.match(item.text, /---- ALSO IN \/root\/\.ghost_ops\/ ----/);
    const invoice = item.text.slice(item.text.indexOf('ZERO DAY SYNDICATE - INVOICE'));
    const x = readFileSync(join(DIR, 'secgen/m02_ransomed_trust.xml'), 'utf8');
    const esc = invoice.replace(/&/g, '&amp;');
    assert.ok(x.includes('ZDS-2024-0847'), 'the BE copy of the XML carries the invoice');
    assert.ok(x.includes(invoice) || x.includes(esc), 'invoice text appears verbatim in the XML copy');
});

test("Kim's safe holds the WhiteHat letter, no invoice, and keeps its lock", () => {
    const safe = findAll(SC.rooms, n => n.id === 'dr_kim_safe')[0];
    assert.ok(safe);
    assert.equal(safe.locked, true);
    assert.equal(safe.lockType, 'pin');
    assert.equal(safe.contents.length, 1);
    assert.equal(safe.contents[0].id, 'whitehat_survey_letter');
    assert.match(safe.contents[0].text, /surveyed 214 hospitals/);
    assert.deepEqual(safe.contents[0].onPickup, { setVariable: { whitehat_survey_found: true } });
    assert.ok(!JSON.stringify(safe).includes('ZERO DAY SYNDICATE'));
    assert.equal(SC.globalVariables.whitehat_survey_found, false);
});

test('exportGlobals carries lore_zds_invoice_found', () => {
    assert.ok(SC.exportGlobals.includes('lore_zds_invoice_found'));
});

test('debrief mission_3_setup plays the same lines on every route, and the terminal stops a player without flag 2 reaching it', () => {
    const on = playDebrief({ lore_zds_invoice_found: true }, { knot: 'mission_3_setup' });
    const off = playDebrief({ lore_zds_invoice_found: false }, { knot: 'mission_3_setup' });
    assert.deepEqual(on.lines.slice(0, 3), off.lines.slice(0, 3));
    assert.match(on.lines[1], /Zero Day picked St\. Catherine's first/);
    assert.ok(!ink('m02_closing_debrief').includes('lore_zds_invoice_found'));
    // M1: the line cites the invoice, so the relay (which opens the way to the debrief) needs flag 2 as well as flag 4.
    const TERM = ink('m02_object_press_terminal');
    assert.equal((TERM.match(/\{not backdoor_fully_exploited or not flag_proftpd_submitted:/g) || []).length, 2, 'start and the re-check both gate on flag 2');
    assert.match(knot(TERM, 'relay_locked_investigation_choices'), /backdoor_fully_exploited and flag_proftpd_submitted/);
});
