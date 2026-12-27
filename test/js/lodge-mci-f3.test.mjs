// MCI slice F3 (Wrona, Gwen, Siobhan, Kwame): the push mechanic on the compiled inks, H1 to H5, H11, H14 and H15, the
// thaw and filing triggers, and the routes that close. Run with: bin/test-js test/js/lodge-mci-f3.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
// As the engine does before the first line: stances known (inks with no dealt claim do not declare the VAR).
function dealt(story) {
    if (story.variablesState.GlobalVariableExistsWithName('hearsay_dealt')) story.variablesState.hearsay_dealt = true;
    return story;
}
const src = (s) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.ink`), 'utf8');
const sc = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');

// One entry per priced request. p is the ink's own variable prefix, g the global prefix (ded_l_<g>_*).
const REQ = [
    { s: 'wrona', p: 'wrona', g: 'wrona', k: 'show', knot: 'wrona_show', price: 5, roll: 'lodge_push_wrona_show', refused: 'ded_l_wrona_show_refused', got: 'se_intel_lodge_wrona_have_1', fail: 'No. And please', ok: 'Fine. Since you are so keen' },
    { s: 'wrona', p: 'wrona', g: 'wrona', k: 'gossip', knot: 'wrona_gossip', price: 10, roll: 'lodge_push_wrona_gossip', refused: 'ded_l_wrona_gossip_refused', got: 'se_intel_lodge_hs_wrona_quayle_own_name', fail: 'No. And please', ok: 'Fine. Since you are so keen' },
    { s: 'steward', p: 'gwen', g: 'steward', k: 'witness', knot: 'gwen_witness', price: 5, roll: 'lodge_push_steward_witness', refused: 'ded_l_steward_witness_refused', got: 'se_intel_lodge_hs_gwen_hargreaves_vestry', fail: 'No, love. I won', ok: 'Go on, then, love' },
    { s: 'secretary', p: 'siobhan', g: 'secretary', k: 'menon', knot: 'siobhan_menon', price: 5, roll: 'lodge_push_secretary_menon', refused: 'ded_l_secretary_menon_refused', got: 'se_intel_lodge_hs_siobhan_menon_deepone', fail: "No. That's the end", ok: 'All right. Just this once' },
    { s: 'secretary', p: 'siobhan', g: 'secretary', k: 'oduya', knot: 'siobhan_oduya', price: 5, roll: 'lodge_push_secretary_oduya', refused: 'ded_l_secretary_oduya_refused', got: 'se_intel_lodge_hs_siobhan_oduya_deepone', fail: "No. That's the end", ok: 'All right. Just this once' },
];
const NPCS = [
    { s: 'wrona', p: 'wrona', friend: 'Gwen', catch: /keep an eye on my bag/, toppic: ['Are those tattoos from your time at sea?', 'Did you get the "rite moved" email?'] },
    { s: 'steward', p: 'gwen', friend: 'Siobhan', sources: { ded_l_wrona_burned: 'Tomasz', ded_l_secretary_burned: 'Siobhan' }, catch: null, toppic: ['Did anyone slip out during the lecture?'] },
    { s: 'secretary', p: 'siobhan', friend: 'Gwen', catch: /habit of turning up/, toppic: ['Who moderates the forum?', 'Does anyone share the forum login?'] },
];

function load(s) { return dealt(new inkjs.Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8'))); }
function drive(story, knot, choose, text0 = { t: '' }) {
    story.ChoosePathString(knot);
    for (let i = 0; i < 6; i++) {
        while (story.canContinue) text0.t += story.Continue();
        if (!story.currentChoices.length) break;
        const idx = choose ? story.currentChoices.findIndex((c) => c.text.includes(choose)) : -1;
        if (idx < 0) break;
        story.ChooseChoiceIndex(idx);
        choose = null;
    }
    return text0.t;
}
function play(s, knot, vars = {}, choose = null) {
    const story = load(s);
    story.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    const text = drive(story, knot, choose);
    return { text, v: (k) => story.variablesState[k], choices: story.currentChoices.map((c) => c.text) };
}
// The live binding: the influence variable changes at once, mid-story.
function playBound(r, knot, vars = {}, choose = null) {
    const story = load(r.s);
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    const out = { t: '' };
    const calls = [];
    story.BindExternalFunction('se_influence', (delta, reason) => {
        story.variablesState[`ded_l_${r.g}_influence`] += delta;
        calls.push({ delta, reason, textBefore: out.t, refusedThen: story.variablesState[r.refused] });
        return 0;
    });
    drive(story, knot, choose, out);
    return { text: out.t, calls, v: (k) => story.variablesState[k] };
}
const infl = (r, n, extra = {}) => ({ [`ded_l_${r.g}_influence`]: n, ...extra });

test('rolls: the 13 show/gossip/witness rolls and the two trick rolls are rendered once at creation, one per request, and each ink reads its own', () => {
    assert.match(sc, /push_reqs = \{[^}]*"wrona" => %w\[show gossip trick\][^}]*"steward" => %w\[witness\][^}]*"secretary" => %w\[menon oduya trick\]/);
    assert.match(sc, /push_values = push_reqs\.flat_map[^\n]*Kernel\.rand\(100\) \+ 1/);
    const m = sc.match(/push_reqs = (\{[^\n]*\}) %>/)[1];
    assert.equal([...m.matchAll(/%w\[([^\]]*)\]/g)].reduce((n, x) => n + x[1].split(' ').length, 0), 18, 'thirteen rolls in all, plus the five signature-trick rolls');
    for (const r of REQ) assert.ok(src(r.s).includes(r.roll), `${r.roll}: ink reads the roll`);
});

test('a below-threshold push can grant, and a losing roll refuses and closes the request', () => {
    for (const r of REQ) {
        const win = play(r.s, r.knot, { [r.roll]: 1, ...infl(r, 0) }, 'Ask anyway');
        assert.equal(win.v(r.got), true, `${r.knot}: granted`);
        assert.equal(win.v(r.refused), false, `${r.knot}: not refused`);
        const lose = play(r.s, r.knot, { [r.roll]: 100, ...infl(r, 0) }, 'Ask anyway');
        assert.equal(lose.v(r.refused), true, `${r.knot}: refused`);
        assert.equal(lose.v(r.got), false, `${r.knot}: nothing granted`);
    }
});

test('odds by gap: 75 up to a gap of 5, 50 up to 15, 25 above', () => {
    for (const r of REQ) {
        const win = (roll, n) => play(r.s, r.knot, { [r.roll]: roll, ...infl(r, n) }, 'Ask anyway').v(r.got) === true;
        const at = (gap) => r.price - gap;
        assert.ok(win(75, at(5)) && !win(76, at(5)), `${r.knot}: gap 5 is 75`);
        assert.ok(win(50, at(10)) && !win(51, at(10)), `${r.knot}: gap 10 is 50`);
        assert.ok(win(25, at(25)) && !win(26, at(25)), `${r.knot}: gap 25 is 25`);
    }
});

test('priced thresholds: show +5, gossip +10, Gwen +5, each Siobhan topic +5; below the price a push is offered, at it the answer is free', () => {
    for (const r of REQ) {
        const low = play(r.s, r.knot, infl(r, r.price - 1));
        assert.equal(low.v(r.got), false, `${r.knot}: not free just below`);
        assert.ok(low.choices.some((c) => c.includes('Ask anyway')) && low.choices.some((c) => c.includes('Not yet')), `${r.knot}: push offered`);
        const free = play(r.s, r.knot, infl(r, r.price));
        assert.equal(free.v(r.got), true, `${r.knot}: free at the price`);
        assert.ok(!/It worked, but it cost you/.test(free.text), `${r.knot}: free means no cost note`);
    }
});

test('hearsay grants (H2 to H5, H11, H14, H15 live in ink): a tagged line per stance, a VAR to match, and the caveat every time', () => {
    const wanted = {
        wrona: ['lodge_hs_wrona_quayle_own_name'], steward: ['lodge_hs_gwen_hargreaves_vestry'], secretary: ['lodge_hs_siobhan_menon_deepone', 'lodge_hs_siobhan_oduya_deepone'],
        barman: ['lodge_hs_kwame_quayle_vestry'], // PQ slice 7: the tattoo and deepone cards are gone; terrace is fixed (below)
    };
    // Fixed entries (d74679e7e9): one tagged line, the same in every deal
    const fixed = { barman: ['lodge_hs_kwame_wrona_terrace'] };
    for (const [s, ids] of Object.entries(wanted)) {
        const t = src(s).replace(/\/\/.*$/gm, '');
        const tags = [...t.matchAll(/#grant_fact:(lodge_hs_\w+)/g)].map((m) => m[1]);
        const fx = fixed[s] || [];
        // One tagged line for each stance (mark, clean); a run speaks only one (lodge-hearsay-stance-ink).
        assert.deepEqual(tags.filter((id) => !fx.includes(id)).sort(), [...ids, ...ids].sort(), `${s}: dealt cards`);
        assert.deepEqual(tags.filter((id) => fx.includes(id)).sort(), [...fx].sort(), `${s}: fixed entries, one line each`);
        for (const id of [...ids, ...fx]) assert.ok(new RegExp(`^VAR se_intel_${id} = false`, 'm').test(t) && t.includes(`~ se_intel_${id} = true`), `${s} ${id}: VAR and set`);
    }
    const r = REQ[2];
    const g = play('steward', 'gwen_witness', infl(r, 5));
    assert.ok(/Hearsay\. Noted, unconfirmed\./.test(g.text), 'caveat');
    assert.ok(/Hearsay\. Noted/.test(play('steward', 'gwen_witness', infl(r, 5, { lodge_nar_hs_heard: true })).text), 'caveat every time');
});

test('the lies are flat: no hedge on any hearsay line, no tell; the truths read straight too', () => {
    const lines = (s) => src(s).split(/\r?\n/).filter((l) => /#grant_fact:lodge_hs_/.test(l));
    for (const s of ['wrona', 'steward', 'secretary', 'barman']) for (const l of lines(s)) {
        assert.ok(!/\b(I think|probably|apparently|might|maybe|not sure|may be wrong|mistaken|lie|lying|untrue)\b/i.test(l), `${s}: ${l}`);
    }
});

test('Kwame: topics H1 and H2 grant hearsay, not the old cells; the first press with a stance grants the vestry hearsay, then nothing', () => {
    assert.ok(!/kwame_tattoo|kwame_quayle_tattoo/.test(src('barman')), 'the tattoo knot is gone');
    const b = play('barman', 'kwame_terrace', { pq_ded_l_barman_tool: true });
    assert.equal(b.v('se_intel_lodge_hs_kwame_wrona_terrace'), true);
    for (const id of ['lodge_quayle_have_1', 'lodge_wrona_where']) assert.ok(!new RegExp(`#grant_fact:${id}\\b`).test(src('barman')), `no ${id} grant`);
    const p1 = play('barman', 'kwame_press', { ded_l_barman_questions: 0 });
    assert.equal(p1.v('se_intel_lodge_hs_kwame_quayle_vestry'), true);
    assert.match(p1.text, /Hearsay\. Noted, unconfirmed/);
    // A later push still owes the claim if none was given; once given, only "Enough".
    const owed = play('barman', 'kwame_press', { ded_l_barman_questions: 1, ded_l_barman_influence: -20 });
    assert.equal(owed.v('se_intel_lodge_hs_kwame_quayle_vestry'), true);
    const p2 = play('barman', 'kwame_press', { ded_l_barman_questions: 1, ded_l_barman_influence: -20, se_intel_lodge_hs_kwame_quayle_vestry: true });
    assert.ok(/That's all I know/.test(p2.text) && !/Hearsay\. Noted/.test(p2.text), p2.text);
    const p3 = play('barman', 'kwame_press', { ded_l_barman_questions: 2, ded_l_barman_influence: -20, se_intel_lodge_hs_kwame_quayle_vestry: true });
    assert.ok(/That's all I know/.test(p3.text), p3.text);
    // Kwame keeps his own model: wary -20, refuses -40, reports -60.
    assert.match(sc, /"id": "reports", "at": -60/);
    assert.ok(!/ded_l_barman_cold|lodge_push_barman(?!_trick)/.test(src('barman')), 'no push roll or cold flag for Kwame (the slice-9 card trick has its own roll)');
});

