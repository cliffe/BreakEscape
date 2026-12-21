// m02 R4 slice A (majors M1 to M4, m1, m12, t1, t2). Run with: node test/js/m02-r4-majors.test.mjs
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
const HAX = findAll(SC.rooms, n => n.id === 'agent_0x99' && n.eventMappings)[0].eventMappings;
const holds = (c, value, G) => new Function('value', 'globalVars', 'data', `return (${c ?? 'true'});`)(value, G, {});

test('M1: the badge text for a strike route waits for the pump reset and follows the console pointer', () => {
    const m = HAX.find(x => x.eventPattern === 'global_variable_changed:bed2_pump_reset');
    assert.ok(m);
    assert.equal(HAX.indexOf(m), HAX.length - 4, 'appended last: then the two nurse/patient no-strike badge texts and the M3 mapping');
    assert.ok(holds(m.condition, true, { flag_ghost_log_submitted: true }));
    assert.ok(!holds(m.condition, true, {}), 'not before flag 4');
    assert.ok(m.sendTimedMessage.delay > 4000, 'after the outcome (2 s) and the console pointer (4 s)');
    assert.match(m.sendTimedMessage.message, /SC-4471/);
    assert.match(m.sendTimedMessage.message, /Whoever works that post\./);
    assert.doesNotMatch(m.sendTimedMessage.message, /key drive|Find out whose it is first/);
    // the flag-4 task event itself sends nothing for a player the strike will reach
    const onFlag = HAX.filter(x => x.eventPattern === 'objective_task_completed:submit_ghost_log_flag' && x.sendTimedMessage);
    const strikeRoute = { flag_ghost_log_submitted: true };
    assert.equal(onFlag.filter(x => holds(x.condition, undefined, strikeRoute)).length, 0);
    for (const g of ['paid_ransom', 'ghost_keys_used', 'ward_nurse_ko', 'patient_bed2_ko']) {
        assert.equal(onFlag.filter(x => holds(x.condition, undefined, { [g]: true })).length, 1, g);
    }
});

test('M1: the ward text follows Ghost within 2 s and is skipped once the lead is pulled', () => {
    const w = HAX.find(x => x.eventPattern === 'global_variable_changed:bed2_pump_hijacked' && /^Ward 3, now\./.test(x.sendTimedMessage?.message || ''));
    assert.equal(w.sendTimedMessage.delay, 2000);
    assert.equal(w.sendTimedMessage.skipIfGlobal, 'ghost_clinical_cut');
});

test('t2: the conditional key-drive text stays and is gated off once the route is decided', () => {
    const k = HAX.find(x => x.eventPattern === 'global_variable_changed:ghost_key_material_obtained');
    assert.ok(holds(k.condition, true, {}));
    assert.ok(!holds(k.condition, true, { ransom_decision_made: true }));
    assert.equal(k.sendTimedMessage.skipIfGlobal, 'ransom_decision_made');
    assert.deepEqual(HAX.filter(x => /Take the key drive/.test(x.sendTimedMessage?.message || '')), []);
});

test('M3: the SSH foothold flag closes both HUD tasks, once, appended last', () => {
    const m = HAX.find(x => x.eventPattern === 'global_variable_changed:flag_ssh_submitted');
    assert.ok(m);
    assert.equal(HAX.indexOf(m), HAX.length - 1);
    assert.equal(m.onceOnly, true);
    assert.deepEqual(m.completeTask, ['obtain_password_hints', 'decode_ransomware_note']);
    assert.ok(holds(m.condition, true, {}) && !holds(m.condition, false, {}));
    const tasks = findAll(SC.objectives, n => n.taskId === 'obtain_password_hints' || n.taskId === 'decode_ransomware_note');
    assert.equal(tasks.length, 2);
    // the existing completion stays
    assert.ok(HAX.some(x => x.eventPattern === 'global_variable_changed:gary_ko' && x.completeTask === 'obtain_password_hints'));
});

test('M2: the rota-only player gets the same nudge as a no-document player; the S9 twin is retired', () => {
    const nudges = HAX.filter(x => x.eventPattern === 'global_variable_changed:ransom_decision_made' && /Before the comms relay/.test(x.sendTimedMessage?.message || ''));
    const open = { insider_badge_id_found: true };
    const fired = (g) => nudges.filter(x => holds(x.condition, true, { ...open, ...g })).length;
    assert.equal(fired({}), 1);
    assert.equal(fired({ read_night_rota: true }), 1);
    assert.equal(fired({ inspected_asset_post: true }), 1);
    assert.doesNotMatch(nudges.find(x => holds(x.condition, true, { ...open, read_night_rota: true })).sendTimedMessage.message, /rota/);
});

test('m12: one name for the log, and the flag-2 text reads plainly', () => {
    const f2 = HAX.find(x => x.eventPattern === 'objective_task_completed:submit_proftpd_flag' && x.sendTimedMessage);
    assert.match(f2.sendTimedMessage.message, /^Ghost's Deployment Log: their inside contact is unpaid and angry\. Someone's override badge held the doors during a fire drill six weeks ago, and again on Friday\. No badge number\.$/);
    const titles = findAll(SC.objectives, n => typeof n.title === 'string' && /Ghost's/.test(n.title)).map(n => n.title);
    assert.ok(titles.length >= 2);
    for (const t of titles) assert.doesNotMatch(t, /operational log/);
});

test('M4: the Derek comparison is made once; the second and third retells are cut when the player made it', () => {
    const made = playDebrief({}, { prefer: ['Ghost did the casualty sums before starting. So did Derek.', 'Who was Ghost, really?'] });
    assert.match(made.text, /Somebody's teaching them\./);
    assert.doesNotMatch(made.text, /Yes\. ENTROPY\. The same network|Somebody taught both of them|Same school as Derek/);
    const control = playDebrief({}, { prefer: ['Somebody taught Ghost', 'This was ENTROPY again', 'Who was Ghost, really?'] });
    assert.match(control.text, /Somebody taught both of them\./);
    assert.match(control.text, /Same school as Derek\./);
    // the Architect option is still reachable after the comparison
    const arch = playDebrief({}, { prefer: ['Ghost did the casualty sums before starting', "Then who's running the cells?"] });
    assert.match(arch.text, /The Architect\. Derek's letter named them\./);
});

test('t1: the final reflection keeps the Derek line without "Cold, focused, and useful"', () => {
    const p = playDebrief({ player_cold: true }, { knot: 'final_reflection' });
    assert.match(p.text, /You named Derek before I did\. That's the instinct I want\./);
    assert.doesNotMatch(p.text, /Cold, focused/);
});

test('m1: an ambushed player is not told Reeves as news', () => {
    const a = playDebrief({ insider_ambushed: true, insider_asset_escaped: true }, { knot: 'insider_status' });
    assert.match(a.text, /Reeves told you himself, then walked\. We have his badge history and nothing after that boardroom\./);
    assert.doesNotMatch(a.text, /one more thing you should know/);
    const b = playDebrief({ insider_asset_escaped: true }, { knot: 'insider_status' });
    assert.match(b.text, /There's one more thing you should know\./);
});
