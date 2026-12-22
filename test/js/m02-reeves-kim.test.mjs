// m02 S6: Reeves's cover-burned greeting, the naming gate (post log or night rota), the confrontation trims,
// and Kim's hub once the ransom decision is made, plus the one-line fire_drill.
// Run with: node --test test/js/m02-reeves-kim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const read = (n) => readFileSync(join(root, `scenarios/m02_ransomed_trust/ink/${n}`), 'utf8').replace(/^﻿/, '');
const reevesSrc = read('m02_npc_asset.json');
const reevesInk = read('m02_npc_asset.ink');
const kimSrc = read('m02_npc_sarah_kim.json');

function open(src, knot, vars = {}) {
    const s = new inkjs.Story(src);
    s.BindExternalFunction('player_name', () => 'Agent', false);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const out = { text: '', tags: [] };
    const pump = () => { while (s.canContinue) { out.text += s.Continue(); out.tags.push(...s.currentTags); } };
    pump();
    return { s, out, pump, labels: () => s.currentChoices.map((c) => c.text.trim()) };
}
const NAMING = 'Ghost\'s log names badge SC-4471';
const hasNaming = (r) => r.labels().some((t) => t.includes(NAMING));
const base = { cover_burned: true, insider_badge_id_found: true };

test('Reeves naming gate: needs the badge number, the burn, and the post log (R4 M2: the night rota and the safe form no longer open it)', () => {
    assert.ok(!hasNaming(open(reevesSrc, 'cover_hub', base)), 'badge number alone must not name him');
    assert.ok(hasNaming(open(reevesSrc, 'cover_hub', { ...base, inspected_asset_post: true })), 'post log');
    assert.ok(!hasNaming(open(reevesSrc, 'cover_hub', { ...base, read_night_rota: true })), 'night rota alone does not open it');
    assert.ok(!hasNaming(open(reevesSrc, 'cover_hub', { ...base, reeves_safe_opened: true })), 'safe form alone does not open it');
    assert.ok(!hasNaming(open(reevesSrc, 'cover_hub', { insider_badge_id_found: true, read_night_rota: true })), 'cover must be burned');
    assert.ok(!hasNaming(open(reevesSrc, 'cover_hub', { cover_burned: true, read_night_rota: true, inspected_asset_post: true })), 'badge number required');
    assert.ok(!hasNaming(open(reevesSrc, 'cover_hub', { ...base, inspected_asset_post: true, insider_identified: true })), 'not twice');
    // no hand-over: nothing on the hub names him without the evidence
    const bare = open(reevesSrc, 'cover_hub', { ...base });
    // PX fix M1: the badge-only slot is now "SC-4471. Whose badge is that?" (a deflection); the naming choice is the only accusation.
    assert.ok(!bare.labels().some((t) => t.includes(NAMING)));
    assert.match(reevesInk, /VAR read_night_rota/);
});

test('Reeves: the naming choice leads into the confrontation and completes the unmask task', () => {
    const r = open(reevesSrc, 'cover_hub', { ...base, inspected_asset_post: true });
    const i = r.labels().findIndex((t) => t.includes(NAMING));
    r.s.ChooseChoiceIndex(i); r.pump();
    assert.ok(r.out.tags.includes('complete_task:unmask_identify'));
    assert.match(r.out.text, /So you did the work\./);
});

