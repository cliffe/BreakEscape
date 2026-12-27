// MCI slice F2 (Menon and Oduya): parity with the F1 pair, the push mechanic on the compiled inks, and the H7 to H10 grants.
// Run with: bin/test-js test/js/lodge-mci-f2.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
// As the engine does before the first line: stances known (inks with no dealt claim do not declare the VAR).
function dealt(story) {
    if (story.variablesState.GlobalVariableExistsWithName('hearsay_dealt')) story.variablesState.hearsay_dealt = true;
    return story;
}
const DONE = ['menon', 'oduya'];
const FRIEND = { menon: 'oduya', oduya: 'menon' };
const src = (s) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.ink`), 'utf8');
const sc = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const HS = { menon: ['lodge_hs_menon_wrona_flask', 'lodge_hs_menon_wrona_vestry'], oduya: ['lodge_hs_oduya_hargreaves_codex', 'lodge_hs_oduya_hargreaves_deepone'] };
const SHOW_CELL = { menon: 'lodge_menon_online', oduya: 'lodge_oduya_online' };

function load(s) { return dealt(new inkjs.Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8'))); }
function run(story, knot, choose) {
    story.ChoosePathString(knot);
    let text = '';
    for (let i = 0; i < 6; i++) {
        while (story.canContinue) text += story.Continue();
        if (!story.currentChoices.length) break;
        const idx = choose ? story.currentChoices.findIndex((c) => c.text.includes(choose)) : -1;
        if (idx < 0) break;
        story.ChooseChoiceIndex(idx);
        choose = null;
    }
    return { text, v: (k) => story.variablesState[k], choices: story.currentChoices.map((c) => c.text) };
}
function play(s, knot, vars = {}, choose = null) {
    const story = load(s);
    story.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    return run(story, knot, choose);
}
// Reproduces the live binding: the influence variable changes at once, mid-story.
function playBound(s, knot, vars = {}, choose = null) {
    const story = load(s);
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    let text = '';
    const calls = [];
    story.BindExternalFunction('se_influence', (delta, reason) => {
        story.variablesState[`ded_l_${s}_influence`] += delta;
        calls.push({ delta, reason, textBefore: text, refusedThen: story.variablesState[`ded_l_${s}_show_refused`] || story.variablesState[`ded_l_${s}_gossip_refused`] });
        return 0;
    });
    story.ChoosePathString(knot);
    for (let i = 0; i < 6; i++) {
        while (story.canContinue) text += story.Continue();
        if (!story.currentChoices.length) break;
        const idx = choose ? story.currentChoices.findIndex((c) => c.text.includes(choose)) : -1;
        if (idx < 0) break;
        story.ChooseChoiceIndex(idx);
        choose = null;
    }
    return { text, calls, v: (k) => story.variablesState[k] };
}

test('parity: Menon and Oduya share the knot structure and mechanic lines with Quayle and Hargreaves, apart from names', () => {
    const knots = (s) => [...src(s).matchAll(/^=== (?:function )?(\w+)/gm)].map((m) => m[1].replace(s, 'X')).filter((k) => /show|gossip|push|stage|odds|hub|start/.test(k) && !/show_refused|trick/.test(k)).sort();
    const ref = knots('quayle').filter((k) => !/lead|ask_|says/.test(k));
    for (const s of [...DONE, 'hargreaves']) assert.deepEqual(knots(s).filter((k) => !/lead|ask_|says/.test(k)), ref, s);
    // oduya_forum_followup is hers alone: the forum aside, with its own hearsay note
    const norm = (id) => src(id).replace(/^=== (?:\w+_trick\w*|oduya_forum_followup) ===\n[\s\S]*?(?=^===)/gm, '').replace(/^- lodge_menon_warned_kwame[\s\S]*?(?=^- ded_l_menon_cold:)/m, '').split(/\r?\n/).filter((l) => /se_influence\(|push_odds|lodge_nar_|lodge_push_/.test(l)).map((l) => l.replace(new RegExp(id, 'g'), 'X').trim()).filter((l) => !/^VAR /.test(l) && !/_trick/.test(l));
    for (const s of DONE) assert.deepEqual(norm(s), norm('quayle'), s);
    for (const s of DONE) {
        const t = src(s);
        assert.match(t, /EXTERNAL se_influence/);
        assert.match(t, /Not yet\./); assert.match(t, /Ask anyway \(risk: refused for the night, and trust drops\)\./);
    }
});

test('rolls are rendered once at creation, one per request, for all four push suspects', () => {
    assert.match(sc, /push_reqs = \{[^}]*"menon" => %w\[show gossip\][^}]*"oduya" => %w\[show gossip trick\]/);
    assert.match(sc, /push_values = push_reqs\.flat_map[^\n]*Kernel\.rand\(100\) \+ 1/);
    for (const s of DONE) for (const k of ['show', 'gossip']) assert.ok(src(s).includes(`lodge_push_${s}_${k}`), `${s} ${k}: ink reads the roll`);
});

test('a below-threshold push can grant, and a losing roll refuses and closes the request', () => {
    for (const s of DONE) {
        const win = play(s, `${s}_show`, { [`lodge_push_${s}_show`]: 1, [`ded_l_${s}_influence`]: 0 }, 'Ask anyway');
        assert.equal(win.v(`se_intel_lodge_${s}_online`), true, `${s}: granted`);
        assert.equal(win.v(`ded_l_${s}_show_refused`), false);
        for (const k of ['show', 'gossip']) {
            const lose = play(s, `${s}_${k}`, { [`lodge_push_${s}_${k}`]: 100, [`ded_l_${s}_influence`]: 0 }, 'Ask anyway');
            assert.equal(lose.v(`ded_l_${s}_${k}_refused`), true, `${s} ${k}`);
        }
        assert.equal(play(s, `${s}_show`, { [`lodge_push_${s}_show`]: 100, [`ded_l_${s}_influence`]: 0 }, 'Ask anyway').v(`se_intel_lodge_${s}_online`), false);
    }
});

test('odds by gap: 75 up to a gap of 5, 50 up to 15, 25 above', () => {
    for (const s of DONE) {
        const win = (roll, infl) => play(s, `${s}_show`, { [`lodge_push_${s}_show`]: roll, [`ded_l_${s}_influence`]: infl }, 'Ask anyway').v(`se_intel_lodge_${s}_online`) === true;
        assert.ok(win(75, 0) && !win(76, 0), `${s}: gap 5 is 75`);
        assert.ok(win(50, -5) && !win(51, -5), `${s}: gap 10 is 50`);
        assert.ok(win(25, -20) && !win(26, -20), `${s}: gap 25 is 25`);
    }
});

test('at or above the price the request is free: show-me at +5, gossip at +10, no push', () => {
    for (const s of DONE) {
        assert.equal(play(s, `${s}_show`, { [`ded_l_${s}_influence`]: 5 }).v(`se_intel_lodge_${s}_online`), true, s);
        const lowG = play(s, `${s}_gossip`, { [`ded_l_${s}_influence`]: 9 });
        assert.deepEqual(HS[s].map((id) => lowG.v(`se_intel_${id}`)), [false, false], `${s}: gossip priced at 10`);
        assert.ok(lowG.choices.some((c) => c.includes('Ask anyway')), `${s}: push offered`);
        const g = play(s, `${s}_gossip`, { [`ded_l_${s}_influence`]: 10 });
        assert.deepEqual(HS[s].map((id) => g.v(`se_intel_${id}`)), [true, true], s);
    }
});

test('gossip grants hearsay only, both items together, with the narrator caveat every time; no old online cell', () => {
    for (const s of DONE) {
        const r = play(s, `${s}_gossip`, { [`ded_l_${s}_influence`]: 10 });
        for (const id of HS[s]) assert.equal(r.v(`se_intel_${id}`), true, id);
        assert.ok(/Hearsay\. Noted, unconfirmed\./.test(r.text), `${s}: caveat`);
        const again = play(s, `${s}_gossip`, { [`ded_l_${s}_influence`]: 10, lodge_nar_hs_heard: true });
        assert.ok(/Hearsay\. Noted/.test(again.text), `${s}: caveat every time`);
        const tags = [...src(s).replace(/\/\/.*$/gm, '').matchAll(/#grant_fact:(\w+)/g)].map((m) => m[1]);
        assert.ok(!tags.some((t) => /^lodge_(menon|oduya)_online$/.test(t) && t !== SHOW_CELL[s]), s);
    }
});

test('the lies are flat, with no giveaway: no hedge on the true line, no "but I may be wrong", no tell on the lie', () => {
    const lines = (s) => src(s).split(/\r?\n/).filter((l) => /#grant_fact:lodge_hs_/.test(l));
    // Dealt: each card has a mark line then a clean line, chosen per game whatever the truth, so neither stance is a tell.
    const [flaskMark, flaskClean, vestry, vestryClean, ...rest] = lines('menon');
    assert.ok(vestryClean && !rest.length, 'two cards, two stances each');
    for (const flask of [flaskMark, flaskClean]) assert.ok(!/\b(I think|probably|I believe|apparently|might|maybe)\b/i.test(flask), 'H7 flat');
    assert.ok(/dark coat/i.test(vestry) && /can't swear to more/.test(vestry), 'H8 carries its honest reason (R1: neutral, no coat match)');
    // Oduya: the dealt claim (H10) on its own, one line per stance; the fixed Codex entry (H9, d74679e7e9) is one line.
    const deepone = lines('oduya').filter((l) => /#grant_fact:lodge_hs_oduya_hargreaves_deepone\b/.test(l));
    assert.equal(deepone.length, 2, 'Oduya still gives the one dealt hearsay claim, one line per stance');
    for (const l of deepone) assert.ok(!/\b(lie|lying|untrue|not sure|may be wrong|mistaken)\b/i.test(l), 'H10 no tell');
    const codex = lines('oduya').filter((l) => /#grant_fact:lodge_hs_oduya_hargreaves_codex\b/.test(l));
    assert.equal(codex.length, 1, 'the fixed Codex entry is one line');
    assert.ok(!/\b(lie|lying|untrue|not sure|may be wrong|mistaken)\b/i.test(codex[0]), 'H9 no tell');
    assert.equal(lines('oduya').length, deepone.length + codex.length, 'no other hearsay line for Oduya');
});

test('the Cold greeting closes show-me, gossip and ask-about; a Cold NPC offers no push', () => {
    const LABELS = {
        menon: { show: 'Can I see how the forum works behind the scenes?', gossip: 'Who here likes a drink on the quiet?', ask: 'What do you make of the other members?' },
        oduya: { show: 'Do you sell through the forum?', gossip: 'Anyone here dealing in rare books?', ask: 'What do you make of the other members?' },
    };
    for (const s of DONE) {
        const open = play(s, 'hub', { [`ded_l_${s}_questions`]: 1, [`ded_l_${s}_influence`]: 0 });
        for (const [k, label] of Object.entries(LABELS[s])) assert.ok(open.choices.includes(label), `${s}: ${k} offered at neutral: ${open.choices}`);
        const r = play(s, 'hub', { [`ded_l_${s}_questions`]: 1, [`ded_l_${s}_influence`]: -45, [`ded_l_${s}_cold`]: true, [`ded_l_${s}_wary`]: true });
        for (const [k, label] of Object.entries(LABELS[s])) assert.ok(!r.choices.includes(label), `${s}: ${k} closed when Cold: ${r.choices}`);
    }
});

test('B1: with a binding that writes the story variable, a failed push from 0 is Cool, not Cold, and costs 20 once', () => {
    for (const s of DONE) for (const k of ['show', 'gossip']) {
        const r = playBound(s, `${s}_${k}`, { [`lodge_push_${s}_${k}`]: 100, [`ded_l_${s}_influence`]: 0 }, 'Ask anyway');
        assert.equal(r.v(`ded_l_${s}_influence`), -20, `${s} ${k}: one cost`);
        assert.equal(r.v(`${s}_went_cold`), false, `${s} ${k}: not went_cold`);
        assert.equal(r.v('lodge_nar_cold'), false, `${s} ${k}: Cold beat unspent`);
        assert.equal(r.v('lodge_nar_cool'), true, `${s} ${k}: Cool beat played`);
        assert.ok(r.text.includes("You'd pushed too hard"), `${s} ${k}: Cool line`);
        assert.ok(!r.text.includes('They had stopped helping you'), `${s} ${k}: no Cold line`);
    }
});

test('B1: a granted push from 0 leaves Friendly (-10): no Cool line, and the cost note reads after the information', () => {
    for (const s of DONE) for (const k of ['show', 'gossip']) {
        const r = playBound(s, `${s}_${k}`, { [`lodge_push_${s}_${k}`]: 1, [`ded_l_${s}_influence`]: 0 }, 'Ask anyway');
        assert.equal(r.v(`ded_l_${s}_influence`), -10, `${s} ${k}`);
        assert.equal(r.v('lodge_nar_cool'), false, `${s} ${k}: no Cool beat`);
        const note = r.text.indexOf('It worked, but it cost you');
        assert.ok(note > 0, `${s} ${k}: cost note`);
        const grant = r.text.search(/tilts the laptop|turns her phone|keeps a flask|photocopied leaf|Tomasz keeps|That girl|had his bag open/);
        assert.ok(grant >= 0 && grant < note, `${s} ${k}: information first`);
    }
});

// PUSH-COLD flipped the granted branch: the -10 now lands after the grant line (its #grant_fact claim goes out before a
// Cold the cost may bring, which the server would otherwise use to refuse the clue), and still before the cost note.
test('B2: a refusal costs before its line; a granted push costs after the information and before the cost note', () => {
    const OUT = { menon: { fail: 'No. And please', ok: 'Oh, fine' }, oduya: { fail: 'No. And I', ok: 'Oh, very well' } };
    for (const s of DONE) for (const k of ['show', 'gossip']) {
        const f = playBound(s, `${s}_${k}`, { [`lodge_push_${s}_${k}`]: 100, [`ded_l_${s}_influence`]: 0 }, 'Ask anyway');
        assert.equal(f.calls.length, 1, `${s} ${k}: one cost call`);
        assert.ok(!f.calls[0].textBefore.includes(OUT[s].fail), `${s} ${k}: cost before the refusal line`);
        assert.equal(f.calls[0].refusedThen, true, `${s} ${k}: _refused written before the cost`);
        const g = playBound(s, `${s}_${k}`, { [`lodge_push_${s}_${k}`]: 1, [`ded_l_${s}_influence`]: 0 }, 'Ask anyway');
        const c = g.calls.find((x) => x.reason === 'push_granted');
        assert.ok(c, `${s} ${k}: charged`);
        const okAt = c.textBefore.indexOf(OUT[s].ok);
        assert.ok(okAt >= 0 && c.textBefore.trim().length > okAt + OUT[s].ok.length + 20, `${s} ${k}: cost after the grant line and the information`);
        assert.ok(!c.textBefore.includes('It worked, but it cost you'), `${s} ${k}: cost before the cost note`);
        assert.equal(g.calls.length, 1, `${s} ${k}: granted costs once`);
    }
});

test('M1: the Cool greeting is neutral once a push loss set a refusal flag (any influence), and the catch line plays when none is set', () => {
    const CATCH = { menon: /counted my cables/, oduya: /watch my stock/ };
    for (const s of DONE) {
        const common = { [`ded_l_${s}_wary`]: true, [`${s}_cool_noted`]: true };
        for (const flag of ['show_refused', 'gossip_refused']) for (const infl of [-15, -20, -25]) {
            const r = play(s, 'hub', { ...common, [`ded_l_${s}_${flag}`]: true, [`ded_l_${s}_influence`]: infl });
            assert.ok(!CATCH[s].test(r.text), `${s} ${flag} at ${infl}: no catch line: ${r.text}`);
            assert.ok(/quick/i.test(r.text), `${s} ${flag} at ${infl}: ${r.text}`);
        }
        const cascade = play(s, 'hub', { ...common, [`ded_l_${s}_cascade_heard`]: true, [`${s}_cascade_noted`]: true, [`ded_l_${s}_influence`]: -20 });
        assert.ok(!CATCH[s].test(cascade.text) && /quick/i.test(cascade.text), `${s}: neutral line after a friend's cascade: ${cascade.text}`);
        for (const infl of [-15, -20]) assert.ok(CATCH[s].test(play(s, 'hub', { ...common, [`ded_l_${s}_caught_n`]: 1, [`ded_l_${s}_influence`]: infl }).text), `${s}: catch line after a counted catch at ${infl}`);
        assert.ok(!CATCH[s].test(play(s, 'hub', { ...common, [`ded_l_${s}_influence`]: -20 }).text), `${s}: no counted catch, no catch line (MCI G)`);
        for (const infl of [0, 40]) assert.ok(!CATCH[s].test(play(s, 'hub', { ...common, [`ded_l_${s}_caught_n`]: 1, [`ded_l_${s}_influence`]: infl }).text), `${s}: a stale wary flag at ${infl} shows no Cool greeting (MCI G)`);
    }
});

