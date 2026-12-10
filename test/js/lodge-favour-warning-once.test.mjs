// F2 (casebook playtest C3): the favour warning plays on the first favour ask of the evening only, and the C6 charger flag.
// Plays the compiled inks. lodge_favour_warned is a synced scenario global, so a second NPC's story starts with it as the first left it.
// Run with: bin/test-js test/js/lodge-favour-warning-once.test.mjs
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
const WARNING = 'A warning, before you handed it over. Down below, a favour for one of the circle weighed as much as a wrong name.';
const SUSPECTS = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];

/** Plays <s>_favour_ask on a fresh story, with the synced global set as given; returns the text and the global afterwards. */
function ask(s, warned) {
    const json = readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8');
    const story = new inkjs.Story(json);
    story.allowExternalFunctionFallbacks = true; // MCI F1: se_influence has an ink fallback
    story.variablesState.lodge_favour_warned = warned;
    story.ChoosePathString(`${s}_favour_ask`);
    let text = '';
    while (story.canContinue) text += story.Continue();
    return { text, warned: story.variablesState.lodge_favour_warned };
}

test('a first ask shows the warning and sets the global, for each of the five', () => {
    for (const s of SUSPECTS) {
        const r = ask(s, false);
        assert.ok(r.text.includes(WARNING), `${s}: first ask warns`);
        assert.equal(r.warned, true, `${s}: sets lodge_favour_warned`);
    }
});

test('a second ask in the same evening does not show the warning, for each of the five', () => {
    for (const first of SUSPECTS) {
        const a = ask(first, false);
        assert.ok(a.text.includes(WARNING));
        for (const second of SUSPECTS.filter((x) => x !== first)) {
            const b = ask(second, a.warned);
            assert.ok(!b.text.includes(WARNING), `${first} then ${second}: no second warning`);
            assert.equal(b.warned, true, `${second}: global stays set`);
            assert.ok(/Narrator|:/.test(b.text) && b.text.trim().length > 20, `${second}: the ask itself still plays`);
        }
    }
});

test('the per-NPC confirm before the hand-over is untouched', () => {
    for (const s of SUSPECTS) {
        const src = readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.ink`), 'utf8');
        assert.match(src, new RegExp(`=== ${s}_favour_done ===\\n[\\s\\S]*?\\+ \\[Not yet\\.\\] -> ${s}_not_yet\\n\\+ \\[Give it`), s);
    }
});

test('C6: Menon\'s spare charger is droppable, so the handler\'s "leave something of theirs" can be tried with it', () => {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(r.status, 0, r.stderr);
    const sc = JSON.parse(r.stdout);
    const npcs = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []);
    const held = npcs.find((n) => n.id === 'ded_l_menon').itemsHeld.find((i) => i.id === 'lodge_keepsake_menon');
    assert.equal(held.droppable, true);
    assert.equal(held.needsTag, undefined, 'untagged: an inert drop, never a lure or a raffle-drum input');
});