const q = (n) => (n.s === 'wrona' ? { ded_l_wrona_questions: 1 } : {});
test('the Cold greeting closes every priced topic', () => {
    for (const n of NPCS) {
        const open = play(n.s, 'hub', { ...q(n), [`ded_l_${n.s}_influence`]: 0 });
        for (const l of n.toppic) assert.ok(open.choices.includes(l), `${n.s}: ${l} offered at neutral: ${open.choices}`);
        const cold = play(n.s, 'hub', { ...q(n), [`ded_l_${n.s}_influence`]: -45, [`ded_l_${n.s}_cold`]: true, [`ded_l_${n.s}_wary`]: true });
        for (const l of n.toppic) assert.ok(!cold.choices.includes(l), `${n.s}: ${l} closed when Cold: ${cold.choices}`);
    }
});

test('B1: a failed push from 0 is Cool, not Cold, and costs 20 once; a granted push from 0 leaves Friendly (-10) with the note after the information', () => {
    for (const r of REQ) {
        const f = playBound(r, r.knot, { [r.roll]: 100, ...infl(r, 0) }, 'Ask anyway');
        assert.equal(f.v(`ded_l_${r.g}_influence`), -20, `${r.knot}: one cost`);
        assert.equal(f.v(`${r.p}_went_cold`), false, `${r.knot}: not went_cold`);
        assert.equal(f.v('lodge_nar_cold'), false, `${r.knot}: Cold beat unspent`);
        assert.equal(f.v('lodge_nar_cool'), true, `${r.knot}: Cool beat`);
        assert.ok(f.text.includes("You'd pushed too hard") && !f.text.includes('They had stopped helping you'), r.knot);
        const g = playBound(r, r.knot, { [r.roll]: 1, ...infl(r, 0) }, 'Ask anyway');
        assert.equal(g.v(`ded_l_${r.g}_influence`), -10, `${r.knot}: granted cost`);
        assert.equal(g.v('lodge_nar_cool'), false, `${r.knot}: no Cool beat`);
        const note = g.text.indexOf('It worked, but it cost you');
        assert.ok(note > 0 && g.text.indexOf(r.ok) < note, `${r.knot}: note after the grant`);
        assert.equal(g.v(r.got), true, r.knot);
    }
});