test('a push owed from an interrupted grant is cleared at the top of hub, so no stale cost note replays', () => {
    for (const s of DONE) {
        const r = play(s, 'hub', { [`${s}_push_owed`]: true, [`${s}_push_new`]: -10 });
        assert.equal(r.v(`${s}_push_owed`), false, s);
        assert.ok(!/It worked, but it cost you/.test(r.text), s);
    }
});

test('cascade: a first meeting after the friend burned you plays the intro, then the cascade greeting, once', () => {
    const NAME = { menon: 'Delphine', oduya: 'Ravi' };
    for (const s of DONE) {
        // Both first meetings stop at the reply to the favour ("Yes, I'll trace them for you." / "Yes, I'll get it.")
        const r = play(s, 'start', { [`ded_l_${s}_cascade_heard`]: true }, s === 'oduya' ? "Yes, I'll trace" : "Yes, I'll get it");
        assert.ok(new RegExp(`${NAME[s]} told me about you`).test(r.text), `${s}: ${r.text}`);
        assert.ok(r.text.indexOf('told me about you') > r.text.search(/Hi! Ravi|Good evening|Delphine Oduya:/), `${s}: intro first`);
        assert.equal(r.v(`${s}_cascade_noted`), true, s);
        const again = play(s, 'start', { [`${s}_met`]: true, [`ded_l_${s}_cascade_heard`]: true, [`${s}_cascade_noted`]: true });
        assert.ok(!/told me about you/.test(again.text), `${s}: once only`);
    }
});

