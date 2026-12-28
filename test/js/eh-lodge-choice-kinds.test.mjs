// eh_lodge staff chats: every choice carries exactly one known `#kind:` tag inside its brackets, so a menu shows an
// icon on every choice or on none.
// Plain node: node test/js/eh-lodge-choice-kinds.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHOICE_KIND_NAMES } from '../../public/break_escape/js/minigames/helpers/choice-kinds.js';

const here = dirname(fileURLToPath(import.meta.url));
const inkDir = join(here, '../../scenarios/eh_lodge/ink');
const STORIES = ['ded_l_barman', 'ded_l_steward', 'ded_l_secretary', 'tide_guest'];

let failed = 0;
function test(name, fn) {
    try { fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.log(`not ok - ${name}\n  ${e.message}`); }
}

// Every choice line with the knot or stitch it sits in, its bracket text, what follows the bracket and its target.
function choices(story) {
    const out = [];
    let knot = '(root)';
    let index = 0;
    readFileSync(join(inkDir, `${story}.ink`), 'utf8').split('\n').forEach((line, i) => {
        const k = line.match(/^\s*={1,3}\s*(\w+)/);
        if (k) { knot = k[1]; index = 0; return; }
        if (!/^\s*[*+]/.test(line)) return;
        const a = line.indexOf('[');
        const b = line.indexOf(']', a);
        assert.ok(a >= 0 && b > a, `${story}:${i + 1} choice without brackets: ${line.trim()}`);
        const target = (line.slice(b).match(/->\s*([\w.]+)/) || [])[1] || null;
        out.push({ line: i + 1, knot, index: index++, inside: line.slice(a + 1, b), after: line.slice(b + 1), target });
    });
    return out;
}

test('every choice has exactly one known kind, inside its brackets', () => {
    let n = 0;
    for (const story of STORIES) {
        for (const c of choices(story)) {
            n++;
            const kinds = [...c.inside.matchAll(/#\s*kind:(\w*)/g)].map((m) => m[1]);
            assert.equal(kinds.length, 1, `${story}:${c.line} has ${kinds.length} kind tags: [${c.inside}]`);
            assert.ok(CHOICE_KIND_NAMES.includes(kinds[0]), `${story}:${c.line} unknown kind "${kinds[0]}"`);
            assert.doesNotMatch(c.after, /#\s*kind:/, `${story}:${c.line} has a kind tag after the bracket`);
            c.kind = kinds[0];
        }
    }
    assert.ok(n > 60, `only ${n} choices found: the file list or the parser is wrong`);
});

test('the compiled stories carry kinds as tags, never as choice text', () => {
    for (const story of STORIES) {
        const json = readFileSync(join(inkDir, `${story}.json`), 'utf8');
        assert.doesNotMatch(json, /"\^[^"]*#\s*kind:/, `${story}.json shows a kind tag as text: recompile with bin/inklecate`);
        assert.match(json, /kind:/, `${story}.json has no kind tags: recompile with bin/inklecate`);
    }
});

if (failed) { console.log(`${failed} failed`); process.exit(1); }
console.log('all passed');
