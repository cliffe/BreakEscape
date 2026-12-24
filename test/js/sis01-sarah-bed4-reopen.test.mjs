// sis01: Mr Ahmed can die while Sarah's Bed 4 conversation is closed part-way with X.
// Opening her again must tell the player he has died. She must not ask for the estimate again, and
// no answer may escalate him after his death. Uses the compiled ink and the game's own reopen path.
// Run with: node test/js/sis01-sarah-bed4-reopen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = mkdtempSync(join(tmpdir(), 'sis01-sarah-bed4-'));
writeFileSync(join(dir, 'reopen.mjs'), readFileSync(join(root, 'public/break_escape/js/minigames/person-chat/person-chat-reopen.js'), 'utf8'));
writeFileSync(join(dir, 'ink-engine.mjs'), readFileSync(join(root, 'public/break_escape/js/systems/ink/ink-engine.js'), 'utf8'));
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const R = await import(pathToFileURL(join(dir, 'reopen.mjs')).href);
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);
const SARAH = JSON.parse(readFileSync(join(root, 'scenarios/sis01_healthcare/ink/npc_sarah.json'), 'utf8').replace(/^\uFEFF/, ''));

const QUESTION = /when does that central station come back/;
const DEATH = /Mr Ahmed's alarm had been sounding/;
const ESTIMATE = /Hours at least|Could be soon|I can't say/;

let n = 0;
async function sarah() {
    const id = `sarah${n++}`;
    const engine = new InkEngine(id);
    await engine.loadStory(SARAH);
    const { story } = engine;
    const said = [];
    // One line at a time, as the player clicks; stops after a line matching `until`.
    const run = (until) => {
        let r;
        do {
            r = engine.continue();
            if (r.text?.trim()) { said.push(r.text.trim()); R.rememberShownText(id, r.text, r.tags); }
        } while (!(until && until.test(r.text || '')) && !r.choices.length && r.canContinue);
    };
    return {
        id, engine, story, said, run,
        text: () => said.join('\n'),
        choices: () => story.currentChoices.map((c) => c.text),
        toldAndSafe() {
            assert.match(said.join('\n'), DEATH);
            assert.ok(this.choices().length > 0, 'she still has something to say');
            assert.ok(!this.choices().some((t) => ESTIMATE.test(t)), JSON.stringify(this.choices()));
            assert.equal(story.variablesState.bed4_escalated, false);
        },
    };
}

test('closed at the estimate question, he dies, opened again: she says he has died', async () => {
    const s = await sarah();
    s.story.ChoosePathString('bed4_concern');
    s.run();
    assert.match(s.text(), QUESTION);
    assert.ok(s.choices().every((t) => ESTIMATE.test(t)));
    const savedJson = s.story.state.ToJson();
    s.said.length = 0;
    s.story.variablesState.patient_bed4_deceased = true;
    const out = R.refreshReopenedChoices({ npcId: s.id, story: s.story, engine: s.engine, savedJson, isGlobal: (k) => k === 'patient_bed4_deceased' });
    if (out.result?.text) s.said.push(out.result.text);
    if (s.story.canContinue) s.run();
    s.toldAndSafe();
    assert.doesNotMatch(s.text(), QUESTION);
});

test('closed and opened again while he is alive: the question is still there', async () => {
    const s = await sarah();
    s.story.ChoosePathString('bed4_concern');
    s.run();
    const before = s.choices();
    R.refreshReopenedChoices({ npcId: s.id, story: s.story, engine: s.engine, savedJson: s.story.state.ToJson(), isGlobal: () => false });
    assert.deepEqual(s.choices(), before);
});

for (const [where, line] of [['her first line', /I've bleeped outreach/], ['the round', /taking Amy off the round/]]) {
    test(`closed at ${where}, he dies: the rest of her lines give way to the news`, async () => {
        const s = await sarah();
        s.story.ChoosePathString('bed4_concern');
        s.run(line);
        s.said.length = 0;
        s.story.variablesState.patient_bed4_deceased = true;
        s.run();
        s.toldAndSafe();
        assert.doesNotMatch(s.text(), QUESTION);
    });
}
