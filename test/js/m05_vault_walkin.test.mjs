// m05 story rework, slice S2 (scenario wiring, the vault scene and the fates; no ink).
// Pins the chain end to end: the in_vault flag, the walk-in gate (full naming, not suspicion),
// the walk-out, the forced chat, reload twins, one walk per fate value, the hostile entry on
// npc_hostile_while_hidden, the called-in route never walking, envelope removal, the hide twin
// and the two retired Torres visibility mappings.
// Run with: node --test test/js/m05_vault_walkin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { world, flush } from './helpers/npc-walk-world.mjs';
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

function globalsIn(cond) {
    return [...new Set([...(cond || '').matchAll(/globalVars\.([a-z_0-9]+)/g)].map(x => x[1]))];
}


const torres = () => maps('david_torres');
const hax = () => maps('agent_0x99_handler');
const recruiter = () => maps('recruiter');
const base = () => ({
    torres_identified: true, torres_called_in: false, final_choice: '', in_vault: false,
    vault_walkin_done: false, vault_chat_started: false, vault_held: false,
    recruiter_deal_accepted: false, envelope_posted: false,
});

// Event simulator: runs every matching mapping on the given NPCs, applies setGlobal, and
// records visible effects. Honours onceOnly via a fired set; cooldown is ignored.
function makeSim(globals, fired = new Set()) {
    const log = [];
    const g = { ...base(), ...globals };
    const lists = [['david_torres', torres()], ['agent_0x99_handler', hax()], ['recruiter', recruiter()], ['qdc_vault_guard', maps('qdc_vault_guard')]];
    function emit(event, data = {}, value) {
        for (const [id, list] of lists) {
            list.forEach((m, i) => {
                if (m.eventPattern !== event) return;
                const key = `${id}#${i}`;
                if (m.onceOnly && fired.has(key)) return;
                if (!fires(m, { globalVars: g, data, value })) return;
                if (m.onceOnly) fired.add(key);
                for (const [k, v] of Object.entries(m.setGlobal || {})) {
                    const changed = g[k] !== v;
                    g[k] = v;
                    if (changed) emit(`global_variable_changed:${k}`, {}, v);
                }
                if (m.walkIn) log.push(['walkIn', id, m.walkIn.from]);
                if (m.walkOut) log.push(['walkOut', id, m.walkOut.to]);
                if (m.setVisible !== undefined) log.push(['setVisible', id, m.setVisible]);
                if (m.conversationMode) log.push(['chat', id, m.targetKnot, m.disableClose === true]);
                for (const a of m.actions || []) log.push(['action', a.type, a.item]);
                if (m.sendTimedMessage) log.push(['text', id, m.sendTimedMessage.message]);
                if (m.bark) log.push(['bark', id, m.bark]);
            });
        }
    }
    return { g, log, emit, fired };
}
const count = (log, ...head) => log.filter(l => head.every((h, i) => l[i] === h)).length;

test('in_vault tracks the one exit', { skip }, () => {
    const s = makeSim({});
    s.emit('room_entered:data_center');
    assert.equal(s.g.in_vault, true);
    s.emit('room_entered:server_room');
    assert.equal(s.g.in_vault, false);
});

test('the walk-in gates on the full naming, never on suspicion', { skip }, () => {
    const suspected = makeSim({ torres_identified: false, torres_suspected: true });
    suspected.emit('room_entered:data_center');
    assert.equal(count(suspected.log, 'walkIn'), 0);
    const named = makeSim({});
    named.emit('room_entered:data_center');
    assert.deepEqual(named.log.filter(l => l[0] === 'walkIn'), [['walkIn', 'david_torres', 'server_room']]);
    assert.equal(named.g.recruiter_sold_him, true);
    const m = torres().find(x => x.eventPattern === 'room_entered:data_center' && x.walkIn);
    assert.ok(!/torres_suspected/.test(m.condition));
});