// PUSH-COLD flipped the granted branch: the -10 lands after the grant line, before the cost note (see lodge-mci-f1 B2).
test('B2: a refusal costs before its line; a granted push costs once, after the information and before the cost note', () => {
    for (const r of REQ) {
        const f = playBound(r, r.knot, { [r.roll]: 100, ...infl(r, 0) }, 'Ask anyway');
        assert.equal(f.calls.length, 1, `${r.knot}: one cost call`);
        assert.ok(!f.calls[0].textBefore.includes(r.fail), `${r.knot}: cost before the refusal line`);
        assert.equal(f.calls[0].refusedThen, true, `${r.knot}: refused written before the cost`);
        const g = playBound(r, r.knot, { [r.roll]: 1, ...infl(r, 0) }, 'Ask anyway');
        const c = g.calls.find((x) => x.reason === 'push_granted');
        assert.ok(c, `${r.knot}: charged`);
        if (r.s === 'secretary') {
            // Siobhan's menon/oduya pushes grant hearsay only, which the server never refuses on Cold: left in the old order.
            assert.ok(!c.textBefore.includes(r.ok), `${r.knot}: cost before the grant line`);
        } else {
            const okAt = c.textBefore.indexOf(r.ok);
            assert.ok(okAt >= 0 && c.textBefore.trim().length > okAt + r.ok.length + 20, `${r.knot}: cost after the grant line and the information`);
            assert.ok(!c.textBefore.includes('It worked, but it cost you'), `${r.knot}: cost before the cost note`);
        }
        assert.equal(g.calls.length, 1, `${r.knot}: granted costs once`);
    }
});

