// m05 story rework, slice S3 (documents and object text; scenario only).
// Pins: the vetting file motive only after open (readOnOpen), the leaflet task ticking only on
// the leaflet-and-journal match, role wording on the upload documents, the envelope wording,
// the clone-entry timer, and the door-log names.
// Run with: node --test test/js/m05_documents.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      d, _ = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m05_insider_trading/scenario.json.erb'))}, {}, include_rendered: true)
      puts JSON.generate(d)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const scenario = skip ? null : render();
const npcs = scenario ? Object.entries(scenario.rooms).flatMap(([roomId, r]) => (r.npcs || []).map(n => ({ ...n, roomId }))) : [];
const npc = id => npcs.find(n => n.id === id);
const maps = id => npc(id).eventMappings;

// Tiny evaluator for the NPC condition grammar: &&, !, ===, !== on globalVars.x, data.x and value.
function evalCond(cond, { globalVars = {}, data = {}, value } = {}) {
    if (cond === undefined || cond === '') return true;
    const term = t => {
        t = t.trim();
        let neg = false;
        if (t.startsWith('!') && !t.startsWith('!=')) { neg = true; t = t.slice(1).trim(); }
        const m = t.match(/^(.+?)\s*(===|!==)\s*(.+)$/);
        const val = x => {
            x = x.trim();
            if (x === 'true') return true;
            if (x === 'false') return false;
            const q = x.match(/^'(.*)'$/);
            if (q) return q[1];
            if (x === 'value') return value;
            if (x.startsWith('globalVars.')) return globalVars[x.slice(11)];
            if (x.startsWith('data.')) return data[x.slice(5)];
            throw new Error('bad term ' + x);
        };
        let r;
        if (m) r = m[2] === '===' ? val(m[1]) === val(m[3]) : val(m[1]) !== val(m[3]);
        else r = !!val(t);
        return neg ? !r : r;
    };
    return cond.split('&&').every(term);
}
const fires = (m, ctx) => evalCond(m.condition, ctx);


const objs = () => Object.values(scenario.rooms).flatMap(r => [...(r.objects || []), ...(r.npcs || []).flatMap(n => n.itemsHeld || []), ...(r.objects || []).flatMap(o => o.contents || [])]);
const obj = id => objs().find(o => o.id === id);
const allTasks = () => scenario.objectives.flatMap(a => a.tasks || []);

test('vetting file: motive global only on open', { skip }, () => {
    const f = obj('torres_vetting_file');
    assert.equal(f.readOnOpen, true);
    assert.deepEqual(f.onRead, { setVariable: { found_vetting_file: true } });
});

