// Eldritch Hacker lodge: Ravi Menon's story mark is his own forum post owning up to the fake renewal page.
// The post shows only once the forum lure has landed (showIf, the engine's showIfHolds), it is the only case-pack
// block carrying the mark's fact, so reading anything else never earns it, and nothing claims the fact from a
// trigger or an ink tag (the server would not count that). Prints pass/fail only.
// Run with: node test/js/eh-lodge-menon-mark.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';
import { showIfHolds } from '../../public/break_escape/js/minigames/osint-browser/osint-model.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const FACT = 'lodge_mark_ded_l_menon';
const LANDED = 'lodge_lure_forum_landed';

// Every case-pack block or post that carries FACT, with its owner as the server reads it (topic_case_pack_owners).
function carriers() {
    const out = [];
    for (const site of sc.social?.osint?.sites || []) {
        for (const pr of site.profiles || []) {
            for (const b of [...(pr.blocks || []), ...(pr.posts || [])]) {
                if (b?.fact === FACT) out.push({ block: b, owner: b.author || pr.person });
            }
        }
        for (const pg of site.pages || []) {
            for (const b of pg.blocks || []) if (b?.fact === FACT) out.push({ block: b, owner: b.author });
        }
    }
    return out;
}

test('the mark is Menon\'s story mark, a label and no evidence text', () => {
    assert.equal(sc.social.deduction.topicClues.storyMarks.ded_l_menon, FACT);
    const f = sc.social.intelFacts[FACT];
    assert.equal(f.subject, 'ded_l_menon');
    assert.ok(f.label && !('text' in f));
});

test('one post carries it, written by Menon, so no unrelated read earns it', () => {
    const c = carriers();
    assert.equal(c.length, 1);
    assert.equal(c[0].owner, 'ded_l_menon');
    assert.equal(c[0].block.kind, 'post');
});

test('the post is hidden at the start and shows once the forum lure has landed', () => {
    const { block } = carriers()[0];
    assert.equal(block.showIf, LANDED);
    const start = sc.globalVariables;
    assert.equal(start[LANDED], false);
    assert.equal(start[`se_intel_${FACT}`], false);
    assert.equal(showIfHolds(block.showIf, start), false, 'absent before the lure lands');
    assert.equal(showIfHolds(block.showIf, { ...start, some_other_read: true }), false, 'an unrelated read does not show it');
    assert.equal(showIfHolds(block.showIf, { ...start, [LANDED]: true }), true, 'present after');
});

test('no trigger or ink tag claims the fact', () => {
    assert.ok(!JSON.stringify(sc.triggers || []).includes(FACT));
    for (const n of ['ded_l_menon', 'ded_l_barman']) {
        assert.ok(!readFileSync(join(root, `scenarios/eh_lodge/ink/${n}.ink`), 'utf8').includes(`grant_fact:${FACT}`), n);
    }
});