test('M1: the Cool greeting is neutral once a refusal or cascade is set, and the catch line plays when none is (Gwen has no catch)', () => {
    for (const n of NPCS) {
        const flags = REQ.filter((r) => r.s === n.s).map((r) => r.refused);
        const common = { [`ded_l_${n.s}_wary`]: true, [`${n.p}_cool_noted`]: true };
        for (const flag of flags) for (const v of [-15, -20, -25]) {
            const r = play(n.s, 'hub', { ...common, [flag]: true, [`ded_l_${n.s}_influence`]: v });
            assert.ok(/quick/i.test(r.text) && !(n.catch && n.catch.test(r.text)), `${n.s} ${flag} at ${v}: ${r.text}`);
        }
        const cas = play(n.s, 'hub', { ...common, [`ded_l_${n.s}_cascade_heard`]: true, [`${n.p}_cascade_noted`]: true, [`ded_l_${n.s}_influence`]: -20 });
        assert.ok(/quick/i.test(cas.text) && !(n.catch && n.catch.test(cas.text)), `${n.s}: neutral after a cascade: ${cas.text}`);
        const bare = play(n.s, 'hub', { ...common, ...(n.catch ? { [`ded_l_${n.s}_caught_n`]: 1 } : {}), [`ded_l_${n.s}_influence`]: -20 });
        if (n.catch) assert.ok(n.catch.test(bare.text), `${n.s}: catch line with no refusal: ${bare.text}`);
        else assert.ok(/quick/i.test(bare.text), `${n.s}: Gwen is always neutral`);
    }
});