test('the Burned greeting is final and says so in plain words', () => {
    for (const s of DONE) {
        const r = play(s, 'hub', { [`ded_l_${s}_burned`]: true, [`ded_l_${s}_influence`]: -70 });
        assert.ok(/nothing to say to you|nothing more to say/i.test(r.text), `${s}: ${r.text}`);
    }
});

test('the friend pairing is wired both ways in the scenario, and Burned cascades', () => {
    for (const s of DONE) {
        const block = sc.match(new RegExp(`"global": "ded_l_${s}_influence"[^}]*\\},\\s*"friend": "(ded_l_\\w+)",[\\s\\S]*?"syncedVars": \\[([^\\]]*)\\]`));
        assert.ok(block, `${s}: se_npcs entry`);
        assert.equal(block[1], `ded_l_${FRIEND[s]}`, `${s}: friend`);
        assert.ok(/"id": "burned"[^\n]*"type": "cascade"/.test(block[0]), `${s}: Burned cascades to the friend`);
        assert.ok(block[2].includes(`"ded_l_${s}_cascade_heard"`), `${s}: cascade_heard is synced`);
        assert.ok(!/"id": "(wary|cold)"[^\n]*"type": "cascade"/.test(block[0]), `${s}: only Burned cascades`);
    }
});

test('thaw triggers exist for both suspects (lure and thaw, cool and cold) and the _cool ones check _wary', () => {
    for (const s of DONE) {
        for (let n = 1; n <= 4; n++) {
            assert.ok(sc.includes(`"id": "t_lodge_lure_${s}_${n}"`), `${s} lure ${n}`);
            for (const st of ['cool', 'cold']) assert.ok(sc.includes(`"id": "t_lodge_thaw_${s}_${n}_${st}"`), `${s} thaw ${n} ${st}`);
        }
        const conds = [...sc.matchAll(new RegExp(`"id": "t_lodge_thaw_${s}_\\d_cool"[^\\n]*\\n[^\\n]*\\n\\s*"condition": "([^"]*)"`, 'g'))];
        assert.equal(conds.length, 4, s);
        assert.ok(!new RegExp(`"global": "ded_l_${s}_wary"[^}]*clearOnRearm`).test(sc), `${s}: wary band has no clearOnRearm (a catch mapping sets it directly)`);
        const thaws = [...sc.matchAll(new RegExp(`"id": "t_lodge_thaw_${s}_\\d_cool"[\\s\\S]*?"actions": (\\[[^\\n]*\\])`, 'g'))];
        assert.equal(thaws.length, 4, s);
        for (const m of thaws) assert.ok(m[1].includes(`"key": "ded_l_${s}_wary", "value": false`), `${s}: thaw clears wary explicitly: ${m[1]}`);
        for (const m of conds) assert.ok(m[1].includes(`ded_l_${s}_wary === true`), `${s}: ${m[1]}`);
    }
});

