// eh_lodge forum PC (LODGE_PERSONA_CAREFUL_2 issue 2): evidence needs a pick on each block, so the lodge turns on the
// browser's opt-in cues: a visible "Note this" on every unrecorded block, a toast when one is recorded, and a reminder
// when leaving the PC with noteable blocks unpicked. The browser behaviour is tested in social-osint-browser.test.mjs.
// Run with: bin/test-js test/js/lodge-forum-evidence.test.mjs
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
const osint = JSON.parse(r.stdout).social.osint;
const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
const props = (function find(o) {
    if (o && typeof o === 'object') {
        if (o.properties?.pinHints && o.properties?.leaveReminder) return o.properties;
        for (const v of Object.values(o)) { const f = find(v); if (f) return f; }
    }
    return null;
})(schema);

test('the lodge forum shows a "Note this" cue, toasts on record and reminds on leaving', () => {
    assert.equal(osint.pinHints, true);
    assert.equal(osint.pinLabel, 'Note this');
    assert.equal(osint.noteToast, true);
    assert.equal(typeof osint.leaveReminder, 'string');
    assert.match(osint.leaveReminder, /\{n\}/);
});

test('the keys are in the scenario schema', () => {
    assert.ok(props, 'osint properties found');
    for (const k of ['noteToast', 'leaveReminder', 'leaveReminderTitle']) assert.ok(props[k], k);
});

test('the only fact block on the shipped forum is a story mark (the dealt byline and directory record are lazy printouts, so a cue on a clue block would mislead)', () => {
    const forum = osint.sites.find((s) => s.id === 'lodge_forum');
    const blocks = forum.pages.flatMap((p) => p.blocks).filter((b) => b.kind !== 'heading');
    const noteable = blocks.filter((b) => b.fact);
    // PQ 7c R1 B1: the dealt forum byline and directory record moved off the shipped OSINT site onto printouts (the site is
    // the same in every deal, so a fact block there would state a value). Intended: the site holds no noteable clue.
    // topicClues: Menon's story mark is read from his own post, the same words in every deal.
    assert.deepEqual(noteable.map((b) => b.fact), ['lodge_mark_ded_l_menon']);
});