test('a push owed from an interrupted grant is cleared at the top of hub, so no stale cost note replays', () => {
    for (const n of NPCS) {
        const r = play(n.s, 'hub', { [`${n.p}_push_owed`]: true, [`${n.p}_push_new`]: -10 });
        assert.equal(r.v(`${n.p}_push_owed`), false, n.s);
        assert.ok(!/It worked, but it cost you/.test(r.text), n.s);
    }
});

test('cascade: a first meeting after the friend burned you plays the intro, then the cascade greeting naming whoever burned, once', () => {
    for (const n of NPCS) {
        // Gwen has two cascade sources (Wrona and Siobhan): each is named, and with neither flag it falls back to Siobhan.
        for (const [flag, name] of Object.entries(n.sources || { none: n.friend })) {
            const r = play(n.s, 'start', { [`ded_l_${n.s}_cascade_heard`]: true, ...(n.sources ? { [flag]: true } : {}) });
            assert.ok(new RegExp(`${name} told me about you`).test(r.text), `${n.s} via ${flag}: ${r.text}`);
        }
        if (n.sources) assert.ok(/Siobhan told me about you/.test(play(n.s, 'start', { ded_l_steward_cascade_heard: true, ded_l_wrona_burned: true, ded_l_secretary_burned: true }).text), 'both burned: Siobhan');
        const r = play(n.s, 'start', { [`ded_l_${n.s}_cascade_heard`]: true });
        assert.equal(r.v(`${n.p}_cascade_noted`), true, n.s);
        const again = play(n.s, 'start', { [`${n.p}_met`]: true, [`ded_l_${n.s}_cascade_heard`]: true, [`${n.p}_cascade_noted`]: true });
        assert.ok(!/told me about you/.test(again.text), `${n.s}: once only`);
    }
});

test('the Burned greeting is final and says so in plain words', () => {
    for (const n of NPCS) {
        const r = play(n.s, 'hub', { [`ded_l_${n.s}_burned`]: true, [`ded_l_${n.s}_influence`]: -70 });
        assert.ok(/nothing (more )?to say to you/i.test(r.text), `${n.s}: ${r.text}`);
    }
});

test('friend wiring: Wrona and Gwen are friends (Wrona to Gwen only), Gwen and Siobhan are friends, Burned cascades', () => {
    const FRIEND = { wrona: 'steward', steward: 'secretary', secretary: 'steward' };
    for (const n of NPCS) {
        const block = sc.match(new RegExp(`"global": "ded_l_${n.s}_influence"[^}]*\\},\\s*"friend": "(ded_l_\\w+)",[\\s\\S]*?"syncedVars": \\[([^\\]]*)\\]`));
        assert.ok(block, `${n.s}: se_npcs entry`);
        assert.equal(block[1], `ded_l_${FRIEND[n.s]}`, `${n.s}: friend`);
        assert.ok(/"id": "burned"[^\n]*"type": "cascade"/.test(block[0]), `${n.s}: Burned cascades`);
        assert.ok(block[2].includes(`"ded_l_${n.s}_cascade_heard"`) && block[2].includes(`"ded_l_${n.s}_wary"`), `${n.s}: synced`);
        assert.ok(!new RegExp(`"global": "ded_l_${n.s}_wary"[^}]*clearOnRearm`).test(sc), `${n.s}: wary band has no clearOnRearm`);
    }
});

// ---- triggers ------------------------------------------------------------------------------------------------

const trig = (id) => {
    const i = sc.indexOf(`"id": "${id}"`);
    assert.ok(i > 0, id);
    return sc.slice(i, sc.indexOf('\n    },', i));
};
// Item id prefix and global prefix differ for Siobhan (lodge_lv_siobhan_N, ded_l_secretary_*).
const LURE = [{ g: 'wrona', item: 'wrona', ids: [1, 2, 3, 4] }, { g: 'secretary', item: 'siobhan', ids: [1, 2, 3] }];

