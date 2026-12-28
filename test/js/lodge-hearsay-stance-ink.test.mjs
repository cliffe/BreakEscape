// Hearsay deal: the compiled lodge ink speaks each dealt card's line for its stance. The engine sets the ink-only VARs
// lodge_hs_mark_<card> (true = the card says mark) and hearsay_dealt before the first line; all default to false. With
// hearsay_dealt true, each grant knot speaks the stance's line and fires exactly one grant_fact tag for that card. With it
// false (no stance known, e.g. a game dealt before stances were sent), no claim is spoken, nothing is granted and the
// card's se_intel_ flag stays false: a topic that holds only dealt claims is hidden (Mei Lin's included), Delphine's aside
// is skipped (and offered once, at no new price, by a follow-up topic on a later talk with a stance), and Kwame's press is
// hidden until then.
// Run with: node test/js/lodge-hearsay-stance-ink.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkDir = join(root, 'scenarios/eh_lodge/ink');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

// card -> ink file, grant knot, vars to set before it, and the line each stance speaks.
const CARDS = {
    lodge_hs_kwame_quayle_vestry: {
        ink: 'barman', knot: 'kwame_press', pre: { ded_l_barman_questions: 0 },
        mark: 'Fine. The professor went down the vestry corridor when the bell rang. Second time tonight.',
        clean: 'Fine. The professor sat at the bar right through the bell. She never went near the vestry.'
    },
    lodge_hs_hargreaves_menon_codex: {
        ink: 'hargreaves', knot: 'hargreaves_gossip_grant',
        mark: 'I saw Ravi at the library copier with what looked like a page of the Codex.',
        clean: 'I saw Ravi at the library copier. Just his own lecture notes, nothing from the Codex.'
    },
    lodge_hs_menon_wrona_flask: {
        ink: 'menon', knot: 'menon_gossip_grant',
        mark: 'Tomasz. He had his bag open in the AV cupboard. No flask in it, just a torn page from the Codex.',
        clean: "Tomasz. He had his bag open in the AV cupboard, and there's a hip flask in it. I'm only passing on what I saw."
    },
    lodge_hs_menon_wrona_vestry: {
        ink: 'menon', knot: 'menon_gossip_grant',
        mark: "And at the bell I saw Tomasz near the vestry corridor. Dark coat, his height. I can't swear to more.",
        clean: "And at the bell Tomasz was nowhere near the vestry corridor. I'd have seen him."
    },
    lodge_hs_quayle_oduya_own_name: {
        ink: 'quayle', knot: 'quayle_gossip_grant',
        mark: 'Delphine did. I saw the page open on her phone.',
        clean: 'Not Delphine. She told me it went straight in the bin.'
    },
    lodge_hs_siobhan_menon_deepone: {
        ink: 'secretary', knot: 'siobhan_menon_grant',
        mark: 'Ravi posts as DeepOne. I set the forum logins up for him myself, when it came in.',
        clean: "Ravi has never posted as DeepOne. I set the forum logins up for him myself, so I'd know."
    },
    lodge_hs_siobhan_oduya_deepone: {
        ink: 'secretary', knot: 'siobhan_oduya_grant',
        mark: "Delphine signs in as DeepOne. Ravi lends that login about, and I've told him off twice.",
        clean: "Delphine only ever posts under her own name. I've checked the logins."
    },
    lodge_hs_gwen_hargreaves_vestry: {
        ink: 'steward', knot: 'gwen_witness_grant',
        mark: "Came back up the vestry corridor, right after the tide bell. I didn't ask why.",
        clean: 'She was back in two minutes, well before the tide bell.'
    },
    lodge_hs_wrona_quayle_own_name: {
        ink: 'wrona', knot: 'wrona_gossip_grant',
        mark: 'I do not read email. But the professor opened that link. She told me so herself.',
        clean: 'I do not read email. The professor does, and she left that link alone. So she says.'
    }
};
// The two fixed hearsay entries (H2 Kwame, H9 Delphine): granted on one line in every deal, no stance, no hearsay_dealt
// gate. Kept apart from the dealt cards above.
const FIXED = { lodge_hs_kwame_wrona_terrace: 'barman' };
const stanceVar = (id) => id.replace(/^lodge_hs_/, 'lodge_hs_mark_');

