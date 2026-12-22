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
    assert.equal(HAX.indexOf(m), HAX.length - 28, 'appended last: then the five late naming-nudge rows, the offline-keys twin, the ten PX lift rows, the two nurse/patient no-strike badge texts, the M3 mapping, the R4 m2 cabinet mapping, the three R4 m7 left_lobby setters, the B2 cabinet-opened flag and the vestibule left_lobby setter');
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
    // R1 SF2: held until the player is idle, off the console pointer, and skipped once the boardroom post log is read
    assert.ok(m.sendTimedMessage.delay >= 30000);
    assert.equal(m.sendTimedMessage.waitUntilIdle, true);
    assert.equal(m.sendTimedMessage.skipIfGlobal, 'inspected_asset_post');
});

test('M1 (R1 SF1): over every combination of the four no-strike states, at most one badge text fires, exactly one when any is set', () => {
    const onFlag = HAX.filter(x => x.eventPattern === 'objective_task_completed:submit_ghost_log_flag' && x.sendTimedMessage);
    const names = ['paid_ransom', 'ghost_keys_used', 'ward_nurse_ko', 'patient_bed2_ko'];
    for (let bits = 0; bits < 16; bits++) {
        const G = Object.fromEntries(names.map((n, i) => [n, !!(bits & (1 << i))]));
        const fired = onFlag.filter(x => holds(x.condition, undefined, G)).length;
        assert.equal(fired, bits ? 1 : 0, JSON.stringify(G));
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
    assert.equal(HAX.indexOf(m), HAX.length - 25); // then the five late naming-nudge rows, the offline-keys twin, the ten PX lift rows, the R4 m2 cabinet mapping, the three R4 m7 left_lobby setters, the B2 cabinet-opened flag and the vestibule setter
    assert.equal(m.onceOnly, true);
    assert.deepEqual(m.completeTask, ['obtain_password_hints', 'decode_ransomware_note']);
    assert.ok(holds(m.condition, true, {}) && !holds(m.condition, false, {}));
    const tasks = findAll(SC.objectives, n => n.taskId === 'obtain_password_hints' || n.taskId === 'decode_ransomware_note');
    assert.equal(tasks.length, 2);
    // the existing completion stays
    assert.ok(HAX.some(x => x.eventPattern === 'global_variable_changed:gary_ko' && x.completeTask === 'obtain_password_hints'));
});

test('M2: the rota-only player gets the same nudge as a no-document player; the S9 twin is retired', () => {
    const nudges = HAX.filter(x => x.eventPattern === 'global_variable_changed:ransom_decision_made' && x.sendTimedMessage?.delay === 30000 && x.condition !== 'false');
    assert.equal(nudges.length, 2);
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
    for (const t of titles) assert.match(t, /Ghost's operational log/);
    assert.deepEqual(titles.filter(t => /Deployment Log/i.test(t)), []);
});

test('m12 (R1 MF1): each document has its own name; "Deployment Log" is flag 2 only, "operational log" is flag 4 only', () => {
    const msgs = HAX.filter(x => x.sendTimedMessage).map(x => ({ x, t: x.sendTimedMessage.message }));
    for (const { x, t } of msgs) {
        if (/badge that held the doors/.test(t)) {
            assert.match(t, /Ghost's operational log/, 'flag-4 badge text');
            assert.doesNotMatch(t, /Deployment Log/i);
        }
        if (x.eventPattern === 'objective_task_completed:submit_proftpd_flag') assert.doesNotMatch(t, /operational log/i);
    }
    const item = findAll(SC.rooms, n => n.id === 'equipment_deployment_log')[0];
    assert.match(item.name, /Deployment Log/);
    assert.match(item.observations, /Ghost's operational log/);
    assert.doesNotMatch(item.observations, /Deployment Log/);
    const lockbox = findAll(SC.rooms, n => n.id === 'entropy_staging_cache')[0];
    assert.match(JSON.stringify(lockbox.flagRewards), /operational log/);
    assert.doesNotMatch(JSON.stringify(lockbox), /Deployment Log/i);
    // the phone: flag-4 lines say "operational log", flag-2 lines say "Deployment Log"
    const phone = readFileSync(join(DIR, 'ink/m02_phone_agent0x99.ink'), 'utf8');
    assert.match(phone, /Next is Ghost's operational log, still on that server/);
    assert.match(phone, /Ghost's operational log names the badge\. Get it off/);
    assert.match(phone, /Ghost's Deployment Log is still unfiled\. Submit it at the drop-site\./);
    assert.doesNotMatch(phone, /Ghost's Deployment Log (names|, still on that server)/);
});

test('M4: the Derek comparison is made once; the second and third retells are cut when the player made it', () => {
    const made = playDebrief({ m01_completed: true }, { prefer: ['Ghost did the casualty sums before starting. So did Derek.', 'Who was Ghost, really?'] });
    assert.match(made.text, /Somebody's teaching them\./);
    assert.doesNotMatch(made.text, /Yes\. ENTROPY\. The same network|Somebody taught both of them|Same school as Derek/);
    const control = playDebrief({}, { prefer: ['Somebody taught Ghost', 'This was ENTROPY again', 'Who was Ghost, really?'] });
    assert.match(control.text, /Somebody taught both of them\./);
    assert.doesNotMatch(control.text, /Same school as Derek/, 'R1 SF4: the same-teacher point is told once, not twice');
    // the Architect option is still reachable after the comparison
    const arch = playDebrief({ m01_completed: true }, { prefer: ['Ghost did the casualty sums before starting', "Then who's running the cells?"] });
    assert.match(arch.text, /The Architect\. Derek's letter named them\./);
});

test('t1: the final reflection keeps the Derek line without "Cold, focused, and useful"', () => {
    const p = playDebrief({ player_cold: true, derek_link_made: true }, { knot: 'final_reflection' });
    assert.match(p.text, /You named Derek before I did\. That's the instinct I want\./);
    // no finished m01 run, so no comparison was made: the line credits Ghost's sums instead
    const noDerek = playDebrief({ player_cold: true }, { knot: 'final_reflection' });
    assert.match(noDerek.text, /You went to Ghost's sums before I did\. That's the instinct I want\./);
    assert.doesNotMatch(noDerek.text, /Derek/);
    assert.doesNotMatch(p.text, /Cold, focused/);
});

test('m1: an ambushed player is not told Reeves as news', () => {
    const a = playDebrief({ insider_ambushed: true, insider_asset_escaped: true }, { knot: 'insider_status' });
    assert.match(a.text, /Reeves told you himself, then walked\. We have his badge history and nothing after that boardroom\./);
    assert.doesNotMatch(a.text, /one more thing you should know/);
    const b = playDebrief({ insider_asset_escaped: true }, { knot: 'insider_status' });
    assert.match(b.text, /There's one more thing you should know\./);
});
