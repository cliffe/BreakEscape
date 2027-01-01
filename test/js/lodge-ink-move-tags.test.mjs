// eh_lodge office life (slice 4): no ink tag that moves a person, sets their needs or makes them bark sits inside
// a branch on a dealt variable (role, wants, dealt clue cells), in the member and staff ink named below.
// Such a tag would make someone's movement differ by deal: a tell the scenario data tests cannot see.
// The scanner keeps a stack of open { ... } blocks with their branch conditions and the conditions of the choices
// a line sits under, and checks each move/needs/bark tag against them. A self-test feeds it a planted case.
// Failure messages name the file, line number and tag only.
// Run with: node test/js/lodge-ink-move-tags.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const INK = join(root, 'scenarios/eh_lodge/ink');
// Named files only (never the closed ded_l_secretary_line.ink)
const FILES = ['ded_l_quayle', 'ded_l_menon', 'ded_l_oduya', 'ded_l_wrona', 'ded_l_hargreaves',
    'ded_l_steward', 'ded_l_barman', 'ded_l_secretary', 'ded_l_netmender', 'ded_l_eddie'];

// Tags that move a person, change their needs or make them speak unprompted. "#needs:" and "#needs_reason:"
// are choice gates on a held fact, not office-life needs, so they are not counted.
const MOVE_TAG = /#\s*(patrol_mode|personal_space|remove_npc|hostile|bark\w*|walk\w*|need_\w+|needs_(?!reason\b)\w+|move\w*|go_?to\w*|follow\w*|wander\w*|routine\w*|pose\w*|sit\w*|stand\w*|chatter\w*)\b/g;
// Variables whose value differs by deal: the role (revealed, beaten, wronged), what a member wants, the tool, and
// dealt clue cells (tc_*), plus any name that says role, cult, guilt, culprit or deal outright.
const DEALT = /\b(pq_ded_l_\w+?_(revealed|beaten|wronged|wants|tool)|tc_\w+|lodge_lesson_\w+|\w*(cult|guilt|innocent|culprit|role|deal)\w*)\b/;
const MOVE_EXTERNAL = /(walk|bark|need|move|goto|patrol|wander|routine|pose|sit|chatter)/i;

/** [{ line, tag }] for each move tag inside a branch whose condition reads a dealt variable. */
export function scan(text) {
    const hits = [];
    const blocks = []; // { head, branch } for each open multi-line { ... }
    const choices = []; // [depth] = condition of the choice the following lines sit under
    const lines = text.split('\n');
    lines.forEach((raw, i) => {
        const line = raw.replace(/\/\/.*$/, '');
        const t = line.trim();
        if (/^==/.test(t)) { blocks.length = 0; choices.length = 0; return; }
        // A branch line inside a block: "- cond:" (or "- else:")
        const br = blocks.length && t.match(/^-\s*([^>].*?):\s*(.*)$/);
        if (br && !/^-\s*>/.test(t)) blocks[blocks.length - 1].branch = br[1];
        // A choice: its depth, and its own { cond }s before the [
        const ch = t.match(/^([*+](?:\s*[*+])*)\s*(.*)$/);
        if (ch) {
            const depth = ch[1].replace(/\s/g, '').length;
            const conds = (ch[2].split('[')[0].match(/\{[^}]*\}/g) || []).join(' ');
            choices.length = depth - 1;
            choices[depth - 1] = conds;
        } else if (!blocks.length) {
            const gather = t.match(/^(-(?:\s*-)*)(?!>)/);
            if (gather) choices.length = Math.max(0, gather[1].replace(/\s/g, '').length - 1);
        }
        const context = [...blocks.map((b) => `${b.head} ${b.branch || ''}`), ...choices.filter(Boolean), line].join(' ');
        for (const m of line.matchAll(MOVE_TAG)) if (DEALT.test(context)) hits.push({ line: i + 1, tag: m[1] });
        // Then update the block stack with this line's braces
        const open = []; // openers on this line not yet closed on it
        for (let k = 0; k < line.length; k++) {
            if (line[k] === '{') open.push(k);
            else if (line[k] === '}') { if (open.length) open.pop(); else blocks.pop(); }
        }
        for (const k of open) blocks.push({ head: line.slice(k + 1), branch: '' });
    });
    return hits;
}

test('the scanner finds a planted move tag under a dealt branch, and passes a clean one', () => {
    const bad = ['=== k ===', '{ pq_ded_l_quayle_revealed:', '    Quayle: Off I go. #walk_to:lodge_vestry', '}', '-> DONE'].join('\n');
    assert.deepEqual(scan(bad).map((h) => h.tag), ['walk_to']);
    const badChoice = ['=== k ===', '* {pq_ded_l_menon_wants == "x"} [Go on.]', '    Menon: Right. #bark:hello', '- -> DONE'].join('\n');
    assert.deepEqual(scan(badChoice).map((h) => h.tag), ['bark']);
    const ok = ['=== k ===', '{ quayle_met:', '    Quayle: Hello. #walk_to:lodge_hall', '}', '{ tc_mark_ded_l_quayle:', '  Quayle: Hm.', '}', 'Quayle: Bye. #bark:bye'].join('\n');
    assert.deepEqual(scan(ok), []);
    assert.deepEqual(scan('* {tc_mark_x} [Show it #needs:tc_mark_x #needs_reason:needs_mark] -> k'), []);
});

for (const f of FILES) {
    test(`${f}: no move, needs or bark tag in a branch on a dealt variable`, () => {
        const text = readFileSync(join(INK, `${f}.ink`), 'utf8');
        assert.deepEqual(scan(text).map((h) => `${f}.ink:${h.line} #${h.tag}`), []);
        const ext = [...text.matchAll(/^EXTERNAL\s+(\w+)/gm)].map((m) => m[1]).filter((n) => MOVE_EXTERNAL.test(n));
        assert.deepEqual(ext, [], `${f}: no external that moves a person`);
    });
}
