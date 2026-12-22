// m02 ZDVM R1 M4: the flag-2 -> invoice chain driven through the real NPCManager mapping handler.
// Loads the rendered m02 HaX eventMappings, emits objective_task_completed:submit_proftpd_flag and
// checks what the engine does: the global, find_zds_invoice, the next flag task and the 5 s text.
// Also the reconcile path, the WhiteHat letter text and the boardroom-proposal text, and the XML copy.
// Run with: node --test test/js/m02-zds-chain.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const sys = join(root, 'public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'm02-zds-chain-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(sys, '../utils/parse-literal.js')).href}'`));
const realLog = { ...console };
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const DIR = join(root, 'scenarios/m02_ransomed_trust');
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
const hax = findAll(SC, n => n.id === 'agent_0x99' && Array.isArray(n.eventMappings))[0];
assert.ok(hax, 'HaX npc with eventMappings');

function rig() {
    const listeners = new Map();
    const dispatcher = {
        on(n, cb) { listeners.set(n, [...(listeners.get(n) || []), cb]); },
        off(n, cb) { listeners.set(n, (listeners.get(n) || []).filter(f => f !== cb)); },
        emit(n, d) { return Promise.all((listeners.get(n) || []).slice().map(cb => cb(d))); }
    };
    const completed = [], unlocked = [], unlockedAims = [], queued = [];
    window.gameState = { globalVariables: { ...SC.globalVariables } };
    window.eventDispatcher = dispatcher;
    window.objectivesManager = {
        completeTask: async (id) => { completed.push(id); },
        unlockTask: (id) => { unlocked.push(id); },
        unlockAim: (id) => { unlockedAims.push(id); },
        skipTask: async () => { throw new Error('skipTask must not be used'); }
    };
    const m = new NPCManager(dispatcher, { showBark() {} });
    m.scheduleTimedMessage = (msg) => queued.push(msg);
    m.npcs.set(hax.id, { ...hax });
    m._setupEventMappings(hax.id, hax.eventMappings);
    return { m, dispatcher, completed, unlocked, unlockedAims, queued };
}
const settle = () => new Promise(res => setImmediate(res));

test('flag 2 accepted: the global is set, find_zds_invoice completes, flag 4 task unlocks, the 5 s text queues', async () => {
    const t = rig();
    await t.dispatcher.emit('objective_task_completed:submit_proftpd_flag', { taskId: 'submit_proftpd_flag' });
    await settle();
    assert.equal(window.gameState.globalVariables.lore_zds_invoice_found, true);
    assert.ok(t.completed.includes('find_zds_invoice'), `completed: ${t.completed}`);
    assert.ok(t.unlocked.includes('submit_ghost_log_flag'), `unlocked: ${t.unlocked}`);
    const msg = t.queued.find(q => /invoice in the same folder/.test(q.text));
    assert.ok(msg, 'the invoice text is queued');
    const now = Date.now() - t.m.gameStartTime;
    assert.ok(Math.abs(msg.triggerTime - now - 5000) < 500, 'about 5 s after the event');
    assert.equal(msg.waitUntilIdle, true, 'R3 m5: held until the player leaves the VM terminal or CyberChef');
    assert.ok(!msg.maxWaitMs, 'default cap (no maxWaitMs)');
});

test('reconcile: the same event with _reconcile still sets the global and, through it, completes the aim task', async () => {
    const t = rig();
    await t.dispatcher.emit('objective_task_completed:submit_proftpd_flag', { taskId: 'submit_proftpd_flag', _reconcile: true });
    await settle();
    assert.equal(window.gameState.globalVariables.lore_zds_invoice_found, true);
    assert.ok(t.completed.includes('find_zds_invoice'), `completed: ${t.completed}`);
    assert.ok(!t.queued.some(q => /Ghost's log: the inside contact/.test(q.text)), 'the flag-2 mapping text is not replayed on reconcile');
});

test('the invoice mapping fires once only', async () => {
    const t = rig();
    await t.dispatcher.emit('global_variable_changed:lore_zds_invoice_found', { value: true });
    await t.dispatcher.emit('global_variable_changed:lore_zds_invoice_found', { value: true });
    await settle();
    assert.equal(t.completed.filter(x => x === 'find_zds_invoice').length, 1);
});

test('reading the boardroom proposal queues HaX\'s one pointer to the receipt on the server, and only once', async () => {
    const t = rig();
    const doc = findAll(SC.rooms, n => n.name === 'Ransomware Incorporated Proposal')[0];
    assert.equal(doc.onRead.setVariable.zds_proposal_read, true);
    await t.dispatcher.emit('global_variable_changed:zds_proposal_read', { value: true });
    await t.dispatcher.emit('global_variable_changed:zds_proposal_read', { value: true });
    await settle();
    const hits = t.queued.filter(q => /Zero Day's paperwork, in the boardroom\. Ghost's server should hold the matching invoice\./.test(q.text));
    assert.equal(hits.length, 1);
    assert.equal(SC.globalVariables.zds_proposal_read, false);
});

test('the proposal pointer stays quiet once the invoice is already in hand (flag 2 first, the usual order)', async () => {
    const t = rig();
    window.gameState.globalVariables.lore_zds_invoice_found = true;
    await t.dispatcher.emit('global_variable_changed:zds_proposal_read', { value: true });
    await settle();
    assert.equal(t.queued.filter(q => /should hold the matching invoice/.test(q.text)).length, 0);
});

test('the "relay is the last thing" texts wait for flags 2 and 4, so they never point at a locked terminal', async () => {
    for (const [ev, re] of [['bed4_manually_stabilised', /That was you\. The boardroom comms relay/], ['patient_bed4_deceased', /Bed 4\. I'm sorry/]]) {
        const early = rig();
        await early.dispatcher.emit(`global_variable_changed:${ev}`, { value: true });
        await settle();
        assert.equal(early.queued.filter(q => re.test(q.text)).length, 0, `${ev} before flag 2`);
        const later = rig();
        window.gameState.globalVariables.flag_proftpd_submitted = true;
        window.gameState.globalVariables.flag_ghost_log_submitted = true; // the lockbox-shut twins are in m02-px-lift
        await later.dispatcher.emit(`global_variable_changed:${ev}`, { value: true });
        await settle();
        assert.equal(later.queued.filter(q => re.test(q.text)).length, 1, `${ev} after flag 2`);
    }
});

test('picking up the WhiteHat letter queues the survey text; the m03 export list carries the flag', async () => {
    const t = rig();
    await t.dispatcher.emit('global_variable_changed:whitehat_survey_found', { value: true });
    await settle();
    assert.equal(t.queued.filter(q => /survey of 214 hospitals/.test(q.text)).length, 1);
    assert.ok(SC.exportGlobals.includes('whitehat_survey_found'));
});

test('the BE copy of the SecGen XML carries the invoice, byte for byte', () => {
    const item = findAll(SC.rooms, n => n.id === 'equipment_deployment_log')[0];
    const invoice = item.text.slice(item.text.indexOf('ZERO DAY SYNDICATE - INVOICE'));
    const x = readFileSync(join(DIR, 'secgen/m02_ransomed_trust.xml'), 'utf8');
    assert.ok(x.includes('ZDS-2024-0847'), 'XML copy has the invoice (A6 done)');
    assert.ok(x.includes(invoice) || x.includes(invoice.replace(/&/g, '&amp;')), 'invoice text verbatim in the XML copy');
});