test('lure and thaw triggers exist for Wrona (4 items) and Siobhan (3): lure only while Cool or Cold, the item id recorded, only that item thaws', () => {
    for (const l of LURE) for (const n of l.ids) {
        const item = `lodge_lv_${l.item}_${n}`;
        const x = trig(`t_lodge_lure_${l.g === 'wrona' ? 'wrona' : 'secretary'}_${n}`);
        assert.ok(x.includes(`"on": "item_dropped:${item}"`) && x.includes('"where": { "into": { "present": false } }'), `${item}: floor only`);
        assert.ok(x.includes(`globalVars.ded_l_${l.g}_influence <= -20`) && x.includes(`ded_l_${l.g}_burned !== true`) && x.includes(`ded_l_${l.g}_recovered !== true`), `${item}: conditions`);
        assert.ok(x.includes(`"key": "ded_l_${l.g}_lure", "value": "${item}"`), `${item}: records the id`);
        const cool = trig(`t_lodge_thaw_${l.g === 'wrona' ? 'wrona' : 'secretary'}_${n}_cool`);
        const cold = trig(`t_lodge_thaw_${l.g === 'wrona' ? 'wrona' : 'secretary'}_${n}_cold`);
        for (const x2 of [cool, cold]) assert.ok(x2.includes(`"on": "npc_picked_up:${item}"`) && x2.includes(`"npcId": "ded_l_${l.g}"`) && x2.includes(`ded_l_${l.g}_lure === '${item}'`), `${item}: only that item, only the owner`);
        assert.ok(cool.includes(`ded_l_${l.g}_wary === true`), `${item}: cool needs wary`);
        const a = cool.indexOf('"type": "influence"'), b = cool.indexOf(`"key": "ded_l_${l.g}_lure"`), c = cool.indexOf(`"key": "ded_l_${l.g}_wary", "value": false`);
        assert.ok(a > 0 && a < b && b < c, `${item}: influence, lure, wary order`);
        assert.ok(cool.includes('"set": 0') && cool.includes(`"once": "ded_l_${l.g}_recovered"`), `${item}: cool sets 0, once`);
        assert.ok(cold.includes('"set": -20') && cold.includes('"oneStage": true') && !cold.includes(`ded_l_${l.g}_wary`), `${item}: cold is one stage, wary untouched`);
    }
    assert.ok(/"ded_l_wrona_lure": ""/.test(sc) && /"ded_l_secretary_lure": ""/.test(sc), 'lure globals are strings');
});