// PQ 7e: the dealt case keeps show-me NPC routes on two bag cells (Quayle and Hargreaves). Menon's and Oduya's show-me and
// gossip routes are gone from the data; the old online cells (lodge_<s>_online) are the dealt O cells, reached by objects.
// Signature slice 2 gave Menon one NPC route (the batteries favour, on his B cell). Signature slice 6 gave Oduya one (the buyer pretext, on her O cell).
test('the show-me routes close when the NPC is Cold or has refused; Oduya only the buyer-pretext one and Menon only the batteries-favour one', () => {
    const J = JSON.parse(spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: sc, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 }).stdout);
    const facts = J.social.intelFacts;
    const npcRoutes = (who) => Object.entries(facts).flatMap(([id, f]) => ((f.deduction && f.deduction.routes) || []).filter((r) => r.via === 'npc' && r.id === `ded_l_${who}`).map((r) => ({ cell: id, ...r })));
    // Oduya has one, on her O cell (signature slice 6, the buyer pretext): closed by Cold or a failed try, and it stays open past a won one. Menon has one, added by signature slice 2 (the batteries favour): the B cell only, closed by Cold or Burned.
    const od = npcRoutes('oduya');
    assert.equal(od.length, 1, 'oduya: exactly one NPC route');
    assert.equal(od[0].cell, 'lodge_oduya_o', 'oduya: on the O cell');
    assert.deepEqual(od[0].closedBy, ['ded_l_oduya_cold', 'oduya_trick_done', 'pq_ded_l_oduya_revealed', 'pq_ded_l_oduya_wronged'], 'oduya: closedBy');
    const menon = npcRoutes('menon');
    assert.equal(menon.length, 1, 'menon: exactly one NPC route');
    assert.ok((facts.lodge_menon_b.deduction.routes || []).some((r) => r.via === 'npc' && r.id === 'ded_l_menon'), 'menon: on the B cell');
    assert.deepEqual(menon[0].closedBy, ['ded_l_menon_cold', 'ded_l_menon_burned', 'pq_ded_l_menon_beaten', 'pq_ded_l_menon_wronged'], 'menon: closedBy');
    for (const s of ['quayle', 'hargreaves']) {
        const rs = npcRoutes(s);
        assert.equal(rs.length, 2, `${s}: the show-me route (the bag cell) and the signature-trick route (the W cell)`);
        const show = rs.find((x) => x.cell === `lodge_${s}_b`), trick = rs.find((x) => x.cell === `lodge_${s}_w`);
        assert.ok(show && trick, `${s}: the show-me route is on the B cell and the trick route on the W cell`);
        // each route also closes once the other option has been taken (success or failure), so the two are exclusive
        assert.deepEqual(show.closedBy, [`ded_l_${s}_cold`, `ded_l_${s}_show_refused`, `${s}_trick_done`, `${s}_trick_won`], `${s}: show-me closedBy`);
        assert.deepEqual(trick.closedBy, [`ded_l_${s}_cold`, `${s}_trick_done`, `${s}_show_won`, `ded_l_${s}_show_refused`], `${s}: trick closedBy`);
    }
    for (const id of ['lodge_wrona_have_2', 'lodge_hargreaves_have_1']) assert.equal(facts[id], undefined, `${id} is gone`);
});