test('a name given inside the vault fires the same walk-in once', { skip }, () => {
    const s = makeSim({ torres_identified: false, in_vault: true });
    s.g.torres_identified = true;
    s.emit('global_variable_changed:torres_identified', {}, true);
    assert.equal(count(s.log, 'walkIn'), 1);
    const outside = makeSim({ torres_identified: false, in_vault: false });
    outside.g.torres_identified = true;
    outside.emit('global_variable_changed:torres_identified', {}, true);
    assert.equal(count(outside.log, 'walkIn'), 0, 'named elsewhere: no walk until he enters the vault');
});

test('arrival walks him out; the chat opens at once, forced, with the start knot', { skip }, () => {
    const s = makeSim({});
    s.emit('room_entered:data_center');
    s.emit('npc_arrived:david_torres', { owner: 'walk' });
    assert.equal(s.g.vault_walkin_done, true);
    assert.deepEqual(s.log.filter(l => l[0] === 'walkOut'), [['walkOut', 'david_torres', 'server_room']]);
    s.emit('npc_left:david_torres');
    assert.deepEqual(s.log.filter(l => l[0] === 'chat'), [['chat', 'david_torres', 'start', true]]);
    assert.equal(s.g.vault_held, true);
    // a second departure never reopens the first chat
    s.g.vault_chat_started = true;
    s.emit('npc_left:david_torres');
    assert.equal(count(s.log, 'chat'), 1);
});

test('no second walk-in once he has arrived', { skip }, () => {
    const s = makeSim({ vault_walkin_done: true, in_vault: false });
    s.emit('room_entered:data_center');
    assert.equal(count(s.log, 'walkIn'), 0);
});

test('reload twins: held scene resumes, a reload between arrival and chat opens the chat', { skip }, () => {
    for (const ev of ['game_loaded', 'room_entered:data_center']) {
        const held = makeSim({ vault_held: true, vault_walkin_done: true, vault_chat_started: true });
        held.emit(ev);
        const chats = held.log.filter(l => l[0] === 'chat');
        assert.deepEqual(chats, [['chat', 'david_torres', 'scene_resume', true]], ev);
        const between = makeSim({ vault_walkin_done: true, vault_chat_started: false });
        between.emit(ev);
        assert.deepEqual(between.log.filter(l => l[0] === 'chat'), [['chat', 'david_torres', 'start', true]], ev);
        const done = makeSim({ vault_held: true, vault_walkin_done: true, vault_chat_started: true, final_choice: 'arrest' });
        done.emit(ev);
        assert.deepEqual(done.log.filter(l => l[0] === 'chat' && l[1] === 'david_torres'), [], 'no Torres chat after the fate');
    }
});

test('the chat must stay open: every opening mapping sets disableClose', { skip }, () => {
    for (const m of torres().filter(x => x.conversationMode === 'person-chat' && /start|scene_resume/.test(x.targetKnot))) {
        assert.equal(m.disableClose, true);
    }
});

