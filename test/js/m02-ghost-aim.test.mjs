// m02 story slice 2: Ghost's calls and texts serve the aim (payment, and warning the other boards).
// Guard on the ink source and the rendered scenario, plus the branched rows run through the compiled ink.
// Run with: node --test test/js/m02-ghost-aim.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const inkjs = (await import(join(root, 'public/break_escape/assets/vendor/ink.js'))).default;
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const INK = readFileSync(join(DIR, 'ink/m02_phone_ghost.ink'), 'utf8');
const COMPILED = readFileSync(join(DIR, 'ink/m02_phone_ghost.json'), 'utf8').replace(/^﻿/, '');
const wc = s => s.trim().split(/\s+/).filter(t => /[A-Za-z0-9]/.test(t)).length;

function run(knot, vars = {}, { picks = [] } = {}) {
    const s = new inkjs.Story(COMPILED);
    s.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = []; const tags = [];
    const pump = () => { while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); tags.push(...s.currentTags); } };
    pump();
    for (const p of picks) {
        const i = s.currentChoices.findIndex(c => (typeof p === 'number' ? false : c.text.includes(p)));
        assert.ok(i >= 0, `no choice containing "${p}" in ${s.currentChoices.map(c => c.text)}`);
        s.ChooseChoiceIndex(i); pump();
    }
    return { s, text: lines.join('\n'), tags, choices: s.currentChoices.map(c => c.text) };
}

test('1: the ink holds the aim lines and the new variable', () => {
    for (const frag of ['I start on the wards', 'Thirty-one hospitals', 'every board on my list', 'I publish the payment myself',
        "I haven't touched her yet", 'Nobody sent for you then', 'VAR bed2_pump_hijacked = false'])
        assert.ok(INK.includes(frag), `missing: ${frag}`);
});

test('2: no stale or off-aim phrasing remains in the ink', () => {
    const banned = /47 operations|46 paid|three hospitals|forty other boards|triple|conference room|press terminal|key material|escrow set|in March|since March|since Tuesday|my backdoor|I wrote my own build|the long way|Ghost protocol|the trial|in the dock|rang SAFETYNET|called SAFETYNET|public ledger|Nine people|I know whose|I know which|Sit with that|You get a person|what sort of person|most to pay/i;
    const hits = INK.split('\n').filter(l => !l.trim().startsWith('//') && banned.test(l));
    assert.deepEqual(hits, []);
});