test('F1 pair: Oduya has no show-me route on a cell; her hearsay cards are dealt on her O and M cells', () => {
    const J = JSON.parse(spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: sc, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 }).stdout);
    const cards = J.social.deduction.roleSets.hearsay.filter((c) => c.dealFrom.subject === 'ded_l_oduya');
    assert.deepEqual(cards.map((c) => c.dealFrom.slot).sort(), ['M', 'O']);
    // The O cell is reached by the trace printout (a trigger) and, since signature slice 6, by the buyer pretext; never by show-me.
    const oRoutes = J.social.intelFacts.lodge_oduya_o.deduction.routes;
    assert.ok(oRoutes.some((r) => r.via === 'trigger' && r.id === 't_lodge_pq_oduya_o'), 'the trace printout route stays');
    assert.equal(oRoutes.filter((r) => r.via === 'npc' && r.id === 'ded_l_oduya').length, 1, 'one talk route of her own: the buyer pretext');
    assert.deepEqual(oRoutes.filter((r) => r.via === 'npc' && r.id !== 'ded_l_oduya').map((r) => r.id), ['ded_l_steward'], "Gwen's claim ticket is the one other talk route");
});

// ---- MCI F2 minors: lure, Cold thaw, T805 wary ownership, the phone tap ------------------------------------

