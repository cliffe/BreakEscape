// m05 story rework, slice S1 (scenario wiring, act 1 and the Recruiter rings; no ink).
// Pins the mapping chain: the corridor sighting plays once, the escalation fires once and
// moves the clock a relative 20 minutes, the print-lift ring and its reload twin, the
// retired naming rings never fire, the post-fate ring, the per-fate Patricia texts, the
// envelope pickup latch, the lab spare moving into Torres's briefcase, and the imports.
// Run with: node --test test/js/m05_act1_wiring.test.mjs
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

function globalsIn(cond) {
    return [...new Set([...(cond || '').matchAll(/globalVars\.([a-z_0-9]+)/g)].map(x => x[1]))];
}

test('torres_seen: the sighting plays once and a twin hides him afterwards', { skip }, () => {
    const t = npc('torres_seen');
    assert.ok(t, 'torres_seen exists');
    assert.equal(t.roomId, 'main_corridor');
    assert.equal(t.displayName, 'Man in glasses');
    assert.equal(t.npcType, 'person');
    assert.equal(t.behavior.initiallyHidden, true);
    assert.equal(t.storyPath, undefined, 'no ink');
    const [walkIn, arrived, left, twin] = t.eventMappings;
    assert.equal(walkIn.eventPattern, 'room_entered:main_corridor');
    assert.equal(walkIn.onceOnly, true);
    assert.deepEqual(walkIn.walkIn, { from: 'open_office_area' });
    assert.ok(scenario.rooms.open_office_area, 'the walk-in source is a real room');
    assert.equal(arrived.eventPattern, 'npc_arrived:torres_seen');
    assert.equal(arrived.bark, 'Afternoon.');
    assert.deepEqual(arrived.walkOut, { to: 'server_hallway' });
    assert.ok(scenario.rooms.server_hallway, 'the walk-out target is a real room');
    assert.equal(left.eventPattern, 'npc_left:torres_seen');
    assert.deepEqual(left.setGlobal, { torres_sighted: true });
    // the mapping that tests torres_sighted never sets it
    assert.ok(!walkIn.setGlobal && !twin.setGlobal);
    assert.equal(twin.eventPattern, 'room_entered:main_corridor');
    assert.equal(twin.setVisible, false);
    // fresh game: walk-in fires, twin does not. After the sighting: the reverse.
    const fresh = { globalVars: { torres_sighted: false } };
    const seen = { globalVars: { torres_sighted: true } };
    assert.ok(fires(walkIn, fresh) && !fires(twin, fresh));
    assert.ok(!fires(walkIn, seen) && fires(twin, seen));
    assert.equal(scenario.globalVariables.torres_sighted, false);
});

test('escalation fires once on the first server_room entry and moves the clock by a relative 20 minutes', { skip }, () => {
    const hax = maps('agent_0x99_handler');
    const idx = hax.map((m, i) => ({ m, i })).filter(x => x.m.eventPattern === 'room_entered:server_room' && x.m.setGlobal?.escalation_fired);
    assert.equal(idx.length, 1);
    const { m, i } = idx[0];
    assert.equal(m.onceOnly, true);
    assert.deepEqual(m.setGlobal, { escalation_fired: true });
    assert.equal(m.sendTimedMessage.delay, 4000);
    assert.equal(m.sendTimedMessage.message, "The upload's started early. Half eight and it's done.");
    assert.ok(m.sendTimedMessage.message.split(/\s+/).length <= 25);
    assert.ok(!m.condition, 'tests nothing it sets');
    assert.ok(i >= hax.length - 58, 'appended near the tail (S3, the S6 exposure ring, five office-life struck mappings, five slice B1 mappings, 24 slice B2 mappings, two MI2 backstops and the R2 twins, the R5 M2 twin and four R5 fight-survivor nags and the m05 lift C11 hallway latch and the guard-escort reload reset and the game_loaded twin of the root-flag ring come later)');
    const anchors = scenario.gameClock.anchors;
    assert.equal(anchors.length, 6);
    const last = anchors[anchors.length - 1];
    assert.deepEqual(last, { condition: 'globalVars.escalation_fired === true', time: '+20m' });
    // the four naming anchors keep index and condition; only the time is relative
    assert.deepEqual(anchors.slice(0, 4).map(a => a.time), ['+15m', '+10m', '+10m', '+10m']);
    assert.match(anchors[0].condition, /^globalVars\.torres_identified === true$/);
    assert.equal(anchors[4].time, 'Thu 09:00');
});