test('Reeves greeting: a burned cover gets the booking-confusion line', () => {
    const burned = open(reevesSrc, 'cover_friendly', { cover_burned: true });
    assert.match(burned.out.text, /I gather there was some confusion about your booking\. Sorted now, is it\?/);
    assert.ok(!/consultant Dr Kim brought in/.test(burned.out.text));
    const plain = open(reevesSrc, 'cover_friendly', {});
    assert.match(plain.out.text, /You'll be the consultant Dr Kim brought in\./);
});

test('Reeves confrontation: trimmed lines are gone, the kept ones stay', () => {
    const all = JSON.stringify(JSON.parse(reevesSrc));
    for (const gone of ['six hours being helpful', 'ask about the telephone', 'did rather enjoy', 'They always want to know why', 'Ask the second question first'])
        assert.ok(!all.includes(gone), gone);
    const walk = open(reevesSrc, 'confrontation', { cover_burned: true });
    assert.match(walk.out.text, /no consultant booked\. That was all\./);
    assert.match(walk.out.text, /I removed your standing\./);
    assert.match(all, /I stood outside that boardroom/);
    assert.match(all, /The board built it\. I only stopped it being invisible\./);
});

test('Kim hub: the vote advice is hidden once the ransom decision is made', () => {
    const adv = (t) => t.includes('Talk me through this board vote') || t.includes('answer properly now');
    const before = open(kimSrc, 'hub', {});
    assert.ok(before.labels().some((t) => t.includes('Talk me through this board vote')));
    const mid = open(kimSrc, 'hub', { topic_ransom_vote: true });
    assert.ok(mid.labels().some((t) => t.includes('answer properly now')));
    for (const vars of [{}, { topic_ransom_vote: true }]) {
        const after = open(kimSrc, 'hub', { ...vars, ransom_decision_made: true });
        assert.ok(!after.labels().some(adv), JSON.stringify(after.labels()));
    }
    const noReach = open(kimSrc, 'hub', { ransom_decision_made: true });
    assert.ok(noReach.labels().some((t) => t.includes('Anything odd on nights')), 'other hub choices stay');
});

test('Kim fire_drill: one line, no evidence flag (S5-32), accusing her stays reachable', () => {
    const r = open(kimSrc, 'fire_drill', {});
    assert.match(r.out.text, /Not a fire drill I approved\. Drills go through Security\. Ask Val Okonkwo who signed for the drill\./);
    assert.ok(!r.out.tags.includes('set_global:insider_evidence_partial:true'), 'S5-32: no longer sets the evidence flag');
    assert.notEqual(r.s.variablesState['insider_evidence_partial'], true);
    assert.ok(r.labels().length > 0, 'returns to the hub');
    // S5-32: the choice needs other evidence now; fire_drill alone no longer unlocks it
    assert.ok(!r.labels().some((t) => t.includes('You deferred the servers. Was it you?')), 'accuse choice stays hidden on this evidence alone');
    assert.ok(open(kimSrc, 'fire_drill', { insider_evidence_partial: true }).labels().some((t) => t.includes('You deferred the servers. Was it you?')), 'accuse choice reachable with other evidence');
    assert.ok(!r.labels().some((t) => t.includes('Anything odd on nights')), 'taken choice leaves the menu');
    assert.ok(!r.out.text.includes('Half past two'));
    const all = JSON.stringify(JSON.parse(kimSrc));
    assert.ok(!all.includes('Somebody walked contractors in'));
});

// m02 S9 mop-up (b): once the night rota is read, Reeves no longer asks for a badge number he can be asked for.
test('Reeves hub: "What badge number" is hidden once the night rota or the post log is read', () => {
    const ASK = 'SC-4471. Whose badge is that?';
    const has = (v) => open(reevesSrc, 'cover_hub', { insider_badge_id_found: true, ...v }).labels().some((t) => t.includes(ASK));
    assert.ok(has({}), 'shown with nothing read');
    assert.ok(!has({ read_night_rota: true }), 'hidden after the rota');
    assert.ok(!has({ inspected_asset_post: true }), 'hidden after the post log');
    assert.ok(!has({ reeves_safe_opened: true }), 'hidden after the safe form');
    assert.ok(!has({ insider_identified: true }), 'hidden once he is named');
});

// PX live 3b: Reeves stays seated in the boardroom after arrest/handover. The old mapping on
// insider_asset_arrested hid him; it is retired in place (eventMappings are append-only, indexed).
// Set M02_SCENARIO to a mutated copy to prove the assertion bites.
test('Reeves is not hidden by insider_asset_arrested: the retired mapping can never fire', () => {
    const erb = readFileSync(process.env.M02_SCENARIO || join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'), 'utf8');
    const re = /\{[^{}]*"eventPattern": "global_variable_changed:insider_asset_arrested"[^{}]*\}/g;
    const found = [...erb.matchAll(re)].map((m) => JSON.parse(m[0]));
    assert.equal(found.length, 1, 'the mapping object stays in place (index kept)');
    const m = found[0];
    assert.match(m._comment, /retired in place/);
    const fires = (value, arrested, hostile) => new Function('value', 'globalVars', `return (${m.condition});`)(value, { insider_asset_arrested: arrested, insider_hostile: hostile });
    for (const value of [true, false, undefined]) {
        for (const arrested of [true, false]) {
            for (const hostile of [true, false]) {
                assert.ok(!fires(value, arrested, hostile), `fires for value=${value} arrested=${arrested} hostile=${hostile}`);
            }
        }
    }
    assert.match(m.condition, /^[\w\s.!=&]+$/, 'only && ! === !== allowed');
});

// R4 M2: a player with the number and no post log is told what is missing, and nothing is set.
test('Reeves hub: the probe names the post log, once, and sets nothing; it never shares the hub with the deflection', () => {
    const PROBE = "Ghost's log gives me a number. Whose post is it?";
    const ASK = 'SC-4471. Whose badge is that?';
    const labels = (v) => open(reevesSrc, 'cover_hub', { ...base, ...v }).labels();
    const probe = (v) => labels(v).some((t) => t.includes(PROBE));
    assert.ok(!probe({}), 'the first-time deflection covers a fresh player');
    assert.ok(labels({}).some((t) => t.includes(ASK)));
    assert.ok(probe({ asked_badge: true }), 'after the deflection');
    assert.ok(probe({ read_night_rota: true }), 'rota-only player');
    assert.ok(probe({ reeves_safe_opened: true }), 'safe-form-only player');
    assert.ok(!probe({ read_night_rota: true, inspected_asset_post: true }), 'gone once the post log is read');
    assert.ok(!probe({ read_night_rota: true, insider_identified: true }), 'gone once he is named');
    assert.ok(!open(reevesSrc, 'cover_hub', { cover_burned: false, insider_badge_id_found: true, read_night_rota: true }).labels().some((t) => t.includes(PROBE)), 'needs the burn');
    for (const v of [{ asked_badge: true }, { read_night_rota: true }]) {
        const r = open(reevesSrc, 'cover_hub', { ...base, ...v });
        r.s.ChooseChoiceIndex(r.labels().findIndex((t) => t.includes(PROBE))); r.pump();
        assert.match(r.out.text, /Then bring me that post's log\./);
        assert.ok(!r.out.tags.some((t) => /^(complete_task|set_global)/.test(t)), 'sets nothing');
        assert.ok(r.labels().some((t) => t.includes('Nothing for now.')), 'returns to the hub');
        assert.ok(!r.labels().some((t) => t.includes(PROBE)), 'asked once');
    }
});