const trig = (id) => {
    const i = sc.indexOf(`"id": "${id}"`);
    assert.ok(i > 0, id);
    const end = sc.indexOf('\n    },', i);
    return sc.slice(i, end);
};

test('lure: an item dropped on the floor lures its owner only while Cool or Cold, not burned, not already thawed; it records the item id', () => {
    for (const s of DONE) for (let n = 1; n <= 4; n++) {
        const x = trig(`t_lodge_lure_${s}_${n}`);
        assert.ok(x.includes(`"on": "item_dropped:lodge_lv_${s}_${n}"`), `${s} ${n}: event`);
        assert.ok(x.includes('"where": { "into": { "present": false } }'), `${s} ${n}: only onto the floor`);
        assert.ok(x.includes(`globalVars.ded_l_${s}_influence <= -20`), `${s} ${n}: Cool or worse`);
        assert.ok(x.includes(`globalVars.ded_l_${s}_burned !== true`) && x.includes(`globalVars.ded_l_${s}_recovered !== true`), `${s} ${n}: not burned or thawed`);
        assert.ok(x.includes(`"key": "ded_l_${s}_lure", "value": "lodge_lv_${s}_${n}"`), `${s} ${n}: records the item id`);
        const thaw = trig(`t_lodge_thaw_${s}_${n}_cool`);
        assert.ok(thaw.includes(`"on": "npc_picked_up:lodge_lv_${s}_${n}"`) && thaw.includes(`ded_l_${s}_lure === 'lodge_lv_${s}_${n}'`), `${s} ${n}: only that item thaws`);
    }
});

