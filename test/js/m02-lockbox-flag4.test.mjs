// m02 story slice 5B: flag 4 is the code for Ghost's lockbox (m01's flag-locked archive shape), not a drop-site flag.
// Run with: node --test test/js/m02-lockbox-flag4.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const render = erb => {
    const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(erb)})
  STDOUT.puts JSON.generate(json)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
};
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const words = s => s.trim().split(/\s+/).length;

const SC = render(join(DIR, 'scenario.json.erb'));
const ERB = readFileSync(join(DIR, 'scenario.json.erb'), 'utf8');
const byId = id => { const o = findAll(SC, n => n.id === id && !n.taskId); assert.ok(o.length >= 1, id); return o[0]; };
const npc = id => findAll(SC.rooms, n => n.id === id && n.eventMappings)[0];
const FLAG4 = 'hospital_backup_server:flag_4';

test('the lockbox is flag-locked by flag 4 and completes the flag-4 task', () => {
    const box = byId('entropy_staging_cache');
    assert.equal(box.lockType, 'flag');
    assert.equal(box.requires, FLAG4);
    assert.equal(box.completesTask, 'submit_ghost_log_flag');
    assert.equal(box.name, 'ENTROPY Lockbox');
    assert.ok(box.flagRewards.some(r => r.type === 'set_global' && r.key === 'flag_ghost_log_submitted' && r.value === true));
    const task = findAll(SC, n => n.taskId === 'submit_ghost_log_flag')[0];
    assert.deepEqual(task.targetFlags, [FLAG4]);
});

test('the drop-site takes flags 1 to 3 from the VM slice, has three rewards (no unlock), and answers flag 4 with a hint', () => {
    const ds = byId('flag_station_dropsite');
    assert.match(ERB, /"flags": <%= flags_for_vm_slice\('hospital_backup_server', 0, 3, \[('[^']+',? ?){3}\]\) %>/);
    assert.equal(ds.flags.length, 3);
    assert.equal(ds.flagRewards.length, 3);
    assert.ok(ds.flagRewards.every(r => r.type !== 'unlock_object'), 'no reward unlocks the box any more');
    assert.ok(Object.keys(ds.hintOnlyFlags).includes(FLAG4));
    assert.match(ds.hintOnlyFlags[FLAG4], /lockbox/);
});

test('flag-4 task: the first HaX mapping still ends its setGlobal with ghost_strike_go and carries no text; the key-drive text is an appended mapping', () => {
    const ms = npc('agent_0x99').eventMappings.filter(m => m.eventPattern === 'objective_task_completed:submit_ghost_log_flag');
    assert.equal(ms.length, 10); // the late naming nudge's setter and three texts, then R4 M1: setter, badge-id setter, then four no-strike badge texts (paid, Ghost's keys, Doyle down, Bed 2 patient down)
    assert.equal(Object.keys(ms[0].setGlobal || {}).at(-1), 'ghost_strike_go');
    assert.ok(!ms[0].sendTimedMessage, 'round 2 F1: the text moved to appended mappings');
    // R4 M1/t2: "Take the key drive." is gone from every flag-4 text; the badge text for a strike route waits for bed2_pump_reset
    const drive = ms.filter(m => m.sendTimedMessage && /key drive/.test(m.sendTimedMessage.message));
    assert.equal(drive.length, 0);
    const texts = ms.filter(m => m.sendTimedMessage);
    assert.equal(texts.length, 7);
    for (const t of texts) assert.ok(words(t.sendTimedMessage.message) <= 30);
    const reset = npc('agent_0x99').eventMappings.filter(m => m.eventPattern === 'global_variable_changed:bed2_pump_reset' && m.sendTimedMessage && /SC-4471/.test(m.sendTimedMessage.message) && !/^Name whoever/.test(m.sendTimedMessage.message)); // the late naming nudge has its own test
    assert.equal(reset.length, 1);
    assert.equal(reset[0].condition, 'value === true && globalVars.flag_ghost_log_submitted === true');
    assert.ok(reset[0].sendTimedMessage.delay >= 30000 && reset[0].sendTimedMessage.waitUntilIdle === true, 'held off the outcome text (2 s), console pointer (4 s) and Ghost (6 s) until the player is idle');
});

test('the restore manifest names no mission machinery', () => {
    const m = findAll(SC, n => n.name === 'Verified Restore Manifest' && 'text' in n)[0];
    assert.doesNotMatch(m.text, /SAFETYNET|ENTROPY|Ghost|drop-site|lockbox|staging cache/i);
    assert.match(m.text, /<-- restore point/);
    assert.match(m.observations, /HaX sent this back/);
    assert.doesNotMatch(m.observations, /drop-site|staging cache|payout/i);
});

test('no player-facing m02 text says "staging cache" (comments excepted)', () => {
    const stripKeys = (n) => Array.isArray(n) ? n.map(stripKeys) : (n && typeof n === 'object')
        ? Object.fromEntries(Object.entries(n).filter(([k]) => !k.startsWith('_comment')).map(([k, v]) => [k, stripKeys(v)])) : n;
    // the object id entropy_staging_cache is an id, not text
    const text = JSON.stringify(stripKeys(SC)).replace(/entropy_staging_cache/g, '');
    assert.doesNotMatch(text, /staging cache/i);
    for (const f of readdirSync(join(DIR, 'ink')).filter(x => x.endsWith('.ink'))) {
        const src = readFileSync(join(DIR, 'ink', f), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
        assert.doesNotMatch(src, /staging cache/i, f);
    }
});