test('fate walk-ins: one per value, none with torres_called_in', { skip }, () => {
    for (const fate of ['turn_double_agent', 'arrest', 'public_exposure']) {
        const s = makeSim({ in_vault: true, vault_walkin_done: true, vault_chat_started: true, vault_held: true });
        s.g.final_choice = fate;
        s.emit('global_variable_changed:final_choice', {}, fate);
        assert.equal(count(s.log, 'walkIn'), 1, fate);
        assert.equal(s.g.vault_held, false, 'scene over: ' + fate);
        const called = makeSim({ in_vault: true, vault_walkin_done: true, torres_called_in: true });
        called.g.final_choice = fate;
        called.emit('global_variable_changed:final_choice', {}, fate);
        assert.equal(count(called.log, 'walkIn'), 0, fate + ' called in');
    }
    const fight = makeSim({ vault_walkin_done: true });
    fight.g.final_choice = 'combat_nonlethal';
    fight.emit('global_variable_changed:final_choice', {}, 'combat_nonlethal');
    assert.equal(count(fight.log, 'walkIn', 'david_torres'), 0, 'a KO choice never walks him in');
    // MI2 sirens: the narrator hears sirens after a non-lethal KO, so Security walks in once and speaks on arrival
    assert.equal(count(fight.log, 'walkIn', 'qdc_vault_guard', 'server_room'), 1, 'Security answers the sirens');
    fight.emit('npc_arrived:qdc_vault_guard', { owner: 'walk' });
    assert.equal(count(fight.log, 'bark', 'qdc_vault_guard'), 1);
    assert.equal(count(fight.log, 'walkOut'), 0, 'Security stays with Torres');
    fight.emit('room_entered:data_center');
    assert.equal(count(fight.log, 'setVisible', 'qdc_vault_guard', true), 1, 'reload twin');
    assert.equal(count(fight.log, 'setVisible', 'qdc_vault_guard', false), 0);
    const walkInMap = maps('qdc_vault_guard').find(m => m.eventPattern === 'global_variable_changed:final_choice');
    assert.ok(walkInMap.delayMs > 0, 'arrives after the conversation closes');
    for (const fate of ['combat_lethal', 'arrest']) {
        const k = makeSim({ vault_walkin_done: true });
        k.g.final_choice = fate;
        k.emit('global_variable_changed:final_choice', {}, fate);
        k.emit('room_entered:data_center');
        assert.equal(count(k.log, 'setVisible', 'qdc_vault_guard', true), 0, fate);
    }
    const lethal = makeSim({ vault_walkin_done: true });
    lethal.g.final_choice = 'combat_lethal';
    lethal.emit('global_variable_changed:final_choice', {}, 'combat_lethal');
    assert.equal(count(lethal.log, 'walkIn'), 0, 'nobody comes when you keep walking');
});

test('arrival after the turn: he takes the envelope out of the vault, posts it, walks out, hides', { skip }, () => {
    const s = makeSim({ final_choice: 'turn_double_agent', vault_walkin_done: true });
    s.emit('npc_arrived:david_torres', { owner: 'walk' });
    assert.deepEqual(s.log.filter(l => l[0] === 'action'), [['action', 'remove_world_item', 'talentstack_envelope'], ['action', 'remove_item', 'talentstack_envelope']]);
    assert.equal(s.g.envelope_posted, true);
    assert.equal(count(s.log, 'walkOut'), 1);
    s.emit('npc_left:david_torres');
    assert.equal(count(s.log, 'setVisible', 'david_torres', false), 1);
    const a = torres().find(m => m.actions);
    assert.equal(a.actions[0].roomId, 'data_center');
    // nothing else sets envelope_posted
    const setters = [...torres(), ...hax(), ...recruiter()].filter(m => m.setGlobal && 'envelope_posted' in m.setGlobal);
    assert.equal(setters.length, 1);
});

test('arrival after exposure walks out; after arrest Security arrives and Torres walks out', { skip }, () => {
    const pub = makeSim({ final_choice: 'public_exposure', vault_walkin_done: true });
    pub.emit('npc_arrived:david_torres', { owner: 'walk' });
    assert.equal(count(pub.log, 'walkOut'), 1);
    assert.equal(count(pub.log, 'action'), 0);
    const arrest = makeSim({ final_choice: 'arrest', vault_walkin_done: true });
    arrest.emit('npc_arrived:david_torres', { owner: 'walk' });
    assert.equal(count(arrest.log, 'walkOut', 'david_torres'), 0, 'Torres waits for Security');
    assert.equal(count(arrest.log, 'walkIn', 'qdc_vault_guard'), 1);
    arrest.emit('npc_arrived:qdc_vault_guard', { owner: 'walk' });
    assert.equal(count(arrest.log, 'walkOut', 'david_torres', 'server_room'), 1);
    arrest.emit('npc_left:david_torres');
    assert.equal(count(arrest.log, 'setVisible', 'david_torres', false), 1);
    arrest.emit('room_entered');
    assert.equal(count(arrest.log, 'setVisible', 'david_torres', false), 2);
});

