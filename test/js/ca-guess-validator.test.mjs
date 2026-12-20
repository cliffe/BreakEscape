// A1/A2: the guesser's factIds, sourceLabel, label, note, target and { text, note } entries through the
// Ruby validator and the schema, plus the ca09 data itself.
// Run with: node --test test/js/ca-guess-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };
const fx = JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness/clean_full.json'), 'utf8'));

function lint(json) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
      json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
      ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'], imports: json['importGlobals'])
      puts JSON.generate(ValidateSocial::Awareness.check(ctx))`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
function schemaErrors(json) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      JSON::Validator.use_multi_json = false
      social, other = ValidateSocial.split_schema_errors(validate_json(JSON.parse($stdin.read), ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
      puts JSON.generate(social + other)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(json), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const block = () => ({
    target: 'supplier_contact', targetFactId: 'f_role', targetLabel: 'the supplier lead',
    commonList: [{ text: 'aaa111', note: 'Tried first.' }, 'bbb222'],
    patternSlots: [{ id: 'team', factIds: ['f_team', 'f_year'], word: 'Rovers', template: '{team}1994', sourceLabel: 'From your notes', label: 'Needs two notes', note: 'Both public.' }],
    reuseStep: { site: 'Forum', factId: 'f_forum', label: 'Needs the forum', sourceLabel: 'From your note', note: 'One site.' },
    landedGlobal: 'guess_fixture_landed'
});
function withGuess(mutate) {
    const j = JSON.parse(JSON.stringify(fx));
    const ep = j.social.awarenessEpisode;
    ep.stages = ['brief', 'osint', 'guess', 'flip', 'defend', 'debrief'];
    for (const id of ['f_team', 'f_year', 'f_role', 'f_forum']) {
        j.social.intelFacts[id] = { text: `Fact ${id}.`, subject: 'supplier_contact', source: 'ep_staff', provides: id === 'f_year' ? [{ type: 'guessToken', value: '1994', label: '1994', kind: 'distinctive' }] : [] };
        j.globalVariables[`se_intel_${id}`] = false;
    }
    j.globalVariables.guess_fixture_landed = false;
    ep.guess = block();
    if (mutate) mutate(ep.guess, j);
    return j;
}
const guessIssues = (j) => lint(j).filter((s) => /guess/.test(s));

test('the clean fixture guess block raises no guess issue (factIds, labels, notes, target, { text, note })', { skip }, () => {
    assert.deepEqual(guessIssues(withGuess()), []);
});

test('validator: a slot needs exactly one of factId and factIds; every id must be a declared intel fact', { skip }, () => {
    const both = guessIssues(withGuess((g) => { g.patternSlots[0].factId = 'f_team'; }));
    assert.ok(both.some((s) => /patternSlots\[0\] needs exactly one of factId and factIds \(it has both\)/.test(s)), both.join('\n'));
    const neither = guessIssues(withGuess((g) => { delete g.patternSlots[0].factIds; }));
    assert.ok(neither.some((s) => /exactly one of factId and factIds \(it has neither\)/.test(s)), neither.join('\n'));
    const unknown = guessIssues(withGuess((g) => { g.patternSlots[0].factIds = ['f_team', 'no_such']; }));
    assert.ok(unknown.some((s) => /factIds entry 'no_such' is not a social.intelFacts id/.test(s)));
    const empty = guessIssues(withGuess((g) => { g.patternSlots[0].factIds = []; }));
    assert.ok(empty.some((s) => /factIds must be a non-empty list/.test(s)));
});

test('validator: sourceLabel, label, note and targetLabel are non-empty strings; targetFactId is a declared fact', { skip }, () => {
    const bad = guessIssues(withGuess((g) => {
        g.patternSlots[0].sourceLabel = ' '; g.patternSlots[0].note = 4; g.reuseStep.label = '';
        g.targetLabel = ''; g.targetFactId = 'no_such';
    }));
    assert.ok(bad.some((s) => /patternSlots\[0\]\.sourceLabel must be a non-empty string/.test(s)), bad.join('\n'));
    assert.ok(bad.some((s) => /patternSlots\[0\]\.note must be a non-empty string/.test(s)));
    assert.ok(bad.some((s) => /reuseStep\.label must be a non-empty string/.test(s)));
    assert.ok(bad.some((s) => /targetLabel must be a non-empty string/.test(s)));
    assert.ok(bad.some((s) => /targetFactId 'no_such' is not a social.intelFacts id/.test(s)));
    assert.ok(guessIssues(withGuess((g) => { delete g.targetFactId; })).some((s) => /targetLabel is set without targetFactId/.test(s)));
});

test('validator: a template that spells out another fact\'s value without listing it warns', { skip }, () => {
    const warn = guessIssues(withGuess((g) => { g.patternSlots[0].factIds = ['f_team']; }));
    assert.ok(warn.some((s) => /template spells out '1994', which is the value of fact 'f_year'/.test(s)), warn.join('\n'));
    assert.deepEqual(guessIssues(withGuess()).filter((s) => /spells out/.test(s)), []);
});

test('validator: { text, note } commonList entries pass the length cap, the credential walk, and bad shapes are caught', { skip }, () => {
    assert.deepEqual(guessIssues(withGuess((g) => { g.commonList = [{ text: 'aaa111', note: 'n' }, 'b']; })), []);
    const bad = guessIssues(withGuess((g) => { g.commonList = [{ text: 'x'.repeat(30) }, { note: 'no text' }, { text: 'ok', note: '' }, { text: 'ok', extra: 1 }, 5]; }));
    assert.ok(bad.some((s) => /commonList\[0\]\.text must be a short string/.test(s)), bad.join('\n'));
    assert.ok(bad.some((s) => /commonList\[1\]\.text must be a short string/.test(s)));
    assert.ok(bad.some((s) => /commonList\[2\]\.note must be a non-empty string/.test(s)));
    assert.ok(bad.some((s) => /commonList\[3\] has 'extra'/.test(s)));
    assert.ok(bad.some((s) => /commonList\[4\] must be a short string/.test(s)));
    // the credential walk still reaches an entry's keys through the anyOf items
    const cred = guessIssues(withGuess((g) => { g.commonList = [{ text: 'aaa', password: 'x' }]; }));
    assert.ok(cred.some((s) => /commonList\[0\]\.password looks like a credential field/.test(s)), cred.join('\n'));
});

test('schema: each new guess key validates; both factId and factIds, a bare slot, and a stray entry key are rejected', { skip }, () => {
    const only = (j) => schemaErrors(j).filter((e) => /guess/i.test(e));
    assert.deepEqual(only(withGuess()), []);
    assert.ok(only(withGuess((g) => { g.patternSlots[0].factId = 'f_team'; })).length > 0, 'both');
    assert.ok(only(withGuess((g) => { delete g.patternSlots[0].factIds; })).length > 0, 'neither');
    assert.ok(only(withGuess((g) => { g.commonList = [{ text: 'a', extra: 1 }]; })).length > 0, 'entry key');
    assert.ok(only(withGuess((g) => { g.patternSlots[0].factIds = []; })).length > 0, 'empty factIds');
});

test('ca09 data: the guess block carries factIds on the team slot, labels, notes and the target role', () => {
    const s = readFileSync(join(root, 'scenarios/ca09_passwords/scenario.json.erb'), 'utf8');
    const g = JSON.parse(s.slice(s.indexOf('"guess": {')).match(/"guess": (\{[\s\S]*?\n {6}\})/)[1]);
    assert.deepEqual(g.patternSlots[0].factIds, ['tarrowby_mather_team', 'tarrowby_founded']);
    assert.equal(g.targetFactId, 'tarrowby_mather_role');
    assert.equal(g.targetLabel, 'warehouse manager');
    for (const slot of g.patternSlots) for (const k of ['sourceLabel', 'label', 'note']) assert.ok(slot[k], `${slot.id}.${k}`);
    assert.ok(g.reuseStep.label && g.reuseStep.sourceLabel);
    assert.ok(g.commonList.filter((e) => typeof e === 'object').length >= 2);
    const full = JSON.parse(readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/awareness/e9/full_only.json'), 'utf8'));
    assert.deepEqual(full.guess.patternSlots, g.patternSlots, 'full_only.json matches the erb');
    assert.deepEqual(full.guess.reuseStep, g.reuseStep);
    assert.deepEqual(full.guess.commonList, g.commonList);
});
