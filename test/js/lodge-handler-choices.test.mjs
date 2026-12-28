// The lodge Handler's phone menus (lodge clue slices 2-3, DECISIONS_S123 "Handler choices get a test of their own").
// Reads ded_l_handler.ink and its compiled .json only. Checks: every choice carries one known #kind: tag inside its
// brackets; every knot or stitch that offers choices has an unconditional + choice (a way out or on); the hub, tips
// and kit menus show tagged choices at run time, with the leave choice first, in both the old and the topic mode.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/eh_lodge/ink');
const ink = readFileSync(join(dir, 'ded_l_handler.ink'), 'utf8');
const compiled = readFileSync(join(dir, 'ded_l_handler.json'), 'utf8').replace(/^\uFEFF/, '');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const KINDS = new Set(['ask', 'trick', 'help', 'show', 'accuse', 'tech', 'say', 'leave']);

// Choice lines with the section (knot or stitch) they sit in
const choices = [];
let section = '';
ink.split('\n').forEach((line, i) => {
    const knot = line.match(/^\s*===\s*(?:function\s+)?(\w+)/);
    if (knot) { section = knot[1]; return; }
    const stitch = line.match(/^\s*=\s+(\w+)/);
    if (stitch) { section = `${section.split('.')[0]}.${stitch[1]}`; return; }
    const m = line.match(/^\s*([+*])\s*(\{[^}]*\})?\s*\[([^\]]*)\]/);
    if (m && !line.trim().startsWith('//')) choices.push({ line: i + 1, section, sticky: m[1] === '+', cond: !!m[2], label: m[3] });
});

test('every Handler choice has exactly one known #kind: tag inside its brackets', () => {
    assert.ok(choices.length >= 28, `found ${choices.length} choices`);
    for (const c of choices) {
        const tags = [...c.label.matchAll(/#kind:(\w+)/g)].map((m) => m[1]);
        assert.equal(tags.length, 1, `line ${c.line}: ${c.label}`);
        assert.ok(KINDS.has(tags[0]), `line ${c.line}: unknown kind ${tags[0]}`);
        assert.match(c.label, /#kind:\w+\s*$/, `line ${c.line}: the tag ends the label`);
    }
    assert.doesNotMatch(ink, /^\s*[+*][^\n]*\][^\n]*#kind:/m, 'no #kind: tag after the bracket');
});

test('every knot or stitch with choices has an unconditional + choice', () => {
    const bySection = new Map();
    for (const c of choices) bySection.set(c.section, [...(bySection.get(c.section) || []), c]);
    for (const [s, cs] of bySection) {
        assert.ok(cs.some((c) => c.sticky && !c.cond), `${s}: needs a + choice with no condition`);
    }
});

const menu = (path, globals) => {
    const s = new Story(compiled);
    s.variablesState.rite_call = 0;
    s.variablesState.eh_briefing_done = true;
    for (const [k, v] of Object.entries(globals)) s.variablesState[k] = v;
    s.ChoosePathString(path);
    while (s.canContinue) s.Continue();
    return s.currentChoices.map((c) => ({ text: c.text, kinds: (c.tags || []).filter((t) => t.startsWith('kind:')) }));
};

{
    const STATES = {
        start: {},
        public: { pq_ded_l_menon_handed: true },
        lesson_off: { lodge_lesson_off: true },
        seal: { pq_seal: true },
    };
    test(`the hub and the kit menu show tagged choices, leave first`, () => {
        for (const [name, g] of Object.entries(STATES)) {
            for (const path of ['hub', 'kit_menu']) {
                const ch = menu(path, g);
                assert.ok(ch.length > 1 && ch.length <= 7, `${name} ${path}: ${ch.length} choices`);
                for (const c of ch) assert.equal(c.kinds.length, 1, `${name} ${path}: ${c.text} has one kind tag`);
                assert.deepEqual(ch[0].kinds, ['kind:leave'], `${name} ${path}: leave first`);
                for (const c of ch) assert.doesNotMatch(c.text, /#/, `${name} ${path}: the tag is not in the text`);
            }
        }
    });

    test(`every tip returns to a tagged hub with its leave choice`, () => {
        const s = new Story(compiled);
        s.variablesState.rite_call = 0;
        s.variablesState.eh_briefing_done = true;
        s.ChoosePathString('hub');
        for (let i = 0; i < 5; i++) {
            while (s.canContinue) s.Continue();
            const ch = s.currentChoices;
            assert.ok(ch.every((c) => (c.tags || []).some((t) => t.startsWith('kind:'))), `round ${i}: all tagged`);
            assert.equal(ch[0].text, 'Nothing for now.');
            s.ChooseChoiceIndex(ch.findIndex((c) => c.text === 'Where do I start?'));
        }
    });
}

test('the hub says how to accuse until somebody has been fought', () => {
    const asks = (g) => menu('hub', g).some((c) => c.text.startsWith('How do I accuse someone?'));
    assert.equal(asks({}), true);
    assert.equal(asks({ pq_ded_l_menon_handed: true }), true, 'an errand handed in teaches nobody how to accuse');
    assert.equal(asks({ pq_ded_l_menon_wronged: true }), false);
    assert.equal(asks({ pq_ded_l_menon_beaten: true }), false);
    const s = new Story(compiled);
    s.variablesState.rite_call = 0;
    s.variablesState.eh_briefing_done = true;
    s.ChoosePathString('hub');
    while (s.canContinue) s.Continue();
    s.ChooseChoiceIndex(s.currentChoices.findIndex((c) => c.text.startsWith('How do I accuse someone?')));
    let said = '';
    while (s.canContinue) said += s.Continue();
    assert.match(said, /punch them\..*Choose Accuse, then win the fight\./);
    assert.ok(s.currentChoices.length >= 4, 'back at the menu');
});
