// MCI slice F2 (Menon and Oduya): the push left on Oduya's pretext, greetings, cascade, thaws and the H10 printout.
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
        calls.push({ delta, reason, textBefore: text });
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

// The one push left to this pair is Oduya's buyer pretext: price 10 (15 once the lure has landed), a roll below it.
const trick = (vars, choose) => play('oduya', 'oduya_trick', vars, choose);
const boundTrick = (roll) => playBound('oduya', 'oduya_trick', { lodge_push_oduya_trick: roll, ded_l_oduya_influence: 0 }, 'Try anyway');

test('a below-price push on the pretext can grant, and a losing roll closes it', () => {
    const win = trick({ lodge_push_oduya_trick: 1, ded_l_oduya_influence: 0 }, 'Try anyway');
    assert.equal(win.v('oduya_trick_won'), true);
    assert.equal(win.v('oduya_trick_done'), false);
    const lose = trick({ lodge_push_oduya_trick: 100, ded_l_oduya_influence: 0 }, 'Try anyway');
    assert.equal(lose.v('oduya_trick_won'), false);
    assert.equal(lose.v('oduya_trick_done'), true);
});

test('odds by gap: 75 up to a gap of 5, 50 up to 15, 25 above', () => {
    const win = (roll, infl) => trick({ lodge_push_oduya_trick: roll, ded_l_oduya_influence: infl }, 'Try anyway').v('oduya_trick_won');
    assert.ok(win(75, 5) && !win(76, 5), 'gap 5 is 75');
    assert.ok(win(50, 0) && !win(51, 0), 'gap 10 is 50');
    assert.ok(win(25, -15) && !win(26, -15), 'gap 25 is 25');
});

test('at or above the price the pretext is free; the lure raises the price', () => {
    assert.equal(trick({ ded_l_oduya_influence: 10 }).v('oduya_trick_won'), true);
    const low = trick({ ded_l_oduya_influence: 9 });
    assert.equal(low.v('oduya_trick_won'), false);
    assert.ok(low.choices.some((c) => c.includes('Try anyway')), 'push offered');
    assert.equal(trick({ ded_l_oduya_influence: 14, lodge_lure_collector_landed: true }).v('oduya_trick_won'), false);
    assert.equal(trick({ ded_l_oduya_influence: 15, lodge_lure_collector_landed: true }).v('oduya_trick_won'), true);
});

test('the Cold greeting closes ask-about', () => {
    for (const s of DONE) {
        const open = play(s, 'hub', { [`ded_l_${s}_influence`]: 0 });
        assert.ok(open.choices.includes('Ask about...'), `${s}: offered at neutral`);
        const r = play(s, 'hub', { [`ded_l_${s}_influence`]: -45, [`ded_l_${s}_cold`]: true, [`ded_l_${s}_wary`]: true });
        assert.ok(!r.choices.includes('Ask about...'), `${s}: closed when Cold`);
    }
});

test('B1: with a binding that writes the story variable, a failed push from 0 is Cool, not Cold, and costs 20 once', () => {
    const r = boundTrick(100);
    assert.equal(r.v('ded_l_oduya_influence'), -20, 'one cost');
    assert.equal(r.v('oduya_went_cold'), false);
    assert.equal(r.v('lodge_nar_cold'), false, 'Cold beat unspent');
    assert.equal(r.v('lodge_nar_cool'), true, 'Cool beat played');
    assert.ok(r.text.includes("You'd pushed too hard"), 'Cool line');
    assert.ok(!r.text.includes('They had stopped helping you'), 'no Cold line');
});

test('B1: a granted push from 0 leaves Friendly (-10): no Cool line, and the cost note reads after the information', () => {
    const r = boundTrick(1);
    assert.equal(r.v('ded_l_oduya_influence'), -10);
    assert.equal(r.v('lodge_nar_cool'), false, 'no Cool beat');
    const note = r.text.indexOf('It worked, but it cost you');
    const grant = r.text.indexOf('business card');
    assert.ok(grant >= 0 && grant < note, 'information first');
});

test('B2: a refusal costs before its line; a granted push costs after the information and before the cost note', () => {
    const f = boundTrick(100);
    assert.equal(f.calls.length, 1, 'one cost call');
    assert.ok(!f.calls[0].textBefore.includes('I deal with people I know'), 'cost before the refusal line');
    const g = boundTrick(1);
    const c = g.calls.find((x) => x.reason === 'push_granted');
    assert.ok(c, 'charged');
    assert.ok(c.textBefore.includes('business card') && c.textBefore.includes('sold books to most'), 'cost after the information');
    assert.ok(!c.textBefore.includes('It worked, but it cost you'), 'cost before the cost note');
    assert.equal(g.calls.length, 1, 'granted costs once');
});

test('M1: no catch line for a failed pretext or a friend\'s cascade; the catch line plays after a counted catch', () => {
    const CATCH = { menon: /counted my cables/, oduya: /watch my stock/ };
    for (const s of DONE) {
        const common = { [`ded_l_${s}_wary`]: true, [`${s}_cool_noted`]: true };
        const flags = [`ded_l_${s}_cascade_heard`].concat(s === 'oduya' ? ['oduya_trick_done'] : []);
        for (const flag of flags) {
            const r = play(s, 'hub', { ...common, [flag]: true, ...(flag.endsWith("cascade_heard") ? { [`${s}_cascade_noted`]: true } : {}), [`ded_l_${s}_influence`]: -20 });
            assert.ok(!CATCH[s].test(r.text) && /quick/i.test(r.text), `${s} ${flag}: neutral line`);
        }
        for (const infl of [-15, -20]) assert.ok(CATCH[s].test(play(s, 'hub', { ...common, [`ded_l_${s}_caught_n`]: 1, [`ded_l_${s}_influence`]: infl }).text), `${s}: catch line after a counted catch at ${infl}`);
        assert.ok(!CATCH[s].test(play(s, 'hub', { ...common, [`ded_l_${s}_influence`]: -20 }).text), `${s}: no counted catch, no catch line (MCI G)`);
        for (const infl of [0, 40]) assert.ok(!CATCH[s].test(play(s, 'hub', { ...common, [`ded_l_${s}_caught_n`]: 1, [`ded_l_${s}_influence`]: infl }).text), `${s}: a stale wary flag at ${infl} shows no Cool greeting (MCI G)`);
    }
});

test('a push owed from an interrupted grant is cleared at the top of hub, so no stale cost note replays', () => {
    const r = play('oduya', 'hub', { oduya_push_owed: true, oduya_push_new: -10 });
    assert.equal(r.v('oduya_push_owed'), false);
    assert.ok(!/It worked, but it cost you/.test(r.text));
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
