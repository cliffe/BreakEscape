// eh_lodge blind playtest R1 fixes: Deduced is taught, the tamper toast is generic, the first-tap texts carry the how,
// the desk line has a calling card, and the handler tips name Tidings. Run with: bin/test-js test/js/lodge-blind-r1.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const words = (t) => t.trim().split(/\s+/).length;
const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');

test('no count-tip words of its own: the casebook draws no tip bubble, and the old one spoke of signs', () => {
    // the lodge's casebook ("book") never draws the icon board's tip; the Handler's deduced stitch teaches Deduced instead
    assert.equal(sc.social.deduction.casebook, 'book');
    assert.ok(!('countTip' in sc.social.deduction.strings));
});

test('the handler tips teach Deduced after the first call, within 25 words a line', () => {
    const stitch = ink.split('= deduced\n')[1].split('-> hub.choices')[0].trim().split('\n');
    assert.ok(stitch.length >= 1);
    for (const l of stitch) assert.ok(words(l) <= 25, l);
    assert.match(ink, /\{ not handler_tip_deduced_seen: -> deduced \}/); // a saved VAR, not a read count (survives reload)
    assert.match(ink, /= deduced\n~ handler_tip_deduced_seen = true\n/);
    assert.doesNotMatch(ink, /Tidings is on it too/);
    assert.match(ink, /Some members post their dates on Tidings, on the library catalogue PC/);
});

test('the tamper toast no longer claims a door was wiped (the fade picks the fact)', () => {
    const tamper = sc.social.deduction.tamperText; // PQ 7b: the text lives on the deduction block, not in a deduction_tamper action
    assert.doesNotMatch(tamper, /door/);
    assert.match(tamper, /Your board shows what was lost/);
});

test('the timed tool texts carry the how and point at the kit menu or the notice board, 25 words or fewer', () => {
    const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const tool = handler.eventMappings.filter((m) => /lodge_taught_/.test(m.eventPattern));
    // Five lessons; a lesson may have a second text for a role whose kit differs
    assert.equal(new Set(tool.map((m) => m.eventPattern)).size, 5);
    for (const m of tool) {
        const t = m.sendTimedMessage.message;
        assert.doesNotMatch(t, /Here's/);
        // The bags text without picks says what is needed in a full sentence, and runs a few words over
        assert.ok(words(t) <= (/You'd need picks/.test(t) ? 30 : 25), t);
    }
    // One bags text per pick state, whatever the role
    const bags = tool.filter((m) => m.eventPattern === 'global_variable_changed:lodge_taught_bags');
    assert.deepEqual(bags.map((m) => [m.condition, /You'd need picks for the lock/.test(m.sendTimedMessage.message)]), [
        ['value === true && globalVars.lodge_picks_held', false],
        ['value === true && !globalVars.lodge_picks_held', true],
    ]);
});

test('the desk line previews a calling card', () => {
    const line = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_secretary_line');
    assert.equal(line.livePreview, true);
    assert.match(readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_secretary_line.ink'), 'utf8'), /Secretary.s office\. Ring through any time\./);
});