test('hide twin: fires for non-combat fates only, and on a reload into the vault', { skip }, () => {
    // R2 M10: an arrest keeps Torres in the room until Security has collected him (torres_collected).
    for (const fate of ['turn_double_agent', 'public_exposure', 'called_in']) {
        const s = makeSim({ final_choice: fate });
        s.emit('room_entered');
        assert.equal(count(s.log, 'setVisible', 'david_torres', false), 1, fate);
        const r = makeSim({ final_choice: fate });
        r.emit('room_entered:data_center');
        assert.equal(count(r.log, 'setVisible', 'david_torres', false), 1, fate + ' reload');
    }
    const held = makeSim({ final_choice: 'arrest' });
    held.emit('room_entered');
    held.emit('room_entered:data_center');
    assert.equal(count(held.log, 'setVisible', 'david_torres', false), 0, 'arrest before collection: Torres stays');
    const collected = makeSim({ final_choice: 'arrest', torres_collected: true });
    collected.emit('room_entered');
    collected.emit('room_entered:data_center');
    assert.equal(count(collected.log, 'setVisible', 'david_torres', false), 2, 'arrest after collection: hidden');
    for (const fate of ['combat_nonlethal', 'combat_lethal', '']) {
        const s = makeSim({ final_choice: fate });
        s.emit('room_entered');
        assert.equal(count(s.log, 'setVisible'), 0, fate || 'no fate');
    }
});

test('hostile entry: npc_hostile_while_hidden walks him in once, and not on the called-in route', { skip }, () => {
    const hostile = { npcId: 'david_torres', isHostile: true };
    const s = makeSim({ vault_walkin_done: true, vault_held: true, vault_chat_started: true });
    s.emit('npc_hostile_while_hidden', hostile);
    assert.deepEqual(s.log.filter(l => l[0] === 'walkIn'), [['walkIn', 'david_torres', 'server_room']]);
    assert.equal(s.g.vault_held, false);
    // arrival of a hostile Torres does not walk him back out
    s.emit('npc_arrived:david_torres', { owner: 'walk' });
    assert.equal(count(s.log, 'walkOut'), 0);
    // other npc, calm, called in, or before the walk-in
    for (const [g, d] of [[{ vault_walkin_done: true }, { npcId: 'someone', isHostile: true }],
        [{ vault_walkin_done: true }, { npcId: 'david_torres', isHostile: false }],
        [{ vault_walkin_done: true, torres_called_in: true }, hostile],
        [{ vault_walkin_done: false }, hostile]]) {
        const t = makeSim(g);
        t.emit('npc_hostile_while_hidden', d);
        assert.equal(count(t.log, 'walkIn'), 0);
    }
    assert.ok(!torres().some(m => m.eventPattern === 'npc_hostile_state_changed'), 'the hidden NPC emits the while_hidden event instead');
});

test('the two old visibility mappings are retired but keep their index and pattern', { skip }, () => {
    const [a, b] = torres();
    assert.equal(a.eventPattern, 'global_variable_changed:torres_identified');
    assert.equal(b.eventPattern, 'room_entered:data_center');
    for (const m of [a, b]) {
        for (const named of [true, false]) {
            assert.ok(!fires(m, { globalVars: { torres_identified: named, torres_called_in: false }, value: named }));
        }
    }
    assert.equal(torres()[2].eventPattern, 'global_variable_changed:torres_called_in');
    assert.ok(torres().some(m => m.eventPattern === 'npc_ko:david_torres' && m.targetKnot === 'post_ko_choice'));
});