test('Gwen: the lost-property box is a receptacle, and filing a lodge item thaws her (Cool to 0, Cold to -20 one stage) and draws a bark', () => {
    const o = sc.slice(sc.indexOf('"id": "lodge_lost_property"'), sc.indexOf('"id": "lodge_lost_property"') + 1800);
    assert.match(o, /"receptacle": \{\s*"label": "the lost property box",\s*"radius": 1,\s*"accepts": \[/);
    const cool = trig('t_lodge_file_steward_cool'), cold = trig('t_lodge_file_steward_cold');
    for (const x of [cool, cold]) {
        assert.ok(x.includes('"on": "item_dropped:*"') && x.includes('"prefix": "lodge_lv_"') && x.includes('"into": "lodge_lost_property"'), 'files only lodge items into the box');
        assert.ok(x.includes('ded_l_steward_burned !== true') && x.includes('ded_l_steward_recovered !== true'), 'not burned, once');
    }
    assert.ok(cool.includes('"set": 0') && cool.includes('"key": "ded_l_steward_wary", "value": false'), 'cool thaw');
    assert.ok(cold.includes('"set": -20') && cold.includes('"oneStage": true'), 'cold thaw');
    assert.ok(!/ded_l_steward_lure/.test(sc), 'Gwen has no lure global (recovery is filing)');
    const i = sc.indexOf('Someone will be glad of that. I\'ll see it gets back.');
    assert.ok(i > 0, 'filing bark');
    const m = sc.slice(sc.lastIndexOf('"eventPattern"', i), i);
    assert.ok(m.includes('item_dropped:') && /data\.into === 'lodge_lost_property'/.test(m) && /includes\('lodge_lv_'\)/.test(m), m);
});

// PQ 7e: Wrona's show-me route (lodge_wrona_have_1) is gone with the old cells; the dealt cells have no NPC route for Wrona,
// Gwen, Siobhan or Kwame, and the two that remain (Quayle and Hargreaves, bag) close when Cold or after a refusal.
test('routes: no NPC cell route for Kwame, Gwen or Siobhan, and Wrona only on W; the remaining show-me routes close on Cold or refusal', () => {
    const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: sc, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    const facts = JSON.parse(r.stdout).social.intelFacts;
    const npcRoutes = Object.entries(facts).flatMap(([id, f]) => ((f.deduction && f.deduction.routes) || []).filter((x) => x.via === 'npc').map((x) => ({ cell: id, ...x })));
    for (const x of npcRoutes) {
        // Wrona's harbour-office trick (signature slice 5) is the one NPC route he has; it closes on Cold or a failed try
        if (x.id === 'ded_l_wrona') {
            assert.equal(x.cell, 'lodge_wrona_w', 'Wrona has a route only on his W cell');
            assert.deepEqual(x.closedBy, ['ded_l_wrona_cold', 'wrona_trick_done', 'pq_ded_l_wrona_revealed', 'pq_ded_l_wrona_wronged'], `${x.cell}: the harbour trick closes when Cold or after a failed try`);
            continue;
        }
        // Oduya's buyer pretext (signature slice 6) is her one NPC route, on her O cell; it closes on Cold or a failed try
        if (x.id === 'ded_l_oduya') {
            assert.equal(x.cell, 'lodge_oduya_o', 'Oduya has a route only on her O cell');
            assert.deepEqual(x.closedBy, ['ded_l_oduya_cold', 'oduya_trick_done', 'pq_ded_l_oduya_revealed', 'pq_ded_l_oduya_wronged'], `${x.cell}: the buyer pretext closes when Cold or after a failed try`);
            continue;
        }
        // Gwen's claim-ticket trick (signature slice 8) pays Oduya O, a cell Oduya already gives by talk, so no suspect gains a second own cell; the grant fires only after the dealt printout is handed over in the same knot
        if (x.id === 'ded_l_steward') {
            assert.equal(x.cell, 'lodge_oduya_o', 'the steward has a route only on Oduya O (a backup when her own pretext is burned)');
            assert.deepEqual(x.closedBy, ['steward_trick_done', 'ded_l_steward_cold', 'ded_l_steward_burned'], `${x.cell}: the claim-ticket trick closes after a failed try, or when Gwen is Cold or Burned`);
            continue;
        }
        // Kwame's card on Ravi (signature slice 9) pays Menon B, a cell Menon already gives by talk; it closes after a failed try, and the grant fires only after the dealt card is handed over in the same knot
        if (x.id === 'ded_l_barman') {
            assert.equal(x.cell, 'lodge_menon_b', 'the barman has a route only on Menon B');
            assert.deepEqual(x.closedBy, ['barman_trick_done', 'ded_l_barman_reported'], `${x.cell}: the card on Ravi closes after a failed try, or once Kwame has reported`);
            continue;
        }
        assert.ok(!['ded_l_secretary', 'ded_l_steward'].includes(x.id), `${x.cell}: no cell route for ${x.id}`);
        // Menon's route is the batteries favour (signature slice 2), not a show-me: it closes on Cold or Burned, or once a fight knocks him out.
        // Quayle and Hargreaves have a show-me route (B cell) and a signature-trick route (W cell); each also closes once the other is taken
        if (x.id === 'ded_l_menon') {
            assert.deepEqual(x.closedBy, [`${x.id}_cold`, `${x.id}_burned`, `pq_${x.id}_beaten`, `pq_${x.id}_wronged`], `${x.cell}: the batteries favour closes when Cold or Burned, or after a fight that knocks him out`);
            continue;
        }
        const who = x.id.replace('ded_l_', '');
        const closes = [[`${x.id}_cold`, `${x.id}_show_refused`, `${who}_trick_done`, `${who}_trick_won`], [`${x.id}_cold`, `${who}_trick_done`, `${who}_show_won`, `${x.id}_show_refused`]];
        assert.ok(closes.some((c) => JSON.stringify(c) === JSON.stringify(x.closedBy)), `${x.cell}: the route closes when Cold, refused, or the other option was taken`);
    }
});

test('H15 text: Kwame says the professor has been down the vestry corridor twice', () => {
    const i = sc.indexOf('"lodge_hs_kwame_quayle_vestry": {');
    assert.ok(i > 0);
    assert.match(sc.slice(i, i + 700), /down the vestry corridor twice tonight/);
});
