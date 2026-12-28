// MCI slice F1 (Quayle and Hargreaves): parity of the two done suspects, and Quayle's push mechanic on the compiled inks.
// F1 compares only quayle and hargreaves; F2 and F3 extend the parity to the other suspects.
// Run with: bin/test-js test/js/lodge-mci-f1.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const DONE = ['quayle', 'hargreaves'];
const src = (s) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.ink`), 'utf8');

function play(s, knot, vars = {}, choose = null) {
    const story = dealt(new inkjs.Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8')));
    story.allowExternalFunctionFallbacks = true; // se_influence has an ink fallback; the test sets the numbers itself
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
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
    return { text, story, v: (k) => story.variablesState[k], choices: story.currentChoices.map((c) => c.text) };
}

test('parity: Quayle and Hargreaves share the same hub knot structure apart from names', () => {
    // Show-me and its push are Quayle's alone now, so only the shared hub shape is compared.
    const knots = (s) => [...src(s).matchAll(/^=== (?:function )?(\w+)/gm)].map((m) => m[1].replace(s, 'X'))
        .filter((k) => /hub|start|relic|reveal|mark|ask_t|done|beaten|wronged/.test(k)).sort();
    assert.deepEqual(knots('quayle'), knots('hargreaves'));
    for (const s of DONE) {
        assert.match(src(s), /EXTERNAL se_influence/);
        assert.ok(!/lodge_(menon|oduya)_online/.test(src(s).replace(/\/\/.*$/gm, '')), `${s}: old gossip cell gone`);
    }
    assert.match(src('quayle'), /Not yet\./);
    assert.match(src('quayle'), /Ask anyway \(risk: refused for the night, and trust drops\)\./);
});

// Quayle's show-me is the one priced request of the two. It earns the right to ask about the others, no clue.
const granted = (r) => r.v('quayle_show_won') === true;
const show = (vars) => play('quayle', 'quayle_show', vars, 'Ask anyway');

test('a below-threshold push can grant: a winning roll at influence 0 grants show-me and costs 10', () => {
    const r = playBound('quayle', 'quayle_show', { lodge_push_quayle_show: 1, ded_l_quayle_influence: 0 }, 'Ask anyway');
    assert.ok(granted(r), 'granted');
    assert.equal(r.v('ded_l_quayle_influence'), -10);
    assert.equal(r.v('ded_l_quayle_show_refused'), false);
    assert.match(src('quayle'), /#grant_fact:lodge_ask_ded_l_quayle\b/);
});

test('a losing roll refuses, sets the refusal, and closes the request', () => {
    const r = show({ lodge_push_quayle_show: 100, ded_l_quayle_influence: 0 });
    assert.equal(r.v('ded_l_quayle_show_refused'), true);
    assert.equal(granted(r), false);
    const hub = play('quayle', 'hub', { ded_l_quayle_show_refused: true });
    assert.ok(!hub.choices.includes(LABELS.quayle.show), `closed: ${hub.choices}`);
});

test('odds by gap: 75 up to a gap of 5, 50 up to 15, 25 above', () => {
    const win = (roll, infl) => granted(show({ lodge_push_quayle_show: roll, ded_l_quayle_influence: infl }));
    assert.ok(win(75, 0) && !win(76, 0), 'gap 5 is 75');
    assert.ok(win(50, -5) && !win(51, -5), 'gap 10 is 50');
    assert.ok(win(25, -20) && !win(26, -20), 'gap 25 is 25');
});

test('at or above the price the request is free: no push, no cost', () => {
    const r = playBound('quayle', 'quayle_show', { ded_l_quayle_influence: 5 });
    assert.ok(granted(r));
    assert.equal(r.calls.length, 0);
});

const LABELS = {
    quayle: { show: "What's in your cuff pocket?", ask: 'Ask about...' },
    hargreaves: { ask: 'Ask about...' },
};

test('the Cold greeting closes show-me and ask-about; a Cold NPC offers no push', () => {
    for (const s of DONE) {
        // control: at neutral influence both are on offer, so the absence below means something
        const open = play(s, 'hub', { [`ded_l_${s}_influence`]: 0 });
        for (const [k, label] of Object.entries(LABELS[s])) assert.ok(open.choices.includes(label), `${s}: ${k} offered at neutral: ${open.choices}`);
        const r = play(s, 'hub', { [`ded_l_${s}_influence`]: -45, [`ded_l_${s}_cold`]: true, [`ded_l_${s}_wary`]: true });
        for (const [k, label] of Object.entries(LABELS[s])) assert.ok(!r.choices.includes(label), `${s}: ${k} closed when Cold: ${r.choices}`);
    }
});

// The live binding writes the new influence into the running story at once (social-influence.js bindInfluenceExternals
// through global-writer.js). This reproduces that, and records how much text had been output when the cost landed.
function playBound(s, knot, vars = {}, choose = null) {
    const story = dealt(new inkjs.Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8')));
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    let text = '';
    const calls = [];
    story.BindExternalFunction('se_influence', (delta, reason) => {
        story.variablesState[`ded_l_${s}_influence`] += delta;
        calls.push({ delta, reason, textBefore: text, refusedThen: story.variablesState[`ded_l_${s}_show_refused`] });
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
    return { text, calls, v: (k) => story.variablesState[k], choices: story.currentChoices.map((c) => c.text) };
}

test('B1: with a binding that writes the story variable, a failed push from 0 is Cool, not Cold, and costs 20 once', () => {
    const r = playBound('quayle', 'quayle_show', { lodge_push_quayle_show: 100, ded_l_quayle_influence: 0 }, 'Ask anyway');
    assert.equal(r.v('ded_l_quayle_influence'), -20, 'one cost');
    assert.equal(r.v('quayle_went_cold'), false, 'not went_cold');
    assert.equal(r.v('lodge_nar_cold'), false, 'Cold beat unspent');
    assert.equal(r.v('lodge_nar_cool'), true, 'Cool beat played');
    assert.ok(r.text.includes("You'd pushed too hard"), 'Cool line');
    assert.ok(!r.text.includes('They had stopped helping you'), 'no Cold line');
});

test('B1: a granted push from 0 leaves Friendly (-10): no Cool line, and the cost note reads after the information', () => {
    const r = playBound('quayle', 'quayle_show', { lodge_push_quayle_show: 1, ded_l_quayle_influence: 0 }, 'Ask anyway');
    assert.equal(r.v('ded_l_quayle_influence'), -10);
    assert.equal(r.v('lodge_nar_cool'), false, 'no Cool beat');
    assert.ok(r.text.includes('It worked, but it cost you some goodwill'), 'cost note');
    const grant = r.text.search(/Narrator: She turns out/);
    assert.ok(grant >= 0 && grant < r.text.indexOf('It worked, but it cost you'), 'information first');
});

// PUSH-COLD flipped the granted branch: the -10 now lands after the grant line (its #grant_fact claim goes out before a
// Cold the cost may bring, which the server would otherwise use to refuse it), and still before the cost note.
test('B2: a refusal costs before its line; a granted push costs after the information and before the cost note', () => {
    const f = playBound('quayle', 'quayle_show', { lodge_push_quayle_show: 100, ded_l_quayle_influence: 0 }, 'Ask anyway');
    assert.equal(f.calls.length, 1, 'one cost call');
    assert.ok(!f.calls[0].textBefore.includes('No. And I'), 'cost before the refusal line');
    assert.equal(f.calls[0].refusedThen, true, '_refused written before the cost');
    const g = playBound('quayle', 'quayle_show', { lodge_push_quayle_show: 1, ded_l_quayle_influence: 0 }, 'Ask anyway');
    const c = g.calls.find((x) => x.reason === 'push_granted');
    assert.ok(c, 'charged');
    const okAt = c.textBefore.indexOf('Oh, very well');
    assert.ok(okAt >= 0 && c.textBefore.trim().length > okAt + 'Oh, very well'.length + 20, 'cost after the grant line and the information');
    assert.ok(!c.textBefore.includes('It worked, but it cost you'), 'cost before the cost note');
    assert.equal(g.calls.length, 1, 'granted costs once');
});

test('M1: a repeat Cool greeting after a failed push does not talk about the bag; the catch line still plays at Cool when nothing was refused', () => {
    for (const s of DONE) {
        const common = { [`ded_l_${s}_wary`]: true, [`${s}_cool_noted`]: true };
        // Only Quayle has a push that can fail.
        if (s === 'quayle') for (const influence of [-20, -15]) {
            const push = play(s, 'hub', { ...common, ded_l_quayle_show_refused: true, ded_l_quayle_influence: influence });
            assert.ok(!/hands where the committee|tote on my lap/.test(push.text), `${s}: neutral line after a push: ${push.text}`);
            assert.ok(/make it quick|going to be quick/i.test(push.text), `${s}: ${push.text}`);
        }
        const cascade = play(s, 'hub', { ...common, [`ded_l_${s}_cascade_heard`]: true, [`${s}_cascade_noted`]: true, [`ded_l_${s}_influence`]: -20 });
        assert.ok(/make it quick|going to be quick/i.test(cascade.text), `${s}: neutral line after a cascade: ${cascade.text}`);
        const catchy = play(s, 'hub', { ...common, [`ded_l_${s}_caught_n`]: 1, [`ded_l_${s}_influence`]: -20 });
        assert.ok(/hands where the committee|tote on my lap/.test(catchy.text), `${s}: catch line kept`);
        // MCI G: Cool with no counted catch and no refusal (two successful pushes) gets the neutral line, not the bag line
        const wins = play(s, 'hub', { ...common, [`ded_l_${s}_influence`]: -20 });
        assert.ok(!/hands where the committee|tote on my lap/.test(wins.text) && /quick/i.test(wins.text), `${s}: no catch evidence, neutral line: ${wins.text}`);
        // a catch, then a failed push: neutral (the most recent kind of trouble is not the bag)
        if (s === 'quayle') {
            const both = play(s, 'hub', { ...common, ded_l_quayle_caught_n: 1, ded_l_quayle_show_refused: true, ded_l_quayle_influence: -30 });
            assert.ok(!/hands where the committee|tote on my lap/.test(both.text), `${s}: catch then push is neutral`);
        }
    }
});

test('cascade: a first meeting after the friend burned you plays the intro, then the cascade greeting', () => {
    for (const s of DONE) {
        const r = play(s, 'start', { [`ded_l_${s}_cascade_heard`]: true });
        assert.ok(/told me about you/.test(r.text), `${s}: ${r.text}`);
        assert.ok(r.text.indexOf('told me about you') > r.text.search(/Good evening|I'm Mei Lin/), `${s}: intro first`);
        assert.equal(r.v(`${s}_cascade_noted`), true, s);
        // a reload (already met) still gets the greeting once, and not twice
        const again = play(s, 'start', { [`${s}_met`]: true, [`ded_l_${s}_cascade_heard`]: true, [`${s}_cascade_noted`]: true });
        assert.ok(!/told me about you/.test(again.text), `${s}: once only`);
    }
});

test('thaw triggers need the Cool state: the _cool conditions check _wary', () => {
    const sc = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    const conds = [...sc.matchAll(/"id": "t_lodge_thaw_(quayle|hargreaves)_\d_cool"[^\n]*\n[^\n]*\n\s*"condition": "([^"]*)"/g)];
    assert.equal(conds.length, 8);
    for (const m of conds) assert.ok(m[2].includes(`ded_l_${m[1]}_wary === true`), `${m[1]}: ${m[2]}`);
});

test('T805: wary is not band-owned (a catch-set wary survives a reload) and a Cool thaw clears it explicitly', () => {
    const sc = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    for (const s of DONE) {
        const band = sc.match(new RegExp(`"global": "ded_l_${s}_wary", "value": true[^}]*}`));
        assert.ok(band && !band[0].includes('clearOnRearm'), `${s}: wary band effect must not own the flag`);
    }
    const thaws = [...sc.matchAll(/"id": "t_lodge_thaw_(quayle|hargreaves)_\d_cool"[^\n]*\n[^\n]*\n[^\n]*\n\s*"actions": (\[[^\n]*\])/g)];
    assert.equal(thaws.length, 8);
    for (const m of thaws) assert.ok(m[2].includes(`"key": "ded_l_${m[1]}_wary", "value": false`), `${m[1]}: ${m[2]}`);
});

test('MCI G (T805 M1 / F2 m4): a stale wary flag no longer shows the Cool greeting once influence has recovered past the rearm margin', () => {
    for (const s of DONE) {
        const stale = { [`ded_l_${s}_wary`]: true, [`${s}_cool_noted`]: true, [`ded_l_${s}_caught_n`]: 1 };
        for (const infl of [-10, 0, 40]) {
            const r = play(s, 'hub', { ...stale, [`ded_l_${s}_influence`]: infl });
            assert.ok(!/hands where the committee|tote on my lap|quick/i.test(r.text), `${s} at ${infl}: no Cool greeting: ${r.text}`);
        }
        const still = play(s, 'hub', { ...stale, [`ded_l_${s}_influence`]: -11 });
        assert.ok(/hands where the committee|tote on my lap/.test(still.text), `${s}: still Cool below the margin`);
    }
});