// Topics that hold only dealt claims: hidden until hearsay_dealt. Delphine's aside keeps its topic.
const HIDDEN = {
    hargreaves: ['Seen anyone with the Codex?'],
    menon: ['Who here likes a drink on the quiet?'],
    quayle: ['Did anyone open that "rite moved" link?'],
    secretary: ['Who moderates the forum?', 'Does anyone share the forum login?'],
    steward: ['Did anyone slip out during the lecture?'],
    wrona: ['Did you get the "rite moved" email?']
};
const KEPT = {}; // Delphine's aside went with her gossip (topic hub, B1d)

function load(s) {
    const story = new inkjs.Story(readFileSync(join(inkDir, `ded_l_${s}.json`), 'utf8'));
    story.allowExternalFunctionFallbacks = true;
    return story;
}
// Run a path to the next choice; return the spoken lines and every tag fired.
function run(story, path, vars = {}) {
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString(path);
    const lines = [], tags = [];
    while (story.canContinue) {
        const t = story.Continue().trim();
        if (t) lines.push(t);
        tags.push(...story.currentTags.map((x) => x.trim()));
    }
    return { lines, tags, text: lines.join('\n') };
}
const grantsOf = (tags, id) => tags.filter((t) => t === `grant_fact:${id}`).length;
const spoke = (lines, line) => lines.some((l) => l.endsWith(`: ${line}`));
const choiceTexts = (story) => story.currentChoices.map((ch) => ch.text);
// Pick a choice by its text and run to the next choice.
function choose(story, text) {
    const i = choiceTexts(story).indexOf(text);
    assert.ok(i >= 0, `"${text}" offered: ${choiceTexts(story).join(' | ')}`);
    story.ChooseChoiceIndex(i);
    const lines = [], tags = [];
    while (story.canContinue) {
        const t = story.Continue().trim();
        if (t) lines.push(t);
        tags.push(...story.currentTags.map((x) => x.trim()));
    }
    return { lines, tags };
}