test('leaflet task: the pair adds the text only when both are read; the leaflet alone ticks it', { skip }, () => {
    const task = allTasks().find(t => t.taskId === 'find_entropy_pamphlet');
    assert.equal(task.type, 'custom');
    assert.equal(task.targetItemIds, undefined);
    const hax = npc('agent_0x99') || npcs.find(n => /0x99|hax/i.test(n.id));
    const all = hax.eventMappings.filter(m => m.completeTask === 'find_entropy_pamphlet');
    // W walkthrough finding 3: a third, bare mapping ticks the task on the leaflet alone.
    // Slice B2 m7 appends a fourth bare tick on found_pipeline_list.
    // R2 m7 appends two flag twins (titleWhenGlobal recruiter task), so six in all.
    assert.equal(all.length, 6);
    const bare = all.find(m => !m.sendTimedMessage && m.eventPattern === 'global_variable_changed:found_pamphlet');
    assert.equal(bare.eventPattern, 'global_variable_changed:found_pamphlet');
    const envelope = all.find(m => m.eventPattern === 'global_variable_changed:found_pipeline_list');
    assert.ok(envelope, 'envelope read also ticks the recruiter task');
    assert.equal(envelope.onceOnly, true);
    assert.equal(bare.onceOnly, true);
    assert.equal(fires(bare, { globalVars: { found_pamphlet: true }, value: true }), true);
    assert.ok(hax.eventMappings.includes(bare), 'bare leaflet tick still present after later appends');
    const ms = all.filter(m => m.sendTimedMessage);
    assert.equal(ms.length, 2);
    const byPat = Object.fromEntries(ms.map(m => [m.eventPattern, m]));
    const p = byPat['global_variable_changed:found_pamphlet'], j = byPat['global_variable_changed:found_torres_journal'];
    // leaflet read first: neither passes
    assert.equal(fires(p, { globalVars: { found_pamphlet: true }, value: true }), false);
    // journal read second: passes once
    assert.equal(fires(j, { globalVars: { found_pamphlet: true, found_torres_journal: true }, value: true }), true);
    // journal first, leaflet second
    assert.equal(fires(j, { globalVars: { found_torres_journal: true }, value: true }), false);
    assert.equal(fires(p, { globalVars: { found_pamphlet: true, found_torres_journal: true }, value: true }), true);
    // latched: no second text
    assert.equal(fires(p, { globalVars: { found_pamphlet: true, found_torres_journal: true, pamphlet_journal_matched: true }, value: true }), false);
    for (const m of ms) {
        assert.equal(m.onceOnly, true);
        assert.equal(m.sendTimedMessage.message, 'Same hand as his journal. He said yes months ago.');
    }
    assert.equal(scenario.globalVariables.pamphlet_journal_matched, false);
    assert.equal(hax.eventMappings.at(-55).eventPattern, 'global_variable_changed:found_torres_journal', 'exposure ring, five office-life struck mappings, bare leaflet tick, five slice B1 mappings, 24 slice B2 mappings, two MI2 backstops, the R2 mappings, the R5 M2 twin and four R5 fight-survivor nags, the m05 lift C11 hallway latch, the guard-escort reload reset and the game_loaded twin of the root-flag ring come later');
});

test('upload documents use role wording and no person', { skip }, () => {
    const log = obj('upload_schedule');
    assert.match(log.text, /Operator on site: crypto lead/);
    assert.doesNotMatch(log.text, /Torres/);
    const q = JSON.stringify(objs().find(o => o.name === 'transfer_queue.log'));
    assert.doesNotMatch(q, /dtorres/);
    assert.match(q, /UPLOAD TIME: 20:30 tonight/);
});

test('envelope wording and name', { skip }, () => {
    const e = obj('talentstack_envelope');
    assert.equal(e.name, 'TalentStack Envelope');
    assert.match(e.text, /post this as usual after tonight's upload/);
    assert.doesNotMatch(e.text, /drop this/);
    assert.equal(e.droppable, true, 'S2 needs droppable for remove_world_item');
});

test('clone entry arrives by a hidden timer on owen_logged_clone', { skip }, () => {
    const t = scenario.timers.find(x => x.id === 'm05_clone_log_entry');
    assert.equal(t.startOnGlobal, 'owen_logged_clone');
    assert.notEqual(t.showCountdown, true);
    assert.equal(t.actions[0].type, 'give_item');
    assert.equal(t.actions[0].item.id, 'incident_log_clone');
    assert.match(t.actions[0].item.text, /Forwarded to P\. Morgan/);
});

test('door log names say every door; incident log says account', { skip }, () => {
    assert.equal(obj('server_door_log').name, 'After-Hours Badge Log (all doors)');
    assert.match(obj('relayed_door_log').name, /^After-Hours Badge Log \(all doors/);
    const inc = obj('security_incident_log').text;
    assert.match(inc, /Cryptography account: failed logins/);
    assert.doesNotMatch(inc, /Awaiting response/);
    assert.doesNotMatch(obj('ceo_stand_down_email').text, /Patricia has written/);
    assert.match(obj('ceo_stand_down_copy').text, /Patricia has written/);
});
