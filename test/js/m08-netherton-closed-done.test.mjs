// m08 real-tap minor (20 Dec): once Netherton has taken the audit back (audit_closed after two
// wrong names, mole not yet named), "I'm ready. Let me work." must not ask the agent to
// "Bring me a name I can prove." The done knot has its own closed-audit sign-off.
// Run with: node test/js/m08-netherton-closed-done.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const json = readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_director_netherton.json'), 'utf8').replace(/^\uFEFF/, '');

function done(vars) {
    const story = new Story(json);
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString('done');
    let text = '';
    const tags = [];
    while (story.canContinue) { text += story.Continue(); tags.push(...story.currentTags); }
    return { text, tags };
}

const ASK = 'Bring me a name I can prove';

test('closed audit: the sign-off no longer asks the agent for a name', () => {
    const { text, tags } = done({ audit_closed: true, mole_identified: false });
    assert.ok(!text.includes(ASK), text);
    assert.match(text, /Bring me the box's logs and I will do the rest\./);
    assert.ok(tags.includes('exit_conversation'), tags.join(','));
});

test('open audit: the sign-off still asks for a name', () => {
    const { text } = done({ audit_closed: false, mole_identified: false });
    assert.ok(text.includes(ASK), text);
});

test('named mole wins over a closed audit', () => {
    const { text } = done({ audit_closed: true, mole_identified: true });
    assert.match(text, /Finish the chain/);
    assert.ok(!text.includes(ASK));
});