test('Cold thaw: sets -20 for one stage, once, clears the lure and leaves wary alone (slice G owns that)', () => {
    for (const s of DONE) for (let n = 1; n <= 4; n++) {
        const x = trig(`t_lodge_thaw_${s}_${n}_cold`);
        assert.ok(x.includes(`globalVars.ded_l_${s}_cold === true`), `${s} ${n}: needs Cold`);
        assert.ok(x.includes(`"set": -20`) && x.includes('"oneStage": true') && x.includes(`"once": "ded_l_${s}_recovered"`), `${s} ${n}: one stage to -20, once`);
        assert.ok(x.includes(`"key": "ded_l_${s}_lure", "value": ""`), `${s} ${n}: lure cleared`);
        assert.ok(!x.includes(`ded_l_${s}_wary`), `${s} ${n}: wary untouched`);
    }
});

test('Cool thaw action order matches F1: influence, then lure cleared, then wary cleared', () => {
    for (const s of ['quayle', ...DONE]) {
        const x = trig(`t_lodge_thaw_${s}_1_cool`);
        const a = x.indexOf('"type": "influence"'), b = x.indexOf(`"key": "ded_l_${s}_lure"`), c = x.indexOf(`"key": "ded_l_${s}_wary"`);
        assert.ok(a > 0 && a < b && b < c, `${s}: ${x}`);
    }
});