test('3: every spoken Ghost line is 25 words or fewer', () => {
    const skip = /^(Narrator:|You:|VAR\b|EXTERNAL\b|~|#|>|\{|\}|-|=|\[|\*|\+|<)/;
    const spoken = INK.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//') && !skip.test(l))
        .map(l => l.replace(/\s*#delivery:.*$/, '').replace(/\s*#.*$/, ''));
    assert.ok(spoken.length > 100, 'found the spoken lines');
    const long = spoken.filter(l => wc(l) > 25);
    assert.deepEqual(long, []);
    // the lines indented inside the G-11 and G-89 branches are counted by the same filter
    assert.ok(spoken.some(l => /^I reached her pump tonight/.test(l)));
    assert.ok(spoken.some(l => /^Or they don't pay, and I go on\./.test(l)));
});

test('4: the fifteen timed texts are short, current and on the aim', () => {
    const npcs = findAll(SC.rooms, n => n.id === 'ghost' && n.eventMappings);
    assert.ok(npcs.length >= 1, 'found the Ghost NPC');
    const texts = npcs[0].eventMappings.filter(m => m.sendTimedMessage).map(m => m.sendTimedMessage.message);
    assert.equal(texts.length, 21); // 15 plus the two S2-10 flag-4 texts, the S10 deal-then-paid text, the S11 deal-accepted strike text, the R4 m4 paid-route text and the phone B3 cracker text
    for (const t of texts) {
        assert.ok(wc(t) <= 25, t);
        assert.doesNotMatch(t, /physical keys|Clever|Nobody will follow|Interesting choice|reach the bedside too|whatever your manual restore/);
    }
    assert.ok(texts.includes('You found the offline keys. Hours to the wards with those. Thirty minutes if they pay me.'));
    assert.ok(texts.some(t => t.endsWith('and the one after.')));
    assert.ok(texts.some(t => /said yes to my keys, then paid me anyway/.test(t)));
    assert.ok(texts.some(t => /You said yes to my keys\. Saying yes isn't using them\. One pump on Ward 3/.test(t)));
});

test('5: G-89 branches on bed2_pump_hijacked', () => {
    for (const [hij, has, not] of [[false, "I haven't touched her yet", 'I reached her pump'], [true, 'I reached her pump', "I haven't touched her yet"]]) {
        const out = runThreat(hij);
        assert.ok(out.includes(has), `hijacked=${hij}: ${out}`);
        assert.ok(!out.includes(not), `hijacked=${hij} must not say ${not}`);
    }
});
function runThreat(hij) {
    // Walk every choice of player_threatens until the line appears, so the test does not depend on choice wording.
    const s = new inkjs.Story(COMPILED); s.allowExternalFunctionFallbacks = true;
    s.variablesState.bed2_pump_hijacked = hij;
    s.ChoosePathString('player_threatens');
    let out = '';
    for (let i = 0; i < 20; i++) {
        while (s.canContinue) out += s.Continue() + '\n';
        if (!s.currentChoices.length) break;
        s.ChooseChoiceIndex(0);
    }
    return out;
}

test('6: G-11 three-way branch in ransom_demand', () => {
    const none = run('ransom_demand', {}).text;
    assert.ok(none.includes('I start on the wards'));
    const hij = run('ransom_demand', { bed2_pump_hijacked: true }).text;
    assert.ok(hij.includes('and I go on.'));
    assert.ok(!hij.includes('I start on the wards'));
    const cut = run('ransom_demand', { bed2_pump_hijacked: true, ghost_clinical_cut: true }).text;
    assert.ok(cut.includes('run on paper for eight more hours'));
    assert.ok(!cut.includes('I start on the wards') && !cut.includes('and I go on.'));
});

test('7: ransom_refused_response with the lead cut names the cut and not the ward', () => {
    const s = new inkjs.Story(COMPILED); s.allowExternalFunctionFallbacks = true;
    s.variablesState.ghost_clinical_cut = true;
    s.ChoosePathString('ransom_refused_response');
    let out = '';
    for (let i = 0; i < 40; i++) {
        while (s.canContinue) out += s.Continue() + '\n';
        if (!s.currentChoices.length) break;
        s.ChooseChoiceIndex(0);
    }
    assert.ok(out.includes('You cut me out of the ward devices'));
    assert.ok(!out.includes('and the ward.'));
});

test('8: start after the decision opens the post-decision call and leaves ghost_contacted_player alone', () => {
    const after = run('start', { ransom_decision_made: true, paid_ransom: true });
    assert.ok(after.text.includes('I publish the payment myself'));
    assert.ok(!after.text.includes('You found it at last') && !after.text.includes("Or they don't pay"));
    assert.equal(after.s.variablesState.ghost_contacted_player, false);
    assert.ok(!after.tags.some(t => /set_global:ghost_contacted_player/.test(t)));
    const first = run('start', { ransom_decision_made: false });
    assert.ok(/You found it/.test(first.text));
    assert.ok(!first.text.includes('I publish the payment myself'));
});

test('9: ghost_states_terms makes the offer before the choices', () => {
    const o = run('ghost_states_terms');
    assert.equal(o.s.variablesState.ghost_offer_made, true);
    assert.ok(o.tags.includes('set_global:ghost_offer_made:true'), o.tags.join(','));
    assert.ok(o.choices.length >= 2);
});

test('10: M1 lead pulled with no strike falls to the start-on-the-wards line', () => {
    const t = run('ransom_demand', { ghost_clinical_cut: true, bed2_pump_hijacked: false }).text;
    assert.ok(t.includes('I start on the wards'), t);
    assert.ok(!t.includes('what happened to one patient') && !t.includes('what I did to one patient'));
});

test('11: M2 a first call reopened after the decision lands in the post-decision call', () => {
    for (const knot of ['ransom_demand', 'player_threatens']) {
        for (const vars of [{ ransom_decision_made: true, paid_ransom: true }, { ransom_decision_made: true }]) {
            const o = run(knot, vars);
            assert.ok(!o.text.includes("Or they don't pay") && !o.text.includes("I haven't touched her yet"), `${knot}: ${o.text}`);
            assert.ok(o.text.length > 0);
        }
    }
    const paid = run('ghost_philosophy', { ransom_decision_made: true, paid_ransom: true }, { picks: ['Nobody elected you'] });
    assert.ok(paid.text.includes('I publish the payment myself'), paid.text);
    assert.ok(!paid.text.includes("Or they don't pay"));
    const paid2 = run('ghost_philosophy', { ransom_decision_made: true, paid_ransom: true }, { picks: ['decided all this'] });
    assert.ok(paid2.text.includes('I publish the payment myself') && !paid2.text.includes("Or they don't pay"));
    // the guard is a plain divert in ink source
    assert.match(INK, /=== ransom_demand ===\n\{ransom_decision_made:\n\s+-> post_decision_contact\n\}/);
    assert.match(INK, /=== player_threatens ===\n\{ransom_decision_made:\n\s+-> post_decision_contact\n\}/);
    assert.match(INK, /=== ghost_introduction ===\n\{ransom_decision_made:\n\s+-> post_decision_contact\n\}/);
});

test('12: m2 the ECMO choice is not offered once Mrs Hargreaves has died', () => {
    const alive = run('start', { ghost_contacted_player: false });
    assert.ok(alive.choices.some(c => c.includes('ECMO')), alive.choices.join('|'));
    const dead = run('start', { patient_bed2_deceased: true });
    assert.ok(!dead.choices.some(c => c.includes('ECMO')), dead.choices.join('|'));
    assert.equal(dead.choices.length, 2 + 1);  // the two voiced replies and "I've heard enough of this."
});

test('13: m5 "You\'ve had my voice all night" only when the player has heard Ghost', () => {
    const heard = run('on_recovery_console', { ghost_contacted_player: true }).text;
    assert.ok(heard.includes("You've had my voice all night. For this, you can see me."));
    const unheard = run('on_recovery_console', {}).text;
    assert.ok(!unheard.includes('had my voice all night'));
    assert.ok(unheard.includes('For this, you can see me.'));
});

test('14: A56 the strike line says what Ghost did, not what the player saw', () => {
    const t = run('ransom_demand', { ghost_clinical_cut: true, bed2_pump_hijacked: true }).text;
    assert.ok(t.includes('You know what I did to one patient tonight.'), t);
    assert.ok(!t.includes('You saw'), t);
});

test('15: A57 the first call and the threat reply each offer a quick way out', () => {
    for (const [knot, picks] of [['start', []], ['player_threatens', []]]) {
        const o = run(knot, { ghost_contacted_player: false }, { picks });
        const i = o.choices.findIndex(c => c.includes("I've heard enough of this."));
        assert.ok(i >= 0, `${knot}: ${o.choices.join('|')}`);
        o.s.ChooseChoiceIndex(i);
        const lines = []; while (o.s.canContinue) { lines.push(o.s.Continue().trim()); }
        assert.ok(lines.join(' ').includes("I'm the one part of this hospital that's still up."), lines.join('|'));
        assert.equal(o.s.currentChoices.length, 0);
    }
});

test('16: A58 Ghost names the way-back-in price before the keys choice', () => {
    const o = run('ghost_states_terms');
    assert.ok(o.text.includes('The keys are mine, so I keep a way back into your network.'), o.text);
    assert.ok(wc('The keys are mine, so I keep a way back into your network. I\'d rather you heard that from me.') <= 25);
    assert.ok(o.choices.some(c => c.includes('I accept')));
    assert.ok(o.text.indexOf('way back into your network') > o.text.indexOf("That's the price."));
});
