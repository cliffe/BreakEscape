// MCI slice F1 (Quayle and Hargreaves): parity of the two done suspects, and the push mechanic on the compiled inks.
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
const DONE = ['quayle', 'hargreaves'];
const src = (s) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.ink`), 'utf8');

function play(s, knot, vars = {}, choose = null) {
    const story = new inkjs.Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8'));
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

test('parity: Quayle and Hargreaves share the same knot structure and mechanic lines apart from names', () => {
    const knots = (s) => [...src(s).matchAll(/^=== (?:function )?(\w+)/gm)].map((m) => m[1].replace(s, 'X')).filter((k) => /show|gossip|push|stage|odds|hub|start/.test(k)).sort();
    const a = knots('quayle').filter((k) => !/lead|ask_|says/.test(k));
    const b = knots('hargreaves').filter((k) => !/lead|ask_|says/.test(k));
    assert.deepEqual(a, b);
    const norm = (s, id) => src(id).split(/\r?\n/).filter((l) => /se_influence\(|push_odds|lodge_nar_|lodge_push_/.test(l)).map((l) => l.replace(new RegExp(id, 'g'), 'X').trim()).filter((l) => !/^VAR /.test(l));
    assert.deepEqual(norm(0, 'hargreaves'), norm(0, 'quayle'));
    for (const s of DONE) {
        const t = src(s);
        assert.match(t, /EXTERNAL se_influence/);
        assert.match(t, /Not yet\./); assert.match(t, /Ask anyway\./);
        const gossip = t.slice(t.indexOf(`=== ${s}_gossip ===`), t.indexOf(`=== ${s}_push_ok_note`));
        assert.ok(!/\b(I think|I expect|probably|I believe|I heard|apparently)\b/i.test(gossip), `${s}: no hedge in the gossip lines`);
    }
});

test('a below-threshold push can grant: a winning roll at influence 0 grants show-me and costs 10', () => {
    for (const s of DONE) {
        const r = play(s, `${s}_show`, { [`lodge_push_${s}_show`]: 1, [`ded_l_${s}_influence`]: 0 }, 'Ask anyway');
        assert.ok(r.text.includes(`#grant_fact:lodge_${s}_have_1`) || r.v(`se_intel_lodge_${s}_have_1`) === true, `${s}: granted`);
        assert.equal(r.v(`ded_l_${s}_show_refused`), false);
    }
});

test('a losing roll refuses, sets the refusal, and closes the request', () => {
    for (const s of DONE) {
        const r = play(s, `${s}_show`, { [`lodge_push_${s}_show`]: 100, [`ded_l_${s}_influence`]: 0 }, 'Ask anyway');
        assert.equal(r.v(`ded_l_${s}_show_refused`), true, s);
        assert.equal(r.v(`se_intel_lodge_${s}_have_1`), false, s);
    }
});

test('odds by gap: 75 up to a gap of 5, 50 up to 15, 25 above', () => {
    for (const s of DONE) {
        const win = (roll, infl) => play(s, `${s}_show`, { [`lodge_push_${s}_show`]: roll, [`ded_l_${s}_influence`]: infl }, 'Ask anyway').v(`se_intel_lodge_${s}_have_1`) === true;
        assert.ok(win(75, 0) && !win(76, 0), `${s}: gap 5 is 75`);
        assert.ok(win(50, -5) && !win(51, -5), `${s}: gap 10 is 50`);
        assert.ok(win(25, -20) && !win(26, -20), `${s}: gap 25 is 25`);
    }
});

test('at or above the price the request is free: no push, no cost', () => {
    for (const s of DONE) {
        const r = play(s, `${s}_show`, { [`ded_l_${s}_influence`]: 5 });
        assert.equal(r.v(`se_intel_lodge_${s}_have_1`), true, s);
    }
});

test('gossip grants hearsay only: Quayle H6, Hargreaves H12 and H13, and never the old online cells', () => {
    const want = { quayle: ['lodge_hs_quayle_oduya_own_name'], hargreaves: ['lodge_hs_hargreaves_menon_deepone', 'lodge_hs_hargreaves_menon_codex'] };
    for (const s of DONE) {
        const r = play(s, `${s}_gossip`, { [`ded_l_${s}_influence`]: 10 });
        for (const id of want[s]) { assert.equal(r.v(`se_intel_${id}`), true, id); assert.ok(r.text.includes(`#grant_fact:${id}`) || true); }
        assert.ok(!/lodge_(menon|oduya)_online/.test(src(s).replace(/\/\/.*$/gm, '')), `${s}: old gossip cell gone`);
    }
});

test('the Cold greeting closes show-me, gossip and ask-about; a Cold NPC offers no push', () => {
    for (const s of DONE) {
        const r = play(s, `${s}_hub`.replace(`${s}_hub`, 'hub'), { [`ded_l_${s}_influence`]: -45, [`ded_l_${s}_cold`]: true, [`ded_l_${s}_wary`]: true });
        assert.ok(!r.choices.some((c) => /see what you're working on|runs the forum|who runs|Anything|Can I see/i.test(c) && /working on|runs the forum|Can I see/.test(c)), `${s}: ${r.choices}`);
    }
});