test('T805: wary is not band-owned for Menon and Oduya, and every Cool thaw sets wary false', () => {
    for (const s of DONE) {
        const band = sc.match(new RegExp(`"global": "ded_l_${s}_wary", "value": true[^}]*}`));
        assert.ok(band && !band[0].includes('clearOnRearm'), `${s}: wary band effect must not own the flag`);
    }
    const thaws = [...sc.matchAll(/"id": "t_lodge_thaw_(menon|oduya)_\d_cool"[^\n]*\n[^\n]*\n[^\n]*\n\s*"actions": (\[[^\n]*\])/g)];
    assert.equal(thaws.length, 8);
    for (const m of thaws) assert.ok(m[2].includes(`"key": "ded_l_${m[1]}_wary", "value": false`), `${m[1]}: ${m[2]}`);
});

test('plan 4.4: tapping Oduya\'s phone only barks; it sets no wary, no influence', () => {
    const i = sc.indexOf('"bark": "That\'s my phone. Please leave it be."');
    assert.ok(i > 0, 'phone mapping');
    const start = sc.lastIndexOf('{', sc.lastIndexOf('"eventPattern"', i));
    const end = sc.indexOf('\n            }', i);
    const m = sc.slice(start, end);
    assert.ok(!/setGlobal|wary|influence/.test(m), m);
});

test('H10 printout: one reply points to Oduya\'s own stall, and never names DeepOne', () => {
    const m = sc.match(/"id": "lodge_item_40"[\s\S]*?"text": "([^"]*)"/);
    assert.ok(m, 'printout');
    assert.ok(/Oduya Books/.test(m[1]) && !/DeepOne/i.test(m[1]), m[1]);
});