test('the print lift rings the Recruiter early; a game_loaded twin covers a reload in the delay', { skip }, () => {
    const rec = maps('recruiter');
    const ring = rec.find(m => m.eventPattern === 'global_variable_changed:torres_print_collected');
    const twin = rec.find(m => m.eventPattern === 'game_loaded' && m.targetKnot === 'early_threat');
    assert.ok(ring && twin);
    for (const m of [ring, twin]) {
        assert.equal(m.onceOnly, true);
        assert.equal(m.delayMs, 6000, 'after the HaX print text at 1.5 s');
        assert.equal(m.conversationMode, 'phone-chat');
        assert.equal(m.targetKnot, 'early_threat');
        assert.ok(!m.setGlobal, 'recruiter_threat_made is set by ink when answered, never here');
    }
    assert.ok(fires(ring, { globalVars: { final_choice: '' }, value: true }));
    assert.ok(!fires(ring, { globalVars: { final_choice: '' }, value: false }));
    const base = { torres_print_collected: true, recruiter_threat_made: false, final_choice: '', mission_complete: false };
    assert.ok(fires(twin, { globalVars: base }));
    assert.ok(!fires(twin, { globalVars: { ...base, recruiter_threat_made: true } }));
    assert.ok(!fires(twin, { globalVars: { ...base, torres_print_collected: false } }));
    assert.ok(!fires(twin, { globalVars: { ...base, final_choice: 'arrest' } }));
    // appended after every retired ring
    const lastRetired = Math.max(...rec.map((m, i) => (m.targetKnot === 'first_call' && /torres_identified !== true/.test(m.condition || '') ? i : -1)));
    assert.ok(rec.indexOf(ring) > lastRetired && rec.indexOf(twin) > lastRetired);
});

test('missed or declined early ring sends the early text; post-fate copies keep the old text', { skip }, () => {
    const rec = maps('recruiter');
    const texts = rec.filter(m => /^phone_call_(declined|missed):recruiter$/.test(m.eventPattern));
    assert.equal(texts.length, 6);
    const early = texts.filter(m => /final_choice === ''/.test(m.condition || ''));
    const post = texts.filter(m => /final_choice !== ''/.test(m.condition || ''));
    const exposure = texts.filter(m => /final_choice === 'public_exposure'/.test(m.condition || ''));
    assert.equal(early.length, 2);
    assert.equal(post.length, 2);
    assert.equal(exposure.length, 2);
    for (const m of early) {
        assert.equal(m.sendTimedMessage.message, "TalentStack. Nice print. If QDC's chief executive heard about it, your evening would get shorter. - R.");
        assert.ok(m.sendTimedMessage.message.split(/\s+/).length <= 25);
    }
    for (const m of post) assert.match(m.sendTimedMessage.message, /Whatever happened tonight, we should still talk/);
    for (const m of exposure) {
        assert.equal(m.sendTimedMessage.message, "Going public. Brave. I'll remember the face that did it. - R.");
        assert.ok(m.sendTimedMessage.message.split(/\s+/).length <= 25);
    }
    // a given fate state fires exactly one declined copy
    for (const fc of ['', 'arrest', 'public_exposure']) {
        const ctx = { globalVars: { final_choice: fc }, data: {} };
        assert.equal(texts.filter(m => m.eventPattern.includes('declined') && fires(m, ctx)).length, 1);
    }
});

test('the retired naming rings can never fire', { skip }, () => {
    const rec = maps('recruiter');
    const retired = rec.filter(m => /^conversation_closed:(patricia_morgan|patricia_phone|agent_0x99_handler)$/.test(m.eventPattern) && m.targetKnot === 'first_call');
    const retiredTwin = rec.filter(m => m.eventPattern === 'game_loaded' && m.targetKnot === 'first_call' && /torres_identified !== true/.test(m.condition || ''));
    assert.equal(retired.length, 3);
    assert.equal(retiredTwin.length, 1);
    for (const m of [...retired, ...retiredTwin]) {
        const names = globalsIn(m.condition);
        // brute force every true/false assignment of the globals the condition names
        for (let bits = 0; bits < (1 << names.length); bits++) {
            const g = Object.fromEntries(names.map((n, k) => [n, !!(bits & (1 << k))]));
            assert.ok(!fires(m, { globalVars: g }), `${m.eventPattern} must never fire`);
        }
    }
});