test('appended mappings keep earlier indices: the new rows sit after the npc_ko mapping', { skip }, () => {
    const t = torres();
    const ko = t.findIndex(m => m.eventPattern === 'npc_ko:david_torres');
    assert.equal(ko, 4);
    assert.equal(t[ko + 1].eventPattern, 'room_entered:data_center');
    assert.ok(t[ko + 1].setGlobal.in_vault === true);
    assert.ok(t.slice(ko + 1).every(m => /^(_comment|eventPattern)/.test(Object.keys(m)[0])));
    assert.equal(t.findIndex(m => m.eventPattern === 'room_entered:data_center' && m.walkIn), ko + 3);
});

test('recruiter deal: the envelope leaves the room and the bag, then "Collected" follows the next room change', { skip }, () => {
    const s = makeSim({});
    s.g.recruiter_deal_accepted = true;
    s.emit('global_variable_changed:recruiter_deal_accepted', {}, true);
    assert.deepEqual(s.log.filter(l => l[0] === 'action'), [['action', 'remove_world_item', 'talentstack_envelope'], ['action', 'remove_item', 'talentstack_envelope']]);
    assert.equal(count(s.log, 'text'), 0);
    s.emit('room_entered');
    assert.equal(count(s.log, 'text', 'recruiter', 'Collected. A pleasure, agent. - R.'), 1);
    s.emit('room_entered');
    assert.equal(count(s.log, 'text', 'recruiter'), 1, 'once');
    const quiet = makeSim({});
    quiet.emit('room_entered');
    assert.equal(count(quiet.log, 'text'), 0, 'no deal, no text');
});

test('recruiter deal in the vault keeps the envelope until the player leaves', { skip }, () => {
    const s = makeSim({ in_vault: true });
    s.g.recruiter_deal_accepted = true;
    s.emit('global_variable_changed:recruiter_deal_accepted', {}, true);
    assert.equal(count(s.log, 'action'), 0, 'still in the vault');
    s.emit('room_entered:server_room');
    assert.deepEqual(s.log.filter(l => l[0] === 'action'), [['action', 'remove_world_item', 'talentstack_envelope'], ['action', 'remove_item', 'talentstack_envelope']]);
});

test('declarations: envelope is droppable (remove_world_item), S2 globals are declared once, no m04_disclosure', { skip }, () => {
    const env = Object.values(scenario.rooms).flatMap(r => r.objects || []).find(o => o.id === 'talentstack_envelope');
    assert.equal(env.droppable, true);
    for (const k of ['in_vault', 'vault_walkin_done', 'vault_chat_started', 'vault_held', 'recruiter_sold_him', 'envelope_posted', 'upload_drive_pulled', 'halloran_escort_done']) {
        assert.equal(scenario.globalVariables[k], false, k);
    }
    assert.ok(!('m04_disclosure' in scenario.globalVariables));
});

test('no S2 mapping reads a global nothing declares', { skip }, () => {
    for (const m of [...torres(), ...hax(), ...recruiter(), ...maps('qdc_vault_guard'), ...maps('qdc_corridor_guard'), ...maps('dr_halloran')]) {
        for (const k of globalsIn(m.condition)) assert.ok(k in scenario.globalVariables, `${k} (${m.eventPattern})`);
    }
});

test('called-in no longer hides Torres on the call; Security walks in and Torres stays until collected', { skip }, () => {
    // R2: the retired mapping (index kept) can never fire.
    const hide = torres()[2];
    assert.equal(hide.eventPattern, 'global_variable_changed:torres_called_in');
    assert.ok(!fires(hide, { globalVars: { torres_called_in: true }, value: true }));
    const s = makeSim({ vault_walkin_done: true, in_vault: true });
    s.g.torres_called_in = true;
    s.emit('global_variable_changed:torres_called_in', {}, true);
    assert.equal(count(s.log, 'setVisible', 'david_torres', false), 0);
    assert.equal(count(s.log, 'walkIn', 'qdc_vault_guard'), 1);
});