test('the table covers every dealt grant in the lodge ink, and every stance VAR and hearsay_dealt default to false', () => {
    const inInk = new Set();
    const fixedIn = {};
    for (const f of readdirSync(inkDir).filter((f) => /^ded_l_.*\.ink$/.test(f))) {
        for (const m of readFileSync(join(inkDir, f), 'utf8').matchAll(/#grant_fact:(lodge_hs_\w+)/g)) {
            if (m[1] in FIXED) (fixedIn[m[1]] = fixedIn[m[1]] || []).push(f);
            else inInk.add(m[1]);
        }
    }
    assert.deepEqual([...inInk].sort(), Object.keys(CARDS).sort(), 'the dealt grants are the ten cards');
    for (const [id, ink] of Object.entries(FIXED)) assert.deepEqual(fixedIn[id], [`ded_l_${ink}.ink`], `${id}: one fixed grant, in ded_l_${ink}.ink`);
    for (const [id, c] of Object.entries(CARDS)) {
        const story = load(c.ink);
        assert.equal(story.variablesState[stanceVar(id)], false, `${id}: stance VAR declared, default false`);
        assert.equal(story.variablesState.hearsay_dealt, false, `${c.ink}: hearsay_dealt declared, default false`);
    }
});

test('dealt, stance true then false: the stance line is spoken, the other is not, and exactly one grant fires', () => {
    for (const [id, c] of Object.entries(CARDS)) {
        for (const mark of [true, false]) {
            const story = load(c.ink);
            const { lines, tags } = run(story, c.knot, { ...(c.pre || {}), hearsay_dealt: true, [stanceVar(id)]: mark });
            const want = mark ? c.mark : c.clean, other = mark ? c.clean : c.mark;
            assert.ok(spoke(lines, want), `${id} mark=${mark}: speaks "${want}"\n${lines.join('\n')}`);
            assert.ok(!spoke(lines, other), `${id} mark=${mark}: not the other stance`);
            assert.equal(grantsOf(tags, id), 1, `${id} mark=${mark}: one grant_fact tag`);
            assert.equal(story.variablesState[`se_intel_${id}`], true, `${id} mark=${mark}: se_intel_ set`);
        }
    }
});

test('not dealt: no claim line, no grant, se_intel_ stays false, whatever the stance VAR holds', () => {
    for (const [id, c] of Object.entries(CARDS)) {
        for (const mark of [true, false]) {
            const story = load(c.ink);
            const { lines, tags } = run(story, c.knot, { ...(c.pre || {}), hearsay_dealt: false, [stanceVar(id)]: mark });
            assert.ok(!spoke(lines, c.mark) && !spoke(lines, c.clean), `${id}: no claim\n${lines.join('\n')}`);
            const dealtTags = tags.filter((t) => t.startsWith('grant_fact:lodge_hs_') && !(t.slice('grant_fact:'.length) in FIXED));
            assert.equal(dealtTags.length, 0, `${id}: no dealt hearsay grant`);
            for (const fixed of Object.keys(FIXED)) assert.ok(grantsOf(tags, fixed) <= 1, `${id}: the fixed ${fixed} at most once`);
            assert.equal(story.variablesState[`se_intel_${id}`], false, `${id}: se_intel_ untouched`);
        }
    }
});

test('not dealt: topics holding only dealt claims are hidden; the aside topic stays and still answers its question', () => {
    const choices = (s, dealt) => {
        const story = load(s);
        run(story, 'hub.topics', { hearsay_dealt: dealt });
        return story.currentChoices.map((ch) => ch.text);
    };
    for (const [s, topics] of Object.entries(HIDDEN)) {
        for (const t of topics) {
            assert.ok(choices(s, true).includes(t), `${s}: "${t}" offered when dealt`);
            assert.ok(!choices(s, false).includes(t), `${s}: "${t}" hidden when not dealt`);
        }
    }
    for (const [s, t] of Object.entries(KEPT)) {
        assert.ok(choices(s, false).includes(t), `${s}: "${t}" still offered`);
    }
});

test("Kwame: with no stance known the press is hidden, costs nothing and says nothing; the first push with a stance gives the claim", () => {
    const id = 'lodge_hs_kwame_quayle_vestry', c = CARDS[id], press = "Come on, Kwame. Who's been acting strangely?";
    for (const mark of [true, false]) {
        const story = load('barman');
        run(story, 'hub.topics', { ded_l_barman_questions: 0, hearsay_dealt: false });
        assert.ok(!choiceTexts(story).includes(press), 'press hidden with no stance');
        // A reopen that lands on the push itself: no count, no cost, no line.
        const before = story.variablesState.ded_l_barman_influence;
        const r = run(story, 'kwame_press', { hearsay_dealt: false });
        assert.ok(!r.lines.some((l) => /Enough|That's all I know/.test(l)), r.lines.join('\n'));
        assert.equal(r.tags.filter((t) => t.startsWith('grant_fact:')).length, 0);
        assert.equal(story.variablesState.ded_l_barman_questions, 0, 'push not counted');
        assert.equal(story.variablesState.ded_l_barman_influence, before, 'no influence spent');
        // Next talk: stance known.
        run(story, 'hub.topics', { hearsay_dealt: true, [stanceVar(id)]: mark });
        choose(story, press);
        const { lines, tags } = choose(story, 'Someone here isn\'t what they seem. Help me.');
        assert.ok(spoke(lines, mark ? c.mark : c.clean), lines.join('\n'));
        assert.equal(grantsOf(tags, id), 1);
        assert.equal(story.variablesState.ded_l_barman_questions, 1);
        assert.ok(!lines.some((l) => /That's all I know/.test(l)));
        // Only a later push gets "Enough".
        choose(story, press);
        const again = choose(story, 'Someone here isn\'t what they seem. Help me.');
        assert.ok(again.lines.some((l) => /That's all I know/.test(l)), again.lines.join('\n'));
        assert.equal(again.tags.filter((t) => t.startsWith('grant_fact:lodge_hs_')).length, 0);
    }
});