test('post-fate ring: once on final_choice, a twin for a reload, one Patricia text per fate', { skip }, () => {
    const rec = maps('recruiter');
    const ring = rec.find(m => m.eventPattern === 'global_variable_changed:final_choice');
    const twin = rec.find(m => m.eventPattern === 'game_loaded' && m.targetKnot === 'first_call' && /final_choice !== ''/.test(m.condition || ''));
    assert.ok(ring && twin);
    assert.equal(ring.targetKnot, 'first_call');
    assert.equal(ring.onceOnly, true);
    assert.ok(fires(ring, { value: 'arrest', globalVars: {} }));
    assert.ok(!fires(ring, { value: '', globalVars: {} }), 'an empty choice never rings');
    assert.ok(fires(twin, { globalVars: { final_choice: 'public_exposure' } }));
    assert.ok(!fires(twin, { globalVars: { final_choice: '' } }));
    assert.ok(!fires(twin, { globalVars: { final_choice: 'arrest', recruiter_deal_decided: true } }));

    const pat = maps('patricia_phone').filter(m => m.eventPattern === 'global_variable_changed:final_choice');
    // 7 original + R5 m22 (two fight texts) + R5 m7 (four CEO-call texts for arrest, called-in, nonlethal, lethal)
    assert.equal(pat.length, 13);
    const expect = {
        'arrest:false': 'Security have him. He didn\'t say a word. Thank you.',
        'turn_double_agent:false': "I've told the police to stand down. Your call.",
        'public_exposure:false': "Police are on their way for David.",
        'arrest:true': 'Security have him. Ring your people.',
    };
    for (const [k, text] of Object.entries(expect)) {
        const [fc, called] = k.split(':');
        const hits = pat.filter(m => fires(m, { value: fc, globalVars: { torres_called_in: called === 'true', patricia_ko: false, elena_treatment_funded: false, recruiter_threat_made: false } }));
        assert.equal(hits.length, 1, k + ' fires exactly one text');
        assert.equal(hits[0].sendTimedMessage.message, text);
        assert.equal(hits[0].onceOnly, true);
    }
    const talking = pat.filter(m => fires(m, { value: 'arrest', globalVars: { torres_called_in: false, patricia_ko: false, elena_treatment_funded: true } }));
    assert.equal(talking.length, 1, 'arrest with talks fires the still-talking twin');
    assert.equal(talking[0].sendTimedMessage.message, "Security have him. He's still talking. Thank you.");
    const fight = { combat_nonlethal: "Police and paramedics are on their way down. Stay with him.", combat_lethal: "The upload's stopped. Where's David?" };
    for (const [fc, text] of Object.entries(fight)) {
        const hits = pat.filter(m => fires(m, { value: fc, globalVars: { torres_called_in: false, patricia_ko: false, recruiter_threat_made: false } }));
        assert.equal(hits.length, 1, fc + ' sends one Patricia text');
        assert.equal(hits[0].sendTimedMessage.message, text);
        const ko = pat.filter(m => fires(m, { value: fc, globalVars: { patricia_ko: true, recruiter_threat_made: true } }));
        assert.equal(ko.length, 0, fc + ' with Patricia down sends none');
    }
    // R5 m7: the CEO-call payoff fires once per fate when the threat was made, and never without it.
    for (const [fc, called] of [['arrest', false], ['arrest', true], ['combat_nonlethal', false], ['combat_lethal', false], ['turn_double_agent', false], ['public_exposure', false]]) {
        const hits = pat.filter(m => /CEO's office just took a call/.test(m.sendTimedMessage.message) && fires(m, { value: fc, globalVars: { torres_called_in: called, patricia_ko: false, recruiter_threat_made: true } }));
        assert.equal(hits.length, 1, fc + ':' + called + ' gets one CEO-call text');
        const none = pat.filter(m => /CEO's office just took a call/.test(m.sendTimedMessage.message) && fires(m, { value: fc, globalVars: { torres_called_in: called, patricia_ko: false, recruiter_threat_made: false } }));
        assert.equal(none.length, 0, fc + ': no text without the threat');
    }
    assert.equal(pat.filter(m => fires(m, { value: 'arrest', globalVars: { torres_called_in: false, patricia_ko: true } })).length, 0, 'a knocked-out Patricia sends nothing');
});

test("Patricia's cabinet: picking it in her sight opens cabinet_caught once", { skip }, () => {
    const p = maps('patricia_morgan').filter(m => m.eventPattern === 'lockpick_used_in_view');
    assert.equal(p.length, 1);
    assert.equal(p[0].conversationMode, 'person-chat');
    assert.equal(p[0].targetKnot, 'cabinet_caught');
    assert.equal(p[0].onceOnly, true);
    assert.match(p[0].condition, /patricia_filing_cabinet/);
});

test('envelope pickup sets envelope_taken, once, from the notes event only for that item', { skip }, () => {
    const hax = maps('agent_0x99_handler');
    const m = hax.find(x => x.setGlobal?.envelope_taken);
    assert.ok(m);
    assert.equal(m.eventPattern, 'item_picked_up:notes');
    assert.equal(m.onceOnly, true);
    assert.ok(fires(m, { data: { itemId: 'talentstack_envelope' } }));
    assert.ok(!fires(m, { data: { itemId: 'medical_bills' } }));
    const env = Object.values(scenario.rooms).flatMap(r => r.objects || []).find(o => o.id === 'talentstack_envelope');
    assert.equal(env.type, 'notes', 'a note-type item raises item_picked_up:notes');
    const setters = npcs.flatMap(n => (n.eventMappings || []).filter(x => x.setGlobal && 'envelope_taken' in x.setGlobal));
    assert.equal(setters.length, 1, 'nothing else sets it');
});

test('the lab spare moves from Halloran into the briefcase', { skip }, () => {
    const h = npc('dr_halloran');
    assert.ok(!(h.itemsHeld || []).some(i => i.id === 'research_lab_badge'));
    const objs = Object.values(scenario.rooms).flatMap(r => r.objects || []);
    const bc = objs.find(o => o.id === 'torres_briefcase');
    const spare = bc.contents.find(c => c.id === 'research_lab_badge');
    assert.ok(spare);
    assert.equal(spare.type, 'keycard');
    assert.equal(spare.opens_lock, 'employee_badge');
    assert.equal(spare.observations, "The lab's night spare. Signed out to nobody.");
    assert.equal(bc.contents.filter(c => c.id === 'research_lab_badge').length, 1);
});

test('globals and imports: new names declared once, imports follow the m04 export names', { skip }, () => {
    const g = scenario.globalVariables;
    for (const n of ['torres_sighted', 'owen_named_torres', 'owen_knows_cover', 'owen_logged_clone', 'owen_clone_decided', 'spare_missing_known',
        'patricia_cabinet_picked', 'patricia_heard_clone', 'escalation_fired', 'in_vault', 'vault_walkin_done', 'vault_chat_started',
        'vault_held', 'recruiter_sold_him', 'recruiter_threat_made', 'envelope_taken', 'envelope_posted', 'upload_drive_pulled']) {
        assert.equal(g[n], false, n);
    }
    assert.ok(!('owen_told' in g), 'the knot name is never a global');
    assert.ok(!Object.keys(g).some(k => k.startsWith('m04_')), 'imported names are merged by the engine, not declared');
    const imp = scenario.importGlobals.map(i => i.var);
    assert.deepEqual(imp, ['voltage_captured', 'voltage_escaped', 'disclosure_choice', 'crew_hurt', 'mercer_signature_found']);
    const byVar = Object.fromEntries(scenario.importGlobals.map(i => [i.var, i]));
    assert.equal(byVar.disclosure_choice.default, '');
    assert.equal(byVar.crew_hurt.default, false);
    assert.equal(byVar.mercer_signature_found.default, false);
    assert.ok(scenario.importGlobals.every(i => i.from === 'm04_critical_failure'));
});

test('no em dashes or clock times in the new player-facing texts', { skip }, () => {
    const hax = maps('agent_0x99_handler');
    const rec = maps('recruiter');
    const pat = maps('patricia_phone');
    const msgs = [...hax, ...rec, ...pat].map(m => m.sendTimedMessage?.message).filter(Boolean)
        .filter(t => /started the upload early|TalentStack\. Nice|Security have him|told the police to stand down|Police are on their way|Going public|CEO's office/.test(t));
    assert.ok(msgs.length >= 7);
    for (const t of msgs) assert.doesNotMatch(t, /[–—]/);
});

// m05 lift (MI2): the appended Recruiter ring, the hallway latch, the new globals and the credits rows.
function findCredits(node, out = []) {
    if (Array.isArray(node)) { for (const x of node) findCredits(x, out); }
    else if (node && typeof node === 'object') {
        if (Array.isArray(node.credits)) out.push(...node.credits);
        for (const v of Object.values(node)) if (v && typeof v === 'object') findCredits(v, out);
    }
    return out;
}

test('m05 lift C2: the Recruiter rings after the fate for a player who answered the early ring, and the leave twin never overlaps it', { skip }, () => {
    const rec = maps('recruiter');
    // The in_vault load-clear row and the hang-up ring-back were appended after the two rings.
    const clear = rec[rec.length - 2];
    assert.equal(clear.eventPattern, 'game_loaded');
    assert.deepEqual(clear.setGlobal, { in_vault: false });
    const last = rec[rec.length - 3];
    assert.equal(last.eventPattern, 'room_entered:server_room');
    assert.equal(last.targetKnot, 'first_call');
    assert.equal(last.onceOnly, true);
    assert.deepEqual(last.ring, { onMissed: 'callback', untilAnswered: true, ringWhile: '!globalVars.mission_complete' });
    assert.ok(!/\|\|/.test(last.condition), 'conditions are && only');
    const twin = rec[rec.length - 4];
    assert.equal(twin.targetKnot, 'first_call');
    assert.equal(twin.eventPattern, 'room_entered:server_room');
    const answered = { recruiter_contacted_player: true, final_choice: 'arrest', mission_complete: false };
    assert.ok(fires(last, { globalVars: answered }));
    assert.ok(!fires(twin, { globalVars: answered }), 'twin and new ring are mutually exclusive');
    assert.ok(fires(twin, { globalVars: { ...answered, recruiter_contacted_player: false } }));
    for (const stop of [{ final_choice: '' }, { recruiter_deal_offered: true }, { recruiter_deal_decided: true }, { recruiter_line_dead: true }, { mission_complete: true }]) {
        assert.ok(!fires(last, { globalVars: { ...answered, ...stop } }), JSON.stringify(stop));
    }
});

test('m05: a hung-up post-fate call rings once more, from the last Recruiter mapping', { skip }, () => {
    const rec = maps('recruiter');
    const m = rec[rec.length - 1];
    assert.equal(m.eventPattern, 'phone_call_hung_up:recruiter');
    assert.equal(m.condition, "globalVars.recruiter_contacted_player === true && globalVars.final_choice !== '' && globalVars.recruiter_deal_offered !== true && globalVars.recruiter_deal_decided !== true && globalVars.recruiter_line_dead !== true && globalVars.mission_complete !== true");
    assert.equal(m.onceOnly, true);
    assert.equal(m.delayMs, 20000);
    assert.equal(m.targetKnot, 'first_call');
    // A player who called her back first and heard the offer is not rung as they hang up.
    assert.equal(m.ring.ringWhile, 'globalVars.recruiter_deal_offered !== true && globalVars.recruiter_deal_decided !== true && globalVars.recruiter_line_dead !== true && globalVars.mission_complete !== true');
});

test('m05 lift C11 and C9: the hallway latch keeps its place, with only the guard-escort reload reset and the root-flag ring game_loaded twin after it, and both new globals are declared', { skip }, () => {
    const hax = maps('agent_0x99_handler');
    const ringTwin = hax[hax.length - 1];
    assert.equal(ringTwin.eventPattern, 'game_loaded');
    assert.equal(ringTwin.targetKnot, 'topic_architect');
    assert.deepEqual(ringTwin.setGlobal, { architect_approval_confirmed: true });
    const reset = hax[hax.length - 2];
    assert.equal(reset.eventPattern, 'game_loaded');
    assert.deepEqual(reset.setGlobal, { in_main_corridor: false });
    const last = hax[hax.length - 3];
    assert.equal(last.eventPattern, 'room_entered:server_hallway');
    assert.equal(last.onceOnly, true);
    assert.ok(!last.condition);
    assert.deepEqual(last.setGlobal, { server_hallway_entered: true });
    assert.equal(scenario.globalVariables.server_hallway_entered, false);
    assert.equal(scenario.globalVariables.flag1_nudged, false);
});

test('m05 lift C6, C2 and C12: the credits rows', { skip }, () => {
    const rows = findCredits(scenario);
    const by = t => rows.filter(r => (r.text || '').startsWith(t));
    assert.equal(by('Father home, family together, for now').length, 3);
    assert.equal(rows.filter(r => /family intact/.test(r.text || '')).length, 0);
    const quiet = by('SHE WARNED YOU OFF, BUT NEVER MADE HER PITCH');
    assert.equal(quiet.length, 1);
    assert.equal(rows.filter(r => /WENT QUIET/.test(r.text || '')).length, 0);
    const push = by('SHARE PUSHED EARLY');
    assert.equal(push.length, 1);
    assert.equal(push[0].condition, 'globalVars.escalation_fired && !globalVars.halloran_accused');
    const lost = rows.findIndex(r => (r.text || '').startsWith('ROTATION WINDOW LOST'));
    assert.equal(rows.indexOf(push[0]), lost + 1, 'the row sits right after ROTATION WINDOW LOST');
});