test('Halloran escort: accused walks her out of the lab, then back in; corridor guard walks reception to the office', { skip }, () => {
    const halloran = maps('dr_halloran');
    const out = halloran.find(m => m.walkOut);
    assert.equal(out.eventPattern, 'global_variable_changed:halloran_accused');
    assert.equal(out.walkOut.to, 'open_office_area');
    const back = halloran.find(m => m.eventPattern === 'npc_left:dr_halloran' && m.walkIn);
    assert.equal(back.walkIn.from, 'open_office_area');
    const guard = maps('qdc_corridor_guard');
    assert.equal(guard[0].walkIn.from, 'reception_lobby');
    assert.equal(guard[1].walkOut.to, 'open_office_area');
    assert.equal(npc('qdc_vault_guard').spriteSheet, 'male_security_guard_v2');
    assert.equal(npc('qdc_corridor_guard').spriteSheet, 'male_security_guard_v2');
    assert.equal(npc('qdc_vault_guard').behavior.initiallyHidden, true);
    assert.equal(npc('qdc_corridor_guard').behavior.initiallyHidden, true);
});

test('reload mid-walk: a visible Torres still fires the arrival, so the forced chat chain starts (arriveIfPresent on mappings 3 and 4 only)', { skip }, async () => {
    const entry = torres().find(x => x.eventPattern === 'room_entered:data_center' && x.walkIn);
    const named = torres().find(x => x.eventPattern === 'global_variable_changed:torres_identified' && x.walkIn);
    assert.equal(entry.walkIn.arriveIfPresent, true);
    assert.equal(named.walkIn.arriveIfPresent, true);
    const others = torres().filter(x => x.walkIn && x !== entry && x !== named);
    assert.ok(others.length >= 4);
    for (const m of others) assert.notEqual(m.walkIn.arriveIfPresent, true, m.eventPattern + ' keeps the plain no-op on a visible NPC');
    // The engine call with the mapping's own options, on Torres left standing by the reload.
    const w = world();
    w.addNpc('david_torres', { visible: true });
    const how = await w.manager.walkNPCIn('david_torres', entry.walkIn);
    await flush();
    assert.equal(how, 'already');
    const arrived = w.emits.filter(e => e.name === 'npc_arrived:david_torres');
    assert.equal(arrived.length, 1);
    // Feed that event to the mappings: arrival sets vault_walkin_done and walks him out, then the chat opens.
    const s = makeSim({ in_vault: true });
    s.emit('npc_arrived:david_torres', arrived[0].data);
    assert.equal(s.g.vault_walkin_done, true);
    assert.deepEqual(s.log.filter(l => l[0] === 'walkOut'), [['walkOut', 'david_torres', 'server_room']]);
    s.emit('npc_left:david_torres', {});
    assert.equal(count(s.log, 'chat', 'david_torres', 'start', true), 1);
});

test('a load in the start room clears in_vault, and the fate ring and envelope clear no longer wait on it', { skip }, () => {
    const s = makeSim({ in_vault: true, final_choice: 'arrest', recruiter_deal_accepted: true });
    s.emit('game_loaded');
    assert.equal(s.g.in_vault, false);
    assert.equal(count(s.log, 'action', 'remove_world_item'), 1, 'envelope cleared on the load');
    assert.equal(count(s.log, 'chat', 'recruiter'), 1, 'one post-fate ring');
    for (const m of recruiter().filter(x => x.eventPattern === 'game_loaded' && !x.setGlobal)) {
        assert.ok(!/in_vault/.test(m.condition), m.condition);
    }
    const last = recruiter().at(-2); // only the m05 hang-up ring-back is appended after it
    assert.equal(last.eventPattern, 'game_loaded');
    assert.equal(last.onceOnly, false);
    assert.deepEqual(last.setGlobal, { in_vault: false });
});
